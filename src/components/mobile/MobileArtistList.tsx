import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  GitMerge,
  Globe,
  ListPlus,
  Loader2,
  Mic2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MediaArtwork } from '../NeutralCover';
import { useNexus } from '../../context/NexusContext';
import { MediaItem } from '../../types/media';
import { normalizeGroupKey, normalizeSearchText } from '../../utils/classifier';
import { extractPrimaryArtistName } from '../../utils/filenameInference';
import { isGenericArtistName } from '../../utils/metadataHelpers';
import { lookupOnlineTrackMetadataSmart, OnlineTrackMatch } from '../../utils/metadataLookup';
import {
  groupMobileArtists,
  MobileArtistGroup,
  MobileSurfacePalette,
  resolveCanonicalArtist,
} from '../../utils/mobileMusicData';
import { MobileTrackList } from './MobileTrackList';

interface MobileArtistListProps {
  visibleMusic: MediaItem[];
  palette: MobileSurfacePalette;
  selectedArtistName: string | null;
  onSelectArtist: (artist: string | null) => void;
  onNavigateToTracks?: () => void;
}

const AVATAR_TONES = ['#1E40AF', '#7E22CE', '#991B1B', '#0F766E', '#8D764C'];

export const MobileArtistList: React.FC<MobileArtistListProps> = ({
  visibleMusic,
  palette,
  selectedArtistName,
  onSelectArtist,
  onNavigateToTracks,
}) => {
  const { updateMediaMetadata, createPlaylist, addTracksToPlaylist, pushToast, registerBackHandler } = useNexus();

  const [identifying, setIdentifying] = useState(false);
  const [identifyProgress, setIdentifyProgress] = useState<{ done: number; total: number } | null>(null);

  // "Criar playlist de um cantor" modal (search song online -> find real artist -> create ONE playlist)
  const [finderOpen, setFinderOpen] = useState(false);
  const [finderQuery, setFinderQuery] = useState('');
  const [finderBusy, setFinderBusy] = useState(false);
  const [finderResults, setFinderResults] = useState<OnlineTrackMatch[]>([]);
  const [finderError, setFinderError] = useState<string | null>(null);

  // "Mesclar com outro artista" sheet inside artist detail
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeBusy, setMergeBusy] = useState(false);

  useEffect(() => {
    if (!finderOpen) return;
    return registerBackHandler('mobile-artist-finder', () => {
      setFinderOpen(false);
      return true;
    });
  }, [finderOpen, registerBackHandler]);

  useEffect(() => {
    if (!mergeOpen) return;
    return registerBackHandler('mobile-artist-merge', () => {
      if (!mergeBusy) setMergeOpen(false);
      return true;
    });
  }, [mergeBusy, mergeOpen, registerBackHandler]);

  const artists = useMemo(() => groupMobileArtists(visibleMusic), [visibleMusic]);

  const selectedArtist: MobileArtistGroup | null = useMemo(
    () =>
      selectedArtistName
        ? artists.find(
            (a) =>
              normalizeGroupKey(a.artist, 'artista') ===
              normalizeGroupKey(selectedArtistName, 'artista')
          ) ?? null
        : null,
    [artists, selectedArtistName]
  );

  const unknownOrInferredTracks = useMemo(
    () =>
      visibleMusic.filter((m) => {
        if (m.isSeed) return false;
        const canonical = resolveCanonicalArtist(m);
        return isGenericArtistName(canonical) || Boolean(m.metadataInferred);
      }),
    [visibleMusic]
  );

  const handleBatchIdentifyOnline = async () => {
    const targets = unknownOrInferredTracks.length > 0 ? unknownOrInferredTracks : visibleMusic.filter((m) => !m.isSeed);
    if (targets.length === 0) {
      pushToast('Nenhuma música importada para identificar.', 'info');
      return;
    }
    const batch = targets.slice(0, 35);
    setIdentifying(true);
    setIdentifyProgress({ done: 0, total: batch.length });
    let updated = 0;

    try {
      for (let i = 0; i < batch.length; i++) {
        const track = batch[i];
        setIdentifyProgress({ done: i + 1, total: batch.length });
        try {
          const rawArtist = isGenericArtistName(resolveCanonicalArtist(track)) ? undefined : track.artist;
          const matches = await lookupOnlineTrackMetadataSmart(track.title, rawArtist, track.durationSec);
          const best = matches[0];
          // Strict confidence gate so we NEVER invent random/garbage artists
          if (best && best.score >= 72 && !isGenericArtistName(best.artist)) {
            const canonical = extractPrimaryArtistName(best.artist);
            await updateMediaMetadata(track.id, {
              title: best.title || track.title,
              artist: best.artist,
              albumArtist: canonical !== 'Artista Desconhecido' ? canonical : undefined,
              ...(best.album ? { album: best.album } : {}),
              ...(!track.coverUrl && best.coverUrl && !track.coverLockedByUser
                ? { coverUrl: best.coverUrl, coverSource: 'cover-art-archive' as const }
                : {}),
            });
            updated += 1;
          }
        } catch {
          // Skip individual network failures cleanly and continue
        }
      }

      if (updated > 0) {
        pushToast(`${updated} ${updated === 1 ? 'música identificada' : 'músicas identificadas'} online!`, 'success');
      } else {
        pushToast('Nenhum novo artista com confiança alta foi encontrado.', 'info');
      }
    } finally {
      setIdentifying(false);
      setIdentifyProgress(null);
    }
  };

  const handleCreatePlaylistForArtist = async (artistName: string, tracksOverride?: MediaItem[]) => {
    const cleanArtist = extractPrimaryArtistName(artistName);
    if (!cleanArtist || isGenericArtistName(cleanArtist)) {
      pushToast('Não foi possível definir o nome desse cantor.', 'error');
      return;
    }

    const targetNorm = normalizeSearchText(cleanArtist);
    const matchingTracks =
      tracksOverride ??
      visibleMusic.filter((m) => {
        const canonical = normalizeSearchText(resolveCanonicalArtist(m));
        const rawArtist = normalizeSearchText(m.artist);
        const albumArtist = normalizeSearchText(m.albumArtist ?? '');
        return canonical === targetNorm || rawArtist.includes(targetNorm) || albumArtist.includes(targetNorm);
      });

    if (matchingTracks.length === 0) {
      pushToast(`Nenhuma música de "${cleanArtist}" encontrada na sua biblioteca ainda.`, 'info');
      return;
    }

    const playlist = await createPlaylist(cleanArtist, `Playlist criada para ${cleanArtist}`, {
      artist: cleanArtist,
      sortBy: 'recent',
    });
    await addTracksToPlaylist(
      playlist.id,
      matchingTracks.map((t) => t.id)
    );
    pushToast(
      `Playlist "${cleanArtist}" criada com ${matchingTracks.length} ${matchingTracks.length === 1 ? 'música' : 'músicas'}.`,
      'success'
    );
  };

  const handleFinderSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = finderQuery.trim();
    if (!q) return;
    setFinderBusy(true);
    setFinderError(null);
    setFinderResults([]);
    try {
      const results = await lookupOnlineTrackMetadataSmart(q);
      if (results.length === 0) {
        setFinderError('Não encontramos essa música online. Tente só o nome principal da faixa.');
      } else {
        setFinderResults(results.slice(0, 6));
      }
    } catch (err) {
      setFinderError(err instanceof Error ? err.message : 'Erro ao pesquisar música online.');
    } finally {
      setFinderBusy(false);
    }
  };

  const handleMergeInto = async (targetArtist: string) => {
    if (!selectedArtist) return;
    setMergeBusy(true);
    try {
      const canonical = extractPrimaryArtistName(targetArtist);
      for (const track of selectedArtist.tracks) {
        await updateMediaMetadata(track.id, {
          artist: canonical,
          albumArtist: canonical,
        });
      }
      setMergeOpen(false);
      onSelectArtist(canonical);
      pushToast(
        `${selectedArtist.tracks.length} ${selectedArtist.tracks.length === 1 ? 'faixa mesclada' : 'faixas mescladas'} em "${canonical}".`,
        'success'
      );
    } finally {
      setMergeBusy(false);
    }
  };

  const countMatchingInLibrary = (artistName: string): number => {
    const targetNorm = normalizeSearchText(extractPrimaryArtistName(artistName));
    if (!targetNorm || isGenericArtistName(targetNorm)) return 0;
    return visibleMusic.filter((m) => {
      const canonical = normalizeSearchText(resolveCanonicalArtist(m));
      return canonical === targetNorm || normalizeSearchText(m.artist).includes(targetNorm);
    }).length;
  };

  if (selectedArtist) {
    const mergeCandidates = artists.filter(
      (a) =>
        normalizeGroupKey(a.artist, 'artista') !== normalizeGroupKey(selectedArtist.artist, 'artista') &&
        !isGenericArtistName(a.artist)
    );

    return (
      <div className="flex flex-col gap-4 pb-4 nm-animate-in">
        <button
          type="button"
          onClick={() => onSelectArtist(null)}
          className="min-h-[44px] px-2 -ml-2 flex items-center gap-1.5 text-sm font-semibold w-fit cursor-pointer"
          style={{ color: palette.text }}
        >
          <ArrowLeft className="w-5 h-5" />
          Artistas
        </button>

        <div
          className="rounded-2xl p-4 flex flex-col gap-3"
          style={{ backgroundColor: palette.surface, border: `1px solid ${palette.borderSubtle}` }}
        >
          <div className="flex items-center gap-4">
            <div className="w-18 h-18 rounded-full overflow-hidden shrink-0 shadow-md">
              <MediaArtwork
                src={selectedArtist.cover}
                alt={selectedArtist.artist}
                kind="artist"
                iconSize={26}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-bold truncate" style={{ color: palette.text }}>
                {selectedArtist.artist}
              </h1>
              <p className="text-xs mt-0.5 tabular-nums" style={{ color: palette.textSecondary }}>
                {selectedArtist.albumCount} {selectedArtist.albumCount === 1 ? 'álbum' : 'álbuns'} ·{' '}
                {selectedArtist.tracks.length} {selectedArtist.tracks.length === 1 ? 'música' : 'músicas'}
              </p>
            </div>
          </div>

          {!isGenericArtistName(selectedArtist.artist) && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCreatePlaylistForArtist(selectedArtist.artist, selectedArtist.tracks)}
                className="min-h-[40px] px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                style={{ backgroundColor: palette.accentSoft, color: palette.accent }}
              >
                <ListPlus className="w-4 h-4" />
                Criar playlist deste cantor
              </button>
              {mergeCandidates.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMergeOpen(true)}
                  className="min-h-[40px] px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: palette.surfaceElevated,
                    color: palette.textSecondary,
                    border: `1px solid ${palette.borderSubtle}`,
                  }}
                >
                  <GitMerge className="w-4 h-4" />
                  Mesclar artista
                </button>
              )}
            </div>
          )}
        </div>

        <MobileTrackList tracks={selectedArtist.tracks} palette={palette} showImportButton={false} />

        {/* Merge Artist Bottom Sheet */}
        {mergeOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mesclar artista"
            className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs"
            onClick={() => !mergeBusy && setMergeOpen(false)}
          >
            <div
              className="w-full max-h-[75vh] rounded-t-3xl p-4 pb-safe flex flex-col gap-2 nm-animate-in"
              style={{ backgroundColor: palette.surfaceElevated, color: palette.text }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full mx-auto mb-1" style={{ backgroundColor: palette.borderSubtle }} />
              <div className="flex items-center justify-between gap-2 pb-1">
                <div>
                  <p className="text-sm font-bold">Mesclar "{selectedArtist.artist}" com…</p>
                  <p className="text-xs" style={{ color: palette.textSecondary }}>
                    Todas as {selectedArtist.tracks.length} faixas passarão para o cantor escolhido.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={() => setMergeOpen(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
                  style={{ color: palette.textSecondary }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto flex flex-col gap-1 pr-1">
                {mergeCandidates.map((cand) => (
                  <button
                    key={cand.artist}
                    type="button"
                    disabled={mergeBusy}
                    onClick={() => void handleMergeInto(cand.artist)}
                    className="w-full min-h-[50px] px-3 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer"
                    style={{ backgroundColor: palette.surface, border: `1px solid ${palette.borderSubtle}` }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{cand.artist}</p>
                      <p className="text-xs tabular-nums" style={{ color: palette.textSecondary }}>
                        {cand.tracks.length} {cand.tracks.length === 1 ? 'música' : 'músicas'}
                      </p>
                    </div>
                    <Check className="w-4 h-4 shrink-0" style={{ color: palette.accent }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pt-2 pb-4 nm-animate-in">
      <div className="px-1 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums" style={{ color: palette.text }}>
          {artists.length} {artists.length === 1 ? 'Artista' : 'Artistas'}
        </span>
      </div>

      {/* Smart Artist Actions (Lark Player / Reprodutor de Música style) */}
      {visibleMusic.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setFinderOpen(true);
              setFinderResults([]);
              setFinderError(null);
            }}
            className="min-h-[42px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: palette.accentSoft,
              color: palette.accent,
              border: `1px solid ${palette.borderSubtle}`,
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Playlist de cantor</span>
          </button>
          <button
            type="button"
            disabled={identifying}
            onClick={() => void handleBatchIdentifyOnline()}
            className="min-h-[42px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-70"
            style={{
              backgroundColor: palette.surface,
              color: palette.text,
              border: `1px solid ${palette.borderSubtle}`,
            }}
          >
            {identifying ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="tabular-nums truncate">
                  {identifyProgress ? `${identifyProgress.done}/${identifyProgress.total}` : 'Buscando…'}
                </span>
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                <span className="truncate">
                  Identificar online
                  {unknownOrInferredTracks.length > 0 ? ` (${unknownOrInferredTracks.length})` : ''}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {artists.length === 0 ? (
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
            <Mic2 className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h3 className="font-display text-lg font-bold leading-snug" style={{ color: palette.text }}>
              Conheça seus artistas
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
              Os artistas das suas músicas serão agrupados pelo cantor principal — sem criar nomes aleatórios.
            </p>
          </div>
          {onNavigateToTracks && (
            <button
              type="button"
              onClick={onNavigateToTracks}
              className="min-h-[42px] px-4 rounded-full text-xs font-semibold cursor-pointer nm-btn-press"
              style={{ backgroundColor: palette.accent, color: palette.accentTextOnPrimary }}
            >
              Explorar biblioteca
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {artists.map((art, idx) => (
            <button
              key={art.artist}
              type="button"
              onClick={() => onSelectArtist(art.artist)}
              className="w-full min-h-[60px] px-1 py-1.5 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-white font-bold text-base shrink-0"
                  style={{ backgroundColor: AVATAR_TONES[idx % AVATAR_TONES.length] }}
                >
                  {art.cover ? (
                    <img
                      src={art.cover}
                      alt={art.artist}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{art.artist.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate" style={{ color: palette.text }}>
                    {art.artist}
                  </p>
                  <p className="text-xs truncate tabular-nums" style={{ color: palette.textSecondary }}>
                    {art.albumCount} {art.albumCount === 1 ? 'álbum' : 'álbuns'} · {art.tracks.length}{' '}
                    {art.tracks.length === 1 ? 'música' : 'músicas'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: palette.textMuted }} />
            </button>
          ))}
        </div>
      )}

      {/* Search Song Online -> Create Playlist for That Exact Artist */}
      {finderOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Criar playlist de um cantor"
          className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs"
          onClick={() => setFinderOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] rounded-t-3xl p-4 pb-safe flex flex-col gap-3 nm-animate-in"
            style={{ backgroundColor: palette.surfaceElevated, color: palette.text }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: palette.borderSubtle }} />
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Criar playlist de um cantor</h2>
                <p className="text-xs mt-0.5" style={{ color: palette.textSecondary }}>
                  Digite o nome de uma música — pesquisamos na internet e criamos a playlist só daquele cantor.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setFinderOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
                style={{ color: palette.textSecondary }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleFinderSearch(e)} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: palette.textMuted }}
                />
                <input
                  type="text"
                  value={finderQuery}
                  onChange={(e) => setFinderQuery(e.target.value)}
                  placeholder="Ex.: After Dark, Quer Voar…"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl text-sm outline-none"
                  style={{
                    backgroundColor: palette.bg,
                    border: `1px solid ${palette.borderSubtle}`,
                    color: palette.text,
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={finderBusy || !finderQuery.trim()}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: palette.primaryButtonBg, color: palette.primaryButtonText }}
              >
                {finderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buscar'}
              </button>
            </form>

            {finderError && (
              <p className="text-xs px-1" style={{ color: palette.textSecondary }}>
                {finderError}
              </p>
            )}

            {finderResults.length > 0 && (
              <div className="overflow-y-auto flex flex-col gap-2 pr-1">
                {finderResults.map((res, idx) => {
                  const localCount = countMatchingInLibrary(res.artist);
                  return (
                    <div
                      key={`${res.source}-${res.title}-${res.artist}-${idx}`}
                      className="rounded-xl p-2.5 flex items-center justify-between gap-2.5"
                      style={{ backgroundColor: palette.surface, border: `1px solid ${palette.borderSubtle}` }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {res.coverUrl ? (
                          <img
                            src={res.coverUrl}
                            alt={res.title}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div
                            className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                            style={{ backgroundColor: palette.accentSoft, color: palette.accent }}
                          >
                            <Mic2 className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{res.artist}</p>
                          <p className="text-xs truncate" style={{ color: palette.textSecondary }}>
                            {res.title} · {res.source}
                          </p>
                          <p className="text-[11px] tabular-nums" style={{ color: palette.textMuted }}>
                            {localCount > 0
                              ? `${localCount} ${localCount === 1 ? 'faixa sua' : 'faixas suas'} desse cantor`
                              : 'Nenhuma faixa desse cantor ainda na biblioteca'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCreatePlaylistForArtist(res.artist);
                          setFinderOpen(false);
                        }}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
                        style={{
                          backgroundColor: palette.accent,
                          color: palette.accentTextOnPrimary,
                        }}
                      >
                        Criar playlist
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
