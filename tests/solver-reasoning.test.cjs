const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8').split('const prefs =')[0];
const document = {documentElement:{lang:'en'}};
const {CountHints, GridHints, PathHints, Flip, Flood, Fifteen, Untangle, Bridges, LightUp, Tents, Loopy,
  Tracks, Palisade, Mosaic, Islands, RangePuzzle, Pearl} = vm.runInNewContext(js +
  '\n({CountHints,GridHints,PathHints,Flip,Flood,Fifteen,Untangle,Bridges,LightUp,Tents,Loopy,Tracks,Palisade,Mosaic,Islands,RangePuzzle,Pearl})', {document});

test('a wall deduction states the quota, the placed bulbs and the last available site in four locales', () => {
  const game = {puzzle:{width:3,height:1,cells:[-2,2,-2],solution:[true,false,true]},marks:[1,0,0]};
  try {
    const samples = new Set();
    for (const lang of ['zh-CN','zh-TW','ja','en']) {
      document.documentElement.lang = lang;
      const {reason, index, on, kind} = GridHints.lightup(game);
      assert.equal(kind, 'rule');
      assert.equal(index, 2);
      assert.equal(on, true);
      assert.match(reason, /R1C2.*2.*1.*1.*\nR1C3/);
      if (lang === 'zh-CN') assert.match(reason, /邻接灯泡需选 2，已选 1，未定 1/);
      samples.add(reason);
    }
    assert.equal(samples.size, 4);
    assert.deepEqual(game.marks, [1,0,0]);
  } finally {
    document.documentElement.lang = 'en';
  }
});

test('counting retains intermediate causes and treats 0 or 2 as a disjunction', () => {
  const m = new CountHints.Model(['A','B','C'], [0,0,0]);
  m.add('clue', [0], 1);
  m.add('row', [0,1], 1);
  m.add('column', [1,2], 1);
  assert.match(m.choose(i => i === 2).reason, /clue.*\nrow.*\ncolumn.*\nC → select/);
  const degree = new CountHints.Model(['u','v'], [1,0]);
  degree.add('vertex',[0,1],[0,2]);
  assert.equal(degree.choose(() => true), null); // A user's mark cannot select a branch.
  degree.add('given', [0], 1);
  assert.equal(degree.choose(() => true).kind, 'rule');
  const conflict = new CountHints.Model(['u','v'], [1,0]);
  conflict.add('end',[0,1],0);
  assert.match(conflict.choose(() => true).reason, /ignoring player marks.*\nend.*\nu → exclude/);
});

test('a failed assumption needs a contradiction, ambiguity and truncated searches give no forced move', () => {
  const all = () => true;
  const m = new CountHints.Model(['A','B','C'], [0,0,0]);
  m.add('left', [0,1], 1);
  m.add('right', [1,2], 1);
  m.add('no pair', [0,2], [0,1]);
  const h = m.choose(all);
  assert.equal(h.kind, 'contradiction');
  assert.match(h.reason, /Suppose we select A[\s\S]+no pair.*impossible.*\nA → exclude/);
  const two = new CountHints.Model(['A','B'], [0,0]);
  two.add('sum', [0,1], 1);
  for (const other of [{count:1,truncated:false},{count:0,truncated:true}]) {
    assert.equal(two.choose(all, {source:{},rules:'test',check:({on}) => on ? {count:1,truncated:false} : other}), null);
  }
  const proof = two.choose(all, {source:{},rules:'test',check:({index,on}) => ({count:+(on === (index === 0)),truncated:false})});
  assert.equal(proof.kind, 'contradiction');
  assert.equal(proof.on, true);
  assert.match(proof.reason, /Suppose we exclude A/);
});

test('independent solver rechecks each indicated cell or edge under the opposite assumption', () => {
  for (const difficulty of ['easy','medium','hard']) {
    for (const [ns, analyze] of [[Mosaic,GridHints.mosaic],[Islands,GridHints.islands],[Pearl,PathHints.pearl],
      [RangePuzzle,GridHints.range],[Palisade,PathHints.palisade],[Tracks,PathHints.tracks]]) {
      const p = ns.generate(difficulty,'EVIDENCE');
      const {width:w, height:h, clues, solution, solutionWalls, pearls} = p;
      const marks = Array((solution ?? solutionWalls).length).fill(0);
      const step = ns.Game ? analyze(new ns.Game(difficulty, p.seed, p)) : analyze(p, marks);
      assert.ok(step);
      const {index, on, kind} = step;
      assert.equal(on, !!(solution ?? solutionWalls)[index]);
      assert.ok(['rule','contradiction'].includes(kind));
      let trial;
      if (ns === Palisade) {
        trial = ns.countSolutions(w,h,p.regionSize,clues,1,30000,{edge:index,wall:!on});
      } else if (ns === Tracks) {
        const locks = p.lockedEdges.slice();
        if (!on) locks[index] = true;
        trial = ns.countSolutions(w,h,p.start,p.end,p.rowClues,p.colClues,locks,1,30000,on ? index : -1);
      } else {
        trial = ns.countSolutions(w,h,clues ?? pearls,1,30000,{index,on:!on});
      }
      assert.equal(trial.count,0);
      assert.equal(trial.truncated,false);
    }
  }
});

test('bounded uniqueness checks report exhaustion instead of certifying a generation seed', () => {
  assert.equal(LightUp.countSolutions(1,1,[0],1,100,{index:0,on:true}).count,0);
  for (const ns of [Bridges,LightUp,Tents,Loopy]) {
    const p = ns.generate('easy','BOUND');
    const args = ns === Bridges ? [p.islands,p.edges,p.crosses] :
      ns === Tents ? [p.width,p.height,p.trees,p.rowClues,p.colClues] : [p.width,p.height,p.cells ?? p.clues];
    assert.equal(ns.countSolutions(...args,2,0).truncated,true);
    const full = ns.countSolutions(...args,2);
    assert.equal(full.truncated,false);
    assert.equal(full.count,1);
  }
});

test('Flip finds one-tap solutions even for free columns, and small-board minima match brute force', () => {
  for (const n of [4,5,6]) {
    for (let i = 0; i < n*n; i++) {
      const board = Array(n*n).fill(true);
      Flip.applyTap(n,board,i);
      assert.deepEqual(Array.from(Flip.solveGF2(n,board)),[i]);
    }
  }
  const best = new Map();
  for (let mask = 0; mask < 65536; mask++) {
    let count = 0;
    const board = Array(16).fill(true);
    for (let j = 0; j < 16; j++) if (mask & (1<<j)) { Flip.applyTap(4,board,j); count++; }
    const key = board.map(Number).join('');
    best.set(key, Math.min(count, best.get(key) ?? 16));
  }
  for (const [key,count] of best) {
    const taps = Flip.solveGF2(4,Array.from(key, x => x === '1'));
    assert.equal(taps.length,count);
  }
});

test('heuristic explanations report the simulated outcomes, not a claim of optimality', () => {
  assert.equal(Fifteen.analyzeSlide(3,[1,2,3,4,5,6,0,7,8]).shortest,2);
  assert.equal(Fifteen.analyzeSlide(4,Fifteen.generate('medium','MOVES').initial).shortest,null);
  const flood = Flood.generate('hard','AREA');
  const {width:w,height:h,numColors,initial} = flood;
  const plan = Flood.analyzeColors(w,h,numColors,initial);
  const next = Flood.applyFlood(w,h,initial,plan.color);
  assert.equal(plan.after,Flood.regionSize(w,h,next));
  assert.equal(plan.two,Flood.regionSize(w,h,Flood.applyFlood(w,h,next,plan.follow)));
  const puzzle = Untangle.generate('easy','KNOT');
  const move = Untangle.analyzeMove(puzzle,puzzle.initial);
  const preview = puzzle.initial.slice();
  preview[move.index] = puzzle.solution[move.index];
  assert.equal(move.after,Untangle.evaluate(puzzle.edges,preview).totalCrossings);
});
