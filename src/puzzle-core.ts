namespace PuzzleCore {
  export type Difficulty = 'easy' | 'medium' | 'hard';
  export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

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
