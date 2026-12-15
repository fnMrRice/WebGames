const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Clues = Clues; this.cluesText = cluesText; this.PuzzleCore = PuzzleCore;', env);
const { Clues, cluesText } = env;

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
