function rectanglesGame(): Game {
  const storageKey = 'puzzle.rectangles.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Rectangles.Game.restore(savedObj.game) : null;

  let game = restored ?? new Rectangles.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;

  let dragStart: { r: number; c: number } | null = null;
  let dragCur: { r: number; c: number } | null = null;
  let hintRect: Rectangles.Rect | null = null;
  let hintAt = 0;

  const LIGHT_FILLS = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5', '#ccfbf1'];
  const DARK_FILLS = ['#1e3a5f', '#14532d', '#5c4314', '#5b1f3b', '#3b2467', '#5c2d16', '#134e4a'];

  function layout(width: number, height: number) {
    const pad = 12;
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function hitRC(x: number, y: number, width: number, height: number): { r: number; c: number } | null {
    const { cell, ox, oy } = layout(width, height);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return null;
    return { r, c };
  }

  function preview(): HTMLElement {
    return svgPreviewById('rectangles');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'rectangles',
    title: tx => tx.rectanglesTitle,
    intro: tx => tx.rectanglesIntro,
    rules: tx => [tx.rectanglesRules1, tx.rectanglesRules2, tx.rectanglesRules3],
    modeLabels: tx => [tx.rectanglesModeA, tx.rectanglesModeB],
    preview,
    resumable: () => !game.won && game.rects.length > 0,
    getInfo: tx => {
      const st = status();
      return {
        statLabel: tx.rectanglesStat,
        statValue: `${st.coveredCells}/${st.totalCells}`,
        errorCount: st.errorCount,
        progressDone: st.coveredCells,
        progressTotal: st.totalCells,
        title: tx.rectanglesReady,
        subtitle: tx.rectanglesSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Rectangles.Game(diff, seed);
      dragStart = dragCur = null;
      hintRect = null;
    },
    reset: () => {
      game.reset();
      dragStart = dragCur = null;
      hintRect = null;
    },
    undo: () => {
      hintRect = null;
      return game.undo();
    },
    hint: tx => {
      const h = GridHints.rectangles(game);
      if (!h) return null;
      const intro = hintText(
        '先把数字拆成几组长和宽。每个矩形只能含一个数字，再看哪些画法能让每格恰好被覆盖一次。',
        '先把數字拆成幾組長和寬。每個矩形只能含一個數字，再看哪些畫法能讓每格恰好被覆蓋一次。',
        'Try each pair of side lengths whose product is the clue. Keep rectangles with just one clue and check how each cell can be covered exactly once.',
        '数字を縦と横の長さの積に分けます。数字を一つだけ含む長方形のうち、各マスを重ならずに覆える組み合わせを考えましょう。');
      const action = tx.rectanglesHint.replace('{n}', String(h.area));
      return puzzleShell.countHint(h, intro, action, visible => {
        hintRect = visible ? h.rect : null;
        if (visible) hintAt = performance.now();
      }, () => game.addRect(h.rect));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, clues } = game.puzzle;
      const st = status();

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      // Draw placed rectangles
      const palette = colors.dark ? DARK_FILLS : LIGHT_FILLS;
      for (let i = 0; i < game.rects.length; i++) {
        const rect = game.rects[i]!;
        const ok = st.rectValid[i]!;
        const x = ox + rect.c1 * cell;
        const y = oy + rect.r1 * cell;
        const rw = (rect.c2 - rect.c1 + 1) * cell;
        const rh = (rect.r2 - rect.r1 + 1) * cell;
        ctx.fillStyle = ok ? palette[(rect.r1 * 5 + rect.c1 * 3 + i) % palette.length]! : 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(x, y, rw, rh);
      }

      // Base thin grid lines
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

      // Placed rectangle bold borders
      for (let i = 0; i < game.rects.length; i++) {
        const rect = game.rects[i]!;
        const ok = st.rectValid[i]!;
        const x = ox + rect.c1 * cell;
        const y = oy + rect.r1 * cell;
        const rw = (rect.c2 - rect.c1 + 1) * cell;
        const rh = (rect.r2 - rect.r1 + 1) * cell;
        ctx.strokeStyle = ok ? colors.ink : '#ef4444';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
      }

      // Active drag rubber-band
      if (dragStart && dragCur && !game.won) {
        const r1 = Math.min(dragStart.r, dragCur.r);
        const c1 = Math.min(dragStart.c, dragCur.c);
        const r2 = Math.max(dragStart.r, dragCur.r);
        const c2 = Math.max(dragStart.c, dragCur.c);
        const x = ox + c1 * cell;
        const y = oy + r1 * cell;
        const rw = (c2 - c1 + 1) * cell;
        const rh = (r2 - r1 + 1) * cell;
        ctx.save();
        ctx.fillStyle = colors.wash;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(x, y, rw, rh);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
        ctx.restore();
      }

      // Hint pulse rect
      if (hintRect && puzzleShell.pulse(now, hintAt)) {
        const x = ox + hintRect.c1 * cell;
        const y = oy + hintRect.r1 * cell;
        const rw = (hintRect.c2 - hintRect.c1 + 1) * cell;
        const rh = (hintRect.r2 - hintRect.r1 + 1) * cell;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.strokeRect(x + 2, y + 2, rw - 4, rh - 4);
        ctx.restore();
      }

      // Clues
      ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colors.ink;
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const v = clues[r * w + c]!;
          if (v > 0) ctx.fillText(String(v), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
        }
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return 'none';
      const rc = hitRC(x, y, width, height);
      if (!rc) return 'none';
      hintRect = null;
      if (button === 2 || altMode) {
        dragStart = dragCur = null;
        return puzzleShell.move(game.removeAt(rc.r, rc.c));
      }
      dragStart = rc;
      dragCur = rc;
      return 'preview';
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      if (!dragStart || buttons === 0) return 'none';
      const rc = hitRC(x, y, width, height);
      if (!rc || (dragCur?.r === rc.r && dragCur?.c === rc.c)) return 'none';
      dragCur = rc;
      return 'preview';
    },
    onPointerUp: () => {
      if (!dragStart || !dragCur) {
        dragStart = dragCur = null;
        return 'select';
      }
      const rect: Rectangles.Rect = {
        r1: Math.min(dragStart.r, dragCur.r),
        c1: Math.min(dragStart.c, dragCur.c),
        r2: Math.max(dragStart.r, dragCur.r),
        c2: Math.max(dragStart.c, dragCur.c),
      };
      dragStart = dragCur = null;
      return game.addRect(rect) ? 'move' : 'select';
    },
    onPointerLeave: () => { dragStart = dragCur = null; },
    clearTransient: () => { dragStart = dragCur = null; hintRect = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('rectangles', () => [rectanglesGame()]);
