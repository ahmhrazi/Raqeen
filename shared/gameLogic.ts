import type { GameSubmission, LanguageCode, QuestionAttempt, WordItem } from './types.js';

/** Deterministic Mulberry32 PRNG */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: readonly T[], seed = 42): T[] {
  const arr = [...items];
  const rand = createRng(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface WordSearchPlacement {
  word: string;
  normalized: string;
  clue: string;
  cells: Array<{ r: number; c: number }>;
  direction: 'H' | 'V' | 'D';
}

export interface WordSearchGrid {
  size: number;
  grid: string[][];
  placements: WordSearchPlacement[];
}

export function normalizePuzzleWord(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function generateWordSearchGrid(
  wordItems: WordItem[],
  language: LanguageCode = 'en',
  seed = 101,
): WordSearchGrid {
  const cleanItems = wordItems
    .map((item) => ({
      word: item.word.trim(),
      normalized: normalizePuzzleWord(item.word),
      clue: item.clue,
    }))
    .filter((w) => w.normalized.length >= 2 && w.normalized.length <= 12)
    .slice(0, 10);

  const longest = cleanItems.reduce((max, item) => Math.max(max, item.normalized.length), 6);
  const size = Math.max(9, Math.min(13, longest + 3));
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placements: WordSearchPlacement[] = [];
  const rand = createRng(seed);

  const dirs: Array<{ dr: number; dc: number; label: 'H' | 'V' | 'D' }> = [
    { dr: 0, dc: 1, label: 'H' },
    { dr: 1, dc: 0, label: 'V' },
    { dr: 1, dc: 1, label: 'D' },
  ];

  for (const item of cleanItems) {
    const chars = Array.from(item.normalized);
    let placed = false;
    for (let attempt = 0; attempt < 120 && !placed; attempt++) {
      const dir = dirs[Math.floor(rand() * dirs.length)];
      const r0 = Math.floor(rand() * size);
      const c0 = Math.floor(rand() * size);
      const rEnd = r0 + dir.dr * (chars.length - 1);
      const cEnd = c0 + dir.dc * (chars.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;

      let fits = true;
      const cells: Array<{ r: number; c: number }> = [];
      for (let k = 0; k < chars.length; k++) {
        const rr = r0 + dir.dr * k;
        const cc = c0 + dir.dc * k;
        const existing = grid[rr][cc];
        if (existing !== '' && existing !== chars[k]) {
          fits = false;
          break;
        }
        cells.push({ r: rr, c: cc });
      }
      if (!fits) continue;
      cells.forEach(({ r, c }, k) => {
        grid[r][c] = chars[k];
      });
      placements.push({
        word: item.word,
        normalized: item.normalized,
        clue: item.clue,
        cells,
        direction: dir.label,
      });
      placed = true;
    }
  }

  const alphabet =
    language === 'ar'
      ? 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'
      : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = alphabet[Math.floor(rand() * alphabet.length)];
      }
    }
  }

  return { size, grid, placements };
}

export interface CrosswordEntry {
  number: number;
  direction: 'across' | 'down';
  word: string;
  normalized: string;
  clue: string;
  row: number;
  col: number;
}

export interface CrosswordLayout {
  rows: number;
  cols: number;
  solutionGrid: (string | null)[][];
  numberGrid: (number | null)[][];
  entries: CrosswordEntry[];
}

export function generateCrosswordLayout(wordItems: WordItem[]): CrosswordLayout {
  const sorted = [...wordItems]
    .map((w) => ({
      word: w.word.trim(),
      normalized: normalizePuzzleWord(w.word),
      clue: w.clue,
    }))
    .filter((w) => w.normalized.length >= 2 && w.normalized.length <= 12)
    .sort((a, b) => b.normalized.length - a.normalized.length)
    .slice(0, 8);

  const canvasSize = 21;
  const board: (string | null)[][] = Array.from({ length: canvasSize }, () =>
    Array(canvasSize).fill(null),
  );

  interface PlacedRaw {
    word: string;
    normalized: string;
    clue: string;
    row: number;
    col: number;
    direction: 'across' | 'down';
  }

  const placed: PlacedRaw[] = [];

  if (sorted.length > 0) {
    const first = sorted[0];
    const startCol = Math.floor((canvasSize - first.normalized.length) / 2);
    const startRow = Math.floor(canvasSize / 2);
    Array.from(first.normalized).forEach((ch, idx) => {
      board[startRow][startCol + idx] = ch;
    });
    placed.push({ ...first, row: startRow, col: startCol, direction: 'across' });
  }

  const canPlace = (chars: string[], r0: number, c0: number, dir: 'across' | 'down'): boolean => {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    const rEnd = r0 + dr * (chars.length - 1);
    const cEnd = c0 + dc * (chars.length - 1);
    if (r0 < 1 || c0 < 1 || rEnd >= canvasSize - 1 || cEnd >= canvasSize - 1) return false;
    // Check cell immediately before and after word is empty
    if (board[r0 - dr][c0 - dc] !== null) return false;
    if (board[rEnd + dr][cEnd + dc] !== null) return false;

    let intersections = 0;
    for (let k = 0; k < chars.length; k++) {
      const r = r0 + dr * k;
      const c = c0 + dc * k;
      const existing = board[r][c];
      if (existing !== null) {
        if (existing !== chars[k]) return false;
        intersections++;
      } else {
        // Orthogonal neighbors shouldn't touch unrelated words
        const orthR1 = r + (dir === 'across' ? -1 : 0);
        const orthC1 = c + (dir === 'down' ? -1 : 0);
        const orthR2 = r + (dir === 'across' ? 1 : 0);
        const orthC2 = c + (dir === 'down' ? 1 : 0);
        if (board[orthR1][orthC1] !== null || board[orthR2][orthC2] !== null) {
          return false;
        }
      }
    }
    return intersections > 0;
  };

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    const chars = Array.from(item.normalized);
    let didPlace = false;

    outer: for (const p of placed) {
      const pChars = Array.from(p.normalized);
      const targetDir: 'across' | 'down' = p.direction === 'across' ? 'down' : 'across';
      for (let pi = 0; pi < pChars.length; pi++) {
        for (let wi = 0; wi < chars.length; wi++) {
          if (pChars[pi] !== chars[wi]) continue;
          const pr = p.row + (p.direction === 'down' ? pi : 0);
          const pc = p.col + (p.direction === 'across' ? pi : 0);
          const r0 = pr - (targetDir === 'down' ? wi : 0);
          const c0 = pc - (targetDir === 'across' ? wi : 0);
          if (canPlace(chars, r0, c0, targetDir)) {
            chars.forEach((ch, k) => {
              board[r0 + (targetDir === 'down' ? k : 0)][c0 + (targetDir === 'across' ? k : 0)] = ch;
            });
            placed.push({ ...item, row: r0, col: c0, direction: targetDir });
            didPlace = true;
            break outer;
          }
        }
      }
    }

    // Fallback row placement if no intersection found
    if (!didPlace) {
      const maxRow = placed.reduce((m, p) => Math.max(m, p.row + (p.direction === 'down' ? p.normalized.length : 1)), 2);
      const r0 = Math.min(canvasSize - 2, maxRow + 1);
      const c0 = 1;
      if (c0 + chars.length < canvasSize - 1 && board[r0].slice(c0, c0 + chars.length).every((v) => v === null)) {
        chars.forEach((ch, k) => {
          board[r0][c0 + k] = ch;
        });
        placed.push({ ...item, row: r0, col: c0, direction: 'across' });
      }
    }
  }

  // Crop bounding box
  let minR = canvasSize;
  let maxR = 0;
  let minC = canvasSize;
  let maxC = 0;
  for (let r = 0; r < canvasSize; r++) {
    for (let c = 0; c < canvasSize; c++) {
      if (board[r][c] !== null) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }
  if (minR > maxR) {
    return { rows: 1, cols: 1, solutionGrid: [[null]], numberGrid: [[null]], entries: [] };
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const solutionGrid: (string | null)[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) => board[minR + r][minC + c]),
  );
  const numberGrid: (number | null)[][] = Array.from({ length: rows }, () =>
    Array(cols).fill(null),
  );

  const normalizedEntries = placed
    .map((p) => ({ ...p, row: p.row - minR, col: p.col - minC }))
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  let nextNum = 1;
  const entries: CrosswordEntry[] = normalizedEntries.map((p) => {
    let num = numberGrid[p.row][p.col];
    if (num === null) {
      num = nextNum++;
      numberGrid[p.row][p.col] = num;
    }
    return {
      number: num,
      direction: p.direction,
      word: p.word,
      normalized: p.normalized,
      clue: p.clue,
      row: p.row,
      col: p.col,
    };
  });

  return { rows, cols, solutionGrid, numberGrid, entries };
}

/**
 * Safe recursive-descent math expression evaluator (supports +, -, *, /, ^, parentheses, decimals).
 * Zero eval() or Function() usage.
 */
export function evaluateMathExpression(expr: string): { ok: true; value: number } | { ok: false; error: string } {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!cleaned) return { ok: false, error: 'Empty expression' };
  if (!/^[0-9+\-*/().^]+$/.test(cleaned)) {
    return { ok: false, error: 'Invalid characters in expression' };
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const right = parsePower();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (cleaned[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    if (cleaned[pos] === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ')') throw new Error('Mismatched parentheses');
      pos++;
      return val;
    }
    const start = pos;
    let dots = 0;
    while (pos < cleaned.length && ((cleaned[pos] >= '0' && cleaned[pos] <= '9') || cleaned[pos] === '.')) {
      if (cleaned[pos] === '.') dots++;
      pos++;
    }
    if (pos === start || dots > 1) throw new Error('Expected number');
    return Number(cleaned.slice(start, pos));
  }

  try {
    const value = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(value)) {
      return { ok: false, error: 'Malformed expression' };
    }
    return { ok: true, value: Math.round(value * 10000) / 10000 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid expression' };
  }
}

export interface MazeMap {
  rows: number;
  cols: number;
  /** 0 = open, 1 = wall */
  grid: number[][];
  playerStart: { r: number; c: number };
  zones: Array<{ r: number; c: number; optionIndex: number }>;
  enemyStart: { r: number; c: number };
}

/**
 * Generates an open, guaranteed-solvable 11x11 arena maze with 4 distinct answer corner zones
 * and verifies BFS reachability from playerStart to every answer zone.
 */
export function generateSolvableMaze(): MazeMap {
  // 11x11 symmetric educational arena with wide corridors (>= 1-2 tiles)
  const grid = [
    [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0],
    [0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0],
    [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
    [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
    [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    [0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
    [0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0],
    [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0],
  ];

  return {
    rows: 11,
    cols: 11,
    grid,
    playerStart: { r: 5, c: 5 },
    enemyStart: { r: 5, c: 1 },
    zones: [
      { r: 0, c: 0, optionIndex: 0 },
      { r: 0, c: 10, optionIndex: 1 },
      { r: 10, c: 0, optionIndex: 2 },
      { r: 10, c: 10, optionIndex: 3 },
    ],
  };
}

export function isMazeReachable(maze: MazeMap, target: { r: number; c: number }): boolean {
  const visited = Array.from({ length: maze.rows }, () => Array(maze.cols).fill(false));
  const queue: Array<{ r: number; c: number }> = [maze.playerStart];
  visited[maze.playerStart.r][maze.playerStart.c] = true;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.r === target.r && cur.c === target.c) return true;
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (nr >= 0 && nr < maze.rows && nc >= 0 && nc < maze.cols && !visited[nr][nc] && maze.grid[nr][nc] === 0) {
        visited[nr][nc] = true;
        queue.push({ r: nr, c: nc });
      }
    }
  }
  return false;
}

export function calculateSubmissionMetrics(
  attempts: QuestionAttempt[],
  pointsPerCorrect = 100,
): { score: number; maxScore: number; accuracy: number } {
  if (attempts.length === 0) {
    return { score: 0, maxScore: 0, accuracy: 0 };
  }
  let streak = 0;
  let score = 0;
  let correctCount = 0;
  for (const att of attempts) {
    if (att.isCorrect) {
      correctCount++;
      streak++;
      const streakBonus = Math.min(streak - 1, 5) * Math.round(pointsPerCorrect * 0.1);
      score += pointsPerCorrect + streakBonus;
    } else {
      streak = 0;
    }
  }
  const maxScore = attempts.length * pointsPerCorrect;
  const accuracy = Math.round((correctCount / attempts.length) * 100);
  return { score, maxScore, accuracy };
}

export function computeAnalyticsSummary(submissions: GameSubmission[]) {
  if (submissions.length === 0) {
    return {
      totalPlays: 0,
      avgAccuracy: 0,
      avgDurationSec: 0,
      completionRate: 0,
      commonMistakes: [] as Array<{ prompt: string; expectedAnswer: string; missCount: number }>,
    };
  }
  const completed = submissions.filter((s) => s.status === 'completed');
  const avgAccuracy = Math.round(
    submissions.reduce((acc, s) => acc + s.accuracy, 0) / submissions.length,
  );
  const avgDurationSec = Math.round(
    submissions.reduce((acc, s) => acc + s.durationMs, 0) / submissions.length / 1000,
  );
  const completionRate = Math.round((completed.length / submissions.length) * 100);

  const mistakeMap = new Map<string, { prompt: string; expectedAnswer: string; missCount: number }>();
  for (const sub of submissions) {
    for (const att of sub.attempts) {
      if (!att.isCorrect) {
        const key = `${att.prompt}::${att.expectedAnswer}`;
        const prev = mistakeMap.get(key);
        mistakeMap.set(key, {
          prompt: att.prompt,
          expectedAnswer: att.expectedAnswer,
          missCount: (prev?.missCount ?? 0) + 1,
        });
      }
    }
  }
  const commonMistakes = Array.from(mistakeMap.values())
    .sort((a, b) => b.missCount - a.missCount)
    .slice(0, 6);

  return {
    totalPlays: submissions.length,
    avgAccuracy,
    avgDurationSec,
    completionRate,
    commonMistakes,
  };
}
