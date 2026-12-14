function flipGame(): Game {
  const storageKey = 'puzzle.flip.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Flip.Game.restore(savedObj.game) : null;

  let game = restored ?? new Flip.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 14;
    const n = game.puzzle.size;
    const gap = Math.max(6, Math.round(Math.min(width, height) * 0.02));
    const cell = Math.floor((Math.min(width, height) - pad * 2 - gap * (n - 1)) / n);
    const bw = cell * n + gap * (n - 1);
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bw) / 2);
    return { cell, gap, step: cell + gap, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, step, ox, oy } = layout(width, height);
    const n = game.puzzle.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cx = ox + c * step;
        const cy = oy + r * step;
        if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell) return r * n + c;
      }
    }
    return -1;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="8" y="8" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="8" width="30" height="30" rx="6" fill="#25323d"/><rect x="82" y="8" width="30" height="30" rx="6" fill="#f5b82e"/>
      <rect x="8" y="45" width="30" height="30" rx="6" fill="#25323d"/><rect x="45" y="45" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="45" width="30" height="30" rx="6" fill="#25323d"/>
      <rect x="8" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="82" width="30" height="30" rx="6" fill="#25323d"/>
    `);
  }

  return puzzleShell.register({
    id: 'flip',
    title: tx => tx.flipTitle,
    intro: tx => tx.flipIntro,
    rules: tx => [tx.flipRules1, tx.flipRules2, tx.flipRules3],
    modeLabels: tx => [tx.flipModeA, tx.flipModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.flipStat,
        statValue: `${st.litCount}/${st.totalCells}`,
        errorCount: 0,
        progressDone: st.litCount,
        progressTotal: st.totalCells,
        title: tx.flipReady,
        subtitle: tx.flipSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Flip.Game(diff, seed);
      hintIdx = -1;
    },
    reset: () => {
      game.reset();
      hintIdx = -1;
    },
    undo: () => {
      hintIdx = -1;
      return game.undo();
    },
    hint: tx => {
      const h = game.hint();
      if (!h) return null;
      hintIdx = h.index;
      hintAt = performance.now();
      return tx.flipHintTap;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, step, ox, oy } = layout(width, height);
      const n = game.puzzle.size;

      const hr = hoverIdx >= 0 ? Math.floor(hoverIdx / n) : -1;
      const hc = hoverIdx >= 0 ? hoverIdx % n : -1;

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * step;
          const y = oy + r * step;
          const lit = game.board[idx]!;
          const rad = Math.max(6, Math.round(cell * 0.16));

          ctx.fillStyle = lit
            ? (game.won ? '#10b981' : '#f5b82e')
            : (colors.dark ? '#111923' : '#2c3a47');
          ctx.beginPath();
          ctx.roundRect(x, y, cell, cell, rad);
          ctx.fill();

          if (lit) {
            // Subtle top highlight sheen
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.roundRect(x + 4, y + 4, cell - 8, cell * 0.35, rad * 0.7);
            ctx.fill();
          }

          // Cross-hover preview showing which tiles will flip
          if (hoverIdx >= 0 && !game.won && (Math.abs(r - hr) + Math.abs(c - hc) <= 1)) {
            ctx.strokeStyle = colors.accent;
            ctx.lineWidth = idx === hoverIdx ? 3 : 1.8;
            ctx.beginPath();
            ctx.roundRect(x + 1.5, y + 1.5, cell - 3, cell - 3, rad);
            ctx.stroke();
          }
        }
      }

      if (hintIdx >= 0 && now - hintAt < 6000) {
        const r = Math.floor(hintIdx / n);
        const c = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.5 + pulse * 2;
        ctx.beginPath();
        ctx.roundRect(ox + c * step + 2, oy + r * step + 2, cell - 4, cell - 4, Math.max(6, Math.round(cell * 0.16)));
        ctx.stroke();
        ctx.restore();
      }
    },
    onPointerDown: (x, y, _button, _altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return false;
      hintIdx = -1;
      return game.tap(idx);
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      hoverIdx = hitCell(x, y, width, height);
      return false;
    },
    onPointerLeave: () => { hoverIdx = -1; },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('flip', () => [flipGame()]);
