import React from 'react';
import {
  ExternalLink,
  Heart,
  Minimize2,
  Pause,
  Pin,
  PinOff,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatDuration } from '../../utils/classifier';
import { FloatViewProps } from './types';

export const FloatPlayerImmersive: React.FC<FloatViewProps> = ({
  state,
  palette,
  settings,
  onAction,
  onChangeMode,
  onTogglePin,
  onFocusMain,
  onClose,
}) => {
  const progress = state.durationSec > 0 ? Math.min(100, (state.positionSec / state.durationSec) * 100) : 0;
  const vol = typeof state.volume === 'number' ? Math.max(0, Math.min(1, state.volume)) : 0.85;
  const glowRatio = Math.max(0, Math.min(1, (settings.floatGlowIntensity ?? 65) / 100));
  const bgAlpha = Math.max(0.6, Math.min(0.99, settings.opacity ?? 0.94));

  return (
    <div
      className="relative h-screen w-screen flex flex-col justify-between p-4 select-none overflow-hidden rounded-3xl border"
      style={{
        backgroundColor: palette.bgBase,
        opacity: bgAlpha,
        borderColor: palette.border,
        color: palette.text,
        boxShadow: `0 24px 60px rgba(0,0,0,0.85), 0 0 42px rgba(${palette.glowRgb}, ${state.isPlaying ? glowRatio * 0.42 : 0.1})`,
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      {/* Artwork Ambient Backdrop */}
      {state.coverUrl && (
        <img
          src={state.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-35"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 34%, rgba(${palette.glowRgb}, ${0.22 * glowRatio}) 0%, ${palette.bgBase}D9 58%, ${palette.bgBase}FA 100%)`,
        }}
      />

      {/* Top Controls */}
      <div
        className="relative z-10 flex items-center justify-between gap-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <span className="text-[10px] font-mono-tabular uppercase tracking-[0.22em]" style={{ color: palette.textMuted }}>
          NEXUS IMMERSIVE
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={settings.alwaysOnTop ? 'Desafixar do topo' : 'Fixar sempre no topo'}
            onClick={onTogglePin}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: settings.alwaysOnTop ? palette.accent : palette.textMuted }}
          >
            {settings.alwaysOnTop ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            title="Voltar ao Modo Expandido"
            onClick={() => onChangeMode('expanded')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Focar app principal"
            onClick={onFocusMain}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Fechar Float Player"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Circular Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3.5 py-2">
        <div className="relative w-[178px] h-[178px] flex items-center justify-center">
          <svg viewBox="0 0 180 180" className="absolute inset-0 w-full h-full">
            <circle cx="90" cy="90" r="84" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
            <circle
              cx="90"
              cy="90"
              r="84"
              fill="none"
              stroke={palette.accent}
              strokeWidth="4.5"
              strokeDasharray={2 * Math.PI * 84}
              strokeDashoffset={(2 * Math.PI * 84) * (1 - progress / 100)}
              strokeLinecap="round"
              transform="rotate(-90 90 90)"
              style={{ transition: 'stroke-dashoffset 0.25s linear' }}
            />
          </svg>
          <div className="w-[152px] h-[152px] rounded-full overflow-hidden border border-white/20 shadow-2xl">
            {state.coverUrl ? (
              <img src={state.coverUrl} alt={state.title} className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-3xl font-bold"
                style={{ background: `linear-gradient(135deg, ${palette.surface}, ${palette.accentDeep})` }}
              >
                NM
              </div>
            )}
          </div>
        </div>

        <div className="text-center max-w-full px-3">
          <h2 className="text-base font-bold truncate">{state.title || 'NEXUS MEDIA'}</h2>
          <p className="text-xs truncate mt-0.5" style={{ color: palette.textMuted }}>
            {state.artist || 'Pronto para reproduzir'}
            {settings.floatShowAlbum !== false && state.album ? ` · ${state.album}` : ''}
          </p>
        </div>

        {/* Honest sync status indicator when visualizer toggle is enabled (no fake FFT bars in child window) */}
        {settings.floatShowVisualizer && (
          <p className="text-[10px] tracking-wide px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10" style={{ color: palette.textMuted }}>
            Visualizador FFT real disponível na janela principal
          </p>
        )}
      </div>

      {/* Footer Controls */}
      <div className="relative z-10 flex flex-col gap-2.5" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <div className="flex items-center gap-2 text-[10px] font-mono-tabular" style={{ color: palette.textMuted }}>
          <span className="w-8">{formatDuration(state.positionSec)}</span>
          <input
            type="range"
            min={0}
            max={state.durationSec || 1}
            step={0.5}
            value={Math.min(state.durationSec || 1, state.positionSec)}
            aria-label="Progresso"
            onChange={(e) => onAction('seek', Number(e.target.value))}
            className="flex-1 h-1 rounded-full cursor-pointer accent-violet-500"
            style={{
              background: `linear-gradient(to right, ${palette.accent} ${progress}%, rgba(255,255,255,0.16) ${progress}%)`,
            }}
          />
          <span className="w-8 text-right">{formatDuration(state.durationSec)}</span>
        </div>

        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            aria-label="Aleatório"
            onClick={() => onAction('shuffle')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: state.shuffle ? palette.accent : palette.textMuted }}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Anterior"
            onClick={() => onAction('prev')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-5 h-5" fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label={state.isPlaying ? 'Pausar' : 'Reproduzir'}
            onClick={() => onAction('toggle')}
            className="w-13 h-13 rounded-full flex items-center justify-center shadow-2xl cursor-pointer transition-transform active:scale-95"
            style={{ background: `linear-gradient(135deg, ${palette.accent}, ${palette.accentDeep})` }}
          >
            {state.isPlaying ? (
              <Pause className="w-6 h-6" fill="currentColor" />
            ) : (
              <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            aria-label="Próxima"
            onClick={() => onAction('next')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-5 h-5" fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label="Repetição"
            onClick={() => onAction('repeat')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: state.repeat && state.repeat !== 'off' ? palette.accent : palette.textMuted }}
          >
            {state.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          {settings.floatShowVolume !== false ? (
            <div className="flex items-center gap-2 flex-1">
              <button
                type="button"
                aria-label={vol === 0 ? 'Ativar som' : 'Silenciar'}
                onClick={() => onAction('volume', vol === 0 ? 0.8 : 0)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
                style={{ color: palette.textMuted }}
              >
                {vol === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={vol}
                aria-label="Volume"
                onChange={(e) => onAction('volume', Number(e.target.value))}
                className="flex-1 h-1 cursor-pointer accent-violet-500"
              />
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {settings.floatShowFavorite !== false && (
            <button
              type="button"
              aria-label={state.isFavorite ? 'Descurtir' : 'Curtir'}
              onClick={() => onAction('like')}
              className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              style={{ color: state.isFavorite ? '#FF1E42' : palette.textMuted }}
            >
              <Heart className="w-4 h-4" fill={state.isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
