type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type Cell = Digit | 0;
type Level = 0 | 1 | 2;
type Grid = readonly Cell[];
interface Puzzle { readonly solution: Digit[]; readonly clues: Cell[] }
type Hint = { i: number; n: Digit } & (
  | { type: 'error' | 'single' }
  | { type: 'row' | 'col' | 'box'; group: number }
  | { type: 'trial'; rejected: Digit[] }
);
interface Skyscraper {
  type: 'skyscraper';
  n: Digit;
  axis: 'row' | 'col';
  bases: [number, number];
  roofs: [number, number];
  targets: number[];
}

function adjacentCells(i: number): number[] {
  const neighbors: number[] = [];
  if (i >= 9) neighbors.push(i - 9);
  if (i < 72) neighbors.push(i + 9);
  if (i % 9) neighbors.push(i - 1);
  if (i % 9 !== 8) neighbors.push(i + 1);
  return neighbors;
}

function connectedRegion(cells: readonly number[]): boolean {
  if (cells.length !== 9) return false;
  const pending = new Set(cells);
  const stack = [cells[0]!];
  while (stack.length) {
    const i = stack.pop()!;
    if (pending.delete(i)) stack.push(...adjacentCells(i));
  }
  return pending.size === 0;
}

// Each digit in a region map is the zero-based region of one row-major cell.
function createSudoku(regions?: string) {
  const indices = Array.from({ length: 81 }, (_, i) => i);
  const digits: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const row = (i: number) => Math.floor(i / 9);
  const col = (i: number) => i % 9;
  if (regions !== undefined && !/^[0-8]{81}$/.test(regions)) throw new Error('Invalid region map');
  const box = regions === undefined
    ? (i: number) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3)
    : (i: number) => Number(regions[i]);
  const units = [row, col, box].flatMap(fn =>
    digits.map(n => indices.filter(i => fn(i) === n - 1)));
  if (!units.slice(18).every(connectedRegion)) throw new Error('Expected nine connected regions of nine cells');
  const groups = indices.map(i => [row(i), 9 + col(i), 18 + box(i)] as const);
  const peers = indices.map(i =>
    [...new Set(groups[i]!.flatMap(g => units[g]!))].filter(j => i !== j));
  const bits = Array.from({ length: 1024 }, (_, mask) =>
    digits.filter(n => mask & (1 << n)));

  function shuffle<T>(list: T[], rng = Math.random) {
    for (let i = list.length - 1; i > 0; --i) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  }

  // Stop at two solutions for uniqueness checks, or one for generation/proofs.
  function search(values: Grid, limit = 2, random: boolean | (() => number) = false, maxVisits = Infinity) {
    const grid = values.slice(), used = Array<number>(27).fill(0);
    let count = 0, solution: Digit[] | undefined;
    for (const i of indices) {
      if (!grid[i]) continue;
      const bit = 1 << grid[i]!;
      for (const g of groups[i]!) {
        if (used[g]! & bit) return { count: 0, solution: undefined };
        used[g]! |= bit;
      }
    }
    function visit() {
      if (--maxVisits < 0) throw new RangeError('Search budget exceeded');
      let index = -1, options: Digit[] | undefined;
      for (const i of indices) {
        if (grid[i]) continue;
        const [r, c, b] = groups[i]!;
        const choices = bits[1022 & ~(used[r]! | used[c]! | used[b]!)]!;
        if (!choices.length) return;
        if (!options || choices.length < options.length) {
          index = i;
          options = choices;
          if (choices.length === 1) break;
        }
      }
      if (!options) {
        if (count === 0) solution = grid.filter((n): n is Digit => n !== 0);
        count++;
        return;
      }
      const [r, c, b] = groups[index]!;
      for (const n of random ? shuffle(options.slice(), random === true ? Math.random : random) : options) {
        const bit = 1 << n;
        grid[index] = n;
        used[r]! |= bit;
        used[c]! |= bit;
        used[b]! |= bit;
        visit();
        grid[index] = 0;
        used[r]! ^= bit;
        used[c]! ^= bit;
        used[b]! ^= bit;
        if (count >= limit) return;
      }
    }
    visit();
    return { count, solution };
  }

  function candidateMask(grid: Grid, i: number): number {
    if (grid[i]) return 0;
    let mask = 1022;
    for (const j of peers[i]!) mask &= ~(1 << grid[j]!);
    return mask;
  }

  function candidates(grid: Grid, i: number) {
    return bits[candidateMask(grid, i)]!;
  }

  // Two parallel strong links share a baseline. Since at most one base can
  // be true, a cell seeing both roofs cannot contain their digit.
  function skyscraper(possible: readonly Digit[][]): Skyscraper | null {
    for (const n of digits) {
      const allows = (i: number) => possible[i]!.includes(n);
      for (const axis of ['row', 'col'] as const) {
        const cross = axis === 'row' ? col : row;
        const offset = axis === 'row' ? 0 : 9;
        const pairs = units.slice(offset, offset + 9)
          .map(unit => unit.filter(allows)).filter(pair => pair.length === 2);
        for (const [index, first] of pairs.entries()) {
          for (const second of pairs.slice(index + 1)) {
            const a = first.find(i => second.some(j => cross(j) === cross(i)));
            if (a === undefined) continue;
            const b = second.find(j => cross(j) === cross(a))!;
            const x = first.find(i => i !== a)!;
            const y = second.find(i => i !== b)!;
            if (cross(x) === cross(y)) continue; // A rectangle, not a skyscraper.
            const targets = peers[x]!.filter(i =>
              i !== a && i !== b && allows(i) && peers[y]!.includes(i));
            if (targets.length) return { type: 'skyscraper', n, axis, bases: [a,b], roofs: [x,y], targets };
          }
        }
      }
    }
    return null;
  }

  function placements(grid: Grid, solution: readonly Digit[], selected: number, possible: readonly Digit[][]): Hint[] {
    const order = [selected, ...indices.filter(i => i !== selected)];
    const error = order.find(i => grid[i] && grid[i] !== solution[i]);
    if (error !== undefined) return [{ i: error, n: grid[error] as Digit, type: 'error' }];
    const found = new Map<Hint['type'],Hint>();
    for (const i of order) {
      if (possible[i]!.length === 1) {
        found.set('single', { i, n: possible[i]![0]!, type: 'single' });
        break;
      }
    }
    for (const i of order) {
      for (const n of possible[i]!) {
        for (const g of groups[i]!) {
          const type = g < 9 ? 'row' : g < 18 ? 'col' : 'box';
          if (!found.has(type) && units[g]!.every(j => j === i || !possible[j]!.includes(n))) {
            found.set(type, { i, n, type, group: g % 9 + 1 });
          }
        }
      }
    }
    return [...found.values()];
  }

  function trialHint(grid: Grid, solution: readonly Digit[], selected: number, possible: readonly Digit[][]): Hint | null {
    const empty = [selected, ...indices.filter(i => i !== selected)].filter(i => !grid[i]);
    if (!empty.length) return null;
    // When singles run out, prove which candidate can lead to a full grid.
    const i = empty.sort((a, b) => possible[a]!.length - possible[b]!.length)[0]!;
    const rejected = possible[i]!.filter(n => {
      const trial = grid.slice();
      trial[i] = n;
      return !search(trial, 1).count;
    });
    return { i, type: 'trial', n: solution[i]!, rejected };
  }

  // Preserve the placement-only model used for the original bank ratings.
  function hint(grid: Grid, solution: readonly Digit[], selected: number): Hint | null {
    const possible = indices.map(i => candidates(grid,i));
    return placements(grid,solution,selected,possible)[0] ?? trialHint(grid,solution,selected,possible);
  }

  return { shuffle, search, hint, placements, trialHint, units, skyscraper, candidates, candidateMask, peers, row, col, box, digits, bits };
}

const Sudoku = createSudoku();
