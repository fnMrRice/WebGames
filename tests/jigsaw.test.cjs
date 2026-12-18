const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = require('./sudoku-fixtures.cjs') + fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const {jigsawBank, createSudoku, Session, Sudoku, difficultyOf} = vm.runInNewContext(
  code.split('const prefs =')[0] + '\n({jigsawBank,createSudoku,Session,Sudoku,difficultyOf})', {TextEncoder});
const indices = Array.from({length:81}, (_,i) => i);
const row = i => Math.floor(i / 9), col = i => i % 9;
const adjacent = (i,j) => Math.abs(row(i)-row(j)) + Math.abs(col(i)-col(j)) === 1;
const related = (map,i,j) => row(i) === row(j) || col(i) === col(j) || map[i] === map[j];

// Independent cell-based search, using only the given map and the visible grid.
function countSolutions(grid, map) {
  const peers = indices.map(i => indices.filter(j => j !== i && related(map,i,j)));
  let count = 0;
  function visit() {
    let chosen, best;
    for (const i of indices) {
      if (grid[i]) continue;
      const digits = new Set([1,2,3,4,5,6,7,8,9]);
      for (const p of peers[i]) digits.delete(grid[p]);
      if (digits.size === 0) return;
      if (!best || digits.size < best.size) {
        chosen = i;
        best = digits;
        if (best.size === 1) break;
      }
    }
    if (!best) { count++; return; }
    for (const n of best) {
      grid[chosen] = n;
      visit();
      grid[chosen] = 0;
      if (count > 1) break;
    }
  }
  visit();
  return count;
}

test('invalid maps including disconnected nine-cell regions are rejected', () => {
  assert.throws(() => createSudoku('0'.repeat(81)), /nine connected/);
  assert.throws(() => createSudoku('012'), /region map/);
  const invalid = indices.map(Sudoku.box);
  [invalid[0],invalid[80]] = [invalid[80],invalid[0]];
  assert.throws(() => createSudoku(invalid.join('')), /nine connected/);
});

test('every jigsaw has its own connected partition, unique solution and reproducible steps', () => {
  assert.equal(new Set(jigsawBank.map(e => e[4])).size,jigsawBank.length);
  assert.equal(new Set(jigsawBank.map(e => e[0])).size,jigsawBank.length);
  const counts = [0,0,0];
  let total = 0;
  const generated = Array.from({length: 18}, (_, i) => Session.fromSeed('sample-' + i, 'jigsaw'));
  const layouts = new Set(jigsawBank.map(e => e[4]));
  for (const game of generated) {
    assert.ok(!layouts.has(game.entry[4]));
    layouts.add(game.entry[4]);
    assert.deepEqual(Session.fromSeed(game.seed, 'jigsaw').entry, game.entry);
  }
  for (const entry of [...jigsawBank, ...generated.map(g => g.entry)]) {
    const [clues,singles,hidden,trials,map] = entry;
    const game = new Session(entry);
    if (jigsawBank.includes(entry)) counts[difficultyOf(entry)]++;
    assert.equal(Sudoku.search(game.clues,1).count,0);
    assert.equal(countSolutions(Array.from(clues,Number),map),1);
    for (let id = 0; id < 9; id++) {
      const cells = indices.filter(i => Number(map[i]) === id);
      const reach = new Set([cells[0]]);
      for (const i of reach) for (const j of cells) if (adjacent(i,j)) reach.add(j);
      assert.equal(cells.length,9);
      assert.equal(reach.size,9);
      for (const group of [cells, indices.filter(i => row(i) === id), indices.filter(i => col(i) === id)]) {
        assert.equal(group.map(i => game.solution[i]).sort().join(''),'123456789');
      }
    }
    const steps = [0,0,0];
    while (!game.won) {
      const h = game.rules.hint(game.step.values,game.solution,0);
      assert.ok(h && h.type !== 'error');
      assert.equal(game.step.values[h.i],0);
      assert.equal(h.n,game.solution[h.i]);
      if (h.type === 'box') assert.equal(h.group,Number(map[h.i])+1);
      steps[h.type === 'trial' ? 2 : h.type === 'single' ? 0 : 1]++;
      game.step.selected = h.i;
      assert.ok(game.input(h.n,true));
      total++;
    }
    assert.deepEqual(steps,[singles,hidden,trials]);
  }
  assert.deepEqual(counts,[80,80,80]);
  console.log('Verified',total,'jigsaw steps across',layouts.size,'puzzles');
});

test('jigsaw notes, undo, reset and storage use the correct regions', () => {
  const game = Session.fromSeed('异形🌿','jigsaw');
  const map = game.entry[4];
  const {values} = game.step;
  const i = indices.find(i => !values[i] && indices.some(j => !values[j] &&
    related(map,i,j) && !Sudoku.peers[i].includes(j) && j !== i));
  assert.ok(i !== undefined);
  game.autoNotes();
  for (const j of indices) {
    if (values[j]) continue;
    const excluded = indices.filter(k => related(map,j,k)).map(k => values[k]);
    for (let n = 1; n <= 9; n++) {
      assert.equal(Boolean(game.step.notes[j] & (1<<n)), !excluded.includes(n));
    }
  }
  game.undo();
  game.step.selected = i;
  const n = game.solution[i];
  for (const j of indices) if (!values[j]) game.step.notes[j] = 1 << n;
  game.input(n);
  for (const j of indices) if (!values[j]) {
    assert.equal(game.step.notes[j],related(map,i,j) ? 0 : 1 << n);
  }
  const data = JSON.parse(JSON.stringify(game));
  assert.equal(Session.restore(data,'sudoku'),undefined);
  assert.equal(Session.restore({...data,regions:'bad'},'jigsaw'),undefined);
  const resumed = Session.restore(data,'jigsaw');
  resumed.undo();
  assert.equal(resumed.step.notes[i],1 << n);
  assert.deepEqual(resumed.reset().entry,game.entry);
  assert.equal(resumed.seed,'异形🌿');
  assert.equal(resumed.reset().history.length,0);
});
