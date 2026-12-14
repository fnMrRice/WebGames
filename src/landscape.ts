const landscapes = {
  forest: ['#e0eee8','#fff9e8','#f7c477','#e9f3e9','#bed8ce','#c4dacf','#a1c4b9','#72a79b','#48877d','#27665f','#154e48'],
  coast: ['#d1e9ff','#fffbe9','#ffd688','#dcf6fa','#94cde0','#bfdbe8','#92c4da','#6da8ca','#4382a8','#285b88','#174566'],
  dusk: ['#efd8e4','#ffe7ca','#fff2ba','#ffe4c8','#dfa4a4','#edbda9','#d59390','#b27682','#905b72','#6f4664','#4f354f'],
  night: ['#101e3d','#556684','#ffedbf','#617697','#243757','#475e80','#394e70','#293e62','#1d3150','#142745','#09182f']
} as const;

// A seeded landscape stays in the same place when changing the palette.
function paint(canvas: HTMLCanvasElement, theme: Theme) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  const w = innerWidth, h = innerHeight, scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  const [sky, mist, sun, lake, water, ...inks] = landscapes[theme];
  let seed = 761;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const gradient = (y: number, end: number, a: string, b: string) => {
    const g = ctx.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };
  const horizon = h * .76;
  ctx.fillStyle = gradient(0, h * .54, sky, mist);
  ctx.fillRect(0, 0, w, h);
  if (theme === 'night') {
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = random() < .4 ? '#ffffffbb' : '#ffffff55';
      ctx.fillRect(random() * w, random() * h * .42, 1.6, 1.6);
    }
    seed = 761;
  }
  const sx = w - Math.max(65, (w - Math.min(910, w * .84)) * .24);
  const sy = h * .235;
  const radius = Math.min(w * .041, h * .057);
  const glow = ctx.createRadialGradient(sx, sy, radius, sx, sy, radius * 4);
  glow.addColorStop(0, sun + '50');
  glow.addColorStop(1, sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = gradient(sy - radius, sy + radius, sun, sun + '60');
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = theme === 'night' ? sun : inks[4]!;
  for (const [dx, dy, size] of [[.08,.253,1],[.104,.241,.66],[.13,.28,.48],[.112,.29,.81],[.066,.29,.48]] as const) {
    ctx.save();
    ctx.translate(dx * w, dy * h);
    ctx.scale(size, size);
    ctx.rotate(-.27 + random() * .5);
    ctx.fill(new Path2D('M-13 -5 Q-3 -4 0 0 Q5 -5 14 -4 Q4 -2 0 3 Q-6 -3 -13 -5'));
    ctx.restore();
  }

  // Rough, asymmetric silhouettes built from many overlapping tiers of needles.
  function pine(x: number, y: number, height: number, ink: string) {
    ctx.fillStyle = ink;
    const top = y - height, width = height * (.105 + random() * .09);
    ctx.fillRect(x - width * .045, top, width * .09, height);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const ratio = k / 10;
      const base = top + height * (.16 + .073 * k);
      for (const sign of [-1, 1]) {
        const r = sign * width * (.12 + ratio) * (.56 + random() * .6);
        ctx.moveTo(x, base - height * .17);
        for (let j = 1; j <= 7; j++) {
          ctx.lineTo(x + j * r / 7, base - height * (.17 * (1-j/7) ** 1.6 + random() * .035));
        }
        for (let j = 7; j >= 0; j--) ctx.lineTo(x + j * r / 7, base + random() * height * .045);
      }
    }
    ctx.fill();
  }
  const ridge = (depth: number, edge: number, center: number, variation: number, tree: number) => {
    const ink = inks[depth]!;
    const waves = Array.from({length: 10}, (_, i) => ({
      phase: random() * Math.PI * 2, freq: (1.96 ** i) * (14 + random() * 9), weight: .58 ** i
    }));
    const points: number[] = [];
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= w; x++) {
      const t = x/w;
      let dy = 0;
      for (const wave of waves) dy += Math.sin(t * wave.freq + wave.phase) * wave.weight;
      const y = h * (edge + (center-edge) * Math.sin(t * Math.PI) + dy * variation);
      points.push(y);
      ctx.lineTo(x, Math.min(horizon, y));
    }
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fillStyle = gradient(h * (edge - variation), h * (edge + .22), ink, depth < 4 ? mist : inks[2]!);
    ctx.fill();
    if (tree) {
      for (let x = 0; x < w; x += 2 + Math.floor(random() * tree * .22)) {
        const y = points[x]!;
        if (y < horizon) pine(x, y + 2, tree * (.25 + random()), ink);
      }
    }
  };
  ridge(0,.37,.58,.041,0);
  ridge(1,.44,.7,.038,0);
  ridge(2,.52,.79,.032,8);
  ridge(3,.59,.87,.027,16);
  ridge(4,.70,.91,.019,34);
  ctx.fillStyle = gradient(horizon, h, lake, water);
  ctx.fillRect(0, horizon, w, h - horizon);
  // Reflect the mountains in horizontal strips with a rippled shoreline.
  ctx.globalAlpha = .27;
  for (let y = 1; y < h - horizon; y += 2) {
    const sway = (random() - .5) * y * .34;
    ctx.drawImage(canvas, 0, (horizon - y * 1.4) * scale, canvas.width, 2 * scale,
      sway, horizon + y, w, 2);
  }
  ctx.globalAlpha = 1;
  for (let j = 0; j < w * 1.1; j++) {
    const y = random() * (h - horizon), x = random() * w;
    ctx.fillStyle = Math.abs(x-sx) < radius * (.4 + random()) ? sun + 'aa' : random() < .7 ? lake+'aa' : inks[2]+'44';
    ctx.fillRect(x, horizon+y, random()*48, random()*1.6);
  }
  // A skiff and its reflection.
  if (w > 800) {
    ctx.save();
    ctx.translate(w * .864, h * .872);
    const z = Math.min(1.15, w / 1380);
    ctx.scale(z, z);
    const skiff = new Path2D('M-40 -8 Q-8 -2 42 -9 Q36 -2 23 0 L-23 0 Q-32 -1 -40 -8 M-15 -5 L-14 -13 Q-6 -22 11 -16 L16 -6 Z M22 -6 L22 -17 L19 -18 L24 -22 L29 -18 L26 -17 L27 -7 Z');
    ctx.fillStyle = inks[5]!;
    ctx.fill(skiff);
    ctx.strokeStyle = inks[5]!;
    ctx.beginPath(); ctx.moveTo(20,-16); ctx.lineTo(42,3); ctx.stroke();
    ctx.scale(1,-.62);
    ctx.globalAlpha = .22;
    ctx.fill(skiff);
    ctx.restore();
  }
  for (const side of [0,1]) {
    ctx.save();
    if (side) { ctx.translate(w,0); ctx.scale(-1,1); }
    const width = Math.min(w * (side ? .166 : .285), h * .52);
    for (let k = 0; k < 2; k++) {
      const ink = inks[4 + k]!;
      const shore = (x: number) => h * ((side ? .94 : .845) + k * .075 + (x/width)**.78 * .16) + 4*Math.sin(x*.06);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(0,h);
      for (let x = 0; x < width; x++) ctx.lineTo(x, shore(x)+random()*3);
      ctx.lineTo(width, h); ctx.fill();
      for (let x = 0; x < width; x += 3 + random()*11) {
        const height = (.05 + random() ** 2 * .23) * h * (1-x/width) ** 1.4;
        pine(x, shore(x)+8, height, ink);
      }
    }
    pine(width*.15,h*(side ? 1.03 : .945), h*(side ? .24 : .33), inks[5]!);
    ctx.restore();
  }
  // Fine paper grain.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 160;
  const brush = tile.getContext('2d')!;
  const pixels = brush.createImageData(160,160);
  for (let j = 0; j < pixels.data.length; j += 4) {
    pixels.data[j] = pixels.data[j+1] = pixels.data[j+2] = random()*255;
    pixels.data[j+3] = 11;
  }
  brush.putImageData(pixels,0,0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!;
  ctx.fillRect(0,0,w,h);
}
