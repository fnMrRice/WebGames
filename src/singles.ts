namespace Singles {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Player mark: 0 = unshaded, 1 = shaded dark, 2 = circled white */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly numbers: readonly number[]; // 1..size
    readonly solution: readonly boolean[]; // true = shaded
  }

  export interface Deduction extends Omit<CountHints.Hint, 'kind'> {
    readonly kind: CountHints.Hint['kind'] | 'conditional';
  }

  export interface Hint extends Deduction {
    readonly action: 'shade' | 'keep';
  }

  export interface Status {
    readonly dupError: readonly boolean[];
    readonly adjError: readonly boolean[];
    readonly shadedCount: number;
    readonly targetShaded: number;
    readonly whiteConnected: boolean;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly marks: readonly Mark[];
    readonly history: readonly { index: number; prev: Mark; next: Mark }[];
  }

  const SIZES: Record<Difficulty, { n: number; shadeRatio: number }> = {
    easy:   { n: 5, shadeRatio: 0.24 },
    medium: { n: 6, shadeRatio: 0.25 },
    hard:   { n: 7, shadeRatio: 0.26 },
  };

  function isWhiteConnected(n: number, shaded: readonly boolean[]): boolean {
    const total = n * n;
    let whites = 0;
    let start = -1;
    for (let i = 0; i < total; i++) {
      if (!shaded[i]) { whites++; if (start < 0) start = i; }
    }
    if (whites === 0) return false;
    const vis = new Uint8Array(total);
    const q = [start];
    vis[start] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi]!;
      const r = Math.floor(cur / n);
      const c = cur % n;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          const ni = nr * n + nc;
          if (!shaded[ni] && !vis[ni]) { vis[ni] = 1; q.push(ni); }
        }
      }
    }
    return q.length === whites;
  }

  export function countSolutions(
    n: number,
    numbers: readonly number[],
    limit = 2,
    nodeLimit = 22000,
    assumption?: {index:number; on:boolean},
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const total = n * n;
    // Precompute peers with same number in same row or column
    const samePeers: number[][] = Array.from({ length: total }, () => []);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const v = numbers[i]!;
        for (let c2 = 0; c2 < n; c2++) if (c2 !== c && numbers[r * n + c2] === v) samePeers[i]!.push(r * n + c2);
        for (let r2 = 0; r2 < n; r2++) if (r2 !== r && numbers[r2 * n + c] === v) samePeers[i]!.push(r2 * n + c);
      }
    }

    // state: 0 unk, 1 shaded, -1 white
    const state = new Int8Array(total);
    const trail: number[] = [];
    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function assign(idx: number, val: 1 | -1): boolean {
      const cur = state[idx]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trail.push(idx);
      state[idx] = val;
      if (val === 1) {
        // Orthogonal neighbors of shaded cell must be white
        const r = Math.floor(idx / n);
        const c = idx % n;
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            if (!assign(nr * n + nc, -1)) return false;
          }
        }
      } else {
        // Same-number peers in same row/col must be shaded
        for (const peer of samePeers[idx]!) {
          if (!assign(peer, 1)) return false;
        }
      }
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) state[trail.pop()!] = 0;
    }

    function whiteConnectedUpperBound(): boolean {
      const shadedMask = Array.from(state, v => v === 1);
      return isWhiteConnected(n, shadedMask);
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (!whiteConnectedUpperBound()) return;

      // Try duplicates first, but keep non-duplicates as candidates. Shading
      // even one of them can yield another connected, non-touching solution.
      let pick = -1;
      let bestPeers = -1;
      for (let i = 0; i < total; i++) {
        if (state[i] === 0 && samePeers[i]!.length > bestPeers) {
          bestPeers = samePeers[i]!.length;
          pick = i;
        }
      }

      if (pick < 0) {
        // Connectivity was checked at entry, including for complete boards.
        solutions++;
        if (!firstSol) firstSol = Array.from(state, v => v === 1);
        return;
      }

      const m1 = trail.length;
      if (assign(pick, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trail.length;
        if (assign(pick, -1)) search();
        undo(m2);
      }
    }

    if (!assumption || assign(assumption.index,assumption.on ? 1 : -1)) search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  const RESERVE_NUMBERS: Record<Difficulty, string> = {
    easy: '1132424535124354125352122',
    medium: '354426135345614653453566533654266135',
    hard: '1274517622271575326115374126271715331552764551566',
  };

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 120): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const total = n * n;
    const rng = PuzzleCore.createRng(`singles:${difficulty}:${seed}`);

    function checked(numbers: number[]): Puzzle | null {
      const { count, truncated, solution } = countSolutions(n, numbers, 2, 12000);
      if (count !== 1 || truncated || !solution) return null;
      return { size: n, difficulty, seed, numbers, solution };
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const latin = PuzzleCore.generateLatinSquare(n, rng);
      const shaded = new Array<boolean>(total).fill(false);
      const order = Array.from({ length: total }, (_, i) => i);
      PuzzleCore.shuffle(order, rng);
      const target = Math.max(3, Math.round(total * cfg.shadeRatio));

      let count = 0;
      for (const idx of order) {
        if (count >= target) break;
        const r = Math.floor(idx / n);
        const c = idx % n;
        let adj = false;
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && shaded[nr * n + nc]) { adj = true; break; }
        }
        if (adj) continue;
        shaded[idx] = true;
        if (isWhiteConnected(n, shaded)) {
          count++;
        } else {
          shaded[idx] = false;
        }
      }

      if (count < 3) continue;

      // Replace shaded cells with duplicate values from their own row or column
      const numbers = latin.slice();
      let ok = true;
      for (let i = 0; i < total; i++) {
        if (!shaded[i]) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        const cands: number[] = [];
        for (let c2 = 0; c2 < n; c2++) if (c2 !== c && !shaded[r * n + c2]) cands.push(numbers[r * n + c2]!);
        for (let r2 = 0; r2 < n; r2++) if (r2 !== r && !shaded[r2 * n + c]) cands.push(numbers[r2 * n + c]!);
        if (cands.length === 0) { ok = false; break; }
        numbers[i] = cands[Math.floor(rng() * cands.length)]!;
      }
      if (!ok) continue;

      const puzzle = checked(numbers);
      if (puzzle) return puzzle;
    }

    // Relabelling the digits preserves all row and column duplicate groups.
    const digits = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i + 1), rng);
    const numbers = Array.from(RESERVE_NUMBERS[difficulty], d => digits[Number(d) - 1]!);
    const puzzle = checked(numbers);
    if (!puzzle) throw new Error('Invalid Singles reserve grid');
    return puzzle;
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const n = puzzle.size;
    const total = n * n;
    const shaded = Array.from({ length: total }, (_, i) => marks[i] === 1);
    const dupError = new Array<boolean>(total).fill(false);
    const adjError = new Array<boolean>(total).fill(false);

    let shadedCount = 0;
    let targetShaded = 0;
    for (let i = 0; i < total; i++) {
      if (shaded[i]) shadedCount++;
      if (puzzle.solution[i]) targetShaded++;
    }

    // Check orthogonal adjacent shaded cells
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (!shaded[i]) continue;
        if (c + 1 < n && shaded[i + 1]) { adjError[i] = true; adjError[i + 1] = true; }
        if (r + 1 < n && shaded[i + n]) { adjError[i] = true; adjError[i + n] = true; }
      }
    }

    // Check duplicate unshaded numbers per row and column
    for (let r = 0; r < n; r++) {
      const seen = new Map<number, number[]>();
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (shaded[i]) continue;
        const v = puzzle.numbers[i]!;
        const arr = seen.get(v) ?? [];
        arr.push(i);
        seen.set(v, arr);
      }
      for (const arr of seen.values()) if (arr.length > 1) for (const idx of arr) dupError[idx] = true;
    }
    for (let c = 0; c < n; c++) {
      const seen = new Map<number, number[]>();
      for (let r = 0; r < n; r++) {
        const i = r * n + c;
        if (shaded[i]) continue;
        const v = puzzle.numbers[i]!;
        const arr = seen.get(v) ?? [];
        arr.push(i);
        seen.set(v, arr);
      }
      for (const arr of seen.values()) if (arr.length > 1) for (const idx of arr) dupError[idx] = true;
    }

    let dupCount = 0;
    let adjCount = 0;
    for (let i = 0; i < total; i++) {
      if (dupError[i]) dupCount++;
      if (adjError[i]) adjCount++;
    }
    const whiteConnected = isWhiteConnected(n, shaded);
    const errorCount = adjCount; // duplicates are pending until solved, adjacent shades are hard errors
    const solved = dupCount === 0 && adjCount === 0 && whiteConnected;
    return { dupError, adjError, shadedCount, targetShaded, whiteConnected, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly marks: Mark[];
    private readonly history: { index: number; prev: Mark; next: Mark }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.marks = new Array<Mark>(this.puzzle.size * this.puzzle.size).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.marks);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setMark(index: number, next: Mark): boolean {
      if (index < 0 || index >= this.marks.length) return false;
      const prev = this.marks[index]!;
      if (prev === next) return false;
      this.marks[index] = next;
      this.history.push({ index, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleShade(index: number): boolean {
      if (index < 0 || index >= this.marks.length) return false;
      return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
    }

    toggleCircle(index: number): boolean {
      if (index < 0 || index >= this.marks.length) return false;
      return this.setMark(index, this.marks[index] === 2 ? 0 : 2);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.marks[step.index] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.marks.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const h = GridHints.singles(this, true);
      return h && { ...h, action: h.on ? 'shade' : 'keep' };
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        marks: this.marks.slice(),
        history: this.history.slice(-200),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.marks)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.marks.length !== game.marks.length) return null;
      for (let i = 0; i < obj.marks.length; i++) {
        const m = obj.marks[i];
        if (m !== 0 && m !== 1 && m !== 2) return null;
        game.marks[i] = m;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.index === 'number' && h.index >= 0 && h.index < game.marks.length &&
              (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
              (h.next === 0 || h.next === 1 || h.next === 2)) {
            game.history.push({ index: h.index, prev: h.prev, next: h.next });
          }
        }
      }
      game.started = game.marks.some(m => m !== 0) || game.history.length > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
