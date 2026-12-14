function loopyGame(): Game {
  const storageKey = 'puzzle.loopy.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Loopy.Game.restore(savedObj.game) : null;

  let game = restored ?? new Loopy.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverEdge = -1;
  let hintEdge = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 22;
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function edgeSegment(edge: number, cell: number, ox: number, oy: number): [number, number, number, number] {
    const { width: w, height: h } = game.puzzle;
    const hc = Loopy.hEdgeCount(w, h);
    if (edge < hc) {
      const r = Math.floor(edge / w);
      const c = edge % w;
      return [ox + c * cell, oy + r * cell, ox + (c + 1) * cell, oy + r * cell];
    }
    const idx = edge - hc;
    const vw = w + 1;
    const r = Math.floor(idx / vw);
    const c = idx % vw;
    return [ox + c * cell, oy + r * cell, ox + c * cell, oy + (r + 1) * cell];
  }

  function hitEdge(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const { width: w, height: h } = game.puzzle;
    const total = Loopy.totalEdgeCount(w, h);
    const maxDist = Math.max(12, cell * 0.34);
    let best = -1;
    let bestD = maxDist;

    for (let e = 0; e < total; e++) {
      const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
      // Distance to segment interior (avoid picking corner ambiguity)
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0.12, Math.min(0.88, ((x - x1) * dx + (y - y1) * dy) / len2));
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <path d="M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>
      <path d="M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="33.3" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">1</text>
      <g fill="var(--ink)">
        <circle cx="20" cy="20" r="3"/><circle cx="46.7" cy="20" r="3"/><circle cx="73.3" cy="20" r="3"/><circle cx="100" cy="20" r="3"/>
        <circle cx="20" cy="46.7" r="3"/><circle cx="46.7" cy="46.7" r="3"/><circle cx="73.3" cy="46.7" r="3"/><circle cx="100" cy="46.7" r="3"/>
        <circle cx="20" cy="73.3" r="3"/><circle cx="46.7" cy="73.3" r="3"/><circle cx="73.3" cy="73.3" r="3"/><circle cx="100" cy="73.3" r="3"/>
        <circle cx="20" cy="100" r="3"/><circle cx="46.7" cy="100" r="3"/><circle cx="73.3" cy="100" r="3"/><circle cx="100" cy="100" r="3"/>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'loopy',
    title: tx => tx.loopyTitle,
    intro: tx => tx.loopyIntro,
    rules: tx => [tx.loopyRules1, tx.loopyRules2, tx.loopyRules3],
    modeLabels: tx => [tx.loopyModeA, tx.loopyModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.loopyStat,
        statValue: `${st.lineCount}/${st.targetLines}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.lineCount, st.targetLines),
        progressTotal: st.targetLines,
        title: tx.loopyReady,
        subtitle: tx.loopySub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Loopy.Game(diff, seed);
      hintEdge = -1;
    },
    reset: () => {
      game.reset();
      hintEdge = -1;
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
      return h.action === 'remove'
        ? tx.loopyHintRemove
        : h.action === 'line'
          ? tx.loopyHintLine
          : tx.loopyHintCross;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, ox, oy } = layout(width, height);
      const { width: w, height: h, clues } = game.puzzle;
      const st = game.status;
      const total = Loopy.totalEdgeCount(w, h);

      // Subtle dashed base grid
      ctx.save();
      ctx.strokeStyle = colors.line;
      ctx.globalAlpha = colors.dark ? 0.38 : 0.55;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      for (let e = 0; e < total; e++) {
        if (game.edges[e] !== 0) continue;
        const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.restore();

      // Hovered edge preview
      if (hoverEdge >= 0 && !game.won) {
        const [x1, y1, x2, y2] = edgeSegment(hoverEdge, cell, ox, oy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = Math.max(6, cell * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Drawn loop lines & crosses
      ctx.lineCap = 'round';
      for (let e = 0; e < total; e++) {
        const mark = game.edges[e]!;
        if (mark === 0) continue;
        const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
        if (mark === 1) {
          ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
          ctx.lineWidth = Math.max(3.6, cell * 0.11);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else if (mark === 2) {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const r = Math.max(3.2, cell * 0.1);
          ctx.strokeStyle = colors.muted;
          ctx.globalAlpha = 0.7;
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
        const [x1, y1, x2, y2] = edgeSegment(hintEdge, cell, ox, oy);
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

      // Cell clues: bright by default, dimmed once satisfied, red on error
      ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const ci = r * w + c;
          const clue = clues[ci]!;
          if (clue === -1) continue;
          const cs = st.clueState[ci]!;
          ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
          ctx.globalAlpha = cs === 1 ? 0.36 : 1;
          ctx.fillText(String(clue), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
        }
      }
      ctx.globalAlpha = 1;

      // Grid dots (vertices)
      const vw = w + 1;
      const dotR = Math.max(2.8, cell * 0.08);
      for (let r = 0; r <= h; r++) {
        for (let c = 0; c <= w; c++) {
          const vi = r * vw + c;
          const err = st.vertexError[vi]!;
          ctx.fillStyle = err ? '#ef4444' : colors.ink;
          ctx.beginPath();
          ctx.arc(ox + c * cell, oy + r * cell, err ? dotR * 1.45 : dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const e = hitEdge(x, y, width, height);
      if (e < 0) return false;
      hintEdge = -1;
      const useCross = button === 2 || altMode;
      return useCross ? game.toggleCross(e) : game.toggleLine(e);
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

registerBundle('loopy', () => [loopyGame()]);
