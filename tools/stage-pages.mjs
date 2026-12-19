import { execSync } from 'node:child_process';
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path';
import { BUNDLES } from './bundles.mjs';

const outDir = resolve(process.argv[2] ?? 'pages-dist');
const now = new Date();
const timestamp = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);

function resolveCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'local';
  }
}

const commit = resolveCommit();
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
const version = process.env.APP_VERSION?.trim() || `${pkgVersion}-${commit}-${timestamp}`;

const rawHtml = readFileSync('index.html', 'utf8');
// Ship only the current bundles. Old builds may have left unrelated files in dist/.
const localAssets = new Set([
  'LICENSE',
  'third_party/tnoodle-rs/LICENSE',
  ...BUNDLES.map(bundle => bundle.out),
  'dist/vendor/three.min.js',
  'dist/vendor/cube-solver.js',
  ...readdirSync('static/styles', { recursive: true })
    .filter(name => name.endsWith('.css'))
    .map(name => join('static/styles', name)),
].map(normalize));

function isLocalAsset(url) {
  return !/^(?:[a-z]+:|\/\/|#|data:)/i.test(url);
}

function stampAsset(match, prefix, url, suffix) {
  if (!isLocalAsset(url)) return match;
  const clean = url.split(/[?#]/, 1)[0];
  if (!clean || isAbsolute(clean) || clean.split(/[\\/]/).includes('..')) {
    throw new Error(`Expected a project-relative asset path: ${url}`);
  }
  localAssets.add(normalize(clean));
  return `${prefix}${clean}?v=${encodeURIComponent(version)}${suffix}`;
}

let stampedHtml = rawHtml
  .replace(
    /(<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["'])([^"']+)(["'][^>]*>)/gi,
    stampAsset,
  )
  .replace(
    /(<script\b[^>]*\bsrc=["'])([^"']+)(["'][^>]*>)/gi,
    stampAsset,
  );

const htmlVersion = version.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const metaTag = `  <meta name="app-version" content="${htmlVersion}">`;
if (/<meta\s+name=["']app-version["']/i.test(stampedHtml)) {
  stampedHtml = stampedHtml.replace(/<meta\s+name=["']app-version["'][^>]*>/i, () => metaTag.trim());
} else {
  stampedHtml = stampedHtml.replace(/<\/head>/i, () => `${metaTag}\n</head>`);
}

function checkDestination() {
  const stat = lstatSync(outDir, { throwIfNoEntry: false });
  if (!stat) return false;
  const unsafe = new Error(`Refusing to replace ${outDir}. Use an empty directory or an existing WebGames build.`);
  if (!stat.isDirectory()) throw unsafe;
  const entries = readdirSync(outDir);
  if (!entries.length) return true;
  if (!entries.includes('index.html') || !entries.includes('version.json')) throw unsafe;
  const previous = JSON.parse(readFileSync(join(outDir, 'version.json'), 'utf8'));
  if (!previous.version || !previous.commit || !previous.builtAt ||
      !readFileSync(join(outDir, 'index.html'), 'utf8').includes('<meta name="app-version"')) throw unsafe;

  // Protect files added to a previous build, even under dist/ or static/.
  const known = new Set(['index.html', 'version.json']);
  for (const asset of localAssets) {
    for (let name = asset; name !== '.'; name = dirname(name)) known.add(name);
  }
  if (readdirSync(outDir, { recursive: true }).some(name => !known.has(name))) throw unsafe;
  return true;
}

// Prepare a complete sibling tree before replacing the current build. If the
// final rename fails, put the old tree back before cleaning up the scratch area.
const replace = checkDestination();
mkdirSync(dirname(outDir), { recursive: true });
const temp = mkdtempSync(`${outDir}.tmp-`);
const next = join(temp, 'next');
const previous = join(temp, 'previous');
let published = false;
try {
  mkdirSync(next);
  for (const relPath of localAssets) {
    const dest = join(next, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(relPath, dest);
  }
  writeFileSync(join(next, 'index.html'), stampedHtml, 'utf8');
  const versionInfo = { version, commit, builtAt: now.toISOString() };
  writeFileSync(join(next, 'version.json'), JSON.stringify(versionInfo, null, 2) + '\n', 'utf8');
  if (replace) renameSync(outDir, previous);
  renameSync(next, outDir);
  published = true;
} finally {
  if (!published && existsSync(previous)) renameSync(previous, outDir);
  rmSync(temp, { recursive: true, force: true });
}

console.log(`Staged Pages build to ${outDir} (version: ${version})`);
