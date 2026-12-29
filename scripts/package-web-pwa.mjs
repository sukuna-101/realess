import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const releaseRoot = path.resolve(rootDir, 'release');
const pwaOutDir = path.join(releaseRoot, 'web-pwa');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appVersion = String(pkg.version || '2.0.0').trim();

const REQUIRED_ROOT_FILES = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'icon.svg',
  'favicon-32x32.png',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
];

function fail(msg) {
  console.error(`[PWA RELEASE ERROR] ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  fail('dist/index.html not found. Run `npm run build:release` first.');
}

// 1. Validate required PWA files in dist/
for (const file of REQUIRED_ROOT_FILES) {
  if (!fs.existsSync(path.join(distDir, file))) {
    fail(`Missing required PWA artifact in dist/: ${file}`);
  }
}

// 2. Validate manifest.webmanifest completeness
const manifestRaw = fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf8');
let manifest;
try {
  manifest = JSON.parse(manifestRaw);
} catch (err) {
  fail(`Invalid JSON in dist/manifest.webmanifest: ${err instanceof Error ? err.message : String(err)}`);
}

for (const key of ['id', 'name', 'short_name', 'start_url', 'scope', 'display', 'theme_color', 'background_color']) {
  if (!manifest[key]) fail(`manifest.webmanifest missing required field: "${key}"`);
}
if (String(manifest.short_name).length > 12) {
  console.warn(`[PWA WARNING] short_name "${manifest.short_name}" exceeds 12 chars.`);
}
const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
let has192 = false;
let has512Any = false;
let has512Maskable = false;
for (const icon of icons) {
  const purpose = String(icon.purpose || 'any').toLowerCase();
  if (purpose.includes('any') && purpose.includes('maskable')) {
    fail(`Icon "${icon.src}" must not combine "any maskable" purposes.`);
  }
  const srcRel = String(icon.src || '').replace(/^\/+/, '');
  if (!srcRel || !fs.existsSync(path.join(distDir, srcRel))) {
    fail(`Referenced manifest icon not found in dist/: ${icon.src}`);
  }
  if (String(icon.sizes || '').includes('192x192')) has192 = true;
  if (String(icon.sizes || '').includes('512x512') && purpose.includes('any')) has512Any = true;
  if (String(icon.sizes || '').includes('512x512') && purpose.includes('maskable')) has512Maskable = true;
}
if (!has192 || !has512Any || !has512Maskable) {
  fail(`Manifest icons incomplete (has192=${has192}, has512Any=${has512Any}, has512Maskable=${has512Maskable}).`);
}

// 3. Copy clean dist/ -> release/web-pwa/ (excluding dev reference media if somehow present)
fs.rmSync(pwaOutDir, { recursive: true, force: true });
fs.mkdirSync(pwaOutDir, { recursive: true });
fs.cpSync(distDir, pwaOutDir, { recursive: true, force: true });

const leakedDevMedia = path.join(pwaOutDir, 'assets', 'aistudio');
if (fs.existsSync(leakedDevMedia)) {
  fs.rmSync(leakedDevMedia, { recursive: true, force: true });
}

// 4. Ensure SPA fallback files for GitHub Pages (404.html), Cloudflare Pages, and Netlify
fs.copyFileSync(path.join(pwaOutDir, 'index.html'), path.join(pwaOutDir, '404.html'));
const headersPath = path.join(pwaOutDir, '_headers');
if (!fs.existsSync(headersPath)) {
  fs.copyFileSync(path.join(rootDir, 'public', '_headers'), headersPath);
}
const redirectsPath = path.join(pwaOutDir, '_redirects');
if (!fs.existsSync(redirectsPath)) {
  fs.copyFileSync(path.join(rootDir, 'public', '_redirects'), redirectsPath);
}

// 5. Collect files into a deterministic ZIP archive (pure JS via fflate)
function collectFiles(dir, prefix = '') {
  const out = {};
  let totalBytes = 0;
  let fileCount = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      const nested = collectFiles(full, rel);
      Object.assign(out, nested.files);
      totalBytes += nested.totalBytes;
      fileCount += nested.fileCount;
    } else if (entry.isFile()) {
      const buf = fs.readFileSync(full);
      out[rel] = new Uint8Array(buf);
      totalBytes += buf.byteLength;
      fileCount += 1;
    }
  }
  return { files: out, totalBytes, fileCount };
}

const collected = collectFiles(pwaOutDir);
const zipBytes = zipSync(collected.files, { level: 6 });
const zipFilename = `NEXUS-MEDIA-v${appVersion}-web-pwa.zip`;
const zipPath = path.join(releaseRoot, zipFilename);
fs.writeFileSync(zipPath, zipBytes);

const zipSha256 = crypto.createHash('sha256').update(zipBytes).digest('hex');
const sumsPath = path.join(releaseRoot, 'SHA256SUMS-web-pwa.txt');
fs.writeFileSync(sumsPath, `${zipSha256}  ${zipFilename}\n`, 'utf8');

console.log(
  `[PASS] PWA validated & packaged -> release/web-pwa/ (${collected.fileCount} files, ${(collected.totalBytes / (1024 * 1024)).toFixed(2)} MB uncompressed)`
);
console.log(
  `[PASS] Archive created -> release/${zipFilename} (${(zipBytes.byteLength / (1024 * 1024)).toFixed(2)} MB, SHA-256: ${zipSha256.slice(0, 16)}...)`
);
