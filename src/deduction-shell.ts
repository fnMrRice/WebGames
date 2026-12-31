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

  export function createClock(view: string, timeId: string, persist: () => void) {
    let elapsed = 0, since: number | undefined;
    let timer: number | undefined;
    let active = false, finished = false, hidden = false;
    const elapsedMs = () => elapsed + (since === undefined ? 0 : performance.now() - since);
    function time() {
      const seconds = Math.floor(elapsedMs() / 1000);
      return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    function tick() {
      const target = document.getElementById(timeId);
      if (target) displayTime(target, time());
    }
    function sync() {
      if (active && !finished && !hidden && !document.hidden && !dialog.open && !get(view).inert) {
        since ??= performance.now();
        timer ??= window.setInterval(tick, 500);
      } else {
        elapsed = elapsedMs();
        since = undefined;
        if (timer !== undefined) window.clearInterval(timer);
        timer = undefined;
      }
    }
    function reset(ms: unknown = 0) {
      elapsed = typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, ms) : 0;
      since = undefined;
      const root = get(view);
      if (root.inert) pauseRound(root, false);
    }
    function render(solved: boolean) {
      active = true;
      finished = solved;
      sync();
    }
    function leave() {
      active = false;
      sync();
      persist();
    }
    document.addEventListener('visibilitychange', () => {
      if (!active) return;
      sync();
      if (document.hidden) persist();
    });
    window.addEventListener('pagehide', () => {
      hidden = true;
      if (!active) return;
      sync();
      if (!document.hidden) persist();
    });
    window.addEventListener('pageshow', () => { hidden = false; sync(); });
    dialog.addEventListener('toggle', sync);
    return { reset, render, sync, leave, elapsedMs, time, get active() { return active; } };
  }
}
