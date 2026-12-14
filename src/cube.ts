// 3x3x3 Rubik's cube model: facelet state, move notation parser and validation.
//
// Facelet layout follows Kociemba's convention (URFDLB order, 9 stickers per face):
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

  interface MoveDef {
    readonly axis: 0 | 1 | 2;
    readonly layers: readonly number[];
    /** Quarter-turn direction about the +axis for a clockwise turn (right-hand rule). */
    readonly dir: 1 | -1;
  }

  const ALL = [-1, 0, 1] as const;
  const DEFS: Record<string, MoveDef> = {
    R: { axis: 0, layers: [1], dir: -1 }, L: { axis: 0, layers: [-1], dir: 1 }, M: { axis: 0, layers: [0], dir: 1 },
    Rw: { axis: 0, layers: [0, 1], dir: -1 }, Lw: { axis: 0, layers: [-1, 0], dir: 1 }, x: { axis: 0, layers: ALL, dir: -1 },
    U: { axis: 1, layers: [1], dir: -1 }, D: { axis: 1, layers: [-1], dir: 1 }, E: { axis: 1, layers: [0], dir: 1 },
    Uw: { axis: 1, layers: [0, 1], dir: -1 }, Dw: { axis: 1, layers: [-1, 0], dir: 1 }, y: { axis: 1, layers: ALL, dir: -1 },
    F: { axis: 2, layers: [1], dir: -1 }, B: { axis: 2, layers: [-1], dir: 1 }, S: { axis: 2, layers: [0], dir: -1 },
    Fw: { axis: 2, layers: [0, 1], dir: -1 }, Bw: { axis: 2, layers: [-1, 0], dir: 1 }, z: { axis: 2, layers: ALL, dir: -1 },
  };
  export const BASES: readonly string[] = Object.keys(DEFS);

  /** Convert a swipe along one projected tangent to an outer or middle layer turn. */
  export function layerTurn(axis: 0 | 1 | 2, layer: number, sign: number): Move {
    const base = BASES.find(name => {
      const def = DEFS[name]!;
      return def.axis === axis && def.layers.length === 1 && def.layers[0] === layer;
    })!;
    return { base, turns: DEFS[base]!.dir === sign ? 1 : 3 };
  }

  // ---- Facelet geometry ---------------------------------------------------

  const FACE_FRAMES: readonly { n: Vec; right: Vec; down: Vec }[] = [
    { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },    // U
    { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },  // R
    { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },   // F
    { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },  // D
    { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },  // L
    { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // B
  ];

  export interface Facelet { readonly pos: Vec; readonly normal: Vec }

  export const FACELETS: readonly Facelet[] = (() => {
    const out: Facelet[] = [];
    for (const { n, right, down } of FACE_FRAMES) {
      for (let i = 0; i < 9; i++) {
        const col = (i % 3) - 1, row = Math.floor(i / 3) - 1;
        const pos: Vec = [
          n[0] + col * right[0] + row * down[0],
          n[1] + col * right[1] + row * down[1],
          n[2] + col * right[2] + row * down[2],
        ];
        out.push({ pos, normal: n });
      }
    }
    return out;
  })();

  const key = (p: Vec, n: Vec) => p.join(',') + '|' + n.join(',');
  const INDEX = new Map(FACELETS.map((f, i) => [key(f.pos, f.normal), i]));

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
    const def = DEFS[move.base]!;
    return def.dir * (move.turns === 3 ? -1 : move.turns);
  }

  export function moveAxis(move: Move): { axis: 0 | 1 | 2; layers: readonly number[] } {
    const def = DEFS[move.base]!;
    return { axis: def.axis, layers: def.layers };
  }

  const PERMS = new Map<string, Int8Array>();
  /** perm[i] = destination index of the sticker currently at i. */
  function permutation(move: Move): Int8Array {
    const id = format([move]);
    const cached = PERMS.get(id);
    if (cached) return cached;
    const def = DEFS[move.base]!;
    const q = quarterTurns(move);
    const perm = new Int8Array(54);
    FACELETS.forEach((f, i) => {
      if (!def.layers.includes(f.pos[def.axis])) { perm[i] = i; return; }
      perm[i] = INDEX.get(key(rotate(f.pos, def.axis, q), rotate(f.normal, def.axis, q)))!;
    });
    PERMS.set(id, perm);
    return perm;
  }

  // ---- State helpers ------------------------------------------------------

  export function solved(): number[] {
    return Array.from({ length: 54 }, (_, i) => Math.floor(i / 9));
  }

  export function applyMove(state: State, move: Move): number[] {
    const perm = permutation(move);
    const next = new Array<number>(54);
    for (let i = 0; i < 54; i++) next[perm[i]!] = state[i]!;
    return next;
  }

  export function applyMoves(state: State, moves: readonly Move[]): number[] {
    let s = state.slice();
    for (const m of moves) s = applyMove(s, m);
    return s;
  }

  export function isSolved(state: State): boolean {
    for (let f = 0; f < 6; f++) {
      const c = state[f * 9]!;
      for (let i = 1; i < 9; i++) if (state[f * 9 + i] !== c) return false;
    }
    return true;
  }

  export function invert(moves: readonly Move[]): Move[] {
    return moves.slice().reverse().map(m => ({ base: m.base, turns: (4 - m.turns) as 1 | 2 | 3 }));
  }

  /** Whether the current orientation still has every center at its home face. */
  export function centersHome(state: State): boolean {
    for (let f = 0; f < 6; f++) if (state[f * 9 + 4] !== f) return false;
    return true;
  }

  /** Facelet string relative to the current centers (input format for Kociemba solvers). */
  export function toFaceletString(state: State): string {
    const faceOf = new Array<number>(6);
    for (let f = 0; f < 6; f++) faceOf[state[f * 9 + 4]!] = f;
    return state.map(c => FACES[faceOf[c]!]).join('');
  }

  export function toColorString(state: State): string {
    return state.map(c => c < 0 ? '.' : FACES[c]).join('');
  }

  /** Parses a 54-char URFDLB string (`.`/`?`/`-` = unpainted, returned as -1). */
  export function parseColorString(text: string): number[] | null {
    const clean = text.replace(/\s+/g, '').toUpperCase();
    if (clean.length !== 54) return null;
    const out: number[] = [];
    for (const ch of clean) {
      if (ch === '.' || ch === '?' || ch === '-') { out.push(-1); continue; }
      const c = FACES.indexOf(ch);
      if (c < 0) return null;
      out.push(c);
    }
    return out;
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
  export function parse(input: string, limit = 1000): ParseResult {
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
        const ch = text[i]!;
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
        let base: string | undefined;
        if ('URFDLB'.includes(ch)) {
          i++;
          if (text[i] === 'w') { i++; base = ch + 'w'; }
          else base = ch;
        } else if (WIDE_LOWER[ch]) { i++; base = WIDE_LOWER[ch]; }
        else if ('MESxyz'.includes(ch)) { i++; base = ch; }
        else return fail(start);
        const { count, prime } = suffix();
        if (count > 99) return fail(start);
        const q = ((count % 4) * (prime ? 3 : 1)) % 4;
        if (q && out.length >= limit) return fail(start);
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

  /** Random-move scramble without redundant same-axis sequences. */
  export function randomScramble(length = 25, rand: () => number = Math.random): Move[] {
    const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
    const axisOf = (f: string) => 'UD'.includes(f) ? 0 : 'RL'.includes(f) ? 1 : 2;
    const out: Move[] = [];
    while (out.length < length) {
      const f = faces[Math.floor(rand() * 6)]!;
      const last = out[out.length - 1], prev = out[out.length - 2];
      if (last && last.base === f) continue;
      if (last && prev && axisOf(last.base) === axisOf(f) && prev.base === f) continue;
      out.push({ base: f, turns: (1 + Math.floor(rand() * 3)) as 1 | 2 | 3 });
    }
    return out;
  }

  // ---- Validation ---------------------------------------------------------

  const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
  const CORNER_FACELETS = [
    [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
    [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
  ] as const;
  const CORNER_COLORS = [
    [U, R, F], [U, F, L], [U, L, B], [U, B, R],
    [D, F, R], [D, L, F], [D, B, L], [D, R, B],
  ] as const;
  const EDGE_FACELETS = [
    [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
    [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
  ] as const;
  const EDGE_COLORS = [
    [U, R], [U, F], [U, L], [U, B], [D, R], [D, F],
    [D, L], [D, B], [F, R], [F, L], [B, L], [B, R],
  ] as const;

  export type ValidationError = 'unpainted' | 'count' | 'centers' | 'piece' | 'duplicate' | 'twist' | 'flip' | 'parity';

  function parity(perm: readonly number[]): number {
    let p = 0;
    for (let i = 0; i < perm.length; i++)
      for (let j = i + 1; j < perm.length; j++) if (perm[i]! > perm[j]!) p ^= 1;
    return p;
  }

  /** Checks whether a color layout is a reachable cube state. Centers may be in any rotated orientation. */
  export function validate(colors: readonly number[]): ValidationError | null {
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

  const ORIENTATIONS: ReadonlySet<string> = (() => {
    const seen = new Set<string>();
    const queue = [solved()];
    const rots: Move[] = [{ base: 'x', turns: 1 }, { base: 'y', turns: 1 }, { base: 'z', turns: 1 }];
    while (queue.length) {
      const s = queue.pop()!;
      const id = [0, 1, 2, 3, 4, 5].map(f => s[f * 9 + 4]).join('');
      if (seen.has(id)) continue;
      seen.add(id);
      for (const r of rots) queue.push(applyMove(s, r));
    }
    return seen;
  })();
}
