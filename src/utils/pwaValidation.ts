import { NavSection } from '../types/media';

export interface ManifestIconEntry {
  src?: string;
  sizes?: string;
  type?: string;
  purpose?: string;
}

export interface ManifestShortcutEntry {
  name?: string;
  url?: string;
  icons?: ManifestIconEntry[];
}

export interface WebAppManifestLike {
  id?: string;
  name?: string;
  short_name?: string;
  description?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  theme_color?: string;
  background_color?: string;
  icons?: ManifestIconEntry[];
  shortcuts?: ManifestShortcutEntry[];
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const ALLOWED_SHORTCUT_SECTIONS = new Set<NavSection>([
  'inicio',
  'musicas',
  'videos',
  'playlists',
  'galeria',
  'documentos',
  'audio-lab',
  'conversor',
  'transferencia',
  'memorias',
  'configuracoes',
  'media-hub',
  'download-center',
]);

/**
 * Safely maps ?section=... query params from PWA manifest shortcuts or deep links
 * to a verified NavSection.
 */
export function resolveShortcutSection(search: string): NavSection | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('section')?.trim().toLowerCase();
    if (!raw) return null;
    return ALLOWED_SHORTCUT_SECTIONS.has(raw as NavSection) ? (raw as NavSection) : null;
  } catch {
    return null;
  }
}

/**
 * Validates Web App Manifest completeness, icon resolutions, maskable purpose separation,
 * and asset existence before packaging release/web-pwa/.
 */
export function validateWebManifest(
  manifest: WebAppManifestLike,
  assetExists?: (relativeSrc: string) => boolean
): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!manifest.id) errors.push('Missing manifest "id".');
  if (!manifest.name || !manifest.name.trim()) errors.push('Missing manifest "name".');
  if (!manifest.short_name || !manifest.short_name.trim()) {
    errors.push('Missing manifest "short_name".');
  } else if (manifest.short_name.length > 12) {
    warnings.push(`"short_name" length (${manifest.short_name.length}) exceeds 12 characters.`);
  }
  if (!manifest.start_url) errors.push('Missing manifest "start_url".');
  if (!manifest.scope) errors.push('Missing manifest "scope".');
  if (!manifest.display || !['standalone', 'fullscreen', 'minimal-ui'].includes(manifest.display)) {
    errors.push('Manifest "display" should be "standalone", "fullscreen", or "minimal-ui".');
  }
  if (!manifest.theme_color) errors.push('Missing manifest "theme_color".');
  if (!manifest.background_color) errors.push('Missing manifest "background_color".');

  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  if (icons.length === 0) {
    errors.push('Manifest "icons" array is empty.');
  } else {
    let has192 = false;
    let has512 = false;
    let hasMaskable = false;

    for (const icon of icons) {
      const purpose = (icon.purpose || 'any').toLowerCase();
      if (purpose.includes('any') && purpose.includes('maskable')) {
        errors.push(`Icon "${icon.src}" combines "any maskable"; keep purposes separate.`);
      }
      if (icon.sizes?.includes('192x192')) has192 = true;
      if (icon.sizes?.includes('512x512') && purpose.includes('any')) has512 = true;
      if (purpose.includes('maskable') && icon.sizes?.includes('512x512')) hasMaskable = true;

      if (assetExists && icon.src) {
        const cleanSrc = icon.src.replace(/^\/+/, '');
        if (!assetExists(cleanSrc)) {
          errors.push(`Referenced manifest icon not found: ${icon.src}`);
        }
      }
    }

    if (!has192) errors.push('Missing required 192x192 icon.');
    if (!has512) errors.push('Missing required 512x512 icon with purpose "any".');
    if (!hasMaskable) warnings.push('Recommended 512x512 icon with purpose "maskable" is missing.');
  }

  const shortcuts = Array.isArray(manifest.shortcuts) ? manifest.shortcuts : [];
  for (const sc of shortcuts) {
    if (!sc.name || !sc.url) {
      errors.push('Manifest shortcut is missing "name" or "url".');
      continue;
    }
    if (!sc.url.startsWith('/')) {
      errors.push(`Manifest shortcut URL must be root-relative: ${sc.url}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
