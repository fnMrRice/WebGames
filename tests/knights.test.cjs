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
