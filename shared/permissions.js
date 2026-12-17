export const PLATFORM_ADMIN_EMAIL = 'abumahdi.harazi@gmail.com';
export const ALL_USER_ROLES = [
    'teacher',
    'student',
    'trainer',
    'content_creator',
    'parent',
    'school_admin',
    'org_admin',
];
export const SELF_REGISTER_ROLES = [
    'teacher',
    'student',
    'trainer',
    'content_creator',
    'parent',
];
export function isActiveAccount(user) {
    if (!user)
        return false;
    return user.status !== 'suspended';
}
export function isPlatformAdminUser(user) {
    if (!user || user.isDemo)
        return false;
    if (user.isPlatformAdmin)
        return true;
    return (user.email ?? '').trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
}
export function isOrgAdminRole(role) {
    return role === 'school_admin' || role === 'org_admin';
}
export function isEducatorRole(role) {
    return (role === 'teacher' ||
        role === 'trainer' ||
        role === 'content_creator' ||
        role === 'school_admin' ||
        role === 'org_admin');
}
export function isLearnerOnlyRole(role) {
    return role === 'student' || role === 'parent';
}
export function canCreateActivities(user) {
    if (!user || user.isDemo || !isActiveAccount(user))
        return false;
    return isPlatformAdminUser(user) || isEducatorRole(user.role);
}
export function canDuplicateActivity(user) {
    return canCreateActivities(user);
}
export function canManageClassrooms(user) {
    return canCreateActivities(user);
}
export function canUseAiAssistant(user) {
    return canCreateActivities(user);
}
export function canManageUsers(user) {
    if (!user || user.isDemo || !isActiveAccount(user))
        return false;
    return isPlatformAdminUser(user) || isOrgAdminRole(user.role);
}
export function canModerateContent(user) {
    return canManageUsers(user);
}
export function canEditActivity(user, activity) {
    if (!user || user.isDemo || !isActiveAccount(user))
        return false;
    if (isPlatformAdminUser(user))
        return true;
    if (isOrgAdminRole(user.role) &&
        ((user.orgId && activity.orgId && user.orgId === activity.orgId) ||
            activity.ownerId === user.id)) {
        return true;
    }
    return isEducatorRole(user.role) && activity.ownerId === user.id;
}
export function canDeleteActivity(user, activity) {
    return canEditActivity(user, activity);
}
export function canAssignRole(actor, targetRole) {
    if (!actor || actor.isDemo || !isActiveAccount(actor))
        return false;
    if (isPlatformAdminUser(actor))
        return true;
    if (actor.role === 'org_admin')
        return true;
    if (actor.role === 'school_admin')
        return targetRole !== 'org_admin';
    return false;
}
export function getDefaultWorkspaceTab(user) {
    if (!user)
        return 'student_home';
    if (isPlatformAdminUser(user) || isEducatorRole(user.role))
        return 'dashboard';
    return 'student_home';
}
