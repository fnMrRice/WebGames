function deductionControls(root: HTMLElement, stats: HTMLElement, level: string, seed: string,
  time: string, finished: boolean, sync: () => void, restart: () => void, setup: () => void,
  newGame: () => void) {
  roundControls(root, {
    level, time, finished, sync, restart, newGame,
    details: () => roundDetails(level, seed, setup, () => {
      for (const item of stats.querySelectorAll('.cl-stat-item')) {
        paragraph(item.lastElementChild!.textContent + ' · ' + item.firstElementChild!.textContent);
      }
    }),
  });
}

namespace Deduction {
  // A deep link selects its position before the first render. Reading the
  // saved difficulty never requires constructing a puzzle that will be discarded.
  export function prepare<P extends { difficulty: PuzzleCore.Difficulty }>(
    key: string, current: P | undefined, opts: LaunchOptions,
    generate: (difficulty: PuzzleCore.Difficulty, seed?: string) => P,
    init: (puzzle: P) => void,
    restore: (puzzle: P, raw: Record<string, unknown>) => void,
    persist: () => void,
  ) {
    const explicit = opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh;
    if (current && !explicit) return;
    const raw = !current && !opts.difficulty ? read(key) : null;
    if (isObject(raw) && typeof raw.seed === 'string' &&
      (raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard')) {
      const puzzle = generate(raw.difficulty, explicit ? opts.seed : raw.seed);
      init(puzzle);
      if (explicit) persist();
      else restore(puzzle, raw);
    } else {
      init(generate(opts.difficulty ?? current?.difficulty ?? 'easy', opts.seed));
      if (explicit) persist();
    }
  }
}
