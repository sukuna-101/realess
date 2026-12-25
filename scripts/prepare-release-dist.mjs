import fs from 'node:fs';
import path from 'node:path';

/**
 * Prepares dist/ for native & desktop packaging (APK, IPA, EXE, AppImage, DEB):
 * - Removes bundled dev reference media (dist/assets/aistudio/, ~85 MB) without
 *   touching public/assets/aistudio/ in the source workspace.
 * - Verifies dist/index.html exists before packaging starts.
 */
const distDir = path.resolve(process.cwd(), 'dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

const devMediaDir = path.join(distDir, 'assets', 'aistudio');
if (fs.existsSync(devMediaDir)) {
  fs.rmSync(devMediaDir, { recursive: true, force: true });
  console.log('Excluded dist/assets/aistudio/ from release bundle.');
}

console.log('Release dist/ is ready for packaging.');
