const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Dominosa })', { Math });
const D = env.Dominosa;

test('Dominosa generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['DOM01', 'PAIR42', 'TILE9'];
  for (const diff of D.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = D.generate(diff, seed);
      const p2 = D.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const partner = new Array(p1.width * p1.height).fill(-1);
      for (const pr of p1.solution) { partner[pr.a] = pr.b; partner[pr.b] = pr.a; }
      const st = D.evaluate(p1, partner);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      const check = D.countSolutions(p1.maxNum, p1.width, p1.height, p1.grid, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Dominosa pairing, hints, undo, and save/restore work cleanly', () => {
  const game = new D.Game('easy', 'DEMO29');
  assert.equal(game.togglePair(0, 1), true);
  assert.equal(game.partner[0], 1);

  const restored = D.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.partner[0], 1);
  assert.equal(D.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', partner: [99], barriers: [] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 120) {
    const h = restored.hint();
    assert.ok(h);
    restored.togglePair(h.a, h.b);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
