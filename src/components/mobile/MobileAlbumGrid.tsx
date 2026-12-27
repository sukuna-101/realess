import React, { useMemo } from 'react';
import { ArrowLeft, Disc3, Play } from 'lucide-react';
import { MediaArtwork } from '../NeutralCover';
import { useNexus } from '../../context/NexusContext';
import { MediaItem } from '../../types/media';
import { groupMobileAlbums, MobileAlbumGroup, MobileSurfacePalette } from '../../utils/mobileMusicData';
import { MobileTrackList } from './MobileTrackList';

interface MobileAlbumGridProps {
  visibleMusic: MediaItem[];
  palette: MobileSurfacePalette;
  selectedAlbumKey: string | null;
  onSelectAlbum: (key: string | null) => void;
}

export const MobileAlbumGrid: React.FC<MobileAlbumGridProps> = ({
  visibleMusic,
  palette,
  selectedAlbumKey,
  onSelectAlbum,
}) => {
  const { playItem, openAddContentModal } = useNexus();

  const albums = useMemo(() => groupMobileAlbums(visibleMusic), [visibleMusic]);

  const selectedAlbum: MobileAlbumGroup | null = useMemo(
    () => (selectedAlbumKey ? albums.find((a) => a.key === selectedAlbumKey) ?? null : null),
    [albums, selectedAlbumKey]
  );

  if (selectedAlbum) {
    return (
      <div className="flex flex-col gap-4 pb-4 nm-animate-in">
        <button
          type="button"
          onClick={() => onSelectAlbum(null)}
          className="min-h-[44px] px-2 -ml-2 flex items-center gap-1.5 text-sm font-semibold w-fit cursor-pointer"
          style={{ color: palette.text }}
        >
          <ArrowLeft className="w-5 h-5" />
          Álbuns
        </button>

        <div
          className="rounded-2xl p-4 flex items-center gap-4 backdrop-blur-md"
          style={{ backgroundColor: palette.surface, border: `1px solid ${palette.borderSubtle}` }}
        >
          {/* Peeking vinyl disc in album detail header too */}
          <div className="relative pr-5 shrink-0">
            <span
              aria-hidden="true"
              className="absolute top-1.5 bottom-1.5 right-0 w-18 rounded-full bg-[#111114] border border-white/10 shadow-lg flex items-center justify-center"
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #111114 0px, #111114 4px, #1B1B20 5px, #111114 7px)',
              }}
            >
              <span
                className="w-5 h-5 rounded-full"
                style={{ backgroundColor: palette.accent, border: '2px solid #0B0B0F' }}
              />
            </span>
            <MediaArtwork
              src={selectedAlbum.cover}
              alt={selectedAlbum.album}
              kind="album"
              iconSize={28}
              className="relative z-10 w-22 h-22 rounded-xl object-cover shadow-xl"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold leading-snug line-clamp-2" style={{ color: palette.text }}>
              {selectedAlbum.album}
            </h1>
            <p className="text-xs truncate mt-0.5" style={{ color: palette.textSecondary }}>
              {selectedAlbum.artist}
            </p>
            <p className="text-[11px] mt-1 tabular-nums" style={{ color: palette.textMuted }}>
              {selectedAlbum.tracks.length} {selectedAlbum.tracks.length === 1 ? 'faixa' : 'faixas'}
            </p>
          </div>
        </div>

        <MobileTrackList
          tracks={selectedAlbum.tracks}
          palette={palette}
          showImportButton={false}
          queueSource={{ kind: 'album', label: selectedAlbum.album }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pt-2 pb-4 nm-animate-in">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-semibold tabular-nums" style={{ color: palette.text }}>
          {albums.length} {albums.length === 1 ? 'Álbum' : 'Álbuns'}
        </span>
      </div>

      {albums.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center flex flex-col items-center gap-3 nm-animate-in"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${palette.accentSoft}, transparent 65%), ${palette.surface}`,
            border: `1px solid ${palette.borderSubtle}`,
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{
              backgroundColor: palette.accentSoft,
              border: `1px solid ${palette.borderSubtle}`,
              color: palette.accent,
            }}
            aria-hidden="true"
          >
            <Disc3 className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h3 className="font-display text-lg font-bold leading-snug" style={{ color: palette.text }}>
              Seus álbuns ainda estão vazios
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
              Quando suas músicas forem identificadas, seus álbuns aparecerão aqui.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddContentModal('files')}
            className="min-h-[42px] px-4 rounded-full text-xs font-semibold cursor-pointer nm-btn-press"
            style={{ backgroundColor: palette.accent, color: palette.accentTextOnPrimary }}
          >
            Adicionar músicas
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4">
          {albums.map((alb) => (
            <div key={alb.key} className="flex flex-col gap-1.5">
              {/* Signature Reprodutor de Música v4.6.1 Vinyl Disc peeking out behind right edge */}
              <div className="relative pr-4">
                {/* Black vinyl disc with subtle grooves */}
                <span
                  aria-hidden="true"
                  className="absolute top-[7%] bottom-[7%] right-0 aspect-square rounded-full shadow-lg flex items-center justify-center pointer-events-none"
                  style={{
                    background:
                      'repeating-radial-gradient(circle at center, #0F0F13 0px, #0F0F13 4px, #1F1F26 5px, #0F0F13 7px)',
                    border: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <span
                    className="w-[30%] h-[30%] rounded-full"
                    style={{
                      backgroundColor: palette.accent,
                      border: '2px solid #09090C',
                    }}
                  />
                </span>

                {/* Foreground Square Album Cover */}
                <div className="relative z-10 aspect-square rounded-2xl overflow-hidden shadow-xl">
                  <button
                    type="button"
                    onClick={() => onSelectAlbum(alb.key)}
                    aria-label={`Abrir álbum ${alb.album}`}
                    className="block w-full h-full cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <MediaArtwork
                      src={alb.cover}
                      alt={alb.album}
                      kind="album"
                      iconSize={32}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  {/* Bottom scrim for track-count readout */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-12 pointer-events-none"
                    style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.78) 100%)' }}
                  />
                  <span className="absolute bottom-2 left-2.5 text-[10.5px] font-semibold text-white/95 tabular-nums pointer-events-none">
                    {alb.tracks.length} {alb.tracks.length === 1 ? 'música' : 'músicas'}
                  </span>

                  <button
                    type="button"
                    aria-label={`Reproduzir álbum ${alb.album}`}
                    onClick={() =>
                      void playItem(alb.tracks[0], alb.tracks, undefined, {
                        source: { kind: 'album', label: alb.album },
                      })
                    }
                    className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectAlbum(alb.key)}
                className="text-left min-w-0 cursor-pointer px-0.5"
              >
                <p className="text-sm font-bold truncate leading-snug" style={{ color: palette.text }}>
                  {alb.album}
                </p>
                <p className="text-xs truncate" style={{ color: palette.textSecondary }}>
                  {alb.artist}
                </p>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
