const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Bridges })', { Math });
const B = env.Bridges;

test('Bridges generates deterministic, connected, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['ISLE01', 'ARCH42', 'SPAN99'];
  for (const diff of B.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = B.generate(diff, seed);
      const p2 = B.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = B.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.connected, true);
      assert.equal(st.errorCount, 0);

      const check = B.countSolutions(p1.islands, p1.edges, p1.crosses, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Bridges prevents crossing bridges, supports undo/hints, and round-trips saves', () => {
  const game = new B.Game('medium', 'BRG77');

  // If there is a crossing pair, placing one must block the other
  const crossEdge = game.puzzle.edges.find(e => game.puzzle.crosses[e.id].length > 0);
  if (crossEdge) {
    const otherId = game.puzzle.crosses[crossEdge.id][0];
    assert.equal(game.setBridge(crossEdge.id, 1), 'ok');
    assert.equal(game.setBridge(otherId, 1), 'blocked');
    assert.equal(game.undo(), true);
  }

  // Place a wrong/excess bridge and verify hint corrects it first
  const zeroEdge = game.puzzle.solution.findIndex(v => v === 0);
  if (zeroEdge >= 0) {
    assert.equal(game.setBridge(zeroEdge, 1), 'ok');
    const h1 = game.hint();
    assert.ok(h1);
    assert.equal(h1.edgeId, zeroEdge);
    assert.equal(h1.target, 0);
  }

  const restored = B.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(B.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', bridges: [5] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 300) {
    const h = restored.hint();
    assert.ok(h);
    assert.equal(restored.setBridge(h.edgeId, h.target), 'ok');
  }
  assert.equal(restored.won, true);

  restored.reset();
  assert.equal(restored.won, false);
  assert.equal(restored.started, false);
});
