namespace Nonogram {
  export type Mode = 'mono' | 'color';
  export type Size = 5 | 10 | 15;
  export type Category = 'animal' | 'food' | 'nature' | 'object' | 'symbol';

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
      return this.cells.some(v => v !== EMPTY);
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

    /**
     * Reveal a helpful cell: first fix any wrong cell, otherwise reveal an uncolored target cell,
     * otherwise cross an empty non-target cell.
     */
    hint(autoCross: boolean): { index: number; value: number; fixed: boolean } | null {
      if (this.won) return null;
      // 1. Wrongly colored cell or wrongly crossed cell
      for (let i = 0; i < this.cells.length; i++) {
        const cur = this.cells[i]!;
        const sol = this.solution[i]!;
        if (cur > 0 && cur !== sol) {
          const next = sol > 0 ? sol : CROSS;
          this.applyBatch([{ index: i, value: next }], autoCross);
          return { index: i, value: next, fixed: true };
        }
        if (cur === CROSS && sol > 0) {
          this.applyBatch([{ index: i, value: sol }], autoCross);
          return { index: i, value: sol, fixed: true };
        }
      }
      // 2. Unfilled colored cell (pick one from a row/col that is closest to completion)
      let bestIdx = -1;
      let bestScore = Infinity;
      for (let i = 0; i < this.cells.length; i++) {
        if (this.cells[i] === EMPTY && this.solution[i]! > 0) {
          const r = Math.floor(i / this.width);
          const c = i % this.width;
          let remRow = 0;
          for (let cc = 0; cc < this.width; cc++) {
            const idx = this.index(r, cc);
            if (this.cells[idx] !== this.solution[idx] && this.solution[idx]! > 0) remRow++;
          }
          let remCol = 0;
          for (let rr = 0; rr < this.height; rr++) {
            const idx = this.index(rr, c);
            if (this.cells[idx] !== this.solution[idx] && this.solution[idx]! > 0) remCol++;
          }
          const score = Math.min(remRow, remCol);
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
      }
      if (bestIdx >= 0) {
        const val = this.solution[bestIdx]!;
        this.applyBatch([{ index: bestIdx, value: val }], autoCross);
        return { index: bestIdx, value: val, fixed: false };
      }
      return null;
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
}
