namespace Islands {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Player mark on non-clue cell: 0 = unknown, 1 = dark wall/sea, 2 = white island dot */
  export type Mark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly number[]; // 0 = empty, >0 = island area
    readonly solution: readonly boolean[]; // true = dark sea wall
  }

  export interface Hint {
    readonly index: number;
    readonly mark: 1 | 2;
  }

  export interface Status {
    readonly poolError: readonly boolean[]; // cells part of a 2x2 dark block
    readonly islandError: readonly boolean[]; // clue cells with invalid/over-sized islands
    readonly wallCount: number;
    readonly targetWalls: number;
    readonly seaConnected: boolean;
    readonly islandsOk: boolean;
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

  const SIZES: Record<Difficulty, { w: number; h: number; maxIsland: number }> = {
    easy:   { w: 5, h: 5, maxIsland: 4 },
    medium: { w: 6, h: 6, maxIsland: 5 },
    hard:   { w: 7, h: 7, maxIsland: 6 },
  };

  function isSeaConnected(w: number, h: number, isWall: readonly boolean[]): boolean {
    const n = w * h;
    let total = 0;
    let start = -1;
    for (let i = 0; i < n; i++) {
      if (isWall[i]) { total++; if (start < 0) start = i; }
    }
    if (total === 0) return false;
    const vis = new Uint8Array(n);
    const q = [start];
    vis[start] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi]!;
      const r = Math.floor(cur / w);
      const c = cur % w;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
          const ni = nr * w + nc;
          if (isWall[ni] && !vis[ni]) { vis[ni] = 1; q.push(ni); }
        }
      }
    }
    return q.length === total;
  }

  function has2x2Wall(w: number, h: number, isWall: readonly boolean[]): boolean {
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w - 1; c++) {
        if (isWall[r * w + c] && isWall[r * w + c + 1] && isWall[(r + 1) * w + c] && isWall[(r + 1) * w + c + 1]) {
          return true;
        }
      }
    }
    return false;
  }

  export function countSolutions(
    w: number,
    h: number,
    clues: readonly number[],
    limit = 2,
    nodeLimit = 22000,
    assumption?: { index: number; on: boolean }, // on = sea
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    // state: 0 unk, 1 wall, -1 white
    const state = new Int8Array(n);
    const trail: number[] = [];

    const clueCells: { idx: number; area: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (clues[i]! > 0) {
        clueCells.push({ idx: i, area: clues[i]! });
        state[i] = -1;
      }
    }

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

    function checkFinal(): boolean {
      const walls = Array.from(state, v => v === 1);
      if (has2x2Wall(w, h, walls)) return false;
      if (!isSeaConnected(w, h, walls)) return false;

      // Verify every white component has exactly 1 clue and area === clue
      const vis = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (walls[i] || vis[i]) continue;
        const q = [i];
        vis[i] = 1;
        let clueCount = 0;
        let target = 0;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi]!;
          if (clues[cur]! > 0) { clueCount++; target = clues[cur]!; }
          const r = Math.floor(cur / w);
          const c = cur % w;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
              const ni = nr * w + nc;
              if (!walls[ni] && !vis[ni]) { vis[ni] = 1; q.push(ni); }
            }
          }
        }
        if (clueCount !== 1 || q.length !== target) return false;
      }
      return true;
    }

    function propagate(): boolean {
      let prevLen = -1;
      while (trail.length !== prevLen) {
        prevLen = trail.length;

        // 1. 2x2 dark pool check & prevention
        for (let r = 0; r < h - 1; r++) {
          for (let c = 0; c < w - 1; c++) {
            const ids = [r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1];
            let walls = 0;
            let unk = -1;
            let unkCnt = 0;
            for (const id of ids) {
              if (state[id] === 1) walls++;
              else if (state[id] === 0) { unk = id; unkCnt++; }
            }
            if (walls === 4) return false;
            if (walls === 3 && unkCnt === 1) {
              if (!assign(unk, -1)) return false;
            }
          }
        }

        // 2. White component checks (each white comp has <= 1 clue, size <= clue, exact size -> wall border)
        const owner = new Int32Array(n).fill(-1);
        for (let ci = 0; ci < clueCells.length; ci++) {
          const start = clueCells[ci]!.idx;
          const target = clueCells[ci]!.area;
          if (owner[start] !== -1) return false; // merged two clues!
          const q = [start];
          owner[start] = ci;
          const borderUnk: number[] = [];
          for (let qi = 0; qi < q.length; qi++) {
            const cur = q[qi]!;
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
              const ni = nr * w + nc;
              if (state[ni] === -1) {
                if (owner[ni] === -1) {
                  owner[ni] = ci;
                  q.push(ni);
                } else if (owner[ni] !== ci) {
                  return false;
                }
              } else if (state[ni] === 0 && !borderUnk.includes(ni)) {
                borderUnk.push(ni);
              }
            }
          }
          if (q.length > target) return false;
          if (q.length === target) {
            for (const u of borderUnk) if (!assign(u, 1)) return false;
          } else {
            if (borderUnk.length === 0) return false;
            if (borderUnk.length === 1) {
              if (!assign(borderUnk[0]!, -1)) return false;
            }
          }
        }

        // 3. Any unknown cell orthogonally adjacent to 2 different clue-owned islands must be wall
        for (let i = 0; i < n; i++) {
          if (state[i] !== 0) continue;
          const r = Math.floor(i / w);
          const c = i % w;
          let firstOwner = -1;
          let twoOwners = false;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ow = owner[nr * w + nc]!;
            if (ow >= 0) {
              if (firstOwner < 0) firstOwner = ow;
              else if (firstOwner !== ow) { twoOwners = true; break; }
            }
          }
          if (twoOwners && !assign(i, 1)) return false;
        }
      }

      // 4. Sea connectivity upper-bound check: all wall cells must be reachable using wall+unknown cells
      let firstWall = -1;
      let totalWall = 0;
      for (let i = 0; i < n; i++) {
        if (state[i] === 1) { totalWall++; if (firstWall < 0) firstWall = i; }
      }
      if (totalWall > 1) {
        const vis = new Uint8Array(n);
        const q = [firstWall];
        vis[firstWall] = 1;
        let seenWall = 1;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi]!;
          const r = Math.floor(cur / w);
          const c = cur % w;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (state[ni] !== -1 && !vis[ni]) {
              vis[ni] = 1;
              if (state[ni] === 1) seenWall++;
              q.push(ni);
            }
          }
        }
        if (seenWall < totalWall) return false;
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

      // Pick an unknown cell adjacent to an incomplete white cell first
      let pick = -1;
      for (let i = 0; i < n; i++) {
        if (state[i] !== 0) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w && state[nr * w + nc] === -1) {
            pick = i;
            break;
          }
        }
        if (pick >= 0) break;
      }
      if (pick < 0) {
        for (let i = 0; i < n; i++) if (state[i] === 0) { pick = i; break; }
      }

      if (pick < 0) {
        if (checkFinal()) {
          solutions++;
          if (!firstSol) firstSol = Array.from(state, v => v === 1);
        }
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
      if (state[assumption.index] === undefined) throw new RangeError('Invalid island cell');
      if (!assign(assumption.index, assumption.on ? 1 : -1)) {
        return { count: 0, solution: null, truncated: false }; // clue cells are always land
      }
    }
    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function tryBuildCandidate(w: number, h: number, maxIsland: number, rng: () => number): { clues: number[]; solution: boolean[] } | null {
    const n = w * h;
    const isWall = new Array<boolean>(n).fill(true);
    const islandId = new Int32Array(n).fill(-1);
    const islands: number[][] = [];

    function touchesOtherIsland(idx: number, myId: number): boolean {
      const r = Math.floor(idx / w);
      const c = idx % w;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
          const oid = islandId[nr * w + nc]!;
          if (oid !== -1 && oid !== myId) return true;
        }
      }
      return false;
    }

    const order = Array.from({ length: n }, (_, i) => i);
    PuzzleCore.shuffle(order, rng);

    // Grow islands while keeping sea connected
    for (const start of order) {
      if (!isWall[start] || touchesOtherIsland(start, -2)) continue;
      isWall[start] = false;
      if (!isSeaConnected(w, h, isWall)) {
        isWall[start] = true;
        continue;
      }
      const id = islands.length;
      const cells = [start];
      islandId[start] = id;
      const desired = PuzzleCore.randInt(rng, 1, maxIsland);

      while (cells.length < desired) {
        const frontier: number[] = [];
        for (const cur of cells) {
          const r = Math.floor(cur / w);
          const c = cur % w;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
              const ni = nr * w + nc;
              if (isWall[ni] && !touchesOtherIsland(ni, id) && !frontier.includes(ni)) {
                frontier.push(ni);
              }
            }
          }
        }
        if (frontier.length === 0) break;
        PuzzleCore.shuffle(frontier, rng);
        let grew = false;
        for (const next of frontier) {
          isWall[next] = false;
          if (isSeaConnected(w, h, isWall)) {
            islandId[next] = id;
            cells.push(next);
            grew = true;
            break;
          }
          isWall[next] = true;
        }
        if (!grew) break;
      }
      islands.push(cells);
    }

    if (islands.length < 3) return null;
    if (has2x2Wall(w, h, isWall) || !isSeaConnected(w, h, isWall)) return null;

    const clues = new Array<number>(n).fill(0);
    for (const cells of islands) {
      const pick = cells[Math.floor(rng() * cells.length)]!;
      clues[pick] = cells.length;
    }

    const check = countSolutions(w, h, clues, 2, 16000);
    if (check.count !== 1 || check.truncated) return null;
    return { clues, solution: isWall };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`islands:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 180; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, cfg.maxIsland, rng);
      if (built) {
        return { width: cfg.w, height: cfg.h, difficulty, seed, clues: built.clues, solution: built.solution };
      }
    }

    // Guaranteed unique checkerboard fallback (all 1-cell islands on even coords)
    const w = cfg.w;
    const h = cfg.h;
    const solution = new Array<boolean>(w * h).fill(true);
    const clues = new Array<number>(w * h).fill(0);
    for (let r = 0; r < h; r += 2) {
      for (let c = 0; c < w; c += 2) {
        solution[r * w + c] = false;
        clues[r * w + c] = 1;
      }
    }
    return { width: w, height: h, difficulty, seed, clues, solution };
  }

  export function evaluate(puzzle: Puzzle, marks: readonly Mark[]): Status {
    const { width: w, height: h, clues, solution } = puzzle;
    const n = w * h;
    const isWall = Array.from({ length: n }, (_, i) => marks[i] === 1);
    const poolError = new Array<boolean>(n).fill(false);
    const islandError = new Array<boolean>(n).fill(false);

    let wallCount = 0;
    let targetWalls = 0;
    for (let i = 0; i < n; i++) {
      if (isWall[i]) wallCount++;
      if (solution[i]) targetWalls++;
    }

    let errorCount = 0;
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w - 1; c++) {
        const ids = [r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1];
        if (ids.every(id => isWall[id])) {
          for (const id of ids) poolError[id] = true;
          errorCount++;
        }
      }
    }

    // Check non-wall components
    const vis = new Uint8Array(n);
    let islandsOk = true;
    for (let i = 0; i < n; i++) {
      if (isWall[i] || vis[i]) continue;
      const q = [i];
      vis[i] = 1;
      const compClues: number[] = [];
      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi]!;
        if (clues[cur]! > 0) compClues.push(cur);
        const r = Math.floor(cur / w);
        const c = cur % w;
        for (const [dr, dc] of PuzzleCore.DIRS4) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
            const ni = nr * w + nc;
            if (!isWall[ni] && !vis[ni]) { vis[ni] = 1; q.push(ni); }
          }
        }
      }
      if (compClues.length !== 1) {
        islandsOk = false;
        if (compClues.length > 1) {
          for (const cid of compClues) islandError[cid] = true;
          errorCount++;
        }
      } else {
        const cid = compClues[0]!;
        if (q.length !== clues[cid]!) {
          islandsOk = false;
          // Only flag error if all cells are already explicitly marked white or merged
          if (q.length < clues[cid]!) {
            islandError[cid] = true;
            errorCount++;
          }
        }
      }
    }

    const seaConnected = wallCount > 0 && isSeaConnected(w, h, isWall);
    const solved = errorCount === 0 && islandsOk && seaConnected;
    return { poolError, islandError, wallCount, targetWalls, seaConnected, islandsOk, errorCount, solved };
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
      if (this.puzzle.clues[index]! > 0) return false;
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
      // 1. Fix wrong wall or wrong island mark
      for (let i = 0; i < this.marks.length; i++) {
        if (this.puzzle.clues[i]! > 0) continue;
        const want: 1 | 2 = sol[i] ? 1 : 2;
        if (this.marks[i]! > 0 && this.marks[i] !== want) return { index: i, mark: want };
      }
      // 2. Reveal a missing wall first (since walls define the solved state)
      for (let i = 0; i < this.marks.length; i++) {
        if (this.puzzle.clues[i]! > 0) continue;
        if (sol[i] && this.marks[i] !== 1) return { index: i, mark: 1 };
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
        if (game.puzzle.clues[i]! > 0 && m !== 0) return null;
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
