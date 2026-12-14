function tentsGame(): Game {
  const storageKey = 'puzzle.tents.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Tents.Game.restore(savedObj.game) : null;

  let game = restored ?? new Tents.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;
  let dragMark: Tents.Mark | null = null;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 10;
    const cols = game.puzzle.width + 1;
    const rows = game.puzzle.height + 1;
    const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
    const totalW = cell * cols;
    const totalH = cell * rows;
    const ox = Math.floor((width - totalW) / 2);
    const oy = Math.floor((height - totalH) / 2);
    return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, gx, gy } = layout(width, height);
    const c = Math.floor((x - gx) / cell);
    const r = Math.floor((y - gy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return r * game.puzzle.width + c;
  }

  function drawTree(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    ctx.save();
    // Trunk
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(cx - s * 0.1, cy + s * 0.16, s * 0.2, s * 0.24);
    // Canopy layers
    ctx.fillStyle = '#2e8b57';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.34, cy + s * 0.22);
    ctx.lineTo(cx - s * 0.34, cy + s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3ca36b';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.42);
    ctx.lineTo(cx + s * 0.26, cy + s * 0.02);
    ctx.lineTo(cx - s * 0.26, cy + s * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTent(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, conflict: boolean) {
    ctx.save();
    ctx.fillStyle = conflict ? '#ef4444' : '#e06d3b';
    ctx.strokeStyle = conflict ? '#991b1b' : '#9a3412';
    ctx.lineWidth = Math.max(1.4, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.34);
    ctx.lineTo(cx + s * 0.36, cy + s * 0.3);
    ctx.lineTo(cx - s * 0.36, cy + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Door flap
    ctx.fillStyle = conflict ? '#7f1d1d' : '#5c2410';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.02);
    ctx.lineTo(cx + s * 0.12, cy + s * 0.3);
    ctx.lineTo(cx - s * 0.12, cy + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <text x="43" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="69" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="95" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="71" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="19" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
      <rect x="30" y="54" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <rect x="56" y="28" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1.2"/>
      <polygon points="43,33 52,49 34,49" fill="#e06d3b"/>
      <polygon points="69,59 78,74 60,74" fill="#2e8b57"/>
      <polygon points="95,85 104,101 86,101" fill="#e06d3b"/>
      <polygon points="69,85 78,100 60,100" fill="#2e8b57"/>
    `);
  }

  return puzzleShell.register({
    id: 'tents',
    title: tx => tx.tentsTitle,
    intro: tx => tx.tentsIntro,
    rules: tx => [tx.tentsRules1, tx.tentsRules2, tx.tentsRules3],
    modeLabels: tx => [tx.tentsModeA, tx.tentsModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.tentsStat,
        statValue: `${st.tentCount}/${st.treeCount}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.tentCount, st.treeCount),
        progressTotal: st.treeCount,
        title: tx.tentsReady,
        subtitle: tx.tentsSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Tents.Game(diff, seed);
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
      return h.action === 'remove'
        ? tx.tentsHintRemove
        : h.action === 'tent'
          ? tx.tentsHintTent
          : tx.tentsHintGrass;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
      const st = game.status;
      const { width: w, height: h, trees, rowClues, colClues } = game.puzzle;

      // Clues along left and top
      ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let r = 0; r < h; r++) {
        const rs = st.rowState[r]!;
        ctx.fillStyle = rs === 2 ? '#ef4444' : rs === 1 ? colors.muted : colors.ink;
        ctx.globalAlpha = rs === 1 ? 0.4 : 1;
        ctx.fillText(String(rowClues[r]!), ox + cell * 0.5, gy + (r + 0.5) * cell);
      }
      for (let c = 0; c < w; c++) {
        const cs = st.colState[c]!;
        ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
        ctx.globalAlpha = cs === 1 ? 0.4 : 1;
        ctx.fillText(String(colClues[c]!), gx + (c + 0.5) * cell, oy + cell * 0.5);
      }
      ctx.globalAlpha = 1;

      // Grid background
      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 8);
      ctx.fill();

      const grassFill = colors.dark ? 'rgba(52, 211, 153, 0.22)' : 'rgba(16, 185, 129, 0.20)';

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          const x = gx + c * cell;
          const y = gy + r * cell;

          if (game.marks[idx] === 2) {
            ctx.fillStyle = grassFill;
            ctx.fillRect(x, y, cell, cell);
          }

          if (idx === hoverIdx && !trees[idx] && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (trees[idx]) {
            drawTree(ctx, x + cell / 2, y + cell / 2, cell);
          } else if (game.marks[idx] === 1) {
            if (st.tentConflict[idx]) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
              ctx.fillRect(x, y, cell, cell);
            }
            drawTent(ctx, x + cell / 2, y + cell / 2, cell, st.tentConflict[idx]!);
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r <= h; r++) {
        const y = gy + r * cell + 0.5;
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
      }
      for (let c = 0; c <= w; c++) {
        const x = gx + c * cell + 0.5;
        ctx.moveTo(x, gy);
        ctx.lineTo(x, gy + gh);
      }
      ctx.stroke();

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, gy, gw, gh);

      // Hint pulse
      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / w);
        const hc = hintIdx % w;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3 + pulse * 1.5;
        ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0 || game.puzzle.trees[idx]) return false;
      hintIdx = -1;
      const useGrass = button === 2 || altMode;
      if (useGrass) {
        const next: Tents.Mark = game.marks[idx] === 2 ? 0 : 2;
        dragMark = next;
        return game.setMark(idx, next);
      }
      dragMark = null;
      return game.toggleTent(idx);
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0 && !game.puzzle.trees[idx]) {
        return game.setMark(idx, dragMark);
      }
      return false;
    },
    onPointerUp: () => {
      dragMark = null;
      return false;
    },
    onPointerLeave: () => {
      hoverIdx = -1;
      dragMark = null;
    },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('tents', () => [tentsGame()]);
