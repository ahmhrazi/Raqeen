import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const isVercel = Boolean(process.env.VERCEL);
const DATA_DIR = isVercel
    ? path.resolve('/tmp', '.data')
    : path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'qalamplay-store.json');
function loadDatabase() {
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        if (fs.existsSync(DATA_FILE)) {
            const raw = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(raw);
        }
    }
    catch {
        // fall through to clean in-memory db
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
        auditLogs: [],
    };
}
class ServerStore {
    db;
    constructor() {
        this.db = loadDatabase();
    }
    persist() {
        try {
            if (!fs.existsSync(DATA_DIR)) {
                fs.mkdirSync(DATA_DIR, { recursive: true });
            }
            const tmp = `${DATA_FILE}.tmp`;
            fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf8');
            fs.renameSync(tmp, DATA_FILE);
        }
        catch {
            // In serverless read-only environments, keep changes in-memory
        }
    }
    logAudit(actorId, action, targetType, targetId) {
        this.db.auditLogs.unshift({
            id: `aud_${crypto.randomUUID().slice(0, 8)}`,
            actorId,
            action,
            targetType,
            targetId,
            timestamp: new Date().toISOString(),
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
        if (!user)
            return undefined;
        if (patch.displayName !== undefined)
            user.displayName = patch.displayName;
        if (patch.language !== undefined)
            user.language = patch.language;
        if (patch.orgName !== undefined)
            user.orgName = patch.orgName;
        this.persist();
        return user;
    }
    updateUserAdmin(id, patch) {
        const user = this.db.users.find((u) => u.id === id);
        if (!user)
            return undefined;
        if (patch.role !== undefined)
            user.role = patch.role;
        if (patch.status !== undefined)
            user.status = patch.status;
        if (patch.orgName !== undefined)
            user.orgName = patch.orgName;
        if (patch.orgId !== undefined)
            user.orgId = patch.orgId;
        if (patch.isPlatformAdmin !== undefined)
            user.isPlatformAdmin = patch.isPlatformAdmin;
        this.persist();
        return user;
    }
    listActivities(ownerId) {
        return this.db.activities.filter((a) => (a.visibility === 'public' && a.status === 'published') || (ownerId && a.ownerId === ownerId));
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
        }
        else {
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
            createdAt: new Date().toISOString(),
            createdBy: activity.ownerId,
        });
        this.persist();
        return activity;
    }
    moderateActivity(id, patch) {
        const activity = this.db.activities.find((a) => a.id === id);
        if (!activity)
            return undefined;
        if (patch.visibility !== undefined)
            activity.visibility = patch.visibility;
        if (patch.status !== undefined)
            activity.status = patch.status;
        activity.updatedAt = new Date().toISOString();
        this.persist();
        return activity;
    }
    deleteActivity(id, ownerId) {
        const idx = this.db.activities.findIndex((a) => a.id === id && a.ownerId === ownerId);
        if (idx < 0)
            return false;
        this.db.activities.splice(idx, 1);
        this.persist();
        return true;
    }
    deleteActivityAdmin(id) {
        const idx = this.db.activities.findIndex((a) => a.id === id);
        if (idx < 0)
            return false;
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
        }
        else {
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
        }
        else {
            this.db.assignments.unshift(assignment);
        }
        this.persist();
        return assignment;
    }
    listSubmissions(userId) {
        if (!userId)
            return [];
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
}
export const serverStore = new ServerStore();
