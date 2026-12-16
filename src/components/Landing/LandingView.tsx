import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  FileSpreadsheet,
  KeyRound,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Play,
  Plus,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { resolveJoinTarget } from '../../../shared/joinCode.ts';
import { canCreateActivities, isLearnerOnlyRole } from '../../../shared/permissions.ts';
import { TEMPLATE_REGISTRY, type TemplateDefinition } from '../../../shared/templates.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  LanguageCode,
  SubscriptionPlan,
  TemplateCategory,
  TemplateId,
  UserProfile,
} from '../../../shared/types.ts';
import { RaqenLogo } from '../Brand/RaqenLogo.tsx';
import { RaqenMascot } from '../Brand/RaqenMascot.tsx';
import { TemplateIllustration } from '../Studio/TemplateIllustration.tsx';
import { Button, Card, Tabs } from '../ui/index.ts';
import type { NavTab } from '../Layout/AppShell.tsx';

interface LandingViewProps {
  uiLang: LanguageCode;
  darkMode: boolean;
  user: UserProfile | null;
  activities: Activity[];
  classrooms: Classroom[];
  assignments: Assignment[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onEnterWorkspace: (tab?: NavTab) => void;
  onCreateActivity: (initialTemplateId?: TemplateId) => void;
  onPlayActivity: (activity: Activity, overrideTemplate?: TemplateId, assignment?: Assignment) => void;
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

const HERO_DEMO_TEMPLATES: TemplateId[] = ['quiz', 'spin_wheel', 'match_up', 'balloon_pop'];

const FALLBACK_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    nameEn: 'Starter Educator',
    nameAr: 'الباقة الأساسية',
    audienceEn: 'For individual teachers & trial classrooms',
    audienceAr: 'للمعلمين الأفراد وتجربة الفصول',
    monthlyPriceUsd: 0,
    activityLimit: 15,
    classLimit: 3,
    aiGenerationsPerMonth: 10,
    offlineSync: true,
    printableExports: true,
  },
  {
    id: 'educator_pro',
    nameEn: 'Educator Pro',
    nameAr: 'باقة المعلم الاحترافية',
    audienceEn: 'For active teachers & independent trainers',
    audienceAr: 'للمعلمين النشطين والمدربين المستقلين',
    monthlyPriceUsd: 12,
    activityLimit: 'unlimited',
    classLimit: 'unlimited',
    aiGenerationsPerMonth: 150,
    offlineSync: true,
    printableExports: true,
  },
  {
    id: 'institution',
    nameEn: 'School & Institution',
    nameAr: 'باقة المدارس والمؤسسات',
    audienceEn: 'For schools, districts, & multi-teacher organizations',
    audienceAr: 'للمدارس والجامعات والمؤسسات التعليمية',
    monthlyPriceUsd: 49,
    activityLimit: 'unlimited',
    classLimit: 'unlimited',
    aiGenerationsPerMonth: 'unlimited',
    offlineSync: true,
    printableExports: true,
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  uiLang,
  darkMode,
  user,
  activities,
  classrooms,
  assignments,
  onToggleLang,
  onToggleTheme,
  onOpenAuth,
  onEnterWorkspace,
  onCreateActivity,
  onPlayActivity,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const isSignedIn = Boolean(user);
  const isLearner = Boolean(user && isLearnerOnlyRole(user.role));
  const showCreatorCtas = !user || canCreateActivities(user);
  const workspaceLabel = isLearner
    ? dict.navStudentHome
    : isAr
      ? 'لوحة المعلم'
      : 'Teacher Workspace';

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<'all' | TemplateCategory>('all');
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(FALLBACK_PLANS);

  useEffect(() => {
    fetch('/api/v1/billing/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plans?: SubscriptionPlan[] } | null) => {
        if (data?.plans && data.plans.length > 0) {
          setPlans(data.plans);
        }
      })
      .catch(() => {});
  }, []);

  const filteredTemplates = useMemo(() => {
    const list =
      catFilter === 'all'
        ? TEMPLATE_REGISTRY
        : TEMPLATE_REGISTRY.filter((tpl) => tpl.category === catFilter);
    return showAllTemplates ? list : list.slice(0, 8);
  }, [catFilter, showAllTemplates]);

  const totalCategoryTemplates = useMemo(
    () =>
      catFilter === 'all'
        ? TEMPLATE_REGISTRY.length
        : TEMPLATE_REGISTRY.filter((tpl) => tpl.category === catFilter).length,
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

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = resolveJoinTarget(joinCode, classrooms, assignments, activities);
    if (!res.ok) {
      setJoinError(isAr ? res.errorAr : res.errorEn);
      return;
    }
    setJoinError(null);
    onPlayActivity(res.activity, undefined, res.assignment);
  };

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const categoryTabs = (Object.keys(CATEGORY_LABELS) as Array<'all' | TemplateCategory>).map(
    (key) => ({
      id: key,
      label: isAr ? CATEGORY_LABELS[key].ar : CATEGORY_LABELS[key].en,
    }),
  );

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F4F5FA] text-[#222B52] dark:bg-slate-950 dark:text-slate-100 font-sans overflow-x-hidden"
    >
      {/* =================================================================
          TOP PUBLIC NAVIGATION HEADER
          ================================================================= */}
      <header className="sticky top-0 z-40 border-b border-[#E6E8F0] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-18 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Start: Logo + Mobile Menu Trigger */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={isAr ? 'فتح قائمة الصفحة الرئيسية' : 'Open homepage menu'}
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-[#E6E8F0] text-[#222B52] hover:bg-[#F4F5FA] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 transition"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center focus:outline-hidden"
            >
              <RaqenLogo size="md" variant="horizontal" uiLang={uiLang} />
            </a>
          </div>

          {/* Center: Clean Typography Nav Links */}
          <nav
            aria-label={isAr ? 'التنقل العام' : 'Landing navigation'}
            className="hidden lg:flex items-center gap-7"
          >
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="text-sm font-medium text-[#69718B] hover:text-[#6657E8] hover:underline underline-offset-8 decoration-2 transition cursor-pointer dark:text-slate-300 dark:hover:text-[#A79CFC]"
            >
              {isAr ? 'كيف تعمل المنصة' : 'How it works'}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('templates')}
              className="text-sm font-medium text-[#69718B] hover:text-[#6657E8] hover:underline underline-offset-8 decoration-2 transition cursor-pointer dark:text-slate-300 dark:hover:text-[#A79CFC]"
            >
              {isAr ? 'القوالب التفاعلية' : 'Templates'}
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('community')}
              className="text-sm font-medium text-[#69718B] hover:text-[#6657E8] hover:underline underline-offset-8 decoration-2 transition cursor-pointer dark:text-slate-300 dark:hover:text-[#A79CFC]"
            >
              {dict.navCommunity}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('plans')}
              className="text-sm font-medium text-[#69718B] hover:text-[#6657E8] hover:underline underline-offset-8 decoration-2 transition cursor-pointer dark:text-slate-300 dark:hover:text-[#A79CFC]"
            >
              {isAr ? 'الخطط' : 'Plans'}
            </button>
          </nav>

          {/* End: Language, Theme, Teacher Workspace, Primary CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={darkMode ? dict.themeLight : dict.themeDark}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8F0] bg-white text-[#69718B] hover:text-[#222B52] hover:border-[#D1D5E4] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 transition cursor-pointer"
              >
                {darkMode ? <Sun className="h-4 w-4 text-[#FFB84D]" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={onToggleLang}
                aria-label={dict.languageLabel}
                className="inline-flex h-10 items-center px-3 rounded-xl border border-[#E6E8F0] bg-white text-xs font-bold text-[#222B52] hover:border-[#6657E8]/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
              >
                {isAr ? 'EN' : 'عربي'}
              </button>

              {isSignedIn ? (
                <Button
                  variant="outline"
                  size="md"
                  leftIcon={<LayoutDashboard className="h-4 w-4 text-[#6657E8]" />}
                  onClick={() => onEnterWorkspace(isLearner ? 'student_home' : 'dashboard')}
                >
                  {workspaceLabel}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => onOpenAuth('login')}
                >
                  {dict.signIn}
                </Button>
              )}
            </div>

            {showCreatorCtas ? (
              <Button
                variant="primary"
                size="md"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => onCreateActivity()}
              >
                <span className="sm:hidden">{isAr ? 'ابدأ' : 'Start'}</span>
                <span className="hidden sm:inline">
                  {isSignedIn ? dict.createActivity : isAr ? 'ابدأ مجاناً' : 'Create Free'}
                </span>
              </Button>
            ) : (
              <Button
                variant="mint"
                size="md"
                onClick={() => onEnterWorkspace('student_home')}
              >
                {dict.navStudentHome}
              </Button>
            )}
          </div>
        </div>

        {/* Responsive Mobile Dropdown Menu */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[#E6E8F0] bg-white px-4 py-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <nav className="flex flex-col space-y-1">
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="text-start rounded-xl px-3 py-2.5 text-sm font-semibold text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isAr ? 'كيف تعمل المنصة' : 'How it works'}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('templates')}
                className="text-start rounded-xl px-3 py-2.5 text-sm font-semibold text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isAr ? 'القوالب التفاعلية (31)' : 'Interactive Templates (31)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onEnterWorkspace('community');
                }}
                className="text-start rounded-xl px-3 py-2.5 text-sm font-semibold text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {dict.navCommunity}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('plans')}
                className="text-start rounded-xl px-3 py-2.5 text-sm font-semibold text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isAr ? 'الخطط والباقات' : 'Plans'}
              </button>
            </nav>

            <div className="pt-2 border-t border-[#E6E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
              {isSignedIn ? (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<LayoutDashboard className="h-4 w-4" />}
                  onClick={() => {
                    setMobileNavOpen(false);
                    onEnterWorkspace(isLearner ? 'student_home' : 'dashboard');
                  }}
                  className="flex-1"
                >
                  {workspaceLabel}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenAuth('login');
                  }}
                  className="flex-1"
                >
                  {dict.signIn}
                </Button>
              )}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={darkMode ? dict.themeLight : dict.themeDark}
                className="p-2 rounded-xl border border-[#E6E8F0] text-[#69718B] dark:border-slate-700"
              >
                {darkMode ? <Sun className="h-4 w-4 text-[#FFB84D]" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="px-3 py-2 rounded-xl border border-[#E6E8F0] text-xs font-bold text-[#6657E8] dark:border-slate-700"
              >
                {isAr ? 'EN' : 'عربي'}
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* =================================================================
            HERO SECTION: Value Proposition + Student Code + Interactive Demos
            ================================================================= */}
        <section className="relative border-b border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
              {/* Text & Actions Column */}
              <div className="space-y-6">
                <p className="text-xs sm:text-sm font-semibold text-[#6657E8] tracking-wide">
                  {isAr
                    ? 'منصة راقين للتعلّم التفاعلي · ارتقِ بالتعلّم، وأطلق الإبداع'
                    : 'RAQEN Interactive Learning · RISE · LEARN · CREATE'}
                </p>

                <h1 className="text-balance text-3xl font-extrabold leading-[1.25] tracking-tight text-[#222B52] sm:text-4xl lg:text-[46px] dark:text-white">
                  {isAr
                    ? 'الطريقة الأسرع لصناعة أنشطتك التعليمية التفاعلية'
                    : 'The easiest way to create interactive teaching activities'}
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-[#69718B] sm:text-lg dark:text-slate-300">
                  {isAr
                    ? 'صمّم ألعاباً تفاعلية واختبارات وأوراق عمل قابلة للطباعة في دقائق. بدّل بين 31 قالباً ذكياً بضغطة زر دون إعادة كتابة المحتوى.'
                    : 'Build custom classroom games, quizzes, and printable worksheets in minutes. Switch effortlessly across 31 interactive formats with zero retyping.'}
                </p>

                {/* Primary CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {showCreatorCtas && (
                    <Button
                      variant="primary"
                      size="lg"
                      leftIcon={<Plus className="h-5 w-5" />}
                      onClick={() => onCreateActivity()}
                    >
                      {isAr ? 'أنشئ نشاطك الأول مجاناً' : 'Create Your First Activity'}
                    </Button>
                  )}

                  <Button
                    variant={showCreatorCtas ? 'outline' : 'primary'}
                    size="lg"
                    leftIcon={<LayoutDashboard className="h-4 w-4" />}
                    onClick={() => onEnterWorkspace(isLearner ? 'student_home' : 'dashboard')}
                  >
                    {isSignedIn
                      ? workspaceLabel
                      : isAr
                        ? 'دخول لوحة المعلم'
                        : 'Open Teacher Dashboard'}
                  </Button>
                </div>

                {/* Student Join by Code Bar */}
                <div className="pt-4 border-t border-[#E6E8F0] dark:border-slate-800 max-w-xl">
                  <form onSubmit={handleJoinSubmit} className="space-y-2">
                    <label
                      htmlFor="student-join-code"
                      className="block text-xs font-bold text-[#222B52] dark:text-slate-200"
                    >
                      {isAr
                        ? 'هل أنت طالب ولديك رمز فصل أو واجب؟ أدخل الرمز للّعب فوراً:'
                        : 'Student with a class or assignment code? Enter it to play:'}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <KeyRound className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69718B]" />
                        <input
                          id="student-join-code"
                          type="text"
                          value={joinCode}
                          onChange={(e) => {
                            setJoinCode(e.target.value);
                            if (joinError) setJoinError(null);
                          }}
                          placeholder={isAr ? 'أدخل رمز الانضمام (مثال: BIO7B4)' : 'Enter join code (e.g. BIO7B4)'}
                          className="h-11 w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] ps-10 pe-4 text-sm font-medium text-[#222B52] placeholder-[#69718B] focus:border-[#23B99A] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="mint"
                        size="md"
                        className="h-11 px-5 font-bold"
                        rightIcon={<ArrowIcon className="h-4 w-4" />}
                      >
                        {isAr ? 'دخول الطالب' : 'Join & Play'}
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#69718B] dark:text-slate-400">
                      <span>{isAr ? 'رموز تجريبية جاهزة:' : 'Try sample codes:'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setJoinCode('BIO7B4');
                          setJoinError(null);
                        }}
                        className="font-mono font-bold text-[#6657E8] hover:underline cursor-pointer"
                      >
                        BIO7B4
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setJoinCode('ARB5A9');
                          setJoinError(null);
                        }}
                        className="font-mono font-bold text-[#6657E8] hover:underline cursor-pointer"
                      >
                        ARB5A9
                      </button>
                    </div>
                    {joinError && (
                      <p role="alert" className="text-xs font-semibold text-[#D95365]">
                        {joinError}
                      </p>
                    )}
                  </form>
                </div>
              </div>

              {/* Right Visual Stage: Mascot + Live Playable 2x2 Grid */}
              <div className="rounded-3xl border border-[#E6E8F0] bg-[#F4F5FA] p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <RaqenMascot pose="welcome" size={84} ariaLabel="شخصية راقين الترحيبية" />
                    <div>
                      <div className="text-sm font-extrabold text-[#222B52] dark:text-white">
                        {isAr ? 'جرّب اللعب مباشرة الآن' : 'Try live interactive demos'}
                      </div>
                      <p className="mt-0.5 text-xs text-[#69718B] dark:text-slate-400">
                        {isAr
                          ? 'اختر أي نشاط لتجربة اللعب الفوري دون تسجيل'
                          : 'Click any activity below to play instantly'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {HERO_DEMO_TEMPLATES.map((tplId) => {
                    const tpl = TEMPLATE_REGISTRY.find((x) => x.id === tplId)!;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => launchTemplateDemo(tpl)}
                        className="group overflow-hidden rounded-2xl border border-[#E6E8F0] bg-white text-start shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:border-[#6657E8] hover:shadow-md dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E6E8F0]/80 dark:border-slate-800">
                          <TemplateIllustration
                            templateId={tpl.id}
                            className="h-full w-full transition duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                          <span className="truncate text-xs font-bold text-[#222B52] dark:text-white">
                            {isAr ? tpl.nameAr : tpl.nameEn}
                          </span>
                          <Play className="h-3.5 w-3.5 shrink-0 text-[#6657E8] fill-[#6657E8]/20" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 2: HOW IT WORKS IN 3 SIMPLE STEPS (Wordwall Pattern)
            ================================================================= */}
        <section id="how-it-works" className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold text-[#6657E8] mb-2">
              {isAr ? 'بساطة في التصميم · قوة في النتائج' : 'Simple workflow · Powerful classroom impact'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222B52] dark:text-white">
              {isAr
                ? 'أنشئ درسك التفاعلي في ثلاث خطوات سريعة'
                : 'Create your interactive lesson in three quick steps'}
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Step 1 */}
            <Card variant="surface" padding="lg" className="flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-extrabold text-[#6657E8] tabular-nums">
                    01.
                  </span>
                  <RaqenMascot pose="thinking" size={68} ariaLabel="وضعية التفكير والاختيار" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'اختر القالب التعليمي المناسب' : 'Pick an interactive template'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'اختر من بين 31 قالباً احترافياً تشمل الاختبارات، عجلة الحظ، مطابقة المفاهيم، الكلمات المتقاطعة، وألعاب المتاهة والبالونات.'
                    : 'Choose from 31 ready-to-play templates covering quizzes, spin wheels, matching pairs, crosswords, mazes, and STEM builders.'}
                </p>
              </div>
            </Card>

            {/* Step 2 */}
            <Card variant="surface" padding="lg" className="flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-extrabold text-[#23B99A] tabular-nums">
                    02.
                  </span>
                  <RaqenMascot pose="laptop" size={68} ariaLabel="وضعية التصميم والكتابة" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'أدخل محتواك أو استعن بالذكاء الاصطناعي' : 'Enter content or generate with AI'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'أضف أسئلتك وصورك في استوديو سريع مع حفظ تلقائي وتراجع، أو اطلب من المساعد الذكي توليد نشاط كامل من موضوع الدرس.'
                    : 'Type your questions and images in our fast single-sheet studio with autosave, or let the AI assistant draft a full lesson activity.'}
                </p>
              </div>
            </Card>

            {/* Step 3 */}
            <Card variant="surface" padding="lg" className="flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-extrabold text-[#FFB84D] tabular-nums">
                    03.
                  </span>
                  <RaqenMascot pose="learning" size={68} ariaLabel="وضعية القراءة والمشاركة" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'بدّل القالب فوراً وشارك مع طلابك' : 'Switch formats & share anywhere'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'حوّل نفس الأسئلة إلى لعبة مختلفة بضغطة زر، أو اطبعها كورقة عمل صفية، وأرسل رمز الواجب لمتابعة نتائج كل طالب.'
                    : 'Transform the exact same content into another game mode in one click, print worksheets, or assign to classes with live analytics.'}
                </p>
              </div>
            </Card>
          </div>
        </section>

        {/* =================================================================
            SECTION 3: INTERACTIVE 31 TEMPLATES EXPLORER
            ================================================================= */}
        <section
          id="templates"
          className="border-y border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Layers className="h-5 w-5 text-[#6657E8]" />
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222B52] dark:text-white">
                    {isAr ? 'استكشف 31 قالباً تفاعلياً جاهزاً' : 'Explore 31 Interactive Templates'}
                  </h2>
                </div>
                <p className="text-sm text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'جرّب أي قالب تفاعلي مباشرة من هنا، أو استخدمه كنقطة انطلاق لنشاطك الجديد.'
                    : 'Try any template live or launch the studio preloaded with that game style.'}
                </p>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => onEnterWorkspace('community')}
                rightIcon={<Compass className="h-4 w-4" />}
              >
                {isAr ? 'تصفح أنشطة المجتمع' : 'Browse Community Activities'}
              </Button>
            </div>

            <div className="overflow-x-auto pb-1 max-w-full">
              <Tabs
                items={categoryTabs}
                activeId={catFilter}
                onChange={(id) => {
                  setCatFilter(id as 'all' | TemplateCategory);
                  setShowAllTemplates(false);
                }}
                variant="segmented"
                className="max-w-full"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredTemplates.map((tpl) => (
                <Card
                  key={tpl.id}
                  variant="interactive"
                  padding="none"
                  className="flex flex-col overflow-hidden group"
                >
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
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#222B52] dark:text-white">
                        {isAr ? tpl.nameAr : tpl.nameEn}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#69718B] dark:text-slate-400">
                        {isAr ? tpl.descriptionAr : tpl.descriptionEn}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E6E8F0]/80 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => launchTemplateDemo(tpl)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6657E8] hover:text-[#5748D6] cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{dict.playNow}</span>
                      </button>
                      {showCreatorCtas && (
                        <button
                          type="button"
                          onClick={() => onCreateActivity(tpl.id)}
                          className="rounded-lg border border-[#E6E8F0] px-2.5 py-1 text-xs font-semibold text-[#222B52] hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          + {isAr ? 'إنشاء' : 'Create'}
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {totalCategoryTemplates > 8 && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setShowAllTemplates((v) => !v)}
                >
                  {showAllTemplates
                    ? isAr
                      ? 'عرض قوالب أقل'
                      : 'Show fewer templates'
                    : isAr
                      ? `عرض جميع القوالب (${totalCategoryTemplates})`
                      : `Show all ${totalCategoryTemplates} templates`}
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* =================================================================
            SECTION 4: BUILT FOR TEACHERS, STUDENTS & SCHOOLS
            ================================================================= */}
        <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card variant="surface" padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEEAFE] text-[#6657E8]">
                    <Users className="h-5 w-5" />
                  </div>
                  <RaqenMascot pose="graduate" size={64} ariaLabel="تجربة المعلم والفصول" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'إدارة ذكية للفصول والواجبات' : 'Smart Classrooms & Assignments'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'أنشئ فصولك الدراسية، أرسل روابط أو رموز الواجبات للطلاب، وتابع نسب الإتقان والأخطاء الشائعة في لوحة تحليلات دقيقة.'
                    : 'Organize classes, assign activities with due dates and access codes, and monitor student mastery and common mistakes.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('classrooms')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6657E8] hover:underline cursor-pointer"
              >
                <span>{isAr ? 'استكشف الفصول الدراسية' : 'Explore Classrooms'}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </Card>

            <Card variant="surface" padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF7E8] text-[#D99120]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <RaqenMascot pose="celebrating" size={64} ariaLabel="تحفيز الطلاب والنتائج" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'تجربة لعب محفّزة وممتعة للطلاب' : 'Motivating Student Play Experience'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'سمات بصرية متنوعة (كلاسيكي، سبورة، فضاء، محيط)، سلاسل إجابات متتالية، لوحات متصدرين، ودعم كامل للغة العربية RTL.'
                    : 'Multiple stage themes, answer streaks, leaderboards, and responsive touch-friendly controls across phones, tablets, and smartboards.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('analytics')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6657E8] hover:underline cursor-pointer"
              >
                <span>{isAr ? 'استعرض تقارير النتائج' : 'View Student Results'}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </Card>

            <Card variant="surface" padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E3FAF4] text-[#23B99A]">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <RaqenMascot pose="avatar" size={60} ariaLabel="أوراق العمل والعمل دون إنترنت" />
                </div>
                <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                  {isAr ? 'أوراق عمل قابلة للطباعة وعمل دون إنترنت' : 'Printable Worksheets & Offline Ready'}
                </h3>
                <p className="text-sm leading-relaxed text-[#69718B] dark:text-slate-400">
                  {isAr
                    ? 'حوّل أي نشاط رقمي إلى ورقة عمل جاهزة للطباعة مع نموذج الإجابة، واحفظ أنشطتك لتعمل داخل الصف حتى عند انقطاع الإنترنت.'
                    : 'Print clean classroom worksheets with answer keys and cache activities locally for uninterrupted offline play inside school labs.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('my_activities')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6657E8] hover:underline cursor-pointer"
              >
                <span>{isAr ? 'تصفح مكتبة الأنشطة' : 'Open Activity Library'}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </Card>
          </div>
        </section>

        {/* =================================================================
            SECTION 5: PLANS & PRICING SUMMARY
            ================================================================= */}
        <section
          id="plans"
          className="border-t border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <p className="text-xs font-bold text-[#6657E8]">
                {isAr ? 'خطط مرنة للجميع' : 'Flexible Plans for Educators & Schools'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222B52] dark:text-white">
                {isAr ? 'ابدأ مجاناً وطوّر أدواتك عند الحاجة' : 'Start free and upgrade as your teaching grows'}
              </h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {plans.map((plan) => {
                const isFeatured = plan.id === 'educator_pro';
                return (
                  <Card
                    key={plan.id}
                    variant={isFeatured ? 'elevated' : 'surface'}
                    padding="lg"
                    className={`flex flex-col justify-between ${
                      isFeatured ? 'border-[#6657E8] ring-1 ring-[#6657E8]/20' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold text-[#222B52] dark:text-white">
                          {isAr ? plan.nameAr : plan.nameEn}
                        </h3>
                        {isFeatured && (
                          <span className="text-xs font-bold text-[#6657E8]">
                            {isAr ? 'الأكثر اختياراً' : 'Most Popular'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#69718B] dark:text-slate-400">
                        {isAr ? plan.audienceAr : plan.audienceEn}
                      </p>

                      <div className="mt-5 flex items-baseline gap-1.5">
                        <span className="font-mono text-3xl font-extrabold text-[#222B52] tabular-nums dark:text-white">
                          ${plan.monthlyPriceUsd}
                        </span>
                        <span className="text-xs text-[#69718B]">
                          / {isAr ? 'شهرياً' : 'month'}
                        </span>
                      </div>

                      <ul className="mt-6 space-y-2.5 border-t border-[#E6E8F0] pt-5 text-xs text-[#222B52] dark:border-slate-800 dark:text-slate-200">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[#23B99A] shrink-0" />
                          <span>
                            {isAr ? 'الأنشطة:' : 'Activities:'}{' '}
                            <strong className="font-mono tabular-nums">
                              {plan.activityLimit === 'unlimited'
                                ? isAr
                                  ? 'غير محدود'
                                  : 'Unlimited'
                                : plan.activityLimit}
                            </strong>
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[#23B99A] shrink-0" />
                          <span>
                            {isAr ? 'الفصول الدراسية:' : 'Classrooms:'}{' '}
                            <strong className="font-mono tabular-nums">
                              {plan.classLimit === 'unlimited'
                                ? isAr
                                  ? 'غير محدود'
                                  : 'Unlimited'
                                : plan.classLimit}
                            </strong>
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[#23B99A] shrink-0" />
                          <span>
                            {isAr ? 'توليد الذكاء الاصطناعي:' : 'AI Generations:'}{' '}
                            <strong className="font-mono tabular-nums">
                              {plan.aiGenerationsPerMonth === 'unlimited'
                                ? isAr
                                  ? 'غير محدود'
                                  : 'Unlimited'
                                : `${plan.aiGenerationsPerMonth} / ${isAr ? 'شهر' : 'mo'}`}
                            </strong>
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[#23B99A] shrink-0" />
                          <span>
                            {isAr
                              ? 'تصدير أوراق العمل واللعب دون اتصال'
                              : 'Printable worksheets & offline mode'}
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div className="mt-6 pt-2">
                      <Button
                        variant={isFeatured ? 'primary' : 'outline'}
                        size="md"
                        className="w-full"
                        onClick={() =>
                          plan.id === 'free'
                            ? onCreateActivity()
                            : onEnterWorkspace('billing')
                        }
                      >
                        {plan.id === 'free'
                          ? isAr
                            ? 'ابدأ مجاناً الآن'
                            : 'Start Free'
                          : isAr
                            ? 'عرض تفاصيل الباقة'
                            : 'View Plan Details'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 6: FINAL CALL TO ACTION BANNER
            ================================================================= */}
        <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#222B52] px-6 py-10 text-white sm:px-12 sm:py-14 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-3 text-center md:text-start max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                {isAr
                  ? 'جاهز لتحويل دروسك إلى ألعاب تعليمية ممتعة؟'
                  : 'Ready to turn your lessons into interactive games?'}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {user
                  ? isAr
                    ? `أهلاً بك يا ${user.displayName} — ادخل مباشرة إلى مساحتك التفاعلية لمتابعة أنشطتك.`
                    : `Welcome back, ${user.displayName} — enter your workspace to continue.`
                  : isAr
                    ? 'سجّل الدخول أو أنشئ حسابك المجاني في راقين للبدء في صناعة الأنشطة وإدارة الفصول.'
                    : 'Sign in or create your free RAQEN account to build activities and manage classrooms.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              {showCreatorCtas && (
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<Plus className="h-5 w-5" />}
                  onClick={() => onCreateActivity()}
                >
                  {dict.createActivity}
                </Button>
              )}
              <Button
                variant="mint"
                size="lg"
                onClick={() => onEnterWorkspace(isLearner ? 'student_home' : 'dashboard')}
              >
                {isSignedIn ? workspaceLabel : isAr ? 'تسجيل الدخول للوحة' : 'Sign In to Workspace'}
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================
          CLEAN FOOTER
          ================================================================= */}
      <footer className="border-t border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1320px] flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <RaqenLogo size="sm" variant="horizontal" uiLang={uiLang} />
            <span className="text-xs text-[#69718B] dark:text-slate-400">
              · {isAr ? 'ارتقِ بالتعلّم، وأطلق الإبداع.' : 'RISE · LEARN · CREATE'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#69718B] dark:text-slate-400">
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="hover:text-[#6657E8] cursor-pointer"
            >
              {isAr ? 'لوحة التحكم' : 'Dashboard'}
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('community')}
              className="hover:text-[#6657E8] cursor-pointer"
            >
              {dict.navCommunity}
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('settings')}
              className="hover:text-[#6657E8] cursor-pointer"
            >
              {dict.navSettings}
            </button>
            <span>© 2026 {isAr ? 'راقين' : 'RAQEN'}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
