function mosaicGame(): Game {
  const storageKey = 'puzzle.mosaic.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Mosaic.Game.restore(savedObj.game) : null;

  let game = restored ?? new Mosaic.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;
  let dragMark: Mosaic.Mark | null = null;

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

  function preview(): HTMLElement {
    return svgPreviewById('mosaic');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'mosaic',
    title: tx => tx.mosaicTitle,
    intro: tx => tx.mosaicIntro,
    rules: tx => [tx.mosaicRules1, tx.mosaicRules2, tx.mosaicRules3],
    modeLabels: tx => [tx.mosaicModeA, tx.mosaicModeB],
    preview,
    resumable: () => !game.won && game.marks.some(Boolean),
    getInfo: tx => {
      const st = status();
      return {
        statLabel: tx.mosaicStat,
        statValue: `${st.satisfiedClues}/${st.totalClues}`,
        errorCount: st.errorCount,
        progressDone: st.satisfiedClues,
        progressTotal: st.totalClues,
        title: tx.mosaicReady,
        subtitle: tx.mosaicSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Mosaic.Game(diff, seed);
      hintIdx = -1;
    },
    reset: () => {
      game.reset();
      hintIdx = -1;
    },
    undo: () => {
      hintIdx = -1;
      return game.undo();
    },
    hint: tx => {
      const h = GridHints.mosaic(game);
      if (!h) return null;
      const intro = hintText(
        '数字统计本格和周围八格中的黑格，超出边界的不算。用数字减去已知黑格数，再和范围内的未定格数比较。',
        '數字統計本格和周圍八格中的黑格，超出邊界的不算。用數字減去已知黑格數，再和範圍內的未定格數比較。',
        'Each clue counts dark cells in its own square and the eight surrounding squares that are on the board. Subtract known dark cells and compare the remainder with the undecided cells.',
        '数字は自分のマスと周囲 8 マスのうち盤内にある黒マスの数です。確定した黒マスの数を引き、残りを未確定のマス数と比べましょう。');
      const action = h.on ? tx.mosaicHintDark : tx.mosaicHintLight;
      return puzzleShell.countHint(h, intro, action, visible => {
        hintIdx = visible ? h.index : -1;
        if (visible) hintAt = performance.now();
      }, () => game.setMark(h.index, h.on ? 1 : 2));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, clues } = game.puzzle;
      const st = status();

      const unkFill = colors.dark ? '#334155' : '#cfd8e3';
      const darkFill = colors.dark ? '#0f172a' : '#25323d';
      const lightFill = colors.dark ? '#e2e8f0' : '#ffffff';

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const m = game.marks[idx]!;
          ctx.fillStyle = m === 1 ? darkFill : m === 2 ? lightFill : unkFill;
          ctx.fillRect(x, y, cell, cell);

          if (idx === hoverIdx && !game.won) {
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.fillRect(x, y, cell, cell);
          }

          const clue = clues[idx]!;
          if (clue >= 0) {
            const cs = st.clueState[idx]!;
            ctx.fillStyle = cs === 2
              ? '#ef4444'
              : m === 1
                ? (cs === 1 ? 'rgba(248,250,252,0.42)' : '#f8fafc')
                : (cs === 1 ? 'rgba(30,41,59,0.4)' : '#1e293b');
            ctx.font = `700 ${Math.round(cell * 0.5)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)';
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
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);

      if (hintIdx >= 0 && puzzleShell.pulse(now, hintAt)) {
        const hr = Math.floor(hintIdx / w);
        const hc = hintIdx % w;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return 'none';
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return 'none';
      hintIdx = -1;
      const target: Mosaic.Mark = button === 2 || altMode ? 2 : 1;
      const next: Mosaic.Mark = game.marks[idx] === target ? 0 : target;
      dragMark = next;
      game.beginStroke();
      game.setMark(idx, next);
      return 'preview';
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      const hoverChanged = idx !== hoverIdx;
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0) {
        if (game.setMark(idx, dragMark)) return 'preview';
      }
      return hoverChanged ? 'select' : 'none';
    },
    onPointerUp: () => {
      dragMark = null;
      return game.endStroke(true) ? 'move' : 'select';
    },
    onPointerLeave: () => {
      hoverIdx = -1; dragMark = null;
      game.endStroke(false);
    },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('mosaic', () => [mosaicGame()]);
