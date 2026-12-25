import React, { useRef } from 'react';
import { ListMusic, Pause, Play, SkipForward } from 'lucide-react';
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
    openExpandedPlayer,
  } = useNexus();
  const { currentTime, duration } = usePlaybackTime();
  const touchStartXRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  if (!currentMedia) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isVinylSkin = (settings.playerSkin ?? 'vinyl') === 'vinyl';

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

  return (
    <div
      role="region"
      aria-label="Mini-player persistente"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={
        embedded
          ? 'relative mx-2 mb-1.5 rounded-2xl overflow-hidden shadow-lg nm-theme-surface'
          : 'fixed bottom-2 left-2 right-2 z-30 rounded-2xl overflow-hidden shadow-xl md:hidden backdrop-blur-lg nm-theme-surface'
      }
      style={{
        backgroundColor: palette.surfaceElevated,
        border: `1px solid ${isPlaying ? `${palette.accent}55` : palette.borderSubtle}`,
        boxShadow: isPlaying ? `0 8px 24px rgba(0,0,0,0.45), 0 0 18px ${palette.accentSoft}` : undefined,
      }}
    >
      {currentMedia.coverUrl && (
        <img
          src={currentMedia.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.14] blur-2xl scale-125"
        />
      )}
      <div className="relative z-10 h-[60px] pl-2.5 pr-1.5 flex items-center justify-between gap-2">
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
            className={`relative w-[44px] h-[44px] overflow-hidden shrink-0 transition-transform ${
              isVinylSkin ? 'rounded-full' : 'rounded-xl'
            }`}
            style={{
              transform: isPlaying ? 'scale(1)' : 'scale(0.96)',
              border: isVinylSkin ? `1.5px solid ${palette.accent}AA` : undefined,
              boxShadow: isPlaying ? '0 4px 12px rgba(0,0,0,0.38)' : 'none',
            }}
          >
            <div className={`w-full h-full ${isVinylSkin ? `nm-vinyl-spin ${isPlaying ? '' : 'is-paused'}` : ''}`}>
              <MediaArtwork
                src={currentMedia.coverUrl}
                alt={currentMedia.title}
                kind="music"
                iconSize={18}
                className="w-full h-full object-cover"
              />
            </div>
            {isVinylSkin && (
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
            <p className="text-[13.5px] font-semibold truncate leading-tight" style={{ color: palette.text }}>
              {currentMedia.title}
            </p>
            <p className="text-[11.5px] truncate mt-0.5" style={{ color: palette.textSecondary }}>
              {currentMedia.artist}
            </p>
          </div>
        </button>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            aria-label={isPlaying ? 'Pausar reprodução' : 'Iniciar reprodução'}
            onClick={() => void togglePlay()}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
            style={{ color: palette.text }}
          >
            {isPlaying ? (
              <Pause className="w-[21px] h-[21px]" fill="currentColor" />
            ) : (
              <Play className="w-[21px] h-[21px] ml-0.5" fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            aria-label="Próxima faixa"
            onClick={() => void nextTrack()}
            className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
            style={{ color: palette.text }}
          >
            <SkipForward className="w-[19px] h-[19px]" fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label="Abrir fila de reprodução"
            onClick={onOpenQueue}
            className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer nm-btn-press"
            style={{ color: palette.textSecondary }}
          >
            <ListMusic className="w-[19px] h-[19px]" />
          </button>
        </div>
      </div>

      {/* Clean 2.5px live progress line integrated at the bottom edge */}
      <div className="relative z-10 h-[2.5px] w-full" style={{ backgroundColor: palette.borderSubtle }}>
        <div
          className="h-full transition-transform duration-200 origin-left"
          style={{
            transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})`,
            backgroundColor: palette.accent,
            boxShadow: `0 0 8px ${palette.accent}AA`,
          }}
        />
      </div>
    </div>
  );
};
