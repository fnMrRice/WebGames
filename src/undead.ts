// Undead: place Ghosts (G), Vampires (V), and Zombies (Z) in a grid with 45-degree mirrors
// so every perimeter sightline sees the exact number of visible monsters.
// Direct (unreflected): V & Z visible; Reflected: G & Z visible.

namespace Undead {
  export type Difficulty = PuzzleCore.Difficulty;

  // 0 = monster slot, 1 = '/' mirror, 2 = '\' mirror
  export type CellKind = 0 | 1 | 2;
  // 0 = empty, 1 = Ghost (G), 2 = Vampire (V), 3 = Zombie (Z)
  export type Monster = 0 | 1 | 2 | 3;

  export interface SightObs {
    readonly cell: number;
    readonly reflected: boolean;
  }

  export interface UndeadPuzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly mirrors: readonly CellKind[]; // 0 empty slot, 1 '/', 2 '\'
    readonly top: readonly number[];
    readonly right: readonly number[];
    readonly bottom: readonly number[];
    readonly left: readonly number[];
    readonly totals: readonly [number, number, number]; // [G, V, Z]
    readonly solution: readonly Monster[]; // 0 on mirror cells, 1/2/3 on monster slots
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly placedCount: number;
    readonly totalSlots: number;
    readonly counts: readonly [number, number, number];
    readonly badTop: readonly number[];
    readonly badRight: readonly number[];
    readonly badBottom: readonly number[];
    readonly badLeft: readonly number[];
    readonly okTop: readonly number[];
    readonly okRight: readonly number[];
    readonly okBottom: readonly number[];
    readonly okLeft: readonly number[];
  }

  export interface HintMove {
    readonly index: number;
    readonly value: Monster;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  // 0=N, 1=E, 2=S, 3=W
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  const REFLECT_SLASH = [1, 0, 3, 2]; // '/'
  const REFLECT_BACK = [3, 2, 1, 0];  // '\'

  const CONFIG: Record<Difficulty, {
    width: number; height: number; mirrorRatio: number;
  }> = {
    easy: { width: 4, height: 4, mirrorRatio: 0.36 },
    medium: { width: 4, height: 4, mirrorRatio: 0.28 },
    hard: { width: 5, height: 5, mirrorRatio: 0.34 },
  };

  export function traceRay(
    w: number,
    h: number,
    mirrors: readonly CellKind[],
    startR: number,
    startC: number,
    startDir: number,
  ): SightObs[] {
    const obs: SightObs[] = [];
    let r = startR;
    let c = startC;
    let d = startDir;
    let reflected = false;
    let guard = 0;
    while (r >= 0 && r < h && c >= 0 && c < w && guard < w * h * 4 + 4) {
      guard++;
      const idx = r * w + c;
      const m = mirrors[idx]!;
      if (m === 1) {
        d = REFLECT_SLASH[d]!;
        reflected = true;
      } else if (m === 2) {
        d = REFLECT_BACK[d]!;
        reflected = true;
      } else {
        obs.push({ cell: idx, reflected });
      }
      r += DR[d]!;
      c += DC[d]!;
    }
    return obs;
  }

  function isVisible(monster: Monster, reflected: boolean): boolean {
    if (monster === 3) return true;
    if (monster === 1) return reflected;
    if (monster === 2) return !reflected;
    return false;
  }

  function buildAllRays(w: number, h: number, mirrors: readonly CellKind[]): SightObs[][] {
    const rays: SightObs[][] = [];
    for (let c = 0; c < w; c++) rays.push(traceRay(w, h, mirrors, 0, c, 2));         // top -> S
    for (let r = 0; r < h; r++) rays.push(traceRay(w, h, mirrors, r, w - 1, 3));     // right -> W
    for (let c = 0; c < w; c++) rays.push(traceRay(w, h, mirrors, h - 1, c, 0));     // bottom -> N
    for (let r = 0; r < h; r++) rays.push(traceRay(w, h, mirrors, r, 0, 1));         // left -> E
    return rays;
  }

  export function countSolutions(
    w: number,
    h: number,
    mirrors: readonly CellKind[],
    top: readonly number[],
    right: readonly number[],
    bottom: readonly number[],
    left: readonly number[],
    totals: readonly [number, number, number],
    limit = 2,
    nodeLimit = 30000,
  ): { count: number; sample: Monster[] | null; truncated: boolean } {
    const n = w * h;
    const rays = buildAllRays(w, h, mirrors);
    const targets = [...top, ...right, ...bottom, ...left];

    const slots: number[] = [];
    const slotRays: number[][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
      if (mirrors[i] === 0) slots.push(i);
    }
    for (let ri = 0; ri < rays.length; ri++) {
      const seenInRay = new Set<number>();
      for (const ob of rays[ri]!) {
        if (!seenInRay.has(ob.cell)) {
          seenInRay.add(ob.cell);
          slotRays[ob.cell]!.push(ri);
        }
      }
    }

    const state = new Uint8Array(n); // 0 unassigned, 1/2/3 monster
    const rem = [totals[0], totals[1], totals[2]];
    let solutions = 0;
    let sample: Monster[] | null = null;
    let nodes = 0;

    function rayFeasible(ri: number): boolean {
      const ray = rays[ri]!;
      const target = targets[ri]!;
      let minV = 0;
      let maxV = 0;
      for (let k = 0; k < ray.length; k++) {
        const ob = ray[k]!;
        const v = state[ob.cell] as Monster;
        if (v !== 0) {
          if (isVisible(v, ob.reflected)) {
            minV++;
            maxV++;
          }
        } else {
          // Can this cell be visible?
          const canVis = rem[2]! > 0 || (ob.reflected ? rem[0]! > 0 : rem[1]! > 0);
          const canHide = ob.reflected ? rem[1]! > 0 : rem[0]! > 0;
          if (canVis) maxV++;
          if (!canHide) minV++;
        }
      }
      return minV <= target && maxV >= target;
    }

    // Check all rays initially
    for (let ri = 0; ri < rays.length; ri++) {
      if (!rayFeasible(ri)) return { count: 0, sample: null, truncated: false };
    }

    function dfs(assignedCount: number): void {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      if (assignedCount === slots.length) {
        if (rem[0] === 0 && rem[1] === 0 && rem[2] === 0) {
          solutions++;
          if (!sample) sample = Array.from(state) as Monster[];
        }
        return;
      }

      // Pick unassigned slot with most constrained rays (MRV)
      let bestCell = -1;
      let bestScore = 1e9;
      for (let si = 0; si < slots.length; si++) {
        const idx = slots[si]!;
        if (state[idx] !== 0) continue;
        // Count how many monster types are locally feasible
        let validTypes = 0;
        for (let m = 1; m <= 3; m++) {
          if (rem[m - 1]! <= 0) continue;
          state[idx] = m;
          rem[m - 1]!--;
          let ok = true;
          const rList = slotRays[idx]!;
          for (let k = 0; k < rList.length; k++) {
            if (!rayFeasible(rList[k]!)) { ok = false; break; }
          }
          rem[m - 1]!++;
          state[idx] = 0;
          if (ok) validTypes++;
        }
        if (validTypes === 0) return;
        const score = validTypes * 100 - slotRays[idx]!.length;
        if (score < bestScore) {
          bestScore = score;
          bestCell = idx;
          if (validTypes === 1) break;
        }
      }

      if (bestCell < 0) return;

      for (let m = 1; m <= 3; m++) {
        if (solutions >= limit || nodes >= nodeLimit) return;
        if (rem[m - 1]! <= 0) continue;
        state[bestCell] = m;
        rem[m - 1]!--;
        let ok = true;
        const rList = slotRays[bestCell]!;
        for (let k = 0; k < rList.length; k++) {
          if (!rayFeasible(rList[k]!)) { ok = false; break; }
        }
        if (ok) dfs(assignedCount + 1);
        rem[m - 1]!++;
        state[bestCell] = 0;
      }
    }

    dfs(0);
    return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, seed?: string): UndeadPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`undead:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h } = cfg;
    const n = w * h;
    const targetMirrors = Math.max(3, Math.round(n * cfg.mirrorRatio));

    for (let attempt = 0; attempt < 400; attempt++) {
      const mirrors: CellKind[] = new Array(n).fill(0);
      const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
      for (let k = 0; k < targetMirrors; k++) {
        mirrors[order[k]!] = rng() < 0.5 ? 1 : 2;
      }

      const solution: Monster[] = new Array(n).fill(0);
      const totals: [number, number, number] = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        if (mirrors[i] !== 0) continue;
        const m = (1 + Math.floor(rng() * 3)) as Monster;
        solution[i] = m;
        totals[m - 1]!++;
      }
      if (totals[0] === 0 || totals[1] === 0 || totals[2] === 0) continue;

      const rays = buildAllRays(w, h, mirrors);
      const counts = rays.map(ray => {
        let vis = 0;
        for (const ob of ray) {
          if (isVisible(solution[ob.cell]!, ob.reflected)) vis++;
        }
        return vis;
      });

      const top = counts.slice(0, w);
      const right = counts.slice(w, w + h);
      const bottom = counts.slice(w + h, 2 * w + h);
      const left = counts.slice(2 * w + h, 2 * w + 2 * h);

      const res = countSolutions(w, h, mirrors, top, right, bottom, left, totals, 2, 20000);
      if (res.count === 1 && !res.truncated) {
        return { width: w, height: h, difficulty, seed: actualSeed, mirrors, top, right, bottom, left, totals, solution };
      }
    }

    // Deterministic unique fallback
    const mirrors: CellKind[] = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / w);
      const c = i % w;
      if ((r + c) % 3 === 1) mirrors[i] = (r % 2 === 0) ? 1 : 2;
    }
    const solution: Monster[] = new Array(n).fill(0);
    const totals: [number, number, number] = [0, 0, 0];
    let seq = 0;
    for (let i = 0; i < n; i++) {
      if (mirrors[i] !== 0) continue;
      const m = ((seq++ % 3) + 1) as Monster;
      solution[i] = m;
      totals[m - 1]!++;
    }
    const rays = buildAllRays(w, h, mirrors);
    const counts = rays.map(ray => ray.filter(ob => isVisible(solution[ob.cell]!, ob.reflected)).length);
    return {
      width: w,
      height: h,
      difficulty,
      seed: actualSeed,
      mirrors,
      top: counts.slice(0, w),
      right: counts.slice(w, w + h),
      bottom: counts.slice(w + h, 2 * w + h),
      left: counts.slice(2 * w + h, 2 * w + 2 * h),
      totals,
      solution,
    };
  }

  export function validate(puzzle: UndeadPuzzle, values: readonly Monster[]): ValidationResult {
    const { width: w, height: h, mirrors, top, right, bottom, left, totals } = puzzle;
    const n = w * h;
    let placedCount = 0;
    let totalSlots = 0;
    const counts: [number, number, number] = [0, 0, 0];

    for (let i = 0; i < n; i++) {
      if (mirrors[i] !== 0) continue;
      totalSlots++;
      const v = values[i]!;
      if (v >= 1 && v <= 3) {
        placedCount++;
        counts[v - 1]!++;
      }
    }

    const rays = buildAllRays(w, h, mirrors);
    const targets = [...top, ...right, ...bottom, ...left];

    const badTop: number[] = [];
    const badRight: number[] = [];
    const badBottom: number[] = [];
    const badLeft: number[] = [];
    const okTop: number[] = [];
    const okRight: number[] = [];
    const okBottom: number[] = [];
    const okLeft: number[] = [];

    let allRaysOk = true;
    for (let ri = 0; ri < rays.length; ri++) {
      const ray = rays[ri]!;
      const target = targets[ri]!;
      let seen = 0;
      let unknowns = 0;
      for (const ob of ray) {
        const v = values[ob.cell]!;
        if (v === 0) unknowns++;
        else if (isVisible(v, ob.reflected)) seen++;
      }
      const isBad = seen > target || (unknowns === 0 && seen !== target);
      const isOk = unknowns === 0 && seen === target;
      if (!isOk) allRaysOk = false;

      if (ri < w) {
        if (isBad) badTop.push(ri);
        else if (isOk) okTop.push(ri);
      } else if (ri < w + h) {
        const idx = ri - w;
        if (isBad) badRight.push(idx);
        else if (isOk) okRight.push(idx);
      } else if (ri < 2 * w + h) {
        const idx = ri - (w + h);
        if (isBad) badBottom.push(idx);
        else if (isOk) okBottom.push(idx);
      } else {
        const idx = ri - (2 * w + h);
        if (isBad) badLeft.push(idx);
        else if (isOk) okLeft.push(idx);
      }
    }

    const countsOver = (counts[0] > totals[0] ? 1 : 0)
      + (counts[1] > totals[1] ? 1 : 0)
      + (counts[2] > totals[2] ? 1 : 0);
    const countsExact = counts[0] === totals[0] && counts[1] === totals[1] && counts[2] === totals[2];
    const errorCount = badTop.length + badRight.length + badBottom.length + badLeft.length + countsOver;
    const solved = placedCount === totalSlots && countsExact && allRaysOk && errorCount === 0;

    return {
      solved,
      errorCount,
      placedCount,
      totalSlots,
      counts,
      badTop,
      badRight,
      badBottom,
      badLeft,
      okTop,
      okRight,
      okBottom,
      okLeft,
    };
  }

  function sumRule(cells: number[], weights: number[][], target: number, label: string): NumberHints.Rule {
    return {
      cells, label,
      supports(masks) {
        const terms = cells.map((i, k) => NumberHints.digits(masks[i]!).map(d => weights[k]![d - 1]!));
        const mins = terms.map(row => Math.min(...row));
        const maxes = terms.map(row => Math.max(...row));
        const min = mins.reduce((a, b) => a + b, 0);
        const max = maxes.reduce((a, b) => a + b, 0);
        const allowed = weights.map((row, k) => row.reduce((mask, contribution, j) =>
          min - mins[k]! + contribution <= target && target <= max - maxes[k]! + contribution
            ? mask | NumberHints.bit(j + 1) : mask, 0));
        return {
          allowed,
          detail(k) {
            const lo = Math.max(0, target - (max - maxes[k]!));
            const hi = Math.min(target - (min - mins[k]!), Math.max(...weights[k]!));
            return `G/V/Z = ${weights[k]!.join('/')} · ` + hintText('需', '需', 'need ', '必要 ') +
              (lo === hi ? String(lo) : `${lo}–${hi}`);
          },
        };
      },
    };
  }

  export function getHint(puzzle: UndeadPuzzle, values: readonly Monster[]): HintMove | null {
    const { width: w, height: h, mirrors, top, right, bottom, left, totals } = puzzle;
    const symbol = (d: number): string => ['', 'G', 'V', 'Z'][d]!;
    const targets = [...top, ...right, ...bottom, ...left];
    const labels = [top, right, bottom, left].flatMap((edge, side) =>
      edge.map((_, k) => (side % 2 ? 'R' : 'C') + (k + 1) + '↓←↑→'[side]));
    const rules = buildAllRays(w, h, mirrors).map((ray, k) => {
      // A reflected path can revisit a cell. Count all visits with the same
      // monster, never as independent choices.
      const cells = [...new Set(ray.map(ob => ob.cell))];
      const weights = cells.map(i => [1, 2, 3].map(d =>
        ray.filter(ob => ob.cell === i && isVisible(d as Monster, ob.reflected)).length));
      return sumRule(cells, weights, targets[k]!, `${labels[k]} = ${targets[k]}`);
    });
    const slots = mirrors.flatMap((mirror, i) => mirror ? [] : [i]);
    totals.forEach((target, k) => {
      const weights = slots.map(() => [0, 1, 2].map(j => j === k ? 1 : 0));
      rules.push(sumRule(slots, weights, target, `Σ ${symbol(k + 1)} = ${target}`));
    });
    const principle = hintText(
      '直视可见 V、Z，反射后可见 G、Z。扣除沿途其他格的可见数。',
      '直視可見 V、Z，反射後可見 G、Z。扣除沿途其他格的可見數。',
      'Direct views count V and Z. Reflections count G and Z. Subtract the contributions of other cells.',
      '直視では V と Z、反射後は G と Z を数え、ほかのマスの分を引きます。');
    const move = NumberHints.explain(w, 3, values, rules, principle, [], symbol);
    return move && { index: move.index, value: move.value as Monster, reason: move.reason, kind: move.kind };
  }
}
