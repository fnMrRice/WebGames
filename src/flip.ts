namespace Flip {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly initial: readonly boolean[]; // true = lit, false = dark
    readonly par: number;
  }

  export interface Hint {
    readonly index: number;
  }

  export interface Status {
    readonly litCount: number;
    readonly totalCells: number;
    readonly moves: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly board: readonly boolean[];
    readonly history: readonly number[];
  }

  const SIZES: Record<Difficulty, { n: number; taps: number }> = {
    easy:   { n: 4, taps: 5 },
    medium: { n: 5, taps: 8 },
    hard:   { n: 6, taps: 11 },
  };

  export function applyTap(n: number, board: boolean[], index: number) {
    const r = Math.floor(index / n);
    const c = index % n;
    board[index] = !board[index];
    for (const [dr, dc] of PuzzleCore.DIRS4) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
        const ni = nr * n + nc;
        board[ni] = !board[ni];
      }
    }
  }

  /** Solve over GF(2) to find a valid sequence of taps turning all dark cells lit. */
  export function solveGF2(n: number, board: readonly boolean[]): number[] | null {
    const total = n * n;
    // Build augmented matrix [A | b] where A[i][j] = 1 iff tapping j flips i, b[i] = 1 iff board[i] is dark
    const rows: Uint8Array[] = [];
    for (let i = 0; i < total; i++) {
      const row = new Uint8Array(total + 1);
      const r = Math.floor(i / n);
      const c = i % n;
      row[i] = 1;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) row[nr * n + nc] = 1;
      }
      row[total] = board[i] ? 0 : 1;
      rows.push(row);
    }

    const pivotCol = new Int32Array(total).fill(-1);
    let r = 0;
    for (let c = 0; c < total && r < total; c++) {
      let piv = -1;
      for (let i = r; i < total; i++) {
        if (rows[i]![c] === 1) { piv = i; break; }
      }
      if (piv < 0) continue;
      if (piv !== r) {
        const tmp = rows[r]!;
        rows[r] = rows[piv]!;
        rows[piv] = tmp;
      }
      pivotCol[r] = c;
      for (let i = 0; i < total; i++) {
        if (i !== r && rows[i]![c] === 1) {
          const target = rows[i]!;
          const src = rows[r]!;
          for (let j = c; j <= total; j++) target[j] = target[j]! ^ src[j]!;
        }
      }
      r++;
    }

    // Check consistency
    for (let i = r; i < total; i++) {
      if (rows[i]![total] === 1) return null;
    }

    // The first solution need not be shortest. The shipped 4–6 grids have
    // at most four free columns. Compare all choices on those boards.
    const free = Array.from({length:total}, (_, i) => i).filter(i => !pivotCol.includes(i));
    let best: number[] | null = null;
    const combinations = free.length <= 12 ? 2 ** free.length : 1;
    for (let bits = 0; bits < combinations; bits++) {
      const chosen = free.filter((_, k) => bits & (1 << k));
      const taps = [...chosen];
      for (let i = 0; i < r; i++) {
        const row = rows[i]!;
        if (chosen.reduce((v, c) => v ^ row[c]!, row[total]!)) taps.push(pivotCol[i]!);
      }
      if (!best || taps.length < best.length) best = taps;
    }
    return best;
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const total = n * n;
    const rng = PuzzleCore.createRng(`flip:${difficulty}:${seed}`);

    const board = new Array<boolean>(total).fill(true);
    const order = Array.from({ length: total }, (_, i) => i);
    PuzzleCore.shuffle(order, rng);
    for (let i = 0; i < cfg.taps; i++) applyTap(n, board, order[i]!);

    // Ensure board is not trivially already solved
    if (board.every(Boolean)) applyTap(n, board, order[0]!);

    const sol = solveGF2(n, board);
    return { size: n, difficulty, seed, initial: board, par: sol ? sol.length : cfg.taps };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly board: boolean[];
    private readonly history: number[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.board = this.puzzle.initial.slice();
    }

    get status(): Status {
      let litCount = 0;
      for (const b of this.board) if (b) litCount++;
      return {
        litCount,
        totalCells: this.board.length,
        moves: this.history.length,
        solved: litCount === this.board.length,
      };
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    tap(index: number): boolean {
      if (index < 0 || index >= this.board.length) return false;
      applyTap(this.puzzle.size, this.board, index);
      this.history.push(index);
      this.started = true;
      this.won = this.board.every(Boolean);
      return true;
    }

    undo(): boolean {
      const idx = this.history.pop();
      if (idx === undefined) return false;
      applyTap(this.puzzle.size, this.board, idx);
      this.won = this.board.every(Boolean);
      return true;
    }

    reset() {
      for (let i = 0; i < this.board.length; i++) this.board[i] = this.puzzle.initial[i]!;
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const sol = solveGF2(this.puzzle.size, this.board);
      if (!sol || sol.length === 0) return null;
      return { index: sol[0]! };
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        board: this.board.slice(),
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
      if (!Array.isArray(obj.board)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.board.length !== game.board.length) return null;
      for (let i = 0; i < obj.board.length; i++) {
        if (typeof obj.board[i] !== 'boolean') return null;
        game.board[i] = obj.board[i] as boolean;
      }
      if (Array.isArray(obj.history)) {
        for (const h of obj.history) {
          if (typeof h === 'number' && Number.isInteger(h) && h >= 0 && h < game.board.length) {
            game.history.push(h);
          }
        }
      }
      game.started = game.history.length > 0 || game.board.some((b, i) => b !== game.puzzle.initial[i]);
      game.won = game.board.every(Boolean);
      return game;
    }
  }
}
