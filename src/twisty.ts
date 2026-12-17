// Models, 3D convex polyhedron clipper, and notation parsers for twisty puzzles:
// Pyraminx (金字塔), Mastermorphix (三阶粽子), Skewb (斜转), and Square-1 (SQ-1).
namespace Twisty {
  export type PuzzleId =
    | 'pyra2' | 'pyraminx' | 'pyra4' | 'pyra5'
    | 'morph2' | 'mastermorphix' | 'morph4' | 'morph5'
    | 'skewb'
    | 'sq0_2' | 'sq0_3' | 'sq0_4' | 'sq0_5' | 'sq0_6'
    | 'sq1_2' | 'sq1' | 'sq1_4' | 'sq1_5' | 'sq1_6'
    | 'sq2_2' | 'sq2_3' | 'sq2_4' | 'sq2_5' | 'sq2_6'
    | 'ssq_2' | 'ssq_3' | 'ssq_4' | 'ssq_5' | 'ssq_6'
    | 'sq2' | 'sq4'
    | 'mirror' | 'megaminx'
    | 'gear' | 'gearcyl' | 'gearball';
  export type Vec3 = readonly [number, number, number];
  export type Quat = readonly [number, number, number, number];
  export type State = readonly number[];

  export interface Move {
    readonly token: string;
    /** For SQ puzzles: 'slash', 'ud' (outer pair 0), 'inner' (pair 1), 'mid' (pair 2), 'disk' (Super SQ center circle). */
    readonly kind?: 'slash' | 'ud' | 'inner' | 'mid' | 'disk';
    readonly u?: number;
    readonly d?: number;
    readonly base?: string;
    readonly turns?: number;
  }

  export type ParseResult =
    | { readonly ok: true; readonly moves: Move[] }
    | { readonly ok: false; readonly index: number; readonly token: string };

  // ---- Vector & Quaternion math -------------------------------------------

  export const vAdd = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  export const vSub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  export const vScale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
  export const vDot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  export const vCross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  export const vLen = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
  export function vNorm(a: Vec3): Vec3 {
    const l = vLen(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  export const Q_ID: Quat = [0, 0, 0, 1];
  export function qFromAxisAngle(axis: Vec3, rad: number): Quat {
    const u = vNorm(axis), h = rad / 2, s = Math.sin(h);
    return [u[0] * s, u[1] * s, u[2] * s, Math.cos(h)];
  }
  export function qMul(a: Quat, b: Quat): Quat {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ];
  }
  export function qRot(q: Quat, v: Vec3): Vec3 {
    const qv: Vec3 = [q[0], q[1], q[2]];
    const t = vScale(vCross(qv, v), 2);
    return vAdd(vAdd(v, vScale(t, q[3])), vCross(qv, t));
  }

  // ---- Convex Polyhedron Clipper ------------------------------------------

  export interface PolyFace {
    readonly verts: readonly Vec3[];
    readonly normal: Vec3;
    /** >= 0 for colored exterior faces; -1 for internal plastic cut faces. */
    readonly tag: number;
  }

  export interface StickerSpec {
    readonly verts: readonly Vec3[];
    readonly normal: Vec3;
    readonly color: number;
    readonly center: Vec3;
  }

  export interface PieceMeshSpec {
    readonly id: number;
    readonly body: readonly PolyFace[];
    readonly stickers: readonly StickerSpec[];
    readonly homeCenter: Vec3;
  }

  function clipPolygonHalfSpace(verts: readonly Vec3[], normal: Vec3, limit: number): Vec3[] {
    const out: Vec3[] = [];
    const eps = 1e-7;
    const n = verts.length;
    for (let i = 0; i < n; i++) {
      const a = verts[i]!, b = verts[(i + 1) % n]!;
      const da = vDot(normal, a) - limit;
      const db = vDot(normal, b) - limit;
      if (da <= eps) out.push(a);
      if ((da < -eps && db > eps) || (da > eps && db < -eps)) {
        const t = da / (da - db);
        out.push(vAdd(a, vScale(vSub(b, a), t)));
      }
    }
    // Deduplicate near-coincident consecutive vertices
    const clean: Vec3[] = [];
    for (const p of out) {
      const prev = clean[clean.length - 1];
      if (!prev || vLen(vSub(p, prev)) > 1e-5) clean.push(p);
    }
    if (clean.length > 1 && vLen(vSub(clean[0]!, clean[clean.length - 1]!)) <= 1e-5) clean.pop();
    return clean;
  }

  /** Clips a convex polyhedron against `dot(normal, p) <= limit` and caps the cut plane. */
  export function clipPolyhedron(faces: readonly PolyFace[], normal: Vec3, limit: number): PolyFace[] {
    const uNorm = vNorm(normal);
    const nextFaces: PolyFace[] = [];
    const capPts: Vec3[] = [];
    const eps = 1e-4;

    for (const f of faces) {
      const clipped = clipPolygonHalfSpace(f.verts, uNorm, limit);
      if (clipped.length >= 3) {
        nextFaces.push({ verts: clipped, normal: f.normal, tag: f.tag });
        for (const p of clipped) {
          if (Math.abs(vDot(uNorm, p) - limit) <= eps) {
            if (!capPts.some(q => vLen(vSub(p, q)) <= 1e-4)) capPts.push(p);
          }
        }
      }
    }
    if (nextFaces.length < 3) return [];
    if (capPts.length >= 3) {
      let cx = 0, cy = 0, cz = 0;
      for (const p of capPts) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const center: Vec3 = [cx / capPts.length, cy / capPts.length, cz / capPts.length];
      const ref: Vec3 = Math.abs(uNorm[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
      const bx = vNorm(vCross(ref, uNorm));
      const by = vCross(uNorm, bx);
      const sorted = capPts.slice().sort((a, b) => {
        const da = vSub(a, center), db = vSub(b, center);
        return Math.atan2(vDot(da, by), vDot(da, bx)) - Math.atan2(vDot(db, by), vDot(db, bx));
      });
      nextFaces.push({ verts: sorted, normal: uNorm, tag: -1 });
    }
    return nextFaces.length >= 4 ? nextFaces : [];
  }

  export function polyCentroid(faces: readonly PolyFace[]): Vec3 {
    const uniq: Vec3[] = [];
    for (const f of faces) {
      for (const p of f.verts) {
        if (!uniq.some(q => vLen(vSub(p, q)) < 1e-4)) uniq.push(p);
      }
    }
    if (!uniq.length) return [0, 0, 0];
    let sx = 0, sy = 0, sz = 0;
    for (const p of uniq) { sx += p[0]; sy += p[1]; sz += p[2]; }
    return [sx / uniq.length, sy / uniq.length, sz / uniq.length];
  }

  export function polyArea(verts: readonly Vec3[]): number {
    if (verts.length < 3) return 0;
    const o = verts[0]!;
    let area = 0;
    for (let i = 1; i + 1 < verts.length; i++) {
      area += 0.5 * vLen(vCross(vSub(verts[i]!, o), vSub(verts[i + 1]!, o)));
    }
    return area;
  }

  export function buildPieceSpec(id: number, faces: readonly PolyFace[], inset = 0.048, lift = 0.005): PieceMeshSpec | null {
    if (faces.length < 4) return null;
    const totalArea = faces.reduce((acc, f) => acc + polyArea(f.verts), 0);
    if (totalArea < 1e-3) return null;
    const homeCenter = polyCentroid(faces);
    const stickers: StickerSpec[] = [];
    for (const f of faces) {
      if (f.tag < 0) continue;
      let poly = f.verts.slice();
      const m = f.verts.length;
      for (let i = 0; i < m && poly.length >= 3; i++) {
        const a = f.verts[i]!, b = f.verts[(i + 1) % m]!;
        const inward = vNorm(vCross(f.normal, vSub(b, a)));
        const outEdge = vScale(inward, -1);
        poly = clipPolygonHalfSpace(poly, outEdge, vDot(outEdge, a) - inset);
      }
      if (poly.length >= 3 && polyArea(poly) > 4e-4) {
        const lifted = poly.map(p => vAdd(p, vScale(f.normal, lift)));
        let sx = 0, sy = 0, sz = 0;
        for (const p of lifted) { sx += p[0]; sy += p[1]; sz += p[2]; }
        stickers.push({
          verts: lifted,
          normal: f.normal,
          color: f.tag,
          center: [sx / lifted.length, sy / lifted.length, sz / lifted.length],
        });
      }
    }
    return { id, body: faces, stickers, homeCenter };
  }

  export function makeCubeSolid(s: number): PolyFace[] {
    return [
      { normal: [0, 1, 0],  tag: 0, verts: [[-s, s, -s], [-s, s, s], [s, s, s], [s, s, -s]] },     // U
      { normal: [1, 0, 0],  tag: 1, verts: [[s, s, s], [s, -s, s], [s, -s, -s], [s, s, -s]] },     // R
      { normal: [0, 0, 1],  tag: 2, verts: [[-s, s, s], [-s, -s, s], [s, -s, s], [s, s, s]] },     // F
      { normal: [0, -1, 0], tag: 3, verts: [[-s, -s, s], [-s, -s, -s], [s, -s, -s], [s, -s, s]] }, // D
      { normal: [-1, 0, 0], tag: 4, verts: [[-s, s, -s], [-s, -s, -s], [-s, -s, s], [-s, s, s]] }, // L
      { normal: [0, 0, -1], tag: 5, verts: [[s, s, -s], [s, -s, -s], [-s, -s, -s], [-s, s, -s]] }, // B
    ];
  }

  export function makeTetraSolid(verts: readonly [Vec3, Vec3, Vec3, Vec3]): PolyFace[] {
    const faces: PolyFace[] = [];
    for (let i = 0; i < 4; i++) {
      const opp = verts[i]!;
      const tri = verts.filter((_, j) => j !== i);
      let [a, b, c] = [tri[0]!, tri[1]!, tri[2]!];
      let n = vNorm(vCross(vSub(b, a), vSub(c, a)));
      if (vDot(n, vSub(a, opp)) < 0) {
        [b, c] = [c, b];
        n = vScale(n, -1);
      }
      faces.push({ verts: [a, b, c], normal: n, tag: i });
    }
    return faces;
  }

  // ---- Finite Rotation Groups (Tetrahedral 12 & Cubic 24) -----------------

  export interface RotGroup {
    readonly quats: readonly Quat[];
    readonly mul: readonly (readonly number[])[];
    readonly inv: readonly number[];
    find(q: Quat): number;
  }

  function buildRotGroup(generators: readonly Quat[]): RotGroup {
    const quats: Quat[] = [Q_ID];
    const same = (a: Quat, b: Quat) =>
      Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) > 0.999;
    const find = (q: Quat): number => quats.findIndex(p => same(p, q));
    for (let head = 0; head < quats.length; head++) {
      const cur = quats[head]!;
      for (const g of generators) {
        const next = qMul(g, cur);
        if (find(next) < 0) quats.push(next);
      }
    }
    const size = quats.length;
    const mul = Array.from({ length: size }, (_, i) =>
      Array.from({ length: size }, (__, j) => {
        const idx = find(qMul(quats[i]!, quats[j]!));
        if (idx < 0) throw Error('Group not closed');
        return idx;
      }),
    );
    const inv = Array.from({ length: size }, (_, i) => mul[i]!.indexOf(0));
    return { quats, mul, inv, find };
  }

  export const PYRA_VERTS: readonly [Vec3, Vec3, Vec3, Vec3] = [
    [0, 1, 0],                                            // 0: U (top)
    [-Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3],        // 1: L (front-left)
    [Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3],         // 2: R (front-right)
    [0, -1 / 3, -2 * Math.sqrt(2) / 3],                   // 3: B (back)
  ];

  export const TET_GROUP = buildRotGroup(
    PYRA_VERTS.map(v => qFromAxisAngle(v, -2 * Math.PI / 3)),
  );

  export const CUBE_GROUP = buildRotGroup([
    qFromAxisAngle([1, 0, 0], Math.PI / 2),
    qFromAxisAngle([0, 1, 0], Math.PI / 2),
    qFromAxisAngle([0, 0, 1], Math.PI / 2),
  ]);

  function polyhedralSolved(pieces: readonly PieceMeshSpec[], group: RotGroup, state: State, faceCount: number): boolean {
    const faceColor = new Map<string, number>();
    for (let i = 0; i < pieces.length; i++) {
      const q = group.quats[state[i]!]!;
      for (const st of pieces[i]!.stickers) {
        const wn = qRot(q, st.normal);
        const key = `${Math.round(wn[0] * 50)},${Math.round(wn[1] * 50)},${Math.round(wn[2] * 50)}`;
        const prev = faceColor.get(key);
        if (prev === undefined) faceColor.set(key, st.color);
        else if (prev !== st.color) return false;
      }
    }
    return faceColor.size === faceCount;
  }

  // ---- Generic Polyhedral Turn Descriptor ---------------------------------

  export interface PolyTurnDef {
    readonly token: string;
    readonly base: string;
    readonly turns: number;
    readonly axis: Vec3;
    readonly angle: number;
    readonly rotIdx: number;
    readonly selects: (center: Vec3) => boolean;
  }

  export interface PiecePose {
    readonly meshId: number;
    readonly quat: Quat;
    /** Optional local in-place spin around `piece.homeCenter` (for Gear Cube edges). */
    readonly spin?: Quat;
  }

  export interface AnimSpec {
    readonly axis: Vec3;
    readonly angle: number;
    readonly movingMeshIds: readonly number[];
    readonly extra?: {
      readonly axis: Vec3;
      readonly angle: number;
      readonly movingMeshIds: readonly number[];
    };
    /** Optional local self-spin for geared edges during Gear Cube turns. */
    readonly spins?: readonly { readonly meshId: number; readonly axis: Vec3; readonly angle: number }[];
  }

  export interface PuzzleAdapter {
    readonly id: PuzzleId;
    readonly colors: readonly string[];
    readonly quickMoves: readonly string[];
    readonly cameraDist: number;
    readonly pieces: readonly PieceMeshSpec[];
    solved(): State;
    isSolved(state: State): boolean;
    applyMove(state: State, move: Move): State;
    applyMoves(state: State, moves: readonly Move[]): State;
    invert(moves: readonly Move[]): Move[];
    parse(input: string, limit?: number): ParseResult;
    format(moves: readonly Move[]): string;
    simplify(moves: readonly Move[]): Move[];
    scramble(rand?: () => number): Move[];
    canApply(state: State, move: Move): boolean;
    poses(state: State): readonly PiecePose[];
    animFor(state: State, move: Move): AnimSpec;
    swipeCandidates(state: State, meshId: number): readonly { move: Move; axis: Vec3; angle: number }[];
    serialize(state: State): string;
    deserialize(raw: string): State | null;
  }

  /** Validate the entire sequence before committing anything, including each slash. */
  export function tryMoves(puzzle: PuzzleAdapter, state: State, moves: readonly Move[]): State | null {
    for (const move of moves) {
      if (!puzzle.canApply(state, move)) return null;
      state = puzzle.applyMove(state, move);
    }
    return state;
  }

  function makePolyAdapter(config: {
    id: PuzzleId;
    colors: readonly string[];
    cameraDist: number;
    faceCount: number;
    group: RotGroup;
    pieces: readonly PieceMeshSpec[];
    turnDefs: readonly PolyTurnDef[];
    quickMoves: readonly string[];
    orderMod: number; // 3 for 120-deg puzzles, 4 for 90-deg puzzles
    scrambleMoves: readonly string[];
    scrambleLen: number;
    extraScrambles?: (rand: () => number) => string[];
  }): PuzzleAdapter {
    const { id, colors, cameraDist, faceCount, group, pieces, turnDefs, quickMoves, orderMod } = config;
    const byToken = new Map(turnDefs.map(d => [d.token, d]));
    const swipeDefs = turnDefs.filter(d => d.turns === 1 || d.turns === orderMod - 1);

    function solved(): State {
      return new Array<number>(pieces.length).fill(0);
    }
    function isSolved(state: State): boolean {
      return polyhedralSolved(pieces, group, state, faceCount);
    }
    // Each piece can only occupy a finite set of poses. Precompute the
    // transition once so searches never have to rotate geometry per node.
    const transitions = new Map(turnDefs.map(def => [def.token, pieces.map(piece =>
      group.quats.map((q, r) => def.selects(qRot(q, piece.homeCenter)) ? group.mul[def.rotIdx]![r]! : r),
    )]));
    function applyMove(state: State, move: Move): State {
      const table = transitions.get(move.token);
      return table ? state.map((r, i) => table[i]![r]!) : state;
    }
    function applyMoves(state: State, moves: readonly Move[]): State {
      let s = state;
      for (const m of moves) s = applyMove(s, m);
      return s;
    }
    function makeMove(base: string, turns: number): Move {
      const q = ((turns % orderMod) + orderMod) % orderMod;
      const suffix = orderMod === 3
        ? (q === 2 ? "'" : '')
        : orderMod === 5
          ? (q === 1 ? '' : q === 2 ? '2' : q === 3 ? "2'" : "'")
          : (q === 2 ? '2' : q === 3 ? "'" : '');
      return { token: base + suffix, base, turns: q };
    }
    function invert(moves: readonly Move[]): Move[] {
      return moves.slice().reverse().map(m => makeMove(m.base!, orderMod - (m.turns ?? 1)));
    }
    function format(moves: readonly Move[]): string {
      return moves.map(m => m.token).join(' ');
    }
    function simplify(moves: readonly Move[]): Move[] {
      const out: Move[] = [];
      for (const m of moves) {
        const last = out[out.length - 1];
        if (last && last.base === m.base) {
          const q = ((last.turns ?? 1) + (m.turns ?? 1)) % orderMod;
          out.pop();
          if (q > 0) out.push(makeMove(m.base!, q));
        } else out.push(m);
      }
      return out;
    }
    function parse(input: string, limit = 1000): ParseResult {
      const text = input.replace(/[’′‘`´]/g, "'");
      let i = 0;
      const fail = (at: number): ParseResult => {
        const m = /^\S+/.exec(text.slice(at));
        return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
      };
      const skip = () => { while (i < text.length && /[\s,;]/.test(text[i]!)) i++; };
      const suffix = (): { count: number; prime: boolean } => {
        let digits = '';
        while (i < text.length && /\d/.test(text[i]!)) digits += text[i++];
        let prime = false;
        while (text[i] === "'") { prime = !prime; i++; }
        return { count: digits ? Number(digits) : 1, prime };
      };
      const validBases = new Set(turnDefs.map(d => d.base));
      function seq(depth: number): ParseResult {
        const out: Move[] = [];
        for (;;) {
          skip();
          if (i >= text.length) return { ok: true, moves: out };
          const ch = text[i]!;
          if (ch === ')' || ch === ']') {
            if (depth === 0) return fail(i);
            return { ok: true, moves: out };
          }
          if (ch === '(' || ch === '[') {
            if (depth >= 16) return fail(i);
            const close = ch === '(' ? ')' : ']';
            const start = i++;
            const inner = seq(depth + 1);
            if (!inner.ok || text[i] !== close) return inner.ok ? fail(start) : inner;
            i++;
            const { count, prime } = suffix();
            if (count > 99 || out.length + count * inner.moves.length > limit) return fail(start);
            const body = prime ? invert(inner.moves) : inner.moves;
            for (let k = 0; k < count; k++) out.push(...body);
            continue;
          }
          const start = i;
          if (!validBases.has(ch)) return fail(start);
          i++;
          const { count, prime } = suffix();
          if (count > 99) return fail(start);
          const q = ((count % orderMod) * (prime ? orderMod - 1 : 1)) % orderMod;
          if (q > 0) {
            if (out.length >= limit) return fail(start);
            out.push(makeMove(ch, q));
          }
        }
      }
      return seq(0);
    }
    function scramble(rand: () => number = Math.random): Move[] {
      const out: Move[] = [];
      let prev = '';
      for (let i = 0; i < config.scrambleLen; i++) {
        const choices = config.scrambleMoves.filter(b => b !== prev);
        const base = choices[Math.floor(rand() * choices.length)]!;
        prev = base;
        const turns = 1 + Math.floor(rand() * (orderMod - 1));
        out.push(makeMove(base, turns));
      }
      if (config.extraScrambles) {
        for (const tok of config.extraScrambles(rand)) {
          const p = parse(tok);
          if (p.ok) out.push(...p.moves);
        }
      }
      return out;
    }
    function poses(state: State): readonly PiecePose[] {
      return state.map((r, meshId) => ({ meshId, quat: group.quats[r]! }));
    }
    function animFor(state: State, move: Move): AnimSpec {
      const def = byToken.get(move.token);
      if (!def) return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
      const movingMeshIds: number[] = [];
      state.forEach((r, i) => {
        const curCenter = qRot(group.quats[r]!, pieces[i]!.homeCenter);
        if (def.selects(curCenter)) movingMeshIds.push(i);
      });
      return { axis: def.axis, angle: def.angle, movingMeshIds };
    }
    function swipeCandidates(state: State, meshId: number) {
      const r = state[meshId]!;
      const curCenter = qRot(group.quats[r]!, pieces[meshId]!.homeCenter);
      const list: { move: Move; axis: Vec3; angle: number }[] = [];
      for (const def of swipeDefs) {
        if (def.selects(curCenter)) {
          list.push({ move: { token: def.token, base: def.base, turns: def.turns }, axis: def.axis, angle: def.angle });
        }
      }
      return list;
    }
    function serialize(state: State): string {
      return state.join(',');
    }
    function deserialize(raw: string): State | null {
      const parts = raw.split(',').map(Number);
      if (parts.length !== pieces.length) return null;
      if (parts.some(v => !Number.isInteger(v) || v < 0 || v >= group.quats.length)) return null;
      return parts;
    }
    return {
      id, colors, quickMoves, cameraDist, pieces,
      solved, isSolved, applyMove, applyMoves, invert, parse, format, simplify,
      scramble, canApply: (_, move) => byToken.has(move.token), poses, animFor, swipeCandidates, serialize, deserialize,
    };
  }

  // ---- 1. Pyraminx (金字塔魔方) --------------------------------------------

  const PYRA_COLORS = ['#08bc76', '#ef3344', '#1874ee', '#ffdb19']; // B-opp(F)=Green, R-opp=Red, L-opp=Blue, U-opp(D)=Yellow
  const PYRA_S = 2.08;
  const PYRA_GAP = 0.017;

  const pyraPieces: PieceMeshSpec[] = (() => {
    const scaledVerts = PYRA_VERTS.map(v => vScale(v, PYRA_S)) as unknown as [Vec3, Vec3, Vec3, Vec3];
    // Reassign face tags so Bottom (opp U=0) is Yellow(3), Front (opp B=3) is Green(0), Right (opp L=1) is Red(1), Left (opp R=2) is Blue(2)
    const tagMap = [3, 2, 1, 0];
    const base = makeTetraSolid(scaledVerts).map(f => ({ ...f, tag: tagMap[f.tag]! }));
    const cuts = [PYRA_S / 9, (5 * PYRA_S) / 9];
    const out: PieceMeshSpec[] = [];
    for (let l0 = 0; l0 < 3; l0++) {
      for (let l1 = 0; l1 < 3; l1++) {
        for (let l2 = 0; l2 < 3; l2++) {
          for (let l3 = 0; l3 < 3; l3++) {
            const levels = [l0, l1, l2, l3];
            if (levels.every(l => l === 0)) continue; // internal hidden core
            let poly: PolyFace[] = base;
            for (let a = 0; a < 4 && poly.length; a++) {
              const lv = levels[a]!, axis = PYRA_VERTS[a]!;
              if (lv < 2) poly = clipPolyhedron(poly, axis, cuts[lv]! - PYRA_GAP);
              if (lv > 0 && poly.length) poly = clipPolyhedron(poly, vScale(axis, -1), -(cuts[lv - 1]! + PYRA_GAP));
            }
            const spec = buildPieceSpec(out.length, poly, 0.029, 0.005);
            if (spec && spec.stickers.length > 0) out.push(spec);
          }
        }
      }
    }
    return out;
  })();

  const pyraTurnDefs: PolyTurnDef[] = (() => {
    const names = ['U', 'L', 'R', 'B'] as const;
    const tips = ['u', 'l', 'r', 'b'] as const;
    const defs: PolyTurnDef[] = [];
    const add = (base: string, axis: Vec3, cut: number) => {
      for (const turns of [1, 2] as const) {
        const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
        const q = qFromAxisAngle(axis, angle);
        const rotIdx = TET_GROUP.find(q);
        defs.push({
          token: base + (turns === 2 ? "'" : ''),
          base, turns, axis, angle, rotIdx,
          selects: c => vDot(axis, c) > cut,
        });
      }
    };
    for (let i = 0; i < 4; i++) {
      add(names[i]!, PYRA_VERTS[i]!, PYRA_S / 9);
      // Only expose tip swipe for explicit tip pieces (> 5S/9)
      add(tips[i]!, PYRA_VERTS[i]!, (5 * PYRA_S) / 9);
    }
    return defs;
  })();

  export const PYRAMINX: PuzzleAdapter = (() => {
    const base = makePolyAdapter({
      id: 'pyraminx',
      colors: PYRA_COLORS,
      cameraDist: 9.4,
      faceCount: 4,
      group: TET_GROUP,
      pieces: pyraPieces,
      turnDefs: pyraTurnDefs,
      quickMoves: ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', "u'", "l'", "r'", "b'"],
      orderMod: 3,
      scrambleMoves: ['U', 'L', 'R', 'B'],
      scrambleLen: 11,
      extraScrambles: rand => {
        const out: string[] = [];
        for (const tip of ['u', 'l', 'r', 'b']) {
          const r = Math.floor(rand() * 3);
          if (r === 1) out.push(tip);
          else if (r === 2) out.push(tip + "'");
        }
        return out;
      },
    });
    // For Pyraminx swipe: if a tip piece is dragged, swipe turns just that tip (`u/l/r/b`);
    // if an edge or axial center is dragged, swipe turns the full layer (`U/L/R/B`).
    return {
      ...base,
      swipeCandidates(state, meshId) {
        const all = base.swipeCandidates(state, meshId);
        const tipOnly = all.filter(c => 'ulrb'.includes(c.move.base!));
        return tipOnly.length ? tipOnly : all;
      },
    };
  })();

  // ---- 2. Skewb (斜转魔方) -------------------------------------------------

  const SIX_COLORS = ['#f8fafc', '#ef3344', '#08bc76', '#ffdb19', '#ff8217', '#1874ee'];
  const SKEWB_S = 1.04;
  const SKEWB_GAP = 0.015;
  const SKEWB_DIAG: readonly { base: string; vec: Vec3 }[] = [
    { base: 'U', vec: vNorm([-1, 1, -1]) },   // UBL
    { base: 'R', vec: vNorm([1, -1, -1]) },   // DBR
    { base: 'L', vec: vNorm([-1, -1, 1]) },   // DFL
    { base: 'B', vec: vNorm([-1, -1, -1]) },  // DBL
  ];


  const skewbPieces: PieceMeshSpec[] = (() => {
    const cube = makeCubeSolid(SKEWB_S);
    const out: PieceMeshSpec[] = [];
    for (let mask = 0; mask < 16; mask++) {
      let poly: PolyFace[] = cube;
      for (let a = 0; a < 4 && poly.length; a++) {
        const sign = (mask >> a) & 1 ? 1 : -1;
        // Clip dot(sign * vec, p) <= -SKEWB_GAP -> keeps dot(vec, p) < 0 when sign=1, > 0 when sign=-1
        poly = clipPolyhedron(poly, vScale(SKEWB_DIAG[a]!.vec, sign), -SKEWB_GAP);
      }
      const spec = buildPieceSpec(out.length, poly, 0.032, 0.005);
      if (spec && spec.stickers.length > 0) out.push(spec);
    }
    return out;
  })();

  const skewbTurnDefs: PolyTurnDef[] = (() => {
    // 4 WCA primary axes (U, R, L, B) + 4 opposite front-half convenience turns (d=DFR, r=UFL, l=UBR, f=UFR)
    const pairs: readonly { base: string; vec: Vec3 }[] = [
      ...SKEWB_DIAG,
      { base: 'd', vec: vScale(SKEWB_DIAG[0]!.vec, -1) },
      { base: 'r', vec: vScale(SKEWB_DIAG[1]!.vec, -1) },
      { base: 'l', vec: vScale(SKEWB_DIAG[2]!.vec, -1) },
      { base: 'f', vec: vScale(SKEWB_DIAG[3]!.vec, -1) },
    ];
    const defs: PolyTurnDef[] = [];
    for (const { base, vec } of pairs) {
      for (const turns of [1, 2] as const) {
        const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
        const rotIdx = CUBE_GROUP.find(qFromAxisAngle(vec, angle));
        defs.push({
          token: base + (turns === 2 ? "'" : ''),
          base, turns, axis: vec, angle, rotIdx,
          selects: c => vDot(vec, c) > 0,
        });
      }
    }
    return defs;
  })();

  export const SKEWB: PuzzleAdapter = makePolyAdapter({
    id: 'skewb',
    colors: SIX_COLORS,
    cameraDist: 8.9,
    faceCount: 6,
    group: CUBE_GROUP,
    pieces: skewbPieces,
    turnDefs: skewbTurnDefs,
    quickMoves: ['R', 'L', 'U', 'B', "R'", "L'", "U'", "B'"],
    orderMod: 3,
    scrambleMoves: ['R', 'L', 'U', 'B'],
    scrambleLen: 11,
  });

  // ---- 3. Mastermorphix (三阶粽子魔方) -------------------------------------

  const MORPH_COLORS = ['#08bc76', '#ef3344', '#1874ee', '#ffdb19'];
  const MORPH_R = 1.66;
  const MORPH_SPLIT = 0.38;
  const MORPH_GAP = 0.015;

  export interface MorphCubieSlot {
    readonly meshId: number;
    readonly ix: -1 | 0 | 1;
    readonly iy: -1 | 0 | 1;
    readonly iz: -1 | 0 | 1;
  }

  export const MORPH_SLOTS: MorphCubieSlot[] = [];

  const morphPieces: PieceMeshSpec[] = (() => {
    const verts: [Vec3, Vec3, Vec3, Vec3] = [
      [MORPH_R, MORPH_R, MORPH_R],
      [MORPH_R, -MORPH_R, -MORPH_R],
      [-MORPH_R, MORPH_R, -MORPH_R],
      [-MORPH_R, -MORPH_R, MORPH_R],
    ];
    const base = makeTetraSolid(verts);
    const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const out: PieceMeshSpec[] = [];
    for (const ix of [-1, 0, 1] as const) {
      for (const iy of [-1, 0, 1] as const) {
        for (const iz of [-1, 0, 1] as const) {
          if (ix === 0 && iy === 0 && iz === 0) continue;
          const coords = [ix, iy, iz];
          let poly: PolyFace[] = base;
          for (let a = 0; a < 3 && poly.length; a++) {
            const c = coords[a]!, ax = axes[a]!;
            if (c <= 0) poly = clipPolyhedron(poly, ax, (c === 0 ? MORPH_SPLIT : -MORPH_SPLIT) - MORPH_GAP);
            if (c >= 0 && poly.length) poly = clipPolyhedron(poly, vScale(ax, -1), (c === 0 ? MORPH_SPLIT : -MORPH_SPLIT) - MORPH_GAP);
          }
          const spec = buildPieceSpec(out.length, poly, 0.032, 0.009);
          if (spec && spec.stickers.length > 0) {
            MORPH_SLOTS.push({ meshId: out.length, ix, iy, iz });
            out.push(spec);
          }
        }
      }
    }
    return out;
  })();

  const morphTurnDefs: PolyTurnDef[] = (() => {
    const specs: readonly { base: string; axis: Vec3; cwSign: number; selects: (c: Vec3) => boolean }[] = [
      { base: 'R', axis: [1, 0, 0],  cwSign: -1, selects: c => c[0] > MORPH_SPLIT },
      { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < -MORPH_SPLIT },
      { base: 'U', axis: [0, 1, 0],  cwSign: -1, selects: c => c[1] > MORPH_SPLIT },
      { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < -MORPH_SPLIT },
      { base: 'F', axis: [0, 0, 1],  cwSign: -1, selects: c => c[2] > MORPH_SPLIT },
      { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < -MORPH_SPLIT },
      { base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => Math.abs(c[0]) <= MORPH_SPLIT },
      { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => Math.abs(c[1]) <= MORPH_SPLIT },
      { base: 'S', axis: [0, 0, 1],  cwSign: -1, selects: c => Math.abs(c[2]) <= MORPH_SPLIT },
      { base: 'x', axis: [1, 0, 0],  cwSign: -1, selects: () => true },
      { base: 'y', axis: [0, 1, 0],  cwSign: -1, selects: () => true },
      { base: 'z', axis: [0, 0, 1],  cwSign: -1, selects: () => true },
    ];
    const defs: PolyTurnDef[] = [];
    for (const sp of specs) {
      for (const turns of [1, 2, 3] as const) {
        const signedQ = turns === 3 ? -1 : turns;
        const angle = sp.cwSign * signedQ * (Math.PI / 2);
        const rotIdx = CUBE_GROUP.find(qFromAxisAngle(sp.axis, angle));
        const suffix = turns === 2 ? '2' : turns === 3 ? "'" : '';
        defs.push({
          token: sp.base + suffix,
          base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects,
        });
      }
    }
    return defs;
  })();

  export const MASTERMORPHIX: PuzzleAdapter = (() => {
    const base = makePolyAdapter({
      id: 'mastermorphix',
      colors: MORPH_COLORS,
      cameraDist: 9.25,
      faceCount: 4,
      group: CUBE_GROUP,
      pieces: morphPieces,
      turnDefs: morphTurnDefs,
      quickMoves: ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'", 'M', 'E', 'S', "M'", "E'", "S'"],
      orderMod: 4,
      scrambleMoves: ['R', 'L', 'U', 'D', 'F', 'B'],
      scrambleLen: 22,
    });
    return {
      ...base,
      // Exclude whole-cube x/y/z from swipe candidates so dragging a sticker turns its single layer
      swipeCandidates(state, meshId) {
        return base.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base!));
      },
    };
  })();

  // ---- 4. Square-1 (SQ-1 魔方) ---------------------------------------------

  // State layout (25 ints):
  //   state[0..11]  = top ring sectors 0..11 (0..7 corner lead, 16..23 corner trail, 8..15 edge)
  //   state[12..23] = bot ring sectors 0..11 (same encoding in top-down angle [-15° + 30°k, +15° + 30°k])
  //   state[24]     = midFlipped (0 or 1)
  // Mesh IDs:
  //   0..7   = 8 corners (built in U sector 1..2 [+15°, +75°], UFR home frame)
  //   8..15  = 8 edges   (built in U sector 0    [-15°, +15°], UF home frame)
  //   16     = Left equator piece (fixed)
  //   17     = Right equator piece (flips 180° around SLASH_AXIS when midFlipped === 1)

  const SQ1_S = 1.05;
  const SQ1_GAP = 0.014;

  export const SQ1_SLASH_AXIS: Vec3 = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
  const SQ1_SLASH_Q = qFromAxisAngle(SQ1_SLASH_AXIS, Math.PI);

  // Corner colors: [cap, uSmallerThetaWall, uLargerThetaWall]
  // U=0(White), R=1(Red), F=2(Green), D=3(Yellow), L=4(Orange), B=5(Blue)
  // Increasing theta from +Z(F) -> +X(R) -> -Z(B) -> -X(L):
  //   0: UFL [285..345]: L -> F
  //   1: ULB [195..255]: B -> L
  //   2: UBR [105..165]: R -> B
  //   3: UFR [ 15.. 75]: F -> R
  //   4: DFR (on D at [15..75], smaller theta=F, larger=R; when flipped to U, smaller=R, larger=F!): [D, R, F]
  //   5: DBR (on D at [105..165], smaller=R, larger=B -> on U: [D, B, R])
  //   6: DBL (on D at [195..255], smaller=B, larger=L -> on U: [D, L, B])
  //   7: DFL (on D at [285..345], smaller=L, larger=F -> on U: [D, F, L])
  const SQ1_CORNER_COLORS: readonly [number, number, number][] = [
    [0, 4, 2], [0, 5, 4], [0, 1, 5], [0, 2, 1],
    [3, 1, 2], [3, 5, 1], [3, 4, 5], [3, 2, 4],
  ];
  // Edge colors: [cap, sideWall]
  //   8: UF [U,F], 9: UL [U,L], 10: UB [U,B], 11: UR [U,R]
  //   12: DF [D,F], 13: DR [D,R], 14: DB [D,B], 15: DL [D,L]
  const SQ1_EDGE_COLORS: readonly [number, number][] = [
    [0, 2], [0, 4], [0, 5], [0, 1],
    [3, 2], [3, 1], [3, 5], [3, 4],
  ];

  const sq1Pieces: PieceMeshSpec[] = (() => {
    const s = SQ1_S, y1 = s / 3 + SQ1_GAP;
    const n15Neg: Vec3 = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)]; // keeps left of -15°->165°
    const n15Pos: Vec3 = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];   // keeps right of -15°->165°
    // Ray at +15°: (x, z) = r * (sin15, cos15); normal pointing toward smaller theta (-X,+Z): (-cos15, 0, sin15)
    const ray15ToSmall: Vec3 = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
    const ray15ToLarge: Vec3 = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    // Ray at +75°: (x, z) = r * (cos15, sin15); normal pointing toward smaller theta (<75°): (-sin15, 0, cos15)
    const ray75ToSmall: Vec3 = [-Math.sin(Math.PI / 12), 0, Math.cos(Math.PI / 12)];

    const out: PieceMeshSpec[] = [];

    // Build 8 corners in home frame UFR ([+15°, +75°], y in [y1, y2]):
    for (let c = 0; c < 8; c++) {
      const [capC, wallSmallC, wallLargeC] = SQ1_CORNER_COLORS[c]!;
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: capC };
        if (f.tag === 2) return { ...f, tag: wallSmallC }; // +Z (F, [+15..+45])
        if (f.tag === 1) return { ...f, tag: wallLargeC }; // +X (R, [+45..+75])
        return { ...f, tag: -1 };
      });
      poly = clipPolyhedron(poly, [0, -1, 0], -y1);
      poly = clipPolyhedron(poly, ray15ToSmall, -SQ1_GAP); // theta >= +15°
      poly = clipPolyhedron(poly, vScale(ray75ToSmall, -1), -SQ1_GAP); // theta <= +75°
      out.push(buildPieceSpec(c, poly, 0.036, 0.005)!);
    }

    // Build 8 edges in home frame UF ([-15°, +15°], y in [y1, y2]):
    for (let e = 0; e < 8; e++) {
      const [capC, wallC] = SQ1_EDGE_COLORS[e]!;
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: capC };
        if (f.tag === 2) return { ...f, tag: wallC }; // +Z (F)
        return { ...f, tag: -1 };
      });
      poly = clipPolyhedron(poly, [0, -1, 0], -y1);
      poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP);       // theta >= -15° (in Right half)
      poly = clipPolyhedron(poly, ray15ToLarge, -SQ1_GAP); // theta <= +15°
      out.push(buildPieceSpec(8 + e, poly, 0.034, 0.005)!);
    }

    // Middle Equator Left (id 16, fixed, left of -15°..165° seam):
    {
      let poly = makeCubeSolid(s).map(f => ({
        ...f,
        tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag,
      }));
      poly = clipPolyhedron(poly, [0, 1, 0], s / 3 - SQ1_GAP);
      poly = clipPolyhedron(poly, [0, -1, 0], s / 3 - SQ1_GAP);
      poly = clipPolyhedron(poly, n15Pos, -SQ1_GAP); // dot(SLASH_AXIS, p) <= -GAP (Left half)
      out.push(buildPieceSpec(16, poly, 0.036, 0.005)!);
    }

    // Middle Equator Right (id 17, flips around SLASH_AXIS):
    {
      let poly = makeCubeSolid(s).map(f => ({
        ...f,
        tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag,
      }));
      poly = clipPolyhedron(poly, [0, 1, 0], s / 3 - SQ1_GAP);
      poly = clipPolyhedron(poly, [0, -1, 0], s / 3 - SQ1_GAP);
      poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP); // dot(SLASH_AXIS, p) >= +GAP (Right half)
      out.push(buildPieceSpec(17, poly, 0.036, 0.005)!);
    }


    return out;
  })();

  export const SQ1_SOLVED: State = [
    // top[0..11]: UF(8), UFR(3,19), UR(11), UBR(2,18), UB(10), ULB(1,17), UL(9), UFL(0,16)
    8, 3, 19, 11, 2, 18, 10, 1, 17, 9, 0, 16,
    // bot[0..11]: DF(12), DFR(4,20), DR(13), DBR(5,21), DB(14), DBL(6,22), DL(15), DFL(7,23)
    12, 4, 20, 13, 5, 21, 14, 6, 22, 15, 7, 23,
    // midFlipped
    0,
  ];

  export function sq1CanSlash(state: State): boolean {
    return state[0]! < 16 && state[6]! < 16 && state[12]! < 16 && state[18]! < 16;
  }

  function normSq1Angle(n: number): number {
    const m = ((n % 12) + 12) % 12;
    return m > 6 ? m - 12 : m;
  }

  export function sq1UdMove(u: number, d: number): Move {
    const nu = normSq1Angle(u), nd = normSq1Angle(d);
    return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
  }
  export const SQ1_SLASH_MOVE: Move = { token: '/', kind: 'slash' };

  export function sq1ApplyMove(state: State, move: Move): State {
    if (move.kind === 'slash' || move.token === '/') {
      if (!sq1CanSlash(state)) return state;
      const topPieces: number[] = [], botPieces: number[] = [];
      for (let k = 0; k < 6; k++) {
        if (state[k]! < 16) topPieces.push(state[k]!);
        if (state[12 + k]! < 16) botPieces.push(state[12 + k]!);
      }
      topPieces.reverse();
      botPieces.reverse();
      const next = state.slice();
      let tk = 0;
      for (const p of botPieces) {
        next[tk++] = p;
        if (p < 8) next[tk++] = p + 16;
      }
      let bk = 0;
      for (const p of topPieces) {
        next[12 + bk++] = p;
        if (p < 8) next[12 + bk++] = p + 16;
      }
      next[24] = state[24]! ^ 1;
      return next;
    }
    const u = ((move.u ?? 0) % 12 + 12) % 12;
    const d = ((move.d ?? 0) % 12 + 12) % 12;
    if (u === 0 && d === 0) return state;
    const next = state.slice();
    for (let k = 0; k < 12; k++) {
      next[k] = state[(k + u) % 12]!;
      next[12 + k] = state[12 + (k - d + 12) % 12]!;
    }
    return next;
  }

  function sq1PieceQuat(pieceId: number, onBottom: boolean, sector: number): Quat {
    // Home frame: corners (0..7) built at U sector 1; edges (8..15) built at U sector 0.
    // Around +Y, increasing sector k increases top-down angle theta (from +Z toward +X), which IS +Y right-hand rotation!
    if (!onBottom) {
      const delta = sector - (pieceId < 8 ? 1 : 0);
      return qFromAxisAngle([0, 1, 0], delta * (Math.PI / 6));
    }
    // For bottom layer: first place on U at reversed sector `uSector` such that SQ1_SLASH_Q maps it to D at `sector`!
    // Under SQ1_SLASH_Q (theta -> 150° - theta):
    //   Edge at U sector u_k (midpoint 30*u_k) maps to D midpoint 150 - 30*u_k = 30*(5 - u_k) -> u_k = 5 - sector!
    //   Corner at U sectors (u_k, u_k+1) (midpoint 30*u_k + 15) maps to D midpoint 135 - 30*u_k = 30*(4 - u_k) + 15 -> u_k = 4 - sector!
    const uSector = ((pieceId < 8 ? 4 - sector : 5 - sector) % 12 + 12) % 12;
    const uQuat = qFromAxisAngle([0, 1, 0], (uSector - (pieceId < 8 ? 1 : 0)) * (Math.PI / 6));
    return qMul(SQ1_SLASH_Q, uQuat);
  }

  export const SQ1: PuzzleAdapter = {
    id: 'sq1',
    colors: SIX_COLORS,
    quickMoves: ['/', '(1,0)', '(-1,0)', '(3,0)', '(-3,0)', '(0,1)', '(0,-1)', '(0,3)', '(0,-3)'],
    cameraDist: 8.9,
    pieces: sq1Pieces,
    solved: () => SQ1_SOLVED.slice(),
    isSolved(state) {
      if (state[24] !== 0) return false;
      // Allow U and D layers to be aligned only when matching solved ring (standard WCA solved Square-1)
      // or whole-cube y-rotation by 0/90/180/270? No: middle equator Left piece is FIXED in color (F/L/B),
      // so a solved Square-1 has a UNIQUE solved ring state SQ1_SOLVED!
      for (let i = 0; i < 24; i++) if (state[i] !== SQ1_SOLVED[i]) return false;
      return true;
    },
    applyMove: sq1ApplyMove,
    applyMoves(state, moves) {
      let s = state;
      for (const m of moves) s = sq1ApplyMove(s, m);
      return s;
    },
    canApply(state, move) {
      return (move.kind === 'slash' || move.token === '/') ? sq1CanSlash(state) : true;
    },
    invert(moves) {
      return moves.slice().reverse().map(m =>
        (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE : sq1UdMove(-(m.u ?? 0), -(m.d ?? 0)),
      );
    },
    format(moves) {
      return moves.map(m => m.token).join(' ');
    },
    simplify(moves) {
      const out: Move[] = [];
      for (const m of moves) {
        const isSl = m.kind === 'slash' || m.token === '/';
        if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0) continue;
        const last = out[out.length - 1];
        if (last) {
          const lastSl = last.kind === 'slash' || last.token === '/';
          if (isSl && lastSl) { out.pop(); continue; }
          if (!isSl && !lastSl) {
            const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
            const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
            out.pop();
            if (u !== 0 || d !== 0) out.push(sq1UdMove(u, d));
            continue;
          }
        }
        out.push(isSl ? SQ1_SLASH_MOVE : sq1UdMove(m.u ?? 0, m.d ?? 0));
      }
      return out;
    },
    parse(input, limit = 1000) {
      let i = 0;
      const text = input;
      const out: Move[] = [];
      const fail = (at: number): ParseResult => {
        const m = /^\S+/.exec(text.slice(at));
        return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
      };
      while (i < text.length) {
        while (i < text.length && /\s/.test(text[i]!)) i++;
        if (i >= text.length) break;
        if (out.length >= limit) return fail(i);
        const ch = text[i]!;
        if (ch === '/') {
          out.push(SQ1_SLASH_MOVE);
          i++;
          continue;
        }
        if (ch === '(') {
          const m = /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text.slice(i));
          if (!m) return fail(i);
          const u = Number(m[1]), d = Number(m[2]);
          if (Math.abs(u) > 99 || Math.abs(d) > 99) return fail(i);
          const mv = sq1UdMove(u, d);
          if (mv.u !== 0 || mv.d !== 0) out.push(mv);
          i += m[0].length;
          continue;
        }
        // Also support shorthand U, U', D, D' for 30° single steps
        if ("UDud".includes(ch)) {
          const start = i++;
          let digits = '';
          while (i < text.length && /\d/.test(text[i]!)) digits += text[i++];
          let prime = false;
          while (text[i] === "'" || text[i] === '’') { prime = !prime; i++; }
          const step = (digits ? Number(digits) : 1) * (prime ? -1 : 1);
          if (Math.abs(step) > 99) return fail(start);
          const mv = ch.toUpperCase() === 'U' ? sq1UdMove(step, 0) : sq1UdMove(0, step);
          if (mv.u !== 0 || mv.d !== 0) out.push(mv);
          continue;
        }
        return fail(i);
      }
      return { ok: true, moves: out };
    },
    scramble(rand = Math.random) {
      let s: State = SQ1_SOLVED;
      const raw: Move[] = [];
      for (let step = 0; step < 13; step++) {
        // Pick a non-trivial (u, d) that leaves s slashable
        const legal: [number, number][] = [];
        for (let u = -5; u <= 6; u++) {
          for (let d = -5; d <= 6; d++) {
            if (u === 0 && d === 0 && step > 0) continue;
            const after = sq1ApplyMove(s, sq1UdMove(u, d));
            if (sq1CanSlash(after)) legal.push([u, d]);
          }
        }
        const [u, d] = legal[Math.floor(rand() * legal.length)]!;
        if (u !== 0 || d !== 0) {
          const mv = sq1UdMove(u, d);
          raw.push(mv);
          s = sq1ApplyMove(s, mv);
        }
        raw.push(SQ1_SLASH_MOVE);
        s = sq1ApplyMove(s, SQ1_SLASH_MOVE);
      }
      return this.simplify(raw);
    },
    poses(state) {
      const out = new Array<PiecePose>(18);
      for (let k = 0; k < 12; k++) {
        const tp = state[k]!;
        if (tp < 16) out[tp] = { meshId: tp, quat: sq1PieceQuat(tp, false, k) };
        const bp = state[12 + k]!;
        if (bp < 16) out[bp] = { meshId: bp, quat: sq1PieceQuat(bp, true, k) };
      }
      out[16] = { meshId: 16, quat: Q_ID };
      out[17] = { meshId: 17, quat: state[24] ? SQ1_SLASH_Q : Q_ID };
      return out;
    },
    animFor(state, move) {
      if (move.kind === 'slash' || move.token === '/') {
        if (!sq1CanSlash(state)) return { axis: SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
        const moving: number[] = [17];
        for (let k = 0; k < 6; k++) {
          if (state[k]! < 16) moving.push(state[k]!);
          if (state[12 + k]! < 16) moving.push(state[12 + k]!);
        }
        return { axis: SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
      }
      const u = move.u ?? 0, d = move.d ?? 0;
      const topIds: number[] = [], botIds: number[] = [];
      for (let k = 0; k < 12; k++) {
        if (u !== 0 && state[k]! < 16) topIds.push(state[k]!);
        if (d !== 0 && state[12 + k]! < 16) botIds.push(state[12 + k]!);
      }
      if (u !== 0 && d !== 0) {
        return {
          axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds,
          extra: { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds },
        };
      }
      if (u !== 0) return { axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds };
      if (d !== 0) return { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds };
      return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
    },
    swipeCandidates(state, meshId) {
      const list: { move: Move; axis: Vec3; angle: number }[] = [];
      if (meshId === 16) return list;
      if (meshId === 17) {
        if (sq1CanSlash(state)) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
        }
        return list;
      }
      let inTop = -1, inBot = -1;
      for (let k = 0; k < 12; k++) {
        if (state[k] === meshId) inTop = k;
        if (state[12 + k] === meshId) inBot = k;
      }
      if (inTop >= 0) {
        list.push({ move: sq1UdMove(1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
        list.push({ move: sq1UdMove(-1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
        if (inTop < 6 && sq1CanSlash(state)) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
        }
      } else if (inBot >= 0) {
        list.push({ move: sq1UdMove(0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
        list.push({ move: sq1UdMove(0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
        if (inBot < 6 && sq1CanSlash(state)) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
        }
      }
      return list;
    },
    serialize: s => s.join(','),
    deserialize(raw) {
      const p = raw.split(',').map(Number);
      if (p.length !== 25) return null;
      if (p[24] !== 0 && p[24] !== 1) return null;
      const seen = new Set<number>();
      for (const base of [0, 12]) {
        for (let k = 0; k < 12; k++) {
          const id = p[base + k]!;
          if (!Number.isInteger(id) || id < 0 || id >= 24 || seen.has(id)) return null;
          seen.add(id);
          // A corner can straddle the start of the ring before a slash.
          if (id < 8 && p[base + (k + 1) % 12] !== id + 16) return null;
        }
      }
      return seen.size === 24 ? p : null;
    },
  };

  // ---- 5. 2-Layer SQ (二层 SQ) & 4-Layer Super SQ-1 (四层 SQ) --------------

  function buildSqSlabPieces(yMin: number, yMax: number, idOffset: number, hideCap: boolean): PieceMeshSpec[] {
    const s = SQ1_S;
    const n15Neg: Vec3 = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    const ray15ToSmall: Vec3 = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
    const ray15ToLarge: Vec3 = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    const ray75ToSmall: Vec3 = [-Math.sin(Math.PI / 12), 0, Math.cos(Math.PI / 12)];
    const out: PieceMeshSpec[] = [];

    for (let c = 0; c < 8; c++) {
      const [capC, wallSmallC, wallLargeC] = SQ1_CORNER_COLORS[c]!;
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: hideCap ? -1 : capC };
        if (f.tag === 2) return { ...f, tag: wallSmallC };
        if (f.tag === 1) return { ...f, tag: wallLargeC };
        return { ...f, tag: -1 };
      });
      poly = clipPolyhedron(poly, [0, 1, 0], yMax);
      poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
      poly = clipPolyhedron(poly, ray15ToSmall, -SQ1_GAP);
      poly = clipPolyhedron(poly, vScale(ray75ToSmall, -1), -SQ1_GAP);
      out.push(buildPieceSpec(idOffset + c, poly, 0.034, 0.005)!);
    }
    for (let e = 0; e < 8; e++) {
      const [capC, wallC] = SQ1_EDGE_COLORS[e]!;
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: hideCap ? -1 : capC };
        if (f.tag === 2) return { ...f, tag: wallC };
        return { ...f, tag: -1 };
      });
      poly = clipPolyhedron(poly, [0, 1, 0], yMax);
      poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
      poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP);
      poly = clipPolyhedron(poly, ray15ToLarge, -SQ1_GAP);
      out.push(buildPieceSpec(idOffset + 8 + e, poly, 0.032, 0.005)!);
    }
    return out;
  }

  const sq2Pieces = buildSqSlabPieces(SQ1_GAP, SQ1_S, 0, false);

  export const SQ2: PuzzleAdapter = {
    ...SQ1,
    id: 'sq2',
    pieces: sq2Pieces,
    isSolved(state) {
      for (let i = 0; i < 24; i++) if (state[i] !== SQ1_SOLVED[i]) return false;
      return true;
    },
    poses(state) {
      const out = new Array<PiecePose>(16);
      for (let k = 0; k < 12; k++) {
        const tp = state[k]!;
        if (tp < 16) out[tp] = { meshId: tp, quat: sq1PieceQuat(tp, false, k) };
        const bp = state[12 + k]!;
        if (bp < 16) out[bp] = { meshId: bp, quat: sq1PieceQuat(bp, true, k) };
      }
      return out;
    },
    animFor(state, move) {
      const anim = SQ1.animFor(state, move);
      return {
        ...anim,
        movingMeshIds: anim.movingMeshIds.filter(id => id < 16),
      };
    },
  };

  // 4-Layer Super Square-1:
  //   state[0..23]  = outer top & bottom rings
  //   state[24..47] = inner upper & lower rings
  //   state[48]     = slash parity (0 or 1)
  const sq4Pieces: PieceMeshSpec[] = [
    ...buildSqSlabPieces(SQ1_S / 2 + SQ1_GAP, SQ1_S, 0, false),
    ...buildSqSlabPieces(SQ1_GAP, SQ1_S / 2 - SQ1_GAP, 16, true),
  ];

  export const SQ4_SOLVED: State = [
    ...SQ1_SOLVED.slice(0, 24),
    ...SQ1_SOLVED.slice(0, 24),
    0,
  ];

  export function sq4CanSlash(state: State): boolean {
    return state[0]! < 16 && state[6]! < 16 && state[12]! < 16 && state[18]! < 16
      && state[24]! < 16 && state[30]! < 16 && state[36]! < 16 && state[42]! < 16;
  }

  export function sq4InnerMove(u: number, d: number): Move {
    const nu = normSq1Angle(u), nd = normSq1Angle(d);
    return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
  }

  export function sq4ApplyMove(state: State, move: Move): State {
    if (move.kind === 'slash' || move.token === '/') {
      if (!sq4CanSlash(state)) return state;
      const outer = sq1ApplyMove([...state.slice(0, 24), 0], SQ1_SLASH_MOVE);
      const inner = sq1ApplyMove([...state.slice(24, 48), 0], SQ1_SLASH_MOVE);
      return [...outer.slice(0, 24), ...inner.slice(0, 24), state[48]! ^ 1];
    }
    const u = move.u ?? 0, d = move.d ?? 0;
    if (u === 0 && d === 0) return state;
    if (move.kind === 'inner') {
      const inner = sq1ApplyMove([...state.slice(24, 48), 0], sq1UdMove(u, d));
      return [...state.slice(0, 24), ...inner.slice(0, 24), state[48]!];
    }
    const outer = sq1ApplyMove([...state.slice(0, 24), 0], sq1UdMove(u, d));
    return [...outer.slice(0, 24), ...state.slice(24, 48), state[48]!];
  }

  export const SQ4: PuzzleAdapter = {
    id: 'sq4',
    colors: SIX_COLORS,
    quickMoves: ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)', '[1,0]', '[-1,0]', '[0,1]', '[0,-1]'],
    cameraDist: 10.8,
    pieces: sq4Pieces,
    solved: () => SQ4_SOLVED.slice(),
    isSolved(state) {
      for (let i = 0; i < 48; i++) if (state[i] !== SQ4_SOLVED[i]) return false;
      return true;
    },
    applyMove: sq4ApplyMove,
    applyMoves(state, moves) {
      let s = state;
      for (const m of moves) s = sq4ApplyMove(s, m);
      return s;
    },
    canApply(state, move) {
      return (move.kind === 'slash' || move.token === '/') ? sq4CanSlash(state) : true;
    },
    invert(moves) {
      return moves.slice().reverse().map(m =>
        (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE
          : m.kind === 'inner' ? sq4InnerMove(-(m.u ?? 0), -(m.d ?? 0))
            : sq1UdMove(-(m.u ?? 0), -(m.d ?? 0)),
      );
    },
    format: moves => moves.map(m => m.token).join(' '),
    simplify(moves) {
      const out: Move[] = [];
      for (const m of moves) {
        const isSl = m.kind === 'slash' || m.token === '/';
        if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0) continue;
        const last = out[out.length - 1];
        if (last) {
          const lastSl = last.kind === 'slash' || last.token === '/';
          if (isSl && lastSl) { out.pop(); continue; }
          if (!isSl && !lastSl && last.kind === m.kind) {
            const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
            const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
            out.pop();
            if (u !== 0 || d !== 0) out.push(m.kind === 'inner' ? sq4InnerMove(u, d) : sq1UdMove(u, d));
            continue;
          }
        }
        out.push(isSl ? SQ1_SLASH_MOVE : m.kind === 'inner' ? sq4InnerMove(m.u ?? 0, m.d ?? 0) : sq1UdMove(m.u ?? 0, m.d ?? 0));
      }
      return out;
    },
    parse(input, limit = 1000) {
      let i = 0;
      const text = input.trim();
      const out: Move[] = [];
      const fail = (at: number): ParseResult => {
        const m = /^\S+/.exec(text.slice(at));
        return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
      };
      while (i < text.length) {
        while (i < text.length && /\s/.test(text[i]!)) i++;
        if (i >= text.length) break;
        if (out.length >= limit) return fail(i);
        const ch = text[i]!;
        if (ch === '/') { out.push(SQ1_SLASH_MOVE); i++; continue; }
        if (ch === '(' || ch === '[') {
          const re = ch === '(' ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/ : /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/;
          const m = re.exec(text.slice(i));
          if (!m) return fail(i);
          const u = Number(m[1]), d = Number(m[2]);
          if (Math.abs(u) > 99 || Math.abs(d) > 99) return fail(i);
          const mv = ch === '[' ? sq4InnerMove(u, d) : sq1UdMove(u, d);
          if (mv.u !== 0 || mv.d !== 0) out.push(mv);
          i += m[0].length;
          continue;
        }
        return fail(i);
      }
      return { ok: true, moves: out };
    },
    scramble(rand = Math.random) {
      let s: State = SQ4_SOLVED;
      const raw: Move[] = [];
      const pickLayer = (half: readonly number[]) => {
        const opts: [number, number][] = [];
        for (let u = -5; u <= 6; u++) {
          for (let d = -5; d <= 6; d++) {
            const test = sq1ApplyMove([...half, 0], sq1UdMove(u, d));
            if (sq1CanSlash(test)) opts.push([u, d]);
          }
        }
        return opts[Math.floor(rand() * opts.length)]!;
      };
      for (let step = 0; step < 12; step++) {
        const [ou, od] = pickLayer(s.slice(0, 24));
        if (ou || od) { const mv = sq1UdMove(ou, od); raw.push(mv); s = sq4ApplyMove(s, mv); }
        const [iu, id] = pickLayer(s.slice(24, 48));
        if (iu || id) { const mv = sq4InnerMove(iu, id); raw.push(mv); s = sq4ApplyMove(s, mv); }
        raw.push(SQ1_SLASH_MOVE);
        s = sq4ApplyMove(s, SQ1_SLASH_MOVE);
      }
      return this.simplify(raw);
    },
    poses(state) {
      const out = new Array<PiecePose>(32);
      for (let k = 0; k < 12; k++) {
        const otp = state[k]!; if (otp < 16) out[otp] = { meshId: otp, quat: sq1PieceQuat(otp, false, k) };
        const obp = state[12 + k]!; if (obp < 16) out[obp] = { meshId: obp, quat: sq1PieceQuat(obp, true, k) };
        const itp = state[24 + k]!; if (itp < 16) out[16 + itp] = { meshId: 16 + itp, quat: sq1PieceQuat(itp, false, k) };
        const ibp = state[36 + k]!; if (ibp < 16) out[16 + ibp] = { meshId: 16 + ibp, quat: sq1PieceQuat(ibp, true, k) };
      }
      return out;
    },
    animFor(state, move) {
      if (move.kind === 'slash' || move.token === '/') {
        if (!sq4CanSlash(state)) return { axis: SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
        const moving: number[] = [];
        for (let k = 0; k < 6; k++) {
          if (state[k]! < 16) moving.push(state[k]!);
          if (state[12 + k]! < 16) moving.push(state[12 + k]!);
          if (state[24 + k]! < 16) moving.push(16 + state[24 + k]!);
          if (state[36 + k]! < 16) moving.push(16 + state[36 + k]!);
        }
        return { axis: SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
      }
      const isInner = move.kind === 'inner';
      const off = isInner ? 24 : 0, idOff = isInner ? 16 : 0;
      const u = move.u ?? 0, d = move.d ?? 0;
      const topIds: number[] = [], botIds: number[] = [];
      for (let k = 0; k < 12; k++) {
        if (u !== 0 && state[off + k]! < 16) topIds.push(idOff + state[off + k]!);
        if (d !== 0 && state[off + 12 + k]! < 16) botIds.push(idOff + state[off + 12 + k]!);
      }
      if (u !== 0 && d !== 0) {
        return {
          axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds,
          extra: { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds },
        };
      }
      if (u !== 0) return { axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds };
      if (d !== 0) return { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds };
      return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
    },
    swipeCandidates(state, meshId) {
      const list: { move: Move; axis: Vec3; angle: number }[] = [];
      const isInner = meshId >= 16;
      const pid = isInner ? meshId - 16 : meshId;
      const off = isInner ? 24 : 0;
      const mk = isInner ? sq4InnerMove : sq1UdMove;
      let inTop = -1, inBot = -1;
      for (let k = 0; k < 12; k++) {
        if (state[off + k] === pid) inTop = k;
        if (state[off + 12 + k] === pid) inBot = k;
      }
      if (inTop >= 0) {
        list.push({ move: mk(1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
        list.push({ move: mk(-1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
        if (inTop < 6 && sq4CanSlash(state)) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
        }
      } else if (inBot >= 0) {
        list.push({ move: mk(0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
        list.push({ move: mk(0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
        if (inBot < 6 && sq4CanSlash(state)) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
        }
      }
      return list;
    },
    serialize: s => s.join(','),
    deserialize(raw) {
      const p = raw.split(',').map(Number);
      if (p.length !== 49 || (p[48] !== 0 && p[48] !== 1)) return null;
      if (!SQ1.deserialize([...p.slice(0, 24), 0].join(','))) return null;
      if (!SQ1.deserialize([...p.slice(24, 48), 0].join(','))) return null;
      return p;
    },
  };

  // ---- 6. Mirror Cube (镜面魔方 — Asymmetric 3x3 Shape Mod) -----------------

  const MIRROR_COLORS = ['#e6edf5', '#d9e3ee', '#cfdbe8', '#ecf2f8', '#c6d3e3', '#dee7f1'];
  const MIRROR_GAP = 0.016;
  // Middle layer strictly centered on (0,0,0) so 90° turns align core cleanly with zero overlap.
  const MIRROR_BOUNDS = [
    [-0.90, -0.39, 0.39, 1.38], // X: L=0.51, M=0.78, R=0.99
    [-1.04, -0.42, 0.42, 1.24], // Y: D=0.62, E=0.84, U=0.82
    [-1.14, -0.45, 0.45, 1.12], // Z: B=0.69, S=0.90, F=0.67
  ] as const;

  export const MIRROR_SLOTS: MorphCubieSlot[] = [];

  const mirrorPieces: PieceMeshSpec[] = (() => {
    const out: PieceMeshSpec[] = [];
    for (const ix of [-1, 0, 1] as const) {
      for (const iy of [-1, 0, 1] as const) {
        for (const iz of [-1, 0, 1] as const) {
          if (ix === 0 && iy === 0 && iz === 0) continue;
          const x0 = MIRROR_BOUNDS[0][ix + 1]! + MIRROR_GAP, x1 = MIRROR_BOUNDS[0][ix + 2]! - MIRROR_GAP;
          const y0 = MIRROR_BOUNDS[1][iy + 1]! + MIRROR_GAP, y1 = MIRROR_BOUNDS[1][iy + 2]! - MIRROR_GAP;
          const z0 = MIRROR_BOUNDS[2][iz + 1]! + MIRROR_GAP, z1 = MIRROR_BOUNDS[2][iz + 2]! - MIRROR_GAP;
          const faces: PolyFace[] = [
            { normal: [0, 1, 0],  tag: iy === 1 ? 0 : -1,  verts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
            { normal: [1, 0, 0],  tag: ix === 1 ? 1 : -1,  verts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
            { normal: [0, 0, 1],  tag: iz === 1 ? 2 : -1,  verts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
            { normal: [0, -1, 0], tag: iy === -1 ? 3 : -1, verts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
            { normal: [-1, 0, 0], tag: ix === -1 ? 4 : -1, verts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
            { normal: [0, 0, -1], tag: iz === -1 ? 5 : -1, verts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
          ];
          const spec = buildPieceSpec(out.length, faces, 0.036, 0.005)!;
          MIRROR_SLOTS.push({ meshId: out.length, ix, iy, iz });
          out.push(spec);
        }
      }
    }
    return out;
  })();

  const mirrorTurnDefs: PolyTurnDef[] = (() => {
    const specs: readonly { base: string; axis: Vec3; cwSign: number; selects: (c: Vec3) => boolean }[] = [
      { base: 'R', axis: [1, 0, 0],  cwSign: -1, selects: c => c[0] > 0.39 },
      { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < -0.39 },
      { base: 'U', axis: [0, 1, 0],  cwSign: -1, selects: c => c[1] > 0.42 },
      { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < -0.42 },
      { base: 'F', axis: [0, 0, 1],  cwSign: -1, selects: c => c[2] > 0.45 },
      { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < -0.45 },
      { base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => Math.abs(c[0]) <= 0.39 },
      { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => Math.abs(c[1]) <= 0.42 },
      { base: 'S', axis: [0, 0, 1],  cwSign: -1, selects: c => Math.abs(c[2]) <= 0.45 },
      { base: 'x', axis: [1, 0, 0],  cwSign: -1, selects: () => true },
      { base: 'y', axis: [0, 1, 0],  cwSign: -1, selects: () => true },
      { base: 'z', axis: [0, 0, 1],  cwSign: -1, selects: () => true },
    ];
    const defs: PolyTurnDef[] = [];
    for (const sp of specs) {
      for (const turns of [1, 2, 3] as const) {
        const signedQ = turns === 3 ? -1 : turns;
        const angle = sp.cwSign * signedQ * (Math.PI / 2);
        const rotIdx = CUBE_GROUP.find(qFromAxisAngle(sp.axis, angle));
        const suffix = turns === 2 ? '2' : turns === 3 ? "'" : '';
        defs.push({ token: sp.base + suffix, base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects });
      }
    }
    return defs;
  })();

  export const MIRROR: PuzzleAdapter = (() => {
    const base = makePolyAdapter({
      id: 'mirror',
      colors: MIRROR_COLORS,
      cameraDist: 11.4,
      faceCount: 6,
      group: CUBE_GROUP,
      pieces: mirrorPieces,
      turnDefs: mirrorTurnDefs,
      quickMoves: ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'"],
      orderMod: 4,
      scrambleMoves: ['R', 'L', 'U', 'D', 'F', 'B'],
      scrambleLen: 22,
    });
    return {
      ...base,
      // Mirror Cube is solved when all corners & edges share one global rotation G
      // and every rectangular center is aligned (0° or 180° around its own face normal).
      isSolved(state) {
        const g = state[0]!; // (-1,-1,-1) corner sets the global cube frame
        const gInv = CUBE_GROUP.inv[g]!;
        for (let i = 0; i < MIRROR_SLOTS.length; i++) {
          const rel = CUBE_GROUP.mul[gInv]![state[i]!]!;
          const sl = MIRROR_SLOTS[i]!;
          const isCenter = Math.abs(sl.ix) + Math.abs(sl.iy) + Math.abs(sl.iz) === 1;
          if (!isCenter) {
            if (rel !== 0) return false;
          } else {
            // Center must remain on its own axis and not be rotated by 90°/270°
            const q = CUBE_GROUP.quats[rel]!;
            const axis: Vec3 = [sl.ix, sl.iy, sl.iz];
            const ortho: Vec3 = sl.ix ? [0, 1, 0] : [1, 0, 0];
            if (vDot(qRot(q, axis), axis) < 0.99) return false;
            if (Math.abs(vDot(qRot(q, ortho), ortho)) < 0.99) return false;
          }
        }
        return true;
      },
      swipeCandidates(state, meshId) {
        return base.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base!));
      },
    };
  })();

  // ---- 7. Megaminx (五魔方 — 12-Face Regular Dodecahedron) -----------------

  const MEGA_COLORS = [
    '#f8fafc', // 0 U: White
    '#08bc76', // 1 F: Green
    '#ef3344', // 2 R: Red
    '#1874ee', // 3 E: Blue
    '#ffdb19', // 4 C: Yellow
    '#a855f7', // 5 L: Purple
    '#64748b', // 6 D: Grey
    '#ec4899', // 7 b: Pink
    '#f97316', // 8 l: Orange
    '#38bdf8', // 9 r: Sky Blue
    '#bef264', // 10 e: Lime
    '#fbbf24', // 11 c: Cream/Amber
  ];
  const MEGA_COS = 1 / Math.sqrt(5), MEGA_SIN = 2 / Math.sqrt(5);
  export const MEGA_NORMALS: readonly Vec3[] = (() => {
    const out: Vec3[] = [[0, 1, 0]];
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5;
      out.push([MEGA_SIN * Math.sin(a), MEGA_COS, MEGA_SIN * Math.cos(a)]);
    }
    out.push([0, -1, 0]);
    for (let k = 0; k < 5; k++) {
      const a = ((k + 2.5) * 2 * Math.PI) / 5;
      out.push([MEGA_SIN * Math.sin(a), -MEGA_COS, MEGA_SIN * Math.cos(a)]);
    }
    return out;
  })();

  export const ICOSA_GROUP = buildRotGroup([
    qFromAxisAngle(MEGA_NORMALS[0]!, -2 * Math.PI / 5),
    qFromAxisAngle(MEGA_NORMALS[1]!, -2 * Math.PI / 5),
  ]);

  const MEGA_R = 1.24;
  const MEGA_CUT = 0.675 * MEGA_R;
  const MEGA_GAP = 0.013;

  const megaPieces: PieceMeshSpec[] = (() => {
    let dodeca: PolyFace[] = makeCubeSolid(3.0).map(f => ({ ...f, tag: -1 }));
    for (let i = 0; i < 12; i++) {
      dodeca = clipPolyhedron(dodeca, MEGA_NORMALS[i]!, MEGA_R).map(f =>
        f.tag === -1 && vDot(f.normal, MEGA_NORMALS[i]!) > 0.999 ? { ...f, tag: i } : f,
      );
    }
    const adj = Array.from({ length: 12 }, (_, i) =>
      Array.from({ length: 12 }, (__, j) => j).filter(j => j !== i && vDot(MEGA_NORMALS[i]!, MEGA_NORMALS[j]!) > 0.4),
    );
    const out: PieceMeshSpec[] = [];
    const buildFromActive = (active: readonly number[]) => {
      const activeSet = new Set(active);
      let poly: PolyFace[] = dodeca;
      for (const i of active) {
        poly = clipPolyhedron(poly, vScale(MEGA_NORMALS[i]!, -1), -(MEGA_CUT + MEGA_GAP));
        if (!poly.length) return;
      }
      // Clip away neighboring layers not in active
      const neigh = new Set<number>();
      for (const i of active) for (const j of adj[i]!) if (!activeSet.has(j)) neigh.add(j);
      for (const j of neigh) {
        poly = clipPolyhedron(poly, MEGA_NORMALS[j]!, MEGA_CUT - MEGA_GAP);
        if (!poly.length) return;
      }
      const spec = buildPieceSpec(out.length, poly, 0.032, 0.005);
      if (spec && spec.stickers.length > 0) out.push(spec);
    };
    // 12 centers
    for (let i = 0; i < 12; i++) buildFromActive([i]);
    // 30 edges
    for (let i = 0; i < 12; i++) {
      for (const j of adj[i]!) if (j > i) buildFromActive([i, j]);
    }
    // 20 corners
    for (let i = 0; i < 12; i++) {
      for (const j of adj[i]!) {
        if (j <= i) continue;
        for (const k of adj[j]!) {
          if (k > j && adj[i]!.includes(k)) buildFromActive([i, j, k]);
        }
      }
    }
    return out;
  })();

  const MEGA_BASES = ['U', 'F', 'R', 'E', 'C', 'L', 'D', 'b', 'l', 'r', 'e', 'c'] as const;
  const megaTurnDefs: PolyTurnDef[] = (() => {
    const defs: PolyTurnDef[] = [];
    for (let i = 0; i < 12; i++) {
      const base = MEGA_BASES[i]!, axis = MEGA_NORMALS[i]!;
      for (const turns of [1, 2, 3, 4] as const) {
        const signed = turns > 2 ? turns - 5 : turns;
        const angle = -signed * (2 * Math.PI / 5);
        const rotIdx = ICOSA_GROUP.find(qFromAxisAngle(axis, angle));
        const suffix = turns === 1 ? '' : turns === 2 ? '2' : turns === 3 ? "2'" : "'";
        defs.push({
          token: base + suffix,
          base, turns, axis, angle, rotIdx,
          selects: c => vDot(axis, c) > MEGA_CUT,
        });
      }
    }
    return defs;
  })();

  export const MEGAMINX: PuzzleAdapter = (() => {
    const base = makePolyAdapter({
      id: 'megaminx',
      colors: MEGA_COLORS,
      cameraDist: 10.6,
      faceCount: 12,
      group: ICOSA_GROUP,
      pieces: megaPieces,
      turnDefs: megaTurnDefs,
      quickMoves: ['U', 'F', 'R', 'L', 'E', 'C', "U'", "F'", "R'", "L'", "E'", "C'"],
      orderMod: 5,
      scrambleMoves: [...MEGA_BASES],
      scrambleLen: 24,
    });
    // Override format/invert/parse suffix handling cleanly for order-5 (1='', 2='2', 3="2'", 4="'")
    const mk = (b: string, t: number): Move => {
      const q = ((t % 5) + 5) % 5;
      const suf = q === 1 ? '' : q === 2 ? '2' : q === 3 ? "2'" : "'";
      return { token: b + suf, base: b, turns: q };
    };
    return {
      ...base,
      invert: moves => moves.slice().reverse().map(m => mk(m.base!, 5 - (m.turns ?? 1))),
      simplify(moves) {
        const out: Move[] = [];
        for (const m of moves) {
          const last = out[out.length - 1];
          if (last && last.base === m.base) {
            const q = ((last.turns ?? 1) + (m.turns ?? 1)) % 5;
            out.pop();
            if (q > 0) out.push(mk(m.base!, q));
          } else out.push(mk(m.base!, m.turns ?? 1));
        }
        return out;
      },
      scramble(rand = Math.random) {
        const out: Move[] = [];
        let prev = '';
        for (let i = 0; i < 24; i++) {
          const choices = MEGA_BASES.filter(b => b !== prev);
          const b = choices[Math.floor(rand() * choices.length)]!;
          prev = b;
          out.push(mk(b, 1 + Math.floor(rand() * 4)));
        }
        return out;
      },
    };
  })();

  // ---- 8. Gear Cube Series (齿轮魔方：正方 / 圆柱 / 球) --------------------

  // State layout (38 ints):
  //   state[0..25]  = CUBE_GROUP rotation index (0..23) of each of the 26 cubies
  //   state[26..37] = local gear-tooth spin (0..5, multiples of 60°) of the 12 edges
  const GEAR_S = 1.08;
  const GEAR_SPLIT = 0.36;
  const GEAR_GAP = 0.018;
  export const GEAR_SCRAMBLE_LENGTH = 12;

  export const GEAR_SLOTS: MorphCubieSlot[] = [];
  export const GEAR_EDGE_INDICES: number[] = [];

  const gearPieces: PieceMeshSpec[] = (() => {
    const out: PieceMeshSpec[] = [];
    const bounds = [-GEAR_S, -GEAR_SPLIT, GEAR_SPLIT, GEAR_S];
    for (const ix of [-1, 0, 1] as const) {
      for (const iy of [-1, 0, 1] as const) {
        for (const iz of [-1, 0, 1] as const) {
          if (ix === 0 && iy === 0 && iz === 0) continue;
          const x0 = bounds[ix + 1]! + GEAR_GAP, x1 = bounds[ix + 2]! - GEAR_GAP;
          const y0 = bounds[iy + 1]! + GEAR_GAP, y1 = bounds[iy + 2]! - GEAR_GAP;
          const z0 = bounds[iz + 1]! + GEAR_GAP, z1 = bounds[iz + 2]! - GEAR_GAP;
          let faces: PolyFace[] = [
            { normal: [0, 1, 0],  tag: iy === 1 ? 0 : -1,  verts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
            { normal: [1, 0, 0],  tag: ix === 1 ? 1 : -1,  verts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
            { normal: [0, 0, 1],  tag: iz === 1 ? 2 : -1,  verts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
            { normal: [0, -1, 0], tag: iy === -1 ? 3 : -1, verts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
            { normal: [-1, 0, 0], tag: ix === -1 ? 4 : -1, verts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
            { normal: [0, 0, -1], tag: iz === -1 ? 5 : -1, verts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
          ];
          const isEdge = Math.abs(ix) + Math.abs(iy) + Math.abs(iz) === 2;
          if (isEdge) {
            // Recessed gear wheel core along the shaft axis; twisty-view adds 6 protruding 3D gear teeth!
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
            const chamfer = 0.30;
            const dirs: Vec3[] = ix === 0
              ? [[0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1]]
              : iy === 0
                ? [[1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]]
                : [[1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0]];
            for (const d of dirs) {
              const u = vNorm(d);
              const limit = vDot(u, [cx, cy, cz]) + chamfer;
              faces = clipPolyhedron(faces, u, limit);
            }
            GEAR_EDGE_INDICES.push(out.length);
          }
          const spec = buildPieceSpec(out.length, faces, isEdge ? 0.044 : 0.048, 0.005)!;
          GEAR_SLOTS.push({ meshId: out.length, ix, iy, iz });
          out.push(spec);
        }
      }
    }
    return out;
  })();

  const GEAR_EDGE_SLOT_OF = new Map<number, number>(GEAR_EDGE_INDICES.map((m, i) => [m, i]));
  const GEAR_AXES: readonly { base: string; axis: Vec3; coord: 0 | 1 | 2 }[] = [
    { base: 'R', axis: [1, 0, 0], coord: 0 },
    { base: 'U', axis: [0, 1, 0], coord: 1 },
    { base: 'F', axis: [0, 0, 1], coord: 2 },
  ];

  function gearApply(state: State, move: Move): State {
    const def = GEAR_AXES.find(a => a.base === move.base);
    if (!def) return state;
    const dir = move.turns === 2 ? -1 : 1; // 1 = CW (+180° face, +90° middle, +60° gear spin), 2 (') = inverse
    const rot180 = CUBE_GROUP.find(qFromAxisAngle(def.axis, Math.PI));
    const rot90 = CUBE_GROUP.find(qFromAxisAngle(def.axis, -dir * Math.PI / 2));
    const next = state.slice();
    for (let i = 0; i < 26; i++) {
      const r = state[i]!;
      const c = qRot(CUBE_GROUP.quats[r]!, gearPieces[i]!.homeCenter);
      const val = c[def.coord]!;
      if (val > GEAR_SPLIT) {
        next[i] = CUBE_GROUP.mul[rot180]![r]!;
      } else if (Math.abs(val) <= GEAR_SPLIT) {
        next[i] = CUBE_GROUP.mul[rot90]![r]!;
        const eIdx = GEAR_EDGE_SLOT_OF.get(i);
        if (eIdx !== undefined) {
          next[26 + eIdx] = (state[26 + eIdx]! + (dir === 1 ? 1 : 5)) % 6;
        }
      }
    }
    return next;
  }

  function makeGearAdapter(id: 'gear' | 'gearcyl' | 'gearball'): PuzzleAdapter {
    const mk = (b: string, t: number): Move => ({ token: b + (t === 2 ? "'" : ''), base: b, turns: t });
    return {
      id,
      colors: SIX_COLORS,
      quickMoves: ['R', 'U', 'F', "R'", "U'", "F'"],
      cameraDist: 10.6,
      pieces: gearPieces,
      solved: () => new Array<number>(38).fill(0),
      isSolved(state) {
        // All 12 geared edges must have spin === 0 (or 3 = 180°? No, 180° swaps the 2 edge colors!)
        for (let e = 0; e < 12; e++) if (state[26 + e] !== 0) return false;
        return polyhedralSolved(gearPieces, CUBE_GROUP, state.slice(0, 26), 6);
      },
      applyMove: gearApply,
      applyMoves(state, moves) {
        let s = state;
        for (const m of moves) s = gearApply(s, m);
        return s;
      },
      canApply: () => true,
      invert: moves => moves.slice().reverse().map(m => mk(m.base!, m.turns === 2 ? 1 : 2)),
      format: moves => moves.map(m => m.token).join(' '),
      simplify(moves) {
        const out: Move[] = [];
        for (const m of moves) {
          const last = out[out.length - 1];
          if (last && last.base === m.base && last.turns !== m.turns) out.pop();
          else out.push(mk(m.base!, m.turns ?? 1));
        }
        return out;
      },
      parse(input, limit = 1000) {
        const text = input.replace(/[’′‘`´]/g, "'").trim();
        let i = 0;
        const out: Move[] = [];
        const fail = (at: number): ParseResult => {
          const m = /^\S+/.exec(text.slice(at));
          return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
        };
        while (i < text.length) {
          while (i < text.length && /[\s,;]/.test(text[i]!)) i++;
          if (i >= text.length) break;
          const start = i, ch = text[i]!;
          if (!'RUF'.includes(ch)) return fail(start);
          i++;
          let digits = '';
          while (i < text.length && /\d/.test(text[i]!)) digits += text[i++];
          let prime = false;
          while (text[i] === "'") { prime = !prime; i++; }
          const count = digits ? Number(digits) : 1;
          if (count > 24 || out.length + count > limit) return fail(start);
          for (let k = 0; k < count; k++) out.push(mk(ch, prime ? 2 : 1));
        }
        return { ok: true, moves: out };
      },
      scramble(rand = Math.random) {
        const out: Move[] = [];
        let prev = '';
        for (let i = 0; i < GEAR_SCRAMBLE_LENGTH; i++) {
          const choices = ['R', 'U', 'F'].filter(b => b !== prev);
          const b = choices[Math.floor(rand() * choices.length)]!;
          prev = b;
          out.push(mk(b, rand() < 0.5 ? 1 : 2));
        }
        return out;
      },
      poses(state) {
        return gearPieces.map((_, i) => {
          const orbitQ = CUBE_GROUP.quats[state[i]!]!;
          const eIdx = GEAR_EDGE_SLOT_OF.get(i);
          if (eIdx === undefined || state[26 + eIdx] === 0) return { meshId: i, quat: orbitQ };
          const sl = GEAR_SLOTS[i]!;
          const shaft: Vec3 = sl.ix === 0 ? [1, 0, 0] : sl.iy === 0 ? [0, 1, 0] : [0, 0, 1];
          const spinQ = qFromAxisAngle(shaft, -state[26 + eIdx]! * (Math.PI / 3));
          return { meshId: i, quat: orbitQ, spin: spinQ };
        });
      },
      animFor(state, move) {
        const def = GEAR_AXES.find(a => a.base === move.base);
        if (!def) return { axis: [1, 0, 0], angle: 0, movingMeshIds: [] };
        const dir = move.turns === 2 ? -1 : 1;
        const outerIds: number[] = [], midIds: number[] = [];
        for (let i = 0; i < 26; i++) {
          const c = qRot(CUBE_GROUP.quats[state[i]!]!, gearPieces[i]!.homeCenter);
          if (c[def.coord]! > GEAR_SPLIT) outerIds.push(i);
          else if (Math.abs(c[def.coord]!) <= GEAR_SPLIT) midIds.push(i);
        }
        return {
          axis: def.axis,
          angle: -dir * Math.PI,
          movingMeshIds: outerIds,
          extra: { axis: def.axis, angle: -dir * (Math.PI / 2), movingMeshIds: midIds },
        };
      },
      swipeCandidates(state, meshId) {
        const c = qRot(CUBE_GROUP.quats[state[meshId]!]!, gearPieces[meshId]!.homeCenter);
        const list: { move: Move; axis: Vec3; angle: number }[] = [];
        for (const def of GEAR_AXES) {
          if (c[def.coord]! > -GEAR_SPLIT) {
            list.push({ move: mk(def.base, 1), axis: def.axis, angle: -Math.PI });
            list.push({ move: mk(def.base, 2), axis: def.axis, angle: Math.PI });
          }
        }
        return list;
      },
      serialize: s => s.join(','),
      deserialize(raw) {
        const p = raw.split(',').map(Number);
        if (p.length !== 38) return null;
        for (let i = 0; i < 26; i++) if (!Number.isInteger(p[i]) || p[i]! < 0 || p[i]! >= 24) return null;
        for (let i = 26; i < 38; i++) if (!Number.isInteger(p[i]) || p[i]! < 0 || p[i]! >= 6) return null;
        return p;
      },
    };
  }

  export const GEAR = makeGearAdapter('gear');
  export const GEARCYL = makeGearAdapter('gearcyl');
  export const GEARBALL = makeGearAdapter('gearball');

  // ---- 9. N-Order Pyraminx (2..5) & 2D Triforce Net Projection ------------

  export const PYRA_NET_FACES: readonly {
    readonly id: string;
    readonly color: number;
    readonly normal: Vec3;
    readonly verts: readonly [Vec3, Vec3, Vec3]; // [apex, left, right]
  }[] = [
    { id: 'F', color: 0, normal: vScale(PYRA_VERTS[3]!, -1), verts: [PYRA_VERTS[0]!, PYRA_VERTS[1]!, PYRA_VERTS[2]!] },
    { id: 'R', color: 2, normal: vScale(PYRA_VERTS[1]!, -1), verts: [PYRA_VERTS[0]!, PYRA_VERTS[2]!, PYRA_VERTS[3]!] },
    { id: 'L', color: 1, normal: vScale(PYRA_VERTS[2]!, -1), verts: [PYRA_VERTS[0]!, PYRA_VERTS[3]!, PYRA_VERTS[1]!] },
    { id: 'D', color: 3, normal: vScale(PYRA_VERTS[0]!, -1), verts: [PYRA_VERTS[3]!, PYRA_VERTS[1]!, PYRA_VERTS[2]!] },
  ];

  function makePyraAdapter(order: 2 | 3 | 4 | 5): PuzzleAdapter {
    if (order === 3) return PYRAMINX;
    const id = ('pyra' + order) as PuzzleId;
    const scaledVerts = PYRA_VERTS.map(v => vScale(v, PYRA_S)) as unknown as [Vec3, Vec3, Vec3, Vec3];
    const tagMap = [3, 2, 1, 0];
    const base = makeTetraSolid(scaledVerts).map(f => ({ ...f, tag: tagMap[f.tag]! }));
    const cuts = Array.from({ length: order - 1 }, (_, k) => -PYRA_S / 3 + ((k + 1) * 4 * PYRA_S) / (3 * order));
    const gap = order >= 5 ? 0.012 : 0.015;
    const inset = order >= 5 ? 0.026 : order === 4 ? 0.032 : 0.046;
    const pieces: PieceMeshSpec[] = [];

    if (order === 2) {
      const cut = PYRA_S / 3;
      // 4 corner tips (3 stickers each)
      for (let i = 0; i < 4; i++) {
        const poly = clipPolyhedron(base, vScale(PYRA_VERTS[i]!, -1), -(cut + gap));
        const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
        if (spec && spec.stickers.length > 0) pieces.push(spec);
      }
      // 4 face centers (1 sticker each): Voronoi cells of the central octahedron
      let oct: PolyFace[] = base;
      for (let i = 0; i < 4; i++) oct = clipPolyhedron(oct, PYRA_VERTS[i]!, cut - gap);
      for (let j = 0; j < 4; j++) {
        let poly: PolyFace[] = oct;
        for (let k = 0; k < 4; k++) {
          if (k === j) continue;
          poly = clipPolyhedron(poly, vNorm(vSub(PYRA_VERTS[j]!, PYRA_VERTS[k]!)), -gap);
        }
        const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
        if (spec && spec.stickers.length > 0) pieces.push(spec);
      }
    } else {
      function genLevels(a: number, cur: number[]) {
        if (a === 4) {
          let poly: PolyFace[] = base;
          for (let i = 0; i < 4 && poly.length; i++) {
            const lv = cur[i]!, ax = PYRA_VERTS[i]!;
            if (lv < order - 1) poly = clipPolyhedron(poly, ax, cuts[lv]! - gap);
            if (lv > 0 && poly.length) poly = clipPolyhedron(poly, vScale(ax, -1), -(cuts[lv - 1]! + gap));
          }
          const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
          if (spec && spec.stickers.length > 0) pieces.push(spec);
          return;
        }
        for (let lv = 0; lv < order; lv++) {
          cur.push(lv);
          genLevels(a + 1, cur);
          cur.pop();
        }
      }
      genLevels(0, []);
    }

    const names = ['U', 'L', 'R', 'B'] as const;
    const tips = ['u', 'l', 'r', 'b'] as const;
    const defs: PolyTurnDef[] = [];
    const add = (baseName: string, axis: Vec3, cut: number) => {
      for (const turns of [1, 2] as const) {
        const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
        const rotIdx = TET_GROUP.find(qFromAxisAngle(axis, angle));
        defs.push({
          token: baseName + (turns === 2 ? "'" : ''),
          base: baseName, turns, axis, angle, rotIdx,
          selects: c => vDot(axis, c) > cut,
        });
      }
    };
    for (let i = 0; i < 4; i++) {
      if (order === 2) {
        add(names[i]!, PYRA_VERTS[i]!, 0);
      } else {
        add(tips[i]!, PYRA_VERTS[i]!, cuts[order - 2]!);
        add(names[i]!, PYRA_VERTS[i]!, cuts[order - 3]!);
        if (order >= 4) add(['w', 'x', 'y', 'z'][i]!, PYRA_VERTS[i]!, cuts[order - 4]!);
        if (order >= 5) add(['W', 'X', 'Y', 'Z'][i]!, PYRA_VERTS[i]!, cuts[order - 5]!);
      }
    }
    // Better human-readable tokens for wide layers on 4/5-order Pyraminx:
    // Use single-char internal bases for makePolyAdapter, or clean multi-char tokens:
    // Let's map U/L/R/B (depth 2), u/l/r/b (tip), and for order>=4 use a/c/d/e (3-layer) -> actually keep clean!
    const quick = order === 2
      ? ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'"]
      : order === 4
        ? ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', 'w', 'x', 'y', 'z']
        : ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', 'w', 'x', 'y', 'z'];
    const scrBases = order === 2
      ? ['U', 'L', 'R', 'B']
      : order === 4
        ? ['U', 'L', 'R', 'B', 'w', 'x', 'y', 'z']
        : ['U', 'L', 'R', 'B', 'w', 'x', 'y', 'z', 'W', 'X', 'Y', 'Z'];
    const adapter = makePolyAdapter({
      id,
      colors: PYRA_COLORS,
      cameraDist: 9.8,
      faceCount: 4,
      group: TET_GROUP,
      pieces,
      turnDefs: defs,
      quickMoves: quick,
      orderMod: 3,
      scrambleMoves: scrBases,
      scrambleLen: order === 2 ? 6 : order * 5,
      ...(order >= 4 ? {
        extraScrambles: (rand: () => number) => {
          const out: string[] = [];
          for (const tip of tips) {
            const r = Math.floor(rand() * 3);
            if (r === 1) out.push(tip);
            else if (r === 2) out.push(tip + "'");
          }
          return out;
        },
      } : {}),
    });
    return {
      ...adapter,
      swipeCandidates(state, meshId) {
        const all = adapter.swipeCandidates(state, meshId);
        // Prefer the shallowest layer containing this piece (tip > 2-layer > 3-layer > 4-layer)
        const orderPrio = ['ulrb', 'ULRB', 'wxyz', 'WXYZ'];
        for (const grp of orderPrio) {
          const sub = all.filter(c => grp.includes(c.move.base!));
          if (sub.length) return sub;
        }
        return all;
      },
    };
  }

  /** Computes the 4*N² barycentric 3D centroids for the unfolded Pyraminx net. */
  export function pyraNetCenters(order: number): { face: number; pos: Vec3; normal: Vec3 }[] {
    const out: { face: number; pos: Vec3; normal: Vec3 }[] = [];
    for (let f = 0; f < 4; f++) {
      const { verts: [A, B, C], normal } = PYRA_NET_FACES[f]!;
      for (let row = 0; row < order; row++) {
        for (let col = 0; col < 2 * row + 1; col++) {
          const k = Math.floor(col / 2);
          const up = col % 2 === 0;
          const wA = (order - row - (up ? 2 / 3 : 1 / 3)) / order;
          const wB = (row - k + (up ? 1 / 3 : -1 / 3)) / order;
          const wC = (k + (up ? 1 / 3 : 2 / 3)) / order;
          const pos = vScale(vAdd(vAdd(vScale(A, wA), vScale(B, wB)), vScale(C, wC)), PYRA_S);
          out.push({ face: f, pos, normal });
        }
      }
    }
    return out;
  }

  /** Projects a 3D Pyraminx state (order 2..5) onto its 4*N² unfolded 2D net colors. */
  export function pyraNetColors(order: 2 | 3 | 4 | 5, state: State): number[] {
    const p = getPuzzle(order === 3 ? 'pyraminx' : ('pyra' + order) as PuzzleId);
    const slots = pyraNetCenters(order);
    const worldStickers: { pos: Vec3; normal: Vec3; color: number }[] = [];
    for (let i = 0; i < p.pieces.length; i++) {
      const q = TET_GROUP.quats[state[i]!]!;
      for (const st of p.pieces[i]!.stickers) {
        worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
      }
    }
    return slots.map(sl => {
      let bestDist = Infinity, color = sl.face;
      for (const ws of worldStickers) {
        if (vDot(ws.normal, sl.normal) < 0.95) continue;
        const d = vLen(vSub(ws.pos, sl.pos));
        if (d < bestDist) { bestDist = d; color = ws.color; }
      }
      return color;
    });
  }

  export type PyraPaintError = 'unpainted' | 'count' | 'piece' | 'duplicate' | 'flip' | 'parity' | 'twist';

  /** Reconstructs & validates a 3D Pyraminx state from painted 4*N² net colors (order 2 or 3). */
  export function pyraFromNetColors(
    order: 2 | 3,
    colors: readonly number[],
  ): { state?: State; error?: PyraPaintError } {
    const area = order * order;
    if (colors.length !== 4 * area || colors.some(c => !Number.isInteger(c) || c < 0 || c > 3)) {
      return { error: 'unpainted' };
    }
    const counts = [0, 0, 0, 0];
    for (const c of colors) counts[c]!++;
    if (counts.some(n => n !== area)) return { error: 'count' };

    const p = getPuzzle(order === 3 ? 'pyraminx' : 'pyra2');
    const slots = pyraNetCenters(order);
    // Map each home sticker of each piece to its net slot index
    const pieceSlotIdx = p.pieces.map(piece =>
      piece.stickers.map(st => {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < slots.length; k++) {
          if (vDot(st.normal, slots[k]!.normal) < 0.95) continue;
          const d = vLen(vSub(st.center, slots[k]!.pos));
          if (d < bestD) { bestD = d; best = k; }
        }
        return best;
      }),
    );

    const out = new Array<number>(p.pieces.length).fill(-1);
    const sameNormal = (a: Vec3, b: Vec3) => vDot(a, b) > 0.95;

    if (order === 2) {
      // On 2-order Pyraminx Duo, 4 tips (3 stickers) stay in place & twist; 4 centers (1 sticker) permute.
      const centerIds: number[] = [];
      for (let i = 0; i < p.pieces.length; i++) {
        const piece = p.pieces[i]!;
        if (piece.stickers.length === 1) { centerIds.push(i); continue; }
        const want = pieceSlotIdx[i]!.map(idx => ({ normal: slots[idx]!.normal, color: colors[idx]! }));
        let found = -1;
        for (let r = 0; r < TET_GROUP.quats.length; r++) {
          const q = TET_GROUP.quats[r]!;
          if (vLen(vSub(qRot(q, piece.homeCenter), piece.homeCenter)) > 0.05) continue;
          const ok = piece.stickers.every(st => {
            const wn = qRot(q, st.normal);
            return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
          });
          if (ok) { found = r; break; }
        }
        if (found < 0) return { error: 'piece' };
        out[i] = found;
      }
      // Match 4 centers (each has 1 unique color 0..3)
      const perm: number[] = [];
      for (let ci = 0; ci < centerIds.length; ci++) {
        const id = centerIds[ci]!;
        const homeColor = p.pieces[id]!.stickers[0]!.color;
        const targetIdx = centerIds.findIndex(other => colors[pieceSlotIdx[other]![0]!] === homeColor);
        if (targetIdx < 0) return { error: 'piece' };
        perm.push(targetIdx);
        const targetNormal = slots[pieceSlotIdx[centerIds[targetIdx]!]![0]!]!.normal;
        const r = TET_GROUP.quats.findIndex(q => sameNormal(qRot(q, p.pieces[id]!.stickers[0]!.normal), targetNormal));
        if (r < 0) return { error: 'piece' };
        out[id] = r;
      }
      if (new Set(perm).size !== 4) return { error: 'duplicate' };
      if (Rubik.parity(perm) !== 0) return { error: 'parity' };
      return { state: out };
    }

    // Order 3 Pyraminx: 8 fixed-slot 3-sticker pieces (4 tips + 4 axial centers) + 6 moving 2-sticker edges
    const edgeIds: number[] = [];
    for (let i = 0; i < p.pieces.length; i++) {
      const piece = p.pieces[i]!;
      if (piece.stickers.length === 2) { edgeIds.push(i); continue; }
      const want = pieceSlotIdx[i]!.map(idx => ({ normal: slots[idx]!.normal, color: colors[idx]! }));
      let found = -1;
      for (let r = 0; r < TET_GROUP.quats.length; r++) {
        const q = TET_GROUP.quats[r]!;
        if (vLen(vSub(qRot(q, piece.homeCenter), piece.homeCenter)) > 0.05) continue;
        const ok = piece.stickers.every(st => {
          const wn = qRot(q, st.normal);
          return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
        });
        if (ok) { found = r; break; }
      }
      if (found < 0) return { error: 'piece' };
      out[i] = found;
    }

    // Match the 6 moving edges: each painted edge slot holds 2 colors -> find unique home edge + rotation r
    const edgePerm = new Array<number>(6).fill(-1);
    const edgeOri = new Array<number>(6).fill(0);
    for (let slotE = 0; slotE < 6; slotE++) {
      const slotPieceId = edgeIds[slotE]!;
      const sl0 = pieceSlotIdx[slotPieceId]![0]!, sl1 = pieceSlotIdx[slotPieceId]![1]!;
      const c0 = colors[sl0]!, c1 = colors[sl1]!;
      const n0 = slots[sl0]!.normal, n1 = slots[sl1]!.normal;
      let matchedHome = -1, matchedRot = -1;
      for (let homeE = 0; homeE < 6; homeE++) {
        const hp = p.pieces[edgeIds[homeE]!]!;
        const hc0 = hp.stickers[0]!.color, hc1 = hp.stickers[1]!.color;
        if (!((hc0 === c0 && hc1 === c1) || (hc0 === c1 && hc1 === c0))) continue;
        // Find exact TET_GROUP rotation r mapping hp's two (normal, color) pairs to (n0, c0) and (n1, c1)
        const r = TET_GROUP.quats.findIndex(q => {
          const wn0 = qRot(q, hp.stickers[0]!.normal), wn1 = qRot(q, hp.stickers[1]!.normal);
          return (sameNormal(wn0, n0) && hc0 === c0 && sameNormal(wn1, n1) && hc1 === c1)
            || (sameNormal(wn0, n1) && hc0 === c1 && sameNormal(wn1, n0) && hc1 === c0);
        });
        if (r >= 0) {
          matchedHome = homeE;
          matchedRot = r;
          // Orientation parity relative to canonical home-to-slot TET_GROUP parity:
          // Notice TET_GROUP is even (A4), so checking reachability via edgeOri = 0 iff sticker[0] maps to canonical n0?
          // Better: verify exact flip parity by checking if `out` is solvable by TET_GROUP!
          edgeOri[slotE] = (hc0 === c0 ? 0 : 1);
          break;
        }
      }
      if (matchedHome < 0) return { error: 'piece' };
      edgePerm[slotE] = matchedHome;
      out[edgeIds[matchedHome]!] = matchedRot;
    }
    if (new Set(edgePerm).size !== 6) return { error: 'duplicate' };
    if (Rubik.parity(edgePerm) !== 0) return { error: 'parity' };
    // Invariant under all 4 generators U/L/R/B: sum of (smaller-home-color-face holds larger color) mod 2 === 0.
    let flipSum = 0;
    for (let slotE = 0; slotE < 6; slotE++) {
      const slotPieceId = edgeIds[slotE]!;
      const sl0 = pieceSlotIdx[slotPieceId]![0]!, sl1 = pieceSlotIdx[slotPieceId]![1]!;
      const hc0 = PYRA_NET_FACES[slots[sl0]!.face]!.color, hc1 = PYRA_NET_FACES[slots[sl1]!.face]!.color;
      const cSmallFace = hc0 < hc1 ? colors[sl0]! : colors[sl1]!;
      const cLargeFace = hc0 < hc1 ? colors[sl1]! : colors[sl0]!;
      if (cSmallFace > cLargeFace) flipSum ^= 1;
    }
    if (flipSum !== 0) return { error: 'flip' };
    return { state: out };
  }

  // ---- 10. N-Order Morphix (2..5 阶粽子魔方) -------------------------------

  const morphSlotCache = new Map<number, { meshId: number; ix: number; iy: number; iz: number }[]>();
  export function morphSlotsFor(order: number) {
    return morphSlotCache.get(order) ?? [];
  }

  function makeMorphAdapter(order: 2 | 3 | 4 | 5): PuzzleAdapter {
    if (order === 3) return MASTERMORPHIX;
    const id = ('morph' + order) as PuzzleId;
    const R = order === 2 ? 1.56 : order === 4 ? 1.72 : 1.78;
    const maxSplit = order === 2 ? 0 : order === 4 ? 0.45 : 0.49;
    const cuts = order === 2
      ? [0]
      : Array.from({ length: order - 1 }, (_, k) => -maxSplit + (k * 2 * maxSplit) / (order - 2));
    const gap = order >= 5 ? 0.011 : 0.014;
    const inset = order >= 5 ? 0.025 : order === 4 ? 0.032 : 0.048;
    const verts: [Vec3, Vec3, Vec3, Vec3] = [
      [R, R, R], [R, -R, -R], [-R, R, -R], [-R, -R, R],
    ];
    const base = makeTetraSolid(verts);
    const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const pieces: PieceMeshSpec[] = [];
    const slots: { meshId: number; ix: number; iy: number; iz: number }[] = [];

    for (let ix = 0; ix < order; ix++) {
      for (let iy = 0; iy < order; iy++) {
        for (let iz = 0; iz < order; iz++) {
          if (ix > 0 && ix < order - 1 && iy > 0 && iy < order - 1 && iz > 0 && iz < order - 1) continue;
          const coords = [ix, iy, iz];
          let poly: PolyFace[] = base;
          for (let a = 0; a < 3 && poly.length; a++) {
            const c = coords[a]!, ax = axes[a]!;
            if (c < order - 1) poly = clipPolyhedron(poly, ax, cuts[c]! - gap);
            if (c > 0 && poly.length) poly = clipPolyhedron(poly, vScale(ax, -1), -(cuts[c - 1]! + gap));
          }
          const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
          if (spec && spec.stickers.length > 0) {
            slots.push({ meshId: pieces.length, ix, iy, iz });
            pieces.push(spec);
          }
        }
      }
    }
    morphSlotCache.set(order, slots);

    const lo = cuts[0]!, hi = cuts[order - 2]!;
    const specs: { base: string; axis: Vec3; cwSign: number; selects: (c: Vec3) => boolean }[] = [
      { base: 'R', axis: [1, 0, 0],  cwSign: -1, selects: c => c[0] > hi },
      { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < lo },
      { base: 'U', axis: [0, 1, 0],  cwSign: -1, selects: c => c[1] > hi },
      { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < lo },
      { base: 'F', axis: [0, 0, 1],  cwSign: -1, selects: c => c[2] > hi },
      { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < lo },
      { base: 'x', axis: [1, 0, 0],  cwSign: -1, selects: () => true },
      { base: 'y', axis: [0, 1, 0],  cwSign: -1, selects: () => true },
      { base: 'z', axis: [0, 0, 1],  cwSign: -1, selects: () => true },
    ];
    if (order >= 4) {
      // Wide 2-layer turns r, l, u, d, f, b for inner slices!
      const hi2 = cuts[order - 3]!, lo2 = cuts[1]!;
      specs.push(
        { base: 'r', axis: [1, 0, 0],  cwSign: -1, selects: c => c[0] > hi2 },
        { base: 'l', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < lo2 },
        { base: 'u', axis: [0, 1, 0],  cwSign: -1, selects: c => c[1] > hi2 },
        { base: 'd', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < lo2 },
        { base: 'f', axis: [0, 0, 1],  cwSign: -1, selects: c => c[2] > hi2 },
        { base: 'b', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < lo2 },
      );
    }
    if (order === 5) {
      specs.push(
        { base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] > cuts[1]! && c[0] < cuts[2]! },
        { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] > cuts[1]! && c[1] < cuts[2]! },
        { base: 'S', axis: [0, 0, 1],  cwSign: -1, selects: c => c[2] > cuts[1]! && c[2] < cuts[2]! },
      );
    }
    const defs: PolyTurnDef[] = [];
    for (const sp of specs) {
      for (const turns of [1, 2, 3] as const) {
        const signedQ = turns === 3 ? -1 : turns;
        const angle = sp.cwSign * signedQ * (Math.PI / 2);
        const rotIdx = CUBE_GROUP.find(qFromAxisAngle(sp.axis, angle));
        const suffix = turns === 2 ? '2' : turns === 3 ? "'" : '';
        defs.push({ token: sp.base + suffix, base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects });
      }
    }
    const baseAd = makePolyAdapter({
      id,
      colors: MORPH_COLORS,
      cameraDist: 10.8,
      faceCount: 4,
      group: CUBE_GROUP,
      pieces,
      turnDefs: defs,
      quickMoves: order >= 4
        ? ['R', 'L', 'U', 'D', 'F', 'B', 'r', 'l', 'u', 'd', 'f', 'b']
        : ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'"],
      orderMod: 4,
      scrambleMoves: order >= 4 ? ['R', 'L', 'U', 'D', 'F', 'B', 'r', 'u', 'f'] : ['R', 'L', 'U', 'D', 'F', 'B'],
      scrambleLen: order === 2 ? 12 : order * 7,
    });
    return {
      ...baseAd,
      swipeCandidates(state, meshId) {
        return baseAd.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base!));
      },
    };
  }

  // ---- 11. Parameterized Multi-Layer SQ-1 & SQ-2 (2..6 Layers) ------------

  function buildSq2SlabPieces(yMin: number, yMax: number, idOffset: number, hideCap: boolean): PieceMeshSpec[] {
    const s = SQ1_S;
    // Wall colors for sectors k = 0..11 around U ([-15° + 30°k, +15° + 30°k]):
    //   0: F(2), 1: F(2), 2: R(1), 3: R(1), 4: R(1), 5: B(5), 6: B(5), 7: B(5), 8: L(4), 9: L(4), 10: L(4), 11: F(2)
    const wallOf = [2, 2, 1, 1, 1, 5, 5, 5, 4, 4, 4, 2] as const;
    const out: PieceMeshSpec[] = [];
    const buildWedge = (id: number, sectorK: number, capC: number, wallC: number): PieceMeshSpec => {
      const a0 = (-15 + 30 * sectorK) * (Math.PI / 180);
      const a1 = (15 + 30 * sectorK) * (Math.PI / 180);
      // Outward normal of ray a0 pointing toward smaller theta: (-cos a0, 0, sin a0)
      const nLow: Vec3 = [-Math.cos(a0), 0, Math.sin(a0)];
      // Outward normal of ray a1 pointing toward larger theta: (cos a1, 0, -sin a1)
      const nHigh: Vec3 = [Math.cos(a1), 0, -Math.sin(a1)];
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: hideCap ? -1 : capC };
        if (f.tag === 3) return { ...f, tag: -1 };
        return { ...f, tag: wallC };
      });
      poly = clipPolyhedron(poly, [0, 1, 0], yMax);
      poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
      poly = clipPolyhedron(poly, nLow, -SQ1_GAP);
      poly = clipPolyhedron(poly, nHigh, -SQ1_GAP);
      return buildPieceSpec(id, poly, 0.028, 0.005)!;
    };
    // 12 U pieces (idOffset + 0..11) built at home sector k = 0..11
    for (let k = 0; k < 12; k++) out.push(buildWedge(idOffset + k, k, 0, wallOf[k]!));
    // 12 D pieces (idOffset + 12..23): SQ1_SLASH_Q reflects theta -> 150° - theta, swapping
    // left/right half-corner chirality (sector mod 3: 0->0, 1->2, 2->1) so D forms a true square!
    for (let k = 0; k < 12; k++) {
      const buildK = k % 3 === 0 ? 0 : k % 3 === 1 ? 2 : 1;
      out.push(buildWedge(idOffset + 12 + k, buildK, 3, wallOf[k]!));
    }
    return out;
  }

  function buildSqEquatorPieces(yHalf: number, idLeft: number, idRight: number): [PieceMeshSpec, PieceMeshSpec] {
    const s = SQ1_S;
    const n15Pos: Vec3 = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
    const n15Neg: Vec3 = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    const mk = (id: number, nCut: Vec3) => {
      let poly = makeCubeSolid(s).map(f => ({ ...f, tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag }));
      poly = clipPolyhedron(poly, [0, 1, 0], yHalf - SQ1_GAP);
      poly = clipPolyhedron(poly, [0, -1, 0], yHalf - SQ1_GAP);
      poly = clipPolyhedron(poly, nCut, -SQ1_GAP);
      return buildPieceSpec(id, poly, 0.032, 0.005)!;
    };
    return [mk(idLeft, n15Pos), mk(idRight, n15Neg)];
  }

  export function sqMultiPairMove(pair: number, u: number, d: number): Move {
    const nu = normSq1Angle(u), nd = normSq1Angle(d);
    if (pair === 0) return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
    if (pair === 1) return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
    return { token: `{${nu},${nd}}`, kind: 'mid', u: nu, d: nd };
  }

  function makeSqMultiAdapter(sqKind: 'sq1' | 'sq2', layers: 2 | 3 | 4 | 5 | 6): PuzzleAdapter {
    if (sqKind === 'sq1' && layers === 3) return SQ1;
    if (sqKind === 'sq1' && layers === 2) return SQ2;
    if (sqKind === 'sq1' && layers === 4) return SQ4;

    const id = `${sqKind}_${layers}` as PuzzleId;
    const pairs = Math.floor(layers / 2); // 1, 2, or 3
    const hasMid = layers % 2 === 1;
    const isSq2 = sqKind === 'sq2';
    const piecesPerPair = isSq2 ? 24 : 16;
    const slabH = (2 * SQ1_S) / layers;
    const pieces: PieceMeshSpec[] = [];

    for (let p = 0; p < pairs; p++) {
      const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
      const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
      const built = isSq2
        ? buildSq2SlabPieces(yMin, yMax, p * piecesPerPair, p > 0)
        : buildSqSlabPieces(yMin, yMax, p * piecesPerPair, p > 0);
      pieces.push(...built);
    }
    const midLeftId = pairs * piecesPerPair;
    const midRightId = midLeftId + 1;
    if (hasMid) {
      const [ml, mr] = buildSqEquatorPieces(slabH / 2, midLeftId, midRightId);
      pieces.push(ml, mr);
    }

    const solvedRing24 = isSq2
      ? Array.from({ length: 24 }, (_, i) => i)
      : SQ1_SOLVED.slice(0, 24);
    const solvedState: number[] = [];
    for (let p = 0; p < pairs; p++) solvedState.push(...solvedRing24);
    solvedState.push(0); // midFlipped / slash parity

    const pairOfKind = (kind?: Move['kind']) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;

    function canSlash(state: State): boolean {
      if (isSq2) return true;
      for (let p = 0; p < pairs; p++) {
        const off = p * 24;
        if (state[off]! >= 16 || state[off + 6]! >= 16 || state[off + 12]! >= 16 || state[off + 18]! >= 16) return false;
      }
      return true;
    }

    function applyOne(state: State, move: Move): State {
      if (move.kind === 'slash' || move.token === '/') {
        if (!canSlash(state)) return state;
        const next = state.slice();
        for (let p = 0; p < pairs; p++) {
          const off = p * 24;
          if (isSq2) {
            for (let k = 0; k < 6; k++) {
              next[off + k] = state[off + 12 + (5 - k)]!;
              next[off + 12 + k] = state[off + (5 - k)]!;
            }
          } else {
            const sub = sq1ApplyMove([...state.slice(off, off + 24), 0], SQ1_SLASH_MOVE);
            for (let i = 0; i < 24; i++) next[off + i] = sub[i]!;
          }
        }
        next[pairs * 24] = state[pairs * 24]! ^ 1;
        return next;
      }
      const pIdx = pairOfKind(move.kind);
      if (pIdx >= pairs) return state;
      const u = ((move.u ?? 0) % 12 + 12) % 12;
      const d = ((move.d ?? 0) % 12 + 12) % 12;
      if (u === 0 && d === 0) return state;
      const off = pIdx * 24;
      const next = state.slice();
      for (let k = 0; k < 12; k++) {
        next[off + k] = state[off + (k + u) % 12]!;
        next[off + 12 + k] = state[off + 12 + (k - d + 12) % 12]!;
      }
      return next;
    }

    function sq2PieceQuat(pid: number, onBottom: boolean, sector: number): Quat {
      const homeK = pid < 12 ? pid : ((pid - 12) % 3 === 0 ? 0 : (pid - 12) % 3 === 1 ? 2 : 1);
      if (!onBottom) return qFromAxisAngle([0, 1, 0], (sector - homeK) * (Math.PI / 6));
      const uTarget = (5 - sector + 12) % 12;
      return qMul(SQ1_SLASH_Q, qFromAxisAngle([0, 1, 0], (uTarget - homeK) * (Math.PI / 6)));
    }

    const quickMoves: string[] = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)'];
    if (pairs === 1) quickMoves.push('(3,0)', '(-3,0)', '(0,3)', '(0,-3)');
    if (pairs >= 2) quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
    if (pairs >= 3) quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');

    return {
      id,
      colors: SIX_COLORS,
      quickMoves,
      cameraDist: 10.8,
      pieces,
      solved: () => solvedState.slice(),
      isSolved(state) {
        if (hasMid && state[pairs * 24] !== 0) return false;
        for (let i = 0; i < pairs * 24; i++) if (state[i] !== solvedState[i]) return false;
        return true;
      },
      applyMove: applyOne,
      applyMoves(state, moves) { let s = state; for (const m of moves) s = applyOne(s, m); return s; },
      canApply: (state, move) => (move.kind === 'slash' || move.token === '/') ? canSlash(state) : pairOfKind(move.kind) < pairs,
      invert: moves => moves.slice().reverse().map(m =>
        (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE : sqMultiPairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0)),
      ),
      format: moves => moves.map(m => m.token).join(' '),
      simplify(moves) {
        const out: Move[] = [];
        for (const m of moves) {
          const isSl = m.kind === 'slash' || m.token === '/';
          if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0) continue;
          const last = out[out.length - 1];
          if (last) {
            const lastSl = last.kind === 'slash' || last.token === '/';
            if (isSl && lastSl) { out.pop(); continue; }
            if (!isSl && !lastSl && last.kind === m.kind) {
              const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
              const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
              out.pop();
              if (u !== 0 || d !== 0) out.push(sqMultiPairMove(pairOfKind(m.kind), u, d));
              continue;
            }
          }
          out.push(isSl ? SQ1_SLASH_MOVE : sqMultiPairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
        }
        return out;
      },
      parse(input, limit = 1000) {
        let i = 0;
        const text = input.trim();
        const out: Move[] = [];
        const fail = (at: number): ParseResult => {
          const m = /^\S+/.exec(text.slice(at));
          return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
        };
        while (i < text.length) {
          while (i < text.length && /\s/.test(text[i]!)) i++;
          if (i >= text.length) break;
          if (out.length >= limit) return fail(i);
          const ch = text[i]!;
          if (ch === '/') { out.push(SQ1_SLASH_MOVE); i++; continue; }
          const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
          if (pIdx >= 0 && pIdx < pairs) {
            const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
              : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
            const m = re.exec(text.slice(i));
            if (!m) return fail(i);
            const u = Number(m[1]), d = Number(m[2]);
            if (Math.abs(u) > 99 || Math.abs(d) > 99) return fail(i);
            const mv = sqMultiPairMove(pIdx, u, d);
            if (mv.u !== 0 || mv.d !== 0) out.push(mv);
            i += m[0].length;
            continue;
          }
          return fail(i);
        }
        return { ok: true, moves: out };
      },
      scramble(rand = Math.random) {
        let s: State = solvedState;
        const raw: Move[] = [];
        for (let step = 0; step < 10 + pairs * 2; step++) {
          for (let p = 0; p < pairs; p++) {
            const off = p * 24;
            const opts: [number, number][] = [];
            for (let u = -5; u <= 6; u++) {
              for (let d = -5; d <= 6; d++) {
                if (isSq2) opts.push([u, d]);
                else if (sq1CanSlash(sq1ApplyMove([...s.slice(off, off + 24), 0], sq1UdMove(u, d)))) opts.push([u, d]);
              }
            }
            const [u, d] = opts[Math.floor(rand() * opts.length)]!;
            if (u || d) { const mv = sqMultiPairMove(p, u, d); raw.push(mv); s = applyOne(s, mv); }
          }
          raw.push(SQ1_SLASH_MOVE);
          s = applyOne(s, SQ1_SLASH_MOVE);
        }
        return this.simplify(raw);
      },
      poses(state) {
        const out = new Array<PiecePose>(pieces.length);
        for (let p = 0; p < pairs; p++) {
          const off = p * 24, idOff = p * piecesPerPair;
          for (let k = 0; k < 12; k++) {
            const tp = state[off + k]!, bp = state[off + 12 + k]!;
            if (isSq2) {
              out[idOff + tp] = { meshId: idOff + tp, quat: sq2PieceQuat(tp, false, k) };
              out[idOff + bp] = { meshId: idOff + bp, quat: sq2PieceQuat(bp, true, k) };
            } else {
              if (tp < 16) out[idOff + tp] = { meshId: idOff + tp, quat: sq1PieceQuat(tp, false, k) };
              if (bp < 16) out[idOff + bp] = { meshId: idOff + bp, quat: sq1PieceQuat(bp, true, k) };
            }
          }
        }
        if (hasMid) {
          out[midLeftId] = { meshId: midLeftId, quat: Q_ID };
          out[midRightId] = { meshId: midRightId, quat: state[pairs * 24] ? SQ1_SLASH_Q : Q_ID };
        }
        return out;
      },
      animFor(state, move) {
        if (move.kind === 'slash' || move.token === '/') {
          if (!canSlash(state)) return { axis: SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
          const moving: number[] = hasMid ? [midRightId] : [];
          for (let p = 0; p < pairs; p++) {
            const off = p * 24, idOff = p * piecesPerPair;
            for (let k = 0; k < 6; k++) {
              const tp = state[off + k]!, bp = state[off + 12 + k]!;
              if (isSq2 || tp < 16) moving.push(idOff + tp);
              if (isSq2 || bp < 16) moving.push(idOff + bp);
            }
          }
          return { axis: SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
        }
        const pIdx = pairOfKind(move.kind);
        const off = pIdx * 24, idOff = pIdx * piecesPerPair;
        const u = move.u ?? 0, d = move.d ?? 0;
        const topIds: number[] = [], botIds: number[] = [];
        for (let k = 0; k < 12; k++) {
          const tp = state[off + k]!, bp = state[off + 12 + k]!;
          if (u !== 0 && (isSq2 || tp < 16)) topIds.push(idOff + tp);
          if (d !== 0 && (isSq2 || bp < 16)) botIds.push(idOff + bp);
        }
        if (u !== 0 && d !== 0) {
          return {
            axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds,
            extra: { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds },
          };
        }
        if (u !== 0) return { axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds };
        if (d !== 0) return { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds };
        return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
      },
      swipeCandidates(state, meshId) {
        const list: { move: Move; axis: Vec3; angle: number }[] = [];
        if (hasMid && meshId === midLeftId) return list;
        if (hasMid && meshId === midRightId) {
          if (canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
          return list;
        }
        const pIdx = Math.floor(meshId / piecesPerPair);
        const pid = meshId % piecesPerPair;
        const off = pIdx * 24;
        let inTop = -1, inBot = -1;
        for (let k = 0; k < 12; k++) {
          if (state[off + k] === pid) inTop = k;
          if (state[off + 12 + k] === pid) inBot = k;
        }
        if (inTop >= 0) {
          list.push({ move: sqMultiPairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
          list.push({ move: sqMultiPairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
          if (inTop < 6 && canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
        } else if (inBot >= 0) {
          list.push({ move: sqMultiPairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
          list.push({ move: sqMultiPairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
          if (inBot < 6 && canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
        }
        return list;
      },
      serialize: s => s.join(','),
      deserialize(raw) {
        const arr = raw.split(',').map(Number);
        if (arr.length !== pairs * 24 + 1 || (arr[pairs * 24] !== 0 && arr[pairs * 24] !== 1)) return null;
        for (let p = 0; p < pairs; p++) {
          const slice = arr.slice(p * 24, (p + 1) * 24);
          if (isSq2) {
            if (new Set(slice).size !== 24 || slice.some(v => !Number.isInteger(v) || v < 0 || v >= 24)) return null;
          } else if (!SQ1.deserialize([...slice, 0].join(','))) return null;
        }
        return arr;
      },
    };
  }

  // ---- 12. Square-0 (SQ-0, 2..6 Layers — 4x90° Oblique 15° Corners) -------

  const SQ0_SLASH_AXIS: Vec3 = SQ1_SLASH_AXIS;
  const SQ0_SLASH_Q = SQ1_SLASH_Q;

  function normSq0Angle(n: number): number {
    const m = ((n % 4) + 4) % 4;
    return m === 3 ? -1 : m;
  }

  export function sq0PairMove(pair: number, u: number, d: number): Move {
    const nu = normSq0Angle(u), nd = normSq0Angle(d);
    if (pair === 0) return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
    if (pair === 1) return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
    return { token: `{${nu},${nd}}`, kind: 'mid', u: nu, d: nd };
  }

  function buildSq0SlabPieces(yMin: number, yMax: number, idOffset: number, hideCap: boolean): PieceMeshSpec[] {
    const s = SQ1_S;
    // U pieces built in [-15°, +75°] (corner tip at +45°: 60° from -15°, 30° from +75°).
    // D pieces built in [+15°, +105°] (corner tip at +45°: 30° from +15°, 60° from +105°)
    // so after R_y(-30°) + SQ1_SLASH_Q reflection, D aligns to the exact same square as U!
    const nULow: Vec3 = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    const nUHigh: Vec3 = [Math.sin(Math.PI / 12), 0, -Math.cos(Math.PI / 12)];
    const nDLow: Vec3 = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
    const nDHigh: Vec3 = [-Math.sin(Math.PI / 12), 0, -Math.cos(Math.PI / 12)];
    // [cap, +z wall, +x wall]
    const colors: readonly [number, number, number][] = [
      [0, 2, 1], [0, 1, 5], [0, 5, 4], [0, 4, 2], // U: FR, BR, BL, FL
      [3, 1, 2], [3, 5, 1], [3, 4, 5], [3, 2, 4], // D: FR, BR, BL, FL
    ];
    return colors.map(([capC, zWall, xWall], i) => {
      const isD = i >= 4;
      let poly = makeCubeSolid(s).map(f => {
        if (f.tag === 0) return { ...f, tag: hideCap ? -1 : capC };
        if (f.tag === 2) return { ...f, tag: zWall };
        if (f.tag === 1) return { ...f, tag: xWall };
        return { ...f, tag: -1 };
      });
      poly = clipPolyhedron(poly, [0, 1, 0], yMax);
      poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
      poly = clipPolyhedron(poly, isD ? nDLow : nULow, -SQ1_GAP);
      poly = clipPolyhedron(poly, isD ? nDHigh : nUHigh, -SQ1_GAP);
      return buildPieceSpec(idOffset + i, poly, 0.036, 0.005)!;
    });
  }

  function buildSq0EquatorPieces(yHalf: number, idLeft: number, idRight: number): [PieceMeshSpec, PieceMeshSpec] {
    return buildSqEquatorPieces(yHalf, idLeft, idRight);
  }

  function makeSq0Adapter(layers: 2 | 3 | 4 | 5 | 6): PuzzleAdapter {
    const id = `sq0_${layers}` as PuzzleId;
    const pairs = Math.floor(layers / 2);
    const hasMid = layers % 2 === 1;
    const slabH = (2 * SQ1_S) / layers;
    const pieces: PieceMeshSpec[] = [];
    for (let p = 0; p < pairs; p++) {
      const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
      const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
      pieces.push(...buildSq0SlabPieces(yMin, yMax, p * 8, p > 0));
    }
    const midLeftId = pairs * 8, midRightId = midLeftId + 1;
    if (hasMid) {
      const [ml, mr] = buildSq0EquatorPieces(slabH / 2, midLeftId, midRightId);
      pieces.push(ml, mr);
    }
    const solvedState: number[] = [];
    for (let p = 0; p < pairs; p++) solvedState.push(0, 1, 2, 3, 4, 5, 6, 7);
    solvedState.push(0);

    const pairOfKind = (kind?: Move['kind']) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;

    function applyOne(state: State, move: Move): State {
      if (move.kind === 'slash' || move.token === '/') {
        const next = state.slice();
        for (let p = 0; p < pairs; p++) {
          const off = p * 8;
          next[off] = state[off + 5]!;
          next[off + 1] = state[off + 4]!;
          next[off + 4] = state[off + 1]!;
          next[off + 5] = state[off]!;
        }
        next[pairs * 8] = state[pairs * 8]! ^ 1;
        return next;
      }
      const pIdx = pairOfKind(move.kind);
      if (pIdx >= pairs) return state;
      const u = ((move.u ?? 0) % 4 + 4) % 4;
      const d = ((move.d ?? 0) % 4 + 4) % 4;
      if (u === 0 && d === 0) return state;
      const off = pIdx * 8;
      const next = state.slice();
      for (let k = 0; k < 4; k++) {
        next[off + k] = state[off + (k + u) % 4]!;
        next[off + 4 + k] = state[off + 4 + (k - d + 4) % 4]!;
      }
      return next;
    }

    function sq0Quat(pid: number, onBottom: boolean, sector: number): Quat {
      const off = pid >= 4 ? -Math.PI / 6 : 0;
      if (!onBottom) return qFromAxisAngle([0, 1, 0], sector * (Math.PI / 2) + off);
      const uTarget = (1 - sector + 4) % 4;
      return qMul(SQ0_SLASH_Q, qFromAxisAngle([0, 1, 0], uTarget * (Math.PI / 2) + off));
    }

    const quickMoves: string[] = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)'];
    if (pairs >= 2) quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
    if (pairs >= 3) quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');

    return {
      id,
      colors: SIX_COLORS,
      quickMoves,
      cameraDist: 10.2,
      pieces,
      solved: () => solvedState.slice(),
      isSolved(state) {
        if (hasMid && state[pairs * 8] !== 0) return false;
        for (let i = 0; i < pairs * 8; i++) if (state[i] !== solvedState[i]) return false;
        return true;
      },
      applyMove: applyOne,
      applyMoves(state, moves) { let s = state; for (const m of moves) s = applyOne(s, m); return s; },
      canApply: (_, move) => (move.kind === 'slash' || move.token === '/') ? true : pairOfKind(move.kind) < pairs,
      invert: moves => moves.slice().reverse().map(m =>
        (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE : sq0PairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0)),
      ),
      format: moves => moves.map(m => m.token).join(' '),
      simplify(moves) {
        const out: Move[] = [];
        for (const m of moves) {
          const isSl = m.kind === 'slash' || m.token === '/';
          if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0) continue;
          const last = out[out.length - 1];
          if (last) {
            const lastSl = last.kind === 'slash' || last.token === '/';
            if (isSl && lastSl) { out.pop(); continue; }
            if (!isSl && !lastSl && last.kind === m.kind) {
              const u = normSq0Angle((last.u ?? 0) + (m.u ?? 0));
              const d = normSq0Angle((last.d ?? 0) + (m.d ?? 0));
              out.pop();
              if (u !== 0 || d !== 0) out.push(sq0PairMove(pairOfKind(m.kind), u, d));
              continue;
            }
          }
          out.push(isSl ? SQ1_SLASH_MOVE : sq0PairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
        }
        return out;
      },
      parse(input, limit = 1000) {
        let i = 0;
        const text = input.trim();
        const out: Move[] = [];
        const fail = (at: number): ParseResult => {
          const m = /^\S+/.exec(text.slice(at));
          return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
        };
        while (i < text.length) {
          while (i < text.length && /\s/.test(text[i]!)) i++;
          if (i >= text.length) break;
          if (out.length >= limit) return fail(i);
          const ch = text[i]!;
          if (ch === '/') { out.push(SQ1_SLASH_MOVE); i++; continue; }
          const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
          if (pIdx >= 0 && pIdx < pairs) {
            const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
              : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
            const m = re.exec(text.slice(i));
            if (!m) return fail(i);
            const mv = sq0PairMove(pIdx, Number(m[1]), Number(m[2]));
            if (mv.u !== 0 || mv.d !== 0) out.push(mv);
            i += m[0].length;
            continue;
          }
          return fail(i);
        }
        return { ok: true, moves: out };
      },
      scramble(rand = Math.random) {
        const raw: Move[] = [];
        for (let step = 0; step < 10 + pairs * 2; step++) {
          for (let p = 0; p < pairs; p++) {
            const u = Math.floor(rand() * 4) - 1;
            const d = Math.floor(rand() * 4) - 1;
            if (u || d) raw.push(sq0PairMove(p, u, d));
          }
          raw.push(SQ1_SLASH_MOVE);
        }
        return this.simplify(raw);
      },
      poses(state) {
        const out = new Array<PiecePose>(pieces.length);
        for (let p = 0; p < pairs; p++) {
          const off = p * 8, idOff = p * 8;
          for (let k = 0; k < 4; k++) {
            const tp = state[off + k]!, bp = state[off + 4 + k]!;
            out[idOff + tp] = { meshId: idOff + tp, quat: sq0Quat(tp, false, k) };
            out[idOff + bp] = { meshId: idOff + bp, quat: sq0Quat(bp, true, k) };
          }
        }
        if (hasMid) {
          out[midLeftId] = { meshId: midLeftId, quat: Q_ID };
          out[midRightId] = { meshId: midRightId, quat: state[pairs * 8] ? SQ0_SLASH_Q : Q_ID };
        }
        return out;
      },
      animFor(state, move) {
        if (move.kind === 'slash' || move.token === '/') {
          const moving: number[] = hasMid ? [midRightId] : [];
          for (let p = 0; p < pairs; p++) {
            const off = p * 8, idOff = p * 8;
            moving.push(idOff + state[off]!, idOff + state[off + 1]!, idOff + state[off + 4]!, idOff + state[off + 5]!);
          }
          return { axis: SQ0_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
        }
        const pIdx = pairOfKind(move.kind), off = pIdx * 8, idOff = pIdx * 8;
        const u = move.u ?? 0, d = move.d ?? 0;
        const topIds: number[] = [], botIds: number[] = [];
        for (let k = 0; k < 4; k++) {
          if (u !== 0) topIds.push(idOff + state[off + k]!);
          if (d !== 0) botIds.push(idOff + state[off + 4 + k]!);
        }
        if (u !== 0 && d !== 0) {
          return {
            axis: [0, 1, 0], angle: -u * (Math.PI / 2), movingMeshIds: topIds,
            extra: { axis: [0, 1, 0], angle: d * (Math.PI / 2), movingMeshIds: botIds },
          };
        }
        if (u !== 0) return { axis: [0, 1, 0], angle: -u * (Math.PI / 2), movingMeshIds: topIds };
        if (d !== 0) return { axis: [0, 1, 0], angle: d * (Math.PI / 2), movingMeshIds: botIds };
        return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
      },
      swipeCandidates(state, meshId) {
        const list: { move: Move; axis: Vec3; angle: number }[] = [];
        if (hasMid && meshId === midLeftId) return list;
        if (hasMid && meshId === midRightId) {
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
          list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
          return list;
        }
        const pIdx = Math.floor(meshId / 8), pid = meshId % 8, off = pIdx * 8;
        let inTop = -1, inBot = -1;
        for (let k = 0; k < 4; k++) {
          if (state[off + k] === pid) inTop = k;
          if (state[off + 4 + k] === pid) inBot = k;
        }
        if (inTop >= 0) {
          list.push({ move: sq0PairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 2 });
          list.push({ move: sq0PairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 2 });
          if (inTop < 2) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
          }
        } else if (inBot >= 0) {
          list.push({ move: sq0PairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 2 });
          list.push({ move: sq0PairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 2 });
          if (inBot < 2) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
          }
        }
        return list;
      },
      serialize: s => s.join(','),
      deserialize(raw) {
        const arr = raw.split(',').map(Number);
        if (arr.length !== pairs * 8 + 1 || (arr[pairs * 8] !== 0 && arr[pairs * 8] !== 1)) return null;
        for (let p = 0; p < pairs; p++) {
          const slice = arr.slice(p * 8, (p + 1) * 8);
          if (new Set(slice).size !== 8 || slice.some(v => !Number.isInteger(v) || v < 0 || v >= 8)) return null;
        }
        return arr;
      },
    };
  }

  // ---- 13. Super Square-1 (奇积圆心 SQ, 2..6 Layers + Spinning Center Circle)

  function buildSuperSqDiskPieces(idOffset: number): PieceMeshSpec[] {
    const r = SQ1_S * 0.44;
    const y0 = SQ1_S - 0.025, y1 = SQ1_S + 0.034;
    const segs = 16;
    const n15Neg: Vec3 = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
    const mk = (id: number, capC: number): PieceMeshSpec => {
      // Base cube must span y1 (> SQ1_S) before clipping to [y0, y1] and the 16-gon cylinder!
      let poly = makeCubeSolid(SQ1_S + 0.08).map(f => ({ ...f, tag: f.tag === 0 ? capC : -1 }));
      poly = clipPolyhedron(poly, [0, 1, 0], y1);
      poly = clipPolyhedron(poly, [0, -1, 0], -y0);
      for (let i = 0; i < segs; i++) {
        const a = (i * 2 * Math.PI) / segs;
        poly = clipPolyhedron(poly, [Math.cos(a), 0, Math.sin(a)], r);
      }
      poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP * 1.4);
      poly = poly.map(f => f.normal[1] > 0.99 ? { ...f, tag: capC } : f);
      return buildPieceSpec(id, poly, 0.036, 0.005)!;
    };
    // 0,1 = White (top) semicircles; 2,3 = Yellow (bottom) semicircles
    return [mk(idOffset, 0), mk(idOffset + 1, 0), mk(idOffset + 2, 3), mk(idOffset + 3, 3)];
  }

  export function sqDiskMove(u: number, d: number): Move {
    const nu = u & 1, nd = d & 1;
    return { token: `<${nu},${nd}>`, kind: 'disk', u: nu, d: nd };
  }

  function makeSuperSqAdapter(layers: 2 | 3 | 4 | 5 | 6): PuzzleAdapter {
    const id = `ssq_${layers}` as PuzzleId;
    const pairs = Math.floor(layers / 2);
    const hasMid = layers % 2 === 1;
    const slabH = (2 * SQ1_S) / layers;
    const pieces: PieceMeshSpec[] = [];
    for (let p = 0; p < pairs; p++) {
      const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
      const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
      pieces.push(...buildSqSlabPieces(yMin, yMax, p * 16, p > 0));
    }
    const midLeftId = pairs * 16, midRightId = midLeftId + 1;
    if (hasMid) {
      const [ml, mr] = buildSqEquatorPieces(slabH / 2, midLeftId, midRightId);
      pieces.push(ml, mr);
    }
    const diskBaseId = pieces.length;
    pieces.push(...buildSuperSqDiskPieces(diskBaseId));

    const ringBase = SQ1_SOLVED.slice(0, 24);
    const solvedState: number[] = [];
    for (let p = 0; p < pairs; p++) solvedState.push(...ringBase);
    solvedState.push(0, 0, 1, 2, 3); // midFlipped, disk[TL, TR, BL, BR]
    const midIdx = pairs * 24;
    const diskIdx = midIdx + 1;
    const pairOfKind = (kind?: Move['kind']) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;

    function canSlash(state: State): boolean {
      for (let p = 0; p < pairs; p++) {
        const off = p * 24;
        if (state[off]! >= 16 || state[off + 6]! >= 16 || state[off + 12]! >= 16 || state[off + 18]! >= 16) return false;
      }
      return true;
    }

    function applyOne(state: State, move: Move): State {
      if (move.kind === 'slash' || move.token === '/') {
        if (!canSlash(state)) return state;
        const next = state.slice();
        for (let p = 0; p < pairs; p++) {
          const off = p * 24;
          const sub = sq1ApplyMove([...state.slice(off, off + 24), 0], SQ1_SLASH_MOVE);
          for (let i = 0; i < 24; i++) next[off + i] = sub[i]!;
        }
        next[midIdx] = state[midIdx]! ^ 1;
        // Swap Top-Right (diskIdx+1) and Bottom-Right (diskIdx+3) semicircles
        next[diskIdx + 1] = state[diskIdx + 3]!;
        next[diskIdx + 3] = state[diskIdx + 1]!;
        return next;
      }
      if (move.kind === 'disk') {
        const u = (move.u ?? 0) & 1, d = (move.d ?? 0) & 1;
        if (!u && !d) return state;
        const next = state.slice();
        if (u) { next[diskIdx] = state[diskIdx + 1]!; next[diskIdx + 1] = state[diskIdx]!; }
        if (d) { next[diskIdx + 2] = state[diskIdx + 3]!; next[diskIdx + 3] = state[diskIdx + 2]!; }
        return next;
      }
      const pIdx = pairOfKind(move.kind);
      if (pIdx >= pairs) return state;
      const u = ((move.u ?? 0) % 12 + 12) % 12;
      const d = ((move.d ?? 0) % 12 + 12) % 12;
      if (u === 0 && d === 0) return state;
      const off = pIdx * 24;
      const next = state.slice();
      for (let k = 0; k < 12; k++) {
        next[off + k] = state[off + (k + u) % 12]!;
        next[off + 12 + k] = state[off + 12 + (k - d + 12) % 12]!;
      }
      return next;
    }

    const diskSlotQuat: readonly Quat[] = [
      qFromAxisAngle([0, 1, 0], Math.PI),                   // 0: Top-Left
      Q_ID,                                                 // 1: Top-Right
      qMul(qFromAxisAngle([0, 1, 0], Math.PI), SQ1_SLASH_Q), // 2: Bottom-Left
      SQ1_SLASH_Q,                                          // 3: Bottom-Right
    ];

    const quickMoves: string[] = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)', '<1,0>', '<0,1>'];
    if (pairs >= 2) quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
    if (pairs >= 3) quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');

    return {
      id,
      colors: SIX_COLORS,
      quickMoves,
      cameraDist: 10.6,
      pieces,
      solved: () => solvedState.slice(),
      isSolved(state) {
        if (hasMid && state[midIdx] !== 0) return false;
        for (let i = 0; i < midIdx; i++) if (state[i] !== solvedState[i]) return false;
        return state[diskIdx]! < 2 && state[diskIdx + 1]! < 2 && state[diskIdx + 2]! >= 2 && state[diskIdx + 3]! >= 2;
      },
      applyMove: applyOne,
      applyMoves(state, moves) { let s = state; for (const m of moves) s = applyOne(s, m); return s; },
      canApply: (state, move) => (move.kind === 'slash' || move.token === '/') ? canSlash(state)
        : move.kind === 'disk' ? true : pairOfKind(move.kind) < pairs,
      invert: moves => moves.slice().reverse().map(m =>
        (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE
          : m.kind === 'disk' ? sqDiskMove(m.u ?? 0, m.d ?? 0)
            : sqMultiPairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0)),
      ),
      format: moves => moves.map(m => m.token).join(' '),
      simplify(moves) {
        const out: Move[] = [];
        for (const m of moves) {
          const isSl = m.kind === 'slash' || m.token === '/';
          if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0) continue;
          const last = out[out.length - 1];
          if (last) {
            const lastSl = last.kind === 'slash' || last.token === '/';
            if (isSl && lastSl) { out.pop(); continue; }
            if (!isSl && !lastSl && last.kind === m.kind) {
              if (m.kind === 'disk') {
                const u = ((last.u ?? 0) ^ (m.u ?? 0)) & 1;
                const d = ((last.d ?? 0) ^ (m.d ?? 0)) & 1;
                out.pop();
                if (u || d) out.push(sqDiskMove(u, d));
                continue;
              }
              const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
              const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
              out.pop();
              if (u !== 0 || d !== 0) out.push(sqMultiPairMove(pairOfKind(m.kind), u, d));
              continue;
            }
          }
          out.push(isSl ? SQ1_SLASH_MOVE : m.kind === 'disk' ? sqDiskMove(m.u ?? 0, m.d ?? 0) : sqMultiPairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
        }
        return out;
      },
      parse(input, limit = 1000) {
        let i = 0;
        const text = input.trim();
        const out: Move[] = [];
        const fail = (at: number): ParseResult => {
          const m = /^\S+/.exec(text.slice(at));
          return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
        };
        while (i < text.length) {
          while (i < text.length && /\s/.test(text[i]!)) i++;
          if (i >= text.length) break;
          if (out.length >= limit) return fail(i);
          const ch = text[i]!;
          if (ch === '/') { out.push(SQ1_SLASH_MOVE); i++; continue; }
          if (ch === '<') {
            const m = /^<\s*(-?\d+)\s*,\s*(-?\d+)\s*>/.exec(text.slice(i));
            if (!m) return fail(i);
            const mv = sqDiskMove(Math.abs(Number(m[1])), Math.abs(Number(m[2])));
            if (mv.u || mv.d) out.push(mv);
            i += m[0].length;
            continue;
          }
          const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
          if (pIdx >= 0 && pIdx < pairs) {
            const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
              : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
            const m = re.exec(text.slice(i));
            if (!m) return fail(i);
            const mv = sqMultiPairMove(pIdx, Number(m[1]), Number(m[2]));
            if (mv.u !== 0 || mv.d !== 0) out.push(mv);
            i += m[0].length;
            continue;
          }
          return fail(i);
        }
        return { ok: true, moves: out };
      },
      scramble(rand = Math.random) {
        let s: State = solvedState;
        const raw: Move[] = [];
        for (let step = 0; step < 10 + pairs * 2; step++) {
          for (let p = 0; p < pairs; p++) {
            const off = p * 24;
            const opts: [number, number][] = [];
            for (let u = -5; u <= 6; u++) {
              for (let d = -5; d <= 6; d++) {
                if (sq1CanSlash(sq1ApplyMove([...s.slice(off, off + 24), 0], sq1UdMove(u, d)))) opts.push([u, d]);
              }
            }
            const [u, d] = opts[Math.floor(rand() * opts.length)]!;
            if (u || d) { const mv = sqMultiPairMove(p, u, d); raw.push(mv); s = applyOne(s, mv); }
          }
          const du = rand() < 0.45 ? 1 : 0, dd = rand() < 0.45 ? 1 : 0;
          if (du || dd) { const dm = sqDiskMove(du, dd); raw.push(dm); s = applyOne(s, dm); }
          raw.push(SQ1_SLASH_MOVE);
          s = applyOne(s, SQ1_SLASH_MOVE);
        }
        return this.simplify(raw);
      },
      poses(state) {
        const out = new Array<PiecePose>(pieces.length);
        for (let p = 0; p < pairs; p++) {
          const off = p * 24, idOff = p * 16;
          for (let k = 0; k < 12; k++) {
            const tp = state[off + k]!, bp = state[off + 12 + k]!;
            if (tp < 16) out[idOff + tp] = { meshId: idOff + tp, quat: sq1PieceQuat(tp, false, k) };
            if (bp < 16) out[idOff + bp] = { meshId: idOff + bp, quat: sq1PieceQuat(bp, true, k) };
          }
        }
        if (hasMid) {
          out[midLeftId] = { meshId: midLeftId, quat: Q_ID };
          out[midRightId] = { meshId: midRightId, quat: state[midIdx] ? SQ1_SLASH_Q : Q_ID };
        }
        for (let slot = 0; slot < 4; slot++) {
          const dp = state[diskIdx + slot]!;
          out[diskBaseId + dp] = { meshId: diskBaseId + dp, quat: diskSlotQuat[slot]! };
        }
        return out;
      },
      animFor(state, move) {
        if (move.kind === 'slash' || move.token === '/') {
          if (!canSlash(state)) return { axis: SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
          const moving: number[] = [diskBaseId + state[diskIdx + 1]!, diskBaseId + state[diskIdx + 3]!];
          if (hasMid) moving.push(midRightId);
          for (let p = 0; p < pairs; p++) {
            const off = p * 24, idOff = p * 16;
            for (let k = 0; k < 6; k++) {
              if (state[off + k]! < 16) moving.push(idOff + state[off + k]!);
              if (state[off + 12 + k]! < 16) moving.push(idOff + state[off + 12 + k]!);
            }
          }
          return { axis: SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
        }
        if (move.kind === 'disk') {
          const u = (move.u ?? 0) & 1, d = (move.d ?? 0) & 1;
          const topIds = u ? [diskBaseId + state[diskIdx]!, diskBaseId + state[diskIdx + 1]!] : [];
          const botIds = d ? [diskBaseId + state[diskIdx + 2]!, diskBaseId + state[diskIdx + 3]!] : [];
          if (u && d) {
            return {
              axis: [0, 1, 0], angle: -Math.PI, movingMeshIds: topIds,
              extra: { axis: [0, 1, 0], angle: Math.PI, movingMeshIds: botIds },
            };
          }
          if (u) return { axis: [0, 1, 0], angle: -Math.PI, movingMeshIds: topIds };
          if (d) return { axis: [0, 1, 0], angle: Math.PI, movingMeshIds: botIds };
          return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
        }
        const pIdx = pairOfKind(move.kind), off = pIdx * 24, idOff = pIdx * 16;
        const u = move.u ?? 0, d = move.d ?? 0;
        const topIds: number[] = [], botIds: number[] = [];
        for (let k = 0; k < 12; k++) {
          if (u !== 0 && state[off + k]! < 16) topIds.push(idOff + state[off + k]!);
          if (d !== 0 && state[off + 12 + k]! < 16) botIds.push(idOff + state[off + 12 + k]!);
        }
        if (u !== 0 && d !== 0) {
          return {
            axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds,
            extra: { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds },
          };
        }
        if (u !== 0) return { axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds };
        if (d !== 0) return { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds };
        return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
      },
      swipeCandidates(state, meshId) {
        const list: { move: Move; axis: Vec3; angle: number }[] = [];
        if (meshId >= diskBaseId) {
          const dp = meshId - diskBaseId;
          const slot = state.slice(diskIdx, diskIdx + 4).indexOf(dp);
          if (slot === 0 || slot === 1) {
            list.push({ move: sqDiskMove(1, 0), axis: [0, 1, 0], angle: -Math.PI });
            list.push({ move: sqDiskMove(1, 0), axis: [0, 1, 0], angle: Math.PI });
          } else if (slot === 2 || slot === 3) {
            list.push({ move: sqDiskMove(0, 1), axis: [0, 1, 0], angle: Math.PI });
            list.push({ move: sqDiskMove(0, 1), axis: [0, 1, 0], angle: -Math.PI });
          }
          if ((slot === 1 || slot === 3) && canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
          return list;
        }
        if (hasMid && meshId === midLeftId) return list;
        if (hasMid && meshId === midRightId) {
          if (canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
          return list;
        }
        const pIdx = Math.floor(meshId / 16), pid = meshId % 16, off = pIdx * 24;
        let inTop = -1, inBot = -1;
        for (let k = 0; k < 12; k++) {
          if (state[off + k] === pid) inTop = k;
          if (state[off + 12 + k] === pid) inBot = k;
        }
        if (inTop >= 0) {
          list.push({ move: sqMultiPairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
          list.push({ move: sqMultiPairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
          if (inTop < 6 && canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
        } else if (inBot >= 0) {
          list.push({ move: sqMultiPairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
          list.push({ move: sqMultiPairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
          if (inBot < 6 && canSlash(state)) {
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: Math.PI });
            list.push({ move: SQ1_SLASH_MOVE, axis: SQ1_SLASH_AXIS, angle: -Math.PI });
          }
        }
        return list;
      },
      serialize: s => s.join(','),
      deserialize(raw) {
        const arr = raw.split(',').map(Number);
        if (arr.length !== midIdx + 5 || (arr[midIdx] !== 0 && arr[midIdx] !== 1)) return null;
        for (let p = 0; p < pairs; p++) {
          if (!SQ1.deserialize([...arr.slice(p * 24, (p + 1) * 24), 0].join(','))) return null;
        }
        const ds = arr.slice(diskIdx, diskIdx + 4);
        if (new Set(ds).size !== 4 || ds.some(v => !Number.isInteger(v) || v < 0 || v >= 4)) return null;
        return arr;
      },
    };
  }

  // ---- 14. Skewb & Megaminx 2D Net Projection & Paint Validation ----------

  interface NetSlot3D {
    readonly face: number;
    readonly pos: Vec3;
    readonly normal: Vec3;
  }

  const SKEWB_FACE_BASES: readonly { normal: Vec3; right: Vec3; down: Vec3 }[] = [
    { normal: [0, 1, 0],  right: [1, 0, 0],  down: [0, 0, 1] },  // 0 U
    { normal: [1, 0, 0],  right: [0, 0, -1], down: [0, -1, 0] }, // 1 R
    { normal: [0, 0, 1],  right: [1, 0, 0],  down: [0, -1, 0] }, // 2 F
    { normal: [0, -1, 0], right: [1, 0, 0],  down: [0, 0, -1] }, // 3 D
    { normal: [-1, 0, 0], right: [0, 0, 1],  down: [0, -1, 0] }, // 4 L
    { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // 5 B
  ];

  const skewbNetSlots: readonly NetSlot3D[] = (() => {
    const out: NetSlot3D[] = [];
    // Order per face: 0=center, 1=TL, 2=TR, 3=BR, 4=BL
    const offsets: readonly [number, number][] = [[0, 0], [-0.72, -0.72], [0.72, -0.72], [0.72, 0.72], [-0.72, 0.72]];
    for (let f = 0; f < 6; f++) {
      const { normal, right, down } = SKEWB_FACE_BASES[f]!;
      for (const [ox, oy] of offsets) {
        const pos = vAdd(
          vScale(normal, SKEWB_S),
          vAdd(vScale(right, ox * SKEWB_S), vScale(down, oy * SKEWB_S)),
        );
        out.push({ face: f, pos, normal });
      }
    }
    return out;
  })();

  export function skewbNetColors(state: State): number[] {
    const worldStickers: { pos: Vec3; normal: Vec3; color: number }[] = [];
    for (let i = 0; i < SKEWB.pieces.length; i++) {
      const q = CUBE_GROUP.quats[state[i]!]!;
      for (const st of SKEWB.pieces[i]!.stickers) {
        worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
      }
    }
    return skewbNetSlots.map(sl => {
      let bestDist = Infinity, color = sl.face;
      for (const ws of worldStickers) {
        if (vDot(ws.normal, sl.normal) < 0.95) continue;
        const d = vLen(vSub(ws.pos, sl.pos));
        if (d < bestDist) { bestDist = d; color = ws.color; }
      }
      return color;
    });
  }

  export function skewbFromNetColors(colors: readonly number[]): { state?: State; error?: PyraPaintError } {
    if (colors.length !== 30 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 5)) {
      return { error: 'unpainted' };
    }
    const counts = [0, 0, 0, 0, 0, 0];
    for (const c of colors) counts[c]!++;
    if (counts.some(n => n !== 5)) return { error: 'count' };

    const sameNormal = (a: Vec3, b: Vec3) => vDot(a, b) > 0.95;
    const pieceSlotIdx = SKEWB.pieces.map(piece =>
      piece.stickers.map(st => {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < skewbNetSlots.length; k++) {
          if (vDot(st.normal, skewbNetSlots[k]!.normal) < 0.95) continue;
          const d = vLen(vSub(st.center, skewbNetSlots[k]!.pos));
          if (d < bestD) { bestD = d; best = k; }
        }
        return best;
      }),
    );

    const out = new Array<number>(SKEWB.pieces.length).fill(-1);
    const centerIds: number[] = [], cornerIds: number[] = [];
    for (let i = 0; i < SKEWB.pieces.length; i++) {
      if (SKEWB.pieces[i]!.stickers.length === 1) centerIds.push(i);
      else cornerIds.push(i);
    }

    // Match 6 centers
    const centerPerm: number[] = [];
    for (let ci = 0; ci < centerIds.length; ci++) {
      const id = centerIds[ci]!;
      const homeColor = SKEWB.pieces[id]!.stickers[0]!.color;
      const targetIdx = centerIds.findIndex(other => colors[pieceSlotIdx[other]![0]!] === homeColor);
      if (targetIdx < 0) return { error: 'piece' };
      centerPerm.push(targetIdx);
      const targetNormal = skewbNetSlots[pieceSlotIdx[centerIds[targetIdx]!]![0]!]!.normal;
      const r = CUBE_GROUP.quats.findIndex(q => sameNormal(qRot(q, SKEWB.pieces[id]!.stickers[0]!.normal), targetNormal));
      if (r < 0) return { error: 'piece' };
      out[id] = r;
    }
    if (new Set(centerPerm).size !== 6) return { error: 'duplicate' };
    if (Rubik.parity(centerPerm) !== 0) return { error: 'parity' };

    // Match 8 corners (each has 3 stickers)
    const cornerPerm: number[] = [];
    const orbitPos: number[] = [], orbitNeg: number[] = [];
    const signOf = (c: Vec3) => (c[0] * c[1] * c[2] >= 0 ? 1 : -1);
    for (let si = 0; si < cornerIds.length; si++) {
      const slotId = cornerIds[si]!;
      const want = pieceSlotIdx[slotId]!.map(idx => ({ normal: skewbNetSlots[idx]!.normal, color: colors[idx]! }));
      let matchedHome = -1, matchedRot = -1;
      for (let hi = 0; hi < cornerIds.length; hi++) {
        const hp = SKEWB.pieces[cornerIds[hi]!]!;
        const r = CUBE_GROUP.quats.findIndex(q =>
          hp.stickers.every(st => {
            const wn = qRot(q, st.normal);
            return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
          }),
        );
        if (r >= 0) { matchedHome = hi; matchedRot = r; break; }
      }
      if (matchedHome < 0) return { error: 'piece' };
      if (signOf(SKEWB.pieces[cornerIds[matchedHome]!]!.homeCenter) !== signOf(SKEWB.pieces[slotId]!.homeCenter)) {
        return { error: 'parity' };
      }
      cornerPerm.push(matchedHome);
      if (signOf(SKEWB.pieces[slotId]!.homeCenter) > 0) orbitPos.push(matchedHome);
      else orbitNeg.push(matchedHome);
      out[cornerIds[matchedHome]!] = matchedRot;
    }
    if (new Set(cornerPerm).size !== 8) return { error: 'duplicate' };
    const rankPerm = (arr: number[]) => {
      const sorted = arr.slice().sort((a, b) => a - b);
      return arr.map(v => sorted.indexOf(v));
    };
    if (Rubik.parity(rankPerm(orbitPos)) !== 0 || Rubik.parity(rankPerm(orbitNeg)) !== 0) {
      return { error: 'parity' };
    }
    return { state: out };
  }

  // Megaminx 12-face x 11-sticker 2D net slots (0=center, 1..5=edges CCW, 6..10=corners CCW)
  const megaNetSlots: readonly NetSlot3D[] = (() => {
    const out: NetSlot3D[] = [];
    for (let f = 0; f < 12; f++) {
      const n = MEGA_NORMALS[f]!;
      const ref: Vec3 = f === 0 ? [0, 0, 1]
        : f === 6 ? [0, 0, -1]
          : f <= 5 ? MEGA_NORMALS[0]! : MEGA_NORMALS[6]!;
      const proj = vSub(ref, vScale(n, vDot(ref, n)));
      const uAx = vNorm(proj);
      const vAx = vCross(n, uAx);
      const neigh = Array.from({ length: 12 }, (_, j) => j)
        .filter(j => j !== f && vDot(n, MEGA_NORMALS[j]!) > 0.4)
        .sort((a, b) => {
          const da = MEGA_NORMALS[a]!, db = MEGA_NORMALS[b]!;
          const angA = (Math.atan2(vDot(da, vAx), vDot(da, uAx)) + 2 * Math.PI) % (2 * Math.PI);
          const angB = (Math.atan2(vDot(db, vAx), vDot(db, uAx)) + 2 * Math.PI) % (2 * Math.PI);
          return angA - angB;
        });
      const faceCenter = vScale(n, MEGA_R);
      out.push({ face: f, pos: faceCenter, normal: n });
      const edgeDir = (j: number) => {
        const d = vSub(MEGA_NORMALS[j]!, vScale(n, vDot(MEGA_NORMALS[j]!, n)));
        return vNorm(d);
      };
      // 5 edges (slots 1..5)
      for (let k = 0; k < 5; k++) {
        out.push({ face: f, pos: vAdd(faceCenter, vScale(edgeDir(neigh[k]!), 0.56 * MEGA_R)), normal: n });
      }
      // 5 corners (slots 6..10) between neigh[k] and neigh[(k+1)%5]
      for (let k = 0; k < 5; k++) {
        const cDir = vNorm(vAdd(edgeDir(neigh[k]!), edgeDir(neigh[(k + 1) % 5]!)));
        out.push({ face: f, pos: vAdd(faceCenter, vScale(cDir, 0.72 * MEGA_R)), normal: n });
      }
    }
    return out;
  })();

  export function megaNetColors(state: State): number[] {
    const worldStickers: { pos: Vec3; normal: Vec3; color: number }[] = [];
    for (let i = 0; i < MEGAMINX.pieces.length; i++) {
      const q = ICOSA_GROUP.quats[state[i]!]!;
      for (const st of MEGAMINX.pieces[i]!.stickers) {
        worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
      }
    }
    return megaNetSlots.map(sl => {
      let bestDist = Infinity, color = sl.face;
      for (const ws of worldStickers) {
        if (vDot(ws.normal, sl.normal) < 0.95) continue;
        const d = vLen(vSub(ws.pos, sl.pos));
        if (d < bestDist) { bestDist = d; color = ws.color; }
      }
      return color;
    });
  }

  export function megaFromNetColors(colors: readonly number[]): { state?: State; error?: PyraPaintError } {
    if (colors.length !== 132 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 11)) {
      return { error: 'unpainted' };
    }
    const counts = new Array<number>(12).fill(0);
    for (const c of colors) counts[c]!++;
    if (counts.some(n => n !== 11)) return { error: 'count' };

    const sameNormal = (a: Vec3, b: Vec3) => vDot(a, b) > 0.95;
    const pieceSlotIdx = MEGAMINX.pieces.map(piece =>
      piece.stickers.map(st => {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < megaNetSlots.length; k++) {
          if (vDot(st.normal, megaNetSlots[k]!.normal) < 0.95) continue;
          const d = vLen(vSub(st.center, megaNetSlots[k]!.pos));
          if (d < bestD) { bestD = d; best = k; }
        }
        return best;
      }),
    );

    // 1. Find global ICOSA_GROUP rotation matching all 12 fixed centers
    const centerIds: number[] = [], edgeIds: number[] = [], cornerIds: number[] = [];
    for (let i = 0; i < MEGAMINX.pieces.length; i++) {
      const len = MEGAMINX.pieces[i]!.stickers.length;
      if (len === 1) centerIds.push(i);
      else if (len === 2) edgeIds.push(i);
      else cornerIds.push(i);
    }
    const centerRot = ICOSA_GROUP.quats.findIndex(q =>
      centerIds.every(id => {
        const st = MEGAMINX.pieces[id]!.stickers[0]!;
        const wn = qRot(q, st.normal);
        const faceIdx = MEGA_NORMALS.findIndex(n => sameNormal(n, wn));
        return faceIdx >= 0 && colors[faceIdx * 11] === st.color;
      }),
    );
    if (centerRot < 0) return { error: 'piece' };

    const out = new Array<number>(MEGAMINX.pieces.length).fill(-1);
    for (const id of centerIds) out[id] = centerRot;

    // 2. Match 30 edges (2 stickers each) & 20 corners (3 stickers each)
    const matchGroup = (ids: readonly number[]): { perm?: number[]; error?: PyraPaintError } => {
      const perm: number[] = [];
      for (let si = 0; si < ids.length; si++) {
        const slotId = ids[si]!;
        const want = pieceSlotIdx[slotId]!.map(idx => ({ normal: megaNetSlots[idx]!.normal, color: colors[idx]! }));
        let matchedHome = -1, matchedRot = -1;
        for (let hi = 0; hi < ids.length; hi++) {
          const hp = MEGAMINX.pieces[ids[hi]!]!;
          // Quick color-set filter before scanning ICOSA_GROUP (60 quats)
          if (!hp.stickers.every(st => want.some(w => w.color === st.color))) continue;
          const r = ICOSA_GROUP.quats.findIndex(q =>
            hp.stickers.every(st => {
              const wn = qRot(q, st.normal);
              return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
            }),
          );
          if (r >= 0) { matchedHome = hi; matchedRot = r; break; }
        }
        if (matchedHome < 0) return { error: 'piece' };
        perm.push(matchedHome);
        out[ids[matchedHome]!] = matchedRot;
      }
      if (new Set(perm).size !== ids.length) return { error: 'duplicate' };
      if (Rubik.parity(perm) !== 0) return { error: 'parity' };
      return { perm };
    };

    const eRes = matchGroup(edgeIds);
    if (eRes.error) return { error: eRes.error };
    const cRes = matchGroup(cornerIds);
    if (cRes.error) return { error: cRes.error };
    return { state: out };
  }

  const dynamicCache = new Map<PuzzleId, PuzzleAdapter>();
  export function getPuzzle(id: PuzzleId): PuzzleAdapter {
    const cached = dynamicCache.get(id);
    if (cached) return cached;
    let built: PuzzleAdapter;
    switch (id) {
      case 'pyraminx': built = PYRAMINX; break;
      case 'pyra2': built = makePyraAdapter(2); break;
      case 'pyra4': built = makePyraAdapter(4); break;
      case 'pyra5': built = makePyraAdapter(5); break;
      case 'mastermorphix': built = MASTERMORPHIX; break;
      case 'morph2': built = makeMorphAdapter(2); break;
      case 'morph4': built = makeMorphAdapter(4); break;
      case 'morph5': built = makeMorphAdapter(5); break;
      case 'skewb': built = SKEWB; break;
      case 'sq0_2': built = makeSq0Adapter(2); break;
      case 'sq0_3': built = makeSq0Adapter(3); break;
      case 'sq0_4': built = makeSq0Adapter(4); break;
      case 'sq0_5': built = makeSq0Adapter(5); break;
      case 'sq0_6': built = makeSq0Adapter(6); break;
      case 'sq1': built = SQ1; break;
      case 'sq2':
      case 'sq1_2': built = SQ2; break;
      case 'sq4':
      case 'sq1_4': built = SQ4; break;
      case 'sq1_5': built = makeSqMultiAdapter('sq1', 5); break;
      case 'sq1_6': built = makeSqMultiAdapter('sq1', 6); break;
      case 'sq2_2': built = makeSqMultiAdapter('sq2', 2); break;
      case 'sq2_3': built = makeSqMultiAdapter('sq2', 3); break;
      case 'sq2_4': built = makeSqMultiAdapter('sq2', 4); break;
      case 'sq2_5': built = makeSqMultiAdapter('sq2', 5); break;
      case 'sq2_6': built = makeSqMultiAdapter('sq2', 6); break;
      case 'ssq_2': built = makeSuperSqAdapter(2); break;
      case 'ssq_3': built = makeSuperSqAdapter(3); break;
      case 'ssq_4': built = makeSuperSqAdapter(4); break;
      case 'ssq_5': built = makeSuperSqAdapter(5); break;
      case 'ssq_6': built = makeSuperSqAdapter(6); break;
      case 'mirror': built = MIRROR; break;
      case 'megaminx': built = MEGAMINX; break;
      case 'gear': built = GEAR; break;
      case 'gearcyl': built = GEARCYL; break;
      case 'gearball': built = GEARBALL; break;
    }
    dynamicCache.set(id, built);
    return built;
  }

  export const PUZZLES: Record<string, PuzzleAdapter> = {
    pyraminx: PYRAMINX,
    mastermorphix: MASTERMORPHIX,
    skewb: SKEWB,
    sq1: SQ1,
    sq2: SQ2,
    sq4: SQ4,
    mirror: MIRROR,
    megaminx: MEGAMINX,
    gear: GEAR,
    gearcyl: GEARCYL,
    gearball: GEARBALL,
  };
}
