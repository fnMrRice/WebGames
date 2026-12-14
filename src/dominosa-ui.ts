function dominosaGame(): Game {
  const storageKey = 'puzzle.dominosa.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Dominosa.Game.restore(savedObj.game) : null;

  let game = restored ?? new Dominosa.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;

  let hoverEdge: { a: number; b: number } | null = null;
  let hintEdge: { a: number; b: number } | null = null;
  let hintAt = 0;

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

  function hitSeam(x: number, y: number, width: number, height: number): { a: number; b: number } | null {
    const { cell, ox, oy } = layout(width, height);
    const { width: w, height: h } = game.puzzle;
    const maxD = Math.max(12, cell * 0.42);
    let best: { a: number; b: number } | null = null;
    let bestD = maxD;

    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const a = r * w + c;
        if (c + 1 < w) {
          const sx = ox + (c + 1) * cell;
          const sy = oy + (r + 0.5) * cell;
          const d = Math.hypot(x - sx, y - sy);
          if (d < bestD) { bestD = d; best = { a, b: a + 1 }; }
        }
        if (r + 1 < h) {
          const sx = ox + (c + 0.5) * cell;
          const sy = oy + (r + 1) * cell;
          const d = Math.hypot(x - sx, y - sy);
          if (d < bestD) { bestD = d; best = { a, b: a + w }; }
        }
      }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="6" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="64" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="6" y="46" width="28" height="64" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
      <rect x="42" y="46" width="72" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="42" y="82" width="72" height="28" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
      <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="19" y="29">0</text><text x="43" y="29">1</text><text x="77" y="29">2</text><text x="101" y="29">2</text>
        <text x="20" y="65">1</text><text x="20" y="99">3</text>
        <text x="60" y="65">0</text><text x="96" y="65">3</text>
        <text x="60" y="101">2</text><text x="96" y="101">1</text>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'dominosa',
    title: tx => tx.dominosaTitle,
    intro: tx => tx.dominosaIntro,
    rules: tx => [tx.dominosaRules1, tx.dominosaRules2, tx.dominosaRules3],
    modeLabels: tx => [tx.dominosaModeA, tx.dominosaModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.dominosaStat,
        statValue: `${st.pairCount}/${st.targetPairs}`,
        errorCount: st.errorCount,
        progressDone: st.pairCount,
        progressTotal: st.targetPairs,
        title: tx.dominosaReady,
        subtitle: tx.dominosaSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Dominosa.Game(diff, seed);
      hoverEdge = hintEdge = null;
    },
    reset: () => {
      game.reset();
      hoverEdge = hintEdge = null;
    },
    undo: () => {
      hintEdge = null;
      return game.undo();
    },
    hint: tx => {
      const h = game.hint();
      if (!h) return null;
      hintEdge = { a: h.a, b: h.b };
      hintAt = performance.now();
      return h.action === 'split' ? tx.dominosaHintSplit : tx.dominosaHintPair;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, grid } = game.puzzle;
      const st = game.status;

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.beginPath();
      ctx.roundRect(ox, oy, bw, bh, 8);
      ctx.fill();

      // Subtle grid lines
      ctx.strokeStyle = colors.line;
      ctx.globalAlpha = 0.45;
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
      ctx.globalAlpha = 1;

      // Hover preview domino
      if (hoverEdge && !game.won) {
        const ra = Math.floor(hoverEdge.a / w);
        const ca = hoverEdge.a % w;
        const rb = Math.floor(hoverEdge.b / w);
        const cb = hoverEdge.b % w;
        const x = ox + Math.min(ca, cb) * cell + 3;
        const y = oy + Math.min(ra, rb) * cell + 3;
        const dw = (Math.abs(ca - cb) + 1) * cell - 6;
        const dh = (Math.abs(ra - rb) + 1) * cell - 6;
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.roundRect(x, y, dw, dh, 8);
        ctx.stroke();
        ctx.restore();
      }

      // Draw paired domino tiles
      const pad = Math.max(3, Math.round(cell * 0.08));
      for (let i = 0; i < w * h; i++) {
        const p = game.partner[i]!;
        if (p <= i) continue;
        const ra = Math.floor(i / w);
        const ca = i % w;
        const rb = Math.floor(p / w);
        const cb = p % w;
        const x = ox + Math.min(ca, cb) * cell + pad;
        const y = oy + Math.min(ra, rb) * cell + pad;
        const dw = (Math.abs(ca - cb) + 1) * cell - pad * 2;
        const dh = (Math.abs(ra - rb) + 1) * cell - pad * 2;
        const dup = st.duplicateCell[i]!;

        ctx.fillStyle = dup
          ? 'rgba(239, 68, 68, 0.24)'
          : game.won
            ? (colors.dark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.20)')
            : colors.wash;
        ctx.strokeStyle = dup ? '#ef4444' : game.won ? '#10b981' : colors.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(x, y, dw, dh, 8);
        ctx.fill();
        ctx.stroke();
      }

      // Draw barrier lines
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const key of game.barriers) {
        const a = Math.floor(key / 1000);
        const b = key % 1000;
        const ra = Math.floor(a / w);
        const ca = a % w;
        const rb = Math.floor(b / w);
        const cb = b % w;
        ctx.beginPath();
        if (ra === rb) {
          const sx = ox + Math.max(ca, cb) * cell;
          ctx.moveTo(sx, oy + ra * cell + 6);
          ctx.lineTo(sx, oy + (ra + 1) * cell - 6);
        } else {
          const sy = oy + Math.max(ra, rb) * cell;
          ctx.moveTo(ox + ca * cell + 6, sy);
          ctx.lineTo(ox + (ca + 1) * cell - 6, sy);
        }
        ctx.stroke();
      }

      // Hint pulse
      if (hintEdge && now - hintAt < 6000) {
        const ra = Math.floor(hintEdge.a / w);
        const ca = hintEdge.a % w;
        const rb = Math.floor(hintEdge.b / w);
        const cb = hintEdge.b % w;
        const x = ox + Math.min(ca, cb) * cell + 2;
        const y = oy + Math.min(ra, rb) * cell + 2;
        const dw = (Math.abs(ca - cb) + 1) * cell - 4;
        const dh = (Math.abs(ra - rb) + 1) * cell - 4;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.beginPath();
        ctx.roundRect(x, y, dw, dh, 8);
        ctx.stroke();
        ctx.restore();
      }

      // Numbers
      ctx.font = `700 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const i = r * w + c;
          ctx.fillStyle = st.duplicateCell[i] ? '#ef4444' : colors.ink;
          ctx.fillText(String(grid[i]!), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
        }
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const seam = hitSeam(x, y, width, height);
      if (!seam) return false;
      hintEdge = null;
      const useBarrier = button === 2 || altMode;
      return useBarrier ? game.toggleBarrier(seam.a, seam.b) : game.togglePair(seam.a, seam.b);
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      hoverEdge = hitSeam(x, y, width, height);
      return false;
    },
    onPointerLeave: () => { hoverEdge = null; },
    clearTransient: () => { hoverEdge = null; hintEdge = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('dominosa', () => [dominosaGame()]);
