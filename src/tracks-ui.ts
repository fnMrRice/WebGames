function tracksGame(): Game {
  const storageKey = 'puzzle.tracks.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Tracks.Game.restore(savedObj.game) : null;

  let game = restored ?? new Tracks.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverEdge = -1;
  let dragCell = -1;
  let hintEdge = -1;
  let hintAt = 0;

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

  function cellCenter(idx: number, cell: number, gx: number, gy: number): [number, number] {
    const r = Math.floor(idx / game.puzzle.width);
    const c = idx % game.puzzle.width;
    return [gx + (c + 0.5) * cell, gy + (r + 0.5) * cell];
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, gx, gy } = layout(width, height);
    const c = Math.floor((x - gx) / cell);
    const r = Math.floor((y - gy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return r * game.puzzle.width + c;
  }

  function hitEdge(x: number, y: number, width: number, height: number): number {
    const { cell, gx, gy } = layout(width, height);
    const { width: w, height: h } = game.puzzle;
    const total = Tracks.totalEdgeCount(w, h);
    const maxD = Math.max(12, cell * 0.34);
    let best = -1;
    let bestD = maxD;
    for (let e = 0; e < total; e++) {
      const [a, b] = Tracks.edgeEndpoints(w, h, e);
      const [x1, y1] = cellCenter(a, cell, gx, gy);
      const [x2, y2] = cellCenter(b, cell, gx, gy);
      const d = Math.hypot(x - (x1 + x2) / 2, y - (y1 + y2) / 2);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
        <text x="43" y="20">2</text><text x="69" y="20">3</text><text x="95" y="20">2</text>
        <text x="19" y="45">3</text><text x="19" y="71">2</text><text x="19" y="97">2</text>
      </g>
      <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
      <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1"/>
      <path d="M30 41 H95 V67 H69 V106" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="43" cy="41" r="6" fill="#10b981"/><circle cx="69" cy="93" r="6" fill="#ef4444"/>
    `);
  }

  return puzzleShell.register({
    id: 'tracks',
    title: tx => tx.tracksTitle,
    intro: tx => tx.tracksIntro,
    rules: tx => [tx.tracksRules1, tx.tracksRules2, tx.tracksRules3],
    modeLabels: tx => [tx.tracksModeA, tx.tracksModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.tracksStat,
        statValue: `${st.trackCount}/${st.targetTracks}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.trackCount, st.targetTracks),
        progressTotal: st.targetTracks,
        title: tx.tracksReady,
        subtitle: tx.tracksSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Tracks.Game(diff, seed);
      hoverEdge = dragCell = hintEdge = -1;
    },
    reset: () => {
      game.reset();
      hoverEdge = dragCell = hintEdge = -1;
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
      return h.action === 'remove' ? tx.tracksHintRemove : tx.tracksHintAdd;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
      const { width: w, height: h, start, end, rowClues, colClues, lockedEdges } = game.puzzle;
      const st = game.status;
      const total = Tracks.totalEdgeCount(w, h);

      // Edge row/col clues
      ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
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

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(gx, gy, gw, gh);

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r <= h; r++) {
        ctx.moveTo(gx, gy + r * cell + 0.5);
        ctx.lineTo(gx + gw, gy + r * cell + 0.5);
      }
      for (let c = 0; c <= w; c++) {
        ctx.moveTo(gx + c * cell + 0.5, gy);
        ctx.lineTo(gx + c * cell + 0.5, gy + gh);
      }
      ctx.stroke();

      // Error cells
      for (let i = 0; i < w * h; i++) {
        if (!st.cellError[i]) continue;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(gx + (i % w) * cell, gy + Math.floor(i / w) * cell, cell, cell);
      }

      // Hover preview
      if (hoverEdge >= 0 && !game.won && !lockedEdges[hoverEdge]) {
        const [a, b] = Tracks.edgeEndpoints(w, h, hoverEdge);
        const [x1, y1] = cellCenter(a, cell, gx, gy);
        const [x2, y2] = cellCenter(b, cell, gx, gy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = Math.max(7, cell * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Drawn railway tracks & crosses
      ctx.lineCap = 'round';
      for (let e = 0; e < total; e++) {
        const m = game.edges[e]!;
        if (m === 0) continue;
        const [a, b] = Tracks.edgeEndpoints(w, h, e);
        const [x1, y1] = cellCenter(a, cell, gx, gy);
        const [x2, y2] = cellCenter(b, cell, gx, gy);
        if (m === 1) {
          ctx.strokeStyle = game.won ? '#10b981' : lockedEdges[e] ? colors.ink : colors.accent;
          ctx.lineWidth = Math.max(4.2, cell * 0.14);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const r = Math.max(3.2, cell * 0.09);
          ctx.strokeStyle = colors.muted;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(mx - r, my - r);
          ctx.lineTo(mx + r, my + r);
          ctx.moveTo(mx + r, my - r);
          ctx.lineTo(mx - r, my + r);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // Start A and End B badges
      const drawStation = (idx: number, labelChar: string, fill: string) => {
        const [cx, cy] = cellCenter(idx, cell, gx, gy);
        const rad = Math.max(8, cell * 0.28);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(rad * 1.15)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelChar, cx, cy + 1);
      };
      drawStation(start, 'A', '#10b981');
      drawStation(end, 'B', '#ef4444');

      // Hint pulse
      if (hintEdge >= 0 && now - hintAt < 6000) {
        const [a, b] = Tracks.edgeEndpoints(w, h, hintEdge);
        const [x1, y1] = cellCenter(a, cell, gx, gy);
        const [x2, y2] = cellCenter(b, cell, gx, gy);
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(5, cell * 0.16) + pulse * 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(gx, gy, gw, gh);
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      hintEdge = -1;
      const e = hitEdge(x, y, width, height);
      const cellIdx = hitCell(x, y, width, height);
      const useCross = button === 2 || altMode;
      if (e >= 0) {
        dragCell = -1;
        return useCross ? game.toggleCross(e) : game.toggleTrack(e);
      }
      if (!useCross && cellIdx >= 0) dragCell = cellIdx;
      return false;
    },
    onPointerMove: (x, y, buttons, altMode, width, height) => {
      if (dragCell >= 0 && buttons !== 0 && !altMode && !game.won) {
        const cur = hitCell(x, y, width, height);
        if (cur >= 0 && cur !== dragCell) {
          const e = Tracks.edgeBetween(game.puzzle.width, game.puzzle.height, dragCell, cur);
          if (e >= 0) {
            dragCell = cur;
            return game.toggleTrack(e);
          }
        }
        return false;
      }
      hoverEdge = hitEdge(x, y, width, height);
      return false;
    },
    onPointerUp: () => { dragCell = -1; return false; },
    onPointerLeave: () => { hoverEdge = -1; dragCell = -1; },
    clearTransient: () => { hoverEdge = -1; dragCell = -1; hintEdge = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('tracks', () => [tracksGame()]);
