// Isolate benchmark saves on a fresh loopback origin. No production hooks.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const assets = new Map();
for (const file of ['index.html', 'dist/core.js', 'dist/games/cube.js', 'dist/vendor/three.min.js',
  'static/styles/style.css', 'static/styles/cube.css', 'tools/bench-cube-3d.js']) {
  assets.set('/' + file, readFileSync(file, 'utf8'));
}
// Attach the observer before the view constructs its renderer. The shaders,
// geometry, input handlers, turn queue, persistence and UI all run normally.
const three = '/dist/vendor/three.min.js';
assets.set(three, assets.get(three) + `
if (parent !== window && parent.watchRenderer) {
  THREE = { ...THREE, WebGLRenderer: class extends THREE.WebGLRenderer {
    constructor(options) { super(options); parent.watchRenderer(this, window); }
  } };
}`);
assets.set('/', `<!doctype html><meta charset="utf-8"><title>魔方 3D 帧率</title>
<style>
body{margin:0;background:#101621;color:#eaf4f8;font:14px system-ui}
main{padding:12px}iframe{border:0;display:block}pre{font:13px/1.6 monospace}
</style>
<main><strong id="status">请保持页面可见</strong></main>
<iframe width="1120" height="760" title="魔方帧率测试"></iframe>
<main><pre></pre></main><script src="/tools/bench-cube-3d.js"></script>`);
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  const body = assets.get(path);
  if (!body) { res.writeHead(404).end(); return; }
  const mime = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html';
  res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Frame-Options': 'SAMEORIGIN', 'Cross-Origin-Resource-Policy': 'same-origin' });
  res.end(body);
});
server.listen(0, '127.0.0.1', () => console.log('打开 http://127.0.0.1:' + server.address().port + '/ 进行 WebGL 测试，按 Ctrl+C 退出。'));
