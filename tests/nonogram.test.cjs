const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const N = vm.runInNewContext(js.split('const prefs =')[0] + '\nNonogram');

test('all built-in puzzles have valid dimensions, unique IDs, valid palettes, and four locales', () => {
  assert.ok(N.PUZZLES.length >= 50, `expected at least 50 puzzles, got ${N.PUZZLES.length}`);
  const monoCount = N.PUZZLES.filter(p => p.mode === 'mono').length;
  const colorCount = N.PUZZLES.filter(p => p.mode === 'color').length;
  assert.ok(monoCount >= 25, `expected at least 25 mono puzzles, got ${monoCount}`);
  assert.ok(colorCount >= 20, `expected at least 20 color puzzles, got ${colorCount}`);

  const ids = new Set();
  for (const puzzle of N.PUZZLES) {
    assert.ok(!ids.has(puzzle.id), `duplicate puzzle id: ${puzzle.id}`);
    ids.add(puzzle.id);

    assert.equal(puzzle.rows.length, puzzle.size, `${puzzle.id} row count mismatch`);
    for (let r = 0; r < puzzle.rows.length; r++) {
      assert.equal(puzzle.rows[r].length, puzzle.size, `${puzzle.id} row ${r} width mismatch`);
    }

    if (puzzle.mode === 'mono') {
      assert.equal(puzzle.palette.length, 1, `${puzzle.id} mono should have 1 color`);
    } else {
      assert.ok(puzzle.palette.length >= 2, `${puzzle.id} color should have >= 2 colors`);
    }

    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja']) {
      assert.ok(typeof puzzle.names[loc] === 'string' && puzzle.names[loc].length > 0, `${puzzle.id} missing ${loc} name`);
    }

    const decoded = N.decodeGrid(puzzle);
    assert.equal(decoded.length, puzzle.size * puzzle.size);
    assert.ok(decoded.some(v => v > 0), `${puzzle.id} should not be completely blank`);

    // Every puzzle must win when filled with its exact solution
    const game = new N.Game(puzzle);
    const edits = decoded.map((value, index) => ({ index, value })).filter(e => e.value > 0);
    game.applyBatch(edits, false);
    assert.equal(game.won, true, `${puzzle.id} should be won when filled with solution`);
  }
});

test('multicolor clues allow adjacent runs of different colors without gaps', () => {
  // [1, 1, 2, 2, 2, 1] => 2 of color 1, 3 of color 2, 1 of color 1
  const clues = JSON.parse(JSON.stringify(N.computeLineClues([1, 1, 2, 2, 2, 1])));
  assert.deepEqual(clues, [
    { count: 2, color: 1 },
    { count: 3, color: 2 },
    { count: 1, color: 1 },
  ]);

  // Same color separated by blank/cross splits into separate runs
  const split = JSON.parse(JSON.stringify(N.computeLineClues([2, 2, 0, 2, -1, 2])));
  assert.deepEqual(split, [
    { count: 2, color: 2 },
    { count: 1, color: 2 },
    { count: 1, color: 2 },
  ]);
});

test('autoCross fills remaining blanks on completed lines and undo reverts the entire batch', () => {
  const heart = N.findPuzzle('mono-5-heart');
  assert.ok(heart);
  const game = new N.Game(heart);

  // Row 0 of heart is ".#.#." => clues [1, 1]
  game.applyBatch([{ index: 1, value: 1 }, { index: 3, value: 1 }], true);
  assert.equal(game.rowStatus(0).complete, true);
  assert.equal(game.cells[0], N.CROSS);
  assert.equal(game.cells[2], N.CROSS);
  assert.equal(game.cells[4], N.CROSS);

  // Undo reverts both the filled cells and the auto-crossed cells in one step
  assert.equal(game.undo(), true);
  for (let c = 0; c < 5; c++) assert.equal(game.cells[c], N.EMPTY);
  assert.equal(game.undo(), false);
});

test('hint fixes wrong cells first and solves a multicolor puzzle completely', () => {
  const strawberry = N.findPuzzle('color-5-strawberry');
  assert.ok(strawberry);
  const game = new N.Game(strawberry);

  // Put a wrong color in cell (0,0) which should be empty
  game.setCell(0, 2, false);
  const firstHint = game.hint(false);
  assert.ok(firstHint);
  assert.equal(firstHint.index, 0);
  assert.equal(firstHint.fixed, true);
  assert.equal(game.cells[0], N.CROSS);

  // Repeated hints finish the puzzle
  let guard = 100;
  while (!game.won && guard-- > 0) {
    assert.ok(game.hint(true));
  }
  assert.equal(game.won, true);
});

test('serialization round-trips progress and rejects corrupted saves', () => {
  const duck = N.findPuzzle('color-5-duck');
  assert.ok(duck);
  const game = new N.Game(duck);
  game.setCell(1, 1, false);
  game.setCell(6, 3, false);

  const raw = JSON.parse(JSON.stringify(game.toJSON()));
  const restored = N.Game.restore(raw, N.findPuzzle);
  assert.ok(restored);
  assert.equal(restored.puzzle.id, duck.id);
  assert.deepEqual(restored.cells, game.cells);
  assert.equal(restored.history.length, 2);

  // Corrupted data rejected
  assert.equal(N.Game.restore({ puzzleId: 'nonexistent', cells: [] }, N.findPuzzle), null);
  assert.equal(N.Game.restore({ puzzleId: duck.id, cells: [99] }, N.findPuzzle), null);
});
