const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8').split('const prefs =')[0];
const context = { Math };
const { Towers, Unequal, Calcudoku, Unruly, CrossSums, Filling, Undead, MapPuzzle } =
  vm.runInNewContext(source + '\n({ Towers, Unequal, Calcudoku, Unruly, CrossSums, Filling, Undead, MapPuzzle })', context);

test('A hint describes a clue, the remaining candidates and the actual cell without editing the board', () => {
  for (const [engine, rule] of [
    [Towers, /tower/i], [Unequal, /sign/], [Calcudoku, /cage/], [Unruly, /three alike/],
  ]) {
    const game = new engine.Game('easy', 'DEMO12');
    const values = game.values ?? game.tiles;
    const before = [...values];
    const move = game.hint();
    const n = game.puzzle.size;
    const cell = 'R' + (Math.floor(move.index / n) + 1) + 'C' + (move.index % n + 1);
    const value = move.tile ? (move.tile === 1 ? 1 : 0) : move.value;
    assert.match(move.reason, rule);
    assert.match(move.reason, /∈ \{/);
    assert.ok(move.reason.endsWith(cell + ' = ' + value));
    assert.deepEqual([...values], before);
  }
});

test('Cross Sums intersects two actual clue sets and updates the language without rebuilding', () => {
  const puzzle = {
    width: 3, height: 3, solid: [true, true, true, true, false, false, true, false, false],
    solution: [0, 0, 0, 0, 1, 2, 0, 3, 4],
    runs: [
      { clueCell: 3, dir: 'across', cells: [4, 5], target: 3 },
      { clueCell: 6, dir: 'across', cells: [7, 8], target: 7 },
      { clueCell: 1, dir: 'down', cells: [4, 7], target: 4 },
      { clueCell: 2, dir: 'down', cells: [5, 8], target: 6 },
    ],
  };
  const grid = Array(9).fill(0);
  try {
    for (const [lang, rule] of [['en', 'wrong sums'], ['zh-CN', '总和'], ['zh-TW', '總和'], ['ja', '合計']]) {
      context.document = { documentElement: { lang } };
      const h = CrossSums.getHint(puzzle, grid);
      assert.ok(h.reason.includes(rule));
      assert.match(h.reason, /Σ=3.*\n.*Σ=4.*\{1,2\} ∩ \{1,3\} = \{1\}/);
      assert.equal(h.index, 4);
      assert.equal(h.value, 1);
    }
  } finally {
    delete context.document;
  }
  grid[4] = 9;
  const correction = CrossSums.getHint(puzzle, grid);
  assert.equal(correction.fix, true);
  assert.match(correction.reason, /entries conflict.*\n[\s\S]*R2C2 = 9 → 1/);
  assert.equal(CrossSums.getHint(puzzle, puzzle.solution), null);
});

test('A Fillomino group with one opening and a zero-visibility ray give direct deductions', () => {
  const group = { width: 3, height: 1, maxDigit: 3, givens: [2, 0, 1], solution: [2, 2, 1] };
  const fill = Filling.getHint(group, group.givens);
  assert.equal(fill.index, 1);
  assert.match(fill.reason, /R1C1.*1\/2.*one empty neighbor.*\n.*R1C2 = 2/);

  const ghost = { width: 1, height: 1, mirrors: [0], totals: [1, 0, 0],
    top: [0], right: [0], bottom: [0], left: [0], solution: [1] };
  const ray = Undead.getHint(ghost, [0]);
  assert.equal(ray.value, 1);
  assert.match(ray.reason, /C1↓ = 0.*0\/1\/1.*\n.*R1C1 = G/);
});

test('Undead counts a monster reached both directly and by reflection as one choice', () => {
  const puzzle = Undead.generate('easy', 'MIR85');
  const path = Undead.traceRay(4, 4, puzzle.mirrors, 0, 1, 2);
  const visits = Array.from(path.filter(ob => ob.cell === 1), ob => ob.reflected);
  assert.deepEqual(visits, [false, true]);
  const hint = Undead.getHint(puzzle, Array(16).fill(0));
  assert.equal(hint.index, 1);
  assert.equal(hint.value, 3);
  assert.match(hint.reason, /G\/V\/Z = 1\/1\/2.*need 2/);
});

test('Ambiguous boards admit alternative solutions without claiming a forced answer', () => {
  const game = new Unruly.Game('easy', 'ALT');
  game.puzzle = { size: 2, solution: [1, 2, 2, 1] };
  game.tiles = [0, 0, 0, 0];
  assert.match(game.hint().reason, /uniqueness unproven/);
  game.tiles[0] = 2;
  const alternative = game.hint();
  assert.notEqual(alternative.index, 0);
  assert.equal(alternative.tile, [2, 1, 1, 2][alternative.index]);
  assert.doesNotMatch(alternative.reason, /entries conflict/);
});

test('Map rejects equal fixed neighbors, explains conflicts and distinguishes forced from optional colors', () => {
  const adj = [[1, 2, 3], [0], [0], [0]];
  const puzzle = { regionCount: 4, adj, centers: [[1, 1], [1, 0], [0, 1], [1, 2]], givens: [0, 1, 0, 0] };
  const conflict = [1, 1, 2, 3];
  assert.equal(MapPuzzle.solve4Color(4, adj, conflict), null);
  const correction = MapPuzzle.getHint(puzzle, conflict);
  assert.equal(correction.region, 0);
  assert.equal(correction.color, 0);
  assert.match(correction.reason, /share an edge/);
  const forced = MapPuzzle.getHint(puzzle, [0, 1, 2, 3]);
  assert.equal(forced.color, 4);
  assert.match(forced.reason, /red.*yellow.*green.*blue.*\nOnly possibility/);
  assert.match(MapPuzzle.getHint(puzzle, puzzle.givens).reason, /One choice/);
  assert.equal(MapPuzzle.getHint(puzzle, [4, 1, 2, 3]), null);
});

function cluesOnly(puzzle) {
  return new Proxy(puzzle, {
    get(target, key) {
      if (key === 'solution') assert.fail('Hint accessed a stored answer');
      return target[key];
    },
  });
}

test('72 deterministic replays require only clues, player entries and bounded reasoning', t => {
  const counts = { rule: 0, contradiction: 0, choice: 0 };
  const engines = { Towers, Unequal, Calcudoku, Unruly, CrossSums, Filling, Undead, MapPuzzle };
  for (const [name, engine] of Object.entries(engines)) {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      for (const seed of ['AUD0', 'AUD1', 'AUD2']) {
        const label = `${name} ${difficulty} ${seed}`;
        const game = engine.Game ? new engine.Game(difficulty, seed) : null;
        const original = game?.puzzle ?? engine.generate(difficulty, seed);
        const puzzle = cluesOnly(original);
        if (game) game.puzzle = puzzle;
        const board = game?.values ?? game?.tiles ?? puzzle.givens?.slice()
          ?? Array(puzzle.width * puzzle.height).fill(0);
        const hint = () => game ? game.hint() : engine.getHint(puzzle, board);
        for (let step = 0; step < board.length; step++) {
          const move = hint();
          if (!move) break;
          const i = move.index ?? move.region;
          const value = move.value ?? move.tile ?? move.color;
          assert.equal(board[i], 0, label);
          assert.ok(value > 0 && move.reason.includes('\n'), label);
          assert.ok(Object.hasOwn(counts, move.kind), label);
          counts[move.kind]++;
          if (engine !== MapPuzzle) {
            assert.equal(value, original.solution[i], label);
            assert.notEqual(move.kind, 'choice', label);
          }
          board[i] = value;
        }
        const status = game ? engine.evaluate(puzzle, board) : engine.validate(puzzle, board);
        assert.ok(status.solved, label);
        assert.equal(hint(), null, label);
        // A conflicting entry must also be diagnosed without the answer key.
        if (engine !== MapPuzzle && seed === 'AUD0') {
          const i = board.findIndex((v, k) => v && !puzzle.givens?.[k]);
          if (i >= 0) {
            board[i] = board[i] === 1 ? 2 : 1;
            const correction = hint();
            assert.equal(correction.index, i, label);
            assert.equal(correction.value ?? correction.tile, original.solution[i], label);
          }
        }
      }
    }
  }
  t.diagnostic(JSON.stringify(counts));
});

test('Map can backtrack multiple blocked colors without reading an answer', () => {
  const adj = [[1, 2, 3, 4, 5, 6, 7, 8], ...Array.from({ length: 8 }, () => [0])];
  const puzzle = cluesOnly({ regionCount: 9, adj, centers: adj.map((_, i) => [0, i]), givens: adj.map(() => 0) });
  const move = MapPuzzle.getHint(puzzle, [0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(move.color, 0);
  assert.equal(move.kind, 'choice');
  assert.match(move.reason, /from the givens/);
});

test('A search cutoff after finding one solution does not certify uniqueness', () => {
  const grid = [0, 0, 0, 0];
  const signs = [0, 0];
  const cages = [
    { id: 0, op: '+', target: 3, cells: [0, 1] },
    { id: 1, op: '+', target: 3, cells: [2, 3] },
  ];
  for (const [search, budget] of [
    [m => Unequal.countSolutions(2, grid, signs, signs, 2, m), 5],
    [m => Calcudoku.countSolutions(2, cages, 2, m), 5],
    [m => Unruly.countSolutions(2, grid, 2, m), 2],
  ]) {
    const early = search(budget);
    assert.equal(early.count, 1);
    assert.equal(early.truncated, true);
    const full = search(100);
    assert.equal(full.count, 2);
    assert.equal(full.truncated, false);
  }
});
