import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response, NextFunction } from 'express';
import type { AccountStatus, UserRole } from '../shared/types.js';
import { PLATFORM_ADMIN_EMAIL } from '../shared/permissions.js';
import { serverStore } from './store.js';

function readFirebaseProjectId(): string | undefined {
  const envId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.VITE_FIREBASE_PROJECT_ID;
  if (envId) return envId;
  const candidates = [path.resolve(process.cwd(), 'firebase-applet-config.json')];
  try {
    if (typeof import.meta?.url === 'string') {
      const moduleDir = path.dirname(fileURLToPath(import.meta.url));
      candidates.push(path.resolve(moduleDir, '..', 'firebase-applet-config.json'));
    }
  } catch {
    // ignore in CJS serverless bundles
  }
  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
        if (parsed.projectId) return parsed.projectId;
      }
    } catch {
      // ignore missing config in test/serverless environments
    }
  }
  return undefined;
}

const GOOGLE_FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number; fetchedAt: number } | null = null;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  if (forceRefresh && cachedCerts && now - cachedCerts.fetchedAt < 5000) {
    return cachedCerts.certs;
  }
  const res = await fetch(GOOGLE_FIREBASE_CERTS_URL);
  if (!res.ok) {
    if (cachedCerts) return cachedCerts.certs;
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') ?? '';
  const match = /max-age=(\d+)/i.exec(cc);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = {
    certs,
    fetchedAt: now,
    expiresAt: now + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

export interface VerifiedFirebaseClaims {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export function verifyFirebaseJwtWithCerts(
  token: string,
  certs: Record<string, string>,
  expectedProjectId: string,
  nowSec = Math.floor(Date.now() / 1000),
): VerifiedFirebaseClaims | null {
  if (!expectedProjectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }
  const certPem = certs[header.kid];
  if (!certPem) {
    return null;
  }

  const verified = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
    certPem,
    Buffer.from(sigB64, 'base64url'),
  );
  if (!verified) return null;

  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : Number.POSITIVE_INFINITY;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : undefined;
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const aud = typeof payload.aud === 'string' ? payload.aud : '';
  const iss = typeof payload.iss === 'string' ? payload.iss : '';

  if (exp <= nowSec - 30) return null;
  if (iat > nowSec + 60) return null;
  if (authTime !== undefined && authTime > nowSec + 60) return null;
  if (!sub || sub.length > 128) return null;
  if (aud !== expectedProjectId) return null;
  if (iss !== `https://securetoken.google.com/${expectedProjectId}`) return null;

  return {
    uid: sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseClaims | null> {
  const projectId = readFirebaseProjectId();
  if (!projectId) return null;
  let certs = await getFirebasePublicCerts(false);
  let verified = verifyFirebaseJwtWithCerts(token, certs, projectId);
  if (!verified) {
    // Check if Google rotated signing key
    const firstDot = token.indexOf('.');
    if (firstDot > 0) {
      try {
        const h = JSON.parse(Buffer.from(token.slice(0, firstDot), 'base64url').toString('utf8')) as {
          kid?: string;
        };
        if (h.kid && !certs[h.kid]) {
          certs = await getFirebasePublicCerts(true);
          verified = verifyFirebaseJwtWithCerts(token, certs, projectId);
        }
      } catch {
        return null;
      }
    }
  }
  return verified;
}

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET?.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return crypto
      .createHash('sha256')
      .update(`raqen-session:${process.env.GEMINI_API_KEY.trim()}`)
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();
export const SESSION_COOKIE_NAME = 'qp_session';

export interface SessionPayload {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  orgId?: string;
  isPlatformAdmin?: boolean;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    displayName: string;
    role: UserRole;
    orgId?: string;
    orgName?: string;
    status: AccountStatus;
    isPlatformAdmin: boolean;
    provider: 'local' | 'firebase';
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function hydrateLocalAuthUser(localSession: SessionPayload): AuthenticatedRequest['authUser'] {
  const stored = serverStore.findUserById(localSession.userId);
  if (stored) {
    const isAdmin =
      Boolean(stored.isPlatformAdmin) ||
      stored.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
    return {
      id: stored.id,
      email: stored.email,
      displayName: stored.displayName,
      role: stored.role,
      orgId: stored.orgId,
      orgName: stored.orgName,
      status: stored.status ?? 'active',
      isPlatformAdmin: isAdmin,
      provider: 'local',
    };
  }
  const isAdmin =
    Boolean(localSession.isPlatformAdmin) ||
    localSession.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
  return {
    id: localSession.userId,
    email: localSession.email,
    displayName: localSession.displayName,
    role: localSession.role,
    orgId: localSession.orgId,
    status: 'active',
    isPlatformAdmin: isAdmin,
    provider: 'local',
  };
}

export async function extractAuthUser(req: AuthenticatedRequest): Promise<AuthenticatedRequest['authUser']> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const localSession = verifySessionToken(token);
    if (localSession) {
      return hydrateLocalAuthUser(localSession);
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded) return undefined;
      const email = decoded.email ?? '';
      const isAdmin =
        decoded.email_verified === true &&
        email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
      return {
        id: decoded.uid,
        email,
        displayName: decoded.name ?? email ?? 'Educator',
        role: isAdmin ? 'org_admin' : 'teacher',
        status: 'active',
        isPlatformAdmin: isAdmin,
        provider: 'firebase',
      };
    } catch {
      return undefined;
    }
  }

  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string') {
    const localSession = verifySessionToken(cookieToken);
    if (localSession) {
      return hydrateLocalAuthUser(localSession);
    }
  }
  return undefined;
}

export const attachAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    req.authUser = await extractAuthUser(req);
  } catch {
    req.authUser = undefined;
  }
  next();
};

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.authUser) {
      req.authUser = await extractAuthUser(req);
    }
  } catch {
    req.authUser = undefined;
  }
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.authUser.status === 'suspended') {
    res.status(403).json({ error: 'Account is suspended by an administrator.' });
    return;
  }
  next();
};

export const csrfProtection = (req: Request, res: Response, next: NextFunction): void => {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  // If authenticated via Bearer token, browser CSRF doesn't apply
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  const hasCookie = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
  if (!hasCookie) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'QalamPlay') {
    next();
    return;
  }
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'CSRF origin verification failed' });
};
