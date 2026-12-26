import React from 'react';
import {
  Heart,
  Maximize2,
  Pause,
  Pin,
  PinOff,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { FloatViewProps } from './types';

export const FloatPlayerCompact: React.FC<FloatViewProps> = ({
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
  const glowAlpha = Math.max(0, Math.min(1, (settings.floatGlowIntensity ?? 65) / 100)) * 0.35;
  const bgAlpha = Math.max(0.55, Math.min(0.98, settings.opacity ?? 0.94));

  return (
    <div
      className="h-screen w-screen flex flex-col justify-between select-none overflow-hidden rounded-2xl border"
      style={{
        backgroundColor: palette.bgBase,
        backgroundImage: `linear-gradient(125deg, ${palette.bgBase} ${Math.round(bgAlpha * 100)}%, ${palette.bgElevated} 100%)`,
        opacity: bgAlpha,
        borderColor: palette.border,
        color: palette.text,
        boxShadow: `0 14px 36px rgba(0,0,0,0.72), 0 0 24px rgba(${palette.glowRgb}, ${state.isPlaying ? glowAlpha : 0.08})`,
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      <div className="flex-1 px-3 pt-2 pb-1 flex items-center gap-2.5 min-w-0">
        {/* Cover */}
        <button
          type="button"
          onClick={onFocusMain}
          title="Abrir janela principal"
          className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/15 cursor-pointer"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          {state.coverUrl ? (
            <img src={state.coverUrl} alt={state.title} className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-xs font-bold"
              style={{ background: `linear-gradient(135deg, ${palette.surface}, ${palette.accentDeep})` }}
            >
              NM
            </div>
          )}
        </button>

        {/* Track info */}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold truncate leading-tight">{state.title || 'NEXUS MEDIA'}</p>
          <p className="text-[11px] truncate" style={{ color: palette.textMuted }}>
            {state.artist || 'Pronto para reproduzir'}
          </p>
        </div>

        {/* Transport & mini actions */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          {settings.floatShowFavorite !== false && (
            <button
              type="button"
              aria-label={state.isFavorite ? 'Descurtir' : 'Curtir'}
              onClick={() => onAction('like')}
              className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              style={{ color: state.isFavorite ? '#FF1E42' : palette.textMuted }}
            >
              <Heart className="w-3.5 h-3.5" fill={state.isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
          <button
            type="button"
            aria-label="Anterior"
            onClick={() => onAction('prev')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" fill="currentColor" />
          </button>
          <button
            type="button"
            aria-label={state.isPlaying ? 'Pausar' : 'Reproduzir'}
            onClick={() => onAction('toggle')}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shadow-md"
            style={{ background: `linear-gradient(135deg, ${palette.accent}, ${palette.accentDeep})` }}
          >
            {state.isPlaying ? (
              <Pause className="w-3.5 h-3.5" fill="currentColor" />
            ) : (
              <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            aria-label="Próxima"
            onClick={() => onAction('next')}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" fill="currentColor" />
          </button>

          <div className="w-px h-4 bg-white/10 mx-1" />

          <button
            type="button"
            title={settings.alwaysOnTop ? 'Desafixar do topo' : 'Fixar no topo'}
            onClick={onTogglePin}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: settings.alwaysOnTop ? palette.accent : palette.textMuted }}
          >
            {settings.alwaysOnTop ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
          </button>
          <button
            type="button"
            title="Modo Expandido"
            onClick={() => onChangeMode('expanded')}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            title="Fechar Float Player"
            onClick={onClose}
            className="p-1 rounded hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
            style={{ color: palette.textMuted }}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Slim interactive seek bar */}
      <div
        className="relative h-2.5 w-full flex items-end cursor-pointer"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="w-full h-[3px] bg-white/10 overflow-hidden">
          <div
            className="h-full origin-left transition-transform duration-150"
            style={{
              transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})`,
              background: `linear-gradient(90deg, ${palette.accentDeep}, ${palette.accent})`,
            }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={state.durationSec || 1}
          step={0.5}
          value={Math.min(state.durationSec || 1, state.positionSec)}
          aria-label="Posição da música"
          onChange={(e) => onAction('seek', Number(e.target.value))}
          className="absolute inset-0 w-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
};
