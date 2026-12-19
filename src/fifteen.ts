// Fifteen: classic sliding tile puzzle (3x3, 4x4, 5x5) with guaranteed solvable parity.

namespace Fifteen {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface FifteenPuzzle {
    readonly size: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly initial: readonly number[]; // 1..(size*size-1), 0 = blank
  }

  const CONFIG: Record<Difficulty, { size: number; shuffles: number }> = {
    easy: { size: 3, shuffles: 90 },
    medium: { size: 4, shuffles: 220 },
    hard: { size: 5, shuffles: 420 },
  };

  export function solvedBoard(size: number): number[] {
    const n = size * size;
    const arr = new Array<number>(n);
    for (let i = 0; i < n - 1; i++) arr[i] = i + 1;
    arr[n - 1] = 0;
    return arr;
  }

  export function isSolved(board: readonly number[]): boolean {
    const n = board.length;
    for (let i = 0; i < n - 1; i++) {
      if (board[i] !== i + 1) return false;
    }
    return board[n - 1] === 0;
  }

  export function isSolvable(size: number, board: readonly number[]): boolean {
    const n = size * size;
    let inv = 0;
    let blankRowFromBottom = 1;
    for (let i = 0; i < n; i++) {
      const a = board[i]!;
      if (a === 0) {
        blankRowFromBottom = size - Math.floor(i / size);
        continue;
      }
      for (let j = i + 1; j < n; j++) {
        const b = board[j]!;
        if (b !== 0 && a > b) inv++;
      }
    }
    if (size % 2 === 1) return inv % 2 === 0;
    return (blankRowFromBottom % 2 === 1) ? (inv % 2 === 0) : (inv % 2 === 1);
  }

  export function correctCount(board: readonly number[]): number {
    let ok = 0;
    for (let i = 0; i < board.length - 1; i++) {
      if (board[i] === i + 1) ok++;
    }
    return ok;
  }

  export function slideAt(size: number, board: readonly number[], idx: number): number[] | null {
    const blank = board.indexOf(0);
    if (blank < 0 || idx === blank) return null;
    const br = Math.floor(blank / size);
    const bc = blank % size;
    const tr = Math.floor(idx / size);
    const tc = idx % size;
    if (br !== tr && bc !== tc) return null;

    const next = board.slice();
    if (br === tr) {
      const step = tc > bc ? 1 : -1;
      for (let c = bc; c !== tc; c += step) {
        next[br * size + c] = next[br * size + c + step]!;
      }
      next[idx] = 0;
    } else {
      const step = tr > br ? 1 : -1;
      for (let r = br; r !== tr; r += step) {
        next[r * size + bc] = next[(r + step) * size + bc]!;
      }
      next[idx] = 0;
    }
    return next;
  }

  function manhattan(size: number, board: readonly number[]): number {
    let dist = 0;
    for (let i = 0; i < board.length; i++) {
      const v = board[i]!;
      if (v === 0) continue;
      const tr = Math.floor((v - 1) / size);
      const tc = (v - 1) % size;
      dist += Math.abs(Math.floor(i / size) - tr) + Math.abs((i % size) - tc);
    }
    return dist;
  }

  export function getHintTile(size: number, board: readonly number[]): number {
    return analyzeSlide(size, board)?.index ?? -1;
  }

  export function analyzeSlide(size: number, board: readonly number[]) {
    if (isSolved(board)) return null;
    const blank = board.indexOf(0);
    const br = Math.floor(blank / size);
    const bc = blank % size;

    // Only a goal reached before the breadth-first search cutoff certifies a shortest path.
    if (size === 3) {
      const target = solvedBoard(3).join(',');
      const startKey = board.join(',');
      const visited = new Set<string>([startKey]);
      const q = [{ state: board.slice(), firstMove: -1, depth: 0 }];
      let head = 0;
      while (head < q.length && visited.size < 25000) {
        const cur = q[head++]!;
        const b = cur.state.indexOf(0);
        const r = Math.floor(b / 3);
        const c = b % 3;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 3 || nc < 0 || nc >= 3) continue;
          const ni = nr * 3 + nc;
          const next = cur.state.slice();
          next[b] = next[ni]!;
          next[ni] = 0;
          const key = next.join(',');
          if (visited.has(key)) continue;
          const fm = cur.firstMove < 0 ? ni : cur.firstMove;
          if (key === target) return {index:fm, shortest:cur.depth + 1};
          visited.add(key);
          q.push({ state: next, firstMove: fm, depth:cur.depth + 1 });
        }
      }
    }

    // Heuristic 2-ply Manhattan lookahead for 4x4 / 5x5
    let bestMove = -1;
    let bestScore = 1e9;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const nr = br + dr;
      const nc = bc + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const ni = nr * size + nc;
      const next = slideAt(size, board, ni)!;
      if (isSolved(next)) return {index:ni, shortest:1};
      let score = manhattan(size, next);
      // 1 extra ply
      for (const [dr2, dc2] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const r2 = nr + dr2;
        const c2 = nc + dc2;
        if (r2 < 0 || r2 >= size || c2 < 0 || c2 >= size || (r2 === br && c2 === bc)) continue;
        const n2 = slideAt(size, next, r2 * size + c2)!;
        const d2 = manhattan(size, n2);
        if (d2 < score) score = d2;
      }
      if (score < bestScore) {
        bestScore = score;
        bestMove = ni;
      }
    }
    return {index:bestMove, shortest:null, before:manhattan(size,board), bestScore};
  }

  export function generate(difficulty: Difficulty, seed?: string): FifteenPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`fifteen:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { size, shuffles } = cfg;

    const board = solvedBoard(size);
    let blank = size * size - 1;
    let prevBlank = -1;

    for (let s = 0; s < shuffles; s++) {
      const br = Math.floor(blank / size);
      const bc = blank % size;
      const nbs: number[] = [];
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const nr = br + dr;
        const nc = bc + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const ni = nr * size + nc;
        if (ni !== prevBlank) nbs.push(ni);
      }
      const pick = nbs[Math.floor(rng() * nbs.length)]!;
      board[blank] = board[pick]!;
      board[pick] = 0;
      prevBlank = blank;
      blank = pick;
    }

    if (isSolved(board)) {
      const nb = blank - 1;
      board[blank] = board[nb]!;
      board[nb] = 0;
    }

    return { size, difficulty, seed: actualSeed, initial: board };
  }
}
