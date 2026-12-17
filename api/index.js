// server/app.ts
import crypto4 from "node:crypto";
import express from "express";
import cookieParser from "cookie-parser";

// shared/validation.ts
import { z } from "zod";
var RoleSchema = z.enum([
  "teacher",
  "student",
  "school_admin",
  "org_admin",
  "trainer",
  "content_creator",
  "parent"
]);
var SelfRegisterRoleSchema = z.enum([
  "teacher",
  "student",
  "trainer",
  "content_creator",
  "parent"
]);
var LanguageSchema = z.enum(["en", "ar"]);
var RegisterSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(120),
  role: SelfRegisterRoleSchema.default("teacher"),
  language: LanguageSchema.default("ar"),
  orgName: z.string().max(160).optional()
});
var LoginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128)
});
var ProfileUpdateSchema = z.object({
  displayName: z.string().min(2).max(120).optional(),
  language: LanguageSchema.optional(),
  orgName: z.string().max(160).optional()
});
var AdminUserUpdateSchema = z.object({
  role: RoleSchema.optional(),
  status: z.enum(["active", "suspended"]).optional(),
  orgName: z.string().max(160).optional()
});
var AdminActivityModerateSchema = z.object({
  visibility: z.enum(["private", "organization", "public"]).optional(),
  status: z.enum(["draft", "published", "archived"]).optional()
});
var ActivityInputSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/).optional(),
  title: z.string().min(2).max(180),
  description: z.string().max(1e3).default(""),
  language: LanguageSchema,
  subject: z.string().min(1).max(80),
  gradeLevel: z.string().min(1).max(60),
  templateId: z.string().min(1).max(64),
  visibility: z.enum(["private", "organization", "public"]).default("private"),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  content: z.object({
    primaryFamily: z.enum([
      "mcq",
      "pairs",
      "groups",
      "sequence",
      "cloze",
      "words",
      "diagram",
      "equations",
      "speaking"
    ]),
    questions: z.array(z.any()).max(100),
    pairs: z.array(z.any()).max(100),
    groups: z.array(z.any()).max(12),
    sequence: z.array(z.any()).max(50),
    clozeItems: z.array(z.any()).max(50),
    wordItems: z.array(z.any()).max(50),
    diagramImageUrl: z.string().max(1e3).optional(),
    diagramPoints: z.array(z.any()).max(30),
    equations: z.array(z.any()).max(50),
    speakingPrompts: z.array(z.any()).max(50)
  }),
  settings: z.object({
    timerMode: z.enum(["none", "count_up", "countdown"]),
    timeLimitSec: z.number().int().min(0).max(7200),
    shuffleItems: z.boolean(),
    shuffleOptions: z.boolean(),
    showExplanations: z.boolean(),
    soundEnabled: z.boolean(),
    livesCount: z.number().int().min(1).max(10),
    allowRetry: z.boolean(),
    pointsPerCorrect: z.number().int().min(10).max(1e3),
    stageTheme: z.enum(["classic", "chalkboard", "space", "ocean", "wood", "midnight"]).optional()
  })
});
var AiGenerateRequestSchema = z.object({
  topic: z.string().min(2).max(4e3),
  language: LanguageSchema.default("ar"),
  subject: z.string().min(1).max(80).default("\u0639\u0627\u0645"),
  gradeLevel: z.string().min(1).max(60).default("\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633"),
  contentFamily: z.enum(["mcq", "pairs", "groups", "sequence", "cloze", "words", "equations", "speaking"]).default("mcq"),
  itemCount: z.number().int().min(3).max(15).default(6),
  attachmentMimeType: z.string().max(100).optional(),
  attachmentBase64: z.string().max(6e6).optional(),
  documentText: z.string().max(25e3).optional()
});
var ClassroomInputSchema = z.object({
  name: z.string().min(2).max(140),
  subject: z.string().min(1).max(80),
  gradeLevel: z.string().min(1).max(60)
});
var AssignmentInputSchema = z.object({
  classroomId: z.string().min(1).max(128),
  activityId: z.string().min(1).max(128),
  title: z.string().min(2).max(180),
  dueDate: z.string().max(40).optional(),
  maxAttempts: z.number().int().min(1).max(100).default(3),
  timeLimitSec: z.number().int().min(0).max(7200).optional(),
  accessCode: z.string().max(24).optional()
});
var SubmissionInputSchema = z.object({
  activityId: z.string().min(1).max(128),
  activityTitle: z.string().min(1).max(180),
  templateId: z.string().min(1).max(64),
  assignmentId: z.string().max(128).optional(),
  classroomId: z.string().max(128).optional(),
  studentName: z.string().min(1).max(120).default("Learner"),
  score: z.number().min(0),
  maxScore: z.number().min(0),
  accuracy: z.number().min(0).max(100),
  durationMs: z.number().min(0),
  attempts: z.array(
    z.object({
      itemId: z.string(),
      prompt: z.string(),
      selectedAnswer: z.string(),
      expectedAnswer: z.string(),
      isCorrect: z.boolean(),
      timeSpentMs: z.number().min(0)
    })
  ).max(200)
});

// shared/permissions.ts
var PLATFORM_ADMIN_EMAIL = "abumahdi.harazi@gmail.com";
var ALL_USER_ROLES = [
  "teacher",
  "student",
  "trainer",
  "content_creator",
  "parent",
  "school_admin",
  "org_admin"
];
function isActiveAccount(user) {
  if (!user) return false;
  return user.status !== "suspended";
}
function isPlatformAdminUser(user) {
  if (!user || user.isDemo) return false;
  if (user.isPlatformAdmin) return true;
  return (user.email ?? "").trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
}
function isOrgAdminRole(role) {
  return role === "school_admin" || role === "org_admin";
}
function isEducatorRole(role) {
  return role === "teacher" || role === "trainer" || role === "content_creator" || role === "school_admin" || role === "org_admin";
}
function canCreateActivities(user) {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  return isPlatformAdminUser(user) || isEducatorRole(user.role);
}
function canManageClassrooms(user) {
  return canCreateActivities(user);
}
function canUseAiAssistant(user) {
  return canCreateActivities(user);
}
function canManageUsers(user) {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  return isPlatformAdminUser(user) || isOrgAdminRole(user.role);
}
function canModerateContent(user) {
  return canManageUsers(user);
}
function canEditActivity(user, activity) {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  if (isPlatformAdminUser(user)) return true;
  if (isOrgAdminRole(user.role) && (user.orgId && activity.orgId && user.orgId === activity.orgId || activity.ownerId === user.id)) {
    return true;
  }
  return isEducatorRole(user.role) && activity.ownerId === user.id;
}
function canDeleteActivity(user, activity) {
  return canEditActivity(user, activity);
}
function canAssignRole(actor, targetRole) {
  if (!actor || actor.isDemo || !isActiveAccount(actor)) return false;
  if (isPlatformAdminUser(actor)) return true;
  if (actor.role === "org_admin") return true;
  if (actor.role === "school_admin") return targetRole !== "org_admin";
  return false;
}

// server/auth.ts
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";

// server/store.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var isVercel = Boolean(process.env.VERCEL);
var DATA_DIR = isVercel ? path.resolve("/tmp", ".data") : path.resolve(process.cwd(), ".data");
var DATA_FILE = path.join(DATA_DIR, "qalamplay-store.json");
function loadDatabase() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      return JSON.parse(raw);
    }
  } catch {
  }
  return {
    users: [],
    organizations: [],
    activities: [],
    activityVersions: [],
    classrooms: [],
    assignments: [],
    submissions: [],
    collections: [],
    notifications: [],
    auditLogs: []
  };
}
var ServerStore = class {
  constructor() {
    this.db = loadDatabase();
  }
  persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), "utf8");
      fs.renameSync(tmp, DATA_FILE);
    } catch {
    }
  }
  logAudit(actorId, action, targetType, targetId) {
    this.db.auditLogs.unshift({
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      actorId,
      action,
      targetType,
      targetId,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (this.db.auditLogs.length > 500) {
      this.db.auditLogs = this.db.auditLogs.slice(0, 500);
    }
    this.persist();
  }
  findUserByEmail(email) {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }
  findUserById(id) {
    return this.db.users.find((u) => u.id === id);
  }
  listUsers() {
    return this.db.users;
  }
  hasPlatformAdmin() {
    return this.db.users.some((u) => Boolean(u.isPlatformAdmin));
  }
  createUser(user) {
    this.db.users.push(user);
    this.persist();
    return user;
  }
  updateUser(id, patch) {
    const user = this.db.users.find((u) => u.id === id);
    if (!user) return void 0;
    if (patch.displayName !== void 0) user.displayName = patch.displayName;
    if (patch.language !== void 0) user.language = patch.language;
    if (patch.orgName !== void 0) user.orgName = patch.orgName;
    this.persist();
    return user;
  }
  updateUserAdmin(id, patch) {
    const user = this.db.users.find((u) => u.id === id);
    if (!user) return void 0;
    if (patch.role !== void 0) user.role = patch.role;
    if (patch.status !== void 0) user.status = patch.status;
    if (patch.orgName !== void 0) user.orgName = patch.orgName;
    if (patch.orgId !== void 0) user.orgId = patch.orgId;
    if (patch.isPlatformAdmin !== void 0) user.isPlatformAdmin = patch.isPlatformAdmin;
    this.persist();
    return user;
  }
  listActivities(ownerId) {
    return this.db.activities.filter(
      (a) => a.visibility === "public" && a.status === "published" || ownerId && a.ownerId === ownerId
    );
  }
  listAllActivities() {
    return this.db.activities;
  }
  findActivityById(id) {
    return this.db.activities.find((a) => a.id === id);
  }
  saveActivity(activity) {
    const idx = this.db.activities.findIndex((a) => a.id === activity.id);
    if (idx >= 0) {
      this.db.activities[idx] = activity;
    } else {
      this.db.activities.unshift(activity);
    }
    this.db.activityVersions.unshift({
      id: `ver_${crypto.randomUUID().slice(0, 8)}`,
      activityId: activity.id,
      version: activity.version,
      templateId: activity.templateId,
      title: activity.title,
      content: activity.content,
      settings: activity.settings,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      createdBy: activity.ownerId
    });
    this.persist();
    return activity;
  }
  moderateActivity(id, patch) {
    const activity = this.db.activities.find((a) => a.id === id);
    if (!activity) return void 0;
    if (patch.visibility !== void 0) activity.visibility = patch.visibility;
    if (patch.status !== void 0) activity.status = patch.status;
    activity.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persist();
    return activity;
  }
  deleteActivity(id, ownerId) {
    const idx = this.db.activities.findIndex((a) => a.id === id && a.ownerId === ownerId);
    if (idx < 0) return false;
    this.db.activities.splice(idx, 1);
    this.persist();
    return true;
  }
  deleteActivityAdmin(id) {
    const idx = this.db.activities.findIndex((a) => a.id === id);
    if (idx < 0) return false;
    this.db.activities.splice(idx, 1);
    this.persist();
    return true;
  }
  listAuditLogs(limit = 100) {
    return this.db.auditLogs.slice(0, limit);
  }
  listClassrooms(ownerId) {
    return this.db.classrooms.filter((c) => c.ownerId === ownerId);
  }
  saveClassroom(classroom) {
    const idx = this.db.classrooms.findIndex((c) => c.id === classroom.id);
    if (idx >= 0) {
      this.db.classrooms[idx] = classroom;
    } else {
      this.db.classrooms.unshift(classroom);
    }
    this.persist();
    return classroom;
  }
  listAssignments(ownerId) {
    return this.db.assignments.filter((a) => a.ownerId === ownerId);
  }
  saveAssignment(assignment) {
    const idx = this.db.assignments.findIndex((a) => a.id === assignment.id);
    if (idx >= 0) {
      this.db.assignments[idx] = assignment;
    } else {
      this.db.assignments.unshift(assignment);
    }
    this.persist();
    return assignment;
  }
  listSubmissions(userId) {
    if (!userId) return [];
    return this.db.submissions.filter((s) => s.userId === userId);
  }
  addSubmission(sub) {
    this.db.submissions.unshift(sub);
    this.persist();
    return sub;
  }
  listNotifications(userId) {
    return this.db.notifications.filter((n) => n.userId === userId);
  }
  addNotification(n) {
    this.db.notifications.unshift(n);
    this.persist();
    return n;
  }
};
var serverStore = new ServerStore();

// server/auth.ts
function readFirebaseProjectId() {
  const envId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || process.env.VITE_FIREBASE_PROJECT_ID;
  if (envId) return envId;
  const candidates = [path2.resolve(process.cwd(), "firebase-applet-config.json")];
  try {
    if (typeof import.meta?.url === "string") {
      const moduleDir = path2.dirname(fileURLToPath(import.meta.url));
      candidates.push(path2.resolve(moduleDir, "..", "firebase-applet-config.json"));
    }
  } catch {
  }
  for (const cfgPath of candidates) {
    try {
      if (fs2.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs2.readFileSync(cfgPath, "utf8"));
        if (parsed.projectId) return parsed.projectId;
      }
    } catch {
    }
  }
  return void 0;
}
var GOOGLE_FIREBASE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedCerts = null;
async function getFirebasePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  if (forceRefresh && cachedCerts && now - cachedCerts.fetchedAt < 5e3) {
    return cachedCerts.certs;
  }
  const res = await fetch(GOOGLE_FIREBASE_CERTS_URL);
  if (!res.ok) {
    if (cachedCerts) return cachedCerts.certs;
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }
  const certs = await res.json();
  const cc = res.headers.get("cache-control") ?? "";
  const match = /max-age=(\d+)/i.exec(cc);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = {
    certs,
    fetchedAt: now,
    expiresAt: now + Math.max(60, maxAgeSec) * 1e3
  };
  return certs;
}
function verifyFirebaseJwtWithCerts(token, certs, expectedProjectId, nowSec = Math.floor(Date.now() / 1e3)) {
  if (!expectedProjectId) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return null;
  }
  const certPem = certs[header.kid];
  if (!certPem) {
    return null;
  }
  const verified = crypto2.verify(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`, "utf8"),
    certPem,
    Buffer.from(sigB64, "base64url")
  );
  if (!verified) return null;
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : Number.POSITIVE_INFINITY;
  const authTime = typeof payload.auth_time === "number" ? payload.auth_time : void 0;
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  const iss = typeof payload.iss === "string" ? payload.iss : "";
  if (exp <= nowSec - 30) return null;
  if (iat > nowSec + 60) return null;
  if (authTime !== void 0 && authTime > nowSec + 60) return null;
  if (!sub || sub.length > 128) return null;
  if (aud !== expectedProjectId) return null;
  if (iss !== `https://securetoken.google.com/${expectedProjectId}`) return null;
  return {
    uid: sub,
    email: typeof payload.email === "string" ? payload.email : void 0,
    email_verified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : void 0
  };
}
async function verifyFirebaseIdToken(token) {
  const projectId = readFirebaseProjectId();
  if (!projectId) return null;
  let certs = await getFirebasePublicCerts(false);
  let verified = verifyFirebaseJwtWithCerts(token, certs, projectId);
  if (!verified) {
    const firstDot = token.indexOf(".");
    if (firstDot > 0) {
      try {
        const h = JSON.parse(Buffer.from(token.slice(0, firstDot), "base64url").toString("utf8"));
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
function resolveSessionSecret() {
  if (process.env.SESSION_SECRET?.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return crypto2.createHash("sha256").update(`raqen-session:${process.env.GEMINI_API_KEY.trim()}`).digest("hex");
  }
  return crypto2.randomBytes(32).toString("hex");
}
var SESSION_SECRET = resolveSessionSecret();
var SESSION_COOKIE_NAME = "qp_session";
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto2.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto2.timingSafeEqual(derived, expected);
}
function signSessionToken(payload) {
  const full = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1e3
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto2.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto2.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1e3,
    path: "/"
  });
}
function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/"
  });
}
function hydrateLocalAuthUser(localSession) {
  const stored = serverStore.findUserById(localSession.userId);
  if (stored) {
    const isAdmin2 = Boolean(stored.isPlatformAdmin) || stored.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
    return {
      id: stored.id,
      email: stored.email,
      displayName: stored.displayName,
      role: stored.role,
      orgId: stored.orgId,
      orgName: stored.orgName,
      status: stored.status ?? "active",
      isPlatformAdmin: isAdmin2,
      provider: "local"
    };
  }
  const isAdmin = Boolean(localSession.isPlatformAdmin) || localSession.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
  return {
    id: localSession.userId,
    email: localSession.email,
    displayName: localSession.displayName,
    role: localSession.role,
    orgId: localSession.orgId,
    status: "active",
    isPlatformAdmin: isAdmin,
    provider: "local"
  };
}
async function extractAuthUser(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const localSession = verifySessionToken(token);
    if (localSession) {
      return hydrateLocalAuthUser(localSession);
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded) return void 0;
      const email = decoded.email ?? "";
      const isAdmin = decoded.email_verified === true && email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
      return {
        id: decoded.uid,
        email,
        displayName: decoded.name ?? email ?? "Educator",
        role: isAdmin ? "org_admin" : "teacher",
        status: "active",
        isPlatformAdmin: isAdmin,
        provider: "firebase"
      };
    } catch {
      return void 0;
    }
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === "string") {
    const localSession = verifySessionToken(cookieToken);
    if (localSession) {
      return hydrateLocalAuthUser(localSession);
    }
  }
  return void 0;
}
var attachAuth = async (req, _res, next) => {
  try {
    req.authUser = await extractAuthUser(req);
  } catch {
    req.authUser = void 0;
  }
  next();
};
var requireAuth = async (req, res, next) => {
  try {
    if (!req.authUser) {
      req.authUser = await extractAuthUser(req);
    }
  } catch {
    req.authUser = void 0;
  }
  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  if (req.authUser.status === "suspended") {
    res.status(403).json({ error: "Account is suspended by an administrator." });
    return;
  }
  next();
};
var csrfProtection = (req, res, next) => {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    next();
    return;
  }
  if (req.headers.authorization?.startsWith("Bearer ")) {
    next();
    return;
  }
  const hasCookie = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
  if (!hasCookie) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const requestedWith = req.headers["x-requested-with"];
  if (requestedWith === "QalamPlay") {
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
    }
  }
  res.status(403).json({ error: "CSRF origin verification failed" });
};

// server/ai.ts
import { GoogleGenAI } from "@google/genai";
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function isTransientCapacityError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  const status = err?.status ?? err?.statusCode;
  return status === 429 || status === 503 || msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("high demand");
}
function formatGeminiErrorMessage(err) {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      extracted = parsed.error.message;
    }
  } catch {
  }
  if (extracted.includes("API_KEY_INVALID") || extracted.includes("PERMISSION_DENIED")) {
    return {
      statusCode: 403,
      message: "\u0645\u0641\u062A\u0627\u062D Gemini API \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0644\u0627 \u064A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0648\u0635\u0648\u0644. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 Secrets \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A."
    };
  }
  if (isTransientCapacityError(err)) {
    return {
      statusCode: 503,
      message: "\u062E\u062F\u0645\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062A\u0634\u0647\u062F \u0636\u063A\u0637\u0627\u064B \u0645\u0624\u0642\u062A\u0627\u064B \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649 \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A."
    };
  }
  return {
    statusCode: 500,
    message: extracted || "\u062A\u0639\u0630\u0651\u0631 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0646\u0634\u0627\u0637 \u0639\u0628\u0631 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A."
  };
}
async function generateEducationalActivity(params) {
  const ai = getGeminiClient();
  if (!ai) {
    const err2 = new Error(
      "GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to use the AI Teaching Assistant."
    );
    err2.statusCode = 503;
    throw err2;
  }
  const hasImageOrPdf = Boolean(
    params.attachmentBase64 && params.attachmentMimeType && ["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(params.attachmentMimeType)
  );
  const hasDocumentText = Boolean(params.documentText?.trim());
  const hasAttachment = hasImageOrPdf || hasDocumentText;
  const langLabel = params.language === "ar" ? "Arabic (Modern Standard Arabic)" : "English";
  let docContext = params.documentText ? `

Source Lesson Text:
${params.documentText.slice(0, 12e3)}` : "";
  const contentBlocks = [];
  if (params.attachmentBase64 && params.attachmentMimeType) {
    const cleanB64 = params.attachmentBase64.replace(/^data:[^;]+;base64,/, "");
    if (["image/png", "image/jpeg", "image/webp"].includes(params.attachmentMimeType)) {
      contentBlocks.push({
        type: "image",
        mime_type: params.attachmentMimeType,
        data: cleanB64
      });
    } else if (params.attachmentMimeType === "application/pdf") {
      contentBlocks.push({
        type: "document",
        mime_type: "application/pdf",
        data: cleanB64
      });
    } else if (params.attachmentMimeType === "text/plain") {
      const decodedText = Buffer.from(cleanB64, "base64").toString("utf8").slice(0, 12e3);
      docContext += `

Attached Lesson Text:
${decodedText}`;
    }
  }
  const systemInstruction = hasAttachment ? `You are an expert curriculum designer for interactive classroom activities.
CRITICAL INSTRUCTION: The user attached a lesson image, PDF, or source text. You MUST carefully read every word, heading, definition, formula, and detail from the attached lesson FIRST.
Generate 100% of the activity title, description, and all ${params.itemCount} ${params.contentFamily} items STRICTLY from the actual content inside the attached image/document\u2014EVEN IF the optional Subject ("${params.subject}") or Topic metadata seems generic or refers to a different field.
Never invent unrelated topics. Output strictly in ${langLabel}. Never include HTML tags or markdown code fences.` : `You are an expert curriculum designer for interactive classroom activities.
Generate accurate, age-appropriate educational content strictly in ${langLabel}.
Subject: ${params.subject}. Grade level: ${params.gradeLevel}.
Target format: ${params.contentFamily}. Generate exactly ${params.itemCount} high-quality items.
Never include HTML tags or markdown code fences.`;
  const promptText = hasAttachment ? `Carefully read ALL text and educational concepts visible in the attached lesson image/document above, and create a ${params.contentFamily} activity with exactly ${params.itemCount} items based STRICTLY on that attached lesson.
Teacher focus/note: "${params.topic}".${docContext}` : `Create an interactive learning activity about: "${params.topic}".${docContext}`;
  contentBlocks.push({ type: "text", text: promptText });
  const inputPayload = contentBlocks.length === 1 && contentBlocks[0].type === "text" ? contentBlocks[0].text : contentBlocks;
  const responseSchema = buildSchemaForFamily(params.contentFamily);
  const modelsToTry = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];
  let lastError = null;
  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: inputPayload,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: model === "gemini-3.5-flash-lite" ? hasAttachment ? "low" : "minimal" : "low"
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: responseSchema
          },
          store: false
        });
        const rawText = (interaction.output_text ?? "").trim();
        if (!rawText) {
          throw new Error("AI returned an empty response.");
        }
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
        return JSON.parse(cleaned);
      } catch (err2) {
        lastError = err2;
        if (!isTransientCapacityError(err2)) {
          break;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    }
    if (lastError && !isTransientCapacityError(lastError)) {
      break;
    }
  }
  const formatted = formatGeminiErrorMessage(lastError);
  const err = new Error(formatted.message);
  err.statusCode = formatted.statusCode;
  throw err;
}
function buildSchemaForFamily(family) {
  const baseHeader = {
    title: { type: "string", description: "Clear concise activity title" },
    description: { type: "string", description: "1-sentence learning objective" }
  };
  if (family === "mcq") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              prompt: { type: "string" },
              options: { type: "array", items: { type: "string" } },
              correctIndex: { type: "integer" },
              explanation: { type: "string" }
            },
            required: ["prompt", "options", "correctIndex", "explanation"]
          }
        }
      },
      required: ["title", "description", "questions"]
    };
  }
  if (family === "pairs") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        pairs: {
          type: "array",
          items: {
            type: "object",
            properties: {
              term: { type: "string" },
              match: { type: "string" },
              hint: { type: "string" }
            },
            required: ["term", "match"]
          }
        }
      },
      required: ["title", "description", "pairs"]
    };
  }
  if (family === "groups") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        groups: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              items: { type: "array", items: { type: "string" } }
            },
            required: ["name", "items"]
          }
        }
      },
      required: ["title", "description", "groups"]
    };
  }
  if (family === "sequence") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        sequence: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label: { type: "string" },
              dateOrStep: { type: "string" },
              detail: { type: "string" }
            },
            required: ["label", "dateOrStep"]
          }
        }
      },
      required: ["title", "description", "sequence"]
    };
  }
  if (family === "cloze") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        clozeItems: {
          type: "array",
          items: {
            type: "object",
            properties: {
              sentence: { type: "string", description: "Sentence containing ___ for the blank" },
              answers: { type: "array", items: { type: "string" } },
              distractors: { type: "array", items: { type: "string" } }
            },
            required: ["sentence", "answers"]
          }
        }
      },
      required: ["title", "description", "clozeItems"]
    };
  }
  if (family === "words") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        wordItems: {
          type: "array",
          items: {
            type: "object",
            properties: {
              word: { type: "string", description: "Single word or short term without punctuation" },
              clue: { type: "string" }
            },
            required: ["word", "clue"]
          }
        }
      },
      required: ["title", "description", "wordItems"]
    };
  }
  if (family === "equations") {
    return {
      type: "object",
      properties: {
        ...baseHeader,
        equations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              prompt: { type: "string" },
              targetResult: { type: "number" },
              availableTiles: { type: "array", items: { type: "string" } },
              solutionExpression: { type: "string" }
            },
            required: ["prompt", "targetResult", "availableTiles", "solutionExpression"]
          }
        }
      },
      required: ["title", "description", "equations"]
    };
  }
  return {
    type: "object",
    properties: {
      ...baseHeader,
      speakingPrompts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            prompt: { type: "string" },
            sampleResponse: { type: "string" },
            keywords: { type: "array", items: { type: "string" } }
          },
          required: ["prompt", "sampleResponse"]
        }
      }
    },
    required: ["title", "description", "speakingPrompts"]
  };
}

// server/assets.ts
import crypto3 from "node:crypto";
import fs3 from "node:fs";
import path3 from "node:path";
var ALLOWED_IMAGE_MIMES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp"
};
var MAX_ASSET_BYTES = 4 * 1024 * 1024;
var isVercel2 = Boolean(process.env.VERCEL);
var DEFAULT_UPLOADS_DIR = isVercel2 ? path3.resolve("/tmp", ".uploads") : path3.resolve(process.cwd(), ".uploads");
var LocalDiskAssetStorage = class {
  constructor(baseDir = DEFAULT_UPLOADS_DIR) {
    this.baseDir = baseDir;
    try {
      if (!fs3.existsSync(this.baseDir)) {
        fs3.mkdirSync(this.baseDir, { recursive: true });
      }
    } catch {
    }
  }
  async saveBase64Asset(params) {
    const ext = ALLOWED_IMAGE_MIMES[params.mimeType];
    if (!ext) {
      throw new Error("Unsupported file type. Allowed: PNG, JPEG, WEBP.");
    }
    const cleanBase64 = params.base64Data.replace(/^data:[^;]+;base64,/, "");
    const buf = Buffer.from(cleanBase64, "base64");
    if (buf.length === 0 || buf.length > MAX_ASSET_BYTES) {
      throw new Error("File size must be between 1 byte and 4 MB.");
    }
    const id = `${Date.now()}_${crypto3.randomUUID().slice(0, 8)}`;
    const safeFilename = `${id}.${ext}`;
    const targetPath = path3.resolve(this.baseDir, safeFilename);
    if (!targetPath.startsWith(this.baseDir + path3.sep)) {
      throw new Error("Invalid asset path.");
    }
    await fs3.promises.writeFile(targetPath, buf);
    return {
      id,
      url: `/api/v1/assets/${safeFilename}`,
      mimeType: params.mimeType,
      sizeBytes: buf.length
    };
  }
  resolveAssetPath(filename) {
    if (!/^[a-zA-Z0-9_.-]+\.(png|jpg|webp)$/.test(filename)) {
      return null;
    }
    const resolved = path3.resolve(this.baseDir, filename);
    if (!resolved.startsWith(this.baseDir + path3.sep)) {
      return null;
    }
    if (!fs3.existsSync(resolved)) {
      return null;
    }
    return resolved;
  }
};
var assetStorage = new LocalDiskAssetStorage();

// server/billing.ts
var SUBSCRIPTION_PLANS = [
  {
    id: "free",
    nameEn: "Starter Educator",
    nameAr: "\u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629",
    audienceEn: "For individual teachers & trial classrooms",
    audienceAr: "\u0644\u0644\u0645\u0639\u0644\u0645\u064A\u0646 \u0627\u0644\u0623\u0641\u0631\u0627\u062F \u0648\u062A\u062C\u0631\u0628\u0629 \u0627\u0644\u0641\u0635\u0648\u0644",
    monthlyPriceUsd: 0,
    activityLimit: 15,
    classLimit: 3,
    aiGenerationsPerMonth: 10,
    offlineSync: true,
    printableExports: true
  },
  {
    id: "educator_pro",
    nameEn: "Educator Pro",
    nameAr: "\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u0639\u0644\u0645 \u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629",
    audienceEn: "For active teachers & independent trainers",
    audienceAr: "\u0644\u0644\u0645\u0639\u0644\u0645\u064A\u0646 \u0627\u0644\u0646\u0634\u0637\u064A\u0646 \u0648\u0627\u0644\u0645\u062F\u0631\u0628\u064A\u0646 \u0627\u0644\u0645\u0633\u062A\u0642\u0644\u064A\u0646",
    monthlyPriceUsd: 12,
    activityLimit: "unlimited",
    classLimit: "unlimited",
    aiGenerationsPerMonth: 150,
    offlineSync: true,
    printableExports: true
  },
  {
    id: "institution",
    nameEn: "School & Institution",
    nameAr: "\u0628\u0627\u0642\u0629 \u0627\u0644\u0645\u062F\u0627\u0631\u0633 \u0648\u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A",
    audienceEn: "For schools, districts, & multi-teacher organizations",
    audienceAr: "\u0644\u0644\u0645\u062F\u0627\u0631\u0633 \u0648\u0627\u0644\u062C\u0627\u0645\u0639\u0627\u062A \u0648\u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629",
    monthlyPriceUsd: 49,
    activityLimit: "unlimited",
    classLimit: "unlimited",
    aiGenerationsPerMonth: "unlimited",
    offlineSync: true,
    printableExports: true
  }
];
function createCheckoutIntent(planId) {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new Error("\u062E\u0637\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629.");
  }
  if (plan.monthlyPriceUsd === 0) {
    return {
      configured: true,
      provider: "unconfigured",
      status: "checkout_created",
      message: "\u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629 \u0645\u0641\u0639\u0651\u0644\u0629 \u062F\u0648\u0646 \u0627\u0644\u062D\u0627\u062C\u0629 \u0625\u0644\u0649 \u0627\u0644\u062F\u0641\u0639."
    };
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return {
      configured: false,
      provider: "unconfigured",
      status: "requires_provider_config",
      message: "\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644\u0629 \u0628\u0639\u062F \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 (\u0645\u0641\u062A\u0627\u062D STRIPE_SECRET_KEY \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637). \u0644\u0645 \u064A\u062A\u0645 \u062E\u0635\u0645 \u0623\u064A \u0645\u0628\u0644\u063A \u0623\u0648 \u062A\u0631\u0642\u064A\u0629 \u0627\u0644\u062D\u0633\u0627\u0628."
    };
  }
  return {
    configured: true,
    provider: "stripe",
    status: "requires_provider_config",
    message: "\u0648\u0627\u062C\u0647\u0629 \u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 \u062C\u0627\u0647\u0632\u0629 \u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0641\u0639\u0644\u064A \u0639\u0628\u0631 Webhook."
  };
}
function getSampleInvoices() {
  return [
    {
      id: "INV-2026-001",
      date: "2026-12-01",
      planName: "\u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 (\u0645\u062C\u0627\u0646\u064A\u0629)",
      amountUsd: 0,
      status: "paid"
    }
  ];
}

// server/app.ts
function toSafeUser(user) {
  const isPlatformAdmin = Boolean(user.isPlatformAdmin) || user.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    orgId: user.orgId,
    orgName: user.orgName,
    language: user.language,
    planTier: user.planTier,
    status: user.status ?? "active",
    isPlatformAdmin,
    createdAt: user.createdAt
  };
}
var app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());
app.use(attachAuth);
app.use(csrfProtection);
var rateBuckets = /* @__PURE__ */ new Map();
function rateLimit(maxPerMin) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + 6e4 });
      next();
      return;
    }
    if (bucket.count >= maxPerMin) {
      res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
      return;
    }
    bucket.count += 1;
    next();
  };
}
app.get("/api/v1/health", (_req, res) => {
  res.json({ ok: true, service: "qalamplay-api", version: "v1" });
});
app.post("/api/v1/auth/register", rateLimit(20), (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid registration details" });
    return;
  }
  const { email, password, displayName, role, language, orgName } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  if (serverStore.findUserByEmail(normalizedEmail)) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  const isRootAdmin = normalizedEmail === PLATFORM_ADMIN_EMAIL;
  const id = `usr_${crypto4.randomUUID().slice(0, 12)}`;
  const user = serverStore.createUser({
    id,
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    displayName: displayName.trim(),
    role: isRootAdmin ? "org_admin" : role,
    orgName: orgName?.trim(),
    language,
    planTier: "free",
    status: "active",
    isPlatformAdmin: isRootAdmin,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    orgId: user.orgId,
    isPlatformAdmin: user.isPlatformAdmin
  });
  setSessionCookie(res, token);
  serverStore.logAudit(user.id, "auth.register", "user", user.id);
  res.status(201).json({
    token,
    user: toSafeUser(user)
  });
});
app.post("/api/v1/auth/login", rateLimit(30), (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid email and password." });
    return;
  }
  const { email, password } = parsed.data;
  const user = serverStore.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  if (user.status === "suspended") {
    res.status(403).json({ error: "Account is suspended. Please contact your platform administrator." });
    return;
  }
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    orgId: user.orgId,
    isPlatformAdmin: Boolean(user.isPlatformAdmin || user.email.toLowerCase() === PLATFORM_ADMIN_EMAIL)
  });
  setSessionCookie(res, token);
  serverStore.logAudit(user.id, "auth.login", "user", user.id);
  res.json({
    token,
    user: toSafeUser(user)
  });
});
app.post("/api/v1/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});
app.post("/api/v1/auth/recover", rateLimit(10), (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  res.json({
    ok: true,
    message: "If an account matches this email, password recovery instructions have been queued."
  });
});
app.get("/api/v1/auth/me", (req, res) => {
  const hasPlatformAdmin = serverStore.hasPlatformAdmin();
  if (!req.authUser) {
    res.json({ authenticated: false, user: null, hasPlatformAdmin });
    return;
  }
  const local = serverStore.findUserById(req.authUser.id);
  res.json({
    authenticated: true,
    hasPlatformAdmin,
    user: local ? toSafeUser(local) : {
      id: req.authUser.id,
      email: req.authUser.email,
      displayName: req.authUser.displayName,
      role: req.authUser.role,
      orgId: req.authUser.orgId,
      orgName: req.authUser.orgName,
      language: "ar",
      planTier: "free",
      status: req.authUser.status,
      isPlatformAdmin: req.authUser.isPlatformAdmin,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  });
});
app.post("/api/v1/auth/claim-admin", requireAuth, (req, res) => {
  const authUser = req.authUser;
  const passcode = typeof req.body?.passcode === "string" ? req.body.passcode : "";
  const envPasscode = (process.env.ADMIN_PASSCODE ?? "").trim();
  const canClaimFirstRun = !serverStore.hasPlatformAdmin();
  const matchesRootEmail = authUser.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
  const matchesPasscode = Boolean(envPasscode) && passcode === envPasscode;
  if (!canClaimFirstRun && !matchesRootEmail && !matchesPasscode) {
    res.status(403).json({ error: "Platform administrator has already been configured." });
    return;
  }
  const local = serverStore.findUserById(authUser.id);
  if (!local) {
    res.status(404).json({ error: "Local user record not found." });
    return;
  }
  const updated = serverStore.updateUserAdmin(local.id, {
    role: "org_admin",
    isPlatformAdmin: true,
    status: "active"
  });
  if (!updated) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const token = signSessionToken({
    userId: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    role: updated.role,
    orgId: updated.orgId,
    isPlatformAdmin: true
  });
  setSessionCookie(res, token);
  serverStore.logAudit(updated.id, "auth.claim_admin", "user", updated.id);
  res.json({ token, user: toSafeUser(updated) });
});
app.patch("/api/v1/auth/profile", requireAuth, (req, res) => {
  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid profile update" });
    return;
  }
  const updated = serverStore.updateUser(req.authUser.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: "Local user record not found" });
    return;
  }
  res.json({
    user: toSafeUser(updated)
  });
});
app.get("/api/v1/activities", (req, res) => {
  if (canModerateContent(req.authUser)) {
    const all = serverStore.listAllActivities();
    if (isPlatformAdminUser(req.authUser)) {
      res.json({ activities: all });
      return;
    }
    res.json({
      activities: all.filter(
        (a) => a.visibility === "public" && a.status === "published" || a.ownerId === req.authUser.id || req.authUser.orgId && a.orgId === req.authUser.orgId
      )
    });
    return;
  }
  res.json({ activities: serverStore.listActivities(req.authUser?.id) });
});
app.post("/api/v1/activities", requireAuth, (req, res) => {
  if (!canCreateActivities(req.authUser)) {
    res.status(403).json({ error: "Your role does not allow creating or editing activities." });
    return;
  }
  const parsed = ActivityInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid activity payload" });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const id = parsed.data.id || `act_${crypto4.randomUUID().slice(0, 10)}`;
  const existing = serverStore.findActivityById(id);
  if (existing && !canEditActivity(req.authUser, existing)) {
    res.status(403).json({ error: "You do not have permission to edit this activity." });
    return;
  }
  const activity = {
    id,
    ownerId: existing ? existing.ownerId : req.authUser.id,
    ownerName: existing ? existing.ownerName : req.authUser.displayName,
    orgId: existing ? existing.orgId : req.authUser.orgId,
    title: parsed.data.title,
    description: parsed.data.description,
    language: parsed.data.language,
    subject: parsed.data.subject,
    gradeLevel: parsed.data.gradeLevel,
    templateId: parsed.data.templateId,
    contentSchemaVersion: 1,
    content: parsed.data.content,
    settings: parsed.data.settings,
    visibility: parsed.data.visibility,
    status: parsed.data.status,
    version: existing ? existing.version + 1 : 1,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  const saved = serverStore.saveActivity(activity);
  serverStore.logAudit(req.authUser.id, "activity.save", "activity", saved.id);
  res.status(existing ? 200 : 201).json({ activity: saved });
});
app.delete("/api/v1/activities/:id", requireAuth, (req, res) => {
  const existing = serverStore.findActivityById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  if (!canDeleteActivity(req.authUser, existing)) {
    res.status(403).json({ error: "You do not have permission to delete this activity." });
    return;
  }
  serverStore.deleteActivityAdmin(req.params.id);
  serverStore.logAudit(req.authUser.id, "activity.delete", "activity", req.params.id);
  res.json({ ok: true });
});
app.get("/api/v1/classrooms", requireAuth, (req, res) => {
  res.json({ classrooms: serverStore.listClassrooms(req.authUser.id) });
});
app.post("/api/v1/classrooms", requireAuth, (req, res) => {
  if (!canManageClassrooms(req.authUser)) {
    res.status(403).json({ error: "Your role does not allow managing classrooms." });
    return;
  }
  const parsed = ClassroomInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid classroom" });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const classroom = {
    id: `cls_${crypto4.randomUUID().slice(0, 10)}`,
    ownerId: req.authUser.id,
    orgId: req.authUser.orgId,
    name: parsed.data.name,
    subject: parsed.data.subject,
    gradeLevel: parsed.data.gradeLevel,
    inviteCode: crypto4.randomBytes(3).toString("hex").toUpperCase(),
    students: [],
    createdAt: now,
    updatedAt: now
  };
  serverStore.saveClassroom(classroom);
  res.status(201).json({ classroom });
});
app.get("/api/v1/assignments", requireAuth, (req, res) => {
  res.json({ assignments: serverStore.listAssignments(req.authUser.id) });
});
app.post("/api/v1/assignments", requireAuth, (req, res) => {
  if (!canManageClassrooms(req.authUser)) {
    res.status(403).json({ error: "Your role does not allow setting assignments." });
    return;
  }
  const parsed = AssignmentInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid assignment" });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const assignment = {
    id: `asg_${crypto4.randomUUID().slice(0, 10)}`,
    ownerId: req.authUser.id,
    classroomId: parsed.data.classroomId,
    activityId: parsed.data.activityId,
    title: parsed.data.title,
    dueDate: parsed.data.dueDate,
    maxAttempts: parsed.data.maxAttempts,
    timeLimitSec: parsed.data.timeLimitSec,
    accessCode: parsed.data.accessCode,
    status: "active",
    createdAt: now,
    updatedAt: now
  };
  serverStore.saveAssignment(assignment);
  res.status(201).json({ assignment });
});
app.patch("/api/v1/assignments/:id/status", requireAuth, (req, res) => {
  if (!canManageClassrooms(req.authUser)) {
    res.status(403).json({ error: "Your role does not allow updating assignments." });
    return;
  }
  const { status } = req.body;
  if (status !== "active" && status !== "closed") {
    res.status(400).json({ error: "Status must be active or closed." });
    return;
  }
  const existing = serverStore.listAssignments(req.authUser.id).find((a) => a.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Assignment not found." });
    return;
  }
  const updated = {
    ...existing,
    status,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  serverStore.saveAssignment(updated);
  res.json({ assignment: updated });
});
app.get("/api/v1/admin/overview", requireAuth, (req, res) => {
  if (!canManageUsers(req.authUser)) {
    res.status(403).json({ error: "Administrator permission required." });
    return;
  }
  const isPlatform = isPlatformAdminUser(req.authUser);
  const allUsers = serverStore.listUsers().map(toSafeUser);
  const allActivities = serverStore.listAllActivities();
  const users = isPlatform ? allUsers : allUsers.filter(
    (u) => req.authUser.orgId && u.orgId === req.authUser.orgId || req.authUser.orgName && u.orgName === req.authUser.orgName || u.id === req.authUser.id
  );
  const activities = isPlatform ? allActivities : allActivities.filter(
    (a) => req.authUser.orgId && a.orgId === req.authUser.orgId || a.ownerId === req.authUser.id
  );
  res.json({
    users,
    activities,
    auditLogs: isPlatform ? serverStore.listAuditLogs(80) : [],
    assignableRoles: ALL_USER_ROLES.filter((r) => canAssignRole(req.authUser, r))
  });
});
app.patch("/api/v1/admin/users/:userId", requireAuth, (req, res) => {
  if (!canManageUsers(req.authUser)) {
    res.status(403).json({ error: "Administrator permission required." });
    return;
  }
  const parsed = AdminUserUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid user update payload" });
    return;
  }
  const target = serverStore.findUserById(req.params.userId);
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const isPlatform = isPlatformAdminUser(req.authUser);
  if (!isPlatform) {
    const sameOrg = req.authUser.orgId && target.orgId === req.authUser.orgId || req.authUser.orgName && target.orgName === req.authUser.orgName;
    if (!sameOrg || target.isPlatformAdmin) {
      res.status(403).json({ error: "You cannot manage accounts outside your organization." });
      return;
    }
  }
  if (parsed.data.role && !canAssignRole(req.authUser, parsed.data.role)) {
    res.status(403).json({ error: "You do not have permission to assign this role." });
    return;
  }
  if (parsed.data.status === "suspended" && target.id === req.authUser.id) {
    res.status(400).json({ error: "You cannot suspend your own account." });
    return;
  }
  if (target.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL && parsed.data.status === "suspended") {
    res.status(403).json({ error: "Root platform administrator cannot be suspended." });
    return;
  }
  const updated = serverStore.updateUserAdmin(target.id, {
    role: parsed.data.role,
    status: parsed.data.status,
    orgName: parsed.data.orgName
  });
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  serverStore.logAudit(req.authUser.id, "admin.user.update", "user", target.id);
  res.json({ user: toSafeUser(updated) });
});
app.patch("/api/v1/admin/activities/:activityId/moderate", requireAuth, (req, res) => {
  if (!canModerateContent(req.authUser)) {
    res.status(403).json({ error: "Moderator permission required." });
    return;
  }
  const parsed = AdminActivityModerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid moderation payload" });
    return;
  }
  const existing = serverStore.findActivityById(req.params.activityId);
  if (!existing) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  if (!isPlatformAdminUser(req.authUser) && existing.ownerId !== req.authUser.id && (!req.authUser.orgId || existing.orgId !== req.authUser.orgId)) {
    res.status(403).json({ error: "You can only moderate activities inside your organization." });
    return;
  }
  const updated = serverStore.moderateActivity(existing.id, parsed.data);
  serverStore.logAudit(req.authUser.id, "admin.activity.moderate", "activity", existing.id);
  res.json({ activity: updated });
});
app.delete("/api/v1/admin/activities/:activityId", requireAuth, (req, res) => {
  if (!canModerateContent(req.authUser)) {
    res.status(403).json({ error: "Moderator permission required." });
    return;
  }
  const existing = serverStore.findActivityById(req.params.activityId);
  if (!existing) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  if (!isPlatformAdminUser(req.authUser) && existing.ownerId !== req.authUser.id && (!req.authUser.orgId || existing.orgId !== req.authUser.orgId)) {
    res.status(403).json({ error: "You can only remove activities inside your organization." });
    return;
  }
  serverStore.deleteActivityAdmin(existing.id);
  serverStore.logAudit(req.authUser.id, "admin.activity.delete", "activity", existing.id);
  res.json({ ok: true });
});
app.get("/api/v1/submissions", requireAuth, (req, res) => {
  res.json({ submissions: serverStore.listSubmissions(req.authUser.id) });
});
app.post("/api/v1/submissions", (req, res) => {
  const parsed = SubmissionInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid submission payload" });
    return;
  }
  const submission = {
    id: `sub_${crypto4.randomUUID().slice(0, 10)}`,
    userId: req.authUser?.id ?? "guest",
    studentName: parsed.data.studentName,
    activityId: parsed.data.activityId,
    activityTitle: parsed.data.activityTitle,
    templateId: parsed.data.templateId,
    assignmentId: parsed.data.assignmentId,
    classroomId: parsed.data.classroomId,
    score: parsed.data.score,
    maxScore: parsed.data.maxScore,
    accuracy: parsed.data.accuracy,
    durationMs: parsed.data.durationMs,
    status: "completed",
    attempts: parsed.data.attempts,
    synced: true,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  serverStore.addSubmission(submission);
  res.status(201).json({ submission });
});
app.post("/api/v1/ai/generate", rateLimit(15), requireAuth, async (req, res) => {
  if (!canUseAiAssistant(req.authUser)) {
    res.status(403).json({ error: "Only educators and content creators can generate activities." });
    return;
  }
  const parsed = AiGenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid AI request" });
    return;
  }
  try {
    const data = await generateEducationalActivity({
      topic: parsed.data.topic,
      language: parsed.data.language,
      subject: parsed.data.subject,
      gradeLevel: parsed.data.gradeLevel,
      contentFamily: parsed.data.contentFamily,
      itemCount: parsed.data.itemCount,
      attachmentMimeType: parsed.data.attachmentMimeType,
      attachmentBase64: parsed.data.attachmentBase64,
      documentText: parsed.data.documentText
    });
    res.json({ generated: data });
  } catch (error) {
    const status = error.statusCode || 500;
    const message = error instanceof Error ? error.message : "AI generation failed";
    console.error("AI generation error:", error);
    res.status(status).json({ error: message });
  }
});
app.post("/api/v1/assets", rateLimit(20), requireAuth, async (req, res) => {
  if (!canCreateActivities(req.authUser)) {
    res.status(403).json({ error: "Educator role required to upload media assets." });
    return;
  }
  const { mimeType, base64Data, originalName } = req.body ?? {};
  if (typeof mimeType !== "string" || typeof base64Data !== "string") {
    res.status(400).json({ error: "mimeType and base64Data are required." });
    return;
  }
  try {
    const saved = await assetStorage.saveBase64Asset({
      mimeType,
      base64Data,
      originalName: typeof originalName === "string" ? originalName : "upload",
      ownerId: req.authUser?.id ?? "demo"
    });
    res.status(201).json({ asset: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
  }
});
app.get("/api/v1/assets/:filename", (req, res) => {
  const filePath = assetStorage.resolveAssetPath(req.params.filename);
  if (!filePath) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  res.sendFile(filePath);
});
app.get("/api/v1/billing/plans", (_req, res) => {
  res.json({ plans: SUBSCRIPTION_PLANS, invoices: getSampleInvoices() });
});
app.post("/api/v1/billing/checkout", (req, res) => {
  const planId = req.body?.planId;
  if (planId !== "free" && planId !== "educator_pro" && planId !== "institution") {
    res.status(400).json({ error: "Invalid subscription plan ID" });
    return;
  }
  const result = createCheckoutIntent(planId);
  if (result.status === "requires_provider_config") {
    res.status(501).json(result);
    return;
  }
  res.json(result);
});
app.use(
  (err, _req, res, _next) => {
    console.error("Unhandled API error:", err);
    if (res.headersSent) return;
    const status = err?.status ?? err?.statusCode ?? 500;
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(status).json({ error: message });
  }
);

// server/vercel.ts
async function handler(req, res) {
  try {
    await new Promise((resolve, reject) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      try {
        app(req, res, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("Vercel API handler error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: message }));
    }
  }
}
export {
  handler as default
};
