import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_USER_ROLES,
  SELF_REGISTER_ROLES,
  canAssignRole,
  canCreateActivities,
  canDeleteActivity,
  canEditActivity,
  canManageClassrooms,
  canManageUsers,
  canModerateContent,
  canUseAiAssistant,
  getDefaultWorkspaceTab,
  isPlatformAdminUser,
} from '../shared/permissions.ts';
import type { PermissionSubject } from '../shared/permissions.ts';

const teacherA: PermissionSubject = { id: 't1', email: 't1@school.edu', role: 'teacher', orgId: 'org1', status: 'active' };
const student1: PermissionSubject = { id: 's1', email: 's1@school.edu', role: 'student', orgId: 'org1', status: 'active' };
const parent1: PermissionSubject = { id: 'p1', email: 'p1@school.edu', role: 'parent', status: 'active' };
const schoolAdmin1: PermissionSubject = { id: 'sa1', email: 'sa1@school.edu', role: 'school_admin', orgId: 'org1', status: 'active' };
const platformAdmin: PermissionSubject = { id: 'adm1', email: 'abumahdi.harazi@gmail.com', role: 'org_admin', status: 'active', isPlatformAdmin: true };
const suspendedTeacher: PermissionSubject = { id: 't2', email: 't2@school.edu', role: 'teacher', status: 'suspended' };

describe('RAQEN RBAC & Content Permissions', () => {
  it('keeps all 7 roles while restricting self-registration from admin escalation', () => {
    assert.equal(ALL_USER_ROLES.length, 7);
    assert.equal(SELF_REGISTER_ROLES.includes('school_admin'), false);
    assert.equal(SELF_REGISTER_ROLES.includes('org_admin'), false);
    assert.equal(SELF_REGISTER_ROLES.includes('student'), true);
    assert.equal(SELF_REGISTER_ROLES.includes('teacher'), true);
  });

  it('denies creation, editing, AI, classrooms, and admin access to students, parents, guests, and suspended accounts', () => {
    for (const subject of [null, undefined, student1, parent1, suspendedTeacher]) {
      assert.equal(canCreateActivities(subject), false);
      assert.equal(canManageClassrooms(subject), false);
      assert.equal(canUseAiAssistant(subject), false);
      assert.equal(canManageUsers(subject), false);
      assert.equal(canModerateContent(subject), false);
    }
    assert.equal(getDefaultWorkspaceTab(student1), 'student_home');
    assert.equal(getDefaultWorkspaceTab(parent1), 'student_home');
    assert.equal(getDefaultWorkspaceTab(teacherA), 'dashboard');
  });

  it('enforces activity ownership for educators and moderation authority for admins', () => {
    const activityOwnedByT1 = { ownerId: 't1', orgId: 'org1' };
    const activityOwnedByOther = { ownerId: 't99', orgId: 'org2' };

    assert.equal(canEditActivity(teacherA, activityOwnedByT1), true);
    assert.equal(canEditActivity(teacherA, activityOwnedByOther), false);
    assert.equal(canDeleteActivity(teacherA, activityOwnedByOther), false);

    assert.equal(canEditActivity(student1, activityOwnedByT1), false);
    assert.equal(canEditActivity(schoolAdmin1, activityOwnedByT1), true);
    assert.equal(canEditActivity(schoolAdmin1, activityOwnedByOther), false);

    assert.equal(isPlatformAdminUser(platformAdmin), true);
    assert.equal(canEditActivity(platformAdmin, activityOwnedByOther), true);
    assert.equal(canDeleteActivity(platformAdmin, activityOwnedByOther), true);
  });

  it('restricts role assignment capabilities accurately', () => {
    assert.equal(canAssignRole(teacherA, 'student'), false);
    assert.equal(canAssignRole(schoolAdmin1, 'teacher'), true);
    assert.equal(canAssignRole(schoolAdmin1, 'org_admin'), false);
    assert.equal(canAssignRole(platformAdmin, 'org_admin'), true);
  });
});
