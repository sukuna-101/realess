import React, { useEffect, useState } from 'react';
import {
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Pin,
  PinOff,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { getElectronAPI } from '../services/nativeBridge';
import { formatDuration } from '../utils/classifier';

interface MiniPlaybackState {
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  isPlaying: boolean;
  isFavorite?: boolean;
  positionSec: number;
  durationSec: number;
}

/**
 * Independent Desktop Mini Player Pop-up (Master 2.0 §2.6):
 * - Runs inside Electron's frameless always-on-top BrowserWindow (`/?mode=mini-player`)
 * - Also works gracefully as a browser pop-up window synced via BroadcastChannel('nexus-media-sync')
 */
export const DesktopMiniPlayer: React.FC = () => {
  const electron = getElectronAPI();
  const [state, setState] = useState<MiniPlaybackState>({
    title: 'NEXUS MEDIA',
    artist: 'Aguardando faixa...',
    album: '',
    coverUrl: '',
    isPlaying: false,
    isFavorite: false,
    positionSec: 0,
    durationSec: 0,
  });
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [borderless, setBorderless] = useState(false);
  const [opacity, setOpacity] = useState(0.95);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';

    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexus-media-sync') : null;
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
        setAlwaysOnTop(Boolean(cfg.alwaysOnTop));
        setBorderless(Boolean(cfg.borderless));
        setOpacity(Number(cfg.opacity) || 0.95);
      });
      cleanups.push(
        electron.onPlaybackState((payload) => {
          setState((prev) => ({ ...prev, ...(payload as Partial<MiniPlaybackState>) }));
        })
      );
      cleanups.push(
        electron.onMiniSettingsChanged((cfg) => {
          setAlwaysOnTop(Boolean(cfg.alwaysOnTop));
          setBorderless(Boolean(cfg.borderless));
          setOpacity(Number(cfg.opacity) || 0.95);
        })
      );
    }

    return () => {
      channel?.close();
      for (const fn of cleanups) fn();
    };
  }, [electron]);

  const sendAction = (action: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'like' | 'seek', value?: number) => {
    if (electron) {
      electron.sendMediaAction(action, value);
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('nexus-media-sync');
      ch.postMessage({ type: 'action', payload: { action, value } });
      ch.close();
    }
  };

  const progress = state.durationSec > 0 ? Math.min(100, (state.positionSec / state.durationSec) * 100) : 0;

  return (
    <div
      className={`h-screen w-screen flex flex-col justify-between select-none overflow-hidden text-white ${
        borderless ? 'rounded-2xl p-2.5' : 'rounded-2xl p-3 border'
      }`}
      style={{
        background: `rgba(10, 8, 16, ${Math.max(0.55, Math.min(0.98, opacity))})`,
        borderColor: borderless ? 'transparent' : 'rgba(255, 46, 76, 0.38)',
        backdropFilter: 'blur(20px)',
        boxShadow: borderless ? 'none' : '0 18px 42px rgba(0,0,0,0.68)',
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      {/* Top window controls (hidden in ultra-compact borderless mode) */}
      {!borderless && (
        <div
          className="flex items-center justify-between gap-2 text-[10px] text-white/55 mb-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <span className="font-mono-tabular tracking-[0.18em] uppercase">NEXUS MINI</span>
          <div className="flex items-center gap-1">
            <input
              type="range"
              min={0.5}
              max={1}
              step={0.05}
              value={opacity}
              title="Transparência do Mini Player"
              onChange={(e) => {
                const v = Number(e.target.value);
                setOpacity(v);
                void electron?.miniPlayer.setOpacity(v);
              }}
              className="w-14 accent-rose-500 cursor-pointer"
            />
            <button
              type="button"
              title={alwaysOnTop ? 'Desafixar do topo' : 'Fixar sempre no topo'}
              onClick={() => {
                const next = !alwaysOnTop;
                setAlwaysOnTop(next);
                void electron?.miniPlayer.setAlwaysOnTop(next);
              }}
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: alwaysOnTop ? '#FF2E4C' : 'rgba(255,255,255,0.6)' }}
            >
              {alwaysOnTop ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              title="Modo compacto sem bordas"
              onClick={() => {
                setBorderless(true);
                void electron?.miniPlayer.setBorderless(true);
              }}
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Abrir janela principal"
              onClick={() => {
                if (electron) void electron.miniPlayer.focusMain();
                else window.opener?.focus?.();
              }}
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Fechar Mini Player"
              onClick={() => {
                if (electron) void electron.miniPlayer.close();
                else window.close();
              }}
              className="p-1 rounded hover:bg-rose-500/30 hover:text-rose-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Track Row + Playback Controls */}
      <div className="flex items-center gap-3 min-w-0">
        {state.coverUrl ? (
          <img
            src={state.coverUrl}
            alt={state.title}
            className={`${borderless ? 'w-11 h-11' : 'w-14 h-14'} rounded-xl object-cover shrink-0 border border-white/15`}
          />
        ) : (
          <div
            className={`${borderless ? 'w-11 h-11' : 'w-14 h-14'} rounded-xl shrink-0 flex items-center justify-center font-bold text-sm border border-rose-500/40`}
            style={{ background: 'linear-gradient(135deg, #24102E, #3B0B1B)' }}
          >
            NM
          </div>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold truncate leading-tight">{state.title || 'NEXUS MEDIA'}</p>
          <p className="text-[11px] text-white/65 truncate">{state.artist || 'Pronto para ouvir'}</p>
          {!borderless && state.album && (
            <p className="text-[10px] text-white/40 truncate">{state.album}</p>
          )}
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            type="button"
            aria-label="Curtir faixa"
            onClick={() => sendAction('like')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: state.isFavorite ? '#FF2E4C' : 'rgba(255,255,255,0.65)' }}
          >
            <Heart className="w-3.5 h-3.5" fill={state.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            aria-label="Anterior"
            onClick={() => sendAction('prev')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-4 h-4" fill="currentColor" />
          </button>
          <button
            type="button"
            aria-label={state.isPlaying ? 'Pausar' : 'Reproduzir'}
            onClick={() => sendAction('toggle')}
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
            style={{ background: 'linear-gradient(135deg, #B00020, #FF2E4C)' }}
          >
            {state.isPlaying ? <Pause className="w-4 h-4" fill="currentColor" /> : <Play className="w-4 h-4 ml-0.5" fill="currentColor" />}
          </button>
          <button
            type="button"
            aria-label="Próxima"
            onClick={() => sendAction('next')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" fill="currentColor" />
          </button>
          {borderless && (
            <button
              type="button"
              title="Restaurar bordas"
              onClick={() => {
                setBorderless(false);
                void electron?.miniPlayer.setBorderless(false);
              }}
              className="p-1 rounded hover:bg-white/10 text-white/60 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div
        className="flex items-center gap-2 mt-2 text-[10px] font-mono-tabular text-white/55"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <span className="w-8">{formatDuration(state.positionSec)}</span>
        <input
          type="range"
          min={0}
          max={state.durationSec || 1}
          step={0.5}
          value={Math.min(state.durationSec || 1, state.positionSec)}
          aria-label="Progresso no Mini Player"
          onChange={(e) => sendAction('seek', Number(e.target.value))}
          className="flex-1 h-1 accent-rose-500 cursor-pointer"
          style={{
            background: `linear-gradient(to right, #FF2E4C ${progress}%, rgba(255,255,255,0.18) ${progress}%)`,
          }}
        />
        <span className="w-8 text-right">{formatDuration(state.durationSec)}</span>
      </div>
    </div>
  );
};
