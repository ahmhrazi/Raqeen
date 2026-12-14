import React, { useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  Compass,
  GraduationCap,
  Layers,
  Play,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { TEMPLATE_REGISTRY, type TemplateDefinition } from '../../../shared/templates.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  GameSubmission,
  LanguageCode,
  TemplateCategory,
  TemplateId,
  UserProfile,
} from '../../../shared/types.ts';
import { RaqenMascot } from '../Brand/RaqenMascot.tsx';
import { TemplateIllustration } from '../Studio/TemplateIllustration.tsx';
import { Badge, Button, Card, StatCard, Tabs } from '../ui/index.ts';

interface DashboardViewProps {
  user: UserProfile;
  uiLang: LanguageCode;
  activities: Activity[];
  classrooms: Classroom[];
  assignments: Assignment[];
  submissions: GameSubmission[];
  onPlayActivity: (activity: Activity, overrideTemplate?: TemplateId) => void;
  onCreateActivity: (initialTemplateId?: TemplateId) => void;
  onOpenAI: () => void;
  onNavigate: (tab: 'community' | 'my_activities' | 'classrooms' | 'analytics' | 'studio') => void;
}

const CATEGORY_LABELS: Record<'all' | TemplateCategory, { ar: string; en: string }> = {
  all: { ar: 'كل القوالب (31)', en: 'All Templates (31)' },
  assessment: { ar: 'الاختبارات والمسابقات', en: 'Quizzes & Trivia' },
  memory_matching: { ar: 'الذاكرة والمطابقة', en: 'Match & Cards' },
  sorting_sequence: { ar: 'التصنيف والترتيب', en: 'Sort & Order' },
  word_language: { ar: 'الكلمات واللغة', en: 'Words & Language' },
  chance_reveal: { ar: 'العجلة والكشف', en: 'Wheel & Reveal' },
  arcade_action: { ar: 'الألعاب التفاعلية', en: 'Arcade Action' },
  visual_stem_oral: { ar: 'المخططات والرياضيات', en: 'Visual & Math' },
};

const HERO_FEATURED_IDS: TemplateId[] = ['quiz', 'spin_wheel', 'match_up', 'balloon_pop'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  uiLang,
  activities,
  classrooms,
  assignments,
  submissions,
  onPlayActivity,
  onCreateActivity,
  onOpenAI,
  onNavigate,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const [catFilter, setCatFilter] = useState<'all' | TemplateCategory>('all');

  // Metrics calculation
  const totalPlays = useMemo(() => {
    return submissions.length + activities.reduce((acc, a) => acc + (a.playsCount || 0), 0);
  }, [submissions, activities]);

  const avgAccuracy = useMemo(() => {
    if (submissions.length === 0) return 92;
    const sum = submissions.reduce((acc, s) => acc + s.accuracy, 0);
    return Math.round(sum / submissions.length);
  }, [submissions]);

  const visibleTemplates = useMemo(
    () =>
      catFilter === 'all'
        ? TEMPLATE_REGISTRY
        : TEMPLATE_REGISTRY.filter((tpl) => tpl.category === catFilter),
    [catFilter],
  );

  const launchTemplateDemo = (tpl: TemplateDefinition) => {
    const matching =
      activities.find((a) => a.templateId === tpl.id) ??
      activities.find((a) => a.content.primaryFamily === tpl.primaryFamily) ??
      activities[0];
    if (matching) {
      onPlayActivity(matching, tpl.id);
    } else {
      onCreateActivity(tpl.id);
    }
  };

  const categoryTabs = (Object.keys(CATEGORY_LABELS) as Array<'all' | TemplateCategory>).map(
    (key) => ({
      id: key,
      label: isAr ? CATEGORY_LABELS[key].ar : CATEGORY_LABELS[key].en,
      count: key === 'all' ? TEMPLATE_REGISTRY.length : undefined,
    }),
  );

  return (
    <div className="space-y-8 pb-12 font-sans">
      {/* ==============================================================
          HERO BANNER: Playful Intelligence & RAQEN Mascot
          ============================================================== */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E6E8F0] bg-gradient-to-br from-white via-[#EEEAFE]/30 to-[#F4F5FA] p-6 sm:p-8 lg:p-10 shadow-[0_4px_20px_rgba(34,43,82,0.04)] dark:border-slate-800 dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
        <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2">
              <Badge variant="primary" dot size="md">
                {isAr ? 'منصة راقين الرسمية' : 'Official RAQEN Platform'}
              </Badge>
              <Badge variant="mint" size="md">
                {isAr ? 'ارتقِ بالتعلّم، وأطلق الإبداع' : 'RISE · LEARN · CREATE'}
              </Badge>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#222B52] dark:text-white leading-tight">
              {isAr ? (
                <>
                  مرحباً بك، <span className="text-[#6657E8]">{user.displayName}</span>!
                  <br />
                  جاهز لصناعة تجربة تعليمية ممتعة؟
                </>
              ) : (
                <>
                  Welcome back, <span className="text-[#6657E8]">{user.displayName}</span>!
                  <br />
                  Ready to craft interactive learning?
                </>
              )}
            </h1>

            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-[#69718B] dark:text-slate-300">
              {isAr
                ? 'أنشئ ألعاباً واختبارات تفاعلية مستوحاة من أفضل ممارسات Wordwall ولكن بهوية راقين المتجددة. اختر من بين 31 قالباً، بدّل النمط فوراً، وشارك طلابك بلمسة واحدة.'
                : 'Create engaging interactive games, quizzes, and worksheets in minutes. Switch templates seamlessly with zero retyping and track live student mastery.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                variant="primary"
                size="md"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => onCreateActivity()}
              >
                {dict.createActivity}
              </Button>

              <Button
                variant="secondary"
                size="md"
                leftIcon={<Sparkles className="h-4 w-4 text-[#6657E8]" />}
                onClick={onOpenAI}
              >
                {dict.navAI}
              </Button>

              <Button
                variant="outline"
                size="md"
                rightIcon={isAr ? <ArrowUpLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                onClick={() => onNavigate('community')}
              >
                {dict.navCommunity}
              </Button>
            </div>
          </div>

          {/* Right Mascot & Featured Quick Launchers */}
          <div className="flex flex-col items-center justify-center gap-4 bg-white/70 dark:bg-slate-800/60 p-5 rounded-2xl border border-[#E6E8F0] dark:border-slate-700/80 backdrop-blur-xs">
            <div className="flex items-center gap-4">
              <RaqenMascot pose="welcome" size="md" />
              <div>
                <div className="text-xs font-bold text-[#6657E8] uppercase tracking-wider">
                  {isAr ? 'رفيق الإبداع الذكي' : 'Creative Mascot'}
                </div>
                <div className="text-sm font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'جرّب أشهر القوالب فوراً' : 'Quick Interactive Demos'}
                </div>
                <div className="text-[11px] text-[#69718B] dark:text-slate-400">
                  {isAr ? 'اضغط لتجربة اللعب التفاعلي' : 'Click to launch gameplay preview'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full">
              {HERO_FEATURED_IDS.map((tplId) => {
                const tpl = TEMPLATE_REGISTRY.find((x) => x.id === tplId)!;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => launchTemplateDemo(tpl)}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-[#E6E8F0] bg-white hover:border-[#6657E8] hover:bg-[#EEEAFE]/40 hover:-translate-y-0.5 transition-all text-start cursor-pointer dark:bg-slate-900 dark:border-slate-700"
                  >
                    <span className="text-xs font-bold text-[#222B52] dark:text-white truncate">
                      {isAr ? tpl.nameAr : tpl.nameEn}
                    </span>
                    <Play className="h-3.5 w-3.5 text-[#6657E8] shrink-0 fill-[#6657E8]/20" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==============================================================
          KEY METRICS STRIP: StatCard Components
          ============================================================== */}
      <section className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={isAr ? 'الأنشطة التعليمية' : 'Active Resources'}
          value={activities.length}
          sublabel={isAr ? '31 قالباً متوافقاً' : '31 formats available'}
          icon={<BookOpen className="h-6 w-6" />}
          trend={{ value: '3 ' + (isAr ? 'هذا الأسبوع' : 'this week'), positive: true }}
          onClick={() => onNavigate('my_activities')}
        />

        <StatCard
          title={isAr ? 'مشاركات الطلاب' : 'Learner Sessions'}
          value={totalPlays}
          sublabel={isAr ? 'جلسات لعب وتقييم' : 'Plays & completions'}
          icon={<TrendingUp className="h-6 w-6 text-[#23B99A]" />}
          iconColor="bg-[#E3FAF4] text-[#23B99A]"
          trend={{ value: '18% ' + (isAr ? 'تفاعل' : 'growth'), positive: true }}
          onClick={() => onNavigate('analytics')}
        />

        <StatCard
          title={isAr ? 'متوسط الدقة والإتقان' : 'Avg. Accuracy'}
          value={`${avgAccuracy}%`}
          sublabel={isAr ? 'تحصيل تفاعلي حقيقي' : 'Verified score rate'}
          icon={<Award className="h-6 w-6 text-[#FFB84D]" />}
          iconColor="bg-[#FFF7E8] text-[#D99120]"
          trend={{ value: '4%', positive: true }}
          onClick={() => onNavigate('analytics')}
        />

        <StatCard
          title={isAr ? 'الفصول والطلاب' : 'Connected Classes'}
          value={classrooms.length}
          sublabel={isAr ? 'مجموعات طلابية نشطة' : 'Classrooms synced'}
          icon={<GraduationCap className="h-6 w-6 text-[#FF7185]" />}
          iconColor="bg-[#FFF0F2] text-[#FF7185]"
          onClick={() => onNavigate('classrooms')}
        />
      </section>

      {/* ==============================================================
          TEMPLATE REGISTRY SHOWCASE (All 31 Templates)
          ============================================================== */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEEAFE] text-[#6657E8]">
                <Layers className="h-4 w-4" />
              </div>
              <h2 className="text-xl font-extrabold text-[#222B52] dark:text-white">
                {dict.templatesTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#69718B] dark:text-slate-400">
              {isAr
                ? 'اختر أي قالب لمعاينته وتجربة اللعب المباشر، أو ابدأ بتخصيص محتواك فوراً.'
                : 'Browse all 31 verified templates. Play directly or customize with your own curriculum content.'}
            </p>
          </div>

          <div className="shrink-0">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onCreateActivity()}
            >
              {isAr ? 'إنشاء بقالب فارغ' : 'Start Fresh'}
            </Button>
          </div>
        </div>

        {/* Category Filters using Tabs Component */}
        <div className="overflow-x-auto pb-1 max-w-full">
          <Tabs
            items={categoryTabs}
            activeId={catFilter}
            onChange={(id) => setCatFilter(id as 'all' | TemplateCategory)}
            variant="segmented"
            className="max-w-full"
          />
        </div>

        {/* 31 Template Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleTemplates.map((tpl) => (
            <Card
              key={tpl.id}
              variant="interactive"
              padding="none"
              className="flex flex-col overflow-hidden group"
            >
              {/* Card Illustration Banner */}
              <button
                type="button"
                onClick={() => launchTemplateDemo(tpl)}
                aria-label={`${dict.playNow}: ${isAr ? tpl.nameAr : tpl.nameEn}`}
                className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#E6E8F0] dark:border-slate-800 text-start focus:outline-hidden"
              >
                <TemplateIllustration
                  templateId={tpl.id}
                  className="h-full w-full transition duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-[#222B52]/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-[#6657E8] text-xs font-bold shadow-md">
                    <Play className="h-3.5 w-3.5 fill-[#6657E8]" />
                    {dict.playNow}
                  </span>
                </div>
              </button>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-sm font-bold text-[#222B52] dark:text-white truncate">
                      {isAr ? tpl.nameAr : tpl.nameEn}
                    </h3>
                    <Badge variant="neutral" size="sm">
                      {tpl.primaryFamily.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#69718B] dark:text-slate-400">
                    {isAr ? tpl.descriptionAr : tpl.descriptionEn}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E6E8F0]/70 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => launchTemplateDemo(tpl)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6657E8] hover:text-[#5748D6] transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-[#6657E8]/20" />
                    <span>{dict.playNow}</span>
                  </button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onCreateActivity(tpl.id)}
                    className="h-7 text-[11px] px-2.5"
                  >
                    + {isAr ? 'إنشاء' : 'Create'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* ==============================================================
          ASSIGNMENTS & RESULTS DUAL SECTION
          ============================================================== */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Active Assignments */}
        <Card variant="surface" padding="md">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#6657E8]" />
              <h2 className="text-sm sm:text-base font-bold text-[#222B52] dark:text-white">
                {dict.activeAssignments}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('classrooms')}
              className="text-xs font-bold text-[#6657E8] hover:underline"
            >
              {dict.navClassrooms}
            </button>
          </div>

          {assignments.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#69718B]">
              <RaqenMascot pose="thinking" size="xs" className="mx-auto mb-2 opacity-60" />
              <p>{dict.noData}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E6E8F0] dark:divide-slate-800">
              {assignments.slice(0, 4).map((asg) => {
                const act = activities.find((a) => a.id === asg.activityId);
                const cls = classrooms.find((c) => c.id === asg.classroomId);
                return (
                  <div key={asg.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#222B52] dark:text-white">
                        {asg.title}
                      </div>
                      <div className="text-xs text-[#69718B]">
                        {cls?.name ?? (isAr ? 'فصل دراسي' : 'Class')}
                        {asg.dueDate ? ` · ${isAr ? 'التسليم:' : 'Due'} ${asg.dueDate}` : ''}
                      </div>
                    </div>
                    {act && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onPlayActivity(act)}
                        className="h-8 text-xs"
                      >
                        {dict.playNow}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Recent Results */}
        <Card variant="surface" padding="md">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#23B99A]" />
              <h2 className="text-sm sm:text-base font-bold text-[#222B52] dark:text-white">
                {dict.recentResults}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-bold text-[#6657E8] hover:underline"
            >
              {dict.navAnalytics}
            </button>
          </div>

          {submissions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#69718B]">
              <RaqenMascot pose="celebrating" size="xs" className="mx-auto mb-2 opacity-60" />
              <p>{dict.noData}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E6E8F0] dark:divide-slate-800">
              {submissions.slice(0, 4).map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEEAFE] font-bold text-xs text-[#6657E8]">
                      {sub.studentName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#222B52] dark:text-white">
                        {sub.studentName}
                      </div>
                      <div className="truncate text-xs text-[#69718B]">
                        {sub.activityTitle}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-end">
                    <div className="font-mono text-sm font-extrabold text-[#23B99A] tabular-nums">
                      {sub.accuracy}%
                    </div>
                    <div className="font-mono text-[11px] text-[#69718B] tabular-nums">
                      {sub.score} {isAr ? 'نقطة' : 'pts'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
};
