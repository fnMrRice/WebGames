namespace Rubik {
  export const text = () => cubeText[language === 'auto' ? detectLanguage(navigator.languages) : language];

  export function parseError(error: Extract<ParseResult, { ok: false }>) {
    return text().parseError.replace('{token}', () => error.token.slice(0, 30));
  }

  export function makeNet(host: HTMLElement, n: number, paint?: (index: number) => void) {
    const { colors, FACES } = Rubik;
    host.replaceChildren();
    host.style.setProperty('--order', String(n));
    host.classList.toggle('dense', n > 5);
    const area = n * n;
    const cells: HTMLElement[] = [];
    const positions = ['2 / 1', '3 / 2', '2 / 2', '2 / 3', '1 / 2', '4 / 2'];
    for (let f = 0; f < 6; f++) {
      const face = document.createElement('div');
      face.dataset.face = FACES[f]!;
      const [col, row] = positions[f]!.split(' / ');
      face.style.gridColumn = col!;
      face.style.gridRow = row!;
      host.append(face);
      for (let j = 0; j < area; j++) {
        const i = f * area + j;
        const cell = document.createElement(paint ? 'button' : 'span');
        cell.dataset.cell = String(i);
        if (paint) cell.onclick = () => paint(i);
        face.append(cell);
        cells.push(cell);
      }
    }
    if (paint) {
      const dab = (e: PointerEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (target instanceof HTMLButtonElement && host.contains(target)) paint(Number(target.dataset.cell));
      };
      host.onpointerdown = e => {
        if (e.button !== 0) return;
        host.setPointerCapture(e.pointerId);
        dab(e);
      };
      host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId)) dab(e); };
    }
    function drawCell(state: State, i: number) {
      const cell = cells[i]!;
      const v = state[i]!, color = v % 6;
      cell.textContent = v >= 6 ? '↑→↓←'[Rubik.angle(v)]! :
        i % area === (area-1)/2 ? FACES[Math.floor(i / area)]! : '';
      cell.style.background = colors[color] ?? 'var(--key)';
      cell.style.color = color === 5 ? 'white' : '#17212c';
      cell.setAttribute('aria-label', FACES[Math.floor(i / area)]! + (i % area + 1) + ' · ' + (FACES[color] ?? '–') + (v >= 6 ? cell.textContent : ''));
    }
    return (state: State, changed?: number) => {
      if (changed !== undefined) drawCell(state, changed);
      else for (let i = 0; i < cells.length; i++) drawCell(state, i);
    };
  }

  export function setup(current: State, apply: (state: State, algorithm: string) => void) {
    const { colors, FACES, format, scrambleFor, parseColorString, toColorString, solved, validate, parse, applyMoves } = Rubik;
    const c = text();
    const n = Rubik.orderOf(current), arrows = Rubik.directed(current), area = n*n;
    const center = (i: number) => i % area === (area-1)/2;
    modal(c.setupTitle + ' · ' + n + '×' + n);
    content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${c.algHelp} ${c.layersHelp}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${c.commandPlaceholder}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${c.paintHelp} ${arrows ? c.paintArrows : ''}</p>
          <div id="cubePalette" class="cube-row"></div>
          <div id="cubeAngles" class="cube-row" hidden></div>
          <div id="cubeFaces" class="cube-row" hidden></div>
          <div id="cubePaint" class="cube-net"></div>
          <div class="cube-row">
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString">${c.faceletString.replace('{count}', String(area * (arrows ? 12 : 6)))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="8000"></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;
    const alg = get<HTMLTextAreaElement>('#cubeAlg'), raw = get<HTMLTextAreaElement>('#cubeString');
    const error = get('#cubeSetupError');
    let painting = false, color = 0, direction = 0, draft = current.slice();
    function tab(paint: boolean) {
      painting = paint;
      get('#cubeAlgPane').hidden = paint;
      get('#cubePaintPane').hidden = !paint;
      button('cubeAlgTab').setAttribute('aria-pressed', String(!paint));
      button('cubePaintTab').setAttribute('aria-pressed', String(paint));
      error.textContent = '';
    }
    button('cubeAlgTab').onclick = () => tab(false);
    button('cubePaintTab').onclick = () => tab(true);
    button('cubeRandom').onclick = () => { alg.value = format(scrambleFor(n)); error.textContent = ''; };
    alg.oninput = () => { error.textContent = ''; };
    const palette = get('#cubePalette');
    for (let i = 0; i <= 6; i++) {
      const swatch = document.createElement('button');
      swatch.style.background = colors[i] ?? 'var(--key)';
      swatch.style.color = i === 5 ? 'white' : i === 6 ? 'var(--ink)' : '#17212c';
      swatch.setAttribute('aria-pressed', String(i === color));
      if (i === 6) {
        swatch.innerHTML = '<svg><use href="#eraser"/></svg>';
        swatch.setAttribute('aria-label', c.eraser);
      } else swatch.textContent = FACES[i]!;
      swatch.onclick = () => {
        color = i === 6 ? -1 : i;
        for (const el of palette.children) el.setAttribute('aria-pressed', String(el === swatch));
      };
      palette.append(swatch);
    }
    const net = get('#cubePaint');
    const draw = makeNet(net, n, i => {
      if (center(i) && !arrows) return;
      const value = center(i) ? (draft[i]! < 0 ? Math.floor(i / area) : draft[i]! % 6) : color;
      const next = value < 0 || !arrows ? value : Rubik.sticker(value, direction);
      if (draft[i] === next) return;
      draft[i] = next;
      error.textContent = '';
      raw.value = toColorString(draft);
      draw(draft, i);
    });
    function choices(host: HTMLElement, labels: string, select: (index: number) => void) {
      host.hidden = false;
      Array.from(labels).forEach((name, i) => {
        const btn = document.createElement('button');
        btn.textContent = name;
        btn.onclick = () => {
          for (const el of host.children) el.setAttribute('aria-pressed', String(el === btn));
          select(i);
        };
        host.append(btn);
      });
      (host.firstElementChild as HTMLButtonElement).click();
    }
    if (arrows) choices(get('#cubeAngles'), '↑→↓←', i => { direction = i; });
    if (n > 4) choices(get('#cubeFaces'), '⊞' + FACES, i => {
      net.classList.toggle('single', i !== 0);
      Array.from(net.children).forEach((el, f) => { (el as HTMLElement).hidden = i !== 0 && f !== i-1; });
    });
    function update(state: State) {
      draft = state.slice();
      raw.value = toColorString(draft);
      error.textContent = '';
      draw(draft);
    }
    raw.oninput = () => {
      const parsed = parseColorString(raw.value, n, arrows);
      error.textContent = parsed ? '' : c.invalidString;
      if (parsed) { draft = parsed; draw(draft); }
    };
    button('cubeLoad').onclick = () => update(current);
    button('cubeClear').onclick = () => update(solved(n, arrows).map((v, i) => center(i) ? v : -1));
    button('cubeSolved').onclick = () => update(solved(n, arrows));
    button('cubeApply').onclick = () => {
      if (painting) {
        const state = parseColorString(raw.value, n, arrows);
        if (!state) { error.textContent = c.invalidString; return; }
        const problem = validate(state);
        if (problem) {
          const errors: Record<ValidationError, string> = {
            unpainted: c.errUnpainted, direction: c.errDirection, count: c.errCount.replace('{area}', String(area)), centers: c.errCenters, piece: c.errPiece,
            duplicate: c.errDuplicate, twist: c.errTwist, flip: c.errFlip, parity: c.errParity,
          };
          error.textContent = errors[problem];
          return;
        }
        apply(state, '');
      } else {
        const parsed = parse(alg.value, n);
        if (!parsed.ok) { error.textContent = parseError(parsed); return; }
        apply(applyMoves(solved(n, arrows), parsed.moves), format(parsed.moves));
      }
      closeModal();
    };
    update(current);
    tab(false);
    alg.focus();
  }
}
