function starsGame(): Game {
  const storageKey = 'puzzle.stars.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Stars.Game.restore(savedObj.game) : null;

  let game = restored ?? new Stars.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;
  let dragMark: Stars.Mark | null = null;

  const LIGHT_PALETTE = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5', '#ccfbf1'];
  const DARK_PALETTE = ['#1e3554', '#16432b', '#4d3914', '#4f1e36', '#35225c', '#502916', '#144440'];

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

  function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, conflict: boolean) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = conflict ? '#ef4444' : '#f5b82e';
    ctx.strokeStyle = conflict ? '#991b1b' : '#b45309';
    ctx.lineWidth = Math.max(1.4, r * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="60" height="40" fill="rgba(59,130,246,0.28)"/>
      <rect x="60" y="0" width="60" height="60" fill="rgba(16,185,129,0.26)"/>
      <rect x="0" y="40" width="60" height="80" fill="rgba(245,158,11,0.24)"/>
      <rect x="60" y="60" width="60" height="60" fill="rgba(168,85,247,0.26)"/>
      <path d="M60 0v120M0 40h60M60 60h60" stroke="var(--ink)" stroke-width="2.6"/>
      <polygon points="24,10 27,17 34,17 28,22 30,29 24,25 18,29 20,22 14,17 21,17" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="90,20 93,27 100,27 94,32 96,39 90,35 84,39 86,32 80,27 87,27" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="36,75 39,82 46,82 40,87 42,94 36,90 30,94 32,87 26,82 33,82" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="90,82 93,89 100,89 94,94 96,101 90,97 84,101 86,94 80,89 87,89" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
    `);
  }

  return puzzleShell.register({
    id: 'stars',
    title: tx => tx.starsTitle,
    intro: tx => tx.starsIntro,
    rules: tx => [tx.starsRules1, tx.starsRules2, tx.starsRules3],
    modeLabels: tx => [tx.starsModeA, tx.starsModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.starsStat,
        statValue: `${st.starCount}/${st.targetStars}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.starCount, st.targetStars),
        progressTotal: st.targetStars,
        title: tx.starsReady,
        subtitle: tx.starsSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Stars.Game(diff, seed);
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
      return h.action === 'remove' ? tx.starsHintRemove : tx.starsHintPlace;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;
      const palette = colors.dark ? DARK_PALETTE : LIGHT_PALETTE;

      // Region fills
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          ctx.fillStyle = palette[game.puzzle.regions[idx]! % palette.length]!;
          ctx.fillRect(x, y, cell, cell);

          if (idx === hoverIdx && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (st.cellError[idx]) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.fillRect(x, y, cell, cell);
          }

          const m = game.marks[idx]!;
          if (m === 1) {
            drawStar(ctx, x + cell / 2, y + cell / 2, cell * 0.34, st.cellError[idx]!);
          } else if (m === 2) {
            const rad = Math.max(4, cell * 0.14);
            ctx.strokeStyle = colors.muted;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + cell / 2 - rad, y + cell / 2 - rad);
            ctx.lineTo(x + cell / 2 + rad, y + cell / 2 + rad);
            ctx.moveTo(x + cell / 2 + rad, y + cell / 2 - rad);
            ctx.lineTo(x + cell / 2 - rad, y + cell / 2 + rad);
            ctx.stroke();
          }
        }
      }

      // Thin grid lines
      ctx.strokeStyle = colors.dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        ctx.moveTo(ox, oy + i * cell + 0.5);
        ctx.lineTo(ox + bw, oy + i * cell + 0.5);
        ctx.moveTo(ox + i * cell + 0.5, oy);
        ctx.lineTo(ox + i * cell + 0.5, oy + bw);
      }
      ctx.stroke();

      // Bold region borders
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const id = game.puzzle.regions[r * n + c]!;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (c + 1 < n && game.puzzle.regions[r * n + c + 1] !== id) {
            ctx.moveTo(x + cell, y);
            ctx.lineTo(x + cell, y + cell);
          }
          if (r + 1 < n && game.puzzle.regions[(r + 1) * n + c] !== id) {
            ctx.moveTo(x, y + cell);
            ctx.lineTo(x + cell, y + cell);
          }
        }
      }
      ctx.stroke();
      ctx.strokeRect(ox, oy, bw, bw);

      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / n);
        const hc = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return false;
      hintIdx = -1;
      if (button === 2 || altMode) {
        const next: Stars.Mark = game.marks[idx] === 2 ? 0 : 2;
        dragMark = next;
        return game.setMark(idx, next);
      }
      dragMark = null;
      return game.toggleStar(idx);
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0) {
        return game.setMark(idx, dragMark);
      }
      return false;
    },
    onPointerUp: () => { dragMark = null; return false; },
    onPointerLeave: () => { hoverIdx = -1; dragMark = null; },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('stars', () => [starsGame()]);
