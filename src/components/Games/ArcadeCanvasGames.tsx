import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Flame, Heart, Sparkles, Zap } from 'lucide-react';
import { generateSolvableMaze } from '../../../shared/gameLogic.ts';
import type { McqItem, QuestionAttempt, StageThemeId } from '../../../shared/types.ts';
import {
  ARCADE_ZONE_COLORS,
  createAirplaneWave,
  createBalloonWave,
  createFloatingPopupPool,
  createInitialMazeState,
  createParticlePool,
  getArcadeCanvasPalette,
  hitTestBalloon,
  moveCircleInMaze,
  spawnFloatingPopup,
  spawnParticleBurst,
  stepAirplaneSimulation,
  stepBalloonWave,
  stepFloatingPopups,
  stepMazeSimulation,
  stepParticles,
  type AirplaneSimState,
  type BalloonEntity,
} from '../../game/arcadeEngine.ts';
import {
  drawAirplaneScene,
  drawBalloonsScene,
  drawMazeScene,
  syncCanvasHiDpi,
} from '../../game/canvasRenderer.ts';
import { playSound } from '../../lib/sound.ts';
import type { GameEngineProps } from './types.ts';

export const ArcadeCanvasGames: React.FC<GameEngineProps> = ({
  content,
  templateId,
  uiLang,
  soundEnabled,
  stageTheme = 'classic',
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
    return (
      <MazeChaseGame
        questions={questions}
        isAr={isAr}
        soundEnabled={soundEnabled}
        stageTheme={stageTheme}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'balloon_pop') {
    return (
      <BalloonPopGame
        questions={questions}
        isAr={isAr}
        soundEnabled={soundEnabled}
        stageTheme={stageTheme}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  if (templateId === 'whack_a_mole') {
    return (
      <WhackAMoleGame
        questions={questions}
        isAr={isAr}
        soundEnabled={soundEnabled}
        startTime={startTime}
        onComplete={onComplete}
      />
    );
  }
  return (
    <AirplaneGame
      questions={questions}
      isAr={isAr}
      soundEnabled={soundEnabled}
      stageTheme={stageTheme}
      startTime={startTime}
      onComplete={onComplete}
    />
  );
};

function screenToLogical(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  logicalW: number,
  logicalH: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
  return {
    x: ((clientX - rect.left) / rect.width) * logicalW,
    y: ((clientY - rect.top) / rect.height) * logicalH,
  };
}

// ================================================================
// 1. MAZE CHASE (60 FPS Continuous Movement + BFS Chaser + Particles)
// ================================================================

const MazeChaseGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  stageTheme: StageThemeId;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, stageTheme, startTime, onComplete }) => {
  const maze = useMemo(() => generateSolvableMaze(), []);
  const palette = useMemo(() => getArcadeCanvasPalette(stageTheme), [stageTheme]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [qIdx, setQIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);

  const keysRef = useRef<Set<string>>(new Set());
  const dpadVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const particlesRef = useRef(createParticlePool(140));
  const popupsRef = useRef(createFloatingPopupPool(16));

  const gameRef = useRef({
    sim: createInitialMazeState(maze),
    qIdx: 0,
    lives: 3,
    score: 0,
    combo: 0,
    attempts: [] as QuestionAttempt[],
    roundStartMs: Date.now(),
    finished: false,
    pendingAdvanceTimer: 0,
  });

  const currentQ = questions[qIdx];

  const nudgeStep = useCallback(
    (dr: number, dc: number) => {
      const g = gameRef.current;
      if (g.finished) return;
      const moved = moveCircleInMaze(maze, g.sim.playerX, g.sim.playerY, dc * 0.72, dr * 0.72, 0.32);
      g.sim.playerX = moved.x;
      g.sim.playerY = moved.y;
      g.sim.walkPhase += moved.movedDist * 8;
      if (dr !== 0 || dc !== 0) g.sim.playerAngle = Math.atan2(dr, dc);
    },
    [maze],
  );

  useEffect(() => {
    const clearInputs = () => {
      keysRef.current.clear();
      dpadVecRef.current = { x: 0, y: 0 };
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const cell = 38;
    const logicalW = maze.cols * cell;
    const logicalH = maze.rows * cell;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const elapsed = ts / 1000;
      const g = gameRef.current;

      stepParticles(particlesRef.current, dt);
      stepFloatingPopups(popupsRef.current, dt);

      if (!g.finished && g.pendingAdvanceTimer === 0) {
        let vx = dpadVecRef.current.x;
        let vy = dpadVecRef.current.y;
        const keys = keysRef.current;
        if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
        if (keys.has('arrowright') || keys.has('d')) vx += 1;
        if (keys.has('arrowup') || keys.has('w')) vy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) vy += 1;

        const outcome = stepMazeSimulation(maze, g.sim, { x: vx, y: vy }, dt, {
          roundIndex: g.qIdx,
        });

        if (outcome.hitZoneIndex !== null && questions[g.qIdx]) {
          const q = questions[g.qIdx];
          const chosenOpt = q.options[outcome.hitZoneIndex] ?? '';
          const isCorrect = outcome.hitZoneIndex === q.correctIndex;
          const nextCombo = isCorrect ? g.combo + 1 : 0;
          g.combo = nextCombo;
          setCombo(nextCombo);

          const pts = isCorrect ? 100 + Math.min(nextCombo - 1, 5) * 15 : 0;
          if (isCorrect) {
            g.score += pts;
            setScore(g.score);
            playSound(nextCombo >= 2 ? 'combo' : 'correct', soundEnabled, nextCombo);
          } else {
            g.lives -= 1;
            setLives(g.lives);
            g.sim.trauma = 0.7;
            playSound('wrong', soundEnabled);
          }

          g.sim.hitstopTimer = reducedMotion ? 0 : 0.07;
          const px = g.sim.playerX * cell;
          const py = g.sim.playerY * cell;
          spawnParticleBurst(
            particlesRef.current,
            px,
            py,
            isCorrect ? 22 : 14,
            isCorrect ? ['#23B99A', '#FFB84D', '#FFFFFF', '#6657E8'] : ['#FF7185', '#E11D48', '#FCA5A5'],
            { shape: isCorrect ? 'rect' : 'circle' },
          );
          spawnFloatingPopup(
            popupsRef.current,
            px,
            Math.max(26, py - 12),
            isCorrect ? (nextCombo >= 2 ? `+${pts} ×${nextCombo}` : `+${pts}`) : '✗',
            isCorrect ? '#34D399' : '#FB7185',
          );

          const nextAtt: QuestionAttempt = {
            itemId: q.id,
            prompt: q.prompt,
            selectedAnswer: chosenOpt,
            expectedAnswer: q.options[q.correctIndex] ?? '',
            isCorrect,
            timeSpentMs: Math.max(800, Date.now() - g.roundStartMs),
          };
          g.attempts = [...g.attempts, nextAtt];

          g.pendingAdvanceTimer = window.setTimeout(() => {
            g.pendingAdvanceTimer = 0;
            if (g.qIdx + 1 >= questions.length || g.lives <= 0) {
              g.finished = true;
              onComplete(g.attempts, Date.now() - startTime);
            } else {
              g.qIdx += 1;
              g.roundStartMs = Date.now();
              setQIdx(g.qIdx);
              g.sim = createInitialMazeState(maze);
            }
          }, 340);
        } else if (outcome.caughtByEnemy) {
          g.combo = 0;
          setCombo(0);
          g.lives -= 1;
          setLives(g.lives);
          g.sim.trauma = 0.85;
          g.sim.hitstopTimer = reducedMotion ? 0 : 0.08;
          g.sim.invulnTimer = 1.4;
          playSound('hit', soundEnabled);
          spawnParticleBurst(
            particlesRef.current,
            g.sim.playerX * cell,
            g.sim.playerY * cell,
            18,
            ['#E11D48', '#FB7185', '#FFFFFF'],
          );
          spawnFloatingPopup(
            popupsRef.current,
            g.sim.playerX * cell,
            g.sim.playerY * cell - 10,
            isAr ? 'انتبه!' : 'Ouch!',
            '#FB7185',
          );

          if (g.lives <= 0) {
            g.finished = true;
            g.pendingAdvanceTimer = window.setTimeout(() => {
              onComplete(g.attempts, Date.now() - startTime);
            }, 350);
          } else {
            g.sim.playerX = maze.playerStart.c + 0.5;
            g.sim.playerY = maze.playerStart.r + 0.5;
            g.sim.enemyX = maze.enemyStart.c + 0.5;
            g.sim.enemyY = maze.enemyStart.r + 0.5;
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = syncCanvasHiDpi(canvas, logicalW, logicalH);
        if (ctx) {
          drawMazeScene(
            ctx,
            maze,
            g.sim,
            palette,
            particlesRef.current,
            popupsRef.current,
            elapsed,
            g.qIdx,
            isAr,
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (gameRef.current.pendingAdvanceTimer) {
        window.clearTimeout(gameRef.current.pendingAdvanceTimer);
      }
    };
  }, [isAr, maze, onComplete, palette, questions, soundEnabled, startTime]);

  if (!currentQ) return null;

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-5 lg:grid-cols-[446px_1fr]">
      <div className="stage-card flex flex-col items-center rounded-2xl border p-4 shadow-md">
        <div className="mb-3 flex w-full items-center justify-between px-1 text-xs font-extrabold">
          <div className="flex items-center gap-1.5" aria-label={isAr ? `الأرواح: ${lives}` : `Lives: ${lives}`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`h-4 w-4 transition ${
                  i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-300 dark:text-slate-600'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 font-mono tabular-nums">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-0.5 text-slate-950 shadow-xs">
                <Flame className="h-3.5 w-3.5" />
                ×{combo}
              </span>
            )}
            <span className="rounded-lg bg-[#6657E8] px-2.5 py-0.5 text-white shadow-xs">
              {score} {isAr ? 'نقطة' : 'pts'}
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          data-testid="maze-canvas"
          className="aspect-square w-full max-w-[418px] touch-none rounded-xl border border-slate-200/80 shadow-inner"
        />

        <div dir="ltr" className="mt-3.5 grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label={isAr ? 'تحرك للأعلى' : 'Move up'}
            onPointerDown={() => {
              dpadVecRef.current = { x: 0, y: -1 };
            }}
            onPointerUp={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onPointerLeave={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onClick={() => nudgeStep(-1, 0)}
            className="stage-option rounded-xl border p-2.5 active:scale-95"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label={isAr ? 'تحرك لليسار' : 'Move left'}
            onPointerDown={() => {
              dpadVecRef.current = { x: -1, y: 0 };
            }}
            onPointerUp={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onPointerLeave={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onClick={() => nudgeStep(0, -1)}
            className="stage-option rounded-xl border p-2.5 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={isAr ? 'تحرك للأسفل' : 'Move down'}
            onPointerDown={() => {
              dpadVecRef.current = { x: 0, y: 1 };
            }}
            onPointerUp={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onPointerLeave={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onClick={() => nudgeStep(1, 0)}
            className="stage-option rounded-xl border p-2.5 active:scale-95"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={isAr ? 'تحرك لليمين' : 'Move right'}
            onPointerDown={() => {
              dpadVecRef.current = { x: 1, y: 0 };
            }}
            onPointerUp={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onPointerLeave={() => {
              dpadVecRef.current = { x: 0, y: 0 };
            }}
            onClick={() => nudgeStep(0, 1)}
            className="stage-option rounded-xl border p-2.5 active:scale-95"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="stage-card space-y-4 rounded-2xl border p-6 shadow-md">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="stage-subtext tabular-nums">
            {isAr ? `السؤال ${qIdx + 1} من ${questions.length}` : `Question ${qIdx + 1} of ${questions.length}`}
          </span>
          <span className="stage-subtext">
            {isAr ? 'الأسهم أو WASD للحركة السريعة' : 'Arrows or WASD to glide'}
          </span>
        </div>
        <h3 className="stage-text text-xl font-extrabold leading-snug">{currentQ.prompt}</h3>
        <p className="stage-subtext text-xs">
          {isAr
            ? 'وجّه المستكشف نحو البوابة المرقّمة المطابقة للإجابة الصحيحة وتفادَ المطاردين!'
            : 'Steer the explorer into the matching numbered portal while dodging chasers!'}
        </p>
        <div className="space-y-2.5">
          {currentQ.options.slice(0, 4).map((opt, idx) => (
            <div key={idx} className="stage-card-muted flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm shadow-xs">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold text-white shadow-xs"
                style={{ backgroundColor: ARCADE_ZONE_COLORS[idx % ARCADE_ZONE_COLORS.length] }}
              >
                {idx + 1}
              </span>
              <span className="stage-text font-bold">{opt}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ================================================================
// 2. BALLOON POP (60 FPS Canvas Sky Arena + Confetti Burst + Combo)
// ================================================================

const BalloonPopGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  stageTheme: StageThemeId;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, stageTheme, startTime, onComplete }) => {
  const logicalW = 800;
  const logicalH = 380;
  const palette = useMemo(() => getArcadeCanvasPalette(stageTheme), [stageTheme]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [locked, setLocked] = useState(false);

  const balloonsRef = useRef<BalloonEntity[]>(createBalloonWave(questions[0]?.options ?? [], logicalW, logicalH));
  const particlesRef = useRef(createParticlePool(140));
  const popupsRef = useRef(createFloatingPopupPool(16));
  const hoveredIdxRef = useRef<number | null>(null);
  const roundStartRef = useRef<number>(Date.now());
  const attemptsRef = useRef<QuestionAttempt[]>([]);
  const advanceTimerRef = useRef<number>(0);

  const current = questions[qIdx];

  useEffect(() => {
    if (!current) return;
    balloonsRef.current = createBalloonWave(current.options, logicalW, logicalH);
    roundStartRef.current = Date.now();
  }, [current, qIdx]);

  const popOption = useCallback(
    (optIdx: number) => {
      if (!current || locked) return;
      const target = balloonsRef.current.find((b) => b.optionIndex === optIdx && !b.popped);
      if (!target) return;

      setLocked(true);
      target.popped = true;
      const isCorrect = optIdx === current.correctIndex;
      const nextCombo = isCorrect ? combo + 1 : 0;
      setCombo(nextCombo);

      const pts = isCorrect ? 100 + Math.min(nextCombo - 1, 5) * 15 : 0;
      if (isCorrect) {
        setScore((s) => s + pts);
      }

      playSound('pop', soundEnabled);
      window.setTimeout(() => {
        playSound(isCorrect ? (nextCombo >= 2 ? 'combo' : 'correct') : 'wrong', soundEnabled, nextCombo);
      }, 45);

      spawnParticleBurst(
        particlesRef.current,
        target.x,
        target.y,
        24,
        isCorrect ? [target.color, '#FFFFFF', '#FFB84D', '#23B99A'] : [target.color, '#FB7185', '#E11D48'],
        { speedMin: 110, speedMax: 320, shape: 'rect' },
      );
      spawnParticleBurst(particlesRef.current, target.x, target.y, 1, [isCorrect ? '#FFFFFF' : '#FB7185'], {
        speedMin: 0,
        speedMax: 0,
        gravity: 0,
        sizeMin: 26,
        sizeMax: 26,
        lifeMin: 0.25,
        lifeMax: 0.25,
        shape: 'ring',
      });
      spawnFloatingPopup(
        popupsRef.current,
        target.x,
        target.y - 12,
        isCorrect ? (nextCombo >= 2 ? `+${pts} ×${nextCombo}` : `+${pts}`) : '✗',
        isCorrect ? '#34D399' : '#FB7185',
      );

      const nextAttempts: QuestionAttempt[] = [
        ...attemptsRef.current,
        {
          itemId: current.id,
          prompt: current.prompt,
          selectedAnswer: current.options[optIdx] ?? '',
          expectedAnswer: current.options[current.correctIndex] ?? '',
          isCorrect,
          timeSpentMs: Math.max(700, Date.now() - roundStartRef.current),
        },
      ];
      attemptsRef.current = nextAttempts;

      advanceTimerRef.current = window.setTimeout(() => {
        setLocked(false);
        if (qIdx + 1 >= questions.length) {
          onComplete(nextAttempts, Date.now() - startTime);
        } else {
          setQIdx((i) => i + 1);
        }
      }, 460);
    },
    [combo, current, locked, onComplete, qIdx, questions.length, soundEnabled, startTime],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (current && idx < current.options.length) {
          popOption(idx);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, popOption]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const elapsed = ts / 1000;

      if (!reducedMotion) {
        stepBalloonWave(balloonsRef.current, dt, elapsed, logicalW);
      } else {
        for (const b of balloonsRef.current) b.scale = 1;
      }
      stepParticles(particlesRef.current, dt);
      stepFloatingPopups(popupsRef.current, dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = syncCanvasHiDpi(canvas, logicalW, logicalH);
        if (ctx) {
          drawBalloonsScene(
            ctx,
            logicalW,
            logicalH,
            palette,
            balloonsRef.current,
            particlesRef.current,
            popupsRef.current,
            elapsed,
            isAr,
            hoveredIdxRef.current,
          );
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, [isAr, palette]);

  if (!current) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 shadow-sm">
        <div>
          <div className="stage-subtext text-xs font-bold tabular-nums">
            {isAr ? `الجولة ${qIdx + 1} من ${questions.length}` : `Round ${qIdx + 1} of ${questions.length}`}
          </div>
          <h3 className="stage-text mt-1 text-xl font-extrabold">{current.prompt}</h3>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-slate-950 shadow-xs">
              <Flame className="h-3.5 w-3.5" />
              ×{combo}
            </span>
          )}
          <span className="rounded-lg bg-[#6657E8] px-3 py-1 text-white shadow-xs">
            {score} {isAr ? 'نقطة' : 'pts'}
          </span>
        </div>
      </div>

      <div className="stage-card overflow-hidden rounded-2xl border-2 p-1.5 shadow-md">
        <canvas
          ref={canvasRef}
          data-testid="balloon-canvas"
          onPointerMove={(e) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const pt = screenToLogical(canvas, e.clientX, e.clientY, logicalW, logicalH);
            const hit = hitTestBalloon(balloonsRef.current, pt.x, pt.y);
            hoveredIdxRef.current = hit ? hit.optionIndex : null;
            canvas.style.cursor = hit ? 'pointer' : 'default';
          }}
          onPointerLeave={() => {
            hoveredIdxRef.current = null;
          }}
          onClick={(e) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const pt = screenToLogical(canvas, e.clientX, e.clientY, logicalW, logicalH);
            const hit = hitTestBalloon(balloonsRef.current, pt.x, pt.y);
            if (hit) popOption(hit.optionIndex);
          }}
          className="aspect-[800/380] w-full touch-none rounded-xl"
        />
      </div>

      {/* Accessible quick-pop shortcuts (1–4) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {current.options.slice(0, 4).map((opt, idx) => (
          <button
            key={`${qIdx}_btn_${idx}`}
            type="button"
            disabled={locked}
            onClick={() => popOption(idx)}
            className="stage-card flex items-center gap-2 rounded-xl border px-3 py-2 text-start text-xs font-bold transition hover:border-[#6657E8] active:scale-[0.98] disabled:opacity-50"
          >
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-extrabold text-white"
              style={{ backgroundColor: ARCADE_ZONE_COLORS[idx % ARCADE_ZONE_COLORS.length] }}
            >
              {idx + 1}
            </span>
            <span className="stage-text truncate">{opt}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ================================================================
// 3. AIRPLANE (60 FPS Side-Scrolling Flight + Propeller + Cloud Banners)
// ================================================================

const AirplaneGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  stageTheme: StageThemeId;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, stageTheme, startTime, onComplete }) => {
  const logicalW = 800;
  const logicalH = 380;
  const palette = useMemo(() => getArcadeCanvasPalette(stageTheme), [stageTheme]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [locked, setLocked] = useState(false);

  const simRef = useRef<AirplaneSimState>(createAirplaneWave(questions[0]?.options ?? [], logicalW, logicalH));
  const steerRef = useRef<number>(0);
  const particlesRef = useRef(createParticlePool(140));
  const popupsRef = useRef(createFloatingPopupPool(16));
  const traumaRef = useRef<number>(0);
  const hitstopRef = useRef<number>(0);
  const roundStartRef = useRef<number>(Date.now());
  const attemptsRef = useRef<QuestionAttempt[]>([]);
  const advanceTimerRef = useRef<number>(0);
  const lockedRef = useRef<boolean>(false);

  const current = questions[qIdx];

  useEffect(() => {
    if (!current) return;
    simRef.current = createAirplaneWave(current.options, logicalW, logicalH);
    roundStartRef.current = Date.now();
    lockedRef.current = false;
    setLocked(false);
  }, [current, qIdx]);

  const triggerLaneBoost = useCallback(
    (laneIdx: number) => {
      if (!current || lockedRef.current) return;
      const targetCloud = simRef.current.clouds[laneIdx];
      if (!targetCloud) return;
      simRef.current.targetY = targetCloud.y;
      simRef.current.boostTimer = 0.65;
      playSound('whoosh', soundEnabled);
    },
    [current, soundEnabled],
  );

  useEffect(() => {
    const clearSteer = () => {
      steerRef.current = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        steerRef.current = -1;
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        steerRef.current = 1;
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (!lockedRef.current) {
          simRef.current.boostTimer = 0.65;
          playSound('whoosh', soundEnabled);
        }
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (current && idx < current.options.length) {
          triggerLaneBoost(idx);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'w', 'arrowdown', 's'].includes(k)) {
        steerRef.current = 0;
      }
    };
    const onVisibility = () => {
      if (document.hidden) clearSteer();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearSteer);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearSteer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [current, soundEnabled, triggerLaneBoost]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const elapsed = ts / 1000;

      traumaRef.current = Math.max(0, traumaRef.current - dt * 2.5);
      stepParticles(particlesRef.current, dt);
      stepFloatingPopups(popupsRef.current, dt);

      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - dt);
      } else if (!lockedRef.current && current) {
        const outcome = stepAirplaneSimulation(
          simRef.current,
          dt,
          elapsed,
          steerRef.current,
          logicalW,
          logicalH,
        );

        // Emit subtle engine exhaust puffs
        if (!reducedMotion && Math.random() < (simRef.current.boostTimer > 0 ? 0.65 : 0.22)) {
          spawnParticleBurst(
            particlesRef.current,
            simRef.current.planeX - 38,
            simRef.current.planeY + 2,
            1,
            simRef.current.boostTimer > 0 ? ['#FBBF24', '#F59E0B'] : ['#FFFFFF'],
            { speedMin: 15, speedMax: 45, gravity: -15, sizeMin: 2.5, sizeMax: 5, lifeMin: 0.2, lifeMax: 0.4 },
          );
        }

        if (outcome.collidedOptionIndex !== null) {
          lockedRef.current = true;
          setLocked(true);
          const chosenIdx = outcome.collidedOptionIndex;
          const isCorrect = chosenIdx === current.correctIndex;
          const nextCombo = isCorrect ? combo + 1 : 0;
          setCombo(nextCombo);

          const pts = isCorrect ? 100 + Math.min(nextCombo - 1, 5) * 15 : 0;
          if (isCorrect) {
            setScore((s) => s + pts);
            playSound(nextCombo >= 2 ? 'combo' : 'correct', soundEnabled, nextCombo);
          } else {
            traumaRef.current = 0.75;
            playSound('wrong', soundEnabled);
          }

          hitstopRef.current = reducedMotion ? 0 : 0.06;
          spawnParticleBurst(
            particlesRef.current,
            simRef.current.planeX + 26,
            simRef.current.planeY,
            22,
            isCorrect ? ['#23B99A', '#FBBF24', '#FFFFFF', '#6657E8'] : ['#FB7185', '#E11D48', '#FCA5A5'],
            { shape: isCorrect ? 'rect' : 'circle' },
          );
          spawnFloatingPopup(
            popupsRef.current,
            simRef.current.planeX + 28,
            Math.max(26, simRef.current.planeY - 18),
            isCorrect ? (nextCombo >= 2 ? `+${pts} ×${nextCombo}` : `+${pts}`) : '✗',
            isCorrect ? '#34D399' : '#FB7185',
          );

          const nextAttempts: QuestionAttempt[] = [
            ...attemptsRef.current,
            {
              itemId: current.id,
              prompt: current.prompt,
              selectedAnswer: current.options[chosenIdx] ?? '',
              expectedAnswer: current.options[current.correctIndex] ?? '',
              isCorrect,
              timeSpentMs: Math.max(700, Date.now() - roundStartRef.current),
            },
          ];
          attemptsRef.current = nextAttempts;

          advanceTimerRef.current = window.setTimeout(() => {
            if (qIdx + 1 >= questions.length) {
              onComplete(nextAttempts, Date.now() - startTime);
            } else {
              setQIdx((i) => i + 1);
            }
          }, 480);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = syncCanvasHiDpi(canvas, logicalW, logicalH);
        if (ctx) {
          const shakeMag = traumaRef.current * traumaRef.current * 8;
          const shakeOffset = {
            x: (Math.random() - 0.5) * 2 * shakeMag,
            y: (Math.random() - 0.5) * 2 * shakeMag,
          };
          drawAirplaneScene(
            ctx,
            logicalW,
            logicalH,
            palette,
            simRef.current,
            particlesRef.current,
            popupsRef.current,
            elapsed,
            isAr,
            shakeOffset,
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, [combo, current, isAr, onComplete, palette, qIdx, questions.length, soundEnabled, startTime]);

  if (!current) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 shadow-sm">
        <div>
          <div className="stage-subtext text-xs font-bold tabular-nums">
            {isAr ? `الرحلة ${qIdx + 1} من ${questions.length}` : `Flight ${qIdx + 1} of ${questions.length}`}
          </div>
          <h3 className="stage-text mt-1 text-xl font-extrabold">{current.prompt}</h3>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-slate-950 shadow-xs">
              <Flame className="h-3.5 w-3.5" />
              ×{combo}
            </span>
          )}
          <span className="rounded-lg bg-[#6657E8] px-3 py-1 text-white shadow-xs">
            {score} {isAr ? 'نقطة' : 'pts'}
          </span>
        </div>
      </div>

      <div className="stage-card overflow-hidden rounded-2xl border-2 p-1.5 shadow-md">
        <canvas
          ref={canvasRef}
          data-testid="airplane-canvas"
          onClick={(e) => {
            if (lockedRef.current) return;
            const canvas = canvasRef.current;
            if (!canvas) return;
            const pt = screenToLogical(canvas, e.clientX, e.clientY, logicalW, logicalH);
            // Snap gently toward nearest cloud or clicked Y and ignite boost!
            let bestCloud = simRef.current.clouds[0];
            let bestDist = Infinity;
            for (const c of simRef.current.clouds) {
              if (c.collected) continue;
              const d = Math.abs(pt.y - c.y);
              if (d < bestDist) {
                bestDist = d;
                bestCloud = c;
              }
            }
            simRef.current.targetY = bestDist < 54 && bestCloud ? bestCloud.y : pt.y;
            simRef.current.boostTimer = 0.65;
            playSound('whoosh', soundEnabled);
          }}
          className="aspect-[800/380] w-full cursor-pointer touch-none rounded-xl"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
          {current.options.slice(0, 4).map((opt, idx) => (
            <button
              key={`${qIdx}_lane_${idx}`}
              type="button"
              disabled={locked}
              onClick={() => triggerLaneBoost(idx)}
              className="stage-card flex items-center gap-2 rounded-xl border px-3 py-2 text-start text-xs font-bold transition hover:border-[#6657E8] active:scale-[0.98] disabled:opacity-50"
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-extrabold text-white"
                style={{ backgroundColor: ARCADE_ZONE_COLORS[idx % ARCADE_ZONE_COLORS.length] }}
              >
                {idx + 1}
              </span>
              <span className="stage-text truncate">{opt}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={locked}
          onClick={() => {
            if (lockedRef.current) return;
            simRef.current.boostTimer = 0.65;
            playSound('whoosh', soundEnabled);
          }}
          className="stage-primary-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold shadow-xs active:scale-95 disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5" />
          {isAr ? 'انطلاق (Space)' : 'Boost (Space)'}
        </button>
      </div>
    </div>
  );
};

// ================================================================
// 4. WHACK-A-MOLE (Spring-Animated Characters + Mallet FX + Fuse Bar)
// ================================================================

const WhackAMoleGame: React.FC<{
  questions: McqItem[];
  isAr: boolean;
  soundEnabled: boolean;
  startTime: number;
  onComplete: GameEngineProps['onComplete'];
}> = ({ questions, isAr, soundEnabled, startTime, onComplete }) => {
  const [qIdx, setQIdx] = useState(0);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [hitState, setHitState] = useState<{ idx: number; correct: boolean; pts: number } | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [waveTick, setWaveTick] = useState(0);
  const [slots, setSlots] = useState<Array<{ optIdx: number; label: string } | null>>(() => Array(9).fill(null));
  const roundStartRef = useRef<number>(Date.now());
  const current = questions[qIdx];

  useEffect(() => {
    if (!current) return;
    roundStartRef.current = Date.now();
    const populate = () => {
      const next: Array<{ optIdx: number; label: string } | null> = Array(9).fill(null);
      const chosenHoles = [0, 1, 2, 3, 4, 5, 6, 7, 8]
        .sort(() => Math.random() - 0.5)
        .slice(0, current.options.length);
      current.options.forEach((opt, i) => {
        next[chosenHoles[i]] = { optIdx: i, label: opt };
      });
      setSlots(next);
      setWaveTick((w) => w + 1);
    };
    populate();
    const timer = window.setInterval(populate, 2500);
    return () => window.clearInterval(timer);
  }, [current, qIdx]);

  if (!current) return null;

  const whack = (slot: { optIdx: number; label: string } | null, holeIdx: number) => {
    if (!slot || hitState !== null) return;
    const isCorrect = slot.optIdx === current.correctIndex;
    const nextCombo = isCorrect ? combo + 1 : 0;
    const pts = isCorrect ? 100 + Math.min(nextCombo - 1, 5) * 15 : 0;
    setCombo(nextCombo);
    if (isCorrect) setScore((s) => s + pts);
    setHitState({ idx: holeIdx, correct: isCorrect, pts });

    playSound('whack', soundEnabled);
    window.setTimeout(() => {
      playSound(isCorrect ? (nextCombo >= 2 ? 'combo' : 'correct') : 'wrong', soundEnabled, nextCombo);
    }, 55);

    const nextAttempts: QuestionAttempt[] = [
      ...attempts,
      {
        itemId: current.id,
        prompt: current.prompt,
        selectedAnswer: slot.label,
        expectedAnswer: current.options[current.correctIndex] ?? '',
        isCorrect,
        timeSpentMs: Math.max(600, Date.now() - roundStartRef.current),
      },
    ];
    setAttempts(nextAttempts);

    window.setTimeout(() => {
      setHitState(null);
      if (qIdx + 1 >= questions.length) {
        onComplete(nextAttempts, Date.now() - startTime);
      } else {
        setQIdx((i) => i + 1);
      }
    }, 420);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="stage-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 shadow-sm">
        <div>
          <div className="stage-subtext text-xs font-bold tabular-nums">
            {isAr ? `الجولة ${qIdx + 1} من ${questions.length}` : `Round ${qIdx + 1} of ${questions.length}`}
          </div>
          <h3 className="stage-text mt-1 text-xl font-extrabold">{current.prompt}</h3>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-slate-950 shadow-xs">
              <Flame className="h-3.5 w-3.5" />
              ×{combo}
            </span>
          )}
          <span className="rounded-lg bg-[#6657E8] px-3 py-1 text-white shadow-xs">
            {score} {isAr ? 'نقطة' : 'pts'}
          </span>
        </div>
      </div>

      {/* Wave shuffle fuse bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-black/15">
        <div
          key={`${qIdx}_${waveTick}`}
          className="animate-fuse-bar h-full rounded-full bg-[#23B99A]"
        />
      </div>

      <div className="stage-lawn-arena grid grid-cols-3 gap-4 rounded-2xl border-2 p-5 shadow-inner sm:gap-5 sm:p-6">
        {slots.map((slot, idx) => {
          const isStruck = hitState?.idx === idx;
          return (
            <div key={idx} className="relative flex min-h-[124px] flex-col items-center justify-end pb-2">
              {/* Floating score burst over struck hole */}
              {isStruck && (
                <div
                  className={`pointer-events-none absolute -top-2 z-20 flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-black text-white shadow-md animate-pop-up ${
                    hitState.correct ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                >
                  {hitState.correct ? (
                    <>
                      <Sparkles className="h-3 w-3" />+{hitState.pts}
                    </>
                  ) : (
                    '✗'
                  )}
                </div>
              )}

              {/* Layered earth burrow rim */}
              <div className="absolute bottom-0.5 h-8 w-5/6 rounded-[50%] border-2 border-[#5E3A1E] bg-[#3E2411] shadow-inner" />

              <button
                type="button"
                disabled={!slot || hitState !== null}
                onClick={() => whack(slot, idx)}
                className={`relative z-10 flex w-[92%] flex-col items-center justify-center rounded-t-[38px] rounded-b-2xl border-2 px-2.5 py-3 text-center text-sm font-extrabold transition-all duration-200 ${
                  slot
                    ? isStruck
                      ? hitState.correct
                        ? 'min-h-[92px] translate-y-2 scale-95 border-white bg-emerald-500 text-white shadow-lg'
                        : 'min-h-[92px] translate-y-2 scale-95 border-white bg-rose-500 text-white shadow-lg'
                      : 'min-h-[96px] -translate-y-2 border-amber-700 bg-gradient-to-b from-[#FFE6B3] to-[#F5C678] text-[#2E1D12] shadow-md hover:-translate-y-3 active:translate-y-1'
                    : 'min-h-[24px] translate-y-2 border-transparent bg-transparent text-transparent'
                }`}
              >
                {slot ? (
                  <>
                    {/* Cute explorer mole eyes & helmet badge */}
                    <span
                      aria-hidden="true"
                      className="mb-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black text-white shadow-xs"
                      style={{ backgroundColor: ARCADE_ZONE_COLORS[slot.optIdx % ARCADE_ZONE_COLORS.length] }}
                    >
                      <span className="h-2 w-2 rounded-full border border-slate-900 bg-white" />
                      {slot.optIdx + 1}
                      <span className="h-2 w-2 rounded-full border border-slate-900 bg-white" />
                    </span>
                    <span className="line-clamp-2 leading-tight">{slot.label}</span>
                  </>
                ) : (
                  '•'
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
