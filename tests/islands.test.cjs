const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Islands })', { Math });
const IS = env.Islands;

test('Islands: fixing a cell preserves both possible ways to extend a size-two island', () => {
  const clues = [2, 0, 0, 0];
  const solve = (index, on, nodes = 100) => IS.countSolutions(2, 2, clues, 2, nodes, { index, on });
  for (const on of [true, false]) {
    const result = solve(1, on);
    assert.equal(result.count, 1);
    assert.equal(result.solution[1], on);
    assert.equal(result.solution[2], !on);
  }
  assert.equal(solve(0, true).count, 0); // a clue is never sea
  assert.equal(solve(3, false).count, 0); // too far from the clue
  assert.equal(solve(3, false).truncated, false);
  assert.equal(solve(1, true, 0).truncated, true);
  assert.equal(IS.countSolutions(2, 2, clues).count, 2);
});

test('Islands generates deterministic, connected, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['SEA01', 'ISLE42', 'WALL99'];
  for (const diff of IS.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = IS.generate(diff, seed);
      const p2 = IS.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = IS.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.seaConnected, true);
      assert.equal(st.errorCount, 0);

      const check = IS.countSolutions(p1.width, p1.height, p1.clues, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Islands protects clues, hints solve completely, and saves round-trip cleanly', () => {
  const game = new IS.Game('easy', 'DEMO51');
  const clueIdx = game.puzzle.clues.findIndex(v => v > 0);
  assert.ok(clueIdx >= 0);
  assert.equal(game.setMark(clueIdx, 1), false);

  const wrongWall = game.puzzle.solution.findIndex((isW, i) => !isW && game.puzzle.clues[i] === 0);
  if (wrongWall >= 0) {
    assert.equal(game.setMark(wrongWall, 1), true);
    const h1 = game.hint();
    assert.ok(h1);
    assert.equal(h1.index, wrongWall);
    assert.equal(h1.mark, 2);
  }

  const restored = IS.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(IS.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.setMark(h.index, h.mark);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
