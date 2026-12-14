const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const library = require('sudoku');

const code = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const { Sudoku, Session, bank, difficultyOf, detectLanguage, messages } =
  vm.runInNewContext(code.split('const prefs =')[0] +
    '\n({Sudoku, Session, bank, difficultyOf, detectLanguage, messages})', { TextEncoder });

test('numbered seeds round-trip every rating and grid, including old saves', () => {
  for (const entry of bank) {
    const game = new Session(entry);
    assert.equal(Session.fromSeed(game.seed).entry, entry);
    const old = JSON.parse(JSON.stringify(game));
    delete old.seed;
    assert.equal(Session.restore(old).seed, game.seed);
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
    assert.equal(first.entry,second.entry);
    assert.deepEqual(first.solution,second.solution);
    assert.deepEqual(second.step.values,first.clues);
  }
  assert.equal(Session.fromSeed('é').entry,Session.fromSeed('e\u0301').entry);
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
  assert.deepEqual(new Set(bank.map(difficultyOf)),new Set([0,1,2]));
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
  const s = new Session(bank[0]);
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
  const s = new Session(bank[0]);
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
  const s = new Session(bank[0]);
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

test('advanceToMidgame deterministically fills requested fraction without winning or marking assisted', () => {
  const a = Session.fromSeed('S-010', 'sudoku');
  const b = Session.fromSeed('S-010', 'sudoku');
  const blanks = a.clues.filter(v => v === 0).length;
  assert.ok(a.advanceToMidgame(0.5, true));
  assert.ok(b.advanceToMidgame(0.5, true));
  assert.deepEqual(a.step.values, b.step.values);
  assert.deepEqual(a.step.notes, b.step.notes);
  const remaining = a.step.values.filter(v => v === 0).length;
  assert.equal(blanks - remaining, Math.round(blanks * 0.5));
  assert.equal(a.won, false);
  assert.equal(a.started, true);
  assert.equal(a.assisted, false);
  assert.equal(a.step.values[a.step.selected], 0);
  for (let i = 0; i < 81; i++) {
    if (a.step.values[i]) {
      assert.equal(a.step.values[i], a.solution[i]);
      assert.equal(a.step.notes[i], 0);
    } else {
      assert.equal(a.step.notes[i], a.candidateMask(i));
    }
  }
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
