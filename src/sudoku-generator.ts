type Variant = 'sudoku' | 'jigsaw';
type Entry = readonly [clues: string, singles: number, hidden: number, trials: number, regions?: string];

function difficultyOf(entry: Entry): Level {
  return entry[3] ? 2 : entry[2] ? 1 : 0;
}

function sudokuHash(seed: string) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(seed)) hash = Math.imul(hash ^ byte, 16777619);
  return hash >>> 0;
}

function seedLevel(hash: number): Level {
  return (hash % 3) as Level;
}

// Count placements in reading order. With uniqueness already proved, a trial
// can take the known answer without proving the rejected branches again.
function rateSudoku(rules: typeof Sudoku, clues: Grid, solution: Digit[]) {
  const grid = clues.slice();
  let singles = 0, hidden = 0, trials = 0;
  while (grid.includes(0)) {
    const masks = grid.map((_, i) => rules.candidateMask(grid, i));
    let i = masks.findIndex(mask => rules.bits[mask]!.length === 1);
    if (i >= 0) singles++;
    else {
      const unique = rules.units.map(unit => {
        let seen = 0, repeated = 0;
        for (const j of unit) {
          repeated |= seen & masks[j]!;
          seen |= masks[j]!;
        }
        return seen & ~repeated;
      });
      i = masks.findIndex((mask, j) => mask & (unique[rules.row(j)]! |
        unique[9 + rules.col(j)]! | unique[18 + rules.box(j)]!));
      if (i >= 0) hidden++;
      else {
        trials++;
        for (const j of positions) {
          if (masks[j] && (i < 0 || rules.bits[masks[j]!]!.length < rules.bits[masks[i]!]!.length)) i = j;
        }
      }
    }
    grid[i] = solution[i]!;
  }
  return [singles, hidden, trials] as const;
}

function seededEntry(seed: string, variant: Variant): Entry {
  let state = sudokuHash(seed);
  const level = seedLevel(state);
  // Mulberry32 drives every choice, including search order and region swaps.
  function rng() {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }

  for (let layout = 0; layout < 1024; layout++) {
    const regions = variant === 'jigsaw' ? randomRegions(rng) : undefined;
    if (variant === 'jigsaw' && !regions) continue;
    const rules = regions ? createSudoku(regions) : Sudoku;
    try {
      const solution = rules.search(Array<Cell>(81).fill(0), 1, rng, 2000).solution;
      if (!solution || (regions && Sudoku.search(solution, 1).count)) continue;
      for (let attempt = 0; attempt < 6; attempt++) {
        const clues: Cell[] = solution.slice();
        const target = [39, 30, 24][level]! + Math.floor(rng() * 3);
        let left = 81;
        for (const i of rules.shuffle(positions.slice(), rng)) {
          clues[i] = 0;
          if (rules.search(clues, 2, false, 4000).count !== 1) clues[i] = solution[i]!;
          else if (--left <= target) break;
        }
        if (regions && Sudoku.search(clues, 1, false, 2000).count) continue;
        const counts = rateSudoku(rules, clues, solution);
        const entry: Entry = regions ? [clues.join(''), ...counts, regions] : [clues.join(''), ...counts];
        if (difficultyOf(entry) === level) return entry;
      }
    } catch (error) {
      // Skip expensive layouts deterministically, independent of device speed.
      if (!(error instanceof RangeError && error.message === 'Search budget exceeded')) throw error;
    }
  }
  throw new Error('Sudoku generation budget exceeded');
}
