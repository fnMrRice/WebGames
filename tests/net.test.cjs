const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Net })', { Math });
const N = env.Net;

test('Net generates deterministic, loop-free spanning trees across all difficulties', () => {
  const seeds = ['LAN01', 'HUB42', 'NET99'];
  for (const diff of N.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = N.generate(diff, seed);
      const p2 = N.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = N.evaluate(p1, p1.solutionMasks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must power all nodes without loops`);
      assert.equal(st.hasLoop, false);
    }
  }
});

test('Net rotation, hints, undo, and save/restore work cleanly', () => {
  const game = new N.Game('easy', 'DEMO15');
  assert.equal(game.rotate(0, 1), true);
  assert.equal(game.canUndo, true);

  const restored = N.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.deepEqual(restored.masks, game.masks);
  assert.equal(N.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', masks: [0] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.rotate(h.index, 1);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
