const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = require('./sudoku-fixtures.cjs') + fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const {Session,bank,jigsawBank,hintFrame,messages} = vm.runInNewContext(
  code.split('const prefs =')[0] +
    // Pin the exact boards required for the elimination and reload scenarios.
    `seededEntry = (seed, variant) => (variant === 'jigsaw' ? jigsawBank : bank)[Number(seed.slice(2)) - 1];` + '\n({Session,bank,jigsawBank,hintFrame,messages})', {TextEncoder});

function applyPlacement(s,h) {
  assert.ok(h && h.type !== 'error' && h.type !== 'elimination');
  assert.equal(h.n,s.solution[h.i]);
  s.step.selected = h.i;
  assert.ok(s.input(h.n,true));
}

test('interactive hints solve both banks, each step makes progress', () => {
  for (const entries of [bank,jigsawBank]) {
    const counts = {};
    for (const entry of entries) {
      const game = new Session(entry);
      for (let step = 0; !game.won && step < 200; step++) {
        const h = game.nextHint();
        const type = h.method ?? h.type;
        counts[type] = (counts[type] ?? 0) + 1;
        if (h.type === 'elimination') assert.ok(game.applyElimination(h));
        else applyPlacement(game,h);
      }
      assert.ok(game.won);
      assert.equal(game.nextHint(),null);
    }
    console.log(entries.length,'puzzles', counts);
  }
});

test('all techniques have real examples in both banks and remove only impossible candidates', () => {
  const expected = new Set(('claiming pointing nakedPair nakedTriple nakedQuad hiddenPair hiddenTriple hiddenQuad '+
    'xWing swordfish jellyfish skyscraper kite xyWing xyzWing wWing colorTrap colorWrap rectangle').split(' '));
  for (const entries of [bank,jigsawBank]) {
    const methods = new Set(), orientations = new Set();
    for (const entry of entries) {
      const game = new Session(entry);
      const {row,col,box} = game.rules;
      const sees = (i,j) => i !== j && (row(i) === row(j) || col(i) === col(j) || box(i) === box(j));
      const hints = game.requestHints();
      assert.equal(hints.length,new Set(hints.map(h => h.method ?? h.type)).size);
      for (const pattern of hints) {
        if (pattern.type !== 'elimination') continue;
        const {method,removals} = pattern;
        assert.ok(removals.length);
        for (const {i,n} of removals) {
          assert.notEqual(game.solution[i],n);
          assert.ok(game.candidateMask(i) & (1 << n));
          if (!methods.has(method) || method === 'skyscraper') {
            const trial = game.step.values.slice();
            trial[i] = n;
            assert.equal(game.rules.search(trial,1).count,0);
          }
        }
        methods.add(method);
        const before = JSON.stringify(game);
        assert.ok(game.applyElimination(pattern));
        for (const {i,n} of removals) assert.equal(game.candidateMask(i) & (1 << n),0);
        game.undo();
        assert.equal(JSON.stringify(game),before);
        if (method !== 'skyscraper') continue;
        const [a,b] = pattern.primary, [x,y] = pattern.secondary;
        const h = {axis: row(a) === row(x) ? 'row' : 'col', n:pattern.digits[0], targets:removals.map(t => t.i)};
        orientations.add(h.axis);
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
      }
    }
    assert.deepEqual(orientations,new Set(['row','col']));
    assert.deepEqual(methods,expected);
  }
});

test('skyscraper eliminations preserve digits, survive auto notes and reload, and undo in one step', () => {
  for (const [seed,variant,steps] of [['S-441','sudoku',2],['J-164','jigsaw',3]]) {
    const game = Session.fromSeed(seed,variant);
    for (let i = 0; i < steps; i++) applyPlacement(game,game.nextHint());
    const sky = session => session.hints().find(h => h.method === 'skyscraper');
    const pattern = sky(game);
    assert.ok(pattern);
    game.pencil = true;
    game.step.selected = pattern.removals[0].i;
    game.input(pattern.digits[0]);
    assert.deepEqual(sky(game),pattern);
    const before = JSON.stringify(game);
    assert.equal(game.applyElimination(pattern),true);
    assert.equal(game.applyElimination(pattern),false);
    assert.equal(game.step.values.join(''),JSON.parse(before).step.values.join(''));
    const saved = JSON.parse(JSON.stringify(game));
    const restored = Session.restore(saved,variant);
    assert.notDeepEqual(sky(restored),pattern);
    assert.ok(restored.autoNotes());
    for (const {i} of pattern.removals) assert.equal(restored.step.notes[i] & (1 << pattern.digits[0]),0);
    restored.undo();
    restored.undo();
    assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(before));
    saved.step.excluded[0] |= 1 << game.solution[0];
    assert.equal(Session.restore(saved,variant),undefined);
  }
});

function screenshotPosition() {
  const game = Session.fromSeed('S-269');
  for (const [i,n] of [[13,6],[28,1],[32,2],[35,3],[39,5],[45,2],[55,9],[74,1]]) {
    game.step.selected = i;
    assert.equal(game.solution[i],n);
    assert.ok(game.input(n));
  }
  game.autoNotes();
  game.pencil = true;
  return game;
}

function toggleNote(game,i,n) {
  game.step.selected = i;
  assert.ok(game.input(n));
}

test('S-269 skips completed eliminations and shows only the remaining digit of a pair', () => {
  const game = screenshotPosition();
  const fives = s => s.hints().find(h => h.method === 'claiming' && h.digits[0] === 5)
    ?.removals.map(r => r.i).join(',');
  assert.equal(fives(game),'16,25');
  toggleNote(game,16,5);
  assert.equal(fives(game),'25');
  toggleNote(game,25,5);
  assert.equal(fives(game),undefined);
  game.undo();
  assert.equal(fives(game),'25');
  toggleNote(game,25,5);
  toggleNote(game,42,6);
  toggleNote(game,44,6);
  game.step.selected = 33;
  const restored = Session.restore(JSON.parse(JSON.stringify(game)));
  const shared = Session.fromSeed('S-269');
  assert.ok(shared.applyProgress(game.encodeProgress()));
  for (const s of [game,restored,shared]) {
    const before = JSON.stringify(s.step);
    const choices = s.requestHints();
    assert.ok(!choices.some(h => h.method === 'claiming' || h.method === 'pointing'));
    const pair = choices.find(h => h.method === 'nakedPair');
    assert.ok(pair);
    assert.equal(pair.removals.map(r => r.i + '-' + r.n).join(','),'16-3,25-3');
    const frame = hintFrame(pair,3,messages.en,String);
    assert.match(frame.explanation,/Those digits are reserved for the group\./);
    assert.ok(frame.explanation.endsWith('R2C8 − 3 · R3C8 − 3'));
    for (const i of [16,25]) assert.equal(frame.pattern.candidates[i] & (1 << 5),0);
    assert.equal(JSON.stringify(s.step),before);
    assert.ok(s.applyElimination(pair));
    for (const i of [16,25]) assert.equal(s.step.notes[i] & ((1 << 5) | (1 << 3)),0);
    s.undo();
    assert.equal(JSON.stringify(s.step),before);
  }
});

test('incomplete notes cannot manufacture a single or remove a valid solution', () => {
  const game = screenshotPosition();
  const i = 16;
  const wrong = game.rules.bits[game.candidateMask(i)].find(n => n !== game.solution[i] && n !== 5);
  game.step.notes[i] = 1 << wrong;
  game.step.notes[25] = 0;
  const choices = game.hints();
  for (const hint of choices) {
    if (hint.type !== 'elimination') assert.equal(hint.n,game.solution[hint.i]);
    else for (const {i,n} of hint.removals) {
      assert.notEqual(n,game.solution[i]);
      assert.ok(!game.step.notes[i] || game.step.notes[i] & (1 << n));
    }
  }
  assert.ok(choices.some(h => h.removals?.some(r => r.i === 25 && r.n === 5)));
});

test('each method reveals only the requested step in all four languages', () => {
  const examples = new Map();
  for (const entry of bank.slice(0,20)) {
    const s = new Session(entry);
    for (const h of s.hints()) examples.set(h.method ?? h.type,h);
  }
  examples.set('error',{type:'error',i:3,n:2});
  examples.set('trial',{type:'trial',i:4,n:3,rejected:[2,5]});
  assert.equal(examples.size,25);
  for (const t of Object.values(messages)) for (const h of examples.values()) {
    const frame = stage => hintFrame(h,stage,t,i => 'R' + (1+Math.floor(i/9)) + 'C' + (1+i%9));
    const first = frame(0), second = frame(1), third = frame(2);
    for (const f of [first,second]) {
      assert.equal(f.pattern,null);
      assert.equal(f.position,null);
      assert.equal(f.apply,'');
      assert.ok(f.next && f.name && f.explanation);
      assert.doesNotMatch(f.explanation,/\d/);
    }
    assert.equal(first.heading,'');
    for (const n of h.digits ?? [h.n]) assert.ok(second.heading.includes(n));
    if (h.type === 'elimination') {
      assert.equal(third.apply,'');
      assert.equal(third.pattern.removals.length,0);
      assert.match(third.explanation,/R\dC\d/);
      assert.ok(third.explanation.includes(first.explanation));
      assert.ok(!third.explanation.includes(' − '));
      const finalText = frame(3).explanation;
      assert.ok(finalText.startsWith(third.explanation));
      assert.match(finalText,/R\dC\d − \d/);
      assert.doesNotMatch(finalText,/\[\]/);
      assert.deepEqual(frame(3).pattern.removals,h.removals);
    } else assert.equal(third.position,h.i);
    const final = frame(first.steps-1);
    assert.ok(final.apply);
    assert.equal(final.next,'');
    assert.doesNotMatch(final.explanation,/\{|undefined/);
  }
});
