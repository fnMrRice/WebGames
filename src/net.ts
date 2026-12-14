namespace Net {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Bitmask of pipe openings: 1=Up, 2=Right, 4=Down, 8=Left */
  export const UP = 1;
  export const RIGHT = 2;
  export const DOWN = 4;
  export const LEFT = 8;

  export interface Puzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly root: number; // center power hub cell
    readonly solutionMasks: readonly number[];
    readonly initialMasks: readonly number[];
  }

  export interface Hint {
    readonly index: number;
    readonly turns: number; // 1..3 clockwise turns to match solution
  }

  export interface Status {
    readonly powered: readonly boolean[];
    readonly poweredCount: number;
    readonly totalCells: number;
    readonly hasLoop: boolean;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly masks: readonly number[];
    readonly history: readonly { index: number; delta: 1 | -1 }[];
  }

  const SIZES: Record<Difficulty, { n: number }> = {
    easy:   { n: 5 },
    medium: { n: 7 },
    hard:   { n: 9 },
  };

  export function rotateCW(mask: number, times = 1): number {
    let m = mask & 15;
    const t = ((times % 4) + 4) % 4;
    for (let i = 0; i < t; i++) {
      m = ((m << 1) & 15) | ((m & 8) ? 1 : 0);
    }
    return m;
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const n = SIZES[difficulty].n;
    const total = n * n;
    const root = Math.floor(n / 2) * n + Math.floor(n / 2);
    const rng = PuzzleCore.createRng(`net:${difficulty}:${seed}`);

    // Randomized spanning tree from root (avoiding 4-way crosses when possible)
    const visited = new Uint8Array(total);
    const masks = new Array<number>(total).fill(0);
    const deg = new Int8Array(total);
    visited[root] = 1;
    const frontier: number[] = [root];

    const dirs: readonly [number, number, number, number][] = [
      [-1, 0, UP, DOWN],
      [0, 1, RIGHT, LEFT],
      [1, 0, DOWN, UP],
      [0, -1, LEFT, RIGHT],
    ];

    let count = 1;
    while (count < total && frontier.length > 0) {
      // Pick mostly recent frontier for interesting winding branches
      const pickPos = rng() < 0.65
        ? Math.max(0, frontier.length - 1 - Math.floor(rng() * Math.min(3, frontier.length)))
        : Math.floor(rng() * frontier.length);
      const cur = frontier[pickPos]!;
      const r = Math.floor(cur / n);
      const c = cur % n;

      const cands: { ni: number; bitA: number; bitB: number }[] = [];
      for (const [dr, dc, bitA, bitB] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          const ni = nr * n + nc;
          if (!visited[ni]) cands.push({ ni, bitA, bitB });
        }
      }

      // Avoid degree 4 unless forced
      if (cands.length === 0 || (deg[cur]! >= 3 && frontier.length > 1)) {
        frontier.splice(pickPos, 1);
        continue;
      }

      const pick = cands[Math.floor(rng() * cands.length)]!;
      visited[pick.ni] = 1;
      masks[cur] = masks[cur]! | pick.bitA;
      masks[pick.ni] = masks[pick.ni]! | pick.bitB;
      deg[cur] = deg[cur]! + 1;
      deg[pick.ni] = deg[pick.ni]! + 1;
      frontier.push(pick.ni);
      count++;
    }

    // If any cells remain unvisited due to degree-3 cap, connect them freely
    while (count < total) {
      for (let i = 0; i < total; i++) {
        if (visited[i]) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        for (const [dr, dc, bitA, bitB] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && visited[nr * n + nc]) {
            const nb = nr * n + nc;
            visited[i] = 1;
            masks[i] = masks[i]! | bitA;
            masks[nb] = masks[nb]! | bitB;
            count++;
            break;
          }
        }
      }
    }

    // Scramble rotations
    const initialMasks = masks.map(m => {
      const rot = PuzzleCore.randInt(rng, 0, 3);
      return rotateCW(m, rot);
    });
    // Guarantee at least root is scrambled if all landed aligned
    if (initialMasks.every((m, i) => m === masks[i])) {
      initialMasks[root] = rotateCW(masks[root]!, 1);
    }

    return { size: n, difficulty, seed, root, solutionMasks: masks, initialMasks };
  }

  export function evaluate(puzzle: Puzzle, masks: readonly number[]): Status {
    const n = puzzle.size;
    const total = n * n;
    const powered = new Array<boolean>(total).fill(false);

    // BFS from root along mutually connected pipes & count edges in powered component
    const q = [puzzle.root];
    powered[puzzle.root] = true;
    let poweredEdges2 = 0;

    const dirs: readonly [number, number, number, number][] = [
      [-1, 0, UP, DOWN],
      [0, 1, RIGHT, LEFT],
      [1, 0, DOWN, UP],
      [0, -1, LEFT, RIGHT],
    ];

    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi]!;
      const m = masks[cur]!;
      const r = Math.floor(cur / n);
      const c = cur % n;
      for (const [dr, dc, bitA, bitB] of dirs) {
        if (!(m & bitA)) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        const ni = nr * n + nc;
        if (masks[ni]! & bitB) {
          poweredEdges2++;
          if (!powered[ni]) {
            powered[ni] = true;
            q.push(ni);
          }
        }
      }
    }

    const poweredCount = q.length;
    const poweredEdges = poweredEdges2 / 2;
    const hasLoop = poweredEdges >= poweredCount;
    const solved = poweredCount === total && !hasLoop;
    return { powered, poweredCount, totalCells: total, hasLoop, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly masks: number[];
    private readonly history: { index: number; delta: 1 | -1 }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.masks = this.puzzle.initialMasks.slice();
    }

    get status(): Status {
      return evaluate(this.puzzle, this.masks);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    rotate(index: number, delta: 1 | -1 = 1): boolean {
      if (index < 0 || index >= this.masks.length) return false;
      this.masks[index] = rotateCW(this.masks[index]!, delta);
      this.history.push({ index, delta });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.masks[step.index] = rotateCW(this.masks[step.index]!, -step.delta);
      this.won = this.status.solved;
      return true;
    }

    reset() {
      for (let i = 0; i < this.masks.length; i++) this.masks[i] = this.puzzle.initialMasks[i]!;
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      for (let i = 0; i < this.masks.length; i++) {
        if (this.masks[i] !== this.puzzle.solutionMasks[i]) {
          for (let t = 1; t <= 3; t++) {
            if (rotateCW(this.masks[i]!, t) === this.puzzle.solutionMasks[i]) {
              return { index: i, turns: t };
            }
          }
        }
      }
      return null;
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        masks: this.masks.slice(),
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
      if (!Array.isArray(obj.masks)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.masks.length !== game.masks.length) return null;
      for (let i = 0; i < obj.masks.length; i++) {
        const m = obj.masks[i];
        if (typeof m !== 'number' || !Number.isInteger(m) || m < 1 || m > 15) return null;
        game.masks[i] = m;
      }
      game.started = game.masks.some((m, i) => m !== game.puzzle.initialMasks[i]);
      game.won = game.status.solved;
      return game;
    }
  }
}
