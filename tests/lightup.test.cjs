const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ LightUp, puzzlesText, locales })', { Math });
const LU = env.LightUp;

test('LightUp generates deterministic, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['NEON01', 'GLOW42', 'STAR99'];
  for (const diff of LU.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = LU.generate(diff, seed);
      const p2 = LU.generate(diff, seed);
      assert.deepEqual(p1, p2);

      // Solution must satisfy all rules
      const marks = p1.solution.map(b => (b ? 1 : 0));
      const st = LU.evaluate(p1, marks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.errorCount, 0);

      // Puzzle must have a unique solution
      const check = LU.countSolutions(p1.width, p1.height, p1.cells, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('LightUp detects bulb conflicts, hints fix errors then solve, and save/restore round-trips', () => {
  const game = new LU.Game('easy', 'DEMO11');
  assert.equal(game.won, false);

  // Place a wrong bulb
  const wrongIdx = game.puzzle.cells.findIndex((c, i) => c === -2 && !game.puzzle.solution[i]);
  assert.ok(wrongIdx >= 0);
  assert.equal(game.toggleBulb(wrongIdx), true);
  assert.equal(game.canUndo, true);

  // Hint should recommend removing the wrong bulb first
  const h1 = game.hint();
  assert.ok(h1);
  assert.equal(h1.index, wrongIdx);
  assert.equal(h1.action, 'remove');

  // Serialize & restore
  const restored = LU.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.marks[wrongIdx], 1);
  assert.equal(restored.canUndo, true);
  assert.equal(LU.Game.restore(null), null);
  assert.equal(LU.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', marks: [9] }), null);

  // Undo restores clean state
  assert.equal(restored.undo(), true);
  assert.equal(restored.marks[wrongIdx], 0);

  // Hints solve the entire puzzle
  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'place') restored.setMark(h.index, 1);
    else if (h.action === 'remove') restored.setMark(h.index, 0);
  }
  assert.equal(restored.won, true);

  restored.reset();
  assert.equal(restored.won, false);
  assert.equal(restored.started, false);
});

test('puzzlesText provides complete translations for all four locales', () => {
  const baseKeys = Object.keys(env.puzzlesText.en).sort();
  for (const loc of env.locales) {
    assert.ok(env.puzzlesText[loc], `missing locale ${loc}`);
    assert.deepEqual(Object.keys(env.puzzlesText[loc]).sort(), baseKeys);
    for (const k of baseKeys) {
      assert.equal(typeof env.puzzlesText[loc][k], 'string');
      assert.ok(env.puzzlesText[loc][k].length > 0, `empty key ${loc}.${k}`);
    }
  }
});
