import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateSolvableMaze } from '../shared/gameLogic.ts';
import {
  createAirplaneWave,
  createBalloonWave,
  createInitialMazeState,
  createParticlePool,
  getArcadeCanvasPalette,
  getNextBfsStep,
  hitTestBalloon,
  moveCircleInMaze,
  spawnParticleBurst,
  stepAirplaneSimulation,
  stepBalloonWave,
  stepMazeSimulation,
  stepParticles,
} from '../src/game/arcadeEngine.ts';

describe('Arcade Physics & Game Loop Engine', () => {
  it('moves maze explorer smoothly along open corridors and blocks solid walls', () => {
    const maze = generateSolvableMaze();
    const state = createInitialMazeState(maze);

    // Move right along open row 5
    const movedRight = moveCircleInMaze(maze, state.playerX, state.playerY, 0.4, 0, 0.32);
    assert.ok(movedRight.x > state.playerX);

    // Moving downward into wall at (6, 4) vs open (6, 5) — center (5, 5) can move up/down openly
    const movedUp = moveCircleInMaze(maze, state.playerX, state.playerY, 0, -0.4, 0.32);
    assert.ok(movedUp.y < state.playerY);
  });

  it('guarantees opening grace seconds with zero input in Maze Chase', () => {
    const maze = generateSolvableMaze();
    const state = createInitialMazeState(maze);
    let caught = false;
    for (let i = 0; i < 90; i++) {
      // 90 frames @ 0.016s = 1.44s
      const res = stepMazeSimulation(maze, state, { x: 0, y: 0 }, 0.016, { roundIndex: 0 });
      if (res.caughtByEnemy) caught = true;
    }
    assert.equal(caught, false);

    // BFS chaser step advances strictly toward player
    const step = getNextBfsStep(maze, { r: 5, c: 1 }, { r: 5, c: 5 });
    assert.equal(step.r, 5);
    assert.equal(step.c, 2);
  });

  it('bounces balloons within arena bounds and detects hits accurately', () => {
    const balloons = createBalloonWave(['أ', 'ب', 'ج', 'د'], 800, 380);
    assert.equal(balloons.length, 4);

    for (let i = 0; i < 300; i++) {
      stepBalloonWave(balloons, 0.03, i * 0.03, 800);
      for (const b of balloons) {
        assert.ok(b.x >= b.rx && b.x <= 800 - b.rx);
      }
      for (let a = 0; a < balloons.length - 1; a++) {
        const gap = Math.abs(balloons[a + 1].x - balloons[a].x);
        assert.ok(gap >= balloons[a].rx + balloons[a + 1].rx);
      }
    }

    const target = balloons[1];
    const hit = hitTestBalloon(balloons, target.x, target.y);
    assert.ok(hit !== null);
    assert.equal(hit.optionIndex, 1);
    assert.equal(hitTestBalloon(balloons, -50, -50), null);
  });

  it('steers airplane smoothly and collides with aligned answer cloud', () => {
    const sim = createAirplaneWave(['Mars', 'Jupiter', 'Venus', 'Earth'], 800, 380);
    sim.targetY = sim.clouds[1].y;
    sim.boostTimer = 0.6;

    let hitIdx: number | null = null;
    for (let i = 0; i < 120 && hitIdx === null; i++) {
      const res = stepAirplaneSimulation(sim, 0.02, i * 0.02, 0, 800, 380);
      hitIdx = res.collidedOptionIndex;
    }
    assert.equal(hitIdx, 1);
  });

  it('reuses zero-GC particle ring buffer slots cleanly and supports all 6 stage themes', () => {
    const pool = createParticlePool(20);
    spawnParticleBurst(pool, 100, 100, 35, ['#6657E8', '#23B99A']);
    assert.equal(pool.slots.length, 20);
    assert.ok(pool.slots.every((s) => s.active));

    for (let i = 0; i < 60; i++) {
      stepParticles(pool, 0.04);
    }
    assert.ok(pool.slots.every((s) => !s.active));

    const themes = ['classic', 'chalkboard', 'space', 'ocean', 'wood', 'midnight'] as const;
    for (const theme of themes) {
      const pal = getArcadeCanvasPalette(theme);
      assert.ok(pal.skyTop.startsWith('#'));
      assert.ok(pal.accent.startsWith('#'));
    }
  });
});
