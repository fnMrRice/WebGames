const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Unequal })', { Math });
const U = env.Unequal;

test('Unequal generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['LESS01', 'MORE42', 'SIGN99'];
  for (const diff of U.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = U.generate(diff, seed);
      const p2 = U.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = U.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must satisfy all inequalities`);
      assert.equal(st.errorCount, 0);

      const check = U.countSolutions(p1.size, p1.givens, p1.hSigns, p1.vSigns, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Unequal interactive editing, hints, undo, and save/restore work cleanly', () => {
  const game = new U.Game('easy', 'DEMO33');
  const emptyIdx = game.values.findIndex(v => v === 0);
  assert.ok(emptyIdx >= 0);

  const wrongVal = game.puzzle.solution[emptyIdx] === 1 ? 2 : 1;
  assert.equal(game.setValue(emptyIdx, wrongVal), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, emptyIdx);
  assert.equal(h1.fix, true);

  const restored = U.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.values[emptyIdx], wrongVal);
  assert.equal(U.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', values: [0], notes: [0] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 100) {
    const h = restored.hint();
    assert.ok(h);
    restored.setValue(h.index, h.value);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
