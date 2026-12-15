// Models, 3D convex polyhedron clipper, and notation parsers for twisty puzzles:
// Pyraminx (金字塔), Mastermorphix (三阶粽子), Skewb (斜转), and Square-1 (SQ-1).
namespace Twisty {
  export type PuzzleId = 'pyraminx' | 'mastermorphix' | 'skewb' | 'sq1';
  export type Vec3 = readonly [number, number, number];
  export type Quat = readonly [number, number, number, number];
  export type State = readonly number[];

  export interface Move {
    readonly token: string;
    /** For SQ-1: 'slash' or 'ud'; for polyhedral puzzles: canonical base + suffix. */
    readonly kind?: 'slash' | 'ud';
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

  export const PUZZLES: Record<PuzzleId, PuzzleAdapter> = {
    pyraminx: PYRAMINX,
    mastermorphix: MASTERMORPHIX,
    skewb: SKEWB,
    sq1: SQ1,
  };
}
