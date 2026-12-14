const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Zebra = Zebra; this.zebraText = zebraText; this.PuzzleCore = PuzzleCore;', env);
const { Zebra, zebraText } = env;

test('Zebra: generates uniquely solvable logic grid puzzles across all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Zebra.generate(diff, 'ZEB42');
    const cnt = Zebra.countSolutions(p.houses, p.categories, p.clues, 2);
    assert.equal(cnt, 1, `Expected unique solution for ${diff}`);

    const grid = Array.from({ length: p.categories }, (_, c) => {
      const row = new Array(p.houses * p.houses).fill(0);
      for (let h = 0; h < p.houses; h++) row[h * p.houses + p.solution[c][h]] = 1;
      return row;
    });
    const v = Zebra.validate(p, grid);
    assert.equal(v.solved, true);
    assert.equal(v.conflictCount, 0);
  }
});

test('Zebra: deterministic and formats clues cleanly in all 4 locales', () => {
  const a = Zebra.generate('medium', 'HOUSE7');
  const b = Zebra.generate('medium', 'HOUSE7');
  assert.deepEqual(a.solution.map(r => Array.from(r)), b.solution.map(r => Array.from(r)));

  for (const loc of ['en', 'zh-CN', 'zh-TW', 'ja']) {
    const tx = zebraText[loc];
    for (const cl of a.clues) {
      const text = Zebra.formatClue(a.houses, cl, tx);
      assert.ok(text.length > 4 && !text.includes('{'), `Unreplaced placeholder in ${loc}: ${text}`);
    }
  }
});
