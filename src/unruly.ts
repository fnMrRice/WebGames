namespace Unruly {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Cell value: 0 = empty, 1 = dark, 2 = light */
  export type Tile = 0 | 1 | 2;

  export interface Puzzle {
    readonly size: number; // always even (6, 8, 10)
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly givens: readonly Tile[];
    readonly solution: readonly (1 | 2)[];
  }

  export interface Hint {
    readonly index: number;
    readonly tile: 1 | 2;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  export interface Status {
    readonly cellError: readonly boolean[];
    readonly filledCount: number;
    readonly totalCells: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly tiles: readonly Tile[];
    readonly history: readonly { index: number; prev: Tile; next: Tile }[];
  }

  const SIZES: Record<Difficulty, { n: number; keepRatio: number }> = {
    easy:   { n: 6,  keepRatio: 0.34 },
    medium: { n: 8,  keepRatio: 0.30 },
    hard:   { n: 10, keepRatio: 0.28 },
  };

  function generateSolvedBoard(n: number, rng: () => number): (1 | 2)[] {
    const half = n / 2;
    const grid = new Int8Array(n * n);
    const rowC1 = new Int8Array(n);
    const rowC2 = new Int8Array(n);
    const colC1 = new Int8Array(n);
    const colC2 = new Int8Array(n);

    function canPlace(r: number, c: number, v: 1 | 2): boolean {
      if (v === 1 && (rowC1[r]! >= half || colC1[c]! >= half)) return false;
      if (v === 2 && (rowC2[r]! >= half || colC2[c]! >= half)) return false;
      if (c >= 2 && grid[r * n + c - 1] === v && grid[r * n + c - 2] === v) return false;
      if (r >= 2 && grid[(r - 1) * n + c] === v && grid[(r - 2) * n + c] === v) return false;
      return true;
    }

    function fill(idx: number): boolean {
      if (idx === n * n) return true;
      const r = Math.floor(idx / n);
      const c = idx % n;
      const first: 1 | 2 = rng() < 0.5 ? 1 : 2;
      const second: 1 | 2 = first === 1 ? 2 : 1;
      for (const v of [first, second] as const) {
        if (!canPlace(r, c, v)) continue;
        grid[idx] = v;
        if (v === 1) { rowC1[r] = rowC1[r]! + 1; colC1[c] = colC1[c]! + 1; }
        else { rowC2[r] = rowC2[r]! + 1; colC2[c] = colC2[c]! + 1; }
        if (fill(idx + 1)) return true;
        grid[idx] = 0;
        if (v === 1) { rowC1[r] = rowC1[r]! - 1; colC1[c] = colC1[c]! - 1; }
        else { rowC2[r] = rowC2[r]! - 1; colC2[c] = colC2[c]! - 1; }
      }
      return false;
    }

    fill(0);
    return Array.from(grid) as (1 | 2)[];
  }

  export function countSolutions(
    n: number,
    givens: readonly Tile[],
    limit = 2,
    nodeLimit = 24000
  ): { count: number; solution: (1 | 2)[] | null; truncated: boolean } {
    const half = n / 2;
    const total = n * n;
    const grid = new Int8Array(total);
    const trail: number[] = [];

    let solutions = 0;
    let firstSol: (1 | 2)[] | null = null;
    let nodes = 0;

    function assign(idx: number, v: 1 | 2): boolean {
      const cur = grid[idx]!;
      if (cur === v) return true;
      if (cur !== 0) return false;
      trail.push(idx);
      grid[idx] = v;
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) grid[trail.pop()!] = 0;
    }

    for (let i = 0; i < total; i++) {
      if (givens[i] === 1 || givens[i] === 2) {
        if (!assign(i, givens[i]! as 1 | 2)) return { count: 0, solution: null, truncated: false };
      }
    }

    function propagateLine(indices: readonly number[]): boolean {
      let c1 = 0;
      let c2 = 0;
      for (let i = 0; i < n; i++) {
        const v = grid[indices[i]!]!;
        if (v === 1) c1++;
        else if (v === 2) c2++;
      }
      if (c1 > half || c2 > half) return false;

      // Triple avoidance & forced opposites
      for (let i = 0; i < n - 2; i++) {
        const i0 = indices[i]!;
        const i1 = indices[i + 1]!;
        const i2 = indices[i + 2]!;
        const v0 = grid[i0]!;
        const v1 = grid[i1]!;
        const v2 = grid[i2]!;
        if (v0 !== 0 && v0 === v1 && v1 === v2) return false;
        if (v0 !== 0 && v0 === v1 && v2 === 0) {
          if (!assign(i2, v0 === 1 ? 2 : 1)) return false;
        } else if (v1 !== 0 && v1 === v2 && v0 === 0) {
          if (!assign(i0, v1 === 1 ? 2 : 1)) return false;
        } else if (v0 !== 0 && v0 === v2 && v1 === 0) {
          if (!assign(i1, v0 === 1 ? 2 : 1)) return false;
        }
      }

      // Quota completion
      c1 = 0; c2 = 0;
      for (let i = 0; i < n; i++) {
        const v = grid[indices[i]!]!;
        if (v === 1) c1++;
        else if (v === 2) c2++;
      }
      if (c1 > half || c2 > half) return false;
      if (c1 === half && c2 < half) {
        for (let i = 0; i < n; i++) {
          if (grid[indices[i]!] === 0 && !assign(indices[i]!, 2)) return false;
        }
      } else if (c2 === half && c1 < half) {
        for (let i = 0; i < n; i++) {
          if (grid[indices[i]!] === 0 && !assign(indices[i]!, 1)) return false;
        }
      }
      return true;
    }

    const lines: number[][] = [];
    for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c));
    for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c));

    function propagate(): boolean {
      let prevLen = -1;
      while (trail.length !== prevLen) {
        prevLen = trail.length;
        for (let i = 0; i < lines.length; i++) {
          if (!propagateLine(lines[i]!)) return false;
        }
      }
      return true;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      const mark = trail.length;
      if (!propagate()) {
        undo(mark);
        return;
      }

      // Pick first empty cell in tightest line
      let pick = -1;
      let bestUnk = n + 1;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        let unk = 0;
        let first = -1;
        for (let j = 0; j < n; j++) {
          if (grid[line[j]!] === 0) {
            if (first < 0) first = line[j]!;
            unk++;
          }
        }
        if (unk > 0 && unk < bestUnk) {
          bestUnk = unk;
          pick = first;
        }
      }

      if (pick < 0) {
        solutions++;
        if (!firstSol) firstSol = Array.from(grid) as (1 | 2)[];
        undo(mark);
        return;
      }

      const m1 = trail.length;
      if (assign(pick, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trail.length;
        if (assign(pick, 2)) search();
        undo(m2);
      }

      undo(mark);
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const n = cfg.n;
    const rng = PuzzleCore.createRng(`unruly:${difficulty}:${seed}`);

    const solution = generateSolvedBoard(n, rng);
    const givens: Tile[] = solution.slice();
    const order = Array.from({ length: n * n }, (_, i) => i);
    PuzzleCore.shuffle(order, rng);

    const minKeep = Math.max(n, Math.floor(n * n * cfg.keepRatio));
    let kept = n * n;

    for (const idx of order) {
      if (kept <= minKeep) break;
      const saved = givens[idx]!;
      givens[idx] = 0;
      const check = countSolutions(n, givens, 2, 6000);
      if (check.count === 1 && !check.truncated) {
        kept--;
      } else {
        givens[idx] = saved;
      }
    }

    return { size: n, difficulty, seed, givens, solution };
  }

  export function evaluate(puzzle: Puzzle, tiles: readonly Tile[]): Status {
    const n = puzzle.size;
    const half = n / 2;
    const total = n * n;
    const cellError = new Array<boolean>(total).fill(false);

    let filledCount = 0;
    for (let i = 0; i < total; i++) if (tiles[i]! > 0) filledCount++;

    // Triple violations
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n - 2; c++) {
        const v = tiles[r * n + c]!;
        if (v > 0 && tiles[r * n + c + 1] === v && tiles[r * n + c + 2] === v) {
          cellError[r * n + c] = true;
          cellError[r * n + c + 1] = true;
          cellError[r * n + c + 2] = true;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < n - 2; r++) {
        const v = tiles[r * n + c]!;
        if (v > 0 && tiles[(r + 1) * n + c] === v && tiles[(r + 2) * n + c] === v) {
          cellError[r * n + c] = true;
          cellError[(r + 1) * n + c] = true;
          cellError[(r + 2) * n + c] = true;
        }
      }
    }

    // Row/col over-quota violations
    for (let r = 0; r < n; r++) {
      let c1 = 0; let c2 = 0;
      for (let c = 0; c < n; c++) {
        if (tiles[r * n + c] === 1) c1++;
        else if (tiles[r * n + c] === 2) c2++;
      }
      if (c1 > half) for (let c = 0; c < n; c++) if (tiles[r * n + c] === 1) cellError[r * n + c] = true;
      if (c2 > half) for (let c = 0; c < n; c++) if (tiles[r * n + c] === 2) cellError[r * n + c] = true;
    }
    for (let c = 0; c < n; c++) {
      let c1 = 0; let c2 = 0;
      for (let r = 0; r < n; r++) {
        if (tiles[r * n + c] === 1) c1++;
        else if (tiles[r * n + c] === 2) c2++;
      }
      if (c1 > half) for (let r = 0; r < n; r++) if (tiles[r * n + c] === 1) cellError[r * n + c] = true;
      if (c2 > half) for (let r = 0; r < n; r++) if (tiles[r * n + c] === 2) cellError[r * n + c] = true;
    }

    let errorCount = 0;
    for (let i = 0; i < total; i++) if (cellError[i]) errorCount++;
    const solved = filledCount === total && errorCount === 0;
    return { cellError, filledCount, totalCells: total, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly tiles: Tile[];
    private readonly history: { index: number; prev: Tile; next: Tile }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.tiles = this.puzzle.givens.slice();
    }

    get status(): Status {
      return evaluate(this.puzzle, this.tiles);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setTile(index: number, next: Tile): boolean {
      if (index < 0 || index >= this.tiles.length) return false;
      if (this.puzzle.givens[index]! > 0) return false;
      const prev = this.tiles[index]!;
      if (prev === next) return false;
      this.tiles[index] = next;
      this.history.push({ index, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleTile(index: number, target: 1 | 2): boolean {
      if (index < 0 || index >= this.tiles.length || this.puzzle.givens[index]! > 0) return false;
      return this.setTile(index, this.tiles[index] === target ? 0 : target);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.tiles[step.index] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      for (let i = 0; i < this.tiles.length; i++) this.tiles[i] = this.puzzle.givens[i]!;
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const { size: n } = this.puzzle;
      const symbol = (d: number): string => d === 1 ? '1' : '0';
      const half = n / 2;
      const label = hintText(`0 和 1 各 ${half} 个`, `0 和 1 各 ${half} 個`,
        `${half} of each digit`, `0 と 1 は各 ${half} 個`);
      const orders = NumberHints.tuples(n, 3, false).filter(row =>
        row.filter(d => d === 1).length === half &&
        row.every((d, j) => d !== row[j - 1] || d !== row[j - 2]));
      const rules = NumberHints.lines(n, (cells, name) => {
        const line = NumberHints.table(cells, `${name} ${label}`, orders, symbol);
        return {
          ...line,
          supports(masks) {
            const result = line.supports(masks);
            const detail = (k: number): string => {
              const excluded = result.allowed[k] === 1 ? 2 : 1;
              const digit = symbol(excluded);
              const pattern = cells.map(i => masks[i] === 3 ? '□' : symbol(masks[i]!));
              for (let j = Math.max(0, k - 2); j <= Math.min(k, n - 3); j++) {
                if (pattern.slice(j, j + 3).filter(v => v === digit).length !== 2) continue;
                return `${pattern.join('')} → × ${digit.repeat(3)}`;
              }
              if (pattern.filter(v => v === digit).length === half) {
                return `${pattern.join('')} → ${digit} (${half}/${half})`;
              }
              return result.example ?? '';
            };
            return { ...result, detail };
          },
        };
      });
      const principle = hintText(
        '每行每列 0 和 1 数量相同，不能连续三个相同。',
        '每行每列 0 和 1 數量相同，不能連續三個相同。',
        'Each row and column needs equal numbers of 0s and 1s, with no three alike in a row.',
        '各行・各列の 0 と 1 は同数で、同じ数字の 3 連続は禁止です。');
      const move = NumberHints.explain(n, 2, this.tiles, rules, principle, this.puzzle.givens, symbol);
      return move && { index: move.index, tile: move.value as 1 | 2, reason: move.reason, kind: move.kind };
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        tiles: this.tiles.slice(),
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
      if (!Array.isArray(obj.tiles)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.tiles.length !== game.tiles.length) return null;
      for (let i = 0; i < obj.tiles.length; i++) {
        const v = obj.tiles[i];
        if (v !== 0 && v !== 1 && v !== 2) return null;
        if (game.puzzle.givens[i]! > 0 && v !== game.puzzle.givens[i]) return null;
        game.tiles[i] = v;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.index === 'number' && h.index >= 0 && h.index < game.tiles.length &&
              (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
              (h.next === 0 || h.next === 1 || h.next === 2)) {
            game.history.push({ index: h.index, prev: h.prev, next: h.next });
          }
        }
      }
      game.started = game.history.length > 0 || game.tiles.some((v, i) => v !== game.puzzle.givens[i]);
      game.won = game.status.solved;
      return game;
    }
  }
}
