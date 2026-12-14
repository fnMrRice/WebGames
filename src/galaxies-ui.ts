function galaxiesGame(): Game {
  const storageKey = 'puzzle.galaxies.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Galaxies.Game.restore(savedObj.game) : null;

  let game = restored ?? new Galaxies.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;

  let hoverEdge = -1;
  let hintEdge = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 14;
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function edgeSegment(edge: number, cell: number, ox: number, oy: number): [number, number, number, number] {
    const { width: w, height: h } = game.puzzle;
    const vc = Galaxies.vWallCount(w, h);
    if (edge < vc) {
      const r = Math.floor(edge / (w - 1));
      const c = edge % (w - 1);
      const x = ox + (c + 1) * cell;
      return [x, oy + r * cell, x, oy + (r + 1) * cell];
    }
    const idx = edge - vc;
    const r = Math.floor(idx / w);
    const c = idx % w;
    const y = oy + (r + 1) * cell;
    return [ox + c * cell, y, ox + (c + 1) * cell, y];
  }

  function hitEdge(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const total = Galaxies.totalWallCount(game.puzzle.width, game.puzzle.height);
    const maxD = Math.max(12, cell * 0.32);
    let best = -1;
    let bestD = maxD;
    for (let e = 0; e < total; e++) {
      const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0.14, Math.min(0.86, ((x - x1) * dx + (y - y1) * dy) / len2));
      const d = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
      <rect x="60" y="60" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
      <rect x="60" y="0" width="60" height="60" fill="var(--match)" opacity="0.5"/>
      <rect x="0" y="60" width="60" height="60" fill="var(--match)" opacity="0.5"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M60 0v120M0 60h120" stroke="var(--ink)" stroke-width="3"/>
      <circle cx="30" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="90" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="30" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="90" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
    `);
  }

  return puzzleShell.register({
    id: 'galaxies',
    title: tx => tx.galaxiesTitle,
    intro: tx => tx.galaxiesIntro,
    rules: tx => [tx.galaxiesRules1, tx.galaxiesRules2, tx.galaxiesRules3],
    modeLabels: tx => [tx.galaxiesModeA, tx.galaxiesModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.galaxiesStat,
        statValue: `${st.validGalaxies}/${st.totalGalaxies}`,
        errorCount: st.errorCount,
        progressDone: st.validGalaxies,
        progressTotal: st.totalGalaxies,
        title: tx.galaxiesReady,
        subtitle: tx.galaxiesSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Galaxies.Game(diff, seed);
      hoverEdge = hintEdge = -1;
    },
    reset: () => {
      game.reset();
      hoverEdge = hintEdge = -1;
    },
    undo: () => {
      hintEdge = -1;
      return game.undo();
    },
    hint: tx => {
      const h = game.hint();
      if (!h) return null;
      hintEdge = h.edge;
      hintAt = performance.now();
      return h.action === 'remove' ? tx.galaxiesHintRemove : tx.galaxiesHintAdd;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, dots } = game.puzzle;
      const st = game.status;
      const total = Galaxies.totalWallCount(w, h);

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      // Highlight cells belonging to valid symmetric galaxies
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (!st.cellValid[r * w + c]) continue;
          ctx.fillStyle = game.won
            ? (colors.dark ? 'rgba(16, 185, 129, 0.24)' : 'rgba(16, 185, 129, 0.18)')
            : colors.wash;
          ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
        }
      }

      // Thin base grid
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 1; r < h; r++) {
        ctx.moveTo(ox, oy + r * cell + 0.5);
        ctx.lineTo(ox + bw, oy + r * cell + 0.5);
      }
      for (let c = 1; c < w; c++) {
        ctx.moveTo(ox + c * cell + 0.5, oy);
        ctx.lineTo(ox + c * cell + 0.5, oy + bh);
      }
      ctx.stroke();

      // Hover edge preview
      if (hoverEdge >= 0 && !game.won) {
        const [x1, y1, x2, y2] = edgeSegment(hoverEdge, cell, ox, oy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Drawn galaxy walls
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let e = 0; e < total; e++) {
        if (!game.edges[e]) continue;
        const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // Outer border
      ctx.lineWidth = 2.6;
      ctx.strokeRect(ox, oy, bw, bh);

      // Hint pulse edge
      if (hintEdge >= 0 && now - hintAt < 6000) {
        const [x1, y1, x2, y2] = edgeSegment(hintEdge, cell, ox, oy);
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4.5 + pulse * 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Galaxy center dots
      const dr = Math.max(5.5, cell * 0.14);
      for (const dot of dots) {
        const cx = ox + (dot.dx / 2) * cell;
        const cy = oy + (dot.dy / 2) * cell;
        ctx.fillStyle = colors.surface;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, dr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const e = hitEdge(x, y, width, height);
      if (e < 0) return false;
      hintEdge = -1;
      if (button === 2 || altMode) return game.setEdge(e, false);
      return game.toggleEdge(e);
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      hoverEdge = hitEdge(x, y, width, height);
      return false;
    },
    onPointerLeave: () => { hoverEdge = -1; },
    clearTransient: () => { hoverEdge = -1; hintEdge = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('galaxies', () => [galaxiesGame()]);
