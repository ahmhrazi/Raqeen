import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  KeyRound,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { resolveJoinTarget } from '../../../shared/joinCode.ts';
import { getTemplateById } from '../../../shared/templates.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  GameSubmission,
  LanguageCode,
  UserProfile,
} from '../../../shared/types.ts';
import { RaqenMascot } from '../Brand/RaqenMascot.tsx';
import { TemplateIllustration } from '../Studio/TemplateIllustration.tsx';

interface StudentPortalViewProps {
  user: UserProfile;
  uiLang: LanguageCode;
  activities: Activity[];
  classrooms: Classroom[];
  assignments: Assignment[];
  submissions: GameSubmission[];
  onPlayActivity: (activity: Activity, assignment?: Assignment) => void;
  onOpenCommunity: () => void;
}

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({
  user,
  uiLang,
  activities,
  classrooms,
  assignments,
  submissions,
  onPlayActivity,
  onOpenCommunity,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const mySubmissions = useMemo(() => {
    return submissions
      .filter(
        (s) =>
          s.userId === user.id ||
          s.studentName.trim().toLowerCase() === user.displayName.trim().toLowerCase(),
      )
      .slice(0, 8);
  }, [submissions, user.displayName, user.id]);

  const avgAccuracy = useMemo(() => {
    if (mySubmissions.length === 0) return 0;
    return Math.round(
      mySubmissions.reduce((sum, s) => sum + s.accuracy, 0) / mySubmissions.length,
    );
  }, [mySubmissions]);

  const totalPoints = useMemo(
    () => mySubmissions.reduce((sum, s) => sum + s.score, 0),
    [mySubmissions],
  );

  const publicPractice = useMemo(
    () => activities.filter((a) => a.visibility === 'public' && a.status === 'published').slice(0, 6),
    [activities],
  );

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = resolveJoinTarget(joinCode, classrooms, assignments, activities);
    if (!res.ok) {
      setJoinError(isAr ? res.errorAr : res.errorEn);
      return;
    }
    setJoinError(null);
    onPlayActivity(res.activity, res.assignment);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Welcome & Student Progress Hero */}
      <section className="rounded-3xl border border-[#E6E8F0] bg-white p-6 sm:p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <RaqenMascot pose="celebrating" size={80} className="shrink-0" />
            <div>
              <span className="inline-block text-xs font-bold text-[#23B99A]">
                {dict.roles[user.role]} · {isAr ? 'بوابة التعلم المبسّطة' : 'Student Learning Portal'}
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#222B52] dark:text-white">
                {isAr ? `مرحباً بك يا ${user.displayName}!` : `Welcome back, ${user.displayName}!`}
              </h2>
              <p className="mt-1 text-sm text-[#69718B] dark:text-slate-400">
                {isAr
                  ? 'أدخل رمز الواجب أو الفصل للّعب مباشرة، وتابع نتائجك وإنجازاتك.'
                  : 'Enter a class or assignment code to play right away, or practice from public activities.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-2xl border border-[#E6E8F0] bg-[#F4F5FA] px-4 py-3 text-center dark:border-slate-800 dark:bg-slate-800/60">
              <Award className="mx-auto h-4 w-4 text-[#6657E8]" />
              <div className="mt-1 font-mono text-lg font-extrabold text-[#222B52] tabular-nums dark:text-white">
                {totalPoints}
              </div>
              <div className="text-[11px] font-medium text-[#69718B]">{dict.score}</div>
            </div>
            <div className="rounded-2xl border border-[#E6E8F0] bg-[#F4F5FA] px-4 py-3 text-center dark:border-slate-800 dark:bg-slate-800/60">
              <Target className="mx-auto h-4 w-4 text-[#23B99A]" />
              <div className="mt-1 font-mono text-lg font-extrabold text-[#209B76] tabular-nums">
                {avgAccuracy}%
              </div>
              <div className="text-[11px] font-medium text-[#69718B]">{dict.accuracy}</div>
            </div>
            <div className="rounded-2xl border border-[#E6E8F0] bg-[#F4F5FA] px-4 py-3 text-center dark:border-slate-800 dark:bg-slate-800/60">
              <CheckCircle2 className="mx-auto h-4 w-4 text-[#FFB84D]" />
              <div className="mt-1 font-mono text-lg font-extrabold text-[#222B52] tabular-nums dark:text-white">
                {mySubmissions.length}
              </div>
              <div className="text-[11px] font-medium text-[#69718B]">
                {isAr ? 'مكتمل' : 'Completed'}
              </div>
            </div>
          </div>
        </div>

        {/* Large Touch-Friendly Join by Code Bar */}
        <form
          onSubmit={handleJoinSubmit}
          className="mt-6 rounded-2xl border border-[#23B99A]/35 bg-[#E3FAF4]/45 p-4 sm:p-5 dark:border-[#23B99A]/30 dark:bg-[#23B99A]/10"
        >
          <label
            htmlFor="portal-student-join-code"
            className="mb-2 block text-sm font-bold text-[#222B52] dark:text-white"
          >
            {isAr ? 'لديك رمز واجب أو فصل دراسي؟' : 'Have an assignment or class code?'}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <KeyRound className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69718B]" />
              <input
                id="portal-student-join-code"
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value);
                  if (joinError) setJoinError(null);
                }}
                placeholder={isAr ? 'أدخل الرمز (مثال: BIO7B4)' : 'Enter code (e.g. BIO7B4)'}
                className="h-12 w-full rounded-xl border border-[#E6E8F0] bg-white ps-10 pe-4 text-sm font-semibold text-[#222B52] focus:border-[#23B99A] focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#23B99A] px-6 text-sm font-bold text-white shadow-xs hover:bg-[#1ca286] transition cursor-pointer"
            >
              <span>{isAr ? 'ابدأ النشاط الآن' : 'Join & Play'}</span>
              <ArrowIcon className="h-4 w-4" />
            </button>
          </div>
          {joinError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-[#D95365]">
              {joinError}
            </p>
          )}
        </form>
      </section>

      {/* Assigned Classroom Tasks */}
      <section className="min-w-0 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#222B52] dark:text-white">
            <ClipboardList className="h-5 w-5 text-[#6657E8]" />
            <span>{dict.activeAssignments}</span>
          </h3>
        </div>

        {assignments.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E8F0] bg-white p-8 text-center text-sm text-[#69718B] dark:border-slate-800 dark:bg-slate-900">
            {dict.noData}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {assignments.map((asg) => {
              const act = activities.find((a) => a.id === asg.activityId);
              if (!act) return null;
              const tpl = getTemplateById(act.templateId);
              const cls = classrooms.find((c) => c.id === asg.classroomId);
              return (
                <div
                  key={asg.id}
                  className="flex min-w-0 flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 rounded-2xl border border-[#E6E8F0] bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex w-full sm:flex-1 items-center gap-3.5 min-w-0">
                    <div className="h-14 w-20 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-[#E6E8F0] dark:border-slate-700">
                      <TemplateIllustration templateId={act.templateId} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-extrabold text-[#222B52] dark:text-white">
                        {asg.title}
                      </h4>
                      <p className="mt-0.5 truncate text-xs text-[#69718B] dark:text-slate-400">
                        {cls?.name ?? act.subject} · {isAr ? tpl.nameAr : tpl.nameEn}
                      </p>
                      {asg.accessCode && (
                        <span className="mt-1 inline-block font-mono text-[11px] font-bold text-[#6657E8]">
                          {isAr ? 'الرمز:' : 'Code:'} {asg.accessCode}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayActivity(act, asg)}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#6657E8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5748D6] transition cursor-pointer shrink-0"
                  >
                    <Play className="h-4 w-4" />
                    <span>{dict.playNow}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Public Practice Activities */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#222B52] dark:text-white">
            <BookOpen className="h-5 w-5 text-[#23B99A]" />
            <span>{isAr ? 'أنشطة تفاعلية للتدريب الذاتي' : 'Public Practice Activities'}</span>
          </h3>
          <button
            type="button"
            onClick={onOpenCommunity}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#6657E8] hover:underline cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            <span>{isAr ? 'عرض المزيد من المجتمع' : 'Browse Community'}</span>
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {publicPractice.map((act) => {
            const tpl = getTemplateById(act.templateId);
            return (
              <div
                key={act.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E6E8F0] bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#6657E8] dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#E6E8F0] dark:border-slate-800">
                    <TemplateIllustration templateId={act.templateId} />
                  </div>
                  <div className="p-4">
                    <div className="text-[11px] font-medium text-[#69718B]">
                      {act.subject} · {isAr ? tpl.nameAr : tpl.nameEn}
                    </div>
                    <h4 className="mt-1 text-sm font-extrabold text-[#222B52] dark:text-white">
                      {act.title}
                    </h4>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <button
                    type="button"
                    onClick={() => onPlayActivity(act)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#EEEAFE] py-2.5 text-xs font-bold text-[#6657E8] hover:bg-[#6657E8] hover:text-white transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{dict.playNow}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Results */}
      <section className="rounded-2xl border border-[#E6E8F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[#222B52] dark:text-white">
          <Sparkles className="h-4 w-4 text-[#FFB84D]" />
          <span>{dict.recentResults}</span>
        </h3>
        {mySubmissions.length === 0 ? (
          <p className="text-xs text-[#69718B]">{dict.noData}</p>
        ) : (
          <div className="space-y-2">
            {mySubmissions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E8F0] bg-[#F4F5FA]/60 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="font-bold text-[#222B52] dark:text-white">{sub.activityTitle}</div>
                <div className="flex items-center gap-4 font-mono tabular-nums">
                  <span className="font-bold text-[#6657E8]">
                    {sub.score}/{sub.maxScore}
                  </span>
                  <span className="font-bold text-[#209B76]">{sub.accuracy}%</span>
                  <span className="text-[#69718B]">
                    {Math.round(sub.durationMs / 1000)}
                    {isAr ? 'ث' : 's'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
