import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveShortcutSection, validateWebManifest } from './pwaValidation.ts';

test('resolveShortcutSection maps allowed manifest shortcuts and ignores invalid inputs', () => {
  assert.equal(resolveShortcutSection('?section=musicas'), 'musicas');
  assert.equal(resolveShortcutSection('?section=AUDIO-LAB'), 'audio-lab');
  assert.equal(resolveShortcutSection('?section=galeria'), 'galeria');
  assert.equal(resolveShortcutSection('?section=playlists'), 'playlists');
  assert.equal(resolveShortcutSection('?section=javascript:alert(1)'), null);
  assert.equal(resolveShortcutSection('?section=unknown-tab'), null);
  assert.equal(resolveShortcutSection(''), null);
});

test('validateWebManifest accepts a compliant NEXUS MEDIA manifest', () => {
  const manifest = {
    id: '/',
    name: 'NEXUS MEDIA',
    short_name: 'NEXUS MEDIA',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#050508',
    background_color: '#050508',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Músicas', url: '/?section=musicas' },
      { name: 'Playlists', url: '/?section=playlists' },
    ],
  };

  const result = validateWebManifest(manifest, () => true);
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
});

test('validateWebManifest rejects combined any maskable purpose and missing icons', () => {
  const manifest = {
    id: '/',
    name: 'NEXUS MEDIA',
    short_name: 'NEXUS MEDIA TOO LONG',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#050508',
    background_color: '#050508',
    icons: [
      { src: '/missing.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    ],
    shortcuts: [{ name: 'Bad', url: 'https://evil.test/x' }],
  };

  const result = validateWebManifest(manifest, (p) => p !== 'missing.png');
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('any maskable')));
  assert.ok(result.errors.some((e) => e.includes('not found')));
  assert.ok(result.errors.some((e) => e.includes('512x512')));
  assert.ok(result.errors.some((e) => e.includes('root-relative')));
  assert.ok(result.warnings.some((w) => w.includes('short_name')));
});
