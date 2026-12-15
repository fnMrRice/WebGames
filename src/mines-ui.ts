function minesGame(): Game {
  const key = 'mines.v1';
  const prefsKey = 'mines.prefs.v1';
  const root = get('#mines');
  const board = get('#mineBoard');
  const viewport = get('#mineWindow');
  const canvas = get<HTMLCanvasElement>('#mineCanvas');
  const ctx = canvas.getContext('2d');
  const timer = get('#mines time');
  const progress = get<HTMLProgressElement>('#mines progress');
  const text = () => mineText[document.documentElement.lang as Locale];
  const saved = read(key);
  const savedPrefs = read(prefsKey);
  let tapFlag = isObject(savedPrefs)
    ? (typeof savedPrefs.tapFlag === 'boolean' ? savedPrefs.tapFlag : savedPrefs.swapButtons === true)
    : false;
  let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
  const savePrefs = () => save(prefsKey, { tapFlag, animations });
  const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;
  const defaultTile = 38;
  const defaultMarking = () => tapFlag;
  const restored = isObject(saved) && Mines.Game.restore(saved.game);
  const restoredConfig = !restored && isObject(saved) && isObject(saved.config)
    && (saved.config.mode === 'normal' || saved.config.mode === 'expert')
    && Mines.isValidSide(saved.config.side)
    && Mines.levels.includes(saved.config.level as Mines.Difficulty)
    ? saved.config as { mode: Mines.Mode; side: number; level: Mines.Difficulty }
    : undefined;
  let game: Mines.AnyGame = restored
    || (restoredConfig ? Mines.create(restoredConfig.mode, restoredConfig.side, restoredConfig.level) : Mines.create('normal'));
  let elapsed = restored && typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed)
    ? Math.max(0, saved.elapsed) : 0;
  let last = performance.now();
  let paused = false;
  let gameEpoch = 0;
  let largeSaveTimer = 0;
  let largeDbPromise: Promise<IDBDatabase | null> | undefined;
  function openLargeDB() {
    if (largeDbPromise) return largeDbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    largeDbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open('mountain.games', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return largeDbPromise;
  }
  function writeLargeDB(record: { snapshot: Mines.LargeSnapshot; elapsed: number } | null) {
    void openLargeDB().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction('saves', 'readwrite');
        const store = tx.objectStore('saves');
        if (record) store.put(record, 'mines.large.v1');
        else store.delete('mines.large.v1');
      } catch { /* ignore quota or private mode errors */ }
    });
  }
  function scheduleLargeSave(immediate = false) {
    if (largeSaveTimer) { clearTimeout(largeSaveTimer); largeSaveTimer = 0; }
    const flush = () => {
      if (game instanceof Mines.LargeGame && !game.over && (game.openCount || game.flagCount)) {
        writeLargeDB({ snapshot: game.snapshot(), elapsed });
      } else {
        writeLargeDB(null);
      }
    };
    if (immediate) flush();
    else largeSaveTimer = window.setTimeout(() => { largeSaveTimer = 0; flush(); }, 250);
  }
  if (restoredConfig && restoredConfig.side > Mines.maxNoGuessSide) {
    const startEpoch = gameEpoch;
    void openLargeDB().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction('saves', 'readonly');
        const req = tx.objectStore('saves').get('mines.large.v1');
        req.onsuccess = () => {
          if (gameEpoch !== startEpoch || game.openCount || game.flagCount) return;
          const rec = req.result;
          if (!isObject(rec)) return;
          const loaded = Mines.LargeGame.restoreSnapshot(rec.snapshot);
          if (!loaded || loaded.board.side !== restoredConfig.side ||
              loaded.board.level !== restoredConfig.level || loaded.mode !== restoredConfig.mode) return;
          game = loaded;
          elapsed = typeof rec.elapsed === 'number' && Number.isFinite(rec.elapsed) ? Math.max(0, rec.elapsed) : 0;
          last = performance.now();
          render();
        };
      } catch { /* ignore */ }
    });
  }
  let marking = defaultMarking();
  let zoom = 1;
  let targetZoom = 1;
  let zoomFrame = 0;
  let zoomLast = 0;
  let zoomX: number | undefined;
  let zoomY: number | undefined;
  let canvasFrame = 0;
  let hoverTile = -1;
  let showFocus = false;
  let tapTile = -1;
  let tapX = 0;
  let tapY = 0;
  let suppressClickUntil = 0;
  let suppressMouseUntil = 0;
  let downTile = -1;
  let downButton = -1;
  let downX = 0;
  let downY = 0;
  let dragX = 0;
  let dragY = 0;
  let dragging = false;
  let panX = 0;
  let panY = 0;
  const dragThreshold = 12;

  function applyPanTransform() {
    board.style.transform = panX || panY ? `translate(${panX}px, ${panY}px)` : '';
  }

  function resetPan() {
    panX = 0;
    panY = 0;
    applyPanTransform();
  }

  function clampBoardPan() {
    const vpW = viewport.clientWidth;
    const vpH = viewport.clientHeight;
    const bW = board.offsetWidth;
    const bH = board.offsetHeight;
    if (!vpW || !vpH || !bW || !bH) return;
    const keepX = Math.min(72, Math.min(bW, vpW) * 0.25);
    const keepY = Math.min(72, Math.min(bH, vpH) * 0.25);
    const baseLeft = board.offsetLeft - viewport.scrollLeft;
    const baseTop = board.offsetTop - viewport.scrollTop;
    const minPanX = keepX - bW - baseLeft;
    const maxPanX = vpW - keepX - baseLeft;
    const minPanY = keepY - bH - baseTop;
    const maxPanY = vpH - keepY - baseTop;
    panX = Math.max(minPanX, Math.min(maxPanX, panX));
    panY = Math.max(minPanY, Math.min(maxPanY, panY));
    applyPanTransform();
  }

  function panBy(dx: number, dy: number) {
    // Move board by (dx, dy) in screen pixels (positive dx moves board right)
    const prevSL = viewport.scrollLeft;
    const prevST = viewport.scrollTop;
    if (dx !== 0 && panX === 0) viewport.scrollLeft = prevSL - dx;
    if (dy !== 0 && panY === 0) viewport.scrollTop = prevST - dy;
    const consumedX = prevSL - viewport.scrollLeft;
    const consumedY = prevST - viewport.scrollTop;
    const remX = dx - consumedX;
    const remY = dy - consumedY;
    if (remX !== 0 || remY !== 0) {
      panX += remX;
      panY += remY;
      clampBoardPan();
    }
    scheduleCanvas();
  }
  type TileAnim = { kind: 'reveal' | 'flag' | 'hit'; start: number; duration: number };
  const animItems = new Map<number, TileAnim>();
  let shakeStart = 0;
  let winStart = 0;
  let highlightCells: number[] = [];
  let highlightStart = 0;
  let detailVis = 1;
  let lastCanvasTime = performance.now();
  let focus = restored && typeof saved.focus === 'number' && saved.focus >= 0 && saved.focus < game.cellCount
    ? saved.focus : restored ? restored.open.values().next().value ?? 0 : 0;
  const resumable = () => !game.over && !!(game.openCount || game.flagCount);
  function persist(immediate = false) {
    if (game instanceof Mines.Game) {
      save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed, focus });
      scheduleLargeSave(true);
    } else {
      save(key, { config: { mode: game.mode, side: game.board.side, level: game.board.level } });
      scheduleLargeSave(immediate);
    }
  }
  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  function setPaused(next: boolean) {
    if (paused === next) return;
    tick();
    paused = next;
    last = performance.now();
    root.classList.toggle('paused', paused);
    button('minePause').setAttribute('aria-pressed', String(paused));
    label('minePause', paused ? t.resume : t.pause);
    if (paused) { stopPan(); resetMouseState(); }
  }
  function tick() {
    const now = performance.now();
    if (game.openCount && !game.over && !paused && !root.hidden && !document.hidden && !dialog.open) {
      elapsed += now - last;
      showTime();
    }
    last = now;
  }
  window.setInterval(tick, 500);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (!root.hidden) persist(true);
  });
  window.addEventListener('pagehide', () => { if (!root.hidden) persist(true); });

  function canAnimate() {
    return animations && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function move(i: number, flag: boolean) {
    if (game.over || paused || dialog.open || i < 0 || i >= game.cellCount) return;
    tick();
    focus = i;
    const animate = canAnimate();
    const wasOpen = game.isOpen(i);
    const domGame = game instanceof Mines.Game ? game : undefined;
    const prevOpen = animate && domGame ? new Set(domGame.open) : undefined;
    const prevFlagged = game.isFlag(i);
    const prevWon = game.won;
    const prevHit = game.hit;
    const before = game.openCount, flags = game.flagCount;
    if (flag && !wasOpen && game.openCount > 0) game.flag(i);
    else game.reveal(i);
    if (wasOpen && game.openCount === before && !game.over) {
      const { side } = game.board;
      const x = i % side, y = Math.floor(i / side);
      const around: number[] = [];
      for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
        for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
          const j = r * side + c;
          if (j !== i && !game.isOpen(j) && !game.isFlag(j)) around.push(j);
        }
      }
      if (around.length) {
        highlightCells = around;
        highlightStart = performance.now();
      }
    }
    if (animate) {
      const now = performance.now();
      const { side } = game.board;
      const ox = i % side, oy = Math.floor(i / side);
      if (domGame && prevOpen) {
        for (const cell of domGame.open) {
          if (!prevOpen.has(cell)) {
            const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
            animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
          }
        }
      } else if (game instanceof Mines.LargeGame && game.lastOpened.length) {
        for (const cell of game.lastOpened) {
          const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
          animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
        }
        game.lastOpened = [];
      }
      if (!prevFlagged && game.isFlag(i)) {
        animItems.set(i, { kind: 'flag', start: now, duration: 200 });
      }
      if (prevHit < 0 && game.hit >= 0) {
        shakeStart = now;
        animItems.set(game.hit, { kind: 'hit', start: now, duration: 240 });
      }
      if (!prevWon && game.won) winStart = now;
    }
    if (game.hit >= 0) tone(135);
    else if (game.won) { tone(660); tone(880, .13); }
    else if (game.openCount !== before) tone(520);
    else if (game.flagCount !== flags) tone(360);
    render();
    persist();
  }

  function tileAtPoint(clientX: number, clientY: number) {
    const bRect = board.getBoundingClientRect();
    if (clientX < bRect.left || clientX >= bRect.right || clientY < bRect.top || clientY >= bRect.bottom) return -1;
    const { side } = game.board;
    const col = Math.floor((clientX - bRect.left) / (bRect.width / side));
    const row = Math.floor((clientY - bRect.top) / (bRect.height / side));
    if (col < 0 || col >= side || row < 0 || row >= side) return -1;
    return row * side + col;
  }
  function tileIndex(event: MouseEvent) {
    return tileAtPoint(event.clientX, event.clientY);
  }
  function resetMouseState() {
    dragging = false;
    downTile = downButton = -1;
    viewport.classList.remove('dragging');
  }
  viewport.oncontextmenu = event => event.preventDefault();
  document.addEventListener('contextmenu', event => {
    if (!root.hidden) event.preventDefault();
  });
  viewport.addEventListener('mousedown', event => {
    if (performance.now() < suppressMouseUntil) return;
    if (event.button !== 0 && event.button !== 2) return;
    if (paused) {
      setPaused(false);
      suppressClickUntil = performance.now() + 150;
      return;
    }
    downButton = event.button;
    downTile = tileIndex(event);
    downX = dragX = event.clientX;
    downY = dragY = event.clientY;
    dragging = false;
  });
  window.addEventListener('mousemove', event => {
    if (downButton >= 0) {
      const mask = downButton === 0 ? 1 : 2;
      if (!(event.buttons & mask)) {
        resetMouseState();
        return;
      }
      if (!dragging) {
        if (Math.hypot(event.clientX - downX, event.clientY - downY) < dragThreshold) return;
        dragging = true;
        downTile = -1;
        viewport.classList.add('dragging');
      }
      panBy(event.clientX - dragX, event.clientY - dragY);
      dragX = event.clientX;
      dragY = event.clientY;
      return;
    }
    if (!root.hidden && !dialog.open) {
      const next = tileAtPoint(event.clientX, event.clientY);
      if (next !== hoverTile) {
        hoverTile = next;
        scheduleCanvas();
      }
    }
  });
  viewport.addEventListener('mouseleave', () => {
    if (hoverTile !== -1) { hoverTile = -1; scheduleCanvas(); }
  });
  window.addEventListener('mouseup', event => {
    if (performance.now() < suppressMouseUntil) return;
    if (event.button !== downButton) return;
    const wasDragging = dragging;
    const pressedTile = downTile;
    const pressedButton = downButton;
    resetMouseState();
    if (wasDragging) {
      suppressClickUntil = performance.now() + 120;
      return;
    }
    if (pressedTile >= 0) {
      suppressClickUntil = performance.now() + 120;
      if (tileIndex(event) === pressedTile) {
        showFocus = false;
        move(pressedTile, pressedButton === 2 ? !tapFlag : marking);
      }
    }
  });
  const heldDirs = new Set<string>();
  let panFrame = 0;
  let panLast = 0;
  function stopPan() {
    heldDirs.clear();
    if (panFrame) { cancelAnimationFrame(panFrame); panFrame = 0; }
  }
  function stepPan(now: number) {
    if (!heldDirs.size || root.hidden || dialog.open) { stopPan(); return; }
    const dt = Math.min(0.05, (now - panLast) / 1000);
    panLast = now;
    const dx = (heldDirs.has('right') ? 1 : 0) - (heldDirs.has('left') ? 1 : 0);
    const dy = (heldDirs.has('down') ? 1 : 0) - (heldDirs.has('up') ? 1 : 0);
    const speed = 560;
    if (dx || dy) panBy(-dx * speed * dt, -dy * speed * dt);
    panFrame = requestAnimationFrame(stepPan);
  }
  function moveFocus(dir: 'left' | 'right' | 'up' | 'down') {
    const delta = { left: -1, right: 1, up: -game.board.side, down: game.board.side }[dir];
    focus = (focus + delta + game.cellCount) % game.cellCount;
    showFocus = true;
    scheduleCanvas();
  }
  const keyToDir: Record<string, 'left' | 'right' | 'up' | 'down'> = {
    w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
    a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right'
  };
  document.addEventListener('keydown', event => {
    if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
    const key = event.key.toLowerCase();
    if (paused) {
      if (key === ' ' || key === 'enter' || key === 'escape') {
        event.preventDefault();
        setPaused(false);
      }
      return;
    }
    if (key === 'q') {
      event.preventDefault();
      applyZoom(targetZoom / 1.2);
      return;
    }
    if (key === 'e') {
      event.preventDefault();
      applyZoom(targetZoom * 1.2);
      return;
    }
    if (key === 'f') {
      event.preventDefault();
      move(focus, true);
      return;
    }
    if ((key === 'enter' || key === ' ') && showFocus && event.target === board) {
      event.preventDefault();
      move(focus, marking);
      return;
    }
    const dir = keyToDir[key];
    if (!dir) return;
    event.preventDefault();
    const canScroll = viewport.scrollWidth > viewport.clientWidth + 1 ||
      viewport.scrollHeight > viewport.clientHeight + 1;
    if (canScroll) {
      heldDirs.add(dir);
      if (!panFrame) {
        panLast = performance.now();
        panFrame = requestAnimationFrame(stepPan);
      }
    } else {
      moveFocus(dir);
    }
  });
  document.addEventListener('keyup', event => {
    const dir = keyToDir[event.key.toLowerCase()];
    if (dir) heldDirs.delete(dir);
  });
  window.addEventListener('blur', () => { resetMouseState(); stopPan(); });

  function centerViewport() {
    resetPan();
    viewport.scrollLeft = Math.max(0, (board.offsetWidth - viewport.clientWidth) / 2);
    viewport.scrollTop = Math.max(0, (board.offsetHeight - viewport.clientHeight) / 2);
  }
  function centerOnCell(i: number) {
    resetPan();
    const { side } = game.board;
    const pitch = board.offsetWidth / side;
    if (!pitch) { centerViewport(); return; }
    viewport.scrollLeft = Math.max(0, (i % side + 0.5) * pitch - viewport.clientWidth / 2);
    viewport.scrollTop = Math.max(0, (Math.floor(i / side) + 0.5) * pitch - viewport.clientHeight / 2);
  }
  function reset(mode: Mines.Mode, side = game.board.side, level = game.board.level, seed?: string, autoOpen = false, startAt?: number) {
    closeModal();
    setPaused(false);
    gameEpoch++;
    game = Mines.create(mode, side, level, seed);
    elapsed = focus = 0;
    hoverTile = -1;
    showFocus = false;
    animItems.clear();
    highlightCells = [];
    highlightStart = 0;
    shakeStart = winStart = 0;
    marking = defaultMarking();
    stopZoom();
    zoom = targetZoom = 1;
    board.classList.remove('zoomed');
    board.style.removeProperty('--zoom');
    let startCell = -1;
    if (startAt !== undefined && startAt >= 0 && startAt < game.cellCount) {
      game.reveal(startAt);
      startCell = startAt;
      focus = startCell;
    } else if (autoOpen) {
      startCell = Mines.openSeeded(game);
      focus = startCell;
    }
    persist(true);
    render();
    if (startCell >= 0) centerOnCell(startCell);
    else centerViewport();
    scheduleCanvas();
  }
  function start(mode: Mines.Mode) {
    if (!resumable()) return reset(mode);
    modal(t.newGame + ' · ' + text()[mode]);
    paragraph(t.confirm);
    action(t.start, () => reset(mode));
    action(t.cancel, closeModal, false);
  }

  function describe(side: Mines.Size, level: Mines.Difficulty) {
    const mines = Mines.mineCount(side, level);
    const density = (100 * mines / (side * side)).toFixed(1);
    return [side + '×' + side, text().mines.replace('{n}', String(mines)), text().density + ' ' + density + '%'].join(' · ');
  }

  function configure() {
    const m = text();
    let { side, level } = game.board;
    modal(m.setup);
    function options(title: string, values: string[], select: (index: number) => void) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = title;
      group.className = 'mine-options';
      group.append(legend);
      content.append(group);
      return values.map((value, i) => {
        const el = document.createElement('button');
        el.textContent = value;
        el.append(document.createElement('small'));
        el.onclick = () => { select(i); update(); };
        group.append(el);
        return el;
      });
    }
    const sizes = options(m.size, m.sizes, i => { side = Mines.sizes[i]!; customInput.value = String(side); });
    const customRow = document.createElement('label');
    customRow.className = 'mine-custom-size';
    const customInput = document.createElement('input');
    customInput.type = 'number';
    customInput.min = String(Mines.minSide);
    customInput.max = String(Mines.maxSide);
    customInput.step = '1';
    customInput.inputMode = 'numeric';
    customInput.value = String(side);
    customInput.oninput = () => {
      const n = Math.floor(customInput.valueAsNumber);
      if (Number.isFinite(n) && n >= Mines.minSide && n <= Mines.maxSide) {
        side = n;
        update();
      }
    };
    customInput.onblur = () => {
      const n = Math.floor(customInput.valueAsNumber);
      side = Number.isFinite(n) ? Math.min(Mines.maxSide, Math.max(Mines.minSide, n)) : game.board.side;
      customInput.value = String(side);
      update();
    };
    customRow.append(m.customSize, customInput);
    content.append(customRow);
    const levels = options(t.difficulty, Mines.levels.map(l => t[l]), i => { level = Mines.levels[i]!; });
    const summary = document.createElement('p');
    summary.className = 'mine-summary';
    summary.setAttribute('aria-live', 'polite');
    const largeNote = document.createElement('p');
    largeNote.className = 'mine-large-note';
    largeNote.textContent = m.largeNote;
    const currentSeed = document.createElement('div');
    currentSeed.className = 'current-seed';
    const seedCode = document.createElement('code');
    seedCode.textContent = game.seed;
    currentSeed.append(t.currentSeed + ': ', seedCode);
    const seedRow = document.createElement('div');
    seedRow.className = 'seed-row';
    const seedInput = document.createElement('input');
    seedInput.id = 'seed';
    seedInput.placeholder = t.seed;
    seedInput.autocomplete = 'off';
    seedInput.spellcheck = false;
    const shuffleBtn = document.createElement('button');
    shuffleBtn.type = 'button';
    shuffleBtn.textContent = t.shuffle;
    shuffleBtn.onclick = () => { seedInput.value = Mines.randomSeed(); };
    seedRow.append(seedInput, shuffleBtn);
    const seedHelp = document.createElement('p');
    seedHelp.id = 'seed-help';
    seedHelp.textContent = m.seedHelp;
    content.append(summary, largeNote, currentSeed, seedRow, seedHelp);
    function update() {
      sizes.forEach((el, i) => {
        const n = Mines.sizes[i]!;
        el.setAttribute('aria-pressed', String(n === side));
        el.querySelector('small')!.textContent = n + '×' + n;
      });
      levels.forEach((el, i) => {
        const l = Mines.levels[i]!;
        el.setAttribute('aria-pressed', String(l === level));
        el.querySelector('small')!.textContent = m.mines.replace('{n}', String(Mines.mineCount(side, l)));
      });
      summary.textContent = describe(side, level);
      largeNote.hidden = side <= Mines.maxNoGuessSide;
    }
    update();
    if (resumable()) paragraph(t.confirm);
    action(t.start + ' · ' + m[game.mode], () => {
      const n = Math.floor(customInput.valueAsNumber);
      if (Number.isFinite(n)) side = Math.min(Mines.maxSide, Math.max(Mines.minSide, n));
      const typedSeed = seedInput.value.trim();
      reset(game.mode, side, level, typedSeed || undefined, !!typedSeed);
    });
  }
  button('mineNew').onclick = configure;
  button('mineRestart').onclick = button('mineFloatRestart').onclick = () =>
    reset(game.mode, game.board.side, game.board.level);
  function minZoom() {
    if (!isDesktopLayout()) return 1;
    const fit = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320) / (game.board.side * defaultTile);
    return Math.min(1, Math.max(game.board.side > Mines.maxNoGuessSide ? 0.12 : 0.35, fit));
  }
  function maxZoom() {
    if (isDesktopLayout()) return 3;
    const width = viewport.clientWidth || 320;
    return Math.min(game.board.side > Mines.maxNoGuessSide ? 80 : 6, Math.max(3, (game.board.side * 48) / width));
  }
  function stopZoom() {
    if (zoomFrame) { cancelAnimationFrame(zoomFrame); zoomFrame = 0; }
  }
  function setZoomImmediate(next: number, clientX?: number, clientY?: number) {
    if (Math.abs(next - zoom) < 0.0005 && (next === 1) === (zoom === 1)) return;
    const vRect = viewport.getBoundingClientRect();
    const bRect = board.getBoundingClientRect();
    const px = clientX !== undefined ? clientX : vRect.left + viewport.clientWidth / 2;
    const py = clientY !== undefined ? clientY : vRect.top + viewport.clientHeight / 2;
    const ox = px - vRect.left;
    const oy = py - vRect.top;
    const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
    const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
    zoom = next;
    const zoomed = isDesktopLayout() ? Math.abs(zoom - 1) > 0.001 : zoom > 1;
    board.classList.toggle('zoomed', zoomed);
    if (zoom === 1) board.style.removeProperty('--zoom');
    else board.style.setProperty('--zoom', zoom.toFixed(4));
    if (!isDesktopLayout() && zoom === 1) {
      viewport.scrollTo(0, 0);
      clampBoardPan();
    } else {
      const targetSL = rx * board.offsetWidth - ox;
      const targetST = ry * board.offsetHeight - oy;
      viewport.scrollLeft = Math.max(0, targetSL);
      viewport.scrollTop = Math.max(0, targetST);
      const excessX = viewport.scrollLeft - targetSL;
      const excessY = viewport.scrollTop - targetST;
      panX = excessX;
      panY = excessY;
      clampBoardPan();
    }
    scheduleCanvas();
  }
  function stepZoom(now: number) {
    const dt = Math.min(0.05, (now - zoomLast) / 1000);
    zoomLast = now;
    const diff = targetZoom - zoom;
    if (Math.abs(diff) < 0.002 || !animations || root.hidden) {
      setZoomImmediate(targetZoom, zoomX, zoomY);
      zoomFrame = 0;
      return;
    }
    setZoomImmediate(zoom + diff * (1 - Math.exp(-18 * dt)), zoomX, zoomY);
    zoomFrame = requestAnimationFrame(stepZoom);
  }
  function applyZoom(next: number, clientX?: number, clientY?: number, immediate = false) {
    const low = minZoom();
    const clamped = Math.min(maxZoom(), Math.max(low, next));
    const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
    targetZoom = target;
    zoomX = clientX;
    zoomY = clientY;
    if (immediate || !animations || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopZoom();
      setZoomImmediate(target, clientX, clientY);
      return;
    }
    if (!zoomFrame) {
      zoomLast = performance.now();
      zoomFrame = requestAnimationFrame(stepZoom);
    }
  }
  viewport.addEventListener('wheel', event => {
    if (dialog.open) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    const delta = event.deltaY * unit;
    if (!delta) return;
    const factor = Math.min(1.35, Math.max(0.74, Math.exp(-delta * 0.002)));
    applyZoom(targetZoom * factor, event.clientX, event.clientY);
  }, { passive: false });
  let pinchDist = 0;
  let pinchZoom = 1;
  const touchDist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  viewport.addEventListener('touchstart', event => {
    suppressMouseUntil = performance.now() + 600;
    if (paused) {
      setPaused(false);
      suppressClickUntil = performance.now() + 200;
      return;
    }
    if (event.touches.length === 2) {
      stopZoom();
      tapTile = -1;
      pinchDist = touchDist(event.touches[0]!, event.touches[1]!);
      pinchZoom = zoom;
    } else if (event.touches.length === 1) {
      const t0 = event.touches[0]!;
      tapTile = tileAtPoint(t0.clientX, t0.clientY);
      tapX = t0.clientX;
      tapY = t0.clientY;
    }
  }, { passive: true });
  viewport.addEventListener('touchmove', event => {
    if (event.touches.length === 2 && pinchDist > 0) {
      event.preventDefault();
      const t0 = event.touches[0]!, t1 = event.touches[1]!;
      const dist = touchDist(t0, t1);
      applyZoom(pinchZoom * (dist / pinchDist), (t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2, true);
      suppressClickUntil = performance.now() + 300;
    } else if (tapTile >= 0 && event.touches.length === 1) {
      const t0 = event.touches[0]!;
      if (Math.hypot(t0.clientX - tapX, t0.clientY - tapY) > 14) tapTile = -1;
    }
  }, { passive: false });
  viewport.addEventListener('touchend', event => {
    if (pinchDist > 0 && event.touches.length < 2) {
      pinchDist = 0;
      suppressClickUntil = performance.now() + 300;
    } else if (tapTile >= 0 && event.touches.length === 0) {
      const i = tapTile;
      tapTile = -1;
      if (performance.now() >= suppressClickUntil) {
        showFocus = false;
        move(i, marking);
      }
    }
  }, { passive: true });
  viewport.addEventListener('touchcancel', () => { pinchDist = 0; tapTile = -1; }, { passive: true });
  viewport.addEventListener('scroll', () => scheduleCanvas(), { passive: true });
  window.addEventListener('resize', () => { if (!root.hidden) scheduleCanvas(); });

  function scheduleCanvas() {
    if (canvasFrame || root.hidden) return;
    canvasFrame = requestAnimationFrame(now => {
      canvasFrame = 0;
      drawCanvas(now);
    });
  }
  function fillRounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    if (r <= 0.5) { c.fillRect(x, y, w, h); return; }
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function drawCanvas(now = performance.now()) {
    if (!ctx || root.hidden) return;
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.left = viewport.offsetLeft + 'px';
    canvas.style.top = viewport.offsetTop + 'px';
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const vRect = viewport.getBoundingClientRect();
    const bRect = board.getBoundingClientRect();
    const { side } = game.board;
    if (!bRect.width) return;
    const animate = canAnimate();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastCanvasTime) / 1000));
    lastCanvasTime = now;
    let shakeOffset = 0;
    let needsMore = false;
    if (animate && shakeStart > 0) {
      const tShake = (now - shakeStart) / 280;
      if (tShake < 1) {
        shakeOffset = Math.sin(tShake * Math.PI * 5) * (1 - tShake) * 6;
        needsMore = true;
      } else shakeStart = 0;
    } else shakeStart = 0;
    const winElapsed = animate && winStart > 0 ? now - winStart : -1;
    if (winElapsed >= 0 && winElapsed < 650) needsMore = true;
    else winStart = 0;
    let highlightAlpha = 0;
    if (highlightStart > 0 && highlightCells.length) {
      const dur = animate ? 160 : 100;
      const p = (now - highlightStart) / dur;
      if (p < 1) {
        highlightAlpha = animate ? Math.sin(p * Math.PI) : 0.7;
        needsMore = true;
      } else {
        highlightStart = 0;
        highlightCells = [];
      }
    }
    const pitch = bRect.width / side;
    const rawDetail = pitch <= 9 ? 0 : pitch >= 15 ? 1 : (pitch - 9) / 6;
    const targetDetail = rawDetail * rawDetail * (3 - 2 * rawDetail);
    if (!animate) {
      detailVis = targetDetail;
    } else if (Math.abs(targetDetail - detailVis) > 0.004) {
      detailVis += (targetDetail - detailVis) * (1 - Math.exp(-16 * dt));
      needsMore = true;
    } else {
      detailVis = targetDetail;
    }
    const ox = bRect.left - vRect.left + shakeOffset;
    const oy = bRect.top - vRect.top;
    const c0 = Math.max(0, Math.floor(-ox / pitch));
    const c1 = Math.min(side - 1, Math.ceil((w - ox) / pitch));
    const r0 = Math.max(0, Math.floor(-oy / pitch));
    const r1 = Math.min(side - 1, Math.ceil((h - oy) / pitch));
    const style = getComputedStyle(document.body);
    const cMatch = style.getPropertyValue('--match').trim() || '#c2e7d4';
    const cSelected = style.getPropertyValue('--selected').trim() || '#99dbbe';
    const cSurface = style.getPropertyValue('--surface').trim() || '#fffffc';
    const cLine = style.getPropertyValue('--line').trim() || '#acc2b9';
    const cPink = style.getPropertyValue('--pink').trim() || '#ffe4db';
    const cRed = style.getPropertyValue('--red').trim() || '#d14e4a';
    const cAccent = style.getPropertyValue('--accent').trim() || '#18765f';
    const cInk = style.getPropertyValue('--ink').trim() || '#1a3934';
    const dark = document.body.dataset.mode === 'dark';
    const numColors = dark
      ? ['', '#91caff', '#92edc3', '#ffa591', '#d8b6ff', '#ffbed4', '#7beaf5', cInk, cInk]
      : ['', '#2866bd', '#137750', '#c14730', '#7351b5', '#973750', '#04748b', cInk, cInk];
    const gap = pitch >= 10 ? 1 : 0;
    const radius = pitch >= 14 ? Math.min(4, pitch * 0.09) : 0;
    const lost = game.hit >= 0;
    const bx = Math.max(0, ox), by = Math.max(0, oy);
    const bx2 = Math.min(w, ox + bRect.width), by2 = Math.min(h, oy + bRect.height);
    if (bx2 > bx && by2 > by) {
      ctx.fillStyle = cLine;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(bx, by, bx2 - bx, by2 - by);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(7, Math.floor(pitch * 0.52));
    ctx.font = '700 ' + fontSize + 'px "Segoe UI",system-ui,sans-serif';
    for (const [k, item] of animItems) {
      if (!animate || now >= item.start + item.duration) animItems.delete(k);
    }
    if (animItems.size > 0) needsMore = true;
    for (let r = r0; r <= r1; r++) {
      const y = oy + r * pitch;
      const row = r * side;
      for (let c = c0; c <= c1; c++) {
        const i = row + c;
        const x = ox + c * pitch;
        const open = game.isOpen(i);
        const flag = game.isFlag(i);
        const mine = lost && game.isMine(i);
        const wrong = lost && flag && !mine;
        const size = Math.max(1, pitch - gap);
        const cx = x + size / 2, cy = y + size / 2;
        const anim = animate ? animItems.get(i) : undefined;
        let tileScale = 1, tileAlpha = 1, iconScale = 1;
        if (anim) {
          const p = Math.min(1, Math.max(0, (now - anim.start) / anim.duration));
          if (anim.kind === 'reveal') {
            if (now < anim.start) {
              // Still waiting for wave delay: draw covered tile before popping open.
              ctx.fillStyle = cMatch;
              fillRounded(ctx, x, y, size, size, radius);
              continue;
            }
            const ease = 1 - Math.pow(1 - p, 3);
            tileScale = 0.84 + 0.16 * ease;
            tileAlpha = 0.4 + 0.6 * ease;
          } else if (anim.kind === 'flag') {
            iconScale = p < 0.65 ? 0.35 + (p / 0.65) * 0.8 : 1.15 - ((p - 0.65) / 0.35) * 0.15;
          } else if (anim.kind === 'hit') {
            tileScale = p < 0.45 ? 0.84 + (p / 0.45) * 0.24 : 1.08 - ((p - 0.45) / 0.55) * 0.08;
          }
        }
        if (winElapsed >= 0 && flag) {
          const delay = Math.min(260, (r + c) * 12);
          const p = (winElapsed - delay) / 340;
          if (p > 0 && p < 1) iconScale = 1 + Math.sin(p * Math.PI) * 0.18;
        }
        const isCovered = !open && !mine && !wrong;
        if (tileScale !== 1 || tileAlpha !== 1) {
          ctx.save();
          ctx.globalAlpha = tileAlpha;
          ctx.translate(cx, cy);
          ctx.scale(tileScale, tileScale);
          ctx.translate(-cx, -cy);
        }
        if (i === game.hit) ctx.fillStyle = '#e45a45';
        else if (wrong) ctx.fillStyle = cPink;
        else if (open || mine) ctx.fillStyle = cSurface;
        else ctx.fillStyle = i === hoverTile && !game.over ? cSelected : cMatch;
        fillRounded(ctx, x, y, size, size, isCovered ? radius : 0);
        if (flag && !wrong && detailVis < 0.999) {
          ctx.save();
          ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.42;
          ctx.fillStyle = '#f76145';
          fillRounded(ctx, x, y, size, size, radius);
          ctx.restore();
        } else if (open && !mine && detailVis < 0.999) {
          const n = game.clue(i);
          if (n > 0) {
            ctx.save();
            ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.45;
            ctx.fillStyle = numColors[n] || cInk;
            ctx.fillRect(x, y, size, size);
            ctx.restore();
          }
        }
        if (detailVis > 0.01) {
          const dScale = iconScale * (0.68 + 0.32 * detailVis);
          const needTransform = dScale !== 1 || detailVis < 0.999;
          if (needTransform) {
            ctx.save();
            ctx.globalAlpha = tileAlpha * detailVis;
            if (dScale !== 1) {
              ctx.translate(cx, cy);
              ctx.scale(dScale, dScale);
              ctx.translate(-cx, -cy);
            }
          }
          if (wrong) {
            const s = size * 0.24;
            ctx.strokeStyle = cRed;
            ctx.lineWidth = Math.max(1.5, size * 0.08);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
            ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
            ctx.stroke();
          } else if (flag) {
            const s = size * 0.28;
            ctx.strokeStyle = cInk;
            ctx.lineWidth = Math.max(1.5, size * 0.08);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - s * 0.2, cy + s); ctx.lineTo(cx - s * 0.2, cy - s);
            ctx.moveTo(cx - s * 0.85, cy + s); ctx.lineTo(cx + s * 0.85, cy + s);
            ctx.stroke();
            ctx.fillStyle = '#f76145';
            ctx.beginPath();
            ctx.moveTo(cx - s * 0.1, cy - s);
            ctx.lineTo(cx + s, cy - s * 0.42);
            ctx.lineTo(cx - s * 0.1, cy + s * 0.16);
            ctx.closePath();
            ctx.fill();
          } else if (mine) {
            const mColor = i === game.hit ? '#ffffff' : cInk;
            const mr = size * 0.22;
            const spike = size * 0.32;
            ctx.strokeStyle = mColor;
            ctx.lineWidth = Math.max(1.4, size * 0.075);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - spike, cy); ctx.lineTo(cx + spike, cy);
            ctx.moveTo(cx, cy - spike); ctx.lineTo(cx, cy + spike);
            const ds = spike * 0.72;
            ctx.moveTo(cx - ds, cy - ds); ctx.lineTo(cx + ds, cy + ds);
            ctx.moveTo(cx + ds, cy - ds); ctx.lineTo(cx - ds, cy + ds);
            ctx.stroke();
            ctx.fillStyle = mColor;
            ctx.beginPath();
            ctx.arc(cx, cy, mr, 0, Math.PI * 2);
            ctx.fill();
            if (size >= 16) {
              ctx.fillStyle = i === game.hit ? '#e45a45' : cSurface;
              ctx.beginPath();
              ctx.arc(cx - mr * 0.35, cy - mr * 0.35, mr * 0.24, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (open) {
            const n = game.clue(i);
            if (n > 0) {
              ctx.fillStyle = numColors[n] || cInk;
              ctx.fillText(String(n), cx, cy + size * 0.03);
            }
          }
          if (needTransform) ctx.restore();
        }
        if (tileScale !== 1 || tileAlpha !== 1) ctx.restore();
        if (highlightAlpha > 0 && highlightCells.includes(i) && isCovered) {
          ctx.save();
          ctx.globalAlpha = 0.28 * highlightAlpha;
          ctx.fillStyle = cAccent;
          fillRounded(ctx, x, y, size, size, radius);
          ctx.globalAlpha = 0.85 * highlightAlpha;
          ctx.strokeStyle = cAccent;
          ctx.lineWidth = Math.max(1.5, Math.min(2.5, size * 0.07));
          if (radius > 0.5) {
            ctx.beginPath();
            ctx.roundRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2), Math.max(0, radius - 0.5));
            ctx.stroke();
          } else {
            ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
          }
          ctx.restore();
        }
        if (showFocus && i === focus) {
          ctx.strokeStyle = cAccent;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
        }
      }
    }
    if (needsMore) scheduleCanvas();
  }

  function renderSettings(container: HTMLElement) {
    const m = text();
    const box = document.createElement('div');
    box.className = 'mine-pref';
    const modeHeading = document.createElement('div');
    modeHeading.className = 'mine-pref-title';
    modeHeading.textContent = m.modeTitle;
    const modeGroup = document.createElement('div');
    modeGroup.className = 'record-filter';
    const normalBtn = document.createElement('button');
    const expertBtn = document.createElement('button');
    normalBtn.textContent = m.normal;
    expertBtn.textContent = m.expert;
    function syncMode() {
      normalBtn.setAttribute('aria-pressed', String(game.mode === 'normal'));
      expertBtn.setAttribute('aria-pressed', String(game.mode === 'expert'));
    }
    normalBtn.onclick = () => { if (game.mode !== 'normal') start('normal'); };
    expertBtn.onclick = () => { if (game.mode !== 'expert') start('expert'); };
    syncMode();
    modeGroup.append(normalBtn, expertBtn);
    const modeDivider = document.createElement('hr');
    modeDivider.className = 'settings-divider';
    box.append(modeHeading, modeGroup, modeDivider);
    const heading = document.createElement('div');
    heading.className = 'mine-pref-title';
    heading.textContent = m.tapAction;
    const group = document.createElement('div');
    group.className = 'record-filter';
    const digBtn = document.createElement('button');
    const flagBtn = document.createElement('button');
    digBtn.textContent = m.dig;
    flagBtn.textContent = m.flag;
    const tapHelp = document.createElement('small');
    function sync() {
      digBtn.setAttribute('aria-pressed', String(!tapFlag));
      flagBtn.setAttribute('aria-pressed', String(tapFlag));
      tapHelp.textContent = m.tapHelp
        .replace('{l}', tapFlag ? m.flag : m.dig)
        .replace('{r}', tapFlag ? m.dig : m.flag);
    }
    digBtn.onclick = () => { tapFlag = false; marking = false; savePrefs(); sync(); render(); };
    flagBtn.onclick = () => { tapFlag = true; marking = true; savePrefs(); sync(); render(); };
    sync();
    group.append(digBtn, flagBtn);
    box.append(heading, group, tapHelp);
    const animDivider = document.createElement('hr');
    animDivider.className = 'settings-divider';
    const animToggle = document.createElement('label');
    const animInput = document.createElement('input');
    animInput.type = 'checkbox';
    animInput.checked = animations;
    animInput.onchange = () => {
      animations = animInput.checked;
      savePrefs();
      render();
    };
    animToggle.append(m.animations, animInput);
    const animHelp = document.createElement('small');
    animHelp.textContent = m.animHelp;
    box.append(animDivider, animToggle, animHelp);
    container.append(box);
  }
  button('mineOptions').onclick = () => {
    modal(text().settings);
    renderSettings(content);
  };
  button('mineNormal').onclick = () => { if (game.mode !== 'normal') start('normal'); };
  button('mineExpert').onclick = () => { if (game.mode !== 'expert') start('expert'); };
  button('mineDig').onclick = () => { marking = false; render(); };
  button('mineFlag').onclick = () => { marking = true; render(); };
  button('minePause').onclick = () => {
    if (!game.openCount || game.over) return;
    setPaused(!paused);
  };

  function drawTile(tile: HTMLElement, n: number | undefined, icon?: string) {
    tile.className = 'mine-tile' + (n === undefined ? ' covered' : '');
    if (n) tile.dataset.n = String(n);
    else delete tile.dataset.n;
    if (icon) tile.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>';
    else tile.textContent = n ? String(n) : '';
  }

  function render() {
    const m = text();
    const { side, level } = game.board;
    root.classList.toggle('no-anim', !animations);
    board.style.setProperty('--side', String(side));
    const colon = document.documentElement.lang === 'en' ? ': ' : '：';
    get('#mineSetup span').textContent = t.difficulty + colon + side + '×' + side + ' · ' + t[level];
    label('mineRestart', m.restart);
    label('mineOptions', m.settings);
    const lost = game.hit >= 0;
    const expert = game.mode === 'expert';
    const remaining = game.board.total - game.flagCount;
    showTime();
    label('mineBoard', m.title);
    label('minePause', paused ? t.resume : t.pause);
    button('minePause').setAttribute('aria-pressed', String(paused));
    button('minePause').disabled = !game.openCount || game.over;
    button('mineNormal').textContent = m.normal;
    button('mineExpert').textContent = m.expert;
    button('mineNormal').setAttribute('aria-pressed', String(!expert));
    button('mineExpert').setAttribute('aria-pressed', String(expert));
    get('.mine-count b').textContent = String(remaining);
    get('.mine-count span').textContent = m.flags;
    get('.mine-count').title = m.flags;
    const statusText = game.won ? m.win : game.guessed ? m.guess : lost ? m.loss :
      game.openCount ? m.playing : m.ready;
    get('.mine-message').classList.toggle('lost', lost);
    get('.mine-message h2').textContent = statusText;
    get('.mine-message p').textContent = game.won ? m.result : game.guessed ? m.changed : lost ? m.exploded :
      expert ? m.expertRule : m.normalRule;
    const overlay = get('#mineOverlay');
    overlay.hidden = !game.over;
    overlay.classList.toggle('lost', lost);
    get('#mineOutcome').textContent = statusText;
    get('#mineFloatRestart span').textContent = m.restart;
    progress.max = game.cellCount - game.board.total;
    progress.value = game.openCount;
    progress.setAttribute('aria-label', m.progress);
    get('.mine-progress span').textContent = m.progress;
    get('.mine-progress b').textContent = progress.value + ' / ' + progress.max;
    get('#mineDig span').textContent = m.dig;
    get('#mineFlag span').textContent = m.flag;
    button('mineDig').setAttribute('aria-pressed', String(!marking));
    button('mineFlag').setAttribute('aria-pressed', String(marking));
    button('mineDig').disabled = button('mineFlag').disabled = game.over;
    get('#mineNew span').textContent = t.newGame;
    scheduleCanvas();
  }

  function preview() {
    const sample = document.createElement('div');
    sample.className = 'preview mine-preview';
    sample.setAttribute('aria-hidden', 'true');
    for (const value of ['..1F..', '.1112.', '.2001F', 'F21011', '..2110', '...F10'].join('')) {
      const tile = document.createElement('span');
      drawTile(tile, /\d/.test(value) ? Number(value) : undefined, value === 'F' ? 'pennant' : undefined);
      sample.append(tile);
    }
    return sample;
  }
  function seedMidGame(fraction: number) {
    const { side, total } = game.board;
    const safeTotal = game.cellCount - total;
    const targetOpen = Math.min(safeTotal - 1, Math.max(1, Math.round(safeTotal * fraction)));
    const center = Math.floor(side / 2) * side + Math.floor(side / 2);
    game.reveal(center);
    if (game.openCount < targetOpen) {
      const visited = new Uint8Array(game.cellCount);
      const queue: number[] = [];
      for (let i = 0; i < game.cellCount; i++) {
        if (game.isOpen(i)) { visited[i] = 1; queue.push(i); }
      }
      for (let head = 0; head < queue.length && game.openCount < targetOpen; head++) {
        const cur = queue[head]!;
        const x = cur % side, y = Math.floor(cur / side);
        const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
        const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
        for (let r = r0; r <= r1 && game.openCount < targetOpen; r++) {
          const row = r * side;
          for (let c = c0; c <= c1 && game.openCount < targetOpen; c++) {
            const j = row + c;
            if (visited[j] || game.isMine(j)) continue;
            visited[j] = 1;
            if (!game.isOpen(j)) {
              if (game instanceof Mines.Game) game.open.add(j);
              else game.reveal(j);
            }
            queue.push(j);
          }
        }
      }
    }
    // Flag mines surrounded mostly by opened clues so the mid-game frontier looks natural.
    for (let i = 0; i < game.cellCount; i++) {
      if (!game.isMine(i) || game.isFlag(i)) continue;
      const x = i % side, y = Math.floor(i / side);
      const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
      const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
      let openNeighbors = 0, totalNeighbors = 0;
      for (let r = r0; r <= r1; r++) {
        const row = r * side;
        for (let c = c0; c <= c1; c++) {
          const j = row + c;
          if (j !== i) { totalNeighbors++; if (game.isOpen(j)) openNeighbors++; }
        }
      }
      if (openNeighbors >= Math.max(3, totalNeighbors - 2)) game.flag(i);
    }
    elapsed = Math.min(3599_000, Math.round(game.openCount * 180));
    last = performance.now();
    persist(true);
    render();
    centerViewport();
    scheduleCanvas();
  }

  function parseMineState(raw: string | undefined): { kind: 'mid'; fraction: number } | { kind: 'win' | 'loss' } | undefined {
    if (!raw) return undefined;
    const s = raw.trim().toLowerCase();
    if (s === 'win' || s === 'won') return { kind: 'win' };
    if (s === 'loss' || s === 'lose' || s === 'lost') return { kind: 'loss' };
    if (s === 'mid' || s === 'half' || s === '1' || s === 'true' || s === 'yes') return { kind: 'mid', fraction: 0.5 };
    const n = Number(s);
    if (Number.isFinite(n) && n > 0) {
      const frac = n > 1 ? n / 100 : n;
      return { kind: 'mid', fraction: Math.max(0.05, Math.min(0.95, frac)) };
    }
    return undefined;
  }

  function parseStartCell(raw: string | undefined, side: number): number | undefined {
    if (!raw) return undefined;
    const match = raw.trim().match(/^(\d+)\s*[,xX:\s]\s*(\d+)$/);
    if (match) {
      const r = Number(match[1]), c = Number(match[2]);
      if (r >= 1 && r <= side && c >= 1 && c <= side) return (r - 1) * side + (c - 1);
      if (r >= 0 && r < side && c >= 0 && c < side) return r * side + c;
      return undefined;
    }
    const idx = Number(raw.trim());
    return Number.isInteger(idx) && idx >= 0 && idx < side * side ? idx : undefined;
  }

  function launchGame(options: LaunchOptions) {
    const mode: Mines.Mode = options.mode === 'expert' ? 'expert'
      : options.mode === 'normal' ? 'normal' : game.mode;
    const side = options.size !== undefined && Mines.isValidSide(options.size)
      ? options.size : game.board.side;
    const level: Mines.Difficulty = options.difficulty ?? game.board.level;
    const seed = options.seed?.trim() || undefined;
    const startCell = parseStartCell(options.start, side);
    if (options.tap) {
      tapFlag = options.tap === 'flag';
      marking = tapFlag;
      savePrefs();
    }
    if (options.anim !== undefined) {
      animations = options.anim;
      savePrefs();
    }
    const parsedState = parseMineState(options.state);
    const needReset = !!options.fresh || !!parsedState || !!seed || startCell !== undefined ||
      mode !== game.mode || side !== game.board.side || level !== game.board.level;
    if (needReset) reset(mode, side, level, seed, !!seed && !parsedState, !parsedState ? startCell : undefined);
    if (parsedState?.kind === 'mid') {
      seedMidGame(parsedState.fraction);
    } else if (parsedState?.kind === 'win') {
      const center = Math.floor(side / 2) * side + Math.floor(side / 2);
      game.reveal(center);
      for (let i = 0; i < game.cellCount; i++) {
        if (!game.isMine(i) && !game.isOpen(i)) {
          if (game instanceof Mines.Game) game.open.add(i);
          else game.reveal(i);
        }
      }
      if (game instanceof Mines.Game && game.won) {
        for (const j of game.layout) game.flags.add(j);
      }
      elapsed = Math.min(3599_000, Math.round(game.openCount * 150));
      render();
      centerViewport();
      scheduleCanvas();
    } else if (parsedState?.kind === 'loss') {
      const center = Math.floor(side / 2) * side + Math.floor(side / 2);
      game.reveal(center);
      for (let i = 0; i < game.cellCount; i++) {
        if (game.isMine(i)) { game.reveal(i); break; }
      }
      elapsed = 12_000;
      render();
      centerViewport();
      scheduleCanvas();
    }
    if (options.zoom !== undefined) {
      const target = options.zoom;
      requestAnimationFrame(() => {
        applyZoom(target, undefined, undefined, true);
        centerViewport();
        scheduleCanvas();
      });
    }
  }

  return {
    id: 'mines', title: () => text().title, category: () => t.category, description: () => text().intro,
    preview, resumable,
    launch: launchGame,
    render: () => {
      last = performance.now();
      render();
      if (!viewport.scrollLeft && !viewport.scrollTop) {
        requestAnimationFrame(() => { centerViewport(); scheduleCanvas(); });
      }
    },
    leave: () => { setPaused(false); stopPan(); stopZoom(); resetMouseState(); tick(); persist(true); if (game.over) start(game.mode); },
    help: () => {
      modal(t.help);
      const m = text();
      function section(title: string, items: string[]) {
        const wrap = document.createElement('div');
        wrap.className = 'mine-help-section';
        const h3 = document.createElement('h3');
        h3.textContent = title;
        wrap.append(h3);
        for (const line of items) {
          const p = document.createElement('p');
          p.textContent = line;
          wrap.append(p);
        }
        content.append(wrap);
      }
      section(m.gameplayTitle, [m.rules, m.modes]);
      section(m.controlsTitle, [m.controls, m.keyControls]);
    },
    settings: renderSettings
  };
}

registerBundle('mines', () => [minesGame()]);
