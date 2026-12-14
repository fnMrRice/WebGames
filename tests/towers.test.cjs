const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Towers })', { Math });
const TW = env.Towers;

test('Towers countVisible and unique-solution generation across all difficulties', () => {
  assert.equal(TW.countVisible([1, 2, 3, 4]), 4);
  assert.equal(TW.countVisible([4, 3, 2, 1]), 1);
  assert.equal(TW.countVisible([2, 4, 1, 3]), 2);

  const seeds = ['SKY01', 'HIGH42', 'TOWER9'];
  for (const diff of TW.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = TW.generate(diff, seed);
      const p2 = TW.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = TW.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      const check = TW.countSolutions(p1.size, p1.top, p1.bottom, p1.left, p1.right, p1.givens, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Towers notes, undo, hint solving, and save/restore work cleanly', () => {
  const game = new TW.Game('easy', 'DEMO12');
  const emptyIdx = game.values.findIndex(v => v === 0);
  assert.ok(emptyIdx >= 0);

  assert.equal(game.toggleNote(emptyIdx, 1), true);
  assert.equal(game.notes[emptyIdx], 1 << 1);

  const wrongVal = game.puzzle.solution[emptyIdx] === 1 ? 2 : 1;
  assert.equal(game.setValue(emptyIdx, wrongVal), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, emptyIdx);
  assert.equal(h1.fix, true);

  const restored = TW.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.values[emptyIdx], wrongVal);
  assert.equal(TW.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', values: [1], notes: [0] }), null);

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
