import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, GripVertical, RotateCw, Volume2 } from 'lucide-react';
import { seededShuffle } from '../../../shared/gameLogic.ts';
import type { PairItem, QuestionAttempt } from '../../../shared/types.ts';
import { playSound, speakText } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const MemoryMatchGames: React.FC<GameEngineProps> = ({
  activity,
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);
  const pairs = useMemo(() => {
    const base = content.pairs.slice(0, 10);
    return activity.settings.shuffleItems ? seededShuffle(base, 55) : base;
  }, [activity.settings.shuffleItems, content.pairs]);

  if (pairs.length === 0) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        <p className="stage-subtext text-sm">
          {isAr ? 'أضف أزواجاً من المصطلحات والتعاريف للعب هذا القالب.' : 'Add term-definition pairs in the studio to play.'}
        </p>
      </div>
    );
  }

  if (templateId === 'flashcards') {
    return (
      <FlashcardsView
        pairs={pairs}
        isAr={isAr}
        lang={activity.language}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  if (templateId === 'match_up') {
    return (
      <MatchUpView
        pairs={pairs}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }

  return (
    <MatchingPairsView
      pairs={pairs}
      isAr={isAr}
      soundEnabled={soundEnabled}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

const FlashcardsView: React.FC<{
  pairs: PairItem[];
  isAr: boolean;
  lang: 'en' | 'ar';
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ pairs, isAr, lang, soundEnabled, startTime, onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratings, setRatings] = useState<Record<string, boolean>>({});
  const card = pairs[idx];

  const rateCard = (knewIt: boolean) => {
    playSound(knewIt ? 'correct' : 'flip', soundEnabled);
    const updated = { ...ratings, [card.id]: knewIt };
    setRatings(updated);
    if (idx + 1 < pairs.length) {
      setIdx((i) => i + 1);
      setFlipped(false);
    } else {
      const attempts: QuestionAttempt[] = pairs.map((p) => ({
        itemId: p.id,
        prompt: p.term,
        selectedAnswer: updated[p.id] ? p.match : isAr ? 'تحتاج مراجعة' : 'Needs Review',
        expectedAnswer: p.match,
        isCorrect: Boolean(updated[p.id]),
        timeSpentMs: Math.round((Date.now() - startTime) / pairs.length),
      }));
      onComplete(attempts, Date.now() - startTime);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
        playSound('flip', soundEnabled);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [soundEnabled]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="stage-card flex items-center justify-between rounded-xl border px-5 py-3 text-sm">
        <span className="stage-text tabular-nums font-bold">
          {isAr ? `البطاقة ${idx + 1} من ${pairs.length}` : `Card ${idx + 1} of ${pairs.length}`}
        </span>
        <button
          type="button"
          onClick={() => speakText(flipped ? card.match : card.term, lang)}
          className="stage-option inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold"
        >
          <Volume2 className="h-3.5 w-3.5" />
          {isAr ? 'استماع' : 'Speak'}
        </button>
      </div>

      <div className="perspective-1000">
        <button
          type="button"
          onClick={() => {
            setFlipped((f) => !f);
            playSound('flip', soundEnabled);
          }}
          className="relative h-72 w-full rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6657E8]"
        >
          <div
            className={`transform-style-3d relative h-full w-full transition-transform duration-500 ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            <div className="backface-hidden stage-card absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 p-8 text-center shadow-lg">
              <span className="stage-subtext mb-3 text-xs font-semibold">
                {isAr ? 'اضغط لقلب البطاقة (أو مسافة)' : 'Click or press Space to flip'}
              </span>
              <p className="stage-text text-2xl font-extrabold">{card.term}</p>
            </div>
            <div className="backface-hidden rotate-y-180 stage-card-muted absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-[#6657E8] p-8 text-center shadow-lg">
              <span className="mb-2 text-xs font-bold text-[#6657E8]">
                {isAr ? 'التعريف / الإجابة' : 'Definition / Answer'}
              </span>
              <p className="stage-text text-xl font-bold">{card.match}</p>
              {card.hint && <p className="stage-subtext mt-3 text-sm">{card.hint}</p>}
            </div>
          </div>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (idx > 0) {
              setIdx(idx - 1);
              setFlipped(false);
            }
          }}
          disabled={idx === 0}
          className="stage-card inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          {isAr ? 'السابق' : 'Previous'}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => rateCard(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-500/15 px-4 py-2.5 text-sm font-bold text-amber-600 hover:bg-amber-500/25 dark:text-amber-300"
          >
            <RotateCw className="h-4 w-4" />
            {isAr ? 'أحتاج مراجعة' : 'Review Again'}
          </button>
          <button
            type="button"
            onClick={() => rateCard(true)}
            className="stage-primary-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold shadow-sm hover:opacity-95"
          >
            <Check className="h-4 w-4" />
            {isAr ? 'أتقنتها' : 'Know It'}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const MatchUpView: React.FC<{
  pairs: PairItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ pairs, isAr, soundEnabled, startTime, onComplete }) => {
  const shuffledMatches = useMemo(
    () => seededShuffle(pairs.map((p) => ({ id: p.id, match: p.match })), 77),
    [pairs],
  );
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  const handleAssign = (matchId: string, termOverride?: string) => {
    const tid = termOverride ?? selectedTermId;
    if (checked || !tid) return;
    playSound('flip', soundEnabled);
    setAssignments((prev) => ({ ...prev, [tid]: matchId }));
    setSelectedTermId(null);
  };

  const handleCheck = () => {
    setChecked(true);
    const attempts: QuestionAttempt[] = pairs.map((p) => {
      const chosenMatchId = assignments[p.id];
      const chosenMatchText = pairs.find((x) => x.id === chosenMatchId)?.match ?? (isAr ? 'لم يتم الربط' : 'Unmatched');
      return {
        itemId: p.id,
        prompt: p.term,
        selectedAnswer: chosenMatchText,
        expectedAnswer: p.match,
        isCorrect: chosenMatchId === p.id,
        timeSpentMs: Math.round((Date.now() - startTime) / pairs.length),
      };
    });
    const correctCount = attempts.filter((a) => a.isCorrect).length;
    playSound(correctCount >= Math.ceil(pairs.length / 2) ? 'win' : 'wrong', soundEnabled);
    window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 900);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3">
        <p className="stage-subtext text-sm font-medium">
          {isAr
            ? 'اسحب البطاقة وأفلتها على التعريف المطابق (أو انقر على المصطلح ثم التعريف).'
            : 'Drag a term onto its matching definition, or tap a term then its match.'}
        </p>
        <button
          type="button"
          onClick={handleCheck}
          disabled={Object.keys(assignments).length === 0 || checked}
          className="stage-primary-btn rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
        >
          {isAr ? 'تحقق من المطابقة' : 'Submit Matches'}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2.5">
          {pairs.map((p) => {
            const isSel = selectedTermId === p.id;
            const assignedId = assignments[p.id];
            const isCorrect = checked && assignedId === p.id;
            const isWrong = checked && assignedId !== p.id;
            return (
              <button
                key={p.id}
                type="button"
                draggable={!checked}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
                onClick={() => !checked && setSelectedTermId(isSel ? null : p.id)}
                className={`flex w-full cursor-grab items-center justify-between rounded-xl border-2 p-4 text-start transition active:cursor-grabbing ${
                  isCorrect
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : isWrong
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : isSel
                        ? 'border-[#6657E8] bg-[#6657E8] text-white shadow-sm'
                        : 'stage-card hover:border-[#6657E8]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <GripVertical className="h-4 w-4 shrink-0 opacity-50" />
                  <span className="font-bold">{p.term}</span>
                </div>
                {assignedId && (
                  <span className="ms-2 max-w-[45%] truncate text-xs font-semibold opacity-90">
                    → {pairs.find((x) => x.id === assignedId)?.match}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {shuffledMatches.map((m) => {
            const pairedByTermId = Object.entries(assignments).find(([, val]) => val === m.id)?.[0];
            const pairedTerm = pairs.find((p) => p.id === pairedByTermId);
            return (
              <button
                key={m.id}
                type="button"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedTermId = e.dataTransfer.getData('text/plain');
                  if (droppedTermId) handleAssign(m.id, droppedTermId);
                }}
                onClick={() => handleAssign(m.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 p-4 text-start transition ${
                  pairedByTermId
                    ? 'stage-card-muted border-[#6657E8]'
                    : selectedTermId
                      ? 'stage-option border-dashed border-[#6657E8]'
                      : 'stage-option'
                }`}
              >
                <span className="text-sm font-medium">{m.match}</span>
                {pairedTerm && (
                  <span className="shrink-0 rounded-md bg-[#6657E8] px-2 py-0.5 text-[11px] font-bold text-white">
                    {pairedTerm.term}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface MemoryCard {
  uid: string;
  pairId: string;
  text: string;
  side: 'term' | 'match';
}

const MatchingPairsView: React.FC<{
  pairs: PairItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ pairs, isAr, soundEnabled, startTime, onComplete }) => {
  const subset = useMemo(() => pairs.slice(0, 6), [pairs]);
  const deck = useMemo<MemoryCard[]>(() => {
    const cards: MemoryCard[] = [];
    subset.forEach((p) => {
      cards.push({ uid: `t_${p.id}`, pairId: p.id, text: p.term, side: 'term' });
      cards.push({ uid: `m_${p.id}`, pairId: p.id, text: p.match, side: 'match' });
    });
    return seededShuffle(cards, 91);
  }, [subset]);

  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const handleCardClick = (card: MemoryCard) => {
    if (locked || flippedUids.includes(card.uid) || matchedIds.includes(card.pairId)) return;
    playSound('flip', soundEnabled);
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const first = deck.find((c) => c.uid === nextFlipped[0])!;
      const second = card;
      if (first.pairId === second.pairId) {
        playSound('correct', soundEnabled);
        const nextMatched = [...matchedIds, first.pairId];
        setMatchedIds(nextMatched);
        setFlippedUids([]);
        setLocked(false);
        if (nextMatched.length === subset.length) {
          const attempts: QuestionAttempt[] = subset.map((p) => ({
            itemId: p.id,
            prompt: p.term,
            selectedAnswer: p.match,
            expectedAnswer: p.match,
            isCorrect: true,
            timeSpentMs: Math.round((Date.now() - startTime) / subset.length),
          }));
          window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 500);
        }
      } else {
        playSound('wrong', soundEnabled);
        window.setTimeout(() => {
          setFlippedUids([]);
          setLocked(false);
        }, 750);
      }
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="stage-card flex items-center justify-between rounded-xl border px-5 py-3 text-sm">
        <span className="stage-text tabular-nums font-bold">
          {isAr ? `الأزواج المكتشفة: ${matchedIds.length} / ${subset.length}` : `Matched: ${matchedIds.length} / ${subset.length}`}
        </span>
        <span className="stage-subtext tabular-nums font-semibold">
          {isAr ? `المحاولات: ${moves}` : `Moves: ${moves}`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
        {deck.map((card, i) => {
          const isOpen = flippedUids.includes(card.uid) || matchedIds.includes(card.pairId);
          const isMatched = matchedIds.includes(card.pairId);
          return (
            <div key={card.uid} className="perspective-1000 h-28 sm:h-32">
              <button
                type="button"
                onClick={() => handleCardClick(card)}
                className="relative h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6657E8]"
              >
                <div
                  className={`transform-style-3d relative h-full w-full transition-transform duration-300 ${
                    isOpen ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Card Back (Closed) */}
                  <div className="backface-hidden stage-primary-btn absolute inset-0 flex items-center justify-center rounded-xl border-2 border-white/25 shadow-sm">
                    <span className="font-mono text-2xl font-extrabold tabular-nums">{i + 1}</span>
                  </div>

                  {/* Card Front (Opened) */}
                  <div
                    className={`backface-hidden rotate-y-180 absolute inset-0 flex items-center justify-center rounded-xl border-2 p-3 text-center text-sm font-bold shadow-md ${
                      isMatched
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'stage-card border-[#6657E8]'
                    }`}
                  >
                    <span className="line-clamp-4">{card.text}</span>
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
