import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Film,
  Heart,
  Info,
  ListOrdered,
  ListPlus,
  Minimize2,
  Moon,
  Pause,
  Pencil,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shirt,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useNexus, usePlaybackTime } from '../context/NexusContext';
import { MediaItem } from '../types/media';
import { formatBytes, formatDuration } from '../utils/classifier';
import { CoverPalette, extractCoverPalette } from '../utils/colorPalette';
import { computeCenteredQueueWindow, formatQueueSourceLabel } from '../utils/queueManager';
import { CircularProgressDial } from './CircularProgressDial';
import { EqualizerPanel } from './EqualizerPanel';
import { LyricsPanel } from './LyricsPanel';
import { MediaArtwork, NeutralCover } from './NeutralCover';
import { PlayerSkinPickerModal } from './PlayerSkinPickerModal';
import { QuickMetadataEditModal } from './QuickMetadataEditModal';
import { VisualizerCanvas } from './VisualizerCanvas';
import { WaveformSeekbar } from './WaveformSeekbar';

interface ExpandedPlayerModalProps {
  onOpenQueue: () => void;
}

type ListeningTab = 'player' | 'lyrics' | 'dsp' | 'sleep' | 'info';

export const ExpandedPlayerModal: React.FC<ExpandedPlayerModalProps> = ({ onOpenQueue }) => {
  const {
    theme,
    resolvedTheme,
    appearance,
    expandedPlayerOpen,
    closeExpandedPlayer,
    currentMedia,
    queue,
    queueSource,
    playlists,
    library,
    isPlaying,
    shuffle,
    repeat,
    volume,
    muted,
    eq,
    settings,
    updateSettings,
    sleepTimer,
    startSleepTimer,
    cancelSleepTimer,
    abLoop,
    setAbLoopStart,
    setAbLoopEnd,
    clearAbLoop,
    toggleAbLoop,
    playItem,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    toggleFavorite,
    setVolume,
    toggleMute,
    updateMediaMetadata,
    addTracksToPlaylist,
    openVideoModal,
    openPreviewModal,
    setActiveSection,
  } = useNexus();
  const { currentTime, duration } = usePlaybackTime();

  const [activeTab, setActiveTab] = useState<ListeningTab>('player');
  const [palette, setPalette] = useState<CoverPalette | null>(null);
  const [customMinutes, setCustomMinutes] = useState('25');
  const [sleepFadeOut, setSleepFadeOut] = useState(true);
  const [coverLightbox, setCoverLightbox] = useState(false);
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    if (!expandedPlayerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (coverLightbox) setCoverLightbox(false);
        else if (playlistPickerOpen) setPlaylistPickerOpen(false);
        else if (focusMode) setFocusMode(false);
        else closeExpandedPlayer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeExpandedPlayer, coverLightbox, expandedPlayerOpen, focusMode, playlistPickerOpen]);

  const coverSrc = currentMedia?.coverUrl;

  useEffect(() => {
    if (!expandedPlayerOpen || !settings.dynamicCoverColors || !coverSrc) {
      setPalette(null);
      return;
    }
    let cancelled = false;
    void extractCoverPalette(coverSrc).then((pal) => {
      if (!cancelled) setPalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [coverSrc, expandedPlayerOpen, settings.dynamicCoverColors]);

  const videos = useMemo(() => library.filter((m) => m.category === 'video'), [library]);
  const linkedMv = useMemo(
    () => (currentMedia?.linkedMvMediaId ? library.find((m) => m.id === currentMedia.linkedMvMediaId) : undefined),
    [currentMedia?.linkedMvMediaId, library]
  );
  const attachedDocs = useMemo(
    () =>
      currentMedia?.attachedDocumentIds?.length
        ? library.filter((m) => currentMedia.attachedDocumentIds?.includes(m.id))
        : [],
    [currentMedia?.attachedDocumentIds, library]
  );

  if (!expandedPlayerOpen) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const accentHex = palette?.accentHex || resolvedTheme.cssVars['--nm-accent'] || '#FF6A00';
  const accentBorder = palette?.accentHex || 'var(--nm-accent-bright)';
  const haloGlow = palette?.glowRgba || 'var(--nm-accent-soft)';
  const skipStep = Math.max(5, settings.doubleTapSeekSec || 10);
  const activeSkin = settings.playerSkin ?? 'vinyl';
  const seekbarStyle = settings.playerSeekbarStyle ?? 'classic';
  const volumeBoost = Math.max(0, Math.min(200, settings.volumeBoostPercent ?? 100));

  const handleCoverTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!settings.gesturesEnabled) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleCoverTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!settings.gesturesEnabled || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 55) {
      if (dx < 0) void nextTrack();
      else void prevTrack();
    }
  };

  const handleCoverClick = () => {
    if (!settings.gesturesEnabled) {
      setCoverLightbox(true);
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      void togglePlay();
    } else {
      lastTapRef.current = now;
    }
  };

  const formatTimerRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reprodutor Expandido NEXUS MEDIA"
      className="fixed inset-0 z-50 hidden md:flex items-center justify-center p-2 sm:p-5 backdrop-blur-md nm-animate-in"
      style={{
        backgroundColor: resolvedTheme.isDark ? 'rgba(6, 7, 12, 0.92)' : 'rgba(234, 229, 218, 0.94)',
        color: 'var(--nm-text)',
      }}
      onClick={closeExpandedPlayer}
    >
      <div
        className="w-full max-w-3xl max-h-[95vh] overflow-y-auto rounded-3xl border p-4 sm:p-6 flex flex-col items-center gap-4 relative"
        style={{
          background:
            palette?.glowRgba
              ? `radial-gradient(circle at top, ${palette.glowRgba}, var(--nm-surface) 58%)`
              : 'var(--nm-surface)',
          borderColor: palette?.accentHex ? `${palette.accentHex}66` : 'var(--nm-border)',
          boxShadow: `0 20px 56px ${haloGlow}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {resolvedTheme.blueOceanActive &&
          resolvedTheme.blueOceanArtworkUrl &&
          appearance.libraryBackdrop === 'subtle-art' && (
            <img
              src={resolvedTheme.blueOceanArtworkUrl}
              alt=""
              aria-hidden="true"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className={`pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15 ${
                resolvedTheme.blueOceanConfig.artworkVariant === 'lightning' ? 'object-top' : 'object-center'
              }`}
            />
          )}
          {/* Top Bar: Minimize + Música | Letra Toggle + Secondary Actions */}
        <div className="w-full flex items-center justify-between gap-2 relative z-10">
          <button
            type="button"
            onClick={closeExpandedPlayer}
            aria-label="Minimizar reprodutor"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            <Minimize2 className="w-4 h-4" />
          </button>

          {!focusMode && (
            <div
              role="tablist"
              aria-label="Modo de visualização do player"
              className="flex items-center rounded-full border p-0.5"
              style={{ backgroundColor: 'var(--nm-bg)', borderColor: 'var(--nm-border-subtle)' }}
            >
              {(
                [
                  { id: 'player', label: 'Música' },
                  { id: 'lyrics', label: 'Letra' },
                ] as const
              ).map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className="px-4 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--nm-accent)' : 'transparent',
                      color: active ? 'var(--nm-accent-btn-text)' : 'var(--nm-text-secondary)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'player') setActiveTab('player');
                setFocusMode((f) => !f);
              }}
              aria-pressed={focusMode}
              aria-label={focusMode ? 'Sair do Modo Foco' : 'Ativar Modo Foco'}
              title="Modo Foco (Zen)"
              className="min-h-[36px] px-2.5 flex items-center justify-center gap-1.5 rounded-full border text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: focusMode ? accentBorder : 'var(--nm-border-subtle)',
                color: focusMode ? accentBorder : 'var(--nm-text-secondary)',
                backgroundColor: focusMode ? 'var(--nm-accent-soft)' : 'var(--nm-surface-muted)',
              }}
            >
              {focusMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{focusMode ? 'Sair do Foco' : 'Modo Foco'}</span>
            </button>
            {!focusMode && (
              <>
                {linkedMv && (
                  <button
                    type="button"
                    onClick={() => {
                      closeExpandedPlayer();
                      openVideoModal(linkedMv);
                    }}
                    aria-label="Alternar para Videoclipe"
                    title="Alternar para Vídeo (MV)"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border cursor-pointer"
                    style={{ borderColor: 'var(--nm-border)', color: accentBorder, backgroundColor: 'var(--nm-surface-muted)' }}
                  >
                    <Film className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSkinPickerOpen(true)}
                  aria-label="Estilo do player"
                  title="Tema / Estilo do player"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border cursor-pointer"
                  style={{
                    borderColor: 'var(--nm-border-subtle)',
                    color: 'var(--nm-text-secondary)',
                    backgroundColor: 'var(--nm-surface-muted)',
                  }}
                >
                  <Shirt className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab((t) => (t === 'dsp' ? 'player' : 'dsp'))}
                  aria-label="Equalizador inline"
                  title="Equalizador"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border cursor-pointer"
                  style={{
                    borderColor: activeTab === 'dsp' ? accentBorder : 'var(--nm-border-subtle)',
                    color: activeTab === 'dsp' ? accentBorder : 'var(--nm-text-secondary)',
                    backgroundColor: 'var(--nm-surface-muted)',
                  }}
                >
                  <Sliders className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab((t) => (t === 'sleep' ? 'player' : 'sleep'))}
                  aria-label="Timer de sono"
                  title="Timer de Sono"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border cursor-pointer relative"
                  style={{
                    borderColor: activeTab === 'sleep' || sleepTimer.mode !== 'off' ? accentBorder : 'var(--nm-border-subtle)',
                    color: activeTab === 'sleep' || sleepTimer.mode !== 'off' ? accentBorder : 'var(--nm-text-secondary)',
                    backgroundColor: 'var(--nm-surface-muted)',
                  }}
                >
                  <Moon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab((t) => (t === 'info' ? 'player' : 'info'))}
                  aria-label="Detalhes da faixa"
                  title="Detalhes técnicos"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border cursor-pointer"
                  style={{
                    borderColor: activeTab === 'info' ? accentBorder : 'var(--nm-border-subtle)',
                    color: activeTab === 'info' ? accentBorder : 'var(--nm-text-secondary)',
                    backgroundColor: 'var(--nm-surface-muted)',
                  }}
                >
                  <Info className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {sleepTimer.mode !== 'off' && (
          <div className="text-[11px] font-mono-tabular flex items-center gap-1.5" style={{ color: accentBorder }}>
            <Moon className="w-3 h-3" />
            <span>
              {sleepTimer.mode === 'minutes'
                ? `Timer de sono: ${formatTimerRemaining(sleepTimer.remainingSec)}`
                : sleepTimer.mode === 'end-of-track'
                ? 'Pausar ao fim da faixa'
                : sleepTimer.mode === 'end-of-album'
                ? 'Pausar ao terminar o álbum'
                : 'Pausar ao fim da fila'}
            </span>
          </div>
        )}

        {/* Tab 1: Player Showcase with Floating Favorite Heart */}
        {activeTab === 'player' && (
          <>
            {activeSkin === 'vinyl' ? (
              <div className="relative flex items-center justify-center select-none">
                <CircularProgressDial
                  src={coverSrc}
                  alt={currentMedia?.title || 'Capa da faixa'}
                  currentTime={currentTime}
                  duration={duration}
                  isPlaying={isPlaying}
                  accentColor={accentHex}
                  size={focusMode ? 308 : 268}
                  playbackRate={settings.playbackSpeed || 1}
                  disabled={!currentMedia}
                  onSeek={seekTo}
                  onCenterTap={() => void togglePlay()}
                />
                {currentMedia && (
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(currentMedia.id)}
                    aria-label={currentMedia.favorite ? 'Remover dos favoritos' : 'Favoritar'}
                    className="absolute top-2 -right-2 min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center shadow-lg cursor-pointer"
                    style={{
                      borderColor: accentBorder,
                      backgroundColor: 'var(--nm-surface-elevated)',
                      color: currentMedia.favorite ? accentBorder : 'var(--nm-text-secondary)',
                    }}
                  >
                    <Heart className="w-4 h-4" fill={currentMedia.favorite ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>
            ) : (
              <div
                onTouchStart={handleCoverTouchStart}
                onTouchEnd={handleCoverTouchEnd}
                onClick={handleCoverClick}
                title={settings.gesturesEnabled ? 'Toque duplo para Play/Pause ou deslize para trocar de faixa' : 'Clique para ampliar capa'}
                className="relative cursor-pointer select-none"
              >
                {activeSkin === 'aura' && (
                  <div
                    aria-hidden="true"
                    className="absolute -inset-5 rounded-full blur-3xl opacity-45 pointer-events-none"
                    style={{ backgroundColor: accentHex }}
                  />
                )}
                <div
                  className={`relative overflow-hidden border-2 transition-transform duration-200 ${
                    activeSkin === 'minimal'
                      ? focusMode
                        ? 'w-[340px] h-[250px] rounded-2xl'
                        : 'w-[310px] h-[220px] rounded-2xl'
                      : focusMode
                      ? 'w-64 h-64 sm:w-80 sm:h-80 rounded-3xl'
                      : 'w-52 h-52 sm:w-64 sm:h-64 rounded-3xl'
                  }`}
                  style={{
                    borderColor: activeSkin === 'minimal' ? 'rgba(255,255,255,0.12)' : accentBorder,
                    boxShadow: `0 16px 40px ${haloGlow}`,
                  }}
                >
                  <MediaArtwork
                    src={coverSrc}
                    alt={currentMedia?.title || 'Capa da faixa'}
                    kind={currentMedia?.category ?? 'music'}
                    className="w-full h-full object-cover"
                    iconSize={64}
                  />
                </div>
                {currentMedia && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleFavorite(currentMedia.id);
                    }}
                    aria-label={currentMedia.favorite ? 'Remover dos favoritos' : 'Favoritar'}
                    className="absolute -bottom-2.5 -right-2.5 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center shadow-lg cursor-pointer"
                    style={{
                      borderColor: accentBorder,
                      backgroundColor: 'var(--nm-surface-elevated)',
                      color: currentMedia.favorite ? accentBorder : 'var(--nm-text-secondary)',
                    }}
                  >
                    <Heart className="w-5 h-5" fill={currentMedia.favorite ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>
            )}

            <div className="w-full max-w-md text-center pt-1">
              <h2 className="font-display text-2xl sm:text-3xl font-bold truncate" style={{ color: 'var(--nm-text)' }}>
                {currentMedia?.title ?? 'Pronto para reproduzir'}
              </h2>
              {currentMedia ? (
                <div className="flex items-center justify-center flex-wrap gap-1.5 mt-0.5">
                  <button
                    type="button"
                    onClick={() => setEditingMedia(currentMedia)}
                    title="Editar artista e metadados"
                    className="text-xs sm:text-sm truncate hover:underline cursor-pointer inline-flex items-center gap-1"
                    style={{ color: 'var(--nm-text-secondary)' }}
                  >
                    <span>
                      {currentMedia.artist}
                      {currentMedia.album ? ` · ${currentMedia.album}` : ''}
                    </span>
                    <Pencil className="w-3 h-3 shrink-0 opacity-75" />
                  </button>
                  {currentMedia.metadataInferred && (
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded border"
                      style={{
                        borderColor: 'var(--nm-border-subtle)',
                        backgroundColor: 'var(--nm-surface-muted)',
                        color: 'var(--nm-text-muted)',
                      }}
                    >
                      do nome do arquivo
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-sm truncate mt-0.5" style={{ color: 'var(--nm-text-secondary)' }}>
                  NEXUS MEDIA
                </p>
              )}
            </div>

            <div className="w-full max-w-md h-12">
              <VisualizerCanvas
                mode={eq.visualizerMode}
                isPlaying={isPlaying}
                enabled={eq.visualizerEnabled}
                theme={theme}
                sensitivity={eq.visualizerSensitivity}
                batterySaver={eq.visualizerBatterySaver}
              />
            </div>

            {/* Quick Action Strip (hidden in Focus Mode) */}
            {!focusMode && (
              <>
                <div className="w-full max-w-md flex items-center justify-around py-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dsp')}
                    className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer"
                    style={{ borderColor: 'var(--nm-border-subtle)', color: eq.enabled ? accentBorder : 'var(--nm-text-secondary)' }}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    EQ {eq.eqBandMode}B
                  </button>
                  {currentMedia && (
                    <button
                      type="button"
                      onClick={() => setPlaylistPickerOpen((v) => !v)}
                      className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer"
                      style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      + Playlist
                    </button>
                  )}
                  {attachedDocs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        closeExpandedPlayer();
                        openPreviewModal(attachedDocs[0]);
                      }}
                      className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer"
                      style={{ borderColor: accentBorder, color: accentBorder }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Encarte ({attachedDocs.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      closeExpandedPlayer();
                      onOpenQueue();
                    }}
                    className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer"
                    style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
                  >
                    <ListOrdered className="w-3.5 h-3.5" />
                    Fila ({queue.length})
                  </button>
                </div>

                {playlistPickerOpen && currentMedia && (
                  <div
                    className="w-full max-w-md rounded-xl border p-2.5 flex flex-wrap gap-1.5"
                    style={{ backgroundColor: 'var(--nm-bg)', borderColor: 'var(--nm-border-subtle)' }}
                  >
                    {playlists.length === 0 ? (
                      <span className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                        Nenhuma playlist criada.
                      </span>
                    ) : (
                      playlists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            void addTracksToPlaylist(pl.id, [currentMedia.id]);
                            setPlaylistPickerOpen(false);
                          }}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                          style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                        >
                          + {pl.name}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* Tab 2: Synced Lyrics & Karaoke */}
        {activeTab === 'lyrics' && (
          <div className="w-full">
            {currentMedia ? (
              <LyricsPanel media={currentMedia} accentHex={palette?.accentHex} />
            ) : (
              <p className="text-xs text-center py-8" style={{ color: 'var(--nm-text-secondary)' }}>
                Selecione uma faixa de música para exibir ou editar letras.
              </p>
            )}
          </div>
        )}

        {/* Tab 3: Inline Equalizer & Visualizer */}
        {activeTab === 'dsp' && (
          <div className="w-full">
            <EqualizerPanel
              onExpand={() => {
                closeExpandedPlayer();
                setActiveSection('audio-lab');
              }}
            />
          </div>
        )}

        {/* Tab 4: Sleep Timer */}
        {activeTab === 'sleep' && (
          <div
            className="w-full rounded-2xl border p-4 flex flex-col gap-4"
            style={{ backgroundColor: 'var(--nm-bg)', borderColor: 'var(--nm-border-subtle)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--nm-text)' }}>
                  <Moon className="w-4 h-4" style={{ color: accentBorder }} />
                  Timer de Sono Inteligente
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                  Pausa automaticamente a reprodução no tempo escolhido ou ao concluir a faixa/fila atual.
                </p>
              </div>
              {sleepTimer.mode !== 'off' && (
                <button
                  type="button"
                  onClick={cancelSleepTimer}
                  className="px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--nm-error)', color: 'var(--nm-error)' }}
                >
                  Desativar Timer
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => startSleepTimer('minutes', m, sleepFadeOut)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-mono-tabular cursor-pointer"
                  style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)' }}
                >
                  {m} min
                </button>
              ))}
              <button
                type="button"
                onClick={() => startSleepTimer('end-of-track', 0, sleepFadeOut)}
                className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                style={{
                  borderColor: sleepTimer.mode === 'end-of-track' ? 'var(--nm-accent-bright)' : 'var(--nm-border-subtle)',
                  backgroundColor: 'var(--nm-surface)',
                }}
              >
                Fim da faixa atual
              </button>
              <button
                type="button"
                onClick={() => startSleepTimer('end-of-album', 0, sleepFadeOut)}
                className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                style={{
                  borderColor: sleepTimer.mode === 'end-of-album' ? 'var(--nm-accent-bright)' : 'var(--nm-border-subtle)',
                  backgroundColor: 'var(--nm-surface)',
                }}
              >
                Terminar o álbum
              </button>
              <button
                type="button"
                onClick={() => startSleepTimer('end-of-playlist', 0, sleepFadeOut)}
                className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                style={{
                  borderColor: sleepTimer.mode === 'end-of-playlist' ? 'var(--nm-accent-bright)' : 'var(--nm-border-subtle)',
                  backgroundColor: 'var(--nm-surface)',
                }}
              >
                Fim da fila
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--nm-border-subtle)' }}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={sleepFadeOut} onChange={(e) => setSleepFadeOut(e.target.checked)} />
                <span>Reduzir volume suavemente (fade-out) antes de pausar</span>
              </label>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const mins = Math.max(1, Math.min(240, Number(customMinutes) || 15));
                  startSleepTimer('minutes', mins, sleepFadeOut);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  aria-label="Minutos personalizados"
                  className="w-16 px-2 py-1 rounded border text-xs font-mono-tabular outline-none"
                  style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                >
                  Definir
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Tab 5: File Details & MV Linker */}
        {activeTab === 'info' && (
          <div
            className="w-full rounded-2xl border p-4 flex flex-col gap-3 text-xs"
            style={{ backgroundColor: 'var(--nm-bg)', borderColor: 'var(--nm-border-subtle)' }}
          >
            {currentMedia ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                      Formato / Assinatura
                    </p>
                    <p className="font-mono-tabular font-semibold">
                      {currentMedia.format} · {currentMedia.technical.signatureDetected ?? currentMedia.mimeType}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                      Tamanho
                    </p>
                    <p className="font-mono-tabular font-semibold">{formatBytes(currentMedia.sizeBytes)}</p>
                  </div>
                  <div>
                    <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                      Duração / Reproduções
                    </p>
                    <p className="font-mono-tabular font-semibold">
                      {formatDuration(currentMedia.durationSec)} · {currentMedia.playCount}x
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                      Integridade SHA-256
                    </p>
                    <p className="font-mono-tabular text-[11px] truncate">
                      {currentMedia.sha256 ?? 'Arquivo local armazenado no IndexedDB'}
                    </p>
                  </div>
                </div>

                {videos.length > 0 && (
                  <label className="pt-3 border-t flex flex-col gap-1.5" style={{ borderColor: 'var(--nm-border-subtle)' }}>
                    <span className="font-semibold">Vincular Videoclipe / MV Local a esta música</span>
                    <select
                      value={currentMedia.linkedMvMediaId ?? ''}
                      onChange={(e) =>
                        void updateMediaMetadata(currentMedia.id, { linkedMvMediaId: e.target.value || undefined })
                      }
                      className="px-3 py-1.5 rounded-lg border text-xs outline-none"
                      style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                    >
                      <option value="">Nenhum vídeo vinculado</option>
                      {videos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title} ({v.format})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <p style={{ color: 'var(--nm-text-secondary)' }}>Nenhuma mídia ativa.</p>
            )}
          </div>
        )}

        {/* Waveform Scrubber + A-B Loop & -10s / +10s Quick Skip */}
        <div className="w-full max-w-md flex flex-col gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={`Retroceder ${skipStep} segundos`}
              onClick={() => seekTo(Math.max(0, currentTime - skipStep))}
              className="p-1.5 rounded-lg border text-[10px] font-mono-tabular flex items-center gap-0.5 cursor-pointer shrink-0"
              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
            >
              <RotateCcw className="w-3 h-3" />
              {skipStep}s
            </button>
            <div className="flex-1 min-w-0">
              {seekbarStyle === 'waveform' ? (
                <WaveformSeekbar
                  mediaId={currentMedia?.id}
                  currentTime={currentTime}
                  duration={duration}
                  onSeek={seekTo}
                  abLoop={abLoop}
                  accentColor={accentBorder}
                  height={40}
                  disabled={!currentMedia}
                />
              ) : (
                <div className="relative h-6 flex items-center">
                  <div
                    className="w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--nm-slider-track)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${progress}%`,
                        backgroundColor: accentHex,
                        boxShadow: `0 0 8px ${accentHex}88`,
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={Math.min(currentTime, duration || 0)}
                    disabled={!currentMedia}
                    aria-label="Progresso da faixa"
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-default"
                  />
                  {duration > 0 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full shadow-md"
                      style={{
                        left: `${progress}%`,
                        backgroundColor: '#FFFFFF',
                        border: `2.5px solid ${accentHex}`,
                      }}
                    />
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label={`Avançar ${skipStep} segundos`}
              onClick={() => seekTo(Math.min(duration || 1, currentTime + skipStep))}
              className="p-1.5 rounded-lg border text-[10px] font-mono-tabular flex items-center gap-0.5 cursor-pointer shrink-0"
              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
            >
              {skipStep}s
              <RotateCw className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular px-1" style={{ color: 'var(--nm-text-secondary)' }}>
            <span>{formatDuration(currentTime)}</span>
            {currentMedia && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAbLoopStart()}
                  className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                  style={{
                    borderColor: abLoop.startSec !== null ? accentBorder : 'var(--nm-border-subtle)',
                    color: abLoop.startSec !== null ? accentBorder : 'var(--nm-text-secondary)',
                  }}
                >
                  A{abLoop.startSec !== null ? ` (${formatDuration(abLoop.startSec)})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setAbLoopEnd()}
                  className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                  style={{
                    borderColor: abLoop.endSec !== null ? accentBorder : 'var(--nm-border-subtle)',
                    color: abLoop.endSec !== null ? accentBorder : 'var(--nm-text-secondary)',
                  }}
                >
                  B{abLoop.endSec !== null ? ` (${formatDuration(abLoop.endSec)})` : ''}
                </button>
                {abLoop.startSec !== null && abLoop.endSec !== null && (
                  <button
                    type="button"
                    onClick={toggleAbLoop}
                    className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
                    style={{
                      borderColor: abLoop.enabled ? accentBorder : 'var(--nm-border-subtle)',
                      backgroundColor: abLoop.enabled ? 'var(--nm-accent-soft)' : 'transparent',
                      color: abLoop.enabled ? accentBorder : 'var(--nm-text-secondary)',
                    }}
                  >
                    Loop {abLoop.enabled ? 'ON' : 'OFF'}
                  </button>
                )}
                {(abLoop.startSec !== null || abLoop.endSec !== null) && (
                  <button
                    type="button"
                    onClick={clearAbLoop}
                    className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
                    style={{ borderColor: 'var(--nm-border-subtle)' }}
                  >
                    Limpar A-B
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => updateSettings({ preservesPitch: settings.preservesPitch === false })}
                  className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                  style={{
                    borderColor: settings.preservesPitch !== false ? accentBorder : 'var(--nm-border-subtle)',
                    color: settings.preservesPitch !== false ? accentBorder : 'var(--nm-text-secondary)',
                  }}
                  title="Preservar tom original ao alterar velocidade"
                >
                  Tom {settings.preservesPitch !== false ? 'Fixo' : 'Livre'}
                </button>
              </div>
            )}
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="w-full max-w-md flex items-center justify-between">
          <button
            type="button"
            aria-label="Aleatório"
            onClick={toggleShuffle}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
            style={{ color: shuffle ? accentBorder : 'var(--nm-text-secondary)' }}
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Anterior"
            onClick={() => void prevTrack()}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
            style={{ color: 'var(--nm-text)' }}
          >
            <SkipBack className="w-5 h-5" fill="currentColor" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
            onClick={() => void togglePlay()}
            className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
          >
            {isPlaying ? <Pause className="w-6 h-6" fill="currentColor" /> : <Play className="w-6 h-6 ml-0.5" fill="currentColor" />}
          </button>
          <button
            type="button"
            aria-label="Próxima"
            onClick={() => void nextTrack()}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
            style={{ color: 'var(--nm-text)' }}
          >
            <SkipForward className="w-5 h-5" fill="currentColor" />
          </button>
          <button
            type="button"
            aria-label="Repetição"
            onClick={cycleRepeat}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
            style={{ color: repeat !== 'off' ? accentBorder : 'var(--nm-text-secondary)' }}
          >
            {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>

        {/* Volume & Real 0-200% Amplifier Boost */}
        <div className="w-full max-w-md flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
              onClick={toggleMute}
              className="p-1.5 rounded cursor-pointer"
              style={{ color: 'var(--nm-text-secondary)' }}
            >
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => setVolume(Number(e.target.value))}
              className="nm-range flex-1"
            />
            <span className="text-[11px] font-mono-tabular w-9 text-right" style={{ color: 'var(--nm-text-secondary)' }}>
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>

          {!focusMode && (
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-medium" style={{ color: 'var(--nm-text-secondary)' }}>
                Amplificador ({volumeBoost}%)
              </span>
              <div className="flex items-center gap-1">
                {[100, 125, 150, 175, 200].map((pct) => {
                  const selected = volumeBoost === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => updateSettings({ volumeBoostPercent: pct })}
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono-tabular font-semibold cursor-pointer border transition-colors"
                      style={{
                        borderColor: selected ? accentHex : 'var(--nm-border-subtle)',
                        backgroundColor: selected ? `${accentHex}22` : 'transparent',
                        color: selected ? accentHex : 'var(--nm-text-secondary)',
                      }}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Horizontal Queue Thumbnail Strip — centered sliding window over the FULL queue */}
        {!focusMode && queue.length > 0 && (() => {
          const queueWindow = computeCenteredQueueWindow(queue, currentMedia?.id, 30);
          const activeIndex = queueWindow.activeOffset >= 0 ? queueWindow.startIndex + queueWindow.activeOffset : -1;
          return (
            <div className="w-full pt-2 border-t flex flex-col gap-1.5" style={{ borderColor: 'var(--nm-border-subtle)' }}>
              <div className="flex items-center justify-between gap-3 text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                <span className="truncate tabular-nums">
                  {formatQueueSourceLabel(queueSource, queue.length)}
                  {activeIndex >= 0 ? ` · Faixa ${activeIndex + 1} de ${queue.length}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeExpandedPlayer();
                    onOpenQueue();
                  }}
                  className="shrink-0 font-medium cursor-pointer"
                  style={{ color: accentBorder }}
                >
                  Ver todas ({queue.length})
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {queueWindow.hasBefore && (
                  <button
                    type="button"
                    onClick={() => {
                      closeExpandedPlayer();
                      onOpenQueue();
                    }}
                    className="h-11 px-2.5 rounded-xl shrink-0 border text-[11px] font-semibold tabular-nums cursor-pointer"
                    style={{
                      borderColor: 'var(--nm-border-subtle)',
                      backgroundColor: 'var(--nm-surface-muted)',
                      color: 'var(--nm-text-secondary)',
                    }}
                  >
                    ← +{queueWindow.startIndex}
                  </button>
                )}
                {queueWindow.items.map((qItem) => {
                  const isActive = qItem.id === currentMedia?.id;
                  return (
                    <button
                      key={qItem.id}
                      type="button"
                      onClick={() => void playItem(qItem)}
                      title={`${qItem.title} — ${qItem.artist}`}
                      className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border-2 transition-transform hover:scale-105 cursor-pointer"
                      style={{
                        borderColor: isActive ? accentBorder : 'transparent',
                        opacity: isActive ? 1 : 0.72,
                      }}
                    >
                      <MediaArtwork
                        src={qItem.coverUrl}
                        alt={qItem.title}
                        kind={qItem.category}
                        className="w-full h-full object-cover"
                        iconSize={16}
                      />
                    </button>
                  );
                })}
                {queueWindow.hasAfter && (
                  <button
                    type="button"
                    onClick={() => {
                      closeExpandedPlayer();
                      onOpenQueue();
                    }}
                    className="h-11 px-2.5 rounded-xl shrink-0 border text-[11px] font-semibold tabular-nums cursor-pointer"
                    style={{
                      borderColor: 'var(--nm-border-subtle)',
                      backgroundColor: 'var(--nm-surface-muted)',
                      color: 'var(--nm-text-secondary)',
                    }}
                  >
                    +{queueWindow.totalCount - queueWindow.endIndex} →
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Fullscreen Cover Lightbox */}
      {coverLightbox && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setCoverLightbox(false);
          }}
        >
          <button
            type="button"
            aria-label="Fechar capa ampliada"
            onClick={() => setCoverLightbox(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={currentMedia?.title || 'Capa ampliada'}
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
          ) : (
            <div className="w-72 h-72 rounded-2xl overflow-hidden shadow-2xl">
              <NeutralCover kind={currentMedia?.category ?? 'music'} iconSize={80} label={currentMedia?.title} />
            </div>
          )}
        </div>
      )}
      <QuickMetadataEditModal media={editingMedia} onClose={() => setEditingMedia(null)} />
      <PlayerSkinPickerModal
        open={skinPickerOpen}
        currentSkin={activeSkin}
        seekbarStyle={seekbarStyle}
        coverUrl={coverSrc}
        trackTitle={currentMedia?.title}
        trackArtist={currentMedia?.artist}
        accentHex={accentHex}
        onSelectSkin={(playerSkin) => updateSettings({ playerSkin })}
        onChangeSeekbarStyle={(playerSeekbarStyle) => updateSettings({ playerSeekbarStyle })}
        onClose={() => setSkinPickerOpen(false)}
      />
    </div>
  );
};
