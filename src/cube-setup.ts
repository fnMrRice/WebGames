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

  export function makePyraNet(
    host: HTMLElement,
    order: 2 | 3 | 4 | 5,
    paint?: (index: number) => void,
  ) {
    const colors = Twisty.PYRAMINX.colors;
    const faceLetters = ['F', 'R', 'L', 'D'] as const;
    const h = 138.564;
    // Exact Triforce unfolded coordinates matching PYRA_NET_FACES [A, B, C]:
    const tris: readonly [[number, number], [number, number], [number, number]][] = [
      [[180, 16], [100, 16 + h], [260, 16 + h]],                 // 0 F: [U, L, R]
      [[340, 16 + 2 * h], [260, 16 + h], [180, 16 + 2 * h]],     // 1 R: [U, R, B]
      [[20, 16 + 2 * h], [180, 16 + 2 * h], [100, 16 + h]],      // 2 L: [U, B, L]
      [[180, 16 + 2 * h], [100, 16 + h], [260, 16 + h]],         // 3 D: [B, L, R]
    ];
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 360 310');
    svg.classList.add('pyra-net-svg');
    const polys: SVGPolygonElement[] = [];

    const pt = (
      tri: readonly [[number, number], [number, number], [number, number]],
      r: number,
      c: number,
    ): [number, number] => {
      const wA = (order - r) / order, wB = (r - c) / order, wC = c / order;
      return [
        tri[0][0] * wA + tri[1][0] * wB + tri[2][0] * wC,
        tri[0][1] * wA + tri[1][1] * wB + tri[2][1] * wC,
      ];
    };

    let idx = 0;
    for (let f = 0; f < 4; f++) {
      const tri = tris[f]!;
      const bg = document.createElementNS(NS, 'polygon');
      bg.setAttribute('points', tri.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
      bg.setAttribute('fill', '#1a2230');
      bg.setAttribute('stroke', '#1a2230');
      bg.setAttribute('stroke-width', '5');
      bg.setAttribute('stroke-linejoin', 'round');
      svg.append(bg);

      for (let row = 0; row < order; row++) {
        for (let col = 0; col < 2 * row + 1; col++) {
          const k = Math.floor(col / 2);
          const up = col % 2 === 0;
          const v0 = pt(tri, row, k);
          const v1 = up ? pt(tri, row + 1, k) : pt(tri, row, k + 1);
          const v2 = pt(tri, row + 1, k + 1);
          const poly = document.createElementNS(NS, 'polygon');
          poly.setAttribute('points', [v0, v1, v2].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
          poly.setAttribute('stroke', '#1a2230');
          poly.setAttribute('stroke-width', order >= 5 ? '1.8' : '2.4');
          poly.setAttribute('stroke-linejoin', 'round');
          poly.dataset.cell = String(idx);
          if (paint) {
            const cellIdx = idx;
            poly.style.cursor = 'pointer';
            poly.onclick = () => paint(cellIdx);
          }
          svg.append(poly);
          polys.push(poly);
          idx++;
        }
      }
    }

    // Face badges (F, R, L, D)
    const badges: readonly [string, number, number][] = [
      ['F', 180, 12], ['L', 14, 298], ['R', 346, 298], ['D', 180, 306],
    ];
    for (const [lbl, x, y] of badges) {
      const el = document.createElementNS(NS, 'text');
      el.setAttribute('x', String(x));
      el.setAttribute('y', String(y));
      el.setAttribute('text-anchor', 'middle');
      el.setAttribute('font-size', '12');
      el.setAttribute('font-weight', '700');
      el.setAttribute('fill', 'var(--muted)');
      el.textContent = lbl;
      svg.append(el);
    }

    host.replaceChildren(svg);
    if (paint) {
      const dab = (e: PointerEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
          paint(Number(target.dataset.cell));
        }
      };
      host.onpointerdown = e => {
        if (e.button !== 0) return;
        host.setPointerCapture(e.pointerId);
        dab(e);
      };
      host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId)) dab(e); };
    }

    const drawCell = (vals: readonly number[], i: number) => {
      const v = vals[i]!;
      const poly = polys[i]!;
      poly.setAttribute('fill', v >= 0 && v < 4 ? colors[v]! : 'var(--key)');
      poly.setAttribute('aria-label', faceLetters[Math.floor(i / (order * order))]! + (i % (order * order) + 1));
    };
    return (vals: readonly number[], changed?: number) => {
      if (changed !== undefined) drawCell(vals, changed);
      else for (let i = 0; i < polys.length; i++) drawCell(vals, i);
    };
  }

  export function setupPyraminx(
    order: 2 | 3 | 4 | 5,
    puzzle: Twisty.PuzzleAdapter,
    current: Twisty.State,
    helpText: string,
    exampleAlg: string,
    apply: (state: Twisty.State, algorithm: string) => void,
  ) {
    const c = text();
    const colors = Twisty.PYRAMINX.colors;
    const LETTERS = 'FLRD';
    const area = order * order;
    const canPaint = order === 2 || order === 3;
    modal(c.setupTitle + ' · ' + order + '×' + order);
    content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${helpText}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${exampleAlg}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${canPaint ? c.pyraPaintHelp : c.pyraNetReadOnly}</p>
          <div id="cubePalette" class="cube-row" ${canPaint ? '' : 'hidden'}></div>
          <div id="cubePaint" class="pyra-net"></div>
          <div class="cube-row" ${canPaint ? '' : 'hidden'}>
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString" ${canPaint ? '' : 'hidden'}>${c.pyraString.replace('{count}', String(area * 4))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="200" ${canPaint ? '' : 'hidden'}></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;

    const alg = get<HTMLTextAreaElement>('#cubeAlg'), raw = get<HTMLTextAreaElement>('#cubeString');
    const error = get('#cubeSetupError');
    let painting = false, brush = 0;
    let draft = Twisty.pyraNetColors(order, current);
    const toStr = (arr: readonly number[]) => arr.map(v => v < 0 ? '.' : LETTERS[v]!).join('');
    const parseStr = (str: string): number[] | null => {
      const clean = str.replace(/\s+/g, '').toUpperCase();
      if (clean.length !== area * 4) return null;
      const out: number[] = [];
      for (const ch of clean) {
        if ('.?-'.includes(ch)) out.push(-1);
        else {
          const k = LETTERS.indexOf(ch);
          if (k < 0) return null;
          out.push(k);
        }
      }
      return out;
    };

    function tab(paint: boolean) {
      painting = paint;
      get('#cubeAlgPane').hidden = paint;
      get('#cubePaintPane').hidden = !paint;
      button('cubeAlgTab').setAttribute('aria-pressed', String(!paint));
      button('cubePaintTab').setAttribute('aria-pressed', String(paint));
      button('cubeApply').hidden = paint && !canPaint;
      error.textContent = '';
    }
    button('cubeAlgTab').onclick = () => tab(false);
    button('cubePaintTab').onclick = () => tab(true);
    button('cubeRandom').onclick = () => { alg.value = puzzle.format(puzzle.scramble()); error.textContent = ''; };
    alg.oninput = () => { error.textContent = ''; };

    const palette = get('#cubePalette');
    for (let i = 0; i <= 4; i++) {
      const swatch = document.createElement('button');
      swatch.style.background = colors[i] ?? 'var(--key)';
      swatch.style.color = i === 2 ? 'white' : i === 4 ? 'var(--ink)' : '#17212c';
      swatch.setAttribute('aria-pressed', String(i === brush));
      if (i === 4) {
        swatch.innerHTML = '<svg><use href="#eraser"/></svg>';
        swatch.setAttribute('aria-label', c.eraser);
      } else swatch.textContent = LETTERS[i]!;
      swatch.onclick = () => {
        brush = i === 4 ? -1 : i;
        for (const el of palette.children) el.setAttribute('aria-pressed', String(el === swatch));
      };
      palette.append(swatch);
    }

    const draw = makePyraNet(get('#cubePaint'), order, canPaint ? i => {
      if (draft[i] === brush) return;
      draft[i] = brush;
      error.textContent = '';
      raw.value = toStr(draft);
      draw(draft, i);
    } : undefined);

    function update(vals: number[]) {
      draft = vals.slice();
      raw.value = toStr(draft);
      error.textContent = '';
      draw(draft);
    }
    raw.oninput = () => {
      const parsed = parseStr(raw.value);
      error.textContent = parsed ? '' : c.invalidString;
      if (parsed) { draft = parsed; draw(draft); }
    };
    button('cubeLoad').onclick = () => update(Twisty.pyraNetColors(order, current));
    button('cubeClear').onclick = () => update(new Array<number>(area * 4).fill(-1));
    button('cubeSolved').onclick = () => update(Twisty.pyraNetColors(order, puzzle.solved()));
    button('cubeApply').onclick = () => {
      if (painting) {
        if (!canPaint) return;
        const parsed = parseStr(raw.value);
        if (!parsed) { error.textContent = c.invalidString; return; }
        const res = Twisty.pyraFromNetColors(order as 2 | 3, parsed);
        if (res.error || !res.state) {
          const errMap: Record<Twisty.PyraPaintError, string> = {
            unpainted: c.errUnpainted,
            count: c.errCount.replace('{area}', String(area)),
            piece: c.errPiece,
            duplicate: c.errDuplicate,
            flip: c.errFlip,
            parity: c.errParity,
            twist: c.errTwist,
          };
          error.textContent = errMap[res.error ?? 'piece'];
          return;
        }
        apply(res.state, '');
      } else {
        const parsed = puzzle.parse(alg.value);
        if (!parsed.ok) { error.textContent = parseError(parsed); return; }
        const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
        if (!base) { error.textContent = c.blocked; return; }
        apply(base, puzzle.format(parsed.moves));
      }
      closeModal();
    };
    update(draft);
    tab(true);
  }

  export function makeSkewbNet(host: HTMLElement, paint?: (index: number) => void) {
    const colors = Twisty.SKEWB.colors;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 360 270');
    svg.classList.add('pyra-net-svg');
    const polys: SVGPolygonElement[] = [];
    // Cross net positions [col, row] for U(0), R(1), F(2), D(3), L(4), B(5)
    const gridPos: readonly [number, number][] = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [3, 1]];
    const names = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
    const sz = 84, pad = 12;

    for (let f = 0; f < 6; f++) {
      const [gx, gy] = gridPos[f]!;
      const x0 = pad + gx * sz, y0 = pad + gy * sz;
      const x1 = x0 + sz - 4, y1 = y0 + sz - 4;
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      // 0: center diamond, 1: TL, 2: TR, 3: BR, 4: BL
      const shapes: readonly [number, number][][] = [
        [[xm, y0], [x1, ym], [xm, y1], [x0, ym]],
        [[x0, y0], [xm, y0], [x0, ym]],
        [[xm, y0], [x1, y0], [x1, ym]],
        [[x1, ym], [x1, y1], [xm, y1]],
        [[x0, ym], [xm, y1], [x0, y1]],
      ];
      shapes.forEach((pts, localIdx) => {
        const idx = f * 5 + localIdx;
        const poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
        poly.setAttribute('stroke', '#1a2230');
        poly.setAttribute('stroke-width', '2.5');
        poly.setAttribute('stroke-linejoin', 'round');
        poly.dataset.cell = String(idx);
        if (paint) {
          poly.style.cursor = 'pointer';
          poly.onclick = () => paint(idx);
        }
        svg.append(poly);
        polys.push(poly);
      });
      const lbl = document.createElementNS(NS, 'text');
      lbl.setAttribute('x', xm.toFixed(1));
      lbl.setAttribute('y', (ym + 4).toFixed(1));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '11');
      lbl.setAttribute('font-weight', '800');
      lbl.setAttribute('fill', '#17222e');
      lbl.setAttribute('pointer-events', 'none');
      lbl.textContent = names[f]!;
      svg.append(lbl);
    }

    host.replaceChildren(svg);
    if (paint) {
      const dab = (e: PointerEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
          paint(Number(target.dataset.cell));
        }
      };
      host.onpointerdown = e => { if (e.button === 0) { host.setPointerCapture(e.pointerId); dab(e); } };
      host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId)) dab(e); };
    }
    const drawCell = (vals: readonly number[], i: number) => {
      const v = vals[i]!;
      polys[i]!.setAttribute('fill', v >= 0 && v < 6 ? colors[v]! : 'var(--key)');
    };
    return (vals: readonly number[], changed?: number) => {
      if (changed !== undefined) drawCell(vals, changed);
      else for (let i = 0; i < polys.length; i++) drawCell(vals, i);
    };
  }

  export function makeMegaNet(host: HTMLElement, paint?: (index: number) => void) {
    const colors = Twisty.MEGAMINX.colors;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 460 240');
    svg.classList.add('pyra-net-svg');
    const polys: SVGPolygonElement[] = [];

    // Two 6-pentagon flowers: left = U(0) + upper ring(1..5), right = D(6) + lower ring(7..11)
    const R = 36;
    const apothem = R * Math.cos(Math.PI / 5);
    const ringDist = 2 * apothem + 3;
    const centers: [number, number, number][] = []; // [cx, cy, baseAngle (direction of slot 1 edge)]
    const leftCx = 115, rightCx = 345, midY = 120;
    // 0: U center (edge 0 points down toward F=1, angle = +PI/2)
    centers[0] = [leftCx, midY, Math.PI / 2];
    for (let k = 0; k < 5; k++) {
      // Upper ring f = 1..5 arranged around U matching CCW order
      const a = Math.PI / 2 - (k * 2 * Math.PI) / 5;
      centers[1 + k] = [leftCx + ringDist * Math.cos(a), midY + ringDist * Math.sin(a), a + Math.PI];
    }
    // 6: D center (edge 0 points up toward b=7, angle = -PI/2)
    centers[6] = [rightCx, midY, -Math.PI / 2];
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
      centers[7 + k] = [rightCx + ringDist * Math.cos(a), midY + ringDist * Math.sin(a), a + Math.PI];
    }

    const rIn = R * 0.44;
    for (let f = 0; f < 12; f++) {
      const [cx, cy, baseA] = centers[f]!;
      const pPt = (r: number, ang: number): [number, number] => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
      // Outer pentagon vertices lie at baseA + (k ± 0.5) * 72°; edge k faces baseA + k * 72°
      const step = (2 * Math.PI) / 5;
      const vOut = Array.from({ length: 5 }, (_, k) => pPt(R, baseA + (k - 0.5) * step));
      const vIn = Array.from({ length: 5 }, (_, k) => pPt(rIn, baseA + (k - 0.5) * step));
      const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [
        a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
      ];
      const addPoly = (idx: number, pts: readonly [number, number][]) => {
        const poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
        poly.setAttribute('stroke', '#1a2230');
        poly.setAttribute('stroke-width', '1.4');
        poly.setAttribute('stroke-linejoin', 'round');
        poly.dataset.cell = String(idx);
        if (paint) {
          poly.style.cursor = 'pointer';
          poly.onclick = () => paint(idx);
        }
        svg.append(poly);
        polys[idx] = poly;
      };
      // 0: center pentagon
      addPoly(f * 11, vIn);
      // 1..5: 5 edges (between vOut[k] and vOut[k+1], middle 44% of each side)
      for (let k = 0; k < 5; k++) {
        const kn = (k + 1) % 5;
        addPoly(f * 11 + 1 + k, [
          lerp(vIn[k]!, vIn[kn]!, 0.2),
          lerp(vIn[k]!, vIn[kn]!, 0.8),
          lerp(vOut[k]!, vOut[kn]!, 0.72),
          lerp(vOut[k]!, vOut[kn]!, 0.28),
        ]);
      }
      // 6..10: 5 corners (at vertex k+1, between edge k and edge k+1)
      for (let k = 0; k < 5; k++) {
        const kn = (k + 1) % 5, knn = (k + 2) % 5;
        addPoly(f * 11 + 6 + k, [
          vIn[kn]!,
          lerp(vOut[k]!, vOut[kn]!, 0.72),
          vOut[kn]!,
          lerp(vOut[kn]!, vOut[knn]!, 0.28),
        ]);
      }
    }

    host.replaceChildren(svg);
    if (paint) {
      const dab = (e: PointerEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
          paint(Number(target.dataset.cell));
        }
      };
      host.onpointerdown = e => { if (e.button === 0) { host.setPointerCapture(e.pointerId); dab(e); } };
      host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId)) dab(e); };
    }
    const drawCell = (vals: readonly number[], i: number) => {
      const v = vals[i]!;
      polys[i]!.setAttribute('fill', v >= 0 && v < 12 ? colors[v]! : 'var(--key)');
    };
    return (vals: readonly number[], changed?: number) => {
      if (changed !== undefined) drawCell(vals, changed);
      else for (let i = 0; i < polys.length; i++) drawCell(vals, i);
    };
  }

  function setupTwistyPainter(opts: {
    title: string;
    puzzle: Twisty.PuzzleAdapter;
    current: Twisty.State;
    helpText: string;
    paintHelp: string;
    stringLabel: string;
    exampleAlg: string;
    letters: string;
    perColor: number;
    toNet: (s: Twisty.State) => number[];
    fromNet: (vals: readonly number[]) => { state?: Twisty.State; error?: Twisty.PyraPaintError };
    mountNet: (host: HTMLElement, paint: (i: number) => void) => (vals: readonly number[], changed?: number) => void;
    netClass: string;
    apply: (state: Twisty.State, algorithm: string) => void;
  }) {
    const c = text();
    const { puzzle, current, letters, perColor } = opts;
    const total = letters.length * perColor;
    modal(opts.title);
    content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${opts.helpText}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${opts.exampleAlg}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${opts.paintHelp}</p>
          <div id="cubePalette" class="cube-row cube-palette-wrap"></div>
          <div id="cubePaint" class="${opts.netClass}"></div>
          <div class="cube-row">
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString">${opts.stringLabel.replace('{count}', String(total))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="${total + 60}"></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;

    const alg = get<HTMLTextAreaElement>('#cubeAlg'), raw = get<HTMLTextAreaElement>('#cubeString');
    const error = get('#cubeSetupError');
    let painting = false, brush = 0;
    let draft = opts.toNet(current);
    const toStr = (arr: readonly number[]) => arr.map(v => v < 0 ? '.' : letters[v]!).join('');
    const parseStr = (str: string): number[] | null => {
      const clean = str.replace(/\s+/g, '').toUpperCase();
      if (clean.length !== total) return null;
      const out: number[] = [];
      for (const ch of clean) {
        if ('.?-'.includes(ch)) out.push(-1);
        else {
          const k = letters.indexOf(ch);
          if (k < 0) return null;
          out.push(k);
        }
      }
      return out;
    };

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
    button('cubeRandom').onclick = () => { alg.value = puzzle.format(puzzle.scramble()); error.textContent = ''; };

    const palette = get('#cubePalette');
    const swatches: { color: string; value: number; text: string; ink: string }[] = [
      ...Array.from({ length: letters.length }, (_, i) => ({
        color: puzzle.colors[i]!, value: i, text: letters[i]!,
        ink: i === 0 || puzzle.colors[i] === '#ffdb19' || puzzle.colors[i] === '#bef264' || puzzle.colors[i] === '#fbbf24' ? '#17222e' : '#ffffff',
      })),
      { color: 'var(--key)', value: -1, text: c.eraser, ink: 'var(--ink)' },
    ];
    for (const item of swatches) {
      const swatch = document.createElement('button');
      swatch.textContent = item.text;
      swatch.style.background = item.color;
      swatch.style.color = item.ink;
      swatch.setAttribute('aria-pressed', String(item.value === brush));
      swatch.onclick = () => {
        brush = item.value;
        for (const el of palette.children) el.setAttribute('aria-pressed', String(el === swatch));
      };
      palette.append(swatch);
    }

    const draw = opts.mountNet(get('#cubePaint'), i => {
      if (draft[i] === brush) return;
      draft[i] = brush;
      error.textContent = '';
      raw.value = toStr(draft);
      draw(draft, i);
    });

    function update(vals: number[]) {
      draft = vals.slice();
      raw.value = toStr(draft);
      error.textContent = '';
      draw(draft);
    }
    raw.oninput = () => {
      const parsed = parseStr(raw.value);
      error.textContent = parsed ? '' : c.invalidString;
      if (parsed) { draft = parsed; draw(draft); }
    };
    button('cubeLoad').onclick = () => update(opts.toNet(current));
    button('cubeClear').onclick = () => update(new Array<number>(total).fill(-1));
    button('cubeSolved').onclick = () => update(opts.toNet(puzzle.solved()));
    button('cubeApply').onclick = () => {
      if (painting) {
        const parsed = parseStr(raw.value);
        if (!parsed) { error.textContent = c.invalidString; return; }
        const res = opts.fromNet(parsed);
        if (res.error || !res.state) {
          const errMap: Record<Twisty.PyraPaintError, string> = {
            unpainted: c.errUnpainted,
            count: c.errCount.replace('{area}', String(perColor)),
            piece: c.errPiece,
            duplicate: c.errDuplicate,
            flip: c.errFlip,
            parity: c.errParity,
            twist: c.errTwist,
          };
          error.textContent = errMap[res.error ?? 'piece'];
          return;
        }
        opts.apply(res.state, '');
      } else {
        const parsed = puzzle.parse(alg.value);
        if (!parsed.ok) { error.textContent = parseError(parsed); return; }
        const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
        if (!base) { error.textContent = c.blocked; return; }
        opts.apply(base, puzzle.format(parsed.moves));
      }
      closeModal();
    };
    update(draft);
    tab(true);
  }

  export function setupSkewb(
    current: Twisty.State,
    helpText: string,
    exampleAlg: string,
    apply: (state: Twisty.State, algorithm: string) => void,
  ) {
    const c = text();
    setupTwistyPainter({
      title: c.setupTitle + ' · ' + cubeTitles.skewb[activeLocale()],
      puzzle: Twisty.SKEWB,
      current,
      helpText,
      paintHelp: c.skewbPaintHelp,
      stringLabel: c.skewbString,
      exampleAlg,
      letters: 'URFDLB',
      perColor: 5,
      toNet: Twisty.skewbNetColors,
      fromNet: Twisty.skewbFromNetColors,
      mountNet: makeSkewbNet,
      netClass: 'skewb-net',
      apply,
    });
  }

  export function setupMegaminx(
    current: Twisty.State,
    helpText: string,
    exampleAlg: string,
    apply: (state: Twisty.State, algorithm: string) => void,
  ) {
    const c = text();
    setupTwistyPainter({
      title: c.setupTitle + ' · ' + cubeTitles.megaminx[activeLocale()],
      puzzle: Twisty.MEGAMINX,
      current,
      helpText,
      paintHelp: c.megaPaintHelp,
      stringLabel: c.megaString,
      exampleAlg,
      letters: 'ABCDEFGHIJKL',
      perColor: 11,
      toNet: Twisty.megaNetColors,
      fromNet: Twisty.megaFromNetColors,
      mountNet: makeMegaNet,
      netClass: 'mega-net',
      apply,
    });
  }
}
