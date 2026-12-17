import type { Activity, AccountStatus, UserRole } from './types.js';

export const PLATFORM_ADMIN_EMAIL = 'abumahdi.harazi@gmail.com';

export const ALL_USER_ROLES: UserRole[] = [
  'teacher',
  'student',
  'trainer',
  'content_creator',
  'parent',
  'school_admin',
  'org_admin',
];

export const SELF_REGISTER_ROLES: UserRole[] = [
  'teacher',
  'student',
  'trainer',
  'content_creator',
  'parent',
];

export interface PermissionSubject {
  id: string;
  email?: string;
  role: UserRole;
  orgId?: string;
  orgName?: string;
  status?: AccountStatus;
  isPlatformAdmin?: boolean;
  isDemo?: boolean;
}

export function isActiveAccount(user: PermissionSubject | null | undefined): boolean {
  if (!user) return false;
  return user.status !== 'suspended';
}

export function isPlatformAdminUser(user: PermissionSubject | null | undefined): boolean {
  if (!user || user.isDemo) return false;
  if (user.isPlatformAdmin) return true;
  return (user.email ?? '').trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
}

export function isOrgAdminRole(role: UserRole): boolean {
  return role === 'school_admin' || role === 'org_admin';
}

export function isEducatorRole(role: UserRole): boolean {
  return (
    role === 'teacher' ||
    role === 'trainer' ||
    role === 'content_creator' ||
    role === 'school_admin' ||
    role === 'org_admin'
  );
}

export function isLearnerOnlyRole(role: UserRole): boolean {
  return role === 'student' || role === 'parent';
}

export function canCreateActivities(user: PermissionSubject | null | undefined): boolean {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  return isPlatformAdminUser(user) || isEducatorRole(user.role);
}

export function canDuplicateActivity(user: PermissionSubject | null | undefined): boolean {
  return canCreateActivities(user);
}

export function canManageClassrooms(user: PermissionSubject | null | undefined): boolean {
  return canCreateActivities(user);
}

export function canUseAiAssistant(user: PermissionSubject | null | undefined): boolean {
  return canCreateActivities(user);
}

export function canManageUsers(user: PermissionSubject | null | undefined): boolean {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  return isPlatformAdminUser(user) || isOrgAdminRole(user.role);
}

export function canModerateContent(user: PermissionSubject | null | undefined): boolean {
  return canManageUsers(user);
}

export function canEditActivity(
  user: PermissionSubject | null | undefined,
  activity: Pick<Activity, 'ownerId' | 'orgId'>,
): boolean {
  if (!user || user.isDemo || !isActiveAccount(user)) return false;
  if (isPlatformAdminUser(user)) return true;
  if (
    isOrgAdminRole(user.role) &&
    ((user.orgId && activity.orgId && user.orgId === activity.orgId) ||
      activity.ownerId === user.id)
  ) {
    return true;
  }
  return isEducatorRole(user.role) && activity.ownerId === user.id;
}

export function canDeleteActivity(
  user: PermissionSubject | null | undefined,
  activity: Pick<Activity, 'ownerId' | 'orgId'>,
): boolean {
  return canEditActivity(user, activity);
}

export function canAssignRole(
  actor: PermissionSubject | null | undefined,
  targetRole: UserRole,
): boolean {
  if (!actor || actor.isDemo || !isActiveAccount(actor)) return false;
  if (isPlatformAdminUser(actor)) return true;
  if (actor.role === 'org_admin') return true;
  if (actor.role === 'school_admin') return targetRole !== 'org_admin';
  return false;
}

export function getDefaultWorkspaceTab(user: PermissionSubject | null | undefined):
  | 'dashboard'
  | 'student_home' {
  if (!user) return 'student_home';
  if (isPlatformAdminUser(user) || isEducatorRole(user.role)) return 'dashboard';
  return 'student_home';
}
