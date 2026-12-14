import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, GripVertical, Layers, XCircle } from 'lucide-react';
import { seededShuffle } from '../../../shared/gameLogic.ts';
import type { GroupBucket, QuestionAttempt, SequenceItem } from '../../../shared/types.ts';
import { playSound } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const SortingOrderGames: React.FC<GameEngineProps> = ({
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);

  if (templateId === 'group_sort') {
    return (
      <GroupSortView
        groups={content.groups}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'categorize') {
    return (
      <CategorizeView
        groups={content.groups}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  return (
    <SequenceOrderView
      sequence={content.sequence}
      isTimeline={templateId === 'timeline'}
      isAr={isAr}
      soundEnabled={soundEnabled}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

interface PoolToken {
  id: string;
  label: string;
  expectedGroupId: string;
}

const GroupSortView: React.FC<{
  groups: GroupBucket[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ groups, isAr, soundEnabled, startTime, onComplete }) => {
  const tokens = useMemo<PoolToken[]>(() => {
    const raw: PoolToken[] = [];
    groups.forEach((g) => {
      g.items.forEach((item, idx) => {
        raw.push({ id: `${g.id}_${idx}`, label: item, expectedGroupId: g.id });
      });
    });
    return seededShuffle(raw, 33);
  }, [groups]);

  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  if (groups.length < 2) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        <p className="stage-subtext text-sm">
          {isAr ? 'أضف مجموعتين على الأقل في الاستوديو.' : 'Add at least 2 category groups in the studio to play.'}
        </p>
      </div>
    );
  }

  const unplaced = tokens.filter((t) => !placements[t.id]);

  const assignToGroup = (groupId: string, tokenId?: string) => {
    if (checked) return;
    const tid = tokenId ?? selectedTokenId;
    if (!tid) return;
    playSound('flip', soundEnabled);
    setPlacements((prev) => ({ ...prev, [tid]: groupId }));
    setSelectedTokenId(null);
  };

  const handleSubmit = () => {
    setChecked(true);
    const attempts: QuestionAttempt[] = tokens.map((tok) => {
      const chosenGroupId = placements[tok.id];
      const chosenName = groups.find((g) => g.id === chosenGroupId)?.name ?? (isAr ? 'غير مصنف' : 'Unsorted');
      const expectedName = groups.find((g) => g.id === tok.expectedGroupId)?.name ?? '';
      return {
        itemId: tok.id,
        prompt: tok.label,
        selectedAnswer: chosenName,
        expectedAnswer: expectedName,
        isCorrect: chosenGroupId === tok.expectedGroupId,
        timeSpentMs: Math.round((Date.now() - startTime) / Math.max(1, tokens.length)),
      };
    });
    const correct = attempts.filter((a) => a.isCorrect).length;
    playSound(correct >= Math.ceil(tokens.length / 2) ? 'win' : 'wrong', soundEnabled);
    window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 950);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3">
        <p className="stage-subtext text-sm font-medium">
          {isAr
            ? 'اختر بطاقة ثم انقر على المجموعة المناسبة (أو اسحبها وأفلتها).'
            : 'Select a card and click its category bucket, or drag and drop directly.'}
        </p>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={unplaced.length > 0 || checked}
          className="stage-primary-btn rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
        >
          {isAr ? 'تحقق من التصنيف' : 'Check Groups'}
        </button>
      </div>

      {/* Unsorted Pool */}
      <div className="stage-card-muted min-h-[76px] rounded-xl border-2 border-dashed p-4">
        {unplaced.length === 0 ? (
          <p className="stage-subtext text-center text-sm font-semibold">
            {isAr ? 'تم توزيع جميع البطاقات — اضغط تحقق من التصنيف.' : 'All cards placed — click Check Groups.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {unplaced.map((tok) => (
              <button
                key={tok.id}
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', tok.id)}
                onClick={() => setSelectedTokenId(tok.id === selectedTokenId ? null : tok.id)}
                className={`cursor-grab rounded-xl border-2 px-4 py-2 text-sm font-bold shadow-xs transition active:cursor-grabbing ${
                  selectedTokenId === tok.id
                    ? 'border-[#6657E8] bg-[#6657E8] text-white'
                    : 'stage-card hover:border-[#6657E8]'
                }`}
              >
                {tok.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Buckets */}
      <div className={`grid gap-4 ${groups.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
        {groups.map((grp) => {
          const placedHere = tokens.filter((t) => placements[t.id] === grp.id);
          return (
            <div
              key={grp.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const draggedId = e.dataTransfer.getData('text/plain');
                if (draggedId) assignToGroup(grp.id, draggedId);
              }}
              onClick={() => selectedTokenId && assignToGroup(grp.id)}
              className={`min-h-[190px] rounded-2xl border-2 p-4 transition ${
                selectedTokenId
                  ? 'stage-card-muted cursor-pointer border-[#6657E8]'
                  : 'stage-card'
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-current/10 pb-2.5">
                <span className="stage-text inline-flex items-center gap-2 font-bold">
                  <Layers className="h-4 w-4 text-[#6657E8]" />
                  {grp.name}
                </span>
                <span className="stage-subtext font-mono text-xs tabular-nums">{placedHere.length}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {placedHere.map((tok) => {
                  const ok = tok.expectedGroupId === grp.id;
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (checked) return;
                        setPlacements((prev) => {
                          const next = { ...prev };
                          delete next[tok.id];
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold ${
                        checked
                          ? ok
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-rose-500 bg-rose-600 text-white'
                          : 'stage-option'
                      }`}
                    >
                      <span>{tok.label}</span>
                      {checked && (ok ? <CheckCircle2 className="h-3.5 w-3.5 text-white" /> : <XCircle className="h-3.5 w-3.5 text-white" />)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const CategorizeView: React.FC<{
  groups: GroupBucket[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ groups, isAr, soundEnabled, startTime, onComplete }) => {
  const queue = useMemo<PoolToken[]>(() => {
    const raw: PoolToken[] = [];
    groups.forEach((g) => {
      g.items.forEach((item, idx) => {
        raw.push({ id: `cat_${g.id}_${idx}`, label: item, expectedGroupId: g.id });
      });
    });
    return seededShuffle(raw, 61);
  }, [groups]);

  const [idx, setIdx] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; expected: string } | null>(null);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const current = queue[idx];
  if (!current || groups.length < 2) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        <p className="stage-subtext text-sm">
          {isAr ? 'أضف مجموعتين على الأقل.' : 'Add at least 2 groups in the studio.'}
        </p>
      </div>
    );
  }

  const pickCategory = (groupId: string) => {
    if (feedback) return;
    const isCorrect = groupId === current.expectedGroupId;
    const expectedName = groups.find((g) => g.id === current.expectedGroupId)?.name ?? '';
    const chosenName = groups.find((g) => g.id === groupId)?.name ?? '';
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    setFeedback({ correct: isCorrect, expected: expectedName });

    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.label,
        selectedAnswer: chosenName,
        expectedAnswer: expectedName,
        isCorrect,
        timeSpentMs: 3000,
      },
    ];
    setAttempts(nextAttempts);

    window.setTimeout(() => {
      setFeedback(null);
      if (idx + 1 >= queue.length) {
        onComplete(nextAttempts, Date.now() - startTime);
      } else {
        setIdx((i) => i + 1);
      }
    }, 650);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 text-center">
      <div className="stage-subtext text-sm font-bold tabular-nums">
        {isAr ? `العنصر ${idx + 1} من ${queue.length}` : `Item ${idx + 1} of ${queue.length}`}
      </div>
      <div className="stage-card rounded-2xl border p-10 shadow-md">
        <p className="stage-subtext text-xs font-semibold">
          {isAr ? 'اختر التصنيف الصحيح لهذه البطاقة' : 'Classify this card into the right category'}
        </p>
        <div className="stage-text mt-3 text-3xl font-extrabold">{current.label}</div>
        {feedback && (
          <div
            className={`mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold text-white ${
              feedback.correct ? 'bg-emerald-600' : 'bg-rose-600'
            }`}
          >
            {feedback.correct ? (isAr ? 'صحيح!' : 'Correct!') : `${isAr ? 'الصواب:' : 'Expected:'} ${feedback.expected}`}
          </div>
        )}
      </div>

      <div className={`grid gap-3 ${groups.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {groups.map((grp) => (
          <button
            key={grp.id}
            type="button"
            onClick={() => pickCategory(grp.id)}
            className="stage-card min-h-[64px] rounded-xl border-2 px-4 py-3 text-base font-bold transition hover:-translate-y-0.5 hover:border-[#6657E8]"
          >
            {grp.name}
          </button>
        ))}
      </div>
    </div>
  );
};

const SequenceOrderView: React.FC<{
  sequence: SequenceItem[];
  isTimeline: boolean;
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ sequence, isTimeline, isAr, soundEnabled, startTime, onComplete }) => {
  const [items, setItems] = useState<SequenceItem[]>(() => seededShuffle(sequence, 44));
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  if (sequence.length < 2) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        <p className="stage-subtext text-sm">
          {isAr ? 'أضف عنصرين على الأقل لبناء التسلسل.' : 'Add at least 2 ordered items in the studio.'}
        </p>
      </div>
    );
  }

  const moveItem = (index: number, delta: -1 | 1) => {
    if (checked) return;
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    playSound('flip', soundEnabled);
    const copy = [...items];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setItems(copy);
  };

  const reorderDrop = (targetIdx: number) => {
    if (checked || dragIdx === null || dragIdx === targetIdx) return;
    playSound('flip', soundEnabled);
    const copy = [...items];
    const [removed] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, removed);
    setItems(copy);
    setDragIdx(null);
  };

  const handleCheck = () => {
    setChecked(true);
    const attempts: QuestionAttempt[] = sequence.map((expected, pos) => {
      const placed = items[pos];
      return {
        itemId: expected.id,
        prompt: `${isTimeline ? expected.dateOrStep ?? `#${pos + 1}` : isAr ? `الترتيب ${pos + 1}` : `Position ${pos + 1}`}`,
        selectedAnswer: placed?.label ?? '',
        expectedAnswer: expected.label,
        isCorrect: placed?.id === expected.id,
        timeSpentMs: Math.round((Date.now() - startTime) / sequence.length),
      };
    });
    const correctCount = attempts.filter((a) => a.isCorrect).length;
    playSound(correctCount >= Math.ceil(sequence.length / 2) ? 'win' : 'wrong', soundEnabled);
    window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 950);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3">
        <p className="stage-subtext text-sm font-medium">
          {isTimeline
            ? isAr
              ? 'اسحب الأحداث أو استخدم الأسهم لترتيبها زمنياً من الأقدم في الأعلى.'
              : 'Drag events or use arrows to arrange chronologically from earliest.'
            : isAr
              ? 'اسحب البطاقات أو استخدم الأسهم لترتيب الخطوات بشكل صحيح.'
              : 'Drag cards or use up/down arrows to reorder from first to last.'}
        </p>
        <button
          type="button"
          onClick={handleCheck}
          disabled={checked}
          className="stage-primary-btn rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
        >
          {isAr ? 'تحقق من الترتيب' : 'Check Order'}
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map((item, idx) => {
          const expected = sequence[idx];
          const isMatch = checked && item.id === expected?.id;
          const isWrong = checked && item.id !== expected?.id;
          return (
            <div
              key={item.id}
              draggable={!checked}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => reorderDrop(idx)}
              className={`flex cursor-grab items-center justify-between gap-4 rounded-xl border-2 p-4 transition active:cursor-grabbing ${
                isMatch
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : isWrong
                    ? 'border-rose-500 bg-rose-600 text-white'
                    : 'stage-card'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <GripVertical className="h-4 w-4 shrink-0 opacity-45" />
                <span className="stage-primary-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold tabular-nums">
                  {isTimeline && expected?.dateOrStep ? expected.dateOrStep : idx + 1}
                </span>
                <div>
                  <div className="font-bold">{item.label}</div>
                  {item.detail && <div className="text-xs opacity-75">{item.detail}</div>}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={isAr ? `تحريك ${item.label} للأعلى` : `Move ${item.label} up`}
                  disabled={idx === 0 || checked}
                  onClick={() => moveItem(idx, -1)}
                  className="stage-option rounded-lg border p-2 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={isAr ? `تحريك ${item.label} للأسفل` : `Move ${item.label} down`}
                  disabled={idx === items.length - 1 || checked}
                  onClick={() => moveItem(idx, 1)}
                  className="stage-option rounded-lg border p-2 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
