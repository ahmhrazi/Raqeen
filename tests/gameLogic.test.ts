import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSubmissionMetrics,
  computeAnalyticsSummary,
  evaluateMathExpression,
  generateCrosswordLayout,
  generateSolvableMaze,
  generateWordSearchGrid,
  isMazeReachable,
  seededShuffle,
} from '../shared/gameLogic.ts';
import { TEMPLATE_REGISTRY } from '../shared/templates.ts';
import {
  createEmptyContent,
  getCompatibleTemplates,
  resolveContentForTemplate,
} from '../shared/transformer.ts';

describe('Template Registry & Content Transformer', () => {
  it('registers all 31 functional templates with EN/AR localization', () => {
    assert.equal(TEMPLATE_REGISTRY.length, 31);
    for (const tpl of TEMPLATE_REGISTRY) {
      assert.equal(tpl.isImplemented, true);
      assert.ok(tpl.nameEn.length > 0);
      assert.ok(tpl.nameAr.length > 0);
    }
  });

  it('transforms MCQ content cleanly into compatible pairs, words, cloze, and speaking formats', () => {
    const content = createEmptyContent('mcq');
    content.questions = [
      {
        id: 'q1',
        prompt: 'Capital of Egypt?',
        options: ['Cairo', 'Alexandria', 'Luxor', 'Aswan'],
        correctIndex: 0,
        explanation: 'Cairo is the capital.',
      },
      {
        id: 'q2',
        prompt: 'Largest planet in our solar system?',
        options: ['Jupiter', 'Mars', 'Venus', 'Earth'],
        correctIndex: 0,
      },
    ];

    const compatible = getCompatibleTemplates(content);
    assert.ok(compatible.some((t) => t.id === 'flashcards'));
    assert.ok(compatible.some((t) => t.id === 'word_search'));
    assert.ok(compatible.some((t) => t.id === 'speaking_cards'));

    const pairsResolved = resolveContentForTemplate(content, 'flashcards');
    assert.equal(pairsResolved.pairs.length, 2);
    assert.equal(pairsResolved.pairs[0].match, 'Cairo');

    const wordsResolved = resolveContentForTemplate(content, 'anagram');
    assert.equal(wordsResolved.wordItems.length, 2);
    assert.equal(wordsResolved.wordItems[1].word, 'Jupiter');

    const clozeResolved = resolveContentForTemplate(content, 'complete_sentence');
    assert.equal(clozeResolved.clozeItems.length, 2);
  });
});

describe('Deterministic Generators & Safe Math Evaluator', () => {
  it('produces deterministic shuffles for the same seed', () => {
    const base = [1, 2, 3, 4, 5, 6];
    assert.deepEqual(seededShuffle(base, 99), seededShuffle(base, 99));
  });

  it('places English and Arabic words accurately on Word Search grid', () => {
    const enGrid = generateWordSearchGrid(
      [
        { id: '1', word: 'ORBIT', clue: 'Path' },
        { id: '2', word: 'GALAXY', clue: 'Stars' },
      ],
      'en',
      12,
    );
    assert.equal(enGrid.placements.length, 2);
    for (const p of enGrid.placements) {
      const reconstructed = p.cells.map(({ r, c }) => enGrid.grid[r][c]).join('');
      assert.equal(reconstructed, p.normalized);
    }

    const arGrid = generateWordSearchGrid(
      [
        { id: '1', word: 'شمس', clue: 'نجم' },
        { id: '2', word: 'قمر', clue: 'تابع' },
      ],
      'ar',
      15,
    );
    assert.equal(arGrid.placements.length, 2);
    for (const p of arGrid.placements) {
      const reconstructed = p.cells.map(({ r, c }) => arGrid.grid[r][c]).join('');
      assert.equal(reconstructed, p.normalized);
    }
  });

  it('builds a valid Crossword layout matching solution grid cells', () => {
    const layout = generateCrosswordLayout([
      { id: '1', word: 'CHLOROPLAST', clue: 'Organelle' },
      { id: '2', word: 'STOMATA', clue: 'Pores' },
      { id: '3', word: 'XYLEM', clue: 'Water' },
    ]);
    assert.ok(layout.entries.length >= 2);
    for (const entry of layout.entries) {
      const dr = entry.direction === 'down' ? 1 : 0;
      const dc = entry.direction === 'across' ? 1 : 0;
      const letters = Array.from(entry.normalized)
        .map((_, idx) => layout.solutionGrid[entry.row + dr * idx][entry.col + dc * idx])
        .join('');
      assert.equal(letters, entry.normalized);
    }
  });

  it('evaluates valid arithmetic expressions and rejects invalid or dangerous input', () => {
    assert.deepEqual(evaluateMathExpression('(3 + 5) * 3'), { ok: true, value: 24 });
    assert.deepEqual(evaluateMathExpression('4*5 - 10/2'), { ok: true, value: 15 });
    assert.deepEqual(evaluateMathExpression('2^5'), { ok: true, value: 32 });
    assert.equal(evaluateMathExpression('10/0').ok, false);
    assert.equal(evaluateMathExpression('process.exit(1)').ok, false);
    assert.equal(evaluateMathExpression('(3+4').ok, false);
  });

  it('generates a solvable maze with all 4 answer zones reachable via BFS', () => {
    const maze = generateSolvableMaze();
    assert.equal(maze.zones.length, 4);
    for (const zone of maze.zones) {
      assert.equal(isMazeReachable(maze, zone), true);
    }
  });
});

describe('Scoring & Analytics Aggregation', () => {
  it('computes streak-aware score, accuracy, and common mistakes accurately', () => {
    const metrics = calculateSubmissionMetrics(
      [
        { itemId: '1', prompt: 'Q1', selectedAnswer: 'A', expectedAnswer: 'A', isCorrect: true, timeSpentMs: 1000 },
        { itemId: '2', prompt: 'Q2', selectedAnswer: 'B', expectedAnswer: 'B', isCorrect: true, timeSpentMs: 1200 },
        { itemId: '3', prompt: 'Q3', selectedAnswer: 'D', expectedAnswer: 'C', isCorrect: false, timeSpentMs: 1500 },
      ],
      100,
    );
    assert.equal(metrics.score, 210);
    assert.equal(metrics.maxScore, 300);
    assert.equal(metrics.accuracy, 67);

    const summary = computeAnalyticsSummary([
      {
        id: 's1',
        userId: 'u1',
        studentName: 'Nadia',
        activityId: 'a1',
        activityTitle: 'Bio',
        templateId: 'quiz',
        score: metrics.score,
        maxScore: metrics.maxScore,
        accuracy: metrics.accuracy,
        durationMs: 3700,
        status: 'completed',
        attempts: [
          { itemId: '3', prompt: 'Q3', selectedAnswer: 'D', expectedAnswer: 'C', isCorrect: false, timeSpentMs: 1500 },
        ],
        createdAt: new Date().toISOString(),
      },
    ]);
    assert.equal(summary.totalPlays, 1);
    assert.equal(summary.avgAccuracy, 67);
    assert.equal(summary.commonMistakes[0]?.expectedAnswer, 'C');
  });
});
