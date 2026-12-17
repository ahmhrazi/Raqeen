import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lightbulb, RotateCcw, Volume2 } from 'lucide-react';
import {
  generateCrosswordLayout,
  generateWordSearchGrid,
  normalizePuzzleWord,
  seededShuffle,
} from '../../../shared/gameLogic.ts';
import type { ClozeItem, QuestionAttempt, WordItem } from '../../../shared/types.ts';
import { playSound, speakText } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const WordLanguageGames: React.FC<GameEngineProps> = ({
  activity,
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);

  if (templateId === 'anagram' || templateId === 'spell_the_word') {
    return (
      <AnagramOrSpellView
        wordItems={content.wordItems}
        isSpell={templateId === 'spell_the_word'}
        lang={activity.language}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'hangman') {
    return (
      <HangmanView
        wordItems={content.wordItems}
        lang={activity.language}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'word_search') {
    return (
      <WordSearchView
        wordItems={content.wordItems}
        lang={activity.language}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'crossword') {
    return (
      <CrosswordView
        wordItems={content.wordItems}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  return (
    <ClozeAndSentenceGames
      clozeItems={content.clozeItems}
      templateId={templateId}
      isAr={isAr}
      soundEnabled={soundEnabled}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

const AnagramOrSpellView: React.FC<{
  wordItems: WordItem[];
  isSpell: boolean;
  lang: 'en' | 'ar';
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ wordItems, isSpell, lang, isAr, soundEnabled, startTime, onComplete }) => {
  const items = useMemo(() => wordItems.slice(0, 10), [wordItems]);
  const [idx, setIdx] = useState(0);
  const current = items[idx];

  const letters = useMemo(() => {
    if (!current) return [];
    const chars = Array.from(normalizePuzzleWord(current.word)).map((ch, i) => ({
      uid: `${idx}_${i}_${ch}`,
      ch,
    }));
    return seededShuffle(chars, 21 + idx);
  }, [current, idx]);

  const [pickedUids, setPickedUids] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  if (!current) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف كلمات للعب.' : 'Add word items in the studio to play.'}
      </div>
    );
  }

  const target = normalizePuzzleWord(current.word);
  const built = pickedUids.map((uid) => letters.find((l) => l.uid === uid)?.ch ?? '').join('');

  const pickTile = (uid: string) => {
    if (pickedUids.includes(uid)) return;
    playSound('flip', soundEnabled);
    setPickedUids((prev) => [...prev, uid]);
  };

  const handleCheck = () => {
    const isCorrect = built === target;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.clue,
        selectedAnswer: built || (isAr ? 'فارغ' : '(empty)'),
        expectedAnswer: target,
        isCorrect,
        timeSpentMs: 4000,
      },
    ];
    setAttempts(nextAttempts);
    if (idx + 1 >= items.length) {
      onComplete(nextAttempts, Date.now() - startTime);
    } else {
      setIdx((i) => i + 1);
      setPickedUids([]);
    }
  };

  const revealNext = () => {
    const neededChar = Array.from(target)[pickedUids.length];
    const matchTile = letters.find((l) => l.ch === neededChar && !pickedUids.includes(l.uid));
    if (matchTile) {
      pickTile(matchTile.uid);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="stage-card flex items-center justify-between rounded-xl border px-5 py-3 text-sm">
        <span className="stage-text tabular-nums font-bold">
          {isAr ? `الكلمة ${idx + 1} من ${items.length}` : `Word ${idx + 1} of ${items.length}`}
        </span>
        <div className="flex items-center gap-2">
          {isSpell && (
            <button
              type="button"
              onClick={() => speakText(current.word, lang)}
              className="stage-option inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {isAr ? 'نطق الكلمة' : 'Pronounce'}
            </button>
          )}
          <button
            type="button"
            onClick={revealNext}
            className="stage-option inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            {isAr ? 'تلميح حرف' : 'Hint Letter'}
          </button>
        </div>
      </div>

      <div className="stage-card rounded-2xl border p-6 text-center shadow-md">
        <p className="stage-subtext text-sm font-semibold">{current.clue}</p>

        {/* Answer Slots */}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {Array.from(target).map((_, pos) => {
            const uid = pickedUids[pos];
            const ch = uid ? letters.find((l) => l.uid === uid)?.ch : '';
            return (
              <button
                key={pos}
                type="button"
                onClick={() => uid && setPickedUids((prev) => prev.filter((id) => id !== uid))}
                className={`flex h-12 w-11 items-center justify-center rounded-xl border-2 font-mono text-lg font-extrabold transition ${
                  ch
                    ? 'stage-primary-btn border-transparent shadow-sm'
                    : 'stage-card-muted border-dashed opacity-70'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>

        {/* Scrambled Letter Tiles */}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {letters.map((tile) => {
            const used = pickedUids.includes(tile.uid);
            return (
              <button
                key={tile.uid}
                type="button"
                disabled={used}
                onClick={() => pickTile(tile.uid)}
                className="stage-option flex h-11 w-11 items-center justify-center rounded-xl border-2 font-mono text-base font-extrabold shadow-xs transition hover:-translate-y-0.5 disabled:opacity-25"
              >
                {tile.ch}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setPickedUids([])}
            className="stage-option inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold"
          >
            <RotateCcw className="h-4 w-4" />
            {isAr ? 'مسح' : 'Clear'}
          </button>
          <button
            type="button"
            onClick={handleCheck}
            disabled={pickedUids.length === 0}
            className="stage-primary-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            {isAr ? 'تحقق' : 'Submit Word'}
          </button>
        </div>
      </div>
    </div>
  );
};

const HangmanView: React.FC<{
  wordItems: WordItem[];
  lang: 'en' | 'ar';
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ wordItems, lang, isAr, soundEnabled, startTime, onComplete }) => {
  const items = useMemo(() => wordItems.slice(0, 8), [wordItems]);
  const [idx, setIdx] = useState(0);
  const [guessed, setGuessed] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const current = items[idx];
  const alphabet = useMemo(
    () =>
      lang === 'ar'
        ? Array.from('ابتثجحخدذرزسشصضطظعغفقكلمنهويأإآةى')
        : Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),
    [lang],
  );

  if (!current) return null;
  const target = normalizePuzzleWord(current.word);
  const targetChars = Array.from(target);
  const wrongCount = guessed.filter((ch) => !targetChars.includes(ch)).length;
  const maxLives = 6;
  const isSolved = targetChars.every((ch) => guessed.includes(ch));
  const isFailed = wrongCount >= maxLives;

  const guessLetter = (ch: string) => {
    if (guessed.includes(ch) || isSolved || isFailed) return;
    const next = [...guessed, ch];
    setGuessed(next);
    const hit = targetChars.includes(ch);
    playSound(hit ? 'correct' : 'wrong', soundEnabled);

    const solvedNow = targetChars.every((c) => next.includes(c));
    const wrongNow = next.filter((c) => !targetChars.includes(c)).length;
    if (solvedNow || wrongNow >= maxLives) {
      const nextAttempts: QuestionAttempt[] = [
        ...attempts,
        {
          itemId: current.id,
          prompt: current.clue,
          selectedAnswer: solvedNow ? target : isAr ? `${wrongNow} أخطاء` : `${wrongNow} misses`,
          expectedAnswer: target,
          isCorrect: solvedNow,
          timeSpentMs: 5000,
        },
      ];
      setAttempts(nextAttempts);
      window.setTimeout(() => {
        if (idx + 1 >= items.length) {
          onComplete(nextAttempts, Date.now() - startTime);
        } else {
          setIdx((i) => i + 1);
          setGuessed([]);
        }
      }, 900);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="stage-card flex items-center justify-between rounded-xl border px-5 py-3 text-sm">
        <span className="stage-text tabular-nums font-bold">
          {isAr ? `اللغز ${idx + 1} من ${items.length}` : `Word ${idx + 1} of ${items.length}`}
        </span>
        <span className="tabular-nums font-bold text-amber-500">
          {isAr ? `المحاولات المتبقية: ${maxLives - wrongCount}` : `Tries left: ${maxLives - wrongCount}`}
        </span>
      </div>

      <div className="stage-card rounded-2xl border p-6 text-center shadow-md">
        <svg viewBox="0 0 180 120" className="stage-text mx-auto mb-4 h-28 w-44">
          <line x1="20" y1="110" x2="100" y2="110" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="45" y1="110" x2="45" y2="15" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="45" y1="15" x2="115" y2="15" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="115" y1="15" x2="115" y2="30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          {wrongCount >= 1 && <circle cx="115" cy="42" r="12" fill="none" stroke="#6657E8" strokeWidth="3" />}
          {wrongCount >= 2 && <line x1="115" y1="54" x2="115" y2="82" stroke="#6657E8" strokeWidth="3" />}
          {wrongCount >= 3 && <line x1="115" y1="62" x2="98" y2="74" stroke="#6657E8" strokeWidth="3" />}
          {wrongCount >= 4 && <line x1="115" y1="62" x2="132" y2="74" stroke="#6657E8" strokeWidth="3" />}
          {wrongCount >= 5 && <line x1="115" y1="82" x2="101" y2="100" stroke="#6657E8" strokeWidth="3" />}
          {wrongCount >= 6 && <line x1="115" y1="82" x2="129" y2="100" stroke="#6657E8" strokeWidth="3" />}
        </svg>

        <p className="stage-subtext text-sm font-semibold">{current.clue}</p>

        <div className="my-6 flex flex-wrap justify-center gap-2">
          {targetChars.map((ch, i) => (
            <span
              key={i}
              className="stage-card-muted stage-text flex h-11 w-10 items-center justify-center rounded-lg border-b-2 font-mono text-xl font-extrabold"
            >
              {guessed.includes(ch) || isFailed ? ch : ''}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          {alphabet.map((ch) => {
            const used = guessed.includes(ch);
            const hit = used && targetChars.includes(ch);
            return (
              <button
                key={ch}
                type="button"
                disabled={used || isSolved || isFailed}
                onClick={() => guessLetter(ch)}
                className={`h-10 min-w-[38px] rounded-lg border px-2 font-mono text-sm font-bold transition ${
                  hit
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : used
                      ? 'stage-card-muted opacity-30'
                      : 'stage-option'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const WordSearchView: React.FC<{
  wordItems: WordItem[];
  lang: 'en' | 'ar';
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ wordItems, lang, isAr, soundEnabled, startTime, onComplete }) => {
  const puzzle = useMemo(() => generateWordSearchGrid(wordItems, lang, 108), [wordItems, lang]);
  const [anchorCell, setAnchorCell] = useState<{ r: number; c: number } | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [hintCellKey, setHintCellKey] = useState<string | null>(null);

  const foundCellSet = useMemo(() => {
    const s = new Set<string>();
    puzzle.placements
      .filter((p) => foundWords.includes(p.normalized))
      .forEach((p) => p.cells.forEach((c) => s.add(`${c.r}:${c.c}`)));
    return s;
  }, [foundWords, puzzle.placements]);

  const handleCellTap = (r: number, c: number) => {
    if (!anchorCell) {
      setAnchorCell({ r, c });
      return;
    }
    const dr = r - anchorCell.r;
    const dc = c - anchorCell.c;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const stepR = steps === 0 ? 0 : dr / steps;
    const stepC = steps === 0 ? 0 : dc / steps;

    if (!Number.isInteger(stepR) || !Number.isInteger(stepC) || steps === 0) {
      setAnchorCell({ r, c });
      return;
    }

    const selectedChars: string[] = [];
    for (let k = 0; k <= steps; k++) {
      selectedChars.push(puzzle.grid[anchorCell.r + stepR * k][anchorCell.c + stepC * k]);
    }
    const wordForward = selectedChars.join('');
    const wordBackward = [...selectedChars].reverse().join('');

    const matched = puzzle.placements.find(
      (p) => !foundWords.includes(p.normalized) && (p.normalized === wordForward || p.normalized === wordBackward),
    );

    if (matched) {
      playSound('correct', soundEnabled);
      const next = [...foundWords, matched.normalized];
      setFoundWords(next);
      setHintCellKey(null);
      if (next.length === puzzle.placements.length) {
        const attempts: QuestionAttempt[] = puzzle.placements.map((p) => ({
          itemId: p.normalized,
          prompt: p.clue,
          selectedAnswer: p.word,
          expectedAnswer: p.word,
          isCorrect: true,
          timeSpentMs: Math.round((Date.now() - startTime) / Math.max(1, puzzle.placements.length)),
        }));
        window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 600);
      }
    } else {
      playSound('wrong', soundEnabled);
    }
    setAnchorCell(null);
  };

  const triggerHint = () => {
    const remaining = puzzle.placements.find((p) => !foundWords.includes(p.normalized));
    if (remaining && remaining.cells[0]) {
      setHintCellKey(`${remaining.cells[0].r}:${remaining.cells[0].c}`);
      playSound('flip', soundEnabled);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_280px]">
      <div className="stage-card rounded-2xl border p-4 shadow-md sm:p-6">
        <div className="mb-4 flex items-center justify-between text-xs">
          <span className="stage-subtext font-medium">
            {isAr
              ? 'انقر على أول حرف من الكلمة ثم انقر على آخر حرف لها.'
              : 'Click the first letter of a word, then click its last letter.'}
          </span>
          <button
            type="button"
            onClick={triggerHint}
            className="stage-option inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            {isAr ? 'تلميح' : 'Hint'}
          </button>
        </div>

        <div className="w-full max-w-full overflow-x-auto pb-2">
          <div
            className="mx-auto grid gap-1"
            style={{
              gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              maxWidth: `${puzzle.size * 44}px`,
              minWidth: '240px',
            }}
          >
            {puzzle.grid.map((row, r) =>
              row.map((letter, c) => {
                const key = `${r}:${c}`;
                const isAnchor = anchorCell?.r === r && anchorCell?.c === c;
                const isFound = foundCellSet.has(key);
                const isHint = hintCellKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCellTap(r, c)}
                    className={`flex aspect-square min-h-[26px] sm:min-h-[34px] items-center justify-center rounded-md border font-mono text-xs sm:text-sm font-extrabold transition ${
                      isFound
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : isAnchor
                          ? 'stage-primary-btn border-transparent'
                          : isHint
                            ? 'border-amber-500 bg-amber-400 text-slate-950'
                            : 'stage-option'
                    }`}
                  >
                    {letter}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      <div className="stage-card rounded-2xl border p-5 shadow-md">
        <h4 className="stage-text mb-3 text-sm font-extrabold">
          {isAr ? `الكلمات (${foundWords.length}/${puzzle.placements.length})` : `Words (${foundWords.length}/${puzzle.placements.length})`}
        </h4>
        <ul className="space-y-2">
          {puzzle.placements.map((p) => {
            const done = foundWords.includes(p.normalized);
            return (
              <li
                key={p.normalized}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  done
                    ? 'border-emerald-500 bg-emerald-600/20 line-through opacity-70'
                    : 'stage-card-muted'
                }`}
              >
                <div className="stage-text font-bold">{p.word}</div>
                <div className="stage-subtext text-xs">{p.clue}</div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

const CrosswordView: React.FC<{
  wordItems: WordItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ wordItems, isAr, soundEnabled, startTime, onComplete }) => {
  const layout = useMemo(() => generateCrosswordLayout(wordItems), [wordItems]);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  const handleCheck = () => {
    setChecked(true);
    const attempts: QuestionAttempt[] = layout.entries.map((entry) => {
      const dr = entry.direction === 'down' ? 1 : 0;
      const dc = entry.direction === 'across' ? 1 : 0;
      const typed = Array.from(entry.normalized)
        .map((_, k) => (inputs[`${entry.row + dr * k}:${entry.col + dc * k}`] ?? '').toUpperCase())
        .join('');
      return {
        itemId: `${entry.number}_${entry.direction}`,
        prompt: entry.clue,
        selectedAnswer: typed || (isAr ? 'فارغ' : '(blank)'),
        expectedAnswer: entry.normalized,
        isCorrect: typed === entry.normalized,
        timeSpentMs: 6000,
      };
    });
    const okCount = attempts.filter((a) => a.isCorrect).length;
    playSound(okCount >= Math.ceil(attempts.length / 2) ? 'win' : 'wrong', soundEnabled);
    window.setTimeout(() => onComplete(attempts, Date.now() - startTime), 900);
  };

  const revealFirstBlank = () => {
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const expected = layout.solutionGrid[r][c];
        const key = `${r}:${c}`;
        if (expected && (inputs[key] ?? '').toUpperCase() !== expected) {
          setInputs((prev) => ({ ...prev, [key]: expected }));
          playSound('flip', soundEnabled);
          return;
        }
      }
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_300px]">
      <div className="stage-card rounded-2xl border p-5 shadow-md">
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={revealFirstBlank}
            className="stage-option inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            {isAr ? 'اكشف حرفاً' : 'Reveal Letter'}
          </button>
          <button
            type="button"
            onClick={handleCheck}
            disabled={checked}
            className="stage-primary-btn rounded-xl px-4 py-2 text-xs font-bold"
          >
            {isAr ? 'تحقق من الشبكة' : 'Check Crossword'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <div
            className="mx-auto grid gap-1"
            style={{
              gridTemplateColumns: `repeat(${layout.cols}, minmax(32px, 40px))`,
              width: 'fit-content',
            }}
          >
            {layout.solutionGrid.map((row, r) =>
              row.map((expectedChar, c) => {
                if (!expectedChar) {
                  return <div key={`${r}:${c}`} className="aspect-square rounded bg-black/15" />;
                }
                const key = `${r}:${c}`;
                const num = layout.numberGrid[r][c];
                const val = inputs[key] ?? '';
                const isOk = checked && val.toUpperCase() === expectedChar;
                const isBad = checked && val.toUpperCase() !== expectedChar;
                return (
                  <div key={key} className="relative aspect-square">
                    {num !== null && (
                      <span className="pointer-events-none absolute top-0.5 start-1 text-[9px] font-bold opacity-60 tabular-nums">
                        {num}
                      </span>
                    )}
                    <input
                      aria-label={isAr ? `الكلمات المتقاطعة صف ${r + 1} عمود ${c + 1}` : `Crossword row ${r + 1} column ${c + 1}`}
                      maxLength={1}
                      value={val}
                      onChange={(e) => {
                        const ch = e.target.value.slice(-1).toUpperCase();
                        setInputs((prev) => ({ ...prev, [key]: ch }));
                      }}
                      className={`h-full w-full rounded border text-center font-mono text-sm font-extrabold uppercase focus:outline-none ${
                        isOk
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : isBad
                            ? 'border-rose-500 bg-rose-600 text-white'
                            : 'stage-option'
                      }`}
                    />
                  </div>
                );
              }),
            )}
          </div>
        </div>
      </div>

      <div className="stage-card space-y-4 rounded-2xl border p-5 shadow-md">
        {(['across', 'down'] as const).map((dir) => {
          const list = layout.entries.filter((e) => e.direction === dir);
          if (list.length === 0) return null;
          return (
            <div key={dir}>
              <h4 className="stage-subtext mb-2 text-xs font-extrabold uppercase tracking-wide">
                {dir === 'across' ? (isAr ? 'أفقياً' : 'Across') : isAr ? 'عمودياً' : 'Down'}
              </h4>
              <ul className="space-y-1.5 text-sm">
                {list.map((e) => (
                  <li key={`${dir}_${e.number}`} className="stage-text">
                    <span className="font-mono font-extrabold text-[#6657E8] tabular-nums">{e.number}.</span> {e.clue}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ClozeAndSentenceGames: React.FC<{
  clozeItems: ClozeItem[];
  templateId: string;
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ clozeItems, templateId, isAr, soundEnabled, startTime, onComplete }) => {
  const [idx, setIdx] = useState(0);
  const current = clozeItems[idx];
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const targetSentence = useMemo(() => {
    if (!current) return '';
    return current.sentence.replace('___', current.answers[0] ?? '').trim();
  }, [current]);

  const scrambledWords = useMemo(() => {
    const words = targetSentence.split(/\s+/).filter(Boolean);
    return seededShuffle(
      words.map((w, i) => ({ uid: `${idx}_${i}_${w}`, text: w })),
      73 + idx,
    );
  }, [idx, targetSentence]);

  const wordBank = useMemo(() => {
    if (!current) return [];
    const pool = [...current.answers, ...(current.distractors ?? [])];
    return seededShuffle(Array.from(new Set(pool)), 88 + idx);
  }, [current, idx]);

  const [pickedWordIds, setPickedWordIds] = useState<string[]>([]);
  const [selectedBlankWord, setSelectedBlankWord] = useState<string>('');

  useEffect(() => {
    setPickedWordIds([]);
    setSelectedBlankWord('');
  }, [idx]);

  if (!current) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف جملاً للعب.' : 'Add sentence / cloze items in the studio to play.'}
      </div>
    );
  }

  const submitCloze = () => {
    const expected = (current.answers[0] ?? '').trim();
    const isCorrect = selectedBlankWord.toLowerCase() === expected.toLowerCase();
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.sentence,
        selectedAnswer: selectedBlankWord || (isAr ? 'فارغ' : '(blank)'),
        expectedAnswer: expected,
        isCorrect,
        timeSpentMs: 4000,
      },
    ];
    setAttempts(next);
    if (idx + 1 >= clozeItems.length) {
      onComplete(next, Date.now() - startTime);
    } else {
      setIdx((i) => i + 1);
    }
  };

  const submitSentenceBuild = () => {
    const built = pickedWordIds
      .map((uid) => scrambledWords.find((w) => w.uid === uid)?.text ?? '')
      .join(' ')
      .trim();
    const isCorrect = built.toLowerCase() === targetSentence.toLowerCase();
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: isAr ? 'رتب الجملة' : 'Construct sentence',
        selectedAnswer: built || (isAr ? 'فارغ' : '(empty)'),
        expectedAnswer: targetSentence,
        isCorrect,
        timeSpentMs: 5000,
      },
    ];
    setAttempts(next);
    if (idx + 1 >= clozeItems.length) {
      onComplete(next, Date.now() - startTime);
    } else {
      setIdx((i) => i + 1);
    }
  };

  if (templateId === 'complete_sentence') {
    const parts = current.sentence.split('___');
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="stage-card rounded-2xl border p-8 shadow-md">
          <div className="stage-subtext mb-4 text-xs font-bold tabular-nums">
            {isAr ? `الجملة ${idx + 1} من ${clozeItems.length}` : `Sentence ${idx + 1} of ${clozeItems.length}`}
          </div>
          <p className="stage-text text-xl font-semibold leading-loose">
            {parts[0]}
            <span className="stage-primary-btn mx-2 inline-block min-w-[110px] rounded-lg px-3 py-0.5 text-center font-extrabold">
              {selectedBlankWord || '___'}
            </span>
            {parts[1] ?? ''}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            {wordBank.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => {
                  playSound('flip', soundEnabled);
                  setSelectedBlankWord(w);
                }}
                className={`rounded-xl border-2 px-4 py-2 text-sm font-bold transition ${
                  selectedBlankWord === w
                    ? 'stage-primary-btn border-transparent'
                    : 'stage-option'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={!selectedBlankWord}
              onClick={submitCloze}
              className="stage-primary-btn rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-40"
            >
              {isAr ? 'تأكيد الإجابة' : 'Submit'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="stage-card rounded-2xl border p-6 shadow-md">
        <div className="stage-subtext mb-4 flex items-center justify-between text-xs font-bold">
          <span className="tabular-nums">
            {isAr ? `الجملة ${idx + 1} من ${clozeItems.length}` : `Sentence ${idx + 1} of ${clozeItems.length}`}
          </span>
          <span>
            {templateId === 'word_magnets'
              ? isAr
                ? 'انقر على قطع الكلمات المغناطيسية لتركيب الجملة'
                : 'Snap magnetic word tiles onto the strip'
              : isAr
                ? 'أعد ترتيب الكلمات لتكوين الجملة الصحيحة'
                : 'Tap words in order to unjumble the sentence'}
          </span>
        </div>

        <div className="stage-card-muted min-h-[68px] rounded-xl border-2 border-dashed p-4">
          <div className="flex flex-wrap gap-2">
            {pickedWordIds.map((uid) => {
              const tok = scrambledWords.find((w) => w.uid === uid);
              if (!tok) return null;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => setPickedWordIds((prev) => prev.filter((id) => id !== uid))}
                  className="stage-primary-btn rounded-lg px-3.5 py-1.5 text-sm font-bold shadow-xs"
                >
                  {tok.text}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {scrambledWords.map((tok) => {
            const used = pickedWordIds.includes(tok.uid);
            return (
              <button
                key={tok.uid}
                type="button"
                disabled={used}
                onClick={() => {
                  playSound('flip', soundEnabled);
                  setPickedWordIds((prev) => [...prev, tok.uid]);
                }}
                className="stage-option rounded-lg border-2 px-3.5 py-2 text-sm font-bold shadow-xs transition hover:-translate-y-0.5 disabled:opacity-25"
              >
                {tok.text}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex justify-between">
          <button
            type="button"
            onClick={() => setPickedWordIds([])}
            className="stage-option rounded-xl border px-4 py-2 text-sm font-semibold"
          >
            {isAr ? 'إعادة' : 'Reset'}
          </button>
          <button
            type="button"
            disabled={pickedWordIds.length === 0}
            onClick={submitSentenceBuild}
            className="stage-primary-btn rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-40"
          >
            {isAr ? 'تحقق من الجملة' : 'Check Sentence'}
          </button>
        </div>
      </div>
    </div>
  );
};
