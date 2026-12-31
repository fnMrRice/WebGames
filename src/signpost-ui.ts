function signpostGame(): Game {
  const storageKey = 'puzzle.signpost.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Signpost.Game.restore(savedObj.game) : null;

  let game = restored ?? new Signpost.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;

  let dragFrom = -1;
  let dragX = 0;
  let dragY = 0;
  let hintPair: { from: number; to: number } | null = null;
  let hintAt = 0;

  const CHAIN_LIGHT = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5'];
  const CHAIN_DARK = ['#1e3554', '#16432b', '#4d3914', '#4f1e36', '#35225c', '#502916'];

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

  function drawArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, dir: Signpost.Dir, color: string) {
    if (dir < 0) return;
    const [dr, dc] = PuzzleCore.DIRS8[dir]!;
    const ang = Math.atan2(dr, dc);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.8, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(r * 0.55, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.85, 0);
    ctx.lineTo(r * 0.15, -r * 0.52);
    ctx.lineTo(r * 0.15, r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function preview(): HTMLElement {
    return svgPreviewById('signpost');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'signpost',
    title: tx => tx.signpostTitle,
    intro: tx => tx.signpostIntro,
    rules: tx => [tx.signpostRules1, tx.signpostRules2, tx.signpostRules3],
    modeLabels: tx => [tx.signpostModeA, tx.signpostModeB],
    preview,
    resumable: () => !game.won && game.next.some(v => v >= 0),
    getInfo: tx => {
      const st = status();
      return {
        statLabel: tx.signpostStat,
        statValue: `${st.linkedCount}/${st.targetLinks}`,
        errorCount: st.errorCount,
        progressDone: st.linkedCount,
        progressTotal: st.targetLinks,
        title: tx.signpostReady,
        subtitle: tx.signpostSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Signpost.Game(diff, seed);
      dragFrom = -1;
      hintPair = null;
    },
    reset: () => {
      game.reset();
      dragFrom = -1;
      hintPair = null;
    },
    undo: () => {
      hintPair = null;
      return game.undo();
    },
    hint: tx => {
      const h = PathHints.signpost(game);
      if (!h) return null;
      hintPair = { from: h.from, to: h.to };
      hintAt = performance.now();
      if (h.kind === 'example') return h.reason + '\n' + (h.on
        ? hintText('此方案连接这两格。', '此方案連接這兩格。', 'This option links these cells.', 'この案では両マスをつなぎます。')
        : hintText('此方案断开这条连线。', '此方案斷開這條連線。', 'This option removes that link.', 'この案では線を外します。'));
      const action = h.on ? tx.signpostHintLink : tx.signpostHintUnlink;
      return h.reason + '\n' + action;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, dirs, givens } = game.puzzle;
      const st = status();
      const palette = colors.dark ? CHAIN_DARK : CHAIN_LIGHT;
      const raySet = dragFrom >= 0 ? new Set(Signpost.rayTargets(w, h, dragFrom, dirs[dragFrom]!)) : null;

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const i = r * w + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const cid = st.chainId[i]!;

          if (i === dragFrom) {
            ctx.fillStyle = colors.wash;
            ctx.fillRect(x, y, cell, cell);
          } else if (raySet && raySet.has(i)) {
            ctx.fillStyle = colors.dark ? 'rgba(96, 165, 250, 0.22)' : 'rgba(37, 99, 235, 0.14)';
            ctx.fillRect(x, y, cell, cell);
          } else if (cid >= 0) {
            ctx.fillStyle = palette[cid % palette.length]!;
            ctx.fillRect(x, y, cell, cell);
          }

          // Number (given or inferred)
          const num = givens[i]! > 0 ? givens[i]! : st.inferredNum[i]!;
          if (num > 0) {
            const isGiven = givens[i]! > 0;
            ctx.fillStyle = isGiven ? colors.ink : colors.accent;
            ctx.font = `${isGiven ? 800 : 700} ${Math.round(cell * 0.34)}px system-ui, sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(String(num), x + 6, y + 5);
          }

          // Direction arrow or goal star
          if (dirs[i]! >= 0) {
            const linked = game.next[i]! >= 0;
            drawArrow(
              ctx,
              x + cell * 0.62,
              y + cell * 0.64,
              cell * 0.2,
              dirs[i]!,
              linked ? colors.accent : colors.muted
            );
          } else {
            // Goal star
            ctx.fillStyle = '#f5b82e';
            ctx.font = `700 ${Math.round(cell * 0.38)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★', x + cell * 0.62, y + cell * 0.64);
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

      // Active drag rubber-band
      if (dragFrom >= 0 && !game.won) {
        const fx = ox + ((dragFrom % w) + 0.5) * cell;
        const fy = oy + (Math.floor(dragFrom / w) + 0.5) * cell;
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(dragX, dragY);
        ctx.stroke();
        ctx.restore();
      }

      // Hint highlight
      if (hintPair && puzzleShell.pulse(now, hintAt)) {
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        const fx = ox + ((hintPair.from % w) + 0.5) * cell;
        const fy = oy + (Math.floor(hintPair.from / w) + 0.5) * cell;
        const tx = ox + ((hintPair.to % w) + 0.5) * cell;
        const ty = oy + (Math.floor(hintPair.to / w) + 0.5) * cell;
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5 + pulse * 2;
        ctx.strokeRect(ox + (hintPair.from % w) * cell + 2, oy + Math.floor(hintPair.from / w) * cell + 2, cell - 4, cell - 4);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return 'none';
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return 'none';
      hintPair = null;
      if (button === 2 || altMode) {
        dragFrom = -1;
        return puzzleShell.move(game.unlink(idx));
      }
      if (game.puzzle.dirs[idx]! >= 0) {
        dragFrom = idx;
        dragX = x;
        dragY = y;
        return 'preview';
      }
      return 'none';
    },
    onPointerMove: (x, y, _buttons, _altMode, _width, _height) => {
      if (dragFrom >= 0) {
        dragX = x;
        dragY = y;
        return 'preview';
      }
      return 'none';
    },
    onPointerUp: (x, y, _button, _altMode, width, height) => {
      if (dragFrom < 0) return 'select';
      const from = dragFrom;
      dragFrom = -1;
      const to = hitCell(x, y, width, height);
      if (to < 0 || to === from) return 'select';
      return game.link(from, to) ? 'move' : 'select';
    },
    onPointerLeave: () => { dragFrom = -1; },
    clearTransient: () => { dragFrom = -1; hintPair = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('signpost', () => [signpostGame()]);
