const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Clues = Clues; this.cluesText = cluesText; this.PuzzleCore = PuzzleCore;', env);
const { Clues, cluesText } = env;

test('Clues: easy seeds produce varied cases that remain solvable without guessing', () => {
  const cases = new Set();
  for (let i = 0; i < 12; i++) {
    const puzzle = Clues.generate('easy', 'CASE' + i);
    assert.ok(Clues.verifyNoGuess(puzzle));
    cases.add(JSON.stringify([puzzle.solutionMask, puzzle.initialRevealed, puzzle.clues]));
  }
  assert.ok(cases.size >= 6, 'easy generation should not collapse to the fixed fallback');
});

test('Clues: generates 100% no-guess logically solvable cases across all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Clues.generate(diff, 'CASE42');
    assert.equal(Clues.verifyNoGuess(p), true, `Expected 100% pure-logic no-guess solvability for ${diff}`);
    // Every clue must be truthful in solutionMask
    for (let i = 0; i < p.clues.length; i++) {
      assert.equal(Clues.evalClue(p.cols, p.rows, p.clues[i], p.solutionMask), true, `Clue ${i} must be true`);
    }
    if (diff !== 'easy') {
      assert.equal(p.initialRevealed.length, 2, `Expected 2 starting cards for multi-clue synergy on ${diff}`);
    }
  }
});

test('Clues: deterministic with same seed and renders readable clues in all 4 locales', () => {
  const a = Clues.generate('easy', 'ZEBRA7');
  const b = Clues.generate('easy', 'ZEBRA7');
  assert.equal(a.solutionMask, b.solutionMask);
  assert.deepEqual(Array.from(a.initialRevealed), Array.from(b.initialRevealed));

  for (const loc of ['en', 'zh-CN', 'zh-TW', 'ja']) {
    const tx = cluesText[loc];
    assert.ok(tx);
    for (const clue of a.clues) {
      const text = Clues.formatClue(a.cols, clue, tx);
      assert.ok(text.length > 4 && !text.includes('{'), `Unreplaced placeholder in ${loc}: ${text}`);
    }
  }
});

test('Clues: revealed evidence alone refutes the opposite identity step by step', () => {
  const p = Clues.generate('hard', 'CASE42');
  const revealed = p.clues.map((_, i) => p.initialRevealed.includes(i));
  const known = p.initialRevealed.reduce((mask, i) => mask | (1 << i), 0);
  const hint = Clues.getHint(p, revealed);
  assert.ok(hint && hint.steps.length);
  const hiddenChanged = { ...p, solutionMask: p.solutionMask ^ ~known,
    clues: p.clues.map((cl, i) => revealed[i] ? cl : null) };
  assert.deepEqual(Clues.getHint(hiddenChanged, revealed), hint);
  assert.equal(hint.isCriminal, Boolean(p.solutionMask & (1 << hint.index)));
  let worlds = Array.from({ length: 1 << p.clues.length }, (_, w) => w).filter(w =>
    (w & known) === (p.solutionMask & known) && Boolean(w & (1 << hint.index)) !== hint.isCriminal);
  assert.equal(worlds.length, hint.initial);
  for (const step of hint.steps) {
    assert.ok(revealed[step.index]);
    assert.ok(step.remaining < worlds.length);
    worlds = worlds.filter(w => Clues.evalClue(p.cols, p.rows, p.clues[step.index], w));
    assert.equal(worlds.length, step.remaining);
  }
  assert.equal(worlds.length, 0);
  for (const tx of Object.values(cluesText)) {
    const text = Clues.formatHint(p, hint, tx);
    assert.ok(!text.includes('{'));
    for (const step of hint.steps) assert.ok(text.includes(Clues.formatClue(p.cols, p.clues[step.index], tx)));
  }
  assert.equal(Clues.getHint(p, revealed.fill(false)), null);
});
