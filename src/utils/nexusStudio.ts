/**
 * NEXUS STUDIO — DESKTOP CUSTOMIZATION (Master 2.0 §4)
 * Exclusively for desktop screens (Windows, Linux, macOS, Desktop Web).
 * Never mounted in MobileShell.
 */

export type StudioPresetId =
  | 'dark-romance'
  | 'midnight-purple'
  | 'ocean-blue'
  | 'crimson-night'
  | 'cyber-neon'
  | 'pure-black'
  | 'glassmorphism'
  | 'minimal-dark'
  | 'aurora'
  | 'custom-studio';

export type StudioGlassMode = 'solid' | 'translucent' | 'frosted' | 'glass';
export type StudioFontProfile = 'modern' | 'editorial' | 'technical';
export type StudioDensity = 'compact' | 'comfortable' | 'spacious';
export type StudioButtonStyle = 'solid' | 'soft' | 'outline';
export type StudioListStyle = 'clean' | 'striped' | 'cards';

export interface StudioOpacityConfig {
  mainBg: number; // 40..100
  sidebar: number;
  topbar: number;
  panels: number;
  cards: number;
  modals: number;
  expandedPlayer: number;
  miniPlayer: number;
  menus: number;
  popups: number;
  floating: number;
}

export interface StudioColorsConfig {
  bg: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  secondary: string;
  accent: string;
  buttonBg: string;
  buttonText: string;
  text: string;
  textSecondary: string;
  icon: string;
  border: string;
  glow: string;
  playbackIndicator: string;
  progressBar: string;
  useGradients: boolean;
  gradientAngle: number; // 0..360
}

export interface StudioComponentsConfig {
  borderRadiusPx: number; // 0..24
  borderWidthPx: number; // 0..3
  shadowIntensity: number; // 0..100
  glowIntensity: number; // 0..100
  blurPx: number; // 0..32
  spacingScale: number; // 0.85..1.25
  iconScale: number; // 0.85..1.25
  fontProfile: StudioFontProfile;
  fontScale: number; // 0.88..1.18
  animationsEnabled: boolean;
  transitionSpeedMs: number; // 60..420
  density: StudioDensity;
  listStyle: StudioListStyle;
  buttonStyle: StudioButtonStyle;
}

export interface DesktopStudioConfig {
  enabled: boolean;
  activePresetId: StudioPresetId;
  activeProfileName: string;
  glassMode: StudioGlassMode;
  opacity: StudioOpacityConfig;
  colors: StudioColorsConfig;
  components: StudioComponentsConfig;
}

export interface DesktopStudioProfile {
  id: string;
  name: string;
  config: DesktopStudioConfig;
  updatedAt: number;
}

const HEX6_RE = /^#([0-9a-fA-F]{6})$/;

export function normalizeStudioHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (HEX6_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^#([0-9a-fA-F]{3})$/.test(trimmed)) {
    const [, s] = trimmed.match(/^#([0-9a-fA-F]{3})$/)!;
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeStudioHex(hex, '#0A090B').slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`.toUpperCase();
}

export function hexToRgba(hex: string, opacityPercent: number): string {
  const { r, g, b } = hexToRgb(hex);
  const alpha = Math.max(0, Math.min(1, opacityPercent / 100));
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export function applyGlassPreset(mode: StudioGlassMode, current: DesktopStudioConfig): DesktopStudioConfig {
  if (mode === 'solid') {
    return {
      ...current,
      glassMode: mode,
      opacity: {
        mainBg: 100,
        sidebar: 100,
        topbar: 100,
        panels: 100,
        cards: 100,
        modals: 100,
        expandedPlayer: 100,
        miniPlayer: 100,
        menus: 100,
        popups: 100,
        floating: 98,
      },
      components: { ...current.components, blurPx: 0 },
    };
  }
  if (mode === 'translucent') {
    return {
      ...current,
      glassMode: mode,
      opacity: {
        mainBg: 94,
        sidebar: 88,
        topbar: 86,
        panels: 84,
        cards: 86,
        modals: 94,
        expandedPlayer: 92,
        miniPlayer: 88,
        menus: 90,
        popups: 90,
        floating: 88,
      },
      components: { ...current.components, blurPx: 10 },
    };
  }
  if (mode === 'frosted') {
    return {
      ...current,
      glassMode: mode,
      opacity: {
        mainBg: 90,
        sidebar: 78,
        topbar: 74,
        panels: 72,
        cards: 74,
        modals: 88,
        expandedPlayer: 84,
        miniPlayer: 82,
        menus: 84,
        popups: 84,
        floating: 80,
      },
      components: { ...current.components, blurPx: 18 },
    };
  }
  return {
    ...current,
    glassMode: 'glass',
    opacity: {
      mainBg: 82,
      sidebar: 66,
      topbar: 62,
      panels: 60,
      cards: 62,
      modals: 80,
      expandedPlayer: 76,
      miniPlayer: 72,
      menus: 76,
      popups: 74,
      floating: 70,
    },
    components: { ...current.components, blurPx: 26 },
  };
}

const BASE_OPACITY: StudioOpacityConfig = {
  mainBg: 100,
  sidebar: 96,
  topbar: 88,
  panels: 92,
  cards: 92,
  modals: 96,
  expandedPlayer: 96,
  miniPlayer: 92,
  menus: 94,
  popups: 94,
  floating: 90,
};

const BASE_COMPONENTS: StudioComponentsConfig = {
  borderRadiusPx: 14,
  borderWidthPx: 1,
  shadowIntensity: 55,
  glowIntensity: 35,
  blurPx: 12,
  spacingScale: 1,
  iconScale: 1,
  fontProfile: 'modern',
  fontScale: 1,
  animationsEnabled: true,
  transitionSpeedMs: 180,
  density: 'comfortable',
  listStyle: 'clean',
  buttonStyle: 'solid',
};

export const STUDIO_PRESETS: Array<{ id: StudioPresetId; label: string; description: string; config: DesktopStudioConfig }> = [
  {
    id: 'dark-romance',
    label: 'Dark Romance',
    description: 'Obsidiana, violeta sutil e carmesim intenso.',
    config: {
      enabled: true,
      activePresetId: 'dark-romance',
      activeProfileName: 'Dark Romance',
      glassMode: 'translucent',
      opacity: { ...BASE_OPACITY },
      colors: {
        bg: '#09070D',
        surface: '#14101A',
        surfaceElevated: '#1D1422',
        primary: '#B00020',
        secondary: '#4B1D7A',
        accent: '#FF2E4C',
        buttonBg: '#B00020',
        buttonText: '#FFFFFF',
        text: '#F2EBEF',
        textSecondary: '#B3A2B0',
        icon: '#D8C9D4',
        border: '#4A1F33',
        glow: '#FF2E4C',
        playbackIndicator: '#FF2E4C',
        progressBar: '#FF2E4C',
        useGradients: true,
        gradientAngle: 135,
      },
      components: { ...BASE_COMPONENTS, glowIntensity: 42 },
    },
  },
  {
    id: 'midnight-purple',
    label: 'Midnight Purple',
    description: 'Veludo roxo profundo com destaques lavanda.',
    config: {
      enabled: true,
      activePresetId: 'midnight-purple',
      activeProfileName: 'Midnight Purple',
      glassMode: 'frosted',
      opacity: { ...BASE_OPACITY, sidebar: 84, panels: 82, cards: 84 },
      colors: {
        bg: '#0B0714',
        surface: '#161026',
        surfaceElevated: '#211838',
        primary: '#7C3AED',
        secondary: '#312E81',
        accent: '#C084FC',
        buttonBg: '#7C3AED',
        buttonText: '#FFFFFF',
        text: '#F2EEFA',
        textSecondary: '#AFA3C9',
        icon: '#D8CCF0',
        border: '#3E2B6B',
        glow: '#A855F7',
        playbackIndicator: '#C084FC',
        progressBar: '#A855F7',
        useGradients: true,
        gradientAngle: 145,
      },
      components: { ...BASE_COMPONENTS, blurPx: 16, glowIntensity: 46 },
    },
  },
  {
    id: 'ocean-blue',
    label: 'Ocean Blue',
    description: 'Azul abissal sereno com brilho ciano suave.',
    config: {
      enabled: true,
      activePresetId: 'ocean-blue',
      activeProfileName: 'Ocean Blue',
      glassMode: 'translucent',
      opacity: { ...BASE_OPACITY },
      colors: {
        bg: '#040C16',
        surface: '#0A192B',
        surfaceElevated: '#10243C',
        primary: '#0284C7',
        secondary: '#1E3A8A',
        accent: '#38BDF8',
        buttonBg: '#0284C7',
        buttonText: '#FFFFFF',
        text: '#E6F2FB',
        textSecondary: '#8FB2CE',
        icon: '#B8D4E8',
        border: '#1A3E61',
        glow: '#38BDF8',
        playbackIndicator: '#38BDF8',
        progressBar: '#0EA5E9',
        useGradients: true,
        gradientAngle: 130,
      },
      components: { ...BASE_COMPONENTS },
    },
  },
  {
    id: 'crimson-night',
    label: 'Crimson Night',
    description: 'Alto contraste escuro com vermelho sangue.',
    config: {
      enabled: true,
      activePresetId: 'crimson-night',
      activeProfileName: 'Crimson Night',
      glassMode: 'solid',
      opacity: { ...BASE_OPACITY, sidebar: 98, panels: 98, cards: 98 },
      colors: {
        bg: '#080506',
        surface: '#140B0E',
        surfaceElevated: '#201015',
        primary: '#DC2626',
        secondary: '#7F1D1D',
        accent: '#FF3B47',
        buttonBg: '#DC2626',
        buttonText: '#FFFFFF',
        text: '#F7ECEE',
        textSecondary: '#BA9AA0',
        icon: '#E6CDD1',
        border: '#5C1B24',
        glow: '#FF3B47',
        playbackIndicator: '#FF3B47',
        progressBar: '#EF4444',
        useGradients: true,
        gradientAngle: 120,
      },
      components: { ...BASE_COMPONENTS, borderRadiusPx: 10, blurPx: 4 },
    },
  },
  {
    id: 'cyber-neon',
    label: 'Cyber Neon',
    description: 'Estética futurista com magenta e turquesa elétrico.',
    config: {
      enabled: true,
      activePresetId: 'cyber-neon',
      activeProfileName: 'Cyber Neon',
      glassMode: 'frosted',
      opacity: { ...BASE_OPACITY, panels: 80, cards: 82 },
      colors: {
        bg: '#060711',
        surface: '#0F1124',
        surfaceElevated: '#171B36',
        primary: '#EC4899',
        secondary: '#06B6D4',
        accent: '#22D3EE',
        buttonBg: '#EC4899',
        buttonText: '#FFFFFF',
        text: '#F0F6FF',
        textSecondary: '#9AA8C7',
        icon: '#CBD5F5',
        border: '#2D3466',
        glow: '#22D3EE',
        playbackIndicator: '#22D3EE',
        progressBar: '#EC4899',
        useGradients: true,
        gradientAngle: 110,
      },
      components: { ...BASE_COMPONENTS, borderRadiusPx: 12, glowIntensity: 68 },
    },
  },
  {
    id: 'pure-black',
    label: 'Pure Black',
    description: 'OLED absoluto para máxima economia e foco.',
    config: {
      enabled: true,
      activePresetId: 'pure-black',
      activeProfileName: 'Pure Black',
      glassMode: 'solid',
      opacity: {
        mainBg: 100, sidebar: 100, topbar: 100, panels: 100, cards: 100,
        modals: 100, expandedPlayer: 100, miniPlayer: 100, menus: 100, popups: 100, floating: 96,
      },
      colors: {
        bg: '#000000',
        surface: '#0A0A0A',
        surfaceElevated: '#141414',
        primary: '#E11D48',
        secondary: '#262626',
        accent: '#FB7185',
        buttonBg: '#E11D48',
        buttonText: '#FFFFFF',
        text: '#FFFFFF',
        textSecondary: '#A3A3A3',
        icon: '#E5E5E5',
        border: '#262626',
        glow: '#E11D48',
        playbackIndicator: '#FB7185',
        progressBar: '#FB7185',
        useGradients: false,
        gradientAngle: 135,
      },
      components: { ...BASE_COMPONENTS, blurPx: 0, glowIntensity: 18 },
    },
  },
  {
    id: 'glassmorphism',
    label: 'Glassmorphism',
    description: 'Painéis translúcidos com desfoque profundo.',
    config: {
      enabled: true,
      activePresetId: 'glassmorphism',
      activeProfileName: 'Glassmorphism',
      glassMode: 'glass',
      opacity: {
        mainBg: 84, sidebar: 68, topbar: 66, panels: 62, cards: 64,
        modals: 80, expandedPlayer: 76, miniPlayer: 72, menus: 76, popups: 74, floating: 70,
      },
      colors: {
        bg: '#0A0D18',
        surface: '#161B2E',
        surfaceElevated: '#232B45',
        primary: '#6366F1',
        secondary: '#8B5CF6',
        accent: '#A5B4FC',
        buttonBg: '#6366F1',
        buttonText: '#FFFFFF',
        text: '#F5F7FF',
        textSecondary: '#B2BAD4',
        icon: '#DCE1F5',
        border: '#434C73',
        glow: '#818CF8',
        playbackIndicator: '#A5B4FC',
        progressBar: '#818CF8',
        useGradients: true,
        gradientAngle: 140,
      },
      components: { ...BASE_COMPONENTS, blurPx: 26, borderRadiusPx: 18, glowIntensity: 48 },
    },
  },
  {
    id: 'minimal-dark',
    label: 'Minimal Dark',
    description: 'Cinza carvão limpo sem distrações visuais.',
    config: {
      enabled: true,
      activePresetId: 'minimal-dark',
      activeProfileName: 'Minimal Dark',
      glassMode: 'solid',
      opacity: { ...BASE_OPACITY, sidebar: 100, panels: 100, cards: 100 },
      colors: {
        bg: '#111214',
        surface: '#1A1C1F',
        surfaceElevated: '#23262A',
        primary: '#E5E7EB',
        secondary: '#374151',
        accent: '#F97316',
        buttonBg: '#F97316',
        buttonText: '#0B0B0D',
        text: '#F3F4F6',
        textSecondary: '#9CA3AF',
        icon: '#D1D5DB',
        border: '#2E3238',
        glow: '#F97316',
        playbackIndicator: '#F97316',
        progressBar: '#F97316',
        useGradients: false,
        gradientAngle: 90,
      },
      components: { ...BASE_COMPONENTS, blurPx: 0, glowIntensity: 8, shadowIntensity: 30, borderRadiusPx: 10 },
    },
  },
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Verde esmeralda e azul boreal noturno.',
    config: {
      enabled: true,
      activePresetId: 'aurora',
      activeProfileName: 'Aurora',
      glassMode: 'frosted',
      opacity: { ...BASE_OPACITY, sidebar: 84, panels: 80, cards: 84 },
      colors: {
        bg: '#061113',
        surface: '#0D2024',
        surfaceElevated: '#132D33',
        primary: '#10B981',
        secondary: '#0EA5E9',
        accent: '#34D399',
        buttonBg: '#10B981',
        buttonText: '#041410',
        text: '#ECFAF6',
        textSecondary: '#8FBDB4',
        icon: '#C1E6DD',
        border: '#1E4D54',
        glow: '#34D399',
        playbackIndicator: '#34D399',
        progressBar: '#10B981',
        useGradients: true,
        gradientAngle: 135,
      },
      components: { ...BASE_COMPONENTS, blurPx: 18, glowIntensity: 44 },
    },
  },
  {
    id: 'custom-studio',
    label: 'Custom Studio',
    description: 'Seu espaço livre para ajustes avançados no desktop.',
    config: {
      enabled: true,
      activePresetId: 'custom-studio',
      activeProfileName: 'Custom Studio',
      glassMode: 'translucent',
      opacity: { ...BASE_OPACITY },
      colors: {
        bg: '#0A090E',
        surface: '#15131E',
        surfaceElevated: '#201C2C',
        primary: '#FF6A00',
        secondary: '#6D28D9',
        accent: '#FF9D3B',
        buttonBg: '#FF6A00',
        buttonText: '#0B090C',
        text: '#F5F2F8',
        textSecondary: '#AEA5BD',
        icon: '#DCD5E6',
        border: '#38304A',
        glow: '#FF6A00',
        playbackIndicator: '#FF9D3B',
        progressBar: '#FF6A00',
        useGradients: true,
        gradientAngle: 135,
      },
      components: { ...BASE_COMPONENTS },
    },
  },
];

export const DEFAULT_DESKTOP_STUDIO_CONFIG: DesktopStudioConfig = STUDIO_PRESETS[0].config;

export const STUDIO_STORAGE_KEY = 'nm_desktop_studio_config_v2';
export const STUDIO_PROFILES_KEY = 'nm_desktop_studio_profiles_v2';

export function computeStudioCssVars(config: DesktopStudioConfig): Record<string, string> {
  const { colors, opacity, components } = config;
  const r = Math.max(0, Math.min(24, Math.round(components.borderRadiusPx)));
  const bw = Math.max(0, Math.min(3, components.borderWidthPx));
  const shadowAlpha = (Math.max(0, Math.min(100, components.shadowIntensity)) / 100) * 0.78;
  const glowAlpha = (Math.max(0, Math.min(100, components.glowIntensity)) / 100) * 0.55;
  const fontMap: Record<StudioFontProfile, string> = {
    modern: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    editorial: "'Cormorant Garamond', Georgia, serif",
    technical: "'JetBrains Mono', ui-monospace, monospace",
  };

  return {
    '--nm-bg': hexToRgba(colors.bg, opacity.mainBg),
    '--nm-bg-ambient': colors.useGradients
      ? `linear-gradient(${colors.gradientAngle}deg, ${hexToRgba(colors.secondary, 18)} 0%, transparent 48%, ${hexToRgba(colors.primary, 12)} 100%)`
      : 'none',
    '--nm-surface': hexToRgba(colors.surface, opacity.panels),
    '--nm-surface-elevated': hexToRgba(colors.surfaceElevated, opacity.modals),
    '--nm-surface-muted': hexToRgba(colors.bg, Math.min(100, opacity.sidebar)),
    '--nm-card-bg': hexToRgba(colors.surface, opacity.cards),
    '--nm-glass': hexToRgba(colors.surface, opacity.topbar),
    '--nm-border': colors.border,
    '--nm-border-subtle': hexToRgba(colors.text, 10),
    '--nm-text': colors.text,
    '--nm-text-secondary': colors.textSecondary,
    '--nm-text-muted': hexToRgba(colors.textSecondary, 72),
    '--nm-accent': colors.buttonBg,
    '--nm-accent-bright': colors.accent,
    '--nm-accent-deep': colors.secondary,
    '--nm-accent-soft': hexToRgba(colors.accent, 18),
    '--nm-accent-btn-text': colors.buttonText,
    '--nm-slider-track': hexToRgba(colors.text, 16),
    '--nm-radius-sm': `${Math.max(2, Math.round(r * 0.55))}px`,
    '--nm-radius-md': `${Math.max(2, Math.round(r * 0.8))}px`,
    '--nm-radius-lg': `${r}px`,
    '--nm-studio-border-w': `${bw}px`,
    '--nm-studio-blur': `${Math.max(0, Math.min(32, Math.round(components.blurPx)))}px`,
    '--nm-studio-icon-scale': String(components.iconScale),
    '--nm-studio-spacing': String(components.spacingScale),
    '--nm-studio-mini-opacity': String(Math.max(0.45, Math.min(1, opacity.miniPlayer / 100))),
    '--nm-studio-icon-color': colors.icon,
    '--nm-studio-indicator': colors.playbackIndicator,
    '--nm-studio-progress': colors.progressBar,
    '--nm-font-scale': String(Math.max(0.85, Math.min(1.2, components.fontScale))),
    '--font-sans': fontMap[components.fontProfile] || fontMap.modern,
    '--nm-transition-fast': `${Math.max(60, Math.round(components.transitionSpeedMs * 0.72))}ms cubic-bezier(0.16, 1, 0.3, 1)`,
    '--nm-transition-base': `${Math.max(60, Math.round(components.transitionSpeedMs))}ms cubic-bezier(0.16, 1, 0.3, 1)`,
    '--nm-shadow-sm': `0 4px 16px rgba(0, 0, 0, ${(shadowAlpha * 0.55).toFixed(2)})`,
    '--nm-shadow': `0 18px 46px rgba(0, 0, 0, ${shadowAlpha.toFixed(2)})`,
    '--nm-glow': `0 0 24px ${hexToRgba(colors.glow, glowAlpha * 100)}`,
  };
}

export function applyStudioVarsToDocument(config: DesktopStudioConfig | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!config || !config.enabled) {
    root.removeAttribute('data-nexus-studio');
    for (const key of Object.keys(computeStudioCssVars(DEFAULT_DESKTOP_STUDIO_CONFIG))) {
      root.style.removeProperty(key);
    }
    return;
  }
  root.setAttribute('data-nexus-studio', config.glassMode);
  root.setAttribute('data-card-style', config.components.blurPx >= 6 ? 'glass' : 'bordered');
  root.setAttribute('data-animations', config.components.animationsEnabled ? 'true' : 'false');
  const vars = computeStudioCssVars(config);
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
}

export function loadSavedStudioConfig(): DesktopStudioConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesktopStudioConfig;
    if (!parsed || !parsed.colors || !parsed.opacity || !parsed.components) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStudioConfig(config: DesktopStudioConfig | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!config) window.localStorage.removeItem(STUDIO_STORAGE_KEY);
    else window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore restricted storage
  }
}

export function loadStudioProfiles(): DesktopStudioProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DesktopStudioProfile[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.name === 'string' && p.config) : [];
  } catch {
    return [];
  }
}

export function saveStudioProfiles(profiles: DesktopStudioProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore
  }
}

export function upsertStudioProfile(
  profiles: DesktopStudioProfile[],
  name: string,
  config: DesktopStudioConfig,
  id?: string
): DesktopStudioProfile[] {
  const cleanName = name.trim().slice(0, 48) || 'Perfil Sem Nome';
  const targetId = id || `prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const entry: DesktopStudioProfile = {
    id: targetId,
    name: cleanName,
    config: { ...config, activeProfileName: cleanName },
    updatedAt: Date.now(),
  };
  const exists = profiles.some((p) => p.id === targetId);
  return exists ? profiles.map((p) => (p.id === targetId ? entry : p)) : [entry, ...profiles];
}

export function duplicateStudioProfile(
  profiles: DesktopStudioProfile[],
  profileId: string
): DesktopStudioProfile[] {
  const source = profiles.find((p) => p.id === profileId);
  if (!source) return profiles;
  return upsertStudioProfile(profiles, `${source.name} (Cópia)`, JSON.parse(JSON.stringify(source.config)));
}

export function renameStudioProfile(
  profiles: DesktopStudioProfile[],
  profileId: string,
  newName: string
): DesktopStudioProfile[] {
  const clean = newName.trim().slice(0, 48);
  if (!clean) return profiles;
  return profiles.map((p) =>
    p.id === profileId ? { ...p, name: clean, config: { ...p.config, activeProfileName: clean }, updatedAt: Date.now() } : p
  );
}

export function deleteStudioProfile(
  profiles: DesktopStudioProfile[],
  profileId: string
): DesktopStudioProfile[] {
  return profiles.filter((p) => p.id !== profileId);
}

export function serializeStudioProfiles(profiles: DesktopStudioProfile[], current?: DesktopStudioConfig): string {
  return JSON.stringify(
    {
      schema: 'nexus-studio-v2',
      exportedAt: new Date().toISOString(),
      current: current ?? null,
      profiles,
    },
    null,
    2
  );
}

export function parseStudioProfilesJson(rawJson: string): {
  valid: boolean;
  current?: DesktopStudioConfig;
  profiles: DesktopStudioProfile[];
  reason?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as {
      schema?: string;
      current?: DesktopStudioConfig | null;
      profiles?: DesktopStudioProfile[];
    };
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, profiles: [], reason: 'Arquivo JSON inválido.' };
    }
    const list = Array.isArray(parsed.profiles)
      ? parsed.profiles.filter((p) => p && typeof p.name === 'string' && p.config?.colors && p.config?.opacity)
      : [];
    const current = parsed.current?.colors && parsed.current?.opacity ? parsed.current : undefined;
    if (list.length === 0 && !current) {
      return { valid: false, profiles: [], reason: 'Nenhum perfil Nexus Studio encontrado no JSON.' };
    }
    return { valid: true, current, profiles: list };
  } catch {
    return { valid: false, profiles: [], reason: 'Falha ao ler JSON de perfis.' };
  }
}
