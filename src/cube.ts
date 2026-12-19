// NxNxN Rubik's cube model: facelet state, move notation parser and validation.
//
// Facelet layout follows Kociemba's convention (URFDLB order, N² stickers per face):
//   U: viewed from above, B at the top         R: viewed from the right, U at the top
//   F: viewed from the front, U at the top     D: viewed from below, F at the top
//   L: viewed from the left, U at the top      B: viewed from the back, U at the top
// World axes: +x = R, +y = U, +z = F. Colors are indexed by their home face (0..5 = U R F D L B).
namespace Rubik {
  export const FACES = 'URFDLB';
  export type Vec = readonly [number, number, number];
  export type State = readonly number[];

  export interface Move {
    /** Canonical base name, e.g. `R`, `Rw`, `M`, `x`. */
    readonly base: string;
    /** 1 = clockwise, 2 = half turn, 3 = counter-clockwise. */
    readonly turns: 1 | 2 | 3;
  }

  export const A_PERM = "R' F R' B2 R F' R' B2 R2";
  export const U_PERM = "R2 U R U R' U' R' U' R' U R'";
  export type SolveMethod = 'layer' | 'reduction' | 'fast';
  export function solveMethods(n: number): readonly SolveMethod[] {
    return n < 4 ? ['layer', 'fast'] : ['layer', 'reduction', 'fast'];
  }

  export const MAX_ORDER = 17;
  export function validOrder(n: number): boolean {
    return Number.isInteger(n) && n >= 2 && n <= MAX_ORDER;
  }
  export const orderOf = (state: State) => Math.sqrt(state.length / 6);
  export const BASES = [...FACES, ...Array.from(FACES, f => f + 'w'), ...'MESxyz'];
  type Axis = 0 | 1 | 2;
  const axisOf = (face: string): Axis => 'RLMx'.includes(face) ? 0 : 'UDEy'.includes(face) ? 1 : 2;
  const dirOf = (face: string) => 'LDBME'.includes(face) ? 1 : -1;

  /** Single-layer moves count from the closer face. Half-integer coordinates
   * keep even cubes symmetric about zero without a fictitious middle layer. */
  export function layerTurn(axis: Axis, layer: number, sign: number, n = 3): Move {
    const depth = (n + 1) / 2 - Math.abs(layer);
    const face = (layer === 0 ? 'MES' : layer > 0 ? 'RUF' : 'LDB')[axis]!;
    const base = layer === 0 || depth === 1 ? face : depth + face;
    return { base, turns: dirOf(face) === sign ? 1 : 3 };
  }

  // ---- Facelet geometry ---------------------------------------------------

  export const FACE_FRAMES: readonly { n: Vec; right: Vec; down: Vec }[] = [
    { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },    // U
    { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },  // R
    { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },   // F
    { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },  // D
    { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },  // L
    { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // B
  ];

  export interface Facelet { readonly pos: Vec; readonly normal: Vec }

  const key = (p: Vec, n: Vec) => p.join(',') + '|' + n.join(',');
  interface Geometry {
    faces: Facelet[];
    index: Map<string, number>;
    perms: Map<string, Uint16Array>;
  }
  const spins = new WeakMap<Uint16Array, Uint8Array>();
  const affected = new WeakMap<Uint16Array, Uint16Array>();
  const geometries = new Map<number, Geometry>();
  function geometry(order: number): Geometry {
    const cached = geometries.get(order);
    if (cached) return cached;
    if (!validOrder(order)) throw new RangeError('Invalid cube order');
    const faces: Facelet[] = [];
    const r = (order - 1) / 2;
    for (const { n, right, down } of FACE_FRAMES) {
      for (let i = 0; i < order * order; i++) {
        const col = i % order - r, row = Math.floor(i / order) - r;
        const coord = (a: Axis) => n[a] * r + col * right[a] + row * down[a];
        faces.push({ pos: [coord(0), coord(1), coord(2)], normal: n });
      }
    }
    const index = new Map(faces.map((f, i) => [key(f.pos, f.normal), i]));
    const g = { faces, index, perms: new Map<string, Uint16Array>() };
    geometries.set(order, g);
    return g;
  }
  export const facelets = (n: number): readonly Facelet[] => geometry(n).faces;
  export const FACELETS = facelets(3);

  /** Rotates a vector by `q` quarter turns about the given axis (right-hand rule). */
  export function rotate(v: Vec, axis: 0 | 1 | 2, q: number): Vec {
    let [x, y, z] = v;
    for (let i = 0; i < ((q % 4) + 4) % 4; i++) {
      if (axis === 0) [y, z] = [-z, y];
      else if (axis === 1) [x, z] = [z, -x];
      else [x, y] = [-y, x];
    }
    return [x + 0, y + 0, z + 0];
  }

  /** Signed quarter turns about +axis (2 for half turns, keeps the clockwise sign for animation). */
  export function quarterTurns(move: Move): number {
    return dirOf(move.base.replace(/^\d+/, '')[0]!) * (move.turns === 3 ? -1 : move.turns);
  }

  export function moveAxis(move: Move, n = 3): { axis: Axis; layers: number[] } {
    const face = move.base.replace(/^\d+/, '')[0]!;
    const axis = axisOf(face), r = (n - 1) / 2;
    if ('xyz'.includes(face)) return { axis, layers: Array.from({length: n}, (_, i) => i - r) };
    if ('MES'.includes(face)) return { axis, layers: n % 2 ? [0] : [-.5, .5] };
    const wide = move.base.endsWith('w');
    const depth = parseInt(move.base, 10) || (wide ? 2 : 1);
    if (depth > n) throw new RangeError('Layer outside cube');
    const layers = Array.from({length: wide ? depth : 1}, (_, i) =>
      dirOf(face) * (depth - 1 - i - r));
    return { axis, layers };
  }

  /** perm[i] = destination index of the sticker currently at i. */
  export function permutation(move: Move, n: number): Uint16Array {
    const { faces, index, perms } = geometry(n);
    const id = format([move]);
    const cached = perms.get(id);
    if (cached) return cached;
    const { axis, layers } = moveAxis(move, n);
    const q = quarterTurns(move);
    const perm = new Uint16Array(faces.length);
    const deltas = new Uint8Array(faces.length);
    const moved: number[] = [];
    const area = n * n;
    faces.forEach((f, i) => {
      if (!layers.includes(f.pos[axis])) { perm[i] = i; return; }
      moved.push(i);
      const dest = index.get(key(rotate(f.pos, axis, q), rotate(f.normal, axis, q)))!;
      perm[i] = dest;
      const right = rotate(FACE_FRAMES[Math.floor(i / area)]!.right, axis, q);
      const frame = FACE_FRAMES[Math.floor(dest / area)]!;
      const dot = (v: Vec) => v[0] * right[0] + v[1] * right[1] + v[2] * right[2];
      deltas[i] = dot(frame.right) === 1 ? 0 : dot(frame.down) === 1 ? 1 : dot(frame.right) === -1 ? 2 : 3;
    });
    spins.set(perm, deltas);
    affected.set(perm, Uint16Array.from(moved));
    perms.set(id, perm);
    return perm;
  }

  // Plain colors are 0..5. Arrow stickers use 6 + 6 * clockwise quarter turns + color.
  export const angle = (v: number) => Math.floor(v / 6) - 1;
  export const directed = (s: State) => s[0]! >= 6 && s.every(v => v >= 6 && v < 30);
  export const sticker = (color: number, direction: number) => color + 6 * (1 + direction % 4);

  export function solved(n = 3, arrows = false): number[] {
    if (!validOrder(n)) throw new RangeError('Invalid cube order');
    return Array.from({ length: 6 * n * n }, (_, i) => (arrows ? 6 : 0) + Math.floor(i / (n * n)));
  }

  export function applyMove(state: State, move: Move): number[] {
    const perm = permutation(move, orderOf(state));
    const next = new Array<number>(state.length);
    const delta = directed(state) ? spins.get(perm) : undefined;
    for (let i = 0; i < state.length; i++) {
      const v = state[i]!;
      const rotated = delta ? v + 6 * delta[i]! : v;
      next[perm[i]!] = delta && rotated >= 30 ? rotated - 24 : rotated;
    }
    return next;
  }

  export function applyMoves(state: State, moves: readonly Move[]): number[] {
    if (moves.length < 2) return moves.length ? applyMove(state, moves[0]!) : state.slice();
    // A high-order solution can contain thousands of slice turns. Only copy
    // the selected stickers, including centers that rotate in place.
    const n = orderOf(state), arrows = directed(state);
    const result = state.slice(), scratch = new Array<number>(state.length);
    for (const move of moves) {
      const perm = permutation(move, n);
      const ids = affected.get(perm)!;
      const delta = arrows ? spins.get(perm)! : undefined;
      for (let i = 0; i < ids.length; i++) scratch[i] = result[ids[i]!]!;
      for (let i = 0; i < ids.length; i++) {
        const src = ids[i]!;
        const value = scratch[i]! + (delta ? 6 * delta[src]! : 0);
        result[perm[src]!] = delta && value >= 30 ? value - 24 : value;
      }
    }
    return result;
  }

  export function isSolved(state: State): boolean {
    const area = state.length / 6;
    for (let i = 0; i < state.length; i++) if (state[i] !== state[i - i % area]) return false;
    if (!directed(state)) return true;
    const centers = Array.from({ length: 6 }, (_, f) => state[f * area]!);
    const orientation = ORIENTATIONS.get(centers.map(c => c % 6).join(''));
    return !!orientation && centers.every((c, f) => c === orientation.sample[f * 9]!);
  }

  export function invert(moves: readonly Move[]): Move[] {
    return moves.slice().reverse().map(m => ({ base: m.base, turns: (4 - m.turns) as 1 | 2 | 3 }));
  }

  /** Facelet string relative to the current centers (input format for Kociemba solvers). */
  export function toFaceletString(state: State): string {
    const faceOf = new Array<number>(6);
    for (let f = 0; f < 6; f++) faceOf[state[f * 9 + 4]!] = f;
    return state.map(c => FACES[faceOf[c]!]).join('');
  }

  export function toColorString(state: State): string {
    return state.map(c => c < 0 ? '.' : FACES[c % 6]! + (c >= 6 ? angle(c) : '')).join('');
  }

  /** Parses a 6N²-char URFDLB string (`.`/`?`/`-` = unpainted, returned as -1). */
  export function parseColorString(text: string, n = 3, arrows = false): number[] | null {
    const clean = text.replace(/\s+/g, '').toUpperCase();
    if (!validOrder(n)) return null;
    const out: number[] = [];
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i]!;
      if ('.?-'.includes(ch)) { out.push(-1); continue; }
      const c = FACES.indexOf(ch);
      if (c < 0) return null;
      if (arrows) {
        if (!/[0-3]/.test(clean[++i] ?? '')) return null;
        out.push(sticker(c, Number(clean[i])));
      } else out.push(c);
    }
    return out.length === 6 * n * n ? out : null;
  }

  // ---- Notation -----------------------------------------------------------

  export function format(moves: readonly Move[]): string {
    return moves.map(m => m.base + (m.turns === 2 ? '2' : m.turns === 3 ? "'" : '')).join(' ');
  }

  export type ParseResult =
    | { readonly ok: true; readonly moves: Move[] }
    | { readonly ok: false; readonly index: number; readonly token: string };

  const WIDE_LOWER: Record<string, string> = { r: 'Rw', l: 'Lw', u: 'Uw', d: 'Dw', f: 'Fw', b: 'Bw' };

  /**
   * Parses standard notation: `R U R' U'`, `R2`, `Rw`/`r`, `M E S`, `x y z`,
   * repetition suffixes (`R3`, `U2'`) and groups like `(R U R' U')3` or `[R U]'`.
   */
  export function parse(input: string, n = 3, limit = 1000): ParseResult {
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

    function sequence(depth: number): ParseResult {
      const out: Move[] = [];
      for (;;) {
        skip();
        if (i >= text.length) return { ok: true, moves: out };
        let ch = text[i]!;
        if (ch === ')' || ch === ']') {
          if (depth === 0) return fail(i);
          return { ok: true, moves: out };
        }
        if (ch === '(' || ch === '[') {
          if (depth >= 16) return fail(i);
          const close = ch === '(' ? ')' : ']';
          const start = i++;
          const inner = sequence(depth + 1);
          if (!inner.ok) return inner;
          if (text[i] !== close) return fail(start);
          i++;
          const { count, prime } = suffix();
          if (count > 99 || out.length + count * inner.moves.length > limit) return fail(start);
          const seq = prime ? invert(inner.moves) : inner.moves;
          for (let k = 0; k < count; k++) out.push(...seq);
          continue;
        }
        const start = i;
        const prefix = /^\d+/.exec(text.slice(i))?.[0];
        if (prefix) {
          i += prefix.length;
          ch = text[i]!;
          if (!ch || !'URFDLB'.includes(ch) || prefix[0] === '0' || Number(prefix) > n) return fail(start);
        }
        let base: string | undefined;
        if ('URFDLB'.includes(ch)) {
          i++;
          if (text[i] === 'w') { i++; base = ch + 'w'; }
          else base = ch;
        } else if (WIDE_LOWER[ch]) { i++; base = WIDE_LOWER[ch]; }
        else if ('xyz'.includes(ch) || (n > 2 && 'MES'.includes(ch))) { i++; base = ch; }
        else return fail(start);
        const { count, prime } = suffix();
        if (count > 99) return fail(start);
        const q = ((count % 4) * (prime ? 3 : 1)) % 4;
        if (q && out.length >= limit) return fail(start);
        if (prefix) base = prefix + base;
        if (q !== 0) out.push({ base: base!, turns: q as 1 | 2 | 3 });
      }
    }
    return sequence(0);
  }

  /** Merges consecutive moves of the same base (`R R` → `R2`, `R R'` → nothing). */
  export function simplify(moves: readonly Move[]): Move[] {
    const out: Move[] = [];
    for (const m of moves) {
      const last = out[out.length - 1];
      if (last && last.base === m.base) {
        const q = (last.turns + m.turns) % 4;
        out.pop();
        if (q) out.push({ base: m.base, turns: q as 1 | 2 | 3 });
      } else out.push(m);
    }
    return out;
  }

  /** Alternate axes and include inner layers on higher orders. */
  export function scrambleFor(n: number, rand: () => number = Math.random): Move[] {
    return randomScramble(n === 2 ? 12 : n === 3 ? 25 : n * 9, rand, n);
  }
  export function randomScramble(length = 25, rand: () => number = Math.random, n = 3): Move[] {
    const out: Move[] = [];
    let axis = Math.floor(rand() * 3);
    for (let i = 0; i < length; i++) {
      axis = (axis + 1 + Math.floor(rand() * 2)) % 3;
      const face = (rand() < .5 ? 'RUF' : 'LDB')[axis]!;
      const width = 1 + Math.floor(rand() * Math.floor(n / 2));
      const base = width === 1 ? face : (width === 2 ? '' : String(width)) + face + 'w';
      out.push({ base, turns: (1 + Math.floor(rand() * 3)) as 1 | 2 | 3 });
    }
    return out;
  }

  // ---- Validation ---------------------------------------------------------

  const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
  export const CORNER_FACELETS = [
    [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
    [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
  ] as const;
  export const CORNER_COLORS = [
    [U, R, F], [U, F, L], [U, L, B], [U, B, R],
    [D, F, R], [D, L, F], [D, B, L], [D, R, B],
  ] as const;
  export const EDGE_FACELETS = [
    [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
    [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
  ] as const;
  export const EDGE_COLORS = [
    [U, R], [U, F], [U, L], [U, B], [D, R], [D, F],
    [D, L], [D, B], [F, R], [F, L], [B, L], [B, R],
  ] as const;

  export type ValidationError = 'unpainted' | 'count' | 'centers' | 'piece' | 'duplicate' | 'twist' | 'flip' | 'parity' | 'direction';

  export function parity(perm: readonly number[]): number {
    let p = 0;
    for (let i = 0; i < perm.length; i++)
      for (let j = i + 1; j < perm.length; j++) if (perm[i]! > perm[j]!) p ^= 1;
    return p;
  }

  /** Checks whether a color layout is a reachable cube state. Centers may be in any rotated orientation. */
  function validateCore(colors: readonly number[]): ValidationError | null {
    if (colors.length !== 54 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 5)) return 'unpainted';
    const counts = [0, 0, 0, 0, 0, 0];
    for (const c of colors) counts[c]!++;
    if (counts.some(n => n !== 9)) return 'count';
    // Centers must form one of the 24 orientations of the solved cube.
    const centers = [0, 1, 2, 3, 4, 5].map(f => colors[f * 9 + 4]!);
    for (let f = 0; f < 3; f++) {
      const a = centers[f]!, b = centers[f + 3]!;
      if (Math.abs(a - b) !== 3) return 'centers';
    }
    if (!ORIENTATIONS.has(centers.join(''))) return 'centers';
    const faceOf = new Array<number>(6);
    centers.forEach((c, f) => { faceOf[c] = f; });
    const s = colors.map(c => faceOf[c]!);

    const cp: number[] = [], co: number[] = [];
    for (const fl of CORNER_FACELETS) {
      let ori = 0;
      while (ori < 3 && s[fl[ori]!] !== U && s[fl[ori]!] !== D) ori++;
      if (ori === 3) return 'piece';
      const c1 = s[fl[(ori + 1) % 3]!], c2 = s[fl[(ori + 2) % 3]!];
      const j = CORNER_COLORS.findIndex(cc => cc[0] === s[fl[ori]!] && cc[1] === c1 && cc[2] === c2);
      if (j < 0) return 'piece';
      cp.push(j); co.push(ori);
    }
    const ep: number[] = [], eo: number[] = [];
    for (const fl of EDGE_FACELETS) {
      const a = s[fl[0]], b = s[fl[1]];
      let j = EDGE_COLORS.findIndex(ec => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) { j = EDGE_COLORS.findIndex(ec => ec[0] === b && ec[1] === a); o = 1; }
      if (j < 0) return 'piece';
      ep.push(j); eo.push(o);
    }
    if (new Set(cp).size !== 8 || new Set(ep).size !== 12) return 'duplicate';
    if (co.reduce((a, b) => a + b, 0) % 3 !== 0) return 'twist';
    if (eo.reduce((a, b) => a + b, 0) % 2 !== 0) return 'flip';
    if (parity(cp) !== parity(ep)) return 'parity';
    return null;
  }

  const ORIENTATIONS = (() => {
    const seen = new Map<string, { sample: State; moves: Move[] }>();
    const queue: Move[][] = [[]];
    const rots: Move[] = [{ base: 'x', turns: 1 }, { base: 'y', turns: 1 }, { base: 'z', turns: 1 }];
    while (queue.length) {
      const moves = queue.shift()!;
      const s = applyMoves(solved(3, true), moves);
      const id = [0, 1, 2, 3, 4, 5].map(f => s[f * 9 + 4]! % 6).join('');
      if (seen.has(id)) continue;
      seen.set(id, { sample: s, moves });
      for (const r of rots) queue.push([...moves, r]);
    }
    return seen;
  })();

  // Extract the 3x3 skeleton. Even orders only contribute corners, so supply
  // fictitious edges whose permutation parity matches that of the corners.
  export function core(state: State): number[] {
    const n = orderOf(state), out = solved();
    for (let i = 0; i < 54; i++) {
      const row = Math.floor(i / 3) % 3, col = i % 3;
      if (!(n % 2) && (row === 1 || col === 1)) continue;
      out[i] = state[Math.floor(i / 9) * n * n + (row * n + col) * (n - 1) / 2]! % 6;
    }
    if (!(n % 2) && validateCore(out) === 'parity') [out[10], out[19]] = [out[19]!, out[10]!];
    return out;
  }

  export function normalize(state: State): Move[] {
    if (orderOf(state) % 2 === 0) return [];
    const sample = core(state);
    const id = Array.from({length: 6}, (_, f) => sample[f * 9 + 4]).join('');
    return invert(ORIENTATIONS.get(id)!.moves);
  }

  /** A movable center is identified by its color and its offset rotated
   * back to the original face frame. Its arrow determines that rotation. */
  export function homeIndex(i: number, value: number, n: number): number {
    let row = Math.floor(i / n) % n, col = i % n;
    for (let k = 0; k < angle(value); k++) [row, col] = [n - 1 - col, row];
    return value % 6 * n * n + row * n + col;
  }

  export interface Orbit {
    slots: number[];
    mates: number[];
    offsets: number[];
  }
  const orbitCache = new Map<number, Orbit[]>();
  /** Each non-central wing or center has 24 possible slots under rotations.
   * For wings, keep the other sticker of the same cubie alongside the slot. */
  export function orbits(n: number): Orbit[] {
    const cached = orbitCache.get(n);
    if (cached) return cached;
    const faces = facelets(n), r = (n - 1) / 2;
    const rotations = Array.from('xyz', base => permutation({base, turns: 1}, n));
    const at = new Map<string, number[]>();
    faces.forEach(({pos}, i) => {
      const id = pos.join(',');
      const group = at.get(id) ?? [];
      group.push(i);
      at.set(id, group);
    });
    const seen = new Set<number>(), result: Orbit[] = [];
    faces.forEach(({pos}, i) => {
      if (seen.has(i)) return;
      const offsets = pos.map(Math.abs).filter(x => x < r).sort((a,b) => b - a);
      if (!offsets[0]) return; // corner, central edge or fixed center
      const slots = [i], mates: number[] = [];
      seen.add(i);
      for (const index of slots) {
        if (offsets.length === 1) {
          const mate = at.get(faces[index]!.pos.join(','))!.find(j => j !== index)!;
          mates.push(mate);
          seen.add(mate);
        }
        for (const rot of rotations) {
          const next = rot[index]!;
          if (!seen.has(next)) { seen.add(next); slots.push(next); }
        }
      }
      result.push({slots, mates, offsets});
    });
    result.sort((a,b) => b.mates.length - a.mates.length);
    orbitCache.set(n, result);
    return result;
  }

  /** Destination slot for each piece. Identical unmarked centers are
   * interchangeable, so prefer keeping correct stickers in place. */
  export function destinations(state: State, orbit: Orbit): number[] {
    const { slots, mates } = orbit, n = orderOf(state), area = n * n;
    const arrows = directed(state);
    if (!mates.length && arrows) return slots.map(i => slots.indexOf(homeIndex(i, state[i]!, n)));
    const targets = slots.map((i, j) => Math.floor(i / area) * 6 + (mates.length ? Math.floor(mates[j]! / area) : 0));
    const keys = slots.map((i, j) => (state[i]! % 6) * 6 + (mates.length ? state[mates[j]!]! % 6 : 0));
    const dest = keys.map((v, j) => v === targets[j] ? j : -1);
    dest.forEach((d, j) => {
      if (d < 0) dest[j] = targets.findIndex((v, k) => v === keys[j] && !dest.includes(k));
    });
    if (!mates.length && parity(dest)) {
      const a = keys.findIndex((_, j) => dest[j] !== j);
      const b = keys.findIndex((v, j) => j !== a && v === keys[a]);
      if (b >= 0) [dest[a], dest[b]] = [dest[b]!, dest[a]!];
    }
    return dest;
  }

  export function validate(state: State): ValidationError | null {
    const n = orderOf(state), arrows = directed(state);
    if (!validOrder(n) || state.some(v => !Number.isInteger(v) || v < 0 || (!arrows && v > 5))) return 'unpainted';
    const counts = [0,0,0,0,0,0];
    for (const v of state) counts[v % 6]!++;
    if (counts.some(c => c !== n * n)) return 'count';
    const problem = validateCore(core(state));
    if (problem) return problem;
    const aligned = applyMoves(state, normalize(state));
    const corners = core(aligned);
    const cornerParity = parity(CORNER_FACELETS.map(fl => {
      const key = fl.map(i => corners[i]).sort().join('');
      return CORNER_COLORS.findIndex(triple => [...triple].sort().join('') === key);
    }));
    if (arrows) {
      const faces = facelets(n), homes = new Map<string, string>();
      let sum = 0;
      for (let i = 0; i < aligned.length; i++) {
        const id = faces[i]!.pos.join(',');
        const origin = faces[homeIndex(i, aligned[i]!, n)]!.pos.join(',');
        if (homes.has(id) && homes.get(id) !== origin) return 'direction';
        homes.set(id, origin);
        if (i % (n*n) === (n*n - 1) / 2) sum += angle(aligned[i]!);
      }
      if (n % 2 && sum % 2 !== cornerParity) return 'direction';
    }
    const oddWings = new Set<number>();
    for (const orbit of orbits(n)) {
      const dest = destinations(aligned, orbit);
      if (dest.includes(-1)) return arrows && !orbit.mates.length ? 'direction' : 'piece';
      if (new Set(dest).size !== 24) return 'duplicate';
      if (orbit.mates.length) {
        if (parity(dest)) oddWings.add(orbit.offsets[0]!);
      } else if (arrows) {
        // An outer quarter turn cycles four centers in every orbit. A slice
        // flips parity once per occurrence of its offset in this orbit.
        let expected = cornerParity;
        for (const offset of orbit.offsets) if (oddWings.has(offset)) expected ^= 1;
        if (parity(dest) !== expected) return 'parity';
      }
    }
    return null;
  }
}
