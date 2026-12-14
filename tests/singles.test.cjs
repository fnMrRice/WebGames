const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Singles })', { Math });
const S = env.Singles;

test('Singles generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['ONE01', 'SOLO42', 'HITO9'];
  for (const diff of S.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = S.generate(diff, seed);
      const p2 = S.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = S.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      const check = S.countSolutions(p1.size, p1.numbers, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Singles hints fix wrong shade then solve, and save/restore round-trips cleanly', () => {
  const game = new S.Game('easy', 'DEMO17');
  const keepIdx = game.puzzle.solution.findIndex(b => !b);
  assert.ok(keepIdx >= 0);
  assert.equal(game.toggleShade(keepIdx), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, keepIdx);
  assert.equal(h1.action, 'keep');

  const restored = S.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[keepIdx], 1);
  assert.equal(S.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 150) {
    const h = restored.hint();
    assert.ok(h);
    restored.setMark(h.index, h.action === 'shade' ? 1 : 0);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
