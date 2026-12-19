const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Hexcells, hexcellsText, explainHexcellsHint, locales })', { Math });
const H = env.Hexcells;

test('clue proofs use only visible facts and distinguish count, pattern, overlap and search', () => {
  const check = (size, totalBlue, specs, kind, cell, action) => {
    const cells = Array.from({ length: size }, (_, id) => ({
      id, q: id, r: 0, get isBlue() { throw new Error('hidden color read'); },
    }));
    const lines = specs.map(([ids, count, rule = 'plain'], id) => ({
      id, cells: ids, steps: ids.map((_, i) => i), count, kind: rule,
    }));
    const d = H.findDeduction({ cells, lines, totalBlue }, H.buildTopology(cells), new Set());
    assert.equal(d.reason.kind, kind);
    assert.equal(d.cellId, cell);
    assert.equal(d.action, action);
    for (const locale of env.locales) {
      const text = env.explainHexcellsHint(d, locale);
      assert.ok(text.length > 20 && /\d/.test(text) && !/undefined|\{\w+\}/.test(text), text);
    }
    return d.reason;
  };
  check(3, 0, [], 'count', 0, 'black');
  check(3, 1, [[[1], 1]], 'count', 1, 'blue');
  assert.equal(check(3, 2, [[[0, 1, 2], 2, 'contiguous']], 'pattern', 1, 'blue').placements, 2);
  assert.equal(check(3, 2, [[[0, 1, 2], 2, 'separated']], 'pattern', 0, 'blue').placements, 1);
  check(3, 1, [[[0, 1], 1], [[0, 1, 2], 1]], 'difference', 2, 'black');
  check(3, 2, [[[0, 1], 1], [[0, 1, 2], 2]], 'difference', 2, 'blue');
  const proof = check(3, 2, [[[0, 1], 1], [[1, 2], 1]], 'component', 1, 'black');
  assert.equal(proof.placements, 1);
  assert.equal(proof.min, 2);
});

test('ring and line contiguity helpers handle wrap-around and gaps accurately', () => {
  assert.equal(H.isRingContiguous([0, 1, 2]), true);
  assert.equal(H.isRingContiguous([5, 0, 1]), true); // wrap around 5 -> 0 -> 1
  assert.equal(H.isRingContiguous([0, 2]), false);
  assert.equal(H.isRingContiguous([0, 1, 3, 4]), false);

  assert.equal(H.isLineContiguous([0, 1, 2]), true);
  assert.equal(H.isLineContiguous([2, 3]), true);
  assert.equal(H.isLineContiguous([0, 2]), false); // hole or black cell between step 0 and 2
});

test('all difficulties generate deterministic, clue-consistent, 100% logically solvable puzzles', () => {
  const seeds = ['NEON01', 'HEX42', 'STAR99', 'PULSE7'];
  for (const diff of H.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = H.generate(diff, seed);
      const p2 = H.generate(diff, seed);
      assert.deepEqual(p1, p2, 'same seed should reproduce identical puzzle');

      // Verify totalBlue matches actual blue cells
      const actualBlue = p1.cells.filter(c => c.isBlue).length;
      assert.equal(p1.totalBlue, actualBlue);

      // Verify every clue matches ground truth
      const topo = H.buildTopology(p1.cells);
      for (const c of p1.cells) {
        if (c.neighborClue) {
          assert.equal(c.isBlue, false);
          const blueSlots = topo.neighbors[c.id].filter(nb => p1.cells[nb.id].isBlue).map(nb => nb.slot);
          assert.equal(c.neighborClue.count, blueSlots.length);
          if (c.neighborClue.kind === 'contiguous') assert.equal(H.isRingContiguous(blueSlots), true);
          if (c.neighborClue.kind === 'separated') assert.equal(H.isRingContiguous(blueSlots), false);
        }
        if (c.flowerClue !== null) {
          assert.equal(c.isBlue, true);
          const count = topo.flowers[c.id].filter(id => p1.cells[id].isBlue).length;
          assert.equal(c.flowerClue, count);
        }
      }
      for (const line of p1.lines) {
        const blueSteps = [];
        for (let i = 0; i < line.cells.length; i++) {
          if (p1.cells[line.cells[i]].isBlue) blueSteps.push(line.steps[i]);
        }
        assert.equal(line.count, blueSteps.length);
        if (line.kind === 'contiguous') assert.equal(H.isLineContiguous(blueSteps), true);
        if (line.kind === 'separated') assert.equal(H.isLineContiguous(blueSteps), false);
      }

      // Verify 100% no-guess logical solvability
      const res = H.solveLogical(p1, topo);
      assert.equal(res.solved, true, `${diff}:${seed} must be logically solvable without guessing`);
    }
  }
});

test('interactive game tracks mistakes, hints solve to completion, and save/restore round-trips', () => {
  const game = new H.Game('medium', 'DEMO88');
  assert.equal(game.won, false);
  assert.equal(game.mistakes, 0);

  // Trigger one deliberate mistake on a hidden cell
  const hidden = game.puzzle.cells.find(c => !game.revealed.has(c.id));
  assert.ok(hidden);
  const wrongAction = hidden.isBlue ? 'black' : 'blue';
  assert.equal(game.act(hidden.id, wrongAction), 'wrong');
  assert.equal(game.mistakes, 1);
  assert.equal(game.revealed.has(hidden.id), false);

  // Toggle dim on first line if present
  if (game.puzzle.lines.length > 0) {
    game.toggleDimLine(0);
    assert.equal(game.dimmedLines.has(0), true);
  }

  // Round-trip serialization
  const raw = JSON.parse(JSON.stringify(game.toJSON()));
  const restored = H.Game.restore(raw);
  assert.ok(restored);
  assert.equal(restored.mistakes, 1);
  assert.equal(restored.puzzle.seed, game.puzzle.seed);
  if (game.puzzle.lines.length > 0) assert.equal(restored.dimmedLines.has(0), true);

  // Corrupted saves are rejected
  assert.equal(H.Game.restore(null), null);
  assert.equal(H.Game.restore({ v: 1, difficulty: 'bogus', seed: 'A', revealed: [] }), null);
  assert.equal(H.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', revealed: [9999] }), null);

  // Hints solve the entire restored game with zero additional mistakes
  while (!restored.won) {
    const step = restored.hint();
    assert.ok(step, 'hint must always find a valid logical move');
    assert.equal(restored.act(step.cellId, step.action), 'ok');
  }
  assert.equal(restored.won, true);
  assert.equal(restored.remainingBlue, 0);
  assert.equal(restored.mistakes, 1);

  // Reset restores initial state
  restored.reset();
  assert.equal(restored.won, false);
  assert.equal(restored.mistakes, 0);
  assert.equal(restored.started, false);
});

test('autoRevealSatisfied only opens remaining black cells of satisfied clues', () => {
  const game = new H.Game('medium', 'DEMO88');
  // Find a line clue that has at least 1 blue cell and 1 hidden black cell
  const line = game.puzzle.lines.find(l =>
    l.count > 0 && l.cells.some(id => !game.revealed.has(id) && !game.puzzle.cells[id].isBlue)
  );
  assert.ok(line, 'expected a line with hidden black cells');

  // Reveal all blue cells along that line
  for (const id of line.cells) {
    if (game.puzzle.cells[id].isBlue) game.revealed.add(id);
  }
  const opened = game.autoRevealSatisfied();
  assert.ok(opened.length > 0, 'should auto-open remaining black cells on satisfied line');
  for (const id of opened) {
    assert.equal(game.puzzle.cells[id].isBlue, false, 'autoRevealSatisfied must never reveal blue cells');
    assert.equal(game.revealed.has(id), true);
  }
  assert.equal(game.isLineComplete(line.id), true, 'satisfied line should now be fully revealed and dimmed');
});

test('hexcells translations provide complete keys for all four locales', () => {
  const baseKeys = Object.keys(env.hexcellsText.en).sort();
  for (const locale of env.locales) {
    assert.deepEqual(Object.keys(env.hexcellsText[locale]).sort(), baseKeys, `missing keys in ${locale}`);
  }
});
