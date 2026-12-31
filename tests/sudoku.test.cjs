const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const library = require('sudoku');

const code = require('./sudoku-fixtures.cjs') + fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const { Sudoku, Session, bank, difficultyOf, detectLanguage, messages } =
  vm.runInNewContext(code.split('const prefs =')[0] +
    '\n({Sudoku, Session, bank, difficultyOf, detectLanguage, messages})', { TextEncoder });

test('generated puzzles have unique solutions and reproducible ratings beyond the old bank', () => {
  const grids = new Set(bank.map(e => e[0]));
  const levels = new Set();
  for (let i = 0; i < 36; i++) {
    const game = Session.fromSeed('sample-' + i);
    assert.ok(!grids.has(game.entry[0]));
    grids.add(game.entry[0]);
    levels.add(difficultyOf(game.entry));
    const grid = game.clues.slice(), steps = [0,0,0];
    const independent = library.solvepuzzle(Array.from(grid,n => n ? n - 1 : null));
    assert.equal(independent.map(n => n + 1).join(''),game.solution.join(''));
    while (grid.includes(0)) {
      const h = Sudoku.hint(grid, game.solution, 0);
      steps[h.type === 'trial' ? 2 : h.type === 'single' ? 0 : 1]++;
      grid[h.i] = h.n;
    }
    assert.deepEqual(steps, Array.from(game.entry.slice(1)));
  }
  assert.deepEqual(levels, new Set([0,1,2]));
  const old = new Session(bank[0], 'S-001');
  assert.notEqual(Session.fromSeed(old.seed).entry[0], old.entry[0]);
  assert.equal(Session.restore(JSON.parse(JSON.stringify(old))), undefined);
});

test('automatic seeds reproduce the requested difficulty and skip the current puzzle', () => {
  for (const variant of ['sudoku', 'jigsaw']) {
    for (const level of [0, 1, 2]) {
      const first = Session.fresh(level, undefined, variant);
      const next = Session.fresh(level, first.entry);
      assert.notEqual(first.entry[0], next.entry[0]);
      for (const game of [first, next]) {
        assert.match(game.seed, /^[A-HJ-NP-Z2-9]{6}$/);
        assert.equal(difficultyOf(game.entry), level);
        assert.deepEqual(Session.fromSeed(game.seed, variant).entry, game.entry);
        assert.equal(Session.restore(JSON.parse(JSON.stringify(game)), variant).seed, game.seed);
      }
    }
  }
});

test('custom seeds reproduce clues, solution and difficulty independent of progress', () => {
  assert.equal(Session.fromSeed('  '),undefined);
  for (const seed of ['0','123456','山水🌱','S-480','winter 09']) {
    const first = Session.fromSeed(seed);
    first.input(1);
    const restored = Session.restore(JSON.parse(JSON.stringify(first)));
    assert.equal(restored.seed, seed);
    const second = Session.fromSeed('  ' + seed + '  ');
    assert.deepEqual(first.entry,second.entry);
    assert.deepEqual(first.solution,second.solution);
    assert.deepEqual(second.step.values,first.clues);
  }
  assert.deepEqual(Session.fromSeed('é').entry,Session.fromSeed('e\u0301').entry);
});

test('saved and live Sudoku progress agree after notes, completion and reset', () => {
  for (const variant of ['sudoku', 'jigsaw']) {
    const game = Session.fromSeed('demo1', variant);
    const check = (g, expected) => {
      assert.equal(g.resumable, expected);
      assert.equal(JSON.parse(JSON.stringify(g)).resumable, expected);
    };
    check(game, false);
    game.autoNotes();
    check(game, true);
    game.step.values = [...game.solution];
    check(game, false);
    check(game.reset(), false);
  }
});

test('reset returns a pristine session with the same seed, clues and ratings', () => {
  const game = Session.fromSeed('复盘');
  game.input(game.solution[game.step.selected]);
  game.step.selected = game.step.values.indexOf(0);
  game.pencil = true;
  game.input(2);
  game.elapsed = 24680;
  const replay = game.reset();
  assert.equal(replay.entry,game.entry);
  assert.deepEqual(replay,Session.fromSeed('复盘'));
  const saved = JSON.stringify(replay);
  assert.equal(JSON.stringify(Session.restore(JSON.parse(saved))),saved);
});

test('all rated puzzles are unique, solvable and consistent with the independent solver', () => {
  assert.ok(bank.length >= 3);
  assert.equal(new Set(bank.map(p => p[0])).size, bank.length);
  for (const entry of bank) {
    const [grid,se,hd,rp] = entry;
    assert.match(grid,/^[0-9]{81}$/);
    assert.ok(se > 0 && hd > 0 && rp >= 0 && Number.isInteger(rp * 16));
    const s = new Session(entry); // rejects any non-unique puzzle
    const independent = library.solvepuzzle(Array.from(s.clues,n => n ? n - 1 : null));
    assert.equal(independent.map(n => n + 1).join(''),s.solution.join(''));
  }
});

test('hints finish the entire bank one justified cell at a time', () => {
  const kinds = new Set();
  let steps = 0;
  for (const entry of bank) {
    const s = new Session(entry);
    for (let i = 0; !s.won && i < 81; i++) {
      const grid = s.step.values;
      const hint = Sudoku.hint(grid,s.solution,s.step.selected);
      const { type, n, i: index } = hint;
      kinds.add(type);
      assert.equal(grid[index], 0);
      assert.equal(n,s.solution[index]);
      const candidates = Sudoku.candidates(grid,index);
      if (type === 'single') assert.equal(candidates.length,1);
      else if (type === 'trial') {
        assert.equal(hint.rejected.length,candidates.length - 1);
        for (const value of hint.rejected) {
          const trial = Array.from(grid,n => n ? n-1 : null);
          trial[index] = value - 1;
          assert.equal(library.solvepuzzle(trial),null);
        }
      } else {
        const group = Sudoku[type];
        assert.equal(group(index) + 1, hint.group);
        assert.equal(grid.filter((v,j) => !v && group(j) === group(index) &&
          Sudoku.candidates(grid,j).includes(n)).length,1);
      }
      s.step.selected = index;
      assert.ok(s.input(n,true));
      steps++;
    }
    assert.ok(s.won);
    assert.equal(Sudoku.hint(s.step.values,s.solution,0),null);
    assert.equal(s.entry,entry);
  }
  assert.deepEqual(kinds,new Set(['single','row','col','box','trial']));
  console.log('Verified',steps,'steps on',bank.length,'puzzles');
});

test('one-click notes use only visible digits, undo in one step and skip redundant writes', () => {
  const s = Session.fromSeed('S-012');
  const {values,selected} = s.step;
  const wrong = s.solution[selected] % 9 + 1;
  s.input(wrong);
  s.step.selected = values.indexOf(0);
  s.pencil = true;
  s.input(7);
  const before = JSON.stringify(s);
  assert.ok(s.autoNotes());
  assert.equal(s.autoNotes(), false);
  assert.equal(s.pencil,true);
  assert.equal(values[selected],wrong);
  for (const [i, v] of values.entries()) {
    const forbidden = new Set(values.filter((_,j) => Math.floor(i/9) === Math.floor(j/9) ||
      i%9 === j%9 || (Math.floor(i/27) === Math.floor(j/27) && Math.floor(i%9/3) === Math.floor(j%9/3))));
    for (let n = 1; n <= 9; n++) {
      assert.equal(Boolean(s.step.notes[i] & (1 << n)), !v && !forbidden.has(n));
    }
  }
  const restored = Session.restore(JSON.parse(JSON.stringify(s)));
  restored.undo();
  assert.equal(restored.assisted,true);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)),{...JSON.parse(before), assisted:true});
});

test('notes, peer cleanup, full undo and persisted history', () => {
  const s = Session.fromSeed('notes');
  const i = s.step.selected, n = s.solution[i];
  const j = Sudoku.peers[i].find(p => !s.clues[p]);
  s.pencil = true;
  s.step.selected = j;
  s.input(n);
  s.input(n % 9 + 1);
  const notes = s.step.notes[j];
  s.step.selected = i;
  s.input(n);
  assert.ok(s.input(n,true));
  assert.equal(s.step.notes[i],0);
  assert.equal(s.step.notes[j],notes & ~(1 << n));
  const saved = Session.restore(JSON.parse(JSON.stringify(s)));
  saved.undo();
  assert.equal(saved.step.values[i],0);
  assert.equal(saved.step.notes[j],notes);
  assert.equal(saved.step.notes[i],1 << n);
  saved.undo();
  assert.equal(saved.step.notes[i],0);
  saved.undo();
  saved.undo();
  assert.equal(saved.step.notes[j],0);
  assert.equal(saved.history.length,0);
  saved.step.selected = saved.clues.findIndex(Boolean);
  assert.equal(saved.input(0),false);
  assert.equal(saved.input(9),false);
  assert.equal(Session.restore({id:bank[0][0],step:{}}),undefined);
});

test('invalid entries trigger a correction before deductions', () => {
  const s = Session.fresh(2);
  const i = s.step.selected;
  const n = s.solution[i] % 9 + 1;
  s.input(n);
  const error = Sudoku.hint(s.step.values,s.solution,0);
  assert.equal(error.type,'error');
  assert.equal(error.i,i);
  s.input(0,true);
  assert.notEqual(Sudoku.hint(s.step.values,s.solution,i).type,'error');
  s.undo();
  assert.equal(s.step.values[i],n);
});

test('cell coloring supports setting, clearing, undo, restore and reset', () => {
  const s = Session.fromSeed('notes');
  const clueIdx = s.clues.findIndex(Boolean);
  const blankIdx = s.clues.indexOf(0);
  assert.equal(s.hasColors(), false);
  assert.equal(s.setColor(0, blankIdx), false);
  assert.equal(s.setColor(7, blankIdx), false);
  assert.ok(s.setColor(2, clueIdx));
  assert.ok(s.setColor(5, blankIdx));
  assert.equal(s.setColor(5, blankIdx), false);
  assert.equal(s.colorAt(clueIdx), 2);
  assert.equal(s.colorAt(blankIdx), 5);
  assert.equal(s.hasColors(), true);
  assert.equal(s.assisted, false);

  const restored = Session.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.colorAt(clueIdx), 2);
  assert.equal(restored.colorAt(blankIdx), 5);

  assert.ok(restored.setColor(0, clueIdx));
  assert.equal(restored.colorAt(clueIdx), 0);
  assert.equal(restored.hasColors(), true);

  assert.ok(restored.clearColors());
  assert.equal(restored.hasColors(), false);
  assert.equal(restored.clearColors(), false);

  restored.undo();
  assert.equal(restored.colorAt(blankIdx), 5);
  assert.equal(restored.colorAt(clueIdx), 0);
  restored.undo();
  assert.equal(restored.colorAt(clueIdx), 2);

  assert.equal(restored.reset().hasColors(), false);
  const corrupted = JSON.parse(JSON.stringify(s));
  corrupted.step.colors[0] = 9;
  assert.equal(Session.restore(corrupted), undefined);
});

test('forceValue fills a cell directly even while pencil mode is active without marking assisted', () => {
  const s = Session.fromSeed('notes');
  const i = s.step.selected;
  const n = s.solution[i];
  s.pencil = true;
  assert.ok(s.input(n));
  assert.equal(s.step.values[i], 0);
  assert.equal(Boolean(s.step.notes[i] & (1 << n)), true);
  assert.ok(s.input(n, false, true));
  assert.equal(s.step.values[i], n);
  assert.equal(s.step.notes[i], 0);
  assert.equal(s.assisted, false);
  assert.equal(s.pencil, true);
});

test('hex+base64 progress codec round-trips values, notes and colors and rejects invalid payloads', () => {
  const s = Session.fromSeed('S-010', 'sudoku');
  const blanks = [];
  for (let i = 0; i < 81; i++) if (!s.clues[i]) blanks.push(i);

  // 1) Values-only encodes to 81-char hex -> base64
  s.step.selected = blanks[0];
  assert.ok(s.input(s.solution[blanks[0]]));
  s.step.selected = blanks[1];
  assert.ok(s.input(s.solution[blanks[1]]));
  const hexValuesOnly = s.toProgressHex();
  assert.equal(hexValuesOnly.length, 81);
  assert.match(hexValuesOnly, /^[0-9]{81}$/);
  const b64ValuesOnly = s.encodeProgress();
  const restored1 = Session.fromSeed('S-010', 'sudoku');
  assert.equal(restored1.applyProgress(b64ValuesOnly), true);
  assert.deepEqual(restored1.step.values, s.step.values);
  assert.equal(restored1.started, true);

  // Also accepts standard base64 of the hex string
  const stdB64 = Buffer.from(hexValuesOnly, 'ascii').toString('base64');
  const restoredStd = Session.fromSeed('S-010', 'sudoku');
  assert.equal(restoredStd.applyProgress(stdB64), true);
  assert.deepEqual(restoredStd.step.values, s.step.values);

  // Also accepts raw binary-packed hex bytes -> base64
  const packedBytes = Buffer.from(hexValuesOnly + '0', 'hex').toString('base64');
  const restoredPacked = Session.fromSeed('S-010', 'sudoku');
  assert.equal(restoredPacked.applyProgress(packedBytes), true);
  assert.deepEqual(restoredPacked.step.values, s.step.values);

  // 2) Values + notes + colors round-trip
  s.pencil = true;
  s.step.selected = blanks[2];
  assert.ok(s.input(3));
  assert.ok(s.input(7));
  assert.ok(s.setColor(4, blanks[2]));
  assert.ok(s.setColor(2, blanks[0]));
  const hexFull = s.toProgressHex();
  assert.match(hexFull, /^f3[0-9a-f]+$/);
  const b64Full = s.encodeProgress();
  const restoredFull = Session.fromSeed('S-010', 'sudoku');
  assert.equal(restoredFull.applyProgress(b64Full), true);
  assert.deepEqual(restoredFull.step.values, s.step.values);
  assert.deepEqual(restoredFull.step.notes, s.step.notes);
  assert.deepEqual(restoredFull.step.colors, s.step.colors);

  // 3) Rejects mismatched clue or corrupted payload without mutating
  const wrongSeed = Session.fromSeed('S-011', 'sudoku');
  const before = wrongSeed.step.values.slice();
  assert.equal(wrongSeed.applyProgress(b64Full), false);
  assert.deepEqual(wrongSeed.step.values, before);
  assert.equal(wrongSeed.applyProgress('!!!invalid!!!'), false);
});

test('locale priority, fallbacks and translation placeholders', () => {
  assert.equal(detectLanguage(['fr-FR','zh-HK','en']), 'zh-TW');
  assert.equal(detectLanguage(['zh-Hans-HK']), 'zh-CN');
  assert.equal(detectLanguage(['zh-Hant']), 'zh-TW');
  assert.equal(detectLanguage(['ja-JP']), 'ja');
  assert.equal(detectLanguage(['es']), 'en');
  for (const lang of Object.values(messages)) {
    for (const [k, value] of Object.entries(messages.en)) {
      const slots = text => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
      assert.deepEqual(slots(lang[k]),slots(value),k);
    }
  }
});
