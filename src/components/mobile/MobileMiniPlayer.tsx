import React, { useRef } from 'react';
import { Heart, ListMusic, Pause, Play, SkipForward } from 'lucide-react';
import { MediaArtwork } from '../NeutralCover';
import { useNexus, usePlaybackTime } from '../../context/NexusContext';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';

interface MobileMiniPlayerProps {
  palette: MobileSurfacePalette;
  onOpenQueue: () => void;
  onOpenEq?: () => void;
  embedded?: boolean;
}

export const MobileMiniPlayer: React.FC<MobileMiniPlayerProps> = ({
  palette,
  onOpenQueue,
  embedded = false,
}) => {
  const {
    currentMedia,
    isPlaying,
    settings,
    togglePlay,
    nextTrack,
    prevTrack,
    toggleFavorite,
    openExpandedPlayer,
  } = useNexus();
  const { currentTime, duration } = usePlaybackTime();
  const touchStartXRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  if (!currentMedia) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const activeSkin = settings.playerSkin ?? 'vinyl';
  const isRoundCover = activeSkin === 'vinyl' || activeSkin === 'circular';
  const miniStyle = settings.miniPlayerStyle ?? 'dark-romance';
  const isCompact = miniStyle === 'compact';
  const isGlass = miniStyle === 'glass';
  const isDarkRomance = miniStyle === 'dark-romance';

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    swipedRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 48) {
      swipedRef.current = true;
      if (dx < 0) void nextTrack();
      else void prevTrack();
    }
  };

  const surfaceBg = isDarkRomance
    ? 'linear-gradient(120deg, #09090D 0%, #141020 55%, #1A0E16 100%)'
    : isGlass
    ? 'rgba(18, 16, 26, 0.72)'
    : palette.surfaceElevated;

  const borderColor = isDarkRomance
    ? isPlaying
      ? 'rgba(139, 92, 246, 0.55)'
      : 'rgba(255, 255, 255, 0.10)'
    : isPlaying
    ? `${palette.accent}66`
    : palette.borderSubtle;

  const accentBarColor = isDarkRomance ? '#8B5CF6' : palette.accent;

  return (
    <div
      role="region"
      aria-label="Mini-player persistente"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={
        embedded
          ? `relative mx-2 mb-1.5 rounded-2xl overflow-hidden shadow-lg nm-theme-surface ${isGlass ? 'backdrop-blur-xl' : ''}`
          : `fixed bottom-2 left-2 right-2 z-30 rounded-2xl overflow-hidden shadow-xl md:hidden nm-theme-surface ${isGlass ? 'backdrop-blur-xl' : 'backdrop-blur-md'}`
      }
      style={{
        background: surfaceBg,
        border: `1px solid ${borderColor}`,
        boxShadow: isPlaying
          ? isDarkRomance
            ? '0 10px 28px rgba(0,0,0,0.55), 0 0 18px rgba(139,92,246,0.22)'
            : `0 8px 24px rgba(0,0,0,0.45), 0 0 18px ${palette.accentSoft}`
          : '0 6px 18px rgba(0,0,0,0.35)',
      }}
    >
      {currentMedia.coverUrl && !isCompact && (
        <img
          src={currentMedia.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.13] blur-xl scale-125"
        />
      )}

      <div
        className={`relative z-10 pl-2.5 pr-1.5 flex items-center justify-between gap-2 ${
          isCompact ? 'h-[54px]' : 'h-[62px]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (swipedRef.current) {
              swipedRef.current = false;
              return;
            }
            openExpandedPlayer();
          }}
          aria-label={`Abrir reprodutor de ${currentMedia.title}`}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer active:opacity-85"
        >
          <div
            className={`relative overflow-hidden shrink-0 transition-transform ${
              isCompact ? 'w-[38px] h-[38px]' : 'w-[44px] h-[44px]'
            } ${isRoundCover ? 'rounded-full' : 'rounded-xl'}`}
            style={{
              transform: isPlaying ? 'scale(1)' : 'scale(0.96)',
              border: isRoundCover ? `1.5px solid ${accentBarColor}BB` : undefined,
              boxShadow: isPlaying ? '0 4px 12px rgba(0,0,0,0.42)' : 'none',
            }}
          >
            <div className={`w-full h-full ${isRoundCover ? `nm-vinyl-spin ${isPlaying ? '' : 'is-paused'}` : ''}`}>
              <MediaArtwork
                src={currentMedia.coverUrl}
                alt={currentMedia.title}
                kind="music"
                iconSize={18}
                className="w-full h-full object-cover"
              />
            </div>
            {activeSkin === 'vinyl' && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: palette.accent,
                  boxShadow: '0 0 0 2px rgba(10,10,14,0.9)',
                }}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold truncate leading-tight" style={{ color: '#F5F5F5' }}>
              {currentMedia.title}
            </p>
            <p className="text-[11px] truncate mt-0.5" style={{ color: '#A1A1AA' }}>
              {currentMedia.artist}
            </p>
          </div>
        </button>

        <div className="flex items-center shrink-0">
          {!isCompact && (
            <button
              type="button"
              aria-label={currentMedia.favorite ? 'Descurtir faixa' : 'Curtir faixa'}
              onClick={() => void toggleFavorite(currentMedia.id)}
              className="w-[36px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
              style={{ color: currentMedia.favorite ? '#FF1E42' : '#A1A1AA' }}
            >
              <Heart className="w-[17px] h-[17px]" fill={currentMedia.favorite ? 'currentColor' : 'none'} />
            </button>
          )}

          <button
            type="button"
            aria-label={isPlaying ? 'Pausar reprodução' : 'Iniciar reprodução'}
            onClick={() => void togglePlay()}
            className="w-[40px] h-[40px] mx-0.5 flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
            style={{
              background: isDarkRomance
                ? 'linear-gradient(135deg, #8B5CF6, #6D28D9)'
                : 'transparent',
              color: '#FFFFFF',
            }}
          >
            {isPlaying ? (
              <Pause className="w-[18px] h-[18px]" fill="currentColor" />
            ) : (
              <Play className="w-[18px] h-[18px] ml-0.5" fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            aria-label="Próxima faixa"
            onClick={() => void nextTrack()}
            className="w-[36px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
            style={{ color: '#F5F5F5' }}
          >
            <SkipForward className="w-[18px] h-[18px]" fill="currentColor" />
          </button>

          {!isCompact && (
            <button
              type="button"
              aria-label="Abrir fila de reprodução"
              onClick={onOpenQueue}
              className="w-[36px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
              style={{ color: '#A1A1AA' }}
            >
              <ListMusic className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
      </div>

      {/* Live progress bar integrated at the bottom edge */}
      <div className="relative z-10 h-[2.5px] w-full" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
        <div
          className="h-full transition-transform duration-200 origin-left"
          style={{
            transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})`,
            background: isDarkRomance
              ? 'linear-gradient(90deg, #3B82F6, #8B5CF6, #FF1E42)'
              : accentBarColor,
          }}
        />
      </div>
    </div>
  );
};
