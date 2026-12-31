function magnetsGame(): Game {
  const storageKey = 'puzzle.magnets.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Magnets.Game.restore(savedObj.game) : null;

  let game = restored ?? new Magnets.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverSlot = -1;
  let hintSlot = -1;
  let hintAt = 0;

  function layout(width: number, height: number) {
    const pad = 10;
    const cols = game.puzzle.width + 2;
    const rows = game.puzzle.height + 2;
    const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
    const totalW = cell * cols;
    const totalH = cell * rows;
    const ox = Math.floor((width - totalW) / 2);
    const oy = Math.floor((height - totalH) / 2);
    return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
  }

  function hitSlot(x: number, y: number, width: number, height: number): number {
    const { cell, gx, gy } = layout(width, height);
    const c = Math.floor((x - gx) / cell);
    const r = Math.floor((y - gy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return game.puzzle.cellSlot[r * game.puzzle.width + c]!;
  }

  function preview(): HTMLElement {
    return svgPreviewById('magnets');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'magnets',
    title: tx => tx.magnetsTitle,
    intro: tx => tx.magnetsIntro,
    rules: tx => [tx.magnetsRules1, tx.magnetsRules2, tx.magnetsRules3],
    modeLabels: tx => [tx.magnetsModeA, tx.magnetsModeB],
    preview,
    resumable: () => !game.won && game.marks.some(Boolean),
    getInfo: tx => {
      const st = status();
      return {
        statLabel: tx.magnetsStat,
        statValue: `${st.magnetCount}/${st.targetMagnets}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.magnetCount, st.targetMagnets),
        progressTotal: st.targetMagnets,
        title: tx.magnetsReady,
        subtitle: tx.magnetsSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Magnets.Game(diff, seed);
      hoverSlot = hintSlot = -1;
    },
    reset: () => {
      game.reset();
      hoverSlot = hintSlot = -1;
    },
    undo: () => {
      hintSlot = -1;
      return game.undo();
    },
    hint: tx => {
      const h = GridHints.magnets(game);
      if (!h) return null;
      const intro = hintText(
        '每个槽都可以是 +−、−+ 或中性。分别核对每行每列还缺几个正极和负极，并排除让同极上下或左右相邻的摆法。',
        '每個槽都可以是 +−、−+ 或中性。分別核對每行每列還缺幾個正極和負極，並排除讓同極上下或左右相鄰的擺法。',
        'Try +−, −+ or neutral in each slot. Check the remaining positive and negative totals in each row and column. Like poles cannot touch horizontally or vertically.',
        '各枠で +−、−+、中性を考えます。行と列ごとに正極と負極の残りの数を調べ、同じ極が上下左右に隣り合う配置を除きます。');
      const action = h.target === 3 ? hintText('将此槽标为中性 ××。', '將此槽標為中性 ××。',
        'Mark this slot as neutral ××.', 'この枠は中性の ×× にします。') : tx.magnetsHintSet;
      return puzzleShell.countHint(h, intro, action, visible => {
        hintSlot = visible ? h.slotId : -1;
        if (visible) hintAt = performance.now();
      }, () => game.setSlot(h.slotId, h.target));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
      const { width: w, height: h, slots, rowPos, rowNeg, colPos, colNeg } = game.puzzle;
      const st = status();

      // Perimeter + / - counts
      ctx.font = `700 ${Math.round(cell * 0.36)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const drawClue = (txt: string, state: 0 | 1 | 2, cx: number, cy: number, pos: boolean) => {
        ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? colors.muted : (pos ? '#e05252' : '#3b82f6');
        ctx.globalAlpha = state === 1 ? 0.42 : 1;
        ctx.fillText(txt, cx, cy);
      };
      for (let c = 0; c < w; c++) {
        drawClue(`+${colPos[c]!}`, st.colPosState[c]!, gx + (c + 0.5) * cell, oy + cell * 0.52, true);
        drawClue(`−${colNeg[c]!}`, st.colNegState[c]!, gx + (c + 0.5) * cell, gy + gh + cell * 0.48, false);
      }
      for (let r = 0; r < h; r++) {
        drawClue(`+${rowPos[r]!}`, st.rowPosState[r]!, ox + cell * 0.5, gy + (r + 0.5) * cell, true);
        drawClue(`−${rowNeg[r]!}`, st.rowNegState[r]!, gx + gw + cell * 0.5, gy + (r + 0.5) * cell, false);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(gx, gy, gw, gh);

      // Draw slots
      for (const sl of slots) {
        const m = game.marks[sl.id]!;
        const ra = Math.floor(sl.a / w), ca = sl.a % w;
        const rb = Math.floor(sl.b / w), cb = sl.b % w;
        const x = gx + Math.min(ca, cb) * cell;
        const y = gy + Math.min(ra, rb) * cell;
        const sw = (Math.abs(ca - cb) + 1) * cell;
        const sh = (Math.abs(ra - rb) + 1) * cell;

        if (m === 1 || m === 2) {
          for (const cellIdx of [sl.a, sl.b]) {
            const cr = Math.floor(cellIdx / w), cc = cellIdx % w;
            const p = Magnets.poleAt(sl, m, cellIdx);
            const cx = gx + cc * cell;
            const cy = gy + cr * cell;
            ctx.fillStyle = p === 1
              ? (colors.dark ? '#992b2b' : '#ef4444')
              : (colors.dark ? '#1d4ed8' : '#3b82f6');
            ctx.fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
            ctx.fillStyle = '#ffffff';
            ctx.font = `800 ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
            ctx.fillText(p === 1 ? '+' : '−', cx + cell / 2, cy + cell / 2 + 1);
            if (st.cellError[cellIdx]) {
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 3;
              ctx.strokeRect(cx + 3, cy + 3, cell - 6, cell - 6);
            }
          }
        } else if (m === 3) {
          ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(x + 2, y + 2, sw - 4, sh - 4);
          ctx.fillStyle = colors.muted;
          ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
          ctx.fillText('×', x + sw / 2, y + sh / 2 + 1);
        } else if (sl.id === hoverSlot && !game.won) {
          ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.045)';
          ctx.fillRect(x + 2, y + 2, sw - 4, sh - 4);
        }

        // Bold slot outline
        ctx.strokeStyle = sl.id === hoverSlot && !game.won ? colors.accent : colors.ink;
        ctx.lineWidth = sl.id === hoverSlot && !game.won ? 2.6 : 2;
        ctx.strokeRect(x + 1, y + 1, sw - 2, sh - 2);
      }

      // Hint pulse
      if (hintSlot >= 0 && puzzleShell.pulse(now, hintAt)) {
        const sl = slots[hintSlot]!;
        const ra = Math.floor(sl.a / w), ca = sl.a % w;
        const rb = Math.floor(sl.b / w), cb = sl.b % w;
        const x = gx + Math.min(ca, cb) * cell;
        const y = gy + Math.min(ra, rb) * cell;
        const sw = (Math.abs(ca - cb) + 1) * cell;
        const sh = (Math.abs(ra - rb) + 1) * cell;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.2 + pulse * 2;
        ctx.strokeRect(x + 2, y + 2, sw - 4, sh - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return 'none';
      const sid = hitSlot(x, y, width, height);
      if (sid < 0) return 'none';
      hintSlot = -1;
      const useNeutral = button === 2 || altMode;
      return puzzleShell.move(useNeutral ? game.toggleNeutral(sid) : game.cycleSlot(sid));
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      const next = hitSlot(x, y, width, height);
      if (next === hoverSlot) return 'none';
      hoverSlot = next;
      return 'select';
    },
    onPointerLeave: () => { hoverSlot = -1; },
    clearTransient: () => { hoverSlot = -1; hintSlot = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('magnets', () => [magnetsGame()]);
