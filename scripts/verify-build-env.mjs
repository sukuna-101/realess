import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function exists(relPath) {
  return fs.existsSync(path.join(root, relPath));
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(root, relPath), 'utf8'));
}

function commandVersion(cmd) {
  try {
    const out = execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).trim();
    return out.split('\n')[0] || 'disponível';
  } catch {
    return null;
  }
}

function checkGitIgnorePreservesNative() {
  const gitignorePath = path.join(root, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    return { ok: false, detail: '.gitignore ausente' };
  }
  const lines = fs
    .readFileSync(gitignorePath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const unanchoredAndroid = lines.includes('android/') || lines.includes('android');
  const unanchoredIos = lines.includes('ios/') || lines.includes('ios');
  const allowsNativeAndroid = lines.includes('!/native/android/');
  const allowsNativeIos = lines.includes('!/native/ios/');

  if (unanchoredAndroid || unanchoredIos) {
    return {
      ok: false,
      detail: 'Regra não ancorada android/ ou ios/ encontrada em .gitignore (pode ignorar native/)',
    };
  }
  return {
    ok: true,
    detail: `Ancorado corretamente (unignore native/android: ${allowsNativeAndroid}, native/ios: ${allowsNativeIos})`,
  };
}

let failures = 0;

function report(label, ok, detail) {
  const icon = ok ? 'PASS' : 'FAIL';
  if (!ok) failures += 1;
  console.log(`[${icon}] ${label}: ${detail}`);
}

function info(label, detail) {
  console.log(`[INFO] ${label}: ${detail}`);
}

console.log('=== NEXUS MEDIA — Verificação de Ambiente e Empacotamento ===\n');

const nodeMajor = Number(process.versions.node.split('.')[0]);
report('Node.js', nodeMajor >= 20, `v${process.versions.node}`);

const pkg = readJson('package.json');
report('Versão package.json', Boolean(pkg.version), `v${pkg.version}`);

const gitignoreCheck = checkGitIgnorePreservesNative();
report('.gitignore (native/android & native/ios)', gitignoreCheck.ok, gitignoreCheck.detail);

const requiredFiles = [
  'capacitor.config.json',
  'electron-builder.json',
  'electron/main.cjs',
  'electron/preload.cjs',
  'scripts/prepare-release-dist.mjs',
  'scripts/package-web-pwa.mjs',
  'scripts/patch-android-native.mjs',
  'scripts/patch-ios-native.mjs',
  'public/_headers',
  'public/_redirects',
  '.github/workflows/ci-quality-gate.yml',
  '.github/workflows/web-pwa.yml',
  '.github/workflows/android-apk.yml',
  '.github/workflows/ios-ipa.yml',
  '.github/workflows/desktop-win-linux.yml',
  '.github/workflows/release-all.yml',
];

for (const file of requiredFiles) {
  report(`Arquivo ${file}`, exists(file), exists(file) ? 'presente' : 'ausente');
}

const nativeDirs = [
  'native/android/src/main/java/app/nexusmedia/plugins',
  'native/android/src/main/java/app/nexusmedia/widgets',
  'native/android/src/main/res/drawable',
  'native/android/src/main/res/layout',
  'native/android/src/main/res/xml',
  'native/ios/Plugin',
  'native/ios/WidgetExtension',
];

for (const dir of nativeDirs) {
  report(`Pasta ${dir}`, exists(dir), exists(dir) ? 'presente' : 'ausente');
}

const capConfig = readJson('capacitor.config.json');
info('Capacitor appId / webDir', `${capConfig.appId} -> ${capConfig.webDir}`);

const ebConfig = readJson('electron-builder.json');
info('Electron appId / output', `${ebConfig.appId} -> ${ebConfig.directories?.output ?? 'release'}`);

const distExists = exists('dist/index.html');
info('Bundle web (dist/index.html)', distExists ? 'compilado' : 'não compilado ainda (execute npm run build:release)');

console.log('\n--- Compiladores nativos locais neste ambiente ---');
const tools = [
  ['java', 'java -version 2>&1'],
  ['gradle', 'gradle --version'],
  ['adb', 'adb version'],
  ['xcodebuild', 'xcodebuild -version'],
  ['wine', 'wine --version'],
  ['electron-builder', 'npx --no-install electron-builder --version'],
];

for (const [name, cmd] of tools) {
  const version = commandVersion(cmd);
  info(name, version ?? 'não instalado neste container (compile via GitHub Actions ou máquina nativa)');
}

console.log(`\nResumo: ${failures === 0 ? 'estrutura de build validada com sucesso.' : `${failures} falha(s) encontrada(s).`}`);
process.exit(failures === 0 ? 0 : 1);
