import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ClipboardCopy,
  GraduationCap,
  Lock,
  MessageCircle,
  Play,
  Plus,
  Send,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  GameSubmission,
  LanguageCode,
} from '../../../shared/types.ts';

interface ClassroomsViewProps {
  uiLang: LanguageCode;
  userId: string;
  classrooms: Classroom[];
  assignments: Assignment[];
  activities: Activity[];
  submissions: GameSubmission[];
  onCreateClassroom: (input: { name: string; subject: string; gradeLevel: string }) => Promise<void>;
  onAddStudent: (classroomId: string, student: { name: string; email?: string }) => Promise<void>;
  onCreateAssignment: (input: {
    classroomId: string;
    activityId: string;
    title: string;
    dueDate?: string;
    maxAttempts: number;
    timeLimitSec?: number;
    accessCode?: string;
  }) => Promise<void>;
  onToggleAssignmentStatus?: (assignmentId: string, newStatus: 'active' | 'closed') => Promise<void>;
  onLaunchAssignment: (activity: Activity, assignment: Assignment) => void;
}

export const ClassroomsView: React.FC<ClassroomsViewProps> = ({
  uiLang,
  classrooms,
  assignments,
  activities,
  submissions,
  onCreateClassroom,
  onAddStudent,
  onCreateAssignment,
  onToggleAssignmentStatus,
  onLaunchAssignment,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [selectedClassId, setSelectedClassId] = useState<string>(classrooms[0]?.id ?? '');
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showCreateAssignment, setShowCreateAssignment] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Classroom form
  const [className, setClassName] = useState('');
  const [classSubject, setClassSubject] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [submittingClass, setSubmittingClass] = useState(false);

  // Enroll student form
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');

  // Assignment form
  const [asgActivityId, setAsgActivityId] = useState(activities[0]?.id ?? '');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDueDate, setAsgDueDate] = useState('');
  const [asgMaxAttempts, setAsgMaxAttempts] = useState(3);
  const [asgTimeLimitMin, setAsgTimeLimitMin] = useState(5);
  const [asgAccessCode, setAsgAccessCode] = useState('');
  const [submittingAsg, setSubmittingAsg] = useState(false);

  const selectedClass = useMemo(
    () => classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0] ?? null,
    [classrooms, selectedClassId],
  );

  const classAssignments = useMemo(() => {
    if (!selectedClass) return [];
    return assignments.filter((a) => a.classroomId === selectedClass.id);
  }, [assignments, selectedClass]);

  const classSubmissions = useMemo(() => {
    if (!selectedClass) return [];
    return submissions.filter((s) => s.classroomId === selectedClass.id);
  }, [submissions, selectedClass]);

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard might be blocked in headless environments
    }
    setCopiedCode(key);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const buildClassroomShareText = (cls: Classroom) => {
    const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    if (isAr) {
      return `أهلاً بكم طلابي في فصل "${cls.name}" (${cls.subject} - ${cls.gradeLevel}) على منصة راقين.\nرمز الانضمام للفصل: ${cls.inviteCode}\nرابط الدخول: ${appOrigin}`;
    }
    return `Welcome to "${cls.name}" (${cls.subject} - ${cls.gradeLevel}) on Raqen.\nClassroom Join Code: ${cls.inviteCode}\nLink: ${appOrigin}`;
  };

  const buildAssignmentSharePayload = (cls: Classroom, asg: Assignment) => {
    const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${appOrigin}/?play=${encodeURIComponent(asg.activityId)}&assignment=${encodeURIComponent(asg.id)}`;
    const duePart = asg.dueDate
      ? isAr
        ? `\nآخر موعد للتسليم: ${asg.dueDate}`
        : `\nDue Date: ${asg.dueDate}`
      : '';
    const codePart = asg.accessCode
      ? isAr
        ? `\nرمز الدخول للواجب: ${asg.accessCode}`
        : `\nAccess Code: ${asg.accessCode}`
      : '';
    const text = isAr
      ? `واجب صفي جديد في فصل "${cls.name}":\n📚 ${asg.title}${duePart}${codePart}\nعدد المحاولات المسموحة: ${asg.maxAttempts}\nابدأ الحل مباشرة من الرابط:\n${link}`
      : `New assignment in "${cls.name}":\n📚 ${asg.title}${duePart}${codePart}\nMax Attempts: ${asg.maxAttempts}\nOpen assignment:\n${link}`;
    return { link, text };
  };

  const handleCreateClassroomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (className.trim().length < 2 || !classSubject.trim() || !classGrade.trim()) {
      setErrorMsg(isAr ? 'يرجى تعبئة اسم الفصل والمادة والمرحلة.' : 'Please enter class name, subject, and grade level.');
      return;
    }
    setErrorMsg(null);
    setSubmittingClass(true);
    try {
      await onCreateClassroom({
        name: className.trim(),
        subject: classSubject.trim(),
        gradeLevel: classGrade.trim(),
      });
      setClassName('');
      setClassSubject('');
      setClassGrade('');
      setShowCreateClass(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setSubmittingClass(false);
    }
  };

  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !studentName.trim()) return;
    setErrorMsg(null);
    try {
      await onAddStudent(selectedClass.id, {
        name: studentName.trim(),
        email: studentEmail.trim() || undefined,
      });
      setStudentName('');
      setStudentEmail('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    }
  };

  const handleCreateAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !asgActivityId) return;
    const chosenAct = activities.find((a) => a.id === asgActivityId);
    const title = asgTitle.trim() || chosenAct?.title || (isAr ? 'واجب صفي' : 'Assignment');
    setErrorMsg(null);
    setSubmittingAsg(true);
    try {
      await onCreateAssignment({
        classroomId: selectedClass.id,
        activityId: asgActivityId,
        title,
        dueDate: asgDueDate || undefined,
        maxAttempts: Math.max(1, asgMaxAttempts),
        timeLimitSec: asgTimeLimitMin > 0 ? asgTimeLimitMin * 60 : undefined,
        accessCode: asgAccessCode.trim() || undefined,
      });
      setAsgTitle('');
      setAsgAccessCode('');
      setShowCreateAssignment(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setSubmittingAsg(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{dict.classroomsTitle}</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? 'إدارة الفصول الدراسية وقوائم الطلاب وتعيين الأنشطة التفاعلية ومتابعة التسليمات.'
              : 'Organize student rosters, share classroom invite codes, and assign interactive activities with attempt limits.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowCreateClass((v) => !v);
              setShowCreateAssignment(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            {dict.createClass}
          </button>
          {selectedClass && (
            <button
              type="button"
              onClick={() => {
                setShowCreateAssignment((v) => !v);
                setShowCreateClass(false);
                if (!asgActivityId && activities[0]) setAsgActivityId(activities[0].id);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <Calendar className="h-4 w-4 text-teal-600" />
              {dict.createAssignment}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Create Classroom Panel */}
      {showCreateClass && (
        <form
          onSubmit={handleCreateClassroomSubmit}
          className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'اسم الفصل' : 'Classroom Name'}
            </label>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder={isAr ? 'الصف السادس ب — العلوم' : 'Grade 6A — General Science'}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'المادة' : 'Subject'}
            </label>
            <input
              type="text"
              required
              value={classSubject}
              onChange={(e) => setClassSubject(e.target.value)}
              placeholder={isAr ? 'العلوم' : 'Science'}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'المرحلة / الصف' : 'Grade Level'}
            </label>
            <input
              type="text"
              required
              value={classGrade}
              onChange={(e) => setClassGrade(e.target.value)}
              placeholder={isAr ? 'الصف السادس' : 'Grade 6'}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setShowCreateClass(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submittingClass}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {isAr ? 'حفظ الفصل' : 'Create Classroom'}
            </button>
          </div>
        </form>
      )}

      {/* Create Assignment Panel */}
      {showCreateAssignment && selectedClass && (
        <form
          onSubmit={handleCreateAssignmentSubmit}
          className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'النشاط التفاعلي' : 'Select Activity'}
            </label>
            <select
              value={asgActivityId}
              onChange={(e) => setAsgActivityId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'عنوان الواجب' : 'Assignment Title'}
            </label>
            <input
              type="text"
              value={asgTitle}
              onChange={(e) => setAsgTitle(e.target.value)}
              placeholder={isAr ? 'مراجعة الأسبوع الأول' : 'Unit 1 Mastery Check'}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'تاريخ التسليم' : 'Due Date'}
            </label>
            <input
              type="date"
              value={asgDueDate}
              onChange={(e) => setAsgDueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'أقصى عدد محاولات' : 'Max Attempts'}
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={asgMaxAttempts}
              onChange={(e) => setAsgMaxAttempts(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'الحد الزمني (دقائق)' : 'Time Limit (minutes)'}
            </label>
            <input
              type="number"
              min={0}
              max={120}
              value={asgTimeLimitMin}
              onChange={(e) => setAsgTimeLimitMin(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'رمز دخول اختياري' : 'Access Code (optional)'}
            </label>
            <input
              type="text"
              value={asgAccessCode}
              onChange={(e) => setAsgAccessCode(e.target.value)}
              placeholder="QUIZ2026"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="button"
              onClick={() => setShowCreateAssignment(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submittingAsg}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {isAr ? 'إرسال الواجب للفصل' : 'Assign to Class'}
            </button>
          </div>
        </form>
      )}

      {/* Classroom Selector + Details Grid */}
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-3">
          {classrooms.map((cls) => {
            const active = selectedClass?.id === cls.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`w-full rounded-2xl border p-4 text-start transition ${
                  active
                    ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{cls.name}</span>
                  <GraduationCap className="h-4 w-4 shrink-0 text-teal-600" />
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {cls.subject} · {cls.gradeLevel}
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                  <span className="tabular-nums">
                    {cls.students.length} {isAr ? 'طالب' : 'students'}
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {cls.inviteCode}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {selectedClass ? (
          <div className="space-y-6">
            {/* Classroom Header & Invite Code + Direct Social Share */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedClass.name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedClass.subject} · {selectedClass.gradeLevel}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-800">
                  <span className="text-xs text-slate-500">{isAr ? 'رمز الانضمام:' : 'Invite Code:'}</span>
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {selectedClass.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(selectedClass.inviteCode, selectedClass.inviteCode)}
                    aria-label={isAr ? 'نسخ رمز الانضمام للفصل' : 'Copy classroom invite code'}
                    title={isAr ? 'نسخ الرمز' : 'Copy code'}
                    className="rounded-lg p-1 text-teal-600 hover:bg-white dark:text-teal-400 dark:hover:bg-slate-700"
                  >
                    {copiedCode === selectedClass.inviteCode ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <ClipboardCopy className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(buildClassroomShareText(selectedClass))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#1FB857]"
                  title={isAr ? 'مشاركة رمز الفصل عبر واتساب' : 'Share invite on WhatsApp'}
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}&text=${encodeURIComponent(buildClassroomShareText(selectedClass))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#229ED9] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#1B89BD]"
                  title={isAr ? 'مشاركة رمز الفصل عبر تيليجرام' : 'Share invite on Telegram'}
                >
                  <Send className="h-4 w-4" />
                  <span>{isAr ? 'تيليجرام' : 'Telegram'}</span>
                </a>
              </div>
            </div>

            {/* Assignments List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
                {dict.activeAssignments} ({classAssignments.length})
              </h4>
              {classAssignments.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">{dict.noData}</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classAssignments.map((asg) => {
                    const act = activities.find((a) => a.id === asg.activityId);
                    const subCount = classSubmissions.filter((s) => s.assignmentId === asg.id).length;
                    const { link, text } = buildAssignmentSharePayload(selectedClass, asg);
                    const isClosed = asg.status === 'closed';
                    const isExpired = Boolean(
                      asg.dueDate &&
                        new Date(
                          /^\d{4}-\d{2}-\d{2}$/.test(asg.dueDate.trim())
                            ? `${asg.dueDate.trim()}T23:59:59`
                            : asg.dueDate,
                        ).getTime() < Date.now(),
                    );
                    return (
                      <div key={asg.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">{asg.title}</span>
                            {isClosed ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                <Lock className="h-3 w-3" />
                                {isAr ? 'مغلق' : 'Closed'}
                              </span>
                            ) : isExpired ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {isAr ? 'انتهى الموعد' : 'Past due'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                {isAr ? 'نشط' : 'Active'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {act?.title ?? asg.activityId} ·{' '}
                            {asg.dueDate ? `${isAr ? 'التسليم:' : 'Due:'} ${asg.dueDate} · ` : ''}
                            {isAr ? `المحاولات: ${asg.maxAttempts}` : `Max ${asg.maxAttempts} attempts`} ·{' '}
                            {subCount} {isAr ? 'تسليم' : 'submissions'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={isAr ? 'إرسال الواجب عبر واتساب' : 'Share assignment on WhatsApp'}
                            title={isAr ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#25D366]/15 px-2.5 py-1.5 text-xs font-bold text-[#128C7E] transition hover:bg-[#25D366] hover:text-white dark:text-[#25D366]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{isAr ? 'واتساب' : 'WhatsApp'}</span>
                          </a>
                          <a
                            href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={isAr ? 'إرسال الواجب عبر تيليجرام' : 'Share assignment on Telegram'}
                            title={isAr ? 'إرسال عبر تيليجرام' : 'Send via Telegram'}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#229ED9]/15 px-2.5 py-1.5 text-xs font-bold text-[#1B89BD] transition hover:bg-[#229ED9] hover:text-white dark:text-[#38BDF8]"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{isAr ? 'تيليجرام' : 'Telegram'}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyText(text, `asg_${asg.id}`)}
                            title={isAr ? 'نسخ رسالة ورابط الواجب' : 'Copy assignment invite'}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:text-slate-200"
                          >
                            {copiedCode === `asg_${asg.id}` ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="hidden sm:inline">{isAr ? 'نُسخ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <ClipboardCopy className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">{isAr ? 'نسخ' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                          {onToggleAssignmentStatus && (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleAssignmentStatus(asg.id, isClosed ? 'active' : 'closed')
                              }
                              title={isClosed ? (isAr ? 'فتح الواجب' : 'Reopen assignment') : isAr ? 'قفل الواجب' : 'Lock assignment'}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                isClosed
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                              }`}
                            >
                              {isClosed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                              <span>{isClosed ? (isAr ? 'فتح' : 'Reopen') : isAr ? 'قفل' : 'Lock'}</span>
                            </button>
                          )}
                          {act && (
                            <button
                              type="button"
                              onClick={() => onLaunchAssignment(act, asg)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                            >
                              <Play className="h-3.5 w-3.5" />
                              {dict.playNow}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Student Roster & Enroll Form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Users className="h-4 w-4 text-teal-600" />
                  {isAr ? 'قائمة الطلاب' : 'Student Roster'} ({selectedClass.students.length})
                </h4>
              </div>

              <form onSubmit={handleEnrollStudent} className="mb-4 flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={isAr ? 'اسم الطالب...' : 'Student full name...'}
                  className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder={isAr ? 'البريد الإلكتروني (اختياري)' : 'Student email (optional)'}
                  className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <UserPlus className="h-3.5 w-3.5 text-teal-600" />
                  {isAr ? 'إضافة طالب' : 'Enroll Student'}
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="py-2 text-start font-semibold">{isAr ? 'الاسم' : 'Student'}</th>
                      <th className="py-2 text-start font-semibold">{isAr ? 'البريد' : 'Email'}</th>
                      <th className="py-2 text-end font-semibold">{isAr ? 'تاريخ الانضمام' : 'Joined'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedClass.students.map((stu) => (
                      <tr key={stu.id}>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-white">{stu.name}</td>
                        <td className="py-2.5 text-xs text-slate-500">{stu.email ?? '—'}</td>
                        <td className="py-2.5 text-end font-mono text-xs text-slate-400 tabular-nums">
                          {stu.joinedAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            {dict.noData}
          </div>
        )}
      </div>
    </div>
  );
};
