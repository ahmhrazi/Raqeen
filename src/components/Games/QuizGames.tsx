import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, SkipForward, Sparkles, XCircle, Zap } from 'lucide-react';
import { seededShuffle } from '../../../shared/gameLogic.ts';
import type { McqItem, QuestionAttempt } from '../../../shared/types.ts';
import { playSound } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

interface PreparedQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  imageUrl?: string;
  tfStatement?: { statement: string; isTrue: boolean };
}

const OPTION_ACCENTS = ['#6657E8', '#0D9488', '#D97706', '#7C3AED'];

export const QuizGames: React.FC<GameEngineProps> = ({
  activity,
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);
  const [questionStart, setQuestionStart] = useState<number>(() => Date.now());

  const prepared = useMemo<PreparedQuestion[]>(() => {
    const base = content.questions.length > 0 ? content.questions : [];
    const ordered = activity.settings.shuffleItems ? seededShuffle(base, 42) : base;

    return ordered.map((q: McqItem, idx: number) => {
      if (templateId === 'true_or_false') {
        const shouldBeTrue = idx % 2 === 0;
        const correctOpt = q.options[q.correctIndex] ?? q.options[0] ?? '';
        const wrongOpt = q.options.find((_, i) => i !== q.correctIndex) ?? correctOpt;
        const shownAnswer = shouldBeTrue ? correctOpt : wrongOpt;
        const isTrue = shownAnswer === correctOpt;
        return {
          id: q.id,
          prompt: q.prompt,
          options: isAr ? ['صح', 'خطأ'] : ['True', 'False'],
          correctIndex: isTrue ? 0 : 1,
          explanation: q.explanation ?? `${q.prompt} -> ${correctOpt}`,
          imageUrl: q.imageUrl,
          tfStatement: {
            statement: `${q.prompt} — "${shownAnswer}"`,
            isTrue,
          },
        };
      }

      if (activity.settings.shuffleOptions && q.options.length > 1) {
        const indexed = q.options.map((text, i) => ({ text, isCorrect: i === q.correctIndex }));
        const shuffled = seededShuffle(indexed, 100 + idx);
        return {
          id: q.id,
          prompt: q.prompt,
          options: shuffled.map((o) => o.text),
          correctIndex: shuffled.findIndex((o) => o.isCorrect),
          explanation: q.explanation,
          imageUrl: q.imageUrl,
        };
      }
      return {
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        imageUrl: q.imageUrl,
      };
    });
  }, [activity.settings.shuffleItems, activity.settings.shuffleOptions, content.questions, isAr, templateId]);

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [streak, setStreak] = useState(0);

  // Gameshow lifelines
  const [used5050, setUsed5050] = useState(false);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [usedDouble, setUsedDouble] = useState(false);
  const [doubleActive, setDoubleActive] = useState(false);
  const [usedSkip, setUsedSkip] = useState(false);

  const current = prepared[index];

  const handleSelect = (optIdx: number) => {
    if (selectedIdx !== null || !current || eliminatedIndices.includes(optIdx)) return;
    setSelectedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    setStreak((s) => (isCorrect ? s + 1 : 0));

    const attempt: QuestionAttempt = {
      itemId: current.id,
      prompt: current.tfStatement ? current.tfStatement.statement : current.prompt,
      selectedAnswer: current.options[optIdx] ?? '',
      expectedAnswer: current.options[current.correctIndex] ?? '',
      isCorrect,
      timeSpentMs: Date.now() - questionStart,
    };
    const nextAttempts = doubleActive && isCorrect ? [...attempts, attempt, attempt] : [...attempts, attempt];
    setAttempts(nextAttempts);

    window.setTimeout(() => {
      if (index + 1 >= prepared.length) {
        onComplete(nextAttempts, Date.now() - startTime);
      } else {
        setIndex((i) => i + 1);
        setSelectedIdx(null);
        setEliminatedIndices([]);
        setDoubleActive(false);
        setQuestionStart(Date.now());
      }
    }, activity.settings.showExplanations ? 1100 : 650);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!current || selectedIdx !== null) return;
      const num = Number(e.key);
      if (num >= 1 && num <= current.options.length) {
        handleSelect(num - 1);
      }
      if (templateId === 'true_or_false') {
        if (e.key.toLowerCase() === 't') handleSelect(0);
        if (e.key.toLowerCase() === 'f') handleSelect(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!current) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        <p className="stage-subtext text-sm">
          {isAr ? 'لا توجد أسئلة متاحة في هذا النشاط.' : 'No questions available in this activity yet.'}
        </p>
      </div>
    );
  }

  const trigger5050 = () => {
    if (used5050 || selectedIdx !== null) return;
    const wrong = current.options
      .map((_, i) => i)
      .filter((i) => i !== current.correctIndex)
      .slice(0, 2);
    setEliminatedIndices(wrong);
    setUsed5050(true);
    playSound('flip', soundEnabled);
  };

  const triggerSkip = () => {
    if (usedSkip || selectedIdx !== null) return;
    setUsedSkip(true);
    playSound('flip', soundEnabled);
    const attempt: QuestionAttempt = {
      itemId: current.id,
      prompt: current.prompt,
      selectedAnswer: isAr ? 'تخطي' : 'Skipped',
      expectedAnswer: current.options[current.correctIndex] ?? '',
      isCorrect: true,
      timeSpentMs: Date.now() - questionStart,
    };
    const nextAttempts = [...attempts, attempt];
    if (index + 1 >= prepared.length) {
      onComplete(nextAttempts, Date.now() - startTime);
    } else {
      setAttempts(nextAttempts);
      setIndex((i) => i + 1);
      setEliminatedIndices([]);
      setDoubleActive(false);
      setQuestionStart(Date.now());
    }
  };

  const isGameshow = templateId === 'gameshow_quiz';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Progress & Gameshow Stage Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-3 ${
          isGameshow
            ? 'border-indigo-500/40 bg-indigo-950/90 text-white shadow-md'
            : 'stage-card'
        }`}
      >
        <div className="flex items-center gap-3 text-sm font-bold">
          <span className="tabular-nums">
            {isAr ? `السؤال ${index + 1} من ${prepared.length}` : `Question ${index + 1} of ${prepared.length}`}
          </span>
          <span aria-hidden="true" className="opacity-30">|</span>
          <span className="inline-flex items-center gap-1.5 text-amber-400 tabular-nums">
            <Zap className="h-4 w-4" />
            {isAr ? `تتابع: ${streak}` : `Streak: ${streak}`}
          </span>
        </div>

        {isGameshow && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={trigger5050}
              disabled={used5050 || selectedIdx !== null}
              className="rounded-lg border border-indigo-400/50 bg-indigo-900/70 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-800 disabled:opacity-40 whitespace-nowrap"
            >
              50:50
            </button>
            <button
              type="button"
              onClick={() => {
                if (!usedDouble) {
                  setUsedDouble(true);
                  setDoubleActive(true);
                  playSound('flip', soundEnabled);
                }
              }}
              disabled={usedDouble || selectedIdx !== null}
              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                doubleActive
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-indigo-400/50 bg-indigo-900/70 text-white hover:bg-indigo-800 disabled:opacity-40'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              2x
            </button>
            <button
              type="button"
              onClick={triggerSkip}
              disabled={usedSkip || selectedIdx !== null}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/50 bg-indigo-900/70 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-800 disabled:opacity-40 whitespace-nowrap"
            >
              <SkipForward className="h-3.5 w-3.5" />
              {isAr ? 'تخطي' : 'Skip'}
            </button>
          </div>
        )}
      </div>

      {/* Progress Track */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-black/15">
        <div
          className="h-full bg-[#6657E8] transition-all duration-300"
          style={{ width: `${((index + (selectedIdx !== null ? 1 : 0)) / prepared.length) * 100}%` }}
        />
      </div>

      {/* Main Question Card */}
      <div
        className={`rounded-2xl border p-6 shadow-md sm:p-8 ${
          isGameshow
            ? 'border-indigo-400/40 bg-gradient-to-b from-indigo-950 to-slate-950 text-white'
            : 'stage-card'
        }`}
      >
        {(current.imageUrl || (templateId === 'image_quiz' && content.diagramImageUrl)) && (
          <div className="stage-card-muted mb-6 overflow-hidden rounded-xl border">
            <img
              src={current.imageUrl || content.diagramImageUrl}
              alt={current.prompt}
              referrerPolicy="no-referrer"
              className="mx-auto max-h-64 w-full object-contain"
            />
          </div>
        )}

        <h3 className={`text-xl font-bold leading-relaxed sm:text-2xl ${isGameshow ? 'text-white' : 'stage-text'}`}>
          {current.tfStatement ? current.tfStatement.statement : current.prompt}
        </h3>

        <div className={`mt-6 grid gap-3.5 ${templateId === 'true_or_false' ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {current.options.map((opt, optIdx) => {
            const isEliminated = eliminatedIndices.includes(optIdx);
            const isSelected = selectedIdx === optIdx;
            const isCorrectOpt = optIdx === current.correctIndex;
            const showOutcome = selectedIdx !== null;

            let btnStyle = isGameshow
              ? 'border-indigo-500/40 bg-indigo-900/60 text-white hover:border-amber-400 hover:bg-indigo-800/80'
              : 'stage-option';

            if (isEliminated) {
              btnStyle = 'border-transparent bg-black/10 opacity-30 cursor-not-allowed';
            } else if (showOutcome) {
              if (isCorrectOpt) {
                btnStyle = 'border-emerald-500 bg-emerald-600 text-white shadow-sm';
              } else if (isSelected) {
                btnStyle = 'border-rose-500 bg-rose-600 text-white shadow-sm';
              } else {
                btnStyle = 'stage-option opacity-45';
              }
            }

            const badgeColor =
              templateId === 'true_or_false'
                ? optIdx === 0
                  ? '#10B981'
                  : '#EF4444'
                : OPTION_ACCENTS[optIdx % OPTION_ACCENTS.length];

            return (
              <button
                key={optIdx}
                type="button"
                disabled={isEliminated || selectedIdx !== null}
                onClick={() => handleSelect(optIdx)}
                className={`flex min-h-[60px] items-center justify-between gap-3 rounded-xl border-2 px-4 py-3.5 text-start text-base font-bold transition duration-150 hover:-translate-y-0.5 ${btnStyle}`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold text-white shadow-xs tabular-nums"
                    style={{ backgroundColor: badgeColor }}
                  >
                    {optIdx + 1}
                  </span>
                  <span>{opt}</span>
                </div>
                {showOutcome && isCorrectOpt && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-white" />
                )}
                {showOutcome && isSelected && !isCorrectOpt && (
                  <XCircle className="h-5 w-5 shrink-0 text-white" />
                )}
              </button>
            );
          })}
        </div>

        {selectedIdx !== null && activity.settings.showExplanations && current.explanation && (
          <div className="stage-card-muted mt-5 flex items-start gap-3 rounded-xl border p-4 text-sm">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#6657E8]" />
            <span>{current.explanation}</span>
          </div>
        )}
      </div>
    </div>
  );
};
