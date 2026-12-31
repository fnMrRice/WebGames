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
    return svgPreviewById('dominosa');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'dominosa',
    title: tx => tx.dominosaTitle,
    intro: tx => tx.dominosaIntro,
    rules: tx => [tx.dominosaRules1, tx.dominosaRules2, tx.dominosaRules3],
    modeLabels: tx => [tx.dominosaModeA, tx.dominosaModeB],
    preview,
    resumable: () => !game.won && (game.partner.some(p => p >= 0) || game.barriers.size > 0),
    getInfo: tx => {
      const st = status();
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
      const h = GridHints.dominosa(game);
      if (!h) return null;
      const intro = hintText(
        '列出上下或左右相邻的点数组合，交换顺序仍算同一种骨牌。每种骨牌只用一次，每格也只能参与一次配对。',
        '列出上下或左右相鄰的點數組合，交換順序仍算同一種骨牌。每種骨牌只用一次，每格也只能參與一次配對。',
        'List the pairs of numbers on horizontal or vertical neighbors. Reversing a pair gives the same domino. Use each domino and cover each cell exactly once.',
        '上下左右に隣り合う数字の組を探します。順序が逆でも同じドミノです。各種類を一度ずつ使い、各マスを一度だけ覆います。');
      const action = h.on ? tx.dominosaHintPair : tx.dominosaHintSplit;
      return puzzleShell.countHint(h, intro, action, visible => {
        hintEdge = visible ? { a: h.a, b: h.b } : null;
        if (visible) hintAt = performance.now();
      }, () => (game.partner[h.a] === h.b) !== h.on && game.togglePair(h.a, h.b));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, grid } = game.puzzle;
      const st = status();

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
      if (hintEdge && puzzleShell.pulse(now, hintAt)) {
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
      if (game.won) return 'none';
      const seam = hitSeam(x, y, width, height);
      if (!seam) return 'none';
      hintEdge = null;
      const useBarrier = button === 2 || altMode;
      return puzzleShell.move(useBarrier ? game.toggleBarrier(seam.a, seam.b) : game.togglePair(seam.a, seam.b));
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      const next = hitSeam(x, y, width, height);
      if (next?.a === hoverEdge?.a && next?.b === hoverEdge?.b) return 'none';
      hoverEdge = next;
      return 'select';
    },
    onPointerLeave: () => { hoverEdge = null; },
    clearTransient: () => { hoverEdge = null; hintEdge = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('dominosa', () => [dominosaGame()]);
