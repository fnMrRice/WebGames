namespace Stars {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Player mark: 0 = empty, 1 = star, 2 = cross */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly regions: readonly number[]; // region id 0..size-1 for each cell
    readonly solution: readonly boolean[]; // true = star
  }

  export interface Hint extends CountHints.Hint {
    readonly action: 'place' | 'remove';
  }

  export interface Status {
    readonly cellError: readonly boolean[];
    readonly starCount: number;
    readonly targetStars: number;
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

  // Connected partitions from the generator. Each digit identifies a region.
  const RESERVE_REGIONS: Record<Difficulty, readonly string[][]> = {
    easy: [['22000', '42211', '42233', '42233', '44333']],
    medium: [['000022', '001122', '332222', '333344', '333354', '333554']],
    hard: [
      ['3330001', '3330001', '3330244', '3330244', '3334444', '5554444', '6655554'],
      ['4431000', '2431100', '2433300', '4433555', '4443555', '4663555', '6666665'],
      ['4330111', '4430211', '4432211', '4433551', '4465555', '4666555', '6666555'],
    ],
  };

  function randomStarPlacement(n: number, rng: () => number): number[] | null {
    const colOfRow = new Int32Array(n).fill(-1);
    const usedCol = new Uint8Array(n);
    const cols = Array.from({ length: n }, (_, i) => i);

    function place(r: number): boolean {
      if (r === n) return true;
      const order = PuzzleCore.shuffle(cols.slice(), rng);
      for (const c of order) {
        if (usedCol[c]) continue;
        if (r > 0 && Math.abs(colOfRow[r - 1]! - c) <= 1) continue;
        colOfRow[r] = c;
        usedCol[c] = 1;
        if (place(r + 1)) return true;
        usedCol[c] = 0;
        colOfRow[r] = -1;
      }
      return false;
    }

    return place(0) ? Array.from(colOfRow) : null;
  }

  export function countSolutions(
    n: number,
    regions: readonly number[],
    limit = 2,
    nodeLimit = 20000,
    assumption?: {index:number; on:boolean},
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const usedCol = new Uint8Array(n);
    const usedReg = new Uint8Array(n);
    const colOfRow = new Int32Array(n).fill(-1);

    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function search(r: number) {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (r === n) {
        solutions++;
        if (!firstSol) {
          firstSol = new Array<boolean>(n * n).fill(false);
          for (let i = 0; i < n; i++) firstSol[i * n + colOfRow[i]!] = true;
        }
        return;
      }

      for (let c = 0; c < n; c++) {
        if (usedCol[c]) continue;
        if (r > 0 && Math.abs(colOfRow[r - 1]! - c) <= 1) continue;
        if (assumption && Math.floor(assumption.index/n) === r && (assumption.index%n === c) !== assumption.on) continue;
        const reg = regions[r * n + c]!;
        if (usedReg[reg]) continue;
        usedCol[c] = 1;
        usedReg[reg] = 1;
        colOfRow[r] = c;
        search(r + 1);
        usedCol[c] = 0;
        usedReg[reg] = 0;
        colOfRow[r] = -1;
        if (solutions >= limit || nodes >= nodeLimit) break;
      }
    }

    search(0);
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 1200): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const templates = RESERVE_REGIONS[difficulty];
    const n = templates[0]!.length;
    const total = n * n;
    const rng = PuzzleCore.createRng(`stars:${difficulty}:${seed}`);

    function checked(regions: number[]): Puzzle | null {
      const { count, solution, truncated } = countSolutions(n, regions, 2, 16000);
      if (count !== 1 || truncated || !solution) return null;
      return { size: n, difficulty, seed, regions, solution };
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const colOfRow = randomStarPlacement(n, rng);
      if (!colOfRow) continue;

      const regions = new Array<number>(total).fill(-1);
      const frontiers: number[][] = Array.from({ length: n }, () => []);
      const regSizes = new Int32Array(n);
      let filled = 0;

      for (let r = 0; r < n; r++) {
        const idx = r * n + colOfRow[r]!;
        regions[idx] = r;
        frontiers[r]!.push(idx);
        regSizes[r] = 1;
        filled++;
      }

      // Multi-source randomized region growth (keep 1-2 compact anchor regions for crisp unique deduction)
      const cap = new Int32Array(n).fill(total);
      const compactCount = n >= 6 ? 2 : 1;
      for (let k = 0; k < compactCount; k++) {
        cap[Math.floor(rng() * n)] = PuzzleCore.randInt(rng, 2, 3);
      }

      while (filled < total) {
        const active: number[] = [];
        for (let r = 0; r < n; r++) {
          if (frontiers[r]!.length > 0 && regSizes[r]! < cap[r]!) active.push(r);
        }
        // If all uncapped regions stalled, lift caps
        if (active.length === 0) {
          for (let r = 0; r < n; r++) if (frontiers[r]!.length > 0) active.push(r);
        }
        if (active.length === 0) break;
        const reg = active[Math.floor(rng() * active.length)]!;
        const list = frontiers[reg]!;
        const pickIdx = Math.floor(rng() * list.length);
        const cur = list[pickIdx]!;
        const cr = Math.floor(cur / n);
        const cc = cur % n;
        const nbs: number[] = [];
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr * n + nc] === -1) {
            nbs.push(nr * n + nc);
          }
        }
        if (nbs.length === 0) {
          list.splice(pickIdx, 1);
          continue;
        }
        const next = nbs[Math.floor(rng() * nbs.length)]!;
        regions[next] = reg;
        list.push(next);
        regSizes[reg] = regSizes[reg]! + 1;
        filled++;
      }

      if (filled !== total) continue;
      const puzzle = checked(regions);
      if (puzzle) return puzzle;
    }

    // Reflections and transposition preserve adjacency and the one-star constraints.
    const rows = templates[PuzzleCore.randInt(rng, 0, templates.length - 1)]!;
    const symmetry = PuzzleCore.randInt(rng, 0, 7);
    const regions = Array.from({ length: total }, (_, i) => {
      let r = Math.floor(i / n), c = i % n;
      if (symmetry & 1) r = n - 1 - r;
      if (symmetry & 2) c = n - 1 - c;
      if (symmetry & 4) [r, c] = [c, r];
      return Number(rows[r]![c]);
    });
    const puzzle = checked(regions);
    if (!puzzle) throw new Error('Invalid Stars reserve partition');
    return puzzle;
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const n = puzzle.size;
    const total = n * n;
    const cellError = new Array<boolean>(total).fill(false);
    const rowStars: number[][] = Array.from({ length: n }, () => []);
    const colStars: number[][] = Array.from({ length: n }, () => []);
    const regStars: number[][] = Array.from({ length: n }, () => []);

    let starCount = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (marks[i] !== 1) continue;
        starCount++;
        rowStars[r]!.push(i);
        colStars[c]!.push(i);
        regStars[puzzle.regions[i]!]!.push(i);
        for (const [dr, dc] of PuzzleCore.DIRS8) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && marks[nr * n + nc] === 1) {
            cellError[i] = true;
            cellError[nr * n + nc] = true;
          }
        }
      }
    }

    for (const groups of [rowStars, colStars, regStars]) {
      for (const arr of groups) {
        if (arr.length > 1) for (const idx of arr) cellError[idx] = true;
      }
    }

    let errorCount = 0;
    for (let i = 0; i < total; i++) if (cellError[i]) errorCount++;
    const allOne =
      rowStars.every(a => a.length === 1) &&
      colStars.every(a => a.length === 1) &&
      regStars.every(a => a.length === 1);
    const solved = errorCount === 0 && allOne && starCount === n;
    return { cellError, starCount, targetStars: n, errorCount, solved };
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

    toggleStar(index: number): boolean {
      if (index < 0 || index >= this.marks.length) return false;
      return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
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
      const h = GridHints.stars(this, true);
      return h && { ...h, action: h.on ? 'place' : 'remove' };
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
