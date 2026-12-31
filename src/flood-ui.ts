const floodGame = (): Game => {
  const SAVE_KEY = 'puzzle.flood.v1';

  const PALETTE = ['', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];

  let puzzle: Flood.FloodPuzzle = Flood.generate('easy');
  let grid: number[] = puzzle.initial.slice();
  let history: number[][] = [];
  let elapsed = 0;
  let hintColor = -1;
  let hintTimer = 0;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.grid) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Flood.generate(diff, raw.seed);
    if (raw.grid.length !== p.width * p.height) return false;
    puzzle = p;
    grid = raw.grid.map(v => (typeof v === 'number' && v >= 1 && v <= p.numColors ? v : 1));
    history = Array.isArray(raw.history)
      ? raw.history.filter(h => Array.isArray(h) && h.length === p.width * p.height) as number[][]
      : [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintColor = -1;
    return true;
  }

  loadSave();

  function pickColor(color: number): boolean {
    if (color < 1 || color > puzzle.numColors) return false;
    if (status().solved) return false;
    if (history.length >= puzzle.moveLimit) return false;
    if (grid[0] === color) return false;
    history.push(grid.slice());
    grid = Flood.applyFlood(puzzle.width, puzzle.height, grid, color);
    hintColor = -1;
    return true;
  }

  const status = puzzleShell.boardStatus(() => ({
    solved: Flood.isSolved(grid),
    region: Flood.getFloodRegion(puzzle.width, puzzle.height, grid),
  }));

  const controller: PuzzleController = {
    status,
    id: 'flood',
    title: tx => tx.floodTitle,
    intro: tx => tx.floodIntro,
    rules: tx => [tx.floodRules1, tx.floodRules2, tx.floodRules3],
    modeLabels: tx => [tx.floodModeA, tx.floodModeB],
    numberPad: () => puzzle.numColors,
    preview: () => svgPreviewById('flood'),
    resumable: () => !status().solved && history.length > 0,
    getInfo: tx => {
      const solved = status().solved;
      const moves = history.length;
      const out = !solved && moves >= puzzle.moveLimit;
      const done = status().region.reduce((sum, cell) => sum + cell, 0);
      return {
        statLabel: tx.floodStat,
        statValue: `${moves}/${puzzle.moveLimit}`,
        errorCount: out ? 1 : 0,
        progressDone: done,
        progressTotal: puzzle.width * puzzle.height,
        title: solved ? tx.won : out ? tx.floodOutOfMoves : tx.floodReady,
        subtitle: solved ? tx.wonSub.replace('{time}', '') : tx.floodSub,
        won: solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Flood.generate(diff, seed);
      grid = puzzle.initial.slice();
      history = [];
      elapsed = 0;
      hintColor = -1;
    },
    reset: () => {
      if (history.length === 0) return;
      grid = puzzle.initial.slice();
      history = [];
      hintColor = -1;
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      grid = prev;
      hintColor = -1;
      return true;
    },
    hint: tx => {
      if (status().solved) return null;
      const plan = Flood.analyzeColors(puzzle.width, puzzle.height, puzzle.numColors, grid);
      hintColor = plan.color;
      hintTimer = performance.now() + 2600;
      const why = hintText('比较两步内能连成的最大面积，同分优先第一步扩张多的颜色。',
        '比較兩步內能連成的最大面積，同分優先第一步擴張多的顏色。',
        'Maximize area within two moves. Break ties by first-move growth.',
        '2手以内の面積を最大にし、同じなら初手の拡大が大きい色を選びます。');
      const gain = plan.before + ' → #' + plan.color + ' → ' + plan.after +
        (plan.two > plan.after ? ' → #' + plan.follow + ' → ' + plan.two : '');
      return why + '\n' + gain + '\n' + tx.floodHintPick.replace('{n}', String(plan.color));
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      if (button !== 0) return 'none';
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const ox = Math.floor((w - cell * puzzle.width) / 2);
      const oy = Math.floor((h - cell * puzzle.height) / 2);
      const c = Math.floor((x - ox) / cell);
      const r = Math.floor((y - oy) / cell);
      if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width) return 'none';
      return puzzleShell.move(pickColor(grid[r * puzzle.width + c]!));
    },
    onDigit: (digit) => puzzleShell.move(pickColor(digit)),
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const bw = cell * puzzle.width;
      const bh = cell * puzzle.height;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bh) / 2);

      const reg = status().region;

      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const idx = r * puzzle.width + c;
          const col = grid[idx]!;
          const x = ox + c * cell;
          const y = oy + r * cell;
          ctx.fillStyle = PALETTE[col]!;
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);

          if (hintColor === col && !reg[idx] && puzzleShell.highlight(now, hintTimer)) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
          }
        }
      }

      // Draw crisp white outline around current flooded territory
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const idx = r * puzzle.width + c;
          if (!reg[idx]) continue;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (c + 1 < puzzle.width && !reg[idx + 1]) {
            ctx.beginPath(); ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); ctx.stroke();
          }
          if (r + 1 < puzzle.height && !reg[idx + puzzle.width]) {
            ctx.beginPath(); ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); ctx.stroke();
          }
          if (c > 0 && !reg[idx - 1]) {
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + cell); ctx.stroke();
          }
          if (r > 0 && !reg[idx - puzzle.width]) {
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + cell, y); ctx.stroke();
          }
        }
      }

      // Subtle color index numbers on first occurrence of each color for accessibility
      ctx.font = `700 ${Math.max(10, Math.round(cell * 0.36))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const idx = r * puzzle.width + c;
          if (reg[idx]) continue;
          ctx.fillText(String(grid[idx]), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
        }
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey: SAVE_KEY,
    snapshot: () => ({ difficulty: puzzle.difficulty, seed: puzzle.seed, grid, history }),
  };

  return puzzleShell.register(controller);
};

registerBundle('flood', () => [floodGame()]);
