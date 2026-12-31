namespace Dominosa {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export interface Pair {
    readonly a: number; // cell index (smaller)
    readonly b: number; // cell index (larger)
  }

  export interface Puzzle {
    readonly maxNum: number; // 3, 4, 5
    readonly width: number;  // maxNum + 2
    readonly height: number; // maxNum + 1
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly grid: readonly number[]; // 0..maxNum
    readonly solution: readonly Pair[];
  }

  export interface Hint extends CountHints.Hint {
    readonly a: number;
    readonly b: number;
    readonly action: 'pair' | 'split';
  }

  export interface Status {
    readonly duplicateCell: readonly boolean[];
    readonly pairCount: number;
    readonly targetPairs: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly partner: readonly number[]; // -1 if unpaired, else partner cell index
    readonly barriers: readonly number[]; // edge keys
    readonly history: readonly { partner: readonly number[]; barriers: readonly number[] }[];
  }

  const SIZES: Record<Difficulty, { maxNum: number }> = {
    easy:   { maxNum: 3 }, // 4x5, 10 dominoes
    medium: { maxNum: 4 }, // 5x6, 15 dominoes
    hard:   { maxNum: 5 }, // 6x7, 21 dominoes
  };

  function dominoType(v1: number, v2: number, maxNum: number): number {
    const lo = Math.min(v1, v2);
    const hi = Math.max(v1, v2);
    return lo * (maxNum + 1) + hi;
  }

  export function edgeKey(a: number, b: number): number {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return lo * 1000 + hi;
  }

  function randomTiling(w: number, h: number, rng: () => number): Pair[] {
    const n = w * h;
    // Start with horizontal tiling (w is even when maxNum is even, else tile vertically!)
    const partner = new Int32Array(n).fill(-1);
    if (w % 2 === 0) {
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c += 2) {
          const a = r * w + c;
          const b = a + 1;
          partner[a] = b;
          partner[b] = a;
        }
      }
    } else {
      for (let r = 0; r < h; r += 2) {
        for (let c = 0; c < w; c++) {
          const a = r * w + c;
          const b = a + w;
          partner[a] = b;
          partner[b] = a;
        }
      }
    }

    // Markov chain 2x2 flip moves to randomize tiling cleanly
    for (let step = 0; step < w * h * 25; step++) {
      const r = Math.floor(rng() * (h - 1));
      const c = Math.floor(rng() * (w - 1));
      const tl = r * w + c;
      const tr = tl + 1;
      const bl = tl + w;
      const br = bl + 1;
      if (partner[tl] === tr && partner[bl] === br) {
        partner[tl] = bl; partner[bl] = tl;
        partner[tr] = br; partner[br] = tr;
      } else if (partner[tl] === bl && partner[tr] === br) {
        partner[tl] = tr; partner[tr] = tl;
        partner[bl] = br; partner[br] = bl;
      }
    }

    const pairs: Pair[] = [];
    for (let i = 0; i < n; i++) {
      const p = partner[i]!;
      if (p > i) pairs.push({ a: i, b: p });
    }
    return pairs;
  }

  export function countSolutions(
    maxNum: number,
    w: number,
    h: number,
    grid: readonly number[],
    limit = 2,
    nodeLimit = 22000,
    assumption?: {pair:Pair; on:boolean},
  ): { count: number; solution: Pair[] | null; truncated: boolean } {
    const n = w * h;
    const numTypes = ((maxNum + 1) * (maxNum + 2)) / 2;
    const typeIndex = new Map<number, number>();
    let ti = 0;
    for (let a = 0; a <= maxNum; a++) {
      for (let b = a; b <= maxNum; b++) {
        typeIndex.set(dominoType(a, b, maxNum), ti++);
      }
    }

    // Collect all candidate edges per domino type
    const typeEdges: Pair[][] = Array.from({ length: numTypes }, () => []);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const a = r * w + c;
        if (c + 1 < w) {
          const b = a + 1;
          typeEdges[typeIndex.get(dominoType(grid[a]!, grid[b]!, maxNum))!]!.push({ a, b });
        }
        if (r + 1 < h) {
          const b = a + w;
          typeEdges[typeIndex.get(dominoType(grid[a]!, grid[b]!, maxNum))!]!.push({ a, b });
        }
      }
    }

    const usedCell = new Uint8Array(n);
    const usedType = new Uint8Array(numTypes);
    const chosen: Pair[] = [];
    let solutions = 0;
    let firstSol: Pair[] | null = null;
    let nodes = 0;

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      // Pick unused domino type with fewest available pairs (MRV)
      let bestType = -1;
      let bestOpts: Pair[] | null = null;
      let bestCount = 1e9;

      for (let t = 0; t < numTypes; t++) {
        if (usedType[t]) continue;
        const opts: Pair[] = [];
        for (const p of typeEdges[t]!) {
          if (assumption) {
            const {a,b} = assumption.pair;
            const same = edgeKey(p.a,p.b) === edgeKey(a,b);
            const touches = p.a === a || p.a === b || p.b === a || p.b === b;
            if (assumption.on ? touches && !same : same) continue;
          }
          if (!usedCell[p.a] && !usedCell[p.b]) opts.push(p);
        }
        if (opts.length === 0) return;
        if (opts.length < bestCount) {
          bestCount = opts.length;
          bestType = t;
          bestOpts = opts;
          if (bestCount === 1) break;
        }
      }

      if (bestType < 0) {
        solutions++;
        if (!firstSol) firstSol = chosen.slice();
        return;
      }

      // Also check no unused cell is isolated
      for (let i = 0; i < n; i++) {
        if (usedCell[i]) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        let hasNb = false;
        if (r > 0 && !usedCell[i - w]) hasNb = true;
        else if (r + 1 < h && !usedCell[i + w]) hasNb = true;
        else if (c > 0 && !usedCell[i - 1]) hasNb = true;
        else if (c + 1 < w && !usedCell[i + 1]) hasNb = true;
        if (!hasNb) return;
      }

      usedType[bestType] = 1;
      for (const p of bestOpts!) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        usedCell[p.a] = 1;
        usedCell[p.b] = 1;
        chosen.push(p);
        search();
        chosen.pop();
        usedCell[p.a] = 0;
        usedCell[p.b] = 0;
      }
      usedType[bestType] = 0;
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  // Each board contains exactly one tiling with the full set of dominoes.
  const RESERVE_GRID: Record<Difficulty, string> = {
    easy: '30300330321221210112',
    medium: '414303430102224334221240101103',
    hard: '554355232341403202010132453241254051300411',
  };

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 800): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const maxNum = SIZES[difficulty].maxNum;
    const w = maxNum + 2;
    const h = maxNum + 1;
    const rng = PuzzleCore.createRng(`dominosa:${difficulty}:${seed}`);

    const allDominoes: [number, number][] = [];
    for (let a = 0; a <= maxNum; a++) {
      for (let b = a; b <= maxNum; b++) allDominoes.push([a, b]);
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const pairs = randomTiling(w, h, rng);
      const deck = PuzzleCore.shuffle(allDominoes.slice(), rng);
      const grid = new Array<number>(w * h).fill(0);
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i]!;
        const [d1, d2] = deck[i]!;
        if (rng() < 0.5) { grid[pair.a] = d1; grid[pair.b] = d2; }
        else { grid[pair.a] = d2; grid[pair.b] = d1; }
      }
      const check = countSolutions(maxNum, w, h, grid, 2, 16000);
      if (check.count === 1 && !check.truncated) {
        return { maxNum, width: w, height: h, difficulty, seed, grid, solution: pairs };
      }
    }

    // A permutation of the digits also permutes the set of required dominoes.
    const digits = PuzzleCore.shuffle(Array.from({ length: maxNum + 1 }, (_, i) => i), rng);
    const grid = Array.from(RESERVE_GRID[difficulty], d => digits[Number(d)]!);
    const check = countSolutions(maxNum, w, h, grid, 2, 16000);
    if (check.count !== 1 || check.truncated || !check.solution) {
      throw new Error('Invalid Dominosa reserve grid');
    }
    return { maxNum, width: w, height: h, difficulty, seed, grid, solution: check.solution };
  }

  export function evaluate(puzzle: Puzzle, partner: readonly number[]): Status {
    const n = puzzle.width * puzzle.height;
    const duplicateCell = new Array<boolean>(n).fill(false);
    const byType = new Map<number, Pair[]>();
    let pairCount = 0;

    for (let i = 0; i < n; i++) {
      const p = partner[i]!;
      if (p > i) {
        pairCount++;
        const dt = dominoType(puzzle.grid[i]!, puzzle.grid[p]!, puzzle.maxNum);
        const list = byType.get(dt) ?? [];
        list.push({ a: i, b: p });
        byType.set(dt, list);
      }
    }

    let errorCount = 0;
    for (const list of byType.values()) {
      if (list.length > 1) {
        errorCount += list.length - 1;
        for (const pr of list) {
          duplicateCell[pr.a] = true;
          duplicateCell[pr.b] = true;
        }
      }
    }

    const targetPairs = puzzle.solution.length;
    const solved = pairCount === targetPairs && errorCount === 0;
    return { duplicateCell, pairCount, targetPairs, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    partner: number[];
    barriers: Set<number>;
    private readonly history: { partner: number[]; barriers: number[] }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.partner = new Array<number>(this.puzzle.width * this.puzzle.height).fill(-1);
      this.barriers = new Set<number>();
    }

    get status(): Status {
      return evaluate(this.puzzle, this.partner);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    private pushHistory() {
      this.history.push({ partner: this.partner.slice(), barriers: Array.from(this.barriers) });
    }

    togglePair(a: number, b: number): boolean {
      const n = this.puzzle.width * this.puzzle.height;
      if (a < 0 || a >= n || b < 0 || b >= n || a === b) return false;
      this.pushHistory();
      if (this.partner[a] === b) {
        this.partner[a] = -1;
        this.partner[b] = -1;
      } else {
        const oldA = this.partner[a]!;
        if (oldA >= 0) this.partner[oldA] = -1;
        const oldB = this.partner[b]!;
        if (oldB >= 0) this.partner[oldB] = -1;
        this.partner[a] = b;
        this.partner[b] = a;
        this.barriers.delete(edgeKey(a, b));
      }
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleBarrier(a: number, b: number): boolean {
      const key = edgeKey(a, b);
      this.pushHistory();
      if (this.barriers.has(key)) {
        this.barriers.delete(key);
      } else {
        if (this.partner[a] === b) {
          this.partner[a] = -1;
          this.partner[b] = -1;
        }
        this.barriers.add(key);
      }
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    undo(): boolean {
      const prev = this.history.pop();
      if (!prev) return false;
      this.partner = prev.partner;
      this.barriers = new Set(prev.barriers);
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.partner.fill(-1);
      this.barriers.clear();
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const h = GridHints.dominosa(this);
      return h && { ...h, action: h.on ? 'pair' : 'split' };
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        partner: this.partner.slice(),
        barriers: Array.from(this.barriers),
        history: this.history.slice(-100),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.partner) || !Array.isArray(obj.barriers)) return null;

      const game = new Game(diff, obj.seed);
      const len = game.partner.length;
      if (obj.partner.length !== len) return null;
      for (let i = 0; i < len; i++) {
        const v = obj.partner[i];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < -1 || v >= len) return null;
        game.partner[i] = v;
      }
      for (const b of obj.barriers) {
        if (typeof b === 'number' && Number.isInteger(b)) game.barriers.add(b);
      }
      game.started = game.partner.some(p => p >= 0) || game.barriers.size > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
