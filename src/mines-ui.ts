function minesGame(): Game {
  const key = 'mines.v1';
  const prefsKey = 'mines.prefs.v1';
  const root = get('#mines');
  const board = get('#mineBoard');
  const viewport = get('#mineWindow');
  const canvas = get<HTMLCanvasElement>('#mineCanvas');
  const ctx = canvas.getContext('2d');
  const tiles: HTMLButtonElement[] = [];
  const timer = get('#mines time');
  const progress = get<HTMLProgressElement>('#mines progress');
  const text = () => mineText[document.documentElement.lang as Locale];
  const saved = read(key);
  const savedPrefs = read(prefsKey);
  let swapButtons = isObject(savedPrefs) && savedPrefs.swapButtons === true;
  let tapFlag = isObject(savedPrefs) && typeof savedPrefs.tapFlag === 'boolean'
    ? savedPrefs.tapFlag : swapButtons;
  let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
  const savePrefs = () => save(prefsKey, { swapButtons, tapFlag, animations });
  const isMobileUI = () => window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
  const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;
  const defaultTile = 38;
  const defaultMarking = () => tapFlag;
  const restored = isObject(saved) && Mines.Game.restore(saved.game);
  let game: Mines.AnyGame = restored || Mines.create('normal');
  const isCanvasMode = () => game.board.side > Mines.maxNoGuessSide;
  let elapsed = restored && typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed)
    ? Math.max(0, saved.elapsed) : 0;
  let last = performance.now();
  let marking = defaultMarking();
  let zoom = 1;
  let targetZoom = 1;
  let zoomFrame = 0;
  let zoomLast = 0;
  let zoomX: number | undefined;
  let zoomY: number | undefined;
  let canvasFrame = 0;
  let hoverTile = -1;
  let tapTile = -1;
  let tapX = 0;
  let tapY = 0;
  let suppressClickUntil = 0;
  let suppressMouseUntil = 0;
  let downTile = -1;
  let downButton = -1;
  let leftDown = false;
  let rightDown = false;
  let bothDragging = false;
  let dragX = 0;
  let dragY = 0;
  const animOpen = new Set<number>();
  const animFlags = new Set<number>();
  let animOrigin = 0;
  let animHit = false;
  let animWin = false;
  let focus = restored && typeof saved.focus === 'number' && saved.focus >= 0 && saved.focus < game.cellCount
    ? saved.focus : restored ? restored.open.values().next().value ?? 0 : 0;
  const resumable = () => !game.over && !!(game.openCount || game.flagCount);
  function persist() {
    if (!(game instanceof Mines.Game)) return;
    save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed, focus });
  }
  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  function tick() {
    const now = performance.now();
    if (game.openCount && !game.over && !root.hidden && !document.hidden && !dialog.open) {
      elapsed += now - last;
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

  function move(i: number, flag: boolean) {
    if (game.over || dialog.open || i < 0 || i >= game.cellCount) return;
    tick();
    focus = i;
    const domGame = game instanceof Mines.Game ? game : undefined;
    const prevOpen = animations && domGame ? new Set(domGame.open) : undefined;
    const prevFlags = animations && domGame ? new Set(domGame.flags) : undefined;
    const prevWon = game.won;
    const prevHit = game.hit;
    const before = game.openCount, flags = game.flagCount;
    if (flag) game.flag(i);
    else game.reveal(i);
    if (animations && domGame && prevOpen && prevFlags) {
      animOrigin = i;
      for (const cell of domGame.open) if (!prevOpen.has(cell)) animOpen.add(cell);
      for (const cell of domGame.flags) if (!prevFlags.has(cell)) animFlags.add(cell);
      animHit = prevHit < 0 && game.hit >= 0;
      animWin = !prevWon && game.won;
    } else if (animations) {
      animHit = prevHit < 0 && game.hit >= 0;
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
    if (isCanvasMode()) return tileAtPoint(event.clientX, event.clientY);
    const el = event.target instanceof Element ? event.target.closest<HTMLElement>('.mine-tile') : null;
    return el && el.dataset.i !== undefined ? Number(el.dataset.i) : -1;
  }
  function resetMouseState() {
    leftDown = rightDown = bothDragging = false;
    downTile = downButton = -1;
    viewport.classList.remove('dragging');
  }
  viewport.oncontextmenu = event => event.preventDefault();
  document.addEventListener('contextmenu', event => {
    if (!root.hidden) event.preventDefault();
  });
  viewport.addEventListener('mousedown', event => {
    if (performance.now() < suppressMouseUntil) return;
    if (event.button === 0) leftDown = true;
    else if (event.button === 2) rightDown = true;
    else return;
    if (leftDown && rightDown) {
      bothDragging = true;
      downTile = downButton = -1;
      dragX = event.clientX;
      dragY = event.clientY;
      viewport.classList.add('dragging');
      event.preventDefault();
      return;
    }
    if (!bothDragging) {
      downTile = tileIndex(event);
      downButton = event.button;
    }
  });
  window.addEventListener('mousemove', event => {
    if (bothDragging) {
      if ((event.buttons & 3) !== 3) {
        viewport.classList.remove('dragging');
        return;
      }
      viewport.scrollLeft -= event.clientX - dragX;
      viewport.scrollTop -= event.clientY - dragY;
      dragX = event.clientX;
      dragY = event.clientY;
      return;
    }
    if (isCanvasMode() && !root.hidden && !dialog.open) {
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
    if (event.button !== 0 && event.button !== 2) return;
    const wasDragging = bothDragging;
    const pressedTile = downTile;
    const pressedButton = downButton;
    if (event.button === 0) leftDown = false;
    else rightDown = false;
    downTile = downButton = -1;
    viewport.classList.remove('dragging');
    if (wasDragging) {
      suppressClickUntil = performance.now() + 120;
      if (!leftDown && !rightDown) bothDragging = false;
      return;
    }
    if (pressedTile >= 0 && pressedButton === event.button) {
      suppressClickUntil = performance.now() + 120;
      if (tileIndex(event) === pressedTile) {
        move(pressedTile, pressedButton === 2 ? !swapButtons : marking);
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
    if (dx) viewport.scrollLeft += dx * speed * dt;
    if (dy) viewport.scrollTop += dy * speed * dt;
    panFrame = requestAnimationFrame(stepPan);
  }
  function moveFocus(dir: 'left' | 'right' | 'up' | 'down') {
    if (isCanvasMode()) return;
    const delta = { left: -1, right: 1, up: -game.board.side, down: game.board.side }[dir];
    const next = (focus + delta + game.cellCount) % game.cellCount;
    if (tiles[focus]) tiles[focus]!.tabIndex = -1;
    focus = next;
    if (tiles[next]) {
      tiles[next]!.tabIndex = 0;
      tiles[next]!.focus();
    }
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

  function createTile(i: number) {
    const tile = document.createElement('button');
    tile.dataset.i = String(i);
    tile.onclick = () => {
      if (performance.now() < suppressClickUntil) return;
      move(i, marking);
    };
    tile.oncontextmenu = event => event.preventDefault();
    tile.onkeydown = event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key.toLowerCase() === 'f') {
        move(i, true);
        event.preventDefault();
      }
    };
    return tile;
  }

  function reset(mode: Mines.Mode, side = game.board.side, level = game.board.level) {
    closeModal();
    game = Mines.create(mode, side, level);
    elapsed = focus = 0;
    hoverTile = -1;
    marking = defaultMarking();
    stopZoom();
    zoom = targetZoom = 1;
    board.classList.remove('zoomed');
    board.style.removeProperty('--zoom');
    viewport.scrollTo(0, 0);
    persist();
    render();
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
    content.append(summary, largeNote);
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
      reset(game.mode, side, level);
    });
  }
  button('mineSetup').onclick = button('mineNew').onclick = configure;
  button('mineRestart').onclick = button('mineFloatRestart').onclick = () =>
    reset(game.mode, game.board.side, game.board.level);
  button('mineRating').onclick = () => {
    const m = text();
    modal(m.rating);
    paragraph(describe(game.board.side, game.board.level));
    paragraph('3BV  ' + (game.benchmark || '—'));
    paragraph(m.benchmark);
    paragraph(m.scale);
  };
  function minZoom() {
    if (!isDesktopLayout()) return 1;
    const fit = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320) / (game.board.side * defaultTile);
    return Math.min(1, Math.max(isCanvasMode() ? 0.12 : 0.35, fit));
  }
  function maxZoom() {
    if (isDesktopLayout()) return 3;
    const width = viewport.clientWidth || 320;
    return Math.min(isCanvasMode() ? 80 : 6, Math.max(3, (game.board.side * 48) / width));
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
    } else {
      viewport.scrollLeft = rx * board.offsetWidth - ox;
      viewport.scrollTop = ry * board.offsetHeight - oy;
    }
    if (isCanvasMode()) scheduleCanvas();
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
    if (event.touches.length === 2) {
      stopZoom();
      tapTile = -1;
      pinchDist = touchDist(event.touches[0]!, event.touches[1]!);
      pinchZoom = zoom;
    } else if (event.touches.length === 1 && isCanvasMode()) {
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
      if (Math.hypot(t0.clientX - tapX, t0.clientY - tapY) > 10) tapTile = -1;
    }
  }, { passive: false });
  viewport.addEventListener('touchend', event => {
    if (pinchDist > 0 && event.touches.length < 2) {
      pinchDist = 0;
      suppressClickUntil = performance.now() + 300;
    } else if (tapTile >= 0 && event.touches.length === 0) {
      const i = tapTile;
      tapTile = -1;
      if (performance.now() >= suppressClickUntil) move(i, marking);
    }
  }, { passive: true });
  viewport.addEventListener('touchcancel', () => { pinchDist = 0; tapTile = -1; }, { passive: true });
  viewport.addEventListener('scroll', () => { if (isCanvasMode()) scheduleCanvas(); }, { passive: true });
  window.addEventListener('resize', () => { if (isCanvasMode() && !root.hidden) scheduleCanvas(); });

  function scheduleCanvas() {
    if (canvasFrame || !isCanvasMode()) return;
    canvasFrame = requestAnimationFrame(() => {
      canvasFrame = 0;
      drawCanvas();
    });
  }
  function drawCanvas() {
    if (!ctx || !isCanvasMode() || root.hidden) return;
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
    const pitch = bRect.width / side;
    const ox = bRect.left - vRect.left;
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
    const cInk = style.getPropertyValue('--ink').trim() || '#1a3934';
    const dark = document.body.dataset.mode === 'dark';
    const numColors = dark
      ? ['', '#91caff', '#92edc3', '#ffa591', '#d8b6ff', '#ffbed4', '#7beaf5', cInk, cInk]
      : ['', '#2866bd', '#137750', '#c14730', '#7351b5', '#973750', '#04748b', cInk, cInk];
    const gap = pitch >= 10 ? 1 : 0;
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
        if (i === game.hit) ctx.fillStyle = '#e45a45';
        else if (wrong) ctx.fillStyle = cPink;
        else if (open || mine) ctx.fillStyle = cSurface;
        else ctx.fillStyle = i === hoverTile && !game.over ? cSelected : cMatch;
        ctx.fillRect(x, y, size, size);
        if (pitch < 7) continue;
        const cx = x + size / 2, cy = y + size / 2;
        if (wrong) {
          const s = size * 0.24;
          ctx.strokeStyle = cRed;
          ctx.lineWidth = Math.max(1.5, size * 0.08);
          ctx.beginPath();
          ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
          ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
          ctx.stroke();
        } else if (flag) {
          const s = size * 0.28;
          ctx.strokeStyle = cInk;
          ctx.lineWidth = Math.max(1.4, size * 0.08);
          ctx.beginPath();
          ctx.moveTo(cx - s * 0.2, cy + s); ctx.lineTo(cx - s * 0.2, cy - s);
          ctx.moveTo(cx - s * 0.8, cy + s); ctx.lineTo(cx + s * 0.8, cy + s);
          ctx.stroke();
          ctx.fillStyle = '#f76145';
          ctx.beginPath();
          ctx.moveTo(cx - s * 0.1, cy - s);
          ctx.lineTo(cx + s, cy - s * 0.4);
          ctx.lineTo(cx - s * 0.1, cy + s * 0.2);
          ctx.closePath();
          ctx.fill();
        } else if (mine) {
          ctx.fillStyle = i === game.hit ? '#ffffff' : cInk;
          ctx.beginPath();
          ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
          ctx.fill();
        } else if (open) {
          const n = game.clue(i);
          if (n > 0) {
            ctx.fillStyle = numColors[n] || cInk;
            ctx.fillText(String(n), cx, cy + size * 0.03);
          }
        }
      }
    }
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
    function sync() {
      digBtn.setAttribute('aria-pressed', String(!tapFlag));
      flagBtn.setAttribute('aria-pressed', String(tapFlag));
    }
    digBtn.onclick = () => { tapFlag = false; marking = false; savePrefs(); sync(); render(); };
    flagBtn.onclick = () => { tapFlag = true; marking = true; savePrefs(); sync(); render(); };
    sync();
    group.append(digBtn, flagBtn);
    const tapHelp = document.createElement('small');
    tapHelp.textContent = m.tapHelp;
    box.append(heading, group, tapHelp);
    if (!isMobileUI()) {
      const divider = document.createElement('hr');
      divider.className = 'settings-divider';
      const toggle = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = swapButtons;
      input.onchange = () => {
        swapButtons = input.checked;
        tapFlag = swapButtons;
        marking = swapButtons;
        savePrefs();
        sync();
        render();
      };
      toggle.append(m.swapButtons, input);
      const help = document.createElement('small');
      help.textContent = m.swapHelp;
      box.append(divider, toggle, help);
    }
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
    tick();
    modal(t.paused, true);
    paragraph(t.time + '  ' + timer.textContent);
    action(t.resume, closeModal);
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
    const useCanvas = isCanvasMode();
    root.classList.toggle('no-anim', !animations);
    board.classList.toggle('canvas-mode', useCanvas);
    canvas.hidden = !useCanvas;
    board.style.setProperty('--side', String(side));
    if (useCanvas) {
      if (tiles.length) {
        tiles.length = 0;
        board.replaceChildren();
      }
    } else if (game instanceof Mines.Game && tiles.length !== game.board.cells.length) {
      tiles.length = 0;
      tiles.push(...game.board.cells.map(createTile));
      board.replaceChildren(...tiles);
    }
    get('#mineSetup span').textContent = side + '×' + side + ' · ' + t[level];
    button('mineSetup').title = m.setup;
    get('#mineRating b').textContent = String(game.benchmark || '—');
    button('mineRating').title = m.rating;
    label('mineRestart', m.restart);
    get('#mineOptions span').textContent = t.settings;
    label('mineOptions', m.settings);
    const lost = game.hit >= 0;
    const expert = game.mode === 'expert';
    const remaining = game.board.total - game.flagCount;
    showTime();
    label('mineBoard', m.title);
    label('minePause', t.pause);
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
    if (useCanvas) {
      scheduleCanvas();
    } else {
      tiles.forEach((tile, i) => {
        const n = game.isOpen(i) ? game.clue(i) : undefined;
        const flag = game.isFlag(i);
        const mine = lost && game.isMine(i);
        const wrong = lost && flag && !mine;
        drawTile(tile, n, wrong ? 'cross' : flag ? 'pennant' : mine ? 'mineIcon' : undefined);
        if (wrong || mine) tile.classList.remove('covered');
        if (wrong) tile.classList.add('missed');
        if (i === game.hit) tile.classList.add('hit');
        if (animations && animOpen.has(i)) {
          const dist = Math.hypot((i % side) - (animOrigin % side), Math.floor(i / side) - Math.floor(animOrigin / side));
          tile.style.setProperty('--delay', Math.min(180, Math.round(dist * 16)) + 'ms');
          tile.classList.add('anim-reveal');
        } else if (animations && animFlags.has(i)) {
          tile.style.removeProperty('--delay');
          tile.classList.add('anim-flag');
        } else if (animations && animHit && i === game.hit) {
          tile.style.removeProperty('--delay');
          tile.classList.add('anim-hit');
        } else if (animations && animWin && flag) {
          const wave = Math.floor(i / side) + (i % side);
          tile.style.setProperty('--delay', Math.min(260, wave * 12) + 'ms');
          tile.classList.add('anim-win');
        } else {
          tile.style.removeProperty('--delay');
        }
        tile.disabled = game.over;
        tile.tabIndex = i === focus ? 0 : -1;
        const at = t.at.replace('{r}', String(Math.floor(i / side) + 1)).replace('{c}', String(i % side + 1));
        const state = wrong ? m.wrong : flag ? m.marked : mine ? m.mine : n ?? m.closed;
        tile.setAttribute('aria-label', at + ' · ' + state);
      });
    }
    if (animations && animHit) {
      board.classList.remove('anim-shake');
      void board.offsetWidth;
      board.classList.add('anim-shake');
    } else if (!lost) {
      board.classList.remove('anim-shake');
    }
    animOpen.clear();
    animFlags.clear();
    animHit = false;
    animWin = false;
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
  return {
    id: 'mines', title: () => text().title, category: () => t.category, description: () => text().intro,
    preview, resumable,
    render: () => { last = performance.now(); render(); },
    leave: () => { stopPan(); stopZoom(); resetMouseState(); tick(); persist(); if (game.over) start(game.mode); },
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
