namespace Mines {
  export const side = 10, total = 16;
  export const cells = Array.from({ length: side * side }, (_, i) => i);
  const around = cells.map(i => cells.filter(j => i !== j &&
    Math.abs(i % side - j % side) <= 1 &&
    Math.abs(Math.floor(i / side) - Math.floor(j / side)) <= 1));
  export type Mode = 'normal' | 'expert';
  type Clue = { area: number[]; count: number };
  const count = (layout: Set<number>, i: number) =>
    around[i]!.filter(j => layout.has(j)).length;

  // Flags are guesses. Only revealed numbers and the mine total are evidence.
  function constraints(layout: Set<number>, open: Set<number>) {
    const clues: Clue[] = [];
    for (const i of open) {
      const area = around[i]!.filter(j => !open.has(j));
      if (area.length) clues.push({ area, count: count(layout, i) });
    }
    clues.push({ area: cells.filter(i => !open.has(i)), count: total });
    return clues;
  }

  // -1 unknown, 0 safe, 1 mine. Return a frontier cell to branch on, or
  // -1 if only the global total remains. null means a contradiction.
  function propagate(clues: Clue[], state: Int8Array): number | null {
    for (;;) {
      let changed = false, branch = -1, smallest = Infinity;
      for (const clue of clues) {
        let left = clue.count, unknown = 0, last = -1;
        for (const i of clue.area) {
          if (state[i] === -1) { unknown++; last = i; }
          else left -= state[i]!;
        }
        if (left < 0 || left > unknown) return null;
        if (!unknown) continue;
        if (left === 0 || left === unknown) {
          for (const i of clue.area) if (state[i] === -1) state[i] = left ? 1 : 0;
          changed = true;
        } else if (clue !== clues.at(-1) && unknown < smallest) {
          smallest = unknown;
          branch = last;
        }
      }
      if (!changed) return branch;
    }
  }

  // Try to refute safety. A witness doubles as the final layout on a guess.
  // Prefer the original placement, but explore both values before proving safe.
  export function withMine(layout: Set<number>, open: Set<number>, target: number) {
    if (open.has(target)) return null;
    if (layout.has(target)) return layout;
    const clues = constraints(layout, open);
    function search(state: Int8Array): Set<number> | null {
      const i = propagate(clues, state);
      if (i === null) return null;
      if (i === -1) {
        const result = new Set(cells.filter(j => state[j] === 1));
        // Unconstrained cells are interchangeable. Fill them without branching.
        for (const pool of [layout, cells]) {
          for (const j of pool) if (state[j] === -1 && result.size < total) result.add(j);
        }
        return result;
      }
      const first = Number(layout.has(i));
      const copy = state.slice();
      copy[i] = first;
      const result = search(copy);
      if (result) return result;
      state[i] = 1 - first;
      return search(state);
    }
    const state = new Int8Array(cells.length).fill(-1);
    for (const j of open) state[j] = 0;
    state[target] = 1;
    return search(state);
  }

  function expand(layout: Set<number>, open: Set<number>, queue: number[], flags?: Set<number>) {
    for (const i of queue) {
      if (open.has(i) || flags?.has(i)) continue;
      open.add(i);
      if (count(layout, i) === 0) queue.push(...around[i]!);
    }
  }

  export function forcedSafe(layout: Set<number>, open: Set<number>) {
    const state = new Int8Array(cells.length).fill(-1);
    propagate(constraints(layout, open), state);
    return cells.filter(i => state[i] === 0);
  }

  // Only accept boards that can be finished by repeated local deductions.
  // Expert play also accepts longer proofs, in any order the player finds.
  function solvable(layout: Set<number>, first: number) {
    const open = new Set<number>();
    expand(layout, open, [first]);
    if (open.size === cells.length - total) return false;
    while (open.size < cells.length - total) {
      const safe = forcedSafe(layout, open);
      if (!safe.length) return false;
      expand(layout, open, safe);
    }
    return true;
  }

  export function generate(first: number, random = Math.random) {
    const pool = cells.filter(i => i !== first && !around[first]!.includes(i));
    for (let attempt = 0; attempt < 64; attempt++) {
      for (let i = 0; i < total; i++) {
        const j = i + Math.floor(random() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j]!, pool[i]!];
      }
      const layout = new Set(pool.slice(0, total));
      if (solvable(layout, first)) return layout;
    }
    // Bounded fallback. The entire upper-left quadrant belongs to the same
    // zero region on this verified board. Reflect it to cover the first click.
    const reserve = [8, 9, 17, 18, 37, 57, 61, 65, 78, 81, 85, 87, 89, 90, 91, 97];
    return new Set(reserve.map(i => {
      const x = i % side, y = Math.floor(i / side);
      return (first % side < 5 ? x : 9 - x) + side * (first < 50 ? y : 9 - y);
    }));
  }

  export class Game {
    readonly open = new Set<number>();
    readonly flags = new Set<number>();
    layout = new Set<number>();
    hit = -1;
    guessed = false;
    constructor(readonly mode: Mode) {}
    toJSON() {
      return { mode: this.mode, open: [...this.open], flags: [...this.flags], layout: [...this.layout] };
    }

    static restore(data: unknown) {
      if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert')) return;
      const valid = (a: unknown): a is number[] => Array.isArray(a) && a.length <= cells.length &&
        a.every(i => cells.includes(i)) && new Set(a).size === a.length;
      if (!valid(data.open) || !valid(data.flags) || !valid(data.layout)) return;
      const game = new Game(data.mode);
      game.layout = new Set(data.layout);
      if (data.flags.length > total || data.open.some(i => game.layout.has(i))) return;
      for (const i of data.open) game.open.add(i);
      for (const i of data.flags) {
        if (game.open.has(i)) return;
        game.flags.add(i);
      }
      const first = data.open[0];
      if (first === undefined) return game.layout.size ? undefined : game;
      if (game.layout.size !== total || game.won || game.clue(first) || !solvable(game.layout, first)) return;
      return game;
    }
    get won() { return this.open.size === cells.length - total; }
    get over() { return this.hit >= 0 || this.won; }
    clue(i: number) { return count(this.layout, i); }

    flag(i: number) {
      if (this.over || this.open.has(i)) return;
      if (!this.flags.delete(i) && this.flags.size < total) this.flags.add(i);
    }

    reveal(i: number) {
      if (this.over || this.flags.has(i)) return;
      let targets = [i];
      if (this.open.has(i)) {
        if (count(this.flags, i) !== this.clue(i)) return;
        targets = around[i]!.filter(j => !this.open.has(j) && !this.flags.has(j));
      }
      if (!this.layout.size) {
        this.layout = generate(i);
      } else {
        // A chord is one move. Test every target against the pre-move clues.
        for (const j of targets) {
          const losing = this.mode === 'expert' ? withMine(this.layout, this.open, j)
            : this.layout.has(j) ? this.layout : null;
          if (losing) {
            this.guessed = !this.layout.has(j);
            this.layout = losing;
            this.hit = j;
            return;
          }
        }
      }
      expand(this.layout, this.open, targets, this.flags);
      if (this.won) for (const j of this.layout) this.flags.add(j);
    }
  }
}
