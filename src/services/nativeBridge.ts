/**
 * Safe bridge to optional native Capacitor plugins (Android & iOS)
 * and Electron Desktop IPC bridge (Windows & Linux).
 *
 * All methods gracefully no-op on Web/PWA or when native runtimes are absent.
 */

export interface NativeMediaActionEvent {
  action: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek' | 'like' | 'volume' | 'shuffle' | 'repeat';
  value?: number;
}

export interface AndroidWidgetCustomConfig {
  bgColor: string;
  accentColor: string;
  textColor: string;
  bgOpacity: number; // 30..100
  showAlbum: boolean;
  showProgress: boolean;
  showFavorite: boolean;
}

export type FloatPlayerMode = 'compact' | 'expanded' | 'immersive';
export type FloatAutoOpenMode = 'off' | 'minimized' | 'background' | 'always';
export type FloatPlayerTheme = 'dark-romance' | 'obsidian' | 'purple-night' | 'graphite';

export interface ElectronDesktopSettings {
  alwaysOnTop: boolean;
  borderless: boolean;
  opacity: number;
  keepAliveOnClose: boolean;
  startMinimized: boolean;
  autoOpenMiniOnPlay: boolean;
  autoOpenMode?: FloatAutoOpenMode;
  floatMode?: FloatPlayerMode;
  floatTheme?: FloatPlayerTheme;
  floatGlowIntensity?: number; // 0..100
  floatShowVisualizer?: boolean;
  floatShowVolume?: boolean;
  floatShowFavorite?: boolean;
  floatShowAlbum?: boolean;
  shortcut: string;
  isWayland?: boolean;
}

export interface NexusElectronAPI {
  isElectron: boolean;
  platform: string;
  getVersion: () => Promise<string>;
  miniPlayer: {
    open: (opts?: unknown) => Promise<boolean>;
    close: () => Promise<boolean>;
    toggle: () => Promise<boolean>;
    setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
    setBorderless: (borderless: boolean) => Promise<boolean>;
    setMode?: (mode: FloatPlayerMode) => Promise<FloatPlayerMode>;
    resetPosition?: () => Promise<boolean>;
    setOpacity: (opacity: number) => Promise<number>;
    focusMain: () => Promise<boolean>;
    getSettings: () => Promise<ElectronDesktopSettings>;
    updateSettings: (partial: Partial<ElectronDesktopSettings>) => Promise<ElectronDesktopSettings>;
  };
  syncPlaybackState: (state: {
    title: string;
    artist: string;
    album?: string;
    coverUrl?: string;
    isPlaying: boolean;
    isFavorite?: boolean;
    volume?: number;
    shuffle?: boolean;
    repeat?: string;
    positionSec: number;
    durationSec: number;
    positionOnly?: boolean;
  }) => void;
  sendMediaAction: (action: NativeMediaActionEvent['action'], value?: number) => void;
  onMediaAction: (callback: (payload: NativeMediaActionEvent) => void) => () => void;
  onPlaybackState: (callback: (state: Record<string, unknown>) => void) => () => void;
  onMiniSettingsChanged: (callback: (cfg: ElectronDesktopSettings) => void) => () => void;
}

interface NativePlaybackPlugin {
  updatePlaybackState?(opts: {
    title: string;
    artist: string;
    album?: string;
    coverUrl?: string;
    isPlaying: boolean;
    isFavorite?: boolean;
    positionSec: number;
    durationSec: number;
  }): Promise<void>;
  setWidgetConfig?(opts: Partial<AndroidWidgetCustomConfig>): Promise<{ saved: boolean }>;
  requestBatteryOptimizationExemption?(): Promise<{ requested: boolean; alreadyIgnoring?: boolean }>;
  isIgnoringBatteryOptimizations?(): Promise<{ ignoring: boolean }>;
  refreshWidgets?(): Promise<void>;
  addListener?(
    event: 'mediaAction',
    listener: (payload: NativeMediaActionEvent) => void
  ): Promise<{ remove: () => void }> | { remove: () => void };
}

interface NativeOverlayPlugin {
  canDrawOverlays?(): Promise<{ granted: boolean }>;
  requestOverlayPermission?(): Promise<{ requested: boolean }>;
  showFloatingLyrics?(opts: { text: string; title?: string; artist?: string }): Promise<{ shown: boolean }>;
  updateFloatingLyrics?(opts: { text: string }): Promise<void>;
  hideFloatingLyrics?(): Promise<void>;
  showFloatingPlayer?(opts: { title: string; artist?: string; isPlaying: boolean }): Promise<{ shown: boolean }>;
  hideFloatingPlayer?(): Promise<void>;
}

function getCapPlugin<T>(name: string): T | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cap = (window as any).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  const plugin = cap.Plugins?.[name];
  return plugin ? (plugin as T) : null;
}

export function getElectronAPI(): NexusElectronAPI | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const api = (window as any).nexusElectron as NexusElectronAPI | undefined;
  return api?.isElectron ? api : null;
}

export function isNativeAndroidRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cap = (window as any).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
}

export function isNativeIOSRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cap = (window as any).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'ios');
}

export async function syncNativePlaybackAndWidgets(payload: {
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  isPlaying: boolean;
  isFavorite?: boolean;
  volume?: number;
  shuffle?: boolean;
  repeat?: string;
  positionSec: number;
  durationSec: number;
  positionOnly?: boolean;
}): Promise<void> {
  const electron = getElectronAPI();
  if (electron) {
    try {
      electron.syncPlaybackState(payload);
    } catch {
      // Ignore IPC errors
    }
  }

  const plugin = getCapPlugin<NativePlaybackPlugin>('NexusPlayback');
  if (!plugin?.updatePlaybackState) return;
  try {
    await plugin.updatePlaybackState(payload);
  } catch {
    // Never interrupt JS audio playback if native widget/service call fails
  }
}

export function subscribeNativeMediaActions(
  handler: (event: NativeMediaActionEvent) => void
): () => void {
  const cleanups: Array<() => void> = [];

  const electron = getElectronAPI();
  if (electron) {
    cleanups.push(electron.onMediaAction(handler));
  }

  const plugin = getCapPlugin<NativePlaybackPlugin>('NexusPlayback');
  if (plugin?.addListener) {
    try {
      const maybePromise = plugin.addListener('mediaAction', handler);
      Promise.resolve(maybePromise)
        .then((handle) => {
          if (handle && typeof handle.remove === 'function') {
            cleanups.push(() => handle.remove());
          }
        })
        .catch(() => {
          // Ignore unsupported listener
        });
    } catch {
      // Ignore
    }
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

export async function updateAndroidCustomWidgetConfig(
  config: Partial<AndroidWidgetCustomConfig>
): Promise<boolean> {
  const plugin = getCapPlugin<NativePlaybackPlugin>('NexusPlayback');
  if (!plugin?.setWidgetConfig) return false;
  try {
    const res = await plugin.setWidgetConfig(config);
    return Boolean(res?.saved);
  } catch {
    return false;
  }
}

export async function requestNativeBatteryExemption(): Promise<{ supported: boolean; requested: boolean; alreadyIgnoring?: boolean }> {
  const plugin = getCapPlugin<NativePlaybackPlugin>('NexusPlayback');
  if (!plugin?.requestBatteryOptimizationExemption) {
    return { supported: false, requested: false };
  }
  try {
    const res = await plugin.requestBatteryOptimizationExemption();
    return { supported: true, requested: Boolean(res?.requested), alreadyIgnoring: res?.alreadyIgnoring };
  } catch {
    return { supported: true, requested: false };
  }
}

export async function checkNativeOverlayPermission(): Promise<{ supported: boolean; granted: boolean }> {
  const plugin = getCapPlugin<NativeOverlayPlugin>('NexusOverlay');
  if (!plugin?.canDrawOverlays) return { supported: false, granted: false };
  try {
    const res = await plugin.canDrawOverlays();
    return { supported: true, granted: Boolean(res?.granted) };
  } catch {
    return { supported: true, granted: false };
  }
}

export async function requestNativeOverlayPermission(): Promise<boolean> {
  const plugin = getCapPlugin<NativeOverlayPlugin>('NexusOverlay');
  if (!plugin?.requestOverlayPermission) return false;
  try {
    const res = await plugin.requestOverlayPermission();
    return Boolean(res?.requested);
  } catch {
    return false;
  }
}

export async function syncNativeFloatingLyrics(text: string, title?: string, artist?: string): Promise<void> {
  const plugin = getCapPlugin<NativeOverlayPlugin>('NexusOverlay');
  if (!plugin) return;
  try {
    if (!text) {
      await plugin.hideFloatingLyrics?.();
    } else if (title) {
      await plugin.showFloatingLyrics?.({ text, title, artist });
    } else {
      await plugin.updateFloatingLyrics?.({ text });
    }
  } catch {
    // Ignore overlay failure
  }
}

export async function syncNativeFloatingPlayer(payload: {
  enabled: boolean;
  title?: string;
  artist?: string;
  isPlaying?: boolean;
}): Promise<boolean> {
  const plugin = getCapPlugin<NativeOverlayPlugin>('NexusOverlay');
  if (!plugin) return false;
  try {
    if (!payload.enabled) {
      await plugin.hideFloatingPlayer?.();
      return false;
    }
    const res = await plugin.showFloatingPlayer?.({
      title: payload.title || 'NEXUS MEDIA',
      artist: payload.artist || '',
      isPlaying: Boolean(payload.isPlaying),
    });
    return Boolean(res?.shown);
  } catch {
    return false;
  }
}

export async function setNativeTrackAsRingtone(uri?: string): Promise<{ supported: boolean; granted: boolean; reason?: string }> {
  if (!uri) return { supported: false, granted: false, reason: 'URI nativa não disponível para este arquivo.' };
  const plugin = getCapPlugin<{ setAsRingtone?: (opts: { uri: string }) => Promise<{ granted: boolean; reason?: string }> }>('MediaStore');
  if (!plugin?.setAsRingtone) {
    return { supported: false, granted: false, reason: 'Definição automática disponível no APK Android.' };
  }
  try {
    const res = await plugin.setAsRingtone({ uri });
    return { supported: true, granted: Boolean(res?.granted), reason: res?.reason };
  } catch (err) {
    return {
      supported: true,
      granted: false,
      reason: err instanceof Error ? err.message : 'Falha ao definir toque no sistema.',
    };
  }
}
