declare function cubeSolverWorker(): void;

namespace Rubik {
  const key = 'cube.v1';
  const speeds = [490, 240, 115, 0];

  function clock(ms: number) {
    const seconds = Math.floor(ms / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  export function game(): Game {
    // The lazy build transpiles each namespace file independently.
    const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves,
      applyMove, randomScramble, invert, toFaceletString, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
    const host = get('#cube');
    host.innerHTML = `
      <section class="panel cube-stage">
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg viewBox="0 0 24 24"><path d="M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3M12 12v6"/></svg></button>
        <div id="cubeHistory" dir="ltr"></div>
      </section>
      <div class="cube-side">
        <section class="panel cube-status row">
          <div class="row"><b id="cubeCount"></b><span id="cubeMoves"></span></div>
          <div class="timer"><svg><use href="#clock"/></svg><time id="cubeTime"></time></div>
          <div class="row">
            <button id="cubeUndo"><svg><use href="#undoIcon"/></svg></button>
            <button id="cubeReset"><svg><use href="#restart"/></svg></button>
            <button id="cubeSettings"><svg><use href="#sliders"/></svg></button>
          </div>
        </section>
        <section class="panel cube-controls">
          <div id="cubeMessage" role="status"><h2></h2><p></p><small></small></div>
          <div class="cube-row">
            <button id="cubeScramble" class="primary"><svg><use href="#diceIcon"/></svg><span></span></button>
            <button id="cubeCustom"><svg><use href="#pen"/></svg><span></span></button>
          </div>
          <div id="cubeTurns"></div>
          <form id="cubeForm" class="cube-row">
            <input id="cubeCommand" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000">
            <button id="cubeRun"></button>
          </form>
          <div class="cube-error" role="alert" id="cubeError"></div>
          <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
          <div id="cubeSolution" hidden>
            <div class="row"><b></b><button id="cubeClose"><svg><use href="#cross"/></svg></button></div>
            <div id="cubeSteps"></div>
            <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button></div>
          </div>
        </section>
      </div>`;

    let initial: State = solved(), state = initial, algorithm = '';
    let history: Move[] = [], assisted = false, active = false;
    let elapsed = 0, since: number | undefined;
    let frame = 0, timer = 0;
    let view: ReturnType<typeof createView> | undefined;
    let fallback: ReturnType<typeof makeNet> | undefined;
    const preference = read('cube.speed');
    let speed = typeof preference === 'number' && speeds[preference] !== undefined ? preference :
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : 1;
    const input = get<HTMLInputElement>('#cubeCommand');
    const faceButtons = new Map<HTMLButtonElement, number>();
    const error = get('#cubeError');
    const canvas = get<HTMLCanvasElement>('#cubeCanvas');
    let solution: Move[] = [], step = 0, autoplay = false;
    let worker: Worker | undefined, request = 0, solving = false;
    let queue: Move[] = [], undoing = false;
    const playing = () => !isSolved(state);
    const won = () => !playing() && history.some(m => moveAxis(m).layers.length < 3);
    const elapsedMs = () => elapsed + (since === undefined ? 0 : performance.now() - since);
    function tick() { get('#cubeTime').textContent = clock(elapsedMs()); }
    function syncClock() {
      if (active && !document.hidden && (playing() || queue.length)) {
        since ??= performance.now();
        if (!timer) timer = window.setInterval(tick, 500);
      } else {
        elapsed = elapsedMs();
        since = undefined;
        clearInterval(timer);
        timer = 0;
      }
      tick();
    }
    function persist() {
      save(key, { initial: toColorString(initial), algorithm, history: format(history),
        elapsed: elapsedMs(), assisted, playing: playing() });
    }
    function restore() {
      const data = read(key);
      if (!isObject(data) || typeof data.initial !== 'string' || typeof data.history !== 'string') return;
      const base = parseColorString(data.initial);
      const moves = parse(data.history, 100000);
      if (!base || validate(base) || !moves.ok) return;
      initial = base;
      history = moves.moves;
      state = applyMoves(initial, history);
      algorithm = typeof data.algorithm === 'string' ? data.algorithm : '';
      assisted = data.assisted === true;
      elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
    }
    restore();
    document.addEventListener('visibilitychange', () => {
      if (!active) return;
      syncClock();
      if (document.hidden) persist();
    });
    window.addEventListener('pagehide', () => { if (active) persist(); });

    function draw() {
      view?.show(state);
      fallback?.(state);
      for (const [el, center] of faceButtons) el.style.setProperty('--face', colors[state[center]!]!);
    }
    function status() {
      const c = text(), done = won(), busy = !!queue.length;
      const showing = solving || solution.length > 0;
      syncClock();
      get('#cubeCount').textContent = String(history.length);
      get('#cubeHistory').textContent = format(history.slice(-10));
      get('#cubeMessage h2').textContent = done ? c.wonTitle : playing() ? c.playingTitle : c.idleTitle;
      get('#cubeMessage p').hidden = showing && !done;
      get('#cubeMessage p').textContent = done ?
        (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(history.length)).replace('{time}', clock(elapsedMs())) :
        playing() ? c.playingDesc : c.idleDesc;
      get('#cubeMessage small').textContent = algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
        !isSolved(initial) ? c.customDesc : '';
      get('#cubeScramble span').textContent = done ? c.again : c.scramble;
      button('cubeUndo').disabled = busy || solving || !history.length;
      button('cubeReset').disabled = !busy && !solving && !history.length && !showing;
      button('cubeCustom').disabled = busy || solving;
      button('cubeRun').disabled = busy || solving;
      button('cubeSolve').hidden = showing;
      button('cubeSolve').disabled = busy || !playing();
      get('#cubeTurns').hidden = showing;
      get('#cubeForm').hidden = showing;
      for (const el of get('#cubeTurns').querySelectorAll('button')) el.disabled = undoing;
      get('#cubeSolution').hidden = !showing;
      if (!showing) return;
      get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
        c.solutionTitle.replace('{n}', String(solution.length));
      const steps = get('#cubeSteps');
      steps.replaceChildren();
      if (solving && !worker) steps.textContent = c.initSolver;
      solution.forEach((move, i) => {
        const token = document.createElement('span');
        token.textContent = format([move]);
        token.className = i < step ? 'past' : i === step ? 'next' : '';
        steps.append(token);
      });
      button('cubeStep').disabled = busy || step >= solution.length;
      button('cubePlay').disabled = step >= solution.length;
      button('cubePlay').textContent = autoplay ? c.pause : c.play;
    }
    function clearSolution() {
      request++;
      solving = autoplay = false;
      solution = [];
      step = 0;
      error.textContent = '';
    }
    function stop() {
      cancelAnimationFrame(frame);
      queue = [];
      undoing = false;
      clearSolution();
      draw();
    }
    function start(base: State, alg: string) {
      initial = state = base;
      algorithm = alg;
      history = [];
      assisted = false;
      input.value = '';
      elapsed = 0;
      since = undefined;
      stop();
      status();
      persist();
    }
    function scramble() {
      const moves = randomScramble();
      start(applyMoves(solved(), moves), format(moves));
    }

    // Commit one move only when its animation completes. Reset, exit and
    // cancelling a solution can always snap back to the last committed state.
    function advance() {
      const move = queue[0]!;
      const duration = view ? speeds[speed]! * (move.turns === 2 ? 1.35 : 1) : 0;
      const startTime = performance.now();
      function renderTurn(now: number) {
        if (now - startTime < duration) {
          view!.animate(move, Math.max(0, (now - startTime) / duration));
          frame = requestAnimationFrame(renderTurn);
          return;
        }
        do {
          const next = queue.shift()!;
          state = applyMove(state, next);
          if (undoing) history.pop();
          else history.push(next);
          undoing = false;
          if (solution.length) step++;
        } while (!duration && queue.length);
        draw();
        if (step >= solution.length) autoplay = false;
        status();
        persist();
        if (queue.length) advance();
        else if (autoplay) frame = requestAnimationFrame(() => { if (autoplay) nextStep(); });
        else if (won()) { tone(660); tone(880, .12); }
        else if (duration) tone(320);
      }
      renderTurn(startTime);
    }
    function execute(moves: Move[], undo = false) {
      if (!moves.length || solving || undoing || (queue.length && solution.length)) return;
      clearSolution();
      const running = queue.length > 0;
      undoing = undo;
      queue.push(...moves);
      if (!running) { status(); advance(); }
    }
    function nextStep() {
      if (queue.length || step >= solution.length) return;
      queue.push(solution[step]!);
      status();
      advance();
    }
    function failure(reason: string) {
      clearSolution();
      worker?.terminate();
      worker = undefined;
      error.textContent = text().solveFailed.replace('{error}', () => reason);
      status();
    }
    async function solve() {
      if (!playing() || solving || queue.length) return;
      clearSolution();
      const id = request;
      solving = true;
      status();
      try {
        if (!worker) {
          await loadScript('dist/vendor/cube-solver.js');
          if (id !== request) return;
          const url = URL.createObjectURL(new Blob(['(', cubeSolverWorker.toString(), ').call(self);'],
            { type: 'text/javascript' }));
          try { worker = new Worker(url); }
          finally { URL.revokeObjectURL(url); }
          worker.onerror = e => failure(e.message || text().solve);
          worker.onmessage = ({ data }) => {
            if (data.id !== request) return;
            const result = data.ok && typeof data.solution === 'string' ? parse(data.solution) : null;
            if (!result?.ok || !isSolved(applyMoves(state, result.moves))) {
              failure(data.error || text().solve);
              return;
            }
            solving = false;
            assisted = true;
            solution = result.moves;
            persist();
            status();
          };
        }
        worker.postMessage({ cmd: 'solve', id, facelets: toFaceletString(state) });
      } catch (err) {
        if (id === request) failure(String(err));
      }
    }

    for (const turns of [1, 3, 2] as const) {
      for (const base of 'RLUDFB') {
        const el = document.createElement('button');
        const move = { base, turns };
        if (turns === 1) faceButtons.set(el, FACES.indexOf(base) * 9 + 4);
        el.textContent = format([move]);
        el.onclick = () => execute([move]);
        get('#cubeTurns').append(el);
      }
    }
    get('#cubeForm').onsubmit = e => {
      e.preventDefault();
      if (queue.length || solving) return;
      const parsed = parse(input.value);
      if (!parsed.ok) {
        error.textContent = parseError(parsed);
        input.focus();
        input.setSelectionRange(parsed.index, parsed.index + parsed.token.length);
      } else {
        error.textContent = '';
        execute(parsed.moves);
        input.select();
      }
    };
    input.oninput = () => { error.textContent = ''; };
    button('cubeView').onclick = () => view?.reset();
    button('cubeScramble').onclick = scramble;
    button('cubeReset').onclick = () => start(initial, algorithm);
    button('cubeUndo').onclick = () => execute(invert(history.slice(-1)), true);
    button('cubeCustom').onclick = () => setup(state, start);
    button('cubeSolve').onclick = () => { void solve(); };
    button('cubeClose').onclick = () => { stop(); status(); };
    button('cubeStep').onclick = nextStep;
    button('cubePlay').onclick = () => {
      autoplay = !autoplay;
      if (autoplay && !queue.length) nextStep();
      else status();
    };
    function settings() {
      const c = text();
      modal(c.speed);
      [c.speedSlow, c.speedNormal, c.speedFast, c.speedInstant].forEach((name, index) => {
        action(name, () => { speed = index; save('cube.speed', speed); closeModal(); }, speed === index);
      });
    }
    button('cubeSettings').onclick = settings;
    function render() {
      active = true;
      const c = text();
      label('cubeUndo', c.undo);
      label('cubeReset', c.reset);
      label('cubeSettings', c.speed);
      label('cubeView', c.resetView);
      label('cubeClose', c.close);
      label('cubeCommand', c.command);
      canvas.setAttribute('aria-label', c.helpControls);
      label('cubeTime', t.time);
      get('#cubeMoves').textContent = c.moves;
      get('#cubeCustom span').textContent = c.custom;
      get('#cubeSolve span').textContent = c.solve;
      get('#cubeRun').textContent = c.run;
      get('#cubeStep').textContent = c.step;
      input.placeholder = c.commandPlaceholder;
      if (!view && !fallback) {
        try { view = createView(canvas, move => execute([move])); }
        catch (err) {
          console.warn(err);
          canvas.hidden = button('cubeView').hidden = true;
          get('#cubeFallback').hidden = false;
          fallback = makeNet(get('#cubeFallback .cube-net'));
        }
      }
      get('#cubeFallback p').textContent = c.webglFailed;
      if (!queue.length) draw();
      status();
    }
    return {
      id: 'cube', title: () => text().title, category: () => t.catSpatial, description: () => text().intro,
      preview: cubePreview, resumable: playing, render,
      leave() {
        active = false;
        stop();
        syncClock();
        persist();
      },
      launch(options) {
        if (options.state) {
          const base = parseColorString(options.state);
          if (base && !validate(base)) start(base, '');
          else error.textContent = text().invalidString;
        } else if (options.start) {
          const parsed = parse(options.start);
          if (parsed.ok) start(applyMoves(solved(), parsed.moves), format(parsed.moves));
          else error.textContent = parseError(parsed);
        } else if (options.fresh) scramble();
      },
      help() {
        const c = text();
        modal(c.title);
        [c.helpRules, c.helpControls, c.helpNotation, c.helpSolver].forEach(paragraph);
      },
    };
  }
}
registerBundle('cube', () => [Rubik.game()]);
