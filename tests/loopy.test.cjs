const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Loopy })', { Math });
const L = env.Loopy;

test('Loopy generates deterministic, single-loop, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['LOOP01', 'RING42', 'FENCE9'];
  for (const diff of L.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = L.generate(diff, seed);
      const p2 = L.generate(diff, seed);
      assert.deepEqual(p1, p2);

      assert.equal(L.isSingleClosedLoop(p1.width, p1.height, p1.solution), true);
      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = L.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.singleLoop, true);
      assert.equal(st.errorCount, 0);

      const check = L.countSolutions(p1.width, p1.height, p1.clues, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Loopy interactive editing, undo, hints, and save/restore work cleanly', () => {
  const game = new L.Game('easy', 'DEMO55');

  const wrongEdge = game.puzzle.solution.findIndex(b => !b);
  assert.ok(wrongEdge >= 0);
  assert.equal(game.toggleLine(wrongEdge), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.edge, wrongEdge);
  assert.equal(h1.action, 'remove');

  const restored = L.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.edges[wrongEdge], 1);
  assert.equal(L.Game.restore({ v: 1, difficulty: 'bad', seed: 'X', edges: [] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 400) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'line') restored.setEdge(h.edge, 1);
    else if (h.action === 'remove') restored.setEdge(h.edge, 0);
  }
  assert.equal(restored.won, true);

  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
