const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Flip })', { Math });
const F = env.Flip;

test('Flip generates deterministic, GF(2)-solvable puzzles across all difficulties', () => {
  const seeds = ['LIT01', 'XOR42', 'GLOW9'];
  for (const diff of F.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = F.generate(diff, seed);
      const p2 = F.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const sol = F.solveGF2(p1.size, p1.initial);
      assert.ok(sol && sol.length > 0, `${diff}:${seed} must be solvable`);
      const board = p1.initial.slice();
      for (const tap of sol) F.applyTap(p1.size, board, tap);
      assert.equal(board.every(Boolean), true);
    }
  }
});

test('Flip hints solve any board state, undo reverses tap, and save/restore round-trips', () => {
  const game = new F.Game('easy', 'DEMO31');
  assert.equal(game.tap(0), true);
  assert.equal(game.canUndo, true);

  const restored = F.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.deepEqual(restored.board, game.board);
  assert.equal(F.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', board: [1] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 50) {
    const h = restored.hint();
    assert.ok(h);
    restored.tap(h.index);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
