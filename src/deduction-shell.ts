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
