import fs from 'node:fs';
import { runInNewContext } from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BUNDLES } from './bundles.mjs';
import { wasmPath } from './cube-paths.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = process.cwd();

const compilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.None,
  strict: true,
  removeComments: false,
};

function transpile(rel) {
  const abs = path.join(ROOT, rel);
  const source = fs.readFileSync(abs, 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions,
    fileName: rel,
    reportDiagnostics: true,
  });
  if (result.diagnostics && result.diagnostics.length > 0) {
    const msg = result.diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
    throw new Error(`Transpile error in ${rel}:\n${msg}`);
  }
  const name = generatorModules.get(rel);
  const code = name
    ? `var ${name} = PuzzleGeneration.define(function () {\n${result.outputText}\nreturn ${name};\n});`
    : result.outputText;
  return `// --- ${rel} ---\n${code}`;
}

const generatorModules = new Map([
  ['src/puzzle-core.ts', 'PuzzleCore'], ['src/filling.ts', 'Filling'],
  ['src/islands.ts', 'Islands'], ['src/tracks.ts', 'Tracks'],
]);
const compiled = new Map();
for (const bundle of BUNDLES) {
  const parts = bundle.files.map(file => {
    if (!compiled.has(file)) compiled.set(file, transpile(file));
    return compiled.get(file);
  });
  const outPath = path.join(ROOT, bundle.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let prefix = '';
  if (bundle.worker) {
    if (!fs.existsSync(wasmPath)) {
      throw new Error(`魔方求解 WASM 未找到：${wasmPath}\n请先运行 npm run build:wasm（需要 Rust 工具链与 wasm32-unknown-unknown target）。`);
    }
    // Compile the fixed piece/rotation tables once. A solve worker never
    // needs to construct 3D adapters, meshes or notation parsers at startup.
    const models = runInNewContext(bundle.models.map(transpile).join('\n') + '\nCubePolyData.tables()');
    // Inline the module so the worker stays a single self-contained script (file:// friendly).
    const base64 = fs.readFileSync(wasmPath).toString('base64');
    prefix = `const CUBE_MODELS = ${JSON.stringify(models)};\nconst CUBE_WASM_BASE64 = ${JSON.stringify(base64)};\n`;
  }
  const code = `"use strict";\n${prefix}${parts.join('\n')}`;
  // A classic script can supply the worker source even when opened via file://.
  fs.writeFileSync(outPath, bundle.worker ? `function cubeWorkerMain() {\n${code}\nNxSolver.install();\n}\n` : code, 'utf8');
}

// Run the same compiled engines in VM tests without booting the browser UI.
const testRoot = path.join(ROOT, 'dist/test');
fs.mkdirSync(testRoot, { recursive: true });
const browserOnly = new Set([
  'src/settings.ts', 'src/shell.ts', 'src/main.ts', 'src/game.ts', 'src/puzzle-shell.ts',
  'src/cube-setup.ts', 'src/cube-client.ts', 'src/cube-solver.ts',
]);
const engines = [...compiled].filter(([file]) => !browserOnly.has(file) && !/-(ui|view)\.ts$/.test(file));
fs.writeFileSync(path.join(testRoot, 'engines.js'), engines.map(([, code]) => code).join('\n'));
fs.writeFileSync(path.join(testRoot, 'settings.js'), compiled.get('src/settings.ts'));
