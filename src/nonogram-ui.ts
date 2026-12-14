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
  const viewport = get('#nonoWindow');
  const colCluesEl = get('#nonoColClues');
  const rowCluesEl = get('#nonoRowClues');
  const gridEl = get('#nonoGrid');
  const timer = get('#nonogram time');
  const progress = get<HTMLProgressElement>('#nonogram progress');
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
    elapsed: number;
    randSize: Nonogram.Size;
    randColors: number;
    randDensity: Nonogram.Density;
  }

  function loadSlot(mode: Nonogram.Mode): ModeSlot {
    const raw = read(modeKeys[mode]) ?? read(legacyKey);
    const restored = isObject(raw) ? Nonogram.Game.restore(raw.game, Nonogram.findPuzzle) : null;
    const valid = restored && restored.puzzle.mode === mode ? restored : null;
    const game = valid ?? new Nonogram.Game(puzzlesOf(mode)[0]!);
    const elapsed = valid && isObject(raw) && typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed)
      ? Math.max(0, raw.elapsed) : 0;
    return {
      game,
      elapsed,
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
  let last = performance.now();
  let tool: 'fill' | 'cross' = 'fill';
  let activeColor = 1;
  let zoom = 1;
  let focus = 0;
  let hoverRow = -1;
  let hoverCol = -1;

  // DOM caches rebuilt when puzzle changes
  let renderedPuzzleId = '';
  const cellEls: HTMLButtonElement[] = [];
  const rowClueEls: HTMLDivElement[] = [];
  const colClueEls: HTMLDivElement[] = [];

  // Drag painting state
  let dragging = false;
  let dragPointerId = -1;
  let dragValue = 0;
  let dragStartR = -1;
  let dragStartC = -1;
  let dragAxis: 'none' | 'row' | 'col' = 'none';
  let dragEdits = new Map<number, number>();
  let dragOriginCells: number[] = [];

  const slot = () => slots[currentMode];

  function contrastInk(hex: string): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#16201d' : '#ffffff';
  }

  function persist(mode = currentMode) {
    const s = slots[mode];
    save(modeKeys[mode], { game: s.game.toJSON(), elapsed: s.elapsed });
  }

  function showTime() {
    const seconds = Math.floor(slot().elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  function tick() {
    const now = performance.now();
    if (game.hasProgress() && !game.won && !root.hidden && !document.hidden && !dialog.open) {
      slot().elapsed += now - last;
      showTime();
    }
    last = now;
  }

  window.setInterval(tick, 500);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (!root.hidden) persist();
  });
  window.addEventListener('pagehide', () => { if (!root.hidden) persist(); });

  function selectPuzzle(puzzle: Nonogram.Puzzle) {
    closeModal();
    const s = slot();
    game = s.game = new Nonogram.Game(puzzle);
    s.elapsed = 0;
    activeColor = 1;
    tool = 'fill';
    focus = 0;
    hoverRow = hoverCol = -1;
    zoom = 1;
    board.classList.remove('zoomed');
    board.style.removeProperty('--zoom');
    viewport.scrollTo(0, 0);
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

  function setHighlight(r: number, c: number) {
    if (hoverRow === r && hoverCol === c) return;
    hoverRow = r;
    hoverCol = c;
    updateHighlights();
  }

  function updateHighlights() {
    const w = game.width;
    const h = game.height;
    for (let r = 0; r < h; r++) rowClueEls[r]?.classList.toggle('active', r === hoverRow && !game.won);
    for (let c = 0; c < w; c++) colClueEls[c]?.classList.toggle('active', c === hoverCol && !game.won);
    for (let i = 0; i < cellEls.length; i++) {
      const r = Math.floor(i / w);
      const c = i % w;
      cellEls[i]!.classList.toggle('active', !game.won && (r === hoverRow || c === hoverCol));
    }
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

  function paintCellDuringDrag(r: number, c: number) {
    if (dragLock && dragAxis === 'none' && (r !== dragStartR || c !== dragStartC)) {
      dragAxis = Math.abs(r - dragStartR) >= Math.abs(c - dragStartC) ? 'col' : 'row';
    }
    const targetR = dragAxis === 'row' ? dragStartR : r;
    const targetC = dragAxis === 'col' ? dragStartC : c;
    const idx = game.index(targetR, targetC);
    if (dragEdits.get(idx) === dragValue) return;
    dragEdits.set(idx, dragValue);
    game.cells[idx] = dragValue;
    paintSingleCell(idx);
    setHighlight(targetR, targetC);
  }

  function startDrag(r: number, c: number, isCrossAction: boolean, pointerId: number) {
    if (game.won || dialog.open) return;
    tick();
    const idx = game.index(r, c);
    focus = idx;
    const cur = game.cells[idx]!;
    if (isCrossAction) {
      dragValue = cur === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
    } else {
      const targetColor = currentMode === 'mono' ? 1 : activeColor;
      dragValue = cur === targetColor ? Nonogram.EMPTY : targetColor;
    }
    dragging = true;
    dragPointerId = pointerId;
    dragStartR = r;
    dragStartC = c;
    dragAxis = 'none';
    dragOriginCells = [...game.cells];
    dragEdits.clear();
    paintCellDuringDrag(r, c);
  }

  function paintSingleCell(idx: number) {
    const el = cellEls[idx];
    if (!el) return;
    const val = game.cells[idx]!;
    el.classList.toggle('filled', val > 0);
    el.classList.toggle('mono-filled', val > 0 && currentMode === 'mono');
    el.classList.toggle('crossed', val === Nonogram.CROSS);
    if (val > 0 && currentMode === 'color') {
      const hex = game.puzzle.palette[val - 1]?.hex ?? '#2c3e50';
      el.style.setProperty('--cell-color', hex);
    } else {
      el.style.removeProperty('--cell-color');
    }
  }

  function buildBoardDom() {
    renderedPuzzleId = game.puzzle.id;
    const size = game.width;
    board.style.setProperty('--nono-size', String(size));
    const maxRowClues = Math.max(1, ...game.rowClues.map(c => c.length));
    const maxColClues = Math.max(1, ...game.colClues.map(c => c.length));
    const rowW = size === 5 ? 26 : Math.min(36, Math.max(22, maxRowClues * (size === 15 ? 5.2 : 6.4) + 6));
    const colH = size === 5 ? 26 : Math.min(36, Math.max(22, maxColClues * (size === 15 ? 5.2 : 6.4) + 6));
    board.style.setProperty('--nono-row-w', rowW + '%');
    board.style.setProperty('--nono-col-h', colH + '%');

    // Column clues
    colClueEls.length = 0;
    colCluesEl.replaceChildren();
    for (let c = 0; c < game.width; c++) {
      const col = document.createElement('div');
      col.className = 'nono-clue-col' + ((c + 1) % 5 === 0 && c + 1 < game.width ? ' major' : '');
      const clues = game.colClues[c]!;
      if (clues.length === 0) {
        const span = document.createElement('span');
        span.className = 'nono-num zero';
        span.textContent = '0';
        col.append(span);
      } else {
        for (const clue of clues) {
          const span = document.createElement('span');
          span.className = 'nono-num' + (currentMode === 'color' ? ' colored' : '');
          span.textContent = String(clue.count);
          if (currentMode === 'color') {
            const hex = game.puzzle.palette[clue.color - 1]!.hex;
            span.style.background = hex;
            span.style.color = contrastInk(hex);
          }
          col.append(span);
        }
      }
      colClueEls.push(col);
      colCluesEl.append(col);
    }

    // Row clues
    rowClueEls.length = 0;
    rowCluesEl.replaceChildren();
    for (let r = 0; r < game.height; r++) {
      const row = document.createElement('div');
      row.className = 'nono-clue-row' + ((r + 1) % 5 === 0 && r + 1 < game.height ? ' major' : '');
      const clues = game.rowClues[r]!;
      if (clues.length === 0) {
        const span = document.createElement('span');
        span.className = 'nono-num zero';
        span.textContent = '0';
        row.append(span);
      } else {
        for (const clue of clues) {
          const span = document.createElement('span');
          span.className = 'nono-num' + (currentMode === 'color' ? ' colored' : '');
          span.textContent = String(clue.count);
          if (currentMode === 'color') {
            const hex = game.puzzle.palette[clue.color - 1]!.hex;
            span.style.background = hex;
            span.style.color = contrastInk(hex);
          }
          row.append(span);
        }
      }
      rowClueEls.push(row);
      rowCluesEl.append(row);
    }

    // Cells
    cellEls.length = 0;
    gridEl.replaceChildren();
    for (let r = 0; r < game.height; r++) {
      for (let c = 0; c < game.width; c++) {
        const idx = game.index(r, c);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nono-cell'
          + ((c + 1) % 5 === 0 && c + 1 < game.width ? ' major-c' : '')
          + ((r + 1) % 5 === 0 && r + 1 < game.height ? ' major-r' : '')
          + (c + 1 === game.width ? ' last-c' : '')
          + (r + 1 === game.height ? ' last-r' : '');
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.oncontextmenu = e => e.preventDefault();
        btn.onpointerdown = e => {
          if (e.button === 2) {
            e.preventDefault();
            startDrag(r, c, true, e.pointerId);
          } else if (e.button === 0) {
            e.preventDefault();
            startDrag(r, c, tool === 'cross', e.pointerId);
          }
        };
        btn.onpointerenter = () => setHighlight(r, c);
        btn.onfocus = () => { focus = idx; setHighlight(r, c); };
        btn.onkeydown = e => handleCellKeydown(e, r, c);
        cellEls.push(btn);
        gridEl.append(btn);
      }
    }
  }

  function handleCellKeydown(e: KeyboardEvent, r: number, c: number) {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const key = e.key.toLowerCase();
    const w = game.width;
    const h = game.height;
    let nr = r, nc = c;
    if (key === 'arrowleft') nc = (c - 1 + w) % w;
    else if (key === 'arrowright') nc = (c + 1) % w;
    else if (key === 'arrowup') nr = (r - 1 + h) % h;
    else if (key === 'arrowdown') nr = (r + 1) % h;
    else if (key === ' ' || key === 'enter') {
      e.preventDefault();
      if (game.won) return;
      const idx = game.index(r, c);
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
      const idx = game.index(r, c);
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
    const nextIdx = game.index(nr, nc);
    cellEls[focus]!.tabIndex = -1;
    focus = nextIdx;
    cellEls[nextIdx]!.tabIndex = 0;
    cellEls[nextIdx]!.focus();
  }

  window.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== dragPointerId) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el instanceof HTMLElement && el.classList.contains('nono-cell')) {
      const r = Number(el.dataset.r);
      const c = Number(el.dataset.c);
      if (Number.isInteger(r) && Number.isInteger(c)) paintCellDuringDrag(r, c);
    }
  });
  window.addEventListener('pointerup', e => {
    if (dragging && e.pointerId === dragPointerId) commitDrag();
  });
  window.addEventListener('pointercancel', e => {
    if (dragging && e.pointerId === dragPointerId) commitDrag();
  });
  gridEl.addEventListener('pointerleave', () => {
    if (!dragging) setHighlight(-1, -1);
  });

  function doUndo() {
    if (game.undo()) {
      tone(300);
      persist();
      render();
    }
  }

  function doHint() {
    if (game.won) return;
    tick();
    const wasWon = game.won;
    const res = game.hint(autoCross);
    if (!res) return;
    if (game.won && !wasWon) onWin();
    else tone(680);
    persist();
    render();
    const el = cellEls[res.index];
    if (el) {
      el.classList.remove('hint-flash');
      void el.offsetWidth;
      el.classList.add('hint-flash');
    }
  }

  function doReset() {
    if (!game.hasProgress()) return;
    modal(text().reset);
    paragraph(text().confirmReset);
    action(text().reset, () => {
      closeModal();
      game.reset();
      slot().elapsed = 0;
      persist();
      render();
    });
    action(t.cancel, closeModal, false);
  }

  function renderPalette() {
    const isColor = currentMode === 'color';
    paletteWrap.hidden = !isColor;
    if (!isColor) return;
    get('#nonoPaletteLabel').textContent = text().palette;
    paletteEl.replaceChildren();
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
        activeColor = colorNum;
        tool = 'fill';
        render();
      };
      paletteEl.append(btn);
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

      const grid = document.createElement('div');
      grid.className = 'nono-gallery-grid';
      const list = modePuzzles.filter(p => filterSize === 0 || p.size === filterSize);
      const loc = locale();
      for (const p of list) {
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

      wrap.append(top, grid);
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

    makeToggle(m.autoCross, m.autoCrossHelp, autoCross, v => { autoCross = v; });
    makeToggle(m.dragLock, m.dragLockHelp, dragLock, v => { dragLock = v; });
    container.append(box);
  }

  function renderZoom() {
    const canZoom = game.width >= 15;
    button('nonoZoom').hidden = !canZoom;
    button('nonoZoom').setAttribute('aria-pressed', String(zoom > 1));
    label('nonoZoom', zoom > 1 ? mineText[locale()].fit : mineText[locale()].zoom);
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

  button('nonoPicker').onclick = openGallery;
  button('nonoGalleryBtn').onclick = openGallery;
  button('nonoRandomBtn').onclick = openRandomDialog;
  button('nonoNext').onclick = () => {
    if (Nonogram.isRandomPuzzle(game.puzzle.id)) startRandom();
    else selectPuzzle(nextPuzzleInMode(currentMode));
  };
  button('nonoFill').onclick = () => { tool = 'fill'; render(); };
  button('nonoCross').onclick = () => { tool = 'cross'; render(); };
  button('nonoUndo').onclick = doUndo;
  button('nonoHint').onclick = doHint;
  button('nonoReset').onclick = doReset;
  button('nonoOptions').onclick = () => {
    modal(text().settings);
    renderSettings(content);
  };
  button('nonoZoom').onclick = () => {
    zoom = zoom > 1 ? 1 : 1.45;
    board.classList.toggle('zoomed', zoom > 1);
    if (zoom > 1) board.style.setProperty('--zoom', String(zoom));
    else board.style.removeProperty('--zoom');
    renderZoom();
  };
  button('nonoPause').onclick = () => {
    tick();
    modal(t.paused, true);
    paragraph(t.time + '  ' + timer.textContent);
    action(t.resume, closeModal);
  };

  function render() {
    const m = text();
    const loc = locale();
    if (renderedPuzzleId !== game.puzzle.id) buildBoardDom();

    const p = game.puzzle;
    const isColor = currentMode === 'color';
    const isRandom = Nonogram.isRandomPuzzle(p.id);
    const modePuzzles = puzzlesOf(currentMode);
    const modeSolvedCount = modePuzzles.filter(item => solvedIds.has(item.id)).length;
    const puzzleIndex = modePuzzles.indexOf(p) + 1;
    const isSolved = game.won || solvedIds.has(p.id);

    board.classList.toggle('won', game.won);
    get('#nonoCornerSize').textContent = `${p.size}×${p.size}`;
    get('#nonoCornerMode').textContent = isColor ? m.color : m.mono;

    get('#nonoPicker span').textContent = `${m.gallery} · ${modeSolvedCount}/${modePuzzles.length}`;
    get('#nonoPuzzleTitle').textContent = (isRandom || isSolved) ? p.names[loc] : `${m.mystery} #${puzzleIndex}`;
    label('nonoBoard', isColor ? m.colorTitle : m.title);
    label('nonoPause', t.pause);
    label('nonoOptions', m.settings);
    button('nonoPause').disabled = !game.hasProgress() || game.won;
    renderZoom();
    showTime();

    get('.nono-message h2').textContent = game.won ? m.winTitle : (isColor ? m.color : m.mono) + ` · ${p.size}×${p.size}`;
    get('.nono-message p').textContent = game.won
      ? m.winDesc.replace('{name}', p.names[loc])
      : (isColor ? m.colorRule : m.monoRule);

    const filled = game.filledCount();
    progress.max = Math.max(1, game.totalColored);
    progress.value = Math.min(game.totalColored, filled);
    get('.nono-progress span').textContent = m.progress;
    get('.nono-progress b').textContent = `${filled} / ${game.totalColored}`;

    get('#nonoFill span').textContent = m.fill;
    get('#nonoCross span').textContent = m.cross;
    button('nonoFill').setAttribute('aria-pressed', String(tool === 'fill'));
    button('nonoCross').setAttribute('aria-pressed', String(tool === 'cross'));
    button('nonoFill').disabled = button('nonoCross').disabled = game.won;

    get('#nonoUndo span').textContent = m.undo;
    get('#nonoHint span').textContent = m.hint;
    get('#nonoReset span').textContent = m.reset;
    button('nonoUndo').disabled = game.history.length === 0;
    button('nonoHint').disabled = game.won;
    button('nonoReset').disabled = !game.hasProgress();

    get('#nonoGalleryBtn span').textContent = m.gallery;
    get('#nonoRandomBtn span').textContent = m.random;
    get('#nonoNext span').textContent = isRandom ? m.randomAnother : m.nextPuzzle;

    renderPalette();

    for (let r = 0; r < game.height; r++) {
      const status = game.rowStatus(r);
      const rowEl = rowClueEls[r]!;
      rowEl.classList.toggle('done', status.complete);
      const spans = rowEl.querySelectorAll('.nono-num');
      if (game.rowClues[r]!.length > 0) {
        status.flags.forEach((ok, idx) => spans[idx]?.classList.toggle('matched', ok));
      }
    }
    for (let c = 0; c < game.width; c++) {
      const status = game.colStatus(c);
      const colEl = colClueEls[c]!;
      colEl.classList.toggle('done', status.complete);
      const spans = colEl.querySelectorAll('.nono-num');
      if (game.colClues[c]!.length > 0) {
        status.flags.forEach((ok, idx) => spans[idx]?.classList.toggle('matched', ok));
      }
    }

    for (let i = 0; i < cellEls.length; i++) {
      paintSingleCell(i);
      const el = cellEls[i]!;
      el.tabIndex = i === focus ? 0 : -1;
      const r = Math.floor(i / game.width) + 1;
      const c = (i % game.width) + 1;
      const at = t.at.replace('{r}', String(r)).replace('{c}', String(c));
      const v = game.cells[i]!;
      const st = v === Nonogram.CROSS ? m.crossed : v > 0 ? m.filled : m.blank;
      el.setAttribute('aria-label', `${at} · ${st}`);
    }
    updateHighlights();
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
    resumable: () => !slots[mode].game.won && slots[mode].game.hasProgress(),
    render: () => {
      currentMode = mode;
      game = slots[mode].game;
      activeColor = 1;
      tool = 'fill';
      focus = 0;
      hoverRow = hoverCol = -1;
      zoom = 1;
      board.classList.remove('zoomed');
      board.style.removeProperty('--zoom');
      viewport.scrollTo(0, 0);
      last = performance.now();
      render();
    },
    leave: () => { tick(); persist(mode); },
    help: () => {
      modal(t.help);
      const m = text();
      [m.helpRules, m.helpColor, m.helpControls].forEach(paragraph);
    },
    settings: renderSettings,
  }));
}
