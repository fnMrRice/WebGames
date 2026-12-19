function nonogramGames(): Game[] {
  const modeKeys: Record<Nonogram.Mode, string> = {
    mono: 'nonogram.mono.v1',
    color: 'nonogram.color.v1',
  };
  const legacyKey = 'nonogram.v1';
  const prefsKey = 'nonogram.prefs.v1';
  const solvedKey = 'nonogram.solved.v1';

  const root = get('#nonogram');
  const board = get('#nonoBoard');
  const canvas = get<HTMLCanvasElement>('#nonoCanvas');
  const ctx = canvas.getContext('2d')!;
  const overlay = get('#nonoOverlay');
  const paletteWrap = get('#nonoPaletteWrap');
  const paletteEl = get('#nonoPalette');

  const locale = () => document.documentElement.lang as Locale;
  const text = () => nonogramText[locale()];

  const savedPrefs = read(prefsKey);
  let autoCross = !isObject(savedPrefs) || savedPrefs.autoCross !== false;
  let dragLock = !isObject(savedPrefs) || savedPrefs.dragLock !== false;
  const savePrefs = () => save(prefsKey, { autoCross, dragLock });

  const savedSolved = read(solvedKey);
  const solvedIds = new Set<string>(
    Array.isArray(savedSolved) ? savedSolved.filter((x): x is string => typeof x === 'string') : []
  );
  const saveSolved = () => save(solvedKey, [...solvedIds]);

  const puzzlesOf = (mode: Nonogram.Mode) => Nonogram.PUZZLES.filter(p => p.mode === mode);

  interface ModeSlot {
    game: Nonogram.Game;
    randSize: Nonogram.Size;
    randColors: number;
    randDensity: Nonogram.Density;
  }

  function loadSlot(mode: Nonogram.Mode): ModeSlot {
    const raw = read(modeKeys[mode]) ?? read(legacyKey);
    const restored = isObject(raw) ? Nonogram.Game.restore(raw.game, Nonogram.findPuzzle) : null;
    const valid = restored && restored.puzzle.mode === mode ? restored : null;
    const game = valid ?? new Nonogram.Game(puzzlesOf(mode)[0]!);
    if (!valid && autoCross) game.fillZeroLines();
    return {
      game,
      randSize: game.puzzle.size,
      randColors: mode === 'color' ? Math.max(2, game.puzzle.palette.length) : 1,
      randDensity: Nonogram.parseRandomId(game.puzzle.id)?.density ?? 'medium',
    };
  }

  const slots: Record<Nonogram.Mode, ModeSlot> = {
    mono: loadSlot('mono'),
    color: loadSlot('color'),
  };

  let currentMode: Nonogram.Mode = 'mono';
  let game = slots.mono.game;
  let tool: 'fill' | 'cross' = 'fill';
  let activeColor = 1;
  let focusRow = 0;
  let focusCol = 0;
  let keyboardFocus = false;
  let hoverRow = -1;
  let hoverCol = -1;

  // Hint pulse animation state
  let hintCell = -1;
  let hintUntil = 0;

  // Canvas layout metrics in CSS pixels
  let layout = {
    cssW: 400,
    cssH: 400,
    clueW: 96,
    clueH: 96,
    gridX: 96,
    gridY: 96,
    cell: 30,
    totalW: 246,
    totalH: 246,
  };

  // Viewport zoom & pan state
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3;
  let zoom = 1;
  let panX = 0;
  let panY = 0;

  // Mouse chord (left + right button) pan state
  let mousePanning = false;
  let chordCooldown = false;
  let panLastX = 0;
  let panLastY = 0;

  // Mobile two-finger pinch zoom & pan state
  const activeTouches = new Map<number, { x: number; y: number }>();
  let pinchActive = false;
  let pinchCooldown = false;
  let pinchDist = 0;
  let pinchMidX = 0;
  let pinchMidY = 0;

  // Drag painting state
  let dragging = false;
  let dragPointerId = -1;
  let dragValue = 0;
  let dragStartR = -1;
  let dragStartC = -1;
  let dragAxis: 'none' | 'row' | 'col' = 'none';
  let dragEdits = new Map<number, number>();
  let dragOriginCells: number[] = [];

  function resetViewport() {
    zoom = 1;
    panX = 0;
    panY = 0;
    mousePanning = false;
    chordCooldown = false;
    pinchActive = false;
    pinchCooldown = false;
    activeTouches.clear();
    canvas.classList.remove('panning');
  }

  const slot = () => slots[currentMode];

  function contrastInk(hex: string): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#16201d' : '#ffffff';
  }

  function resumable(mode: Nonogram.Mode) {
    const { game } = slots[mode];
    return !game.won && game.hasProgress();
  }

  function persist(mode = currentMode) {
    save(modeKeys[mode], { game: slots[mode].game.toJSON(), resumable: resumable(mode) });
  }

  window.addEventListener('pagehide', () => { if (!root.hidden) persist(); });

  function selectPuzzle(puzzle: Nonogram.Puzzle) {
    closeModal();
    const s = slot();
    game = s.game = new Nonogram.Game(puzzle);
    if (autoCross) game.fillZeroLines();
    activeColor = 1;
    tool = 'fill';
    focusRow = focusCol = 0;
    hoverRow = hoverCol = -1;
    hintCell = -1;
    resetViewport();
    persist();
    render();
  }

  function nextPuzzleInMode(mode: Nonogram.Mode): Nonogram.Puzzle {
    const list = puzzlesOf(mode);
    const curIdx = list.findIndex(p => p.id === slots[mode].game.puzzle.id);
    for (let offset = 1; offset <= list.length; offset++) {
      const candidate = list[(curIdx + offset) % list.length]!;
      if (!solvedIds.has(candidate.id)) return candidate;
    }
    return list[(curIdx + 1) % list.length]!;
  }

  function onWin() {
    if (!Nonogram.isRandomPuzzle(game.puzzle.id)) {
      solvedIds.add(game.puzzle.id);
      saveSolved();
    }
    tone(523.25, 0);
    tone(659.25, 0.1);
    tone(783.99, 0.2);
    tone(1046.5, 0.32);
  }

  // ---------------------------------------------------------------------------
  // Canvas rendering
  // ---------------------------------------------------------------------------
  function roundRectPath(x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function readThemeTokens() {
    const cs = getComputedStyle(document.body);
    const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
    const dark = document.body.dataset.mode === 'dark';
    return {
      dark,
      surface: v('--surface', dark ? '#1b2024' : '#ffffff'),
      key: v('--key', dark ? '#242b30' : '#eff5f2'),
      wash: v('--wash', dark ? '#223632' : '#e8f3ee'),
      accent: v('--accent', '#18765f'),
      deep: v('--deep', '#125e4c'),
      ink: v('--ink', dark ? '#eef3f1' : '#1b2c28'),
      muted: v('--muted', dark ? '#98aaa4' : '#5c706a'),
      grid: v('--grid', dark ? '#7e938c' : '#374c46'),
      line: v('--line', dark ? '#3a4642' : '#bdc9c4'),
    };
  }

  function computeLayout(cssW: number, cssH: number) {
    const n = game.width;
    const maxRowClues = Math.max(1, ...game.rowClues.map(c => c.length));
    const maxColClues = Math.max(1, ...game.colClues.map(c => c.length));
    const pad = 4;
    const usable = Math.max(120, Math.min(cssW, cssH) - pad * 2);

    // Cap per-cell size so small/medium boards stay compact and crisp (comparable to Minesweeper's 38px tiles)
    const maxCell = n <= 5 ? 44 : n <= 10 ? 34 : 28;
    const clueScale = 0.66;
    const rowUnits = Math.max(2.1, maxRowClues * clueScale + 0.35);
    const colUnits = Math.max(2.1, maxColClues * clueScale + 0.35);

    const fitCell = Math.min(usable / (n + rowUnits), usable / (n + colUnits));
    const cell = Math.max(12, Math.floor(Math.min(maxCell, fitCell)));
    const clueW = Math.floor(rowUnits * cell);
    const clueH = Math.floor(colUnits * cell);
    const gridW = cell * n;
    const gridH = cell * n;
    const totalW = clueW + gridW;
    const totalH = clueH + gridH;
    const offsetX = Math.floor((cssW - totalW) / 2);
    const offsetY = Math.floor((cssH - totalH) / 2);
    layout = {
      cssW,
      cssH,
      clueW,
      clueH,
      gridX: offsetX + clueW,
      gridY: offsetY + clueH,
      cell,
      totalW,
      totalH,
    };
  }

  function clampPan() {
    if (zoom < MIN_ZOOM) zoom = MIN_ZOOM;
    const scaledW = layout.totalW * zoom;
    const scaledH = layout.totalH * zoom;
    const keepX = Math.min(72, Math.min(scaledW, layout.cssW) * 0.25);
    const keepY = Math.min(72, Math.min(scaledH, layout.cssH) * 0.25);
    const maxX = Math.max(0, (layout.cssW + scaledW) / 2 - keepX);
    const maxY = Math.max(0, (layout.cssH + scaledH) / 2 - keepY);
    panX = Math.max(-maxX, Math.min(maxX, panX));
    panY = Math.max(-maxY, Math.min(maxY, panY));
  }

  function screenToBoard(screenX: number, screenY: number): { x: number; y: number } {
    const cx = layout.cssW / 2;
    const cy = layout.cssH / 2;
    return {
      x: (screenX - cx - panX) / zoom + cx,
      y: (screenY - cy - panY) / zoom + cy,
    };
  }

  function zoomAt(nextZoom: number, screenX: number, screenY: number) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    const pt = screenToBoard(screenX, screenY);
    const cx = layout.cssW / 2;
    const cy = layout.cssH / 2;
    zoom = clamped;
    panX = screenX - cx - (pt.x - cx) * zoom;
    panY = screenY - cy - (pt.y - cy) * zoom;
    clampPan();
    drawCanvas();
  }

  function drawCanvas() {
    if (root.hidden) return;
    const rect = board.getBoundingClientRect();
    const cssW = Math.floor(rect.width);
    const cssH = Math.floor(rect.height);
    if (cssW < 40 || cssH < 40) return;

    const dpr = window.devicePixelRatio || 1;
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    computeLayout(cssW, cssH);
    clampPan();
    const { clueW, clueH, gridX, gridY, cell } = layout;
    const n = game.width;
    const gridW = cell * n;
    const gridH = cell * n;
    const leftX = gridX - clueW;
    const topY = gridY - clueH;
    const tk = readThemeTokens();
    const m = text();
    const isColor = currentMode === 'color';
    const activeR = !game.won ? (hoverRow >= 0 ? hoverRow : (keyboardFocus ? focusRow : -1)) : -1;
    const activeC = !game.won ? (hoverCol >= 0 ? hoverCol : (keyboardFocus ? focusCol : -1)) : -1;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    // Apply viewport zoom & pan centered on canvas
    if (zoom !== 1 || panX !== 0 || panY !== 0) {
      ctx.translate(cssW / 2 + panX, cssH / 2 + panY);
      ctx.scale(zoom, zoom);
      ctx.translate(-cssW / 2, -cssH / 2);
    }

    // Outer rounded board backdrop
    ctx.save();
    roundRectPath(leftX, topY, clueW + gridW, clueH + gridH, 10);
    ctx.clip();

    // Base backgrounds
    ctx.fillStyle = tk.key;
    ctx.fillRect(leftX, topY, clueW + gridW, clueH + gridH);
    ctx.fillStyle = tk.surface;
    ctx.fillRect(gridX, gridY, gridW, gridH);

    // Active row / col highlight bands
    if (activeR >= 0) {
      ctx.fillStyle = tk.wash;
      ctx.fillRect(leftX, gridY + activeR * cell, clueW + gridW, cell);
    }
    if (activeC >= 0) {
      ctx.fillStyle = tk.wash;
      ctx.fillRect(gridX + activeC * cell, topY, cell, clueH + gridH);
    }

    // Corner info (size + mode)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cornerCx = leftX + clueW / 2;
    const cornerCy = topY + clueH / 2;
    ctx.fillStyle = tk.accent;
    ctx.font = `700 ${Math.max(11, Math.min(18, Math.floor(clueW * 0.19)))}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(`${n}×${n}`, cornerCx, cornerCy - Math.min(10, clueH * 0.1));
    ctx.fillStyle = tk.muted;
    ctx.font = `600 ${Math.max(10, Math.min(13, Math.floor(clueW * 0.13)))}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(isColor ? m.color : m.mono, cornerCx, cornerCy + Math.min(11, clueH * 0.12));

    // Row & column clue numbers
    const monoFill = tk.dark ? tk.accent : tk.deep;
    const numFontSize = Math.max(9, Math.min(15, Math.floor(cell * 0.44)));

    const drawStrike = (cx: number, cy: number, halfW: number, color: string) => {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.6, numFontSize * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.lineTo(cx + halfW, cy);
      ctx.stroke();
      ctx.restore();
    };

    // Column clues
    for (let c = 0; c < n; c++) {
      const clues = game.colClues[c]!;
      const status = game.colStatus(c);
      const cx = gridX + c * cell + cell / 2;
      const count = Math.max(1, clues.length);
      const slotH = Math.min(cell * 0.72, (clueH - 8) / count);
      const badgeW = Math.min(cell - 4, Math.max(numFontSize + 5, slotH * 0.92));
      const badgeH = Math.min(slotH - 2, badgeW);

      if (clues.length === 0) {
        const cy = gridY - slotH / 2 - 2;
        ctx.globalAlpha = status.complete ? 0.42 : 0.7;
        ctx.fillStyle = tk.muted;
        ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText('0', cx, cy);
        ctx.globalAlpha = 1;
        if (status.complete) drawStrike(cx, cy, Math.max(5, numFontSize * 0.46), tk.muted);
      } else {
        for (let k = 0; k < clues.length; k++) {
          const clue = clues[k]!;
          const idxFromBottom = clues.length - 1 - k;
          const cy = gridY - 4 - idxFromBottom * slotH - slotH / 2;
          const matched = status.complete || status.flags[k];
          const fontSize = Math.min(numFontSize, Math.floor(badgeH * 0.85));
          const textStr = String(clue.count);
          ctx.globalAlpha = matched ? 0.42 : 1;
          let strikeColor = tk.ink;
          if (isColor) {
            const hex = game.puzzle.palette[clue.color - 1]!.hex;
            ctx.fillStyle = hex;
            roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
            ctx.fill();
            strikeColor = contrastInk(hex);
            ctx.fillStyle = strikeColor;
          } else {
            ctx.fillStyle = tk.ink;
          }
          ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
          ctx.fillText(textStr, cx, cy + 0.5);
          ctx.globalAlpha = 1;
          if (matched) {
            const halfW = isColor
              ? Math.max(5, badgeW * 0.42)
              : Math.max(5, Math.min(cell * 0.36, ctx.measureText(textStr).width * 0.65 + 2));
            drawStrike(cx, cy + 0.5, halfW, strikeColor);
          }
        }
      }
    }

    // Row clues
    for (let r = 0; r < n; r++) {
      const clues = game.rowClues[r]!;
      const status = game.rowStatus(r);
      const cy = gridY + r * cell + cell / 2;
      const count = Math.max(1, clues.length);
      const slotW = Math.min(cell * 0.72, (clueW - 8) / count);
      const badgeH = Math.min(cell - 4, Math.max(numFontSize + 5, slotW * 0.92));
      const badgeW = Math.min(slotW - 2, badgeH);

      if (clues.length === 0) {
        const cx = gridX - slotW / 2 - 2;
        ctx.globalAlpha = status.complete ? 0.42 : 0.7;
        ctx.fillStyle = tk.muted;
        ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText('0', cx, cy + 0.5);
        ctx.globalAlpha = 1;
        if (status.complete) drawStrike(cx, cy + 0.5, Math.max(5, numFontSize * 0.46), tk.muted);
      } else {
        for (let k = 0; k < clues.length; k++) {
          const clue = clues[k]!;
          const idxFromRight = clues.length - 1 - k;
          const cx = gridX - 4 - idxFromRight * slotW - slotW / 2;
          const matched = status.complete || status.flags[k];
          const fontSize = Math.min(numFontSize, Math.floor(badgeW * 0.85));
          const textStr = String(clue.count);
          ctx.globalAlpha = matched ? 0.42 : 1;
          let strikeColor = tk.ink;
          if (isColor) {
            const hex = game.puzzle.palette[clue.color - 1]!.hex;
            ctx.fillStyle = hex;
            roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
            ctx.fill();
            strikeColor = contrastInk(hex);
            ctx.fillStyle = strikeColor;
          } else {
            ctx.fillStyle = tk.ink;
          }
          ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
          ctx.fillText(textStr, cx, cy + 0.5);
          ctx.globalAlpha = 1;
          if (matched) {
            const halfW = isColor
              ? Math.max(5, badgeW * 0.42)
              : Math.max(5, Math.min(slotW * 0.44, ctx.measureText(textStr).width * 0.65 + 2));
            drawStrike(cx, cy + 0.5, halfW, strikeColor);
          }
        }
      }
    }

    // Cells (filled pixels & crosses)
    const now = performance.now();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const idx = game.index(r, c);
        const val = game.cells[idx]!;
        const x = gridX + c * cell;
        const y = gridY + r * cell;
        if (val > 0) {
          ctx.fillStyle = isColor ? (game.puzzle.palette[val - 1]?.hex ?? monoFill) : monoFill;
          if (game.won) {
            ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
          } else {
            const inset = cell >= 20 ? 1.5 : 0.75;
            roundRectPath(x + inset, y + inset, cell - inset * 2, cell - inset * 2, Math.min(4, cell * 0.14));
            ctx.fill();
          }
        } else if (val === Nonogram.CROSS && !game.won) {
          const padX = cell * 0.28;
          ctx.strokeStyle = tk.muted;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = Math.max(1.5, cell * 0.075);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x + padX, y + padX);
          ctx.lineTo(x + cell - padX, y + cell - padX);
          ctx.moveTo(x + cell - padX, y + padX);
          ctx.lineTo(x + padX, y + cell - padX);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Hint highlight pulse
        if (idx === hintCell && now < hintUntil) {
          const alpha = Math.max(0, (hintUntil - now) / 700);
          ctx.strokeStyle = '#f5c418';
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Grid & clue divider lines (hidden on win inside grid for crisp pixel art reveal)
    for (let i = 1; i < n; i++) {
      const major = i % 5 === 0;
      const x = gridX + i * cell + 0.5;
      const y = gridY + i * cell + 0.5;

      // Clue strip dividers
      ctx.strokeStyle = major ? tk.grid : tk.line;
      ctx.lineWidth = major ? 1.8 : 0.8;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, gridY);
      ctx.moveTo(leftX, y);
      ctx.lineTo(gridX, y);
      ctx.stroke();

      // Main grid lines
      if (!game.won) {
        ctx.strokeStyle = major ? tk.grid : tk.line;
        ctx.lineWidth = major ? 2 : 0.9;
        ctx.beginPath();
        ctx.moveTo(x, gridY);
        ctx.lineTo(x, gridY + gridH);
        ctx.moveTo(gridX, y);
        ctx.lineTo(gridX + gridW, y);
        ctx.stroke();
      }
    }

    // Bold axes separating clues from grid
    ctx.strokeStyle = game.won ? tk.accent : tk.grid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gridX, topY);
    ctx.lineTo(gridX, gridY + gridH);
    ctx.moveTo(leftX, gridY);
    ctx.lineTo(gridX + gridW, gridY);
    ctx.stroke();

    // Keyboard focus ring
    if (keyboardFocus && !game.won) {
      const fx = gridX + focusCol * cell;
      const fy = gridY + focusRow * cell;
      ctx.strokeStyle = tk.accent;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(fx + 1.5, fy + 1.5, cell - 3, cell - 3);
    }

    ctx.restore(); // end clip

    // Outer border stroke
    ctx.strokeStyle = game.won ? tk.accent : tk.grid;
    ctx.lineWidth = 2;
    roundRectPath(leftX + 1, topY + 1, clueW + gridW - 2, clueH + gridH - 2, 10);
    ctx.stroke();

    ctx.restore();

    if (hintCell >= 0 && now < hintUntil) {
      requestAnimationFrame(drawCanvas);
    }
  }

  // ---------------------------------------------------------------------------
  // Pointer & keyboard interaction on canvas
  // ---------------------------------------------------------------------------
  function hitTest(clientX: number, clientY: number): { r: number; c: number } | null {
    const rect = canvas.getBoundingClientRect();
    const pt = screenToBoard(clientX - rect.left, clientY - rect.top);
    const c = Math.floor((pt.x - layout.gridX) / layout.cell);
    const r = Math.floor((pt.y - layout.gridY) / layout.cell);
    if (r < 0 || r >= game.height || c < 0 || c >= game.width) return null;
    return { r, c };
  }

  function cancelDrag() {
    if (!dragging) return;
    dragging = false;
    dragPointerId = -1;
    for (let i = 0; i < dragOriginCells.length; i++) game.cells[i] = dragOriginCells[i]!;
    dragEdits.clear();
    drawCanvas();
  }

  function paintCellDuringDrag(r: number, c: number) {
    if (dragLock && dragAxis === 'none' && (r !== dragStartR || c !== dragStartC)) {
      dragAxis = Math.abs(r - dragStartR) >= Math.abs(c - dragStartC) ? 'col' : 'row';
    }
    const targetR = dragAxis === 'row' ? dragStartR : r;
    const targetC = dragAxis === 'col' ? dragStartC : c;
    const idx = game.index(targetR, targetC);
    hoverRow = targetR;
    hoverCol = targetC;
    if (dragEdits.get(idx) === dragValue) {
      drawCanvas();
      return;
    }
    dragEdits.set(idx, dragValue);
    game.cells[idx] = dragValue;
    drawCanvas();
  }

  function commitDrag() {
    if (!dragging) return;
    dragging = false;
    dragPointerId = -1;
    if (dragEdits.size === 0) return;
    for (let i = 0; i < dragOriginCells.length; i++) game.cells[i] = dragOriginCells[i]!;
    const batch = [...dragEdits.entries()].map(([index, value]) => ({ index, value }));
    dragEdits.clear();
    const wasWon = game.won;
    const changes = game.applyBatch(batch, autoCross);
    if (changes.length > 0) {
      if (game.won && !wasWon) onWin();
      else tone(dragValue === Nonogram.CROSS ? 340 : dragValue === Nonogram.EMPTY ? 280 : 520);
      persist();
    }
    render();
  }

  function readPinchMetrics() {
    const pts = [...activeTouches.values()];
    const a = pts[0]!;
    const b = pts[1]!;
    return {
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
  }

  // Wheel zoom (desktop & trackpad pinch)
  canvas.addEventListener('wheel', e => {
    if (dialog.open) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016));
    zoomAt(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (dialog.open) return;

    // Mobile touch tracking for 2-finger pinch zoom & pan
    if (e.pointerType === 'touch') {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture?.(e.pointerId);
      if (activeTouches.size >= 2) {
        cancelDrag();
        pinchActive = true;
        pinchCooldown = true;
        const m = readPinchMetrics();
        pinchDist = m.dist;
        pinchMidX = m.midX;
        pinchMidY = m.midY;
        return;
      }
      if (pinchCooldown) return;
    }

    // Desktop mouse: left + right buttons pressed simultaneously OR middle button => pan mode
    if (e.pointerType === 'mouse' && ((e.buttons & 3) === 3 || e.button === 1)) {
      e.preventDefault();
      cancelDrag();
      mousePanning = true;
      if ((e.buttons & 3) === 3) chordCooldown = true;
      panLastX = e.clientX;
      panLastY = e.clientY;
      canvas.classList.add('panning');
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }
    if (e.pointerType === 'mouse' && chordCooldown) return;

    if (game.won) return;
    if (e.button !== 0 && e.button !== 2) return;
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    keyboardFocus = false;
    focusRow = hit.r;
    focusCol = hit.c;
    const idx = game.index(hit.r, hit.c);
    const cur = game.cells[idx]!;
    const isCrossAction = e.button === 2 || tool === 'cross';
    if (isCrossAction) {
      dragValue = cur === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
    } else {
      const targetColor = currentMode === 'mono' ? 1 : activeColor;
      dragValue = cur === targetColor ? Nonogram.EMPTY : targetColor;
    }
    dragging = true;
    dragPointerId = e.pointerId;
    dragStartR = hit.r;
    dragStartC = hit.c;
    dragAxis = 'none';
    dragOriginCells = [...game.cells];
    dragEdits.clear();
    canvas.setPointerCapture?.(e.pointerId);
    paintCellDuringDrag(hit.r, hit.c);
  };

  canvas.onpointermove = e => {
    // Handle active two-finger pinch zoom & pan
    if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinchActive && activeTouches.size >= 2) {
        const m = readPinchMetrics();
        const rect = canvas.getBoundingClientRect();
        panX += m.midX - pinchMidX;
        panY += m.midY - pinchMidY;
        if (pinchDist > 8 && m.dist > 8) {
          zoomAt(zoom * (m.dist / pinchDist), m.midX - rect.left, m.midY - rect.top);
        } else {
          clampPan();
          drawCanvas();
        }
        pinchDist = m.dist;
        pinchMidX = m.midX;
        pinchMidY = m.midY;
        return;
      }
      if (pinchCooldown) return;
    }

    // Handle desktop left + right mouse chord pan or middle-button pan
    if (e.pointerType === 'mouse') {
      if ((e.buttons & 3) === 3 || (mousePanning && (e.buttons & 4) !== 0)) {
        if (!mousePanning) {
          cancelDrag();
          mousePanning = true;
          if ((e.buttons & 3) === 3) chordCooldown = true;
          panLastX = e.clientX;
          panLastY = e.clientY;
          canvas.classList.add('panning');
        } else {
          panX += e.clientX - panLastX;
          panY += e.clientY - panLastY;
          panLastX = e.clientX;
          panLastY = e.clientY;
          clampPan();
          drawCanvas();
        }
        return;
      }
      if (mousePanning) {
        mousePanning = false;
        canvas.classList.remove('panning');
      }
      if (chordCooldown) {
        if (e.buttons === 0) chordCooldown = false;
        return;
      }
    }

    const hit = hitTest(e.clientX, e.clientY);
    if (dragging && e.pointerId === dragPointerId) {
      if (hit) paintCellDuringDrag(hit.r, hit.c);
      return;
    }
    const nr = hit ? hit.r : -1;
    const nc = hit ? hit.c : -1;
    if (nr !== hoverRow || nc !== hoverCol) {
      hoverRow = nr;
      hoverCol = nc;
      drawCanvas();
    }
  };

  function endPointer(e: PointerEvent) {
    if (e.pointerType === 'touch') {
      activeTouches.delete(e.pointerId);
      if (activeTouches.size < 2) pinchActive = false;
      if (activeTouches.size === 0) pinchCooldown = false;
    }
    if (e.pointerType === 'mouse') {
      if (mousePanning && (e.buttons & 3) !== 3) {
        mousePanning = false;
        canvas.classList.remove('panning');
      }
      if (chordCooldown && e.buttons === 0) chordCooldown = false;
    }
    if (dragging && e.pointerId === dragPointerId) commitDrag();
  }

  canvas.onpointerup = endPointer;
  canvas.onpointercancel = e => {
    if (dragging && e.pointerId === dragPointerId) cancelDrag();
    endPointer(e);
  };
  canvas.onpointerleave = () => {
    if (!dragging && !mousePanning && (hoverRow !== -1 || hoverCol !== -1)) {
      hoverRow = hoverCol = -1;
      drawCanvas();
    }
  };

  canvas.onfocus = () => { keyboardFocus = true; drawCanvas(); };
  canvas.onblur = () => { keyboardFocus = false; drawCanvas(); };
  canvas.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || dialog.open) return;
    const key = e.key.toLowerCase();
    const w = game.width;
    const h = game.height;
    keyboardFocus = true;
    if (key === 'arrowleft') focusCol = (focusCol - 1 + w) % w;
    else if (key === 'arrowright') focusCol = (focusCol + 1) % w;
    else if (key === 'arrowup') focusRow = (focusRow - 1 + h) % h;
    else if (key === 'arrowdown') focusRow = (focusRow + 1) % h;
    else if (key === ' ' || key === 'enter') {
      e.preventDefault();
      if (game.won) return;
      const idx = game.index(focusRow, focusCol);
      const target = tool === 'cross' ? Nonogram.CROSS : (currentMode === 'mono' ? 1 : activeColor);
      const next = game.cells[idx] === target ? Nonogram.EMPTY : target;
      const wasWon = game.won;
      if (game.setCell(idx, next, autoCross).length > 0) {
        if (game.won && !wasWon) onWin();
        else tone(next === Nonogram.CROSS ? 340 : 520);
        persist();
        render();
      }
      return;
    } else if (key === 'x') {
      e.preventDefault();
      if (game.won) return;
      const idx = game.index(focusRow, focusCol);
      const next = game.cells[idx] === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
      if (game.setCell(idx, next, autoCross).length > 0) {
        tone(340);
        persist();
        render();
      }
      return;
    } else if (key === 'z') {
      e.preventDefault();
      doUndo();
      return;
    } else if (key >= '1' && key <= '9') {
      const colorIdx = Number(key);
      if (currentMode === 'color' && colorIdx <= game.puzzle.palette.length) {
        e.preventDefault();
        activeColor = colorIdx;
        tool = 'fill';
        render();
      }
      return;
    } else {
      return;
    }
    e.preventDefault();
    drawCanvas();
  };

  // Redraw automatically on resize or theme change
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => { if (!root.hidden) drawCanvas(); }).observe(board);
  }
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => { if (!root.hidden) drawCanvas(); }).observe(document.body, {
      attributes: true,
      attributeFilter: ['style', 'data-mode'],
    });
  }

  // ---------------------------------------------------------------------------
  // Actions, dialogs, and controls
  // ---------------------------------------------------------------------------
  function doUndo() {
    if (game.undo()) {
      tone(300);
      persist();
      render();
    }
  }

  function doHint() {
    if (game.won) return;
    const step = game.nextHint();
    modal(text().hint);
    paragraph(explainNonogramHint(game, step, locale()));
    if ('problem' in step) return;
    if (autoCross) paragraph(text().autoCrossHelp);
    action(text().applyHint, () => {
      closeModal();
      game.setCell(step.index, step.value, autoCross);
      hintCell = step.index;
      hintUntil = performance.now() + 700;
      if (game.won) onWin();
      else tone(680);
      persist();
      render();
    });
    action(t.cancel, closeModal, false);
  }

  function doReset() {
    if (!game.hasProgress()) return;
    modal(text().reset);
    paragraph(text().confirmReset);
    action(text().reset, () => {
      closeModal();
      game.reset();
      if (autoCross) game.fillZeroLines();
      hintCell = -1;
      persist();
      render();
    });
    action(t.cancel, closeModal, false);
  }

  function renderPalette() {
    const isColor = currentMode === 'color';
    paletteWrap.hidden = !isColor;
    if (!isColor) return;
    const color = button('nonoColor');
    const hex = game.puzzle.palette[activeColor - 1]!.hex;
    color.style.background = hex;
    color.style.color = contrastInk(hex);
    color.textContent = String(activeColor);
    label('nonoColor', text().palette + ' · ' + text().colorN.replace('{n}', String(activeColor)));
    paletteEl.setAttribute('aria-label', text().palette);
    renderSwatches(paletteEl);
  }

  function renderSwatches(target: HTMLElement) {
    target.replaceChildren();
    game.puzzle.palette.forEach((c, idx) => {
      const colorNum = idx + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nono-swatch';
      btn.style.background = c.hex;
      btn.style.color = contrastInk(c.hex);
      btn.textContent = String(colorNum);
      btn.setAttribute('aria-pressed', String(tool === 'fill' && activeColor === colorNum));
      btn.setAttribute('aria-label', text().colorN.replace('{n}', String(colorNum)));
      btn.onclick = () => {
        if (target !== paletteEl) closeModal();
        activeColor = colorNum;
        tool = 'fill';
        render();
      };
      target.append(btn);
    });
  }

  function buildMiniArt(puzzle: Nonogram.Puzzle): HTMLElement {
    const box = document.createElement('div');
    box.className = 'nono-thumb';
    if (!solvedIds.has(puzzle.id)) {
      const q = document.createElement('span');
      q.className = 'nono-thumb-q';
      q.textContent = '?';
      box.append(q);
      return box;
    }
    const grid = document.createElement('div');
    grid.className = 'nono-thumb-grid';
    grid.style.setProperty('--n', String(puzzle.size));
    const decoded = Nonogram.decodeGrid(puzzle);
    for (const v of decoded) {
      const px = document.createElement('span');
      if (v > 0) {
        px.style.background = puzzle.mode === 'mono' ? 'var(--deep)' : puzzle.palette[v - 1]!.hex;
      }
      grid.append(px);
    }
    box.append(grid);
    return box;
  }

  function openGallery() {
    const m = text();
    const modePuzzles = puzzlesOf(currentMode);
    const modeSolvedCount = modePuzzles.filter(p => solvedIds.has(p.id)).length;
    modal(m.gallery + ' · ' + (currentMode === 'color' ? m.colorTitle : m.title));
    let filterSize: 0 | Nonogram.Size = 0;
    type FilterCat = 'all' | 'animal' | 'food' | 'nature' | 'object' | 'symbol';
    let filterCat: FilterCat = 'all';

    const catOrder: readonly ('animal' | 'food' | 'nature' | 'object' | 'symbol')[] = [
      'animal', 'food', 'nature', 'object', 'symbol',
    ];
    const catLabels: Record<'animal' | 'food' | 'nature' | 'object' | 'symbol', string> = {
      animal: m.catAnimal,
      food: m.catFood,
      nature: m.catNature,
      object: m.catObject,
      symbol: m.catSymbol,
    };

    const wrap = document.createElement('div');
    wrap.className = 'nono-gallery';
    content.append(wrap);

    function drawGallery() {
      wrap.replaceChildren();
      const top = document.createElement('div');
      top.className = 'nono-gallery-top';

      const sizeFilters = document.createElement('div');
      sizeFilters.className = 'nono-filters';
      const sizes: readonly (0 | Nonogram.Size)[] = [0, 5, 10, 15];
      for (const sz of sizes) {
        const b = document.createElement('button');
        b.textContent = sz === 0 ? m.allSizes : `${sz}×${sz}`;
        b.setAttribute('aria-pressed', String(filterSize === sz));
        b.onclick = () => { filterSize = sz; drawGallery(); };
        sizeFilters.append(b);
      }

      const stats = document.createElement('span');
      stats.className = 'nono-gallery-stats';
      stats.textContent = `${m.solved} ${modeSolvedCount} / ${modePuzzles.length}`;
      top.append(sizeFilters, stats);

      const catFilters = document.createElement('div');
      catFilters.className = 'nono-filters';
      for (const cat of ['all', ...catOrder] as const) {
        const b = document.createElement('button');
        b.textContent = cat === 'all' ? m.allCategories : catLabels[cat];
        b.setAttribute('aria-pressed', String(filterCat === cat));
        b.onclick = () => { filterCat = cat; drawGallery(); };
        catFilters.append(b);
      }

      const scroll = document.createElement('div');
      scroll.className = 'nono-gallery-scroll';
      const loc = locale();
      const visibleCats = filterCat === 'all' ? catOrder : [filterCat];

      for (const cat of visibleCats) {
        const groupList = modePuzzles.filter(p => p.category === cat && (filterSize === 0 || p.size === filterSize));
        if (groupList.length === 0) continue;

        const section = document.createElement('div');
        section.className = 'nono-group';
        const header = document.createElement('div');
        header.className = 'nono-group-header';
        const title = document.createElement('b');
        title.textContent = catLabels[cat];
        const groupSolved = groupList.filter(p => solvedIds.has(p.id)).length;
        const countEl = document.createElement('small');
        countEl.textContent = `${groupSolved} / ${groupList.length}`;
        header.append(title, countEl);

        const grid = document.createElement('div');
        grid.className = 'nono-gallery-grid';
        for (const p of groupList) {
          const solved = solvedIds.has(p.id);
          const card = document.createElement('button');
          card.className = 'nono-card' + (p.id === game.puzzle.id ? ' current' : '') + (solved ? ' solved' : '');
          card.append(buildMiniArt(p));
          const name = document.createElement('span');
          name.className = 'nono-card-name';
          name.textContent = solved ? p.names[loc] : `${m.mystery} #${modePuzzles.indexOf(p) + 1}`;
          const meta = document.createElement('span');
          meta.className = 'nono-card-meta';
          meta.textContent = `${p.size}×${p.size}`;
          if (p.mode === 'color') {
            const dots = document.createElement('span');
            dots.className = 'nono-dots';
            for (const col of p.palette) {
              const dot = document.createElement('i');
              dot.style.background = col.hex;
              dots.append(dot);
            }
            meta.append(dots);
          }
          card.append(name, meta);
          if (solved) {
            const badge = document.createElement('span');
            badge.className = 'nono-solved-badge';
            badge.innerHTML = '<svg><use href="#check"/></svg>';
            card.append(badge);
          }
          card.onclick = () => selectPuzzle(p);
          grid.append(card);
        }

        section.append(header, grid);
        scroll.append(section);
      }

      wrap.append(top, catFilters, scroll);
    }

    drawGallery();
  }

  function renderSettings(container: HTMLElement) {
    const m = text();
    const box = document.createElement('div');
    box.className = 'mine-pref';

    const makeToggle = (labelText: string, helpText: string, checked: boolean, onChange: (v: boolean) => void) => {
      const row = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.onchange = () => { onChange(input.checked); savePrefs(); };
      row.append(labelText, input);
      const help = document.createElement('small');
      help.textContent = helpText;
      box.append(row, help);
    };

    makeToggle(m.autoCross, m.autoCrossHelp, autoCross, v => {
      autoCross = v;
      if (v && game.fillZeroLines()) {
        persist();
        drawCanvas();
      }
    });
    makeToggle(m.dragLock, m.dragLockHelp, dragLock, v => { dragLock = v; });
    container.append(box);
  }

  function startRandom(size = slot().randSize, colorCount = slot().randColors, density = slot().randDensity) {
    const s = slot();
    s.randSize = size;
    if (currentMode === 'color') s.randColors = colorCount;
    s.randDensity = density;
    const puzzle = Nonogram.generateRandomPuzzle({
      mode: currentMode,
      size,
      colorCount: currentMode === 'color' ? colorCount : 1,
      density,
    });
    selectPuzzle(puzzle);
  }

  function openRandomDialog() {
    const m = text();
    const s = slot();
    modal(m.randomTitle);
    let pickSize: Nonogram.Size = s.randSize;
    let pickColors = s.randColors;
    let pickDensity: Nonogram.Density = s.randDensity;

    const form = document.createElement('div');
    form.className = 'nono-rand-form';
    content.append(form);

    function drawForm() {
      form.replaceChildren();

      const addGroup = <T,>(
        labelText: string,
        items: readonly { value: T; label: string }[],
        current: T,
        onPick: (v: T) => void
      ) => {
        const group = document.createElement('div');
        group.className = 'nono-rand-group';
        const lbl = document.createElement('div');
        lbl.className = 'nono-rand-label';
        lbl.textContent = labelText;
        const row = document.createElement('div');
        row.className = 'nono-rand-options';
        for (const it of items) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = it.label;
          b.setAttribute('aria-pressed', String(it.value === current));
          b.onclick = () => { onPick(it.value); drawForm(); };
          row.append(b);
        }
        group.append(lbl, row);
        form.append(group);
      };

      addGroup<Nonogram.Size>(
        m.randomSize,
        [
          { value: 5, label: '5×5' },
          { value: 10, label: '10×10' },
          { value: 15, label: '15×15' },
        ],
        pickSize,
        v => { pickSize = v; }
      );

      if (currentMode === 'color') {
        addGroup<number>(
          m.randomColors,
          [2, 3, 4, 5].map(n => ({ value: n, label: m.colorCountLabel.replace('{n}', String(n)) })),
          pickColors,
          v => { pickColors = v; }
        );
      }

      addGroup<Nonogram.Density>(
        m.randomDensity,
        [
          { value: 'light', label: m.densityLight },
          { value: 'medium', label: m.densityMedium },
          { value: 'dense', label: m.densityDense },
        ],
        pickDensity,
        v => { pickDensity = v; }
      );

      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'primary';
      go.textContent = m.generateNow;
      go.onclick = () => startRandom(pickSize, pickColors, pickDensity);
      form.append(go);
    }

    drawForm();
  }

  function goNext() {
    if (Nonogram.isRandomPuzzle(game.puzzle.id)) startRandom();
    else selectPuzzle(nextPuzzleInMode(currentMode));
  }

  button('nonoPicker').onclick = openGallery;
  button('nonoColor').onclick = () => {
    modal(text().palette);
    const colors = document.createElement('div');
    colors.className = 'nono-palette';
    renderSwatches(colors);
    content.append(colors);
  };
  button('nonoInfo').onclick = () => {
    const m = text();
    modal(t.boardInfo);
    paragraph(get('#nonoPicker span').textContent + ' · ' + m.progress + ' ' + get('#nonoCountText').textContent);
    action(m.gallery, openGallery);
    action(m.random, openRandomDialog).className = 'choice';
    action(button('nonoNext').title, goNext).className = 'choice';
    const reset = action(m.reset, doReset);
    reset.className = 'choice';
    reset.disabled = button('nonoReset').disabled;
  };
  button('nonoRandomBtn').onclick = openRandomDialog;
  button('nonoNext').onclick = goNext;
  button('nonoFloatNext').onclick = goNext;
  button('nonoFill').onclick = () => { tool = 'fill'; render(); };
  button('nonoCross').onclick = () => { tool = 'cross'; render(); };
  button('nonoUndo').onclick = doUndo;
  button('nonoHint').onclick = doHint;
  button('nonoReset').onclick = doReset;
  button('nonoOptions').onclick = () => {
    modal(text().settings);
    renderSettings(content);
  };

  function render() {
    const m = text();
    const loc = locale();
    const p = game.puzzle;
    const isColor = currentMode === 'color';
    const isRandom = Nonogram.isRandomPuzzle(p.id);
    const modePuzzles = puzzlesOf(currentMode);
    const modeSolvedCount = modePuzzles.filter(item => solvedIds.has(item.id)).length;
    const puzzleIndex = modePuzzles.indexOf(p) + 1;
    const isSolved = game.won || solvedIds.has(p.id);
    const nextLabel = isRandom ? m.randomAnother : m.nextPuzzle;

    const puzzleName = (isRandom || isSolved) ? p.names[loc] : `${m.mystery} #${puzzleIndex}`;
    const filled = game.filledCount();
    get('#nonoPicker span').textContent = `${puzzleName} · ${p.size}×${p.size}`;
    button('nonoPicker').title = `${m.gallery} (${modeSolvedCount}/${modePuzzles.length})`;
    get('#nonoCountText').textContent = `${filled} / ${game.totalColored}`;
    get('#nonoCountLabel').textContent = m.progress;
    canvas.setAttribute('aria-label', isColor ? m.colorTitle : m.title);
    label('nonoUndo', m.undo);
    label('nonoHint', m.hint);
    label('nonoReset', m.reset);
    label('nonoOptions', m.settings);
    label('nonoInfo', t.boardInfo);
    label('nonoFill', m.fill);
    label('nonoCross', m.cross);

    label('nonoRandomBtn', m.random);
    label('nonoNext', nextLabel);
    get('#nonoFill span').textContent = m.fill;
    get('#nonoCross span').textContent = m.cross;
    button('nonoFill').setAttribute('aria-pressed', String(tool === 'fill'));
    button('nonoCross').setAttribute('aria-pressed', String(tool === 'cross'));
    button('nonoFill').disabled = button('nonoCross').disabled = game.won;

    button('nonoUndo').disabled = game.history.length === 0;
    button('nonoHint').disabled = game.won;
    button('nonoReset').disabled = !game.hasProgress();

    get('#nonoRandomBtn span').textContent = m.random;
    get('#nonoNext span').textContent = nextLabel;

    // Floating win overlay
    overlay.hidden = !game.won;
    if (game.won) {
      get('#nonoOutcome').textContent = m.winDesc.replace('{name}', p.names[loc]);
      get('#nonoFloatNext span').textContent = nextLabel;
    }

    renderPalette();
    drawCanvas();
  }

  function preview(mode: Nonogram.Mode) {
    const sample = document.createElement('div');
    sample.className = 'preview nono-preview';
    sample.setAttribute('aria-hidden', 'true');
    if (mode === 'mono') {
      const art = [
        '.#.#.',
        '#####',
        '#####',
        '.###.',
        '..#..',
      ].join('');
      for (const ch of art) {
        const cell = document.createElement('span');
        if (ch === '#') cell.className = 'mono-px';
        sample.append(cell);
      }
    } else {
      const art = [
        '.R.R.',
        'RRRRR',
        'YYYYY',
        '.BBB.',
        '..P..',
      ].join('');
      const colors: Record<string, string> = { R: '#e5484d', Y: '#f5c418', B: '#2b7de9', P: '#8e4ec6' };
      for (const ch of art) {
        const cell = document.createElement('span');
        if (colors[ch]) cell.style.background = colors[ch];
        sample.append(cell);
      }
    }
    return sample;
  }

  const variants: readonly { id: string; mode: Nonogram.Mode }[] = [
    { id: 'nonogram', mode: 'mono' },
    { id: 'nonogram-color', mode: 'color' },
  ];

  return variants.map(({ id, mode }) => ({
    id,
    view: 'nonogram',
    title: () => mode === 'color' ? text().colorTitle : text().title,
    category: () => t.category,
    description: () => mode === 'color' ? text().colorIntro : text().intro,
    preview: () => preview(mode),
    resumable: () => resumable(mode),
    render: () => {
      currentMode = mode;
      game = slots[mode].game;
      activeColor = 1;
      tool = 'fill';
      focusRow = focusCol = 0;
      hoverRow = hoverCol = -1;
      hintCell = -1;
      resetViewport();
      render();
      requestAnimationFrame(drawCanvas);
    },
    leave: () => { persist(mode); },
    help: () => {
      modal(t.help);
      const m = text();
      [m.helpRules, m.helpColor, m.helpControls].forEach(paragraph);
    },
    newGame: () => {
      const m = text();
      modal(t.newGame);
      action(m.gallery, openGallery);
      action(m.random, openRandomDialog).className = 'choice';
    },
    settings: renderSettings,
  }));
}

registerBundle('nonogram', nonogramGames);
