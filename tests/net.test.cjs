const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const document = { documentElement: { lang: 'en' } };
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Net })', { Math, document });
const N = env.Net;

test('Net generates deterministic, loop-free spanning trees across all difficulties', () => {
  const seeds = ['LAN01', 'HUB42', 'NET99'];
  for (const diff of N.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = N.generate(diff, seed);
      const p2 = N.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = N.evaluate(p1, p1.solutionMasks);
      assert.equal(st.solved, true, `${diff}:${seed} solution must power all nodes without loops`);
      assert.equal(st.hasLoop, false);
    }
  }
});

test('Net rotation, hints, undo, and save/restore work cleanly', () => {
  const game = new N.Game('easy', 'DEMO15');
  assert.equal(game.rotate(0, 1), true);
  assert.equal(game.canUndo, true);

  const restored = N.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.deepEqual(restored.masks, game.masks);
  assert.equal(N.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', masks: [0] }), null);
  const corrupt = game.toJSON();
  corrupt.masks[0] = 15; // A corner cannot be a four-way pipe.
  assert.equal(N.Game.restore(corrupt), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.rotate(h.index, 1);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});

function hideSolution(puzzle) {
  Object.defineProperty(puzzle, 'solutionMasks', {
    get() { throw new Error('hints cannot consult the generator answer'); },
  });
  return puzzle;
}

test('Net proves moves from the shapes alone and converges even one quarter-turn at a time', () => {
  const kinds = new Set();
  for (const diff of N.DIFFICULTIES) {
    for (const seed of ['AUD0', 'AUD1', 'AUD2', 'LAN01', 'DEMO15']) {
      const puzzle = hideSolution(N.generate(diff, seed));
      const game = new N.Game(diff, seed, puzzle);
      const visited = new Set();
      while (!game.won) {
        const key = game.masks.join(',');
        assert.ok(!visited.has(key), `${diff}:${seed} repeated a rotation`);
        visited.add(key);
        assert.ok(visited.size <= 3 * game.masks.length);
        const step = game.hint();
        assert.ok(step && step.turns >= 1 && step.turns <= 3);
        assert.equal(game.masks.join(','), key);
        if (!kinds.has(step.kind)) {
          const translations = new Set();
          for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja']) {
            document.documentElement.lang = locale;
            const h = N.explain(game);
            assert.equal(h.index, step.index);
            assert.equal(h.turns, step.turns);
            assert.match(h.reason, /R\d+C\d+/);
            assert.doesNotMatch(h.reason, /undefined|NaN|\{\w+\}/);
            translations.add(h.reason);
          }
          assert.equal(translations.size, 4);
          document.documentElement.lang = 'en';
          kinds.add(step.kind);
        }
        game.rotate(step.index, 1);
      }
      assert.equal(game.status.solved, true);
      assert.equal(game.hint(), null);
    }
  }
  assert.deepEqual([...kinds].sort(), ['choice', 'conditional', 'contradiction', 'rule']);
});

test('Net distinguishes a free choice from a deduction conditional on the chosen rotation', () => {
  // Four elbows can supply the corner terminals in clockwise or counter-clockwise order.
  const solutions = [[4, 6, 8, 3, 15, 12, 2, 9, 1], [2, 12, 4, 6, 15, 9, 1, 3, 8]];
  for (const plan of solutions) {
    const puzzle = hideSolution({ size: 3, root: 4, initialMasks: [1, 3, 1, 3, 15, 3, 1, 3, 1] });
    const game = new N.Game('easy', 'AMB', puzzle);
    const choice = game.hint();
    assert.equal(choice.kind, 'choice');
    assert.equal(choice.index, 0);
    assert.match(choice.reason, /2 layouts/);
    assert.match(choice.reason, /R1C1 \[→\/↓\]/);
    while (game.masks[0] !== plan[0]) game.rotate(0);
    for (let steps = 0; !game.won && steps < 9; steps++) {
      const hint = game.hint();
      assert.equal(hint.kind, 'conditional');
      assert.ok(hint.reason.includes(`R1C1 ${plan[0] === 4 ? '↓' : '→'} (2 → 1)`));
      assert.match(hint.reason, /Other directions work if earlier rotations change/);
      assert.equal(N.rotateCW(game.masks[hint.index], hint.turns), plan[hint.index]);
      assert.notEqual(hint.index, 0);
      for (let i = 0; i < hint.turns; i++) game.rotate(hint.index);
    }
    assert.equal(game.won, true);
    assert.deepEqual([...game.masks], plan);
  }
});
