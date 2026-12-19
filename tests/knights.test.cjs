const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Knights = Knights; this.knightsText = knightsText; this.PuzzleCore = PuzzleCore;', env);
const { Knights, knightsText } = env;

test('Knights: generates uniquely solvable truth-teller puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Knights.generate(diff, 'KN42');
    const sols = Knights.findSolutions(p.count, p.statements);
    assert.equal(sols.length, 1, `Expected unique solution for ${diff}`);
    assert.equal(sols[0], p.solutionMask);

    const guesses = Array.from({ length: p.count }, (_, i) => ((p.solutionMask >>> i) & 1) ? 1 : 2);
    const v = Knights.validate(p, guesses);
    assert.equal(v.solved, true);
    assert.equal(v.conflictCount, 0);
  }
});

test('Knights: deterministic and renders all statements in all 4 locales', () => {
  const a = Knights.generate('medium', 'ISLE9');
  const b = Knights.generate('medium', 'ISLE9');
  assert.equal(a.solutionMask, b.solutionMask);

  for (const loc of ['en', 'zh-CN', 'zh-TW', 'ja']) {
    const tx = knightsText[loc];
    for (const st of a.statements) {
      const s = Knights.formatStatement(st, tx);
      assert.ok(s.length > 3 && !s.includes('{'), `Unreplaced placeholder in ${loc}: ${s}`);
    }
  }
});

test('Knights: every rejection is a Knight lying or a Knave telling the truth', () => {
  const p = Knights.generate('hard', 'KN42');
  const guesses = Array(p.count).fill(0);
  guesses[0] = p.solutionMask & 1 ? 2 : 1;
  const hint = Knights.getHint({ ...p, solutionMask: ~p.solutionMask }, guesses);
  assert.ok(hint.correcting);
  assert.equal(hint.index, 0);
  assert.notEqual(hint.role, guesses[0]);
  let worlds = Array.from({ length: 1 << p.count }, (_, w) => w)
    .filter(w => (w & 1 ? 1 : 2) === guesses[0]);
  assert.equal(hint.initial, worlds.length);
  for (const step of hint.steps) {
    const rejected = worlds.filter(w => !Knights.isSpeakerConsistent(p.count, step.statement, w));
    assert.equal(step.knightLies, rejected.filter(w => w & (1 << step.statement.speaker)).length);
    assert.equal(step.knaveTruth, rejected.length - step.knightLies);
    worlds = worlds.filter(w => !rejected.includes(w));
    assert.equal(step.remaining, worlds.length);
  }
  assert.equal(worlds.length, 0);
  for (const tx of Object.values(knightsText)) {
    const text = Knights.formatHint(hint, tx);
    assert.ok(!text.includes('{'));
    for (const step of hint.steps) assert.ok(text.includes(Knights.formatStatement(step.statement, tx)));
  }
  assert.equal(Knights.getHint({ ...p, statements: [] }, guesses), null);
});

test('Knights: the deterministic fallback has exactly one solution', () => {
  const shuffle = env.PuzzleCore.shuffle;
  try {
    env.PuzzleCore.shuffle = () => []; // exhaust the random construction attempts
    for (const diff of ['easy', 'medium', 'hard']) {
      const p = Knights.generate(diff, 'FALLBACK');
      assert.deepEqual(Array.from(Knights.findSolutions(p.count, p.statements)), [p.solutionMask]);
    }
  } finally {
    env.PuzzleCore.shuffle = shuffle;
  }
});
