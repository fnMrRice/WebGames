const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Rectangles })', { Math });
const R = env.Rectangles;

test('Rectangles generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['BOX01', 'RECT42', 'AREA99'];
  for (const diff of R.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = R.generate(diff, seed);
      const p2 = R.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = R.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must cover grid with valid rectangles`);
      assert.equal(st.errorCount, 0);

      const check = R.countSolutions(p1.width, p1.height, p1.clues, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Rectangles add/remove/overlap replacement, hints, undo, and save/restore work cleanly', () => {
  const game = new R.Game('easy', 'DEMO44');
  assert.equal(game.addRect({ r1: 0, c1: 0, r2: 0, c2: 1 }), true);
  assert.equal(game.rects.length, 1);

  // Overlapping rect replaces previous
  assert.equal(game.addRect({ r1: 0, c1: 1, r2: 1, c2: 1 }), true);
  assert.equal(game.rects.length, 1);

  const restored = R.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.rects.length, 1);
  assert.equal(R.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', rects: [{ r1: -1, c1: 0, r2: 0, c2: 0 }] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 100) {
    const h = restored.hint();
    assert.ok(h);
    restored.addRect(h.rect);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
