function unrulyGame(): Game {
  const storageKey = 'puzzle.unruly.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Unruly.Game.restore(savedObj.game) : null;

  let game = restored ?? new Unruly.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 12;
    const n = game.puzzle.size;
    const cell = Math.floor((Math.min(width, height) - pad * 2) / n);
    const bw = cell * n;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bw) / 2);
    return { cell, bw, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const n = game.puzzle.size;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= n || c < 0 || c >= n) return -1;
    return r * n + c;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="4" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="4" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="94" y="4" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="5" fill="#25323d"/>
      <rect x="4" y="64" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="64" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="64" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="94" width="26" height="22" rx="5" fill="#25323d"/><rect x="94" y="94" width="22" height="22" rx="5" fill="#25323d"/>
      <circle cx="17" cy="17" r="3" fill="rgba(255,255,255,0.65)"/><circle cx="47" cy="47" r="3" fill="rgba(255,255,255,0.65)"/>
      <circle cx="77" cy="47" r="3" fill="rgba(37,50,61,0.5)"/>
    `);
  }

  return puzzleShell.register({
    id: 'unruly',
    title: tx => tx.unrulyTitle,
    intro: tx => tx.unrulyIntro,
    rules: tx => [tx.unrulyRules1, tx.unrulyRules2, tx.unrulyRules3],
    modeLabels: tx => [tx.unrulyModeA, tx.unrulyModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.unrulyStat,
        statValue: `${st.filledCount}/${st.totalCells}`,
        errorCount: st.errorCount,
        progressDone: st.filledCount,
        progressTotal: st.totalCells,
        title: tx.unrulyReady,
        subtitle: tx.unrulySub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Unruly.Game(diff, seed);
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
      return h.tile === 1 ? tx.unrulyHintDark : tx.unrulyHintLight;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;

      ctx.fillStyle = colors.dark ? '#17202a' : '#e5eaf0';
      ctx.beginPath();
      ctx.roundRect(ox - 2, oy - 2, bw + 4, bw + 4, 10);
      ctx.fill();

      const darkTile = colors.dark ? '#0f172a' : '#25323d';
      const lightTile = colors.dark ? '#e2e8f0' : '#ffffff';
      const pad = Math.max(2, Math.round(cell * 0.07));

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const tile = game.tiles[idx]!;
          const locked = game.puzzle.givens[idx]! > 0;
          const err = st.cellError[idx]!;

          const tx = x + pad;
          const ty = y + pad;
          const ts = cell - pad * 2;
          const rad = Math.max(4, Math.round(cell * 0.14));

          if (tile === 0) {
            ctx.fillStyle = idx === hoverIdx && !game.won
              ? (colors.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)')
              : (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)');
            ctx.beginPath();
            ctx.roundRect(tx, ty, ts, ts, rad);
            ctx.fill();
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.stroke();
          } else {
            ctx.fillStyle = tile === 1 ? darkTile : lightTile;
            ctx.beginPath();
            ctx.roundRect(tx, ty, ts, ts, rad);
            ctx.fill();
            ctx.strokeStyle = err ? '#ef4444' : (tile === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)');
            ctx.lineWidth = err ? 2.6 : 1.2;
            ctx.stroke();

            if (locked) {
              ctx.fillStyle = tile === 1 ? 'rgba(255,255,255,0.55)' : 'rgba(37,50,61,0.45)';
              ctx.beginPath();
              ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.09), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Hint pulse
      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / n);
        const hc = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.beginPath();
        ctx.roundRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4, 6);
        ctx.stroke();
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0 || game.puzzle.givens[idx]! > 0) return false;
      hintIdx = -1;
      const useLight = button === 2 || altMode;
      return game.toggleTile(idx, useLight ? 2 : 1);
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

registerBundle('unruly', () => [unrulyGame()]);
