import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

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
const localAssets = new Set();

function isLocalAsset(url) {
  return !/^(?:[a-z]+:|\/\/|#|data:)/i.test(url);
}

function stripQueryAndHash(url) {
  return url.split(/[?#]/, 1)[0];
}

let stampedHtml = rawHtml
  .replace(
    /(<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["'])([^"']+)(["'][^>]*>)/gi,
    (match, prefix, href, suffix) => {
      if (!isLocalAsset(href)) return match;
      const clean = stripQueryAndHash(href);
      localAssets.add(clean);
      return `${prefix}${clean}?v=${encodeURIComponent(version)}${suffix}`;
    },
  )
  .replace(
    /(<script\b[^>]*\bsrc=["'])([^"']+)(["'][^>]*>)/gi,
    (match, prefix, src, suffix) => {
      if (!isLocalAsset(src)) return match;
      const clean = stripQueryAndHash(src);
      localAssets.add(clean);
      return `${prefix}${clean}?v=${encodeURIComponent(version)}${suffix}`;
    },
  );

const metaTag = `  <meta name="app-version" content="${version}">`;
if (/<meta\s+name=["']app-version["']/i.test(stampedHtml)) {
  stampedHtml = stampedHtml.replace(/<meta\s+name=["']app-version["'][^>]*>/i, metaTag.trim());
} else {
  stampedHtml = stampedHtml.replace(/<\/head>/i, `${metaTag}\n</head>`);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

writeFileSync(join(outDir, 'index.html'), stampedHtml, 'utf8');
for (const relPath of localAssets) {
  const dest = join(outDir, relPath);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(relPath, dest);
}

// Copy dynamically loaded game bundles, third-party vendor scripts, and static styles.
// Source SVGs under static/svg/ are inlined at build time and excluded from release/pages output.
for (const dir of ['dist/games', 'dist/vendor', 'static/styles']) {
  if (existsSync(dir)) {
    cpSync(dir, join(outDir, dir), { recursive: true });
  }
}

const versionInfo = {
  version,
  commit,
  builtAt: now.toISOString(),
};
writeFileSync(join(outDir, 'version.json'), JSON.stringify(versionInfo, null, 2) + '\n', 'utf8');

console.log(`Staged Pages build to ${outDir} (version: ${version})`);
