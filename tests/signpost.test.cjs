const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Signpost })', { Math });
const SP = env.Signpost;

test('Signpost generates deterministic, uniquely solvable arrow chains across all difficulties', () => {
  const seeds = ['WAY01', 'SIGN42', 'PATH9'];
  for (const diff of SP.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = SP.generate(diff, seed);
      const p2 = SP.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = SP.evaluate(p1, p1.solutionNext);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve signpost`);
      assert.equal(st.errorCount, 0);

      const check = SP.countSolutions(p1.width, p1.height, p1.dirs, p1.givens, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Signpost linking, hints, undo, and save/restore work cleanly', () => {
  const game = new SP.Game('easy', 'DEMO59');
  const first = game.puzzle.solutionOrder[0];
  const second = game.puzzle.solutionOrder[1];
  assert.equal(game.link(first, second), true);
  assert.equal(game.next[first], second);

  const restored = SP.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.next[first], second);
  assert.equal(SP.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', next: [999] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 80) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'link') assert.equal(restored.link(h.from, h.to), true);
    else assert.equal(restored.unlink(h.from), true);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
