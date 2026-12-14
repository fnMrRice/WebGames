const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Palisade = Palisade; this.PuzzleCore = PuzzleCore;', env);
const { Palisade } = env;

test('Palisade: generates unique solvable puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Palisade.generate(diff, 'PAL42');
    const sol = Palisade.countSolutions(p.width, p.height, p.regionSize, p.clues, 2, 30000);
    assert.equal(sol.count, 1, `Expected unique solution for ${diff}`);
    assert.equal(sol.truncated, false, `Solver should not truncate for ${diff}`);

    const v = Palisade.validate(p, p.solutionWalls);
    assert.equal(v.solved, true, `Solution must validate for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('Palisade: deterministic with same seed and gives valid hints', () => {
  const a = Palisade.generate('easy', 'WALL9');
  const b = Palisade.generate('easy', 'WALL9');
  assert.deepEqual(Array.from(a.clues), Array.from(b.clues));
  assert.deepEqual(Array.from(a.solutionWalls), Array.from(b.solutionWalls));

  const empty = new Array(a.solutionWalls.length).fill(0);
  const h = Palisade.getHint(a, empty);
  assert.ok(h);
  assert.equal(h.wall, true);
  assert.equal(a.solutionWalls[h.edge], 1);
});
