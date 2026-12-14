namespace Mines {
  export const sizes = [10, 16, 20, 24, 32] as const;
  export const levels = ['easy', 'medium', 'hard'] as const;
  export type Size = typeof sizes[number];
  export type Difficulty = typeof levels[number];
  export type Mode = 'normal' | 'expert';
  export const density = { easy: .12, medium: .16, hard: .20 };
  export const mineCount = (side: Size, level: Difficulty) => Math.round(side * side * density[level]);
  type Clue = { area: number[]; count: number };

  function createBoard(side: Size, level: Difficulty) {
    const total = mineCount(side, level);
    const cells = Array.from({ length: side * side }, (_, i) => i);
    const around = cells.map(i => {
      const neighbors: number[] = [];
      const x = i % side, y = Math.floor(i / side);
      for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
        for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
          if (r * side + c !== i) neighbors.push(r * side + c);
        }
      }
      return neighbors;
    });
    function count(layout: Set<number>, i: number) {
      let n = 0;
      for (const j of around[i]!) if (layout.has(j)) n++;
      return n;
    }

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
    function propagate(clues: Clue[], state: Int8Array, layout: Set<number>): number | null {
      for (;;) {
        let changed = false, branch = -1, smallest = Infinity;
        for (const clue of clues) {
          let left = clue.count, unknown = 0, last = -1, original = 0;
          for (const i of clue.area) {
            if (state[i] === -1) { unknown++; last = i; if (layout.has(i)) original++; }
            else left -= state[i]!;
          }
          if (left < 0 || left > unknown) return null;
          if (!unknown) continue;
          if (left === 0 || left === unknown) {
            for (const i of clue.area) if (state[i] === -1) state[i] = left ? 1 : 0;
            changed = true;
          } else if (clue !== clues.at(-1)) {
            // Resolve conflicts near the target before branching on distant regions.
            const priority = unknown + (original === left ? 8 : 0);
            if (priority < smallest) { smallest = priority; branch = last; }
          }
        }
        if (!changed) return branch;
      }
    }

    // Try to refute safety. A witness doubles as the final layout on a guess.
    // Prefer the original placement, but explore both values before proving safe.
    function withMine(layout: Set<number>, open: Set<number>, target: number) {
      if (open.has(target)) return null;
      if (layout.has(target)) return layout;
      // A swap outside all visible clues needs no search.
      if (around[target]!.every(i => !open.has(i))) {
        for (const i of layout) if (around[i]!.every(j => !open.has(j))) {
          const result = new Set(layout);
          result.delete(i);
          result.add(target);
          return result;
        }
      }
      const clues = constraints(layout, open);
      function search(state: Int8Array): Set<number> | null {
        const i = propagate(clues, state, layout);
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

    // Each opening is one click. A number outside every opening needs its own click.
    function benchmark(layout: Set<number>) {
      const reached = new Set<number>();
      let openings = 0;
      for (const i of cells) {
        if (layout.has(i) || reached.has(i) || count(layout, i)) continue;
        expand(layout, reached, [i]);
        openings++;
      }
      return openings + cells.length - layout.size - reached.size;
    }

    // Replay only deductions. Revisit a clue when a neighbor becomes known,
    // instead of scanning the whole board again for every wave of new clues.
    function solve(layout: Set<number>, first: number) {
      const state = new Int8Array(cells.length).fill(-1);
      const queue: number[] = [];
      let remaining = total, unknown = cells.length;
      function mark(i: number, mine: number) {
        state[i] = mine;
        unknown--;
        remaining -= mine;
        if (!mine) queue.push(i);
        for (const j of around[i]!) if (state[j] === 0) queue.push(j);
      }
      mark(first, 0);
      for (const i of queue) {
        let left = 0, hidden = 0;
        for (const j of around[i]!) {
          if (layout.has(j)) left++;
          if (state[j] === 1) left--;
          if (state[j] === -1) hidden++;
        }
        if (hidden && (left === 0 || left === hidden)) {
          for (const j of around[i]!) if (state[j] === -1) mark(j, left ? 1 : 0);
        }
      }
      // The global mine count resolves all remaining tiles in either case.
      return remaining === 0 || remaining === unknown ? null : state;
    }

    function solvable(layout: Set<number>, first: number) {
      return benchmark(layout) > 1 && !solve(layout, first);
    }

    function generate(first: number, random = Math.random) {
      // After a stalled random board, use a repeatable sequence so every
      // supported starting position can be checked even with a broken RNG.
      let seed = first + 1;
      const fallback = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**32;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt) random = fallback;
        const pool = cells.filter(i => i !== first && !around[first]!.includes(i));
        const pick = (list: number[]) => list[Math.floor(random() * list.length)]!;
        for (let i = 0; i < total; i++) {
          const j = i + Math.floor(random() * (pool.length - i));
          [pool[i], pool[j]] = [pool[j]!, pool[i]!];
        }
        const layout = new Set(pool.slice(0, total));
        for (let step = 0; step < 64; step++) {
          const stuck = solve(layout, first);
          if (!stuck) {
            if (benchmark(layout) > 1) return layout;
            break;
          }
          // Move a mine on the stalled frontier, then re-prove from scratch.
          const blocked = [...layout].filter(i => stuck[i] === -1 && around[i]!.some(j => stuck[j] === 0));
          const from = pick(blocked.length ? blocked : [...layout].filter(i => stuck[i] === -1));
          const to = pick(pool.filter(i => !layout.has(i)));
          layout.delete(from);
          layout.add(to);
        }
      }
      throw new Error('No solvable layout');
    }
    return { side, level, cells, total, count, around, expand, withMine, generate, solvable, benchmark };
  }

  export class Game {
    readonly board;
    constructor(readonly mode: Mode, side: Size = 10, level: Difficulty = 'medium') {
      this.board = createBoard(side, level);
    }
    fresh() { return new Game(this.mode, this.board.side, this.board.level); }
    benchmark = 0;
    readonly open = new Set<number>();
    readonly flags = new Set<number>();
    layout = new Set<number>();
    hit = -1;
    guessed = false;
    toJSON() {
      return { mode: this.mode, side: this.board.side, level: this.board.level, open: [...this.open], flags: [...this.flags], layout: [...this.layout] };
    }

    static restore(data: unknown) {
      if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert')) return;
      const side = sizes.find(n => n === (data.side === undefined ? 10 : data.side));
      const level = levels.find(l => l === (data.level === undefined ? 'medium' : data.level));
      if (!side || !level) return;
      const game = new Game(data.mode, side, level);
      const { cells, total, solvable } = game.board;
      const valid = (a: unknown): a is number[] => Array.isArray(a) && a.length <= cells.length &&
        a.every(i => Number.isInteger(i) && i >= 0 && i < cells.length) && new Set(a).size === a.length;
      if (!valid(data.open) || !valid(data.flags) || !valid(data.layout)) return;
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
      game.benchmark = game.board.benchmark(game.layout);
      return game;
    }
    get won() { return this.open.size === this.board.cells.length - this.board.total; }
    get over() { return this.hit >= 0 || this.won; }
    clue(i: number) { return this.board.count(this.layout, i); }

    flag(i: number) {
      if (this.over || this.open.has(i)) return;
      if (!this.flags.delete(i) && this.flags.size < this.board.total) this.flags.add(i);
    }

    reveal(i: number) {
      if (this.over || this.flags.has(i)) return;
      const { count, around, generate, expand, withMine } = this.board;
      let targets = [i];
      if (this.open.has(i)) {
        if (count(this.flags, i) !== this.clue(i)) return;
        targets = around[i]!.filter(j => !this.open.has(j) && !this.flags.has(j));
      }
      if (!this.layout.size) {
        this.layout = generate(i);
        this.benchmark = this.board.benchmark(this.layout);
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
