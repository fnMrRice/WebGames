// Zebra (Logic Grid) Puzzle: multi-category house assignment puzzle with exact unique-solution solver.

namespace Zebra {
  export type Difficulty = PuzzleCore.Difficulty;

  // 0 = blank, 1 = yes (✓), 2 = no (✗)
  export type GridMark = 0 | 1 | 2;

  export type ClueKind =
    | 'at_house'
    | 'not_at_house'
    | 'same_house'
    | 'diff_house'
    | 'left_of'
    | 'somewhere_left'
    | 'next_to'
    | 'at_edge';

  export interface ZebraClue {
    readonly kind: ClueKind;
    readonly c1: number;
    readonly v1: number;
    readonly c2: number;
    readonly v2: number;
    readonly house: number; // 0..houses-1
  }

  export interface ZebraPuzzle {
    readonly houses: number; // 3 or 4
    readonly categories: number; // 3 or 4
    readonly difficulty: Difficulty;
    readonly seed: string;
    // solution[cat][house] = item (0..houses-1)
    readonly solution: readonly (readonly number[])[];
    readonly clues: readonly ZebraClue[];
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly matchedCount: number;
    readonly totalSlots: number;
    readonly conflictCount: number;
    readonly badClues: readonly number[];
  }

  const CONFIG: Record<Difficulty, { houses: number; categories: number }> = {
    easy: { houses: 3, categories: 3 },
    medium: { houses: 4, categories: 3 },
    hard: { houses: 4, categories: 4 },
  };

  function allPermutations(n: number): number[][] {
    const out: number[][] = [];
    const cur = Array.from({ length: n }, (_, i) => i);
    function gen(k: number) {
      if (k === n) { out.push(cur.slice()); return; }
      for (let i = k; i < n; i++) {
        [cur[k], cur[i]] = [cur[i]!, cur[k]!];
        gen(k + 1);
        [cur[k], cur[i]] = [cur[i]!, cur[k]!];
      }
    }
    gen(0);
    return out;
  }

  const PERMS3 = allPermutations(3);
  const PERMS4 = allPermutations(4);

  // pos[cat][item] = house index (0..houses-1)
  function evalCluePos(houses: number, clue: ZebraClue, pos: readonly (readonly number[])[]): boolean {
    const h1 = pos[clue.c1]![clue.v1]!;
    switch (clue.kind) {
      case 'at_house': return h1 === clue.house;
      case 'not_at_house': return h1 !== clue.house;
      case 'at_edge': return h1 === 0 || h1 === houses - 1;
      case 'same_house': return h1 === pos[clue.c2]![clue.v2]!;
      case 'diff_house': return h1 !== pos[clue.c2]![clue.v2]!;
      case 'left_of': return h1 + 1 === pos[clue.c2]![clue.v2]!;
      case 'somewhere_left': return h1 < pos[clue.c2]![clue.v2]!;
      case 'next_to': return Math.abs(h1 - pos[clue.c2]![clue.v2]!) === 1;
    }
  }

  function solutionToPos(houses: number, cats: number, sol: readonly (readonly number[])[]): number[][] {
    const pos: number[][] = Array.from({ length: cats }, () => new Array<number>(houses).fill(0));
    for (let c = 0; c < cats; c++) {
      for (let h = 0; h < houses; h++) {
        pos[c]![sol[c]![h]!] = h;
      }
    }
    return pos;
  }

  // Exact backtracking over category permutations (each category has 6 or 24 perms)
  export function countSolutions(
    houses: number,
    categories: number,
    clues: readonly ZebraClue[],
    limit = 2,
  ): number {
    const perms = houses === 3 ? PERMS3 : PERMS4;
    // Group clues by the maximum category index they reference so we prune early!
    const cluesByMaxCat: ZebraClue[][] = Array.from({ length: categories }, () => []);
    for (const cl of clues) {
      const isUnary = cl.kind === 'at_house' || cl.kind === 'not_at_house' || cl.kind === 'at_edge';
      const maxC = isUnary ? cl.c1 : Math.max(cl.c1, cl.c2);
      cluesByMaxCat[maxC]!.push(cl);
    }

    const pos: number[][] = Array.from({ length: categories }, () => new Array<number>(houses).fill(0));
    let count = 0;

    function bt(cat: number) {
      if (count >= limit) return;
      if (cat === categories) {
        count++;
        return;
      }
      const checkList = cluesByMaxCat[cat]!;
      for (let pi = 0; pi < perms.length; pi++) {
        const perm = perms[pi]!;
        // perm[item] = house
        pos[cat] = perm;
        let ok = true;
        for (let ci = 0; ci < checkList.length; ci++) {
          if (!evalCluePos(houses, checkList[ci]!, pos)) {
            ok = false;
            break;
          }
        }
        if (ok) bt(cat + 1);
        if (count >= limit) return;
      }
    }

    bt(0);
    return count;
  }

  function buildCluePool(houses: number, cats: number, pos: readonly (readonly number[])[]): ZebraClue[] {
    const pool: ZebraClue[] = [];
    for (let c = 0; c < cats; c++) {
      for (let v = 0; v < houses; v++) {
        const h = pos[c]![v]!;
        pool.push({ kind: 'at_house', c1: c, v1: v, c2: 0, v2: 0, house: h });
        for (let oh = 0; oh < houses; oh++) {
          if (oh !== h) pool.push({ kind: 'not_at_house', c1: c, v1: v, c2: 0, v2: 0, house: oh });
        }
        if (h === 0 || h === houses - 1) {
          pool.push({ kind: 'at_edge', c1: c, v1: v, c2: 0, v2: 0, house: 0 });
        }
      }
    }

    for (let c1 = 0; c1 < cats; c1++) {
      for (let v1 = 0; v1 < houses; v1++) {
        const h1 = pos[c1]![v1]!;
        for (let c2 = c1; c2 < cats; c2++) {
          const startV2 = c2 === c1 ? v1 + 1 : 0;
          for (let v2 = startV2; v2 < houses; v2++) {
            const h2 = pos[c2]![v2]!;
            if (c1 !== c2) {
              if (h1 === h2) pool.push({ kind: 'same_house', c1, v1, c2, v2, house: 0 });
              else pool.push({ kind: 'diff_house', c1, v1, c2, v2, house: 0 });
            }
            if (h1 + 1 === h2) pool.push({ kind: 'left_of', c1, v1, c2, v2, house: 0 });
            if (h2 + 1 === h1) pool.push({ kind: 'left_of', c1: c2, v1: v2, c2: c1, v2: v1, house: 0 });
            if (Math.abs(h1 - h2) === 1) pool.push({ kind: 'next_to', c1, v1, c2, v2, house: 0 });
            if (h1 < h2) pool.push({ kind: 'somewhere_left', c1, v1, c2, v2, house: 0 });
            if (h2 < h1) pool.push({ kind: 'somewhere_left', c1: c2, v1: v2, c2: c1, v2: v1, house: 0 });
          }
        }
      }
    }
    return pool;
  }

  export function generate(difficulty: Difficulty, seed?: string): ZebraPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`zebra:${difficulty}:${actualSeed}`);
    const { houses, categories } = CONFIG[difficulty];

    const solution: number[][] = [];
    for (let c = 0; c < categories; c++) {
      solution.push(PuzzleCore.shuffle(Array.from({ length: houses }, (_, i) => i), rng));
    }
    const pos = solutionToPos(houses, categories, solution);
    const pool = buildCluePool(houses, categories, pos);

    // Order pool: prefer relational clues first, direct at_house last
    const relational = PuzzleCore.shuffle(
      pool.filter(cl => cl.kind === 'same_house' || cl.kind === 'left_of' || cl.kind === 'next_to' || cl.kind === 'somewhere_left'),
      rng,
    );
    const secondary = PuzzleCore.shuffle(
      pool.filter(cl => cl.kind === 'at_edge' || cl.kind === 'not_at_house' || cl.kind === 'diff_house'),
      rng,
    );
    const direct = PuzzleCore.shuffle(pool.filter(cl => cl.kind === 'at_house'), rng);
    const ordered = [...relational, ...secondary, ...direct];

    const CAP = 2000;
    const chosen: ZebraClue[] = [];
    let curCount = countSolutions(houses, categories, chosen, CAP);

    // Greedily add clues until unique; while above CAP, add informative relational clues to drop below CAP
    for (const cl of ordered) {
      if (curCount === 1) break;
      chosen.push(cl);
      const nextCount = countSolutions(houses, categories, chosen, CAP);
      if (nextCount < curCount || (curCount === CAP && chosen.length < houses * categories + 2)) {
        curCount = nextCount;
      } else {
        chosen.pop();
      }
    }

    // Prune any now-redundant clues in reverse order
    for (let i = chosen.length - 1; i >= 0; i--) {
      const removed = chosen.splice(i, 1)[0]!;
      if (countSolutions(houses, categories, chosen, 2) !== 1) {
        chosen.splice(i, 0, removed);
      }
    }

    return { houses, categories, difficulty, seed: actualSeed, solution, clues: chosen };
  }

  // grid[cat][house * houses + item] = GridMark
  export function validate(puzzle: ZebraPuzzle, grid: readonly (readonly GridMark[])[]): ValidationResult {
    const { houses, categories, clues } = puzzle;
    let matchedCount = 0;
    let conflictCount = 0;

    // Extract unique ✓ assignments per category
    const pos: number[][] = Array.from({ length: categories }, () => new Array<number>(houses).fill(-1));
    for (let c = 0; c < categories; c++) {
      const g = grid[c]!;
      for (let h = 0; h < houses; h++) {
        let yesItem = -1;
        let yesCnt = 0;
        for (let v = 0; v < houses; v++) {
          if (g[h * houses + v] === 1) { yesItem = v; yesCnt++; }
        }
        if (yesCnt > 1) conflictCount++;
        else if (yesCnt === 1) {
          matchedCount++;
          if (pos[c]![yesItem]! !== -1) conflictCount++;
          else pos[c]![yesItem] = h;
        }
      }
    }

    // Check clues whose referenced items are assigned
    const badClues: number[] = [];
    for (let i = 0; i < clues.length; i++) {
      const cl = clues[i]!;
      const h1 = pos[cl.c1]![cl.v1]!;
      if (h1 < 0) continue;
      const isUnary = cl.kind === 'at_house' || cl.kind === 'not_at_house' || cl.kind === 'at_edge';
      if (!isUnary && pos[cl.c2]![cl.v2]! < 0) continue;
      if (!evalCluePos(houses, cl, pos)) {
        badClues.push(i);
        conflictCount++;
      }
    }

    const totalSlots = houses * categories;
    const solved = matchedCount === totalSlots && conflictCount === 0 && badClues.length === 0;
    return { solved, matchedCount, totalSlots, conflictCount, badClues };
  }

  export function getHint(
    puzzle: ZebraPuzzle,
    grid: readonly (readonly GridMark[])[],
  ): { cat: number; house: number; item: number } | null {
    // Fix a wrong ✓ first
    for (let c = 0; c < puzzle.categories; c++) {
      for (let h = 0; h < puzzle.houses; h++) {
        const truth = puzzle.solution[c]![h]!;
        for (let v = 0; v < puzzle.houses; v++) {
          if (grid[c]![h * puzzle.houses + v] === 1 && v !== truth) {
            return { cat: c, house: h, item: truth };
          }
        }
      }
    }
    // Suggest an unassigned slot
    for (let c = 0; c < puzzle.categories; c++) {
      for (let h = 0; h < puzzle.houses; h++) {
        const truth = puzzle.solution[c]![h]!;
        if (grid[c]![h * puzzle.houses + truth] !== 1) {
          return { cat: c, house: h, item: truth };
        }
      }
    }
    return null;
  }

  export function itemName(cat: number, item: number, tx: ZebraMessages): string {
    const lists = [tx.items0, tx.items1, tx.items2, tx.items3];
    return lists[cat]!.split(',')[item]!;
  }

  export function catName(cat: number, tx: ZebraMessages): string {
    const names = [tx.cat0, tx.cat1, tx.cat2, tx.cat3];
    return names[cat]!;
  }

  export function formatClue(houses: number, clue: ZebraClue, tx: ZebraMessages): string {
    const a = itemName(clue.c1, clue.v1, tx);
    const b = itemName(clue.c2, clue.v2, tx);
    const map: Record<ClueKind, string> = {
      at_house: tx.clueAtHouse,
      not_at_house: tx.clueNotAtHouse,
      same_house: tx.clueSameHouse,
      diff_house: tx.clueDiffHouse,
      left_of: tx.clueLeftOf,
      somewhere_left: tx.clueSomewhereLeft,
      next_to: tx.clueNextTo,
      at_edge: tx.clueAtEdge,
    };
    return map[clue.kind]
      .replace('{a}', a)
      .replace('{b}', b)
      .replace('{h}', String(clue.house + 1))
      .replace('{n}', String(houses));
  }
}
