// Filling (Fillomino): fill every cell with a digit so each orthogonal component
// of identical digits has area equal to that digit, and no two same-digit regions touch.

namespace Filling {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface FillingPuzzle {
    readonly width: number;
    readonly height: number;
    readonly maxDigit: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly givens: readonly number[]; // 0 = blank, 1..maxDigit = clue
    readonly solution: readonly number[];
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly filledCount: number;
    readonly totalCells: number;
    readonly badCells: readonly number[];
    readonly completeCells: readonly number[];
  }

  export interface HintMove {
    readonly index: number;
    readonly value: number;
    readonly fix: boolean;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  const CONFIG: Record<Difficulty, {
    width: number; height: number; maxDigit: number; minGivenRatio: number;
  }> = {
    easy: { width: 5, height: 5, maxDigit: 5, minGivenRatio: 0.38 },
    medium: { width: 6, height: 6, maxDigit: 6, minGivenRatio: 0.34 },
    hard: { width: 7, height: 7, maxDigit: 7, minGivenRatio: 0.30 },
  };

  function generatePartition(w: number, h: number, maxDigit: number, rng: () => number): number[] | null {
    const n = w * h;
    const reg = new Int32Array(n).fill(-1);
    const sizes: number[] = [];
    let regId = 0;

    for (let start = 0; start < n; start++) {
      if (reg[start] !== -1) continue;
      const r = rng();
      let target = 1;
      if (r < 0.14) target = 1;
      else if (r < 0.38) target = 2;
      else if (r < 0.64) target = 3;
      else if (r < 0.85) target = Math.min(4, maxDigit);
      else target = Math.min(maxDigit, 4 + Math.floor(rng() * (maxDigit - 3)));

      const cells: number[] = [start];
      reg[start] = regId;

      const forbiddenSizes = (): Set<number> => {
        const bad = new Set<number>();
        for (const u of cells) {
          const ur = Math.floor(u / w);
          const uc = u % w;
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const nreg = reg[nr * w + nc]!;
            if (nreg !== -1 && nreg !== regId) bad.add(sizes[nreg]!);
          }
        }
        return bad;
      };

      while (cells.length < maxDigit) {
        const bad = forbiddenSizes();
        if (cells.length >= target && !bad.has(cells.length)) break;
        const frontier: number[] = [];
        for (const u of cells) {
          const ur = Math.floor(u / w);
          const uc = u % w;
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (reg[ni] === -1 && !frontier.includes(ni)) frontier.push(ni);
          }
        }
        if (frontier.length === 0) break;
        const pick = frontier[Math.floor(rng() * frontier.length)]!;
        reg[pick] = regId;
        cells.push(pick);
      }
      sizes.push(cells.length);
      regId++;
    }

    // Verify no two adjacent regions have the same size
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / w);
      const c = i % w;
      const ri = reg[i]!;
      const si = sizes[ri]!;
      if (si < 1 || si > maxDigit) return null;
      if (c + 1 < w) {
        const rj = reg[i + 1]!;
        if (rj !== ri && sizes[rj] === si) return null;
      }
      if (r + 1 < h) {
        const rj = reg[i + w]!;
        if (rj !== ri && sizes[rj] === si) return null;
      }
    }

    const sol = new Array<number>(n);
    for (let i = 0; i < n; i++) sol[i] = sizes[reg[i]!]!;
    return sol;
  }

  export function countSolutions(
    w: number,
    h: number,
    givens: readonly number[],
    maxDigit: number,
    limit = 2,
    nodeLimit = 30000,
  ): { count: number; sample: number[] | null; truncated: boolean } {
    const n = w * h;
    const init = Int8Array.from(givens);
    let solutions = 0;
    let sample: number[] | null = null;
    let nodes = 0;

    const compId = new Int32Array(n);
    const compSize = new Int32Array(n);
    const seen = new Uint8Array(n);
    const q = new Int32Array(n);

    function computeComponents(g: Int8Array): number {
      compId.fill(-1);
      let cid = 0;
      for (let i = 0; i < n; i++) {
        const d = g[i]!;
        if (d === 0 || compId[i] !== -1) continue;
        let head = 0;
        let tail = 0;
        q[tail++] = i;
        compId[i] = cid;
        while (head < tail) {
          const u = q[head++]!;
          const ur = Math.floor(u / w);
          const uc = u % w;
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (compId[ni] === -1 && g[ni] === d) {
              compId[ni] = cid;
              q[tail++] = ni;
            }
          }
        }
        compSize[cid] = tail;
        cid++;
      }
      return cid;
    }

    function canPlace(g: Int8Array, idx: number, d: number): boolean {
      const r = Math.floor(idx / w);
      const c = idx % w;
      let total = 1;
      const seenCids: number[] = [];
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (g[ni] === d) {
          const cid = compId[ni]!;
          if (!seenCids.includes(cid)) {
            seenCids.push(cid);
            total += compSize[cid]!;
          }
        }
      }
      return total <= d;
    }

    function propagate(g: Int8Array): boolean {
      let changed = true;
      while (changed) {
        changed = false;
        const numC = computeComponents(g);

        // Check component sizes and forced expansions
        const checkedComp = new Uint8Array(numC);
        for (let i = 0; i < n; i++) {
          const d = g[i]!;
          if (d === 0) continue;
          const cid = compId[i]!;
          if (checkedComp[cid]) continue;
          checkedComp[cid] = 1;
          const sz = compSize[cid]!;
          if (sz > d) return false;
          if (sz === d) continue;

          // BFS reachable cells for this incomplete component
          seen.fill(0);
          let head = 0;
          let tail = 0;
          // Seed with all cells in this component
          for (let k = 0; k < n; k++) {
            if (compId[k] === cid) {
              seen[k] = 1;
              q[tail++] = k;
            }
          }
          const emptyFound: number[] = [];
          while (head < tail && tail <= d + 1) {
            const u = q[head++]!;
            const ur = Math.floor(u / w);
            const uc = u % w;
            for (const [dr, dc] of DIRS) {
              const nr = ur + dr;
              const nc = uc + dc;
              if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
              const ni = nr * w + nc;
              if (seen[ni]) continue;
              const nv = g[ni]!;
              if (nv === d) {
                const ncid = compId[ni]!;
                if (compSize[ncid]! + sz <= d) {
                  seen[ni] = 1;
                  q[tail++] = ni;
                }
              } else if (nv === 0 && canPlace(g, ni, d)) {
                seen[ni] = 1;
                q[tail++] = ni;
                emptyFound.push(ni);
              }
            }
          }
          if (tail < d) return false;
          if (tail === d && emptyFound.length > 0) {
            for (const ei of emptyFound) g[ei] = d;
            changed = true;
            break;
          }
        }
        if (changed) continue;

        // Check single-candidate empty cells
        for (let i = 0; i < n; i++) {
          if (g[i] !== 0) continue;
          let only = 0;
          let cnt = 0;
          for (let d = 1; d <= maxDigit; d++) {
            if (canPlace(g, i, d)) {
              only = d;
              cnt++;
              if (cnt > 1) break;
            }
          }
          if (cnt === 0) return false;
          if (cnt === 1) {
            g[i] = only;
            changed = true;
            break;
          }
        }
      }
      return true;
    }

    function dfs(g: Int8Array): void {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (!propagate(g)) return;

      // Pick MRV empty cell, preferring cells adjacent to incomplete components
      computeComponents(g);
      let bestIdx = -1;
      let bestScore = 1e9;
      let bestCands: number[] = [];

      for (let i = 0; i < n; i++) {
        if (g[i] !== 0) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        const cands: number[] = [];
        const preferred: number[] = [];
        let minSlack = 99;

        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          const ni = nr * w + nc;
          const nd = g[ni]!;
          if (nd > 0) {
            const slack = nd - compSize[compId[ni]!]!;
            if (slack > 0 && slack < minSlack) minSlack = slack;
            if (slack > 0 && !preferred.includes(nd)) preferred.push(nd);
          }
        }

        for (let d = 1; d <= maxDigit; d++) {
          if (canPlace(g, i, d)) cands.push(d);
        }
        if (cands.length === 0) return;

        // Order preferred digits first
        const ordered = [
          ...preferred.filter(d => cands.includes(d)),
          ...cands.filter(d => !preferred.includes(d)),
        ];

        const score = (minSlack < 99 ? minSlack * 10 : 500) + cands.length;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
          bestCands = ordered;
        }
      }

      if (bestIdx < 0) {
        // Verify all components match their digit
        for (let i = 0; i < n; i++) {
          if (compSize[compId[i]!]! !== g[i]!) return;
        }
        solutions++;
        if (!sample) sample = Array.from(g);
        return;
      }

      for (const d of bestCands) {
        if (solutions >= limit || nodes >= nodeLimit) return;
        const next = g.slice();
        next[bestIdx] = d;
        dfs(next);
      }
    }

    dfs(init);
    return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, seed?: string, maxAttempts = 500): FillingPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`filling:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h, maxDigit } = cfg;
    const n = w * h;
    const minGivens = Math.max(6, Math.round(n * cfg.minGivenRatio));

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const sol = generatePartition(w, h, maxDigit, rng);
      if (!sol) continue;

      const givens = sol.slice();
      let remaining = n;
      const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);

      for (const idx of order) {
        if (remaining <= minGivens) break;
        const saved = givens[idx]!;
        givens[idx] = 0;
        const res = countSolutions(w, h, givens, maxDigit, 2, 8000);
        if (res.count === 1 && !res.truncated) {
          remaining--;
        } else {
          givens[idx] = saved;
        }
      }

      const finalCheck = countSolutions(w, h, givens, maxDigit, 2, 25000);
      if (finalCheck.count === 1 && !finalCheck.truncated) {
        return { width: w, height: h, maxDigit, difficulty, seed: actualSeed, givens, solution: sol };
      }
    }

    // Alternate a full-width group with a singleton and a (w-1)-cell
    // group. The last cell of each row is its only possible extension.
    const sol = Array.from({ length: n }, (_, i) =>
      Math.floor(i / w) % 2 === 0 ? w : i % w === 0 ? 1 : w - 1);
    const givens = sol.map((d, i) => i % w === w - 1 ? 0 : d);
    return { width: w, height: h, maxDigit, difficulty, seed: actualSeed, givens, solution: sol };
  }

  export function validate(puzzle: FillingPuzzle, values: readonly number[]): ValidationResult {
    const { width: w, height: h } = puzzle;
    const n = w * h;
    const seen = new Uint8Array(n);
    const badSet = new Set<number>();
    const completeSet = new Set<number>();
    let filledCount = 0;

    for (let i = 0; i < n; i++) {
      if (values[i]! > 0) filledCount++;
    }

    for (let i = 0; i < n; i++) {
      const d = values[i]!;
      if (d === 0 || seen[i]) continue;
      const comp: number[] = [i];
      seen[i] = 1;
      let head = 0;
      let touchesEmpty = false;
      while (head < comp.length) {
        const u = comp[head++]!;
        const r = Math.floor(u / w);
        const c = u % w;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          const ni = nr * w + nc;
          if (values[ni] === 0) touchesEmpty = true;
          else if (!seen[ni] && values[ni] === d) {
            seen[ni] = 1;
            comp.push(ni);
          }
        }
      }
      if (comp.length > d || (comp.length < d && !touchesEmpty)) {
        for (const u of comp) badSet.add(u);
      } else if (comp.length === d) {
        for (const u of comp) completeSet.add(u);
      }
    }

    const solved = filledCount === n && badSet.size === 0 && completeSet.size === n;
    return {
      solved,
      errorCount: badSet.size,
      filledCount,
      totalCells: n,
      badCells: Array.from(badSet),
      completeCells: Array.from(completeSet),
    };
  }

  export function getHint(puzzle: FillingPuzzle, values: readonly number[]): HintMove | null {
    const { width: w, height: h, maxDigit } = puzzle;
    // Check the live grid before suggesting a correction. Rebuild from
    // givens only if every continuation of the live grid was ruled out.
    const live = countSolutions(w, h, values, maxDigit, 2, 25000);
    if (!live.sample && live.truncated) return null;
    const checked = live.sample ? live : countSolutions(w, h, puzzle.givens, maxDigit, 2, 25000);
    const witness = checked.sample;
    if (!witness) return null;
    const wrong = values.findIndex((v, i) => v && v !== witness[i]);
    const board = values.map((v, i) => v === witness[i] ? v : 0);
    if (!board.includes(0)) return null;
    const preface = wrong < 0 ? '' : hintText(
      '现有填写无法组成合规区域。从已知数字重新推导。\n', '現有填寫無法組成合規區域。從已知數字重新推導。\n',
      'The entries cannot form valid groups. Rebuild from the givens.\n', '記入に矛盾があります。与えられた数字から再計算します。\n');
    const neighbors = board.map((_, i) => DIRS.flatMap(([dr, dc]) => {
      const r = Math.floor(i / w) + dr;
      const c = i % w + dc;
      return r >= 0 && r < h && c >= 0 && c < w ? [r * w + c] : [];
    }));
    const cell = (i: number): string => NumberHints.coord(i, w);
    const component = (i: number, includeBlanks: boolean): Set<number> => {
      const found = new Set([i]);
      for (const k of found) {
        for (const j of neighbors[k]!) {
          if (board[j] === board[i] || (includeBlanks && !board[j])) found.add(j);
        }
      }
      return found;
    };

    const seen = new Set<number>();
    for (const [i, d] of board.entries()) {
      if (!d || seen.has(i)) continue;
      const group = component(i, false);
      group.forEach(j => seen.add(j));
      if (group.size >= d) continue;
      const edge = [...new Set([...group].flatMap(k => neighbors[k]!.filter(j => !board[j])))];
      const onlyEdge = edge.length === 1;
      const space = onlyEdge ? edge : [...component(i, true)];
      if (!onlyEdge && space.length !== d) continue;
      const forced = space.find(j => !board[j] && (wrong < 0 || j === wrong));
      if (forced === undefined) continue;
      const size = `${cell(i)} (${d}) · ${group.size}/${d}`;
      const why = onlyEdge
        ? hintText('区域未满，只有一个相邻空格可以扩展。', '區域未滿，只有一個相鄰空格可以擴展。',
          'The group needs more cells and has just one empty neighbor.', '領域が未完成で、隣接する空きマスは一つだけです。')
        : hintText(`可达区域正好 ${d} 格，必须全部占用。`, `可達區域正好 ${d} 格，必須全部佔用。`,
          `Exactly ${d} cells are reachable. The group needs all of them.`, `到達できる ${d} マスすべてが必要です。`);
      return NumberHints.conclude(forced, w, values[forced]!, d, `${preface}${size} → ${why}`, true);
    }

    // Prefer cells whose local size/space bounds already exclude most digits.
    let target = -1;
    let rejected: string[] = [];
    let candidates: number[] = [];
    for (const [i, v] of board.entries()) {
      if (v || (wrong >= 0 && wrong !== i)) continue;
      const exclusions: string[] = [];
      const possible: number[] = [];
      for (let d = 1; d <= maxDigit; d++) {
        board[i] = d;
        const size = component(i, false).size;
        const room = component(i, true).size;
        if (size > d) exclusions.push(`${d} → ${size} > ${d}`);
        else if (room < d) exclusions.push(`${d} → ${room} < ${d}`);
        else possible.push(d);
      }
      board[i] = 0;
      if (target < 0 || possible.length < candidates.length) {
        target = i;
        rejected = exclusions;
        candidates = possible;
      }
      if (possible.length === 1) break;
    }
    if (target < 0 || !candidates.length) return null;
    const value = candidates.length === 1 ? candidates[0]! : witness[target]!;
    const alternatives = candidates.filter(d => d !== value);
    // Added entries can change the solver's branching order, making a
    // restricted search slower. A complete proof on the givens also rules
    // out alternatives on this known-consistent, more restricted grid.
    const proof = checked.truncated && alternatives.length && checked === live
      ? countSolutions(w, h, puzzle.givens, maxDigit, 2, 25000) : checked;
    const exhaustive = proof.count === 1 && !proof.truncated;
    const evidence = [preface + cell(target) + ' · ' + hintText(
      '连通区域的格数必须等于数字。', '連通區域的格數必須等於數字。',
      'Each connected group must have as many cells as its digit.', '連結した領域のマス数は数字と一致します。')];
    if (rejected.length) evidence.push(rejected.join(', '));
    if (alternatives.length) {
      evidence.push(`${cell(target)} ∈ {${candidates.join(',')}}`);
      if (exhaustive) evidence.push(`{${alternatives.join(',')}} → ` + hintText(
        '逐格试填，排除超大或空间不足的区域。完整划分只有一种，这些数字均不成立。',
        '逐格試填，排除過大或空間不足的區域。完整劃分只有一種，這些數字均不成立。',
        'Discard oversized groups and groups with too little space. The only complete partition excludes these digits.',
        '領域が大きすぎる場合や空き不足の場合を除くと、唯一の解ではこれらの数字を使えません。'));
      // Show what the proposed region looks like, without implying other
      // digits were disproved when a branch reached the search budget.
      const group = new Set([target]);
      for (const i of group) for (const j of neighbors[i]!) if (witness[j] === value) group.add(j);
      const cells = [...group].map(cell).join(', ');
      evidence.push(hintText(`试填后 ${value} 格相连`, `試填後 ${value} 格相連`,
        `${value} connected cells in a verified completion`, `試した解でつながる ${value} マス`) + ` [${cells}]`);
    }
    return NumberHints.conclude(target, w, values[target]!, value, evidence.join('\n'),
      !alternatives.length || exhaustive, String, alternatives.length > 0);
  }
}
