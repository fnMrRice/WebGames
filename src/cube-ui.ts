declare function cubeSolverWorker(): void;
declare function cubeWorkerMain(): void;

namespace Rubik {
  const key = 'cube.v1';
  const speeds = [490, 240, 115, 0];

  function clock(ms: number) {
    const seconds = Math.floor(ms / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  type Turn = Move | Twisty.Move;
  const puzzleIcons = {
    plain: 'M3 7 12 2 21 7V17L12 22 3 17ZM3 7 12 12 21 7M12 12V22M7.5 4.5l9 5v10M3 12l9 5 9-5M16.5 4.5l-9 5v10',
    mastermorphix: 'M12 2 2 17 15 22 22 16ZM12 2l3 20M7 9.5l11 10M17 9l-8.5 10.5M5 12.5l9 3.5 5-4',
    pyraminx: 'M12 2 2 18 16 22 22 15ZM12 2l4 20M5.3 12.7l9.4 2.6 4-4.6M8.7 7.3l4.6 1.4 2-2.4M5.3 12.7l5.7 8 2.3-12M8.7 7.3l6 8',
    sq1: 'M3 7 12 2 21 7V17L12 22 3 17ZM3 7 12 12 21 7M12 12V22M3 10.3l9 5 9-5M3 13.7l9 5 9-5M6 8.7 18 5M15 10.3 9 3.7M10 11v3.3M10 17.6v3',
    skewb: 'M3 7 12 2 21 7V17L12 22 3 17ZM3 7 12 12 21 7M12 12V22M3 12l4.5-7.5 9 5L21 12l-4.5 7.5-4.5-2.5-4.5 2.5ZM3 12l4.5-2.5 9-5L21 12l-4.5-2.5L12 17 7.5 9.5',
  };
  function puzzleFor(id: unknown): Twisty.PuzzleAdapter | undefined {
    if (typeof id === 'string' && Object.hasOwn(Twisty.PUZZLES, id)) return Twisty.PUZZLES[id as Twisty.PuzzleId];
    return undefined;
  }
  function notation(puzzle: Twisty.PuzzleAdapter) {
    const c = Rubik.text();
    return {
      mastermorphix: { help: c.morphHelp, example: "R U R' U' M2" },
      pyraminx: { help: c.pyraHelp, example: "R U L' B u r'" },
      skewb: { help: c.skewbHelp, example: "R U R' B L'" },
      sq1: { help: c.sqHelp, example: '(1,0) / (3,0) / (-1,0)' },
    }[puzzle.id];
  }

  export function game(): Game {
    // The lazy build transpiles each namespace file independently.
    const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves,
      applyMove, scrambleFor, invert, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
    const host = get('#cube');
    host.innerHTML = `
      <div class="panel cube-types" role="group"></div>
      <section class="panel cube-stage">
        <canvas id="twistyCanvas" role="img" hidden></canvas>
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg viewBox="0 0 24 24"><path d="M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3M12 12v6"/></svg></button>
        <div class="cube-modes">
          <select id="cubeOrder"></select>
          <button id="cubeLock"><svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg><span></span></button>
          <button id="cubeArrows"><svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg><span></span></button>
        </div>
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
          <small id="cubeCut" hidden></small>
          <form id="cubeForm" class="cube-row">
            <input id="cubeCommand" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000">
            <button id="cubeRun"></button>
          </form>
          <div class="cube-error" role="alert" id="cubeError"></div>
          <div class="cube-row" id="cubeSolveBar">
            <select id="cubeMethod">
              <option value="reduction"></option>
              <option value="formula"></option>
              <option value="fast"></option>
            </select>
            <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
            <button id="cubeBook"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13ZM4 18.5A2.5 2.5 0 0 1 6.5 16H20"/></svg><span></span></button>
          </div>
          <div id="cubeSolution" hidden>
            <div class="row"><b></b><button id="cubeClose"><svg><use href="#cross"/></svg></button></div>
            <div id="cubeStage" hidden><strong></strong><span></span></div>
            <div id="cubeSteps"></div>
            <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button><button id="cubeFinish"></button></div>
          </div>
        </section>
      </div>`;

    const order = get<HTMLSelectElement>('#cubeOrder');
    const methodSelect = get<HTMLSelectElement>('#cubeMethod');
    for (let i = 2; i <= Rubik.MAX_ORDER; i++) order.add(new Option(i + ' × ' + i, String(i)));
    let n = 3, arrows = false;
    let puzzle: Twisty.PuzzleAdapter | undefined;
    const types = get('.cube-types');
    for (const [id, path] of Object.entries(puzzleIcons)) {
      const el = document.createElement('button');
      el.dataset.puzzle = id;
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg><span></span>';
      el.onclick = () => changeMode(n, arrows, puzzleFor(id));
      types.append(el);
    }
    let viewOnly = read('cube.lock') === true;
    // The old 'formula' preference selected the reduction solver.
    const preferenceKey = 'cube.method.v2';
    const savedMethod = read(preferenceKey);
    let method: 'reduction' | 'formula' | 'fast' =
      savedMethod === 'formula' || savedMethod === 'fast' || savedMethod === 'reduction' ? savedMethod :
      read('cube.method') === 'fast' ? 'fast' : 'reduction';
    interface StageInfo { readonly phase: string; readonly formula: string; readonly start: number; readonly count: number }
    let initial: State = solved(), state = initial, algorithm = '';
    let history: Turn[] = [], assisted = false, active = false;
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
    const twistyCanvas = get<HTMLCanvasElement>('#twistyCanvas');
    let twistyView: ReturnType<typeof Twisty.createTwistyView> | undefined;
    let solution: Turn[] = [], stages: StageInfo[] = [], step = 0, autoplay = false;
    let worker: Worker | undefined, request = 0, solving = false;
    let queue: Turn[] = [], undoing = false;
    const atHome = (s: State) => puzzle ? puzzle.isSolved(s) : isSolved(s);
    const playing = () => !atHome(state);
    const won = () => !playing() && history.some(m => 'token' in m ? !'xyz'.includes(m.token[0]!) : moveAxis(m, n).layers.length < n);
    const describe = (moves: readonly Turn[]) =>
      puzzle ? puzzle.format(moves as Twisty.Move[]) : format(moves as Move[]);
    const turn = (s: State, move: Turn) => 'token' in move ? puzzle!.applyMove(s, move) : applyMove(s, move);
    const currentView = () => puzzle ? twistyView : view;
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
    function slot() { return key + '.' + (puzzle?.id ?? n + (arrows ? '.arrows' : '.plain')); }
    function persist(target = key) {
      save(target, { n, arrows, puzzle: puzzle?.id, initial: puzzle ? puzzle.serialize(initial) : toColorString(initial),
        algorithm, history: describe(history), elapsed: elapsedMs(), assisted, playing: playing() });
    }
    function restore(data: unknown): boolean {
      if (!isObject(data) || typeof data.initial !== 'string' || typeof data.history !== 'string') return false;
      const size = typeof data.n === 'number' ? data.n : 3, marked = data.arrows === true;
      if (!Rubik.validOrder(size)) return false;
      const next = puzzleFor(data.puzzle);
      const alg = typeof data.algorithm === 'string' ? data.algorithm : '';
      if (next) {
        // Reconstruct only reachable positions, including partially aligned SQ-1 rings.
        const setup = next.parse(alg), moves = next.parse(data.history, 100000);
        if (!setup.ok || !moves.ok) return false;
        const base = Twisty.tryMoves(next, next.solved(), setup.moves);
        if (!base || next.serialize(base) !== data.initial) return false;
        const end = Twisty.tryMoves(next, base, moves.moves);
        if (!end) return false;
        initial = base;
        state = end;
        history = moves.moves;
      } else {
        const base = parseColorString(data.initial, size, marked);
        const moves = parse(data.history, size, 100000);
        if (!base || validate(base) || !moves.ok) return false;
        initial = base;
        history = moves.moves;
        state = applyMoves(initial, moves.moves);
      }
      if (!next || !puzzle) { n = size; arrows = marked; }
      puzzle = next;
      algorithm = alg;
      assisted = data.assisted === true;
      elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
      return true;
    }
    restore(read(key));
    function changeMode(size: number, marked: boolean, next?: Twisty.PuzzleAdapter) {
      if (size === n && marked === arrows && puzzle === next) return;
      persist(slot());
      n = size;
      arrows = marked;
      puzzle = next;
      since = undefined;
      input.value = '';
      if (fallback && !puzzle) fallback = makeNet(get('#cubeFallback .cube-net'), n);
      if (!restore(read(slot()))) start(puzzle ? puzzle.solved() : solved(n, arrows), '');
      else {
        stop();
        status();
        persist();
      }
    }
    order.onchange = () => changeMode(Number(order.value), arrows);
    methodSelect.onchange = () => {
      const value = methodSelect.value;
      if (value === 'fast' || value === 'formula' || value === 'reduction') {
        method = value;
        save(preferenceKey, method);
      }
    };
    button('cubeLock').onclick = () => {
      viewOnly = !viewOnly;
      save('cube.lock', viewOnly);
      currentView()?.lock(viewOnly);
      status();
    };
    button('cubeArrows').onclick = () => changeMode(n, !arrows);
    document.addEventListener('visibilitychange', () => {
      if (!active) return;
      syncClock();
      if (document.hidden) persist();
    });
    window.addEventListener('pagehide', () => { if (active) persist(); });

    function draw() {
      if (!active) return;
      twistyCanvas.hidden = !puzzle;
      canvas.hidden = !!puzzle || !!fallback;
      get('#cubeFallback').hidden = !!puzzle || !fallback;
      button('cubeView').hidden = !puzzle && !!fallback;
      if (puzzle) {
        twistyView ??= Twisty.createTwistyView(twistyCanvas, move => execute([move]));
        twistyView.lock(viewOnly);
        twistyView.show(puzzle, state);
        return;
      }
      if (!view && !fallback) {
        try {
          view = createView(canvas, move => execute([move]));
        } catch (err) {
          console.warn(err);
          canvas.hidden = button('cubeView').hidden = true;
          get('#cubeFallback').hidden = false;
          fallback = makeNet(get('#cubeFallback .cube-net'), n);
        }
      }
      view?.lock(viewOnly);
      view?.show(state);
      refreshTurns();
      fallback?.(state);
      for (const [el, face] of faceButtons) {
        const color = n % 2 ? state[face * n*n + (n*n-1)/2]! % 6 : face;
        el.style.setProperty('--face', colors[color]!);
      }
    }
    function phaseLabel(phase: string, c: ReturnType<typeof text>): string {
      const map: Record<string, string> = {
        directParity: c.phaseDirectParity, directCorners: c.phaseDirectCorners, directMidges: c.phaseDirectMidges,
        directWingParity: c.phaseDirectWingParity, directWings: c.phaseDirectWings, directCenters: c.phaseDirectCenters,
        orient: c.phaseOrient, centers: c.phaseCenters, ollParity: c.phaseOllParity, edges: c.phaseEdges,
        cross: c.phaseCross, f2lCorners: c.phaseCorners1, middleEdges: c.phaseMiddle, topCross: c.phaseTopCross,
        topCornersOrient: c.phaseTopOrient, topCornersPerm: c.phaseTopCorners, pllParity: c.phasePllParity,
        topEdgesPerm: c.phaseTopEdges, arrowCenters: c.phaseArrows,
      };
      return map[phase] ?? phase;
    }
    function formulaLabel(formula: string, c: ReturnType<typeof text>): string {
      const map: Record<string, string> = {
        xyz: c.algXyz, centerComm: c.algCenterComm, ollParityAlg: c.algOllParity, edgeComm: c.algEdgeComm,
        crossAlg: c.algCross, sexyMove: c.algSexy, midEdgeAlg: c.algMidEdge, topCrossAlg: c.algTopCross,
        suneAlg: c.algSune, tPermAlg: c.algTPerm, pllParityAlg: c.algPllParity, uPermAlg: c.algUPerm,
        centerTwistAlg: c.algCenterTwist,
      };
      return map[formula] ?? formula;
    }
    function status() {
      const c = text(), done = won(), busy = !!queue.length;
      const showing = solving || solution.length > 0;
      syncClock();
      refreshTurns();
      for (const el of types.querySelectorAll('button')) {
        el.setAttribute('aria-pressed', String(el.dataset.puzzle === (puzzle?.id ?? 'plain')));
      }
      order.hidden = button('cubeArrows').hidden = methodSelect.hidden = button('cubeBook').hidden = !!puzzle;
      input.placeholder = puzzle ? notation(puzzle).example : c.commandPlaceholder;
      order.value = String(n);
      methodSelect.value = method;
      button('cubeLock').setAttribute('aria-pressed', String(viewOnly));
      button('cubeArrows').setAttribute('aria-pressed', String(arrows));
      get('#cubeCount').textContent = String(history.length);
      get('#cubeHistory').textContent = describe(history.slice(puzzle === Twisty.SQ1 ? -5 : -10));
      get('#cubeMessage h2').textContent = done ? c.wonTitle : puzzle ? c[puzzle.id] : playing() ? c.playingTitle : c.idleTitle;
      get('#cubeMessage p').hidden = showing && !done;
      get('#cubeMessage p').textContent = done ?
        (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(history.length)).replace('{time}', clock(elapsedMs())) :
        puzzle ? notation(puzzle).help : arrows ? c.directionHelp : playing() ? c.playingDesc : c.idleDesc;
      get('#cubeMessage small').textContent = algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
        !atHome(initial) ? c.customDesc : '';
      get('#cubeScramble span').textContent = done ? c.again : c.scramble;
      button('cubeUndo').disabled = busy || solving || !history.length;
      button('cubeReset').disabled = !busy && !solving && !history.length && !showing;
      button('cubeCustom').disabled = busy || solving;
      button('cubeRun').disabled = busy || solving;
      get('#cubeSolveBar').hidden = showing;
      methodSelect.disabled = busy || solving;
      button('cubeSolve').disabled = busy || !playing();
      button('cubeBook').disabled = busy || solving;
      get('#cubeTurns').hidden = showing;
      get('#cubeForm').hidden = showing;
      for (const el of get('#cubeTurns').querySelectorAll('button')) {
        el.disabled = undoing || (!!puzzle && busy) || (el.textContent === '/' && !Twisty.sq1CanSlash(state));
      }
      get('#cubeCut').hidden = puzzle !== Twisty.SQ1 || showing || Twisty.sq1CanSlash(state);
      get('#cubeCut').textContent = c.blocked;
      get('#cubeSolution').hidden = !showing;
      if (!showing) return;
      get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
        c.solutionTitle.replace('{n}', String(solution.length)) + ' · ' + (step + 1) + '/' + solution.length;
      const stageBox = get('#cubeStage');
      const activeIdx = !solving && stages.length ? stages.findIndex(s => step < s.start + s.count) : -1;
      const activeStage = !solving && stages.length ? stages[activeIdx >= 0 ? activeIdx : stages.length - 1] : undefined;
      stageBox.hidden = !activeStage;
      if (activeStage) {
        const pos = (activeIdx >= 0 ? activeIdx : stages.length - 1) + 1;
        stageBox.querySelector('strong')!.textContent = c.stageProgress
          .replace('{i}', String(pos)).replace('{total}', String(stages.length))
          .replace('{phase}', phaseLabel(activeStage.phase, c));
        stageBox.querySelector('span')!.textContent = method === 'formula' ?
          activeStage.formula : formulaLabel(activeStage.formula, c);
      }
      const steps = get('#cubeSteps');
      steps.replaceChildren();
      if (solving && !worker && (puzzle || method === 'fast')) steps.textContent = c.initSolver;
      const windowSize = puzzle === Twisty.SQ1 ? 16 : 36;
      const first = Math.min(Math.max(0, solution.length - windowSize), Math.max(0, step - 6));
      if (first > 0) steps.append('…');
      solution.slice(first, first + windowSize).forEach((move, offset) => {
        const i = first + offset;
        const token = document.createElement('span');
        token.textContent = describe([move]);
        const inStage = activeStage && i >= activeStage.start && i < activeStage.start + activeStage.count;
        token.className = i < step ? 'past' : i === step ? 'next' : inStage ? 'stage' : '';
        steps.append(token);
      });
      if (solution.length > first + windowSize) steps.append('…');
      button('cubeFinish').disabled = step >= solution.length;
      button('cubeStep').disabled = busy || step >= solution.length;
      button('cubePlay').disabled = step >= solution.length;
      button('cubePlay').textContent = autoplay ? c.pause : c.play;
    }
    function clearSolution() {
      request++;
      solving = autoplay = false;
      solution = [];
      stages = [];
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
      if (puzzle) {
        const moves = puzzle.scramble();
        start(puzzle.applyMoves(puzzle.solved(), moves), puzzle.format(moves));
        return;
      }
      const moves = scrambleFor(n);
      start(applyMoves(solved(n, arrows), moves), format(moves));
    }

    // Commit one move only when its animation completes. Reset, exit and
    // cancelling a solution can always snap back to the last committed state.
    function advance() {
      const move = queue[0]!;
      const duration = currentView() ? speeds[speed]! * (move.turns === 2 ? 1.35 : 1) : 0;
      const startTime = performance.now();
      function renderTurn(now: number) {
        if (now - startTime < duration) {
          const progress = Math.max(0, (now - startTime) / duration);
          if ('token' in move) twistyView!.animate(move, progress);
          else view!.animate(move, progress);
          frame = requestAnimationFrame(renderTurn);
          return;
        }
        do {
          const next = queue.shift()!;
          state = turn(state, next);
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
    function execute(moves: Turn[], undo = false) {
      if (!moves.length || solving || undoing || (queue.length && (solution.length || puzzle))) return;
      clearSolution();
      if (puzzle && !Twisty.tryMoves(puzzle, state, moves as Twisty.Move[])) {
        error.textContent = text().blocked;
        return;
      }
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
    function offer(moves: Turn[], stageList: StageInfo[] = []) {
      solving = false;
      assisted = true;
      solution = moves;
      stages = stageList;
      persist();
      status();
    }
    async function solve() {
      if (!playing() || solving || queue.length) return;
      clearSolution();
      // A verified reverse path is often much shorter than thousands of
      // piece cycles in Fast mode. Both guided methods solve from the current state.
      if (!puzzle && method === 'fast' && (n !== 3 || arrows)) {
        const startMoves = parse(algorithm, n);
        if (startMoves.ok && (algorithm || isSolved(initial))) {
          const back = Rubik.simplify(invert([...startMoves.moves, ...history as Move[]]));
          if (back.length && back.length <= Math.max(12, n * n * 8) && isSolved(applyMoves(state, back))) {
            offer(back);
            return;
          }
        }
      }
      const id = request;
      solving = true;
      status();
      try {
        if (!worker) {
          await Promise.all([loadScript('dist/vendor/cube-solver.js'), loadScript('dist/games/cube-worker.js')]);
          if (id !== request) return;
          const url = URL.createObjectURL(new Blob(['(', cubeSolverWorker.toString(), ').call(self);(', cubeWorkerMain.toString(), ')();'],
            { type: 'text/javascript' }));
          try { worker = new Worker(url); }
          finally { URL.revokeObjectURL(url); }
          worker.onerror = e => failure(e.message || text().solve);
          worker.onmessage = ({ data }) => {
            if (data.id !== request) return;
            if (puzzle) {
              const parsed = data.ok && typeof data.solution === 'string' ? puzzle.parse(data.solution, 100000) : null;
              const end = parsed?.ok && Twisty.tryMoves(puzzle, state, parsed.moves);
              if (!parsed?.ok || !end || !puzzle.isSolved(end)) failure(data.error || text().solve);
              else offer(parsed.moves);
              return;
            }
            const result = data.ok && typeof data.solution === 'string' ? parse(data.solution, n, 100000) : null;
            if (!result?.ok || !isSolved(applyMoves(state, result.moves))) {
              failure(data.error || text().solve);
              return;
            }
            const stageList = Array.isArray(data.stages) ? data.stages as StageInfo[] : [];
            offer(result.moves, stageList);
          };
        }
        worker.postMessage({ id, state, method, puzzle: puzzle?.id });
      } catch (err) {
        if (id === request) failure(String(err));
      }
    }

    let turnsFor = '';
    function refreshTurns() {
      const mode = puzzle?.id ?? 'plain';
      if (mode === turnsFor) return;
      turnsFor = mode;
      const pad = get('#cubeTurns');
      pad.replaceChildren();
      faceButtons.clear();
      pad.dataset.puzzle = mode;
      const add = (move: Turn) => {
        const el = document.createElement('button');
        el.textContent = describe([move]);
        el.onclick = () => execute([move]);
        pad.append(el);
        return el;
      };
      if (puzzle) {
        for (const token of puzzle.quickMoves) {
          const parsed = puzzle.parse(token);
          if (parsed.ok) add(parsed.moves[0]!);
        }
      } else {
        for (const turns of [1, 3, 2] as const) {
          for (const base of 'RLUDFB') {
            const el = add({ base, turns });
            if (turns === 1) faceButtons.set(el, FACES.indexOf(base));
          }
        }
      }
    }
    get('#cubeForm').onsubmit = e => {
      e.preventDefault();
      if (queue.length || solving) return;
      const parsed = puzzle ? puzzle.parse(input.value) : parse(input.value, n);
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
    button('cubeView').onclick = () => currentView()?.reset();
    button('cubeScramble').onclick = scramble;
    button('cubeReset').onclick = () => start(initial, algorithm);
    button('cubeUndo').onclick = () => {
      const last = history.at(-1);
      if (last) execute('token' in last ? puzzle!.invert([last]) : invert([last]), true);
    };
    button('cubeCustom').onclick = () => {
      if (!puzzle) { setup(state, start); return; }
      const p = puzzle, c = text(), { example, help } = notation(p);
      modal(c.setupTitle + ' · ' + c[p.id]);
      content.innerHTML = `
        <div class="cube-editor">
          <p>${help}</p>
          <textarea id="cubeAlg" rows="4" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${example}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
          <div class="cube-error" role="alert" id="cubeSetupError"></div>
          <button id="cubeApply" class="primary">${c.apply}</button>
        </div>`;
      const alg = get<HTMLTextAreaElement>('#cubeAlg'), msg = get('#cubeSetupError');
      alg.oninput = () => { msg.textContent = ''; };
      button('cubeRandom').onclick = () => { alg.value = p.format(p.scramble()); msg.textContent = ''; };
      button('cubeApply').onclick = () => {
        const parsed = p.parse(alg.value);
        if (!parsed.ok) { msg.textContent = parseError(parsed); return; }
        const base = Twisty.tryMoves(p, p.solved(), parsed.moves);
        if (!base) { msg.textContent = c.blocked; return; }
        closeModal();
        start(base, p.format(parsed.moves));
      };
    };
    button('cubeSolve').onclick = () => { void solve(); };
    button('cubeClose').onclick = () => { stop(); status(); };
    button('cubeStep').onclick = nextStep;
    button('cubeFinish').onclick = () => {
      cancelAnimationFrame(frame);
      queue = [];
      autoplay = false;
      const rest = solution.slice(step);
      state = rest.reduce<State>(turn, state);
      history.push(...rest);
      step = solution.length;
      draw();
      status();
      persist();
      tone(880);
    };
    button('cubePlay').onclick = () => {
      autoplay = !autoplay;
      if (autoplay && !queue.length) nextStep();
      else status();
    };
    function showFormulas() {
      const c = text();
      const evenK = n >= 4 && n % 2 === 0 ? n / 2 : 2;
      const pllH = Array.from({ length: evenK - 1 }, (_, i) => (i + 2) + 'R2').join(' ');
      const pllW = (evenK === 2 ? '' : String(evenK)) + 'Uw2';
      const pllAlg = `${pllH} U2 ${pllH} ${pllW} ${pllH} ${pllW} U2`;
      const groups = [
        {
          heading: c.formulasUniversal,
          items: [
            { name: c.algSexy, alg: "R U R' U'", desc: c.descSexy, min: 2 },
            { name: c.algMidEdge, alg: "U R U' R' U' F' U F", desc: c.descMidEdge, min: 2 },
            { name: c.algTopCross, alg: "F R U R' U' F'", desc: c.descTopCross, min: 2 },
            { name: c.algSune, alg: "R U R' U R U2 R'", desc: c.descSune, min: 2 },
            { name: c.algTPerm, alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: c.descTPerm, min: 2 },
            { name: c.algAPerm, alg: Rubik.A_PERM, desc: c.descAPerm, min: 2 },
            { name: c.algUPerm, alg: Rubik.U_PERM, desc: c.descUPerm, min: 3 },
          ],
        },
        {
          heading: c.formulasReduction,
          items: [
            { name: c.algCenterComm, alg: "2R U 2L' U' 2R' U 2L U'", desc: c.descCenterComm, min: 4 },
            { name: c.algEdgeComm, alg: "2R U R U' 2R' U R' U'", desc: c.descEdgeComm, min: 4 },
            { name: c.algSliceFlip, alg: "Uw R U R' F R' F' R Uw'", desc: c.descSliceFlip, min: 4 },
            { name: c.algOllParity, alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: c.descOllParity, min: 4 },
            { name: c.algPllParity, alg: pllAlg, desc: c.descPllParity, min: 4 },
            { name: c.algCenterTwist, alg: "(R L U2 R' L' U)2", desc: c.descCenterTwist, min: 2 },
          ],
        },
      ];
      modal(c.formulasTitle + ' · ' + n + '×' + n);
      const wrap = document.createElement('div');
      wrap.className = 'cube-formulas';
      for (const group of groups) {
        const h3 = document.createElement('h3');
        h3.textContent = group.heading;
        wrap.append(h3);
        for (const item of group.items) {
          const card = document.createElement('div');
          card.className = 'cube-formula-card';
          const head = document.createElement('div');
          head.className = 'cube-formula-head';
          const title = document.createElement('strong');
          title.textContent = item.name;
          const actions = document.createElement('div');
          actions.className = 'cube-formula-actions';
          const ok = n >= item.min && parse(item.alg, n).ok;
          const fillBtn = document.createElement('button');
          fillBtn.textContent = c.formulaFill;
          fillBtn.disabled = !ok;
          fillBtn.onclick = () => {
            input.value = item.alg;
            error.textContent = '';
            closeModal();
            input.focus();
          };
          const runBtn = document.createElement('button');
          runBtn.className = 'primary';
          runBtn.textContent = c.formulaRun;
          runBtn.disabled = !ok || queue.length > 0 || solving;
          runBtn.onclick = () => {
            const parsed = parse(item.alg, n);
            if (!parsed.ok) return;
            closeModal();
            execute(parsed.moves);
          };
          actions.append(fillBtn, runBtn);
          head.append(title, actions);
          const code = document.createElement('code');
          code.textContent = item.alg;
          const desc = document.createElement('p');
          desc.textContent = item.desc;
          card.append(head, code, desc);
          wrap.append(card);
        }
      }
      content.replaceChildren(wrap);
    }
    button('cubeBook').onclick = showFormulas;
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
      label('cubeOrder', c.order);
      get('#cubeLock span').textContent = c.viewOnly;
      button('cubeLock').title = c.viewOnlyHelp;
      get('#cubeArrows span').textContent = c.arrows;
      label('cubeMethod', c.solveMethod);
      methodSelect.options[0]!.textContent = c.methodReduction;
      methodSelect.options[1]!.textContent = c.methodFormula;
      methodSelect.options[2]!.textContent = c.methodFast;
      get('#cubeBook span').textContent = c.formulasBtn;
      get('#cubeFinish').textContent = c.finish;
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
      types.setAttribute('aria-label', c.title);
      for (const el of types.querySelectorAll('button')) {
        el.querySelector('span')!.textContent = c[el.dataset.puzzle as keyof typeof puzzleIcons];
      }
      twistyCanvas.setAttribute('aria-label', c.helpControls);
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
        const next = puzzleFor(options.mode) ??
          (!options.mode && !options.size && !options.state ? puzzle : undefined);
        if (next) {
          if (options.state) { error.textContent = text().invalidString; return; }
          if (options.start) {
            const parsed = next.parse(options.start);
            if (!parsed.ok) { error.textContent = parseError(parsed); return; }
            const base = Twisty.tryMoves(next, next.solved(), parsed.moves);
            if (!base) { error.textContent = text().blocked; return; }
            changeMode(n, arrows, next);
            start(base, next.format(parsed.moves));
          } else {
            changeMode(n, arrows, next);
            if (options.fresh) scramble();
          }
          return;
        }
        const size = options.size ?? n;
        if (!Rubik.validOrder(size)) { error.textContent = text().badOrder; return; }
        const marked = options.mode === undefined ? arrows : options.mode === 'arrows';
        if (options.state) {
          const base = parseColorString(options.state, size, marked);
          if (!base || validate(base)) { error.textContent = text().invalidString; return; }
          changeMode(size, marked);
          start(base, '');
        } else if (options.start) {
          const parsed = parse(options.start, size);
          if (!parsed.ok) { error.textContent = parseError(parsed); return; }
          changeMode(size, marked);
          start(applyMoves(solved(n, arrows), parsed.moves), format(parsed.moves));
        } else {
          changeMode(size, marked);
          if (options.fresh) scramble();
        }
      },
      help() {
        const c = text();
        if (puzzle) {
          modal(c[puzzle.id]);
          const { help, example } = notation(puzzle);
          [help, example, c.helpControls, c.twistySolve].forEach(paragraph);
          return;
        }
        modal(c.title);
        [c.helpRules, c.helpControls, c.helpNotation, c.layersHelp, c.directionHelp, c.helpSolver].forEach(paragraph);
      },
    };
  }
}
registerBundle('cube', () => [Rubik.game()]);
