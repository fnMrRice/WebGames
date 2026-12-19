namespace Unequal {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Sign between cell A and B: 0 = none, -1 = A < B, 1 = A > B */
  export type Sign = -1 | 0 | 1;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly givens: readonly number[];
    readonly hSigns: readonly Sign[]; // size * (size - 1): (r, c) vs (r, c+1)
    readonly vSigns: readonly Sign[]; // (size - 1) * size: (r, c) vs (r+1, c)
    readonly solution: readonly number[];
  }

  export interface Hint {
    readonly index: number;
    readonly value: number;
    readonly fix: boolean;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  export interface Status {
    readonly cellError: readonly boolean[];
    readonly hError: readonly boolean[];
    readonly vError: readonly boolean[];
    readonly filledCount: number;
    readonly totalCells: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly values: readonly number[];
    readonly notes: readonly number[];
    readonly history: readonly { index: number; prevVal: number; prevNote: number; nextVal: number; nextNote: number }[];
  }

  const SIZES: Record<Difficulty, { n: number; signKeep: number; givenKeep: number }> = {
    easy:   { n: 4, signKeep: 0.42, givenKeep: 3 },
    medium: { n: 5, signKeep: 0.36, givenKeep: 3 },
    hard:   { n: 6, signKeep: 0.32, givenKeep: 4 },
  };

  export function countSolutions(
    n: number,
    givens: readonly number[],
    hSigns: readonly Sign[],
    vSigns: readonly Sign[],
    limit = 2,
    nodeLimit = 30000
  ): { count: number; solution: number[] | null; truncated: boolean } {
    const total = n * n;
    const grid = new Int8Array(total);
    const rowMask = new Int32Array(n);
    const colMask = new Int32Array(n);

    // Precompute adjacency constraints: each cell -> list of { other, lt } (true if cell < other)
    const adj: { other: number; lt: boolean }[][] = Array.from({ length: total }, () => []);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n - 1; c++) {
        const s = hSigns[r * (n - 1) + c]!;
        if (s === 0) continue;
        const a = r * n + c;
        const b = r * n + c + 1;
        adj[a]!.push({ other: b, lt: s === -1 });
        adj[b]!.push({ other: a, lt: s === 1 });
      }
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n; c++) {
        const s = vSigns[r * n + c]!;
        if (s === 0) continue;
        const a = r * n + c;
        const b = (r + 1) * n + c;
        adj[a]!.push({ other: b, lt: s === -1 });
        adj[b]!.push({ other: a, lt: s === 1 });
      }
    }

    for (let i = 0; i < total; i++) {
      const g = givens[i]!;
      if (g > 0) {
        const r = Math.floor(i / n);
        const c = i % n;
        const bit = 1 << g;
        if ((rowMask[r]! & bit) || (colMask[c]! & bit)) return { count: 0, solution: null, truncated: false };
        grid[i] = g;
        rowMask[r] = rowMask[r]! | bit;
        colMask[c] = colMask[c]! | bit;
      }
    }

    // Verify initial givens respect inequalities
    for (let i = 0; i < total; i++) {
      if (grid[i] === 0) continue;
      for (const rel of adj[i]!) {
        const ov = grid[rel.other]!;
        if (ov === 0) continue;
        if (rel.lt ? !(grid[i]! < ov) : !(grid[i]! > ov)) return { count: 0, solution: null, truncated: false };
      }
    }

    const fullMask = ((1 << (n + 1)) - 2);
    let solutions = 0;
    let firstSol: number[] | null = null;
    let nodes = 0;

    function allowedMask(idx: number): number {
      const r = Math.floor(idx / n);
      const c = idx % n;
      let mask = fullMask & ~(rowMask[r]! | colMask[c]!);
      let lo = 1;
      let hi = n;
      for (const rel of adj[idx]!) {
        const ov = grid[rel.other]!;
        if (ov > 0) {
          if (rel.lt) hi = Math.min(hi, ov - 1);
          else lo = Math.max(lo, ov + 1);
        } else {
          // Even if neighbor is unknown, a < b means a <= n-1 and b >= 2
          if (rel.lt) hi = Math.min(hi, n - 1);
          else lo = Math.max(lo, 2);
        }
      }
      if (lo > hi) return 0;
      const rangeMask = ((1 << (hi + 1)) - 1) ^ ((1 << lo) - 1);
      mask &= rangeMask;
      return mask;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      let bestIdx = -1;
      let bestMask = 0;
      let bestPop = n + 1;
      for (let i = 0; i < total; i++) {
        if (grid[i] !== 0) continue;
        const avail = allowedMask(i);
        if (avail === 0) return;
        let pop = 0;
        for (let m = avail; m; m &= m - 1) pop++;
        if (pop < bestPop) {
          bestPop = pop;
          bestIdx = i;
          bestMask = avail;
          if (pop === 1) break;
        }
      }

      if (bestIdx < 0) {
        solutions++;
        if (!firstSol) firstSol = Array.from(grid);
        return;
      }

      const r = Math.floor(bestIdx / n);
      const c = bestIdx % n;
      for (let d = 1; d <= n; d++) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const bit = 1 << d;
        if (!(bestMask & bit)) continue;
        grid[bestIdx] = d;
        rowMask[r] = rowMask[r]! | bit;
        colMask[c] = colMask[c]! | bit;
        search();
        grid[bestIdx] = 0;
        rowMask[r] = rowMask[r]! ^ bit;
        colMask[c] = colMask[c]! ^ bit;
      }
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const rng = PuzzleCore.createRng(`unequal:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 30; attempt++) {
      const solution = PuzzleCore.generateLatinSquare(n, rng);
      const givens = new Array<number>(n * n).fill(0);
      const hSigns = new Array<Sign>(n * (n - 1)).fill(0);
      const vSigns = new Array<Sign>((n - 1) * n).fill(0);

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n - 1; c++) {
          hSigns[r * (n - 1) + c] = solution[r * n + c]! < solution[r * n + c + 1]! ? -1 : 1;
        }
      }
      for (let r = 0; r < n - 1; r++) {
        for (let c = 0; c < n; c++) {
          vSigns[r * n + c] = solution[r * n + c]! < solution[(r + 1) * n + c]! ? -1 : 1;
        }
      }

      // Seed a few givens first
      const cellOrder = Array.from({ length: n * n }, (_, i) => i);
      PuzzleCore.shuffle(cellOrder, rng);
      for (let i = 0; i < cfg.givenKeep; i++) {
        const idx = cellOrder[i]!;
        givens[idx] = solution[idx]!;
      }

      const initial = countSolutions(n, givens, hSigns, vSigns, 2, 16000);
      if (initial.count !== 1 || initial.truncated) continue;

      // Prune signs while keeping unique solution
      const signRefs: { arr: Sign[]; i: number }[] = [];
      for (let i = 0; i < hSigns.length; i++) signRefs.push({ arr: hSigns, i });
      for (let i = 0; i < vSigns.length; i++) signRefs.push({ arr: vSigns, i });
      PuzzleCore.shuffle(signRefs, rng);

      const minSigns = Math.max(n, Math.floor(signRefs.length * cfg.signKeep));
      let kept = signRefs.length;
      for (const ref of signRefs) {
        if (kept <= minSigns) break;
        const saved = ref.arr[ref.i]!;
        ref.arr[ref.i] = 0;
        const check = countSolutions(n, givens, hSigns, vSigns, 2, 8000);
        if (check.count === 1 && !check.truncated) {
          kept--;
        } else {
          ref.arr[ref.i] = saved;
        }
      }

      return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
    }

    // Fallback
    const solution = PuzzleCore.generateLatinSquare(n, rng);
    const hSigns: Sign[] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n - 1; c++) hSigns.push(solution[r * n + c]! < solution[r * n + c + 1]! ? -1 : 1);
    }
    const vSigns: Sign[] = [];
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n; c++) vSigns.push(solution[r * n + c]! < solution[(r + 1) * n + c]! ? -1 : 1);
    }
    const givens = solution.map((v, i) => (i < n ? v : 0));
    return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
  }

  export function evaluate(puzzle: Puzzle, values: readonly number[]): Status {
    const n = puzzle.size;
    const total = n * n;
    const cellError = new Array<boolean>(total).fill(false);
    const hError = new Array<boolean>(puzzle.hSigns.length).fill(false);
    const vError = new Array<boolean>(puzzle.vSigns.length).fill(false);

    let filledCount = 0;
    for (let i = 0; i < total; i++) if (values[i]! > 0) filledCount++;

    // Row & col duplicates
    for (let r = 0; r < n; r++) {
      const seen = new Map<number, number[]>();
      for (let c = 0; c < n; c++) {
        const v = values[r * n + c]!;
        if (v === 0) continue;
        const arr = seen.get(v) ?? [];
        arr.push(r * n + c);
        seen.set(v, arr);
      }
      for (const arr of seen.values()) if (arr.length > 1) for (const idx of arr) cellError[idx] = true;
    }
    for (let c = 0; c < n; c++) {
      const seen = new Map<number, number[]>();
      for (let r = 0; r < n; r++) {
        const v = values[r * n + c]!;
        if (v === 0) continue;
        const arr = seen.get(v) ?? [];
        arr.push(r * n + c);
        seen.set(v, arr);
      }
      for (const arr of seen.values()) if (arr.length > 1) for (const idx of arr) cellError[idx] = true;
    }

    let signErrors = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n - 1; c++) {
        const idx = r * (n - 1) + c;
        const s = puzzle.hSigns[idx]!;
        if (s === 0) continue;
        const a = values[r * n + c]!;
        const b = values[r * n + c + 1]!;
        if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
          hError[idx] = true;
          signErrors++;
        }
      }
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n; c++) {
        const idx = r * n + c;
        const s = puzzle.vSigns[idx]!;
        if (s === 0) continue;
        const a = values[r * n + c]!;
        const b = values[(r + 1) * n + c]!;
        if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
          vError[idx] = true;
          signErrors++;
        }
      }
    }

    let cellErrCount = 0;
    for (let i = 0; i < total; i++) if (cellError[i]) cellErrCount++;
    const errorCount = cellErrCount + signErrors;
    const solved = filledCount === total && errorCount === 0;
    return { cellError, hError, vError, filledCount, totalCells: total, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly values: number[];
    readonly notes: number[];
    private readonly history: { index: number; prevVal: number; prevNote: number; nextVal: number; nextNote: number }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.values = this.puzzle.givens.slice();
      this.notes = new Array<number>(this.puzzle.size * this.puzzle.size).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.values);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setValue(index: number, val: number): boolean {
      if (index < 0 || index >= this.values.length) return false;
      if (this.puzzle.givens[index]! > 0) return false;
      if (val < 0 || val > this.puzzle.size) return false;
      const prevVal = this.values[index]!;
      const prevNote = this.notes[index]!;
      const nextNote = val > 0 ? 0 : prevNote;
      if (prevVal === val && prevNote === nextNote) return false;
      this.values[index] = val;
      this.notes[index] = nextNote;
      this.history.push({ index, prevVal, prevNote, nextVal: val, nextNote });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleNote(index: number, digit: number): boolean {
      if (index < 0 || index >= this.values.length) return false;
      if (this.puzzle.givens[index]! > 0 || this.values[index]! > 0) return false;
      if (digit < 1 || digit > this.puzzle.size) return false;
      const prevNote = this.notes[index]!;
      const nextNote = prevNote ^ (1 << digit);
      this.notes[index] = nextNote;
      this.history.push({ index, prevVal: 0, prevNote, nextVal: 0, nextNote });
      this.started = true;
      return true;
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.values[step.index] = step.prevVal;
      this.notes[step.index] = step.prevNote;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      for (let i = 0; i < this.values.length; i++) {
        this.values[i] = this.puzzle.givens[i]!;
        this.notes[i] = 0;
      }
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const { size: n, hSigns, vSigns } = this.puzzle;
      const orders = NumberHints.tuples(n, (1 << n) - 1, true);
      const rules = NumberHints.lines(n, (cells, name, row, k) => {
        const signs = cells.slice(1).map((_, j) => row ? hSigns[k * (n - 1) + j]! : vSigns[j * n + k]!);
        const pattern = signs.map(s => s < 0 ? '□<' : s > 0 ? '□>' : '□ ').join('') + '□';
        const label = `${name} ${NumberHints.distinct(n)} ${pattern}`;
        return NumberHints.table(cells, label, orders.filter(line => signs.every((s, j) =>
          !s || Math.sign(line[j]! - line[j + 1]!) === s)));
      });
      const principle = hintText(
        '按行从左向右、按列从上向下，排除不符合大小关系的排列。',
        '按行從左向右、按列從上向下，排除不符合大小關係的排列。',
        'Read rows left to right and columns top to bottom. Discard orders that violate a sign.',
        '行は左から右、列は上から下へ読み、不等号に合わない並びを除きます。');
      return NumberHints.explain(n, n, this.values, rules, principle, this.puzzle.givens);
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        values: this.values.slice(),
        notes: this.notes.slice(),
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
      if (!Array.isArray(obj.values) || !Array.isArray(obj.notes)) return null;

      const game = new Game(diff, obj.seed);
      const len = game.values.length;
      if (obj.values.length !== len || obj.notes.length !== len) return null;
      for (let i = 0; i < len; i++) {
        const v = obj.values[i];
        const nt = obj.notes[i];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > game.puzzle.size) return null;
        if (typeof nt !== 'number' || !Number.isInteger(nt) || nt < 0) return null;
        if (game.puzzle.givens[i]! > 0 && v !== game.puzzle.givens[i]) return null;
        game.values[i] = v;
        game.notes[i] = nt;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.index === 'number' && h.index >= 0 && h.index < len &&
              typeof h.prevVal === 'number' && typeof h.prevNote === 'number' &&
              typeof h.nextVal === 'number' && typeof h.nextNote === 'number') {
            game.history.push({ index: h.index, prevVal: h.prevVal, prevNote: h.prevNote, nextVal: h.nextVal, nextNote: h.nextNote });
          }
        }
      }
      game.started = game.history.length > 0 || game.values.some((v, i) => v !== game.puzzle.givens[i]) || game.notes.some(n => n !== 0);
      game.won = game.status.solved;
      return game;
    }
  }
}
