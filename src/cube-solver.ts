/** Local worker with layer-by-layer, reduction and fast solvers.
 * Only the fast solver needs cubejs to solve corners and central edges. */
declare const Cube: {
  initSolver(): void;
  fromString(facelets: string): { solve(): string };
};

namespace NxSolver {
  type Move = Rubik.Move;
  type Orbit = Rubik.Orbit;
  export interface StageInfo {
    readonly phase: string;
    readonly layer?: number;
    readonly formula: string;
    readonly start: number;
    readonly count: number;
  }
  const {
    applyMoves, format, invert, layerTurn, parse, permutation, destinations, parity,
    CORNER_FACELETS, CORNER_COLORS, EDGE_FACELETS, EDGE_COLORS,
  } = Rubik;
  const move = (base: string, turns: Move['turns'] = 1): Move => ({ base, turns });
  const alg3 = (text: string): Move[] => {
    const r = parse(text, 3);
    if (!r.ok) throw Error('Bad macro: ' + text);
    return r.moves;
  };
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

  function cyclePlanner(orbit: Orbit, n: number, width: number) {
    const { slots } = orbit;
    // For corners and central edges the 24 slots are individual stickers,
    // ordered as in CORNER_FACELETS and EDGE_FACELETS. A-perm only moves
    // corners. The M commutator cycles central edges without touching
    // wings or turning side centers in layers we have already finished.
    const seed = width === 3
      ? { moves: alg3(Rubik.A_PERM), first: 0, second: 6, third: 9 }
      : width === 2
        ? { moves: alg3("M U R U' M' U R' U'"), first: 6, second: 16, third: 15 }
        : seedCycle(orbit, n);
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
    return triplePlanner(slots.length, seed, generators, invert);
  }

  // Conjugate a known three-cycle onto any ordered triple of sticker slots.
  // Search lazily and reuse the same tree for all cycles in the orbit.
  export function triplePlanner<T>(
    size: number, seed: { moves: T[]; first: number; second: number; third: number },
    generators: { move: T; dest: number[] }[], inverse: (moves: T[]) => T[],
  ) {
    const id = (a: number, b: number, c: number) => (a * size + b) * size + c;
    const root = id(seed.first, seed.second, seed.third);
    const prev = new Int32Array(size ** 3).fill(-1), via = new Uint8Array(prev.length);
    const frontier = [root];
    prev[root] = root;
    let head = 0;
    return (a: number, b: number, c: number): T[] => {
      const goal = id(a, b, c);
      while (prev[goal] === -1 && head < frontier.length) {
        const here = frontier[head++]!;
        const x = Math.floor(here / (size * size)), y = Math.floor(here / size) % size, z = here % size;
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
      const setup: T[] = [];
      for (let i = goal; i !== root; i = prev[i]!) setup.push(generators[via[i]!]!.move);
      setup.reverse();
      return [...inverse(setup), ...seed.moves, ...setup];
    };
  }

  function pieceParity(dest: readonly number[], width: number) {
    return parity(dest.filter((_, i) => i % width === 0).map(v => Math.floor(v / width)));
  }

  // Keep the simple permutation-only planner for reduction and fast mode.
  function solveOrbit(orbit: Orbit, n: number, dest: number[]): Move[] {
    if (parity(dest)) throw Error('Invalid permutation parity');
    const moves: Move[] = [];
    let plan: ReturnType<typeof cyclePlanner> | undefined;
    for (;;) {
      const a = dest.findIndex((v, i) => v !== i);
      if (a < 0) return moves;
      const b = dest[a]!;
      const c = dest[b] !== a ? dest[b]! : dest.findIndex((v, i) => v !== i && i !== a && i !== b);
      plan ??= cyclePlanner(orbit, n, 1);
      moves.push(...plan(a, b, c));
      [dest[a], dest[b], dest[c]] = [dest[c]!, dest[a]!, dest[b]!];
    }
  }

  /** Restore the six fixed center arrows with sequences that leave the
   * 3x3 skeleton intact. Odd quarter-turns always occur in pairs. */
  function fixedCenters(state: Rubik.State, n: number): Move[][] {
    const angles = Array.from({length: 6}, (_, f) => Rubik.angle(state[f * n * n + (n*n-1)/2]!));
    const sequences: Move[][] = [];
    const face = (i: number) => Rubik.FACES[i]!;
    function pair(a: number, b: number) {
      // Rotate the U,R,F frame so its U and F coincide with a and b.
      const triples = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
      const middle = triples.flatMap(t => [t, t.slice(1)+t[0], t[2]!+t.slice(0,2)])
        .find(t => t[0] === face(a) && t[2] === face(b))![1]!;
      const out: Move[] = [];
      for (let j = 0; j < 7; j++) out.push(move(face(a)), move(middle), move(face(b)), move(middle,3));
      sequences.push(out);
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
      const out: Move[] = [];
      for (let j = 0; j < 2; j++) out.push(move(a), move(face(b)), move(face(b+3)),
        move(a,2), move(face(b),3), move(face(b+3),3));
      sequences.push(out);
    });
    return sequences;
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
    if (n % 2 && Rubik.directed(state)) commit(fixedCenters(state, n).flat());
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

  // ---- Layer-by-layer formulas for large cubes (N = 4..17) ----------------

  // Scale only the addresses of the corner and central edge stickers to
  // this order. Even cubes have no central edges. No virtual edges are made.
  function orientedOrbit(n: number, width: 2 | 3): Orbit {
    const slots = (width === 3 ? CORNER_FACELETS : EDGE_FACELETS).flat().map(i => {
      const face = Math.floor(i / 9), row = Math.floor(i / 3) % 3, col = i % 3;
      return face * n * n + (row * n + col) * (n - 1) / 2;
    });
    return { slots, offsets: [], mates: [] };
  }

  function orientedTargets(state: Rubik.State, orbit: Orbit, width: 2 | 3) {
    const area = state.length / 6;
    // The color and its clockwise neighbor identify a sticker uniquely.
    const keys = (color: (slot: number) => number) => orbit.slots.map((slot, i) => {
      const neighbor = i % width === width - 1 ? i + 1 - width : i + 1;
      return color(slot) * 6 + color(orbit.slots[neighbor]!);
    });
    const home = keys(i => Math.floor(i / area));
    return keys(i => state[i]! % 6).map(k => home.indexOf(k));
  }

  // Work from the lowest unfinished destination up. Each conjugated
  // three-cycle acts on just one orbit, so interleaving the plans by
  // physical height preserves every completed layer at formula boundaries.
  function planLayers(orbit: Orbit, n: number, dest: number[], width: 1 | 2 | 3,
                      emit: (layer: number, sequence: Move[]) => void) {
    const faces = Rubik.facelets(n);
    const height = (i: number) => faces[orbit.slots[i]!]!.pos[1] + (n + 1) / 2;
    const order = dest.map((_, i) => i).filter(i => i % width === 0).sort((a, b) => height(a) - height(b));
    planCycles(dest, width, order, () => cyclePlanner(orbit, n, width), (i, moves) => emit(height(i), moves));
  }

  // Each piece occupies 'width' consecutive slots in cyclic sticker order.
  // dest[slot] is the home slot of the sticker currently occupying it.
  export function planCycles<T>(
    dest: number[], width: 1 | 2 | 3, order: number[],
    makePlan: () => (a: number, b: number, c: number) => T[],
    emit: (slot: number, sequence: T[]) => void,
  ) {
    if (pieceParity(dest, width)) throw Error('Invalid permutation parity');
    const piece = (i: number) => Math.floor(i / width);
    const shift = (i: number, d: number) => piece(i) * width + (i + d + width) % width;
    let plan: ReturnType<typeof makePlan> | undefined;
    function cycle(a: number, b: number, c: number) {
      plan ??= makePlan();
      const moves = plan(a, b, c);
      for (let j = 0; j < width; j++) {
        const x = shift(a, j), y = shift(b, j), z = shift(c, j);
        [dest[x], dest[y], dest[z]] = [dest[z]!, dest[x]!, dest[y]!];
      }
      return moves;
    }
    for (const b of order) {
      if (dest[b] === b) continue;
      const a = dest.indexOf(b);
      if (piece(a) !== piece(b)) {
        // Fill b and, when possible, also put its former occupant home.
        const c = piece(dest[b]!) !== piece(a) ? dest[b]! :
          order.find(i => piece(i) !== piece(a) && i !== b && piece(dest[i]!) !== piece(i));
        if (c === undefined) throw Error('Unpaired swap');
        emit(b, cycle(a, b, c));
      } else {
        // Twist a pair in place. The spare is restored by the second cycle.
        const other = order.find(i => i !== b && dest[i] !== i);
        if (other === undefined) throw Error('Unpaired orientation');
        const spare = order.slice().reverse().find(i => i !== b && i !== other)!;
        const target = shift(other, b - dest[b]!);
        emit(b, [...cycle(b, other, spare), ...cycle(b, spare, target)]);
      }
    }
  }

  function solveLargeLayers(input: Rubik.State): { moves: Move[]; stages: StageInfo[] } {
    const problem = Rubik.validate(input);
    if (problem) throw Error(problem);
    const moves: Move[] = [], stages: StageInfo[] = [];
    if (Rubik.isSolved(input)) return { moves, stages };
    const n = Rubik.orderOf(input);
    let state = input;
    function play(phase: string, sequence: Move[], layer?: number) {
      const clean = Rubik.simplify(sequence);
      if (!clean.length) return;
      stages.push({ phase, ...(layer ? { layer } : {}), formula: format(clean), start: moves.length, count: clean.length });
      moves.push(...clean);
      state = applyMoves(state, clean);
    }

    play('orient', Rubik.normalize(state));
    const corners = orientedOrbit(n, 3);
    let dest = orientedTargets(state, corners, 3);
    if (pieceParity(dest, 3)) {
      // A face turn changes both corner and central edge parity. Prefer
      // the one leaving the most corner stickers in their home positions.
      let best = move('U'), score = -1;
      for (const face of Rubik.FACES) for (const turns of [1, 3] as const) {
        const candidate = move(face, turns), perm = permutation(candidate, n);
        const count = dest.filter((d, i) => perm[corners.slots[i]!] === corners.slots[d]).length;
        if (count > score) { best = candidate; score = count; }
      }
      play('directParity', [best]);
      dest = orientedTargets(state, corners, 3);
    }
    // Resolve global parity and fixed arrows before locking in the bottom.
    const orbits = Rubik.orbits(n);
    for (const orbit of orbits) {
      if (orbit.mates.length && parity(destinations(state, orbit))) {
        play('directWingParity', [layerTurn(0, orbit.offsets[0]!, 1, n)]);
      }
    }
    if (n % 2 && Rubik.directed(state)) {
      for (const seq of fixedCenters(state, n)) play('arrowCenters', seq);
    }
    const layers = Array.from({ length: n }, () => [] as { phase: string; sequence: Move[] }[]);
    const queue = (phase: string) => (layer: number, sequence: Move[]) => {
      layers[layer - 1]!.push({ phase, sequence });
    };
    planLayers(corners, n, dest, 3, queue('directCorners'));
    if (n % 2) {
      const edges = orientedOrbit(n, 2);
      planLayers(edges, n, orientedTargets(state, edges, 2), 2, queue('directMidges'));
    }
    for (const orbit of orbits) {
      planLayers(orbit, n, destinations(state, orbit), 1, queue(orbit.mates.length ? 'directWings' : 'directCenters'));
    }
    layers.forEach((batch, i) => {
      for (const { phase, sequence } of batch) play(phase, sequence, i + 1);
    });
    if (!Rubik.isSolved(state)) throw Error('Unsolved layer-by-layer state');
    return { moves, stages };
  }

  // ---- Reduction and layer-by-layer solver (N = 2..17) --------------------

  interface CompiledMacro {
    readonly moves: Move[];
    readonly perm: Uint8Array;
  }

  function compileMacros(list: readonly Move[][]): CompiledMacro[] {
    return list.map(moves => {
      let cur = Array.from({ length: 54 }, (_, i) => i);
      for (const m of moves) {
        const p = permutation(m, 3), next = new Array<number>(54);
        for (let i = 0; i < 54; i++) next[p[i]!] = cur[i]!;
        cur = next;
      }
      return { moves, perm: Uint8Array.from(cur) };
    });
  }

  function macroBfs(
    start: readonly number[],
    keyOf: (s: readonly number[]) => string,
    isGoal: (s: readonly number[]) => boolean,
    macros: readonly CompiledMacro[],
  ): Move[] {
    if (isGoal(start)) return [];
    const seen = new Set<string>([keyOf(start)]);
    const states: (readonly number[])[] = [start];
    const prev = [-1], via = [-1];
    for (let head = 0; head < states.length; head++) {
      const cur = states[head]!;
      for (let k = 0; k < macros.length; k++) {
        const p = macros[k]!.perm;
        const next = Array.from(p, src => cur[src]!);
        const key = keyOf(next);
        if (seen.has(key)) continue;
        if (isGoal(next)) {
          const seq: Move[][] = [macros[k]!.moves];
          for (let at = head; at > 0; at = prev[at]!) seq.push(macros[via[at]!]!.moves);
          seq.reverse();
          return seq.flat();
        }
        seen.add(key);
        states.push(next);
        prev.push(head);
        via.push(k);
      }
    }
    throw Error('Unreachable formula stage');
  }

  function composite3x3(state: Rubik.State): number[] {
    const n = Rubik.orderOf(state);
    if (n === 2) return Rubik.core(state);
    const mid = Math.floor(n / 2), out = new Array<number>(54);
    for (let f = 0; f < 6; f++) {
      for (let r = 0; r < 3; r++) {
        const row = r === 0 ? 0 : r === 2 ? n - 1 : mid;
        for (let c = 0; c < 3; c++) {
          const col = c === 0 ? 0 : c === 2 ? n - 1 : mid;
          out[f * 9 + r * 3 + c] = state[f * n * n + row * n + col]! % 6;
        }
      }
    }
    return out;
  }

  function cornerLoc(s: readonly number[], piece: number): number {
    const cc = CORNER_COLORS[piece]!;
    for (let slot = 0; slot < 8; slot++) {
      const fl = CORNER_FACELETS[slot]!;
      for (let ori = 0; ori < 3; ori++) {
        if (s[fl[ori]!] === cc[0] && s[fl[(ori + 1) % 3]!] === cc[1] && s[fl[(ori + 2) % 3]!] === cc[2]) {
          return slot * 3 + ori;
        }
      }
    }
    throw Error('Missing corner');
  }

  function edgeLoc(s: readonly number[], piece: number): number {
    const ec = EDGE_COLORS[piece]!;
    for (let slot = 0; slot < 12; slot++) {
      const fl = EDGE_FACELETS[slot]!;
      if (s[fl[0]] === ec[0] && s[fl[1]] === ec[1]) return slot * 2;
      if (s[fl[0]] === ec[1] && s[fl[1]] === ec[0]) return slot * 2 + 1;
    }
    throw Error('Missing edge');
  }

  function ollParityMoves(offset: number, n: number): Move[] {
    const d = (n + 1) / 2 - offset;
    const alg = `${d}R2 B2 U2 ${d}L U2 ${d}R' U2 ${d}R U2 F2 ${d}R F2 ${d}L' B2 ${d}R2`;
    const parsed = parse(alg, n);
    if (!parsed.ok) throw Error('Bad OLL parity');
    return parsed.moves;
  }

  function pllParityMoves(n: number): Move[] {
    const k = n / 2;
    const h: Move[] = [];
    for (let d = 2; d <= k; d++) h.push(move(d + 'R', 2));
    const w = move((k === 2 ? '' : String(k)) + 'Uw', 2);
    return [...h, move('U', 2), ...h, w, ...h, w, move('U', 2)];
  }

  export function solveStandard(input: Rubik.State): { moves: Move[]; stages: StageInfo[] } {
    const problem = Rubik.validate(input);
    if (problem) throw Error(problem);
    if (Rubik.isSolved(input)) return { moves: [], stages: [] };

    const n = Rubik.orderOf(input), arrows = Rubik.directed(input);
    let state = input;
    const allMoves: Move[] = [];
    const stages: StageInfo[] = [];

    function pushStage(phase: string, formula: string, rawMoves: readonly Move[]) {
      const clean = Rubik.simplify(rawMoves);
      if (!clean.length) return;
      state = applyMoves(state, clean);
      const prev = stages[stages.length - 1];
      if (prev && prev.phase === phase && prev.formula === formula) {
        const merged = Rubik.simplify([...allMoves.slice(prev.start), ...clean]);
        allMoves.length = prev.start;
        allMoves.push(...merged);
        if (merged.length) stages[stages.length - 1] = { phase, formula, start: prev.start, count: merged.length };
        else stages.pop();
        return;
      }
      stages.push({ phase, formula, start: allMoves.length, count: clean.length });
      allMoves.push(...clean);
    }

    // 0. Align fixed centers on odd cubes, or reference DBL corner on 2x2.
    if (n % 2 === 1) {
      pushStage('orient', 'xyz', Rubik.normalize(state));
    } else if (n === 2) {
      const rots = compileMacros(['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2'].map(alg3));
      const align = macroBfs(
        composite3x3(state),
        s => String(cornerLoc(s, 6)),
        s => cornerLoc(s, 6) === 6 * 3,
        rots,
      );
      pushStage('orient', 'xyz', align);
    }

    // 1. Reduction Stage 1 (N >= 4): Solve 6-face center colors via universal center commutator.
    if (n >= 4) {
      const allOrbits = Rubik.orbits(n);
      const centerOrbits = allOrbits.filter(o => !o.mates.length);
      const wingOrbits = allOrbits.filter(o => o.mates.length > 0);

      for (const orbit of centerOrbits) {
        const plain = state.map(v => v % 6);
        const dest = destinations(plain, orbit);
        pushStage('centers', 'centerComm', solveOrbit(orbit, n, dest));
      }

      // 2. Reduction Stage 2 (N >= 4): Pair 12 composite edges (+ OLL wing parity if odd slice parity).
      const area = n * n;
      const edgeFaces = EDGE_FACELETS.map(fl => [Math.floor(fl[0] / 9), Math.floor(fl[1] / 9)] as const);
      const want0 = new Array<number>(12), want1 = new Array<number>(12);

      if (n % 2 === 1) {
        const skel = Rubik.core(state);
        EDGE_FACELETS.forEach((fl, e) => {
          want0[e] = skel[fl[0]]! % 6;
          want1[e] = skel[fl[1]]! % 6;
        });
      } else {
        const w0 = wingOrbits[0]!;
        const ep = new Array<number>(12).fill(-1), eo = new Array<number>(12).fill(0);
        const used = new Array<boolean>(12).fill(false);
        for (let e = 0; e < 12; e++) {
          const [f0, f1] = edgeFaces[e]!;
          const k = w0.slots.findIndex((sIdx, idx) =>
            Math.floor(sIdx / area) === f0 && Math.floor(w0.mates[idx]! / area) === f1);
          const c0 = state[w0.slots[k]!]! % 6, c1 = state[w0.mates[k]!]! % 6;
          let j = EDGE_COLORS.findIndex(ec => ec[0] === c0 && ec[1] === c1), ori = 0;
          if (j < 0) { j = EDGE_COLORS.findIndex(ec => ec[0] === c1 && ec[1] === c0); ori = 1; }
          if (j >= 0 && !used[j]) { ep[e] = j; eo[e] = ori; used[j] = true; }
        }
        for (let e = 0; e < 12; e++) {
          if (ep[e]! < 0) {
            const j = used.findIndex(u => !u);
            ep[e] = j; eo[e] = 0; used[j] = true;
          }
        }
        if (eo.reduce((a, b) => a + b, 0) % 2 !== 0) eo[11]! ^= 1;
        for (let e = 0; e < 12; e++) {
          const ec = EDGE_COLORS[ep[e]!]!;
          want0[e] = eo[e] ? ec[1] : ec[0];
          want1[e] = eo[e] ? ec[0] : ec[1];
        }
      }

      function wingDest(orbit: Orbit): number[] {
        const targetKeys = orbit.slots.map((sIdx, k) => {
          const fa = Math.floor(sIdx / area), fb = Math.floor(orbit.mates[k]! / area);
          const e = edgeFaces.findIndex(([f0, f1]) => (f0 === fa && f1 === fb) || (f0 === fb && f1 === fa));
          const [f0] = edgeFaces[e]!;
          const ca = f0 === fa ? want0[e]! : want1[e]!;
          const cb = f0 === fa ? want1[e]! : want0[e]!;
          return ca * 6 + cb;
        });
        const curKeys = orbit.slots.map((sIdx, k) =>
          (state[sIdx]! % 6) * 6 + (state[orbit.mates[k]!]! % 6));
        return curKeys.map(key => targetKeys.indexOf(key));
      }

      for (const orbit of wingOrbits) {
        let dest = wingDest(orbit);
        if (parity(dest)) {
          pushStage('ollParity', 'ollParityAlg', ollParityMoves(orbit.offsets[0]!, n));
          dest = wingDest(orbit);
        }
        pushStage('edges', 'edgeComm', solveOrbit(orbit, n, dest));
      }
    }

    // 3. Layer-by-Layer 3x3 / 2x2 Universal Formulas Stage.
    const uTurns = ['U', 'U2', "U'"].map(alg3);

    // 3a. Bottom Cross (N >= 3)
    if (n >= 3) {
      const outer18 = compileMacros(
        ['U', 'R', 'F', 'D', 'L', 'B'].flatMap(b => [move(b, 1), move(b, 2), move(b, 3)]).map(m => [m]),
      );
      const crossOrder = [5, 4, 7, 6];
      for (let k = 0; k < 4; k++) {
        const active = crossOrder.slice(0, k + 1);
        const stepMoves = macroBfs(
          composite3x3(state),
          s => active.map(p => edgeLoc(s, p)).join(','),
          s => active.every(p => edgeLoc(s, p) === p * 2),
          outer18,
        );
        pushStage('cross', 'crossAlg', stepMoves);
      }
    }

    // 3b. First-Layer Corners via Sexy Move (R U R' U')
    {
      const pillars: Record<number, { sexy: Move[]; rev: Move[] }> = {
        4: { sexy: alg3("R U R' U'"), rev: alg3("U R U' R'") },
        5: { sexy: alg3("F U F' U'"), rev: alg3("U F U' F'") },
        6: { sexy: alg3("L U L' U'"), rev: alg3("U L U' L'") },
        7: { sexy: alg3("B U B' U'"), rev: alg3("U B U' B'") },
      };
      for (const cIdx of [6, 4, 5, 7]) {
        let s3 = composite3x3(state);
        const loc = cornerLoc(s3, cIdx);
        if (loc === cIdx * 3) continue;
        const slot = Math.floor(loc / 3);
        if (slot >= 4 && slot !== cIdx) {
          pushStage('f2lCorners', 'sexyMove', pillars[slot]!.sexy);
          s3 = composite3x3(state);
        }
        const macros = compileMacros([...uTurns, pillars[cIdx]!.sexy, pillars[cIdx]!.rev]);
        const insert = macroBfs(
          s3,
          s => String(cornerLoc(s, cIdx)),
          s => cornerLoc(s, cIdx) === cIdx * 3,
          macros,
        );
        pushStage('f2lCorners', 'sexyMove', insert);
      }
    }

    // 3c. Middle-Layer Edges via Left/Right Edge Insert (U R U' R' U' F' U F)
    if (n >= 3) {
      const midAlgs: Record<number, { right: Move[]; left: Move[] }> = {
        8:  { right: alg3("U R U' R' U' F' U F"), left: alg3("U' F' U F U R U' R'") },
        11: { right: alg3("U B U' B' U' R' U R"), left: alg3("U' R' U R U B U' B'") },
        10: { right: alg3("U L U' L' U' B' U B"), left: alg3("U' B' U B U L U' L'") },
        9:  { right: alg3("U F U' F' U' L' U L"), left: alg3("U' L' U L U F U' F'") },
      };
      for (const eIdx of [8, 11, 10, 9]) {
        let s3 = composite3x3(state);
        const loc = edgeLoc(s3, eIdx);
        if (loc === eIdx * 2) continue;
        const slot = Math.floor(loc / 2);
        if (slot >= 8 && slot !== eIdx) {
          pushStage('middleEdges', 'midEdgeAlg', midAlgs[slot]!.right);
          s3 = composite3x3(state);
        }
        const macros = compileMacros([...uTurns, midAlgs[eIdx]!.right, midAlgs[eIdx]!.left]);
        const insert = macroBfs(
          s3,
          s => String(edgeLoc(s, eIdx)),
          s => edgeLoc(s, eIdx) === eIdx * 2,
          macros,
        );
        pushStage('middleEdges', 'midEdgeAlg', insert);
      }
    }

    // 3d. Top Cross via F R U R' U' F'
    if (n >= 3) {
      const topCrossMacros = compileMacros([
        ...uTurns,
        alg3("F R U R' U' F'"),
        alg3("F U R U' R' F'"),
      ]);
      const orientEdges = macroBfs(
        composite3x3(state),
        s => `${+(s[1] === 0)}${+(s[3] === 0)}${+(s[5] === 0)}${+(s[7] === 0)}`,
        s => s[1] === 0 && s[3] === 0 && s[5] === 0 && s[7] === 0,
        topCrossMacros,
      );
      pushStage('topCross', 'topCrossAlg', orientEdges);
    }

    // 3e. Top Corner Orientation via Sune (R U R' U R U2 R')
    {
      const suneMacros = compileMacros([
        ...uTurns,
        alg3("R U R' U R U2 R'"),
        alg3("R U2 R' U' R U' R'"),
      ]);
      const uCorners = [0, 1, 2, 3];
      const orientCorners = macroBfs(
        composite3x3(state),
        s => uCorners.map(slot => CORNER_FACELETS[slot]!.findIndex(i => s[i] === 0)).join(','),
        s => s[0] === 0 && s[2] === 0 && s[6] === 0 && s[8] === 0,
        suneMacros,
      );
      pushStage('topCornersOrient', 'suneAlg', orientCorners);
    }

    // 3f. Top Corner Permutation via T-Perm (R U R' U' R' F R2 U' R' U' R U R' F')
    {
      const tPermMacros = compileMacros([
        ...uTurns,
        alg3("R U R' U' R' F R2 U' R' U' R U R' F'"),
      ]);
      const permCorners = macroBfs(
        composite3x3(state),
        s => [0, 1, 2, 3].map(p => cornerLoc(s, p)).join(','),
        s => [0, 1, 2, 3].every(p => cornerLoc(s, p) === p * 3),
        tPermMacros,
      );
      pushStage('topCornersPerm', 'tPermAlg', permCorners);
    }

    // 3g. Even-cube PLL Parity + Top Edge Permutation via Ua/Ub 3-edge cycle
    if (n >= 3) {
      let s3 = composite3x3(state);
      const uEdgePerm = [0, 1, 2, 3].map(p => Math.floor(edgeLoc(s3, p) / 2));
      if (parity(uEdgePerm)) {
        if (n % 2 !== 0) throw Error('Unexpected odd edge parity');
        pushStage('pllParity', 'pllParityAlg', pllParityMoves(n));
        s3 = composite3x3(state);
      }
      const uPermMacros = compileMacros([
        ...uTurns,
        alg3(Rubik.U_PERM),
        alg3("R U' R U R U R U' R' U' R2"),
      ]);
      const permEdges = macroBfs(
        s3,
        s => `${cornerLoc(s, 0)}|${[0, 1, 2, 3].map(p => edgeLoc(s, p)).join(',')}`,
        s => cornerLoc(s, 0) === 0 && [0, 1, 2, 3].every(p => edgeLoc(s, p) === p * 2),
        uPermMacros,
      );
      pushStage('topEdgesPerm', 'uPermAlg', permEdges);
    }

    // 4. Arrow Mode Post-Alignment (Fixed center arrow twists & same-face center slots)
    if (arrows && !Rubik.isSolved(state)) {
      if (n % 2 === 1) {
        pushStage('arrowCenters', 'centerTwistAlg', fixedCenters(state, n).flat());
      }
      if (n >= 4) {
        for (const orbit of Rubik.orbits(n)) {
          if (orbit.mates.length) continue;
          const dest = destinations(state, orbit);
          pushStage('arrowCenters', 'centerComm', solveOrbit(orbit, n, dest));
        }
      }
    }

    if (!Rubik.isSolved(state)) throw Error('Unsolved formula state');
    return { moves: allMoves, stages };
  }

  export function install() {
    self.onmessage = ({ data }) => {
      try {
        if (data.puzzle) {
          const puzzle = data.puzzle as Twisty.PuzzleId;
          if (puzzle === 'sq1' && data.method === 'fast') {
            const moves = Sq1Tnoodle.solve(data.state);
            self.postMessage({ id: data.id, ok: true, solution: Twisty.getPuzzle(puzzle).format(moves), stages: [] });
            return;
          }
          const { moves, stages } = TwistySolver.solveWithStages(puzzle, data.state, data.method);
          self.postMessage({ id: data.id, ok: true, solution: Twisty.getPuzzle(puzzle).format(moves), stages });
        } else {
          const n = Rubik.orderOf(data.state);
          const method = data.method ?? 'fast';
          if (!Rubik.solveMethods(n).includes(method)) throw Error('Unsupported solve method');
          const { moves, stages } = method === 'fast' ? { moves: solve(data.state), stages: [] } :
            method === 'layer' && n >= 4 ? solveLargeLayers(data.state) : solveStandard(data.state);
          self.postMessage({ id: data.id, ok: true, solution: format(moves), stages });
        }
      } catch (err) {
        self.postMessage({ id: data.id, ok: false, error: String(err) });
      }
    };
  }
}
