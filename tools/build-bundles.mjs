import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BUNDLES } from './bundles.mjs';
import { wasmPath } from './sq1-paths.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = process.cwd();

const compilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.None,
  strict: true,
  removeComments: false,
};

for (const bundle of BUNDLES) {
  const parts = [];
  for (const rel of bundle.files) {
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
    parts.push(`// --- ${rel} ---\n${result.outputText}`);
  }
  const outPath = path.join(ROOT, bundle.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let prefix = '';
  if (bundle.worker) {
    if (!fs.existsSync(wasmPath)) {
      throw new Error(`SQ-1 WASM 未找到：${wasmPath}\n请先运行 npm run build:wasm（需要 Rust 工具链与 wasm32-unknown-unknown target）。`);
    }
    // Inline the module so the worker stays a single self-contained script (file:// friendly).
    const base64 = fs.readFileSync(wasmPath).toString('base64');
    prefix = `const SQ1_TNOODLE_WASM_BASE64 = ${JSON.stringify(base64)};\n`;
  }
  const code = `"use strict";\n${prefix}${parts.join('\n')}`;
  // A classic script can supply the worker source even when opened via file://.
  fs.writeFileSync(outPath, bundle.worker ? `function cubeWorkerMain() {\n${code}\nNxSolver.install();\n}\n` : code, 'utf8');
}
