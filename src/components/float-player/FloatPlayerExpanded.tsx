import React from 'react';
import {
  ExternalLink,
  Heart,
  Maximize2,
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

export const FloatPlayerExpanded: React.FC<FloatViewProps> = ({
  state,
  palette,
  settings,
  onAction,
  onChangeMode,
  onTogglePin,
  onChangeOpacity,
  onFocusMain,
  onClose,
}) => {
  const progress = state.durationSec > 0 ? Math.min(100, (state.positionSec / state.durationSec) * 100) : 0;
  const vol = typeof state.volume === 'number' ? Math.max(0, Math.min(1, state.volume)) : 0.85;
  const glowAlpha = Math.max(0, Math.min(1, (settings.floatGlowIntensity ?? 65) / 100)) * 0.32;
  const bgAlpha = Math.max(0.55, Math.min(0.99, settings.opacity ?? 0.94));

  return (
    <div
      className="h-screen w-screen flex flex-col justify-between p-3.5 select-none overflow-hidden rounded-2xl border"
      style={{
        background: `linear-gradient(155deg, ${palette.bgBase} 0%, ${palette.bgElevated} 55%, ${palette.surface} 100%)`,
        opacity: bgAlpha,
        borderColor: palette.border,
        color: palette.text,
        boxShadow: `0 20px 48px rgba(0,0,0,0.78), 0 0 32px rgba(${palette.glowRgb}, ${state.isPlaying ? glowAlpha : 0.08})`,
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      {/* Header Bar */}
      <div
        className="flex items-center justify-between gap-2 pb-2 border-b border-white/10"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: state.isPlaying ? palette.accent : palette.textMuted }}
          />
          <span className="text-[10px] font-mono-tabular uppercase tracking-[0.2em]" style={{ color: palette.textMuted }}>
            NEXUS FLOAT
          </span>
        </div>

        <div className="flex items-center gap-1">
          <input
            type="range"
            min={0.5}
            max={1}
            step={0.05}
            value={settings.opacity ?? 0.94}
            title="Opacidade da janela"
            onChange={(e) => onChangeOpacity(Number(e.target.value))}
            className="w-12 h-1 cursor-pointer accent-violet-500"
          />
          <button
            type="button"
            title={settings.alwaysOnTop ? 'Desafixar do topo' : 'Fixar sempre no topo'}
            onClick={onTogglePin}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: settings.alwaysOnTop ? palette.accent : palette.textMuted }}
          >
            {settings.alwaysOnTop ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            title="Modo Compacto"
            onClick={() => onChangeMode('compact')}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Modo Imersivo"
            onClick={() => onChangeMode('immersive')}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Focar app principal"
            onClick={onFocusMain}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Fechar Float Player"
            onClick={onClose}
            className="p-1 rounded hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex items-center gap-3.5 my-2 min-w-0">
        <div
          className="w-[74px] h-[74px] rounded-2xl overflow-hidden shrink-0 border border-white/15 shadow-xl"
          style={{ boxShadow: `0 8px 24px rgba(${palette.glowRgb}, ${state.isPlaying ? 0.28 : 0.1})` }}
        >
          {state.coverUrl ? (
            <img src={state.coverUrl} alt={state.title} className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-lg font-bold"
              style={{ background: `linear-gradient(135deg, ${palette.surface}, ${palette.accentDeep})` }}
            >
              NM
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
          <p className="text-sm font-bold truncate leading-tight">{state.title || 'NEXUS MEDIA'}</p>
          <p className="text-xs truncate" style={{ color: palette.textMuted }}>
            {state.artist || 'Aguardando música...'}
          </p>
          {settings.floatShowAlbum !== false && state.album && (
            <p className="text-[11px] truncate opacity-75" style={{ color: palette.textMuted }}>
              {state.album}
            </p>
          )}
        </div>

        {settings.floatShowFavorite !== false && (
          <button
            type="button"
            aria-label={state.isFavorite ? 'Descurtir faixa' : 'Curtir faixa'}
            onClick={() => onAction('like')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer shrink-0"
            style={{
              color: state.isFavorite ? '#FF1E42' : palette.textMuted,
              WebkitAppRegion: 'no-drag',
            } as React.CSSProperties}
          >
            <Heart className="w-4 h-4" fill={state.isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Seekbar */}
      <div
        className="flex items-center gap-2 text-[10px] font-mono-tabular"
        style={{ color: palette.textMuted, WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <span className="w-8">{formatDuration(state.positionSec)}</span>
        <input
          type="range"
          min={0}
          max={state.durationSec || 1}
          step={0.5}
          value={Math.min(state.durationSec || 1, state.positionSec)}
          aria-label="Progresso da música"
          onChange={(e) => onAction('seek', Number(e.target.value))}
          className="flex-1 h-1 rounded-full cursor-pointer accent-violet-500"
          style={{
            background: `linear-gradient(to right, ${palette.accent} ${progress}%, rgba(255,255,255,0.16) ${progress}%)`,
          }}
        />
        <span className="w-8 text-right">{formatDuration(state.durationSec)}</span>
      </div>

      {/* Transport Controls */}
      <div
        className="flex items-center justify-between pt-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          aria-label="Alternar aleatório"
          onClick={() => onAction('shuffle')}
          className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          style={{ color: state.shuffle ? palette.accent : palette.textMuted }}
        >
          <Shuffle className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Música anterior"
            onClick={() => onAction('prev')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-4 h-4" fill="currentColor" />
          </button>
          <button
            type="button"
            aria-label={state.isPlaying ? 'Pausar' : 'Reproduzir'}
            onClick={() => onAction('toggle')}
            className="w-11 h-11 rounded-full flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            style={{ background: `linear-gradient(135deg, ${palette.accent}, ${palette.accentDeep})` }}
          >
            {state.isPlaying ? (
              <Pause className="w-5 h-5" fill="currentColor" />
            ) : (
              <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            aria-label="Próxima música"
            onClick={() => onAction('next')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" fill="currentColor" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Alternar repetição"
          onClick={() => onAction('repeat')}
          className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          style={{ color: state.repeat && state.repeat !== 'off' ? palette.accent : palette.textMuted }}
        >
          {state.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
        </button>
      </div>

      {/* Volume Bar */}
      {settings.floatShowVolume !== false && (
        <div
          className="flex items-center gap-2 pt-1.5 mt-1 border-t border-white/10"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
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
            aria-label="Volume do Nexus Float Player"
            onChange={(e) => onAction('volume', Number(e.target.value))}
            className="flex-1 h-1 cursor-pointer accent-violet-500"
          />
          <span className="text-[10px] font-mono-tabular w-8 text-right" style={{ color: palette.textMuted }}>
            {Math.round(vol * 100)}%
          </span>
        </div>
      )}
    </div>
  );
};
