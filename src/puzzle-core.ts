function hintText(zhCN: string, zhTW: string, en: string, ja: string): string {
  const lang = typeof document === 'undefined' ? 'en' : document.documentElement?.lang;
  switch (lang) {
    case 'zh-CN': return zhCN;
    case 'zh-TW': return zhTW;
    case 'ja': return ja;
    default: return en;
  }
}

namespace PuzzleCore {
  export type Difficulty = 'easy' | 'medium' | 'hard';
  export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

  // Class-based puzzles keep the board descriptor in game. The other
  // controllers store it alongside their marks, notes and elapsed time.
  export function initialBoard(opts: LaunchOptions, saved: unknown) {
    const record = (value: unknown): value is Record<string, unknown> =>
      !!value && typeof value === 'object' && !Array.isArray(value);
    const state = record(saved) ? saved : null;
    const board = record(state?.game) ? state.game : state;
    const difficulty = opts.difficulty ?? DIFFICULTIES.find(d => d === board?.difficulty) ?? 'easy';
    const fresh = opts.fresh || opts.difficulty !== undefined || opts.seed !== undefined;
    if (fresh || typeof board?.seed !== 'string' || !board.seed.trim()) {
      return { difficulty, seed: opts.seed, saved: null };
    }
    return { difficulty, seed: board.seed, saved: state };
  }

  export function savedTime(state: Record<string, unknown>) {
    return typeof state.elapsed === 'number' && Number.isFinite(state.elapsed) ? Math.max(0, state.elapsed) : 0;
  }

  export function openGame<T>(opts: LaunchOptions, saved: unknown, Engine: {
    new (difficulty: Difficulty, seed?: string): T;
    restore(value: unknown): T | null;
  }) {
    const initial = initialBoard(opts, saved);
    if (initial.saved) {
      const game = Engine.restore(initial.saved.game);
      if (game) return { game, elapsed: savedTime(initial.saved) };
    }
    return { game: new Engine(initial.difficulty, initial.seed), elapsed: 0 };
  }

  export function hashSeed(seed: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  export function createRng(seed: string): () => number {
    let s = hashSeed(seed);
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  export function randomSeed(length = 6): string {
    let out = '';
    for (let i = 0; i < length; i++) {
      out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)]!;
    }
    return out;
  }

  export function normalizeSeed(raw: string | undefined): string {
    if (!raw) return randomSeed();
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
    return cleaned || randomSeed();
  }

  export function shuffle<T>(items: T[], rng: () => number): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = items[i]!;
      items[i] = items[j]!;
      items[j] = tmp;
    }
    return items;
  }

  export function randInt(rng: () => number, min: number, max: number): number {
    return min + Math.floor(rng() * (max - min + 1));
  }

  // Given an impossible assumption, keep just the rules needed to refute it.
  // This is inclusion-minimal, not necessarily the shortest proof.
  export function minimalConflict<T>(rules: readonly T[], possible: (subset: T[]) => boolean): T[] {
    const proof = rules.slice();
    for (let i = proof.length - 1; i >= 0; i--) {
      const others = proof.filter((_, j) => i !== j);
      if (!possible(others)) proof.splice(i, 1);
    }
    return proof;
  }

  export function traceContradiction<T>(
    worlds: readonly number[],
    rules: readonly T[],
    allows: (rule: T, world: number) => boolean,
  ): { rule: T; remaining: number; eliminated: number[] }[] {
    const proof = minimalConflict(rules, subset =>
      worlds.some(world => subset.every(rule => allows(rule, world))),
    );
    let active = worlds;
    return proof.map(rule => {
      const eliminated: number[] = [];
      active = active.filter(world => {
        if (allows(rule, world)) return true;
        eliminated.push(world);
        return false;
      });
      return { rule, remaining: active.length, eliminated };
    });
  }

  export function generateLatinSquare(n: number, rng: () => number): number[] {
    const grid = new Array<number>(n * n).fill(0);
    const rowMask = new Int32Array(n);
    const colMask = new Int32Array(n);
    const digits: number[] = [];
    for (let d = 1; d <= n; d++) digits.push(d);

    function fill(idx: number): boolean {
      if (idx === n * n) return true;
      const r = Math.floor(idx / n);
      const c = idx % n;
      const used = rowMask[r]! | colMask[c]!;
      const order = shuffle(digits.slice(), rng);
      for (const d of order) {
        const bit = 1 << d;
        if (used & bit) continue;
        grid[idx] = d;
        rowMask[r] = rowMask[r]! | bit;
        colMask[c] = colMask[c]! | bit;
        if (fill(idx + 1)) return true;
        rowMask[r] = rowMask[r]! ^ bit;
        colMask[c] = colMask[c]! ^ bit;
      }
      grid[idx] = 0;
      return false;
    }

    fill(0);
    return grid;
  }

  export const DIRS4: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  export const DIRS8: readonly (readonly [number, number])[] = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  type Mark = 0 | 1 | 2;
  export type Stroke = readonly (readonly [index: number, previous: Mark])[];

  /** A drag edits the board in place, but only its final differences become
   * one undo step. Repeatedly crossing the same edge retains its first value. */
  export class StrokeHistory {
    private readonly steps: Stroke[] = [];
    private pending: Map<number, Mark> | null = null;

    get canUndo() { return this.steps.length > 0; }
    get drawing() { return this.pending !== null; }

    begin() {
      this.pending = new Map();
    }

    record(index: number, previous: Mark) {
      if (!this.pending) this.steps.push([[index, previous]]);
      else if (!this.pending.has(index)) this.pending.set(index, previous);
    }

    finish(board: Mark[], commit: boolean): boolean {
      const pending = this.pending;
      this.pending = null;
      if (!pending) return false;
      if (!commit) {
        for (const [index, previous] of pending) board[index] = previous;
        return false;
      }
      const changes = [...pending].filter(([index, previous]) => board[index] !== previous);
      if (!changes.length) return false;
      this.steps.push(changes);
      return true;
    }

    undo(board: Mark[]): boolean {
      const changes = this.steps.pop();
      if (!changes) return false;
      for (const [index, previous] of changes) board[index] = previous;
      return true;
    }

    reset() {
      this.steps.length = 0;
      this.pending = null;
    }

    snapshot(limit: number): readonly Stroke[] {
      return this.steps.slice(-limit);
    }

    restore(raw: unknown, size: number, locked?: (index: number) => boolean) {
      if (!Array.isArray(raw)) return;
      for (const stroke of raw) {
        if (!Array.isArray(stroke) || !stroke.length || stroke.length > size) return;
        if (!stroke.every(entry => Array.isArray(entry) && entry.length === 2 &&
          Number.isInteger(entry[0]) && entry[0] >= 0 && entry[0] < size && !locked?.(entry[0]) &&
          (entry[1] === 0 || entry[1] === 1 || entry[1] === 2))) return;
        this.steps.push(stroke);
      }
    }
  }

  export class UnionFind {
    private readonly parent: Int32Array;
    private readonly rank: Uint8Array;
    components: number;

    constructor(size: number) {
      this.parent = new Int32Array(size);
      this.rank = new Uint8Array(size);
      this.components = size;
      for (let i = 0; i < size; i++) this.parent[i] = i;
    }

    find(x: number): number {
      let r = x;
      while (this.parent[r] !== r) r = this.parent[r]!;
      let cur = x;
      while (cur !== r) {
        const next = this.parent[cur]!;
        this.parent[cur] = r;
        cur = next;
      }
      return r;
    }

    union(a: number, b: number): boolean {
      const ra = this.find(a);
      const rb = this.find(b);
      if (ra === rb) return false;
      const rka = this.rank[ra]!;
      const rkb = this.rank[rb]!;
      if (rka < rkb) this.parent[ra] = rb;
      else if (rka > rkb) this.parent[rb] = ra;
      else {
        this.parent[rb] = ra;
        this.rank[ra] = rka + 1;
      }
      this.components--;
      return true;
    }
  }
}
