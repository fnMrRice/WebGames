import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { manifest, targetDir, wasmPath, wasmTarget } from './cube-paths.mjs';

const cargoName = process.platform === 'win32' ? 'cargo.exe' : 'cargo';

function findCargo() {
  const cargoHome = process.env.CARGO_HOME || path.join(os.homedir(), '.cargo');
  const candidates = [cargoName, path.join(cargoHome, 'bin', cargoName)];
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (!probe.error && probe.status === 0) return candidate;
  }
  return null;
}

const engines = ['min2phase', 'sq12phase'];
if (engines.some(name => !fs.existsSync('third_party/tnoodle-rs/crates/tnoodle-rs/src/' + name + '/mod.rs'))) {
  console.error('缺少 TNoodle 求解器源码。请先运行 git submodule update --init --recursive。');
  process.exit(1);
}

const cargo = findCargo();
if (!cargo) {
  console.error('未找到 Cargo。请先安装 Rust 工具链（https://rustup.rs），再运行 npm run build:wasm。');
  process.exit(1);
}

const build = spawnSync(cargo, [
  'build',
  '--manifest-path', manifest,
  '--target', wasmTarget,
  '--target-dir', targetDir,
  '--release',
  '--locked',
], { stdio: 'inherit' });

if (build.error) {
  console.error(`无法启动 Cargo：${build.error.message}`);
  process.exit(1);
}
if (build.status !== 0) {
  console.error('魔方求解 WASM 编译失败。请确认已安装 wasm32 目标：rustup target add wasm32-unknown-unknown');
  process.exit(build.status ?? 1);
}
if (!fs.existsSync(wasmPath)) {
  console.error(`魔方求解 WASM 编译完成但未找到产物：${wasmPath}`);
  process.exit(1);
}
console.log(`魔方求解 WASM：${fs.statSync(wasmPath).size} 字节（构建时将内联进 cube-worker）`);
