import React, { useEffect, useMemo, useState } from 'react';
import { Check, Eye, MapPin, Mic, RotateCcw, Volume2 } from 'lucide-react';
import { evaluateMathExpression, seededShuffle } from '../../../shared/gameLogic.ts';
import type { DiagramPoint, EquationItem, QuestionAttempt, SequenceItem, SpeakingPrompt } from '../../../shared/types.ts';
import { playSound, speakText } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const VisualMathOralGames: React.FC<GameEngineProps> = ({
  activity,
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);

  if (templateId === 'labelled_diagram' || templateId === 'map_challenge') {
    return (
      <DiagramOrMapView
        imageUrl={content.diagramImageUrl}
        points={content.diagramPoints}
        isMap={templateId === 'map_challenge'}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  if (templateId === 'equation_builder') {
    return (
      <EquationBuilderView
        equations={content.equations}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  if (templateId === 'speaking_cards') {
    return (
      <SpeakingCardsView
        prompts={content.speakingPrompts}
        lang={activity.language}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  return (
    <WatchAndMemorizeView
      sequence={content.sequence}
      isAr={isAr}
      soundEnabled={soundEnabled}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

const DiagramOrMapView: React.FC<{
  imageUrl?: string;
  points: DiagramPoint[];
  isMap: boolean;
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ imageUrl, points, isMap, isAr, soundEnabled, startTime, onComplete }) => {
  const shuffledLabels = useMemo(() => seededShuffle(points, 51), [points]);
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  if (points.length === 0) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف نقاطاً تفاعلية في الاستوديو.' : 'Add diagram hotspots in the studio to play.'}
      </div>
    );
  }

  const assignPin = (pinId: string, labelOverride?: string) => {
    const lid = labelOverride ?? selectedLabelId;
    if (checked || !lid) return;
    playSound('flip', soundEnabled);
    setPlacements((prev) => ({ ...prev, [pinId]: lid }));
    setSelectedLabelId(null);
  };

  const handleCheck = () => {
    setChecked(true);
    const attempts: QuestionAttempt[] = points.map((pt) => {
      const assignedLabelId = placements[pt.id];
      const chosen = points.find((x) => x.id === assignedLabelId)?.label ?? (isAr ? 'غير محدد' : 'Unpinned');
      return {
        itemId: pt.id,
        prompt: pt.hint ?? pt.label,
        selectedAnswer: chosen,
        expectedAnswer: pt.label,
        isCorrect: assignedLabelId === pt.id,
        timeSpentMs: 4500,
      };
    });
    const okCount = attempts.filter((a) => a.isCorrect).length;
    playSound(okCount >= Math.ceil(points.length / 2) ? 'win' : 'wrong', soundEnabled);
    window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 900);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_280px]">
      <div className="stage-card rounded-2xl border p-4 shadow-md">
        <div className="stage-card-muted relative overflow-hidden rounded-xl border">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={
                isMap
                  ? isAr
                    ? 'تحدي الخريطة التفاعلية'
                    : 'Interactive map challenge'
                  : isAr
                    ? 'مخطط تفاعلي بالتسميات'
                    : 'Interactive labelled diagram'
              }
              referrerPolicy="no-referrer"
              className="block h-auto w-full object-cover"
            />
          ) : (
            <svg viewBox="0 0 800 500" className="block h-auto w-full bg-slate-100 dark:bg-slate-800">
              <rect width="800" height="500" fill="none" stroke="#CBD5E1" strokeWidth="2" />
              <path d="M80 280 Q220 120 420 220 T720 190" fill="none" stroke="#6657E8" strokeWidth="3" strokeDasharray="6 6" />
              <circle cx="400" cy="250" r="140" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            </svg>
          )}

          {points.map((pt, idx) => {
            const assignedId = placements[pt.id];
            const assignedLabel = points.find((p) => p.id === assignedId)?.label;
            const isOk = checked && assignedId === pt.id;
            const isBad = checked && assignedId !== pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const lblId = e.dataTransfer.getData('text/plain');
                  if (lblId) assignPin(pt.id, lblId);
                }}
                onClick={() => assignPin(pt.id)}
                style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold shadow-md transition ${
                  isOk
                    ? 'border-white bg-emerald-600 text-white'
                    : isBad
                      ? 'border-white bg-rose-600 text-white'
                      : assignedLabel
                        ? 'border-white bg-[#6657E8] text-white'
                        : selectedLabelId
                          ? 'border-amber-500 bg-amber-400 text-slate-950 scale-110'
                          : 'border-slate-900 bg-white text-slate-900'
                }`}
              >
                <MapPin className="h-3 w-3" />
                <span className="tabular-nums">{assignedLabel ? assignedLabel : idx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="stage-card flex flex-col justify-between rounded-2xl border p-5 shadow-md">
        <div>
          <h4 className="stage-text mb-2 text-sm font-extrabold">
            {isAr ? 'اسحب التسمية أو انقر على النقطة' : 'Drag a label or tap a pin'}
          </h4>
          <div className="space-y-2">
            {shuffledLabels.map((lbl) => {
              const isSelected = selectedLabelId === lbl.id;
              const isUsed = Object.values(placements).includes(lbl.id);
              return (
                <button
                  key={lbl.id}
                  type="button"
                  draggable={!checked}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', lbl.id)}
                  onClick={() => !checked && setSelectedLabelId(isSelected ? null : lbl.id)}
                  className={`w-full cursor-grab rounded-xl border-2 px-3.5 py-2.5 text-start text-sm font-bold transition active:cursor-grabbing ${
                    isSelected
                      ? 'stage-primary-btn border-transparent'
                      : isUsed
                        ? 'stage-card-muted border-[#6657E8]/60 opacity-75'
                        : 'stage-option'
                  }`}
                >
                  {lbl.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={checked || Object.keys(placements).length === 0}
          onClick={handleCheck}
          className="stage-primary-btn mt-5 w-full rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-40"
        >
          {isAr ? 'تحقق من المواقع' : 'Check Pins'}
        </button>
      </div>
    </div>
  );
};

const EquationBuilderView: React.FC<{
  equations: EquationItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ equations, isAr, soundEnabled, startTime, onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const current = equations[idx];

  if (!current) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف معادلات في الاستوديو.' : 'Add equations in the studio to play.'}
      </div>
    );
  }

  const expr = pickedIndices.map((i) => current.availableTiles[i]).join('');
  const evalResult = evaluateMathExpression(expr);

  const handleSubmit = () => {
    const isCorrect = evalResult.ok && Math.abs(evalResult.value - current.targetResult) < 0.0001;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: expr ? `${expr} = ${evalResult.ok ? evalResult.value : isAr ? 'غير صالحة' : 'invalid'}` : isAr ? 'فارغ' : '(empty)',
        expectedAnswer: `${current.solutionExpression} = ${current.targetResult}`,
        isCorrect,
        timeSpentMs: 5000,
      },
    ];
    setAttempts(next);
    if (idx + 1 >= equations.length) {
      onComplete(next, Date.now() - startTime);
    } else {
      setIdx((i) => i + 1);
      setPickedIndices([]);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="stage-card rounded-2xl border p-6 shadow-md sm:p-8">
        <div className="stage-subtext flex items-center justify-between text-xs font-bold tabular-nums">
          <span>{isAr ? `المعادلة ${idx + 1} من ${equations.length}` : `Equation ${idx + 1} of ${equations.length}`}</span>
          <span>{isAr ? `الناتج المطلوب: ${current.targetResult}` : `Target: ${current.targetResult}`}</span>
        </div>
        <h3 className="stage-text mt-2 text-lg font-extrabold">{current.prompt}</h3>

        <div
          dir="ltr"
          className="stage-card-muted mt-5 flex min-h-[68px] items-center justify-between rounded-xl border-2 px-4 py-3 font-mono text-xl font-extrabold"
        >
          <span className="stage-text">{expr || '...'}</span>
          <span className="text-sm text-[#6657E8] tabular-nums">
            = {evalResult.ok ? evalResult.value : '?'}
          </span>
        </div>

        <div dir="ltr" className="mt-5 flex flex-wrap gap-2">
          {current.availableTiles.map((tile, tIdx) => {
            const used = pickedIndices.includes(tIdx);
            return (
              <button
                key={tIdx}
                type="button"
                disabled={used}
                onClick={() => {
                  playSound('flip', soundEnabled);
                  setPickedIndices((p) => [...p, tIdx]);
                }}
                className="stage-option flex h-12 min-w-[48px] items-center justify-center rounded-xl border-2 px-3 font-mono text-base font-extrabold transition hover:-translate-y-0.5 disabled:opacity-25"
              >
                {tile}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex justify-between">
          <button
            type="button"
            onClick={() => setPickedIndices([])}
            className="stage-option inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold"
          >
            <RotateCcw className="h-4 w-4" />
            {isAr ? 'مسح' : 'Clear'}
          </button>
          <button
            type="button"
            disabled={pickedIndices.length === 0}
            onClick={handleSubmit}
            className="stage-primary-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            {isAr ? 'تحقق من الناتج' : 'Check Equation'}
          </button>
        </div>
      </div>
    </div>
  );
};

const SpeakingCardsView: React.FC<{
  prompts: SpeakingPrompt[];
  lang: 'en' | 'ar';
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ prompts, lang, isAr, soundEnabled, startTime, onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [recordingActive, setRecordingActive] = useState(false);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const current = prompts[idx];

  useEffect(() => {
    if (!recordingActive) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [recordingActive]);

  if (!current) return null;

  const rateSpeaking = (confident: boolean) => {
    setRecordingActive(false);
    playSound(confident ? 'correct' : 'flip', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: confident ? (isAr ? 'تحدث بطلاقة' : 'Confident Oral Response') : isAr ? 'يحتاج تدريباً' : 'Needs Practice',
        expectedAnswer: current.sampleResponse ?? '',
        isCorrect: confident,
        timeSpentMs: Math.max(2000, seconds * 1000),
      },
    ];
    setAttempts(next);
    setSeconds(0);
    if (idx + 1 >= prompts.length) {
      onComplete(next, Date.now() - startTime);
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="stage-card rounded-2xl border p-8 text-center shadow-md">
        <div className="stage-subtext text-xs font-bold tabular-nums">
          {isAr ? `البطاقة ${idx + 1} من ${prompts.length}` : `Speaking Card ${idx + 1} of ${prompts.length}`}
        </div>
        <h3 className="stage-text mt-3 text-xl font-extrabold">{current.prompt}</h3>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => speakText(current.prompt, lang)}
            className="stage-option inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold"
          >
            <Volume2 className="h-4 w-4 text-[#6657E8]" />
            {isAr ? 'استمع للسؤال' : 'Read Aloud'}
          </button>
          <button
            type="button"
            onClick={() => setRecordingActive((r) => !r)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
              recordingActive
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'stage-option'
            }`}
          >
            <Mic className="h-4 w-4" />
            <span className="tabular-nums">
              {recordingActive ? (isAr ? `إيقاف المؤقت (${seconds}ث)` : `Stop Timer (${seconds}s)`) : isAr ? 'بدء مؤقت التحدث' : 'Start Oral Timer'}
            </span>
          </button>
        </div>

        {current.sampleResponse && (
          <div className="stage-card-muted mt-6 rounded-xl border p-4 text-start text-sm">
            <span className="font-bold">{isAr ? 'نموذج إرشادي: ' : 'Model Guide: '}</span>
            {current.sampleResponse}
          </div>
        )}

        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => rateSpeaking(false)}
            className="rounded-xl border border-amber-400 bg-amber-500/15 px-5 py-2.5 text-sm font-bold text-amber-600 dark:text-amber-300"
          >
            {isAr ? 'أحتاج تدريباً إضافياً' : 'Needs Practice'}
          </button>
          <button
            type="button"
            onClick={() => rateSpeaking(true)}
            className="stage-primary-btn rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            {isAr ? 'أجبت بثقة' : 'Spoke Confidently'}
          </button>
        </div>
      </div>
    </div>
  );
};

const WatchAndMemorizeView: React.FC<{
  sequence: SequenceItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ sequence, isAr, soundEnabled, startTime, onComplete }) => {
  const items = useMemo(() => sequence.slice(0, 6), [sequence]);
  const [phase, setPhase] = useState<'watch' | 'recall'>('watch');
  const [countdown, setCountdown] = useState(4);
  const pool = useMemo(() => seededShuffle(items, 99), [items]);
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  useEffect(() => {
    if (phase !== 'watch') return;
    if (countdown <= 0) {
      setPhase('recall');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, phase]);

  if (items.length < 2) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف تسلسلاً من عنصرين على الأقل.' : 'Add at least 2 sequence items in the studio.'}
      </div>
    );
  }

  const handleSubmit = () => {
    const attempts: QuestionAttempt[] = items.map((expected, idx) => {
      const chosenId = pickedIds[idx];
      const chosenLabel = items.find((i) => i.id === chosenId)?.label ?? (isAr ? 'غير محدد' : '(none)');
      return {
        itemId: expected.id,
        prompt: `${isAr ? 'الموضع' : 'Slot'} #${idx + 1}`,
        selectedAnswer: chosenLabel,
        expectedAnswer: expected.label,
        isCorrect: chosenId === expected.id,
        timeSpentMs: 4000,
      };
    });
    const okCount = attempts.filter((a) => a.isCorrect).length;
    playSound(okCount >= Math.ceil(items.length / 2) ? 'win' : 'wrong', soundEnabled);
    onComplete(attempts, Date.now() - startTime);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {phase === 'watch' ? (
        <div className="stage-card rounded-2xl border p-8 text-center shadow-md">
          <div className="mb-3 inline-flex items-center gap-2 rounded-lg bg-amber-500/20 px-3 py-1.5 text-sm font-extrabold text-amber-500 tabular-nums">
            <Eye className="h-4 w-4" />
            {isAr ? `احفظ الترتيب خلال ${countdown} ثوانٍ` : `Memorize this sequence (${countdown}s)`}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {items.map((item, idx) => (
              <div key={item.id} className="stage-card-muted flex items-center gap-3 rounded-xl border p-4 text-start">
                <span className="stage-primary-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-extrabold tabular-nums">
                  {idx + 1}
                </span>
                <span className="stage-text font-bold">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="stage-card rounded-2xl border p-6 shadow-md">
          <h3 className="stage-text mb-4 text-base font-extrabold">
            {isAr ? 'اختر البطاقات بالترتيب الذي شاهدته:' : 'Tap the cards in the exact order you saw:'}
          </h3>
          <div className="mb-4 flex flex-wrap gap-2">
            {pickedIds.map((id, idx) => {
              const item = items.find((i) => i.id === id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPickedIds((p) => p.filter((x) => x !== id))}
                  className="stage-primary-btn rounded-lg px-3 py-1.5 text-sm font-bold"
                >
                  {idx + 1}. {item?.label}
                </button>
              );
            })}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {pool.map((item) => {
              const used = pickedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={used}
                  onClick={() => {
                    playSound('flip', soundEnabled);
                    setPickedIds((p) => [...p, item.id]);
                  }}
                  className="stage-option rounded-xl border-2 p-3.5 text-start text-sm font-bold disabled:opacity-25"
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={pickedIds.length < items.length}
              onClick={handleSubmit}
              className="stage-primary-btn rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-40"
            >
              {isAr ? 'تحقق من الذاكرة' : 'Submit Recall'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
