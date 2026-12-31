const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const { Nonogram: N, explainNonogramHint, locales } = vm.runInNewContext(
  js.split('const prefs =')[0] + '\n({ Nonogram, explainNonogramHint, locales })'
);

test('line counts, run bounds and color masks agree with exhaustive two-color placements', () => {
  const vectors = values => Array.from({ length: values.length ** 4 }, (_, code) =>
    Array.from({ length: 4 }, (_, i) => values[Math.floor(code / values.length ** i) % values.length]));
  const groups = new Map();
  for (const line of vectors([-1, 1, 2])) {
    const key = JSON.stringify(N.computeLineClues(line));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(line);
  }
  for (const known of vectors([-1, 0, 1, 2])) {
    for (const [key, lines] of groups) {
      const fits = lines.filter(line => known.every((v, i) => !v || line[i] === v));
      const result = N.analyzeLine(known, JSON.parse(key), 2);
      if (!fits.length) {
        assert.equal(result, null);
        continue;
      }
      assert.equal(result.placements, fits.length);
      const starts = fits.map(line => line.flatMap((v, i) => v > 0 && line[i - 1] !== v ? [i] : []));
      result.runs.forEach(({ first, last }, k) => {
        assert.equal(first, Math.min(...starts.map(run => run[k])));
        assert.equal(last, Math.max(...starts.map(run => run[k])));
      });
      result.masks.forEach((mask, i) => {
        assert.equal(mask, fits.reduce((m, line) => m | (line[i] === -1 ? 1 : 1 << line[i]), 0));
      });
    }
  }
});

test('ambiguous and conflicting marks never trigger a picture lookup or automatic edit', () => {
  const g = new N.Game({ ...N.findPuzzle('mono-5-heart'), rows: ['#.', '.#'] });
  Object.defineProperty(g, 'solution', { get() { throw new Error('answer lookup'); } });
  assert.equal(g.nextHint().problem, 'stalled');
  assert.equal(g.hint(false), null);
  assert.equal(g.history.length, 0);
  g.setCell(1, 1, false); // Choose the other valid diagonal.
  assert.equal(g.nextHint().fixed, false);
  assert.equal(g.history.length, 1);
  g.setCell(0, 1, false);
  assert.equal(g.nextHint().problem, 'conflict');
  assert.equal(g.hint(false), null);
  assert.equal(g.history.length, 2);
});

test('logical hints explain overlaps, intersections and contradictions in all locales', () => {
  const kinds = new Set();
  for (const id of ['mono-5-smile', 'color-5-carrot', 'mono-5-heart']) {
    const game = new N.Game(N.findPuzzle(id));
    while (!game.won) {
      const step = game.nextHint();
      if ('problem' in step) {
        assert.equal(step.problem, 'stalled');
        break;
      }
      assert.equal(step.value, game.solution[step.index] || N.CROSS);
      for (const locale of locales) {
        const text = explainNonogramHint(game, step, locale);
        assert.ok(text.length > 20 && !/undefined|\{\w+\}/.test(text), text);
      }
      kinds.add(step.reason.kind);
      assert.equal(game.cells[step.index], N.EMPTY);
      game.setCell(step.index, step.value, true);
    }
  }
  assert.deepEqual([...kinds].sort(), ['intersection', 'line', 'trial']);
});

test('all built-in puzzles have valid dimensions, unique IDs, valid palettes, categories, and four locales', () => {
  assert.ok(N.PUZZLES.length >= 100, `expected at least 100 puzzles, got ${N.PUZZLES.length}`);
  const monoCount = N.PUZZLES.filter(p => p.mode === 'mono').length;
  const colorCount = N.PUZZLES.filter(p => p.mode === 'color').length;
  assert.ok(monoCount >= 50, `expected at least 50 mono puzzles, got ${monoCount}`);
  assert.ok(colorCount >= 40, `expected at least 40 color puzzles, got ${colorCount}`);
  for (const mode of ['mono', 'color']) {
    for (const cat of ['animal', 'food', 'nature', 'object', 'symbol']) {
      const count = N.PUZZLES.filter(p => p.mode === mode && p.category === cat).length;
      assert.ok(count >= 4, `expected at least 4 ${mode} puzzles in category ${cat}, got ${count}`);
    }
  }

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

test('fillZeroLines crosses empty clue rows/cols on start without recording progress or undo history', () => {
  const crown = N.findPuzzle('mono-10-crown'); // rows 0 and 9 are completely empty
  assert.ok(crown);
  const game = new N.Game(crown);
  assert.equal(game.rowClues[0].length, 0);
  assert.equal(game.rowClues[9].length, 0);

  assert.equal(game.fillZeroLines(), true);
  for (let c = 0; c < 10; c++) {
    assert.equal(game.cells[c], N.CROSS);
    assert.equal(game.cells[90 + c], N.CROSS);
  }
  assert.equal(game.cells[10], N.EMPTY);
  assert.equal(game.history.length, 0);
  assert.equal(game.hasProgress(), false);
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

test('random nonogram generator produces valid deterministic mono and color puzzles and survives save/restore', () => {
  const configs = [
    { mode: 'mono', size: 5, density: 'light', seed: 101 },
    { mode: 'mono', size: 10, density: 'medium', seed: 202 },
    { mode: 'mono', size: 15, density: 'dense', seed: 303 },
    { mode: 'color', size: 5, colorCount: 5, density: 'light', seed: 45 },
    { mode: 'color', size: 5, colorCount: 2, density: 'light', seed: 404 },
    { mode: 'color', size: 10, colorCount: 4, density: 'medium', seed: 505 },
    { mode: 'color', size: 15, colorCount: 5, density: 'dense', seed: 606 },
  ];

  for (const cfg of configs) {
    const p1 = N.generateRandomPuzzle(cfg);
    const p2 = N.findPuzzle(p1.id);
    assert.ok(p2, `findPuzzle should resolve random id ${p1.id}`);
    assert.equal(N.isRandomPuzzle(p1.id), true);
    assert.deepEqual(JSON.parse(JSON.stringify(p2.rows)), JSON.parse(JSON.stringify(p1.rows)));
    assert.equal(p1.rows.length, cfg.size);
    for (const row of p1.rows) assert.equal(row.length, cfg.size);

    const decoded = N.decodeGrid(p1);
    // Every row and column has at least one filled cell
    for (let r = 0; r < cfg.size; r++) {
      let has = false;
      for (let c = 0; c < cfg.size; c++) if (decoded[r * cfg.size + c] > 0) has = true;
      assert.ok(has, `random puzzle ${p1.id} row ${r} is empty`);
    }
    for (let c = 0; c < cfg.size; c++) {
      let has = false;
      for (let r = 0; r < cfg.size; r++) if (decoded[r * cfg.size + c] > 0) has = true;
      assert.ok(has, `random puzzle ${p1.id} col ${c} is empty`);
    }
    // Multicolor puzzles use every palette color at least once
    if (cfg.mode === 'color') {
      assert.equal(p1.palette.length, cfg.colorCount);
      for (let color = 1; color <= cfg.colorCount; color++) {
        assert.ok(decoded.includes(color), `random puzzle ${p1.id} missing color ${color}`);
      }
    }

    // Save and restore random game seamlessly via findPuzzle
    const game = new N.Game(p1);
    game.setCell(0, 1, false);
    const restored = N.Game.restore(JSON.parse(JSON.stringify(game.toJSON())), N.findPuzzle);
    assert.ok(restored);
    assert.equal(restored.puzzle.id, p1.id);
    assert.equal(restored.cells[0], 1);

    // Full solution wins
    const full = new N.Game(p1);
    full.applyBatch(decoded.map((value, index) => ({ index, value })).filter(e => e.value > 0), false);
    assert.equal(full.won, true);
  }

  // Invalid random IDs rejected cleanly
  assert.equal(N.findPuzzle('rand:invalid:10:1:m:1'), undefined);
  assert.equal(N.findPuzzle('rand:mono:10:3:m:1'), undefined);
  assert.equal(N.findPuzzle('rand:color:10:1:m:1'), undefined);
});

