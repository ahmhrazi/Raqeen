import React, { useMemo, useState } from 'react';
import { Box, CheckCircle2, RotateCw, XCircle } from 'lucide-react';
import type { McqItem, QuestionAttempt } from '../../../shared/types.ts';
import { playSound } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const ChanceRevealGames: React.FC<GameEngineProps> = ({
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);
  const items = useMemo<McqItem[]>(() => content.questions.slice(0, 10), [content.questions]);

  if (items.length === 0) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف أسئلة أو أزواجاً لتشغيل هذا القالب.' : 'Add items in the studio to play.'}
      </div>
    );
  }

  if (templateId === 'spin_wheel') {
    return (
      <SpinWheelView
        items={items}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  return (
    <BoxOrTileRevealView
      items={items}
      isBox={templateId === 'open_the_box'}
      isAr={isAr}
      soundEnabled={soundEnabled}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

const WHEEL_PALETTE = ['#6657E8', '#0D9488', '#D97706', '#DC2626', '#7C3AED', '#059669', '#0284C7', '#EA580C'];

const SpinWheelView: React.FC<{
  items: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ items, isAr, soundEnabled, startTime, onComplete }) => {
  const [remainingIds, setRemainingIds] = useState<string[]>(() => items.map((q) => q.id));
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [activeItem, setActiveItem] = useState<McqItem | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const activeSlices = items.filter((q) => remainingIds.includes(q.id));
  const sliceCount = Math.max(1, activeSlices.length);
  const sliceDeg = 360 / sliceCount;

  const spin = () => {
    if (spinning || activeItem || activeSlices.length === 0) return;
    setSpinning(true);
    playSound('whoosh', soundEnabled);
    const chosenIndex = Math.floor(Math.random() * activeSlices.length);
    const targetSliceCenter = chosenIndex * sliceDeg + sliceDeg / 2;
    const extraSpins = 360 * 6;
    const nextRotation = rotation + extraSpins + (360 - (rotation % 360)) + (360 - targetSliceCenter);
    setRotation(nextRotation);

    const tickDelays = [120, 260, 440, 660, 930, 1260, 1650, 2050];
    tickDelays.forEach((delay) => {
      window.setTimeout(() => playSound('tick', soundEnabled), delay);
    });

    window.setTimeout(() => {
      setSpinning(false);
      setActiveItem(activeSlices[chosenIndex]);
      setSelectedOpt(null);
      playSound('coin', soundEnabled);
    }, 2400);
  };

  const answerSlice = (optIdx: number) => {
    if (!activeItem || selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === activeItem.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);

    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: activeItem.id,
        prompt: activeItem.prompt,
        selectedAnswer: activeItem.options[optIdx] ?? '',
        expectedAnswer: activeItem.options[activeItem.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 4500,
      },
    ];
    setAttempts(nextAttempts);

    window.setTimeout(() => {
      const nextRemaining = remainingIds.filter((id) => id !== activeItem.id);
      setRemainingIds(nextRemaining);
      setActiveItem(null);
      setSelectedOpt(null);
      if (nextRemaining.length === 0) {
        onComplete(nextAttempts, Date.now() - startTime);
      }
    }, 850);
  };

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-4xl items-center gap-6 sm:gap-8 grid-cols-1 md:grid-cols-[minmax(0,320px)_1fr]">
      <div className="flex w-full min-w-0 flex-col items-center">
        <div className="relative aspect-square w-full max-w-[260px] sm:max-w-[320px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 20"
            className="absolute -top-3 left-1/2 z-10 h-6 w-7 -translate-x-1/2 drop-shadow-md"
          >
            <polygon points="12,18 2,2 22,2" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
          </svg>
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full rounded-full shadow-lg"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: 'transform 2.35s cubic-bezier(0.14, 0.85, 0.25, 1)',
            }}
          >
            {/* Outer Wordwall Rim */}
            <circle cx="100" cy="100" r="98" fill="#78350F" />
            {activeSlices.map((slice, idx) => {
              const startAngle = ((idx * sliceDeg - 90) * Math.PI) / 180;
              const endAngle = (((idx + 1) * sliceDeg - 90) * Math.PI) / 180;
              const x1 = 100 + 92 * Math.cos(startAngle);
              const y1 = 100 + 92 * Math.sin(startAngle);
              const x2 = 100 + 92 * Math.cos(endAngle);
              const y2 = 100 + 92 * Math.sin(endAngle);
              const largeArc = sliceDeg > 180 ? 1 : 0;
              const d =
                sliceCount === 1
                  ? 'M 100,100 m -92,0 a 92,92 0 1,0 184,0 a 92,92 0 1,0 -184,0'
                  : `M 100 100 L ${x1} ${y1} A 92 92 0 ${largeArc} 1 ${x2} ${y2} Z`;
              const midDeg = (idx + 0.5) * sliceDeg - 90;
              const midAngle = (midDeg * Math.PI) / 180;
              const tx = sliceCount === 1 ? 100 : 100 + 56 * Math.cos(midAngle);
              const ty = sliceCount === 1 ? 150 : 100 + 56 * Math.sin(midAngle);
              const pinX = 100 + 94 * Math.cos(startAngle);
              const pinY = 100 + 94 * Math.sin(startAngle);
              const shortLabel =
                slice.prompt.length > 13 ? `${slice.prompt.slice(0, 12)}…` : slice.prompt;
              const labelRot = sliceCount === 1 ? 0 : midDeg > 90 && midDeg < 270 ? midDeg + 180 : midDeg;
              return (
                <g key={slice.id}>
                  <path d={d} fill={WHEEL_PALETTE[idx % WHEEL_PALETTE.length]} stroke="#ffffff" strokeWidth="2" />
                  <circle cx={pinX} cy={pinY} r="2.2" fill="#FDE68A" />
                  <text
                    x={tx}
                    y={ty}
                    fill="#ffffff"
                    fontSize={sliceCount > 6 ? '7.5' : '8.5'}
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${labelRot}, ${tx}, ${ty})`}
                  >
                    {sliceCount <= 8 ? shortLabel : `#${idx + 1}`}
                  </text>
                </g>
              );
            })}
            <circle cx="100" cy="100" r="16" fill="#FFFFFF" stroke="#78350F" strokeWidth="4" />
          </svg>
        </div>

        <button
          type="button"
          disabled={spinning || Boolean(activeItem)}
          onClick={spin}
          className="stage-primary-btn mt-5 inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-extrabold shadow-md transition hover:scale-[1.03] disabled:opacity-40"
        >
          <RotateCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
          {isAr ? 'أدر العجلة' : 'Spin Wheel'}
        </button>

        <div className="stage-card mt-4 w-full min-w-0 max-h-36 overflow-y-auto space-y-1.5 rounded-xl border p-3">
          {activeSlices.map((slice, idx) => (
            <div key={slice.id} className="stage-text flex min-w-0 w-full items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: WHEEL_PALETTE[idx % WHEEL_PALETTE.length] }}
              />
              <span className="min-w-0 flex-1 truncate font-semibold">{slice.prompt}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="stage-card w-full min-w-0 rounded-2xl border p-4 sm:p-6 shadow-md">
        {!activeItem ? (
          <div className="py-8 sm:py-12 text-center">
            <p className="stage-text text-base font-bold">
              {isAr
                ? `تبقى ${activeSlices.length} أسئلة على العجلة. اضغط على "أدر العجلة" للبدء!`
                : `${activeSlices.length} challenges remaining on the wheel. Spin to pick one!`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <h3 className="stage-text text-lg font-extrabold">{activeItem.prompt}</h3>
            <div className="grid gap-2.5">
              {activeItem.options.map((opt, idx) => {
                const isSel = selectedOpt === idx;
                const isRight = idx === activeItem.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={selectedOpt !== null}
                    onClick={() => answerSlice(idx)}
                    className={`flex items-center justify-between rounded-xl border-2 px-4 py-3 text-start text-sm font-bold transition ${
                      selectedOpt !== null
                        ? isRight
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : isSel
                            ? 'border-rose-500 bg-rose-600 text-white'
                            : 'stage-option opacity-45'
                        : 'stage-option'
                    }`}
                  >
                    <span>{opt}</span>
                    {selectedOpt !== null && isRight && <CheckCircle2 className="h-4 w-4 text-white" />}
                    {selectedOpt !== null && isSel && !isRight && <XCircle className="h-4 w-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const BOX_COLORS = ['#D97706', '#6657E8', '#0D9488', '#7C3AED', '#DC2626', '#059669'];

const BoxOrTileRevealView: React.FC<{
  items: McqItem[];
  isBox: boolean;
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ items, isBox, isAr, soundEnabled, startTime, onComplete }) => {
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [activeItem, setActiveItem] = useState<McqItem | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const openItem = (item: McqItem) => {
    if (openedIds.includes(item.id) || activeItem) return;
    playSound('flip', soundEnabled);
    setActiveItem(item);
    setSelectedOpt(null);
  };

  const submitAnswer = (optIdx: number) => {
    if (!activeItem || selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === activeItem.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: activeItem.id,
        prompt: activeItem.prompt,
        selectedAnswer: activeItem.options[optIdx] ?? '',
        expectedAnswer: activeItem.options[activeItem.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 4000,
      },
    ];
    setAttempts(nextAttempts);
    const nextOpened = [...openedIds, activeItem.id];
    setOpenedIds(nextOpened);

    window.setTimeout(() => {
      setActiveItem(null);
      setSelectedOpt(null);
      if (nextOpened.length === items.length) {
        onComplete(nextAttempts, Date.now() - startTime);
      }
    }, 800);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item, idx) => {
          const done = openedIds.includes(item.id);
          const attempt = attempts.find((a) => a.itemId === item.id);
          const tileColor = BOX_COLORS[idx % BOX_COLORS.length];
          return (
            <button
              key={item.id}
              type="button"
              disabled={done}
              onClick={() => openItem(item)}
              style={!done ? { backgroundColor: tileColor } : undefined}
              className={`flex min-h-[96px] sm:min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 sm:p-4 shadow-md transition duration-200 ${
                done
                  ? attempt?.isCorrect
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-rose-500 bg-rose-600 text-white'
                  : 'border-white/40 text-white hover:-translate-y-1 hover:shadow-lg'
              }`}
            >
              {isBox && !done && <Box className="h-7 w-7 text-amber-200" />}
              <span className="font-mono text-2xl font-extrabold tabular-nums">{idx + 1}</span>
              <span className="text-xs font-bold opacity-90">
                {done ? (attempt?.isCorrect ? (isAr ? 'مكتمل' : 'Solved') : isAr ? 'خطأ' : 'Missed') : isBox ? (isAr ? 'افتح' : 'Open') : isAr ? 'اقلب' : 'Flip'}
              </span>
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div className="stage-card rounded-2xl border-2 p-6 shadow-xl">
          <h3 className="stage-text text-lg font-extrabold">{activeItem.prompt}</h3>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {activeItem.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                disabled={selectedOpt !== null}
                onClick={() => submitAnswer(idx)}
                className={`rounded-xl border-2 px-4 py-3 text-start text-sm font-bold transition ${
                  selectedOpt !== null && idx === activeItem.correctIndex
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : selectedOpt === idx
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'stage-option'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
