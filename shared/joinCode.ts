import type { Activity, Assignment, Classroom } from './types.ts';

export type JoinResolutionResult =
  | {
      ok: true;
      activity: Activity;
      assignment?: Assignment;
      classroom?: Classroom;
    }
  | {
      ok: false;
      errorAr: string;
      errorEn: string;
    };

/**
 * Resolves a student/classroom/assignment join code into a playable activity.
 * Supports:
 * 1. Assignment accessCode or assignment id
 * 2. Classroom inviteCode (e.g. BIO7B4, ARB5A9) -> picks active assignment in that classroom
 * 3. Direct public activity id
 */
export function resolveJoinTarget(
  rawCode: string,
  classrooms: Classroom[],
  assignments: Assignment[],
  activities: Activity[],
): JoinResolutionResult {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return {
      ok: false,
      errorAr: 'يرجى إدخال رمز الفصل أو النشاط أولاً.',
      errorEn: 'Please enter a classroom or activity code first.',
    };
  }

  // 1. Check direct assignment accessCode or id
  const matchedAssignment = assignments.find(
    (asg) =>
      (asg.accessCode && asg.accessCode.trim().toUpperCase() === normalized) ||
      asg.id.trim().toUpperCase() === normalized,
  );
  if (matchedAssignment) {
    const act = activities.find((a) => a.id === matchedAssignment.activityId);
    const cls = classrooms.find((c) => c.id === matchedAssignment.classroomId);
    if (act) {
      return { ok: true, activity: act, assignment: matchedAssignment, classroom: cls };
    }
  }

  // 2. Check classroom inviteCode
  const matchedClassroom = classrooms.find(
    (cls) => cls.inviteCode.trim().toUpperCase() === normalized,
  );
  if (matchedClassroom) {
    const classAsg = assignments.find(
      (asg) => asg.classroomId === matchedClassroom.id && asg.status === 'active',
    ) ?? assignments.find((asg) => asg.classroomId === matchedClassroom.id);

    if (classAsg) {
      const act = activities.find((a) => a.id === classAsg.activityId);
      if (act) {
        return { ok: true, activity: act, assignment: classAsg, classroom: matchedClassroom };
      }
    }

    const subjectAct =
      activities.find((a) => a.subject === matchedClassroom.subject) ?? activities[0];
    if (subjectAct) {
      return { ok: true, activity: subjectAct, classroom: matchedClassroom };
    }
  }

  // 3. Check direct activity id
  const matchedActivity = activities.find(
    (act) => act.id.trim().toUpperCase() === normalized,
  );
  if (matchedActivity) {
    return { ok: true, activity: matchedActivity };
  }

  return {
    ok: false,
    errorAr: 'لم يتم العثور على نشاط مطابق لهذا الرمز. جرّب مثلاً: BIO7B4 أو ARB5A9.',
    errorEn: 'No matching activity found for this code. Try BIO7B4 or ARB5A9.',
  };
}
