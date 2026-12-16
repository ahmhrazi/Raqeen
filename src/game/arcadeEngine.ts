import type { MazeMap } from '../../shared/gameLogic.ts';
import type { StageThemeId } from '../../shared/types.ts';

export interface ArcadeCanvasPalette {
  skyTop: string;
  skyBottom: string;
  cloudFill: string;
  cloudBorder: string;
  cloudText: string;
  mazeFloorA: string;
  mazeFloorB: string;
  mazeWallTop: string;
  mazeWallSide: string;
  mazeWallBorder: string;
  accent: string;
  stars: boolean;
  bubbles: boolean;
}

export function getArcadeCanvasPalette(theme: StageThemeId = 'classic'): ArcadeCanvasPalette {
  switch (theme) {
    case 'chalkboard':
      return {
        skyTop: '#143F2D',
        skyBottom: '#1F5C41',
        cloudFill: '#FFFBEB',
        cloudBorder: '#FACC15',
        cloudText: '#1E293B',
        mazeFloorA: '#164531',
        mazeFloorB: '#1A4E37',
        mazeWallTop: '#8B5A2B',
        mazeWallSide: '#5E3B19',
        mazeWallBorder: '#D97706',
        accent: '#FACC15',
        stars: false,
        bubbles: false,
      };
    case 'space':
      return {
        skyTop: '#090D22',
        skyBottom: '#181E4F',
        cloudFill: '#1E265A',
        cloudBorder: '#38BDF8',
        cloudText: '#F8FAFC',
        mazeFloorA: '#0E1433',
        mazeFloorB: '#131A40',
        mazeWallTop: '#312E81',
        mazeWallSide: '#1E1B4B',
        mazeWallBorder: '#818CF8',
        accent: '#38BDF8',
        stars: true,
        bubbles: false,
      };
    case 'ocean':
      return {
        skyTop: '#0A4D68',
        skyBottom: '#063B50',
        cloudFill: '#ECFEFF',
        cloudBorder: '#2DD4BF',
        cloudText: '#083344',
        mazeFloorA: '#084860',
        mazeFloorB: '#0B536E',
        mazeWallTop: '#0F766E',
        mazeWallSide: '#115E59',
        mazeWallBorder: '#5EEAD4',
        accent: '#2DD4BF',
        stars: false,
        bubbles: true,
      };
    case 'wood':
      return {
        skyTop: '#FEF3C7',
        skyBottom: '#FDE68A',
        cloudFill: '#FFFDF7',
        cloudBorder: '#B45309',
        cloudText: '#2E1D12',
        mazeFloorA: '#FAF3E4',
        mazeFloorB: '#F3E6CE',
        mazeWallTop: '#9A6635',
        mazeWallSide: '#6E451F',
        mazeWallBorder: '#78350F',
        accent: '#B45309',
        stars: false,
        bubbles: false,
      };
    case 'midnight':
      return {
        skyTop: '#10131C',
        skyBottom: '#1C2842',
        cloudFill: '#1F293D',
        cloudBorder: '#38BDF8',
        cloudText: '#F8FAFC',
        mazeFloorA: '#151B2B',
        mazeFloorB: '#1A2236',
        mazeWallTop: '#334155',
        mazeWallSide: '#1E293B',
        mazeWallBorder: '#475569',
        accent: '#38BDF8',
        stars: true,
        bubbles: false,
      };
    case 'classic':
    default:
      return {
        skyTop: '#DBEAFE',
        skyBottom: '#EFF6FF',
        cloudFill: '#FFFFFF',
        cloudBorder: '#6657E8',
        cloudText: '#222B52',
        mazeFloorA: '#F8FAFC',
        mazeFloorB: '#F1F5F9',
        mazeWallTop: '#222B52',
        mazeWallSide: '#141B38',
        mazeWallBorder: '#475569',
        accent: '#6657E8',
        stars: false,
        bubbles: false,
      };
  }
}

export const ARCADE_ZONE_COLORS = ['#6657E8', '#23B99A', '#F59E0B', '#EC4899'];

// ================================================================
// Zero-GC Pooled Particle Ring Buffer & Floating Text Popups
// ================================================================

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'rect' | 'ring';
}

export interface ParticlePool {
  slots: ParticleSlot[];
  cursor: number;
}

export function createParticlePool(capacity = 140): ParticlePool {
  const slots: ParticleSlot[] = Array.from({ length: capacity }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    color: '#6657E8',
    alpha: 1,
    life: 0,
    maxLife: 0.5,
    gravity: 280,
    shape: 'circle',
  }));
  return { slots, cursor: 0 };
}

export function spawnParticleBurst(
  pool: ParticlePool,
  x: number,
  y: number,
  count: number,
  colors: string[],
  opts?: {
    speedMin?: number;
    speedMax?: number;
    gravity?: number;
    sizeMin?: number;
    sizeMax?: number;
    lifeMin?: number;
    lifeMax?: number;
    shape?: 'circle' | 'rect' | 'ring';
  },
): void {
  const speedMin = opts?.speedMin ?? 80;
  const speedMax = opts?.speedMax ?? 260;
  const gravity = opts?.gravity ?? 320;
  const sizeMin = opts?.sizeMin ?? 3;
  const sizeMax = opts?.sizeMax ?? 7;
  const lifeMin = opts?.lifeMin ?? 0.35;
  const lifeMax = opts?.lifeMax ?? 0.72;
  const shape = opts?.shape ?? 'circle';

  for (let i = 0; i < count; i++) {
    const slot = pool.slots[pool.cursor];
    pool.cursor = (pool.cursor + 1) % pool.slots.length;
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed - 40;
    slot.size = sizeMin + Math.random() * (sizeMax - sizeMin);
    slot.color = colors[i % colors.length] ?? '#6657E8';
    slot.life = 0;
    slot.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    slot.alpha = 1;
    slot.gravity = gravity;
    slot.shape = shape;
  }
}

export function stepParticles(pool: ParticlePool, dt: number): void {
  for (let i = 0; i < pool.slots.length; i++) {
    const p = pool.slots[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.alpha = Math.max(0, 1 - p.life / p.maxLife);
  }
}

export interface FloatingPopupSlot {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingPopupPool {
  slots: FloatingPopupSlot[];
  cursor: number;
}

export function createFloatingPopupPool(capacity = 16): FloatingPopupPool {
  const slots: FloatingPopupSlot[] = Array.from({ length: capacity }, () => ({
    active: false,
    x: 0,
    y: 0,
    vy: -65,
    text: '',
    color: '#209B76',
    life: 0,
    maxLife: 0.85,
  }));
  return { slots, cursor: 0 };
}

export function spawnFloatingPopup(
  pool: FloatingPopupPool,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  const slot = pool.slots[pool.cursor];
  pool.cursor = (pool.cursor + 1) % pool.slots.length;
  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.vy = -58;
  slot.text = text;
  slot.color = color;
  slot.life = 0;
  slot.maxLife = 0.85;
}

export function stepFloatingPopups(pool: FloatingPopupPool, dt: number): void {
  for (let i = 0; i < pool.slots.length; i++) {
    const f = pool.slots[i];
    if (!f.active) continue;
    f.life += dt;
    if (f.life >= f.maxLife) {
      f.active = false;
      continue;
    }
    f.y += f.vy * dt;
  }
}

// ================================================================
// Continuous Maze Chase Physics & BFS Chaser AI
// ================================================================

export interface ContinuousMazeState {
  playerX: number;
  playerY: number;
  playerAngle: number;
  walkPhase: number;
  enemyX: number;
  enemyY: number;
  enemy2X: number;
  enemy2Y: number;
  invulnTimer: number;
  hitstopTimer: number;
  trauma: number;
}

export function createInitialMazeState(maze: MazeMap): ContinuousMazeState {
  return {
    playerX: maze.playerStart.c + 0.5,
    playerY: maze.playerStart.r + 0.5,
    playerAngle: 0,
    walkPhase: 0,
    enemyX: maze.enemyStart.c + 0.5,
    enemyY: maze.enemyStart.r + 0.5,
    enemy2X: maze.cols - 1.5,
    enemy2Y: 5.5,
    invulnTimer: 0.9,
    hitstopTimer: 0,
    trauma: 0,
  };
}

export function isCircleClearInMaze(maze: MazeMap, x: number, y: number, radius: number): boolean {
  const minC = Math.floor(x - radius);
  const maxC = Math.floor(x + radius);
  const minR = Math.floor(y - radius);
  const maxR = Math.floor(y + radius);

  if (x - radius < 0 || x + radius > maze.cols || y - radius < 0 || y + radius > maze.rows) {
    return false;
  }

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (r < 0 || r >= maze.rows || c < 0 || c >= maze.cols) return false;
      if (maze.grid[r][c] === 1) {
        const closestX = Math.max(c, Math.min(x, c + 1));
        const closestY = Math.max(r, Math.min(y, r + 1));
        const dx = x - closestX;
        const dy = y - closestY;
        if (dx * dx + dy * dy < radius * radius) {
          return false;
        }
      }
    }
  }
  return true;
}

export function moveCircleInMaze(
  maze: MazeMap,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
): { x: number; y: number; movedDist: number } {
  let nextX = x;
  let nextY = y;

  if (dx !== 0 && isCircleClearInMaze(maze, nextX + dx, nextY, radius)) {
    nextX += dx;
  }
  if (dy !== 0 && isCircleClearInMaze(maze, nextX, nextY + dy, radius)) {
    nextY += dy;
  }

  // Soft corner nudge so players glide smoothly around 90-degree tile edges
  if (dx !== 0 && nextX === x) {
    const rowCenter = Math.floor(nextY) + 0.5;
    const nudge = Math.sign(rowCenter - nextY) * Math.min(Math.abs(dx), Math.abs(rowCenter - nextY));
    if (nudge !== 0 && isCircleClearInMaze(maze, nextX, nextY + nudge, radius)) {
      nextY += nudge;
      if (isCircleClearInMaze(maze, nextX + dx * 0.5, nextY, radius)) {
        nextX += dx * 0.5;
      }
    }
  }
  if (dy !== 0 && nextY === y) {
    const colCenter = Math.floor(nextX) + 0.5;
    const nudge = Math.sign(colCenter - nextX) * Math.min(Math.abs(dy), Math.abs(colCenter - nextX));
    if (nudge !== 0 && isCircleClearInMaze(maze, nextX + nudge, nextY, radius)) {
      nextX += nudge;
      if (isCircleClearInMaze(maze, nextX, nextY + dy * 0.5, radius)) {
        nextY += dy * 0.5;
      }
    }
  }

  const movedDist = Math.hypot(nextX - x, nextY - y);
  return { x: nextX, y: nextY, movedDist };
}

export function getNextBfsStep(
  maze: MazeMap,
  from: { r: number; c: number },
  target: { r: number; c: number },
): { r: number; c: number } {
  if (from.r === target.r && from.c === target.c) return from;
  const visited = Array.from({ length: maze.rows }, () => Array(maze.cols).fill(false));
  const parent = Array.from({ length: maze.rows }, () =>
    Array<{ r: number; c: number } | null>(maze.cols).fill(null),
  );
  const queue: Array<{ r: number; c: number }> = [from];
  visited[from.r][from.c] = true;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.r === target.r && cur.c === target.c) {
      found = true;
      break;
    }
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (
        nr >= 0 &&
        nr < maze.rows &&
        nc >= 0 &&
        nc < maze.cols &&
        !visited[nr][nc] &&
        maze.grid[nr][nc] === 0
      ) {
        visited[nr][nc] = true;
        parent[nr][nc] = cur;
        queue.push({ r: nr, c: nc });
      }
    }
  }

  if (!found) return from;
  let step = target;
  while (parent[step.r][step.c]) {
    const prev = parent[step.r][step.c]!;
    if (prev.r === from.r && prev.c === from.c) {
      return step;
    }
    step = prev;
  }
  return from;
}

export function stepMazeSimulation(
  maze: MazeMap,
  state: ContinuousMazeState,
  inputVec: { x: number; y: number },
  dt: number,
  options?: { chaserSpeed?: number; roundIndex?: number },
): { hitZoneIndex: number | null; caughtByEnemy: boolean } {
  const clampedDt = Math.min(dt, 0.05);
  state.trauma = Math.max(0, state.trauma - clampedDt * 2.5);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - clampedDt);
    return { hitZoneIndex: null, caughtByEnemy: false };
  }

  if (state.invulnTimer > 0) {
    state.invulnTimer = Math.max(0, state.invulnTimer - clampedDt);
  }

  // Player continuous movement
  const mag = Math.hypot(inputVec.x, inputVec.y);
  if (mag > 0.01) {
    const nx = inputVec.x / mag;
    const ny = inputVec.y / mag;
    const playerSpeed = 5.1;
    const moved = moveCircleInMaze(
      maze,
      state.playerX,
      state.playerY,
      nx * playerSpeed * clampedDt,
      ny * playerSpeed * clampedDt,
      0.32,
    );
    state.playerX = moved.x;
    state.playerY = moved.y;
    state.walkPhase += moved.movedDist * 8;
    state.playerAngle = Math.atan2(ny, nx);
  }

  // Primary chaser follows BFS corridor center
  const chaserSpeed = options?.chaserSpeed ?? 2.15 + Math.min(0.6, (options?.roundIndex ?? 0) * 0.12);
  const eTile = {
    r: Math.max(0, Math.min(maze.rows - 1, Math.floor(state.enemyY))),
    c: Math.max(0, Math.min(maze.cols - 1, Math.floor(state.enemyX))),
  };
  const pTile = {
    r: Math.max(0, Math.min(maze.rows - 1, Math.floor(state.playerY))),
    c: Math.max(0, Math.min(maze.cols - 1, Math.floor(state.playerX))),
  };
  const nextStep = getNextBfsStep(maze, eTile, pTile);
  const targetX = nextStep.c + 0.5;
  const targetY = nextStep.r + 0.5;
  const edx = targetX - state.enemyX;
  const edy = targetY - state.enemyY;
  const edist = Math.hypot(edx, edy);
  if (edist > 0.001) {
    const stepLen = Math.min(edist, chaserSpeed * clampedDt);
    state.enemyX += (edx / edist) * stepLen;
    state.enemyY += (edy / edist) * stepLen;
  }

  // Secondary sentinel patrols vertical corridor on right column (active from round >= 1)
  if ((options?.roundIndex ?? 0) >= 1) {
    const sentinelSpeed = 1.9;
    const patrolTargetY = Math.sin(performance.now() * 0.0014) > 0 ? 1.5 : 9.5;
    const sdy = patrolTargetY - state.enemy2Y;
    if (Math.abs(sdy) > 0.05) {
      const moved2 = moveCircleInMaze(
        maze,
        state.enemy2X,
        state.enemy2Y,
        0,
        Math.sign(sdy) * sentinelSpeed * clampedDt,
        0.3,
      );
      state.enemy2Y = moved2.y;
    }
  }

  // Check zone portal entry
  for (const zone of maze.zones) {
    const zx = zone.c + 0.5;
    const zy = zone.r + 0.5;
    if (Math.hypot(state.playerX - zx, state.playerY - zy) < 0.44) {
      return { hitZoneIndex: zone.optionIndex, caughtByEnemy: false };
    }
  }

  // Check chaser collision if not invulnerable
  if (state.invulnTimer <= 0) {
    const dist1 = Math.hypot(state.playerX - state.enemyX, state.playerY - state.enemyY);
    const dist2 =
      (options?.roundIndex ?? 0) >= 1
        ? Math.hypot(state.playerX - state.enemy2X, state.playerY - state.enemy2Y)
        : 99;
    if (dist1 < 0.54 || dist2 < 0.54) {
      return { hitZoneIndex: null, caughtByEnemy: true };
    }
  }

  return { hitZoneIndex: null, caughtByEnemy: false };
}

// ================================================================
// Balloon Pop 60 FPS Wave Physics & Hit-Testing
// ================================================================

export interface BalloonEntity {
  optionIndex: number;
  label: string;
  color: string;
  x: number;
  y: number;
  baseY: number;
  minX: number;
  maxX: number;
  vx: number;
  rx: number;
  ry: number;
  phase: number;
  popped: boolean;
  scale: number;
}

export function createBalloonWave(
  options: string[],
  width = 800,
  height = 380,
): BalloonEntity[] {
  const count = Math.max(1, Math.min(4, options.length));
  const padX = 16;
  const usableW = width - padX * 2;
  const laneWidth = usableW / count;
  return options.slice(0, 4).map((label, idx) => {
    const rx = count <= 2 ? 72 : 64;
    const ry = count <= 2 ? 80 : 72;
    const laneLeft = padX + laneWidth * idx + rx + 4;
    const laneRight = padX + laneWidth * (idx + 1) - rx - 4;
    const center = padX + laneWidth * (idx + 0.5);
    const baseY = height * (0.42 + (idx % 2 === 0 ? -0.05 : 0.05));
    return {
      optionIndex: idx,
      label,
      color: ARCADE_ZONE_COLORS[idx % ARCADE_ZONE_COLORS.length],
      x: center,
      y: baseY,
      baseY,
      minX: Math.min(center, laneLeft),
      maxX: Math.max(center, laneRight),
      vx: (idx % 2 === 0 ? 1 : -1) * (20 + idx * 4),
      rx,
      ry,
      phase: idx * 1.45,
      popped: false,
      scale: 0.2,
    };
  });
}

export function stepBalloonWave(
  balloons: BalloonEntity[],
  dt: number,
  elapsed: number,
  _width = 800,
): void {
  const clampedDt = Math.min(dt, 0.05);
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    if (b.popped) continue;
    b.scale = Math.min(1, b.scale + clampedDt * 5.5);
    b.x += b.vx * clampedDt;
    if (b.x <= b.minX) {
      b.x = b.minX;
      b.vx = Math.abs(b.vx);
    } else if (b.x >= b.maxX) {
      b.x = b.maxX;
      b.vx = -Math.abs(b.vx);
    }
    b.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * 20;
  }
}

export function hitTestBalloon(
  balloons: BalloonEntity[],
  px: number,
  py: number,
): BalloonEntity | null {
  for (let i = balloons.length - 1; i >= 0; i--) {
    const b = balloons[i];
    if (b.popped) continue;
    const nx = (px - b.x) / (b.rx * 1.06);
    const ny = (py - b.y) / (b.ry * 1.06);
    if (nx * nx + ny * ny <= 1) {
      return b;
    }
  }
  return null;
}

// ================================================================
// Airplane 60 FPS Flight Dynamics & Cloud Banner Collisions
// ================================================================

export interface SkyCloudOption {
  optionIndex: number;
  label: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
  collected: boolean;
}

export interface AirplaneSimState {
  planeX: number;
  planeY: number;
  targetY: number;
  vy: number;
  tilt: number;
  propPhase: number;
  boostTimer: number;
  scrollX: number;
  clouds: SkyCloudOption[];
}

export function createAirplaneWave(
  options: string[],
  width = 800,
  height = 380,
): AirplaneSimState {
  const count = Math.max(1, Math.min(4, options.length));
  const topPad = 48;
  const bottomPad = 46;
  const span = height - topPad - bottomPad;
  const step = count > 1 ? span / (count - 1) : 0;

  const clouds: SkyCloudOption[] = options.slice(0, 4).map((label, idx) => ({
    optionIndex: idx,
    label,
    color: ARCADE_ZONE_COLORS[idx % ARCADE_ZONE_COLORS.length],
    x: width - 175 + (idx % 2) * 32,
    y: count === 1 ? height / 2 : topPad + idx * step,
    width: 245,
    height: 62,
    bobPhase: idx * 1.2,
    collected: false,
  }));

  return {
    planeX: 112,
    planeY: clouds[0]?.y ?? height / 2,
    targetY: clouds[0]?.y ?? height / 2,
    vy: 0,
    tilt: 0,
    propPhase: 0,
    boostTimer: 0,
    scrollX: 0,
    clouds,
  };
}

export function stepAirplaneSimulation(
  state: AirplaneSimState,
  dt: number,
  elapsed: number,
  steerDir: number,
  width = 800,
  height = 380,
): { collidedOptionIndex: number | null } {
  const clampedDt = Math.min(dt, 0.05);
  state.propPhase += clampedDt * 28;
  state.scrollX += (state.boostTimer > 0 ? 340 : 140) * clampedDt;

  if (steerDir !== 0) {
    state.targetY = Math.max(42, Math.min(height - 42, state.targetY + steerDir * 290 * clampedDt));
  }

  const prevY = state.planeY;
  const lerpFactor = Math.min(1, clampedDt * 12);
  state.planeY += (state.targetY - state.planeY) * lerpFactor;
  state.vy = (state.planeY - prevY) / Math.max(0.001, clampedDt);
  const desiredTilt = Math.max(-0.32, Math.min(0.32, state.vy * 0.0014));
  state.tilt += (desiredTilt - state.tilt) * Math.min(1, clampedDt * 14);

  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - clampedDt);
    state.planeX = Math.min(width - 210, state.planeX + 520 * clampedDt);
  } else {
    state.planeX += (112 - state.planeX) * Math.min(1, clampedDt * 5);
  }

  // Gentle cloud approach drift; wraps smoothly forward so learners never auto-lose while reading
  const driftSpeed = state.boostTimer > 0 ? 110 : 46;
  for (let i = 0; i < state.clouds.length; i++) {
    const c = state.clouds[i];
    if (c.collected) continue;
    c.x -= driftSpeed * clampedDt;
    if (c.x < -c.width * 0.45) {
      c.x = width + 90;
    }

    const renderedY = c.y + Math.sin(elapsed * 2 + c.bobPhase) * 6;
    const hitX = Math.abs(state.planeX + 26 - c.x) < c.width * 0.48 + 26;
    const hitY = Math.abs(state.planeY - renderedY) < c.height * 0.5 + 16;
    if (hitX && hitY) {
      c.collected = true;
      return { collidedOptionIndex: c.optionIndex };
    }
  }

  return { collidedOptionIndex: null };
}
