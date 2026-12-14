function bridgesGame(): Game {
  const storageKey = 'puzzle.bridges.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Bridges.Game.restore(savedObj.game) : null;

  let game = restored ?? new Bridges.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;

  let hoverEdge = -1;
  let dragFromIsland = -1;
  let dragX = 0;
  let dragY = 0;
  let hintEdge = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 26;
    const w = game.puzzle.width;
    const h = game.puzzle.height;
    const step = Math.floor(Math.min((width - pad * 2) / Math.max(1, w - 1), (height - pad * 2) / Math.max(1, h - 1)));
    const bw = step * (w - 1);
    const bh = step * (h - 1);
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    const radius = Math.max(11, Math.min(22, step * 0.36));
    return { step, ox, oy, radius };
  }

  function islandCenter(id: number, step: number, ox: number, oy: number): [number, number] {
    const isl = game.puzzle.islands[id]!;
    return [ox + isl.c * step, oy + isl.r * step];
  }

  function hitIsland(x: number, y: number, width: number, height: number): number {
    const { step, ox, oy, radius } = layout(width, height);
    const limit = radius * 1.25;
    for (const isl of game.puzzle.islands) {
      const [ix, iy] = islandCenter(isl.id, step, ox, oy);
      if (Math.hypot(x - ix, y - iy) <= limit) return isl.id;
    }
    return -1;
  }

  function hitChannel(x: number, y: number, width: number, height: number): number {
    const { step, ox, oy, radius } = layout(width, height);
    const maxD = Math.max(13, step * 0.32);
    let best = -1;
    let bestD = maxD;
    for (const edge of game.puzzle.edges) {
      const [x1, y1] = islandCenter(edge.a, step, ox, oy);
      const [x2, y2] = islandCenter(edge.b, step, ox, oy);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const proj = ((x - x1) * dx + (y - y1) * dy) / len;
      if (proj < radius * 0.6 || proj > len - radius * 0.6) continue;
      const px = x1 + (dx / len) * proj;
      const py = y1 + (dy / len) * proj;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) {
        bestD = d;
        best = edge.id;
      }
    }
    return best;
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <line x1="28" y1="28" x2="92" y2="28" stroke="var(--accent)" stroke-width="2.8"/>
      <line x1="28" y1="35" x2="92" y2="35" stroke="var(--accent)" stroke-width="2.8"/>
      <line x1="28" y1="31.5" x2="28" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <line x1="92" y1="31.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <line x1="28" y1="88.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <circle cx="28" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="92" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="28" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="92" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <text x="28" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
      <text x="92" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
      <text x="28" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
      <text x="92" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
    `);
  }

  return puzzleShell.register({
    id: 'bridges',
    title: tx => tx.bridgesTitle,
    intro: tx => tx.bridgesIntro,
    rules: tx => [tx.bridgesRules1, tx.bridgesRules2, tx.bridgesRules3],
    modeLabels: tx => [tx.bridgesModeA, tx.bridgesModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      const allSat = st.islandState.every(s => s === 1);
      const subtitle = allSat && !st.connected && st.errorCount === 0
        ? tx.bridgesDisconnected
        : tx.bridgesSub;
      return {
        statLabel: tx.bridgesStat,
        statValue: `${st.totalBridges}/${st.targetBridges}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.totalBridges, st.targetBridges),
        progressTotal: st.targetBridges,
        title: tx.bridgesReady,
        subtitle,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Bridges.Game(diff, seed);
      hintEdge = -1;
      dragFromIsland = -1;
    },
    reset: () => {
      game.reset();
      hintEdge = -1;
      dragFromIsland = -1;
    },
    undo: () => {
      hintEdge = -1;
      return game.undo();
    },
    hint: tx => {
      const h = game.hint();
      if (!h) return null;
      hintEdge = h.edgeId;
      hintAt = performance.now();
      return h.target < game.bridges[h.edgeId]!
        ? tx.bridgesHintRemove
        : tx.bridgesHintAdd.replace('{n}', String(h.target));
    },
    draw: (ctx, width, height, colors, now) => {
      const { step, ox, oy, radius } = layout(width, height);
      const st = game.status;

      // Subtle guide grid dots
      ctx.fillStyle = colors.line;
      ctx.globalAlpha = colors.dark ? 0.25 : 0.4;
      for (let r = 0; r < game.puzzle.height; r++) {
        for (let c = 0; c < game.puzzle.width; c++) {
          ctx.beginPath();
          ctx.arc(ox + c * step, oy + r * step, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Hover channel preview
      if (hoverEdge >= 0 && !game.won && !game.isBlocked(hoverEdge)) {
        const edge = game.puzzle.edges[hoverEdge]!;
        const [x1, y1] = islandCenter(edge.a, step, ox, oy);
        const [x2, y2] = islandCenter(edge.b, step, ox, oy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = Math.max(8, radius * 0.65);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Active drag rubber-band
      if (dragFromIsland >= 0 && !game.won) {
        const [x1, y1] = islandCenter(dragFromIsland, step, ox, oy);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(dragX, dragY);
        ctx.stroke();
        ctx.restore();
      }

      // Built bridges
      for (const edge of game.puzzle.edges) {
        const cnt = game.bridges[edge.id]!;
        if (cnt === 0) continue;
        const [x1, y1] = islandCenter(edge.a, step, ox, oy);
        const [x2, y2] = islandCenter(edge.b, step, ox, oy);
        ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
        ctx.lineWidth = Math.max(2.6, radius * 0.18);
        ctx.lineCap = 'round';

        if (cnt === 1) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else {
          const offset = Math.max(3.2, radius * 0.22);
          const nx = edge.dir === 'h' ? 0 : offset;
          const ny = edge.dir === 'h' ? offset : 0;
          ctx.beginPath();
          ctx.moveTo(x1 - nx, y1 - ny);
          ctx.lineTo(x2 - nx, y2 - ny);
          ctx.moveTo(x1 + nx, y1 + ny);
          ctx.lineTo(x2 + nx, y2 + ny);
          ctx.stroke();
        }
      }

      // Hint pulse channel
      if (hintEdge >= 0 && now - hintAt < 6000) {
        const edge = game.puzzle.edges[hintEdge]!;
        const [x1, y1] = islandCenter(edge.a, step, ox, oy);
        const [x2, y2] = islandCenter(edge.b, step, ox, oy);
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 5 + pulse * 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Islands
      ctx.font = `700 ${Math.round(radius * 1.05)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const isl of game.puzzle.islands) {
        const [ix, iy] = islandCenter(isl.id, step, ox, oy);
        const state = st.islandState[isl.id]!;
        const isDragSrc = dragFromIsland === isl.id;

        ctx.fillStyle = state === 1
          ? (colors.dark ? '#14532d' : '#dcfce7')
          : state === 2
            ? (colors.dark ? '#7f1d1d' : '#fee2e2')
            : colors.surface;
        ctx.strokeStyle = isDragSrc
          ? colors.accent
          : state === 1
            ? '#16a34a'
            : state === 2
              ? '#ef4444'
              : colors.ink;
        ctx.lineWidth = isDragSrc ? 3 : 2.2;

        ctx.beginPath();
        ctx.arc(ix, iy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? (colors.dark ? '#86efac' : '#15803d') : colors.ink;
        ctx.fillText(String(isl.req), ix, iy + 1);
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      hintEdge = -1;
      const isl = hitIsland(x, y, width, height);
      if (isl >= 0) {
        dragFromIsland = isl;
        dragX = x;
        dragY = y;
        return false;
      }
      const ch = hitChannel(x, y, width, height);
      if (ch < 0) return false;
      const dir: 1 | -1 = button === 2 || altMode ? -1 : 1;
      const res = game.cycleEdge(ch, dir);
      if (res === 'blocked') {
        const loc = (document.documentElement.lang as Locale) in puzzlesText
          ? (document.documentElement.lang as Locale) : 'en';
        puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
        tone(180);
        return false;
      }
      return res === 'ok';
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      if (dragFromIsland >= 0) {
        dragX = x;
        dragY = y;
        return false;
      }
      hoverEdge = hitChannel(x, y, width, height);
      return false;
    },
    onPointerUp: (x, y, button, altMode, width, height) => {
      if (dragFromIsland < 0) return false;
      const from = dragFromIsland;
      dragFromIsland = -1;
      const to = hitIsland(x, y, width, height);
      if (to < 0 || to === from) return false;
      const eid = game.findEdge(from, to);
      if (eid < 0) return false;
      const dir: 1 | -1 = button === 2 || altMode ? -1 : 1;
      const res = game.cycleEdge(eid, dir);
      if (res === 'blocked') {
        const loc = (document.documentElement.lang as Locale) in puzzlesText
          ? (document.documentElement.lang as Locale) : 'en';
        puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
        tone(180);
        return false;
      }
      return res === 'ok';
    },
    onPointerLeave: () => {
      hoverEdge = -1;
      dragFromIsland = -1;
    },
    clearTransient: () => { hoverEdge = -1; dragFromIsland = -1; hintEdge = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('bridges', () => [bridgesGame()]);
