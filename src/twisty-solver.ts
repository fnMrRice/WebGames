// Offline Web Worker solvers for Pyraminx, Skewb, Mastermorphix, and Square-1.
namespace TwistySolver {
  type Move = Twisty.Move;
  type State = Twisty.State;
  const {
    PYRAMINX, SKEWB, MASTERMORPHIX, SQ1, SQ2, SQ4, MIRROR, MEGAMINX, GEAR,
    CUBE_GROUP, MORPH_SLOTS, MIRROR_SLOTS, SQ1_SOLVED, SQ1_SLASH_MOVE,
    sq1CanSlash, sq4CanSlash, sq1UdMove, sq4InnerMove, sq1ApplyMove, sq4ApplyMove, qRot,
  } = Twisty;

  // ---- 1. Pyraminx Optimal IDA* Solver (<= 11 body moves + <= 4 tips) -----

  let pyraCache: {
    tips: { piece: number; moves: [Move | null, Move, Move] }[];
    centers: number[];
    edges: number[];
    layerMoves: { move: Move; nextOf: (s: State) => State }[];
    pruneC: Map<string, number>;
    pruneEA: Map<string, number>;
    pruneEB: Map<string, number>;
  } | null = null;

  function ensurePyra() {
    if (pyraCache) return pyraCache;
    const baseSolved = PYRAMINX.solved();
    const parse1 = (tok: string) => {
      const r = PYRAMINX.parse(tok);
      if (!r.ok || !r.moves[0]) throw Error('Bad pyra token ' + tok);
      return r.moves[0];
    };

    const tipLetters = ['u', 'l', 'r', 'b'];
    const tipPieces = new Set<number>();
    const tips = tipLetters.map(ch => {
      const m1 = parse1(ch), m2 = parse1(ch + "'");
      const after = PYRAMINX.applyMove(baseSolved, m1);
      const piece = after.findIndex((v, i) => v !== baseSolved[i]);
      tipPieces.add(piece);
      return { piece, moves: [null, m1, m2] as [Move | null, Move, Move] };
    });

    const layerBases = ['U', 'L', 'R', 'B'];
    const layerMoves = layerBases.flatMap(b => [parse1(b), parse1(b + "'")]).map(move => ({
      move,
      nextOf: (s: State) => PYRAMINX.applyMove(s, move),
    }));

    // Axial centers are moved by exactly 1 layer base; edges are moved by 2 layer bases.
    const centers: number[] = [], edges: number[] = [];
    for (let i = 0; i < baseSolved.length; i++) {
      if (tipPieces.has(i)) continue;
      let movedBy = 0;
      for (const b of layerBases) {
        const after = PYRAMINX.applyMove(baseSolved, parse1(b));
        if (after[i] !== baseSolved[i]) movedBy++;
      }
      if (movedBy === 1) centers.push(i);
      else edges.push(i);
    }

    function buildPrune(keyFn: (s: State) => string): Map<string, number> {
      const dist = new Map<string, number>();
      const q: State[] = [baseSolved];
      dist.set(keyFn(baseSolved), 0);
      for (let h = 0; h < q.length; h++) {
        const cur = q[h]!;
        const d = dist.get(keyFn(cur))!;
        for (const lm of layerMoves) {
          const nxt = lm.nextOf(cur);
          const k = keyFn(nxt);
          if (!dist.has(k)) {
            dist.set(k, d + 1);
            q.push(nxt);
          }
        }
      }
      return dist;
    }

    const keyC = (s: State) => centers.map(i => s[i]).join(',');
    const keyEA = (s: State) => edges.slice(0, 3).map(i => s[i]).join(',');
    const keyEB = (s: State) => edges.slice(3, 6).map(i => s[i]).join(',');

    pyraCache = {
      tips, centers, edges, layerMoves,
      pruneC: buildPrune(keyC),
      pruneEA: buildPrune(keyEA),
      pruneEB: buildPrune(keyEB),
    };
    return pyraCache;
  }

  export function solvePyraminx(input: State): Move[] {
    if (PYRAMINX.isSolved(input)) return [];
    const { tips, centers, edges, layerMoves, pruneC, pruneEA, pruneEB } = ensurePyra();
    // A body turn carries its tip with it. Solve the body first, then
    // correct only the relative twists that remain at the four tips.
    const state = input;
    const hOf = (s: State) => Math.max(
      pruneC.get(centers.map(i => s[i]).join(',')) ?? 12,
      pruneEA.get(edges.slice(0, 3).map(i => s[i]).join(',')) ?? 12,
      pruneEB.get(edges.slice(3, 6).map(i => s[i]).join(',')) ?? 12,
    );
    const bodySolved = (s: State) => centers.every(i => !s[i]) && edges.every(i => !s[i]);
    const path: Move[] = [];

    function dfs(s: State, g: number, bound: number, lastBase: string): number {
      const h = hOf(s);
      if (g + h > bound) return g + h;
      if (bodySolved(s)) return -1;
      let min = Infinity;
      for (const lm of layerMoves) {
        if (lm.move.base === lastBase) continue;
        path.push(lm.move);
        const res = dfs(lm.nextOf(s), g + 1, bound, lm.move.base!);
        if (res === -1) return -1;
        if (res < min) min = res;
        path.pop();
      }
      return min;
    }

    let bound = hOf(state);
    while (bound <= 11) {
      const res = dfs(state, 0, bound, '');
      if (res === -1) {
        const body = PYRAMINX.applyMoves(state, path);
        for (const { piece, moves } of tips) {
          if (body[piece] === 0) continue;
          const tip = [moves[1], moves[2]].find(m => PYRAMINX.applyMove(body, m)[piece] === 0);
          if (!tip) throw Error('Invalid tip');
          path.push(tip);
        }
        return path;
      }
      bound = res;
    }
    throw Error('Unreachable Pyraminx state');
  }

  // ---- 2. Skewb Optimal IDA* Solver (<= 11 moves) -------------------------

  let skewbCache: {
    ufrPiece: number;
    centers: number[];
    corners: number[];
    wcaMoves: { move: Move; axis: Twisty.Vec3; turns: number; nextOf: (s: State) => State }[];
    allByAxis: { move: Move; axis: Twisty.Vec3; turns: number }[];
    pruneCenters: Map<string, number>;
    pruneCorners: Map<string, number>;
  } | null = null;

  function ensureSkewb() {
    if (skewbCache) return skewbCache;
    const baseSolved = SKEWB.solved();
    const parse1 = (tok: string) => {
      const r = SKEWB.parse(tok);
      if (!r.ok || !r.moves[0]) throw Error('Bad skewb token ' + tok);
      return r.moves[0];
    };

    const centers: number[] = [], corners: number[] = [];
    let ufrPiece = -1;
    SKEWB.pieces.forEach((p, idx) => {
      if (p.stickers.length === 1) centers.push(idx);
      else {
        const c = p.homeCenter;
        if (c[0] > 0 && c[1] > 0 && c[2] > 0) ufrPiece = idx;
        else corners.push(idx);
      }
    });

    const wcaBases = ['R', 'L', 'U', 'B'];
    const allBases = ['R', 'L', 'U', 'B', 'r', 'l', 'd', 'f'];
    const allByAxis = allBases.flatMap(b => [1, 2].map(turns => {
      const move = parse1(b + (turns === 2 ? "'" : ''));
      const anim = SKEWB.animFor(baseSolved, move);
      return { move, axis: anim.axis, turns };
    }));
    const wcaMoves = wcaBases.flatMap(b => [1, 2].map(turns => {
      const move = parse1(b + (turns === 2 ? "'" : ''));
      const anim = SKEWB.animFor(baseSolved, move);
      return { move, axis: anim.axis, turns, nextOf: (s: State) => SKEWB.applyMove(s, move) };
    }));

    function buildPrune(keyFn: (s: State) => string): Map<string, number> {
      const dist = new Map<string, number>();
      const q: State[] = [baseSolved];
      dist.set(keyFn(baseSolved), 0);
      for (let h = 0; h < q.length; h++) {
        const cur = q[h]!;
        const d = dist.get(keyFn(cur))!;
        for (const wm of wcaMoves) {
          const nxt = wm.nextOf(cur);
          const k = keyFn(nxt);
          if (!dist.has(k)) {
            dist.set(k, d + 1);
            q.push(nxt);
          }
        }
      }
      return dist;
    }

    // Center sticker world normal uniquely identifies its face (independent of 180-deg diamond spin!)
    const centerFaceKey = (s: State) => centers.map(i => {
      const n = qRot(CUBE_GROUP.quats[s[i]!]!, SKEWB.pieces[i]!.stickers[0]!.normal);
      return `${Math.round(n[0])},${Math.round(n[1])},${Math.round(n[2])}`;
    }).join('|');
    const cornerKey = (s: State) => corners.map(i => s[i]).join(',');

    skewbCache = {
      ufrPiece, centers, corners, wcaMoves, allByAxis,
      pruneCenters: buildPrune(centerFaceKey),
      pruneCorners: buildPrune(cornerKey),
    };
    return skewbCache;
  }

  export function solveSkewb(input: State): Move[] {
    if (SKEWB.isSolved(input)) return [];
    const { ufrPiece, centers, corners, wcaMoves, allByAxis, pruneCenters, pruneCorners } = ensureSkewb();

    // Rotate frame by G^{-1} so UFR corner is at identity rotation 0.
    const gRot = input[ufrPiece]!;
    const gInv = CUBE_GROUP.inv[gRot]!;
    const aligned = input.map(r => CUBE_GROUP.mul[gInv]![r]!);

    const centerFaceKey = (s: State) => centers.map(i => {
      const n = qRot(CUBE_GROUP.quats[s[i]!]!, SKEWB.pieces[i]!.stickers[0]!.normal);
      return `${Math.round(n[0])},${Math.round(n[1])},${Math.round(n[2])}`;
    }).join('|');

    const hOf = (s: State) => Math.max(
      pruneCenters.get(centerFaceKey(s)) ?? 12,
      pruneCorners.get(corners.map(i => s[i]).join(',')) ?? 12,
    );

    const path: { axis: Twisty.Vec3; turns: number; base: string }[] = [];
    function dfs(s: State, g: number, bound: number, lastBase: string): number {
      const h = hOf(s);
      if (g + h > bound) return g + h;
      if (SKEWB.isSolved(s)) return -1;
      let min = Infinity;
      for (const wm of wcaMoves) {
        if (wm.move.base === lastBase) continue;
        path.push({ axis: wm.axis, turns: wm.turns, base: wm.move.base! });
        const res = dfs(wm.nextOf(s), g + 1, bound, wm.move.base!);
        if (res === -1) return -1;
        if (res < min) min = res;
        path.pop();
      }
      return min;
    }

    let bound = hOf(aligned);
    while (bound <= 11) {
      if (dfs(aligned, 0, bound, '') === -1) {
        // Conjugate each WCA move back by gRot into the actual puzzle orientation
        const gQuat = CUBE_GROUP.quats[gRot]!;
        return path.map(step => {
          const worldAxis = qRot(gQuat, step.axis);
          const match = allByAxis.find(cand =>
            cand.turns === step.turns &&
            Twisty.vDot(cand.axis, worldAxis) > 0.99,
          );
          if (!match) throw Error('Missing conjugated Skewb axis');
          return match.move;
        });
      }
      bound++;
    }
    throw Error('Unreachable Skewb state');
  }

  // ---- 3. Mastermorphix Offline Solver (via directed 3x3 Supercube) -------

  function cubiesToRubikState(state: State, slots: readonly Twisty.MorphCubieSlot[]): number[] {
    const faces = Rubik.FACELETS;
    const slotByPos = new Map<string, number>();
    for (const sl of slots) slotByPos.set(`${sl.ix},${sl.iy},${sl.iz}`, sl.meshId);
    const faceletByKey = new Map<string, number>();
    faces.forEach((f, idx) => faceletByKey.set(`${f.pos.join(',')}|${f.normal.join(',')}`, idx));

    const roundVec = (v: Twisty.Vec3): Twisty.Vec3 => [
      Math.round(v[0]) + 0, Math.round(v[1]) + 0, Math.round(v[2]) + 0,
    ];

    const out = new Array<number>(54);
    faces.forEach((f, srcIdx) => {
      const homeFace = Math.floor(srcIdx / 9);
      const meshId = slotByPos.get(f.pos.join(','))!;
      const q = CUBE_GROUP.quats[state[meshId]!]!;
      const p2 = roundVec(qRot(q, f.pos));
      const n2 = roundVec(qRot(q, f.normal));
      const r2 = roundVec(qRot(q, Rubik.FACE_FRAMES[homeFace]!.right));
      const destIdx = faceletByKey.get(`${p2.join(',')}|${n2.join(',')}`)!;
      const destFace = Math.floor(destIdx / 9);
      const { right: dr, down: dd } = Rubik.FACE_FRAMES[destFace]!;
      const dotR = r2[0] * dr[0] + r2[1] * dr[1] + r2[2] * dr[2];
      const dotD = r2[0] * dd[0] + r2[1] * dd[1] + r2[2] * dd[2];
      const spin = dotR === 1 ? 0 : dotD === 1 ? 1 : dotR === -1 ? 2 : 3;
      out[destIdx] = Rubik.sticker(homeFace, spin);
    });
    return out;
  }

  function morphToRubikState(state: State): number[] {
    return cubiesToRubikState(state, MORPH_SLOTS);
  }

  // Short 8-move M/E/S commutators that twist a pair of adjacent 3x3 centers by ±90° (leaving all edges/corners fixed).
  const MIRROR_CENTER_PAIR_ALGS: readonly [number, number, string][] = [
    [0, 1, "M E' M' U M E M' U'"],   // U, R
    [0, 4, "M E M' U M E' M' U'"],   // U, L
    [0, 2, "S E S' U S E' S' U'"],   // U, F
    [0, 5, "S E' S' U S E S' U'"],   // U, B
    [3, 1, "M' E' M D M' E M D'"],   // D, R
    [3, 4, "M' E M D M' E' M D'"],   // D, L
    [3, 2, "S' E S D S' E' S D'"],   // D, F
    [3, 5, "S' E' S D S' E S D'"],   // D, B
    [2, 1, "M' S' M F M' S M F'"],   // F, R
    [2, 4, "M' S M F M' S' M F'"],   // F, L
    [5, 1, "M S' M' B M S M' B'"],   // B, R
    [5, 4, "M S M' B M S' M' B'"],   // B, L
  ];

  export function solveMirror(input: State, method?: Rubik.SolveMethod): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    if (MIRROR.isSolved(input)) return { moves: [], stages: [] };
    const rubikState = cubiesToRubikState(input, MIRROR_SLOTS);
    if (method === 'layer' || method === 'reduction') {
      const { moves: rm, stages } = NxSolver.solveStandard(rubikState);
      const parsed = MIRROR.parse(Rubik.format(rm), 100000);
      if (!parsed.ok) throw Error('Mirror move translation failed');
      return { moves: parsed.moves, stages };
    }
    // Fast mode: solve plain 3x3 via Kociemba (~18-20 moves), then fix only 90°-twisted centers
    // (180° center twists are physically symmetric/flush on Mirror Cube) using 8-move M/E/S commutators.
    const plain = rubikState.map(v => v % 6);
    const baseMoves = NxSolver.solve(plain);
    let cur = Rubik.applyMoves(rubikState, baseMoves);
    const outTokens: string[] = baseMoves.length ? [Rubik.format(baseMoves)] : [];
    const oddFaces = () => [0, 1, 2, 3, 4, 5].filter(f => (Rubik.angle(cur[f * 9 + 4]!) & 1) === 1);
    const applyAlg = (alg: string) => {
      const p = Rubik.parse(alg, 3);
      if (!p.ok) throw Error('Mirror center alg failed');
      cur = Rubik.applyMoves(cur, p.moves);
      outTokens.push(alg);
    };
    const findPairAlg = (a: number, b: number) =>
      MIRROR_CENTER_PAIR_ALGS.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2];
    for (let guard = 0; guard < 6; guard++) {
      const odds = oddFaces();
      if (odds.length < 2) break;
      let applied = false;
      for (let i = 0; i < odds.length && !applied; i++) {
        for (let j = i + 1; j < odds.length && !applied; j++) {
          const alg = findPairAlg(odds[i]!, odds[j]!);
          if (alg) { applyAlg(alg); applied = true; }
        }
      }
      if (!applied) {
        // Remaining odd pair is opposite faces (e.g. U & D): bridge through an adjacent face (F)
        const a = odds[0]!, b = odds[1]!;
        const mid = [2, 1, 0].find(f => f !== a && f !== b)!;
        applyAlg(findPairAlg(a, mid)!);
        applyAlg(findPairAlg(mid, b)!);
      }
    }
    const parsed = MIRROR.parse(outTokens.join(' '), 100000);
    if (!parsed.ok) throw Error('Mirror move translation failed');
    return { moves: MIRROR.simplify(parsed.moves), stages: [] };
  }

  // Meet in the middle before the longer two-phase solutions. Search at
  // most two moves from each side, with no knowledge of the scramble.
  function shortSolution(p: Twisty.PuzzleAdapter, input: State, candidates: Move[]): Move[] | undefined {
    function* nearby(start: State) {
      yield { state: start, path: [] as Move[] };
      for (const first of candidates) {
        if (p.canApply(start, first)) yield { state: p.applyMove(start, first), path: [first] };
      }
      for (const first of candidates) {
        if (!p.canApply(start, first)) continue;
        const state = p.applyMove(start, first);
        for (const second of candidates) {
          if ((first.kind ?? first.base) === (second.kind ?? second.base)) continue;
          if (p.canApply(state, second)) yield { state: p.applyMove(state, second), path: [first, second] };
        }
      }
    }
    const goal = new Map<string, Move[]>();
    for (const { state, path } of nearby(p.solved())) {
      const key = p.serialize(state);
      if (!goal.has(key)) goal.set(key, path);
    }
    let best: Move[] | undefined;
    for (const { state, path } of nearby(input)) {
      if (best && path.length >= best.length) break;
      const back = goal.get(p.serialize(state));
      if (back && (!best || path.length + back.length < best.length)) best = [...path, ...p.invert(back)];
    }
    return best;
  }

  export function solveMastermorphix(input: State): Move[] {
    if (MASTERMORPHIX.isSolved(input)) return [];
    const turns = MASTERMORPHIX.parse([...'RLUDFBMESxyz'].map(b => b + ' ' + b + "2 " + b + "'").join(' '));
    if (!turns.ok) throw Error('Invalid Mastermorphix moves');
    const short = shortSolution(MASTERMORPHIX, input, turns.moves);
    if (short) return short;
    const rubikState = morphToRubikState(input);
    const rubikMoves = NxSolver.solve(rubikState);
    const parsed = MASTERMORPHIX.parse(Rubik.format(rubikMoves), 100000);
    if (!parsed.ok) throw Error('Mastermorphix move translation failed');
    return MASTERMORPHIX.simplify(parsed.moves);
  }

  // ---- 4. Square-1 Two-Phase Offline Solver -------------------------------

  function sq1ExtractPieces(s: State): number[] {
    const list: number[] = [];
    for (let i = 0; i < 24; i++) if (s[i]! < 16) list.push(s[i]!);
    return list;
  }

  const SQ1_HOME_LIST = sq1ExtractPieces(SQ1_SOLVED);
  const SQ1_HOME_PARITY = Rubik.parity(SQ1_HOME_LIST);

  function sq1RelParity(s: State): number {
    return Rubik.parity(sq1ExtractPieces(s)) ^ SQ1_HOME_PARITY;
  }

  function sq1ShapeMask(s: State): number {
    let m = 0;
    for (let i = 0; i < 24; i++) if (s[i]! >= 16) m |= (1 << i);
    return m;
  }

  function sq1Phase1Key(s: State): number {
    return sq1ShapeMask(s) * 4 + s[24]! * 2 + sq1RelParity(s);
  }

  interface Sq1Phase1Node {
    readonly u: number;
    readonly d: number;
    readonly slashAfter: boolean;
  }

  let sq1Tables: {
    goalKey: number;
    phase1: Map<number, Sq1Phase1Node>;
    corners: PermutationTable;
    edges: PermutationTable;
  } | null = null;

  // Cube-shape corner slots (sectors 1, 4, 7, 10 on top & bottom) and edge slots (0, 3, 6, 9 on top & bottom)
  const SQ1_CORNER_SECTORS = [1, 4, 7, 10, 13, 16, 19, 22] as const;
  const SQ1_EDGE_SECTORS = [0, 3, 6, 9, 12, 15, 18, 21] as const;
  const SQ1_HOME_CORNERS = SQ1_CORNER_SECTORS.map(k => SQ1_SOLVED[k]!); // [3, 2, 1, 0, 4, 5, 6, 7]
  const SQ1_HOME_EDGES = SQ1_EDGE_SECTORS.map(k => SQ1_SOLVED[k]!);     // [8, 11, 10, 9, 12, 13, 14, 15]

  // Eight 3-bit entries encode the source piece at each destination.
  // Search once from home. Walking back applies the inverse of each macro.
  function pack(perm: readonly number[]) {
    return perm.reduce((bits, p, i) => bits | (p << (3 * i)), 0);
  }

  function permute(bits: number, perm: Uint8Array) {
    let next = 0;
    for (let i = 0; i < 8; i++) next |= ((bits >>> (3 * perm[i]!)) & 7) << (3 * i);
    return next;
  }

  type PermutationTable = (permutation: number[]) => Move[];
  function buildTable(macros: { moves: Move[]; perm: Uint8Array }[], count: number): PermutationTable {
    const home = pack([0,1,2,3,4,5,6,7]);
    const via = new Map([[home, -1]]);
    const inverse = macros.map(({ moves, perm }) => {
      const back = new Uint8Array(8);
      perm.forEach((p, i) => { back[p] = i; });
      return { moves: SQ1.invert(moves), perm: back };
    });
    // Map iteration visits newly inserted keys in breadth-first order.
    for (const bits of via.keys()) {
      for (let m = 0; m < macros.length; m++) {
        const next = permute(bits, macros[m]!.perm);
        if (!via.has(next)) via.set(next, m);
      }
    }
    if (via.size !== count) throw Error('Incomplete SQ-1 table');
    return permutation => {
      let bits = pack(permutation);
      const result: Move[] = [];
      while (bits !== home) {
        const m = via.get(bits);
        if (m === undefined) throw Error('Unreachable SQ-1 permutation');
        result.push(...inverse[m]!.moves);
        bits = permute(bits, inverse[m]!.perm);
      }
      return result;
    };
  }

  function ensureSq1() {
    if (sq1Tables) return sq1Tables;
    const goalKey = sq1Phase1Key(SQ1_SOLVED);
    const phase1 = new Map<number, Sq1Phase1Node>();
    // Seed each slashable alignment of cube shape once.
    const bfsQueue: State[] = [SQ1_SOLVED];
    phase1.set(goalKey, { u: 0, d: 0, slashAfter: false });
    for (let u = -5; u <= 6; u++) {
      for (let d = -5; d <= 6; d++) {
        const s = sq1ApplyMove(SQ1_SOLVED, sq1UdMove(u, d));
        if (!sq1CanSlash(s)) continue;
        const k = sq1Phase1Key(s);
        if (phase1.has(k)) continue;
        phase1.set(k, { u: -u, d: -d, slashAfter: false });
        bfsQueue.push(s);
      }
    }

    for (let head = 0; head < bfsQueue.length; head++) {
      const cur = bfsQueue[head]!;
      // Reversing a slice and then rotating by (-u,-d) gives a predecessor.
      const beforeSlash = sq1ApplyMove(cur, SQ1_SLASH_MOVE);
      for (let u = -5; u <= 6; u++) {
        // Quick filter on top ring alone before inner d loop!
        const uShift = ((-u) % 12 + 12) % 12;
        if (beforeSlash[uShift]! >= 16 || beforeSlash[(6 + uShift) % 12]! >= 16) continue;
        for (let d = -5; d <= 6; d++) {
          const dShift = (d % 12 + 12) % 12; // applying -d to bot uses (k - (-d)) = k + d
          if (beforeSlash[12 + dShift]! >= 16 || beforeSlash[12 + (6 + dShift) % 12]! >= 16) continue;
          const pred = sq1ApplyMove(beforeSlash, sq1UdMove(-u, -d));
          const pKey = sq1Phase1Key(pred);
          if (!phase1.has(pKey)) {
            phase1.set(pKey, { u, d, slashAfter: true });
            bfsQueue.push(pred);
          }
        }
      }
    }

    // Compile cube-shape macros for Phase 2b (corners) & Phase 2c (pure edges)
    function parseSq1(str: string): Move[] {
      const r = SQ1.parse(str);
      if (!r.ok) throw Error('Bad SQ1 macro: ' + str);
      return r.moves;
    }

    function compileCubeMacro(moves: Move[]) {
      const after = Twisty.tryMoves(SQ1, SQ1_SOLVED, moves);
      if (!after || sq1Phase1Key(after) !== goalKey) throw Error('Invalid SQ-1 macro');
      // cPerm[destSlot] = srcSlot (which of the 8 corner slots moved into destSlot)
      const cPerm = Uint8Array.from(SQ1_CORNER_SECTORS, k => SQ1_HOME_CORNERS.indexOf(after[k]!));
      const ePerm = Uint8Array.from(SQ1_EDGE_SECTORS, k => SQ1_HOME_EDGES.indexOf(after[k]!));
      return { moves, cPerm, ePerm };
    }

    const m2 = parseSq1('(1,0) / (-1,-1) / (0,1)');
    const mu30 = parseSq1('(1,0) / (3,0) / (-1,0)');
    const mu03 = parseSq1('(1,0) / (0,3) / (-1,0)');
    const md30 = parseSq1('(0,-1) / (3,0) / (0,1)');
    const md03 = parseSq1('(0,-1) / (0,3) / (0,1)');

    const cornerMacroList: Move[][] = [
      parseSq1('(3,0)'), parseSq1('(-3,0)'), parseSq1('(6,0)'),
      parseSq1('(0,3)'), parseSq1('(0,-3)'), parseSq1('(0,6)'),
      mu30, SQ1.invert(mu30),
      mu03, SQ1.invert(mu03),
      md30, SQ1.invert(md30),
      md03, SQ1.invert(md03),
      m2,
    ];
    const cornerMacros = cornerMacroList.map(compileCubeMacro);

    // Pure-edge macros: B + M2 + B^-1 fixes ALL 8 corners for ANY cube-shape sequence B!
    const conj = (b: Move[]) => SQ1.simplify([...b, ...m2, ...SQ1.invert(b)]);
    const edgeMacroCandidates: Move[][] = [
      m2,
      conj(parseSq1('(3,0)')),
      conj(parseSq1('(0,3)')),
      conj([sq1UdMove(3, 3)]),
      // Break the opposite-pair symmetry to generate all even edge permutations.
      conj([sq1UdMove(6, 0)]),
      conj([sq1UdMove(3, 0), ...mu30]),
      conj(mu30),
      conj(SQ1.invert(mu30)),
      conj(md30),
      conj(SQ1.invert(md30)),
      conj(mu03),
      conj(md03),
    ];
    const edgeMacros = edgeMacroCandidates.map(moves => {
      const c = compileCubeMacro(moves);
      for (let i = 0; i < 8; i++) {
        if (c.cPerm[i] !== i) throw Error('Edge macro moved corner');
      }
      return { moves: c.moves, ePerm: c.ePerm };
    });

    sq1Tables = { goalKey, phase1,
      corners: buildTable(cornerMacros.map(m => ({ moves: m.moves, perm: m.cPerm })), 40320),
      edges: buildTable(edgeMacros.map(m => ({ moves: m.moves, perm: m.ePerm })), 20160),
    };
    return sq1Tables;
  }

  export function solveSq1Staged(input: State, allowFormula = true): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    if (SQ1.isSolved(input)) return { moves: [], stages: [] };
    if (!allowFormula) {
      const turns = [SQ1_SLASH_MOVE];
      for (let u = -5; u <= 6; u++) {
        for (let d = -5; d <= 6; d++) if (u || d) turns.push(sq1UdMove(u, d));
      }
      const short = shortSolution(SQ1, input, turns);
      if (short) return { moves: short, stages: [] };
    }
    const { goalKey, phase1, corners, edges } = ensureSq1();
    let state: State = input;
    const allMoves: Move[] = [];
    const stages: NxSolver.StageInfo[] = [];

    function pushStage(phase: string, formula: string, raw: readonly Move[]) {
      const clean = SQ1.simplify(raw);
      if (!clean.length) return;
      for (const m of clean) state = sq1ApplyMove(state, m);
      stages.push({ phase, formula, start: allMoves.length, count: clean.length });
      allMoves.push(...clean);
    }

    // Phase 1: Cubeshape + Equator + Total Parity
    const p1Moves: Move[] = [];
    let p1State = state;
    if (sq1Phase1Key(p1State) !== goalKey && !sq1CanSlash(p1State)) {
      let aligned = false;
      for (let u = -5; u <= 6 && !aligned; u++) {
        for (let d = -5; d <= 6 && !aligned; d++) {
          const mv = sq1UdMove(u, d);
          const cand = sq1ApplyMove(p1State, mv);
          if (sq1CanSlash(cand)) { p1Moves.push(mv); p1State = cand; aligned = true; }
        }
      }
    }
    let guard = 0;
    while (sq1Phase1Key(p1State) !== goalKey) {
      if (++guard > 32) throw Error('SQ-1 Phase 1 loop');
      const node = phase1.get(sq1Phase1Key(p1State));
      if (!node) throw Error('Unreachable SQ-1 shape');
      if (node.u !== 0 || node.d !== 0) {
        const mv = sq1UdMove(node.u, node.d);
        p1Moves.push(mv); p1State = sq1ApplyMove(p1State, mv);
      }
      if (node.slashAfter) {
        p1Moves.push(SQ1_SLASH_MOVE); p1State = sq1ApplyMove(p1State, SQ1_SLASH_MOVE);
      }
    }
    pushStage('sqShape', 'sqShapeAlg', p1Moves);

    // Phase 2: Corner Permutation (CP)
    const cMoves = corners(SQ1_CORNER_SECTORS.map(k => SQ1_HOME_CORNERS.indexOf(state[k]!)));
    pushStage('sqCorners', 'sqCornerAlg', cMoves);

    // Phase 3: Edge Permutation (EP via M2 & conjugates)
    const eMoves = edges(SQ1_EDGE_SECTORS.map(k => SQ1_HOME_EDGES.indexOf(state[k]!)));
    pushStage('sqEdges', 'sqEdgeAlg', eMoves);

    if (!SQ1.isSolved(state)) throw Error('SQ-1 unsolved after Phase 2');
    return allowFormula ? { moves: allMoves, stages } : { moves: SQ1.simplify(allMoves), stages: [] };
  }

  export function solveSq1(input: State): Move[] {
    return solveSq1Staged(input, false).moves;
  }

  export function solveSq2Staged(input: State, allowFormula = true): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    if (SQ2.isSolved(input)) return { moves: [], stages: [] };
    const a = solveSq1Staged([...input.slice(0, 24), 0], allowFormula);
    const b = solveSq1Staged([...input.slice(0, 24), 1], allowFormula);
    return a.moves.length <= b.moves.length ? a : b;
  }

  export function solveSq4Staged(input: State, allowFormula = true): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    if (SQ4.isSolved(input)) return { moves: [], stages: [] };
    let state: State = input;
    const allMoves: Move[] = [];
    const stages: NxSolver.StageInfo[] = [];

    // 1. Solve outer layer (inserting inner slashable alignment before each '/' when needed)
    const outerPlan = solveSq1Staged([...state.slice(0, 24), 0], false).moves;
    const outerOut: Move[] = [];
    let s1 = state;
    for (const mv of outerPlan) {
      if (mv.kind === 'slash' || mv.token === '/') {
        if (!sq4CanSlash(s1)) {
          const innerSlice = [...s1.slice(24, 48), 0];
          let found: Move | undefined;
          for (let u = -5; u <= 6 && !found; u++) {
            for (let d = -5; d <= 6 && !found; d++) {
              if (sq1CanSlash(sq1ApplyMove(innerSlice, sq1UdMove(u, d)))) found = sq4InnerMove(u, d);
            }
          }
          if (!found) throw Error('SQ-4 inner alignment failed');
          outerOut.push(found);
          s1 = sq4ApplyMove(s1, found);
        }
      }
      outerOut.push(mv);
      s1 = sq4ApplyMove(s1, mv);
    }
    const cleanOuter = SQ4.simplify(outerOut);
    if (cleanOuter.length) {
      state = SQ4.applyMoves(state, cleanOuter);
      stages.push({ phase: 'sq4Outer', formula: 'sqCornerAlg', start: allMoves.length, count: cleanOuter.length });
      allMoves.push(...cleanOuter);
    }

    // 2. Solve inner layer with an EVEN number of slashes (midFlipped=0 -> 0), keeping outer 100% intact!
    const innerPlan = solveSq1Staged([...state.slice(24, 48), 0], false).moves;
    const innerMapped = SQ4.simplify(innerPlan.map(m =>
      (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE : sq4InnerMove(m.u ?? 0, m.d ?? 0),
    ));
    if (innerMapped.length) {
      state = SQ4.applyMoves(state, innerMapped);
      stages.push({ phase: 'sq4Inner', formula: 'sqEdgeAlg', start: allMoves.length, count: innerMapped.length });
      allMoves.push(...innerMapped);
    }

    if (!SQ4.isSolved(state)) throw Error('SQ-4 unsolved');
    return allowFormula ? { moves: allMoves, stages } : { moves: SQ4.simplify(allMoves), stages: [] };
  }

  // ---- 5. Gear Cube Exact Bidirectional Optimal BFS Solver ----------------

  export function solveGear(input: State): Move[] {
    if (GEAR.isSolved(input)) return [];
    const gens = ['R', "R'", 'U', "U'", 'F', "F'"].map(tok => {
      const p = GEAR.parse(tok);
      if (!p.ok || !p.moves[0]) throw Error('Bad gear token');
      return p.moves[0];
    });
    // Four center orientations show the same color on the same face.
    // Ignore their roll so older saved positions still meet the solved search.
    const centers = GEAR.pieces.filter(p => p.stickers.length === 1).map(p => ({
      id: p.id,
      faces: Twisty.CUBE_GROUP.quats.map(q => {
        const [x, y, z] = Twisty.qRot(q, p.stickers[0]!.normal);
        return Math.round(x + 2 * y + 3 * z);
      }),
    }));
    const keyOf = (s: State) => {
      const key = s.slice();
      for (const { id, faces } of centers) key[id] = faces[s[id]!]!;
      return key.join(',');
    };
    const startKey = keyOf(input), goal = GEAR.solved(), goalKey = keyOf(goal);

    interface Node { readonly prev: string | null; readonly move: Move | null; readonly state: State }
    const fwd = new Map<string, Node>([[startKey, { prev: null, move: null, state: input }]]);
    const bwd = new Map<string, Node>([[goalKey, { prev: null, move: null, state: goal }]]);
    let fFront = [startKey], bFront = [goalKey];

    const trace = (map: Map<string, Node>, hit: string): Move[] => {
      const out: Move[] = [];
      let k: string | null = hit;
      while (k) {
        const node: Node = map.get(k)!;
        if (node.move) out.push(node.move);
        k = node.prev;
      }
      out.reverse();
      return out;
    };

    // Each expansion adds one turn to the combined search radius.
    for (let depth = 0; depth < Twisty.GEAR_SCRAMBLE_LENGTH; depth++) {
      const expandFwd = fFront.length <= bFront.length;
      const src = expandFwd ? fwd : bwd;
      const dst = expandFwd ? bwd : fwd;
      const front = expandFwd ? fFront : bFront;
      const nextFront: string[] = [];
      for (const k of front) {
        const cur = src.get(k)!.state;
        for (const mv of gens) {
          const nxt = GEAR.applyMove(cur, mv);
          const nk = keyOf(nxt);
          if (src.has(nk)) continue;
          src.set(nk, { prev: k, move: mv, state: nxt });
          if (dst.has(nk)) {
            const fMoves = trace(fwd, nk);
            const bMoves = GEAR.invert(trace(bwd, nk));
            return GEAR.simplify([...fMoves, ...bMoves]);
          }
          nextFront.push(nk);
        }
      }
      if (expandFwd) fFront = nextFront;
      else bFront = nextFront;
    }
    throw Error('Gear Cube search limit reached');
  }

  // ---- 6. Megaminx -------------------------------------------------------

  function megaOrbit(width: 2 | 3, turns: Move[], formula: string) {
    const { MEGA_NORMALS: normals, ICOSA_GROUP, vCross, vDot } = Twisty;
    const faces = ICOSA_GROUP.quats.map(q => normals.map(n => {
      const rotated = qRot(q, n);
      return normals.findIndex(f => vDot(f, rotated) > 0.999);
    }));
    // An ordered pair of adjacent faces identifies one edge sticker, or
    // one corner sticker when all corners follow the same winding.
    const pieces = MEGAMINX.pieces.filter(p => p.stickers.length === width);
    const slots = pieces.flatMap(p => {
      const colors = p.stickers.map(s => s.color);
      const [x, y, z] = p.stickers;
      if (z && vDot(vCross(x!.normal, y!.normal), z.normal) < 0) colors.reverse();
      return colors.map((a, i) => ({ id: p.id, a, b: colors[(i + 1) % width]! }));
    });
    const key = (a: number, b: number) => a * normals.length + b;
    const home = new Map(slots.map(({ a, b }, i) => [key(a, b), i]));
    function permutation(state: State) {
      return slots.map(({ id, a, b }) => {
        const rotation = faces[state[id]!]!;
        return home.get(key(rotation[a]!, rotation[b]!))!;
      });
    }

    const seed = MEGAMINX.parse(formula);
    if (!seed.ok) throw Error('Invalid Megaminx cycle');
    const solved = MEGAMINX.solved();
    const cycle = permutation(MEGAMINX.applyMoves(solved, seed.moves));
    const first = cycle.findIndex((to, i) => to !== i), second = cycle[first]!, third = cycle[second]!;
    const generators = turns.map(move => ({ move, dest: permutation(MEGAMINX.applyMove(solved, move)) }));
    const plan = NxSolver.triplePlanner(slots.length, { moves: seed.moves, first, second, third }, generators, MEGAMINX.invert);
    const order = pieces.map((_, i) => i * width);
    return (state: State) => {
      const dest = new Array<number>(slots.length).fill(-1);
      permutation(state).forEach((to, i) => { dest[to] = i; });
      if (dest.includes(-1)) throw Error('Invalid Megaminx position');
      const moves: Move[] = [];
      NxSolver.planCycles(dest, width, order, () => plan, (_, sequence) => moves.push(...sequence));
      return moves;
    };
  }

  let megaEdges: ReturnType<typeof megaOrbit> | undefined;
  let megaCorners: ReturnType<typeof megaOrbit> | undefined;

  export function solveMegaminx(input: State): Move[] {
    if (MEGAMINX.isSolved(input)) return [];
    const bases = ['U', 'F', 'R', 'E', 'C', 'L', 'D', 'b', 'l', 'r', 'e', 'c'];
    const turns = bases.flatMap(b => [b, b + "'", b + '2', b + "2'"]).map(t => MEGAMINX.parse(t)).flatMap(r => r.ok ? r.moves : []);
    const short = shortSolution(MEGAMINX, input, turns);
    if (short) return short;
    // The first commutator cycles three edges and can disturb corners.
    // The second cycles only corners, so it preserves every solved edge.
    megaEdges ??= megaOrbit(2, turns, "U F U' F'");
    megaCorners ??= megaOrbit(3, turns, "U F' r F U' F' r' F");
    const edges = megaEdges(input);
    const corners = megaCorners(MEGAMINX.applyMoves(input, edges));
    const moves = MEGAMINX.simplify([...edges, ...corners]);
    if (!MEGAMINX.isSolved(MEGAMINX.applyMoves(input, moves))) throw Error('Invalid Megaminx state');
    return moves;
  }

  export function solvePyra2(input: State): Move[] {
    const p = Twisty.getPuzzle('pyra2');
    if (p.isSolved(input)) return [];
    const gens = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"].map(t => p.parse(t)).flatMap(r => r.ok ? r.moves : []);
    const keyOf = (s: State) => s.join(',');
    const seen = new Set<string>([keyOf(input)]);
    const q: State[] = [input];
    const prev = [-1], via: (Move | null)[] = [null];
    for (let h = 0; h < q.length; h++) {
      const cur = q[h]!;
      for (const mv of gens) {
        const nxt = p.applyMove(cur, mv);
        const k = keyOf(nxt);
        if (seen.has(k)) continue;
        seen.add(k);
        q.push(nxt);
        prev.push(h);
        via.push(mv);
        if (p.isSolved(nxt)) {
          const out: Move[] = [];
          for (let at = q.length - 1; at > 0; at = prev[at]!) out.push(via[at]!);
          return out.reverse();
        }
      }
    }
    throw Error('Unreachable 2x2 Pyraminx state');
  }

  export function solveMorph2(input: State): Move[] {
    const p = Twisty.getPuzzle('morph2');
    if (p.isSolved(input)) return [];
    const slots = Twisty.morphSlotsFor(2);
    const faces = Rubik.facelets(2);
    const slotByPos = new Map<string, number>();
    for (const sl of slots) slotByPos.set(`${sl.ix - 0.5},${sl.iy - 0.5},${sl.iz - 0.5}`, sl.meshId);
    const faceletByKey = new Map<string, number>();
    faces.forEach((f, idx) => faceletByKey.set(`${f.pos.join(',')}|${f.normal.join(',')}`, idx));
    const roundHalf = (v: Twisty.Vec3): Twisty.Vec3 => [
      Math.round(v[0] * 2) / 2, Math.round(v[1] * 2) / 2, Math.round(v[2] * 2) / 2,
    ];
    const roundInt = (v: Twisty.Vec3): Twisty.Vec3 => [Math.round(v[0]) + 0, Math.round(v[1]) + 0, Math.round(v[2]) + 0];
    const rubik2 = new Array<number>(24);
    faces.forEach((f, srcIdx) => {
      const homeFace = Math.floor(srcIdx / 4);
      const meshId = slotByPos.get(f.pos.join(','))!;
      const q = CUBE_GROUP.quats[input[meshId]!]!;
      const p2 = roundHalf(qRot(q, f.pos));
      const n2 = roundInt(qRot(q, f.normal));
      const destIdx = faceletByKey.get(`${p2.join(',')}|${n2.join(',')}`)!;
      rubik2[destIdx] = homeFace;
    });
    const rm = NxSolver.solve(rubik2);
    const parsed = p.parse(Rubik.format(rm), 100000);
    if (!parsed.ok) throw Error('Morph2 translation failed');
    return p.simplify(parsed.moves);
  }

  export function solveSqMultiStaged(id: 'sq1_4' | 'sq1_5' | 'sq1_6', input: State, allowFormula = true, slashParity = 0): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    const p = Twisty.getPuzzle(id);
    const pairs = id === 'sq1_6' ? 3 : 2;
    const hasMid = id === 'sq1_5';
    let state: State = input;
    const allMoves: Move[] = [];
    const stages: NxSolver.StageInfo[] = [];

    for (let pairIdx = 0; pairIdx < pairs; pairIdx++) {
      const off = pairIdx * 24;
      // Later pairs need even slash counts to preserve the solved outer rings.
      const targetMid = pairIdx === 0 ? (hasMid ? state[pairs * 24]! : slashParity) : 0;
      const plan = solveSq1Staged([...state.slice(off, off + 24), targetMid], false).moves;
      const pairOut: Move[] = [];
      let cur = state;
      for (const mv of plan) {
        if (mv.kind === 'slash' || mv.token === '/') {
          // Ensure all remaining unsolved inner pairs (j > pairIdx) are slashable before '/'
          for (let j = pairIdx + 1; j < pairs; j++) {
            const jOff = j * 24;
            const jSlice = [...cur.slice(jOff, jOff + 24), 0];
            if (!sq1CanSlash(jSlice)) {
              let found: Move | undefined;
              for (let u = -5; u <= 6 && !found; u++) {
                for (let d = -5; d <= 6 && !found; d++) {
                  if (sq1CanSlash(sq1ApplyMove(jSlice, sq1UdMove(u, d)))) found = Twisty.sqMultiPairMove(j, u, d);
                }
              }
              if (!found) throw Error('Multi-SQ inner alignment failed');
              pairOut.push(found);
              cur = p.applyMove(cur, found);
            }
          }
          pairOut.push(SQ1_SLASH_MOVE);
          cur = p.applyMove(cur, SQ1_SLASH_MOVE);
        } else {
          const mapped = Twisty.sqMultiPairMove(pairIdx, mv.u ?? 0, mv.d ?? 0);
          pairOut.push(mapped);
          cur = p.applyMove(cur, mapped);
        }
      }
      const clean = p.simplify(pairOut);
      if (clean.length) {
        state = p.applyMoves(state, clean);
        stages.push({
          phase: pairIdx === 0 ? 'sq4Outer' : 'sq4Inner',
          formula: pairIdx === 0 ? 'sqCornerAlg' : 'sqEdgeAlg',
          start: allMoves.length,
          count: clean.length,
        });
        allMoves.push(...clean);
      }
    }
    if (!p.isSolved(state)) throw Error(id + ' unsolved');
    return allowFormula ? { moves: allMoves, stages } : { moves: p.simplify(allMoves), stages: [] };
  }

  // ---- SQ-2 (30° wedges, 2..6 layers): slab-by-slab ring solver ----------

  type Sq2Id = 'sq2_2' | 'sq2_3' | 'sq2_4' | 'sq2_5' | 'sq2_6';
  const sq2Mod = (x: number) => ((x % 12) + 12) % 12;
  function sq2RingP(s: number[]): number[] {
    const n = s.slice();
    for (let k = 0; k < 6; k++) {
      n[k] = s[12 + 5 - k]!;
      n[12 + k] = s[5 - k]!;
    }
    return n;
  }
  function sq2RingR(s: number[], u: number, d: number): number[] {
    const n = new Array<number>(24);
    for (let k = 0; k < 12; k++) {
      n[k] = s[sq2Mod(k + u)]!;
      n[12 + k] = s[12 + sq2Mod(k - d)]!;
    }
    return n;
  }
  function sq2ConjA(s: number[], u: number, d: number): number[] {
    s = sq2RingR(s, u, d);
    s = sq2RingP(s);
    s = sq2RingR(s, -1, 0);
    s = sq2RingP(s);
    s = sq2RingR(s, -1, 0);
    s = sq2RingP(s);
    s = sq2RingR(s, 1, 0);
    s = sq2RingP(s);
    return sq2RingR(s, -u, -d);
  }

  export function solveSq2Fast(id: Sq2Id, input: State): Move[] {
    const p = Twisty.getPuzzle(id);
    if (p.isSolved(input)) return [];
    const layers = Number(id.slice(4));
    const pairs = Math.floor(layers / 2);
    const hasMid = layers % 2 === 1;
    const moves: Move[] = [];
    const slash = () => { moves.push(SQ1_SLASH_MOVE); };
    const pairMove = (pair: number, u: number, d: number) => {
      const uu = sq2Mod(u);
      const dd = sq2Mod(d);
      if (uu || dd) moves.push(Twisty.sqMultiPairMove(pair, uu > 6 ? uu - 12 : uu, dd > 6 ? dd - 12 : dd));
    };
    const emitA = (plans: [number, number][]) => {
      for (let i = 0; i < pairs; i++) {
        const [u, d] = plans[i]!;
        pairMove(i, u, d);
      }
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, -1, 0);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, -1, 0);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, 1, 0);
      slash();
      for (let i = 0; i < pairs; i++) {
        const [u, d] = plans[i]!;
        pairMove(i, -u, -d);
      }
      for (let i = 0; i < pairs; i++) {
        const [u, d] = plans[i]!;
        rings[i] = sq2ConjA(rings[i]!, sq2Mod(u), sq2Mod(d));
      }
    };
    let rings: number[][] = Array.from({ length: pairs }, (_, i) => input.slice(i * 24, i * 24 + 24));
    let mid = hasMid ? (input[pairs * 24] ?? 0) : 0;
    if (mid === 1) {
      slash();
      rings = rings.map(sq2RingP);
      mid = 0;
    }
    const choose = (s: number[]) => ({
      tw: s.findIndex(v => v >= 12),
      bw: s.slice(12).findIndex(v => v < 12),
      bc: s.slice(12).findIndex(v => v >= 12),
    });
    const plan = (s: number[]): [[number, number], [number, number]] => {
      const c = choose(s);
      const k = s.slice(0, 12).filter(v => v >= 12).length;
      if (k === 0) {
        const c1 = choose(sq2ConjA(s, 0, 0));
        if (c1.tw < 0 || c1.bw < 0) throw Error('SQ-2 neutral A failed');
        return [[0, 0], [sq2Mod(c1.tw - 5), sq2Mod(-c1.bw)]];
      }
      if (k === 1) {
        const b = c.bc >= 0 ? c.bc : 0;
        const u = sq2Mod(c.tw - 5), d = sq2Mod(-b);
        const c1 = choose(sq2ConjA(s, u, d));
        if (c1.tw < 0 || c1.bw < 0) throw Error('SQ-2 k=1 A failed');
        return [[u, d], [sq2Mod(c1.tw - 5), sq2Mod(-c1.bw)]];
      }
      const u = sq2Mod(c.tw - 5), d = sq2Mod(-c.bw);
      const c1 = choose(sq2ConjA(s, u, d));
      if (c1.tw < 0 || c1.bw < 0) throw Error('SQ-2 second wrong pair missing');
      return [[u, d], [sq2Mod(c1.tw - 5), sq2Mod(-c1.bw)]];
    };

    let guard = 0;
    while (rings.some(s => s.slice(0, 12).some(v => v >= 12))) {
      if (++guard > 8) throw Error('SQ-2 colour phase did not converge');
      const plans = rings.map(plan);
      emitA(plans.map(x => x[0]));
      emitA(plans.map(x => x[1]));
    }

    function ringPlan(a: number[], base: number, wantedParity: number) {
      let best: { c: number; inv: number } | null = null;
      for (let c = 0; c < 12; c++) {
        const ord = a.map(v => sq2Mod(v - base - c));
        let inv = 0;
        for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (ord[i]! > ord[j]!) inv++;
        if ((inv & 1) !== wantedParity) continue;
        if (!best || inv < best.inv) best = { c, inv };
      }
      if (!best) throw Error('SQ-2 no rotated target parity');
      const arr = a.slice();
      const seq: number[] = [];
      for (let i = 0; i < 12; i++) {
        const target = base + sq2Mod(i + best.c);
        let q = arr.indexOf(target, i);
        if (q < 0) throw Error('SQ-2 ring target missing');
        while (q > i) {
          const t = arr[q - 1]!;
          arr[q - 1] = arr[q]!;
          arr[q] = t;
          seq.push(q);
          q--;
        }
      }
      return { c: best.c, inv: best.inv, seq };
    }

    let best: { parity: number; tops: ReturnType<typeof ringPlan>[]; bots: ReturnType<typeof ringPlan>[]; Rlen: number } | null = null;
    for (let parity = 0; parity < 2; parity++) {
      const tops = rings.map(s => ringPlan(s.slice(0, 12), 0, parity));
      const bots = rings.map(s => ringPlan(s.slice(12), 12, parity));
      const Rlen = Math.max(...tops.map(x => x.inv), ...bots.map(x => x.inv));
      if (!best || Rlen < best.Rlen) best = { parity, tops, bots, Rlen };
    }
    for (const seq of [...best!.tops.map(x => x.seq), ...best!.bots.map(x => x.seq)]) {
      while (seq.length < best!.Rlen) seq.push(1, 1);
    }
    for (let r = 0; r < best!.Rlen; r++) {
      const us = best!.tops.map(x => sq2Mod(x.seq[r]!));
      const ds = best!.bots.map(x => sq2Mod(12 - x.seq[r]!));
      for (let i = 0; i < pairs; i++) pairMove(i, us[i]!, ds[i]!);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, -1, 0);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, 1, 1);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, 0, -1);
      slash();
      for (let i = 0; i < pairs; i++) pairMove(i, -us[i]!, -ds[i]!);
    }
    for (let i = 0; i < pairs; i++) {
      pairMove(i, -best!.tops[i]!.c, best!.bots[i]!.c);
    }
    if (!p.isSolved(p.applyMoves(input, moves))) throw Error(id + ' unsolved');
    return moves;
  }

  type Sq0Id = 'sq0_2' | 'sq0_3' | 'sq0_4' | 'sq0_5' | 'sq0_6';
  const SQ0_N = 40320;
  const SQ0_FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

  function sq0Rank(p: readonly number[]): number {
    let r = 0;
    for (let i = 0; i < 8; i++) {
      let c = 0;
      for (let j = i + 1; j < 8; j++) if (p[j]! < p[i]!) c++;
      r += c * SQ0_FACT[7 - i]!;
    }
    return r;
  }

  function sq0Perms(): number[][] {
    const out: number[][] = [];
    for (let idx = 0; idx < SQ0_N; idx++) {
      let x = idx;
      const avail = [0, 1, 2, 3, 4, 5, 6, 7];
      const p: number[] = [];
      for (let i = 0; i < 8; i++) {
        const f = SQ0_FACT[7 - i]!;
        p.push(avail.splice(Math.floor(x / f), 1)[0]!);
        x %= f;
      }
      out.push(p);
    }
    return out;
  }

  let sq0TablesCache: { rot: Uint16Array; slash: Uint16Array } | null = null;
  function sq0Tables() {
    if (sq0TablesCache) return sq0TablesCache;
    const rot = new Uint16Array(SQ0_N * 16);
    const slash = new Uint16Array(SQ0_N);
    const perms = sq0Perms();
    for (let i = 0; i < SQ0_N; i++) {
      const p = perms[i]!;
      for (let u = 0; u < 4; u++) {
        for (let d = 0; d < 4; d++) {
          const q = p.slice();
          for (let k = 0; k < 4; k++) {
            q[k] = p[(k + u) & 3]!;
            q[4 + k] = p[4 + ((k - d + 4) & 3)]!;
          }
          rot[i * 16 + u * 4 + d] = sq0Rank(q);
        }
      }
      const q = p.slice();
      q[0] = p[5]!; q[1] = p[4]!; q[4] = p[1]!; q[5] = p[0]!;
      slash[i] = sq0Rank(q);
    }
    sq0TablesCache = { rot, slash };
    return sq0TablesCache;
  }

  type Sq0Layer = { cost: number; pre: Uint16Array; choice: Uint8Array };

  function sq0Layers(start: number, maxK: number): Sq0Layer[] {
    const { rot, slash } = sq0Tables();
    let frontier = new Uint8Array(SQ0_N).fill(255);
    frontier[start] = 0;
    const layers: Sq0Layer[] = [];
    const goal = sq0Rank([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let g = 0; g <= maxK; g++) {
      const best = new Uint8Array(SQ0_N).fill(255);
      const pre = new Uint16Array(SQ0_N);
      const choice = new Uint8Array(SQ0_N);
      for (let x = 0; x < SQ0_N; x++) {
        const base = frontier[x]!;
        if (base === 255) continue;
        const off = x * 16;
        for (let r = 0; r < 16; r++) {
          const y = rot[off + r]!;
          const c = base + (r ? 1 : 0);
          if (c < best[y]!) {
            best[y] = c;
            pre[y] = x;
            choice[y] = r;
          }
        }
      }
      layers.push({ cost: best[goal]!, pre, choice });
      if (g === maxK) break;
      const next = new Uint8Array(SQ0_N).fill(255);
      for (let x = 0; x < SQ0_N; x++) {
        const c = best[x]!;
        if (c === 255) continue;
        const y = slash[x]!;
        if (c < next[y]!) next[y] = c;
      }
      frontier = next;
    }
    return layers;
  }

  export function solveSq0(id: Sq0Id, input: State): Move[] {
    const p = Twisty.getPuzzle(id);
    if (p.isSolved(input)) return [];
    const layers = Number(id.slice(4));
    const pairs = Math.floor(layers / 2);
    const hasMid = layers % 2 === 1;
    const mid = input[pairs * 8] ?? 0;
    const maxK = 16;
    const perPair = Array.from({ length: pairs }, (_, pair) => {
      const start = input.slice(pair * 8, pair * 8 + 8).map(v => v - pair * 8);
      return { start: sq0Rank(start), layers: sq0Layers(sq0Rank(start), maxK) };
    });
    let best: { k: number; total: number } | null = null;
    for (let k = 0; k <= maxK; k++) {
      if (hasMid && ((mid + k) & 1) !== 0) continue;
      let total = k;
      let ok = true;
      for (const pair of perPair) {
        const cost = pair.layers[k]!.cost;
        if (cost === 255) { ok = false; break; }
        total += cost;
      }
      if (ok && (!best || total < best.total)) best = { k, total };
    }
    if (!best) throw Error(id + ' search limit reached');

    const { slash } = sq0Tables();
    const gap: (Move | null)[][] = Array.from({ length: best.k + 1 }, () => new Array<Move | null>(pairs).fill(null));
    for (let pair = 0; pair < pairs; pair++) {
      const { start, layers: pairLayers } = perPair[pair]!;
      let s = sq0Rank([0, 1, 2, 3, 4, 5, 6, 7]);
      for (let g = best.k; g >= 0; g--) {
        const layer = pairLayers[g]!;
        const r = layer.choice[s]!;
        const a = layer.pre[s]!;
        if (r) {
          const u = r >> 2;
          const d = r & 3;
          gap[g]![pair] = Twisty.sq0PairMove(pair, u === 3 ? -1 : u, d === 3 ? -1 : d);
        }
        if (g > 0) s = slash[a]!;
        else if (a !== start) throw Error(id + ' bad DP path');
      }
    }
    const moves: Move[] = [];
    for (let g = 0; g <= best.k; g++) {
      for (let pair = 0; pair < pairs; pair++) {
        const mv = gap[g]![pair];
        if (mv) moves.push(mv);
      }
      if (g < best.k) moves.push(SQ1_SLASH_MOVE);
    }
    if (!p.isSolved(p.applyMoves(input, moves))) throw Error(id + ' unsolved');
    return moves;
  }

  export function solveSq0Staged(
    id: Sq0Id,
    input: State,
    allowFormula = true,
  ): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    const p = Twisty.getPuzzle(id);
    if (p.isSolved(input)) return { moves: [], stages: [] };
    if (!allowFormula || id === 'sq0_4' || id === 'sq0_5' || id === 'sq0_6') {
      return { moves: solveSq0(id, input), stages: [] };
    }
    // Stage 1: solve the eight corners of one layer (ignoring equator parity)
    const cMoves = solveSq0('sq0_2', input);
    const allMoves: Move[] = [...cMoves];
    const stages: NxSolver.StageInfo[] = [];
    let state = p.applyMoves(input, cMoves);
    if (cMoves.length) {
      stages.push({ phase: 'sqCorners', formula: 'sqCornerAlg', start: 0, count: cMoves.length });
    }
    // Stage 2 (3-layer only): flip equator if midFlipped === 1
    if (id === 'sq0_3' && state[8] === 1) {
      const midFlip = p.parse('/ (2,0) / (2,0) / (2,0)');
      if (midFlip.ok) {
        stages.push({ phase: 'sqEdges', formula: 'sqMidAlg', start: allMoves.length, count: midFlip.moves.length });
        allMoves.push(...midFlip.moves);
        state = p.applyMoves(state, midFlip.moves);
      }
    }
    if (!p.isSolved(state)) return { moves: solveSq0(id, input), stages: [] };
    return { moves: allMoves, stages };
  }

  export function solveSuperSqStaged(
    id: 'ssq_2' | 'ssq_3' | 'ssq_4' | 'ssq_5' | 'ssq_6',
    input: State,
    allowFormula = true,
  ): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    const p = Twisty.getPuzzle(id);
    if (p.isSolved(input)) return { moves: [], stages: [] };
    const layers = Number(id.slice(4)) as 2 | 3 | 4 | 5 | 6;
    const midIdx = Math.floor(layers / 2) * 24;
    const rings = input.slice(0, midIdx + 1);
    // Each vertical pair contains one white and one yellow semicircle.
    // A slash flips the right pair, while a disk turn exchanges the pairs.
    const leftYellow = input[midIdx + 1]! >= 2;
    const rightYellow = input[midIdx + 2]! >= 2;
    const parity = leftYellow !== rightYellow ? 1 : 0;
    const plan = layers <= 3
      ? solveSq1Staged([...rings.slice(0, 24), parity], allowFormula)
      : solveSqMultiStaged(layers === 4 ? 'sq1_4' : layers === 5 ? 'sq1_5' : 'sq1_6', rings, allowFormula, parity);

    const outMoves = plan.moves.slice();
    const stages = plan.stages.map(st => ({ ...st }));
    if (leftYellow) {
      // Move the yellow left half to the right before the last slash.
      const lastSlash = outMoves.map(m => m.token).lastIndexOf('/');
      if (lastSlash >= 0) {
        outMoves.splice(lastSlash, 0, Twisty.SQ_DISK_MOVE);
        for (const st of stages) {
          if (st.start > lastSlash) st.start++;
          else if (st.start + st.count > lastSlash) st.count++;
        }
      } else {
        stages.push({ phase: 'sqEdges', formula: 'sqMidAlg', start: outMoves.length, count: 3 });
        outMoves.push(SQ1_SLASH_MOVE, Twisty.SQ_DISK_MOVE, SQ1_SLASH_MOVE);
      }
    }
    const endState = Twisty.tryMoves(p, input, outMoves);
    if (!endState || !p.isSolved(endState)) throw Error(id + ' unsolved');
    return allowFormula ? { moves: outMoves, stages } : { moves: p.simplify(outMoves), stages: [] };
  }

  export function solveWithStages(
    puzzle: Twisty.PuzzleId,
    state: State,
    method?: Rubik.SolveMethod,
  ): { moves: Move[]; stages: NxSolver.StageInfo[] } {
    const formula = method === 'layer' || method === 'reduction';
    switch (puzzle) {
      case 'pyra2': return { moves: solvePyra2(state), stages: [] };
      case 'pyraminx': return { moves: solvePyraminx(state), stages: [] };
      case 'skewb': return { moves: solveSkewb(state), stages: [] };
      case 'morph2': return { moves: solveMorph2(state), stages: [] };
      case 'mastermorphix': return { moves: solveMastermorphix(state), stages: [] };
      case 'sq0_2':
      case 'sq0_3':
      case 'sq0_4':
      case 'sq0_5':
      case 'sq0_6': return solveSq0Staged(puzzle, state, formula);
      case 'sq2_2':
      case 'sq2_3':
      case 'sq2_4':
      case 'sq2_5':
      case 'sq2_6': return { moves: solveSq2Fast(puzzle, state), stages: [] };
      case 'sq1': return solveSq1Staged(state, formula);
      case 'sq2':
      case 'sq1_2': return solveSq2Staged(state, formula);
      case 'sq4':
      case 'sq1_4': return solveSq4Staged(state, formula);
      case 'sq1_5':
      case 'sq1_6': return solveSqMultiStaged(puzzle, state, formula);
      case 'ssq_2':
      case 'ssq_3':
      case 'ssq_4':
      case 'ssq_5':
      case 'ssq_6': return solveSuperSqStaged(puzzle, state, formula);
      case 'mirror': return solveMirror(state, method);
      case 'gear':
      case 'gearcyl':
      case 'gearball': return { moves: solveGear(state), stages: [] };
      case 'megaminx': return { moves: solveMegaminx(state), stages: [] };
      default: {
        const p = Twisty.getPuzzle(puzzle);
        if (p.isSolved(state)) return { moves: [], stages: [] };
        throw Error('Deep state requires move history');
      }
    }
  }

  export function solve(puzzle: Twisty.PuzzleId, state: State): Move[] {
    return solveWithStages(puzzle, state, 'fast').moves;
  }
}
