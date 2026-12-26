import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = String(pkg.version || '2.0.0');
const outPath = path.join(rootDir, `NEXUS-MEDIA-v${version}-source.zip`);

const IGNORE_DIRS = new Set([
  'node_modules',
  'dist',
  'dev-dist',
  'release',
  'android',
  'ios',
  '.git',
  'coverage',
]);

const IGNORE_PREFIXES = ['public/assets/aistudio'];

const files = {};

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      if (IGNORE_PREFIXES.some((p) => rel.startsWith(p))) continue;
      walk(full);
    } else if (entry.isFile()) {
      if (rel.endsWith('.zip') || rel.endsWith('.apk') || rel.endsWith('.ipa') || rel.endsWith('.exe') || rel.endsWith('.AppImage') || rel.endsWith('.deb')) {
        continue;
      }
      if (entry.name === '.DS_Store' || entry.name.endsWith('.log')) continue;
      files[rel] = new Uint8Array(fs.readFileSync(full));
    }
  }
}

walk(rootDir);
const zipped = zipSync(files, { level: 6 });
fs.writeFileSync(outPath, zipped);
console.log(`Created clean project archive: ${path.basename(outPath)} (${(zipped.length / (1024 * 1024)).toFixed(2)} MB, ${Object.keys(files).length} files).`);
