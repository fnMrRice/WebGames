function islandsGame(): Game {
  const storageKey = 'puzzle.islands.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Islands.Game.restore(savedObj.game) : null;

  let game = restored ?? new Islands.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;
  let dragMark: Islands.Mark | null = null;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 12;
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return r * game.puzzle.width + c;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="30" y="0" width="30" height="30" fill="#25323d"/>
      <rect x="0" y="30" width="30" height="30" fill="#25323d"/><rect x="30" y="30" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="60" y="60" width="30" height="30" fill="#25323d"/><rect x="90" y="60" width="30" height="30" fill="#25323d"/>
      <rect x="30" y="90" width="30" height="30" fill="#25323d"/><rect x="60" y="90" width="30" height="30" fill="#25323d"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="16" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="15" y="21">1</text><text x="75" y="21">3</text><text x="15" y="81">3</text><text x="105" y="111">1</text>
      </g>
      <circle cx="105" cy="15" r="3.5" fill="var(--accent)"/><circle cx="105" cy="45" r="3.5" fill="var(--accent)"/>
      <circle cx="45" cy="75" r="3.5" fill="var(--accent)"/><circle cx="15" cy="105" r="3.5" fill="var(--accent)"/>
    `);
  }

  return puzzleShell.register({
    id: 'islands',
    title: tx => tx.islandsTitle,
    intro: tx => tx.islandsIntro,
    rules: tx => [tx.islandsRules1, tx.islandsRules2, tx.islandsRules3],
    modeLabels: tx => [tx.islandsModeA, tx.islandsModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      const subtitle = st.islandsOk && !st.seaConnected && st.errorCount === 0
        ? tx.islandsDisconnected
        : tx.islandsSub;
      return {
        statLabel: tx.islandsStat,
        statValue: `${st.wallCount}/${st.targetWalls}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.wallCount, st.targetWalls),
        progressTotal: st.targetWalls,
        title: tx.islandsReady,
        subtitle,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Islands.Game(diff, seed);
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
      return h.mark === 1 ? tx.islandsHintWall : tx.islandsHintIsland;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, clues } = game.puzzle;
      const st = game.status;

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      const wallFill = colors.dark ? '#182430' : '#25323d';

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const clue = clues[idx]!;
          const m = game.marks[idx]!;

          if (m === 1) {
            ctx.fillStyle = st.poolError[idx] ? '#991b1b' : wallFill;
            ctx.fillRect(x, y, cell, cell);
          } else if (m === 2) {
            ctx.fillStyle = colors.wash;
            ctx.fillRect(x, y, cell, cell);
            ctx.fillStyle = colors.accent;
            ctx.beginPath();
            ctx.arc(x + cell / 2, y + cell / 2, Math.max(3, cell * 0.11), 0, Math.PI * 2);
            ctx.fill();
          }

          if (idx === hoverIdx && clue === 0 && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (clue > 0) {
            if (st.islandError[idx]) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
              ctx.fillRect(x, y, cell, cell);
            }
            ctx.fillStyle = st.islandError[idx] ? '#ef4444' : colors.ink;
            ctx.font = `800 ${Math.round(cell * 0.5)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r <= h; r++) {
        ctx.moveTo(ox, oy + r * cell + 0.5);
        ctx.lineTo(ox + bw, oy + r * cell + 0.5);
      }
      for (let c = 0; c <= w; c++) {
        ctx.moveTo(ox + c * cell + 0.5, oy);
        ctx.lineTo(ox + c * cell + 0.5, oy + bh);
      }
      ctx.stroke();

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(ox, oy, bw, bh);

      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / w);
        const hc = hintIdx % w;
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
      if (idx < 0 || game.puzzle.clues[idx]! > 0) return false;
      hintIdx = -1;
      const target: Islands.Mark = button === 2 || altMode ? 2 : 1;
      const next: Islands.Mark = game.marks[idx] === target ? 0 : target;
      dragMark = next;
      return game.setMark(idx, next);
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0 && game.puzzle.clues[idx] === 0) {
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

registerBundle('islands', () => [islandsGame()]);
