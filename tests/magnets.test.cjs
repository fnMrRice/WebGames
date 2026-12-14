const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Magnets })', { Math });
const MG = env.Magnets;

test('Magnets generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['MAG01', 'POLE42', 'FLUX9'];
  for (const diff of MG.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = MG.generate(diff, seed);
      const p2 = MG.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = MG.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve magnets`);
      assert.equal(st.errorCount, 0);

      const check = MG.countSolutions(p1.width, p1.height, p1.slots, p1.rowPos, p1.rowNeg, p1.colPos, p1.colNeg, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Magnets cycling, hints, undo, and save/restore work cleanly', () => {
  const game = new MG.Game('easy', 'DEMO47');
  assert.equal(game.cycleSlot(0), true);
  assert.equal(game.marks[0], 1);

  const restored = MG.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[0], 1);
  assert.equal(MG.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 80) {
    const h = restored.hint();
    assert.ok(h);
    restored.setSlot(h.slotId, h.target);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
