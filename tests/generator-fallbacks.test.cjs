const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = id => fs.readFileSync(require.resolve(`../dist/games/${id}.js`), 'utf8');

function engine(name) {
  return vm.runInNewContext([read('puzzles-kit'), read(name.toLowerCase()), name].join('\n'), {
    performance,
    registerBundle() {},
  });
}

function checkUnique(game, args, status) {
  const result = game.countSolutions(...args, 2, 100000);
  assert.equal(result.truncated, false);
  assert.equal(result.count, 1);
  assert.equal(status.solved, true);
  assert.equal(status.errorCount, 0);
}

function testFallback(name, check) {
  const game = engine(name);
  for (const difficulty of ['easy', 'medium', 'hard']) {
    test(`${name} ${difficulty} stays unique when the generation budget runs out`, () => {
      for (const seed of ['RESERVE1', 'RESERVE2', 'RESERVE3']) {
        const puzzle = game.generate(difficulty, seed, 0);
        assert.deepEqual(game.generate(difficulty, seed, 0), puzzle);
        assert.equal(puzzle.seed, seed);
        assert.equal(puzzle.difficulty, difficulty);
        check(game, puzzle);
      }
    });
  }
}

function checkStars(game, p) {
  checkUnique(game, [p.size, p.regions], game.evaluate(p, p.solution.map(on => on ? 1 : 0)));
}

testFallback('Stars', checkStars);

test('Stars hard CASE1 has a single solution with the default budget', () => {
  const game = engine('Stars');
  checkStars(game, game.generate('hard', 'CASE1'));
});

testFallback('Palisade', (game, p) => {
  checkUnique(game, [p.width, p.height, p.regionSize, p.clues], game.validate(p, p.solutionWalls));
});

testFallback('Pearl', (game, p) => {
  assert.equal(game.isSingleClosedLoop(p.width, p.height, p.solution), true);
  checkUnique(game, [p.width, p.height, p.pearls], game.evaluate(p, p.solution.map(on => on ? 1 : 0)));
});

testFallback('Dominosa', (game, p) => {
  const partner = new Array(p.grid.length).fill(-1);
  for (const { a, b } of p.solution) {
    partner[a] = b;
    partner[b] = a;
  }
  checkUnique(game, [p.maxNum, p.width, p.height, p.grid], game.evaluate(p, partner));
});

testFallback('Magnets', (game, p) => {
  checkUnique(game, [p.width, p.height, p.slots, p.rowPos, p.rowNeg, p.colPos, p.colNeg],
    game.evaluate(p, p.solution));
});

testFallback('Singles', (game, p) => {
  checkUnique(game, [p.size, p.numbers], game.evaluate(p, p.solution.map(on => on ? 1 : 0)));
});

test('Singles counts optional shades even when no number is repeated', () => {
  const game = engine('Singles');
  // A 2x2 Latin square can remain white or have any one of its four corners shaded.
  const result = game.countSolutions(2, [1, 2, 2, 1], 6);
  assert.equal(result.truncated, false);
  assert.equal(result.count, 5);
});

testFallback('Undead', (game, p) => {
  assert.ok(p.totals.every(n => n > 0));
  checkUnique(game, [p.width, p.height, p.mirrors, p.top, p.right, p.bottom, p.left, p.totals],
    game.validate(p, p.solution));
});

testFallback('Towers', (game, p) => {
  assert.ok(p.givens.includes(0));
  checkUnique(game, [p.size, p.top, p.bottom, p.left, p.right, p.givens], game.evaluate(p, p.solution));
});

testFallback('Unequal', (game, p) => {
  assert.ok(p.givens.includes(0));
  checkUnique(game, [p.size, p.givens, p.hSigns, p.vSigns], game.evaluate(p, p.solution));
});
