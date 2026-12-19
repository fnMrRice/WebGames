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

test('Zebra: every displayed candidate house admits a layout with the stated evidence', () => {
  const p = Zebra.generate('medium', 'HOUSE7');
  const grid = p.solution.map(() => Array(p.houses ** 2).fill(0));
  const hint = Zebra.getHint({ ...p, solution: [] }, grid);
  assert.equal(p.solution[hint.cat][hint.house], hint.item);
  const proof = [];
  for (const step of hint.steps) {
    proof.push(p.clues[step.clueIndex]);
    const possible = Array.from(hint.initial).filter(house => {
      const test = { kind: 'at_house', c1: hint.cat, v1: hint.item, house };
      return Zebra.countSolutions(p.houses, p.categories, [...proof, test], 1) > 0;
    });
    assert.deepEqual(Array.from(step.candidates), possible);
  }
  assert.deepEqual(Array.from(hint.steps.at(-1).candidates), [hint.house]);
  for (const tx of Object.values(zebraText)) {
    const text = Zebra.formatHint(p, hint, tx);
    assert.ok(!text.includes('{'));
    for (const clue of proof) assert.ok(text.includes(Zebra.formatClue(p.houses, clue, tx)));
  }
  const wrong = (hint.house + 1) % p.houses;
  grid[hint.cat][wrong * p.houses + hint.item] = 1;
  grid[hint.cat][hint.house * p.houses + hint.item] = 2;
  const correction = Zebra.getHint(p, grid);
  assert.equal(correction.wrongHouse, wrong);
  assert.equal(correction.house, hint.house);
  assert.equal(Zebra.getHint({ ...p, clues: [] }, grid), null);
});
