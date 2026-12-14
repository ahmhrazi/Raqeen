import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  ActivityInputSchema,
  AiGenerateRequestSchema,
  AssignmentInputSchema,
  ClassroomInputSchema,
  LoginSchema,
  ProfileUpdateSchema,
  RegisterSchema,
  SubmissionInputSchema,
} from './shared/validation.ts';
import {
  attachAuth,
  clearSessionCookie,
  csrfProtection,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { generateEducationalActivity } from './server/ai.ts';
import { assetStorage } from './server/assets.ts';
import { createCheckoutIntent, getSampleInvoices, SUBSCRIPTION_PLANS } from './server/billing.ts';
import { serverStore } from './server/store.ts';
import type { Activity, Assignment, Classroom, GameSubmission } from './shared/types.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());
app.use(attachAuth);
app.use(csrfProtection);

// Lightweight sliding-window rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (bucket.count >= maxPerMin) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// --- Health ---
app.get('/api/v1/health', (_req, res) => {
  res.json({ ok: true, service: 'qalamplay-api', version: 'v1' });
});

// --- Auth & Account Routes ---
app.post('/api/v1/auth/register', rateLimit(20), (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details' });
    return;
  }
  const { email, password, displayName, role, language, orgName } = parsed.data;
  if (serverStore.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const user = serverStore.createUser({
    id,
    email: email.trim().toLowerCase(),
    passwordHash: hashPassword(password),
    displayName: displayName.trim(),
    role,
    orgName: orgName?.trim(),
    language,
    planTier: 'free',
    createdAt: new Date().toISOString(),
  });
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    orgId: user.orgId,
  });
  setSessionCookie(res, token);
  serverStore.logAudit(user.id, 'auth.register', 'user', user.id);
  res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      orgName: user.orgName,
      language: user.language,
      planTier: user.planTier,
      createdAt: user.createdAt,
    },
  });
});

app.post('/api/v1/auth/login', rateLimit(30), (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  const { email, password } = parsed.data;
  const user = serverStore.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    orgId: user.orgId,
  });
  setSessionCookie(res, token);
  serverStore.logAudit(user.id, 'auth.login', 'user', user.id);
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      orgName: user.orgName,
      language: user.language,
      planTier: user.planTier,
      createdAt: user.createdAt,
    },
  });
});

app.post('/api/v1/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/v1/auth/recover', rateLimit(10), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  // Never reveal whether an account exists
  res.json({
    ok: true,
    message: 'If an account matches this email, password recovery instructions have been queued.',
  });
});

app.get('/api/v1/auth/me', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const local = serverStore.findUserById(req.authUser.id);
  res.json({
    user: local
      ? {
          id: local.id,
          email: local.email,
          displayName: local.displayName,
          role: local.role,
          orgName: local.orgName,
          language: local.language,
          planTier: local.planTier,
          createdAt: local.createdAt,
        }
      : {
          id: req.authUser.id,
          email: req.authUser.email,
          displayName: req.authUser.displayName,
          role: req.authUser.role,
          language: 'en',
          planTier: 'free',
          createdAt: new Date().toISOString(),
        },
  });
});

app.patch('/api/v1/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update' });
    return;
  }
  const updated = serverStore.updateUser(req.authUser!.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Local user record not found' });
    return;
  }
  res.json({
    user: {
      id: updated.id,
      email: updated.email,
      displayName: updated.displayName,
      role: updated.role,
      orgName: updated.orgName,
      language: updated.language,
      planTier: updated.planTier,
      createdAt: updated.createdAt,
    },
  });
});

// --- Activities ---
app.get('/api/v1/activities', (req: AuthenticatedRequest, res) => {
  res.json({ activities: serverStore.listActivities(req.authUser?.id) });
});

app.post('/api/v1/activities', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ActivityInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid activity payload' });
    return;
  }
  const now = new Date().toISOString();
  const id = parsed.data.id || `act_${crypto.randomUUID().slice(0, 10)}`;
  const existing = serverStore
    .listActivities(req.authUser!.id)
    .find((a) => a.id === id && a.ownerId === req.authUser!.id);

  const activity: Activity = {
    id,
    ownerId: req.authUser!.id,
    ownerName: req.authUser!.displayName,
    orgId: req.authUser!.orgId,
    title: parsed.data.title,
    description: parsed.data.description,
    language: parsed.data.language,
    subject: parsed.data.subject,
    gradeLevel: parsed.data.gradeLevel,
    templateId: parsed.data.templateId as Activity['templateId'],
    contentSchemaVersion: 1,
    content: parsed.data.content as Activity['content'],
    settings: parsed.data.settings,
    visibility: parsed.data.visibility,
    status: parsed.data.status,
    version: existing ? existing.version + 1 : 1,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };
  const saved = serverStore.saveActivity(activity);
  serverStore.logAudit(req.authUser!.id, 'activity.save', 'activity', saved.id);
  res.status(existing ? 200 : 201).json({ activity: saved });
});

app.delete('/api/v1/activities/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = serverStore.deleteActivity(req.params.id, req.authUser!.id);
  if (!ok) {
    res.status(404).json({ error: 'Activity not found or unauthorized' });
    return;
  }
  serverStore.logAudit(req.authUser!.id, 'activity.delete', 'activity', req.params.id);
  res.json({ ok: true });
});

// --- Classrooms & Assignments ---
app.get('/api/v1/classrooms', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ classrooms: serverStore.listClassrooms(req.authUser!.id) });
});

app.post('/api/v1/classrooms', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = ClassroomInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid classroom' });
    return;
  }
  const now = new Date().toISOString();
  const classroom: Classroom = {
    id: `cls_${crypto.randomUUID().slice(0, 10)}`,
    ownerId: req.authUser!.id,
    orgId: req.authUser!.orgId,
    name: parsed.data.name,
    subject: parsed.data.subject,
    gradeLevel: parsed.data.gradeLevel,
    inviteCode: crypto.randomBytes(3).toString('hex').toUpperCase(),
    students: [],
    createdAt: now,
    updatedAt: now,
  };
  serverStore.saveClassroom(classroom);
  res.status(201).json({ classroom });
});

app.get('/api/v1/assignments', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ assignments: serverStore.listAssignments(req.authUser!.id) });
});

app.post('/api/v1/assignments', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = AssignmentInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid assignment' });
    return;
  }
  const now = new Date().toISOString();
  const assignment: Assignment = {
    id: `asg_${crypto.randomUUID().slice(0, 10)}`,
    ownerId: req.authUser!.id,
    classroomId: parsed.data.classroomId,
    activityId: parsed.data.activityId,
    title: parsed.data.title,
    dueDate: parsed.data.dueDate,
    maxAttempts: parsed.data.maxAttempts,
    timeLimitSec: parsed.data.timeLimitSec,
    accessCode: parsed.data.accessCode,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  serverStore.saveAssignment(assignment);
  res.status(201).json({ assignment });
});

// --- Submissions ---
app.get('/api/v1/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ submissions: serverStore.listSubmissions(req.authUser!.id) });
});

app.post('/api/v1/submissions', (req: AuthenticatedRequest, res) => {
  const parsed = SubmissionInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid submission payload' });
    return;
  }
  const submission: GameSubmission = {
    id: `sub_${crypto.randomUUID().slice(0, 10)}`,
    userId: req.authUser?.id ?? 'guest',
    studentName: parsed.data.studentName,
    activityId: parsed.data.activityId,
    activityTitle: parsed.data.activityTitle,
    templateId: parsed.data.templateId as GameSubmission['templateId'],
    assignmentId: parsed.data.assignmentId,
    classroomId: parsed.data.classroomId,
    score: parsed.data.score,
    maxScore: parsed.data.maxScore,
    accuracy: parsed.data.accuracy,
    durationMs: parsed.data.durationMs,
    status: 'completed',
    attempts: parsed.data.attempts,
    synced: true,
    createdAt: new Date().toISOString(),
  };
  serverStore.addSubmission(submission);
  res.status(201).json({ submission });
});

// --- Server-Side Gemini AI Assistant ---
app.post('/api/v1/ai/generate', rateLimit(15), async (req: AuthenticatedRequest, res) => {
  const parsed = AiGenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid AI request' });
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
      documentText: parsed.data.documentText,
    });
    res.json({ generated: data });
  } catch (error) {
    const status = (error as Error & { statusCode?: number }).statusCode || 500;
    const message = error instanceof Error ? error.message : 'AI generation failed';
    console.error('AI generation error:', error);
    res.status(status).json({ error: message });
  }
});

// --- Asset Upload & Retrieval ---
app.post('/api/v1/assets', rateLimit(20), async (req: AuthenticatedRequest, res) => {
  const { mimeType, base64Data, originalName } = req.body ?? {};
  if (typeof mimeType !== 'string' || typeof base64Data !== 'string') {
    res.status(400).json({ error: 'mimeType and base64Data are required.' });
    return;
  }
  try {
    const saved = await assetStorage.saveBase64Asset({
      mimeType,
      base64Data,
      originalName: typeof originalName === 'string' ? originalName : 'upload',
      ownerId: req.authUser?.id ?? 'demo',
    });
    res.status(201).json({ asset: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
  }
});

app.get('/api/v1/assets/:filename', (req, res) => {
  const filePath = assetStorage.resolveAssetPath(req.params.filename);
  if (!filePath) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  res.sendFile(filePath);
});

// --- Subscription & Billing ---
app.get('/api/v1/billing/plans', (_req, res) => {
  res.json({ plans: SUBSCRIPTION_PLANS, invoices: getSampleInvoices() });
});

app.post('/api/v1/billing/checkout', (req, res) => {
  const planId = req.body?.planId;
  if (planId !== 'free' && planId !== 'educator_pro' && planId !== 'institution') {
    res.status(400).json({ error: 'Invalid subscription plan ID' });
    return;
  }
  const result = createCheckoutIntent(planId);
  if (result.status === 'requires_provider_config') {
    res.status(501).json(result);
    return;
  }
  res.json(result);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QalamPlay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
