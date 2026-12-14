const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Unruly })', { Math });
const UR = env.Unruly;

test('Unruly generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['BIN01', 'ZERO42', 'BAL99'];
  for (const diff of UR.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = UR.generate(diff, seed);
      const p2 = UR.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = UR.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must satisfy balance and no-triple rules`);
      assert.equal(st.errorCount, 0);

      const check = UR.countSolutions(p1.size, p1.givens, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Unruly protects locked givens, hints solve completely, and saves round-trip', () => {
  const game = new UR.Game('easy', 'DEMO66');
  const lockedIdx = game.puzzle.givens.findIndex(v => v > 0);
  assert.ok(lockedIdx >= 0);
  assert.equal(game.toggleTile(lockedIdx, 1), false);

  const emptyIdx = game.tiles.findIndex(v => v === 0);
  assert.ok(emptyIdx >= 0);
  const wrongTile = game.puzzle.solution[emptyIdx] === 1 ? 2 : 1;
  assert.equal(game.setTile(emptyIdx, wrongTile), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, emptyIdx);
  assert.equal(h1.tile, game.puzzle.solution[emptyIdx]);

  const restored = UR.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.tiles[emptyIdx], wrongTile);
  assert.equal(UR.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', tiles: [9] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 150) {
    const h = restored.hint();
    assert.ok(h);
    restored.setTile(h.index, h.tile);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
