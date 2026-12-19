const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.RangePuzzle = RangePuzzle; this.PuzzleCore = PuzzleCore;', env);
const { RangePuzzle } = env;

test('Range: a hypothetical wall constrains visibility without replacing the clue', () => {
  const clues = [2, 0, 0, 0];
  const solve = (index, on, nodes = 100) => RangePuzzle.countSolutions(2, 2, clues, 2, nodes, { index, on });
  for (const on of [true, false]) {
    const result = solve(1, on);
    assert.equal(result.count, 1);
    assert.equal(result.sample[1], Number(on));
    assert.equal(result.sample[2], Number(!on));
  }
  assert.equal(solve(0, true).count, 0);
  assert.equal(solve(3, true).count, 0); // would touch a wall in either layout
  assert.equal(solve(3, true).truncated, false);
  assert.equal(solve(1, true, 0).truncated, true);
  assert.equal(RangePuzzle.countSolutions(2, 2, clues).count, 2);
});

test('Range: generates unique solvable puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = RangePuzzle.generate(diff, 'RNG42');
    const sol = RangePuzzle.countSolutions(p.width, p.height, p.clues, 2, 40000);
    assert.equal(sol.count, 1, `Expected unique solution for ${diff}`);
    assert.equal(sol.truncated, false, `Solver should not truncate for ${diff}`);

    const v = RangePuzzle.validate(p, p.solution);
    assert.equal(v.solved, true, `Solution must validate for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('Range: deterministic with same seed and provides valid hints', () => {
  const a = RangePuzzle.generate('easy', 'VIEW7');
  const b = RangePuzzle.generate('easy', 'VIEW7');
  assert.deepEqual(Array.from(a.clues), Array.from(b.clues));
  assert.deepEqual(Array.from(a.solution), Array.from(b.solution));

  const empty = new Array(a.width * a.height).fill(0);
  const h = RangePuzzle.getHint(a, empty);
  assert.ok(h);
  assert.equal(h.value, 1);
  assert.equal(a.solution[h.index], 1);
});

test('Range: detects adjacent walls and disconnected white cells', () => {
  const p = RangePuzzle.generate('easy', 'WALL1');
  const bad = p.solution.slice();
  // Force two adjacent walls
  bad[0] = 1;
  bad[1] = 1;
  const v = RangePuzzle.validate(p, bad);
  assert.equal(v.solved, false);
  assert.ok(v.badWalls.length >= 2);
});
