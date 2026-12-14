const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Calcudoku })', { Math });
const C = env.Calcudoku;

test('Calcudoku generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['MATH01', 'CAGE42', 'SUM99'];
  for (const diff of C.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = C.generate(diff, seed);
      const p2 = C.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = C.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      const check = C.countSolutions(p1.size, p1.cages, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Calcudoku notes, undo, hints, and save/restore work cleanly', () => {
  const game = new C.Game('easy', 'DEMO88');
  assert.equal(game.toggleNote(0, 2), true);
  assert.equal(game.notes[0], 1 << 2);

  const wrongVal = game.puzzle.solution[0] === 1 ? 2 : 1;
  assert.equal(game.setValue(0, wrongVal), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, 0);
  assert.equal(h1.fix, true);

  const restored = C.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.values[0], wrongVal);
  assert.equal(C.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', values: [], notes: [] }), null);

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
