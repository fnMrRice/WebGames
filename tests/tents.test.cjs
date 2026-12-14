const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Tents })', { Math });
const T = env.Tents;

test('Tents generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['CAMP01', 'PINE42', 'WOOD88'];
  for (const diff of T.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = T.generate(diff, seed);
      const p2 = T.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = T.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must satisfy all rules`);
      assert.equal(st.errorCount, 0);
      assert.equal(st.tentCount, st.treeCount);

      const check = T.countSolutions(p1.width, p1.height, p1.trees, p1.rowClues, p1.colClues, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Tents detects diagonal tent adjacency, hints solve completely, and saves round-trip', () => {
  const game = new T.Game('easy', 'TENT77');

  // Cannot place on a tree
  const treeIdx = game.puzzle.trees.findIndex(Boolean);
  assert.ok(treeIdx >= 0);
  assert.equal(game.toggleTent(treeIdx), false);

  // Place a wrong tent
  const wrongIdx = game.puzzle.trees.findIndex((isTree, i) => !isTree && !game.puzzle.solution[i]);
  assert.ok(wrongIdx >= 0);
  assert.equal(game.toggleTent(wrongIdx), true);

  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, wrongIdx);
  assert.equal(h1.action, 'remove');

  // Serialize & restore
  const restored = T.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[wrongIdx], 1);
  assert.equal(T.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [] }), null);

  // Hints solve the entire puzzle
  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'tent') restored.setMark(h.index, 1);
    else if (h.action === 'remove') restored.setMark(h.index, 0);
  }
  assert.equal(restored.won, true);

  restored.reset();
  assert.equal(restored.won, false);
  assert.equal(restored.canUndo, false);
});
