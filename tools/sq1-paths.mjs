import path from 'node:path';

const crateDir = path.resolve('wasm', 'sq1-tnoodle');
export const manifest = path.join(crateDir, 'Cargo.toml');
export const targetDir = path.join(crateDir, 'target');
export const wasmTarget = 'wasm32-unknown-unknown';
export const wasmPath = path.join(targetDir, wasmTarget, 'release', 'sq1_tnoodle.wasm');
