import {
  ElectronDesktopSettings,
  FloatAutoOpenMode,
  FloatPlayerMode,
  FloatPlayerTheme,
  NativeMediaActionEvent,
} from '../../services/nativeBridge';

export interface FloatPlaybackState {
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  isPlaying: boolean;
  isFavorite?: boolean;
  volume?: number;
  shuffle?: boolean;
  repeat?: 'off' | 'all' | 'one' | string;
  positionSec: number;
  durationSec: number;
}

export interface FloatThemePalette {
  id: FloatPlayerTheme;
  label: string;
  bgBase: string;
  bgElevated: string;
  surface: string;
  accent: string;
  accentDeep: string;
  text: string;
  textMuted: string;
  border: string;
  glowRgb: string;
}

export const FLOAT_THEME_PALETTES: Record<FloatPlayerTheme, FloatThemePalette> = {
  'dark-romance': {
    id: 'dark-romance',
    label: 'Dark Romance',
    bgBase: '#080808',
    bgElevated: '#111111',
    surface: '#1B1B1F',
    accent: '#8B5CF6',
    accentDeep: '#6D28D9',
    text: '#F5F5F5',
    textMuted: '#A1A1AA',
    border: 'rgba(139, 92, 246, 0.36)',
    glowRgb: '139, 92, 246',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Crimson',
    bgBase: '#070709',
    bgElevated: '#100E12',
    surface: '#1B161B',
    accent: '#E11D48',
    accentDeep: '#9F1239',
    text: '#F5F5F5',
    textMuted: '#A1A1AA',
    border: 'rgba(225, 29, 72, 0.34)',
    glowRgb: '225, 29, 72',
  },
  'purple-night': {
    id: 'purple-night',
    label: 'Noite Violeta',
    bgBase: '#090710',
    bgElevated: '#120E1D',
    surface: '#1C162B',
    accent: '#A78BFA',
    accentDeep: '#6D28D9',
    text: '#F5F5F5',
    textMuted: '#A1A1AA',
    border: 'rgba(167, 139, 250, 0.36)',
    glowRgb: '167, 139, 250',
  },
  graphite: {
    id: 'graphite',
    label: 'Grafite Minimal',
    bgBase: '#0C0C0E',
    bgElevated: '#141417',
    surface: '#1F1F24',
    accent: '#3B82F6',
    accentDeep: '#1D4ED8',
    text: '#F5F5F5',
    textMuted: '#A1A1AA',
    border: 'rgba(255, 255, 255, 0.14)',
    glowRgb: '59, 130, 246',
  },
};

export const FLOAT_MODE_DIMENSIONS: Record<FloatPlayerMode, { width: number; height: number; label: string }> = {
  compact: { width: 360, height: 108, label: 'Compacto' },
  expanded: { width: 420, height: 274, label: 'Expandido' },
  immersive: { width: 440, height: 432, label: 'Imersivo' },
};

export const FLOAT_AUTO_OPEN_OPTIONS: { id: FloatAutoOpenMode; label: string; hint: string }[] = [
  { id: 'off', label: 'Desligado', hint: 'Abre apenas pelo botão ou atalho global.' },
  { id: 'minimized', label: 'Ao minimizar', hint: 'Aparece sem roubar foco quando o app principal é minimizado.' },
  { id: 'background', label: 'Em segundo plano', hint: 'Aparece ao alternar para outro programa enquanto toca.' },
  { id: 'always', label: 'Sempre ao tocar', hint: 'Abre automaticamente ao iniciar reprodução (respeita fechamento manual).' },
];

export const DEFAULT_FLOAT_SETTINGS: ElectronDesktopSettings = {
  alwaysOnTop: true,
  borderless: false,
  opacity: 0.94,
  keepAliveOnClose: true,
  startMinimized: false,
  autoOpenMiniOnPlay: false,
  autoOpenMode: 'off',
  floatMode: 'expanded',
  floatTheme: 'dark-romance',
  floatGlowIntensity: 65,
  floatShowVisualizer: false,
  floatShowVolume: true,
  floatShowFavorite: true,
  floatShowAlbum: true,
  shortcut: 'CommandOrControl+Shift+M',
  isWayland: false,
};

export interface FloatViewProps {
  state: FloatPlaybackState;
  palette: FloatThemePalette;
  settings: ElectronDesktopSettings;
  onAction: (action: NativeMediaActionEvent['action'], value?: number) => void;
  onChangeMode: (mode: FloatPlayerMode) => void;
  onTogglePin: () => void;
  onChangeOpacity: (val: number) => void;
  onFocusMain: () => void;
  onClose: () => void;
}
