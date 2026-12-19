namespace Towers {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly top: readonly number[];    // 0 = hidden clue, 1..size = visible count
    readonly bottom: readonly number[];
    readonly left: readonly number[];
    readonly right: readonly number[];
    readonly givens: readonly number[]; // 0 = empty, 1..size = prefilled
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
    readonly topState: readonly (-1 | 0 | 1 | 2)[];
    readonly bottomState: readonly (-1 | 0 | 1 | 2)[];
    readonly leftState: readonly (-1 | 0 | 1 | 2)[];
    readonly rightState: readonly (-1 | 0 | 1 | 2)[];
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

  const SIZES: Record<Difficulty, { n: number; clueKeep: number; givens: number }> = {
    easy:   { n: 4, clueKeep: 0.75, givens: 1 },
    medium: { n: 5, clueKeep: 0.65, givens: 1 },
    hard:   { n: 6, clueKeep: 0.65, givens: 3 },
  };

  export function countVisible(seq: readonly number[]): number {
    let maxH = 0;
    let vis = 0;
    for (let i = 0; i < seq.length; i++) {
      const v = seq[i]!;
      if (v > maxH) {
        maxH = v;
        vis++;
      }
    }
    return vis;
  }

  function checkLineClues(line: readonly number[], frontClue: number, backClue: number): boolean {
    if (frontClue > 0 && countVisible(line) !== frontClue) return false;
    if (backClue > 0) {
      let maxH = 0;
      let vis = 0;
      for (let i = line.length - 1; i >= 0; i--) {
        const v = line[i]!;
        if (v > maxH) { maxH = v; vis++; }
      }
      if (vis !== backClue) return false;
    }
    return true;
  }

  export function countSolutions(
    n: number,
    top: readonly number[],
    bottom: readonly number[],
    left: readonly number[],
    right: readonly number[],
    givens: readonly number[],
    limit = 2,
    nodeLimit = 40000
  ): { count: number; solution: number[] | null; truncated: boolean } {
    const grid = new Int8Array(n * n);
    const rowMask = new Int32Array(n);
    const colMask = new Int32Array(n);
    const rowCount = new Int8Array(n);
    const colCount = new Int8Array(n);

    for (let i = 0; i < n * n; i++) {
      const g = givens[i]!;
      if (g > 0) {
        const r = Math.floor(i / n);
        const c = i % n;
        const bit = 1 << g;
        if ((rowMask[r]! & bit) || (colMask[c]! & bit)) return { count: 0, solution: null, truncated: false };
        grid[i] = g;
        rowMask[r] = rowMask[r]! | bit;
        colMask[c] = colMask[c]! | bit;
        rowCount[r] = rowCount[r]! + 1;
        colCount[c] = colCount[c]! + 1;
      }
    }

    let solutions = 0;
    let firstSol: number[] | null = null;
    let nodes = 0;
    const fullMask = ((1 << (n + 1)) - 2);
    const lineBuf = new Array<number>(n);

    function checkPartialPrefix(arr: readonly number[], clue: number): boolean {
      if (clue <= 0) return true;
      let maxH = 0;
      let vis = 0;
      for (let i = 0; i < n; i++) {
        const v = arr[i]!;
        if (v === 0) {
          // Remaining max possible increases is at most n - maxH
          return vis <= clue && vis + (n - maxH) >= clue;
        }
        if (v > maxH) {
          maxH = v;
          vis++;
          if (vis > clue) return false;
        }
      }
      return vis === clue;
    }

    function rowValid(r: number): boolean {
      for (let c = 0; c < n; c++) lineBuf[c] = grid[r * n + c]!;
      if (rowCount[r] === n) return checkLineClues(lineBuf, left[r]!, right[r]!);
      if (!checkPartialPrefix(lineBuf, left[r]!)) return false;
      if (right[r]! > 0) {
        lineBuf.reverse();
        const ok = checkPartialPrefix(lineBuf, right[r]!);
        if (!ok) return false;
      }
      return true;
    }

    function colValid(c: number): boolean {
      for (let r = 0; r < n; r++) lineBuf[r] = grid[r * n + c]!;
      if (colCount[c] === n) return checkLineClues(lineBuf, top[c]!, bottom[c]!);
      if (!checkPartialPrefix(lineBuf, top[c]!)) return false;
      if (bottom[c]! > 0) {
        lineBuf.reverse();
        const ok = checkPartialPrefix(lineBuf, bottom[c]!);
        if (!ok) return false;
      }
      return true;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      // Pick unfilled cell with fewest candidates (MRV)
      let bestIdx = -1;
      let bestMask = 0;
      let bestPop = n + 1;
      for (let i = 0; i < n * n; i++) {
        if (grid[i] !== 0) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        const avail = fullMask & ~(rowMask[r]! | colMask[c]!);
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
        rowCount[r] = rowCount[r]! + 1;
        colCount[c] = colCount[c]! + 1;
        if (rowValid(r) && colValid(c)) search();
        grid[bestIdx] = 0;
        rowMask[r] = rowMask[r]! ^ bit;
        colMask[c] = colMask[c]! ^ bit;
        rowCount[r] = rowCount[r]! - 1;
        colCount[c] = colCount[c]! - 1;
      }
    }

    for (let r = 0; r < n; r++) if (!rowValid(r)) return { count: 0, solution: null, truncated: false };
    for (let c = 0; c < n; c++) if (!colValid(c)) return { count: 0, solution: null, truncated: false };
    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const rng = PuzzleCore.createRng(`towers:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 40; attempt++) {
      const solution = PuzzleCore.generateLatinSquare(n, rng);
      const top = new Array<number>(n);
      const bottom = new Array<number>(n);
      const left = new Array<number>(n);
      const right = new Array<number>(n);
      const givens = new Array<number>(n * n).fill(0);

      for (let r = 0; r < n; r++) {
        const row: number[] = [];
        for (let c = 0; c < n; c++) row.push(solution[r * n + c]!);
        left[r] = countVisible(row);
        right[r] = countVisible(row.slice().reverse());
      }
      for (let c = 0; c < n; c++) {
        const col: number[] = [];
        for (let r = 0; r < n; r++) col.push(solution[r * n + c]!);
        top[c] = countVisible(col);
        bottom[c] = countVisible(col.slice().reverse());
      }

      // Add a small number of givens on larger grids for snappy uniqueness
      const cellOrder = Array.from({ length: n * n }, (_, i) => i);
      PuzzleCore.shuffle(cellOrder, rng);
      for (let i = 0; i < cfg.givens; i++) {
        const idx = cellOrder[i]!;
        givens[idx] = solution[idx]!;
      }

      const initial = countSolutions(n, top, bottom, left, right, givens, 2, 25000);
      if (initial.count !== 1 || initial.truncated) continue;

      // Prune redundant edge clues while preserving unique solution
      const clueRefs: { arr: number[]; i: number }[] = [];
      for (let i = 0; i < n; i++) {
        clueRefs.push({ arr: top, i }, { arr: bottom, i }, { arr: left, i }, { arr: right, i });
      }
      PuzzleCore.shuffle(clueRefs, rng);
      const minKeep = Math.max(n * 2, Math.floor(clueRefs.length * cfg.clueKeep));
      let kept = clueRefs.length;

      for (const ref of clueRefs) {
        if (kept <= minKeep) break;
        const saved = ref.arr[ref.i]!;
        ref.arr[ref.i] = 0;
        const res = countSolutions(n, top, bottom, left, right, givens, 2, 16000);
        if (res.count === 1 && !res.truncated) {
          kept--;
        } else {
          ref.arr[ref.i] = saved;
        }
      }

      return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
    }

    // Fallback: full clues + Latin square
    const solution = PuzzleCore.generateLatinSquare(n, rng);
    const top = new Array<number>(n);
    const bottom = new Array<number>(n);
    const left = new Array<number>(n);
    const right = new Array<number>(n);
    const givens = solution.map((v, i) => (i < n ? v : 0));
    for (let r = 0; r < n; r++) {
      const row = Array.from({ length: n }, (_, c) => solution[r * n + c]!);
      left[r] = countVisible(row);
      right[r] = countVisible(row.slice().reverse());
    }
    for (let c = 0; c < n; c++) {
      const col = Array.from({ length: n }, (_, r) => solution[r * n + c]!);
      top[c] = countVisible(col);
      bottom[c] = countVisible(col.slice().reverse());
    }
    return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
  }

  export function evaluate(puzzle: Puzzle, values: readonly number[]): Status {
    const n = puzzle.size;
    const cellError = new Array<boolean>(n * n).fill(false);
    const topState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);
    const bottomState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);
    const leftState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);
    const rightState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);

    let filledCount = 0;
    for (let i = 0; i < n * n; i++) if (values[i]! > 0) filledCount++;

    // Duplicate checks in rows and cols
    for (let r = 0; r < n; r++) {
      const seen = new Map<number, number[]>();
      for (let c = 0; c < n; c++) {
        const v = values[r * n + c]!;
        if (v === 0) continue;
        const arr = seen.get(v) ?? [];
        arr.push(r * n + c);
        seen.set(v, arr);
      }
      for (const arr of seen.values()) {
        if (arr.length > 1) for (const idx of arr) cellError[idx] = true;
      }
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
      for (const arr of seen.values()) {
        if (arr.length > 1) for (const idx of arr) cellError[idx] = true;
      }
    }

    let clueErrors = 0;
    let allCluesOk = true;
    const evalClue = (line: readonly number[], req: number): -1 | 0 | 1 | 2 => {
      if (req <= 0) return -1;
      if (line.every(v => v > 0)) {
        const ok = countVisible(line) === req;
        if (!ok) { clueErrors++; allCluesOk = false; return 2; }
        return 1;
      }
      allCluesOk = false;
      return 0;
    };

    for (let r = 0; r < n; r++) {
      const row = Array.from({ length: n }, (_, c) => values[r * n + c]!);
      leftState[r] = evalClue(row, puzzle.left[r]!);
      rightState[r] = evalClue(row.slice().reverse(), puzzle.right[r]!);
    }
    for (let c = 0; c < n; c++) {
      const col = Array.from({ length: n }, (_, r) => values[r * n + c]!);
      topState[c] = evalClue(col, puzzle.top[c]!);
      bottomState[c] = evalClue(col.slice().reverse(), puzzle.bottom[c]!);
    }

    let cellErrCount = 0;
    for (let i = 0; i < n * n; i++) if (cellError[i]) cellErrCount++;
    const errorCount = cellErrCount + clueErrors;
    const solved = filledCount === n * n && errorCount === 0 && allCluesOk;
    return { cellError, topState, bottomState, leftState, rightState, filledCount, totalCells: n * n, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly values: number[];
    readonly notes: number[]; // bitmask (1 << d)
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
      const { size: n, left, right, top, bottom } = this.puzzle;
      const orders = NumberHints.tuples(n, (1 << n) - 1, true);
      const rules = NumberHints.lines(n, (cells, name, row, k) => {
        const a = (row ? left : top)[k]!;
        const b = (row ? right : bottom)[k]!;
        const view = (a ? ` ${row ? '→' : '↓'}${a}` : '') + (b ? ` ${row ? '←' : '↑'}${b}` : '');
        const clue = view && hintText(' 可见', ' 可見', ' visible', ' 見える数') + view;
        return NumberHints.table(cells, `${name} ${NumberHints.distinct(n)}${clue}`,
          orders.filter(line => checkLineClues(line, a, b)));
      });
      const principle = hintText(
        '顺着箭头看，只有比前面所有塔更高的塔才计入可见数。',
        '順著箭頭看，只有比前面所有塔更高的塔才計入可見數。',
        'Look along each arrow. Count a tower only when it exceeds every earlier height.',
        '矢印の方向に見て、手前の塔すべてより高い塔だけを数えます。');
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
