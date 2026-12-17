// Builds third-party runtime assets for the Rubik's cube game into dist/vendor/.
//   dist/vendor/three.min.js       – tree-shaken three.js subset exposed as the global `THREE`
//   dist/vendor/cube-solver.js     – cubejs (Kociemba two-phase) + a Web Worker message handler
// Run with `npm run vendor`; outputs are committed so `npm run build` does not need esbuild.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'dist/vendor');
fs.mkdirSync(OUT, { recursive: true });

const THREE_EXPORTS = [
  'Vector2', 'Vector3', 'Euler', 'Quaternion', 'Matrix4', 'Color', 'Group', 'Scene', 'PerspectiveCamera',
  'BufferGeometry', 'Float32BufferAttribute', 'BoxGeometry', 'PlaneGeometry', 'Shape',
  'ShapeGeometry', 'MeshStandardMaterial', 'MeshLambertMaterial', 'Mesh', 'InstancedMesh',
  'AmbientLight', 'DirectionalLight', 'Raycaster', 'WebGLRenderer',
];
const threeVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/three/package.json'), 'utf8')).version;
await esbuild.build({
  stdin: {
    contents: `export { ${THREE_EXPORTS.join(', ')} } from 'three';
      export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';`,
    resolveDir: ROOT,
    loader: 'js',
  },
  bundle: true,
  format: 'iife',
  globalName: 'THREE',
  minify: true,
  target: 'es2020',
  legalComments: 'none',
  banner: { js: `/* three.js r${threeVersion.split('.')[1]} subset | https://threejs.org
${fs.readFileSync('node_modules/three/LICENSE', 'utf8')} */` },
  outfile: path.join(OUT, 'three.min.js'),
});

const cubeDir = path.dirname(require.resolve('cubejs/package.json'));
const cubeVersion = require('cubejs/package.json').version;
const handler = `
(function () {
  var isWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
  if (!isWorker) return;
  var ready = false;
  function ensure() { if (!ready) { Cube.initSolver(); ready = true; } }
  self.onmessage = function (event) {
    var data = event.data || {};
    try {
      if (data.cmd === 'init') {
        ensure();
        self.postMessage({ id: data.id, ok: true });
      } else if (data.cmd === 'solve') {
        ensure();
        var cube = Cube.fromString(data.facelets);
        self.postMessage({ id: data.id, ok: true, solution: cube.isSolved() ? '' : cube.solve() });
      }
    } catch (err) {
      self.postMessage({ id: data.id, ok: false, error: String(err && err.message || err) });
    }
  };
})();
`;
const solver = [
  `/* cube.js v${cubeVersion} (Kociemba two-phase solver) | https://github.com/ldez/cubejs
${fs.readFileSync(path.join(cubeDir, 'LICENSE'), 'utf8')} */`,
  fs.readFileSync(path.join(cubeDir, 'lib/cube.js'), 'utf8'),
  fs.readFileSync(path.join(cubeDir, 'lib/solve.js'), 'utf8'),
  handler,
].join('\n');
// A local file cannot reliably start a worker from another file: URL.
// Load this as a classic script, then create the worker from its source.
fs.writeFileSync(path.join(OUT, 'cube-solver.js'), `function cubeSolverWorker() {\n${solver}\n}\n`, 'utf8');

for (const name of ['three.min.js', 'cube-solver.js']) {
  console.log(`dist/vendor/${name}: ${(fs.statSync(path.join(OUT, name)).size / 1024).toFixed(1)} KiB`);
}
