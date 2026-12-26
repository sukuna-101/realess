import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGlassPreset,
  computeStudioCssVars,
  DEFAULT_DESKTOP_STUDIO_CONFIG,
  deleteStudioProfile,
  duplicateStudioProfile,
  hexToRgb,
  hexToRgba,
  parseStudioProfilesJson,
  renameStudioProfile,
  rgbToHex,
  serializeStudioProfiles,
  STUDIO_PRESETS,
  upsertStudioProfile,
} from './nexusStudio.ts';

test('hex/rgb conversion helpers stay consistent', () => {
  assert.deepEqual(hexToRgb('#FF2E4C'), { r: 255, g: 46, b: 76 });
  assert.equal(rgbToHex(255, 46, 76), '#FF2E4C');
  assert.equal(hexToRgba('#000000', 50), 'rgba(0, 0, 0, 0.50)');
});

test('all 10 desktop Nexus Studio presets are defined and produce CSS vars', () => {
  assert.equal(STUDIO_PRESETS.length, 10);
  const expectedIds = [
    'dark-romance',
    'midnight-purple',
    'ocean-blue',
    'crimson-night',
    'cyber-neon',
    'pure-black',
    'glassmorphism',
    'minimal-dark',
    'aurora',
    'custom-studio',
  ];
  for (const id of expectedIds) {
    const preset = STUDIO_PRESETS.find((p) => p.id === id);
    assert.ok(preset, `Missing preset ${id}`);
    const vars = computeStudioCssVars(preset.config);
    assert.ok(vars['--nm-bg']);
    assert.ok(vars['--nm-accent']);
    assert.ok(vars['--nm-radius-lg']);
  }
});

test('glass presets adjust opacity and blur properly', () => {
  const solid = applyGlassPreset('solid', DEFAULT_DESKTOP_STUDIO_CONFIG);
  const glass = applyGlassPreset('glass', DEFAULT_DESKTOP_STUDIO_CONFIG);
  assert.equal(solid.opacity.panels, 100);
  assert.equal(solid.components.blurPx, 0);
  assert.ok(glass.opacity.panels < solid.opacity.panels);
  assert.ok(glass.components.blurPx > solid.components.blurPx);
});

test('studio profile CRUD and JSON export/import round-trip cleanly', () => {
  let list = upsertStudioProfile([], 'Meu Dark', DEFAULT_DESKTOP_STUDIO_CONFIG);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Meu Dark');

  list = renameStudioProfile(list, list[0].id, 'Noite OLED');
  assert.equal(list[0].name, 'Noite OLED');

  list = duplicateStudioProfile(list, list[0].id);
  assert.equal(list.length, 2);

  const json = serializeStudioProfiles(list, DEFAULT_DESKTOP_STUDIO_CONFIG);
  const parsed = parseStudioProfilesJson(json);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.profiles.length, 2);
  assert.ok(parsed.current);

  list = deleteStudioProfile(list, list[0].id);
  assert.equal(list.length, 1);

  const bad = parseStudioProfilesJson('{bad json');
  assert.equal(bad.valid, false);
});
