import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveJoinTarget } from '../shared/joinCode.ts';
import { DEMO_ACTIVITIES, DEMO_ASSIGNMENTS, DEMO_CLASSROOMS } from '../src/data/seedData.ts';

test('Student Join Code Resolution', async (t) => {
  await t.test('rejects empty code with bilingual error message', () => {
    const res = resolveJoinTarget('   ', DEMO_CLASSROOMS, DEMO_ASSIGNMENTS, DEMO_ACTIVITIES);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.ok(res.errorAr.length > 0);
      assert.ok(res.errorEn.length > 0);
    }
  });

  await t.test('resolves classroom inviteCode case-insensitively to active assignment and activity', () => {
    const res = resolveJoinTarget(' bio7b4 ', DEMO_CLASSROOMS, DEMO_ASSIGNMENTS, DEMO_ACTIVITIES);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.classroom?.id, 'cls_bio_7a');
      assert.equal(res.assignment?.id, 'asg_1');
      assert.equal(res.activity.id, 'demo_photosynthesis_quiz');
    }
  });

  await t.test('resolves assignment accessCode when configured', () => {
    const customAssignments = [
      {
        ...DEMO_ASSIGNMENTS[0],
        id: 'asg_custom',
        accessCode: 'RAQEN99',
      },
    ];
    const res = resolveJoinTarget('raqen99', DEMO_CLASSROOMS, customAssignments, DEMO_ACTIVITIES);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.assignment?.id, 'asg_custom');
      assert.equal(res.activity.id, 'demo_photosynthesis_quiz');
    }
  });

  await t.test('returns helpful error for unknown join code', () => {
    const res = resolveJoinTarget('UNKNOWN123', DEMO_CLASSROOMS, DEMO_ASSIGNMENTS, DEMO_ACTIVITIES);
    assert.equal(res.ok, false);
  });
});
