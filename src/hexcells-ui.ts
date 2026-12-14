function hexcellsGame(): Game {
  const key = 'hexcells.v1';
  const prefsKey = 'hexcells.prefs.v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const HEX_R = 34;
  const HEX_DRAW_R = 31.2;

  const root = get('#hexcells');
  const board = get('#hexBoard');
  const viewport = get('#hexWindow');
  const timer = get('#hexcells time');
  const progress = get<HTMLProgressElement>('#hexcells progress');
  const text = () => hexcellsText[document.documentElement.lang as Locale];

  const saved = read(key);
  const savedPrefs = read(prefsKey);
  let swapButtons = isObject(savedPrefs) && savedPrefs.swapButtons === true;
  let tapBlack = isObject(savedPrefs) && typeof savedPrefs.tapBlack === 'boolean'
    ? savedPrefs.tapBlack : swapButtons;
  let autoDim = !isObject(savedPrefs) || savedPrefs.autoDim !== false;
  let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
  const savePrefs = () => save(prefsKey, { swapButtons, tapBlack, autoDim, animations });

  const isMobileUI = () => window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
  const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;

  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Hexcells.Game.restore(savedObj.game) : null;
  let game = restored ?? new Hexcells.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let last = performance.now();
  let modeBlack = tapBlack;
  let zoom = 1;

  // Interactive highlight & hint state
  let activeFlowerCell = -1;
  let activeLineId = -1;
  let activeHint: Hexcells.Deduction | null = null;
  let wrongFlashCell = -1;
  let wrongFlashTimer = 0;
  let animRevealCell = -1;
  let animWin = false;
  let focusCell = 0;

  // Mouse & touch gesture state (mirrors mines-ui.ts)
  let suppressClickUntil = 0;
  let suppressMouseUntil = 0;
  let downKind: 'cell' | 'line' | '' = '';
  let downId = -1;
  let downButton = -1;
  let leftDown = false;
  let rightDown = false;
  let bothDragging = false;
  let dragX = 0;
  let dragY = 0;

  let svgEl: SVGSVGElement | null = null;
  let cellEls: SVGGElement[] = [];
  let lineEls: SVGGElement[] = [];
  let guideLayer: SVGGElement | null = null;
  let renderedPuzzleKey = '';
  let cellCenters: { x: number; y: number }[] = [];

  const resumable = () => !game.won && game.started;

  function persist() {
    save(key, { game: game.toJSON(), elapsed });
  }

  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  }

  function tick() {
    const now = performance.now();
    if (game.started && !game.won && !root.hidden && !document.hidden && !dialog.open) {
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

  function svgCreate<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
    return document.createElementNS(SVG_NS, tag);
  }

  function hexPoints(cx: number, cy: number, r: number): string {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      pts.push((cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }

  function clearFeedback() {
    activeHint = null;
    if (wrongFlashTimer) {
      window.clearTimeout(wrongFlashTimer);
      wrongFlashTimer = 0;
    }
    wrongFlashCell = -1;
  }

  function actOnCell(id: number, asBlack: boolean) {
    if (game.won || dialog.open) return;
    tick();
    focusCell = id;
    const cell = game.puzzle.cells[id];
    if (!cell) return;

    // Clicking an already-revealed cell: handle flower highlight / dim toggle
    if (game.revealed.has(id)) {
      if (asBlack) {
        // Secondary action on a revealed clue cell toggles manual dim
        if ((!cell.isBlue && cell.neighborClue) || (cell.isBlue && cell.flowerClue !== null)) {
          game.toggleDimCell(id);
          tone(320);
          renderBoardState();
          persist();
        }
      } else if (cell.isBlue && cell.flowerClue !== null) {
        activeLineId = -1;
        activeFlowerCell = activeFlowerCell === id ? -1 : id;
        tone(440);
        renderBoardState();
      }
      return;
    }

    clearFeedback();
    const prevWon = game.won;
    const res = game.act(id, asBlack ? 'black' : 'blue');
    if (res === 'ok') {
      animRevealCell = animations ? id : -1;
      animWin = animations && !prevWon && game.won;
      if (game.won) {
        activeFlowerCell = -1;
        activeLineId = -1;
        tone(660);
        tone(880, 0.13);
      } else {
        tone(asBlack ? 420 : 560);
      }
    } else if (res === 'wrong') {
      wrongFlashCell = id;
      tone(160);
      if (wrongFlashTimer) window.clearTimeout(wrongFlashTimer);
      wrongFlashTimer = window.setTimeout(() => {
        wrongFlashCell = -1;
        wrongFlashTimer = 0;
        renderBoardState();
      }, 650);
    }
    render();
    persist();
  }

  function actOnLine(lineId: number, secondary: boolean) {
    if (dialog.open) return;
    const line = game.puzzle.lines[lineId];
    if (!line) return;
    if (secondary) {
      game.toggleDimLine(lineId);
      tone(320);
      renderBoardState();
      persist();
    } else {
      activeFlowerCell = -1;
      activeLineId = activeLineId === lineId ? -1 : lineId;
      tone(440);
      renderBoardState();
    }
  }

  // ---- Mouse & Touch Controls (mirrors mines-ui.ts) ----

  function hitTarget(target: EventTarget | null): { kind: 'cell' | 'line' | ''; id: number } {
    if (!(target instanceof Element)) return { kind: '', id: -1 };
    const cellEl = target.closest<SVGGElement>('.hex-cell');
    if (cellEl && cellEl.dataset.id !== undefined) {
      return { kind: 'cell', id: Number(cellEl.dataset.id) };
    }
    const lineEl = target.closest<SVGGElement>('.hex-line-clue');
    if (lineEl && lineEl.dataset.line !== undefined) {
      return { kind: 'line', id: Number(lineEl.dataset.line) };
    }
    return { kind: '', id: -1 };
  }

  function resetMouseState() {
    leftDown = rightDown = bothDragging = false;
    downKind = '';
    downId = downButton = -1;
    viewport.classList.remove('dragging');
  }

  viewport.oncontextmenu = event => event.preventDefault();
  viewport.addEventListener('mousedown', event => {
    if (performance.now() < suppressMouseUntil) return;
    if (event.button === 0) leftDown = true;
    else if (event.button === 2) rightDown = true;
    else return;
    if (leftDown && rightDown) {
      bothDragging = true;
      downKind = '';
      downId = downButton = -1;
      dragX = event.clientX;
      dragY = event.clientY;
      viewport.classList.add('dragging');
      event.preventDefault();
      return;
    }
    if (!bothDragging) {
      const hit = hitTarget(event.target);
      downKind = hit.kind;
      downId = hit.id;
      downButton = event.button;
    }
  });

  window.addEventListener('mousemove', event => {
    if (!bothDragging) return;
    if ((event.buttons & 3) !== 3) {
      viewport.classList.remove('dragging');
      return;
    }
    viewport.scrollLeft -= event.clientX - dragX;
    viewport.scrollTop -= event.clientY - dragY;
    dragX = event.clientX;
    dragY = event.clientY;
  });

  window.addEventListener('mouseup', event => {
    if (performance.now() < suppressMouseUntil) return;
    if (event.button !== 0 && event.button !== 2) return;
    const wasDragging = bothDragging;
    const pressedKind = downKind;
    const pressedId = downId;
    const pressedButton = downButton;
    if (event.button === 0) leftDown = false;
    else rightDown = false;
    downKind = '';
    downId = downButton = -1;
    viewport.classList.remove('dragging');
    if (wasDragging) {
      suppressClickUntil = performance.now() + 120;
      if (!leftDown && !rightDown) bothDragging = false;
      return;
    }
    if (pressedId >= 0 && pressedButton === event.button) {
      suppressClickUntil = performance.now() + 120;
      const nowHit = hitTarget(event.target);
      if (nowHit.kind === pressedKind && nowHit.id === pressedId) {
        if (pressedKind === 'cell') {
          const isRight = pressedButton === 2;
          const cell = game.puzzle.cells[pressedId];
          if (cell && game.revealed.has(pressedId)) {
            actOnCell(pressedId, isRight);
          } else {
            const asBlack = isRight ? !swapButtons : modeBlack;
            actOnCell(pressedId, asBlack);
          }
        } else if (pressedKind === 'line') {
          actOnLine(pressedId, pressedButton === 2);
        }
      }
    }
  });

  // Tap/click fallback for touch screens
  viewport.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) return;
    const hit = hitTarget(event.target);
    if (hit.kind === 'cell') {
      const cell = game.puzzle.cells[hit.id];
      if (cell && game.revealed.has(hit.id)) actOnCell(hit.id, false);
      else actOnCell(hit.id, modeBlack);
    } else if (hit.kind === 'line') {
      actOnLine(hit.id, false);
    } else if (activeFlowerCell >= 0 || activeLineId >= 0) {
      activeFlowerCell = -1;
      activeLineId = -1;
      renderBoardState();
    }
  });

  // ---- Keyboard Pan & Focus (mirrors mines-ui.ts) ----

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
    if (!cellCenters.length) return;
    const cur = cellCenters[focusCell] ?? cellCenters[0]!;
    const vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
    const vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < cellCenters.length; i++) {
      if (i === focusCell) continue;
      const p = cellCenters[i]!;
      const dx = p.x - cur.x;
      const dy = p.y - cur.y;
      const proj = dx * vx + dy * vy;
      if (proj <= 5) continue;
      const perp = Math.abs(dx * vy - dy * vx);
      const score = proj + perp * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best >= 0) {
      if (cellEls[focusCell]) cellEls[focusCell]!.tabIndex = -1;
      focusCell = best;
      if (cellEls[best]) {
        cellEls[best]!.tabIndex = 0;
        cellEls[best]!.focus();
      }
    }
  }

  const keyToDir: Record<string, 'left' | 'right' | 'up' | 'down'> = {
    w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
    a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
  };

  document.addEventListener('keydown', event => {
    if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
    const k = event.key.toLowerCase();
    if (k === 'q') {
      event.preventDefault();
      applyZoom(zoom / 1.2);
      return;
    }
    if (k === 'e') {
      event.preventDefault();
      applyZoom(zoom * 1.2);
      return;
    }
    if (k === 'h') {
      event.preventDefault();
      triggerHint();
      return;
    }
    if (k === 'enter' && focusCell >= 0) {
      event.preventDefault();
      actOnCell(focusCell, modeBlack);
      return;
    }
    if (k === 'f' && focusCell >= 0) {
      event.preventDefault();
      actOnCell(focusCell, !modeBlack);
      return;
    }
    const dir = keyToDir[k];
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

  // ---- Zoom & Pinch (mirrors mines-ui.ts) ----

  function minZoom() {
    return isDesktopLayout() ? 0.6 : 1;
  }
  function maxZoom() {
    return isDesktopLayout() ? 2.8 : 3.2;
  }
  function defaultZoom() {
    return isDesktopLayout() ? 1.55 : 1.75;
  }
  function applyZoom(next: number, clientX?: number, clientY?: number) {
    const clamped = Math.min(maxZoom(), Math.max(minZoom(), next));
    const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
    if (Math.abs(target - zoom) < 0.001 && (target === 1) === (zoom === 1)) return;
    const vRect = viewport.getBoundingClientRect();
    const bRect = board.getBoundingClientRect();
    const px = clientX !== undefined ? clientX : vRect.left + viewport.clientWidth / 2;
    const py = clientY !== undefined ? clientY : vRect.top + viewport.clientHeight / 2;
    const ox = px - vRect.left;
    const oy = py - vRect.top;
    const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
    const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
    zoom = target;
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
    renderZoom();
  }

  button('hexZoom').onclick = () => {
    if (Math.abs(zoom - 1) > 0.01) applyZoom(1);
    else applyZoom(defaultZoom());
  };

  viewport.addEventListener('wheel', event => {
    if (dialog.open) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    const delta = event.deltaY * unit;
    if (!delta) return;
    const factor = Math.min(1.35, Math.max(0.74, Math.exp(-delta * 0.002)));
    applyZoom(zoom * factor, event.clientX, event.clientY);
  }, { passive: false });

  let pinchDist = 0;
  let pinchZoom = 1;
  const touchDist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  viewport.addEventListener('touchstart', event => {
    suppressMouseUntil = performance.now() + 600;
    if (event.touches.length === 2) {
      pinchDist = touchDist(event.touches[0]!, event.touches[1]!);
      pinchZoom = zoom;
    }
  }, { passive: true });
  viewport.addEventListener('touchmove', event => {
    if (event.touches.length === 2 && pinchDist > 0) {
      event.preventDefault();
      const t0 = event.touches[0]!, t1 = event.touches[1]!;
      const dist = touchDist(t0, t1);
      applyZoom(pinchZoom * (dist / pinchDist), (t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2);
      suppressClickUntil = performance.now() + 300;
    }
  }, { passive: false });
  viewport.addEventListener('touchend', event => {
    if (pinchDist > 0 && event.touches.length < 2) {
      pinchDist = 0;
      suppressClickUntil = performance.now() + 300;
    }
  }, { passive: true });
  viewport.addEventListener('touchcancel', () => { pinchDist = 0; }, { passive: true });

  function renderZoom() {
    const zoomed = zoom > 1;
    label('hexZoom', zoomed ? text().fit : text().zoom);
    button('hexZoom').setAttribute('aria-pressed', String(zoomed));
  }

  // ---- Hint, Setup, Settings & Help Dialogs ----

  function triggerHint() {
    if (game.won || dialog.open) return;
    tick();
    const d = game.hint();
    if (!d) return;
    activeHint = d;
    activeFlowerCell = -1;
    activeLineId = -1;
    focusCell = d.cellId;
    tone(620);
    render();
    persist();
  }

  function startNew(difficulty: Hexcells.Difficulty, seed?: string) {
    closeModal();
    clearFeedback();
    activeFlowerCell = -1;
    activeLineId = -1;
    animRevealCell = -1;
    animWin = false;
    game = new Hexcells.Game(difficulty, seed);
    elapsed = 0;
    focusCell = 0;
    modeBlack = tapBlack;
    zoom = 1;
    board.classList.remove('zoomed');
    board.style.removeProperty('--zoom');
    viewport.scrollTo(0, 0);
    persist();
    render();
  }

  function configure() {
    const h = text();
    let chosenDiff: Hexcells.Difficulty = game.puzzle.difficulty;
    let chosenSeed = Hexcells.randomSeed();
    modal(h.setup);

    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = t.difficulty;
    group.className = 'mine-options';
    group.append(legend);
    content.append(group);

    const diffBtns = Hexcells.DIFFICULTIES.map(d => {
      const el = document.createElement('button');
      el.textContent = t[d];
      el.onclick = () => { chosenDiff = d; sync(); };
      group.append(el);
      return el;
    });

    const seedLabel = document.createElement('div');
    seedLabel.className = 'mine-pref-title';
    seedLabel.textContent = h.seed;
    const seedRow = document.createElement('div');
    seedRow.className = 'hex-seed-row';
    const seedInput = document.createElement('input');
    seedInput.type = 'text';
    seedInput.maxLength = 16;
    seedInput.value = chosenSeed;
    seedInput.setAttribute('aria-label', h.seed);
    seedInput.oninput = () => { chosenSeed = seedInput.value; };
    const shuffleBtn = document.createElement('button');
    shuffleBtn.type = 'button';
    shuffleBtn.textContent = h.randomSeed;
    shuffleBtn.onclick = () => {
      chosenSeed = Hexcells.randomSeed();
      seedInput.value = chosenSeed;
    };
    seedRow.append(seedInput, shuffleBtn);
    content.append(seedLabel, seedRow);

    const summary = document.createElement('p');
    summary.className = 'mine-summary';
    summary.textContent = h.summary
      .replace('{cells}', String(game.puzzle.cells.length))
      .replace('{blue}', String(game.puzzle.totalBlue))
      .replace('{lines}', String(game.puzzle.lines.length));
    content.append(summary);

    function sync() {
      diffBtns.forEach((el, idx) => {
        el.setAttribute('aria-pressed', String(Hexcells.DIFFICULTIES[idx] === chosenDiff));
      });
    }
    sync();

    if (resumable()) paragraph(t.confirm);
    action(t.start, () => startNew(chosenDiff, chosenSeed));
    if (game.started) {
      action(h.reset, () => {
        closeModal();
        clearFeedback();
        activeFlowerCell = -1;
        activeLineId = -1;
        game.reset();
        elapsed = 0;
        persist();
        render();
      }, false);
    }
  }

  function renderSettings(container: HTMLElement) {
    const h = text();
    const box = document.createElement('div');
    box.className = 'mine-pref';

    const heading = document.createElement('div');
    heading.className = 'mine-pref-title';
    heading.textContent = h.tapAction;
    const group = document.createElement('div');
    group.className = 'record-filter';
    const blueBtn = document.createElement('button');
    const blackBtn = document.createElement('button');
    blueBtn.textContent = h.blue;
    blackBtn.textContent = h.black;
    function syncTap() {
      blueBtn.setAttribute('aria-pressed', String(!tapBlack));
      blackBtn.setAttribute('aria-pressed', String(tapBlack));
    }
    blueBtn.onclick = () => { tapBlack = false; modeBlack = false; savePrefs(); syncTap(); render(); };
    blackBtn.onclick = () => { tapBlack = true; modeBlack = true; savePrefs(); syncTap(); render(); };
    syncTap();
    group.append(blueBtn, blackBtn);
    const tapHelp = document.createElement('small');
    tapHelp.textContent = h.tapHelp;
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
        tapBlack = swapButtons;
        modeBlack = swapButtons;
        savePrefs();
        syncTap();
        render();
      };
      toggle.append(h.swapButtons, input);
      const help = document.createElement('small');
      help.textContent = h.swapHelp;
      box.append(divider, toggle, help);
    }

    const dimDivider = document.createElement('hr');
    dimDivider.className = 'settings-divider';
    const dimToggle = document.createElement('label');
    const dimInput = document.createElement('input');
    dimInput.type = 'checkbox';
    dimInput.checked = autoDim;
    dimInput.onchange = () => {
      autoDim = dimInput.checked;
      savePrefs();
      renderBoardState();
    };
    dimToggle.append(h.autoDim, dimInput);
    const dimHelp = document.createElement('small');
    dimHelp.textContent = h.autoDimHelp;
    box.append(dimDivider, dimToggle, dimHelp);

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
    animToggle.append(h.animations, animInput);
    const animHelp = document.createElement('small');
    animHelp.textContent = h.animHelp;
    box.append(animDivider, animToggle, animHelp);

    container.append(box);
  }

  button('hexSetup').onclick = button('hexNew').onclick = configure;
  button('hexHint').onclick = triggerHint;
  button('hexOptions').onclick = () => {
    modal(text().settings);
    renderSettings(content);
  };
  button('hexBlue').onclick = () => { modeBlack = false; render(); };
  button('hexBlack').onclick = () => { modeBlack = true; render(); };
  button('hexPause').onclick = () => {
    tick();
    modal(t.paused, true);
    paragraph(t.time + '  ' + timer.textContent);
    action(t.resume, closeModal);
  };

  // ---- SVG Board Construction & Update ----

  function rebuildSvg() {
    const puzzle = game.puzzle;
    const pKey = puzzle.difficulty + ':' + puzzle.seed;
    if (renderedPuzzleKey === pKey && svgEl) return;
    renderedPuzzleKey = pKey;

    board.replaceChildren();
    cellEls = [];
    lineEls = [];
    cellCenters = [];

    const svg = svgCreate('svg');
    svg.id = 'hexSvg';
    svg.setAttribute('role', 'group');
    svgEl = svg;

    // Compute pixel bounds across all cells and line clue anchors
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of puzzle.cells) {
      const p = Hexcells.axialToPixel(c.q, c.r, HEX_R);
      cellCenters.push(p);
      if (p.x - HEX_R < minX) minX = p.x - HEX_R;
      if (p.x + HEX_R > maxX) maxX = p.x + HEX_R;
      if (p.y - HEX_R < minY) minY = p.y - HEX_R;
      if (p.y + HEX_R > maxY) maxY = p.y + HEX_R;
    }
    const linePositions = puzzle.lines.map(line => {
      const p = Hexcells.axialToPixel(line.q, line.r, HEX_R);
      const first = cellCenters[line.cells[0]!]!;
      // Pull anchor slightly closer to the first cell so it reads crisply
      const lx = first.x + (p.x - first.x) * 0.84;
      const ly = first.y + (p.y - first.y) * 0.84;
      const pad = 26;
      if (lx - pad < minX) minX = lx - pad;
      if (lx + pad > maxX) maxX = lx + pad;
      if (ly - pad < minY) minY = ly - pad;
      if (ly + pad > maxY) maxY = ly + pad;
      return { x: lx, y: ly, first };
    });

    const margin = 18;
    const vbX = minX - margin;
    const vbY = minY - margin;
    const vbW = maxX - minX + margin * 2;
    const vbH = maxY - minY + margin * 2;
    svg.setAttribute('viewBox', `${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`);

    // Guide layer (behind cells) for active line highlight
    guideLayer = svgCreate('g');
    svg.append(guideLayer);

    // Cells layer
    const cellsLayer = svgCreate('g');
    for (const c of puzzle.cells) {
      const p = cellCenters[c.id]!;
      const g = svgCreate('g');
      g.classList.add('hex-cell');
      g.dataset.id = String(c.id);
      g.tabIndex = c.id === focusCell ? 0 : -1;
      g.setAttribute('role', 'button');

      const poly = svgCreate('polygon');
      poly.classList.add('hex-poly');
      poly.setAttribute('points', hexPoints(p.x, p.y, HEX_DRAW_R));
      g.append(poly);

      const ring = svgCreate('polygon');
      ring.classList.add('hex-flower-ring');
      ring.setAttribute('points', hexPoints(p.x, p.y, HEX_DRAW_R - 6));
      ring.style.display = 'none';
      g.append(ring);

      const lbl = svgCreate('text');
      lbl.classList.add('hex-label');
      lbl.setAttribute('x', p.x.toFixed(1));
      lbl.setAttribute('y', p.y.toFixed(1));
      g.append(lbl);

      cellsLayer.append(g);
      cellEls.push(g);
    }
    svg.append(cellsLayer);

    // Line clues layer
    const linesLayer = svgCreate('g');
    for (let i = 0; i < puzzle.lines.length; i++) {
      const line = puzzle.lines[i]!;
      const pos = linePositions[i]!;
      const g = svgCreate('g');
      g.classList.add('hex-line-clue');
      g.dataset.line = String(line.id);
      g.setAttribute('role', 'button');

      // Invisible hit target
      const hit = svgCreate('circle');
      hit.classList.add('hex-line-bg');
      hit.setAttribute('cx', pos.x.toFixed(1));
      hit.setAttribute('cy', pos.y.toFixed(1));
      hit.setAttribute('r', '22');
      g.append(hit);

      // Direction arrow pointing toward first cell
      const dx = pos.first.x - pos.x;
      const dy = pos.first.y - pos.y;
      const angle = Math.atan2(dy, dx);
      const ax = pos.x + Math.cos(angle) * 18;
      const ay = pos.y + Math.sin(angle) * 18;
      const arrow = svgCreate('polygon');
      arrow.classList.add('hex-line-arrow');
      const tipX = ax + Math.cos(angle) * 5;
      const tipY = ay + Math.sin(angle) * 5;
      const baseX = ax - Math.cos(angle) * 3;
      const baseY = ay - Math.sin(angle) * 3;
      const px = -Math.sin(angle) * 4.5;
      const py = Math.cos(angle) * 4.5;
      arrow.setAttribute(
        'points',
        `${tipX.toFixed(1)},${tipY.toFixed(1)} ${(baseX + px).toFixed(1)},${(baseY + py).toFixed(1)} ${(baseX - px).toFixed(1)},${(baseY - py).toFixed(1)}`
      );
      g.append(arrow);

      const txt = svgCreate('text');
      txt.classList.add('hex-line-text');
      txt.setAttribute('x', pos.x.toFixed(1));
      txt.setAttribute('y', pos.y.toFixed(1));
      txt.textContent = Hexcells.formatClue(line.count, line.kind);
      g.append(txt);

      linesLayer.append(g);
      lineEls.push(g);
    }
    svg.append(linesLayer);

    board.append(svg);
  }

  function renderBoardState() {
    rebuildSvg();
    const h = text();
    const puzzle = game.puzzle;
    if (svgEl) svgEl.setAttribute('aria-label', h.board);

    // Compute highlighted region set
    const regionSet = new Set<number>();
    if (activeFlowerCell >= 0) {
      for (const id of game.topo.flowers[activeFlowerCell]!) regionSet.add(id);
    }
    if (activeLineId >= 0) {
      const line = puzzle.lines[activeLineId];
      if (line) for (const id of line.cells) regionSet.add(id);
    }

    const hintSourceCells = new Set<number>(activeHint?.sourceCells ?? []);
    const hintSourceLines = new Set<number>(activeHint?.sourceLines ?? []);

    // Render active line guide ray
    if (guideLayer) {
      guideLayer.replaceChildren();
      const guideLineIds: number[] = [];
      if (activeLineId >= 0) guideLineIds.push(activeLineId);
      for (const lid of hintSourceLines) {
        if (!guideLineIds.includes(lid)) guideLineIds.push(lid);
      }
      for (const lid of guideLineIds) {
        const line = puzzle.lines[lid];
        if (!line || line.cells.length === 0) continue;
        const p0 = cellCenters[line.cells[0]!]!;
        const p1 = cellCenters[line.cells[line.cells.length - 1]!]!;
        const seg = svgCreate('line');
        seg.classList.add('hex-line-guide');
        seg.setAttribute('x1', p0.x.toFixed(1));
        seg.setAttribute('y1', p0.y.toFixed(1));
        seg.setAttribute('x2', p1.x.toFixed(1));
        seg.setAttribute('y2', p1.y.toFixed(1));
        guideLayer.append(seg);
      }
    }

    for (const c of puzzle.cells) {
      const g = cellEls[c.id]!;
      const state = game.stateOf(c.id);
      const ring = g.children[1] as SVGPolygonElement;
      const lbl = g.children[2] as SVGTextElement;

      const isDimmed = game.dimmedCells.has(c.id) || (autoDim && game.isCellClueComplete(c.id));
      const classes = ['hex-cell', 'state-' + state];
      if (isDimmed) classes.push('dimmed');
      if (regionSet.has(c.id)) classes.push('hl-region');
      if (activeFlowerCell === c.id) classes.push('hl-active');
      if (hintSourceCells.has(c.id)) classes.push('hl-source');
      if (activeHint && activeHint.cellId === c.id) {
        classes.push(activeHint.action === 'blue' ? 'hl-target-blue' : 'hl-target-black');
      }
      if (wrongFlashCell === c.id) {
        classes.push('wrong-flash');
        if (animations) classes.push('anim-wrong');
      }
      if (animRevealCell === c.id) classes.push('anim-reveal');
      if (animWin) {
        classes.push('anim-win');
        g.style.setProperty('--delay', `${(c.id % 12) * 28}ms`);
      } else {
        g.style.removeProperty('--delay');
      }
      g.setAttribute('class', classes.join(' '));
      g.tabIndex = c.id === focusCell ? 0 : -1;

      if (state === 'hidden') {
        lbl.textContent = '';
        ring.style.display = 'none';
        g.setAttribute('aria-label', h.hiddenCell);
      } else if (state === 'blue') {
        if (c.flowerClue !== null) {
          lbl.textContent = String(c.flowerClue);
          lbl.setAttribute('class', 'hex-label');
          ring.style.display = '';
          g.setAttribute('aria-label', h.blueCell + ' · ' + h.flowerClue.replace('{n}', String(c.flowerClue)));
        } else {
          lbl.textContent = '';
          ring.style.display = 'none';
          g.setAttribute('aria-label', h.blueCell);
        }
      } else {
        ring.style.display = 'none';
        if (c.neighborClue) {
          const txt = Hexcells.formatClue(c.neighborClue.count, c.neighborClue.kind);
          lbl.textContent = txt;
          lbl.setAttribute('class', 'hex-label' + (c.neighborClue.kind !== 'plain' ? ' kind-special' : ''));
          g.setAttribute('aria-label', h.blackCell + ' ' + txt);
        } else {
          lbl.textContent = '?';
          lbl.setAttribute('class', 'hex-label is-blank');
          g.setAttribute('aria-label', h.blackCell);
        }
      }
    }

    for (const line of puzzle.lines) {
      const g = lineEls[line.id]!;
      const isDimmed = game.dimmedLines.has(line.id) || (autoDim && game.isLineComplete(line.id));
      const classes = ['hex-line-clue'];
      if (isDimmed) classes.push('dimmed');
      if (activeLineId === line.id) classes.push('hl-active');
      if (hintSourceLines.has(line.id)) classes.push('hl-source');
      g.setAttribute('class', classes.join(' '));
      g.setAttribute('aria-label', h.lineClue.replace('{clue}', Hexcells.formatClue(line.count, line.kind)));
    }

    animRevealCell = -1;
    animWin = false;
  }

  function hintMessage(d: Hexcells.Deduction): string {
    const h = text();
    const act = d.action === 'blue' ? h.actionBlue : h.actionBlack;
    const tpl = d.source === 'neighbor' ? h.hintNeighbor
      : d.source === 'flower' ? h.hintFlower
      : d.source === 'line' ? h.hintLine
      : d.source === 'remaining' ? h.hintRemaining
      : h.hintCoupled;
    return tpl.replace('{action}', act);
  }

  function render() {
    const h = text();
    root.classList.toggle('no-anim', !animations);

    get('#hexSetup span').textContent = t[game.puzzle.difficulty] + ' · ' + game.puzzle.seed;
    label('hexSetup', h.setup);
    get('#hexHint span').textContent = h.hint;
    label('hexHint', h.hint + ' (H)');
    button('hexHint').disabled = game.won;
    get('#hexOptions span').textContent = t.settings;
    label('hexOptions', h.settings);

    get('#hexRemaining').textContent = String(game.remainingBlue);
    get('#hexRemainingLabel').textContent = h.remaining;
    const errEl = get('#hexMistakes');
    errEl.textContent = String(game.mistakes);
    errEl.classList.toggle('has-err', game.mistakes > 0);
    get('#hexMistakesLabel').textContent = h.mistakes;

    get('#hexBlue span').textContent = h.blue;
    get('#hexBlack span').textContent = h.black;
    button('hexBlue').setAttribute('aria-pressed', String(!modeBlack));
    button('hexBlack').setAttribute('aria-pressed', String(modeBlack));
    get('#hexNew span').textContent = t.newGame;
    label('hexPause', t.pause);
    button('hexPause').disabled = !game.started || game.won;

    const msg = get('.hex-message');
    const heading = get('.hex-message h2');
    const note = get('.hex-message p');
    msg.classList.toggle('err', wrongFlashCell >= 0);

    if (game.won) {
      heading.textContent = game.mistakes === 0
        ? h.win
        : h.winWithMistakes.replace('{n}', String(game.mistakes));
      note.textContent = h.summary
        .replace('{cells}', String(game.puzzle.cells.length))
        .replace('{blue}', String(game.puzzle.totalBlue))
        .replace('{lines}', String(game.puzzle.lines.length));
    } else if (wrongFlashCell >= 0) {
      heading.textContent = h.wrongMove;
      note.textContent = h.rules;
    } else if (activeHint) {
      heading.textContent = h.hint;
      note.textContent = hintMessage(activeHint);
    } else if (!game.started) {
      heading.textContent = h.ready;
      note.textContent = h.rules;
    } else {
      heading.textContent = h.playing;
      note.textContent = h.summary
        .replace('{cells}', String(game.puzzle.cells.length))
        .replace('{blue}', String(game.puzzle.totalBlue))
        .replace('{lines}', String(game.puzzle.lines.length));
    }

    get('.hex-progress span').textContent = h.progress;
    get('.hex-progress b').textContent = game.progressCount + ' / ' + game.progressTotal;
    progress.max = game.progressTotal;
    progress.value = game.progressCount;

    showTime();
    renderZoom();
    renderBoardState();
  }

  function preview() {
    const wrap = document.createElement('div');
    wrap.className = 'preview hex-preview';
    wrap.setAttribute('aria-hidden', 'true');
    const svg = svgCreate('svg');
    svg.setAttribute('viewBox', '-105 -95 210 190');

    const cells: readonly { q: number; r: number; fill: string; stroke: string; text?: string }[] = [
      { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
      { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
      { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2' },
      { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
      { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
      { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
      { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
    ];
    for (const c of cells) {
      const p = Hexcells.axialToPixel(c.q, c.r, 32);
      const poly = svgCreate('polygon');
      poly.setAttribute('points', hexPoints(p.x, p.y, 29));
      poly.setAttribute('fill', c.fill);
      poly.setAttribute('stroke', c.stroke);
      poly.setAttribute('stroke-width', '2.5');
      poly.setAttribute('stroke-linejoin', 'round');
      svg.append(poly);
      if (c.text) {
        const txt = svgCreate('text');
        txt.setAttribute('x', p.x.toFixed(1));
        txt.setAttribute('y', p.y.toFixed(1));
        txt.setAttribute('fill', '#ffffff');
        txt.setAttribute('font-size', c.text.length > 1 ? '16' : '19');
        txt.setAttribute('font-weight', '700');
        txt.setAttribute('font-family', 'Segoe UI, system-ui, sans-serif');
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('dominant-baseline', 'central');
        txt.textContent = c.text;
        svg.append(txt);
      }
    }
    wrap.append(svg);
    return wrap;
  }

  return {
    id: 'hexcells',
    title: () => text().title,
    category: () => t.category,
    description: () => text().intro,
    preview,
    resumable,
    render() {
      last = performance.now();
      render();
    },
    leave() {
      tick();
      resetMouseState();
      stopPan();
      persist();
    },
    help() {
      const h = text();
      modal(t.help);
      const sec1 = document.createElement('section');
      sec1.className = 'mine-help-section';
      const h1 = document.createElement('h3');
      h1.textContent = h.gameplayTitle;
      const p1 = document.createElement('p');
      p1.textContent = h.rules;
      const p2 = document.createElement('p');
      p2.textContent = h.clueTypes;
      sec1.append(h1, p1, p2);

      const sec2 = document.createElement('section');
      sec2.className = 'mine-help-section';
      const h2 = document.createElement('h3');
      h2.textContent = h.controlsTitle;
      const p3 = document.createElement('p');
      p3.textContent = h.controls;
      const p4 = document.createElement('p');
      p4.textContent = h.keyControls;
      sec2.append(h2, p3, p4);

      content.append(sec1, sec2);
    },
    settings: renderSettings,
  };
}
