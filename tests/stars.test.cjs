const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Stars })', { Math });
const ST = env.Stars;

test('Stars generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['STAR01', 'NOVA42', 'CROWN9'];
  for (const diff of ST.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = ST.generate(diff, seed);
      const p2 = ST.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = ST.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      const check = ST.countSolutions(p1.size, p1.regions, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Stars hints fix errors then solve, and save/restore round-trips cleanly', () => {
  const game = new ST.Game('easy', 'DEMO81');
  const wrongIdx = game.puzzle.solution.findIndex(b => !b);
  assert.ok(wrongIdx >= 0);
  assert.equal(game.toggleStar(wrongIdx), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, wrongIdx);
  assert.equal(h1.action, 'remove');

  const restored = ST.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[wrongIdx], 1);
  assert.equal(ST.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 50) {
    const h = restored.hint();
    assert.ok(h);
    restored.setMark(h.index, h.action === 'place' ? 1 : 0);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
