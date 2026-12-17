import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountStatus,
  Activity,
  ActivityVersion,
  Assignment,
  Classroom,
  Collection,
  GameSubmission,
  NotificationItem,
  Organization,
  UserRole,
} from '../shared/types.js';

export interface StoredUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  role: UserRole;
  orgId?: string;
  orgName?: string;
  language: 'en' | 'ar';
  planTier: 'free' | 'educator_pro' | 'institution';
  status?: AccountStatus;
  isPlatformAdmin?: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  timestamp: string;
}

interface PersistedDatabase {
  users: StoredUserRecord[];
  organizations: Organization[];
  activities: Activity[];
  activityVersions: ActivityVersion[];
  classrooms: Classroom[];
  assignments: Assignment[];
  submissions: GameSubmission[];
  collections: Collection[];
  notifications: NotificationItem[];
  auditLogs: AuditLogRecord[];
}

const isVercel = Boolean(process.env.VERCEL);
const DATA_DIR = isVercel
  ? path.resolve('/tmp', '.data')
  : path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'qalamplay-store.json');

function loadDatabase(): PersistedDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(raw) as PersistedDatabase;
    }
  } catch {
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
  private db: PersistedDatabase;

  constructor() {
    this.db = loadDatabase();
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch {
      // In serverless read-only environments, keep changes in-memory
    }
  }

  logAudit(actorId: string, action: string, targetType: string, targetId: string): void {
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

  findUserByEmail(email: string): StoredUserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  findUserById(id: string): StoredUserRecord | undefined {
    return this.db.users.find((u) => u.id === id);
  }

  listUsers(): StoredUserRecord[] {
    return this.db.users;
  }

  hasPlatformAdmin(): boolean {
    return this.db.users.some((u) => Boolean(u.isPlatformAdmin));
  }

  createUser(user: StoredUserRecord): StoredUserRecord {
    this.db.users.push(user);
    this.persist();
    return user;
  }

  updateUser(id: string, patch: Partial<Pick<StoredUserRecord, 'displayName' | 'language' | 'orgName'>>): StoredUserRecord | undefined {
    const user = this.db.users.find((u) => u.id === id);
    if (!user) return undefined;
    if (patch.displayName !== undefined) user.displayName = patch.displayName;
    if (patch.language !== undefined) user.language = patch.language;
    if (patch.orgName !== undefined) user.orgName = patch.orgName;
    this.persist();
    return user;
  }

  updateUserAdmin(
    id: string,
    patch: Partial<Pick<StoredUserRecord, 'role' | 'status' | 'orgName' | 'orgId' | 'isPlatformAdmin'>>,
  ): StoredUserRecord | undefined {
    const user = this.db.users.find((u) => u.id === id);
    if (!user) return undefined;
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.status !== undefined) user.status = patch.status;
    if (patch.orgName !== undefined) user.orgName = patch.orgName;
    if (patch.orgId !== undefined) user.orgId = patch.orgId;
    if (patch.isPlatformAdmin !== undefined) user.isPlatformAdmin = patch.isPlatformAdmin;
    this.persist();
    return user;
  }

  listActivities(ownerId?: string): Activity[] {
    return this.db.activities.filter(
      (a) => (a.visibility === 'public' && a.status === 'published') || (ownerId && a.ownerId === ownerId),
    );
  }

  listAllActivities(): Activity[] {
    return this.db.activities;
  }

  findActivityById(id: string): Activity | undefined {
    return this.db.activities.find((a) => a.id === id);
  }

  saveActivity(activity: Activity): Activity {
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
      createdAt: new Date().toISOString(),
      createdBy: activity.ownerId,
    });
    this.persist();
    return activity;
  }

  moderateActivity(
    id: string,
    patch: Partial<Pick<Activity, 'visibility' | 'status'>>,
  ): Activity | undefined {
    const activity = this.db.activities.find((a) => a.id === id);
    if (!activity) return undefined;
    if (patch.visibility !== undefined) activity.visibility = patch.visibility;
    if (patch.status !== undefined) activity.status = patch.status;
    activity.updatedAt = new Date().toISOString();
    this.persist();
    return activity;
  }

  deleteActivity(id: string, ownerId: string): boolean {
    const idx = this.db.activities.findIndex((a) => a.id === id && a.ownerId === ownerId);
    if (idx < 0) return false;
    this.db.activities.splice(idx, 1);
    this.persist();
    return true;
  }

  deleteActivityAdmin(id: string): boolean {
    const idx = this.db.activities.findIndex((a) => a.id === id);
    if (idx < 0) return false;
    this.db.activities.splice(idx, 1);
    this.persist();
    return true;
  }

  listAuditLogs(limit = 100): AuditLogRecord[] {
    return this.db.auditLogs.slice(0, limit);
  }

  listClassrooms(ownerId: string): Classroom[] {
    return this.db.classrooms.filter((c) => c.ownerId === ownerId);
  }

  saveClassroom(classroom: Classroom): Classroom {
    const idx = this.db.classrooms.findIndex((c) => c.id === classroom.id);
    if (idx >= 0) {
      this.db.classrooms[idx] = classroom;
    } else {
      this.db.classrooms.unshift(classroom);
    }
    this.persist();
    return classroom;
  }

  listAssignments(ownerId: string): Assignment[] {
    return this.db.assignments.filter((a) => a.ownerId === ownerId);
  }

  saveAssignment(assignment: Assignment): Assignment {
    const idx = this.db.assignments.findIndex((a) => a.id === assignment.id);
    if (idx >= 0) {
      this.db.assignments[idx] = assignment;
    } else {
      this.db.assignments.unshift(assignment);
    }
    this.persist();
    return assignment;
  }

  listSubmissions(userId?: string): GameSubmission[] {
    if (!userId) return [];
    return this.db.submissions.filter((s) => s.userId === userId);
  }

  addSubmission(sub: GameSubmission): GameSubmission {
    this.db.submissions.unshift(sub);
    this.persist();
    return sub;
  }

  listNotifications(userId: string): NotificationItem[] {
    return this.db.notifications.filter((n) => n.userId === userId);
  }

  addNotification(n: NotificationItem): NotificationItem {
    this.db.notifications.unshift(n);
    this.persist();
    return n;
  }
}

export const serverStore = new ServerStore();
