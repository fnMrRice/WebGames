const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Fifteen = Fifteen; this.PuzzleCore = PuzzleCore;', env);
const { Fifteen } = env;

test('Fifteen: generates solvable puzzles across all sizes and slides properly', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Fifteen.generate(diff, 'FIF42');
    assert.equal(Fifteen.isSolved(p.initial), false);
    assert.equal(Fifteen.isSolvable(p.size, p.initial), true, `Board must be solvable for ${diff}`);

    const hint = Fifteen.getHintTile(p.size, p.initial);
    assert.ok(hint >= 0 && hint < p.size * p.size);
    const next = Fifteen.slideAt(p.size, p.initial, hint);
    assert.ok(next);
    assert.equal(Fifteen.isSolvable(p.size, next), true);
  }
});

test('Fifteen: multi-tile line slide works in one click', () => {
  const b = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const slid = Fifteen.slideAt(3, b, 6); // slide 7 and 8 right
  assert.deepEqual(Array.from(slid), [1, 2, 3, 4, 5, 6, 0, 7, 8]);
});
