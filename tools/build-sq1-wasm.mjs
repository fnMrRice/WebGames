import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const manifest = path.join(ROOT, 'wasm', 'sq1-tnoodle', 'Cargo.toml');
const target = path.join(ROOT, 'wasm', 'sq1-tnoodle', 'target', 'wasm32-unknown-unknown', 'release', 'sq1_tnoodle.wasm');
const cargoName = process.platform === 'win32' ? 'cargo.exe' : 'cargo';

function findCargo() {
  const candidates = [cargoName, path.join(os.homedir(), '.cargo', 'bin', cargoName)];
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (!probe.error && probe.status === 0) return candidate;
  }
  return null;
}

const cargo = findCargo();
if (!cargo) {
  console.error('未找到 Cargo。请先安装 Rust 工具链（https://rustup.rs），再运行 npm run build:wasm。');
  process.exit(1);
}

const build = spawnSync(cargo, [
  'build',
  '--manifest-path', manifest,
  '--target', 'wasm32-unknown-unknown',
  '--release',
  '--locked',
], { stdio: 'inherit', cwd: ROOT });

if (build.error) {
  console.error(`无法启动 Cargo：${build.error.message}`);
  process.exit(1);
}
if (build.status !== 0) {
  console.error('SQ-1 WASM 编译失败。请确认已安装 wasm32 目标：rustup target add wasm32-unknown-unknown');
  process.exit(build.status ?? 1);
}
if (!fs.existsSync(target)) {
  console.error(`SQ-1 WASM 编译完成但未找到产物：${target}`);
  process.exit(1);
}
console.log(`SQ-1 WASM：${fs.statSync(target).size} 字节（构建时将内联进 cube-worker）`);
