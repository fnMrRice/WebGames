const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Tracks })', { Math });
const TR = env.Tracks;

test('Tracks generates deterministic, uniquely solvable railways across all difficulties', () => {
  const seeds = ['RAIL01', 'TRAIN42', 'LINE9'];
  for (const diff of TR.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = TR.generate(diff, seed);
      const p2 = TR.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = TR.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve tracks`);
      assert.equal(st.errorCount, 0);

      const check = TR.countSolutions(p1.width, p1.height, p1.start, p1.end, p1.rowClues, p1.colClues, p1.lockedEdges, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Tracks interactive editing, hints, undo, and save/restore work cleanly', () => {
  const game = new TR.Game('easy', 'DEMO26');
  const wrongEdge = game.puzzle.solution.findIndex((b, i) => !b && !game.puzzle.lockedEdges[i]);
  assert.ok(wrongEdge >= 0);
  assert.equal(game.toggleTrack(wrongEdge), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.edge, wrongEdge);
  assert.equal(h1.action, 'remove');

  const restored = TR.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.edges[wrongEdge], 1);
  assert.equal(TR.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', edges: [5] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.setEdge(h.edge, h.action === 'add' ? 1 : 0);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
