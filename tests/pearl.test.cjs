const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Pearl })', { Math });
const P = env.Pearl;

test('Pearl: an edge hypothesis partitions loop solutions and can disprove an open corner', () => {
  // Edge zero belongs to the left square and outer rectangle, not the right square.
  const pearls = Array(6).fill(0);
  for (const on of [true, false]) {
    const result = P.countSolutions(3, 2, pearls, 4, 100, { index: 0, on });
    assert.equal(result.count, on ? 2 : 1);
    assert.equal(result.solution[0], on);
  }
  const impossible = P.countSolutions(2, 2, [0, 0, 0, 0], 1, 100, { index: 0, on: false });
  assert.equal(impossible.count, 0);
  assert.equal(impossible.truncated, false);
  assert.equal(P.countSolutions(3, 2, pearls, 1, 0, { index: 0, on: false }).truncated, true);
  assert.equal(P.countSolutions(3, 2, pearls, 4).count, 3);
});

test('Pearl generates deterministic, single-loop, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['GEM01', 'ORB42', 'RING9'];
  for (const diff of P.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = P.generate(diff, seed);
      const p2 = P.generate(diff, seed);
      assert.deepEqual(p1, p2);

      assert.equal(P.isSingleClosedLoop(p1.width, p1.height, p1.solution), true);
      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = P.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must satisfy all pearls`);
      assert.equal(st.errorCount, 0);

      const check = P.countSolutions(p1.width, p1.height, p1.pearls, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Pearl interactive editing, hints, undo, and save/restore work cleanly', () => {
  const game = new P.Game('easy', 'DEMO91');
  const wrongEdge = game.puzzle.solution.findIndex(b => !b);
  assert.ok(wrongEdge >= 0);
  assert.equal(game.toggleLine(wrongEdge), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.edge, wrongEdge);
  assert.equal(h1.action, 'remove');

  const restored = P.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.edges[wrongEdge], 1);
  assert.equal(P.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', edges: [5] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 250) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'line') restored.setEdge(h.edge, 1);
    else restored.setEdge(h.edge, 0);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
