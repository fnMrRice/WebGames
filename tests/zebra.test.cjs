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

test('Zebra reveals one clue at a time and saves the forced house for the last page', () => {
  const p = Zebra.generate('hard', 'AUD0');
  const grid = Array.from({ length: p.categories }, () => Array(p.houses ** 2).fill(0));
  const h = Zebra.getHint({ ...p, solution: [] }, grid);
  assert.ok(h.steps.length > 1);
  for (const tx of Object.values(zebraText)) {
    const pages = Zebra.hintPages(p, h, tx);
    const item = Zebra.itemName(h.cat, h.item, tx);
    const conclusion = tx.hintMsg.replace('{item}', item).replace('{h}', String(h.house + 1));
    assert.equal(pages.length, h.steps.length + 1);
    assert.ok(pages[0].includes(tx.hintGrid));
    h.steps.forEach(({ clueIndex, candidates }, i) => {
      const clue = Zebra.formatClue(p.houses, p.clues[clueIndex], tx);
      assert.ok(pages[i + 1].includes(clue));
      assert.ok(!pages.slice(0, i + 1).join('\n').includes(clue));
      assert.ok(pages[i + 1].includes('[' + candidates.map(n => n + 1).join(', ') + ']'));
      if (i < h.steps.length - 1) assert.ok(candidates.length > 1);
    });
    assert.ok(pages.at(-1).endsWith(conclusion));
    assert.ok(!pages.slice(0, -1).join('\n').includes(conclusion));
    assert.equal(pages.join('\n'), Zebra.formatHint(p, h, tx));
  }
});

test('Zebra keeps a single clue and its correction on one page', () => {
  const p = { houses: 3, categories: 1, clues: [0, 1].map(house =>
    ({ kind: 'at_house', c1: 0, v1: house, c2: 0, v2: 0, house })) };
  const marks = [Array(9).fill(0)];
  for (const mark of [0, 1]) {
    marks[0][3] = mark;
    const h = Zebra.getHint(p, marks);
    assert.equal(h.steps.length, 1);
    assert.equal(Zebra.hintPages(p, h, zebraText.en).length, 1);
    assert.equal(h.wrongHouse, mark ? 1 : null);
  }
});
