interface PuzzleRenderInfo {
  readonly statLabel: string;
  readonly statValue: string;
  readonly errorCount: number;
  readonly progressDone: number;
  readonly progressTotal: number;
  readonly title: string;
  readonly subtitle: string;
  readonly won: boolean;
  readonly canUndo: boolean;
  readonly difficulty: PuzzleCore.Difficulty;
  readonly seed: string;
}

interface PuzzleController {
  readonly id: string;
  title(tx: PuzzlesMessages): string;
  intro(tx: PuzzlesMessages): string;
  rules(tx: PuzzlesMessages): readonly string[];
  modeLabels(tx: PuzzlesMessages): readonly [string, string];
  preview(): HTMLElement;
  resumable(): boolean;
  getInfo(tx: PuzzlesMessages): PuzzleRenderInfo;
  newGame(difficulty: PuzzleCore.Difficulty, seed?: string): void;
  reset(): void;
  undo(): boolean;
  hint(tx: PuzzlesMessages): string | null;
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, colors: PuzzleThemeColors, now: number): void;
  onPointerDown(x: number, y: number, button: number, altMode: boolean, width: number, height: number): boolean;
  onPointerMove?(x: number, y: number, buttons: number, altMode: boolean, width: number, height: number): boolean;
  onPointerUp?(x: number, y: number, button: number, altMode: boolean, width: number, height: number): boolean;
  onPointerLeave?(): void;
  numberPad?(): number;
  onDigit?(digit: number, altMode: boolean): boolean;
  // True moves the selection. A board move also needs saving and a UI refresh.
  onArrow?(dr: number, dc: number): boolean | 'move';
  clearTransient?(): void;
  getElapsed(): number;
  setElapsed(ms: number): void;
  persist(): void;
}

interface PuzzleThemeColors {
  readonly dark: boolean;
  readonly bg: string;
  readonly surface: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly accent: string;
  readonly wash: string;
  readonly key: string;
}

const puzzleShell = (() => {
  let active: PuzzleController | null = null;
  let altMode = false;
  let paused = false;
  let lastTick = performance.now();
  let bannerText: string | null = null;
  let rafId = 0;
  let canvasW = 480;
  let canvasH = 480;

  const root = () => get('#puzzleView');
  const canvas = () => get<HTMLCanvasElement>('#pzCanvas');
  const board = () => get('#pzBoard');
  const tx = () => puzzlesText[(document.documentElement.lang as Locale) in puzzlesText
    ? (document.documentElement.lang as Locale) : 'en'];

  function readColors(): PuzzleThemeColors {
    const cs = getComputedStyle(document.body);
    const dark = document.body.dataset.mode === 'dark';
    const val = (name: string, fb: string) => cs.getPropertyValue(name).trim() || fb;
    return {
      dark,
      bg: val('--bg', dark ? '#111619' : '#f4f6f8'),
      surface: val('--surface', dark ? '#1b2228' : '#ffffff'),
      ink: val('--ink', dark ? '#e6edf3' : '#1e293b'),
      muted: val('--muted', dark ? '#8b99a8' : '#64748b'),
      line: val('--line', dark ? '#34414e' : '#cbd5e1'),
      accent: val('--accent', dark ? '#60a5fa' : '#2563eb'),
      wash: val('--wash', dark ? '#1e3248' : '#dbeafe'),
      key: val('--key', dark ? '#25303a' : '#e2e8f0'),
    };
  }

  function formatTime(ms: number): string {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function sizeCanvas() {
    const host = board();
    const rect = host.getBoundingClientRect();
    const side = Math.max(220, Math.floor(Math.min(rect.width || 480, rect.height || rect.width || 480)));
    canvasW = side;
    canvasH = side;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cv = canvas();
    cv.style.width = side + 'px';
    cv.style.height = side + 'px';
    const targetW = Math.round(side * dpr);
    const targetH = Math.round(side * dpr);
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
  }

  function drawNow() {
    if (!active) return;
    sizeCanvas();
    const cv = canvas();
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = cv.width / canvasW;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, canvasH);
    active.draw(ctx, canvasW, canvasH, readColors(), performance.now());
    ctx.restore();
  }

  function renderUI() {
    if (!active) return;
    const m = tx();
    const info = active.getInfo(m);
    const [modeA, modeB] = active.modeLabels(m);

    root().classList.toggle('paused', paused);

    const diffLabel = info.difficulty === 'easy' ? m.easy : info.difficulty === 'medium' ? m.medium : m.hard;
    setDifficultyLabel(get('#pzSetup span'), diffLabel, diffLabel + ' · ' + info.seed);

    button('pzUndo').disabled = !info.canUndo || paused;
    label('pzUndo', m.undo);
    label('pzHint', m.hint);
    label('pzReset', m.reset);
    label('pzPause', paused ? t.resume : m.pause);
    roundControls(root(), {
      level: diffLabel, time: formatTime(active.getElapsed()), finished: info.won, paused,
      toggle: () => button('pzPause').click(), restart: () => button('pzReset').click(),
      newGame: () => button('pzNew').click(),
      details: () => roundDetails(diffLabel, info.seed, openSetup, () => {
        paragraph(info.statLabel + ' · ' + info.statValue);
        if (info.errorCount) paragraph(get('#pzErrValue').textContent!);
      }),
    });

    get('#pzStatLabel').textContent = info.statLabel;
    get('#pzStatValue').textContent = info.statValue;

    const errBox = get('#pzErrBox');
    errBox.hidden = info.errorCount === 0;
    errBox.classList.toggle('has-error', info.errorCount > 0);
    get('#pzErrValue').textContent = (info.errorCount === 1 ? m.errors : m.errorsPlural).replace('{n}', String(info.errorCount));

    displayTime(get('#pzTime'), formatTime(active.getElapsed()));

    const msgH = get('#puzzleView .pz-message h2');
    const msgP = get('#puzzleView .pz-message p');
    msgP.classList.toggle('is-hint', !!bannerText && !paused && !info.won);
    if (paused) {
      msgH.textContent = m.paused;
      msgP.textContent = m.resume;
    } else if (info.won) {
      msgH.textContent = m.won;
      msgP.textContent = m.wonSub.replace('{time}', formatTime(active.getElapsed()));
    } else if (bannerText) {
      msgH.textContent = m.hint;
      msgP.textContent = bannerText;
    } else {
      msgH.textContent = info.title;
      msgP.textContent = info.subtitle;
    }

    const pct = info.progressTotal > 0 ? Math.min(100, Math.round((info.progressDone / info.progressTotal) * 100)) : 0;
    get('#pzProgressLabel').textContent = m.progress;
    get('#pzProgressPct').textContent = `${pct}%`;
    const prog = get<HTMLProgressElement>('#pzProgress');
    prog.max = Math.max(1, info.progressTotal);
    prog.value = Math.min(info.progressDone, prog.max);

    const btnA = button('pzModeA');
    const btnB = button('pzModeB');
    btnA.textContent = modeA;
    btnB.textContent = modeB;
    btnA.setAttribute('aria-pressed', String(!altMode));
    btnB.setAttribute('aria-pressed', String(altMode));

    const padEl = get('#pzNumpad');
    const maxDigit = active.numberPad ? active.numberPad() : 0;
    padEl.hidden = maxDigit <= 0;
    if (maxDigit > 0) {
      padEl.replaceChildren();
      for (let d = 1; d <= maxDigit; d++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(d);
        b.onclick = () => triggerDigit(d);
        padEl.append(b);
      }
      const erase = document.createElement('button');
      erase.type = 'button';
      erase.className = 'pz-erase';
      erase.textContent = '✕';
      erase.onclick = () => triggerDigit(0);
      padEl.append(erase);
    }

    get('#pzNew span').textContent = m.newGame;
    get('#pzFloatNew span').textContent = m.newGame;

    const overlay = get('#pzOverlay');
    overlay.hidden = !info.won;
    if (info.won) {
      get('#pzOutcome').textContent = `${m.won} ${formatTime(active.getElapsed())}`;
    }

    drawNow();
  }

  function tick(now: number) {
    if (!active) {
      rafId = 0;
      return;
    }
    const info = active.getInfo(tx());
    if (!paused && !dialog.open && !info.won && active.resumable()) {
      const dt = Math.min(1000, Math.max(0, now - lastTick));
      active.setElapsed(active.getElapsed() + dt);
      displayTime(get('#pzTime'), formatTime(active.getElapsed()));
    }
    lastTick = now;
    drawNow();
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    lastTick = performance.now();
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function openSetup() {
    if (!active) return;
    const ctrl = active;
    const m = tx();
    const info = ctrl.getInfo(m);
    let chosenDiff: PuzzleCore.Difficulty = info.difficulty;
    modal(m.setupTitle);

    const form = document.createElement('div');
    form.className = 'pz-setup-form';

    const diffRow = document.createElement('div');
    diffRow.className = 'pz-diff-row';
    const diffButtons: HTMLButtonElement[] = [];
    for (const d of PuzzleCore.DIFFICULTIES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = d === 'easy' ? m.easy : d === 'medium' ? m.medium : m.hard;
      b.setAttribute('aria-pressed', String(d === chosenDiff));
      b.onclick = () => {
        chosenDiff = d;
        for (let i = 0; i < diffButtons.length; i++) {
          diffButtons[i]!.setAttribute('aria-pressed', String(PuzzleCore.DIFFICULTIES[i] === chosenDiff));
        }
      };
      diffButtons.push(b);
      diffRow.append(b);
    }

    const seedRow = document.createElement('div');
    seedRow.className = 'pz-seed-row';
    const input = document.createElement('input');
    input.value = portrait.matches ? PuzzleCore.randomSeed() : info.seed;
    input.placeholder = m.seedPlaceholder;
    input.setAttribute('aria-label', m.seed);
    const shuf = document.createElement('button');
    shuf.type = 'button';
    shuf.textContent = m.shuffle;
    shuf.onclick = () => { input.value = PuzzleCore.randomSeed(); };
    seedRow.append(input, shuf);

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'primary';
    startBtn.textContent = m.start;
    startBtn.onclick = () => {
      paused = false;
      bannerText = null;
      ctrl.newGame(chosenDiff, input.value.trim() || undefined);
      ctrl.setElapsed(0);
      ctrl.persist();
      closeModal();
      renderUI();
    };

    form.append(diffRow, seedRow, startBtn);
    content.append(form);
  }

  function finishMove(controller: PuzzleController, wasWon: boolean, frequency: number) {
    controller.persist();
    if (!wasWon && controller.getInfo(tx()).won) {
      tone(523, 0);
      tone(659, 0.08);
      tone(784, 0.16);
      tone(1047, 0.25);
    } else {
      tone(frequency);
    }
    renderUI();
  }

  function triggerDigit(digit: number) {
    if (!active || paused || !active.onDigit) return;
    const wasWon = active.getInfo(tx()).won;
    bannerText = null;
    if (active.onDigit(digit, altMode)) {
      finishMove(active, wasWon, digit === 0 ? 300 : altMode ? 360 : 500);
    }
  }

  function pointerCoords(ev: PointerEvent): [number, number] {
    const rect = canvas().getBoundingClientRect();
    return [ev.clientX - rect.left, ev.clientY - rect.top];
  }

  let wired = false;
  function wireEvents() {
    if (wired) return;
    wired = true;

    const cv = canvas();
    cv.addEventListener('contextmenu', e => e.preventDefault());

    cv.addEventListener('pointerdown', ev => {
      if (!active) return;
      if (paused) {
        paused = false;
        lastTick = performance.now();
        renderUI();
        return;
      }
      if (ev.button !== 0 && ev.button !== 2) return;
      ev.preventDefault();
      cv.setPointerCapture(ev.pointerId);
      const [x, y] = pointerCoords(ev);
      const wasWon = active.getInfo(tx()).won;
      bannerText = null;
      const changed = active.onPointerDown(x, y, ev.button, altMode, canvasW, canvasH);
      if (changed) {
        finishMove(active, wasWon, ev.button === 2 || altMode ? 320 : 480);
      } else {
        drawNow();
      }
    });

    cv.addEventListener('pointermove', ev => {
      if (!active || paused || !active.onPointerMove) return;
      const [x, y] = pointerCoords(ev);
      const changed = active.onPointerMove(x, y, ev.buttons, altMode, canvasW, canvasH);
      if (changed) {
        active.persist();
        renderUI();
      } else {
        drawNow();
      }
    });

    cv.addEventListener('pointerup', ev => {
      if (!active || paused || !active.onPointerUp) return;
      const [x, y] = pointerCoords(ev);
      const wasWon = active.getInfo(tx()).won;
      const changed = active.onPointerUp(x, y, ev.button, altMode, canvasW, canvasH);
      if (changed) finishMove(active, wasWon, 480);
    });

    cv.addEventListener('pointerleave', () => {
      active?.onPointerLeave?.();
      drawNow();
    });

    get('#pzWindow').addEventListener('click', () => {
      if (active && paused) {
        paused = false;
        lastTick = performance.now();
        renderUI();
      }
    });

    button('pzSetup').onclick = openSetup;
    button('pzUndo').onclick = () => {
      if (!active || paused) return;
      bannerText = null;
      if (active.undo()) {
        tone(340);
        active.persist();
        renderUI();
      }
    };
    button('pzHint').onclick = () => {
      if (!active || paused || active.getInfo(tx()).won) return;
      const msg = active.hint(tx());
      bannerText = msg || hintText('目前未能证明下一步。请检查已有标记或换一组线索。',
        '目前未能證明下一步。請檢查已有標記或換一組線索。',
        'No next move has been proved. Check your marks or try another clue.',
        '次の手を確定できません。印を確認するか別の手掛かりを試してください。');
      if (msg) tone(660);
      renderUI();
    };
    button('pzReset').onclick = () => {
      if (!active) return;
      paused = false;
      bannerText = null;
      active.reset();
      active.setElapsed(0);
      active.persist();
      tone(300);
      renderUI();
    };
    button('pzPause').onclick = () => {
      if (!active) return;
      if (active.getInfo(tx()).won) return;
      paused = !paused;
      lastTick = performance.now();
      renderUI();
    };
    button('pzModeA').onclick = () => {
      altMode = false;
      renderUI();
    };
    button('pzModeB').onclick = () => {
      altMode = true;
      renderUI();
    };
    const startFresh = () => {
      if (!active) return;
      const diff = active.getInfo(tx()).difficulty;
      paused = false;
      bannerText = null;
      active.newGame(diff);
      active.setElapsed(0);
      active.persist();
      tone(540);
      renderUI();
    };
    button('pzNew').onclick = startFresh;
    button('pzFloatNew').onclick = startFresh;

    const arrows: Record<string, [number, number]> = {
      arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1],
    };
    document.addEventListener('keydown', ev => {
      if (!active || dialog.open) return;
      if (ev.target instanceof HTMLElement &&
          (ev.target.isContentEditable || ev.target.matches('input, textarea, select'))) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if (k === 'z') {
        ev.preventDefault();
        button('pzUndo').click();
      } else if (k === 'h') {
        ev.preventDefault();
        button('pzHint').click();
      } else if (k === 'r') {
        ev.preventDefault();
        button('pzReset').click();
      } else if (k === ' ') {
        ev.preventDefault();
        button('pzPause').click();
      } else if (k >= '1' && k <= '9' && active.numberPad && Number(k) <= active.numberPad()) {
        ev.preventDefault();
        triggerDigit(Number(k));
      } else if ((k === 'backspace' || k === 'delete' || k === '0') && active.onDigit) {
        ev.preventDefault();
        triggerDigit(0);
      } else if (k === 'n' && active.numberPad && active.numberPad() > 0) {
        ev.preventDefault();
        altMode = !altMode;
        renderUI();
      } else if (active.onArrow && arrows[k]) {
        ev.preventDefault();
        if (paused) return;
        const wasWon = active.getInfo(tx()).won;
        const result = active.onArrow(...arrows[k]);
        if (result === 'move') {
          bannerText = null;
          finishMove(active, wasWon, 480);
        } else if (result) drawNow();
      }
    });

    window.addEventListener('resize', () => {
      if (active) drawNow();
    });
  }

  function register(controller: PuzzleController): Game {
    wireEvents();
    return {
      id: controller.id,
      view: 'puzzleView', newGame: openSetup,
      title: () => controller.title(tx()),
      category: () => tx().category,
      description: () => controller.intro(tx()),
      preview: () => controller.preview(),
      resumable: () => controller.resumable(),
      launch: (opts: LaunchOptions) => {
        const m = tx();
        const currentInfo = controller.getInfo(m);
        const diff: PuzzleCore.Difficulty = opts.difficulty ?? currentInfo.difficulty;
        if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
          controller.newGame(diff, opts.seed);
          controller.setElapsed(0);
          controller.persist();
        }
      },
      render: () => {
        active = controller;
        paused = false;
        bannerText = null;
        altMode = false;
        renderUI();
        startLoop();
      },
      leave: () => {
        if (active === controller) {
          controller.clearTransient?.();
          controller.persist();
          active = null;
          stopLoop();
        }
      },
      help: () => {
        const m = tx();
        modal(controller.title(m));
        for (const p of controller.rules(m)) paragraph(p);
        paragraph(m.keys);
      },
    };
  }

  function setBanner(msg: string | null) {
    bannerText = msg;
  }

  return { register, setBanner };
})();
