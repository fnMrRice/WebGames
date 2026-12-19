// Time the actual, bundled worker handler on deterministic positions. Generate
// scrambles and independently replay every answer outside the timed section.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';

const rounds = Number(process.argv[2] ?? 10);
if (!Number.isSafeInteger(rounds) || rounds < 1) throw Error('Expected a positive number of samples');
const read = file => readFileSync(file, 'utf8');
const { Rubik, Twisty } = runInNewContext(read('dist/games/cube.js') + '\n({Rubik,Twisty})', { registerBundle() {} });
const worker = read('dist/vendor/cube-solver.js') + '\ncubeSolverWorker.call(self);\n' + read('dist/games/cube-worker.js');
const seed = 260619;
function random(x) {
  return () => ((x = Math.imul(1664525, x) + 1013904223 >>> 0) / 2 ** 32);
}

const cases = [
  [3, 'fast'], [3, 'layer'], [2, 'fast'], [4, 'reduction'], [5, 'layer'], [7, 'fast', true],
  ['sq1', 'fast'], ['sq1', 'layer'], ['sq0_3', 'fast'], ['sq2_3', 'fast'], ['ssq_2', 'layer'],
  ['pyraminx', 'fast'], ['skewb', 'fast'], ['gear', 'fast'], ['mirror', 'layer'],
  ['mastermorphix', 'fast'], ['megaminx', 'fast'],
];
const ms = x => x.toFixed(3);
console.log(`${process.version} | ${cpus()[0].model.trim()} | seed ${seed} | ${rounds} warm solves per case`);
console.log('puzzle\tmethod\tload_ms\tfirst_ms\tp50_ms\tp95_ms\tmean_moves');
for (const [kind, method, arrows = false] of cases) {
  const puzzle = typeof kind === 'string' ? Twisty.getPuzzle(kind) : undefined;
  const name = puzzle ? kind : kind + 'x' + kind + (arrows ? '-arrows' : '');
  if (process.env.CUBE_CASE && !(`${name}/${method}`).includes(process.env.CUBE_CASE)) continue;
  const rand = random(seed);
  const states = Array.from({ length: rounds + 1 }, () => puzzle
    ? Twisty.tryMoves(puzzle, puzzle.solved(), puzzle.scramble(rand))
    : Rubik.applyMoves(Rubik.solved(kind, arrows), Rubik.scrambleFor(kind, rand)));
  let response;
  const env = { postMessage: result => { response = result; }, TextDecoder, atob };
  const start = performance.now();
  runInNewContext('var self = this, WorkerGlobalScope = Object;\n' + worker + '\ncubeWorkerMain();', env);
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
    if (id) moveCount += parsed.moves.length;
  }
  const first = times.shift();
  times.sort((a, b) => a - b);
  const percentile = p => times[Math.ceil(p * rounds) - 1];
  console.log([name, method, ms(load), ms(first), ms(percentile(.5)), ms(percentile(.95)),
    (moveCount / rounds).toFixed(1)].join('\t'));
}
