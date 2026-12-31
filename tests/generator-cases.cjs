const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function partnerGrid(p) {
  const partner = new Array(p.grid.length).fill(-1);
  for (const { a, b } of p.solution) {
    partner[a] = b;
    partner[b] = a;
  }
  return partner;
}

const marks = p => p.solution.map(on => on ? 1 : 0);

// Arguments for countSolutions, followed by the conversion from the reference
// solution to player input when the two representations differ.
const cases = {
  Bridges: [p => [p.islands, p.edges, p.crosses]],
  Calcudoku: [p => [p.size, p.cages]],
  CrossSums: [p => [p.width, p.height, p.solid, p.runs]],
  Dominosa: [p => [p.maxNum, p.width, p.height, p.grid], partnerGrid],
  Filling: [p => [p.width, p.height, p.givens, p.maxDigit]],
  Galaxies: [p => [p.width, p.height, p.dots], p => p.solutionEdges],
  Islands: [p => [p.width, p.height, p.clues], marks],
  LightUp: [p => [p.width, p.height, p.cells], marks],
  Loopy: [p => [p.width, p.height, p.clues], marks],
  Magnets: [p => [p.width, p.height, p.slots, p.rowPos, p.rowNeg, p.colPos, p.colNeg]],
  Mosaic: [p => [p.width, p.height, p.clues], p => p.solution.map(on => on ? 1 : 2)],
  Palisade: [p => [p.width, p.height, p.regionSize, p.clues], p => p.solutionWalls],
  Pearl: [p => [p.width, p.height, p.pearls], marks],
  RangePuzzle: [p => [p.width, p.height, p.clues]],
  Rectangles: [p => [p.width, p.height, p.clues]],
  Signpost: [p => [p.width, p.height, p.dirs, p.givens], p => p.solutionNext],
  Singles: [p => [p.size, p.numbers], marks],
  Stars: [p => [p.size, p.regions], marks],
  Tents: [p => [p.width, p.height, p.trees, p.rowClues, p.colClues], marks],
  Towers: [p => [p.size, p.top, p.bottom, p.left, p.right, p.givens]],
  Tracks: [p => [p.width, p.height, p.start, p.end, p.rowClues, p.colClues, p.lockedEdges], marks],
  Undead: [p => [p.width, p.height, p.mirrors, p.top, p.right, p.bottom, p.left, p.totals]],
  Unequal: [p => [p.size, p.givens, p.hSigns, p.vSigns]],
  Unruly: [p => [p.size, p.givens]],
};

const source = fs.readFileSync(require.resolve('../dist/test/engines.js'), 'utf8');
const games = vm.runInNewContext(source + '\n({' + Object.keys(cases).join(',') + '})');

function verify(name, puzzle) {
  const game = games[name];
  const [args, answer = p => p.solution] = cases[name];
  const result = game.countSolutions(...args(puzzle), 2, 100000);
  assert.equal(result.truncated, false, 'solution search truncated');
  assert.equal(result.count, 1, 'expected a unique solution');
  const status = (game.evaluate ?? game.validate)(puzzle, answer(puzzle));
  assert.equal(status.solved, true, 'reference answer did not solve the puzzle');
  assert.equal(status.errorCount, 0);
  if (name === 'Towers' || name === 'Unequal') assert.ok(puzzle.givens.includes(0));
  if (name === 'Undead') assert.ok(puzzle.totals.every(n => n > 0));
  if (name === 'Pearl' || name === 'Loopy') {
    assert.equal(game.isSingleClosedLoop(puzzle.width, puzzle.height, puzzle.solution), true);
  }
}

module.exports = { games, verify };
