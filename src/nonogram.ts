namespace Nonogram {
  export type Mode = 'mono' | 'color';
  export type Size = 5 | 10 | 15;
  export type Density = 'light' | 'medium' | 'dense';
  export type Category = 'animal' | 'food' | 'nature' | 'object' | 'symbol' | 'random';

  export interface RandomSpec {
    readonly mode: Mode;
    readonly size: Size;
    readonly colorCount: number;
    readonly density: Density;
    readonly seed: number;
  }

  export interface ColorDef {
    readonly code: string;
    readonly hex: string;
  }

  export interface Clue {
    readonly count: number;
    readonly color: number;
  }

  export interface PuzzleNames {
    readonly 'zh-CN': string;
    readonly 'zh-TW': string;
    readonly en: string;
    readonly ja: string;
  }

  export interface Puzzle {
    readonly id: string;
    readonly mode: Mode;
    readonly size: Size;
    readonly category: Category;
    readonly names: PuzzleNames;
    readonly palette: readonly ColorDef[];
    readonly rows: readonly string[];
  }

  // Cell states: -1 = crossed (empty mark), 0 = blank, 1..K = color index
  export const CROSS = -1;
  export const EMPTY = 0;

  export interface CellChange {
    readonly index: number;
    readonly prev: number;
    readonly next: number;
  }

  type HintReason =
    | { kind: 'line'; axis: 'row' | 'column'; placements: number; overlap?: { run: number; first: number; last: number; length: number } }
    | { kind: 'trial'; rejected: number; forced: number; axis: 'row' | 'column'; line: number }
    | { kind: 'intersection'; rowMask: number; colMask: number };

  export interface Hint {
    readonly index: number;
    readonly value: number;
    readonly fixed: boolean;
    readonly reason: HintReason;
  }

  export type HintResult = Hint
    | { problem: 'conflict'; axis: 'row' | 'column'; line: number }
    | { problem: 'disjoint'; index: number; rowMask: number; colMask: number }
    | { problem: 'impossible'; index: number }
    | { problem: 'stalled' };

  export interface SavedState {
    readonly puzzleId: string;
    readonly cells: number[];
    readonly history: CellChange[][];
    readonly mistakes: number;
  }

  export function decodeGrid(puzzle: Puzzle): number[] {
    const map = new Map<string, number>();
    puzzle.palette.forEach((c, idx) => map.set(c.code, idx + 1));
    const grid: number[] = [];
    for (const row of puzzle.rows) {
      for (const ch of row) {
        if (ch === '.' || ch === ' ') grid.push(0);
        else {
          const color = map.get(ch);
          if (color === undefined) throw new Error(`Unknown color code "${ch}" in puzzle ${puzzle.id}`);
          grid.push(color);
        }
      }
    }
    return grid;
  }

  export function computeLineClues(line: readonly number[]): Clue[] {
    const clues: Clue[] = [];
    let currentColor = 0;
    let count = 0;
    for (const cell of line) {
      const color = cell > 0 ? cell : 0;
      if (color > 0) {
        if (color === currentColor) {
          count++;
        } else {
          if (count > 0) clues.push({ count, color: currentColor });
          currentColor = color;
          count = 1;
        }
      } else if (count > 0) {
        clues.push({ count, color: currentColor });
        currentColor = 0;
        count = 0;
      }
    }
    if (count > 0) clues.push({ count, color: currentColor });
    return clues;
  }

  export function cluesEqual(a: readonly Clue[], b: readonly Clue[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i]!.count !== b[i]!.count || a[i]!.color !== b[i]!.color) return false;
    }
    return true;
  }

  export function computeAllClues(grid: readonly number[], width: number, height: number): {
    rowClues: Clue[][];
    colClues: Clue[][];
  } {
    const rowClues: Clue[][] = [];
    const colClues: Clue[][] = [];
    for (let r = 0; r < height; r++) {
      const line: number[] = [];
      for (let c = 0; c < width; c++) line.push(grid[r * width + c]!);
      rowClues.push(computeLineClues(line));
    }
    for (let c = 0; c < width; c++) {
      const line: number[] = [];
      for (let r = 0; r < height; r++) line.push(grid[r * width + c]!);
      colClues.push(computeLineClues(line));
    }
    return { rowClues, colClues };
  }

  /**
   * Determine which individual clues in a line are satisfied from left/right ends
   * or when the whole line matches.
   */
  export function matchLineClueFlags(line: readonly number[], clues: readonly Clue[]): {
    complete: boolean;
    flags: boolean[];
  } {
    const current = computeLineClues(line);
    if (cluesEqual(current, clues)) {
      return { complete: true, flags: clues.map(() => true) };
    }
    const flags = clues.map(() => false);
    if (clues.length === 0) return { complete: false, flags };

    // Prefix scan: mark clues confirmed from the start up to the first blank (0) cell
    const n = line.length;
    let clueIdx = 0;
    let i = 0;
    while (i < n && clueIdx < clues.length) {
      while (i < n && line[i] === CROSS) i++;
      if (i >= n || line[i] === EMPTY) break;
      const color = line[i]!;
      let run = 0;
      while (i < n && line[i] === color) { run++; i++; }
      // A run is sealed on the right if at edge, followed by CROSS, or followed by a different color
      const sealed = i >= n || line[i] === CROSS || (line[i]! > 0 && line[i] !== color);
      if (sealed && color === clues[clueIdx]!.color && run === clues[clueIdx]!.count) {
        flags[clueIdx] = true;
        clueIdx++;
      } else {
        break;
      }
    }

    // Suffix scan: mark clues confirmed from the end backwards
    let rClueIdx = clues.length - 1;
    let j = n - 1;
    while (j >= 0 && rClueIdx >= clueIdx) {
      while (j >= 0 && line[j] === CROSS) j--;
      if (j < 0 || line[j] === EMPTY) break;
      const color = line[j]!;
      let run = 0;
      while (j >= 0 && line[j] === color) { run++; j--; }
      const sealed = j < 0 || line[j] === CROSS || (line[j]! > 0 && line[j] !== color);
      if (sealed && color === clues[rClueIdx]!.color && run === clues[rClueIdx]!.count) {
        flags[rClueIdx] = true;
        rClueIdx--;
      } else {
        break;
      }
    }

    return { complete: false, flags };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly width: number;
    readonly height: number;
    readonly solution: readonly number[];
    readonly rowClues: readonly (readonly Clue[])[];
    readonly colClues: readonly (readonly Clue[])[];
    readonly totalColored: number;
    cells: number[];
    history: CellChange[][];
    mistakes: number;
    won: boolean;

    constructor(puzzle: Puzzle) {
      this.puzzle = puzzle;
      this.height = puzzle.rows.length;
      this.width = puzzle.rows[0]?.length ?? puzzle.size;
      this.solution = decodeGrid(puzzle);
      const { rowClues, colClues } = computeAllClues(this.solution, this.width, this.height);
      this.rowClues = rowClues;
      this.colClues = colClues;
      this.totalColored = this.solution.filter(v => v > 0).length;
      this.cells = new Array<number>(this.width * this.height).fill(EMPTY);
      this.history = [];
      this.mistakes = 0;
      this.won = false;
    }

    index(r: number, c: number): number {
      return r * this.width + c;
    }

    rowValues(r: number): number[] {
      const start = r * this.width;
      return this.cells.slice(start, start + this.width);
    }

    colValues(c: number): number[] {
      const out: number[] = [];
      for (let r = 0; r < this.height; r++) out.push(this.cells[r * this.width + c]!);
      return out;
    }

    rowStatus(r: number) {
      return matchLineClueFlags(this.rowValues(r), this.rowClues[r]!);
    }

    colStatus(c: number) {
      return matchLineClueFlags(this.colValues(c), this.colClues[c]!);
    }

    filledCount(): number {
      let count = 0;
      for (const v of this.cells) if (v > 0) count++;
      return count;
    }

    hasProgress(): boolean {
      if (this.history.length > 0) return true;
      for (let i = 0; i < this.cells.length; i++) {
        const v = this.cells[i]!;
        if (v === EMPTY) continue;
        if (v > 0) return true;
        const r = Math.floor(i / this.width);
        const c = i % this.width;
        if (this.rowClues[r]!.length > 0 && this.colClues[c]!.length > 0) return true;
      }
      return false;
    }

    /**
     * Automatically cross all blank cells in rows/columns whose clue is 0 (empty).
     * Does not add to undo history.
     */
    fillZeroLines(): boolean {
      if (this.won) return false;
      let changed = false;
      for (let r = 0; r < this.height; r++) {
        if (this.rowClues[r]!.length === 0) {
          for (let c = 0; c < this.width; c++) {
            const idx = this.index(r, c);
            if (this.cells[idx] === EMPTY) {
              this.cells[idx] = CROSS;
              changed = true;
            }
          }
        }
      }
      for (let c = 0; c < this.width; c++) {
        if (this.colClues[c]!.length === 0) {
          for (let r = 0; r < this.height; r++) {
            const idx = this.index(r, c);
            if (this.cells[idx] === EMPTY) {
              this.cells[idx] = CROSS;
              changed = true;
            }
          }
        }
      }
      return changed;
    }

    checkWin(): boolean {
      for (let r = 0; r < this.height; r++) {
        if (!cluesEqual(computeLineClues(this.rowValues(r)), this.rowClues[r]!)) return false;
      }
      for (let c = 0; c < this.width; c++) {
        if (!cluesEqual(computeLineClues(this.colValues(c)), this.colClues[c]!)) return false;
      }
      return true;
    }

    /**
     * Apply a batch of cell edits as one undoable step.
     * Optionally auto-crosses remaining blank cells in newly completed rows/cols.
     */
    applyBatch(edits: readonly { index: number; value: number }[], autoCross: boolean): CellChange[] {
      if (this.won || edits.length === 0) return [];
      const changes: CellChange[] = [];
      const touchedRows = new Set<number>();
      const touchedCols = new Set<number>();
      const maxColor = this.puzzle.palette.length;

      for (const { index, value } of edits) {
        if (index < 0 || index >= this.cells.length) continue;
        if (value < CROSS || value > maxColor) continue;
        const prev = this.cells[index]!;
        if (prev === value) continue;
        this.cells[index] = value;
        changes.push({ index, prev, next: value });
        touchedRows.add(Math.floor(index / this.width));
        touchedCols.add(index % this.width);
      }

      if (changes.length === 0) return [];

      if (autoCross) {
        for (const r of touchedRows) {
          if (this.rowStatus(r).complete) {
            for (let c = 0; c < this.width; c++) {
              const idx = this.index(r, c);
              if (this.cells[idx] === EMPTY) {
                this.cells[idx] = CROSS;
                changes.push({ index: idx, prev: EMPTY, next: CROSS });
              }
            }
          }
        }
        for (const c of touchedCols) {
          if (this.colStatus(c).complete) {
            for (let r = 0; r < this.height; r++) {
              const idx = this.index(r, c);
              if (this.cells[idx] === EMPTY) {
                this.cells[idx] = CROSS;
                changes.push({ index: idx, prev: EMPTY, next: CROSS });
              }
            }
          }
        }
      }

      this.history.push(changes);
      if (this.history.length > 300) this.history.shift();
      this.won = this.checkWin();
      return changes;
    }

    setCell(index: number, value: number, autoCross: boolean): CellChange[] {
      return this.applyBatch([{ index, value }], autoCross);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      for (let i = step.length - 1; i >= 0; i--) {
        const { index, prev } = step[i]!;
        this.cells[index] = prev;
      }
      this.won = this.checkWin();
      return true;
    }

    reset(): void {
      this.cells.fill(EMPTY);
      this.history = [];
      this.mistakes = 0;
      this.won = false;
    }

    /** All implications are conditional on the player's other marks. Never use the picture as an oracle. */
    nextHint(): HintResult {
      const colors = this.puzzle.palette.length;
      const rows = this.rowClues.map((clues, r) => analyzeLine(this.rowValues(r), clues, colors));
      const cols = this.colClues.map((clues, c) => analyzeLine(this.colValues(c), clues, colors));
      const badRow = rows.indexOf(null);
      const badCol = cols.indexOf(null);
      if (badRow >= 0 || badCol >= 0) {
        const axis = badRow >= 0 ? 'row' : 'column';
        const line = badRow >= 0 ? badRow : badCol;
        const values = axis === 'row' ? this.rowValues(line) : this.colValues(line);
        // Only identify a wrong mark when it is the sole premise on an impossible line.
        if (values.filter(v => v !== EMPTY).length === 1) {
          const offset = values.findIndex(v => v !== EMPTY);
          const r = axis === 'row' ? line : offset;
          const c = axis === 'row' ? offset : line;
          const row = this.rowValues(r);
          const col = this.colValues(c);
          row[c] = col[r] = EMPTY;
          const rowMask = analyzeLine(row, this.rowClues[r]!, colors)?.masks[c] ?? 0;
          const colMask = analyzeLine(col, this.colClues[c]!, colors)?.masks[r] ?? 0;
          const value = forcedValue(rowMask & colMask);
          if (value !== EMPTY) return {
            index: this.index(r, c), value, fixed: true, reason: { kind: 'intersection', rowMask, colMask },
          };
        }
        return { problem: 'conflict', axis, line };
      }

      let best: Hint | undefined;
      let bestScore = Infinity;
      const branches: { index: number; mask: number }[] = [];
      for (let index = 0; index < this.cells.length; index++) {
        if (this.cells[index] !== EMPTY) continue;
        const r = Math.floor(index / this.width);
        const c = index % this.width;
        const row = rows[r]!;
        const col = cols[c]!;
        const rowMask = row.masks[c]!;
        const colMask = col.masks[r]!;
        const common = rowMask & colMask;
        if (!common) return { problem: 'disjoint', index, rowMask, colMask };
        const value = forcedValue(common);
        if (value === EMPTY) {
          const other = common & (common - 1);
          if (forcedValue(other) !== EMPTY) branches.push({ index, mask: common });
          continue;
        }

        // Prefer a single line with few placements. Break ties in favor of coloring a cell.
        const useRow = rowMask === common && (colMask !== common || row.placements <= col.placements);
        const line = useRow ? row : col;
        const direct = rowMask === common || colMask === common;
        const score = direct ? line.placements : Number.MAX_SAFE_INTEGER;
        if (score > bestScore || (score === bestScore && (best?.value !== CROSS || value === CROSS))) continue;
        bestScore = score;
        if (!direct) {
          best = { index, value, fixed: false, reason: { kind: 'intersection', rowMask, colMask } };
          continue;
        }
        const axis = useRow ? 'row' : 'column';
        const pos = useRow ? c : r;
        const overlap = line.runs.find(run => run.last <= pos && run.first + run.length > pos);
        const reason: HintReason = { kind: 'line', axis, placements: line.placements };
        if (overlap) reason.overlap = overlap;
        best = { index, value, fixed: false, reason };
      }
      if (best) return best;

      // Try both states of a binary choice on scratch boards. A timeout proves nothing.
      const budget = { lines: 2400 };
      for (const { index, mask } of branches) {
        const values = [forcedValue(mask & -mask), forcedValue(mask & (mask - 1))];
        const trials = values.map(value => {
          const scratch = this.cells.slice();
          scratch[index] = value;
          return propagate(scratch, this.rowClues, this.colClues, colors, budget).conflict;
        });
        if (budget.lines < 0) break;
        if (trials[0] && trials[1]) return { problem: 'impossible', index };
        const conflict = trials[0] ?? trials[1];
        if (conflict) return {
          index, value: values[trials[0] ? 1 : 0]!, fixed: false,
          reason: { kind: 'trial', rejected: values[trials[0] ? 0 : 1]!, ...conflict },
        };
      }
      return { problem: 'stalled' };
    }

    hint(autoCross: boolean): Hint | null {
      if (this.won) return null;
      const step = this.nextHint();
      if ('problem' in step) return null;
      this.applyBatch([{ index: step.index, value: step.value }], autoCross);
      return step;
    }

    toJSON(): SavedState {
      return {
        puzzleId: this.puzzle.id,
        cells: [...this.cells],
        history: this.history.map(step => step.map(c => ({ ...c }))),
        mistakes: this.mistakes,
      };
    }

    static restore(raw: unknown, lookup: (id: string) => Puzzle | undefined): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const data = raw as Partial<SavedState>;
      if (typeof data.puzzleId !== 'string') return null;
      const puzzle = lookup(data.puzzleId);
      if (!puzzle) return null;
      const game = new Game(puzzle);
      const len = game.width * game.height;
      const maxColor = puzzle.palette.length;
      if (!Array.isArray(data.cells) || data.cells.length !== len) return null;
      for (let i = 0; i < len; i++) {
        const v = data.cells[i];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < CROSS || v > maxColor) return null;
        game.cells[i] = v;
      }
      if (Array.isArray(data.history)) {
        const restoredHistory: CellChange[][] = [];
        for (const step of data.history) {
          if (!Array.isArray(step)) continue;
          const cleanStep: CellChange[] = [];
          for (const ch of step) {
            if (
              ch && typeof ch === 'object' &&
              typeof ch.index === 'number' && Number.isInteger(ch.index) && ch.index >= 0 && ch.index < len &&
              typeof ch.prev === 'number' && Number.isInteger(ch.prev) && ch.prev >= CROSS && ch.prev <= maxColor &&
              typeof ch.next === 'number' && Number.isInteger(ch.next) && ch.next >= CROSS && ch.next <= maxColor
            ) {
              cleanStep.push({ index: ch.index, prev: ch.prev, next: ch.next });
            }
          }
          if (cleanStep.length > 0) restoredHistory.push(cleanStep);
        }
        game.history = restoredHistory.slice(-300);
      }
      if (typeof data.mistakes === 'number' && Number.isInteger(data.mistakes) && data.mistakes >= 0) {
        game.mistakes = data.mistakes;
      }
      game.won = game.checkWin();
      return game;
    }
  }

  const RANDOM_PALETTE: readonly ColorDef[] = [
    { code: '1', hex: '#e5484d' }, // Red
    { code: '2', hex: '#2b7de9' }, // Blue
    { code: '3', hex: '#f5c418' }, // Yellow
    { code: '4', hex: '#2da44e' }, // Green
    { code: '5', hex: '#8e4ec6' }, // Purple
  ];
  const MONO_PALETTE: readonly ColorDef[] = [{ code: '#', hex: '#2c3e50' }];

  function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DENSITY_TARGET: Record<Density, number> = {
    light: 0.44,
    medium: 0.56,
    dense: 0.68,
  };

  function forcedValue(mask: number): number {
    if (!mask || (mask & (mask - 1))) return EMPTY;
    return mask === 1 ? CROSS : Math.log2(mask);
  }

  /** Bit zero means a cross, bit c means color c. Starts are zero-based and inclusive. */
  export function analyzeLine(
    known: readonly number[],
    clues: readonly Clue[],
    numColors: number
  ) {
    const n = known.length;
    const m = clues.length;
    const allMask = (1 << (numColors + 1)) - 1;
    const allowed: number[] = known.map(v => {
      if (v === CROSS) return 1;
      if (v > 0) return 1 << v;
      return allMask;
    });

    // Number of cells in [0..i) that CANNOT be empty
    const noEmptyPrefix = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) noEmptyPrefix[i + 1] = noEmptyPrefix[i]! + ((allowed[i]! & 1) ? 0 : 1);

    const canPlaceRun = (c: number, start: number, len: number): boolean => {
      const bit = 1 << c;
      for (let i = start; i < start + len; i++) {
        if ((allowed[i]! & bit) === 0) return false;
      }
      return true;
    };

    // Number of placements of the first k runs in [0,i). Lines have at most 15 cells.
    const fwd = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    fwd[0]![0] = 1;
    for (let i = 1; i <= n; i++) {
      if (noEmptyPrefix[i] === 0) fwd[0]![i] = 1;
    }

    for (let k = 1; k <= m; k++) {
      const clue = clues[k - 1]!;
      const prevSame = k > 1 && clues[k - 2]!.color === clue.color;
      const gap = prevSame ? 1 : 0;
      for (let end = clue.count; end <= n; end++) {
        // Option 1: cell end-1 is empty
        if ((allowed[end - 1]! & 1) && fwd[k]![end - 1]) {
          fwd[k]![end] = fwd[k]![end - 1]!;
        }
        // Option 2: clue k-1 ends exactly at end-1 (occupying [start..end))
        const start = end - clue.count;
        if (start < gap) continue;
        if (gap === 1 && (allowed[start - 1]! & 1) === 0) continue;
        if (fwd[k - 1]![start - gap] && canPlaceRun(clue.color, start, clue.count)) {
          fwd[k]![end]! += fwd[k - 1]![start - gap]!;
        }
      }
    }

    if (!fwd[m]![n]) return null;

    // Backward DP: bwd[k][i] = true if clues [k..m) can be placed within [i..n)
    const bwd: Uint8Array[] = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
    bwd[m]![n] = 1;
    for (let i = n - 1; i >= 0; i--) {
      if ((allowed[i]! & 1) && bwd[m]![i + 1]) bwd[m]![i] = 1;
    }
    for (let k = m - 1; k >= 0; k--) {
      const clue = clues[k]!;
      const nextSame = k + 1 < m && clues[k + 1]!.color === clue.color;
      const gap = nextSame ? 1 : 0;
      for (let start = n - clue.count; start >= 0; start--) {
        if ((allowed[start]! & 1) && bwd[k]![start + 1]) {
          bwd[k]![start] = 1;
          continue;
        }
        const end = start + clue.count;
        if (end + gap > n) continue;
        if (gap === 1 && (allowed[end]! & 1) === 0) continue;
        if (bwd[k + 1]![end + gap] && canPlaceRun(clue.color, start, clue.count)) {
          bwd[k]![start] = 1;
        }
      }
    }

    // Collect valid state bitmasks across all valid placements
    const out = new Array<number>(n).fill(0);
    // Empty cells: cell i can be empty if some k has fwd[k][i] && bwd[k][i+1]
    for (let i = 0; i < n; i++) {
      if ((allowed[i]! & 1) === 0) continue;
      for (let k = 0; k <= m; k++) {
        if (fwd[k]![i] && bwd[k]![i + 1]) {
          out[i] = out[i]! | 1;
          break;
        }
      }
    }
    // A run start is possible iff both its prefix and suffix admit a placement.
    const runs = clues.map((clue, run) => ({ run, first: n, last: -1, length: clue.count }));
    for (let k = 0; k < m; k++) {
      const clue = clues[k]!;
      const prevSame = k > 0 && clues[k - 1]!.color === clue.color;
      const nextSame = k + 1 < m && clues[k + 1]!.color === clue.color;
      const preGap = prevSame ? 1 : 0;
      const postGap = nextSame ? 1 : 0;
      const bit = 1 << clue.color;
      for (let start = preGap; start + clue.count + postGap <= n; start++) {
        const end = start + clue.count;
        if (preGap === 1 && (allowed[start - 1]! & 1) === 0) continue;
        if (postGap === 1 && (allowed[end]! & 1) === 0) continue;
        if (!fwd[k]![start - preGap] || !bwd[k + 1]![end + postGap]) continue;
        if (!canPlaceRun(clue.color, start, clue.count)) continue;
        runs[k]!.first = Math.min(runs[k]!.first, start);
        runs[k]!.last = start;
        for (let i = start; i < end; i++) out[i] = out[i]! | bit;
      }
    }
    return { masks: out, placements: fwd[m]![n]!, runs };
  }

  /** Shared by puzzle scoring and hypothetical moves. Mutates only the scratch board. */
  function propagate(
    board: number[], rows: readonly (readonly Clue[])[], cols: readonly (readonly Clue[])[],
    colors: number, budget: { lines: number }
  ) {
    const width = cols.length;
    let forced = 0;
    let changed = true;
    while (changed) {
      changed = false;
      for (const axis of ['row', 'column'] as const) {
        const clues = axis === 'row' ? rows : cols;
        const length = axis === 'row' ? width : rows.length;
        for (let line = 0; line < clues.length; line++) {
          if (--budget.lines < 0) return { forced, conflict: null };
          const start = axis === 'row' ? line * width : line;
          const stride = axis === 'row' ? 1 : width;
          const known = Array.from({ length }, (_, i) => board[start + stride * i]!);
          const check = analyzeLine(known, clues[line]!, colors);
          if (!check) return { forced, conflict: { axis, line, forced } };
          for (let i = 0; i < length; i++) {
            if (known[i] !== EMPTY) continue;
            const value = forcedValue(check.masks[i]!);
            if (value === EMPTY) continue;
            board[start + stride * i] = value;
            forced++;
            changed = true;
          }
        }
      }
    }
    return { forced, conflict: null };
  }

  /** Ratio of cells solved through row/column line propagation. */
  export function lineSolvability(grid: readonly number[], width: number, height: number, numColors: number): number {
    const { rowClues, colClues } = computeAllClues(grid, width, height);
    const board = new Array<number>(width * height).fill(EMPTY);
    const result = propagate(board, rowClues, colClues, numColors, { lines: 40 * (width + height) });
    return result.conflict ? 0 : result.forced / board.length;
  }

  function generateCandidateGrid(
    size: Size,
    colorCount: number,
    density: Density,
    rand: () => number
  ): number[] {
    const target = DENSITY_TARGET[density];
    const grid = new Array<number>(size * size).fill(0);
    const symmetric = rand() < 0.35;

    // 1. Seed initial blobs with slight spatial coherence
    for (let r = 0; r < size; r++) {
      const colLimit = symmetric ? Math.ceil(size / 2) : size;
      for (let c = 0; c < colLimit; c++) {
        const left = c > 0 ? grid[r * size + c - 1]! : 0;
        const up = r > 0 ? grid[(r - 1) * size + c]! : 0;
        const neighborBoost = (left > 0 ? 0.14 : -0.05) + (up > 0 ? 0.14 : -0.05);
        const p = Math.min(0.88, Math.max(0.12, target + neighborBoost));
        let val = 0;
        if (rand() < p) {
          if (colorCount === 1) {
            val = 1;
          } else if (left > 0 && rand() < 0.55) {
            val = left;
          } else if (up > 0 && rand() < 0.55) {
            val = up;
          } else {
            val = 1 + Math.floor(rand() * colorCount);
          }
        }
        grid[r * size + c] = val;
        if (symmetric) grid[r * size + (size - 1 - c)] = val;
      }
    }

    // 2. Ensure no completely empty rows or columns
    for (let r = 0; r < size; r++) {
      let has = false;
      for (let c = 0; c < size; c++) if (grid[r * size + c]! > 0) { has = true; break; }
      if (!has) {
        const c = Math.floor(rand() * size);
        grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
      }
    }
    for (let c = 0; c < size; c++) {
      let has = false;
      for (let r = 0; r < size; r++) if (grid[r * size + c]! > 0) { has = true; break; }
      if (!has) {
        const r = Math.floor(rand() * size);
        grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
      }
    }

    // 3. Ensure every requested color appears at least once
    if (colorCount > 1) {
      const counts = new Array<number>(colorCount + 1).fill(0);
      for (const v of grid) counts[v]!++;
      for (let color = 1; color <= colorCount; color++) {
        if (counts[color] === 0) {
          // Never take the last square of another color.
          const donors = grid.flatMap((v, i) => v === 0 || counts[v]! > 1 ? [i] : []);
          const idx = donors[Math.floor(rand() * donors.length)]!;
          counts[grid[idx]!]!--;
          grid[idx] = color;
          counts[color] = 1;
        }
      }
    }
    return grid;
  }

  export function formatRandomId(spec: RandomSpec): string {
    const d = spec.density[0]; // l | m | d
    return `rand:${spec.mode}:${spec.size}:${spec.colorCount}:${d}:${spec.seed >>> 0}`;
  }

  export function parseRandomId(id: string): RandomSpec | null {
    if (!id.startsWith('rand:')) return null;
    const parts = id.split(':');
    if (parts.length !== 6) return null;
    const mode = parts[1];
    const size = Number(parts[2]);
    const colorCount = Number(parts[3]);
    const dChar = parts[4];
    const seed = Number(parts[5]);
    if (mode !== 'mono' && mode !== 'color') return null;
    if (size !== 5 && size !== 10 && size !== 15) return null;
    if (!Number.isInteger(colorCount) || colorCount < 1 || colorCount > 5) return null;
    if (mode === 'mono' && colorCount !== 1) return null;
    if (mode === 'color' && colorCount < 2) return null;
    const density: Density | null = dChar === 'l' ? 'light' : dChar === 'm' ? 'medium' : dChar === 'd' ? 'dense' : null;
    if (!density) return null;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
    return { mode, size, colorCount, density, seed };
  }

  export function generateRandomPuzzle(options: {
    mode: Mode;
    size: Size;
    colorCount?: number;
    density?: Density;
    seed?: number;
  }): Puzzle {
    const mode = options.mode;
    const size = options.size;
    const colorCount = mode === 'mono' ? 1 : Math.min(5, Math.max(2, options.colorCount ?? 3));
    const density: Density = options.density ?? 'medium';
    const seed = (options.seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0;
    const spec: RandomSpec = { mode, size, colorCount, density, seed };

    const rand = mulberry32(seed);
    const attempts = size === 5 ? 24 : size === 10 ? 18 : 8;
    let bestGrid: number[] | null = null;
    let bestScore = -1;

    for (let a = 0; a < attempts; a++) {
      const candidate = generateCandidateGrid(size, colorCount, density, rand);
      const score = lineSolvability(candidate, size, size, colorCount);
      if (score > bestScore) {
        bestScore = score;
        bestGrid = candidate;
      }
      if (score >= 1) break;
    }

    const palette = mode === 'mono' ? MONO_PALETTE : RANDOM_PALETTE.slice(0, colorCount);
    const grid = bestGrid!;
    const rows: string[] = [];
    for (let r = 0; r < size; r++) {
      let line = '';
      for (let c = 0; c < size; c++) {
        const v = grid[r * size + c]!;
        line += v === 0 ? '.' : palette[v - 1]!.code;
      }
      rows.push(line);
    }

    const tag = String(seed % 10000).padStart(4, '0');
    return {
      id: formatRandomId(spec),
      mode,
      size,
      category: 'random',
      names: {
        'zh-CN': `随机图案 #${tag}`,
        'zh-TW': `隨機圖案 #${tag}`,
        en: `Random #${tag}`,
        ja: `ランダム #${tag}`,
      },
      palette,
      rows,
    };
  }

  export function isRandomPuzzle(id: string): boolean {
    return id.startsWith('rand:');
  }
}
