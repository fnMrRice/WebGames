/** Runs in a worker. The 3x3 solver handles corners and central edges.
 * Other pieces are solved by independent three-cycles on 24-slot orbits. */
declare const Cube: {
  initSolver(): void;
  fromString(facelets: string): { solve(): string };
};

namespace NxSolver {
  type Move = Rubik.Move;
  type Orbit = Rubik.Orbit;
  const { applyMoves, format, invert, layerTurn, parse, permutation, destinations, parity } = Rubik;
  const move = (base: string, turns: Move['turns'] = 1): Move => ({ base, turns });
  let ready = false;

  // A and U C U' have exactly one common piece. Their commutator cycles
  // three slots. Changing the sign of U selects the mirror center orbit.
  function seedCycle(orbit: Orbit, n: number) {
    const { slots, offsets } = orbit;
    const x = offsets[0]!, y = offsets[1];
    const a = layerTurn(0, x, -1, n);
    const c = y === undefined ? move('R') : layerTurn(0, y === x ? -y : y, -1, n);
    for (const u of [move('U'), move('U', 3)]) {
      const b = [u, c, ...invert([u])];
      const moves = [a, ...b, ...invert([a]), ...invert(b)];
      const perms = moves.map(m => permutation(m, n));
      const dest = slots.map(slot => slots.indexOf(perms.reduce((i, p) => p[i]!, slot)));
      const first = dest.findIndex((v, i) => i !== v);
      if (first >= 0) return { moves, first, second: dest[first]!, third: dest[dest[first]!]! };
    }
    throw Error('Missing cycle');
  }

  // Locate a short setup for any ordered triple by breadth-first search.
  // The graph has 24*23*22 vertices. Each edge is a single layer turn.
  function cyclePlanner(orbit: Orbit, n: number) {
    const { slots } = orbit;
    const seed = seedCycle(orbit, n);
    const generators: { move: Move; dest: number[] }[] = [];
    const r = (n - 1) / 2;
    for (const offset of new Set([r, ...orbit.offsets])) {
      for (const layer of new Set([offset, -offset])) {
        for (const axis of [0, 1, 2] as const) {
          const base = layerTurn(axis, layer, 1, n).base;
          for (const turns of [1, 2, 3] as const) {
            const m = move(base, turns);
            const p = permutation(m, n);
            generators.push({ move: m, dest: slots.map(s => slots.indexOf(p[s]!)) });
          }
        }
      }
    }
    const id = (a: number, b: number, c: number) => (a * 24 + b) * 24 + c;
    const root = id(seed.first, seed.second, seed.third);
    const prev = new Int16Array(24 ** 3).fill(-1), via = new Uint8Array(prev.length);
    const frontier = [root];
    prev[root] = root;
    let head = 0;
    return (a: number, b: number, c: number): Move[] => {
      const goal = id(a, b, c);
      while (prev[goal] === -1 && head < frontier.length) {
        const here = frontier[head++]!;
        const x = Math.floor(here / 576), y = Math.floor(here / 24) % 24, z = here % 24;
        for (let k = 0; k < generators.length; k++) {
          const p = generators[k]!.dest;
          const next = id(p[x]!, p[y]!, p[z]!);
          if (prev[next] !== -1) continue;
          prev[next] = here;
          via[next] = k;
          frontier.push(next);
        }
      }
      if (prev[goal] === -1) throw Error('Unreachable cycle');
      const setup: Move[] = [];
      for (let i = goal; i !== root; i = prev[i]!) setup.push(generators[via[i]!]!.move);
      setup.reverse();
      return [...invert(setup), ...seed.moves, ...setup];
    };
  }

  function solveOrbit(orbit: Orbit, n: number, dest: number[]): Move[] {
    if (parity(dest)) throw Error('Invalid permutation parity');
    const moves: Move[] = [];
    let plan: ReturnType<typeof cyclePlanner> | undefined;
    for (;;) {
      const a = dest.findIndex((v, i) => v !== i);
      if (a < 0) return moves;
      const b = dest[a]!;
      // A transposition must be paired with another non-trivial cycle.
      const c = dest[b] !== a ? dest[b]! : dest.findIndex((v, i) => v !== i && i !== a && i !== b);
      plan ??= cyclePlanner(orbit, n);
      moves.push(...plan(a, b, c));
      [dest[a], dest[b], dest[c]] = [dest[c]!, dest[a]!, dest[b]!];
    }
  }

  /** Restore the six fixed center arrows with sequences that leave the
   * 3x3 skeleton intact. Odd quarter-turns always occur in pairs. */
  function fixedCenters(state: Rubik.State, n: number): Move[] {
    const angles = Array.from({length: 6}, (_, f) => Rubik.angle(state[f * n * n + (n*n-1)/2]!));
    const out: Move[] = [];
    const face = (i: number) => Rubik.FACES[i]!;
    function pair(a: number, b: number) {
      // Rotate the U,R,F frame so its U and F coincide with a and b.
      const triples = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
      const middle = triples.flatMap(t => [t, t.slice(1)+t[0], t[2]!+t.slice(0,2)])
        .find(t => t[0] === face(a) && t[2] === face(b))![1]!;
      for (let j = 0; j < 7; j++) out.push(move(face(a)), move(middle), move(face(b)), move(middle,3));
      angles[a] = (angles[a]! + 3) % 4;
      angles[b] = (angles[b]! + 3) % 4;
    }
    const odd = angles.map((_, i) => i).filter(i => angles[i]! % 2);
    for (let i = 0; i < odd.length; i += 2) {
      const a = odd[i]!, b = odd[i+1]!;
      if (Math.abs(a-b) !== 3) pair(a, b);
      else {
        const side = (a+1) % 3;
        pair(a, side);
        pair(side, b);
      }
    }
    angles.forEach((v, i) => {
      if (v !== 2) return;
      const a = face(i), b = (i + 1) % 3;
      for (let j = 0; j < 2; j++) out.push(move(a), move(face(b)), move(face(b+3)),
        move(a,2), move(face(b),3), move(face(b+3),3));
    });
    return out;
  }

  export function solve(input: Rubik.State): Move[] {
    const problem = Rubik.validate(input);
    if (problem) throw Error(problem);
    if (Rubik.isSolved(input)) return [];
    const n = Rubik.orderOf(input), result: Move[] = [];
    let state = input;
    function commit(moves: Move[]) {
      state = applyMoves(state, moves);
      result.push(...moves);
    }
    commit(Rubik.normalize(state));
    const skeleton = Rubik.core(state);
    if (!Rubik.isSolved(skeleton)) {
      if (!ready) { Cube.initSolver(); ready = true; }
      const alg = parse(Cube.fromString(Rubik.toFaceletString(skeleton)).solve());
      if (!alg.ok) throw Error('3x3 solver');
      commit(alg.moves);
    }
    if (n % 2 && Rubik.directed(state)) commit(fixedCenters(state, n));
    for (const orbit of Rubik.orbits(n)) {
      let dest = destinations(state, orbit);
      if (orbit.mates.length && parity(dest)) {
        commit([layerTurn(0, orbit.offsets[0]!, 1, n)]);
        dest = destinations(state, orbit);
      }
      commit(solveOrbit(orbit, n, dest));
    }
    if (!Rubik.isSolved(state)) throw Error('Unsolved state');
    return Rubik.simplify(result);
  }

  export function install() {
    self.onmessage = ({ data }) => {
      try {
        self.postMessage({ id: data.id, ok: true, solution: format(solve(data.state)) });
      } catch (err) {
        self.postMessage({ id: data.id, ok: false, error: String(err) });
      }
    };
  }
}
