function pearlGame(): Game {
  const storageKey = 'puzzle.pearl.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Pearl.Game.restore(savedObj.game) : null;

  let game = restored ?? new Pearl.Game('easy');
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
    const pad = 14;
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function cellCenter(idx: number, cell: number, ox: number, oy: number): [number, number] {
    const r = Math.floor(idx / game.puzzle.width);
    const c = idx % game.puzzle.width;
    return [ox + (c + 0.5) * cell, oy + (r + 0.5) * cell];
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return r * game.puzzle.width + c;
  }

  function hitEdge(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const { width: w, height: h } = game.puzzle;
    const total = Pearl.totalEdgeCount(w, h);
    const maxD = Math.max(12, cell * 0.34);
    let best = -1;
    let bestD = maxD;
    for (let e = 0; e < total; e++) {
      const [a, b] = Pearl.edgeEndpoints(w, h, e);
      const [x1, y1] = cellCenter(a, cell, ox, oy);
      const [x2, y2] = cellCenter(b, cell, ox, oy);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const d = Math.hypot(x - mx, y - my);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M15 15 L105 15 L105 105 L45 105 L45 75 L15 75 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="15" cy="15" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="105" cy="105" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="60" cy="15" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="105" cy="60" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="15" cy="45" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
    `);
  }

  return puzzleShell.register({
    id: 'pearl',
    title: tx => tx.pearlTitle,
    intro: tx => tx.pearlIntro,
    rules: tx => [tx.pearlRules1, tx.pearlRules2, tx.pearlRules3],
    modeLabels: tx => [tx.pearlModeA, tx.pearlModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.pearlStat,
        statValue: `${st.lineCount}/${st.targetLines}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.lineCount, st.targetLines),
        progressTotal: st.targetLines,
        title: tx.pearlReady,
        subtitle: tx.pearlSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Pearl.Game(diff, seed);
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
      return h.action === 'remove' ? tx.pearlHintRemove : tx.pearlHintLine;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, pearls } = game.puzzle;
      const st = game.status;
      const total = Pearl.totalEdgeCount(w, h);

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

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

      // Error cell highlights
      for (let i = 0; i < w * h; i++) {
        if (!st.cellError[i]) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
      }

      // Hover edge preview
      if (hoverEdge >= 0 && !game.won) {
        const [a, b] = Pearl.edgeEndpoints(w, h, hoverEdge);
        const [x1, y1] = cellCenter(a, cell, ox, oy);
        const [x2, y2] = cellCenter(b, cell, ox, oy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = Math.max(6, cell * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Drawn loop segments & crosses
      ctx.lineCap = 'round';
      for (let e = 0; e < total; e++) {
        const m = game.edges[e]!;
        if (m === 0) continue;
        const [a, b] = Pearl.edgeEndpoints(w, h, e);
        const [x1, y1] = cellCenter(a, cell, ox, oy);
        const [x2, y2] = cellCenter(b, cell, ox, oy);
        if (m === 1) {
          ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
          ctx.lineWidth = Math.max(3.8, cell * 0.11);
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

      // Hint pulse edge
      if (hintEdge >= 0 && now - hintAt < 6000) {
        const [a, b] = Pearl.edgeEndpoints(w, h, hintEdge);
        const [x1, y1] = cellCenter(a, cell, ox, oy);
        const [x2, y2] = cellCenter(b, cell, ox, oy);
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(5, cell * 0.14) + pulse * 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Pearls drawn on top of loop
      const pr = Math.max(7, cell * 0.27);
      for (let i = 0; i < w * h; i++) {
        const kind = pearls[i]!;
        if (kind === 0) continue;
        const [cx, cy] = cellCenter(i, cell, ox, oy);
        ctx.beginPath();
        ctx.arc(cx, cy, pr, 0, Math.PI * 2);
        if (kind === 1) {
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = st.cellError[i] ? '#ef4444' : '#1e293b';
          ctx.lineWidth = Math.max(2.2, cell * 0.06);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.strokeStyle = st.cellError[i] ? '#ef4444' : (colors.dark ? '#94a3b8' : '#0f172a');
          ctx.lineWidth = Math.max(2, cell * 0.05);
          ctx.stroke();
          // Subtle sheen on black pearl
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc(cx - pr * 0.28, cy - pr * 0.28, pr * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      hintEdge = -1;
      const e = hitEdge(x, y, width, height);
      const cellIdx = hitCell(x, y, width, height);
      const useCross = button === 2 || altMode;
      if (e >= 0) {
        dragCell = -1;
        return useCross ? game.toggleCross(e) : game.toggleLine(e);
      }
      if (!useCross && cellIdx >= 0) {
        dragCell = cellIdx;
      }
      return false;
    },
    onPointerMove: (x, y, buttons, altMode, width, height) => {
      if (dragCell >= 0 && buttons !== 0 && !altMode && !game.won) {
        const cur = hitCell(x, y, width, height);
        if (cur >= 0 && cur !== dragCell) {
          const e = game.edgeBetween(dragCell, cur);
          if (e >= 0) {
            dragCell = cur;
            return game.toggleLine(e);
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

registerBundle('pearl', () => [pearlGame()]);
