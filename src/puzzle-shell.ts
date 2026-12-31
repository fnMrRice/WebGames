interface PuzzleGuide {
  pages: { title: string; text: string }[];
  highlight: (visible: boolean) => void;
  apply: () => boolean;
}

/** The controls are outside the live region. Only the current step is in the DOM. */
function hintNavigation(stage: number, total: number, go: (index: number) => void,
                        close: () => void, apply?: () => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'pz-hint-nav';
  const counter = document.createElement('span');
  counter.textContent = `${stage + 1} / ${total}`;
  row.append(counter);
  function control(action: string, text: string, click: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.action = action;
    b.textContent = text;
    b.onclick = () => {
      const root = row.closest('main');
      const focused = document.activeElement === b;
      click();
      // Rendering a different step replaces this button. Keep keyboard focus
      // on navigation, never on an action that changes the board.
      if (focused && root) {
        const nav = root.querySelector('.pz-hint-nav');
        const next = nav?.querySelector<HTMLButtonElement>(`[data-action="${action}"]:enabled`)
          ?? nav?.querySelector<HTMLButtonElement>('button:enabled')
          ?? root.querySelector<HTMLButtonElement>('#pzHint, .cl-tools button:nth-child(2)');
        next?.focus({preventScroll:true});
      }
    };
    row.append(b);
    return b;
  }
  control('back', hintText('上一步','上一步','Previous','戻る'), () => go(stage - 1)).disabled = stage === 0;
  if (stage + 1 < total) {
    control('next', hintText('下一步','下一步','Next','次へ'), () => go(stage + 1));
  } else if (apply) {
    control('apply', hintText('应用','套用','Apply','適用'), apply);
  }
  const dismiss = control('dismiss', '×', close);
  dismiss.title = hintText('关闭提示','關閉提示','Close hint','ヒントを閉じる');
  dismiss.setAttribute('aria-label', dismiss.title);
  return row;
}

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

type PuzzleInput = 'none' | 'select' | 'preview' | 'move';

interface PuzzleController {
  readonly id: string;
  readonly status: { invalidate(): void };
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
  hint(tx: PuzzlesMessages): string | PuzzleGuide | null;
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, colors: PuzzleThemeColors, now: number): void;
  onPointerDown(x: number, y: number, button: number, altMode: boolean, width: number, height: number): PuzzleInput;
  onPointerMove?(x: number, y: number, buttons: number, altMode: boolean, width: number, height: number): PuzzleInput;
  onPointerUp?(x: number, y: number, button: number, altMode: boolean, width: number, height: number): PuzzleInput;
  onPointerLeave?(): void;
  numberPad?(): number;
  onDigit?(digit: number, altMode: boolean): PuzzleInput;
  onArrow?(dr: number, dc: number): PuzzleInput;
  clearTransient?(): void;
  getElapsed(): number;
  setElapsed(ms: number): void;
  readonly storageKey: string;
  snapshot(): object;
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
  let won = false;
  let pointer: number | null = null;
  let previewing = false;
  let pageHidden = false;
  let runningSince: number | null = null;
  let clockTimer: number | undefined;
  const savedElapsed = new WeakMap<PuzzleController, number>();
  let bannerText: string | null = null;
  let guide: PuzzleGuide | null = null;
  let stage = 0;
  let rafId: number | undefined;
  let hintTimer: number | undefined;
  let colors: PuzzleThemeColors | undefined;
  let sizeDirty = true;
  let canvasW = 480;
  let canvasH = 480;

  const root = () => get('#puzzleView');
  const canvas = () => get<HTMLCanvasElement>('#pzCanvas');
  const board = () => get('#pzBoard');
  const tx = () => puzzlesText[(document.documentElement.lang as Locale) in puzzlesText
    ? (document.documentElement.lang as Locale) : 'en'];

  // The HUD, save summary and animation frames share one board evaluation.
  // Selections, elapsed time and theme/viewport changes leave it intact.
  function boardStatus<T>(evaluate: () => T) {
    let cached: T | undefined;
    const read = () => cached ??= evaluate();
    read.invalidate = () => { cached = undefined; };
    return read;
  }

  // Controllers opt in individually. A single rule and short deductions
  // still show the original hint immediately.
  function countHint(move: CountHints.Hint, intro: string, action: string,
                     highlight: PuzzleGuide['highlight'], apply: PuzzleGuide['apply']): string | PuzzleGuide {
    if (!move.proof) {
      highlight(true);
      return move.reason + '\n' + action;
    }
    const { focus, assumption, deductions, conclusion } = move.proof;
    const pages = [{
      title: hintText('观察线索','觀察線索','Look at the clues','手掛かりを確認'),
      text: [intro, focus].filter(Boolean).join('\n'),
    }];
    // Keep each deduction intact and leave the final inference for the reveal.
    // Repeat the premise on each page so an assumption never looks like a fact.
    const title = assumption ? hintText('检验假设','檢驗假設','Test the assumption','仮定を検証')
      : hintText('逐项排除','逐項排除','Narrow the options','候補を絞る');
    for (let i = 0; i < deductions.length; i += 4) {
      const text = [assumption, ...deductions.slice(i, i + 4)].filter(Boolean).join('\n');
      pages.push({title, text});
    }
    pages.push({
      title: hintText('得出结论','得出結論','Conclusion','結論'),
      text: [assumption, conclusion, action].filter(Boolean).join('\n'),
    });
    return {pages, highlight, apply};
  }

  function clearHint() {
    clearHighlightTimer();
    guide?.highlight(false);
    guide = null;
    stage = 0;
    bannerText = null;
  }

  function showStep(index: number) {
    if (!guide || paused || !guide.pages[index]) return;
    cancelPointer();
    stage = index;
    guide.highlight(index === guide.pages.length - 1);
    renderUI();
  }

  function dismissHint() {
    cancelPointer();
    clearHint();
    renderUI();
  }

  function applyStep() {
    if (!active || paused || !guide || stage !== guide.pages.length - 1 || won) return;
    cancelPointer();
    if (guide.apply()) finishMove(active, 520);
  }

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

  function visible() {
    return active !== null && !paused && !dialog.open && !document.hidden && !pageHidden;
  }

  function requestDraw() {
    if (visible() && rafId === undefined) rafId = requestAnimationFrame(drawFrame);
  }

  function drawFrame() {
    rafId = undefined;
    if (!active || !visible()) return;
    if (sizeDirty) {
      sizeCanvas();
      sizeDirty = false;
    }
    const cv = canvas();
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    colors ??= readColors();
    const dpr = cv.width / canvasW;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, canvasH);
    active.draw(ctx, canvasW, canvasH, colors, performance.now());
    ctx.restore();
  }

  function resize() {
    sizeDirty = true;
    requestDraw();
  }

  function pulse(now: number, start: number) {
    if (now - start >= 6000) return false;
    requestDraw();
    return true;
  }

  function clearHighlightTimer() {
    if (hintTimer !== undefined) window.clearTimeout(hintTimer);
    hintTimer = undefined;
  }

  // A static highlight only needs one more frame to erase it.
  function highlight(now: number, until: number) {
    if (now >= until) return false;
    hintTimer ??= window.setTimeout(() => {
      hintTimer = undefined;
      requestDraw();
    }, Math.ceil(until - now));
    return true;
  }

  function stopDrawing() {
    if (rafId !== undefined) cancelAnimationFrame(rafId);
    rafId = undefined;
    clearHighlightTimer();
  }

  function stopClock() {
    if (clockTimer !== undefined) window.clearTimeout(clockTimer);
    clockTimer = undefined;
    if (active && runningSince !== null) {
      active.setElapsed(active.getElapsed() + Math.max(0, performance.now() - runningSince));
    }
    runningSince = null;
  }

  function startClock() {
    if (!active || !visible() || won || !active.resumable()) return;
    runningSince = performance.now();
    scheduleSecond(active.getElapsed());
  }

  function scheduleSecond(elapsed: number) {
    clockTimer = window.setTimeout?.(() => {
      clockTimer = undefined;
      if (!active || runningSince === null || !visible()) return;
      const now = performance.now();
      const ms = active.getElapsed() + Math.max(0, now - runningSince);
      displayTime(get('#pzTime'), formatTime(ms));
      scheduleSecond(ms);
    }, Math.ceil(1000 - elapsed % 1000));
  }

  function syncVisibility() {
    if (!active) return;
    stopClock();
    if (visible()) {
      startClock();
      requestDraw();
    } else {
      cancelPointer();
      stopDrawing();
      if (document.hidden || pageHidden) flush(active);
    }
  }

  function renderUI() {
    if (!active) return;
    stopClock();
    const m = tx();
    const info = active.getInfo(m);
    won = info.won;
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
    const page = !paused && !info.won && guide ? guide.pages[stage] : null;
    msgP.classList.toggle('is-hint', !!page || (!!bannerText && !paused && !info.won));
    const nav = get('#pzHintPages');
    nav.hidden = !page;
    nav.replaceChildren();
    if (guide && page) {
      nav.append(hintNavigation(stage, guide.pages.length, showStep, dismissHint, applyStep));
      msgP.scrollTop = 0;
    }
    if (paused) {
      msgH.textContent = m.paused;
      msgP.textContent = m.resume;
    } else if (info.won) {
      msgH.textContent = m.won;
      msgP.textContent = m.wonSub.replace('{time}', formatTime(active.getElapsed()));
    } else if (guide && page) {
      msgH.textContent = page.title;
      msgP.textContent = page.text;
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

    startClock();
    if (visible()) requestDraw();
    else stopDrawing();
  }

  function openSetup() {
    if (!active) return;
    cancelPointer();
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
      clearHint();
      ctrl.newGame(chosenDiff, input.value.trim() || undefined);
      saveChange(ctrl, true);
      closeModal();
      renderUI();
    };

    form.append(diffRow, seedRow, startBtn);
    content.append(form);
  }

  function persist(controller: PuzzleController) {
    const elapsed = controller.getElapsed();
    save(controller.storageKey, {
      ...controller.snapshot(),
      elapsed,
      resumable: controller.resumable(),
    });
    savedElapsed.set(controller, elapsed);
  }

  function flush(controller: PuzzleController) {
    if (savedElapsed.get(controller) !== controller.getElapsed()) persist(controller);
  }

  function saveChange(controller: PuzzleController, restart = false) {
    if (active === controller) stopClock();
    if (restart) controller.setElapsed(0);
    controller.status.invalidate();
    persist(controller);
  }

  function finishMove(controller: PuzzleController, frequency: number) {
    clearHint();
    saveChange(controller);
    renderUI();
    if (won) {
      tone(523, 0);
      tone(659, 0.08);
      tone(784, 0.16);
      tone(1047, 0.25);
    } else {
      tone(frequency);
    }
  }

  function move(changed: boolean): PuzzleInput {
    return changed ? 'move' : 'none';
  }

  function handleInput(result: PuzzleInput, frequency: number) {
    if (!active) return;
    if (result === 'preview') {
      previewing = true;
      active.status.invalidate();
    }
    if (result === 'move') finishMove(active, frequency);
    else if (result !== 'none') requestDraw();
  }

  function triggerDigit(digit: number) {
    if (!active || paused || won || !active.onDigit) return;
    cancelPointer();
    handleInput(active.onDigit(digit, altMode), digit === 0 ? 300 : altMode ? 360 : 500);
  }

  function cancelPointer() {
    if (!active || pointer === null) return;
    const id = pointer;
    pointer = null;
    active.onPointerLeave?.();
    if (previewing) active.status.invalidate();
    previewing = false;
    const cv = canvas();
    if (cv.hasPointerCapture?.(id)) cv.releasePointerCapture(id);
    requestDraw();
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
      if (!active || won || pointer !== null || dialog.open) return;
      if (paused) {
        paused = false;
        renderUI();
        return;
      }
      if (ev.button !== 0 && ev.button !== 2) return;
      ev.preventDefault();
      pointer = ev.pointerId;
      cv.setPointerCapture(pointer);
      const [x, y] = pointerCoords(ev);
      handleInput(active.onPointerDown(x, y, ev.button, altMode, canvasW, canvasH),
        ev.button === 2 || altMode ? 320 : 480);
    });

    cv.addEventListener('pointermove', ev => {
      if (!active || paused || won || !active.onPointerMove || dialog.open) return;
      if (pointer !== null && ev.pointerId !== pointer) return;
      const [x, y] = pointerCoords(ev);
      handleInput(active.onPointerMove(x, y, ev.buttons, altMode, canvasW, canvasH), 480);
    });

    cv.addEventListener('pointerup', ev => {
      if (!active || ev.pointerId !== pointer) return;
      pointer = null;
      previewing = false;
      if (!active.onPointerUp) return;
      const [x, y] = pointerCoords(ev);
      handleInput(active.onPointerUp(x, y, ev.button, altMode, canvasW, canvasH), 480);
    });

    for (const name of ['pointercancel', 'lostpointercapture'] as const) {
      cv.addEventListener(name, ev => {
        if (ev.pointerId === pointer) cancelPointer();
      });
    }
    cv.addEventListener('pointerleave', () => {
      if (pointer !== null || !active?.onPointerLeave) return;
      active.onPointerLeave();
      requestDraw();
    });
    window.addEventListener('blur', cancelPointer);

    get('#pzWindow').addEventListener('click', () => {
      if (active && paused) {
        paused = false;
        renderUI();
      }
    });

    button('pzSetup').onclick = openSetup;
    button('pzUndo').onclick = () => {
      if (!active || paused) return;
      cancelPointer();
      if (active.undo()) {
        clearHint();
        tone(340);
        saveChange(active);
        renderUI();
      }
    };
    button('pzHint').onclick = () => {
      if (!active || paused || won) return;
      cancelPointer();
      if (guide) {
        showStep(stage + 1);
        return;
      }
      const msg = active.hint(tx());
      if (msg && typeof msg !== 'string') {
        guide = msg;
        bannerText = null;
        showStep(0);
        tone(660);
        return;
      }
      bannerText = msg || hintText('目前未能证明下一步。请检查已有标记或换一组线索。',
        '目前未能證明下一步。請檢查已有標記或換一組線索。',
        'No next move has been proved. Check your marks or try another clue.',
        '次の手を確定できません。印を確認するか別の手掛かりを試してください。');
      if (msg) tone(660);
      renderUI();
    };
    button('pzReset').onclick = () => {
      if (!active) return;
      cancelPointer();
      paused = false;
      clearHint();
      active.reset();
      saveChange(active, true);
      tone(300);
      renderUI();
    };
    button('pzPause').onclick = () => {
      if (!active) return;
      if (won) return;
      cancelPointer();
      paused = !paused;
      renderUI();
    };
    button('pzModeA').onclick = () => {
      cancelPointer();
      altMode = false;
      renderUI();
    };
    button('pzModeB').onclick = () => {
      cancelPointer();
      altMode = true;
      renderUI();
    };
    const startFresh = () => {
      if (!active) return;
      cancelPointer();
      const diff = active.getInfo(tx()).difficulty;
      paused = false;
      clearHint();
      active.newGame(diff);
      saveChange(active, true);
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
      } else if (k === 'escape' && guide) {
        ev.preventDefault();
        dismissHint();
      } else if (k === 'h') {
        ev.preventDefault();
        if (ev.repeat) return;
        if (ev.shiftKey && guide) showStep(stage - 1);
        else button('pzHint').click();
      } else if (k === 'r') {
        ev.preventDefault();
        button('pzReset').click();
      } else if (k === ' ') {
        if (ev.target instanceof HTMLElement && ev.target.closest('.pz-hint-nav')) return;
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
        cancelPointer();
        altMode = !altMode;
        renderUI();
      } else if (active.onArrow && arrows[k]) {
        ev.preventDefault();
        if (paused || won) return;
        cancelPointer();
        handleInput(active.onArrow(...arrows[k]), 480);
      }
    });

    window.addEventListener('resize', resize);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(board());
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => {
        colors = undefined;
        requestDraw();
      }).observe(document.body, { attributes: true, attributeFilter: ['style', 'data-mode'] });
      new MutationObserver(syncVisibility).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    }
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pagehide', () => { pageHidden = true; syncVisibility(); });
    window.addEventListener('pageshow', () => { pageHidden = false; syncVisibility(); });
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
        if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
          const diff = opts.difficulty ?? controller.getInfo(tx()).difficulty;
          controller.newGame(diff, opts.seed);
          saveChange(controller, true);
        }
      },
      render: () => {
        cancelPointer();
        clearHint();
        if (active !== controller) {
          active = controller;
          paused = false;
          altMode = false;
        }
        sizeDirty = true;
        colors = undefined;
        renderUI();
      },
      leave: () => {
        if (active === controller) {
          cancelPointer();
          clearHint();
          controller.clearTransient?.();
          stopClock();
          stopDrawing();
          flush(controller);
          active = null;
        }
      },
      help: () => {
        cancelPointer();
        const m = tx();
        modal(controller.title(m));
        for (const p of controller.rules(m)) paragraph(p);
        paragraph(m.keys);
      },
    };
  }

  function setBanner(msg: string | null) {
    clearHint();
    bannerText = msg;
    renderUI();
  }

  return { boardStatus, pulse, highlight, move, register, setBanner, countHint };
})();
