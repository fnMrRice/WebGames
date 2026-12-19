namespace LightUp {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /**
   * Cell type in the puzzle definition:
   * -2 = empty white cell
   * -1 = unnumbered black wall
   * 0..4 = numbered black wall requiring that many orthogonal bulbs
   */
  export type CellDef = -2 | -1 | 0 | 1 | 2 | 3 | 4;

  /** Player mark on a white cell: 0 = empty, 1 = bulb, 2 = cross mark */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly cells: readonly CellDef[];
    readonly solution: readonly boolean[]; // true where bulb belongs
  }

  export interface Hint {
    readonly index: number;
    readonly action: 'place' | 'remove' | 'mark';
  }

  export interface Status {
    readonly lit: readonly boolean[];
    readonly bulbConflict: readonly boolean[];
    readonly wallState: readonly (-1 | 0 | 1 | 2)[]; // -1 n/a, 0 pending, 1 satisfied, 2 over
    readonly litCount: number;
    readonly whiteCount: number;
    readonly bulbCount: number;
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

  const SIZES: Record<Difficulty, { w: number; h: number; wallRatio: number; clueKeep: number }> = {
    easy:   { w: 7,  h: 7,  wallRatio: 0.24, clueKeep: 0.80 },
    medium: { w: 10, h: 10, wallRatio: 0.25, clueKeep: 0.68 },
    hard:   { w: 12, h: 12, wallRatio: 0.26, clueKeep: 0.58 },
  };

  interface LightMap {
    readonly vis: readonly (readonly number[])[];
    readonly whiteIds: readonly number[];
  }

  function buildLightMap(w: number, h: number, cells: readonly CellDef[]): LightMap {
    const n = w * h;
    const vis: number[][] = Array.from({ length: n }, () => []);
    const whiteIds: number[] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (cells[idx] !== -2) continue;
        whiteIds.push(idx);
        const list = vis[idx]!;
        list.push(idx);
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
            const nidx = nr * w + nc;
            if (cells[nidx] !== -2) break;
            list.push(nidx);
            nr += dr;
            nc += dc;
          }
        }
      }
    }
    return { vis, whiteIds };
  }

  export function countSolutions(
    w: number,
    h: number,
    cells: readonly CellDef[],
    limit = 2,
    nodeLimit = 25000
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    const { vis, whiteIds } = buildLightMap(w, h, cells);
    // state: 0 = unknown, 1 = bulb, -1 = forbidden
    const state = new Int8Array(n);
    const litBy = new Int16Array(n);

    // Precompute numbered walls and their orthogonal white neighbors
    const walls: { idx: number; req: number; nbs: number[] }[] = [];
    const cellWalls: number[][] = Array.from({ length: n }, () => []);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        const def = cells[idx]!;
        if (def >= 0) {
          const nbs: number[] = [];
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
              const nidx = nr * w + nc;
              nbs.push(nidx);
              cellWalls[nidx]!.push(walls.length);
            }
          }
          walls.push({ idx, req: def, nbs });
        }
      }
    }

    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    // Trail for fast backtracking
    const trailCell: number[] = [];
    const trailPrev: number[] = [];

    function assign(idx: number, val: 1 | -1): boolean {
      const cur = state[idx]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trailCell.push(idx);
      trailPrev.push(cur);
      state[idx] = val;
      if (val === 1) {
        const seen = vis[idx]!;
        for (let i = 0; i < seen.length; i++) {
          const t = seen[i]!;
          litBy[t] = litBy[t]! + 1;
          if (t !== idx) {
            if (state[t] === 1) return false;
            if (state[t] === 0) {
              trailCell.push(t);
              trailPrev.push(0);
              state[t] = -1;
            }
          }
        }
      }
      return true;
    }

    function undo(mark: number) {
      while (trailCell.length > mark) {
        const idx = trailCell.pop()!;
        const prev = trailPrev.pop()!;
        const was = state[idx]!;
        state[idx] = prev;
        if (was === 1) {
          const seen = vis[idx]!;
          for (let i = 0; i < seen.length; i++) {
            const t = seen[i]!;
            litBy[t] = litBy[t]! - 1;
          }
        }
      }
    }

    function propagate(): boolean {
      let changed = true;
      while (changed) {
        changed = false;
        // 1. Check numbered walls
        for (let i = 0; i < walls.length; i++) {
          const wall = walls[i]!;
          let bulbs = 0;
          let unk = 0;
          for (let j = 0; j < wall.nbs.length; j++) {
            const st = state[wall.nbs[j]!]!;
            if (st === 1) bulbs++;
            else if (st === 0) unk++;
          }
          if (bulbs > wall.req || bulbs + unk < wall.req) return false;
          if (unk > 0 && bulbs === wall.req) {
            for (let j = 0; j < wall.nbs.length; j++) {
              const nb = wall.nbs[j]!;
              if (state[nb] === 0) {
                if (!assign(nb, -1)) return false;
                changed = true;
              }
            }
          } else if (unk > 0 && bulbs + unk === wall.req) {
            for (let j = 0; j < wall.nbs.length; j++) {
              const nb = wall.nbs[j]!;
              if (state[nb] === 0) {
                if (!assign(nb, 1)) return false;
                changed = true;
              }
            }
          }
        }
        // 2. Check unlit white cells
        for (let i = 0; i < whiteIds.length; i++) {
          const idx = whiteIds[i]!;
          if (litBy[idx]! > 0) continue;
          const seen = vis[idx]!;
          let cand = -1;
          let count = 0;
          for (let j = 0; j < seen.length; j++) {
            const t = seen[j]!;
            if (state[t] === 0) {
              cand = t;
              count++;
              if (count > 1) break;
            }
          }
          if (count === 0) return false;
          if (count === 1) {
            if (!assign(cand, 1)) return false;
            changed = true;
          }
        }
      }
      return true;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      const mark = trailCell.length;
      if (!propagate()) {
        undo(mark);
        return;
      }

      // Pick best branching variable: prioritize tightest wall or unlit cell with fewest options
      let bestCell = -1;
      let bestScore = 1e9;

      for (let i = 0; i < walls.length; i++) {
        const wall = walls[i]!;
        let bulbs = 0;
        let firstUnk = -1;
        let unk = 0;
        for (let j = 0; j < wall.nbs.length; j++) {
          const nb = wall.nbs[j]!;
          if (state[nb] === 1) bulbs++;
          else if (state[nb] === 0) {
            if (firstUnk < 0) firstUnk = nb;
            unk++;
          }
        }
        if (unk > 0 && unk < bestScore) {
          bestScore = unk;
          bestCell = firstUnk;
        }
      }

      if (bestCell < 0) {
        let minCands = 1e9;
        for (let i = 0; i < whiteIds.length; i++) {
          const idx = whiteIds[i]!;
          if (litBy[idx]! > 0) continue;
          const seen = vis[idx]!;
          let count = 0;
          let firstCand = -1;
          for (let j = 0; j < seen.length; j++) {
            const t = seen[j]!;
            if (state[t] === 0) {
              if (firstCand < 0) firstCand = t;
              count++;
              if (count >= minCands) break;
            }
          }
          if (count < minCands && firstCand >= 0) {
            minCands = count;
            bestCell = firstCand;
          }
        }
      }

      if (bestCell < 0) {
        // Verify all white cells are lit
        for (let i = 0; i < whiteIds.length; i++) {
          if (litBy[whiteIds[i]!]! === 0) {
            undo(mark);
            return;
          }
        }
        solutions++;
        if (!firstSol) {
          firstSol = new Array<boolean>(n).fill(false);
          for (let i = 0; i < n; i++) if (state[i] === 1) firstSol[i] = true;
        }
        undo(mark);
        return;
      }

      // Try placing bulb first
      const m1 = trailCell.length;
      if (assign(bestCell, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trailCell.length;
        if (assign(bestCell, -1)) search();
        undo(m2);
      }

      undo(mark);
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function tryBuildCandidate(
    w: number,
    h: number,
    wallRatio: number,
    clueKeep: number,
    rng: () => number
  ): { cells: CellDef[]; solution: boolean[] } | null {
    const n = w * h;
    const cells: CellDef[] = new Array<CellDef>(n).fill(-2);

    // Place black walls with subtle rotational symmetry
    const targetWalls = Math.round(n * wallRatio);
    const halfOrder: number[] = [];
    for (let i = 0; i < Math.ceil(n / 2); i++) halfOrder.push(i);
    PuzzleCore.shuffle(halfOrder, rng);

    let wallCount = 0;
    for (const idx of halfOrder) {
      if (wallCount >= targetWalls) break;
      const mirror = n - 1 - idx;
      cells[idx] = -1;
      wallCount++;
      if (mirror !== idx && wallCount < targetWalls) {
        cells[mirror] = -1;
        wallCount++;
      }
    }

    // Build a valid full lighting solution
    const { vis, whiteIds } = buildLightMap(w, h, cells);
    if (whiteIds.length < Math.floor(n * 0.55)) return null;

    const lit = new Uint8Array(n);
    const solution = new Array<boolean>(n).fill(false);
    const order = PuzzleCore.shuffle(whiteIds.slice(), rng);

    for (const idx of order) {
      if (lit[idx]) continue;
      solution[idx] = true;
      for (const t of vis[idx]!) lit[t] = 1;
    }

    // Assign all wall clues first
    const wallIndices: number[] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (cells[idx] === -2) continue;
        let adjBulbs = 0;
        let adjWhite = 0;
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
            adjWhite++;
            if (solution[nr * w + nc]) adjBulbs++;
          }
        }
        if (adjWhite > 0) {
          cells[idx] = adjBulbs as CellDef;
          wallIndices.push(idx);
        } else {
          cells[idx] = -1;
        }
      }
    }

    // Check uniqueness with all clues present
    const fullCheck = countSolutions(w, h, cells, 2, 12000);
    if (fullCheck.count !== 1 || fullCheck.truncated) return null;

    // Prune redundant wall numbers while preserving unique solution
    PuzzleCore.shuffle(wallIndices, rng);
    const minKeep = Math.max(2, Math.floor(wallIndices.length * clueKeep));
    let kept = wallIndices.length;
    for (const idx of wallIndices) {
      if (kept <= minKeep) break;
      const saved = cells[idx]!;
      cells[idx] = -1;
      const check = countSolutions(w, h, cells, 2, 8000);
      if (check.count === 1 && !check.truncated) {
        kept--;
      } else {
        cells[idx] = saved;
      }
    }

    return { cells, solution };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`lightup:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 90; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio, cfg.clueKeep, rng);
      if (built) {
        return {
          width: cfg.w,
          height: cfg.h,
          difficulty,
          seed,
          cells: built.cells,
          solution: built.solution,
        };
      }
    }

    // Deterministic fallback with slightly higher wall density (guaranteed fast convergence)
    for (let attempt = 0; attempt < 120; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio + 0.06, 0.9, rng);
      if (built) {
        return {
          width: cfg.w,
          height: cfg.h,
          difficulty,
          seed,
          cells: built.cells,
          solution: built.solution,
        };
      }
    }

    // Ultimate fallback: minimal valid grid
    const cells: CellDef[] = new Array<CellDef>(cfg.w * cfg.h).fill(-2);
    const solution = new Array<boolean>(cfg.w * cfg.h).fill(false);
    for (let r = 0; r < cfg.h; r++) {
      for (let c = 0; c < cfg.w; c++) {
        const idx = r * cfg.w + c;
        if ((r + c) % 2 === 1) cells[idx] = -1;
        else solution[idx] = true;
      }
    }
    return { width: cfg.w, height: cfg.h, difficulty, seed, cells, solution };
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const { width: w, height: h, cells } = puzzle;
    const n = w * h;
    const lit = new Array<boolean>(n).fill(false);
    const bulbConflict = new Array<boolean>(n).fill(false);
    const wallState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);

    let whiteCount = 0;
    let bulbCount = 0;

    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (cells[idx] === -2) {
          whiteCount++;
          if (marks[idx] === 1) {
            bulbCount++;
            lit[idx] = true;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
              let nr = r + dr;
              let nc = c + dc;
              while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                const nidx = nr * w + nc;
                if (cells[nidx] !== -2) break;
                lit[nidx] = true;
                if (marks[nidx] === 1) {
                  bulbConflict[idx] = true;
                  bulbConflict[nidx] = true;
                }
                nr += dr;
                nc += dc;
              }
            }
          }
        }
      }
    }

    let litCount = 0;
    let errorCount = 0;
    for (let i = 0; i < n; i++) {
      if (cells[i] === -2 && lit[i]) litCount++;
      if (bulbConflict[i]) errorCount++;
    }

    let wallsSatisfied = true;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        const req = cells[idx]!;
        if (req >= 0) {
          let adjBulbs = 0;
          let adjPossible = 0;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
              const nidx = nr * w + nc;
              if (marks[nidx] === 1) adjBulbs++;
              else if (marks[nidx] === 0 && !lit[nidx]) adjPossible++;
            }
          }
          if (adjBulbs > req) {
            wallState[idx] = 2;
            wallsSatisfied = false;
            errorCount++;
          } else if (adjBulbs === req) {
            wallState[idx] = 1;
          } else {
            wallState[idx] = adjBulbs + adjPossible < req ? 2 : 0;
            if (wallState[idx] === 2) errorCount++;
            wallsSatisfied = false;
          }
        }
      }
    }

    const solved = litCount === whiteCount && errorCount === 0 && wallsSatisfied;
    return { lit, bulbConflict, wallState, litCount, whiteCount, bulbCount, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly marks: Mark[];
    private readonly history: { index: number; prev: Mark; next: Mark }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.marks = new Array<Mark>(this.puzzle.width * this.puzzle.height).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.marks);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setMark(index: number, next: Mark): boolean {
      if (index < 0 || index >= this.marks.length) return false;
      if (this.puzzle.cells[index] !== -2) return false;
      const prev = this.marks[index]!;
      if (prev === next) return false;
      this.marks[index] = next;
      this.history.push({ index, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleBulb(index: number): boolean {
      if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2) return false;
      const cur = this.marks[index]!;
      return this.setMark(index, cur === 1 ? 0 : 1);
    }

    toggleCross(index: number): boolean {
      if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2) return false;
      const cur = this.marks[index]!;
      return this.setMark(index, cur === 2 ? 0 : 2);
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
      const sol = this.puzzle.solution;
      // 1. Remove any misplaced bulb first
      for (let i = 0; i < this.marks.length; i++) {
        if (this.puzzle.cells[i] === -2 && this.marks[i] === 1 && !sol[i]) {
          return { index: i, action: 'remove' };
        }
      }
      // 2. Place a missing bulb (preferring one adjacent to an unsatisfied numbered wall)
      const st = this.status;
      for (let i = 0; i < this.marks.length; i++) {
        if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
          const r = Math.floor(i / this.puzzle.width);
          const c = i % this.puzzle.width;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < this.puzzle.height && nc >= 0 && nc < this.puzzle.width) {
              const widx = nr * this.puzzle.width + nc;
              if (this.puzzle.cells[widx]! >= 0 && st.wallState[widx] !== 1) {
                return { index: i, action: 'place' };
              }
            }
          }
        }
      }
      for (let i = 0; i < this.marks.length; i++) {
        if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
          return { index: i, action: 'place' };
        }
      }
      return null;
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
        if (game.puzzle.cells[i] !== -2 && m !== 0) return null;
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
