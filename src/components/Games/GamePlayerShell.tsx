import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Printer,
  RotateCcw,
  Share2,
  Sliders,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { calculateSubmissionMetrics } from '../../../shared/gameLogic.ts';
import { t } from '../../../shared/i18n.ts';
import { getTemplateById } from '../../../shared/templates.ts';
import { getCompatibleTemplates, resolveContentForTemplate } from '../../../shared/transformer.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  GameSettings,
  GameSubmission,
  LanguageCode,
  QuestionAttempt,
  StageThemeId,
  TemplateId,
} from '../../../shared/types.ts';
import { playSound } from '../../lib/sound.ts';
import { CertificateModal } from '../Print/CertificateModal.tsx';
import { TemplateIllustration } from '../Studio/TemplateIllustration.tsx';
import { ArcadeCanvasGames } from './ArcadeCanvasGames.tsx';
import { ChanceRevealGames } from './ChanceRevealGames.tsx';
import { MemoryMatchGames } from './MemoryMatchGames.tsx';
import { QuizGames } from './QuizGames.tsx';
import { SortingOrderGames } from './SortingOrderGames.tsx';
import { VisualMathOralGames } from './VisualMathOralGames.tsx';
import { WordLanguageGames } from './WordLanguageGames.tsx';

interface GamePlayerShellProps {
  activity: Activity;
  assignment?: Assignment;
  studentName: string;
  userId: string;
  uiLang: LanguageCode;
  autoStart?: boolean;
  submissions?: GameSubmission[];
  classrooms?: Classroom[];
  onExit: () => void;
  onEdit?: () => void;
  onPrint?: () => void;
  onSubmitResult: (submission: GameSubmission) => Promise<void>;
  onQuickAssign?: (input: {
    classroomId: string;
    activityId: string;
    title: string;
    dueDate?: string;
    maxAttempts: number;
  }) => Promise<void>;
}

interface ThemeVisualMeta {
  id: StageThemeId;
  ar: string;
  en: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
}

const STAGE_THEMES: ThemeVisualMeta[] = [
  {
    id: 'classic',
    ar: 'كلاسيكي',
    en: 'Classic',
    previewBg: '#EEF4FB',
    previewCard: '#FFFFFF',
    previewAccent: '#6657E8',
  },
  {
    id: 'chalkboard',
    ar: 'السبورة',
    en: 'Chalkboard',
    previewBg: '#143F2D',
    previewCard: '#1F5C41',
    previewAccent: '#EAB308',
  },
  {
    id: 'space',
    ar: 'الفضاء',
    en: 'Space',
    previewBg: '#0E1330',
    previewCard: '#1D2558',
    previewAccent: '#38BDF8',
  },
  {
    id: 'ocean',
    ar: 'المحيط',
    en: 'Ocean',
    previewBg: '#0A4D68',
    previewCard: '#0E6B8C',
    previewAccent: '#2DD4BF',
  },
  {
    id: 'wood',
    ar: 'مكتب خشبي',
    en: 'Wood',
    previewBg: '#D4A672',
    previewCard: '#FFFDF7',
    previewAccent: '#B45309',
  },
  {
    id: 'midnight',
    ar: 'ليلي',
    en: 'Midnight',
    previewBg: '#10131C',
    previewCard: '#242C40',
    previewAccent: '#38BDF8',
  },
];

export const GamePlayerShell: React.FC<GamePlayerShellProps> = ({
  activity,
  assignment,
  studentName,
  userId,
  uiLang,
  autoStart = false,
  submissions = [],
  classrooms = [],
  onExit,
  onEdit,
  onPrint,
  onSubmitResult,
  onQuickAssign,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>(activity.templateId);
  const [phase, setPhase] = useState<'intro' | 'playing' | 'results'>(autoStart ? 'playing' : 'intro');
  const [effectiveSettings, setEffectiveSettings] = useState<GameSettings>(() => ({
    ...activity.settings,
    stageTheme: activity.settings.stageTheme ?? 'classic',
  }));
  const [pendingSettings, setPendingSettings] = useState<GameSettings>(() => ({
    ...activity.settings,
    stageTheme: activity.settings.stageTheme ?? 'classic',
  }));
  const [stageTheme, setStageTheme] = useState<StageThemeId>(activity.settings.stageTheme ?? 'classic');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(activity.settings.soundEnabled);
  const [learnerName, setLearnerName] = useState<string>(studentName);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [runKey, setRunKey] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [lastSubmissionId, setLastSubmissionId] = useState<string | null>(null);

  // Share / Assign Modal
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<'url' | 'embed' | null>(null);
  const [assignClassId, setAssignClassId] = useState(classrooms[0]?.id ?? '');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [assignMessage, setAssignMessage] = useState<string | null>(null);

  const [showCertificate, setShowCertificate] = useState(false);
  const [results, setResults] = useState<{
    attempts: QuestionAttempt[];
    durationMs: number;
    score: number;
    maxScore: number;
    accuracy: number;
  } | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'queued_offline'>('idle');

  // Assignment Deadline & Attempt Lockout Logic
  const isPastDue = useMemo(() => {
    if (!assignment?.dueDate) return false;
    const raw = assignment.dueDate.trim();
    const dueTime = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(`${raw}T23:59:59`).getTime()
      : new Date(raw).getTime();
    return !Number.isNaN(dueTime) && dueTime < Date.now();
  }, [assignment?.dueDate]);

  const studentPastAttempts = useMemo(() => {
    if (!assignment) return 0;
    const nameKey = (learnerName || studentName).trim().toLowerCase();
    return submissions.filter(
      (s) => s.assignmentId === assignment.id && (s.userId === userId || s.studentName.trim().toLowerCase() === nameKey),
    ).length;
  }, [assignment, submissions, userId, learnerName, studentName]);

  const isAttemptsExhausted = useMemo(() => {
    if (!assignment || !assignment.maxAttempts) return false;
    return studentPastAttempts >= assignment.maxAttempts;
  }, [assignment, studentPastAttempts]);

  const isLockedOut = Boolean(
    assignment && (assignment.status === 'closed' || isPastDue || isAttemptsExhausted),
  );

  const lockoutReason = useMemo(() => {
    if (!assignment) return null;
    if (assignment.status === 'closed') {
      return isAr ? 'هذا الواجب تم قفله من قِبل المعلم.' : 'This assignment has been closed by the teacher.';
    }
    if (isPastDue) {
      return isAr
        ? `انتهى موعد تسليم هذا الواجب المحدد (${assignment.dueDate}). لا يمكن تقديم تسليمات جديدة.`
        : `The deadline for this assignment (${assignment.dueDate}) has passed.`;
    }
    if (isAttemptsExhausted) {
      return isAr
        ? `لقد استنفدت كامل المحاولات المسموح بها (${assignment.maxAttempts}) لهذا الواجب.`
        : `You have reached the maximum allowed attempts (${assignment.maxAttempts}) for this assignment.`;
    }
    return null;
  }, [assignment, isPastDue, isAttemptsExhausted, isAr]);

  const compatibleTemplates = useMemo(() => getCompatibleTemplates(activity.content), [activity.content]);
  const activeTemplate = useMemo(() => getTemplateById(activeTemplateId), [activeTemplateId]);
  const resolvedContent = useMemo(
    () => resolveContentForTemplate(activity.content, activeTemplateId),
    [activity.content, activeTemplateId],
  );

  const effectiveActivity = useMemo<Activity>(
    () => ({
      ...activity,
      templateId: activeTemplateId,
      settings: { ...effectiveSettings, soundEnabled, stageTheme },
    }),
    [activity, activeTemplateId, effectiveSettings, soundEnabled, stageTheme],
  );

  useEffect(() => {
    document.body.dataset.state = phase === 'playing' ? 'playing' : phase === 'results' ? 'gameover' : 'title';
    return () => {
      delete document.body.dataset.state;
    };
  }, [phase]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase, runKey]);

  useEffect(() => {
    if (phase !== 'intro') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }
    setIsFullscreen(true);
    try {
      if (stageContainerRef.current?.requestFullscreen) {
        await stageContainerRef.current.requestFullscreen();
      }
    } catch {
      // Fallback CSS theater overlay remains active via isFullscreen
    }
  };

  useEffect(() => {
    if (isLockedOut && phase === 'playing' && !results) {
      setPhase('intro');
    }
  }, [isLockedOut, phase, results]);

  const startPlay = (overrideSettings?: GameSettings) => {
    if (isLockedOut) return;
    if (overrideSettings) {
      setEffectiveSettings(overrideSettings);
    }
    setElapsedSec(0);
    setResults(null);
    setShowAnswers(false);
    setSaveState('idle');
    setRunKey((k) => k + 1);
    setPhase('playing');
  };

  const handleComplete = async (attempts: QuestionAttempt[], durationMs: number) => {
    const metrics = calculateSubmissionMetrics(attempts, effectiveSettings.pointsPerCorrect);
    playSound('win', soundEnabled);
    setResults({
      attempts,
      durationMs,
      ...metrics,
    });
    setPhase('results');
    setSaveState('saving');

    const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setLastSubmissionId(subId);

    const submission: GameSubmission = {
      id: subId,
      userId,
      studentName: learnerName.trim() || studentName,
      activityId: activity.id,
      activityTitle: activity.title,
      templateId: activeTemplateId,
      assignmentId: assignment?.id,
      classroomId: assignment?.classroomId,
      score: metrics.score,
      maxScore: metrics.maxScore,
      accuracy: metrics.accuracy,
      durationMs,
      status: 'completed',
      attempts,
      synced: navigator.onLine,
      createdAt: new Date().toISOString(),
    };

    try {
      await onSubmitResult(submission);
      setSaveState(navigator.onLine ? 'saved' : 'queued_offline');
    } catch {
      setSaveState('queued_offline');
    }
  };

  const isCountdown = effectiveSettings.timerMode === 'countdown';
  const remainingSec = isCountdown ? Math.max(0, effectiveSettings.timeLimitSec - elapsedSec) : elapsedSec;
  const displayedSec = effectiveSettings.timerMode === 'none' ? null : remainingSec;
  const countdownExpired = isCountdown && elapsedSec >= effectiveSettings.timeLimitSec;

  const leaderboard = useMemo(() => {
    const matching = submissions.filter((s) => s.activityId === activity.id);
    return [...matching]
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.durationMs - b.durationMs))
      .slice(0, 5);
  }, [activity.id, submissions]);

  const playUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/?play=${activity.id}&autostart=1`;
  const embedHtml = `<iframe style="max-width:100%" src="${playUrl}" width="720" height="520" frameborder="0" allowfullscreen></iframe>`;

  const copyText = async (text: string, kind: 'url' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore headless restriction
    }
    setCopiedState(kind);
    window.setTimeout(() => setCopiedState(null), 2000);
  };

  const renderEngine = () => {
    const engineKey = `${activeTemplateId}_${runKey}`;
    const props = {
      activity: effectiveActivity,
      content: resolvedContent,
      templateId: activeTemplateId,
      uiLang,
      soundEnabled,
      stageTheme,
      onComplete: handleComplete,
    };

    switch (activeTemplateId) {
      case 'quiz':
      case 'true_or_false':
      case 'gameshow_quiz':
      case 'image_quiz':
        return <QuizGames key={engineKey} {...props} />;
      case 'flashcards':
      case 'match_up':
      case 'matching_pairs':
        return <MemoryMatchGames key={engineKey} {...props} />;
      case 'group_sort':
      case 'categorize':
      case 'rank_order':
      case 'timeline':
        return <SortingOrderGames key={engineKey} {...props} />;
      case 'anagram':
      case 'hangman':
      case 'word_search':
      case 'crossword':
      case 'spell_the_word':
      case 'unjumble':
      case 'complete_sentence':
      case 'word_magnets':
        return <WordLanguageGames key={engineKey} {...props} />;
      case 'spin_wheel':
      case 'open_the_box':
      case 'flip_tiles':
        return <ChanceRevealGames key={engineKey} {...props} />;
      case 'maze_chase':
      case 'balloon_pop':
      case 'whack_a_mole':
      case 'airplane':
        return <ArcadeCanvasGames key={engineKey} {...props} />;
      case 'labelled_diagram':
      case 'map_challenge':
      case 'equation_builder':
      case 'speaking_cards':
      case 'watch_and_memorize':
        return <VisualMathOralGames key={engineKey} {...props} />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Activity Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
          >
            {isAr ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            {dict.backToLibrary}
          </button>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{activity.title}</h2>
            <p className="text-xs text-slate-500">
              {isAr ? activeTemplate.nameAr : activeTemplate.nameEn} · {activity.subject} · {activity.gradeLevel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {phase !== 'intro' && (
            <button
              type="button"
              onClick={() => startPlay()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {dict.playAgain}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5748D6]"
          >
            <Share2 className="h-3.5 w-3.5" />
            {dict.shareEmbed}
          </button>
          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              {dict.printWorksheet}
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:text-slate-200"
            >
              <Sliders className="h-3.5 w-3.5" />
              {dict.editInStudio}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Horizontal Switch Template Bar (<1024px) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 lg:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
          {dict.switchTemplate} ({compatibleTemplates.length})
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {compatibleTemplates.map((tpl) => {
            const active = tpl.id === activeTemplateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setActiveTemplateId(tpl.id);
                  if (phase === 'results' || phase === 'playing') {
                    setPhase('playing');
                    setRunKey((k) => k + 1);
                    setElapsedSec(0);
                  }
                }}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#6657E8] bg-[#6657E8] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="h-5 w-8 overflow-hidden rounded border border-white/40">
                  <TemplateIllustration templateId={tpl.id} />
                </span>
                {isAr ? tpl.nameAr : tpl.nameEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 16:9 Stage + Sticky Switch Template Sidebar */}
      <div className="grid min-w-0 w-full gap-6 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="min-w-0 w-full space-y-4">
          {/* Interactive 16:9 Stage */}
          <div
            ref={stageContainerRef}
            data-stage-theme={stageTheme}
            className={`stage-surface relative flex flex-col justify-between rounded-2xl border transition-all duration-300 w-full max-w-full min-w-0 overflow-hidden ${
              isFullscreen
                ? 'fixed inset-0 z-50 overflow-y-auto rounded-none p-4 sm:p-6 md:p-10'
                : 'min-h-[440px] sm:min-h-[480px] lg:min-h-[540px] p-3 sm:p-6'
            }`}
          >
            {/* Stage Inner HUD Bar (Title / Timer / Sound / Fullscreen) */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="stage-card rounded-lg border px-2.5 py-1 text-xs font-bold">
                  {isAr ? activeTemplate.nameAr : activeTemplate.nameEn}
                </span>
                {phase === 'playing' && displayedSec !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                      countdownExpired
                        ? 'border-rose-300 bg-rose-600 text-white'
                        : 'stage-card border'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {Math.floor(displayedSec / 60)}:{String(displayedSec % 60).padStart(2, '0')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={soundEnabled ? (isAr ? 'كتم الصوت' : 'Mute sound') : isAr ? 'تشغيل الصوت' : 'Enable sound'}
                  onClick={() => setSoundEnabled((s) => !s)}
                  className="stage-card rounded-lg border p-1.5 hover:opacity-90"
                >
                  {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? dict.exitFullscreen : dict.fullscreen}
                  className="stage-card inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span>{isFullscreen ? dict.exitFullscreen : dict.fullscreen}</span>
                </button>
              </div>
            </div>

            {countdownExpired && phase === 'playing' && (
              <div className="mb-4 rounded-xl border border-rose-300 bg-rose-600 px-4 py-2 text-center text-xs font-semibold text-white">
                {isAr
                  ? 'انتهى الوقت المحدد — يمكنك إنهاء السؤال الحالي أو إعادة التشغيل.'
                  : 'Time limit reached — finish your current item or restart.'}
              </div>
            )}

            {/* Center Stage Body */}
            <div className="flex flex-1 min-w-0 w-full items-center justify-center py-2">
              {phase === 'intro' && (
                <div className="stage-card mx-auto w-full max-w-xl rounded-2xl border p-8 text-center shadow-lg">
                  <div className="mx-auto mb-4 h-24 w-44 overflow-hidden rounded-xl border border-current/15 shadow-xs">
                    <TemplateIllustration templateId={activeTemplateId} />
                  </div>
                  <h3 className="stage-text text-2xl font-extrabold">{activity.title}</h3>
                  {activity.description && (
                    <p className="stage-subtext mt-2 text-sm">{activity.description}</p>
                  )}
                  <p className="stage-subtext mt-2 text-xs font-medium">
                    {isAr ? activeTemplate.nameAr : activeTemplate.nameEn} ·{' '}
                    {isAr ? activeTemplate.descriptionAr : activeTemplate.descriptionEn}
                  </p>
                  {assignment && (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs font-bold text-amber-500">
                        {isAr ? `واجب صفّي: ${assignment.title}` : `Classroom Assignment: ${assignment.title}`}
                        {assignment.maxAttempts ? (
                          <span className="ms-2 font-mono opacity-90">
                            ({isAr ? `المحاولة ${Math.min(studentPastAttempts + 1, assignment.maxAttempts)} من ${assignment.maxAttempts}` : `Attempt ${Math.min(studentPastAttempts + 1, assignment.maxAttempts)}/${assignment.maxAttempts}`})
                          </span>
                        ) : null}
                      </p>
                      {assignment.dueDate && (
                        <p className="stage-subtext text-[11px]">
                          {isAr ? `آخر موعد للتسليم: ${assignment.dueDate}` : `Due Date: ${assignment.dueDate}`}
                        </p>
                      )}
                    </div>
                  )}

                  {isLockedOut && lockoutReason && (
                    <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span className="text-start">{lockoutReason}</span>
                    </div>
                  )}

                  <div className="mx-auto mt-5 max-w-xs text-start">
                    <label className="stage-subtext mb-1 flex items-center gap-1.5 text-xs font-semibold">
                      <User className="h-3.5 w-3.5" />
                      {isAr ? 'اسم المتعلم (للوحة المتصدرين)' : 'Learner Name (for Leaderboard)'}
                    </label>
                    <input
                      type="text"
                      value={learnerName}
                      onChange={(e) => setLearnerName(e.target.value)}
                      placeholder={isAr ? 'أدخل اسمك...' : 'Enter your name...'}
                      className="stage-option w-full rounded-xl border px-3.5 py-2 text-base font-semibold focus:outline-none"
                    />
                  </div>

                  <div className="mt-6">
                    <button
                      type="button"
                      data-start="true"
                      disabled={isLockedOut}
                      onClick={() => startPlay()}
                      className="stage-primary-btn inline-flex items-center gap-2 rounded-xl px-9 py-3 text-base font-extrabold shadow-md transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100"
                    >
                      {isLockedOut ? <Lock className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      {isLockedOut ? (isAr ? 'الواجب مقفل' : 'Locked') : dict.startGame}
                    </button>
                  </div>
                </div>
              )}

              {phase === 'playing' && <div className="w-full min-w-0">{renderEngine()}</div>}

              {phase === 'results' && results && (
                <div className="mx-auto w-full max-w-3xl space-y-5">
                  <div className="stage-card relative overflow-hidden rounded-2xl border p-7 text-center shadow-lg">
                    {results.accuracy >= 60 && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex justify-around">
                        {['#6657E8', '#23B99A', '#FFB84D', '#FF7185', '#38BDF8', '#6657E8'].map((c, idx) => (
                          <span
                            key={idx}
                            className="animate-confetti-drop h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: c, animationDelay: `${idx * 90}ms` }}
                          />
                        ))}
                      </div>
                    )}
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
                      <Trophy className="h-7 w-7" />
                    </div>
                    <h3 className="stage-text text-2xl font-extrabold">
                      {results.accuracy >= 85
                        ? isAr
                          ? 'أداء أسطوري!'
                          : 'Outstanding Victory!'
                        : isAr
                          ? 'اكتمل التحدي!'
                          : 'Challenge Complete!'}
                    </h3>
                    <p className="stage-subtext mt-1 text-xs">
                      {saveState === 'saved'
                        ? isAr
                          ? 'تم حفظ النتيجة ومزامنتها في التحليلات ولوحة المتصدرين.'
                          : 'Result saved and synced to analytics and leaderboard.'
                        : saveState === 'queued_offline'
                          ? isAr
                            ? 'تم حفظ النتيجة محلياً وستتم مزامنتها عند عودة الاتصال.'
                            : 'Saved offline — queued to sync when back online.'
                          : isAr
                            ? 'جاري حفظ النتيجة...'
                            : 'Saving result...'}
                    </p>

                    <div className="mt-5 grid grid-cols-3 gap-4">
                      <div className="stage-card-muted rounded-xl border p-4">
                        <div className="stage-subtext text-xs">{dict.score}</div>
                        <div className="stage-text mt-1 font-mono text-2xl font-bold tabular-nums">
                          {results.score}
                        </div>
                      </div>
                      <div className="stage-card-muted rounded-xl border p-4">
                        <div className="stage-subtext text-xs">{dict.accuracy}</div>
                        <div className="mt-1 font-mono text-2xl font-bold text-emerald-500 tabular-nums">
                          {results.accuracy}%
                        </div>
                      </div>
                      <div className="stage-card-muted rounded-xl border p-4">
                        <div className="stage-subtext text-xs">{dict.time}</div>
                        <div className="stage-text mt-1 font-mono text-2xl font-bold tabular-nums">
                          {Math.round(results.durationMs / 1000)}
                          {isAr ? 'ث' : 's'}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      {results.accuracy >= 60 && (
                        <button
                          type="button"
                          onClick={() => setShowCertificate(true)}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:from-amber-600 hover:to-amber-700"
                        >
                          <Award className="h-4 w-4" />
                          {isAr ? 'شهادة التقدير والتفوق' : 'Achievement Certificate'}
                        </button>
                      )}
                      {!isLockedOut && (
                        <button
                          type="button"
                          data-start="true"
                          onClick={() => startPlay()}
                          className="stage-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold shadow-sm hover:opacity-95"
                        >
                          <RotateCcw className="h-4 w-4" />
                          {dict.playAgain}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAnswers((s) => !s)}
                        className="stage-option inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold"
                      >
                        <Eye className="h-4 w-4" />
                        {showAnswers ? (isAr ? 'إخفاء الإجابات' : 'Hide answers') : dict.showAnswersBtn}
                      </button>
                      <button
                        type="button"
                        onClick={onExit}
                        className="stage-option rounded-xl border px-5 py-2.5 text-sm font-semibold"
                      >
                        {dict.backToLibrary}
                      </button>
                    </div>
                    {isLockedOut && lockoutReason && (
                      <p className="mt-3 text-xs font-semibold text-rose-500">
                        {lockoutReason}
                      </p>
                    )}
                  </div>

                  {/* Wordwall Leaderboard */}
                  {leaderboard.length > 0 && (
                    <div className="stage-card rounded-2xl border p-6 shadow-sm">
                      <div className="mb-3 flex items-center gap-2">
                        <Trophy className="h-4 w-4 text-amber-500" />
                        <h4 className="stage-text text-sm font-bold">{dict.leaderboardTitle}</h4>
                      </div>
                      <div className="space-y-2">
                        {leaderboard.map((entry, idx) => {
                          const isMine = entry.id === lastSubmissionId;
                          return (
                            <div
                              key={entry.id}
                              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                                isMine
                                  ? 'border-[#6657E8] bg-[#6657E8]/10 font-bold'
                                  : 'stage-card-muted'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-black/15 font-mono text-[11px] font-bold tabular-nums">
                                  #{idx + 1}
                                </span>
                                <span className="stage-text font-semibold">{entry.studentName}</span>
                              </div>
                              <div className="flex items-center gap-4 font-mono tabular-nums">
                                <span className="font-bold text-emerald-500">
                                  {entry.score} {isAr ? 'نقطة' : 'pts'}
                                </span>
                                <span className="stage-text">{entry.accuracy}%</span>
                                <span className="stage-subtext">
                                  {Math.round(entry.durationMs / 1000)}
                                  {isAr ? 'ث' : 's'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Toggleable Show Answers Breakdown */}
                  {showAnswers && (
                    <div className="stage-card rounded-2xl border p-6 shadow-sm">
                      <h4 className="stage-text mb-4 text-sm font-bold">
                        {isAr ? 'تفاصيل الإجابات' : 'Answer Breakdown'}
                      </h4>
                      <div className="space-y-2.5">
                        {results.attempts.map((att, idx) => (
                          <div
                            key={`${att.itemId}_${idx}`}
                            className="stage-card-muted flex items-start justify-between gap-4 rounded-xl border p-3.5 text-sm"
                          >
                            <div>
                              <div className="stage-text font-semibold">{att.prompt}</div>
                              <div className="stage-subtext mt-1 text-xs">
                                {isAr ? 'إجابتك:' : 'Selected:'}{' '}
                                <span className="font-semibold">{att.selectedAnswer}</span> ·{' '}
                                {isAr ? 'الإجابة الصحيحة:' : 'Expected:'}{' '}
                                <span className="font-bold text-emerald-500">{att.expectedAnswer}</span>
                              </div>
                            </div>
                            {att.isCorrect ? (
                              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                            ) : (
                              <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Visual Wordwall Themes Strip Directly Beneath the 16:9 Stage */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Palette className="h-4 w-4 text-[#6657E8]" />
              <span>{dict.visualThemes}</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {STAGE_THEMES.map((themeItem) => {
                const selected = stageTheme === themeItem.id;
                return (
                  <button
                    key={themeItem.id}
                    type="button"
                    onClick={() => setStageTheme(themeItem.id)}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-center transition ${
                      selected
                        ? 'border-[#6657E8] ring-2 ring-[#6657E8]/25'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <div
                      className="flex h-10 w-full items-center justify-center p-1.5"
                      style={{ backgroundColor: themeItem.previewBg }}
                    >
                      <div
                        className="flex h-full w-4/5 items-center justify-center rounded border border-white/25"
                        style={{ backgroundColor: themeItem.previewCard }}
                      >
                        <span
                          className="h-2 w-6 rounded-full"
                          style={{ backgroundColor: themeItem.previewAccent }}
                        />
                      </div>
                    </div>
                    <span
                      className={`py-1.5 text-[11px] font-bold ${
                        selected
                          ? 'bg-sky-50 text-[#6657E8] dark:bg-sky-950/40 dark:text-sky-300'
                          : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {isAr ? themeItem.ar : themeItem.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Wordwall Game Options Panel ("خيارات اللعب") */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setOptionsOpen((o) => !o)}
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white"
              >
                <Sliders className="h-4 w-4 text-[#6657E8]" />
                <span>{dict.gameOptions}</span>
                <span className="text-[11px] font-normal text-slate-500">
                  {optionsOpen ? (isAr ? '(إخفاء)' : '(Hide)') : isAr ? '(تخصيص المؤقت والخلط)' : '(Customize timer & shuffle)'}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>
                  {effectiveSettings.timerMode === 'none'
                    ? isAr
                      ? 'بدون مؤقت'
                      : 'No timer'
                    : effectiveSettings.timerMode === 'count_up'
                      ? isAr
                        ? 'عد تصاعدي'
                        : 'Count up'
                      : isAr
                        ? `عد تنازلي (${effectiveSettings.timeLimitSec}ث)`
                        : `Countdown (${effectiveSettings.timeLimitSec}s)`}
                </span>
                <span>·</span>
                <span>
                  {effectiveSettings.shuffleItems
                    ? isAr
                      ? 'ترتيب عشوائي'
                      : 'Shuffled'
                    : isAr
                      ? 'الترتيب الأصلي'
                      : 'Original order'}
                </span>
              </div>
            </div>

            {optionsOpen && (
              <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {isAr ? 'نظام المؤقت' : 'Timer'}
                  </label>
                  <select
                    value={pendingSettings.timerMode}
                    onChange={(e) =>
                      setPendingSettings((s) => ({
                        ...s,
                        timerMode: e.target.value as GameSettings['timerMode'],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="none">{isAr ? 'بدون مؤقت' : 'None'}</option>
                    <option value="count_up">{isAr ? 'عد تصاعدي' : 'Count up'}</option>
                    <option value="countdown">{isAr ? 'عد تنازلي' : 'Countdown'}</option>
                  </select>
                </div>

                {pendingSettings.timerMode === 'countdown' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {isAr ? 'المدة (بالثواني)' : 'Seconds'}
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={600}
                      value={pendingSettings.timeLimitSec}
                      onChange={(e) =>
                        setPendingSettings((s) => ({
                          ...s,
                          timeLimitSec: Number(e.target.value) || 60,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                )}

                <div className="flex flex-col justify-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={pendingSettings.shuffleItems}
                      onChange={(e) =>
                        setPendingSettings((s) => ({ ...s, shuffleItems: e.target.checked }))
                      }
                    />
                    {isAr ? 'خلط ترتيب الأسئلة' : 'Shuffle item order'}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={pendingSettings.shuffleOptions}
                      onChange={(e) =>
                        setPendingSettings((s) => ({ ...s, shuffleOptions: e.target.checked }))
                      }
                    />
                    {isAr ? 'خلط خيارات الإجابة' : 'Shuffle options'}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={pendingSettings.showExplanations}
                      onChange={(e) =>
                        setPendingSettings((s) => ({ ...s, showExplanations: e.target.checked }))
                      }
                    />
                    {isAr ? 'إظهار التغذية الراجعة' : 'Show explanations'}
                  </label>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => startPlay(pendingSettings)}
                    className="w-full rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-bold text-white hover:bg-[#5748D6]"
                  >
                    {isAr ? 'تطبيق وإعادة اللعب' : 'Apply & Replay'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Sticky Switch Template End Panel (Wordwall signature with SVG thumbnails) */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{dict.switchTemplate}</h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {compatibleTemplates.length}
              </span>
            </div>
            <div className="max-h-[560px] space-y-1.5 overflow-y-auto pe-1">
              {compatibleTemplates.map((tpl) => {
                const active = tpl.id === activeTemplateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setActiveTemplateId(tpl.id);
                      if (phase === 'results' || phase === 'playing') {
                        setPhase('playing');
                        setRunKey((k) => k + 1);
                        setElapsedSec(0);
                      }
                      stageContainerRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-start text-xs font-bold transition ${
                      active
                        ? 'border-[#6657E8] bg-[#6657E8] text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-[#6657E8] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100'
                    }`}
                  >
                    <span className="h-7 w-12 shrink-0 overflow-hidden rounded-md border border-black/10">
                      <TemplateIllustration templateId={tpl.id} />
                    </span>
                    <span className="truncate">{isAr ? tpl.nameAr : tpl.nameEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Share / Embed / Quick Assign Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{dict.shareEmbed}</h3>
                <p className="text-xs text-slate-500">{activity.title}</p>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Close'}
                onClick={() => setShareOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Link2 className="h-3.5 w-3.5 text-[#6657E8]" />
                {isAr ? 'رابط التشغيل المباشر' : 'Direct Play Link'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={playUrl}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => copyText(playUrl, 'url')}
                  className="rounded-xl bg-[#6657E8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5748D6]"
                >
                  {copiedState === 'url' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Code2 className="h-3.5 w-3.5 text-[#6657E8]" />
                {isAr ? 'كود التضمين (HTML Embed)' : 'Embed Code (iframe)'}
              </label>
              <div className="flex gap-2">
                <textarea
                  readOnly
                  dir="ltr"
                  rows={2}
                  value={embedHtml}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => copyText(embedHtml, 'embed')}
                  className="self-start rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:text-slate-200"
                >
                  {copiedState === 'embed' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
            </div>

            {onQuickAssign && classrooms.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!assignClassId) return;
                  await onQuickAssign({
                    classroomId: assignClassId,
                    activityId: activity.id,
                    title: activity.title,
                    dueDate: assignDueDate || undefined,
                    maxAttempts: 3,
                  });
                  setAssignMessage(
                    isAr ? 'تم تعيين النشاط كواجب للفصل بنجاح!' : 'Assigned to classroom!',
                  );
                }}
                className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                  <CalendarPlus className="h-4 w-4 text-[#6657E8]" />
                  {dict.assignToClass}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={assignClassId}
                    onChange={(e) => setAssignClassId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-bold text-white hover:bg-[#5748D6]"
                  >
                    {dict.assignToClass}
                  </button>
                </div>
                {assignMessage && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {assignMessage}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}
      {showCertificate && (
        <CertificateModal
          open={showCertificate}
          studentName={learnerName || studentName}
          activityTitle={activity.title}
          templateName={isAr ? activeTemplate.nameAr : activeTemplate.nameEn}
          score={results?.score ?? 0}
          accuracy={results?.accuracy ?? 0}
          className={assignment ? classrooms.find((c) => c.id === assignment.classroomId)?.name : undefined}
          subject={activity.subject}
          uiLang={uiLang}
          onClose={() => setShowCertificate(false)}
        />
      )}
    </div>
  );
};
