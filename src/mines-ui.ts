function minesGame(): Game {
  const key = 'mines.v1';
  const prefsKey = 'mines.prefs.v1';
  const root = get('#mines');
  const board = get('#mineBoard');
  const viewport = get('#mineWindow');
  const canvas = get<HTMLCanvasElement>('#mineCanvas');
  const ctx = canvas.getContext('2d');
  const timer = get('#mines time');
  const text = () => mineText[document.documentElement.lang as Locale];
  const saved = read(key);
  const savedPrefs = read(prefsKey);
  let tapFlag = isObject(savedPrefs)
    ? (typeof savedPrefs.tapFlag === 'boolean' ? savedPrefs.tapFlag : savedPrefs.swapButtons === true)
    : false;
  let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
  const savePrefs = () => save(prefsKey, { tapFlag, animations });
  const desktop = window.matchMedia('(min-width: 861px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
  let restoringLarge = false;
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
    restoringLarge = true;
    void openLargeDB().then(db => {
      if (!db || !restoringLarge) return;
      try {
        const tx = db.transaction('saves', 'readonly');
        const req = tx.objectStore('saves').get('mines.large.v1');
        req.onsuccess = () => {
          if (!restoringLarge || game.openCount || game.flagCount) return;
          restoringLarge = false;
          const rec = req.result;
          if (!isObject(rec)) return;
          const loaded = Mines.LargeGame.restoreSnapshot(rec.snapshot);
          if (!loaded || loaded.board.side !== restoredConfig.side ||
              loaded.board.level !== restoredConfig.level || loaded.mode !== restoredConfig.mode) return;
          game = loaded;
          elapsed = typeof rec.elapsed === 'number' && Number.isFinite(rec.elapsed) ? Math.max(0, rec.elapsed) : 0;
          last = performance.now();
          if (!root.hidden) render();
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
  let redrawAll = true;
  let dirtyTiles = new Set<number>();
  let palette: ReturnType<typeof readPalette> | undefined;
  let overview: ReturnType<typeof createOverview> | undefined;
  let hoverTile = -1;
  let showFocus = false;
  let tapTile = -1;
  let tapX = 0;
  let tapY = 0;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let touchDragging = false;
  // Double tap zooms in; a third tap zooms back out from the same base zoom.
  const multiTapDelay = 300;
  const multiTapSlop = 24;
  const multiTapZoom = 2;
  let pendingTap: { tile: number; flag: boolean; x: number; y: number; timer: number } | null = null;
  let tapChain = 0;
  let tapChainBaseZoom = 1;
  let tapChainTimer = 0;
  let lastTapAt = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let suppressClickUntil = 0;
  let suppressMouseUntil = 0;
  let downTile = -1;
  let downButton = -1;
  let downX = 0;
  let downY = 0;
  let dragX = 0;
  let dragY = 0;
  let dragging = false;
  // Keep the same board position under the viewport center across rotations.
  let centerX = 0.5;
  let centerY = 0.5;
  const dragThreshold = 12;
  // Momentum panning after a touch drag: velocity decays exponentially (1/s).
  const inertiaFriction = 4.2;
  const inertiaMinReleaseSpeed = 0.1; // px/ms
  const inertiaMinSpeed = 0.02; // px/ms
  const inertiaMaxSpeed = 3.5; // px/ms
  let inertiaFrame = 0;
  let inertiaLast = 0;
  let inertiaVx = 0;
  let inertiaVy = 0;
  let inertiaSamples: { x: number; y: number; t: number }[] = [];

  function baseBoardSize() {
    if (desktop.matches) return game.board.side * defaultTile;
    const available = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320);
    return Math.max(1, available - 24);
  }
  function boardPixelSize(z = zoom) {
    return baseBoardSize() * z;
  }
  function clampCamera() {
    const vpW = viewport.clientWidth;
    const vpH = viewport.clientHeight;
    const bw = boardPixelSize();
    if (!vpW || !vpH || !bw) return;
    const keepX = Math.min(72, bw * 0.3, vpW * 0.3);
    const keepY = Math.min(72, bw * 0.3, vpH * 0.3);
    const marginX = (vpW / 2 - keepX) / bw;
    const marginY = (vpH / 2 - keepY) / bw;
    centerX = Math.max(-marginX, Math.min(1 + marginX, centerX));
    centerY = Math.max(-marginY, Math.min(1 + marginY, centerY));
  }
  function panBy(dx: number, dy: number) {
    const size = boardPixelSize();
    centerX -= dx / size;
    centerY -= dy / size;
    clampCamera();
    scheduleCanvas();
  }
  function stopInertia() {
    inertiaSamples = [];
    inertiaVx = 0;
    inertiaVy = 0;
    if (inertiaFrame) {
      cancelAnimationFrame(inertiaFrame);
      inertiaFrame = 0;
    }
  }
  function addInertiaSample(x: number, y: number) {
    const now = performance.now();
    inertiaSamples.push({ x, y, t: now });
    while (inertiaSamples.length > 2 && now - inertiaSamples[0]!.t > 110) inertiaSamples.shift();
  }
  function releaseInertia() {
    const now = performance.now();
    const samples = inertiaSamples;
    inertiaSamples = [];
    if (!canAnimate() || samples.length < 2) return;
    const last = samples[samples.length - 1]!;
    if (now - last.t > 80) return; // The finger rested before lifting.
    while (samples.length > 1 && last.t - samples[0]!.t > 110) samples.shift();
    if (samples.length < 2) return;
    const first = samples[0]!;
    const dt = last.t - first.t;
    if (dt < 8) return;
    let vx = (last.x - first.x) / dt;
    let vy = (last.y - first.y) / dt;
    const speed = Math.hypot(vx, vy);
    if (speed < inertiaMinReleaseSpeed) return;
    if (speed > inertiaMaxSpeed) {
      vx *= inertiaMaxSpeed / speed;
      vy *= inertiaMaxSpeed / speed;
    }
    inertiaVx = vx;
    inertiaVy = vy;
    inertiaLast = now;
    inertiaFrame = requestAnimationFrame(stepInertia);
  }
  function stepInertia(now: number) {
    inertiaFrame = 0;
    if (paused || dialog.open) {
      inertiaVx = 0;
      inertiaVy = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - inertiaLast) / 1000));
    inertiaLast = now;
    if (dt <= 0) {
      inertiaFrame = requestAnimationFrame(stepInertia);
      return;
    }
    const beforeX = centerX;
    const beforeY = centerY;
    const size = boardPixelSize();
    const decay = Math.exp(-inertiaFriction * dt);
    // Integral of v * exp(-friction * t) over this frame, in px.
    const travel = ((1 - decay) / inertiaFriction) * 1000;
    const dx = inertiaVx * travel;
    const dy = inertiaVy * travel;
    panBy(dx, dy);
    if (Math.abs((beforeX - centerX) * size - dx) > 0.01) inertiaVx = 0;
    if (Math.abs((beforeY - centerY) * size - dy) > 0.01) inertiaVy = 0;
    inertiaVx *= decay;
    inertiaVy *= decay;
    if (Math.hypot(inertiaVx, inertiaVy) < inertiaMinSpeed) {
      inertiaVx = 0;
      inertiaVy = 0;
      return;
    }
    inertiaFrame = requestAnimationFrame(stepInertia);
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
    // Leaving before IndexedDB responds must not replace the saved board
    // with the empty placeholder. A move or a new game supersedes the read.
    if (restoringLarge && !game.openCount && !game.flagCount) return;
    restoringLarge = false;
    if (game instanceof Mines.Game) {
      save(key, game.over ? { game: game.fresh(), elapsed: 0, resumable: false } : { game, elapsed, focus, resumable: resumable() });
    } else {
      const config = { mode: game.mode, side: game.board.side, level: game.board.level };
      save(key, { config, resumable: resumable() });
      scheduleLargeSave(immediate);
    }
  }
  let displayedSeconds = -1;
  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    if (seconds === displayedSeconds) return;
    displayedSeconds = seconds;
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
    if (paused) { stopPan(); stopInertia(); resetMouseState(); cancelMultiTap(); }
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
    if (document.hidden) stopInertia();
    if (!root.hidden) persist(true);
  });
  window.addEventListener('pagehide', () => { if (!root.hidden) persist(true); });

  function canAnimate() {
    return animations && !reducedMotion.matches;
  }
  function move(i: number, flag: boolean) {
    if (game.over || paused || dialog.open || i < 0 || i >= game.cellCount) return;
    tick();
    focus = i;
    const animate = canAnimate();
    const wasOpen = game.isOpen(i);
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
    const opened = game.openCount - before;
    if (!opened && game.flagCount === flags && !game.over) {
      scheduleTiles();
      return;
    }
    if (animate) {
      const now = performance.now();
      const { side } = game.board;
      const ox = i % side, oy = Math.floor(i / side);
      if (opened) {
        for (const cell of game.lastOpened) {
          const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
          animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
        }
      } else if (game.flagCount > flags) {
        animItems.set(i, { kind: 'flag', start: now, duration: 200 });
      }
      if (game.hit >= 0) {
        shakeStart = now;
        animItems.set(game.hit, { kind: 'hit', start: now, duration: 240 });
      }
      if (game.won) winStart = now;
    }
    if (game.hit >= 0) tone(135);
    else if (game.won) { tone(660); tone(880, .13); }
    else if (game.openCount !== before) tone(520);
    else if (game.flagCount !== flags) tone(360);
    // A large flood can exceed the bounded list of animated cells.
    if (game.over || opened > game.lastOpened.length) {
      overview = undefined;
      scheduleCanvas();
    } else {
      for (const cell of opened ? game.lastOpened : [i]) {
        dirtyTiles.add(cell);
        overview?.update(cell);
      }
      scheduleTiles();
    }
    if (!before || game.over) renderStatus();
    else if (game.flagCount !== flags) showRemaining();
    persist();
  }

  function tileAtPoint(clientX: number, clientY: number) {
    const vRect = viewport.getBoundingClientRect();
    const bw = boardPixelSize();
    if (!bw) return -1;
    const x = clientX - vRect.left - vRect.width / 2 + centerX * bw;
    const y = clientY - vRect.top - vRect.height / 2 + centerY * bw;
    if (x < 0 || x >= bw || y < 0 || y >= bw) return -1;
    const { side } = game.board;
    const col = Math.floor(x / (bw / side));
    const row = Math.floor(y / (bw / side));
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
    stopInertia();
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
  });
  viewport.addEventListener('mousemove', event => {
    if (downButton >= 0 || dialog.open || paused || game.over) return;
    const tile = tileIndex(event);
    const next = tile >= 0 && !game.isOpen(tile) ? tile : -1;
    if (next !== hoverTile) {
      hoverTile = next;
      scheduleTiles();
    }
  });
  viewport.addEventListener('mouseleave', () => {
    if (hoverTile !== -1) { hoverTile = -1; scheduleTiles(); }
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
    scheduleTiles();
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
    if (key === 'h') {
      event.preventDefault();
      showHint();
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
    const bw = boardPixelSize();
    const canPan = bw > viewport.clientWidth + 1 || bw > viewport.clientHeight + 1;
    if (canPan) {
      stopInertia();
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
  window.addEventListener('blur', () => { resetMouseState(); stopPan(); stopInertia(); });

  function centerViewport() {
    centerX = centerY = 0.5;
  }
  function centerOnCell(i: number) {
    const { side } = game.board;
    centerX = (i % side + 0.5) / side;
    centerY = (Math.floor(i / side) + 0.5) / side;
  }
  function reset(mode: Mines.Mode, side = game.board.side, level = game.board.level, seed?: string, autoOpen = false, startAt?: number) {
    resetBoard(Mines.create(mode, side, level, seed), autoOpen, startAt);
  }
  function resetBoard(next: Mines.AnyGame, autoOpen = false, startAt?: number) {
    closeModal();
    setPaused(false);
    restoringLarge = false;
    const leavingLarge = game instanceof Mines.LargeGame && next instanceof Mines.Game;
    game = next;
    if (leavingLarge) scheduleLargeSave(true);
    last = performance.now();
    elapsed = focus = 0;
    hoverTile = -1;
    showFocus = false;
    animItems.clear();
    highlightCells = [];
    highlightStart = 0;
    shakeStart = winStart = 0;
    marking = defaultMarking();
    stopZoom();
    stopInertia();
    cancelMultiTap();
    zoom = targetZoom = 1;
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
  button('mineInfo').onclick = () => {
    const m = text();
    const { side, level, total } = game.board;
    const rows: [string, string | number][] = [
      [m.modeTitle, m[game.mode]], [m.size, side + '×' + side], [t.difficulty, t[level]],
      [m.density, (100 * total / game.cellCount).toFixed(1) + '%'],
      [m.progress, game.openCount + ' / ' + (game.cellCount - total)],
    ];
    if (game.benchmark) rows.push(['3BV', game.benchmark]);
    showBoardDetails(rows, game.seed, marking ? m.flag : m.dig, marking ? m.dig : m.flag, button('mineRestart'));
    if (portrait.matches) action(t.newGame, configure);
  };
  button('mineSetup').onclick = () => {
    if (portrait.matches) button('mineInfo').click();
    else configure();
  };
  button('mineNew').onclick = configure;
  function showHint() {
    if (dialog.open || game.over) return;
    if (paused) setPaused(false);
    tick();
    cancelMultiTap();
    const m = text();
    modal(m.hint);
    if (!game.openCount) return paragraph(m.hintFirst);
    const hint = Mines.findHint(game);
    if (!hint) return paragraph(m.hintStalled);
    const flagged = game.isFlag(hint.target);
    const { side } = game.board;
    explainMineHint(hint, side, flagged, document.documentElement.lang as Locale).forEach(paragraph);
    action(hint.mine ? m.flag : flagged ? m.unflag : m.dig, () => {
      closeModal();
      stopInertia();
      stopZoom();
      showFocus = true;
      // Keep a hinted tile visible on zoomed boards and on large touch layouts.
      if (boardPixelSize() / side < 16) zoom = targetZoom = Math.min(maxZoom(), 22 * side / baseBoardSize());
      if (boardPixelSize() > Math.min(viewport.clientWidth, viewport.clientHeight)) centerOnCell(hint.target);
      else centerViewport();
      scheduleCanvas();
      move(hint.target, hint.mine || flagged);
    });
    action(t.cancel, closeModal, false);
  }
  button('mineHint').onclick = showHint;
  button('mineRestart').onclick = () => {
    if (!portrait.matches) return reset(game.mode);
    game.restart();
    resetBoard(game);
  };
  button('mineFloatRestart').onclick = () => reset(game.mode);
  function minZoom() {
    if (!desktop.matches) return 1;
    const fit = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320) / (game.board.side * defaultTile);
    return Math.min(1, Math.max(game.board.side > Mines.maxNoGuessSide ? 0.12 : 0.35, fit));
  }
  function maxZoom() {
    if (desktop.matches) return 3;
    return Math.min(game.board.side > Mines.maxNoGuessSide ? 80 : 6, Math.max(3, (game.board.side * 48) / baseBoardSize()));
  }
  function stopZoom() {
    if (zoomFrame) { cancelAnimationFrame(zoomFrame); zoomFrame = 0; }
  }
  function setZoomImmediate(next: number, clientX?: number, clientY?: number) {
    if (Math.abs(next - zoom) < 0.0005 && (next === 1) === (zoom === 1)) return;
    const vpW = viewport.clientWidth;
    const vpH = viewport.clientHeight;
    if (!vpW || !vpH) { zoom = next; return; }
    const vRect = viewport.getBoundingClientRect();
    const dx = clientX === undefined ? 0 : clientX - vRect.left - vpW / 2;
    const dy = clientY === undefined ? 0 : clientY - vRect.top - vpH / 2;
    const delta = 1 / boardPixelSize(zoom) - 1 / boardPixelSize(next);
    centerX += dx * delta;
    centerY += dy * delta;
    zoom = next;
    clampCamera();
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
    stopInertia();
    const low = minZoom();
    const clamped = Math.min(maxZoom(), Math.max(low, next));
    const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
    targetZoom = target;
    zoomX = clientX;
    zoomY = clientY;
    if (immediate || !canAnimate()) {
      stopZoom();
      setZoomImmediate(target, clientX, clientY);
      return;
    }
    if (!zoomFrame) {
      zoomLast = performance.now();
      zoomFrame = requestAnimationFrame(stepZoom);
    }
  }
  function clearPendingTap() {
    if (!pendingTap) return;
    clearTimeout(pendingTap.timer);
    pendingTap = null;
  }
  function flushPendingTap() {
    if (!pendingTap) return;
    const tap = pendingTap;
    clearTimeout(tap.timer);
    pendingTap = null;
    showFocus = false;
    move(tap.tile, tap.flag);
  }
  function resetTapChain() {
    if (tapChainTimer) { clearTimeout(tapChainTimer); tapChainTimer = 0; }
    tapChain = 0;
  }
  function settlePendingTap() {
    flushPendingTap();
    resetTapChain();
  }
  function cancelMultiTap() {
    clearPendingTap();
    resetTapChain();
  }
  function armTapChain() {
    if (tapChainTimer) clearTimeout(tapChainTimer);
    tapChainTimer = window.setTimeout(() => { tapChainTimer = 0; tapChain = 0; }, multiTapDelay);
  }
  function queueTap(tile: number, x: number, y: number) {
    const now = performance.now();
    const chained = tapChain > 0 && now - lastTapAt <= multiTapDelay &&
      Math.hypot(x - lastTapX, y - lastTapY) <= multiTapSlop;
    if (chained && tapChain === 1 && pendingTap) {
      clearPendingTap();
      tapChain = 2;
      lastTapAt = now;
      lastTapX = x;
      lastTapY = y;
      applyZoom(tapChainBaseZoom * multiTapZoom, x, y);
      armTapChain();
      return;
    }
    if (chained && tapChain === 2) {
      resetTapChain();
      lastTapAt = now;
      lastTapX = x;
      lastTapY = y;
      applyZoom(tapChainBaseZoom / multiTapZoom, x, y);
      return;
    }
    settlePendingTap();
    tapChain = 1;
    tapChainBaseZoom = targetZoom;
    lastTapAt = now;
    lastTapX = x;
    lastTapY = y;
    const flag = marking;
    const timer = window.setTimeout(() => {
      if (!pendingTap || pendingTap.timer !== timer) return;
      pendingTap = null;
      tapChain = 0;
      showFocus = false;
      move(tile, flag);
    }, multiTapDelay);
    pendingTap = { tile, flag, x, y, timer };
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
  let pinchIds: number[] = [];
  let pinchDist = 0;
  let pinchZoom = 1;
  let pinchMidX = 0;
  let pinchMidY = 0;
  const touchDist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const touchMidX = (a: Touch, b: Touch) => (a.clientX + b.clientX) / 2;
  const touchMidY = (a: Touch, b: Touch) => (a.clientY + b.clientY) / 2;
  function trackedPinchTouches(touches: TouchList): [Touch, Touch] | undefined {
    const first = pinchIds[0];
    const second = pinchIds[1];
    let a: Touch | undefined;
    let b: Touch | undefined;
    for (let i = 0; i < touches.length; i++) {
      const touch = touches[i]!;
      if (touch.identifier === first) a = touch;
      else if (touch.identifier === second) b = touch;
    }
    return a && b ? [a, b] : undefined;
  }
  function startPinch(touches: TouchList) {
    const t0 = touches[0]!, t1 = touches[1]!;
    stopZoom();
    stopInertia();
    settlePendingTap();
    tapTile = -1;
    touchDragging = false;
    pinchIds = [t0.identifier, t1.identifier];
    pinchDist = touchDist(t0, t1);
    pinchZoom = zoom;
    pinchMidX = touchMidX(t0, t1);
    pinchMidY = touchMidY(t0, t1);
  }
  function stopPinch(remaining?: Touch) {
    pinchIds = [];
    pinchDist = 0;
    if (!remaining) return;
    // The remaining finger is not the one the touch began with, so rebase
    // panning on its current position instead of a stale one.
    tapTile = -1;
    touchDragging = false;
    tapX = lastTouchX = remaining.clientX;
    tapY = lastTouchY = remaining.clientY;
    suppressClickUntil = performance.now() + 300;
  }
  onBoardHold(viewport, () => {
    const i = tapTile;
    tapTile = -1;
    if (i < 0 || (!marking && (!game.openCount || game.isOpen(i)))) return;
    showFocus = false;
    move(i, !marking);
  });
  viewport.addEventListener('touchstart', event => {
    suppressMouseUntil = performance.now() + 600;
    if (paused) {
      setPaused(false);
      suppressClickUntil = performance.now() + 200;
      return;
    }
    if (event.touches.length >= 2) {
      startPinch(event.touches);
    } else if (event.touches.length === 1) {
      const t0 = event.touches[0]!;
      const stoppedInertia = inertiaFrame !== 0;
      if (stoppedInertia) {
        // A press that catches the gliding board only stops it; it must not
        // flag, reveal, long-press or count as one of the multi-taps.
        stopInertia();
        cancelMultiTap();
      }
      if (pendingTap && (performance.now() - lastTapAt > multiTapDelay ||
        Math.hypot(t0.clientX - pendingTap.x, t0.clientY - pendingTap.y) > multiTapSlop)) {
        settlePendingTap();
      }
      inertiaSamples = [];
      tapTile = stoppedInertia ? -1 : tileAtPoint(t0.clientX, t0.clientY);
      tapX = lastTouchX = t0.clientX;
      tapY = lastTouchY = t0.clientY;
      touchDragging = false;
    }
  }, { passive: true });
  viewport.addEventListener('touchmove', event => {
    if (event.touches.length >= 2) {
      let pair = trackedPinchTouches(event.touches);
      if (!pair) {
        startPinch(event.touches);
        pair = trackedPinchTouches(event.touches);
      }
      if (!pair) return;
      event.preventDefault();
      const [t0, t1] = pair;
      const dist = touchDist(t0, t1);
      const midX = touchMidX(t0, t1);
      const midY = touchMidY(t0, t1);
      panBy(midX - pinchMidX, midY - pinchMidY);
      pinchMidX = midX;
      pinchMidY = midY;
      if (pinchDist > 0) applyZoom(pinchZoom * (dist / pinchDist), midX, midY, true);
      else { pinchDist = dist; pinchZoom = zoom; }
      suppressClickUntil = performance.now() + 300;
    } else if (event.touches.length === 1) {
      const t0 = event.touches[0]!;
      if (!touchDragging && Math.hypot(t0.clientX - tapX, t0.clientY - tapY) > dragThreshold) {
        touchDragging = true;
        tapTile = -1;
        settlePendingTap();
      }
      if (touchDragging) {
        event.preventDefault();
        panBy(t0.clientX - lastTouchX, t0.clientY - lastTouchY);
        addInertiaSample(t0.clientX, t0.clientY);
      }
      lastTouchX = t0.clientX;
      lastTouchY = t0.clientY;
    }
  }, { passive: false });
  viewport.addEventListener('touchend', event => {
    if (pinchIds.length) {
      if (event.touches.length >= 2) startPinch(event.touches);
      else stopPinch(event.touches[0]);
      return;
    }
    if (event.touches.length === 0) {
      const i = tapTile;
      const wasDrag = touchDragging;
      tapTile = -1;
      touchDragging = false;
      if (wasDrag) releaseInertia();
      else if (i >= 0 && performance.now() >= suppressClickUntil) {
        queueTap(i, tapX, tapY);
      }
    }
  }, { passive: true });
  viewport.addEventListener('touchcancel', () => {
    pinchIds = [];
    pinchDist = 0;
    tapTile = -1;
    touchDragging = false;
    stopInertia();
    settlePendingTap();
  }, { passive: true });
  new ResizeObserver(() => {
    if (root.hidden) return;
    stopZoom();
    zoom = targetZoom = Math.max(minZoom(), Math.min(maxZoom(), zoom));
    clampCamera();
    scheduleCanvas();
  }).observe(viewport);
  new MutationObserver(() => {
    palette = overview = undefined;
    scheduleCanvas();
  }).observe(document.body, { attributes: true, attributeFilter: ['style', 'data-mode'] });

  function scheduleCanvas() {
    redrawAll = true;
    scheduleTiles();
  }
  function scheduleTiles() {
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
  function readPalette() {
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
    return { cMatch, cSelected, cSurface, cLine, cPink, cRed, cAccent, cInk, numColors };
  }

  // At this scale there are no gaps or glyphs. Keep one pixel per tile so
  // moving the camera doesn't replay up to a million canvas commands.
  function createOverview({ cMatch, cSurface, cPink, numColors }: ReturnType<typeof readPalette>) {
    const { side } = game.board;
    const bitmap = new OffscreenCanvas(side, side);
    const context = bitmap.getContext('2d')!;
    const color = (css: string) => ({
      css, pixel: new Uint32Array(Uint8Array.of(...hexToRgb(css), 255).buffer)[0]!,
    });
    const covered = color(cMatch), surface = color(cSurface);
    const flag = color(mixHex(cMatch, '#f76145', 0.42));
    const flaggedMine = color(mixHex(cSurface, '#f76145', 0.42));
    const wrong = color(cPink), hit = color('#e45a45');
    const numbers = numColors.map(c => c ? color(mixHex(cSurface, c, 0.45)) : surface);
    function at(i: number) {
      if (game.isOpen(i)) return numbers[game.clue(i)]!;
      if (game.hit >= 0) {
        if (i === game.hit) return hit;
        if (game.isMine(i)) return game.isFlag(i) ? flaggedMine : surface;
        return game.isFlag(i) ? wrong : covered;
      }
      return game.isFlag(i) ? flag : covered;
    }
    function update(i: number) {
      context.fillStyle = at(i).css;
      context.fillRect(i % side, Math.floor(i / side), 1, 1);
    }
    if (!game.over && !game.flagCount && game.openCount === game.lastOpened.length) {
      context.fillStyle = cMatch;
      context.fillRect(0, 0, side, side);
      for (const i of game.lastOpened) update(i);
    } else {
      const image = context.createImageData(side, side);
      const pixels = new Uint32Array(image.data.buffer);
      for (let i = 0; i < pixels.length; i++) pixels[i] = at(i).pixel;
      context.putImageData(image, 0, 0);
    }
    return { bitmap, update };
  }

  function drawCanvas(now = performance.now()) {
    if (!ctx || root.hidden) return;
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      redrawAll = true;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { side } = game.board;
    const bw = boardPixelSize();
    if (!bw) return;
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
    const pitch = bw / side;
    const compact = pitch <= 9;
    const previousDetail = detailVis;
    const rawDetail = compact ? 0 : pitch >= 15 ? 1 : (pitch - 9) / 6;
    const targetDetail = rawDetail * rawDetail * (3 - 2 * rawDetail);
    if (!animate || compact) {
      detailVis = targetDetail;
    } else if (Math.abs(targetDetail - detailVis) > 0.004) {
      detailVis += (targetDetail - detailVis) * (1 - Math.exp(-16 * dt));
      needsMore = true;
    } else {
      detailVis = targetDetail;
    }
    const ox = w / 2 - centerX * bw + shakeOffset;
    const oy = h / 2 - centerY * bw;
    const colors = palette ??= readPalette();
    const { cMatch, cSelected, cSurface, cLine, cPink, cRed, cAccent, cInk, numColors } = colors;
    const gap = pitch >= 10 ? 1 : 0;
    const radius = pitch >= 14 ? Math.min(4, pitch * 0.09) : 0;
    const lost = game.hit >= 0;
    for (const [k, item] of animItems) {
      if (!animate || now >= item.start + item.duration) animItems.delete(k);
    }
    if (animItems.size > 0) needsMore = true;
    // Include both frames' effects so the last frame erases expired animations,
    // the previous cursor position and highlights that have just disappeared.
    const effects = new Set(animItems.keys());
    if (hoverTile >= 0 && !game.over && !game.isOpen(hoverTile)) effects.add(hoverTile);
    if (showFocus) effects.add(focus);
    for (const i of highlightCells) effects.add(i);
    const changed = dirtyTiles;
    dirtyTiles = effects;

    const size = pitch - gap;
    const drawCell = (r: number, c: number) => {
      const i = r * side + c;
      const y = oy + r * pitch;
      const x = ox + c * pitch;
      const open = game.isOpen(i);
      const flag = game.isFlag(i);
      const mine = lost && game.isMine(i);
      const wrong = lost && flag && !mine;
      const n = open && !mine ? game.clue(i) : 0;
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
            return;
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
      } else if (n && detailVis < 0.999) {
        ctx.save();
        ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.45;
        ctx.fillStyle = numColors[n] || cInk;
        ctx.fillRect(x, y, size, size);
        ctx.restore();
      }
      if (detailVis > 0.01 && (wrong || flag || mine || n)) {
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
        } else if (n) {
          ctx.fillStyle = numColors[n] || cInk;
          ctx.fillText(String(n), cx, cy + size * 0.03);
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
    };

    if (compact) {
      overview ??= createOverview(colors);
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = pitch * dpr < 1;
      ctx.drawImage(overview.bitmap, ox, oy, bw, bw);
      for (const i of effects) drawCell(Math.floor(i / side), i % side);
    } else {
      let c0 = Math.max(0, Math.floor(-ox / pitch));
      let c1 = Math.min(side - 1, Math.ceil((w - ox) / pitch));
      let r0 = Math.max(0, Math.floor(-oy / pitch));
      let r1 = Math.min(side - 1, Math.ceil((h - oy) / pitch));
      const partial = !redrawAll && !game.over && previousDetail === detailVis && gap * dpr >= 1;
      if (partial) {
        for (const i of effects) changed.add(i);
        if (!changed.size) return;
        let left = side, top = side, right = 0, bottom = 0;
        for (const i of changed) {
          const c = i % side, r = Math.floor(i / side);
          left = Math.min(left, c);
          top = Math.min(top, r);
          right = Math.max(right, c + 1);
          bottom = Math.max(bottom, r + 1);
        }
        // Snap the clip to device pixels in the gutters around the cells,
        // including a neighbor on each side for outlines and antialiasing.
        c0 = Math.max(c0, left - 1);
        c1 = Math.min(c1, right);
        r0 = Math.max(r0, top - 1);
        r1 = Math.min(r1, bottom);
        const x = Math.floor((ox + (left - 1) * pitch) * dpr);
        const y = Math.floor((oy + (top - 1) * pitch) * dpr);
        const x2 = Math.ceil((ox + right * pitch + size) * dpr);
        const y2 = Math.ceil((oy + bottom * pitch + size) * dpr);
        ctx.save();
        ctx.resetTransform();
        ctx.beginPath();
        ctx.rect(x, y, x2 - x, y2 - y);
        ctx.clip();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      ctx.clearRect(0, 0, w, h);
      const bx = Math.max(0, ox), by = Math.max(0, oy);
      const bx2 = Math.min(w, ox + bw), by2 = Math.min(h, oy + bw);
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
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) drawCell(r, c);
      }
      if (partial) ctx.restore();
    }
    redrawAll = false;
    if (needsMore) scheduleTiles();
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
    if (game.board.side > Mines.maxNoGuessSide) {
      const note = document.createElement('small');
      note.textContent = m.largeNote;
      box.append(note);
    }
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
      tapHelp.textContent = window.matchMedia('(pointer: coarse)').matches
        ? touchActions(tapFlag ? m.flag : m.dig, tapFlag ? m.dig : m.flag)
        : m.tapHelp
        .replace('{l}', tapFlag ? m.flag : m.dig)
        .replace('{r}', tapFlag ? m.dig : m.flag);
    }
    digBtn.onclick = () => { tapFlag = false; setMarking(false); savePrefs(); sync(); };
    flagBtn.onclick = () => { tapFlag = true; setMarking(true); savePrefs(); sync(); };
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
  function setMarking(flag: boolean) {
    marking = flag;
    button('mineDig').setAttribute('aria-pressed', String(!marking));
    button('mineFlag').setAttribute('aria-pressed', String(marking));
  }
  button('mineDig').onclick = () => setMarking(false);
  button('mineFlag').onclick = () => setMarking(true);
  button('minePause').onclick = () => {
    if (game.over) return;
    setPaused(!paused);
  };

  function drawTile(tile: HTMLElement, n: number | undefined, icon?: string) {
    tile.className = 'mine-tile' + (n === undefined ? ' covered' : '');
    if (n) tile.dataset.n = String(n);
    else delete tile.dataset.n;
    if (icon) tile.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>';
    else tile.textContent = n ? String(n) : '';
  }

  function showRemaining() {
    get('.mine-count b').textContent = String(game.board.total - game.flagCount);
  }
  function renderStatus() {
    const m = text();
    const lost = game.hit >= 0;
    button('mineHint').disabled = game.over;
    button('minePause').disabled = game.over;
    button('mineDig').disabled = button('mineFlag').disabled = game.over;
    showRemaining();
    const overlay = get('#mineOverlay');
    overlay.hidden = !game.over;
    overlay.classList.toggle('lost', lost);
    get('#mineOutcome').textContent = game.won ? m.win : game.guessed ? m.guess : lost ? m.loss :
      game.openCount ? m.playing : m.ready;
  }
  function render() {
    const m = text();
    const { side, level } = game.board;
    root.classList.toggle('no-anim', !animations);
    board.style.setProperty('--side', String(side));
    const colon = document.documentElement.lang === 'en' ? ': ' : '：';
    const setup = side + '×' + side + ' · ' + t[level];
    get('#mineSetup span').textContent = t.difficulty + colon;
    setDifficultyLabel(get('#mineSetup > span:last-child'), t[level], setup);
    label('mineSetup', m.setup + colon + setup);
    label('mineInfo', t.boardInfo);
    label('mineHint', m.hint + ' (H)');
    label('mineNew', t.newGame);
    label('mineRestart', m.restart);
    label('mineOptions', m.settings);
    showTime();
    board.setAttribute('aria-label', m.title);
    label('minePause', paused ? t.resume : t.pause);
    button('minePause').setAttribute('aria-pressed', String(paused));
    get('.mine-count span').textContent = m.flags;
    get('.mine-count').title = m.flags;
    get('#mineFloatRestart span').textContent = m.restart;
    get('#mineDig span').textContent = m.dig;
    get('#mineFlag span').textContent = m.flag;
    get('#mineNew span').textContent = t.newGame;
    setMarking(marking);
    renderStatus();
    overview = undefined;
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
    },
    leave: () => { setPaused(false); stopPan(); stopZoom(); stopInertia(); resetMouseState(); cancelMultiTap(); tick(); persist(true); if (game.over) start(game.mode); },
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
      section(m.gameplayTitle, [m.rules, m.modes, m.largeNote]);
      section(m.controlsTitle, [m.controls, m.keyControls]);
    },
    newGame: configure,
    settings: renderSettings
  };
}

registerBundle('mines', () => [minesGame()]);
