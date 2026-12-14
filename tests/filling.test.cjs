const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Filling = Filling; this.PuzzleCore = PuzzleCore;', env);
const { Filling } = env;

test('Filling: generates unique solvable puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Filling.generate(diff, 'FIL42');
    const sol = Filling.countSolutions(p.width, p.height, p.givens, p.maxDigit, 2, 30000);
    assert.equal(sol.count, 1, `Expected unique solution for ${diff}`);
    assert.equal(sol.truncated, false, `Solver should not truncate for ${diff}`);

    const v = Filling.validate(p, p.solution);
    assert.equal(v.solved, true, `Solution must validate for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('Filling: deterministic with same seed and gives valid hints', () => {
  const a = Filling.generate('easy', 'POLY9');
  const b = Filling.generate('easy', 'POLY9');
  assert.deepEqual(Array.from(a.givens), Array.from(b.givens));
  assert.deepEqual(Array.from(a.solution), Array.from(b.solution));

  const h = Filling.getHint(a, a.givens);
  if (h) {
    assert.equal(h.value, a.solution[h.index]);
    assert.equal(h.fix, false);
  }
});

test('Filling: detects oversized region error', () => {
  const p = Filling.generate('easy', 'ERR1');
  const bad = p.solution.slice();
  // Put two adjacent 1s
  bad[0] = 1;
  bad[1] = 1;
  const v = Filling.validate(p, bad);
  assert.equal(v.solved, false);
  assert.ok(v.badCells.includes(0) && v.badCells.includes(1));
});
