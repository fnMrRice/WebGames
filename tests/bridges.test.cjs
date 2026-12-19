const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const document = { documentElement: { lang: 'en' } };
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Bridges, PuzzleCore })', { Math, document });
const B = env.Bridges;

test('Bridges: all hinted lower bounds follow from the clues and drawn bridges', () => {
  for (const difficulty of B.DIFFICULTIES) for (const seed of ['AUD0', 'AUD1', 'AUD2']) {
    const p = B.generate(difficulty, seed);
    Object.defineProperty(p, 'solution', { get() { throw Error('Attempted answer lookup'); } });
    const game = new B.Game(difficulty, seed, p);
    for (let i = 0; !game.won && i < p.edges.length * 2; i++) {
      const minimum = game.bridges.slice();
      const hint = game.hint();
      assert.ok(hint && hint.kind !== 'example');
      assert.match(hint.reason, /R\d+C\d+/);
      assert.deepEqual(game.bridges, minimum);
      const { edgeId, target } = hint;
      assert.equal(target, minimum[edgeId] + hint.minimum);
      const opposite = B.countSolutions(p.islands, p.edges, p.crosses, 1, 24000,
        { minimum, maximum: { edgeId, value: target - 1 } });
      assert.equal(opposite.truncated, false);
      assert.equal(opposite.count, 0);
      assert.equal(game.setBridge(edgeId, target), 'ok');
    }
    assert.ok(game.won);
    assert.equal(B.explain(game), null);
  }
});

test('Bridges: the old two-solution fallback does not force a choice between its layouts', () => {
  const islands = [3, 2, 2, 1].map((req, id) => ({ id, req, r: id >> 1, c: id % 2 }));
  const { edges, crosses } = B.buildGraph(2, 2, islands);
  const game = new B.Game('easy', '', { width: 2, height: 2, islands, edges, crosses });
  assert.equal(B.countSolutions(islands, edges, crosses).count, 2);
  for (let i = 0; i < 2; i++) {
    const h = game.hint();
    assert.equal(h.minimum, 1);
    assert.equal(game.setBridge(h.edgeId, h.target), 'ok');
  }
  const hint = game.hint();
  assert.equal(hint.kind, 'example');
  assert.equal(hint.minimum, 0);
  const minimum = game.bridges.slice();
  const maximum = { edgeId: hint.edgeId, value: hint.target - 1 };
  assert.equal(B.countSolutions(islands, edges, crosses, 1, 100, { minimum, maximum }).count, 1);
  minimum[hint.edgeId] = hint.target;
  assert.equal(B.countSolutions(islands, edges, crosses, 1, 100, { minimum }).count, 1);
  assert.equal(B.countSolutions(islands, edges, crosses, 1, 0, { minimum }).truncated, true);
  for (const [lang, text] of Object.entries({ en: 'not proven', 'zh-CN': '未证明', 'zh-TW': '未證明', ja: '一例' })) {
    document.documentElement.lang = lang;
    assert.ok(B.explain(game).reason.includes(text));
  }
  document.documentElement.lang = 'en';
});

test('Bridges: the current deterministic fallback has only one connected layout', () => {
  const saved = env.PuzzleCore.shuffle;
  try {
    env.PuzzleCore.shuffle = () => [];
    const p = B.generate('easy', 'FALLBACK');
    assert.equal(p.islands.length, 4);
    assert.equal(B.countSolutions(p.islands, p.edges, p.crosses).count, 1);
    assert.ok(B.evaluate(p, p.solution).solved);
  } finally {
    env.PuzzleCore.shuffle = saved;
  }
});

test('Bridges generates deterministic, connected, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['ISLE01', 'ARCH42', 'SPAN99'];
  for (const diff of B.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = B.generate(diff, seed);
      const p2 = B.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = B.evaluate(p1, p1.solution);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve puzzle`);
      assert.equal(st.connected, true);
      assert.equal(st.errorCount, 0);

      const check = B.countSolutions(p1.islands, p1.edges, p1.crosses, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Bridges prevents crossing bridges, supports undo/hints, and round-trips saves', () => {
  const game = new B.Game('medium', 'BRG77');

  // If there is a crossing pair, placing one must block the other
  const crossEdge = game.puzzle.edges.find(e => game.puzzle.crosses[e.id].length > 0);
  if (crossEdge) {
    const otherId = game.puzzle.crosses[crossEdge.id][0];
    assert.equal(game.setBridge(crossEdge.id, 1), 'ok');
    assert.equal(game.setBridge(otherId, 1), 'blocked');
    assert.equal(game.undo(), true);
  }

  // Place a wrong/excess bridge and verify hint corrects it first
  const zeroEdge = game.puzzle.solution.findIndex(v => v === 0);
  if (zeroEdge >= 0) {
    assert.equal(game.setBridge(zeroEdge, 1), 'ok');
    const h1 = game.hint();
    assert.ok(h1);
    assert.equal(h1.edgeId, zeroEdge);
    assert.equal(h1.target, 0);
  }

  const restored = B.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(B.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', bridges: [5] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 300) {
    const h = restored.hint();
    assert.ok(h);
    assert.equal(restored.setBridge(h.edgeId, h.target), 'ok');
  }
  assert.equal(restored.won, true);

  restored.reset();
  assert.equal(restored.won, false);
  assert.equal(restored.started, false);
});
