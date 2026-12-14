const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const {Session,bank,jigsawBank} = vm.runInNewContext(
  code.split('const prefs =')[0] + '\n({Session,bank,jigsawBank})', {TextEncoder});

function applyPlacement(s,h) {
  assert.ok(h && h.type !== 'error' && h.type !== 'skyscraper');
  assert.equal(h.n,s.solution[h.i]);
  s.step.selected = h.i;
  assert.ok(s.input(h.n,true));
}

test('interactive hints solve both banks and each skyscraper eliminates only impossible candidates', () => {
  for (const entries of [bank,jigsawBank]) {
    const orientations = new Set();
    let patterns = 0;
    for (const entry of entries) {
      const game = new Session(entry);
      const {row,col,box} = game.rules;
      const sees = (i,j) => i !== j && (row(i) === row(j) || col(i) === col(j) || box(i) === box(j));
      for (let step = 0; !game.won && step < 200; step++) {
        const h = game.nextHint();
        if (h.type !== 'skyscraper') {
          applyPlacement(game,h);
          continue;
        }
        orientations.add(h.axis);
        patterns++;
        const [a,b] = h.bases, [x,y] = h.roofs;
        const [line,cross] = h.axis === 'row' ? [row,col] : [col,row];
        const candidates = game.step.values.map((_,i) => i).filter(i => game.candidateMask(i) & (1 << h.n));
        assert.notEqual(line(a),line(b));
        assert.equal(cross(a),cross(b));
        assert.notEqual(cross(x),cross(y));
        for (const [base,roof] of [[a,x],[b,y]]) {
          assert.deepEqual(new Set(candidates.filter(i => line(i) === line(base))),new Set([base,roof]));
        }
        assert.deepEqual(new Set(h.targets),new Set(candidates.filter(i =>
          i !== a && i !== b && sees(i,x) && sees(i,y))));
        for (const i of h.targets) {
          const trial = game.step.values.slice();
          trial[i] = h.n;
          assert.equal(game.rules.search(trial,1).count,0);
        }
        assert.ok(game.applyElimination(h));
        for (const i of h.targets) assert.equal(game.candidateMask(i) & (1 << h.n),0);
      }
      assert.ok(game.won);
    }
    assert.deepEqual(orientations,new Set(['row','col']));
    console.log(patterns,'verified skyscrapers in',entries.length,'puzzles');
  }
});

test('skyscraper eliminations preserve digits, survive auto notes and reload, and undo in one step', () => {
  for (const [seed,variant,steps] of [['S-441','sudoku',2],['J-164','jigsaw',3]]) {
    const game = Session.fromSeed(seed,variant);
    for (let i = 0; i < steps; i++) applyPlacement(game,game.nextHint());
    const pattern = game.nextHint();
    assert.equal(pattern.type,'skyscraper');
    game.pencil = true;
    game.step.selected = pattern.targets[0];
    game.input(pattern.n);
    assert.deepEqual(game.nextHint(),pattern);
    const before = JSON.stringify(game);
    assert.equal(game.applyElimination(pattern),true);
    assert.equal(game.applyElimination(pattern),false);
    assert.equal(game.step.values.join(''),JSON.parse(before).step.values.join(''));
    const saved = JSON.parse(JSON.stringify(game));
    const restored = Session.restore(saved,variant);
    assert.notDeepEqual(restored.nextHint(),pattern);
    assert.ok(restored.autoNotes());
    for (const i of pattern.targets) assert.equal(restored.step.notes[i] & (1 << pattern.n),0);
    restored.undo();
    restored.undo();
    assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(before));
    saved.step.excluded[0] |= 1 << game.solution[0];
    assert.equal(Session.restore(saved,variant),undefined);
  }
});
