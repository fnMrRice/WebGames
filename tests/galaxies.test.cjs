const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const context = { Math };
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Galaxies })', context);
const G = env.Galaxies;

test('Galaxies generates deterministic, symmetric, uniquely solvable puzzles across all difficulties', () => {
  const seeds = ['COS01', 'STAR42', 'ORB99'];
  for (const diff of G.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = G.generate(diff, seed);
      const p2 = G.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = G.evaluate(p1, p1.solutionEdges);
      assert.equal(st.solved, true, `${diff}:${seed} solution must form valid symmetric galaxies`);
      assert.equal(st.errorCount, 0);

      const check = G.countSolutions(p1.width, p1.height, p1.dots, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Galaxies hints solve completely, undo reverts walls, and save/restore round-trips', () => {
  const game = new G.Game('easy', 'DEMO73');
  const wrongEdge = game.puzzle.solutionEdges.findIndex(b => !b);
  if (wrongEdge >= 0) {
    assert.equal(game.setEdge(wrongEdge, true), true);
    const h1 = game.hint();
    assert.ok(h1);
    assert.equal(h1.edge, wrongEdge);
    assert.equal(h1.action, 'remove');
  }

  const restored = G.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(G.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', edges: [1] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 200) {
    const h = restored.hint();
    assert.ok(h);
    restored.setEdge(h.edge, h.action === 'add');
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});

function noAnswers(puzzle) {
  return new Proxy(puzzle, {
    get(target, key) {
      if (key === 'solutionOwner' || key === 'solutionEdges') assert.fail('hint read ' + key);
      return target[key];
    },
  });
}

test('Galaxies full replays and corrections use only visible clues, across all difficulties', () => {
  for (const difficulty of G.DIFFICULTIES) {
    for (const seed of ['AUD0', 'AUD1', 'AUD2', 'COS01', 'STAR42', 'ORB99', 'DEMO73']) {
      const puzzle = G.generate(difficulty, seed);
      const visible = noAnswers(puzzle);
      const game = new G.Game(difficulty, seed, visible);
      for (let step = 0; step < game.edges.length && !game.won; step++) {
        const before = [...game.edges];
        const move = game.hint();
        assert.ok(move, `${difficulty}/${seed} at step ${step}`);
        assert.equal(move.index, move.edge);
        assert.equal(move.action === 'add', move.on);
        assert.equal(move.on, puzzle.solutionEdges[move.index]);
        assert.notEqual(move.kind, 'choice');
        assert.match(move.reason, /R\d+C\d+.*\n/);
        assert.deepEqual([...game.edges], before);
        assert.ok(game.setEdge(move.index, move.on));
      }
      assert.ok(game.won);
      assert.equal(G.explain(game), null);

      for (const [edge, required] of puzzle.solutionEdges.entries()) {
        if (required) continue;
        const error = new G.Game(difficulty, seed, visible);
        error.setEdge(edge, true);
        const fix = G.explain(error);
        assert.equal(fix.index, edge);
        assert.equal(fix.on, false);
      }
    }
  }
});

function fixture(width, height, centers, walls) {
  const dots = centers.map(([dx, dy], id) => ({ id, dx, dy }));
  const game = new G.Game('easy', 'CUSTOM', noAnswers({ width, height, dots }));
  walls.forEach(e => game.setEdge(e, true));
  return game;
}

test('A dangling wall inside one connected galaxy cannot complete it', () => {
  const game = fixture(3, 3, [[3, 3]], [0]);
  assert.equal(game.status.solved, false);
  const move = game.hint();
  assert.equal(move.kind, 'rule');
  assert.equal(move.action, 'remove');
  assert.equal(move.edge, 0);
  assert.ok(game.setEdge(move.edge, move.on));
  assert.ok(game.won);
});

test('Exhaustive wall contradictions include a witness in all four languages', () => {
  const game = fixture(3, 5, [[2, 7], [4, 3], [3, 5]], [2, 7, 12, 14, 17, 19]);
  try {
    for (const [lang, clause] of [['zh-CN', '保留已画的墙'], ['zh-TW', '保留已畫的牆'],
      ['ja', '現在の壁'], ['en', '0 of 1 partitions']]) {
      context.document = { documentElement: { lang } };
      const move = G.explain(game);
      assert.equal(move.kind, 'contradiction');
      assert.equal(move.index, 11);
      assert.equal(move.on, true);
      assert.ok(move.reason.includes(clause));
      assert.match(move.reason, /R1C2 \| R2C2/);
    }
  } finally {
    delete context.document;
  }
});

test('Several compatible partitions give an explicitly optional step, followed by a valid finish', () => {
  const game = fixture(4, 3, [[4, 3], [3, 1], [5, 5]], [10, 15]);
  assert.equal(G.countSolutions(4, 3, game.puzzle.dots, 3).count, 2);
  const hint = game.hint();
  assert.equal(hint.kind, 'choice');
  assert.match(hint.reason, /not proven necessary/);
  for (let i = 0; i < game.edges.length && !game.won; i++) {
    const next = game.hint();
    assert.ok(next.on);
    assert.ok(game.setEdge(next.index, next.on));
  }
  assert.ok(game.won);
});
