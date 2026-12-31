const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = id => fs.readFileSync(require.resolve('../dist/games/' + id + '.js'), 'utf8');
for (const name of ['Clues', 'Knights', 'Zebra', 'Cryptarithm']) {
  test(name + ' accepts the same seed from a form or a link', () => {
    const game = vm.runInNewContext([read('puzzle-core'), read('deduction-shell'), read(name.toLowerCase()), name].join('\n'),
      { performance, registerBundle() {} });
    const puzzle = game.generate('easy', ' abc ');
    assert.equal(puzzle.seed, 'ABC');
    assert.deepEqual(puzzle, game.generate('easy', 'ABC'));
  });
}
