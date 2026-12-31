const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../dist/game.js'),'utf8');
const {Session,SudokuRecords,formatDuration} = vm.runInNewContext(
  code.split('const prefs =')[0] + '\n({Session,SudokuRecords,formatDuration})', {TextEncoder});
const saved = data => JSON.parse(JSON.stringify(data));

function solve(game,elapsed) {
  game.pencil = false;
  game.step.values.forEach((v,i) => {
    if (!v) {
      game.step.selected = i;
      assert.ok(game.input(game.solution[i]));
    }
  });
  game.elapsed = elapsed;
  assert.ok(game.won);
  return game;
}

test('imported Sudoku progress stays unranked across undo and reload until reset', () => {
  for (const variant of ['sudoku', 'jigsaw']) {
    const records = new SudokuRecords();
    const source = Session.fromSeed('demo1', variant);
    source.requestHints();
    source.elapsed = 500000;
    const last = source.clues.indexOf(0);
    source.step.values = [...source.solution];
    source.step.values[last] = 0;
    const target = source.reset();
    assert.equal(target.applyProgress('!'), false);
    assert.equal(target.imported, false);
    assert.ok(target.applyProgress(source.encodeProgress()));
    target.input(target.solution[last]);
    target.undo();
    const restored = Session.restore(saved(target), variant);
    assert.equal(records.finish(solve(restored, 1)), undefined);
    assert.deepEqual(saved(records).boards, {});
    assert.equal(records.finish(solve(restored.reset(), 500)).rank, 1);
  }
});

test('assistance is per attempt and survives undo and reload in both variants', () => {
  for (const variant of ['sudoku','jigsaw']) {
    const s = Session.fresh(0,undefined,variant);
    s.pencil = true;
    s.input(2);
    s.undo();
    assert.equal(s.assisted,false);
    assert.ok(s.autoNotes(false));
    assert.equal(s.autoNotes(true),false);
    assert.equal(s.assisted,false);
    s.undo();
    assert.ok(s.autoNotes(true));
    s.undo();
    assert.ok(Session.restore(saved(s),variant).assisted);
    const fresh = s.reset();
    assert.equal(fresh.assisted,false);
    assert.ok(fresh.requestHints().length);
    assert.ok(fresh.assisted && fresh.started);
    assert.equal(fresh.history.length,0);
    assert.ok(fresh.autoNotes(false));
    assert.ok(Session.restore(saved(fresh),variant).assisted);
    const old = saved(s.reset());
    delete old.assisted;
    delete old.recorded;
    assert.equal(Session.restore(old,variant).assisted,false);
  }
});

test('only a first win counts, also after undo and replaying the final move', () => {
  const s = Session.fresh(0);
  const book = new SudokuRecords();
  assert.equal(book.finish(s),undefined);
  assert.equal(book.finish(solve(s,19503)).rank,1);
  s.undo();
  const reloaded = Session.restore(saved(s));
  assert.equal(book.finish(solve(reloaded,22100)),undefined);
  assert.equal(book.finish(solve(reloaded.reset(),14568)).rank,1);
  const board = book.standings('sudoku',0,false);
  assert.equal(board.count,2);
  assert.equal(board.best[0].elapsed,14568);
  assert.equal(formatDuration(14568,true),'00:14.568');
  assert.equal(formatDuration(6123004,true),'102:03.004');
});

test('fastest N per variant, difficulty and assistance, with ties and total counts', () => {
  const records = new SudokuRecords();
  assert.equal(records.capacity,10);
  assert.ok(records.autoAssist);
  assert.ok(records.setCapacity(2));
  records.autoAssist = false;
  for (const variant of ['sudoku','jigsaw']) for (const level of [0,1,2]) for (const assisted of [false,true]) {
    const s = Session.fresh(level,undefined,variant);
    for (const [ms,at,rank] of [[5020,4,1],[5019,3,1],[5019,5,2],[6000,7,0]]) {
      const run = s.reset();
      if (assisted) run.requestHints();
      const finish = records.finish(solve(run,ms), at);
      assert.equal(finish.rank,rank);
      assert.equal(finish.result.seed,s.seed);
    }
    const board = records.standings(variant,level,assisted);
    assert.equal(board.count,4);
    assert.deepEqual(saved(board.best).map(r=>r.finishedAt),[3,5]);
  }
  const restored = SudokuRecords.restore(saved(records));
  assert.equal(restored.autoAssist,false);
  assert.equal(restored.capacity,2);
  assert.deepEqual(saved(restored),saved(records));
  for (const n of [0,101,2.1,NaN]) assert.equal(restored.setCapacity(n),false);
  assert.ok(restored.setCapacity(1));
  const board = restored.standings('jigsaw',2,true);
  assert.equal(board.count,4);
  assert.equal(board.best.length,1);
  assert.equal(board.best[0].finishedAt,3);
});

test('unreadable records cannot corrupt settings or other leaderboards', () => {
  const good = {elapsed:61110,seed:'test',finishedAt:875};
  const records = SudokuRecords.restore({limit:-3,boards:{
    'sudoku.1.clear': {best:[null,{},good,{...good,elapsed:-10}],count:'bad'},
    'jigsaw.2.assisted': false
  }});
  assert.equal(records.capacity,10);
  assert.deepEqual(saved(records.standings('sudoku',1,false)),{count:1,best:[good]});
  assert.equal(records.standings('jigsaw',2,true).count,0);
});
