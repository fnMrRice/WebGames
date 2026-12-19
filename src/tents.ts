namespace Tents {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Player mark on non-tree cell: 0 = empty, 1 = tent, 2 = grass */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly trees: readonly boolean[];
    readonly rowClues: readonly number[];
    readonly colClues: readonly number[];
    readonly solution: readonly boolean[]; // true where tent belongs
  }

  export interface Hint {
    readonly index: number;
    readonly action: 'tent' | 'grass' | 'remove';
  }

  export interface Status {
    readonly rowState: readonly (0 | 1 | 2)[]; // 0 pending, 1 satisfied, 2 over/impossible
    readonly colState: readonly (0 | 1 | 2)[];
    readonly tentConflict: readonly boolean[];
    readonly tentCount: number;
    readonly treeCount: number;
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

  const SIZES: Record<Difficulty, { w: number; h: number; targetRatio: number }> = {
    easy:   { w: 6,  h: 6,  targetRatio: 0.22 },
    medium: { w: 8,  h: 8,  targetRatio: 0.21 },
    hard:   { w: 10, h: 10, targetRatio: 0.20 },
  };

  function hasPerfectMatching(
    w: number,
    h: number,
    treeIds: readonly number[],
    tentIds: readonly number[]
  ): boolean {
    if (treeIds.length !== tentIds.length) return false;
    const tentIndex = new Map<number, number>();
    for (let i = 0; i < tentIds.length; i++) tentIndex.set(tentIds[i]!, i);

    const adj: number[][] = treeIds.map(tid => {
      const r = Math.floor(tid / w);
      const c = tid % w;
      const list: number[] = [];
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
          const ti = tentIndex.get(nr * w + nc);
          if (ti !== undefined) list.push(ti);
        }
      }
      return list;
    });

    const matchTent = new Int32Array(tentIds.length).fill(-1);
    const seen = new Uint8Array(tentIds.length);

    function dfs(u: number): boolean {
      const nbs = adj[u]!;
      for (let i = 0; i < nbs.length; i++) {
        const v = nbs[i]!;
        if (seen[v]) continue;
        seen[v] = 1;
        if (matchTent[v] === -1 || dfs(matchTent[v]!)) {
          matchTent[v] = u;
          return true;
        }
      }
      return false;
    }

    for (let u = 0; u < treeIds.length; u++) {
      seen.fill(0);
      if (!dfs(u)) return false;
    }
    return true;
  }

  export function countSolutions(
    w: number,
    h: number,
    trees: readonly boolean[],
    rowClues: readonly number[],
    colClues: readonly number[],
    limit = 2,
    nodeLimit = 30000
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    // state: 0 = unknown, 1 = tent, -1 = grass/tree
    const state = new Int8Array(n);
    const treeIds: number[] = [];
    const treeAdj: number[][] = [];

    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (trees[idx]) {
          state[idx] = -1;
          treeIds.push(idx);
          const nbs: number[] = [];
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w && !trees[nr * w + nc]) {
              nbs.push(nr * w + nc);
            }
          }
          treeAdj.push(nbs);
        } else {
          // A cell with no orthogonal tree can never hold a tent
          let hasTree = false;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
              hasTree = true;
              break;
            }
          }
          if (!hasTree) state[idx] = -1;
        }
      }
    }

    const trailCell: number[] = [];
    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function assign(idx: number, val: 1 | -1): boolean {
      const cur = state[idx]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trailCell.push(idx);
      state[idx] = val;
      if (val === 1) {
        const r = Math.floor(idx / w);
        const c = idx % w;
        for (const [dr, dc] of PuzzleCore.DIRS8) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
            const nidx = nr * w + nc;
            if (state[nidx] === 1) return false;
            if (state[nidx] === 0) {
              trailCell.push(nidx);
              state[nidx] = -1;
            }
          }
        }
      }
      return true;
    }

    function undo(mark: number) {
      while (trailCell.length > mark) {
        state[trailCell.pop()!] = 0;
      }
    }

    function propagate(): boolean {
      let changed = true;
      while (changed) {
        changed = false;
        // Row constraints
        for (let r = 0; r < h; r++) {
          let tents = 0;
          let unk = 0;
          for (let c = 0; c < w; c++) {
            const st = state[r * w + c]!;
            if (st === 1) tents++;
            else if (st === 0) unk++;
          }
          const req = rowClues[r]!;
          if (tents > req || tents + unk < req) return false;
          if (unk > 0 && tents === req) {
            for (let c = 0; c < w; c++) {
              const idx = r * w + c;
              if (state[idx] === 0) {
                if (!assign(idx, -1)) return false;
                changed = true;
              }
            }
          } else if (unk > 0 && tents + unk === req) {
            for (let c = 0; c < w; c++) {
              const idx = r * w + c;
              if (state[idx] === 0) {
                if (!assign(idx, 1)) return false;
                changed = true;
              }
            }
          }
        }

        // Column constraints
        for (let c = 0; c < w; c++) {
          let tents = 0;
          let unk = 0;
          for (let r = 0; r < h; r++) {
            const st = state[r * w + c]!;
            if (st === 1) tents++;
            else if (st === 0) unk++;
          }
          const req = colClues[c]!;
          if (tents > req || tents + unk < req) return false;
          if (unk > 0 && tents === req) {
            for (let r = 0; r < h; r++) {
              const idx = r * w + c;
              if (state[idx] === 0) {
                if (!assign(idx, -1)) return false;
                changed = true;
              }
            }
          } else if (unk > 0 && tents + unk === req) {
            for (let r = 0; r < h; r++) {
              const idx = r * w + c;
              if (state[idx] === 0) {
                if (!assign(idx, 1)) return false;
                changed = true;
              }
            }
          }
        }

        // Tree adjacency constraints (every tree needs at least 1 available/placed tent neighbor)
        for (let i = 0; i < treeAdj.length; i++) {
          const nbs = treeAdj[i]!;
          let hasTent = false;
          let unkCount = 0;
          let lastUnk = -1;
          for (let j = 0; j < nbs.length; j++) {
            const nb = nbs[j]!;
            const st = state[nb]!;
            if (st === 1) hasTent = true;
            else if (st === 0) {
              unkCount++;
              lastUnk = nb;
            }
          }
          if (!hasTent && unkCount === 0) return false;
          if (!hasTent && unkCount === 1) {
            if (!assign(lastUnk, 1)) return false;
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

      // Pick unknown cell in tightest row/col
      let bestCell = -1;
      let bestScore = 1e9;
      for (let r = 0; r < h; r++) {
        let unk = 0;
        let firstUnk = -1;
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          if (state[idx] === 0) {
            if (firstUnk < 0) firstUnk = idx;
            unk++;
          }
        }
        if (unk > 0 && unk < bestScore) {
          bestScore = unk;
          bestCell = firstUnk;
        }
      }

      if (bestCell < 0) {
        const tentIds: number[] = [];
        for (let i = 0; i < n; i++) if (state[i] === 1) tentIds.push(i);
        if (hasPerfectMatching(w, h, treeIds, tentIds)) {
          solutions++;
          if (!firstSol) {
            firstSol = new Array<boolean>(n).fill(false);
            for (const tid of tentIds) firstSol[tid] = true;
          }
        }
        undo(mark);
        return;
      }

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
    targetTents: number,
    rng: () => number
  ): { trees: boolean[]; rowClues: number[]; colClues: number[]; solution: boolean[] } | null {
    const n = w * h;
    const solution = new Array<boolean>(n).fill(false);
    const trees = new Array<boolean>(n).fill(false);
    const order: number[] = [];
    for (let i = 0; i < n; i++) order.push(i);
    PuzzleCore.shuffle(order, rng);

    let placed = 0;
    for (const idx of order) {
      if (placed >= targetTents) break;
      if (trees[idx] || solution[idx]) continue;
      const r = Math.floor(idx / w);
      const c = idx % w;

      // Check no 8-neighbor tent
      let conflict = false;
      for (const [dr, dc] of PuzzleCore.DIRS8) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w && solution[nr * w + nc]) {
          conflict = true;
          break;
        }
      }
      if (conflict) continue;

      // Find an empty orthogonal neighbor for its paired tree
      const treeCands: number[] = [];
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
          const nidx = nr * w + nc;
          if (!trees[nidx] && !solution[nidx]) treeCands.push(nidx);
        }
      }
      if (treeCands.length === 0) continue;

      const treeIdx = treeCands[Math.floor(rng() * treeCands.length)]!;
      solution[idx] = true;
      trees[treeIdx] = true;
      placed++;
    }

    if (placed < Math.max(4, Math.floor(targetTents * 0.72))) return null;

    const rowClues = new Array<number>(h).fill(0);
    const colClues = new Array<number>(w).fill(0);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (solution[r * w + c]) {
          rowClues[r] = rowClues[r]! + 1;
          colClues[c] = colClues[c]! + 1;
        }
      }
    }

    const check = countSolutions(w, h, trees, rowClues, colClues, 2, 18000);
    if (check.count !== 1 || check.truncated) return null;
    return { trees, rowClues, colClues, solution };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const target = Math.round(cfg.w * cfg.h * cfg.targetRatio);
    const rng = PuzzleCore.createRng(`tents:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 220; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, target, rng);
      if (built) {
        return {
          width: cfg.w,
          height: cfg.h,
          difficulty,
          seed,
          trees: built.trees,
          rowClues: built.rowClues,
          colClues: built.colClues,
          solution: built.solution,
        };
      }
    }

    // Fallback: simple guaranteed unique pattern
    const w = cfg.w;
    const h = cfg.h;
    const trees = new Array<boolean>(w * h).fill(false);
    const solution = new Array<boolean>(w * h).fill(false);
    const rowClues = new Array<number>(h).fill(0);
    const colClues = new Array<number>(w).fill(0);
    for (let r = 0; r < h; r += 2) {
      for (let c = 0; c + 1 < w; c += 2) {
        solution[r * w + c] = true;
        trees[r * w + c + 1] = true;
        rowClues[r] = rowClues[r]! + 1;
        colClues[c] = colClues[c]! + 1;
      }
    }
    return { width: w, height: h, difficulty, seed, trees, rowClues, colClues, solution };
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const { width: w, height: h, trees, rowClues, colClues } = puzzle;
    const n = w * h;
    const rowState = new Array<0 | 1 | 2>(h).fill(0);
    const colState = new Array<0 | 1 | 2>(w).fill(0);
    const tentConflict = new Array<boolean>(n).fill(false);

    const treeIds: number[] = [];
    const tentIds: number[] = [];
    for (let i = 0; i < n; i++) {
      if (trees[i]) treeIds.push(i);
      else if (marks[i] === 1) tentIds.push(i);
    }

    let errorCount = 0;
    for (const idx of tentIds) {
      const r = Math.floor(idx / w);
      const c = idx % w;
      let hasTree = false;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
          hasTree = true;
          break;
        }
      }
      if (!hasTree) tentConflict[idx] = true;
      for (const [dr, dc] of PuzzleCore.DIRS8) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w && marks[nr * w + nc] === 1) {
          tentConflict[idx] = true;
          tentConflict[nr * w + nc] = true;
        }
      }
    }

    for (let i = 0; i < n; i++) if (tentConflict[i]) errorCount++;

    let rowsOk = true;
    for (let r = 0; r < h; r++) {
      let tents = 0;
      let open = 0;
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (trees[idx]) continue;
        if (marks[idx] === 1) tents++;
        else if (marks[idx] === 0) open++;
      }
      const req = rowClues[r]!;
      if (tents > req || tents + open < req) {
        rowState[r] = 2;
        rowsOk = false;
        errorCount++;
      } else if (tents === req) {
        rowState[r] = 1;
      } else {
        rowState[r] = 0;
        rowsOk = false;
      }
    }

    let colsOk = true;
    for (let c = 0; c < w; c++) {
      let tents = 0;
      let open = 0;
      for (let r = 0; r < h; r++) {
        const idx = r * w + c;
        if (trees[idx]) continue;
        if (marks[idx] === 1) tents++;
        else if (marks[idx] === 0) open++;
      }
      const req = colClues[c]!;
      if (tents > req || tents + open < req) {
        colState[c] = 2;
        colsOk = false;
        errorCount++;
      } else if (tents === req) {
        colState[c] = 1;
      } else {
        colState[c] = 0;
        colsOk = false;
      }
    }

    const solved =
      errorCount === 0 &&
      rowsOk &&
      colsOk &&
      tentIds.length === treeIds.length &&
      hasPerfectMatching(w, h, treeIds, tentIds);

    return {
      rowState,
      colState,
      tentConflict,
      tentCount: tentIds.length,
      treeCount: treeIds.length,
      errorCount,
      solved,
    };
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
      if (this.puzzle.trees[index]) return false;
      const prev = this.marks[index]!;
      if (prev === next) return false;
      this.marks[index] = next;
      this.history.push({ index, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleTent(index: number): boolean {
      if (index < 0 || index >= this.marks.length || this.puzzle.trees[index]) return false;
      return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
    }

    toggleGrass(index: number): boolean {
      if (index < 0 || index >= this.marks.length || this.puzzle.trees[index]) return false;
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
      const sol = this.puzzle.solution;
      for (let i = 0; i < this.marks.length; i++) {
        if (!this.puzzle.trees[i] && this.marks[i] === 1 && !sol[i]) {
          return { index: i, action: 'remove' };
        }
      }
      for (let i = 0; i < this.marks.length; i++) {
        if (!this.puzzle.trees[i] && sol[i] && this.marks[i] !== 1) {
          return { index: i, action: 'tent' };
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
        if (game.puzzle.trees[i] && m !== 0) return null;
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
