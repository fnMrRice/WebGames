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
    const gutter = 24;
    const n = game.puzzle.size;
    const cell = Math.floor((Math.min(width, height) - pad * 2 - gutter) / n);
    const bw = cell * n;
    const ox = Math.floor((width - bw - gutter) / 2);
    const oy = Math.floor((height - bw - gutter) / 2);
    return { cell, bw, ox, oy, gutter };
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
      <rect x="4" y="4" width="26" height="26" rx="6" fill="#2563eb"/><rect x="34" y="4" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
      <rect x="64" y="4" width="26" height="26" rx="6" fill="#2563eb"/><rect x="94" y="4" width="22" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
      <rect x="4" y="34" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="6" fill="#2563eb"/>
      <rect x="64" y="34" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="6" fill="#2563eb"/>
      <rect x="4" y="64" width="26" height="26" rx="6" fill="#2563eb"/><rect x="34" y="64" width="26" height="26" rx="6" fill="#2563eb"/>
      <rect x="64" y="64" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
      <rect x="4" y="94" width="26" height="22" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="6" fill="#f1efe6" stroke="var(--line)"/>
      <rect x="64" y="94" width="26" height="22" rx="6" fill="#2563eb"/><rect x="94" y="94" width="22" height="22" rx="6" fill="#2563eb"/>
      <g font-family="system-ui,sans-serif" font-weight="800" font-size="13" text-anchor="middle">
        <text x="17" y="22" fill="#ffffff">1</text><text x="47" y="22" fill="#1e293b">0</text><text x="77" y="22" fill="#ffffff">1</text>
        <text x="17" y="52" fill="#1e293b">0</text><text x="47" y="52" fill="#ffffff">1</text><text x="77" y="52" fill="#1e293b">0</text>
        <text x="17" y="82" fill="#ffffff">1</text><text x="47" y="82" fill="#ffffff">1</text><text x="77" y="82" fill="#1e293b">0</text>
      </g>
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
      const half = n / 2;
      const st = game.status;

      // Board recessed frame
      ctx.fillStyle = colors.dark ? '#141b24' : '#e6ecf2';
      ctx.beginPath();
      ctx.roundRect(ox - 5, oy - 5, bw + 10, bw + 10, 12);
      ctx.fill();
      ctx.strokeStyle = colors.dark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.10)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const darkTile = colors.dark ? '#2563eb' : '#1e3a5f';
      const darkTileBorder = colors.dark ? '#60a5fa' : '#0f2744';
      const lightTile = colors.dark ? '#f1efe6' : '#ffffff';
      const lightTileBorder = colors.dark ? '#cbd5e1' : '#94a3b8';
      const pad = Math.max(2.5, Math.round(cell * 0.075));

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
          const rad = Math.max(5, Math.round(cell * 0.16));

          if (tile === 0) {
            ctx.fillStyle = idx === hoverIdx && !game.won
              ? (colors.dark ? '#2b3847' : '#edf2f7')
              : (colors.dark ? '#1f2935' : '#f8fafc');
            ctx.beginPath();
            ctx.roundRect(tx, ty, ts, ts, rad);
            ctx.fill();
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = idx === hoverIdx && !game.won
              ? colors.accent
              : (colors.dark ? 'rgba(148,163,184,0.34)' : 'rgba(100,116,139,0.32)');
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = tile === 1 ? darkTile : lightTile;
            ctx.beginPath();
            ctx.roundRect(tx, ty, ts, ts, rad);
            ctx.fill();

            // Subtle top highlight for tactile tile depth
            ctx.fillStyle = tile === 1 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.roundRect(tx + 1, ty + 1, ts - 2, Math.max(4, ts * 0.22), [rad, rad, 2, 2]);
            ctx.fill();

            ctx.strokeStyle = err ? '#ef4444' : (tile === 1 ? darkTileBorder : lightTileBorder);
            ctx.lineWidth = err ? 2.8 : 1.5;
            ctx.beginPath();
            ctx.roundRect(tx, ty, ts, ts, rad);
            ctx.stroke();

            // Crisp 1 / 0 digit
            ctx.fillStyle = err
              ? (tile === 1 ? '#fecaca' : '#dc2626')
              : (tile === 1 ? '#ffffff' : '#1e293b');
            ctx.font = `${locked ? 800 : 600} ${Math.max(13, Math.round(cell * 0.44))}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tile === 1 ? '1' : '0', x + cell / 2, y + cell / 2 + 1);

            // Corner lock pin for fixed givens
            if (locked) {
              const pr = Math.max(2.2, cell * 0.055);
              ctx.fillStyle = tile === 1 ? 'rgba(255,255,255,0.72)' : 'rgba(30,41,59,0.45)';
              ctx.beginPath();
              ctx.arc(tx + ts - pr * 2.2, ty + pr * 2.2, pr, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Live row & column balance indicators (right & bottom edge)
      const countFont = `700 ${Math.max(10, Math.min(12, Math.round(cell * 0.22)))}px system-ui, sans-serif`;
      ctx.font = countFont;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const drawBalance = (dCnt: number, lCnt: number, cx: number, cy: number) => {
        const balanced = dCnt === half && lCnt === half;
        const over = dCnt > half || lCnt > half;
        ctx.fillStyle = over
          ? '#ef4444'
          : balanced
            ? (colors.dark ? '#34d399' : '#16a34a')
            : colors.muted;
        ctx.fillText(balanced ? '✓' : `${dCnt}:${lCnt}`, cx, cy);
      };

      for (let r = 0; r < n; r++) {
        let dCnt = 0;
        let lCnt = 0;
        for (let c = 0; c < n; c++) {
          const v = game.tiles[r * n + c]!;
          if (v === 1) dCnt++;
          else if (v === 2) lCnt++;
        }
        drawBalance(dCnt, lCnt, ox + bw + 17, oy + (r + 0.5) * cell);
      }

      for (let c = 0; c < n; c++) {
        let dCnt = 0;
        let lCnt = 0;
        for (let r = 0; r < n; r++) {
          const v = game.tiles[r * n + c]!;
          if (v === 1) dCnt++;
          else if (v === 2) lCnt++;
        }
        drawBalance(dCnt, lCnt, ox + (c + 0.5) * cell, oy + bw + 16);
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
        ctx.roundRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4, 7);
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
