import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ElectronDesktopSettings,
  FloatPlayerMode,
  getElectronAPI,
  NativeMediaActionEvent,
} from '../services/nativeBridge';
import { FloatPlayerCompact } from './float-player/FloatPlayerCompact';
import { FloatPlayerExpanded } from './float-player/FloatPlayerExpanded';
import { FloatPlayerImmersive } from './float-player/FloatPlayerImmersive';
import {
  DEFAULT_FLOAT_SETTINGS,
  FLOAT_MODE_DIMENSIONS,
  FLOAT_THEME_PALETTES,
  FloatPlaybackState,
} from './float-player/types';

/**
 * NEXUS FLOAT PLAYER (Windows & Linux Desktop + Browser Pop-up fallback):
 * - Single source of truth: connects strictly to the main window's audio engine
 *   via Electron IPC and a single persistent BroadcastChannel('nexus-media-sync').
 * - Supports 3 modes: Compact, Expanded, Immersive.
 */
export const DesktopMiniPlayer: React.FC = () => {
  const electron = getElectronAPI();
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [state, setState] = useState<FloatPlaybackState>({
    title: 'NEXUS MEDIA',
    artist: 'Aguardando faixa...',
    album: '',
    coverUrl: '',
    isPlaying: false,
    isFavorite: false,
    volume: 0.85,
    shuffle: false,
    repeat: 'off',
    positionSec: 0,
    durationSec: 0,
  });
  const [settings, setSettings] = useState<ElectronDesktopSettings>(DEFAULT_FLOAT_SETTINGS);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';

    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexus-media-sync') : null;
    channelRef.current = channel;
    if (channel) {
      channel.onmessage = (evt) => {
        if (evt.data?.type === 'state' && evt.data.payload) {
          setState((prev) => ({ ...prev, ...evt.data.payload }));
        }
      };
      channel.postMessage({ type: 'request-state' });
    }

    const cleanups: Array<() => void> = [];
    if (electron) {
      void electron.miniPlayer.getSettings().then((cfg) => {
        setSettings({ ...DEFAULT_FLOAT_SETTINGS, ...cfg });
      });
      cleanups.push(
        electron.onPlaybackState((payload) => {
          setState((prev) => ({ ...prev, ...(payload as Partial<FloatPlaybackState>) }));
        })
      );
      cleanups.push(
        electron.onMiniSettingsChanged((cfg) => {
          setSettings({ ...DEFAULT_FLOAT_SETTINGS, ...cfg });
        })
      );
    }

    return () => {
      channel?.close();
      channelRef.current = null;
      for (const fn of cleanups) fn();
    };
  }, [electron]);

  const sendAction = useCallback(
    (action: NativeMediaActionEvent['action'], value?: number) => {
      if (electron) {
        electron.sendMediaAction(action, value);
      } else {
        channelRef.current?.postMessage({ type: 'action', payload: { action, value } });
      }
      // Optimistic lightweight UI update for volume slider smoothness
      if (action === 'volume' && typeof value === 'number') {
        setState((prev) => ({ ...prev, volume: value }));
      }
    },
    [electron]
  );

  const handleChangeMode = useCallback(
    (nextMode: FloatPlayerMode) => {
      setSettings((prev) => ({ ...prev, floatMode: nextMode }));
      if (electron?.miniPlayer.setMode) {
        void electron.miniPlayer.setMode(nextMode);
      } else if (electron) {
        void electron.miniPlayer.updateSettings({ floatMode: nextMode });
      } else {
        const dims = FLOAT_MODE_DIMENSIONS[nextMode];
        try {
          window.resizeTo(dims.width + 16, dims.height + 40);
        } catch {
          // Browser may block resizeTo on user tabs
        }
      }
    },
    [electron]
  );

  const handleTogglePin = useCallback(() => {
    const next = !settings.alwaysOnTop;
    setSettings((prev) => ({ ...prev, alwaysOnTop: next }));
    void electron?.miniPlayer.setAlwaysOnTop(next);
  }, [electron, settings.alwaysOnTop]);

  const handleChangeOpacity = useCallback(
    (val: number) => {
      setSettings((prev) => ({ ...prev, opacity: val }));
      void electron?.miniPlayer.setOpacity(val);
    },
    [electron]
  );

  const handleFocusMain = useCallback(() => {
    if (electron) void electron.miniPlayer.focusMain();
    else window.opener?.focus?.();
  }, [electron]);

  const handleClose = useCallback(() => {
    if (electron) void electron.miniPlayer.close();
    else window.close();
  }, [electron]);

  const activeMode: FloatPlayerMode = settings.floatMode ?? (settings.borderless ? 'compact' : 'expanded');
  const palette = FLOAT_THEME_PALETTES[settings.floatTheme ?? 'dark-romance'] ?? FLOAT_THEME_PALETTES['dark-romance'];

  const viewProps = {
    state,
    palette,
    settings,
    onAction: sendAction,
    onChangeMode: handleChangeMode,
    onTogglePin: handleTogglePin,
    onChangeOpacity: handleChangeOpacity,
    onFocusMain: handleFocusMain,
    onClose: handleClose,
  };

  if (activeMode === 'compact') {
    return <FloatPlayerCompact {...viewProps} />;
  }
  if (activeMode === 'immersive') {
    return <FloatPlayerImmersive {...viewProps} />;
  }
  return <FloatPlayerExpanded {...viewProps} />;
};
