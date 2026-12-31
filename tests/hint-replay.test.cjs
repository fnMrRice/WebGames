const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const positions = require('./fixtures/hint-positions.json');

// Run the compiled engines without the browser boot sequence.
const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8').split('const prefs =')[0];
const { GridHints, PathHints, games } = Function(js + `
  return { GridHints, PathHints, games: {
    lightup: LightUp, tents: Tents, mosaic: Mosaic, islands: Islands, singles: Singles,
    stars: Stars, rectangles: Rectangles, dominosa: Dominosa, magnets: Magnets, range: RangePuzzle,
    flip: Flip, loopy: Loopy, palisade: Palisade, pearl: Pearl, tracks: Tracks,
    signpost: Signpost, bridges: Bridges, galaxies: Galaxies, net: Net
  }};
`)();

function replay(id, difficulty, seed, board) {
  const engine = games[id];
  const game = engine.Game && new engine.Game(difficulty, seed);
  const puzzle = game ? game.puzzle : engine.generate(difficulty, seed);
  const { width, height } = puzzle;
  const state = game ? game.marks ?? game.edges ?? game.next ?? game.bridges ?? game.masks
    : Array(id === 'palisade' ? engine.totalEdgeCount(width, height) : width * height).fill(0);
  if (board) {
    assert.equal(state.length, board.length);
    Object.assign(state, board);
  }
  const label = [id, difficulty, seed].join(' ');
  const guarded = new Proxy(puzzle, {
    get(target, key) {
      if (/^solution/i.test(String(key))) assert.fail(`${label} read ${String(key)}`);
      return target[key];
    }
  });

  function hint(publicApi = false) {
    const explain = GridHints[id] ?? PathHints[id];
    if (game) game.puzzle = guarded;
    try {
      const move = publicApi ? (game ? game.hint() : engine.getHint(guarded, state))
        : (game ? explain(game) : explain(guarded, state));
      assert.ok(move?.reason, label);
      assert.doesNotMatch(move.reason, /undefined|NaN|reference solution/i, label);
      return move;
    } finally {
      if (game) game.puzzle = puzzle;
    }
  }

  function apply(h) {
    switch (id) {
      case 'magnets': return game.setSlot(h.slotId, h.target);
      case 'rectangles': return game.addRect(h.rect);
      case 'dominosa': return game.togglePair(h.a, h.b);
      case 'signpost': return h.on ? game.link(h.from, h.to) : game.unlink(h.from);
      case 'bridges': return game.setBridge(h.edgeId, h.target) === 'ok';
      case 'flip': return game.tap(h.index);
      case 'galaxies': return game.setEdge(h.index, h.on);
      case 'net':
        for (let n = 0; n < h.turns; n++) if (!game.rotate(h.index)) return false;
        return h.turns > 0;
      default: {
        const value = h.on ? 1 : 2;
        if (state[h.index] === value) return false;
        state[h.index] = value;
        return true;
      }
    }
  }
  const solved = () => game ? game.status.solved : engine.validate(puzzle, state).solved;
  return { label, hint, apply, solved };
}

test('each of the 122 former example positions now gives a deduction from public clues', t => {
  const counts = {};
  assert.equal(positions.length, 122);
  for (const [id, difficulty, seed, step, board] of positions) {
    const run = replay(id, difficulty, seed, board);
    const label = `${run.label} step ${step + 1}`;
    assert.ok(!run.solved(), label);
    const h = run.hint();
    const allowed = id === 'net' ? ['rule', 'contradiction', 'conditional'] : ['rule', 'contradiction'];
    assert.ok(allowed.includes(h.kind), label);
    assert.ok(run.apply(h), label);
    counts[h.kind] = (counts[h.kind] ?? 0) + 1;
  }
  t.diagnostic(JSON.stringify(counts));
});

test('171 seeded games finish without example hints or access to stored answers', t => {
  const counts = {};
  for (const id of Object.keys(games)) {
    for (const d of ['easy', 'medium', 'hard']) {
      for (const seed of ['AUD0', 'AUD1', 'AUD2']) {
        const run = replay(id, d, seed);
        run.hint(true); // Exercise the public game API as well as the UI hint entry point.
        for (let step = 0; !run.solved(); step++) {
          assert.ok(step < 450, run.label);
          const h = run.hint();
          const kind = id === 'flip' ? 'minimum' : h.kind;
          assert.ok(['rule', 'contradiction', 'conditional', 'minimum'].includes(kind), run.label);
          assert.ok(run.apply(h), `${run.label} step ${step + 1}`);
          counts[kind] = (counts[kind] ?? 0) + 1;
        }
      }
    }
  }
  t.diagnostic(JSON.stringify(counts));
});

test('unverified player moves cannot induce a false conclusion', () => {
  for (const [id, difficulty, seed, marks] of [
    ['mosaic', 'easy', 'AUD0', {0:1, 1:2}],
    ['stars', 'easy', 'AUD0', {0:1, 2:2}],
    ['lightup', 'easy', 'AUD1', {4:1, 1:2}],
    ['magnets', 'medium', 'AUD0', {1:1}],
  ]) {
    const game = new games[id].Game(difficulty, seed);
    Object.assign(game.marks, marks);
    const h = GridHints[id](game);
    const index = h.slotId ?? h.index;
    assert.ok(index in marks, id);
    const expected = game.puzzle.solution[index];
    assert.equal(h.target ?? h.on, id === 'magnets' ? expected : !!expected, id);
  }
});

test('two individually legal shades can conflict without either being forced white', () => {
  // Use an intentionally ambiguous puzzle. Generated boards now have one solution.
  const puzzle = {
    size: 3, difficulty: 'easy', seed: 'AMBIGUOUS',
    numbers: [1, 1, 3, 2, 3, 1, 3, 1, 2],
    solution: [false, true, false, false, false, false, false, false, false],
  };
  const game = new games.singles.Game('easy', puzzle.seed, puzzle);
  game.marks[0] = game.marks[1] = 1;
  const h = game.hint();
  assert.equal(h.kind, 'conditional');
  assert.equal(h.action, 'keep');
  assert.equal(h.index, 1);
  assert.match(h.reason, /R1C1.*R1C2.*adjacent/);
});

test('a placement can occur after more than eight consecutive excluded edges', () => {
  const game = new games.tracks.Game('medium', 'AUD1');
  for (const edge of [5, 9, 6, 7]) game.setEdge(edge, 1);
  const h = game.hint();
  assert.equal(h.action, 'add');
  assert.equal(game.puzzle.solution[h.edge], true);
});
