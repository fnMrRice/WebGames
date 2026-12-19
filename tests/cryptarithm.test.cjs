const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Cryptarithm = Cryptarithm; this.cryptarithmText = cryptarithmText; this.PuzzleCore = PuzzleCore;', env);
const { Cryptarithm, cryptarithmText } = env;

test('Cryptarithm: SEND + MORE = MONEY has exact unique solution', () => {
  const res = Cryptarithm.countSolutions('SEND', 'MORE', 'MONEY', 2);
  assert.equal(res.count, 1);
  assert.equal(res.sample.S, 9);
  assert.equal(res.sample.E, 5);
  assert.equal(res.sample.N, 6);
  assert.equal(res.sample.D, 7);
  assert.equal(res.sample.M, 1);
  assert.equal(res.sample.O, 0);
  assert.equal(res.sample.R, 8);
  assert.equal(res.sample.Y, 2);
});

test('Cryptarithm: generates unique solvable puzzles for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Cryptarithm.generate(diff, 'ALP42');
    const res = Cryptarithm.countSolutions(p.word1, p.word2, p.result, 2);
    assert.equal(res.count, 1, `Expected unique solution for ${diff}`);

    const v = Cryptarithm.validate(p, p.solution);
    assert.equal(v.solved, true);
    assert.equal(v.conflictCount, 0);
  }
});

test('Cryptarithm: deterministic and provides valid hints', () => {
  const a = Cryptarithm.generate('easy', 'CODE9');
  const b = Cryptarithm.generate('easy', 'CODE9');
  assert.equal(a.word1, b.word1);
  assert.equal(a.word2, b.word2);
  assert.equal(a.result, b.result);

  const h = Cryptarithm.getHint(a, {});
  assert.ok(h);
  assert.equal(h.digit, a.solution[h.letter]);
});

test('Cryptarithm: proves the extra leading digit and shows carries from partial sums', () => {
  const p = Cryptarithm.generate('hard', 'MONEY');
  const withoutAnswer = { ...p, solution: {} };
  const leading = Cryptarithm.getHint(withoutAnswer, {});
  assert.equal(leading.letter, 'M');
  assert.equal(leading.digit, 1);
  const mapping = { ...p.solution };
  delete mapping.D;
  const units = Cryptarithm.getHint(withoutAnswer, mapping);
  assert.equal(units.letter, 'D');
  assert.equal(units.steps.length, 1);
  assert.equal(units.steps[0].equation, 'D + 5 = 2 + 10×c1');
  assert.deepEqual(Array.from(units.steps[0].carries), [1]);
  assert.deepEqual(Array.from(units.steps[0].candidates), [7]);
  for (const tx of Object.values(cryptarithmText)) {
    assert.ok(Cryptarithm.formatHint(leading, tx).includes('9 + 9 + 1 = 19'));
    const text = Cryptarithm.formatHint(units, tx);
    assert.ok(text.includes(units.steps[0].equation) && !text.includes('{'));
  }
  const fix = Cryptarithm.getHint(withoutAnswer, { E: 1 });
  assert.ok(fix.correcting);
  assert.equal(fix.letter, 'E');
  assert.equal(fix.digit, 5);
  assert.ok(fix.steps[0].candidates.length > 1);
  assert.deepEqual(Array.from(fix.steps.at(-1).candidates), [5]);
  assert.equal(Cryptarithm.getHint(withoutAnswer, p.solution), null);
});
