const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.CrossSums = CrossSums; this.PuzzleCore = PuzzleCore;', env);
const { CrossSums } = env;

test('CrossSums: generates unique solvable Kakuro puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = CrossSums.generate(diff, 'KAK42');
    const sol = CrossSums.countSolutions(p.width, p.height, p.solid, p.runs, 2, 25000);
    assert.equal(sol.count, 1, `Expected unique solution for ${diff}`);
    assert.equal(sol.truncated, false, `Solver should not truncate for ${diff}`);

    const v = CrossSums.validate(p, p.solution);
    assert.equal(v.solved, true, `Solution must validate for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('CrossSums: deterministic with same seed and gives valid hints', () => {
  const a = CrossSums.generate('easy', 'SUM7');
  const b = CrossSums.generate('easy', 'SUM7');
  assert.deepEqual(Array.from(a.solution), Array.from(b.solution));

  const empty = new Array(a.width * a.height).fill(0);
  const h = CrossSums.getHint(a, empty);
  assert.ok(h);
  assert.equal(h.value, a.solution[h.index]);
  assert.equal(h.fix, false);
});
