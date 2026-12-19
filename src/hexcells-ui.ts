function hexcellsGame(): Game {
  const key = 'hexcells.v1';
  const prefsKey = 'hexcells.prefs.v1';
  const BASE_R = 24;
  const DRAW_R = 22.0;
  const MARGIN = 14;
  const SQRT3 = Math.sqrt(3);

  const root = get('#hexcells');
  const board = get('#hexBoard');
  const viewport = get('#hexWindow');
  const canvas = get<HTMLCanvasElement>('#hexCanvas');
  const ctx = canvas.getContext('2d')!;
  const timer = get('#hexcells time');
  const text = () => hexcellsText[document.documentElement.lang as Locale];

  const saved = read(key);
  const savedPrefs = read(prefsKey);
  let tapBlack = isObject(savedPrefs) && typeof savedPrefs.tapBlack === 'boolean'
    ? savedPrefs.tapBlack : (isObject(savedPrefs) && savedPrefs.swapButtons === true);
  let autoReveal = !isObject(savedPrefs) || savedPrefs.autoReveal !== false;
  let autoDim = !isObject(savedPrefs) || savedPrefs.autoDim !== false;
  let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
  const savePrefs = () => save(prefsKey, { tapBlack, autoReveal, autoDim, animations });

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
  let paused = false;

  const overlay = get('#hexOverlay');
  const outcomeEl = get('#hexOutcome');
  const tooltip = get('#hexTooltip');
  const paper = get('#hexcells .paper');

  // Interactive highlight, hover & animation state
  let activeNeighborCell = -1;
  let activeFlowerCell = -1;
  let activeLineId = -1;
  let activeHint: Hexcells.Deduction | null = null;
  let autoOpened = 0;
  let hoverKind: 'cell' | 'line' | '' = '';
  let hoverId = -1;
  let focusCell = 0;

  let wrongFlashCell = -1;
  let wrongFlashStart = 0;
  const revealAnims = new Map<number, { start: number; kind: 'blue' | 'black' }>();
  let introAnimStart = 0;
  let winAnimStart = 0;
  let winOrigin = 0;
  let highlightAnimStart = 0;
  let entered = false;
  let rafId = 0;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const animEnabled = () => animations && !reducedMotion?.matches;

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

  // Cached board geometry in logical px (at scale = 1)
  interface LineGeom {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly angle: number;
  }
  let geomKey = '';
  let cellCenters: { x: number; y: number }[] = [];
  let lineGeoms: LineGeom[] = [];
  let bounds = { minX: 0, minY: 0, width: 320, height: 320 };
  let currentScale = 1;

  const resumable = () => !game.won && game.started;

  function persist() {
    save(key, { game: game.toJSON(), elapsed, resumable: resumable() });
  }

  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  }

  function tick() {
    const now = performance.now();
    if (game.started && !game.won && !paused && !root.hidden && !document.hidden && !dialog.open) {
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

  // ---- Geometry & Coordinate Mapping ----

  function ensureGeometry() {
    const puzzle = game.puzzle;
    const pKey = puzzle.difficulty + ':' + puzzle.seed;
    if (geomKey === pKey) return;
    geomKey = pKey;

    cellCenters = [];
    lineGeoms = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    for (const c of puzzle.cells) {
      const p = Hexcells.axialToPixel(c.q, c.r, BASE_R);
      cellCenters.push(p);
      if (p.x - BASE_R < minX) minX = p.x - BASE_R;
      if (p.x + BASE_R > maxX) maxX = p.x + BASE_R;
      if (p.y - BASE_R < minY) minY = p.y - BASE_R;
      if (p.y + BASE_R > maxY) maxY = p.y + BASE_R;
    }

    for (const line of puzzle.lines) {
      const p = Hexcells.axialToPixel(line.q, line.r, BASE_R);
      const first = cellCenters[line.cells[0]!]!;
      const lx = first.x + (p.x - first.x) * 0.84;
      const ly = first.y + (p.y - first.y) * 0.84;
      const angle = Math.atan2(first.y - ly, first.x - lx);
      lineGeoms.push({ id: line.id, x: lx, y: ly, angle });
      const pad = 20;
      if (lx - pad < minX) minX = lx - pad;
      if (lx + pad > maxX) maxX = lx + pad;
      if (ly - pad < minY) minY = ly - pad;
      if (ly + pad > maxY) maxY = ly + pad;
    }

    bounds = {
      minX: minX - MARGIN,
      minY: minY - MARGIN,
      width: Math.max(120, maxX - minX + MARGIN * 2),
      height: Math.max(120, maxY - minY + MARGIN * 2),
    };
  }

  function computeScale(): number {
    ensureGeometry();
    if (isDesktopLayout()) {
      return zoom;
    }
    const vw = viewport.clientWidth || 320;
    const vh = viewport.clientHeight || 320;
    const fit = Math.min(1, vw / bounds.width, vh / bounds.height);
    return fit * zoom;
  }

  function syncCanvasSize() {
    ensureGeometry();
    currentScale = computeScale();
    const cssW = Math.max(1, Math.round(bounds.width * currentScale));
    const cssH = Math.max(1, Math.round(bounds.height * currentScale));
    board.style.width = cssW + 'px';
    board.style.height = cssH + 'px';

    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
  }

  function hitTestClient(clientX: number, clientY: number): { kind: 'cell' | 'line' | ''; id: number } {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { kind: '', id: -1 };
    const wx = ((clientX - rect.left) / rect.width) * bounds.width + bounds.minX;
    const wy = ((clientY - rect.top) / rect.height) * bounds.height + bounds.minY;

    // 1. Check line clues first (small circular hit targets outside cells)
    for (const lg of lineGeoms) {
      const dx = wx - lg.x;
      const dy = wy - lg.y;
      if (dx * dx + dy * dy <= 18 * 18) {
        return { kind: 'line', id: lg.id };
      }
    }

    // 2. Exact flat-top hexagon hit test
    const halfH = (SQRT3 / 2) * DRAW_R;
    for (let i = 0; i < cellCenters.length; i++) {
      const c = cellCenters[i]!;
      const dx = Math.abs(wx - c.x);
      const dy = Math.abs(wy - c.y);
      if (dy <= halfH && dx <= DRAW_R && dx + dy / SQRT3 <= DRAW_R) {
        return { kind: 'cell', id: i };
      }
    }
    return { kind: '', id: -1 };
  }

  // ---- High-DPI Canvas Renderer ----

  function hexPath(cx: number, cy: number, r: number) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function scheduleDraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(now => {
      rafId = 0;
      draw(now);
    });
  }

  function draw(now = performance.now()) {
    if (root.hidden) return;
    syncCanvasSize();
    const dpr = canvas.width / Math.max(1, board.offsetWidth || bounds.width * currentScale);
    const s = dpr * currentScale;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(s, 0, 0, s, -bounds.minX * s, -bounds.minY * s);

    const cs = getComputedStyle(root);
    const bodyCs = getComputedStyle(document.body);
    const colOrange = cs.getPropertyValue('--hex-orange').trim() || '#f0a524';
    const colOrangeHover = cs.getPropertyValue('--hex-orange-hover').trim() || '#f7b944';
    const colOrangeStroke = cs.getPropertyValue('--hex-orange-stroke').trim() || '#c78110';
    const colBlue = cs.getPropertyValue('--hex-blue').trim() || '#189ee6';
    const colBlueStroke = cs.getPropertyValue('--hex-blue-stroke').trim() || '#0d7bb8';
    const colBlack = cs.getPropertyValue('--hex-black').trim() || '#34434b';
    const colBlackStroke = cs.getPropertyValue('--hex-black-stroke').trim() || '#243036';
    const colInk = bodyCs.getPropertyValue('--ink').trim() || '#1b2c28';
    const colMuted = bodyCs.getPropertyValue('--muted').trim() || '#5c706a';
    const colAccent = bodyCs.getPropertyValue('--accent').trim() || '#18765f';
    const colRed = bodyCs.getPropertyValue('--red').trim() || '#d14343';

    const puzzle = game.puzzle;
    const useAnim = animEnabled();
    let needsMoreFrames = false;

    // Expire wrong flash after 600ms
    const wrongAge = wrongFlashCell >= 0 ? now - wrongFlashStart : Infinity;
    if (wrongFlashCell >= 0 && wrongAge >= 600) {
      wrongFlashCell = -1;
      updateMessage();
    } else if (wrongFlashCell >= 0) {
      needsMoreFrames = true;
    }

    // Subtle whole-board recoil on mistake
    let boardShakeX = 0;
    if (useAnim && wrongFlashCell >= 0 && wrongAge < 220) {
      const decay = 1 - wrongAge / 220;
      boardShakeX = Math.sin((wrongAge / 220) * Math.PI * 3) * 2.2 * decay;
      needsMoreFrames = true;
    }
    if (boardShakeX) {
      ctx.translate(boardShakeX, 0);
    }

    // Highlight sets
    const regionSet = new Set<number>();
    if (activeNeighborCell >= 0) {
      for (const nb of game.topo.neighbors[activeNeighborCell]!) regionSet.add(nb.id);
    }
    if (activeFlowerCell >= 0) {
      for (const id of game.topo.flowers[activeFlowerCell]!) regionSet.add(id);
    }
    if (activeLineId >= 0) {
      const line = puzzle.lines[activeLineId];
      if (line) for (const id of line.cells) regionSet.add(id);
    }
    const hintSourceCells = new Set<number>(activeHint?.sourceCells ?? []);
    const hintSourceLines = new Set<number>(activeHint?.sourceLines ?? []);

    // Highlight fade-in factor
    let hlAlpha = 1;
    if (useAnim && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) && highlightAnimStart > 0) {
      const dt = now - highlightAnimStart;
      if (dt < 180) {
        hlAlpha = dt / 180;
        needsMoreFrames = true;
      }
    }

    // 1. Line guide rays behind cells
    const guideLines: number[] = [];
    if (activeLineId >= 0) guideLines.push(activeLineId);
    for (const lid of hintSourceLines) {
      if (!guideLines.includes(lid)) guideLines.push(lid);
    }
    if (guideLines.length > 0) {
      ctx.save();
      ctx.strokeStyle = colBlue;
      ctx.globalAlpha = 0.24 * hlAlpha;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      for (const lid of guideLines) {
        const line = puzzle.lines[lid];
        if (!line || line.cells.length === 0) continue;
        const p0 = cellCenters[line.cells[0]!]!;
        const p1 = cellCenters[line.cells[line.cells.length - 1]!]!;
        const px = p0.x + (p1.x - p0.x) * (0.25 + 0.75 * hlAlpha);
        const py = p0.y + (p1.y - p0.y) * (0.25 + 0.75 * hlAlpha);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Collect post-cell ripple effects so they render cleanly above neighbors
    const ripples: { x: number; y: number; progress: number; color: string; maxGrow: number }[] = [];

    // 2. Draw hex cells
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const winOriginCell = puzzle.cells[winOrigin] ?? puzzle.cells[0];
    let introActive = false;
    let winActive = false;

    for (const c of puzzle.cells) {
      const p = cellCenters[c.id]!;
      const state = game.stateOf(c.id);
      const isDimmed = game.dimmedCells.has(c.id) || (autoDim && game.isCellClueComplete(c.id));
      const isHovered = hoverKind === 'cell' && hoverId === c.id;
      const isWrong = wrongFlashCell === c.id;

      let scaleCell = 1;
      let cellAlpha = 1;
      let offsetX = 0;
      let flashAlpha = 0;

      // Board intro wave
      if (useAnim && introAnimStart > 0) {
        const dist = Hexcells.hexDist(c, { q: 0, r: 0 });
        const delay = dist * 34 + (c.id % 5) * 8;
        const dt = now - introAnimStart - delay;
        if (dt < 0) {
          scaleCell = 0.01;
          cellAlpha = 0;
          introActive = true;
          needsMoreFrames = true;
        } else if (dt < 240) {
          const k = dt / 240;
          // Ease-out back
          const inv = 1 - k;
          scaleCell = 1 - inv * inv * inv * 0.42 + Math.sin(k * Math.PI) * 0.05;
          cellAlpha = Math.min(1, k * 1.4);
          introActive = true;
          needsMoreFrames = true;
        }
      }

      // Per-cell reveal pop + ripple + subtle white sheen
      const rev = revealAnims.get(c.id);
      if (rev) {
        const dt = now - rev.start;
        if (!useAnim || dt >= 340) {
          revealAnims.delete(c.id);
        } else if (dt < 0) {
          needsMoreFrames = true;
        } else {
          if (dt < 220) {
            const k = dt / 220;
            scaleCell *= k < 0.55
              ? 0.78 + (k / 0.55) * 0.29
              : 1.07 - ((k - 0.55) / 0.45) * 0.07;
            flashAlpha = (1 - k) * (rev.kind === 'blue' ? 0.36 : 0.18);
          }
          ripples.push({
            x: p.x,
            y: p.y,
            progress: dt / 340,
            color: rev.kind === 'blue' ? colBlue : colBlackStroke,
            maxGrow: rev.kind === 'blue' ? 11 : 7,
          });
          needsMoreFrames = true;
        }
      }

      // Wrong cell damped shake
      if (useAnim && isWrong && wrongAge < 300) {
        const decay = 1 - wrongAge / 300;
        offsetX = Math.sin((wrongAge / 300) * Math.PI * 5) * 4.5 * decay;
      }

      // Win cascade wave radiating from final clicked cell
      if (useAnim && winAnimStart > 0 && winOriginCell) {
        const dist = Hexcells.hexDist(c, winOriginCell);
        const delay = dist * 55;
        const dt = now - winAnimStart - delay;
        if (dt < 0) {
          winActive = true;
          needsMoreFrames = true;
        } else if (dt < 440) {
          const k = dt / 440;
          scaleCell *= 1 + Math.sin(k * Math.PI) * (c.isBlue ? 0.13 : 0.06);
          if (c.isBlue) {
            flashAlpha = Math.max(flashAlpha, Math.sin(k * Math.PI) * 0.35);
            if (dt < 380) {
              ripples.push({
                x: p.x,
                y: p.y,
                progress: dt / 380,
                color: colBlue,
                maxGrow: 10,
              });
            }
          }
          winActive = true;
          needsMoreFrames = true;
        }
      }

      let fill = colOrange;
      let stroke = colOrangeStroke;
      const lineW = 1.9;

      if (state === 'hidden') {
        fill = isHovered ? colOrangeHover : colOrange;
        stroke = colOrangeStroke;
      } else if (state === 'blue') {
        fill = colBlue;
        stroke = colBlueStroke;
      } else {
        fill = colBlack;
        stroke = colBlackStroke;
      }

      ctx.save();
      ctx.globalAlpha = cellAlpha;
      ctx.translate(p.x + offsetX, p.y);
      if (scaleCell !== 1) ctx.scale(scaleCell, scaleCell);

      hexPath(0, 0, DRAW_R);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      // Smooth red overlay on mistake (fades out gracefully)
      if (isWrong) {
        const redAlpha = Math.max(0, 1 - wrongAge / 600);
        ctx.save();
        ctx.globalAlpha = cellAlpha * redAlpha;
        hexPath(0, 0, DRAW_R);
        ctx.fillStyle = colRed;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#a7281e';
        ctx.stroke();
        ctx.restore();
      }

      // Brief specular sheen on reveal / win
      if (flashAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = cellAlpha * flashAlpha;
        hexPath(0, 0, DRAW_R - 0.5);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
      }

      // Highlight overlays
      if (isHovered && state !== 'hidden' && ((state === 'black' && c.neighborClue) || (state === 'blue' && c.flowerClue !== null))) {
        ctx.save();
        ctx.globalAlpha = cellAlpha * 0.65;
        hexPath(0, 0, DRAW_R - 1);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }
      if (regionSet.has(c.id)) {
        ctx.save();
        ctx.globalAlpha = cellAlpha * hlAlpha;
        hexPath(0, 0, DRAW_R - 1.2);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }
      if (activeFlowerCell === c.id || activeNeighborCell === c.id) {
        hexPath(0, 0, DRAW_R - 1);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      if (hintSourceCells.has(c.id)) {
        hexPath(0, 0, DRAW_R - 1);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = colAccent;
        ctx.stroke();
      }
      if (activeHint && activeHint.cellId === c.id) {
        const pulse = useAnim ? 0.5 + 0.5 * Math.sin(now * 0.0065) : 1;
        if (useAnim) needsMoreFrames = true;
        hexPath(0, 0, DRAW_R - 0.8);
        ctx.lineWidth = 3.2 + pulse * 1.1;
        ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colInk;
        ctx.stroke();

        // Outer breathing pulse ring
        if (useAnim) {
          ctx.save();
          ctx.globalAlpha = (1 - pulse) * 0.55;
          hexPath(0, 0, DRAW_R + 1.5 + pulse * 5.5);
          ctx.lineWidth = 2;
          ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colAccent;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Flower ring & cell clue text
      if (state === 'blue' && c.flowerClue !== null) {
        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.28 : 0.55;
        ctx.setLineDash([3, 2.5]);
        hexPath(0, 0, DRAW_R - 4.4);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.34 : 1;
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(String(c.flowerClue), 0, 0.5);
        ctx.restore();
      } else if (state === 'black') {
        ctx.save();
        if (c.neighborClue) {
          const labelTxt = Hexcells.formatClue(c.neighborClue.count, c.neighborClue.kind);
          ctx.globalAlpha = isDimmed ? 0.32 : 1;
          ctx.fillStyle = '#ffffff';
          ctx.font = (c.neighborClue.kind !== 'plain' ? '700 12.5px' : '700 14.5px') + ' "Segoe UI", system-ui, sans-serif';
          ctx.fillText(labelTxt, 0, 0.5);
        } else {
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
          ctx.fillText('?', 0, 0.5);
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // 3. Draw expanding hex ripples on top of cells
    if (ripples.length > 0) {
      ctx.save();
      for (const rp of ripples) {
        const ease = 1 - Math.pow(1 - rp.progress, 2);
        ctx.globalAlpha = (1 - rp.progress) * 0.65;
        ctx.lineWidth = Math.max(0.8, 2.6 * (1 - rp.progress));
        ctx.strokeStyle = rp.color;
        hexPath(rp.x, rp.y, DRAW_R + ease * rp.maxGrow);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Draw edge line clues
    for (let i = 0; i < puzzle.lines.length; i++) {
      const line = puzzle.lines[i]!;
      const lg = lineGeoms[i]!;
      const isDimmed = game.dimmedLines.has(line.id) || (autoDim && game.isLineComplete(line.id));
      const isActive = activeLineId === line.id || hintSourceLines.has(line.id);
      const isHovered = hoverKind === 'line' && hoverId === line.id;

      ctx.save();
      ctx.globalAlpha = isDimmed ? 0.28 : 1;
      const clueColor = isActive ? colBlue : isHovered ? colAccent : colInk;
      const arrowColor = isActive ? colBlue : isHovered ? colAccent : colMuted;

      // Direction arrow
      const ax = lg.x + Math.cos(lg.angle) * 13.5;
      const ay = lg.y + Math.sin(lg.angle) * 13.5;
      const tipX = ax + Math.cos(lg.angle) * 4.2;
      const tipY = ay + Math.sin(lg.angle) * 4.2;
      const baseX = ax - Math.cos(lg.angle) * 2.4;
      const baseY = ay - Math.sin(lg.angle) * 2.4;
      const px = -Math.sin(lg.angle) * 3.6;
      const py = Math.cos(lg.angle) * 3.6;

      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(baseX + px, baseY + py);
      ctx.lineTo(baseX - px, baseY - py);
      ctx.closePath();
      ctx.fillStyle = arrowColor;
      ctx.fill();

      // Line clue text
      ctx.fillStyle = clueColor;
      ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(Hexcells.formatClue(line.count, line.kind), lg.x, lg.y + 0.5);
      ctx.restore();
    }

    if (introAnimStart > 0 && !introActive) introAnimStart = 0;
    if (winAnimStart > 0 && !winActive) winAnimStart = 0;
    if (needsMoreFrames) scheduleDraw();
  }

  // ---- Hover Tooltip for Clues ----

  function hideTooltip() {
    tooltip.hidden = true;
  }

  function clueTooltipText(kind: 'cell' | 'line' | '', id: number): string {
    if (id < 0 || !kind) return '';
    const h = text();
    const fill = (tpl: string, n: number, found: number) =>
      tpl.replace(/\{n\}/g, String(n)).replace(/\{found\}/g, String(found));

    if (kind === 'line') {
      const line = game.puzzle.lines[id];
      if (!line) return '';
      let found = 0;
      for (const cid of line.cells) {
        if (game.revealed.has(cid) && game.puzzle.cells[cid]!.isBlue) found++;
      }
      const tpl = line.kind === 'contiguous' ? h.tipLineContig
        : line.kind === 'separated' ? h.tipLineSep
        : h.tipLinePlain;
      return fill(tpl, line.count, found);
    }

    const cell = game.puzzle.cells[id];
    if (!cell || !game.revealed.has(id)) return '';
    if (cell.isBlue) {
      if (cell.flowerClue === null) return '';
      let found = 0;
      for (const fid of game.topo.flowers[id]!) {
        if (game.revealed.has(fid) && game.puzzle.cells[fid]!.isBlue) found++;
      }
      return fill(h.tipFlower, cell.flowerClue, found);
    }
    if (!cell.neighborClue) return h.tipNeighborBlank;
    let found = 0;
    for (const nb of game.topo.neighbors[id]!) {
      if (game.revealed.has(nb.id) && game.puzzle.cells[nb.id]!.isBlue) found++;
    }
    const tpl = cell.neighborClue.kind === 'contiguous' ? h.tipNeighborContig
      : cell.neighborClue.kind === 'separated' ? h.tipNeighborSep
      : h.tipNeighborPlain;
    return fill(tpl, cell.neighborClue.count, found);
  }

  function updateTooltip(clientX: number, clientY: number) {
    if (root.hidden || dialog.open || paused || bothDragging || isMobileUI()) {
      hideTooltip();
      return;
    }
    const msg = clueTooltipText(hoverKind, hoverId);
    if (!msg) {
      hideTooltip();
      return;
    }
    tooltip.textContent = msg;
    tooltip.hidden = false;
    const pRect = paper.getBoundingClientRect();
    const rawX = clientX - pRect.left;
    const rawY = clientY - pRect.top;
    const tipW = tooltip.offsetWidth || 220;
    const tipH = tooltip.offsetHeight || 40;
    const pad = 12;
    const clampedX = Math.max(tipW / 2 + pad, Math.min(pRect.width - tipW / 2 - pad, rawX));
    const placeBelow = rawY - tipH - 18 < 6;
    tooltip.classList.toggle('below', placeBelow);
    tooltip.style.left = clampedX.toFixed(1) + 'px';
    tooltip.style.top = (placeBelow ? rawY + 18 : rawY - 14).toFixed(1) + 'px';
  }

  // ---- Player Actions ----

  function clearFeedback() {
    activeHint = null;
    autoOpened = 0;
    wrongFlashCell = -1;
  }

  function actOnCell(id: number, asBlack: boolean) {
    if (paused) { setPaused(false); return; }
    if (game.won || dialog.open) return;
    tick();
    focusCell = id;
    const cell = game.puzzle.cells[id];
    if (!cell) return;

    if (game.revealed.has(id)) {
      if (asBlack) {
        if ((!cell.isBlue && cell.neighborClue) || (cell.isBlue && cell.flowerClue !== null)) {
          game.toggleDimCell(id);
          tone(320);
          scheduleDraw();
          persist();
        }
      } else if (cell.isBlue && cell.flowerClue !== null) {
        activeNeighborCell = -1;
        activeLineId = -1;
        activeFlowerCell = activeFlowerCell === id ? -1 : id;
        highlightAnimStart = performance.now();
        tone(440);
        scheduleDraw();
      } else if (!cell.isBlue && cell.neighborClue) {
        activeFlowerCell = -1;
        activeLineId = -1;
        activeNeighborCell = activeNeighborCell === id ? -1 : id;
        highlightAnimStart = performance.now();
        tone(440);
        scheduleDraw();
      }
      return;
    }

    clearFeedback();
    const prevWon = game.won;
    const res = game.act(id, asBlack ? 'black' : 'blue');
    if (res === 'ok') {
      const now = performance.now();
      const extraOpened = autoReveal ? game.autoRevealSatisfied() : [];
      autoOpened = extraOpened.length;
      if (animEnabled()) {
        revealAnims.set(id, { start: now, kind: asBlack ? 'black' : 'blue' });
        for (let i = 0; i < extraOpened.length; i++) {
          revealAnims.set(extraOpened[i]!, { start: now + (i + 1) * 28, kind: 'black' });
        }
        if (!prevWon && game.won) {
          winAnimStart = now;
          winOrigin = id;
        }
      }
      if (game.won) {
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        tone(660);
        tone(880, 0.13);
      } else {
        tone(asBlack ? 420 : 560);
      }
    } else if (res === 'wrong') {
      wrongFlashCell = id;
      wrongFlashStart = performance.now();
      tone(160);
    }
    render();
    persist();
  }

  function actOnLine(lineId: number, secondary: boolean) {
    if (paused) { setPaused(false); return; }
    if (dialog.open) return;
    const line = game.puzzle.lines[lineId];
    if (!line) return;
    if (secondary) {
      game.toggleDimLine(lineId);
      tone(320);
      scheduleDraw();
      persist();
    } else {
      activeNeighborCell = -1;
      activeFlowerCell = -1;
      activeLineId = activeLineId === lineId ? -1 : lineId;
      highlightAnimStart = performance.now();
      tone(440);
      scheduleDraw();
    }
  }

  // ---- Mouse & Touch Controls (mirrors mines-ui.ts) ----

  let panX = 0;
  let panY = 0;

  function applyPanTransform() {
    board.style.transform = panX || panY ? `translate(${panX}px, ${panY}px)` : '';
  }

  function clampBoardPan() {
    const vpW = viewport.clientWidth;
    const vpH = viewport.clientHeight;
    const bW = board.offsetWidth;
    const bH = board.offsetHeight;
    if (!vpW || !vpH || !bW || !bH) return;
    const keepX = Math.min(72, Math.min(bW, vpW) * 0.25);
    const keepY = Math.min(72, Math.min(bH, vpH) * 0.25);
    const baseLeft = board.offsetLeft - viewport.scrollLeft;
    const baseTop = board.offsetTop - viewport.scrollTop;
    const minPanX = keepX - bW - baseLeft;
    const maxPanX = vpW - keepX - baseLeft;
    const minPanY = keepY - bH - baseTop;
    const maxPanY = vpH - keepY - baseTop;
    panX = Math.max(minPanX, Math.min(maxPanX, panX));
    panY = Math.max(minPanY, Math.min(maxPanY, panY));
    applyPanTransform();
  }

  function panBy(dx: number, dy: number) {
    const prevSL = viewport.scrollLeft;
    const prevST = viewport.scrollTop;
    if (dx !== 0 && panX === 0) viewport.scrollLeft = prevSL - dx;
    if (dy !== 0 && panY === 0) viewport.scrollTop = prevST - dy;
    const consumedX = prevSL - viewport.scrollLeft;
    const consumedY = prevST - viewport.scrollTop;
    const remX = dx - consumedX;
    const remY = dy - consumedY;
    if (remX !== 0 || remY !== 0) {
      panX += remX;
      panY += remY;
      clampBoardPan();
    }
    scheduleDraw();
  }

  function resetMouseState() {
    leftDown = rightDown = bothDragging = false;
    downKind = '';
    downId = downButton = -1;
    viewport.classList.remove('dragging');
  }

  root.oncontextmenu = event => event.preventDefault();
  viewport.addEventListener('mousedown', event => {
    if (paused) {
      event.preventDefault();
      setPaused(false);
      suppressClickUntil = performance.now() + 200;
      return;
    }
    if (performance.now() < suppressMouseUntil) return;
    if (event.button === 0) leftDown = true;
    else if (event.button === 2) rightDown = true;
    else if (event.button === 1) {
      bothDragging = true;
      downKind = '';
      downId = downButton = -1;
      dragX = event.clientX;
      dragY = event.clientY;
      viewport.classList.add('dragging');
      event.preventDefault();
      return;
    } else return;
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
      const hit = hitTestClient(event.clientX, event.clientY);
      downKind = hit.kind;
      downId = hit.id;
      downButton = event.button;
    }
  });

  window.addEventListener('mousemove', event => {
    if (bothDragging) {
      hideTooltip();
      if ((event.buttons & 3) !== 3 && (event.buttons & 4) === 0) {
        bothDragging = false;
        viewport.classList.remove('dragging');
        return;
      }
      panBy(event.clientX - dragX, event.clientY - dragY);
      dragX = event.clientX;
      dragY = event.clientY;
      return;
    }
    if (root.hidden || dialog.open) return;
    const hit = event.target === canvas ? hitTestClient(event.clientX, event.clientY) : { kind: '' as const, id: -1 };
    if (hit.kind !== hoverKind || hit.id !== hoverId) {
      hoverKind = hit.kind;
      hoverId = hit.id;
      const clickable = hit.kind === 'line' || (hit.kind === 'cell' && (
        !game.revealed.has(hit.id) ||
        (game.puzzle.cells[hit.id]!.isBlue && game.puzzle.cells[hit.id]!.flowerClue !== null) ||
        (!game.puzzle.cells[hit.id]!.isBlue && game.puzzle.cells[hit.id]!.neighborClue !== null)
      ));
      canvas.style.cursor = clickable ? 'pointer' : 'default';
      scheduleDraw();
    }
    updateTooltip(event.clientX, event.clientY);
  });

  canvas.addEventListener('mouseleave', () => {
    hideTooltip();
    if (hoverId >= 0) {
      hoverKind = '';
      hoverId = -1;
      canvas.style.cursor = 'default';
      scheduleDraw();
    }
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
      const nowHit = hitTestClient(event.clientX, event.clientY);
      if (nowHit.kind === pressedKind && nowHit.id === pressedId) {
        if (pressedKind === 'cell') {
          const isRight = pressedButton === 2;
          const cell = game.puzzle.cells[pressedId];
          if (cell && game.revealed.has(pressedId)) {
            actOnCell(pressedId, isRight);
          } else {
            const asBlack = isRight ? !tapBlack : modeBlack;
            actOnCell(pressedId, asBlack);
          }
        } else if (pressedKind === 'line') {
          actOnLine(pressedId, pressedButton === 2);
        }
      }
    } else if (pressedId < 0 && event.target === canvas && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0)) {
      activeNeighborCell = -1;
      activeFlowerCell = -1;
      activeLineId = -1;
      scheduleDraw();
    }
  });

  // Tap/click fallback for touch screens
  canvas.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) return;
    const hit = hitTestClient(event.clientX, event.clientY);
    if (hit.kind === 'cell') {
      const cell = game.puzzle.cells[hit.id];
      if (cell && game.revealed.has(hit.id)) actOnCell(hit.id, false);
      else actOnCell(hit.id, modeBlack);
    } else if (hit.kind === 'line') {
      actOnLine(hit.id, false);
    } else if (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) {
      activeNeighborCell = -1;
      activeFlowerCell = -1;
      activeLineId = -1;
      scheduleDraw();
    }
  });

  // ---- Keyboard Pan & Controls (mirrors mines-ui.ts) ----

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
      if (proj <= 4) continue;
      const perp = Math.abs(dx * vy - dy * vx);
      const score = proj + perp * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best >= 0) {
      focusCell = best;
      hoverKind = 'cell';
      hoverId = best;
      scheduleDraw();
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
  new ResizeObserver(() => { if (!root.hidden) scheduleDraw(); }).observe(viewport);

  // ---- Zoom & Pinch (mirrors mines-ui.ts) ----

  function minZoom() {
    if (!isDesktopLayout()) return 1;
    ensureGeometry();
    const fit = Math.min((viewport.clientWidth || 320) / bounds.width, (viewport.clientHeight || 320) / bounds.height);
    return Math.min(1, Math.max(0.45, fit));
  }
  function maxZoom() {
    return isDesktopLayout() ? 3 : 3.5;
  }
  function applyZoom(next: number, clientX?: number, clientY?: number) {
    const clamped = Math.min(maxZoom(), Math.max(minZoom(), next));
    const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
    if (Math.abs(target - zoom) < 0.001 && (target === 1) === (zoom === 1)) return;
    const vRect = viewport.getBoundingClientRect();
    const bRect = board.getBoundingClientRect();
    const cx = vRect.left + viewport.clientWidth / 2;
    const cy = vRect.top + viewport.clientHeight / 2;
    const onBoard = clientX !== undefined && clientY !== undefined &&
      clientX >= bRect.left && clientX <= bRect.right &&
      clientY >= bRect.top && clientY <= bRect.bottom;
    const px = onBoard ? clientX : cx;
    const py = onBoard ? clientY : cy;
    const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
    const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
    zoom = target;
    syncCanvasSize();
    // Return to the default view from either layout so the board is centered again.
    if (zoom === 1) {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      panX = 0;
      panY = 0;
      applyPanTransform();
      scheduleDraw();
      return;
    }
    // The flex-centered board cannot always be repositioned through scrollLeft,
    // so measure its untransformed layout first and move it with pan instead.
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
    panX = 0;
    panY = 0;
    applyPanTransform();
    const baseRect = board.getBoundingClientRect();
    panX = px - (baseRect.left + rx * baseRect.width);
    panY = py - (baseRect.top + ry * baseRect.height);
    clampBoardPan();
    // The transform can introduce scrollbars and re-center the flex layout
    // after the measurement above; correct that shift once so the cursor
    // keeps pointing at the same cell.
    const settled = board.getBoundingClientRect();
    const fixX = px - (settled.left + rx * settled.width);
    const fixY = py - (settled.top + ry * settled.height);
    if (Math.abs(fixX) > 0.5 || Math.abs(fixY) > 0.5) {
      panX += fixX;
      panY += fixY;
      clampBoardPan();
    }
    scheduleDraw();
  }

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
  onBoardHold(viewport, (x, y) => {
    const hit = hitTestClient(x, y);
    if (hit.kind === 'cell') actOnCell(hit.id, game.revealed.has(hit.id) || !modeBlack);
    if (hit.kind === 'line') actOnLine(hit.id, true);
  });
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

  function setPaused(next: boolean) {
    if (next && game.won) return;
    tick();
    paused = next;
    root.classList.toggle('paused', paused);
    label('hexPause', paused ? t.resume : t.pause);
    button('hexPause').setAttribute('aria-pressed', String(paused));
  }

  // ---- Hint, Setup, Settings & Help Dialogs ----

  function triggerHint() {
    if (paused) setPaused(false);
    if (game.won || dialog.open) return;
    tick();
    const d = game.hint();
    if (!d) return;
    clearFeedback();
    activeHint = d;
    activeNeighborCell = -1;
    activeFlowerCell = -1;
    activeLineId = -1;
    focusCell = d.cellId;
    tone(620);
    render();
    // The explanation reserves its own space. Keep a zoomed target in view after resizing.
    syncCanvasSize();
    const p = cellCenters[d.cellId]!;
    const x = (p.x - bounds.minX) * currentScale;
    const y = (p.y - bounds.minY) * currentScale;
    const pad = BASE_R * currentScale;
    if (x - pad < viewport.scrollLeft || x + pad > viewport.scrollLeft + viewport.clientWidth)
      viewport.scrollLeft = x - viewport.clientWidth / 2;
    if (y - pad < viewport.scrollTop || y + pad > viewport.scrollTop + viewport.clientHeight)
      viewport.scrollTop = y - viewport.clientHeight / 2;
    persist();
  }

  function startNew(difficulty: Hexcells.Difficulty, seed?: string) {
    closeModal();
    setPaused(false);
    clearFeedback();
    activeNeighborCell = -1;
    activeFlowerCell = -1;
    activeLineId = -1;
    revealAnims.clear();
    winAnimStart = 0;
    introAnimStart = animEnabled() ? performance.now() : 0;
    hoverKind = '';
    hoverId = -1;
    game = new Hexcells.Game(difficulty, seed);
    elapsed = 0;
    focusCell = 0;
    modeBlack = tapBlack;
    zoom = 1;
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
      tapHelp.textContent = window.matchMedia('(pointer: coarse)').matches
        ? touchActions(tapBlack ? h.black : h.blue, tapBlack ? h.blue : h.black)
        : h.tapHelp
        .replace('{l}', tapBlack ? h.black : h.blue)
        .replace('{r}', tapBlack ? h.blue : h.black);
    }
    blueBtn.onclick = () => { tapBlack = false; modeBlack = false; savePrefs(); syncTap(); render(); };
    blackBtn.onclick = () => { tapBlack = true; modeBlack = true; savePrefs(); syncTap(); render(); };
    group.append(blueBtn, blackBtn);
    const tapHelp = document.createElement('small');
    syncTap();
    box.append(heading, group, tapHelp);

    const revealDivider = document.createElement('hr');
    revealDivider.className = 'settings-divider';
    const revealToggle = document.createElement('label');
    const revealInput = document.createElement('input');
    revealInput.type = 'checkbox';
    revealInput.checked = autoReveal;
    revealInput.onchange = () => {
      autoReveal = revealInput.checked;
      savePrefs();
      if (autoReveal && !game.won) {
        const prevWon = game.won;
        const opened = game.autoRevealSatisfied();
        if (opened.length > 0) {
          clearFeedback();
          autoOpened = opened.length;
          const now = performance.now();
          if (animEnabled()) {
            for (let i = 0; i < opened.length; i++) {
              revealAnims.set(opened[i]!, { start: now + i * 28, kind: 'black' });
            }
            if (!prevWon && game.won) {
              winAnimStart = now;
              winOrigin = opened[opened.length - 1]!;
            }
          }
          if (game.won) { tone(660); tone(880, 0.13); }
          else tone(420);
          persist();
          render();
        }
      }
    };
    revealToggle.append(h.autoReveal, revealInput);
    const revealHelp = document.createElement('small');
    revealHelp.textContent = h.autoRevealHelp;
    box.append(revealDivider, revealToggle, revealHelp);

    const dimDivider = document.createElement('hr');
    dimDivider.className = 'settings-divider';
    const dimToggle = document.createElement('label');
    const dimInput = document.createElement('input');
    dimInput.type = 'checkbox';
    dimInput.checked = autoDim;
    dimInput.onchange = () => {
      autoDim = dimInput.checked;
      savePrefs();
      scheduleDraw();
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

  function resetCurrent() {
    if (!game.started) return;
    closeModal();
    setPaused(false);
    clearFeedback();
    activeNeighborCell = -1;
    activeFlowerCell = -1;
    activeLineId = -1;
    revealAnims.clear();
    winAnimStart = 0;
    introAnimStart = animEnabled() ? performance.now() : 0;
    game.reset();
    elapsed = 0;
    persist();
    render();
  }

  button('hexInfo').onclick = () => {
    const h = text();
    const { difficulty, totalBlue, seed } = game.puzzle;
    showBoardDetails([
      [t.difficulty, t[difficulty]], [h.remaining, game.remainingBlue + ' / ' + totalBlue],
      [h.mistakes, game.mistakes], [h.progress, game.progressCount + ' / ' + game.progressTotal],
    ], seed, modeBlack ? h.black : h.blue, modeBlack ? h.blue : h.black, button('hexRestart'));
    if (portrait.matches) action(t.newGame, configure);
  };
  button('hexSetup').onclick = () => {
    if (portrait.matches) button('hexInfo').click();
    else configure();
  };
  button('hexNew').onclick = button('hexFloatNew').onclick = configure;
  button('hexHint').onclick = triggerHint;
  button('hexRestart').onclick = resetCurrent;
  button('hexOptions').onclick = () => {
    modal(text().settings);
    renderSettings(content);
  };
  button('hexBlue').onclick = () => { modeBlack = false; render(); };
  button('hexBlack').onclick = () => { modeBlack = true; render(); };
  button('hexPause').onclick = () => setPaused(!paused);

  function updateMessage() {
    const h = text();
    overlay.hidden = !game.won && !activeHint && !autoOpened && wrongFlashCell < 0;
    overlay.classList.toggle('hint-only', !game.won);
    overlay.classList.toggle('err', wrongFlashCell >= 0);
    const auto = autoOpened ? h.hintAuto.replace('{n}', String(autoOpened)) : '';
    if (game.won) {
      outcomeEl.textContent = game.mistakes === 0
        ? h.win
        : h.winWithMistakes.replace('{n}', String(game.mistakes));
      if (auto) outcomeEl.textContent += ' ' + auto;
    } else if (wrongFlashCell >= 0) {
      outcomeEl.textContent = h.wrongMove;
    } else if (activeHint) {
      outcomeEl.textContent = explainHexcellsHint(activeHint, document.documentElement.lang as Locale);
    } else {
      outcomeEl.textContent = auto;
    }
  }

  function render() {
    const h = text();
    canvas.setAttribute('aria-label', h.board);
    root.classList.toggle('no-anim', !animations);
    root.classList.toggle('paused', paused);

    setDifficultyLabel(get('#hexSetup span'), t[game.puzzle.difficulty], t[game.puzzle.difficulty] + ' · ' + game.puzzle.seed);
    label('hexSetup', h.setup);
    label('hexInfo', t.boardInfo);
    label('hexHint', h.hint + ' (H)');
    button('hexHint').disabled = game.won;
    label('hexRestart', h.reset);
    button('hexRestart').disabled = !game.started;
    label('hexOptions', h.settings);

    get('#hexRemaining').textContent = String(game.remainingBlue);
    get('#hexRemainingLabel').textContent = h.remaining;
    const errEl = get('#hexMistakes');
    errEl.textContent = String(game.mistakes);
    errEl.classList.toggle('has-err', game.mistakes > 0);
    get('#hexMistakesLabel').textContent = h.mistakes;

    get('#hexBlue span:last-child').textContent = h.blue;
    get('#hexBlack span:last-child').textContent = h.black;
    button('hexBlue').setAttribute('aria-pressed', String(!modeBlack));
    button('hexBlack').setAttribute('aria-pressed', String(modeBlack));
    label('hexNew', t.newGame);
    get('#hexNew span').textContent = t.newGame;
    get('#hexFloatNew span').textContent = t.newGame;
    label('hexPause', paused ? t.resume : t.pause);
    button('hexPause').disabled = game.won;

    updateMessage();

    showTime();
    scheduleDraw();
  }

  function preview() {
    const wrap = document.createElement('div');
    wrap.className = 'preview hex-preview';
    wrap.setAttribute('aria-hidden', 'true');
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 220;
    const pctx = c.getContext('2d');
    if (pctx) {
      pctx.translate(120, 110);
      pctx.lineJoin = 'round';
      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      const items: readonly { q: number; r: number; fill: string; stroke: string; text?: string }[] = [
        { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
        { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
        { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2' },
        { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
        { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
        { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
        { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
      ];
      for (const item of items) {
        const pt = Hexcells.axialToPixel(item.q, item.r, 34);
        pctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const x = pt.x + 30.5 * Math.cos(a);
          const y = pt.y + 30.5 * Math.sin(a);
          if (i === 0) pctx.moveTo(x, y);
          else pctx.lineTo(x, y);
        }
        pctx.closePath();
        pctx.fillStyle = item.fill;
        pctx.fill();
        pctx.lineWidth = 2.6;
        pctx.strokeStyle = item.stroke;
        pctx.stroke();
        if (item.text) {
          pctx.fillStyle = '#ffffff';
          pctx.font = (item.text.length > 1 ? '700 17px' : '700 20px') + ' "Segoe UI", system-ui, sans-serif';
          pctx.fillText(item.text, pt.x, pt.y + 1);
        }
      }
    }
    wrap.append(c);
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
      if (!entered) {
        entered = true;
        if (animEnabled()) introAnimStart = performance.now();
      }
      render();
    },
    leave() {
      entered = false;
      hideTooltip();
      tick();
      resetMouseState();
      stopPan();
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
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
    newGame: configure,
    settings: renderSettings,
  };
}

registerBundle('hexcells', () => [hexcellsGame()]);
