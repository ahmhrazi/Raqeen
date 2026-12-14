import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { generateSolvableMaze } from '../../../shared/gameLogic.ts';
import type { McqItem, QuestionAttempt } from '../../../shared/types.ts';
import { playSound } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const ArcadeCanvasGames: React.FC<GameEngineProps> = ({
  content,
  templateId,
  uiLang,
  soundEnabled,
  onComplete,
}) => {
  const isAr = uiLang === 'ar';
  const startTime = useMemo(() => Date.now(), []);
  const questions = useMemo<McqItem[]>(() => content.questions.slice(0, 6), [content.questions]);

  if (questions.length === 0) {
    return (
      <div className="stage-card rounded-xl border p-8 text-center">
        {isAr ? 'أضف أسئلة لتشغيل الألعاب التفاعلية.' : 'Add questions in the studio to launch this arcade game.'}
      </div>
    );
  }

  if (templateId === 'maze_chase') {
    return <MazeChaseGame questions={questions} isAr={isAr} soundEnabled={soundEnabled} startTime={startTime} onComplete={onComplete} />;
  }
  if (templateId === 'balloon_pop') {
    return <BalloonPopGame questions={questions} isAr={isAr} soundEnabled={soundEnabled} startTime={startTime} onComplete={onComplete} />;
  }
  if (templateId === 'whack_a_mole') {
    return <WhackAMoleGame questions={questions} isAr={isAr} soundEnabled={soundEnabled} startTime={startTime} onComplete={onComplete} />;
  }
  return <AirplaneGame questions={questions} isAr={isAr} soundEnabled={soundEnabled} startTime={startTime} onComplete={onComplete} />;
};

const ZONE_COLORS = ['#6657E8', '#0D9488', '#D97706', '#7C3AED'];

const MazeChaseGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, startTime, onComplete }) => {
  const maze = useMemo(() => generateSolvableMaze(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  const stateRef = useRef({
    player: { ...maze.playerStart },
    enemy: { ...maze.enemyStart },
    enemyTick: 0,
    qIdx: 0,
    lives: 3,
    attempts: [] as QuestionAttempt[],
    finished: false,
  });

  const currentQ = questions[qIdx];

  const movePlayer = (dr: number, dc: number) => {
    const s = stateRef.current;
    if (s.finished) return;
    const nr = s.player.r + dr;
    const nc = s.player.c + dc;
    if (nr < 0 || nr >= maze.rows || nc < 0 || nc >= maze.cols || maze.grid[nr][nc] === 1) return;
    s.player = { r: nr, c: nc };

    const hitZone = maze.zones.find((z) => z.r === nr && z.c === nc);
    if (hitZone && questions[s.qIdx]) {
      const q = questions[s.qIdx];
      const chosenOpt = q.options[hitZone.optionIndex] ?? '';
      const isCorrect = hitZone.optionIndex === q.correctIndex;
      playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
      const nextAtt: QuestionAttempt = {
        itemId: q.id,
        prompt: q.prompt,
        selectedAnswer: chosenOpt,
        expectedAnswer: q.options[q.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 5000,
      };
      s.attempts = [...s.attempts, nextAtt];
      setAttempts(s.attempts);
      s.player = { ...maze.playerStart };
      s.enemy = { ...maze.enemyStart };

      if (!isCorrect) {
        s.lives -= 1;
        setLives(s.lives);
      }
      if (s.qIdx + 1 >= questions.length || s.lives <= 0) {
        s.finished = true;
        onComplete(s.attempts, Date.now() - startTime);
      } else {
        s.qIdx += 1;
        setQIdx(s.qIdx);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') { e.preventDefault(); movePlayer(-1, 0); }
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') { e.preventDefault(); movePlayer(1, 0); }
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { e.preventDefault(); movePlayer(0, -1); }
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { e.preventDefault(); movePlayer(0, 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    let animId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const s = stateRef.current;

      if (!s.finished) {
        s.enemyTick += dt;
        if (s.enemyTick >= 0.65) {
          s.enemyTick = 0;
          const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          const valid = dirs
            .map(([dr, dc]) => ({ r: s.enemy.r + dr, c: s.enemy.c + dc }))
            .filter((p) => p.r >= 0 && p.r < maze.rows && p.c >= 0 && p.c < maze.cols && maze.grid[p.r][p.c] === 0);
          if (valid.length > 0) {
            valid.sort((a, b) =>
              Math.abs(a.r - s.player.r) + Math.abs(a.c - s.player.c) -
              (Math.abs(b.r - s.player.r) + Math.abs(b.c - s.player.c)),
            );
            s.enemy = Math.random() < 0.72 ? valid[0] : valid[Math.floor(Math.random() * valid.length)];
          }
          if (s.enemy.r === s.player.r && s.enemy.c === s.player.c) {
            playSound('wrong', soundEnabled);
            s.lives -= 1;
            setLives(s.lives);
            s.player = { ...maze.playerStart };
            s.enemy = { ...maze.enemyStart };
            if (s.lives <= 0) {
              s.finished = true;
              onComplete(s.attempts, Date.now() - startTime);
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const cell = 36;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (let r = 0; r < maze.rows; r++) {
            for (let c = 0; c < maze.cols; c++) {
              ctx.fillStyle = maze.grid[r][c] === 1 ? '#1E293B' : '#F8FAFC';
              ctx.fillRect(c * cell, r * cell, cell, cell);
              ctx.strokeStyle = '#E2E8F0';
              ctx.strokeRect(c * cell, r * cell, cell, cell);
            }
          }
          maze.zones.forEach((z) => {
            ctx.fillStyle = ZONE_COLORS[z.optionIndex];
            ctx.fillRect(z.c * cell + 3, z.r * cell + 3, cell - 6, cell - 6);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(z.optionIndex + 1), z.c * cell + cell / 2, z.r * cell + cell / 2);
          });
          // Enemy
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.arc(s.enemy.c * cell + cell / 2, s.enemy.r * cell + cell / 2, 11, 0, Math.PI * 2);
          ctx.fill();
          // Player
          ctx.fillStyle = '#6657E8';
          ctx.beginPath();
          ctx.arc(s.player.c * cell + cell / 2, s.player.r * cell + cell / 2, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [maze, onComplete, questions, soundEnabled, startTime]);

  if (!currentQ) return null;

  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[410px_1fr]">
      <div className="stage-card flex flex-col items-center rounded-2xl border p-4 shadow-md">
        <canvas
          ref={canvasRef}
          data-testid="maze-canvas"
          width={maze.cols * 36}
          height={maze.rows * 36}
          className="max-w-full rounded-xl border border-slate-200"
        />
        <div dir="ltr" className="mt-4 grid grid-cols-3 gap-1.5">
          <div />
          <button type="button" aria-label={isAr ? 'تحرك للأعلى' : 'Move up'} onClick={() => movePlayer(-1, 0)} className="stage-option rounded-lg border p-2.5"><ArrowUp className="h-4 w-4" /></button>
          <div />
          <button type="button" aria-label={isAr ? 'تحرك لليسار' : 'Move left'} onClick={() => movePlayer(0, -1)} className="stage-option rounded-lg border p-2.5"><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" aria-label={isAr ? 'تحرك للأسفل' : 'Move down'} onClick={() => movePlayer(1, 0)} className="stage-option rounded-lg border p-2.5"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" aria-label={isAr ? 'تحرك لليمين' : 'Move right'} onClick={() => movePlayer(0, 1)} className="stage-option rounded-lg border p-2.5"><ArrowRight className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="stage-card space-y-4 rounded-2xl border p-6 shadow-md">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="stage-subtext tabular-nums">{isAr ? `السؤال ${qIdx + 1}/${questions.length}` : `Question ${qIdx + 1}/${questions.length}`}</span>
          <span className="text-rose-500 tabular-nums">{isAr ? `المحاولات: ${lives}` : `Lives: ${lives}`}</span>
        </div>
        <h3 className="stage-text text-lg font-extrabold">{currentQ.prompt}</h3>
        <p className="stage-subtext text-xs">
          {isAr ? 'وجّه النقطة الزرقاء إلى رقم الزاوية الصحيح وتجنب النقطة الحمراء.' : 'Navigate the explorer to the matching corner number while avoiding the chaser.'}
        </p>
        <div className="space-y-2">
          {currentQ.options.slice(0, 4).map((opt, idx) => (
            <div key={idx} className="stage-card-muted flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold text-white"
                style={{ backgroundColor: ZONE_COLORS[idx] }}
              >
                {idx + 1}
              </span>
              <span className="stage-text font-semibold">{opt}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const BalloonPopGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, startTime, onComplete }) => {
  const [qIdx, setQIdx] = useState(0);
  const [poppedIdx, setPoppedIdx] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const balloonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = questions[qIdx];

  // Continuous gentle rising/floating wave via requestAnimationFrame
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      balloonRefs.current.forEach((el, idx) => {
        if (!el) return;
        const dy = Math.sin(t * 1.9 + idx * 1.4) * 14;
        const dx = Math.cos(t * 1.2 + idx * 0.9) * 5;
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [qIdx]);

  const handlePop = (optIdx: number) => {
    if (!current || poppedIdx !== null) return;
    setPoppedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: current.options[optIdx] ?? '',
        expectedAnswer: current.options[current.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 3500,
      },
    ];
    setAttempts(next);

    window.setTimeout(() => {
      setPoppedIdx(null);
      if (qIdx + 1 >= questions.length) {
        onComplete(next, Date.now() - startTime);
      } else {
        setQIdx((i) => i + 1);
      }
    }, 420);
  };

  if (!current) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="stage-card rounded-2xl border p-6 text-center shadow-sm">
        <div className="stage-subtext text-xs font-bold tabular-nums">
          {isAr ? `الجولة ${qIdx + 1} من ${questions.length}` : `Round ${qIdx + 1} of ${questions.length}`}
        </div>
        <h3 className="stage-text mt-2 text-xl font-extrabold">{current.prompt}</h3>
      </div>

      <div className="stage-sky-arena relative flex min-h-[320px] flex-wrap items-center justify-around gap-5 overflow-hidden rounded-2xl border-2 p-8 shadow-inner">
        {current.options.map((opt, idx) => {
          const isPopped = poppedIdx === idx;
          return (
            <button
              key={`${qIdx}_${idx}`}
              ref={(el) => {
                balloonRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => handlePop(idx)}
              className={`group flex flex-col items-center focus:outline-none transition-opacity duration-200 ${
                isPopped ? 'scale-125 opacity-0' : 'opacity-100'
              }`}
            >
              <div
                className="relative flex h-32 w-28 items-center justify-center rounded-[50%_50%_46%_46%] border-2 border-white/70 p-3 text-center text-sm font-extrabold text-white shadow-lg transition-transform duration-150 group-hover:scale-105 group-active:scale-95"
                style={{ backgroundColor: ZONE_COLORS[idx % ZONE_COLORS.length] }}
              >
                <span className="pointer-events-none absolute start-3 top-3 h-5 w-2.5 rotate-[-20deg] rounded-full bg-white/35" />
                <span className="line-clamp-3">{opt}</span>
              </div>
              <div className="h-2 w-2.5 -mt-0.5 rounded-b-sm bg-slate-500/70" />
              <div className="h-12 w-0.5 bg-slate-400/80" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

const WhackAMoleGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, startTime, onComplete }) => {
  const [qIdx, setQIdx] = useState(0);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [hitIdx, setHitIdx] = useState<number | null>(null);
  const [slots, setSlots] = useState<Array<{ optIdx: number; label: string } | null>>(() => Array(9).fill(null));
  const current = questions[qIdx];

  useEffect(() => {
    if (!current) return;
    const populate = () => {
      const next: Array<{ optIdx: number; label: string } | null> = Array(9).fill(null);
      const chosenHoles = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, current.options.length);
      current.options.forEach((opt, i) => {
        next[chosenHoles[i]] = { optIdx: i, label: opt };
      });
      setSlots(next);
    };
    populate();
    const timer = window.setInterval(populate, 2400);
    return () => window.clearInterval(timer);
  }, [current, qIdx]);

  if (!current) return null;

  const whack = (slot: { optIdx: number; label: string } | null, holeIdx: number) => {
    if (!slot || hitIdx !== null) return;
    setHitIdx(holeIdx);
    const isCorrect = slot.optIdx === current.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: slot.label,
        expectedAnswer: current.options[current.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 3000,
      },
    ];
    setAttempts(nextAttempts);

    window.setTimeout(() => {
      setHitIdx(null);
      if (qIdx + 1 >= questions.length) {
        onComplete(nextAttempts, Date.now() - startTime);
      } else {
        setQIdx((i) => i + 1);
      }
    }, 320);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="stage-card rounded-2xl border p-5 text-center shadow-sm">
        <div className="stage-subtext text-xs font-bold tabular-nums">
          {isAr ? `الجولة ${qIdx + 1}/${questions.length}` : `Round ${qIdx + 1}/${questions.length}`}
        </div>
        <h3 className="stage-text mt-1 text-lg font-extrabold">{current.prompt}</h3>
      </div>

      <div className="stage-lawn-arena grid grid-cols-3 gap-4 rounded-2xl border-2 p-5 shadow-inner">
        {slots.map((slot, idx) => (
          <div key={idx} className="relative flex min-h-[104px] flex-col items-center justify-end pb-2">
            <div className="absolute bottom-1 h-5 w-4/5 rounded-full bg-emerald-950/35" />
            <button
              type="button"
              disabled={!slot}
              onClick={() => whack(slot, idx)}
              className={`relative z-10 flex w-full items-center justify-center rounded-t-3xl rounded-b-xl border-2 p-3 text-center text-sm font-extrabold transition-all duration-200 ${
                slot
                  ? hitIdx === idx
                    ? 'translate-y-2 scale-95 border-white bg-emerald-500 text-white'
                    : 'min-h-[80px] -translate-y-1 border-amber-700 bg-amber-100 text-amber-950 shadow-md hover:-translate-y-2'
                  : 'min-h-[34px] translate-y-2 border-transparent bg-transparent text-transparent'
              }`}
            >
              {slot ? slot.label : '•'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const AirplaneGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, startTime, onComplete }) => {
  const [qIdx, setQIdx] = useState(0);
  const [lane, setLane] = useState(0); // 0..3
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const current = questions[qIdx];

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      if (planeRef.current) {
        const y = Math.sin(t * 4.5) * 4;
        planeRef.current.style.transform = `translate3d(0, ${y}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        setLane((l) => Math.max(0, l - 1));
      }
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        setLane((l) => Math.min((current?.options.length ?? 4) - 1, l + 1));
      }
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        flyThrough(lane);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!current) return null;

  const flyThrough = (chosenLane: number) => {
    const isCorrect = chosenLane === current.correctIndex;
    playSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    const next: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: current.options[chosenLane] ?? '',
        expectedAnswer: current.options[current.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: 3200,
      },
    ];
    setAttempts(next);
    if (qIdx + 1 >= questions.length) {
      onComplete(next, Date.now() - startTime);
    } else {
      setQIdx((i) => i + 1);
      setLane(0);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 shadow-sm">
        <div>
          <div className="stage-subtext text-xs font-bold tabular-nums">
            {isAr ? `المسار ${qIdx + 1}/${questions.length}` : `Flight ${qIdx + 1}/${questions.length}`}
          </div>
          <h3 className="stage-text text-lg font-extrabold">{current.prompt}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={isAr ? 'صعود' : 'Climb'}
            onClick={() => setLane((l) => Math.max(0, l - 1))}
            className="stage-option rounded-lg border px-3 py-1.5 text-xs font-bold"
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={isAr ? 'هبوط' : 'Descend'}
            onClick={() => setLane((l) => Math.min(current.options.length - 1, l + 1))}
            className="stage-option rounded-lg border px-3 py-1.5 text-xs font-bold"
          >
            ↓
          </button>
        </div>
      </div>

      <div className="stage-sky-arena space-y-3 rounded-2xl border-2 p-5 shadow-inner">
        {current.options.map((opt, idx) => (
          <div key={idx} className="flex items-center gap-4">
            <div className="flex w-14 shrink-0 justify-center">
              {lane === idx ? (
                <div ref={planeRef} aria-label={isAr ? 'طائرة' : 'Aircraft'} className="text-2xl font-bold text-[#6657E8]">
                  ✈
                </div>
              ) : (
                <span className="text-slate-400/60">·</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setLane(idx);
                flyThrough(idx);
              }}
              className={`flex-1 rounded-full border-2 px-6 py-3.5 text-start text-sm font-extrabold shadow-sm transition ${
                lane === idx
                  ? 'border-[#6657E8] bg-white text-slate-900 shadow-md scale-[1.01]'
                  : 'border-white/70 bg-white/85 text-slate-800 hover:border-[#6657E8]'
              }`}
            >
              {opt}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
