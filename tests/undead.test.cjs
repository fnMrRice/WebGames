const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Undead = Undead; this.PuzzleCore = PuzzleCore;', env);
const { Undead } = env;

test('Undead: generates unique solvable puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Undead.generate(diff, 'UND42');
    const sol = Undead.countSolutions(
      p.width, p.height, p.mirrors, p.top, p.right, p.bottom, p.left, p.totals, 2, 30000,
    );
    assert.equal(sol.count, 1, `Expected unique solution for ${diff}`);
    assert.equal(sol.truncated, false, `Solver should not truncate for ${diff}`);

    const v = Undead.validate(p, p.solution);
    assert.equal(v.solved, true, `Solution must validate for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('Undead: deterministic with same seed and gives valid hints', () => {
  const a = Undead.generate('easy', 'MIRR9');
  const b = Undead.generate('easy', 'MIRR9');
  assert.deepEqual(Array.from(a.mirrors), Array.from(b.mirrors));
  assert.deepEqual(Array.from(a.solution), Array.from(b.solution));

  const empty = new Array(a.width * a.height).fill(0);
  const h = Undead.getHint(a, empty);
  assert.ok(h);
  assert.equal(h.value, a.solution[h.index]);
});
