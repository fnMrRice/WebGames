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
    return svgPreviewById('stars');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'stars',
    title: tx => tx.starsTitle,
    intro: tx => tx.starsIntro,
    rules: tx => [tx.starsRules1, tx.starsRules2, tx.starsRules3],
    modeLabels: tx => [tx.starsModeA, tx.starsModeB],
    preview,
    resumable: () => !game.won && game.marks.some(Boolean),
    getInfo: tx => {
      const st = status();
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
      const h = GridHints.stars(game);
      if (!h) return null;
      const intro = hintText(
        '每行、每列、每个区域都恰好有一颗星。排除与已确定的星相邻的格子，包括对角，再比较各处还剩哪些位置。',
        '每行、每列、每個區域都恰好有一顆星。排除與已確定的星相鄰的格子，包括對角，再比較各處還剩哪些位置。',
        'Each row, column and region needs exactly one star. Rule out every neighbor of a confirmed star, including diagonals, then compare the remaining positions.',
        '各行、各列、各領域に星は一つずつです。確定した星に斜めも含めて隣接するマスを除き、残る候補を比べましょう。');
      const next = h.on ? 1 : game.marks[h.index] === 1 ? 0 : 2;
      const action = next === 1 ? tx.starsHintPlace : next === 0 ? tx.starsHintRemove
        : hintText('在高亮格打叉。', '在高亮格打叉。', 'Cross out this square.', 'このマスに×を付けます。');
      return puzzleShell.countHint(h, intro, action, visible => {
        hintIdx = visible ? h.index : -1;
        if (visible) hintAt = performance.now();
      }, () => game.setMark(h.index, next));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = status();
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

      if (hintIdx >= 0 && puzzleShell.pulse(now, hintAt)) {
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
      if (game.won) return 'none';
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return 'none';
      hintIdx = -1;
      if (button === 2 || altMode) {
        const next: Stars.Mark = game.marks[idx] === 2 ? 0 : 2;
        dragMark = next;
        game.beginStroke();
        game.setMark(idx, next);
        return 'preview';
      }
      dragMark = null;
      return puzzleShell.move(game.toggleStar(idx));
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      const hoverChanged = idx !== hoverIdx;
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0) {
        if (game.setMark(idx, dragMark)) return 'preview';
      }
      return hoverChanged ? 'select' : 'none';
    },
    onPointerUp: () => {
      dragMark = null;
      return game.endStroke(true) ? 'move' : 'select';
    },
    onPointerLeave: () => {
      hoverIdx = -1; dragMark = null;
      game.endStroke(false);
    },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('stars', () => [starsGame()]);
