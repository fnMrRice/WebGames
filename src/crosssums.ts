// Cross Sums (Kakuro): fill white cells with 1–9 without repeating in any run
// so each horizontal and vertical run sums to its diagonal clue.

namespace CrossSums {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface Run {
    readonly clueCell: number;
    readonly dir: 'across' | 'down';
    readonly cells: readonly number[];
    readonly target: number;
  }

  export interface CrossSumsPuzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly solid: readonly boolean[]; // true = dark block/clue cell, false = white cell
    readonly acrossClues: readonly number[]; // 0 = none, >0 = right run sum
    readonly downClues: readonly number[];   // 0 = none, >0 = down run sum
    readonly runs: readonly Run[];
    readonly solution: readonly number[]; // 0 on solid, 1..9 on white
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly filledCount: number;
    readonly totalWhite: number;
    readonly badCells: readonly number[];
    readonly badAcross: readonly number[];
    readonly badDown: readonly number[];
    readonly okAcross: readonly number[];
    readonly okDown: readonly number[];
  }

  export interface HintMove {
    readonly index: number;
    readonly value: number;
    readonly fix: boolean;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  const CONFIG: Record<Difficulty, {
    width: number; height: number; extraBlocks: number;
  }> = {
    easy: { width: 5, height: 5, extraBlocks: 2 },
    medium: { width: 6, height: 6, extraBlocks: 5 },
    hard: { width: 7, height: 7, extraBlocks: 9 },
  };

  // Precompute all 512 subsets of {1..9} indexed by (count, sum) -> array of bitmasks
  const SUBSETS: Map<string, number[]> = new Map();
  for (let mask = 1; mask < 512; mask++) {
    let cnt = 0;
    let sum = 0;
    for (let d = 1; d <= 9; d++) {
      if (mask & (1 << (d - 1))) {
        cnt++;
        sum += d;
      }
    }
    const key = `${cnt}:${sum}`;
    let arr = SUBSETS.get(key);
    if (!arr) { arr = []; SUBSETS.set(key, arr); }
    arr.push(mask);
  }

  function allowedDigitsMask(remCount: number, remSum: number, usedMask: number): number {
    if (remCount === 0) return remSum === 0 ? 1 : 0; // special non-zero indicator
    if (remSum <= 0) return 0;
    const list = SUBSETS.get(`${remCount}:${remSum}`);
    if (!list) return 0;
    let union = 0;
    for (let i = 0; i < list.length; i++) {
      const m = list[i]!;
      if ((m & usedMask) === 0) union |= m;
    }
    return union;
  }

  function extractRuns(w: number, h: number, solid: readonly boolean[]): {
    across: { clueCell: number; cells: number[] }[];
    down: { clueCell: number; cells: number[] }[];
  } {
    const across: { clueCell: number; cells: number[] }[] = [];
    const down: { clueCell: number; cells: number[] }[] = [];

    for (let r = 0; r < h; r++) {
      let c = 0;
      while (c < w) {
        if (!solid[r * w + c]) {
          const start = c;
          const cells: number[] = [];
          while (c < w && !solid[r * w + c]) {
            cells.push(r * w + c);
            c++;
          }
          across.push({ clueCell: r * w + (start - 1), cells });
        } else {
          c++;
        }
      }
    }

    for (let c = 0; c < w; c++) {
      let r = 0;
      while (r < h) {
        if (!solid[r * w + c]) {
          const start = r;
          const cells: number[] = [];
          while (r < h && !solid[r * w + c]) {
            cells.push(r * w + c);
            r++;
          }
          down.push({ clueCell: (start - 1) * w + c, cells });
        } else {
          r++;
        }
      }
    }

    return { across, down };
  }

  function validLayout(w: number, h: number, solid: readonly boolean[]): boolean {
    const { across, down } = extractRuns(w, h, solid);
    if (across.length === 0 || down.length === 0) return false;
    for (const run of across) {
      if (run.cells.length < 2 || run.cells.length > 5) return false;
      if (run.clueCell < 0 || !solid[run.clueCell]) return false;
    }
    for (const run of down) {
      if (run.cells.length < 2 || run.cells.length > 5) return false;
      if (run.clueCell < 0 || !solid[run.clueCell]) return false;
    }

    // Check all white cells are 4-connected
    const n = w * h;
    let first = -1;
    let totalWhite = 0;
    for (let i = 0; i < n; i++) {
      if (!solid[i]) {
        if (first < 0) first = i;
        totalWhite++;
      }
    }
    if (totalWhite < 6) return false;
    const seen = new Uint8Array(n);
    const q = [first];
    seen[first] = 1;
    let head = 0;
    while (head < q.length) {
      const u = q[head++]!;
      const r = Math.floor(u / w);
      const c = u % w;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (!solid[ni] && !seen[ni]) {
          seen[ni] = 1;
          q.push(ni);
        }
      }
    }
    return q.length === totalWhite;
  }

  export function countSolutions(
    w: number,
    h: number,
    solid: readonly boolean[],
    runs: readonly Run[],
    limit = 2,
    nodeLimit = 25000,
  ): { count: number; sample: number[] | null; truncated: boolean } {
    const n = w * h;
    const whiteCells: number[] = [];
    const cellH = new Int32Array(n).fill(-1);
    const cellV = new Int32Array(n).fill(-1);

    for (let i = 0; i < n; i++) {
      if (!solid[i]) whiteCells.push(i);
    }
    for (let ri = 0; ri < runs.length; ri++) {
      const run = runs[ri]!;
      for (const ci of run.cells) {
        if (run.dir === 'across') cellH[ci] = ri;
        else cellV[ci] = ri;
      }
    }

    const vals = new Uint8Array(n);
    const runUsed = new Int32Array(runs.length);
    const runSum = new Int32Array(runs.length);
    const runRem = new Int32Array(runs.length);
    for (let ri = 0; ri < runs.length; ri++) runRem[ri] = runs[ri]!.cells.length;

    let solutions = 0;
    let sample: number[] | null = null;
    let nodes = 0;

    function dfs(filled: number): void {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      if (filled === whiteCells.length) {
        solutions++;
        if (!sample) sample = Array.from(vals);
        return;
      }

      // MRV: pick unfilled white cell with fewest valid digits
      let bestCell = -1;
      let bestMask = 0;
      let bestCnt = 10;

      for (let wi = 0; wi < whiteCells.length; wi++) {
        const idx = whiteCells[wi]!;
        if (vals[idx] !== 0) continue;
        const hi = cellH[idx]!;
        const vi = cellV[idx]!;
        const hMask = allowedDigitsMask(runRem[hi]!, runs[hi]!.target - runSum[hi]!, runUsed[hi]!);
        if (hMask === 0) return;
        const vMask = allowedDigitsMask(runRem[vi]!, runs[vi]!.target - runSum[vi]!, runUsed[vi]!);
        if (vMask === 0) return;
        const mask = hMask & vMask;
        if (mask === 0) return;

        // Popcount
        let cnt = 0;
        let m = mask;
        while (m) { m &= m - 1; cnt++; }
        if (cnt < bestCnt) {
          bestCnt = cnt;
          bestCell = idx;
          bestMask = mask;
          if (cnt === 1) break;
        }
      }

      if (bestCell < 0) return;
      const hi = cellH[bestCell]!;
      const vi = cellV[bestCell]!;

      for (let d = 1; d <= 9; d++) {
        const bit = 1 << (d - 1);
        if ((bestMask & bit) === 0) continue;
        if (solutions >= limit || nodes >= nodeLimit) return;

        vals[bestCell] = d;
        runUsed[hi]! |= bit;
        runUsed[vi]! |= bit;
        runSum[hi]! += d;
        runSum[vi]! += d;
        runRem[hi]!--;
        runRem[vi]!--;

        dfs(filled + 1);

        runRem[hi]!++;
        runRem[vi]!++;
        runSum[hi]! -= d;
        runSum[vi]! -= d;
        runUsed[hi]! ^= bit;
        runUsed[vi]! ^= bit;
        vals[bestCell] = 0;
      }
    }

    dfs(0);
    return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function fillRandomDigits(
    w: number,
    h: number,
    solid: readonly boolean[],
    rng: () => number,
  ): number[] | null {
    const { across, down } = extractRuns(w, h, solid);
    const n = w * h;
    const whiteCells: number[] = [];
    const cellH = new Int32Array(n).fill(-1);
    const cellV = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) if (!solid[i]) whiteCells.push(i);
    across.forEach((r, ri) => r.cells.forEach(c => { cellH[c] = ri; }));
    down.forEach((r, ri) => r.cells.forEach(c => { cellV[c] = ri; }));

    const vals = new Array<number>(n).fill(0);
    const hUsed = new Int32Array(across.length);
    const vUsed = new Int32Array(down.length);
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    let steps = 0;

    function bt(pos: number): boolean {
      if (steps++ > 4000) return false;
      if (pos === whiteCells.length) return true;
      const idx = whiteCells[pos]!;
      const hi = cellH[idx]!;
      const vi = cellV[idx]!;
      const used = hUsed[hi]! | vUsed[vi]!;
      const order = PuzzleCore.shuffle(digits.slice(), rng);
      for (const d of order) {
        const bit = 1 << (d - 1);
        if (used & bit) continue;
        vals[idx] = d;
        hUsed[hi]! |= bit;
        vUsed[vi]! |= bit;
        if (bt(pos + 1)) return true;
        hUsed[hi]! ^= bit;
        vUsed[vi]! ^= bit;
        vals[idx] = 0;
      }
      return false;
    }

    return bt(0) ? vals : null;
  }

  function buildPuzzleFrom(
    w: number, h: number, difficulty: Difficulty, seed: string,
    solid: boolean[], solution: number[],
  ): CrossSumsPuzzle {
    const n = w * h;
    const { across, down } = extractRuns(w, h, solid);
    const acrossClues = new Array<number>(n).fill(0);
    const downClues = new Array<number>(n).fill(0);
    const runs: Run[] = [];

    for (const r of across) {
      const target = r.cells.reduce((acc, idx) => acc + solution[idx]!, 0);
      acrossClues[r.clueCell] = target;
      runs.push({ clueCell: r.clueCell, dir: 'across', cells: r.cells, target });
    }
    for (const r of down) {
      const target = r.cells.reduce((acc, idx) => acc + solution[idx]!, 0);
      downClues[r.clueCell] = target;
      runs.push({ clueCell: r.clueCell, dir: 'down', cells: r.cells, target });
    }

    return { width: w, height: h, difficulty, seed, solid, acrossClues, downClues, runs, solution };
  }

  export function generate(difficulty: Difficulty, seed?: string, maxAttempts = 350): CrossSumsPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`crosssums:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h, extraBlocks } = cfg;
    const n = w * h;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const solid = new Array<boolean>(n).fill(false);
      for (let c = 0; c < w; c++) solid[c] = true;
      for (let r = 0; r < h; r++) solid[r * w] = true;

      // Place random interior blocks
      const interior: number[] = [];
      for (let r = 1; r < h; r++) {
        for (let c = 1; c < w; c++) interior.push(r * w + c);
      }
      PuzzleCore.shuffle(interior, rng);
      let placed = 0;
      for (const idx of interior) {
        if (placed >= extraBlocks) break;
        solid[idx] = true;
        if (validLayout(w, h, solid)) {
          placed++;
        } else {
          solid[idx] = false;
        }
      }
      if (!validLayout(w, h, solid)) continue;

      // Try several digit fillings on this valid layout
      for (let fillTry = 0; fillTry < 6; fillTry++) {
        const sol = fillRandomDigits(w, h, solid, rng);
        if (!sol) continue;
        const p = buildPuzzleFrom(w, h, difficulty, actualSeed, solid, sol);
        const res = countSolutions(w, h, solid, p.runs, 2, 18000);
        if (res.count === 1 && !res.truncated) return p;
      }
    }

    // Guaranteed unique 4x4 fallback (2x2 interior with unique clues 3, 4 / 3, 4? No, 1+2=3, 3+4=7, 1+3=4, 2+4=6 -> unique!)
    const solid = new Array<boolean>(n).fill(true);
    const sol = new Array<number>(n).fill(0);
    solid[1 * w + 1] = false; sol[1 * w + 1] = 1;
    solid[1 * w + 2] = false; sol[1 * w + 2] = 2;
    solid[2 * w + 1] = false; sol[2 * w + 1] = 3;
    solid[2 * w + 2] = false; sol[2 * w + 2] = 4;
    return buildPuzzleFrom(w, h, difficulty, actualSeed, solid, sol);
  }

  export function validate(puzzle: CrossSumsPuzzle, values: readonly number[]): ValidationResult {
    const n = puzzle.width * puzzle.height;
    let filledCount = 0;
    let totalWhite = 0;
    for (let i = 0; i < n; i++) {
      if (puzzle.solid[i]) continue;
      totalWhite++;
      if (values[i]! > 0) filledCount++;
    }

    const badCellSet = new Set<number>();
    const badAcross: number[] = [];
    const badDown: number[] = [];
    const okAcross: number[] = [];
    const okDown: number[] = [];

    for (const run of puzzle.runs) {
      let sum = 0;
      let filled = 0;
      const seen = new Map<number, number[]>();
      for (const idx of run.cells) {
        const v = values[idx]!;
        if (v > 0) {
          sum += v;
          filled++;
          const arr = seen.get(v) ?? [];
          arr.push(idx);
          seen.set(v, arr);
        }
      }
      let hasDup = false;
      for (const arr of seen.values()) {
        if (arr.length > 1) {
          hasDup = true;
          for (const idx of arr) badCellSet.add(idx);
        }
      }

      const full = filled === run.cells.length;
      const badSum = sum > run.target || (full && sum !== run.target);
      const isBad = hasDup || badSum;
      const isOk = full && !hasDup && sum === run.target;

      if (badSum) {
        for (const idx of run.cells) if (values[idx]! > 0) badCellSet.add(idx);
      }

      if (run.dir === 'across') {
        if (isBad) badAcross.push(run.clueCell);
        else if (isOk) okAcross.push(run.clueCell);
      } else {
        if (isBad) badDown.push(run.clueCell);
        else if (isOk) okDown.push(run.clueCell);
      }
    }

    const errorCount = badAcross.length + badDown.length;
    const solved = filledCount === totalWhite
      && errorCount === 0
      && okAcross.length + okDown.length === puzzle.runs.length;

    return {
      solved,
      errorCount,
      filledCount,
      totalWhite,
      badCells: Array.from(badCellSet),
      badAcross,
      badDown,
      okAcross,
      okDown,
    };
  }

  export function getHint(puzzle: CrossSumsPuzzle, values: readonly number[]): HintMove | null {
    const rules = puzzle.runs.map(run => {
      const sets = SUBSETS.get(`${run.cells.length}:${run.target}`) ?? [];
      const choices = sets.flatMap(mask => NumberHints.tuples(run.cells.length, mask, true));
      const start = NumberHints.coord(run.clueCell, puzzle.width);
      const label = `${start} ${run.dir === 'across' ? '→' : '↓'} Σ=${run.target}, ${NumberHints.distinct(9)}`;
      return NumberHints.table(run.cells, label, choices);
    });
    const principle = hintText(
      '排除重复数字和总和不符的排列，交叉格必须同时满足横竖两组。',
      '排除重複數字和總和不符的排列，交叉格必須同時滿足橫豎兩組。',
      'Discard repeats and wrong sums. A crossing must satisfy both runs.',
      '重複や合計の合わない並びを除き、交点では縦横の条件を両方満たします。');
    return NumberHints.explain(puzzle.width, 9, values, rules, principle);
  }
}
