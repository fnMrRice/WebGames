const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Galaxies })', { Math });
const G = env.Galaxies;

test('Galaxies generates deterministic, symmetric, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['COS01', 'STAR42', 'ORB99'];
  for (const diff of G.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = G.generate(diff, seed);
      const p2 = G.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = G.evaluate(p1, p1.solutionEdges);
      assert.equal(st.solved, true, `${diff}:${seed} solution must form valid symmetric galaxies`);
      assert.equal(st.errorCount, 0);

      const check = G.countSolutions(p1.width, p1.height, p1.dots, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Galaxies hints solve completely, undo reverts walls, and save/restore round-trips', () => {
  const game = new G.Game('easy', 'DEMO73');
  const wrongEdge = game.puzzle.solutionEdges.findIndex(b => !b);
  if (wrongEdge >= 0) {
    assert.equal(game.setEdge(wrongEdge, true), true);
    const h1 = game.hint();
    assert.ok(h1);
    assert.equal(h1.edge, wrongEdge);
    assert.equal(h1.action, 'remove');
  }

  const restored = G.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(G.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', edges: [1] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.setEdge(h.edge, h.action === 'add');
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
