const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Mosaic })', { Math });
const M = env.Mosaic;

test('Mosaic: hypotheses include numbered cells and respect the node budget', () => {
  // Exactly one of the two cells is dark, including the clue itself.
  const clues = [1, -1];
  for (const on of [true, false]) {
    const result = M.countSolutions(2, 1, clues, 2, 100, { index: 0, on });
    assert.equal(result.count, 1);
    assert.deepEqual(Array.from(result.solution), [on, !on]);
  }
  const impossible = M.countSolutions(2, 1, [0, -1], 1, 100, { index: 1, on: true });
  assert.equal(impossible.count, 0);
  assert.equal(impossible.truncated, false);
  assert.equal(M.countSolutions(2, 1, clues, 1, 0, { index: 1, on: true }).truncated, true);
  assert.equal(M.countSolutions(2, 1, clues).count, 2);
});

test('Mosaic generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['TILE01', 'PIX42', 'ART99'];
  for (const diff of M.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = M.generate(diff, seed);
      const p2 = M.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const marks = p1.solution.map(b => (b ? 1 : 2));
      const st = M.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must satisfy all 3x3 clues`);
      assert.equal(st.errorCount, 0);

      const check = M.countSolutions(p1.width, p1.height, p1.clues, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Mosaic hints fix errors then solve, and save/restore round-trips cleanly', () => {
  const game = new M.Game('easy', 'DEMO22');
  const wrongMark = game.puzzle.solution[0] ? 2 : 1;
  assert.equal(game.setMark(0, wrongMark), true);
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, 0);
  assert.equal(h1.mark, game.puzzle.solution[0] ? 1 : 2);

  const restored = M.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[0], wrongMark);
  assert.equal(M.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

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
