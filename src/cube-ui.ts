declare function cubeWorkerMain(): void;

namespace Rubik {
  const speeds = [490, 240, 115, 0];
  const undoLimit = 1000;

  function clock(ms: number) {
    const seconds = Math.floor(ms / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  type Turn = Move | Twisty.Move;
  function notation(puzzle: Twisty.PuzzleAdapter) {
    const c = Rubik.text();
    const id = puzzle.id;
    if (id === 'mastermorphix' || id.startsWith('morph')) return { help: c.morphHelp, example: id === 'morph4' || id === 'morph5' ? "R U r' u F2" : "R U R' U' M2" };
    if (id === 'pyraminx' || id.startsWith('pyra')) return { help: c.pyraHelp, example: id === 'pyra2' ? "U L' R B" : "R U L' B u r'" };
    if (id === 'skewb') return { help: c.skewbHelp, example: "R U R' B L'" };
    if (id.startsWith('sq0_')) return { help: c.sq0Help, example: id === 'sq0_2' || id === 'sq0_3' ? '(1,0) / (0,1) / (-1,2)' : '(1,0) [1,0] / (-1,0)' };
    if (id.startsWith('ssq_')) return { help: c.ssqHelp, example: id === 'ssq_2' || id === 'ssq_3' ? '(1,0) / <1,1> /' : '(1,0) [1,0] / <1,1> /' };
    if (id.startsWith('sq2_')) return { help: c.sq2TypeHelp, example: id === 'sq2_2' || id === 'sq2_3' ? '(1,0) / (3,0) / (-1,0)' : '(1,0) [1,0] / (-1,0)' };
    if (id === 'sq1' || id.startsWith('sq1_') || id === 'sq2' || id === 'sq4') {
      if (id === 'sq2' || id === 'sq1_2') return { help: c.sq2Help, example: '(1,0) / (-1,-1) / (0,1)' };
      if (id === 'sq4' || id === 'sq1_4' || id === 'sq1_5' || id === 'sq1_6') return { help: c.sq4Help, example: '(1,0) [1,0] / (-1,0) [-1,0]' };
      return { help: c.sqHelp, example: '(1,0) / (3,0) / (-1,0)' };
    }
    if (id === 'mirror') return { help: c.mirrorHelp, example: "R U R' U' F2" };
    if (id === 'megaminx') return { help: c.megaHelp, example: "U R F' L2 E'" };
    return { help: c.gearHelp, example: "R U F R' U'" };
  }
  const isSq0Puzzle = (p?: Twisty.PuzzleAdapter) => !!p && p.id.startsWith('sq0_');
  const isSuperSqPuzzle = (p?: Twisty.PuzzleAdapter) => !!p && p.id.startsWith('ssq_');
  const isSq2Puzzle = (p?: Twisty.PuzzleAdapter) => !!p && p.id.startsWith('sq2_');
  const isSq1Puzzle = (p?: Twisty.PuzzleAdapter) => !!p && (p.id === 'sq1' || p.id.startsWith('sq1_') || p.id === 'sq2' || p.id === 'sq4');
  const isSqPuzzle = (p?: Twisty.PuzzleAdapter) => isSq0Puzzle(p) || isSq1Puzzle(p) || isSq2Puzzle(p) || isSuperSqPuzzle(p);
  const isPyraPuzzle = (p?: Twisty.PuzzleAdapter) => !!p && (p.id === 'pyraminx' || p.id.startsWith('pyra'));
  const isMorphPuzzle = (p?: Twisty.PuzzleAdapter) => !!p && (p.id === 'mastermorphix' || p.id.startsWith('morph'));
  const entryIdOf = (p?: Twisty.PuzzleAdapter): CubeId =>
    !p ? 'cube' : isSq0Puzzle(p) ? 'sq0' : isSuperSqPuzzle(p) ? 'ssq' : isSq2Puzzle(p) ? 'sq2' : isSq1Puzzle(p) ? 'sq1' : isPyraPuzzle(p) ? 'pyraminx' : isMorphPuzzle(p) ? 'mastermorphix' : p.id as CubeId;
  const pyraOrderOf = (p: Twisty.PuzzleAdapter): 2 | 3 | 4 | 5 =>
    p.id === 'pyra2' ? 2 : p.id === 'pyra4' ? 4 : p.id === 'pyra5' ? 5 : 3;

  export function games(): readonly Game[] {
    // The lazy build transpiles each namespace file independently.
    const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves,
      applyMove, scrambleFor, invert, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
    const host = get('#cube');
    host.innerHTML = `
      <section class="panel cube-stage">
        <canvas id="twistyCanvas" role="img" hidden></canvas>
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg><use href="#cubeViewIcon"/></svg></button>
        <div class="cube-modes">
          <select id="cubeOrder"></select>
          <button id="cubeLock"><svg><use href="#cubeLockIcon"/></svg><span></span></button>
          <button id="cubeArrows"><svg><use href="#cubeArrowsIcon"/></svg><span></span></button>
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
          <div class="cube-commands">
            <div id="cubeShortcuts" class="cube-shortcuts"><span></span><div id="cubeQuick"></div></div>
            <div id="cubeSolution" hidden>
              <div class="row">
                <b></b>
                <button id="cubeFillSolution"></button>
                <button id="cubeClose"><svg><use href="#cross"/></svg></button>
              </div>
              <div id="cubeStage" hidden><strong></strong><span></span></div>
              <small id="cubeReason"></small>
              <div id="cubeSteps"></div>
              <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button><button id="cubeFinish"></button></div>
            </div>
            <small id="cubeChunk" hidden></small>
            <form id="cubeForm" class="cube-row">
              <textarea id="cubeCommand" rows="1" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000"></textarea>
              <button id="cubeRun"></button>
            </form>
            <div class="cube-error" role="alert" id="cubeError"></div>
          </div>
          <div class="cube-row" id="cubeSolveBar">
            <select id="cubeMethod"></select>
            <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
            <button id="cubeBook"><svg><use href="#cubeBookIcon"/></svg><span></span></button>
          </div>
        </section>
      </div>`;

    const order = get<HTMLSelectElement>('#cubeOrder');
    const methodSelect = get<HTMLSelectElement>('#cubeMethod');
    let { n, arrows } = cubeOrder();
    if (!Rubik.validOrder(n)) n = 3;
    // Keep selections in memory when browser storage is unavailable.
    const selectedVariants = new Map<CubeId, Twisty.PuzzleId>();
    let initialized = false;
    let puzzle: Twisty.PuzzleAdapter | undefined;
    let viewOnly = read('cube.lock') === true;
    let preferred = read('cube.solveMethod');
    let method: SolveMethod = 'layer';
    function refreshOrderSelect() {
      const c = text();
      if (!puzzle) {
        order.replaceChildren(...Array.from({ length: Rubik.MAX_ORDER - 1 }, (_, i) => new Option((i + 2) + ' × ' + (i + 2), String(i + 2))));
        order.value = String(n);
        return;
      }
      const id = entryIdOf(puzzle);
      if (!hasCubeVariants(id)) return;
      const ids: readonly Twisty.PuzzleId[] = cubeVariants[id].ids;
      const label = isSqPuzzle(puzzle) ? c.sqLayerOpt : c.orderOpt;
      order.replaceChildren(...ids.map((_, i) => new Option(label.replace('{n}', String(i + 2)), String(i + 2))));
      order.selectedIndex = ids.indexOf(puzzle.id);
    }
    function availableMethods(): readonly SolveMethod[] {
      if (!puzzle) return Rubik.solveMethods(n);
      if (puzzle.id === 'mirror') return ['layer', 'fast'];
      if (isSqPuzzle(puzzle)) {
        const formula = puzzle.id === 'sq0_2' || puzzle.id === 'sq0_3' ||
          isSq1Puzzle(puzzle) || isSuperSqPuzzle(puzzle);
        return formula ? ['layer', 'fast'] : ['fast'];
      }
      return [];
    }
    function refreshMethods() {
      const c = text();
      const names = {
        layer: isSqPuzzle(puzzle) ? c.methodSqFormula : c.methodLayer,
        reduction: c.methodReduction,
        fast: c.methodFast,
      };
      const available = availableMethods();
      if (!available.length) {
        method = 'fast';
        methodSelect.replaceChildren();
        return;
      }
      method = available.find(id => id === preferred) ?? (available.includes('layer') ? 'layer' : available[0]!);
      methodSelect.replaceChildren(...available.map(id => new Option(names[id], id)));
      methodSelect.value = method;
    }
    type StageInfo = NxSolver.StageInfo;
    let initial: State = solved(), state = initial, algorithm = '';
    let history: Turn[] = [], moveCount = 0, earlierTurn = false;
    let assisted = false, active = false, protectedSlot = false;
    let elapsed = 0, since: number | undefined;
    let frame = 0, timer = 0;
    let view: ReturnType<typeof createView> | undefined;
    let fallback: ReturnType<typeof makeNet> | undefined;
    const preference = read('cube.speed');
    let speed = typeof preference === 'number' && speeds[preference] !== undefined ? preference :
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : 1;
    const input = get<HTMLTextAreaElement>('#cubeCommand');
    const faceButtons = new Map<HTMLButtonElement, number>();
    const error = get('#cubeError');
    const canvas = get<HTMLCanvasElement>('#cubeCanvas');
    const twistyCanvas = get<HTMLCanvasElement>('#twistyCanvas');
    let twistyView: ReturnType<typeof Twisty.createTwistyView> | undefined;
    let solution: Turn[] = [], stages: StageInfo[] = [], step = 0, autoplay = false;
    // Exclusive end of the editable selection and of the submitted batch.
    let filledUntil = 0, playUntil = 0;
    let verifiedEnd: State | undefined;
    let reverseSolution = false;
    let worker: Worker | undefined, request = 0, solving = false;
    let queue: Turn[] = [], undoing = false;
    const atHome = (s: State) => puzzle ? puzzle.isSolved(s) : isSolved(s);
    const playing = () => !atHome(state);
    const isTurn = (m: Turn) => 'token' in m ? !'xyz'.includes(m.token[0]!) : moveAxis(m, n).layers.length < n;
    const won = () => !playing() && (earlierTurn || history.some(isTurn));
    function record(moves: readonly Turn[]) {
      moveCount += moves.length;
      // Direct completion can add tens of thousands of turns in one call.
      if (moves.length === 1) history.push(moves[0]!);
      else history = history.concat(moves);
      if (history.length > undoLimit) {
        const discarded = history.splice(0, history.length - undoLimit);
        earlierTurn ||= discarded.some(isTurn);
      }
    }
    const describe = (moves: readonly Turn[]) =>
      puzzle ? puzzle.format(moves as Twisty.Move[]) : format(moves as Move[]);
    const parseCommand = (alg: string) => puzzle ? puzzle.parse(alg) : parse(alg, n);
    const canRun = (moves: Turn[]) => !puzzle || !!Twisty.tryMoves(puzzle, state, moves as Twisty.Move[]);
    const turn = (s: State, move: Turn) => 'token' in move ? puzzle!.applyMove(s, move) : applyMove(s, move);
    const currentView = () => puzzle ? twistyView : view;
    const elapsedMs = () => elapsed + (since === undefined ? 0 : performance.now() - since);
    function tick() { displayTime(get('#cubeTime'), clock(elapsedMs())); }
    function syncClock() {
      if (active && !host.inert && !dialog.open && !document.hidden && (playing() || queue.length)) {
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
    dialog.addEventListener('toggle', () => { if (active) syncClock(); });
    function slot() { return cubeSlot(puzzle?.id ?? 'cube', { n, arrows }); }
    const encode = (s: State) => puzzle ? puzzle.serialize(s) : toColorString(s);
    function decode(raw: string) {
      if (puzzle) {
        const s = puzzle.deserialize(raw);
        return s && puzzle.serialize(s) === raw ? s : null;
      }
      const s = parseColorString(raw, n, arrows);
      return s && !validate(s) ? s : null;
    }
    let savedInitial: State | undefined, encodedInitial = '';
    function persist() {
      if (protectedSlot) return;
      // A full arrow position can have 1,734 stickers. The starting state
      // is immutable for the whole game, including undo and playback.
      if (initial !== savedInitial) {
        encodedInitial = encode(initial);
        savedInitial = initial;
      }
      save(slot(), { initial: encodedInitial, current: encode(state), algorithm, moveCount, earlierTurn,
        history: describe(history), elapsed: elapsedMs(), assisted, resumable: playing() });
    }
    function restore(data: unknown): boolean {
      if (!isObject(data) || typeof data.initial !== 'string' || typeof data.current !== 'string' ||
        typeof data.algorithm !== 'string' || typeof data.history !== 'string' || typeof data.earlierTurn !== 'boolean' ||
        typeof data.moveCount !== 'number' || !Number.isSafeInteger(data.moveCount)) return false;
      const setup = parseCommand(data.algorithm);
      const moves = puzzle ? puzzle.parse(data.history, undoLimit) : parse(data.history, n, undoLimit);
      if (!setup.ok || !moves.ok || data.moveCount < moves.moves.length) return false;
      const base = puzzle && data.algorithm
        ? Twisty.tryMoves(puzzle, puzzle.solved(), setup.moves as Twisty.Move[])
        : decode(data.initial);
      const current = decode(data.current);
      if (!base || encode(base) !== data.initial || !current) return false;
      // An illegal slash must not be accepted into the undo stack.
      const before = puzzle
        ? Twisty.tryMoves(puzzle, current, puzzle.invert(moves.moves as Twisty.Move[]))
        : applyMoves(current, invert(moves.moves as Move[]));
      if (!before || (data.moveCount === moves.moves.length && (data.earlierTurn || encode(before) !== data.initial))) return false;
      initial = base;
      state = current;
      history = moves.moves;
      moveCount = data.moveCount;
      earlierTurn = data.earlierTurn;
      algorithm = data.algorithm;
      assisted = data.assisted === true;
      elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
      return true;
    }
    function changeMode(size: number, marked: boolean, next?: Twisty.PuzzleAdapter) {
      if (initialized && size === n && marked === arrows && puzzle === next) return;
      if (active) persist();
      initialized = true;
      if (size !== n || marked !== arrows) save('cube.order', { n: size, arrows: marked });
      n = size;
      arrows = marked;
      puzzle = next;
      refreshOrderSelect();
      refreshMethods();
      refreshFormulas();
      since = undefined;
      input.value = '';
      if (fallback && !puzzle) fallback = makeNet(get('#cubeFallback .cube-net'), n);
      const data = read(slot(), false);
      protectedSlot = false;
      if (!restore(data)) {
        start(puzzle ? puzzle.solved() : solved(n, arrows), '', data != null);
      } else {
        stop();
        status();
      }
    }
    order.onchange = () => {
      if (!puzzle) { changeMode(Number(order.value), arrows); return; }
      const id = entryIdOf(puzzle);
      if (!hasCubeVariants(id)) return;
      const { key, ids } = cubeVariants[id];
      const size = Number(order.value);
      const next = ids[size - 2];
      if (!next) return;
      selectedVariants.set(id, next);
      save(key, size);
      changeMode(n, arrows, Twisty.getPuzzle(next));
    };
    methodSelect.onchange = () => {
      const selected = availableMethods().find(id => id === methodSelect.value);
      if (!selected) return;
      preferred = method = selected;
      save('cube.solveMethod', method);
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
        sqShape: c.phaseSqShape, sqCorners: c.phaseSqCorners, sqEdges: c.phaseSqEdges,
        sq4Outer: c.phaseSq4Outer, sq4Inner: c.phaseSq4Inner,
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
    function solutionReason(c: ReturnType<typeof text>): string {
      const move = solution[step];
      if (!move || !verifiedEnd) return '';
      const token = describe([move]);
      if (step === solution.length - 1) return c.whyLast.replace('{move}', token);
      if (reverseSolution) {
        const undo = puzzle ? puzzle.invert([move as Twisty.Move]) : invert([move as Move]);
        return c.whyReverse.replace('{move}', token).replace('{undo}', describe(undo));
      }
      // Compare with this verified end, not a fixed orientation or a shortest-distance estimate.
      const target = verifiedEnd;
      const difference = (s: State) => s.reduce((sum, v, i) => sum + Number(v !== target[i]), 0);
      return c.whySequence.replace('{move}', token).replace('{a}', String(difference(state)))
        .replace('{b}', String(difference(turn(state, move))));
    }
    function updateHistory() {
      get('#cubeCount').textContent = String(moveCount);
      get('#cubeHistory').textContent = describe(history.slice(isSqPuzzle(puzzle) ? -5 : -10));
    }
    function status() {
      const c = text(), done = won(), busy = !!queue.length;
      const showing = solving || solution.length > 0;
      const isSq = isSqPuzzle(puzzle);
      const hasMethods = availableMethods().length > 0;
      const hasBook = formulas.length > 0;
      syncClock();
      refreshTurns();
      order.hidden = !!puzzle && !hasCubeVariants(entryIdOf(puzzle));
      button('cubeArrows').hidden = !!puzzle;
      methodSelect.hidden = !hasMethods;
      button('cubeBook').hidden = !hasBook;
      get('#cubeShortcuts').hidden = showing || !hasBook;
      input.placeholder = puzzle ? notation(puzzle).example : c.commandPlaceholder;
      button('cubeLock').setAttribute('aria-pressed', String(viewOnly));
      button('cubeArrows').setAttribute('aria-pressed', String(arrows));
      updateHistory();
      if (active) roundControls(host, {
        level: order.hidden ? '' : order.selectedOptions[0]?.text ?? n + '×' + n, time: clock(elapsedMs()),
        finished: done || busy || solving, sync: syncClock,
        newGame: chooseScramble,
        restart: () => start(initial, algorithm, protectedSlot),
        details: () => {
          modal(document.title + ' · ' + t.boardInfo);
          if (!order.hidden) paragraph(c.order + ' · ' + order.selectedOptions[0]?.text);
          paragraph(c.moves + ' · ' + moveCount + '　' + t.time + ' · ' + clock(elapsedMs()));
          if (algorithm) paragraph(c.scrambleDesc.replace('{alg}', algorithm));
          action(t.newGame, chooseScramble);
        },
      });
      get('#cubeMessage h2').textContent = done ? c.wonTitle :
        !puzzle && playing() ? c.playingTitle : cubeTitles[entryIdOf(puzzle)][activeLocale()];
      get('#cubeMessage p').hidden = showing && !done;
      get('#cubeMessage p').textContent = done ?
        (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(moveCount)).replace('{time}', clock(elapsedMs())) :
        puzzle ? notation(puzzle).help : arrows ? c.directionHelp : playing() ? c.playingDesc : c.idleDesc;
      get('#cubeMessage small').textContent = protectedSlot ? c.restoreFailed : algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
        !atHome(initial) ? c.customDesc : '';
      get('#cubeScramble span').textContent = done ? c.again : c.scramble;
      button('cubeUndo').disabled = busy || solving || !history.length;
      button('cubeReset').disabled = !busy && !solving && !moveCount && !showing;
      button('cubeCustom').disabled = busy || solving;
      button('cubeRun').disabled = busy || solving;
      get('#cubeSolveBar').hidden = showing;
      methodSelect.disabled = busy || solving;
      button('cubeSolve').disabled = busy || !playing();
      button('cubeBook').disabled = busy || solving;
      get('#cubeTurns').hidden = showing;
      get('#cubeForm').hidden = showing && !filledUntil;
      if (!filledUntil) get('#cubeChunk').hidden = true;
      const slashAllowed = !isSq || puzzle!.canApply(state, Twisty.SQ1_SLASH_MOVE);
      for (const el of get('#cubeTurns').querySelectorAll('button')) {
        el.disabled = undoing || (!!puzzle && busy) || (el.textContent === '/' && !slashAllowed);
      }
      get('#cubeCut').hidden = !isSq || showing || slashAllowed;
      get('#cubeCut').textContent = c.blocked;
      get('#cubeSolution').hidden = !showing;
      if (!showing) return;
      get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
        c.solutionTitle.replace('{n}', String(solution.length)) + ' · ' + (step + 1) + '/' + solution.length;
      const stageBox = get('#cubeStage');
      get('#cubeReason').textContent = solutionReason(c);
      const activeIdx = stages.findIndex(s => step < s.start + s.count);
      const activeStage = stages[activeIdx];
      stageBox.hidden = !activeStage;
      if (activeStage) {
        const layer = activeStage.layer ? c.layerProgress
          .replace('{i}', String(activeStage.layer)).replace('{n}', String(n)) + ' · ' : '';
        const phase = activeStage.formula === 'sqMidAlg' ? c.algSqMid : phaseLabel(activeStage.phase, c);
        stageBox.querySelector('strong')!.textContent = c.stageProgress
          .replace('{i}', String(activeIdx + 1)).replace('{total}', String(stages.length))
          .replace('{phase}', layer + phase);
        const remaining = c.stageRemaining.replace('{n}', String(activeStage.start + activeStage.count - step));
        stageBox.querySelector('span')!.textContent = isSq ? remaining :
          formulaLabel(activeStage.formula, c) + ' · ' + remaining;
      }
      const fill = button('cubeFillSolution');
      fill.hidden = step >= solution.length;
      fill.disabled = busy || autoplay || fill.hidden;
      fill.textContent = activeStage ? c.fillStage : c.fillSolution;
      fill.onclick = () => fillSolution(activeStage ? activeStage.start + activeStage.count : solution.length);
      const steps = get('#cubeSteps');
      steps.replaceChildren();
      if (solving && !worker && (puzzle || method === 'fast')) steps.textContent = c.initSolver;
      const windowSize = isSq ? 16 : 36;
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
      button('cubeStep').disabled = busy || autoplay || step >= solution.length;
      button('cubePlay').disabled = step >= solution.length;
      button('cubePlay').textContent = autoplay ? c.pause : c.play;
    }
    function clearSolution() {
      request++;
      solving = autoplay = false;
      playUntil = filledUntil = 0;
      solution = [];
      verifiedEnd = undefined;
      reverseSolution = false;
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
    function start(base: State, alg: string, protect = false) {
      protectedSlot = protect;
      initial = state = base;
      algorithm = alg;
      history = [];
      moveCount = 0;
      earlierTurn = false;
      assisted = false;
      input.value = '';
      elapsed = 0;
      since = undefined;
      stop();
      status();
      persist();
    }
    function chooseScramble() {
      modal(t.newGame);
      const select = document.createElement('select');
      if (!order.hidden) {
        select.setAttribute('aria-label', text().order);
        select.className = 'round-order';
        for (const option of order.options) select.add(new Option(option.text, option.value));
        select.value = order.value;
        content.append(select);
      }
      action(text().scramble, () => {
        closeModal();
        if (host.inert) pauseRound(host, false);
        if (!order.hidden && order.value !== select.value) {
          order.value = select.value;
          order.dispatchEvent(new Event('change'));
        }
        scramble();
      });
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
    function advance(startTime = performance.now()) {
      const move = queue[0]!;
      const duration = currentView() ? speeds[speed]! * (move.turns === 2 ? 1.35 : 1) : 0;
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
          if (undoing) {
            history.pop();
            moveCount--;
          } else record([next]);
          undoing = false;
          if (solution.length) step++;
        } while (!duration && queue.length);
        draw();
        if (queue.length) {
          // While a formula is running the controls stay locked. Rebuild
          // the complete status once at the end, including victory checks.
          updateHistory();
          persist();
          advance(now);
          return;
        }
        if (step >= (playUntil || solution.length)) {
          autoplay = false;
          playUntil = 0;
        }
        persist();
        if (autoplay && duration) {
          queue.push(solution[step]!);
          status();
          advance(now);
          return;
        }
        status();
        if (autoplay) frame = requestAnimationFrame(() => { if (autoplay) nextStep(); });
        else if (won()) { tone(660); tone(880, .12); }
        else if (duration) tone(320);
      }
      if (duration) frame = requestAnimationFrame(renderTurn);
      else renderTurn(startTime);
    }
    function execute(moves: Turn[], undo = false) {
      if (!moves.length || solving || undoing || (queue.length && (solution.length || puzzle))) return;
      if (!canRun(moves)) {
        error.textContent = text().blocked;
        return;
      }
      clearSolution();
      const running = queue.length > 0;
      undoing = undo;
      queue.push(...moves);
      if (!running) { status(); advance(); }
    }
    function clearFill() {
      if (filledUntil) input.value = '';
      filledUntil = 0;
      error.textContent = '';
    }
    function nextStep() {
      if (queue.length || step >= solution.length) return;
      clearFill();
      if (autoplay && playUntil && (!currentView() || !speeds[speed])) {
        queue.push(...solution.slice(step, playUntil));
      } else queue.push(solution[step]!);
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
    function offer(moves: Turn[], end: State, stageList: StageInfo[], reversed = false) {
      solving = false;
      assisted = true;
      verifiedEnd = end;
      reverseSolution = reversed;
      solution = moves;
      stages = stageList;
      persist();
      status();
    }
    async function loadSolver() {
      if (worker) return worker;
      await loadScript('dist/games/cube-worker.js');
      if (worker) return worker;
      const url = URL.createObjectURL(new Blob(['(', cubeWorkerMain.toString(), ')();'],
        { type: 'text/javascript' }));
      try { worker = new Worker(url); }
      finally { URL.revokeObjectURL(url); }
      worker.onerror = e => {
        if (solving) failure(e.message || text().solve);
        else { worker?.terminate(); worker = undefined; }
      };
      worker.onmessage = ({ data }) => {
        if (data.id !== request) return;
        const parsed = data.ok && typeof data.solution === 'string'
          ? (puzzle ? puzzle.parse(data.solution, 100000) : parse(data.solution, n, 100000)) : null;
        const end = parsed?.ok && (puzzle
          ? Twisty.tryMoves(puzzle, state, parsed.moves as Twisty.Move[])
          : applyMoves(state, parsed.moves as Move[]));
        if (!parsed?.ok || !end || !atHome(end)) {
          // A saved history can be stale. Discard the shortcut and ask
          // for a solution from the stickers alone, once.
          if (data.reversed) worker!.postMessage({ id: request, state, method, puzzle: puzzle?.id });
          else failure(data.error || text().solve);
          return;
        }
        const stageList = Array.isArray(data.stages) ? data.stages as StageInfo[] : [];
        offer(parsed.moves, end, stageList, data.reversed === true);
      };
      return worker;
    }
    // Hide WASM startup behind explicit interest in solving. A failed
    // speculative load is handled normally if the user later clicks.
    function warmSolver() {
      if (solving || !playing() || queue.length) return;
      void loadSolver().then(w => {
        if (solving || w !== worker || !playing()) return;
        const fast = method === 'fast';
        const warmup = fast && !puzzle && n === 3 && !arrows ? '333'
          : fast && puzzle?.id === 'sq1' ? 'sq1' : 'engine';
        w.postMessage({ warmup });
      }).catch(() => {});
    }
    button('cubeSolve').onpointerenter = warmSolver;
    button('cubeSolve').onfocus = warmSolver;
    async function solve() {
      if (!playing() || solving || queue.length) return;
      clearSolution();
      const id = request;
      solving = true;
      status();
      try {
        const solver = await loadSolver();
        if (id !== request) return;
        const useHistory = method === 'fast' && moveCount === history.length &&
          (puzzle || n !== 3 || arrows) && (algorithm || atHome(initial));
        solver.postMessage({ id, state, method, puzzle: puzzle?.id,
          history: useHistory ? algorithm + ' ' + describe(history) : '' });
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
    function fillCommand(alg: string) {
      error.textContent = '';
      input.value = alg;
      input.focus();
      input.select();
    }
    function fillSolution(end: number) {
      if (queue.length || autoplay || step >= end) return;
      // Stage labels can be examples. Use the verified moves, including setups
      // and inverses, and split long reductions only between complete moves.
      const tokens: string[] = [];
      let length = 0;
      for (let i = step; i < end && tokens.length < 1000; i++) {
        const token = describe([solution[i]!]);
        length += token.length + (tokens.length ? 1 : 0);
        if (length > input.maxLength) break;
        tokens.push(token);
      }
      filledUntil = step + tokens.length;
      const chunk = get('#cubeChunk');
      chunk.hidden = filledUntil === end;
      chunk.textContent = text().fillChunk.replace('{n}', String(tokens.length));
      get('#cubeForm').hidden = false;
      fillCommand(tokens.join(' '));
    }
    get('#cubeForm').onsubmit = e => {
      e.preventDefault();
      if (queue.length || solving) return;
      const parsed = parseCommand(input.value);
      if (!parsed.ok) {
        error.textContent = parseError(parsed);
        input.focus();
        input.setSelectionRange(parsed.index, parsed.index + parsed.token.length);
      } else if (filledUntil && describe(parsed.moves) === describe(solution.slice(step, filledUntil))) {
        playUntil = filledUntil;
        autoplay = true;
        nextStep();
      } else {
        error.textContent = '';
        execute(parsed.moves);
        input.select();
      }
    };
    input.oninput = () => { error.textContent = ''; get('#cubeChunk').hidden = true; };
    input.onkeydown = e => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      input.form!.requestSubmit();
    };
    button('cubeView').onclick = () => currentView()?.reset();
    button('cubeScramble').onclick = scramble;
    button('cubeReset').onclick = () => start(initial, algorithm, protectedSlot);
    button('cubeUndo').onclick = () => {
      const last = history.at(-1);
      if (last) execute('token' in last ? puzzle!.invert([last]) : invert([last]), true);
    };
    button('cubeCustom').onclick = () => {
      if (!puzzle) {
        setup(state, start);
        addSetupShortcuts();
        return;
      }
      const p = puzzle, c = text(), { example, help } = notation(p);
      if (isPyraPuzzle(p)) {
        Rubik.setupPyraminx(pyraOrderOf(p), p, state, help, example, start);
        return;
      }
      if (p.id === 'skewb') {
        Rubik.setupSkewb(state, help, example, start);
        return;
      }
      if (p.id === 'megaminx') {
        Rubik.setupMegaminx(state, help, example, start);
        return;
      }
      modal(c.setupTitle + ' · ' + cubeTitles[entryIdOf(p)][activeLocale()]);
      content.innerHTML = `
        <div class="cube-editor">
          <p>${help}</p>
          <textarea id="cubeAlg" rows="4" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${example}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
          <div class="cube-error" role="alert" id="cubeSetupError"></div>
          <button id="cubeApply" class="primary">${c.apply}</button>
        </div>`;
      const alg = get<HTMLTextAreaElement>('#cubeAlg'), msg = get('#cubeSetupError');
      addSetupShortcuts();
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
      if (!verifiedEnd) return;
      cancelAnimationFrame(frame);
      queue = [];
      playUntil = 0;
      autoplay = false;
      clearFill();
      state = verifiedEnd;
      record(solution.slice(step));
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
    interface Formula {
      name: string;
      alg: string;
      desc: string;
      quick?: boolean;
    }
    interface FormulaGroup { heading: string; items: Formula[] }
    let formulas: FormulaGroup[] = [];
    function formulaGroups(): FormulaGroup[] {
      const c = text();
      if (isSqPuzzle(puzzle)) {
        const cornersOnly = isSq0Puzzle(puzzle);
        const items: Formula[] = cornersOnly ? [
          { name: c.algSqCycle, alg: '(1,0) / (-1,0) / (-1,0)', desc: c.descSqCycle, quick: true },
          { name: c.algSqSwap, alg: '(1,0) / (-1,-1) / (0,1)', desc: c.descSqSwap, quick: true },
          { name: c.algSqDiagonal, alg: '(1,0) / (-1,-1) / (-1,1) / (-1,-1) / (2,1)', desc: c.descSqDiagonal, quick: true },
        ] : [
          { name: c.algSqCorner, alg: '(1,0) / (3,0) / (-1,0)', desc: c.descSqCorner, quick: true },
          { name: c.algSqEdge, alg: '(1,0) / (-1,-1) / (0,1)', desc: c.descSqEdge, quick: true },
          { name: c.algSqOpp, alg: '(1,0) / (-1,-1) / (-5,1) / (-1,-1) / (6,1)', desc: c.descSqOpp, quick: true },
        ];
        const id = puzzle!.id;
        if (!isSuperSqPuzzle(puzzle) && (id === 'sq1' || id.endsWith('_3') || id.endsWith('_5'))) {
          const half = cornersOnly ? 2 : 6;
          const turn = `/ (${half},0)` + (id.endsWith('_5') ? ` [${half},0]` : '');
          items.push({ name: c.algSqMid, alg: [turn, turn, turn].join(' '), desc: c.descSqMid });
        }
        return [{ heading: cornersOnly ? c.phaseSqCorners : c.sqFormulaGroup, items }];
      }
      if (puzzle && puzzle.id !== 'mirror') return [];
      const size = puzzle ? 3 : n;
      const basic: Formula[] = [
        { name: c.algSexy, alg: "R U R' U'", desc: c.descSexy, quick: true },
        { name: c.algSune, alg: "R U R' U R U2 R'", desc: c.descSune, quick: true },
        { name: c.algTPerm, alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: c.descTPerm, quick: true },
        { name: c.algAPerm, alg: Rubik.A_PERM, desc: c.descAPerm },
      ];
      if (size >= 3) basic.push(
        { name: c.algMidEdge, alg: "U R U' R' U' F' U F", desc: c.descMidEdge },
        { name: c.algTopCross, alg: "F R U R' U' F'", desc: c.descTopCross },
        { name: c.algUPerm, alg: Rubik.U_PERM, desc: c.descUPerm },
      );
      const extra: Formula[] = [];
      if (size >= 4) {
        extra.push(
          { name: c.algCenterComm, alg: "2R U 2L' U' 2R' U 2L U'", desc: c.descCenterComm },
          { name: c.algEdgeComm, alg: "2R U R U' 2R' U R' U'", desc: c.descEdgeComm },
          { name: c.algSliceFlip, alg: "Uw R U R' F R' F' R Uw'", desc: c.descSliceFlip },
          { name: c.algOllParity, alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: c.descOllParity },
        );
        if (size % 2 === 0) {
          const k = size / 2;
          const h = Array.from({ length: k - 1 }, (_, i) => (i + 2) + 'R2').join(' ');
          const w = (k === 2 ? '' : String(k)) + 'Uw2';
          extra.push({ name: c.algPllParity, alg: `${h} U2 ${h} ${w} ${h} ${w} U2`, desc: c.descPllParity });
        }
      }
      if (!puzzle && arrows && size >= 3) {
        extra.push({ name: c.algCenterTwist, alg: "(R L U2 R' L' U)2", desc: c.descCenterTwist });
      }
      return [
        { heading: c.formulasUniversal, items: basic },
        { heading: size >= 4 ? c.formulasReduction : c.phaseArrows, items: extra },
      ];
    }
    function shortcutButtons(fill: (alg: string) => void) {
      return formulas.flatMap(group => group.items).filter(item => item.quick).map(({ name, alg }) => {
        const el = document.createElement('button');
        el.textContent = name;
        el.title = alg;
        el.setAttribute('aria-label', text().formulaFill + ' · ' + name + ' · ' + alg);
        el.onclick = () => fill(alg);
        return el;
      });
    }
    function refreshFormulas() {
      formulas = formulaGroups();
      get('#cubeShortcuts span').textContent = text().quickFill;
      get('#cubeQuick').replaceChildren(...shortcutButtons(fillCommand));
    }
    function addSetupShortcuts() {
      if (!formulas.length) return;
      const alg = get<HTMLTextAreaElement>('#cubeAlg');
      const row = document.createElement('div');
      row.className = 'cube-shortcuts';
      const label = document.createElement('span'), buttons = document.createElement('div');
      label.textContent = text().quickFill;
      buttons.append(...shortcutButtons(value => {
        alg.value = value;
        get('#cubeSetupError').textContent = '';
        alg.focus();
        alg.select();
      }));
      row.append(label, buttons);
      alg.before(row);
    }
    function showFormulas() {
      const c = text(), size = puzzle ? 3 : n;
      modal(isSqPuzzle(puzzle) ? c.sqFormulasTitle :
        (size >= 4 ? c.formulasTitle : c.formulasBtn) + ' · ' + size + '×' + size);
      const wrap = document.createElement('div');
      wrap.className = 'cube-formulas';
      for (const { heading, items } of formulas) {
        if (!items.length) continue;
        const h3 = document.createElement('h3');
        h3.textContent = heading;
        wrap.append(h3);
        for (const item of items) {
          const card = document.createElement('div');
          card.className = 'cube-formula-card';
          const head = document.createElement('div');
          head.className = 'cube-formula-head';
          const title = document.createElement('strong');
          title.textContent = item.name;
          const actions = document.createElement('div');
          actions.className = 'cube-formula-actions';
          const parsed = parseCommand(item.alg);
          const fillBtn = document.createElement('button');
          fillBtn.textContent = c.formulaFill;
          fillBtn.disabled = !parsed.ok;
          fillBtn.onclick = () => { closeModal(); fillCommand(item.alg); };
          const runBtn = document.createElement('button');
          runBtn.className = 'primary';
          runBtn.textContent = c.formulaRun;
          runBtn.disabled = !parsed.ok || !!queue.length || solving || !canRun(parsed.moves);
          runBtn.onclick = () => {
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
      refreshOrderSelect();
      get('#cubeLock span').textContent = c.viewOnly;
      button('cubeLock').title = c.viewOnlyHelp;
      get('#cubeArrows span').textContent = c.arrows;
      label('cubeMethod', c.solveMethod);
      refreshMethods();
      refreshFormulas();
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
      twistyCanvas.setAttribute('aria-label', c.helpControls);
      get('#cubeFallback p').textContent = c.webglFailed;
      if (!queue.length) draw();
      status();
    }
    function launchGame(options: LaunchOptions) {
      if (puzzle) {
        if (options.state) { error.textContent = text().invalidString; return; }
        if (options.start) {
          const parsed = puzzle.parse(options.start);
          if (!parsed.ok) { error.textContent = parseError(parsed); return; }
          const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
          if (!base) { error.textContent = text().blocked; return; }
          start(base, puzzle.format(parsed.moves));
        } else if (options.fresh) scramble();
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
    }

    // Share the canvases and controller. A deep link can launch before the first render.
    return cubeEntries.map(({ id, view, titles, preview, resumable }): Game => {
      const resolveAdapter = () => id === 'cube' ? undefined
        : Twisty.getPuzzle(selectedVariants.get(id) ?? cubePuzzleId(id));
      const select = () => changeMode(n, arrows, resolveAdapter());
      const title = () => titles[activeLocale()];
      return {
        id, view, title, preview, resumable, newGame: chooseScramble,
        category: () => t.catCube,
        description: () => {
          const ad = resolveAdapter();
          return ad ? notation(ad).help : text().intro;
        },
        render() { select(); render(); },
        launch(options) { select(); launchGame(options); },
        leave() {
          active = false;
          stop();
          syncClock();
          persist();
        },
        help() {
          const c = text();
          modal(title());
          const ad = resolveAdapter();
          if (ad) {
            const { help, example } = notation(ad);
            [help, example, c.helpControls, c.twistySolve].forEach(paragraph);
          } else {
            [c.helpRules, c.helpControls, c.helpNotation, c.layersHelp, c.directionHelp, n >= 4 ? c.helpLargeSolver : c.helpSolver].forEach(paragraph);
          }
        },
      };
    });
  }
}
registerBundle('cube', Rubik.games);
