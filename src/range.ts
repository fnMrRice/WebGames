// Range (Kuromasu): shade non-adjacent black walls so white cells stay connected
// and each numbered white cell sees exactly that many white cells orthogonally (including itself).

namespace RangePuzzle {
  export type Difficulty = PuzzleCore.Difficulty;

  // 0 = empty/white, 1 = black wall, 2 = white mark
  export type CellMark = 0 | 1 | 2;

  export interface RangePuzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly number[]; // 0 = no clue, >0 = visible white count
    readonly solution: readonly number[]; // 0 = white, 1 = black wall
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly disconnected: boolean;
    readonly badClues: readonly number[];
    readonly badWalls: readonly number[];
    readonly satisfiedClues: readonly number[];
    readonly totalClues: number;
  }

  export interface HintMove {
    readonly index: number;
    readonly value: 1 | 2;
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  const CONFIG: Record<Difficulty, {
    width: number; height: number; wallRatio: number; minClueRatio: number;
  }> = {
    easy: { width: 5, height: 5, wallRatio: 0.28, minClueRatio: 0.28 },
    medium: { width: 6, height: 6, wallRatio: 0.29, minClueRatio: 0.24 },
    hard: { width: 7, height: 7, wallRatio: 0.30, minClueRatio: 0.20 },
  };

  function isWhiteConnected(w: number, h: number, isWall: (i: number) => boolean): boolean {
    const n = w * h;
    let first = -1;
    let totalWhite = 0;
    for (let i = 0; i < n; i++) {
      if (!isWall(i)) {
        if (first < 0) first = i;
        totalWhite++;
      }
    }
    if (totalWhite === 0) return false;
    const seen = new Uint8Array(n);
    const q: number[] = [first];
    seen[first] = 1;
    let head = 0;
    while (head < q.length) {
      const cur = q[head++]!;
      const r = Math.floor(cur / w);
      const c = cur % w;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (seen[ni] || isWall(ni)) continue;
        seen[ni] = 1;
        q.push(ni);
      }
    }
    return q.length === totalWhite;
  }

  export function countVisible(
    w: number, h: number, idx: number, isWall: (i: number) => boolean,
  ): number {
    if (isWall(idx)) return 0;
    const r0 = Math.floor(idx / w);
    const c0 = idx % w;
    let vis = 1;
    for (const [dr, dc] of DIRS) {
      let r = r0 + dr;
      let c = c0 + dc;
      while (r >= 0 && r < h && c >= 0 && c < w) {
        if (isWall(r * w + c)) break;
        vis++;
        r += dr;
        c += dc;
      }
    }
    return vis;
  }

  export function countSolutions(
    w: number,
    h: number,
    clues: readonly number[],
    limit = 2,
    nodeLimit = 35000,
    assumption?: { index: number; on: boolean }, // on = wall
  ): { count: number; sample: number[] | null; truncated: boolean } {
    const n = w * h;
    // -1 = unknown, 0 = white, 1 = black
    const state = new Int8Array(n).fill(-1);
    const clueIdx: number[] = [];
    for (let i = 0; i < n; i++) {
      if (clues[i]! > 0) {
        state[i] = 0;
        clueIdx.push(i);
      }
    }

    let solutions = 0;
    let sample: number[] | null = null;
    let nodes = 0;

    function assign(st: Int8Array, idx: number, val: 0 | 1, queue: number[]): boolean {
      const cur = st[idx]!;
      if (cur === val) return true;
      if (cur !== -1) return false;
      st[idx] = val;
      queue.push(idx);
      return true;
    }

    function checkWhiteConn(st: Int8Array): boolean {
      let first = -1;
      let defWhite = 0;
      for (let i = 0; i < n; i++) {
        if (st[i] === 0) {
          if (first < 0) first = i;
          defWhite++;
        }
      }
      if (defWhite <= 1) return true;
      const seen = new Uint8Array(n);
      const q: number[] = [first];
      seen[first] = 1;
      let reached = 0;
      let head = 0;
      while (head < q.length) {
        const cur = q[head++]!;
        if (st[cur] === 0) reached++;
        const r = Math.floor(cur / w);
        const c = cur % w;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          const ni = nr * w + nc;
          if (seen[ni] || st[ni] === 1) continue;
          seen[ni] = 1;
          q.push(ni);
        }
      }
      return reached === defWhite;
    }

    function propagate(st: Int8Array): boolean {
      const queue: number[] = [];
      for (let i = 0; i < n; i++) {
        if (st[i] === 1) queue.push(i);
      }
      let changed = true;
      while (changed) {
        changed = false;
        while (queue.length > 0) {
          const cur = queue.pop()!;
          if (st[cur] === 1) {
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of DIRS) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
              const ni = nr * w + nc;
              if (st[ni] === 1) return false;
              if (st[ni] === -1) {
                if (!assign(st, ni, 0, queue)) return false;
                changed = true;
              }
            }
          }
        }

        for (let ci = 0; ci < clueIdx.length; ci++) {
          const idx = clueIdx[ci]!;
          const target = clues[idx]!;
          const r0 = Math.floor(idx / w);
          const c0 = idx % w;

          let minSum = 1;
          let maxSum = 1;
          const dirMin = [0, 0, 0, 0];
          const dirMax = [0, 0, 0, 0];
          const stopUnk = [-1, -1, -1, -1];

          for (let d = 0; d < 4; d++) {
            const dr = DIRS[d]![0];
            const dc = DIRS[d]![1];
            let r = r0 + dr;
            let c = c0 + dc;
            let hitUnk = false;
            while (r >= 0 && r < h && c >= 0 && c < w) {
              const ni = r * w + c;
              const v = st[ni]!;
              if (v === 1) break;
              dirMax[d]!++;
              if (!hitUnk) {
                if (v === 0) {
                  dirMin[d]!++;
                } else {
                  hitUnk = true;
                  stopUnk[d] = ni;
                }
              }
              r += dr;
              c += dc;
            }
            minSum += dirMin[d]!;
            maxSum += dirMax[d]!;
          }

          if (minSum > target || maxSum < target) return false;

          // If minSum == target, every first-unknown cell on each ray must be black
          if (minSum === target) {
            for (let d = 0; d < 4; d++) {
              const u = stopUnk[d]!;
              if (u >= 0 && st[u] === -1) {
                if (!assign(st, u, 1, queue)) return false;
                changed = true;
              }
            }
          }

          // For each direction, check minimum required extension
          for (let d = 0; d < 4; d++) {
            const otherMax = maxSum - dirMax[d]!;
            const mustReach = target - otherMax;
            if (mustReach > dirMin[d]!) {
              const dr = DIRS[d]![0];
              const dc = DIRS[d]![1];
              for (let step = 1; step <= mustReach; step++) {
                const ni = (r0 + dr * step) * w + (c0 + dc * step);
                if (st[ni] === 1) return false;
                if (st[ni] === -1) {
                  if (!assign(st, ni, 0, queue)) return false;
                  changed = true;
                }
              }
            }
          }
        }
      }

      return checkWhiteConn(st);
    }

    function pickBranch(st: Int8Array): number {
      // Prefer unknown cell directly blocking a clue ray with smallest slack
      let best = -1;
      let bestScore = 1e9;
      for (let ci = 0; ci < clueIdx.length; ci++) {
        const idx = clueIdx[ci]!;
        const target = clues[idx]!;
        const r0 = Math.floor(idx / w);
        const c0 = idx % w;
        let minSum = 1;
        let maxSum = 1;
        let firstUnk = -1;
        for (let d = 0; d < 4; d++) {
          const dr = DIRS[d]![0];
          const dc = DIRS[d]![1];
          let r = r0 + dr;
          let c = c0 + dc;
          let hitUnk = false;
          while (r >= 0 && r < h && c >= 0 && c < w) {
            const ni = r * w + c;
            const v = st[ni]!;
            if (v === 1) break;
            maxSum++;
            if (!hitUnk) {
              if (v === 0) minSum++;
              else {
                hitUnk = true;
                if (firstUnk < 0) firstUnk = ni;
              }
            }
            r += dr;
            c += dc;
          }
        }
        if (firstUnk >= 0) {
          const slack = maxSum - target;
          if (slack < bestScore) {
            bestScore = slack;
            best = firstUnk;
          }
        }
      }
      if (best >= 0) return best;
      for (let i = 0; i < n; i++) {
        if (st[i] === -1) return i;
      }
      return -1;
    }

    function dfs(st: Int8Array): void {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (!propagate(st)) return;

      const pick = pickBranch(st);
      if (pick < 0) {
        if (isWhiteConnected(w, h, i => st[i] === 1)) {
          solutions++;
          if (!sample) sample = Array.from(st, v => (v === 1 ? 1 : 0));
        }
        return;
      }

      for (const val of [1, 0] as const) {
        if (solutions >= limit || nodes >= nodeLimit) return;
        const next = st.slice();
        next[pick] = val;
        dfs(next);
      }
    }

    if (assumption) {
      if (state[assumption.index] === undefined) throw new RangeError('Invalid range cell');
      if (assumption.on && state[assumption.index] === 0) {
        return { count: 0, sample: null, truncated: false }; // a clue cannot be a wall
      }
      state[assumption.index] = assumption.on ? 1 : 0;
    }
    dfs(state);
    return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, seed?: string): RangePuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`range:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h } = cfg;
    const n = w * h;
    const targetWalls = Math.max(3, Math.round(n * cfg.wallRatio));

    for (let attempt = 0; attempt < 250; attempt++) {
      const sol = new Array<number>(n).fill(0);
      const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
      let placed = 0;
      for (const idx of order) {
        if (placed >= targetWalls) break;
        const r = Math.floor(idx / w);
        const c = idx % w;
        let adjWall = false;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w && sol[nr * w + nc] === 1) {
            adjWall = true;
            break;
          }
        }
        if (adjWall) continue;
        sol[idx] = 1;
        if (!isWhiteConnected(w, h, i => sol[i] === 1)) {
          sol[idx] = 0;
        } else {
          placed++;
        }
      }
      if (placed < Math.max(2, targetWalls - 2)) continue;

      const clues = new Array<number>(n).fill(0);
      const whiteIdx: number[] = [];
      for (let i = 0; i < n; i++) {
        if (sol[i] === 0) {
          clues[i] = countVisible(w, h, i, k => sol[k] === 1);
          whiteIdx.push(i);
        }
      }

      const init = countSolutions(w, h, clues, 2, 12000);
      if (init.count !== 1 || init.truncated) continue;

      const minClues = Math.max(4, Math.round(n * cfg.minClueRatio));
      let remaining = whiteIdx.length;
      const pruneOrder = PuzzleCore.shuffle(whiteIdx, rng);
      for (const idx of pruneOrder) {
        if (remaining <= minClues) break;
        const saved = clues[idx]!;
        clues[idx] = 0;
        const res = countSolutions(w, h, clues, 2, 12000);
        if (res.count === 1 && !res.truncated) {
          remaining--;
        } else {
          clues[idx] = saved;
        }
      }

      const finalCheck = countSolutions(w, h, clues, 2, 30000);
      if (finalCheck.count === 1 && !finalCheck.truncated) {
        return { width: w, height: h, difficulty, seed: actualSeed, clues, solution: sol };
      }
    }

    // Deterministic fallback
    const sol = new Array<number>(n).fill(0);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if ((r + c) % 2 === 1 && r % 2 === 0 && c % 2 === 1) sol[r * w + c] = 1;
      }
    }
    const clues = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (sol[i] === 0) clues[i] = countVisible(w, h, i, k => sol[k] === 1);
    }
    return { width: w, height: h, difficulty, seed: actualSeed, clues, solution: sol };
  }

  export function validate(puzzle: RangePuzzle, marks: readonly CellMark[]): ValidationResult {
    const { width: w, height: h, clues } = puzzle;
    const n = w * h;
    const badWalls: number[] = [];
    const badClues: number[] = [];
    const satisfiedClues: number[] = [];
    let totalClues = 0;

    for (let i = 0; i < n; i++) {
      if (marks[i] === 1) {
        const r = Math.floor(i / w);
        const c = i % w;
        let adj = false;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w && marks[nr * w + nc] === 1) {
            adj = true;
            break;
          }
        }
        if (adj) badWalls.push(i);
      }
    }

    const isWall = (i: number) => marks[i] === 1;
    for (let i = 0; i < n; i++) {
      const target = clues[i]!;
      if (target <= 0) continue;
      totalClues++;
      const vis = countVisible(w, h, i, isWall);
      if (vis === target) {
        satisfiedClues.push(i);
      } else if (vis < target) {
        // Already blocked too tightly
        badClues.push(i);
      }
    }

    const connected = isWhiteConnected(w, h, isWall);
    const allCluesOk = satisfiedClues.length === totalClues;
    const disconnected = !connected;
    const solved = allCluesOk && badWalls.length === 0 && connected;
    const errorCount = badWalls.length + badClues.length + (disconnected ? 1 : 0);

    return { solved, errorCount, disconnected, badClues, badWalls, satisfiedClues, totalClues };
  }

  export function getHint(puzzle: RangePuzzle, marks: readonly CellMark[]): HintMove | null {
    const n = puzzle.width * puzzle.height;
    // Fix wrongly placed walls first
    for (let i = 0; i < n; i++) {
      if (marks[i] === 1 && puzzle.solution[i] === 0) {
        return { index: i, value: 2 };
      }
    }
    // Suggest a missing wall
    for (let i = 0; i < n; i++) {
      if (puzzle.solution[i] === 1 && marks[i] !== 1) {
        return { index: i, value: 1 };
      }
    }
    return null;
  }
}
