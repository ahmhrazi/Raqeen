import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express from 'express';
import cookieParser from 'cookie-parser';
import { ActivityInputSchema, AdminActivityModerateSchema, AdminUserUpdateSchema, AiGenerateRequestSchema, AssignmentInputSchema, ClassroomInputSchema, LoginSchema, ProfileUpdateSchema, RegisterSchema, SubmissionInputSchema, } from '../shared/validation.js';
import { ALL_USER_ROLES, PLATFORM_ADMIN_EMAIL, canAssignRole, canCreateActivities, canDeleteActivity, canEditActivity, canManageClassrooms, canManageUsers, canModerateContent, canUseAiAssistant, isPlatformAdminUser, } from '../shared/permissions.js';
import { attachAuth, clearSessionCookie, csrfProtection, hashPassword, requireAuth, setSessionCookie, signSessionToken, verifyPassword, } from './auth.js';
import { generateEducationalActivity } from './ai.js';
import { assetStorage } from './assets.js';
import { createCheckoutIntent, getSampleInvoices, SUBSCRIPTION_PLANS } from './billing.js';
import { serverStore } from './store.js';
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
        status: user.status ?? 'active',
        isPlatformAdmin,
        createdAt: user.createdAt,
    };
}
dotenv.config();
export const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());
app.use(attachAuth);
app.use(csrfProtection);
// Lightweight sliding-window rate limiter per IP
const rateBuckets = new Map();
function rateLimit(maxPerMin) {
    return (req, res, next) => {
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
    const normalizedEmail = email.trim().toLowerCase();
    if (serverStore.findUserByEmail(normalizedEmail)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
    }
    const isRootAdmin = normalizedEmail === PLATFORM_ADMIN_EMAIL;
    const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
    const user = serverStore.createUser({
        id,
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        displayName: displayName.trim(),
        role: isRootAdmin ? 'org_admin' : role,
        orgName: orgName?.trim(),
        language,
        planTier: 'free',
        status: 'active',
        isPlatformAdmin: isRootAdmin,
        createdAt: new Date().toISOString(),
    });
    const token = signSessionToken({
        userId: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        orgId: user.orgId,
        isPlatformAdmin: user.isPlatformAdmin,
    });
    setSessionCookie(res, token);
    serverStore.logAudit(user.id, 'auth.register', 'user', user.id);
    res.status(201).json({
        token,
        user: toSafeUser(user),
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
    if (user.status === 'suspended') {
        res.status(403).json({ error: 'Account is suspended. Please contact your platform administrator.' });
        return;
    }
    const token = signSessionToken({
        userId: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        orgId: user.orgId,
        isPlatformAdmin: Boolean(user.isPlatformAdmin || user.email.toLowerCase() === PLATFORM_ADMIN_EMAIL),
    });
    setSessionCookie(res, token);
    serverStore.logAudit(user.id, 'auth.login', 'user', user.id);
    res.json({
        token,
        user: toSafeUser(user),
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
    res.json({
        ok: true,
        message: 'If an account matches this email, password recovery instructions have been queued.',
    });
});
app.get('/api/v1/auth/me', (req, res) => {
    const hasPlatformAdmin = serverStore.hasPlatformAdmin();
    if (!req.authUser) {
        res.json({ authenticated: false, user: null, hasPlatformAdmin });
        return;
    }
    const local = serverStore.findUserById(req.authUser.id);
    res.json({
        authenticated: true,
        hasPlatformAdmin,
        user: local
            ? toSafeUser(local)
            : {
                id: req.authUser.id,
                email: req.authUser.email,
                displayName: req.authUser.displayName,
                role: req.authUser.role,
                orgId: req.authUser.orgId,
                orgName: req.authUser.orgName,
                language: 'ar',
                planTier: 'free',
                status: req.authUser.status,
                isPlatformAdmin: req.authUser.isPlatformAdmin,
                createdAt: new Date().toISOString(),
            },
    });
});
app.post('/api/v1/auth/claim-admin', requireAuth, (req, res) => {
    const authUser = req.authUser;
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    const canClaimFirstRun = !serverStore.hasPlatformAdmin();
    const matchesRootEmail = authUser.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
    const matchesPasscode = Boolean(envPasscode) && passcode === envPasscode;
    if (!canClaimFirstRun && !matchesRootEmail && !matchesPasscode) {
        res.status(403).json({ error: 'Platform administrator has already been configured.' });
        return;
    }
    const local = serverStore.findUserById(authUser.id);
    if (!local) {
        res.status(404).json({ error: 'Local user record not found.' });
        return;
    }
    const updated = serverStore.updateUserAdmin(local.id, {
        role: 'org_admin',
        isPlatformAdmin: true,
        status: 'active',
    });
    if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
    }
    const token = signSessionToken({
        userId: updated.id,
        email: updated.email,
        displayName: updated.displayName,
        role: updated.role,
        orgId: updated.orgId,
        isPlatformAdmin: true,
    });
    setSessionCookie(res, token);
    serverStore.logAudit(updated.id, 'auth.claim_admin', 'user', updated.id);
    res.json({ token, user: toSafeUser(updated) });
});
app.patch('/api/v1/auth/profile', requireAuth, (req, res) => {
    const parsed = ProfileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update' });
        return;
    }
    const updated = serverStore.updateUser(req.authUser.id, parsed.data);
    if (!updated) {
        res.status(404).json({ error: 'Local user record not found' });
        return;
    }
    res.json({
        user: toSafeUser(updated),
    });
});
// --- Activities ---
app.get('/api/v1/activities', (req, res) => {
    if (canModerateContent(req.authUser)) {
        const all = serverStore.listAllActivities();
        if (isPlatformAdminUser(req.authUser)) {
            res.json({ activities: all });
            return;
        }
        res.json({
            activities: all.filter((a) => (a.visibility === 'public' && a.status === 'published') ||
                a.ownerId === req.authUser.id ||
                (req.authUser.orgId && a.orgId === req.authUser.orgId)),
        });
        return;
    }
    res.json({ activities: serverStore.listActivities(req.authUser?.id) });
});
app.post('/api/v1/activities', requireAuth, (req, res) => {
    if (!canCreateActivities(req.authUser)) {
        res.status(403).json({ error: 'Your role does not allow creating or editing activities.' });
        return;
    }
    const parsed = ActivityInputSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid activity payload' });
        return;
    }
    const now = new Date().toISOString();
    const id = parsed.data.id || `act_${crypto.randomUUID().slice(0, 10)}`;
    const existing = serverStore.findActivityById(id);
    if (existing && !canEditActivity(req.authUser, existing)) {
        res.status(403).json({ error: 'You do not have permission to edit this activity.' });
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
        updatedAt: now,
    };
    const saved = serverStore.saveActivity(activity);
    serverStore.logAudit(req.authUser.id, 'activity.save', 'activity', saved.id);
    res.status(existing ? 200 : 201).json({ activity: saved });
});
app.delete('/api/v1/activities/:id', requireAuth, (req, res) => {
    const existing = serverStore.findActivityById(req.params.id);
    if (!existing) {
        res.status(404).json({ error: 'Activity not found' });
        return;
    }
    if (!canDeleteActivity(req.authUser, existing)) {
        res.status(403).json({ error: 'You do not have permission to delete this activity.' });
        return;
    }
    serverStore.deleteActivityAdmin(req.params.id);
    serverStore.logAudit(req.authUser.id, 'activity.delete', 'activity', req.params.id);
    res.json({ ok: true });
});
// --- Classrooms & Assignments ---
app.get('/api/v1/classrooms', requireAuth, (req, res) => {
    res.json({ classrooms: serverStore.listClassrooms(req.authUser.id) });
});
app.post('/api/v1/classrooms', requireAuth, (req, res) => {
    if (!canManageClassrooms(req.authUser)) {
        res.status(403).json({ error: 'Your role does not allow managing classrooms.' });
        return;
    }
    const parsed = ClassroomInputSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid classroom' });
        return;
    }
    const now = new Date().toISOString();
    const classroom = {
        id: `cls_${crypto.randomUUID().slice(0, 10)}`,
        ownerId: req.authUser.id,
        orgId: req.authUser.orgId,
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
app.get('/api/v1/assignments', requireAuth, (req, res) => {
    res.json({ assignments: serverStore.listAssignments(req.authUser.id) });
});
app.post('/api/v1/assignments', requireAuth, (req, res) => {
    if (!canManageClassrooms(req.authUser)) {
        res.status(403).json({ error: 'Your role does not allow setting assignments.' });
        return;
    }
    const parsed = AssignmentInputSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid assignment' });
        return;
    }
    const now = new Date().toISOString();
    const assignment = {
        id: `asg_${crypto.randomUUID().slice(0, 10)}`,
        ownerId: req.authUser.id,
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
app.patch('/api/v1/assignments/:id/status', requireAuth, (req, res) => {
    if (!canManageClassrooms(req.authUser)) {
        res.status(403).json({ error: 'Your role does not allow updating assignments.' });
        return;
    }
    const { status } = req.body;
    if (status !== 'active' && status !== 'closed') {
        res.status(400).json({ error: 'Status must be active or closed.' });
        return;
    }
    const existing = serverStore
        .listAssignments(req.authUser.id)
        .find((a) => a.id === req.params.id);
    if (!existing) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
    }
    const updated = {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
    };
    serverStore.saveAssignment(updated);
    res.json({ assignment: updated });
});
// --- Admin Governance & Content Moderation ---
app.get('/api/v1/admin/overview', requireAuth, (req, res) => {
    if (!canManageUsers(req.authUser)) {
        res.status(403).json({ error: 'Administrator permission required.' });
        return;
    }
    const isPlatform = isPlatformAdminUser(req.authUser);
    const allUsers = serverStore.listUsers().map(toSafeUser);
    const allActivities = serverStore.listAllActivities();
    const users = isPlatform
        ? allUsers
        : allUsers.filter((u) => (req.authUser.orgId && u.orgId === req.authUser.orgId) ||
            (req.authUser.orgName && u.orgName === req.authUser.orgName) ||
            u.id === req.authUser.id);
    const activities = isPlatform
        ? allActivities
        : allActivities.filter((a) => (req.authUser.orgId && a.orgId === req.authUser.orgId) ||
            a.ownerId === req.authUser.id);
    res.json({
        users,
        activities,
        auditLogs: isPlatform ? serverStore.listAuditLogs(80) : [],
        assignableRoles: ALL_USER_ROLES.filter((r) => canAssignRole(req.authUser, r)),
    });
});
app.patch('/api/v1/admin/users/:userId', requireAuth, (req, res) => {
    if (!canManageUsers(req.authUser)) {
        res.status(403).json({ error: 'Administrator permission required.' });
        return;
    }
    const parsed = AdminUserUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid user update payload' });
        return;
    }
    const target = serverStore.findUserById(req.params.userId);
    if (!target) {
        res.status(404).json({ error: 'User not found' });
        return;
    }
    const isPlatform = isPlatformAdminUser(req.authUser);
    if (!isPlatform) {
        const sameOrg = (req.authUser.orgId && target.orgId === req.authUser.orgId) ||
            (req.authUser.orgName && target.orgName === req.authUser.orgName);
        if (!sameOrg || target.isPlatformAdmin) {
            res.status(403).json({ error: 'You cannot manage accounts outside your organization.' });
            return;
        }
    }
    if (parsed.data.role && !canAssignRole(req.authUser, parsed.data.role)) {
        res.status(403).json({ error: 'You do not have permission to assign this role.' });
        return;
    }
    if (parsed.data.status === 'suspended' && target.id === req.authUser.id) {
        res.status(400).json({ error: 'You cannot suspend your own account.' });
        return;
    }
    if (target.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL && parsed.data.status === 'suspended') {
        res.status(403).json({ error: 'Root platform administrator cannot be suspended.' });
        return;
    }
    const updated = serverStore.updateUserAdmin(target.id, {
        role: parsed.data.role,
        status: parsed.data.status,
        orgName: parsed.data.orgName,
    });
    if (!updated) {
        res.status(404).json({ error: 'User not found' });
        return;
    }
    serverStore.logAudit(req.authUser.id, 'admin.user.update', 'user', target.id);
    res.json({ user: toSafeUser(updated) });
});
app.patch('/api/v1/admin/activities/:activityId/moderate', requireAuth, (req, res) => {
    if (!canModerateContent(req.authUser)) {
        res.status(403).json({ error: 'Moderator permission required.' });
        return;
    }
    const parsed = AdminActivityModerateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid moderation payload' });
        return;
    }
    const existing = serverStore.findActivityById(req.params.activityId);
    if (!existing) {
        res.status(404).json({ error: 'Activity not found' });
        return;
    }
    if (!isPlatformAdminUser(req.authUser) && existing.ownerId !== req.authUser.id && (!req.authUser.orgId || existing.orgId !== req.authUser.orgId)) {
        res.status(403).json({ error: 'You can only moderate activities inside your organization.' });
        return;
    }
    const updated = serverStore.moderateActivity(existing.id, parsed.data);
    serverStore.logAudit(req.authUser.id, 'admin.activity.moderate', 'activity', existing.id);
    res.json({ activity: updated });
});
app.delete('/api/v1/admin/activities/:activityId', requireAuth, (req, res) => {
    if (!canModerateContent(req.authUser)) {
        res.status(403).json({ error: 'Moderator permission required.' });
        return;
    }
    const existing = serverStore.findActivityById(req.params.activityId);
    if (!existing) {
        res.status(404).json({ error: 'Activity not found' });
        return;
    }
    if (!isPlatformAdminUser(req.authUser) && existing.ownerId !== req.authUser.id && (!req.authUser.orgId || existing.orgId !== req.authUser.orgId)) {
        res.status(403).json({ error: 'You can only remove activities inside your organization.' });
        return;
    }
    serverStore.deleteActivityAdmin(existing.id);
    serverStore.logAudit(req.authUser.id, 'admin.activity.delete', 'activity', existing.id);
    res.json({ ok: true });
});
// --- Submissions ---
app.get('/api/v1/submissions', requireAuth, (req, res) => {
    res.json({ submissions: serverStore.listSubmissions(req.authUser.id) });
});
app.post('/api/v1/submissions', (req, res) => {
    const parsed = SubmissionInputSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid submission payload' });
        return;
    }
    const submission = {
        id: `sub_${crypto.randomUUID().slice(0, 10)}`,
        userId: req.authUser?.id ?? 'guest',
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
        status: 'completed',
        attempts: parsed.data.attempts,
        synced: true,
        createdAt: new Date().toISOString(),
    };
    serverStore.addSubmission(submission);
    res.status(201).json({ submission });
});
// --- Server-Side Gemini AI Assistant ---
app.post('/api/v1/ai/generate', rateLimit(15), requireAuth, async (req, res) => {
    if (!canUseAiAssistant(req.authUser)) {
        res.status(403).json({ error: 'Only educators and content creators can generate activities.' });
        return;
    }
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
    }
    catch (error) {
        const status = error.statusCode || 500;
        const message = error instanceof Error ? error.message : 'AI generation failed';
        console.error('AI generation error:', error);
        res.status(status).json({ error: message });
    }
});
// --- Asset Upload & Retrieval ---
app.post('/api/v1/assets', rateLimit(20), requireAuth, async (req, res) => {
    if (!canCreateActivities(req.authUser)) {
        res.status(403).json({ error: 'Educator role required to upload media assets.' });
        return;
    }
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
    }
    catch (err) {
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
// Global API JSON error handler (prevents HTML/plain-text error pages on unhandled errors)
app.use((err, _req, res, _next) => {
    console.error('Unhandled API error:', err);
    if (res.headersSent)
        return;
    const status = err?.status ??
        err?.statusCode ??
        500;
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(status).json({ error: message });
});
