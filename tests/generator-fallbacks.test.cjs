const test = require('node:test');
const assert = require('node:assert/strict');
const { games, verify } = require('./generator-cases.cjs');

for (const [name, game] of Object.entries(games)) {
  if (name === 'Unruly') continue; // This generator never retries.
  for (const difficulty of ['easy', 'medium', 'hard']) {
    test(`${name} ${difficulty} stays unique when the generation budget runs out`, () => {
      for (const seed of ['RESERVE1', 'RESERVE2', 'RESERVE3']) {
        const puzzle = game.generate(difficulty, seed, 0);
        assert.deepEqual(game.generate(difficulty, seed, 0), puzzle);
        assert.equal(puzzle.seed, seed);
        assert.equal(puzzle.difficulty, difficulty);
        verify(name, puzzle);
      }
    });
  }
}

test('Stars hard CASE1 has a single solution with the default budget', () => {
  verify('Stars', games.Stars.generate('hard', 'CASE1'));
});

test('Singles counts optional shades even when no number is repeated', () => {
  // A 2x2 Latin square can remain white or have any one of its four corners shaded.
  const result = games.Singles.countSolutions(2, [1, 2, 2, 1], 6);
  assert.equal(result.truncated, false);
  assert.equal(result.count, 5);
});
