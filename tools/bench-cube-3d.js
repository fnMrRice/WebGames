// Browser-side measurement of the built game. One actual WebGL render per
// distinct animation tick counts as a frame, even on displays above 60 Hz.
(async () => {
  const query = new URLSearchParams(location.search);
  const seconds = Math.min(30, Math.max(1, Number(query.get('seconds')) || 2.5));
  const cases = [
    ['3', 'cube', 3], ['7', 'cube', 7], ['11', 'cube', 11], ['17', 'cube', 17],
    ['17a', 'cube', 17], ['gearball', 'gearball'], ['megaminx', 'megaminx'],
    ['morph5', 'mastermorphix', 5, 'morphOrder'], ['pyra5', 'pyraminx', 5, 'pyraOrder'],
    ['sq6', 'sq1', 6, 'sq1Layers'], ['gear', 'gear'], ['gearcyl', 'gearcyl'],
    ['mirror', 'mirror'], ['skewb', 'skewb'], ['sq0', 'sq0'], ['sq2', 'sq2'], ['ssq', 'ssq'],
  ];
  const names = query.get('cases')?.split(',');
  const selected = names ? cases.filter(([name]) => names.includes(name)) : cases;
  if (!selected.length) throw Error('Unknown cases');
  const box = document.querySelector('iframe'), status = document.querySelector('#status');
  const out = document.querySelector('pre');
  const line = values => { out.textContent += values.join('\t') + '\n'; };
  const percentile = (xs, p = .95) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1] ?? 0;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  let renderer, recording, hidden = false, incomplete = 0;
  document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
  window.watchRenderer = (instance, win) => {
    let tick;
    const raf = win.requestAnimationFrame.bind(win);
    win.requestAnimationFrame = fn => raf(t => {
      tick = t;
      const before = performance.now();
      const count = win.document.getElementById('cubeCount');
      const initial = count?.textContent;
      fn(t);
      if (recording && recording.at(-1)?.t === t) {
        const row = recording.at(-1);
        row.cpu += performance.now() - before;
        row.turnEnd ||= initial !== count?.textContent;
      }
      tick = undefined;
    });
    const render = instance.render.bind(instance);
    instance.render = (...args) => {
      renderer = instance;
      const start = performance.now();
      render(...args);
      if (!recording || tick === undefined) return;
      if (recording.at(-1)?.t !== tick) {
        const { calls, triangles } = instance.info.render;
        recording.push({ t: tick, cpu: 0, render: 0, calls, triangles, turnEnd: false });
      }
      recording.at(-1).render += performance.now() - start;
    };
  };
  function report(name, mode, canvas) {
    if (hidden || document.hidden) throw Error('页面在后台，结果无效，请在前台重新运行');
    const rows = recording;
    recording = null;
    if (rows.length < 3) {
      incomplete++;
      line([name, mode, '有效帧不足，请单独复测']);
      return;
    }
    const dt = rows.slice(1).map((r, i) => r.t - rows[i].t);
    const slow = dt.flatMap((ms, i) => ms > 25 ? [rows[i]] : []);
    const fps = 1000 * dt.length / (rows.at(-1).t - rows[0].t);
    const cpu = rows.filter(r => !r.turnEnd).map(r => r.cpu);
    const ends = rows.filter(r => r.turnEnd).map(r => r.cpu);
    const ms = n => n.toFixed(2);
    line([name, mode, canvas.width + 'x' + canvas.height, rows.length, fps.toFixed(1),
      ms(percentile(dt)), ms(Math.max(...dt)), slow.length,
      ms(percentile(cpu)), ms(percentile(ends)), ms(percentile(rows.map(r => r.render))),
      percentile(rows.map(r => r.calls)), percentile(rows.map(r => r.triangles)),
      slow.filter(r => r.turnEnd).length, ms(Math.max(0, ...slow.map(r => r.cpu)))]);
  }
  const submit = (doc, alg) => {
    doc.querySelector('#cubeCommand').value = alg;
    doc.querySelector('#cubeForm').requestSubmit();
    const err = doc.querySelector('#cubeError').textContent;
    if (err || !doc.querySelector('#cubeRun').disabled) throw Error(err || 'Animation did not start');
  };
  const set = (k, v) => localStorage.setItem('mountain.cube.' + k, JSON.stringify(v));
  set('speed', 2);
  set('lock', true);
  const idle = [];
  for (let i = 0; i < 22; i++) idle.push(await frame());
  line(['idle_hz', (21000 / (idle.at(-1) - idle[0])).toFixed(1), 'dpr', devicePixelRatio, 'seconds', seconds]);
  for (const [name, id, size, key] of selected) {
    status.textContent = name + ' 加载中，请保持此页可见';
    if (key) set(key, size);
    if (id === 'cube') set('order', { n: size, arrows: name === '17a' });
    const sq = id.includes('sq');
    const first = sq ? '/' : 'R';
    const hash = '#' + id + '?start=' + encodeURIComponent(first) + (id === 'cube'
      ? '&size=' + size + '&mode=' + (name === '17a' ? 'arrows' : 'plain') : '');
    // Keep the game's two WebGL contexts alive across all models just as
    // normal lobby navigation does. A new iframe per test can exhaust them.
    if (renderer) {
      renderer = undefined;
      box.contentWindow.location.hash = hash;
    } else {
      box.src = '/index.html' + hash;
    }
    const deadline = performance.now() + 15000;
    while (!renderer) {
      if (performance.now() > deadline) throw Error('WebGL2 unavailable or failed to load ' + name);
      await frame();
    }
    const canvas = renderer.domElement, doc = canvas.ownerDocument;
    const gl = renderer.getContext();
    if (gl.isContextLost()) throw Error('Lost WebGL context');
    doc.querySelector('#cubeView').click();
    if (name === selected[0][0]) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      line([ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        'multi_draw', !!gl.getExtension('WEBGL_multi_draw')]);
      line(['case', 'mode', 'pixels', 'frames', 'fps', 'p95_ms', 'max_ms', '>25ms', 'cpu95', 'end95', 'draw95',
        'calls', 'tris', 'slow_after_end', 'slow_cpu_max']);
    }
    if (size && doc.querySelector('#cubeOrder').value !== String(size)) throw Error('Wrong order ' + name);
    if (doc.querySelector('#cubeError').textContent) throw Error(doc.querySelector('#cubeError').textContent);
    const run = doc.querySelector('#cubeRun');
    const alg = sq ? '/ (3,-3) / (-3,3)' : id === 'skewb' || id === 'pyraminx' ? "R U L B'" :
      id === 'cube' && size > 3 ? "Rw U 2F D' L B" : "R U F R' U' F'";
    submit(doc, sq ? '/' : "R'");
    while (run.disabled) await frame();
    // Generated pointer events cannot acquire OS capture. They are delivered
    // to the same canvas for the entire drag, including the lost-capture event.
    const pointer = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
      pointerId: 3, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true,
    }));
    canvas.setPointerCapture = () => {};
    pointer('pointerdown', 128, 180);
    status.textContent = name + ' 拖动视角';
    let t = await frame(), start = t;
    while (t - start < seconds * 1000 + 350) {
      if (!recording && t - start >= 350) recording = [];
      for (let j = 0; j < 3; j++) {
        const a = (t - start + j * 3) * .003;
        pointer('pointermove', 300 + 165 * Math.sin(a), 220 + 86 * Math.sin(a * 1.5));
      }
      t = await frame();
    }
    pointer('lostpointercapture', 128, 180);
    await frame();
    report(name, 'drag', canvas);
    status.textContent = name + ' 连续转动';
    const turns = Math.ceil(seconds * 1000 / 115);
    const tokens = alg.split(' ');
    const commands = Array.from({ length: turns }, (_, i) => tokens[i % tokens.length]);
    recording = [];
    submit(doc, commands.join(' '));
    while (run.disabled) await frame();
    report(name, 'turn', canvas);
  }
  box.remove();
  status.textContent = '完成 ' + selected.length + ' 组 WebGL 测试' + (incomplete ? '，' + incomplete + ' 项有效帧不足' : '');
})().catch(e => { document.querySelector('#status').textContent = '测试失败 ' + e.message; });
