namespace Mosaic {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Player mark: 0 = unknown, 1 = dark, 2 = light */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly number[]; // -1 = blank, 0..9 = count of dark cells in 3x3
    readonly solution: readonly boolean[]; // true = dark
  }

  export interface Hint {
    readonly index: number;
    readonly mark: 1 | 2;
  }

  export interface Status {
    readonly clueState: readonly (-1 | 0 | 1 | 2)[]; // -1 none, 0 pending, 1 satisfied, 2 over/impossible
    readonly satisfiedClues: number;
    readonly totalClues: number;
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

  const SIZES: Record<Difficulty, { w: number; h: number; keepRatio: number }> = {
    easy:   { w: 6,  h: 6,  keepRatio: 0.62 },
    medium: { w: 8,  h: 8,  keepRatio: 0.56 },
    hard:   { w: 10, h: 10, keepRatio: 0.54 },
  };

  function buildNeighborhoods(w: number, h: number): number[][] {
    const nbs: number[][] = Array.from({ length: w * h }, () => []);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const list = nbs[r * w + c]!;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w) list.push(nr * w + nc);
          }
        }
      }
    }
    return nbs;
  }

  export function countSolutions(
    w: number,
    h: number,
    clues: readonly number[],
    limit = 2,
    nodeLimit = 22000,
    assumption?: { index: number; on: boolean }, // on = dark
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    const nbs = buildNeighborhoods(w, h);
    const clueIds: number[] = [];
    for (let i = 0; i < n; i++) if (clues[i]! >= 0) clueIds.push(i);

    const state = new Int8Array(n); // 0 unk, 1 dark, -1 light
    const trail: number[] = [];

    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function assign(idx: number, val: 1 | -1): boolean {
      const cur = state[idx]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trail.push(idx);
      state[idx] = val;
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) state[trail.pop()!] = 0;
    }

    function propagate(): boolean {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < clueIds.length; i++) {
          const ci = clueIds[i]!;
          const req = clues[ci]!;
          const cells = nbs[ci]!;
          let dark = 0;
          let unk = 0;
          for (let j = 0; j < cells.length; j++) {
            const st = state[cells[j]!]!;
            if (st === 1) dark++;
            else if (st === 0) unk++;
          }
          if (dark > req || dark + unk < req) return false;
          if (unk > 0 && dark === req) {
            for (let j = 0; j < cells.length; j++) {
              if (state[cells[j]!] === 0) {
                if (!assign(cells[j]!, -1)) return false;
                changed = true;
              }
            }
          } else if (unk > 0 && dark + unk === req) {
            for (let j = 0; j < cells.length; j++) {
              if (state[cells[j]!] === 0) {
                if (!assign(cells[j]!, 1)) return false;
                changed = true;
              }
            }
          }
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

      // Pick unknown cell in tightest clue
      let pick = -1;
      let bestUnk = 10;
      for (let i = 0; i < clueIds.length; i++) {
        const ci = clueIds[i]!;
        const cells = nbs[ci]!;
        let unk = 0;
        let firstUnk = -1;
        for (let j = 0; j < cells.length; j++) {
          if (state[cells[j]!] === 0) {
            if (firstUnk < 0) firstUnk = cells[j]!;
            unk++;
          }
        }
        if (unk > 0 && unk < bestUnk) {
          bestUnk = unk;
          pick = firstUnk;
          if (unk === 2) break;
        }
      }

      if (pick < 0) {
        for (let i = 0; i < n; i++) if (state[i] === 0) { pick = i; break; }
      }

      if (pick < 0) {
        solutions++;
        if (!firstSol) firstSol = Array.from(state, v => v === 1);
        undo(mark);
        return;
      }

      const m1 = trail.length;
      if (assign(pick, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trail.length;
        if (assign(pick, -1)) search();
        undo(m2);
      }

      undo(mark);
    }

    if (assumption) {
      if (state[assumption.index] === undefined) throw new RangeError('Invalid mosaic cell');
      state[assumption.index] = assumption.on ? 1 : -1;
    }
    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const w = cfg.w;
    const h = cfg.h;
    const n = w * h;
    const rng = PuzzleCore.createRng(`mosaic:${difficulty}:${seed}`);
    const nbs = buildNeighborhoods(w, h);

    for (let attempt = 0; attempt < 40; attempt++) {
      // Build random dark/light image (roughly 50% density)
      const solution = new Array<boolean>(n);
      for (let i = 0; i < n; i++) solution[i] = rng() < 0.5;

      const clues = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        let cnt = 0;
        for (const nb of nbs[i]!) if (solution[nb]) cnt++;
        clues[i] = cnt;
      }

      const init = countSolutions(w, h, clues, 2, 10000);
      if (init.count !== 1 || init.truncated) continue;

      // Prune clues while preserving strict unique solution
      const order = Array.from({ length: n }, (_, i) => i);
      PuzzleCore.shuffle(order, rng);
      const minKeep = Math.max(6, Math.floor(n * cfg.keepRatio));
      let kept = n;

      for (const idx of order) {
        if (kept <= minKeep) break;
        const saved = clues[idx]!;
        clues[idx] = -1;
        const res = countSolutions(w, h, clues, 2, 8000);
        if (res.count === 1 && !res.truncated) {
          kept--;
        } else {
          clues[idx] = saved;
        }
      }

      return { width: w, height: h, difficulty, seed, clues, solution };
    }

    // Guaranteed unique fallback: all dark
    const solution = new Array<boolean>(n).fill(true);
    const clues = nbs.map(list => list.length);
    return { width: w, height: h, difficulty, seed, clues, solution };
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const { width: w, height: h, clues } = puzzle;
    const n = w * h;
    const nbs = buildNeighborhoods(w, h);
    const clueState = new Array<-1 | 0 | 1 | 2>(n).fill(-1);

    let totalClues = 0;
    let satisfiedClues = 0;
    let errorCount = 0;
    let allFilled = true;

    for (let i = 0; i < n; i++) {
      if (marks[i] === 0) allFilled = false;
      const req = clues[i]!;
      if (req < 0) continue;
      totalClues++;
      let dark = 0;
      let unk = 0;
      for (const nb of nbs[i]!) {
        if (marks[nb] === 1) dark++;
        else if (marks[nb] === 0) unk++;
      }
      if (dark > req || dark + unk < req) {
        clueState[i] = 2;
        errorCount++;
      } else if (dark === req && unk === 0) {
        clueState[i] = 1;
        satisfiedClues++;
      } else {
        clueState[i] = 0;
      }
    }

    const solved = allFilled && errorCount === 0 && satisfiedClues === totalClues;
    return { clueState, satisfiedClues, totalClues, errorCount, solved };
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
      const prev = this.marks[index]!;
      if (prev === next) return false;
      this.marks[index] = next;
      this.history.push({ index, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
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
        const want: 1 | 2 = sol[i] ? 1 : 2;
        if (this.marks[i]! > 0 && this.marks[i] !== want) return { index: i, mark: want };
      }
      for (let i = 0; i < this.marks.length; i++) {
        if (this.marks[i] === 0) return { index: i, mark: sol[i] ? 1 : 2 };
      }
      return null;
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        marks: this.marks.slice(),
        history: this.history.slice(-250),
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
