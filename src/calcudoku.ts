namespace Calcudoku {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export type Op = '=' | '+' | '-' | '*' | '/';

  export interface Cage {
    readonly id: number;
    readonly cells: readonly number[];
    readonly op: Op;
    readonly target: number;
  }

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly cages: readonly Cage[];
    readonly cellCage: readonly number[];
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
    readonly cageState: readonly (0 | 1 | 2)[]; // 0 pending, 1 satisfied, 2 wrong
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

  const SIZES: Record<Difficulty, { n: number; maxCage: number }> = {
    easy:   { n: 4, maxCage: 2 },
    medium: { n: 5, maxCage: 3 },
    hard:   { n: 6, maxCage: 3 },
  };

  export function cageLabel(cage: Cage): string {
    if (cage.op === '=') return String(cage.target);
    const sym = cage.op === '*' ? '×' : cage.op === '/' ? '÷' : cage.op === '-' ? '−' : '+';
    return `${cage.target}${sym}`;
  }

  export function checkCageComplete(cage: Cage, vals: readonly number[]): boolean {
    const nums = cage.cells.map(i => vals[i]!);
    if (nums.some(v => v <= 0)) return false;
    if (cage.op === '=') return nums[0] === cage.target;
    if (cage.op === '+') {
      let s = 0;
      for (const v of nums) s += v;
      return s === cage.target;
    }
    if (cage.op === '*') {
      let p = 1;
      for (const v of nums) p *= v;
      return p === cage.target;
    }
    if (cage.op === '-' && nums.length === 2) {
      return Math.abs(nums[0]! - nums[1]!) === cage.target;
    }
    if (cage.op === '/' && nums.length === 2) {
      const a = Math.max(nums[0]!, nums[1]!);
      const b = Math.min(nums[0]!, nums[1]!);
      return b > 0 && a === b * cage.target;
    }
    return false;
  }

  export function countSolutions(
    n: number,
    cages: readonly Cage[],
    limit = 2,
    nodeLimit = 35000
  ): { count: number; solution: number[] | null; truncated: boolean } {
    const total = n * n;
    const cellCage = new Int32Array(total);
    for (const cage of cages) {
      for (const idx of cage.cells) cellCage[idx] = cage.id;
    }

    const grid = new Int8Array(total);
    const rowMask = new Int32Array(n);
    const colMask = new Int32Array(n);
    const fullMask = ((1 << (n + 1)) - 2);

    let solutions = 0;
    let firstSol: number[] | null = null;
    let nodes = 0;

    function cageFeasible(cage: Cage): boolean {
      let filled = 0;
      let sum = 0;
      let prod = 1;
      let firstVal = 0;
      let secondVal = 0;
      for (let i = 0; i < cage.cells.length; i++) {
        const v = grid[cage.cells[i]!]!;
        if (v > 0) {
          filled++;
          sum += v;
          prod *= v;
          if (filled === 1) firstVal = v;
          else if (filled === 2) secondVal = v;
        }
      }
      const rem = cage.cells.length - filled;
      if (rem === 0) {
        if (cage.op === '=') return firstVal === cage.target;
        if (cage.op === '+') return sum === cage.target;
        if (cage.op === '*') return prod === cage.target;
        if (cage.op === '-') return Math.abs(firstVal - secondVal) === cage.target;
        if (cage.op === '/') {
          const hi = Math.max(firstVal, secondVal);
          const lo = Math.min(firstVal, secondVal);
          return lo > 0 && hi === lo * cage.target;
        }
        return false;
      }
      // Partial pruning
      if (cage.op === '+') {
        if (sum + rem > cage.target || sum + rem * n < cage.target) return false;
      } else if (cage.op === '*') {
        if (cage.target % prod !== 0) return false;
      } else if (cage.op === '-' && filled === 1) {
        const hi = firstVal + cage.target;
        const lo = firstVal - cage.target;
        if ((hi > n) && (lo < 1)) return false;
      } else if (cage.op === '/' && filled === 1) {
        const mul = firstVal * cage.target;
        const divOk = firstVal % cage.target === 0 && firstVal / cage.target >= 1;
        if (mul > n && !divOk) return false;
      }
      return true;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      let bestIdx = -1;
      let bestMask = 0;
      let bestScore = 1e9;

      for (let i = 0; i < total; i++) {
        if (grid[i] !== 0) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        const avail = fullMask & ~(rowMask[r]! | colMask[c]!);
        if (avail === 0) return;

        const cage = cages[cellCage[i]!]!;
        // For 1-cell cages, force exact value immediately
        if (cage.op === '=') {
          const bit = 1 << cage.target;
          if (!(avail & bit)) return;
          bestIdx = i;
          bestMask = bit;
          break;
        }

        let pop = 0;
        for (let m = avail; m; m &= m - 1) pop++;
        let remCage = 0;
        for (const ci of cage.cells) if (grid[ci] === 0) remCage++;
        const score = pop * 10 + remCage;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
          bestMask = avail;
        }
      }

      if (bestIdx < 0) {
        solutions++;
        if (!firstSol) firstSol = Array.from(grid);
        return;
      }

      const r = Math.floor(bestIdx / n);
      const c = bestIdx % n;
      const cage = cages[cellCage[bestIdx]!]!;
      for (let d = 1; d <= n; d++) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const bit = 1 << d;
        if (!(bestMask & bit)) continue;
        grid[bestIdx] = d;
        rowMask[r] = rowMask[r]! | bit;
        colMask[c] = colMask[c]! | bit;
        if (cageFeasible(cage)) search();
        grid[bestIdx] = 0;
        rowMask[r] = rowMask[r]! ^ bit;
        colMask[c] = colMask[c]! ^ bit;
      }
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function partitionCages(n: number, maxCage: number, solution: readonly number[], rng: () => number): Cage[] {
    const total = n * n;
    const assigned = new Uint8Array(total);
    const cages: Cage[] = [];
    const order = Array.from({ length: total }, (_, i) => i);
    PuzzleCore.shuffle(order, rng);

    for (const start of order) {
      if (assigned[start]) continue;
      assigned[start] = 1;
      const cells = [start];
      const desired = rng() < 0.14 ? 1 : (maxCage >= 3 && rng() < 0.42 ? 3 : 2);

      while (cells.length < desired) {
        const frontier: number[] = [];
        for (const cur of cells) {
          const r = Math.floor(cur / n);
          const c = cur % n;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
              const ni = nr * n + nc;
              if (!assigned[ni] && !frontier.includes(ni)) frontier.push(ni);
            }
          }
        }
        if (frontier.length === 0) break;
        const next = frontier[Math.floor(rng() * frontier.length)]!;
        assigned[next] = 1;
        cells.push(next);
      }

      cells.sort((a, b) => a - b);
      const vals = cells.map(i => solution[i]!);
      let op: Op = '=';
      let target = vals[0]!;

      if (cells.length === 2) {
        const a = Math.max(vals[0]!, vals[1]!);
        const b = Math.min(vals[0]!, vals[1]!);
        const ops: Op[] = ['+', '-', '*'];
        if (a % b === 0) ops.push('/');
        op = ops[Math.floor(rng() * ops.length)]!;
        target = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
      } else if (cells.length >= 3) {
        const prod = vals.reduce((acc, v) => acc * v, 1);
        op = prod <= 90 && rng() < 0.5 ? '*' : '+';
        target = op === '*' ? prod : vals.reduce((acc, v) => acc + v, 0);
      }

      cages.push({ id: cages.length, cells, op, target });
    }

    return cages;
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 90): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const rng = PuzzleCore.createRng(`calcudoku:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const solution = PuzzleCore.generateLatinSquare(n, rng);
      const cages = partitionCages(n, cfg.maxCage, solution, rng);
      const check = countSolutions(n, cages, 2, 18000);
      if (check.count === 1 && !check.truncated) {
        const cellCage = new Array<number>(n * n).fill(0);
        for (const cage of cages) for (const idx of cage.cells) cellCage[idx] = cage.id;
        return { size: n, difficulty, seed, cages, cellCage, solution };
      }
    }

    // Fallback: 1-cell cages + guaranteed unique pairs
    const solution = PuzzleCore.generateLatinSquare(n, rng);
    const cages: Cage[] = solution.map((v, i) => ({ id: i, cells: [i], op: '=', target: v }));
    const cellCage = solution.map((_, i) => i);
    return { size: n, difficulty, seed, cages, cellCage, solution };
  }

  export function evaluate(puzzle: Puzzle, values: readonly number[]): Status {
    const n = puzzle.size;
    const total = n * n;
    const cellError = new Array<boolean>(total).fill(false);
    const cageState = new Array<0 | 1 | 2>(puzzle.cages.length).fill(0);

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

    let cageErrors = 0;
    let allCagesOk = true;
    for (const cage of puzzle.cages) {
      const full = cage.cells.every(i => values[i]! > 0);
      if (!full) {
        cageState[cage.id] = 0;
        allCagesOk = false;
      } else if (checkCageComplete(cage, values)) {
        cageState[cage.id] = 1;
      } else {
        cageState[cage.id] = 2;
        cageErrors++;
        allCagesOk = false;
      }
    }

    let cellErrCount = 0;
    for (let i = 0; i < total; i++) if (cellError[i]) cellErrCount++;
    const errorCount = cellErrCount + cageErrors;
    const solved = filledCount === total && errorCount === 0 && allCagesOk;
    return { cellError, cageState, filledCount, totalCells: total, errorCount, solved };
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
      this.values = new Array<number>(this.puzzle.size * this.puzzle.size).fill(0);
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
      if (index < 0 || index >= this.values.length || this.values[index]! > 0) return false;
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
      this.values.fill(0);
      this.notes.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const { size: n, cages } = this.puzzle;
      const all = (1 << n) - 1;
      const orders = NumberHints.tuples(n, all, true);
      const rules = cages.map(cage => {
        const { cells } = cage;
        const local = { ...cage, cells: cells.map((_, j) => j) };
        const choices = NumberHints.tuples(cells.length, all, false).filter(row =>
          checkCageComplete(local, row) && cells.every((a, k) => cells.every((b, j) =>
            j >= k || row[j] !== row[k] || (a % n !== b % n && Math.floor(a / n) !== Math.floor(b / n)))));
        const label = `${cageLabel(cage)} [${cells.map(i => NumberHints.coord(i, n)).join(', ')}]`;
        return NumberHints.table(cells, label, choices);
      });
      rules.push(...NumberHints.lines(n, (cells, name) =>
        NumberHints.table(cells, `${name} ${NumberHints.distinct(n)}`, orders)));
      const principle = hintText(
        '每个框都要算出目标数，同一行或列不能重复。',
        '每個框都要算出目標數，同一行或列不能重複。',
        'Match each cage target and exclude repeats in the same row or column.',
        '各枠の計算結果を目標値に合わせ、行や列の重複を除きます。');
      return NumberHints.explain(n, n, this.values, rules, principle);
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
      game.started = game.history.length > 0 || game.values.some(v => v > 0) || game.notes.some(n => n !== 0);
      game.won = game.status.solved;
      return game;
    }
  }
}
