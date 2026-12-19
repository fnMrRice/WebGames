// Time the actual, bundled worker handler on deterministic positions. Generate
// scrambles and independently replay every answer outside the timed section.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';

const args = process.argv.slice(2);
const rounds = Number(args.find(a => !a.startsWith('--')) ?? 10);
if (!Number.isSafeInteger(rounds) || rounds < 1) throw Error('Expected a positive number of samples');
const read = file => readFileSync(file, 'utf8');
const { Rubik, Twisty } = runInNewContext(read('dist/games/cube.js') + '\n({Rubik,Twisty})', { registerBundle() {} });
const worker = read(process.env.CUBE_WORKER || 'dist/games/cube-worker.js');
const seed = 260619;
function random(x) {
  return () => ((x = Math.imul(1664525, x) + 1013904223 >>> 0) / 2 ** 32);
}

const cases = [
  [3, 'fast'], [3, 'layer'], [2, 'fast'], [4, 'reduction'], [5, 'layer'], [7, 'fast', 'arrows'],
  ['sq1', 'fast'], ['sq1', 'layer'], ['sq0_3', 'fast'], ['sq2_3', 'fast'], ['ssq_2', 'layer'],
  ['pyraminx', 'fast'], ['skewb', 'fast'], ['gear', 'fast'], ['mirror', 'layer'],
  ['mastermorphix', 'fast'], ['megaminx', 'fast'],
  ['sq1', 'fast', 'offset'], [17, 'fast'], [17, 'layer', 'arrows'],
  ['pyra4', 'fast'], ['pyra5', 'fast'], ['morph4', 'fast'], ['morph5', 'fast'],
  ['pyra2', 'fast'], ['morph2', 'fast'], ['gearball', 'fast'], ['gearcyl', 'fast'],
  ['mirror', 'fast'], ['sq0_6', 'fast'], ['sq1_6', 'layer'], ['sq2_6', 'fast'], ['ssq_6', 'layer'],
];
if (args.includes('--all')) {
  const add = (id, method, variant) => {
    if (!cases.some(([k, m, v]) => k === id && m === method && v === variant)) cases.push([id, method, variant]);
  };
  for (let n = 2; n <= Rubik.MAX_ORDER; n++) {
    for (const method of Rubik.solveMethods(n)) {
      add(n, method);
      add(n, method, 'arrows');
    }
  }
  for (let n = 2; n <= 6; n++) {
    const sq1 = n === 2 ? 'sq2' : n === 3 ? 'sq1' : n === 4 ? 'sq4' : 'sq1_' + n;
    for (const id of ['sq0_' + n, sq1, 'sq2_' + n, 'ssq_' + n]) {
      add(id, 'fast');
      if (id === sq1 || id.startsWith('ssq') || (id.startsWith('sq0') && n <= 3)) add(id, 'layer');
    }
  }
}
const ms = x => x.toFixed(3);
console.log(`${process.version} | ${cpus()[0].model.trim()} | seed ${seed} | ${rounds} warm solves per case`);
console.log('puzzle\tmethod\tload_ms\tfirst_ms\tp50_ms\tp95_ms\tmean_moves');
let verified = 0;
for (const [kind, method, variant] of cases) {
  const puzzle = typeof kind === 'string' ? Twisty.getPuzzle(kind) : undefined;
  const name = (puzzle ? kind : kind + 'x' + kind) + (variant ? '-' + variant : '');
  if (process.env.CUBE_CASE && !(`${name}/${method}`).includes(process.env.CUBE_CASE)) continue;
  const rand = random(seed);
  const states = Array.from({ length: rounds + 1 }, () => {
    if (!puzzle) return Rubik.applyMoves(Rubik.solved(kind, variant === 'arrows'), Rubik.scrambleFor(kind, rand));
    const moves = puzzle.scramble(rand);
    if (variant === 'offset') moves.push(Twisty.sq1UdMove(2, -1));
    return Twisty.tryMoves(puzzle, puzzle.solved(), moves);
  });
  let response;
  const env = { postMessage: result => { response = result; }, TextDecoder, atob };
  const start = performance.now();
  runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  const load = performance.now() - start;
  const times = [];
  let moveCount = 0;
  for (const [id, state] of states.entries()) {
    assert.ok(state);
    const message = { data: { id, state, puzzle: puzzle?.id, method } };
    const t = performance.now();
    env.onmessage(message);
    times.push(performance.now() - t);
    assert.equal(response?.id, id);
    assert.ok(response.ok, `${name}/${method} #${id} ${response.error}`);
    const parsed = puzzle ? puzzle.parse(response.solution, 100000) : Rubik.parse(response.solution, kind, 100000);
    assert.ok(parsed.ok, name);
    const end = puzzle ? Twisty.tryMoves(puzzle, state, parsed.moves) : Rubik.applyMoves(state, parsed.moves);
    assert.ok(end && (puzzle ? puzzle.isSolved(end) : Rubik.isSolved(end)), `${name}/${method} #${id}`);
    verified++;
    if (id) moveCount += parsed.moves.length;
  }
  const first = times.shift();
  times.sort((a, b) => a - b);
  const percentile = p => times[Math.ceil(p * rounds) - 1];
  console.log([name, method, ms(load), ms(first), ms(percentile(.5)), ms(percentile(.95)),
    (moveCount / rounds).toFixed(1)].join('\t'));
}
assert.ok(verified, 'No matching benchmark cases');
console.log(`${verified} solutions verified`);
