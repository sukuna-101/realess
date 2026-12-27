import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Disc3,
  EyeOff,
  Film,
  Heart,
  ImagePlus,
  Info,
  ListMusic,
  ListPlus,
  Moon,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Share2,
  Shirt,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { MediaArtwork } from '../NeutralCover';
import { CircularProgressDial } from '../CircularProgressDial';
import { PlayerSkinPickerModal } from '../PlayerSkinPickerModal';
import { useNexus, usePlaybackTime } from '../../context/NexusContext';
import { MediaItem } from '../../types/media';
import { formatBytes, formatDuration } from '../../utils/classifier';
import { CoverPalette, extractCoverPalette } from '../../utils/colorPalette';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';
import { computeCenteredQueueWindow, formatQueueSourceLabel } from '../../utils/queueManager';
import { EqualizerPanel } from '../EqualizerPanel';
import { LyricsPanel } from '../LyricsPanel';
import { QuickMetadataEditModal } from '../QuickMetadataEditModal';
import { WaveformSeekbar } from '../WaveformSeekbar';

interface MobileExpandedPlayerProps {
  palette: MobileSurfacePalette;
  onOpenQueue: () => void;
  onOpenAudioLab: () => void;
}

type PlayerTab = 'musica' | 'letra';
type SheetType = 'none' | 'options' | 'eq' | 'sleep' | 'playlist' | 'info';

export const MobileExpandedPlayer: React.FC<MobileExpandedPlayerProps> = ({
  palette,
  onOpenQueue,
  onOpenAudioLab,
}) => {
  const {
    resolvedTheme,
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
    toggleHiddenMedia,
    removeMediaFromLibrary,
    updateMediaMetadata,
    addTracksToPlaylist,
    resolvePlaylistTracks,
    openVideoModal,
    openQuickRingtone,
    pushToast,
    requestConfirm,
    registerBackHandler,
  } = useNexus();
  const { currentTime, duration } = usePlaybackTime();

  const [tab, setTab] = useState<PlayerTab>('musica');
  const [sheet, setSheet] = useState<SheetType>('none');
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);
  const [coverPalette, setCoverPalette] = useState<CoverPalette | null>(null);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const coverUploadRef = useRef<HTMLInputElement | null>(null);

  const coverSrc = currentMedia?.coverUrl;
  const activeSkin = settings.playerSkin ?? 'vinyl';
  const seekbarStyle = settings.playerSeekbarStyle ?? 'classic';
  const boostPercent = settings.volumeBoostPercent ?? 100;

  useEffect(() => {
    if (!expandedPlayerOpen) {
      setSheet('none');
      setSkinPickerOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (skinPickerOpen) setSkinPickerOpen(false);
        else if (sheet !== 'none') setSheet('none');
        else closeExpandedPlayer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeExpandedPlayer, expandedPlayerOpen, sheet, skinPickerOpen]);

  useEffect(() => {
    if (!expandedPlayerOpen) return;
    return registerBackHandler('mobile-expanded-player', () => {
      if (skinPickerOpen) {
        setSkinPickerOpen(false);
        return true;
      }
      if (sheet !== 'none') {
        setSheet('none');
        return true;
      }
      closeExpandedPlayer();
      return true;
    });
  }, [closeExpandedPlayer, expandedPlayerOpen, registerBackHandler, sheet, skinPickerOpen]);

  useEffect(() => {
    if (!expandedPlayerOpen || !settings.dynamicCoverColors || !coverSrc) {
      setCoverPalette(null);
      return;
    }
    let cancelled = false;
    void extractCoverPalette(coverSrc).then((pal) => {
      if (!cancelled) setCoverPalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [coverSrc, expandedPlayerOpen, settings.dynamicCoverColors]);

  const linkedMv = useMemo(
    () => (currentMedia?.linkedMvMediaId ? library.find((m) => m.id === currentMedia.linkedMvMediaId) : undefined),
    [currentMedia?.linkedMvMediaId, library]
  );

  if (!expandedPlayerOpen) return null;

  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const skipStep = Math.max(5, settings.doubleTapSeekSec || 10);
  const dynamicAccent = coverPalette?.accentHex || palette.accent;
  const isDark = resolvedTheme.isDark;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!settings.gesturesEnabled) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!settings.gesturesEnabled || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? (touchStartYRef.current ?? 0);
    const dx = endX - touchStartXRef.current;
    const dy = endY - (touchStartYRef.current ?? endY);
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.25) {
      closeExpandedPlayer();
      return;
    }
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) void nextTrack();
      else void prevTrack();
    }
  };

  const handleShare = async () => {
    if (!currentMedia) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: currentMedia.title,
          text: `${currentMedia.title} — ${currentMedia.artist} (NEXUS MEDIA)`,
        });
        return;
      } catch {
        // Cancelled
      }
    }
    pushToast(`"${currentMedia.title}" pronto para envio via Transferência LAN.`, 'info');
  };

  const handleUploadCustomCover = (file: File) => {
    if (!currentMedia || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void updateMediaMetadata(currentMedia.id, {
          coverUrl: reader.result,
          coverSource: 'custom',
          coverLockedByUser: true,
        });
        pushToast('Capa da música atualizada.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const formatTimerRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderArtworkStage = () => {
    if (activeSkin === 'circular') {
      return (
        <div
          className="relative flex items-center justify-center p-4 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(139,92,246,0.26) 0%, rgba(59,130,246,0.14) 48%, rgba(8,8,12,0) 72%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-white/10"
            style={{
              boxShadow: isPlaying
                ? '0 0 38px rgba(139,92,246,0.28), inset 0 0 24px rgba(176,0,32,0.18)'
                : '0 0 18px rgba(139,92,246,0.12)',
            }}
          />
          <CircularProgressDial
            src={coverSrc}
            alt={currentMedia?.title || 'Capa da música'}
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying}
            accentColor="#8B5CF6"
            size={260}
            playbackRate={settings.playbackSpeed || 1}
            disabled={!currentMedia}
            onSeek={seekTo}
            onCenterTap={() => void togglePlay()}
          />
        </div>
      );
    }

    if (activeSkin === 'vinyl') {
      return (
        <CircularProgressDial
          src={coverSrc}
          alt={currentMedia?.title || 'Capa da música'}
          currentTime={currentTime}
          duration={duration}
          isPlaying={isPlaying}
          accentColor={dynamicAccent}
          size={252}
          playbackRate={settings.playbackSpeed || 1}
          disabled={!currentMedia}
          onSeek={seekTo}
          onCenterTap={() => void togglePlay()}
        />
      );
    }

    if (activeSkin === 'aura') {
      return (
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute w-[min(78vw,310px)] h-[min(78vw,310px)] rounded-full blur-3xl opacity-55 transition-colors duration-700"
            style={{ backgroundColor: dynamicAccent }}
          />
          <div
            className="relative aspect-square w-[min(74vw,290px)] max-h-[290px] rounded-[32px] overflow-hidden border border-white/25 shadow-2xl"
            style={{ boxShadow: `0 24px 60px ${dynamicAccent}44` }}
          >
            <MediaArtwork
              src={coverSrc}
              alt={currentMedia?.title || 'Capa da música'}
              kind="music"
              iconSize={72}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      );
    }

    if (activeSkin === 'minimal') {
      return (
        <div className="w-[min(86vw,340px)] aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl border border-white/10">
          <MediaArtwork
            src={coverSrc}
            alt={currentMedia?.title || 'Capa da música'}
            kind="music"
            iconSize={72}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    // Default 'square' classic rounded square cover
    return (
      <div
        className="relative aspect-square w-[min(78vw,312px)] max-h-[312px] rounded-2xl overflow-hidden shadow-2xl select-none"
        style={{
          boxShadow: isDark ? '0 24px 56px rgba(0,0,0,0.75)' : '0 20px 44px rgba(23,22,20,0.22)',
        }}
      >
        <MediaArtwork
          src={coverSrc}
          alt={currentMedia?.title || 'Capa da música'}
          kind="music"
          iconSize={72}
          className="w-full h-full object-cover"
        />
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reprodutor em Tela Cheia"
      className="fixed inset-0 z-50 md:hidden flex flex-col overflow-hidden nm-animate-in"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      <input
        ref={coverUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadCustomCover(f);
          e.target.value = '';
        }}
      />

      {/* Dynamic Blurred Artwork Backdrop */}
      {coverSrc && (
        <img
          src={coverSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl pointer-events-none"
          style={{ opacity: isDark ? 0.5 : 0.28 }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isDark
            ? `linear-gradient(180deg, rgba(0,0,0,0.48) 0%, ${coverPalette?.glowRgba || 'rgba(18,12,24,0.72)'} 45%, rgba(0,0,0,0.96) 100%)`
            : 'linear-gradient(180deg, rgba(244,240,231,0.72) 0%, rgba(234,229,218,0.88) 55%, rgba(234,229,218,0.97) 100%)',
        }}
      />

      {/* Foreground Content */}
      <div className="relative z-10 flex flex-col h-full pt-safe pb-safe px-5">
        {/* Top Bar: Down Minimize | Música / Letra | Skin Shirt Icon + More Options */}
        <div className="h-14 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            aria-label="Minimizar reprodutor"
            onClick={closeExpandedPlayer}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-full cursor-pointer active:scale-95"
            style={{ color: palette.text }}
          >
            <ChevronDown className="w-6 h-6" />
          </button>

          <div
            role="tablist"
            aria-label="Alternar entre música e letra"
            className="flex items-center gap-6"
          >
            {(
              [
                { id: 'musica', label: 'Música' },
                { id: 'letra', label: 'Letra' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className="relative min-h-[40px] px-1 text-[15px] cursor-pointer transition-opacity"
                  style={{
                    color: active ? palette.text : palette.textSecondary,
                    fontWeight: active ? 700 : 500,
                    opacity: active ? 1 : 0.72,
                  }}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-0 right-0 h-[2.5px] rounded-full"
                      style={{ backgroundColor: dynamicAccent }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 -mr-2">
            <button
              type="button"
              aria-label="Tema e estilo do reprodutor"
              title="Tema do aplicativo"
              onClick={() => setSkinPickerOpen(true)}
              className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
              style={{ color: palette.text }}
            >
              <Shirt className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Mais opções da faixa"
              onClick={() => setSheet('options')}
              className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
              style={{ color: palette.text }}
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        </div>

        {sleepTimer.mode !== 'off' && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              onClick={() => setSheet('sleep')}
              className="text-[11px] font-semibold tabular-nums cursor-pointer"
              style={{ color: dynamicAccent }}
            >
              {sleepTimer.mode === 'minutes'
                ? `Timer ativo: ${formatTimerRemaining(sleepTimer.remainingSec)}`
                : sleepTimer.mode === 'end-of-track'
                ? 'Pausa ao fim da faixa'
                : sleepTimer.mode === 'end-of-album'
                ? 'Pausa ao terminar o álbum'
                : 'Pausa ao fim da fila'}
            </button>
          </div>
        )}

        {/* Tab 1: Música Showcase */}
        {tab === 'musica' ? (
          <div key="musica-tab" className="flex-1 min-h-0 flex flex-col justify-between py-1.5 gap-2.5 nm-tab-fade">
            {/* Artwork Stage (Vinyl Dial / Classic Square / Aura / Minimal) */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="flex-1 min-h-0 flex items-center justify-center"
            >
              {renderArtworkStage()}
            </div>

            {/* Track Info Row */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 text-center">
                  <h1 className="text-[20px] font-bold truncate leading-tight" style={{ color: palette.text }}>
                    {currentMedia?.title ?? 'Pronto para reproduzir'}
                  </h1>
                  {currentMedia ? (
                    <div className="flex items-center justify-center gap-1.5 mt-0.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setEditingMedia(currentMedia)}
                        title="Editar metadados da faixa"
                        className="text-sm truncate flex items-center gap-1.5 cursor-pointer"
                        style={{ color: palette.textSecondary }}
                      >
                        <span className="truncate">{currentMedia.artist}</span>
                        <Pencil className="w-3 h-3 shrink-0 opacity-70" />
                      </button>
                      {currentMedia.metadataInferred && (
                        <span className="text-[11px] shrink-0 whitespace-nowrap" style={{ color: palette.textMuted }}>
                          · inferido
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm truncate mt-0.5" style={{ color: palette.textSecondary }}>
                      NEXUS MEDIA
                    </p>
                  )}
                </div>
              </div>

              {/* Iconic 5-Icon Quick Bar matching Reprodutor de Música v4.6.1 */}
              <div
                className="grid grid-cols-5 items-center pt-0.5"
                aria-label="Ações rápidas do reprodutor"
              >
                <button
                  type="button"
                  aria-label={currentMedia?.favorite ? 'Remover dos favoritos' : 'Favoritar faixa'}
                  disabled={!currentMedia}
                  onClick={() => currentMedia && void toggleFavorite(currentMedia.id)}
                  className="min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer active:scale-90 disabled:opacity-40 transition-transform"
                  style={{ color: currentMedia?.favorite ? dynamicAccent : palette.textSecondary }}
                >
                  <Heart className="w-[21px] h-[21px]" fill={currentMedia?.favorite ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  aria-label="Adicionar à playlist"
                  disabled={!currentMedia}
                  onClick={() => setSheet('playlist')}
                  className="min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer active:scale-90 disabled:opacity-40 transition-transform"
                  style={{ color: palette.textSecondary }}
                >
                  <ListPlus className="w-[21px] h-[21px]" />
                </button>
                <button
                  type="button"
                  aria-label="Abrir equalizador"
                  onClick={() => setSheet('eq')}
                  className="min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer active:scale-90 transition-transform"
                  style={{ color: palette.textSecondary }}
                >
                  <Sliders className="w-[20px] h-[20px]" />
                </button>
                <button
                  type="button"
                  aria-label="Timer de sono"
                  onClick={() => setSheet('sleep')}
                  className="min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer active:scale-90 transition-transform"
                  style={{ color: sleepTimer.mode !== 'off' ? dynamicAccent : palette.textSecondary }}
                >
                  <Moon className="w-[20px] h-[20px]" />
                </button>
                <button
                  type="button"
                  aria-label="Abrir fila de reprodução"
                  onClick={onOpenQueue}
                  className="min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer active:scale-90 transition-transform"
                  style={{ color: palette.textSecondary }}
                >
                  <ListMusic className="w-[21px] h-[21px]" />
                </button>
              </div>
            </div>

            {/* Scrubber Row (-10s | Thin Line OR Waveform | +10s) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Retroceder ${skipStep} segundos`}
                  onClick={() => seekTo(Math.max(0, currentTime - skipStep))}
                  className="min-h-[34px] px-1 flex items-center gap-0.5 text-[11px] font-mono-tabular cursor-pointer shrink-0"
                  style={{ color: palette.textSecondary }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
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
                      accentColor={dynamicAccent}
                      height={30}
                      disabled={!currentMedia}
                    />
                  ) : (
                    <div className="relative h-6 flex items-center">
                      <div className="w-full h-[3px] rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${progressRatio * 100}%`,
                            backgroundColor: dynamicAccent,
                          }}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={duration || 1}
                        step={0.1}
                        value={Math.min(currentTime, duration || 1)}
                        disabled={!currentMedia}
                        aria-label="Posição da música"
                        onChange={(e) => seekTo(Number(e.target.value))}
                        className="absolute inset-0 w-full opacity-0 cursor-pointer"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full pointer-events-none shadow"
                        style={{
                          left: `${progressRatio * 100}%`,
                          backgroundColor: '#FFFFFF',
                          border: `2.5px solid ${dynamicAccent}`,
                        }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  aria-label={`Avançar ${skipStep} segundos`}
                  onClick={() => seekTo(Math.min(duration || 1, currentTime + skipStep))}
                  className="min-h-[34px] px-1 flex items-center gap-0.5 text-[11px] font-mono-tabular cursor-pointer shrink-0"
                  style={{ color: palette.textSecondary }}
                >
                  {skipStep}s
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeSkin !== 'vinyl' && activeSkin !== 'circular' && (
                <div className="flex items-center justify-between text-[11px] font-mono-tabular px-1" style={{ color: palette.textSecondary }}>
                  <span>{formatDuration(currentTime)}</span>
                  {currentMedia && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setAbLoopStart()}
                        className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                        style={{
                          borderColor: abLoop.startSec !== null ? dynamicAccent : palette.borderSubtle,
                          color: abLoop.startSec !== null ? dynamicAccent : palette.textSecondary,
                        }}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() => setAbLoopEnd()}
                        className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                        style={{
                          borderColor: abLoop.endSec !== null ? dynamicAccent : palette.borderSubtle,
                          color: abLoop.endSec !== null ? dynamicAccent : palette.textSecondary,
                        }}
                      >
                        B
                      </button>
                      {abLoop.startSec !== null && abLoop.endSec !== null && (
                        <button
                          type="button"
                          onClick={toggleAbLoop}
                          className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
                          style={{
                            borderColor: dynamicAccent,
                            color: abLoop.enabled ? dynamicAccent : palette.textSecondary,
                          }}
                        >
                          A-B
                        </button>
                      )}
                      {(abLoop.startSec !== null || abLoop.endSec !== null) && (
                        <button
                          type="button"
                          onClick={clearAbLoop}
                          className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
                          style={{ borderColor: palette.borderSubtle }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )}
                  <span>{formatDuration(duration)}</span>
                </div>
              )}
            </div>

            {/* 5-Button Transport Controls */}
            <div className="flex items-center justify-between py-0.5">
              <button
                type="button"
                aria-label="Alternar aleatório"
                onClick={toggleShuffle}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
                style={{ color: shuffle ? dynamicAccent : palette.textSecondary }}
              >
                <Shuffle className="w-5 h-5" />
              </button>

              <button
                type="button"
                aria-label="Música anterior"
                onClick={() => void prevTrack()}
                className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
                style={{ color: palette.text }}
              >
                <SkipBack className="w-7 h-7" fill="currentColor" />
              </button>

              <button
                type="button"
                aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                onClick={() => void togglePlay()}
                className="w-[66px] h-[66px] rounded-full flex items-center justify-center shadow-2xl cursor-pointer active:scale-95 transition-transform"
                style={{
                  backgroundColor: palette.primaryButtonBg,
                  color: palette.primaryButtonText,
                }}
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7" fill="currentColor" />
                ) : (
                  <Play className="w-7 h-7 ml-0.5" fill="currentColor" />
                )}
              </button>

              <button
                type="button"
                aria-label="Próxima música"
                onClick={() => void nextTrack()}
                className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
                style={{ color: palette.text }}
              >
                <SkipForward className="w-7 h-7" fill="currentColor" />
              </button>

              <button
                type="button"
                aria-label="Alternar repetição"
                onClick={cycleRepeat}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95"
                style={{ color: repeat !== 'off' ? dynamicAccent : palette.textSecondary }}
              >
                {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
              </button>
            </div>

            {/* Bottom Horizontal Queue Thumbnail Strip — centered sliding window over the FULL queue */}
            {queue.length > 0 && (() => {
              const queueWindow = computeCenteredQueueWindow(queue, currentMedia?.id, 28);
              const activeIndex = queueWindow.activeOffset >= 0 ? queueWindow.startIndex + queueWindow.activeOffset : -1;
              return (
                <div className="flex flex-col gap-1.5 pt-1 pb-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px]" style={{ color: palette.textSecondary }}>
                    <span className="truncate tabular-nums">
                      {activeIndex >= 0 ? `${activeIndex + 1} / ${queue.length}` : `${queue.length}`} ·{' '}
                      {formatQueueSourceLabel(queueSource, queue.length).replace(/ · \d+ faixas?$/, '')}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenQueue}
                      className="shrink-0 font-semibold cursor-pointer"
                      style={{ color: dynamicAccent }}
                    >
                      Ver todas ({queue.length})
                    </button>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {queueWindow.hasBefore && (
                      <button
                        type="button"
                        onClick={onOpenQueue}
                        aria-label={`Ver ${queueWindow.startIndex} faixas anteriores na fila`}
                        className="h-11 px-2.5 rounded-lg shrink-0 border text-[10px] font-semibold tabular-nums cursor-pointer"
                        style={{
                          borderColor: 'rgba(255,255,255,0.16)',
                          backgroundColor: 'rgba(0,0,0,0.28)',
                          color: palette.textSecondary,
                        }}
                      >
                        ← +{queueWindow.startIndex}
                      </button>
                    )}
                    {queueWindow.items.map((qItem) => {
                      const active = qItem.id === currentMedia?.id;
                      return (
                        <button
                          key={qItem.id}
                          type="button"
                          onClick={() => void playItem(qItem)}
                          aria-label={`Tocar ${qItem.title}`}
                          className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer transition-transform active:scale-95"
                          style={{
                            borderColor: active ? dynamicAccent : 'rgba(255,255,255,0.12)',
                            opacity: active ? 1 : 0.65,
                          }}
                        >
                          <MediaArtwork
                            src={qItem.coverUrl}
                            alt={qItem.title}
                            kind="music"
                            iconSize={16}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                    {queueWindow.hasAfter && (
                      <button
                        type="button"
                        onClick={onOpenQueue}
                        aria-label={`Ver mais ${queueWindow.totalCount - queueWindow.endIndex} faixas na fila`}
                        className="h-11 px-2.5 rounded-lg shrink-0 border text-[10px] font-semibold tabular-nums cursor-pointer"
                        style={{
                          borderColor: 'rgba(255,255,255,0.16)',
                          backgroundColor: 'rgba(0,0,0,0.28)',
                          color: palette.textSecondary,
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
        ) : (
          /* Tab 2: Synced Lyrics Stage */
          <div key="letra-tab" className="flex-1 min-h-0 flex flex-col justify-between py-2 gap-3 overflow-y-auto nm-tab-fade">
            {currentMedia ? (
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="mb-3 text-center">
                  <h2 className="text-base font-bold truncate" style={{ color: palette.text }}>
                    {currentMedia.title}
                  </h2>
                  <p className="text-xs truncate" style={{ color: palette.textSecondary }}>
                    {currentMedia.artist}
                  </p>
                </div>
                <LyricsPanel media={currentMedia} accentHex={dynamicAccent} />
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs" style={{ color: palette.textSecondary }}>
                Selecione uma faixa para exibir ou sincronizar letras.
              </div>
            )}

            {/* Compact Transport Bar below Lyrics */}
            <div className="flex items-center justify-around pt-2 shrink-0" style={{ borderTop: `1px solid ${palette.borderSubtle}` }}>
              <button
                type="button"
                aria-label="Anterior"
                onClick={() => void prevTrack()}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                style={{ color: palette.text }}
              >
                <SkipBack className="w-5 h-5" fill="currentColor" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                onClick={() => void togglePlay()}
                className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: palette.primaryButtonBg, color: palette.primaryButtonText }}
              >
                {isPlaying ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5 ml-0.5" fill="currentColor" />}
              </button>
              <button
                type="button"
                aria-label="Próxima"
                onClick={() => void nextTrack()}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                style={{ color: palette.text }}
              >
                <SkipForward className="w-5 h-5" fill="currentColor" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Swipeable Now Playing Skin Carousel Modal */}
      <PlayerSkinPickerModal
        open={skinPickerOpen}
        currentSkin={activeSkin}
        seekbarStyle={seekbarStyle}
        coverUrl={coverSrc}
        trackTitle={currentMedia?.title}
        trackArtist={currentMedia?.artist}
        accentHex={dynamicAccent}
        onSelectSkin={(next) => {
          updateSettings({ playerSkin: next });
          pushToast('Estilo do reprodutor atualizado.', 'success');
        }}
        onChangeSeekbarStyle={(style) => updateSettings({ playerSeekbarStyle: style })}
        onClose={() => setSkinPickerOpen(false)}
      />

      {/* Contextual Bottom Sheets Inside Fullscreen Player */}
      {sheet !== 'none' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opções do reprodutor"
          className="fixed inset-0 z-60 flex items-end bg-black/70 backdrop-blur-xs"
          onClick={() => setSheet('none')}
        >
          <div
            className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl p-4 pb-safe flex flex-col gap-3 nm-animate-in"
            style={{ backgroundColor: palette.surfaceElevated, color: palette.text }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: palette.borderSubtle }} />

            {sheet === 'options' && (
              <div className="flex flex-col gap-3">
                {/* Track Header with Info & Share */}
                {currentMedia && (
                  <div className="flex items-center gap-3 pb-3" style={{ borderBottom: `1px solid ${palette.borderSubtle}` }}>
                    <MediaArtwork
                      src={currentMedia.coverUrl}
                      alt={currentMedia.title}
                      kind="music"
                      iconSize={20}
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{currentMedia.title}</p>
                      <p className="text-xs truncate" style={{ color: palette.textSecondary }}>
                        {currentMedia.artist} · {currentMedia.album}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Informações técnicas"
                      onClick={() => setSheet('info')}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
                      style={{ color: palette.textSecondary }}
                    >
                      <Info className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Compartilhar"
                      onClick={() => {
                        void handleShare();
                        setSheet('none');
                      }}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
                      style={{ color: palette.textSecondary }}
                    >
                      <Share2 className="w-5 h-5" />
                    </button>
                  </div>
                )}

                {/* Iconic 6-Icon Action Grid matching video 01:12 */}
                {currentMedia && (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        openQuickRingtone(currentMedia);
                        setSheet('none');
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: palette.surface }}
                    >
                      <Bell className="w-5 h-5" style={{ color: dynamicAccent }} />
                      <span className="text-[11px] font-medium leading-tight">Definir toque</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSheet('none');
                        coverUploadRef.current?.click();
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: palette.surface }}
                    >
                      <ImagePlus className="w-5 h-5" style={{ color: dynamicAccent }} />
                      <span className="text-[11px] font-medium leading-tight">Alterar capa</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingMedia(currentMedia);
                        setSheet('none');
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: palette.surface }}
                    >
                      <Pencil className="w-5 h-5" style={{ color: dynamicAccent }} />
                      <span className="text-[11px] font-medium leading-tight">Editar tags</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSheet('none');
                        setSkinPickerOpen(true);
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: palette.surface }}
                    >
                      <Disc3 className="w-5 h-5" style={{ color: dynamicAccent }} />
                      <span className="text-[11px] font-medium leading-tight">Estilo do player</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void toggleHiddenMedia(currentMedia.id);
                        setSheet('none');
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: palette.surface }}
                    >
                      <EyeOff className="w-5 h-5" style={{ color: palette.textSecondary }} />
                      <span className="text-[11px] font-medium leading-tight">Ocultar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const target = currentMedia;
                        setSheet('none');
                        requestConfirm({
                          title: 'Excluir música',
                          message: `Deseja remover "${target.title}" da sua biblioteca local?`,
                          confirmLabel: 'Excluir',
                          destructive: true,
                          onConfirm: () => {
                            void removeMediaFromLibrary(target.id);
                            closeExpandedPlayer();
                          },
                        });
                      }}
                      className="rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform"
                      style={{ backgroundColor: 'rgba(225,29,72,0.12)', color: '#FB7185' }}
                    >
                      <Trash2 className="w-5 h-5" />
                      <span className="text-[11px] font-medium leading-tight">Excluir</span>
                    </button>
                  </div>
                )}

                {/* REAL Volume / Gain Boost Slider (0%-200% + quick buttons matching video 01:13!) */}
                <div className="rounded-2xl p-3.5 flex flex-col gap-2.5" style={{ backgroundColor: palette.surface }}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4" style={{ color: dynamicAccent }} />
                      Amplificador de volume
                    </span>
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: boostPercent > 100 ? dynamicAccent : palette.textSecondary }}
                    >
                      {boostPercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={5}
                    value={boostPercent}
                    aria-label="Amplificador de volume em porcentagem"
                    onChange={(e) => updateSettings({ volumeBoostPercent: Number(e.target.value) })}
                    className="nm-range w-full"
                  />
                  <div className="grid grid-cols-5 gap-1.5">
                    {[100, 125, 150, 175, 200].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => updateSettings({ volumeBoostPercent: pct })}
                        className="min-h-[32px] rounded-xl text-[11px] font-semibold tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: boostPercent === pct ? dynamicAccent : palette.surfaceElevated,
                          color: boostPercent === pct ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Playback speed pills */}
                <div className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ backgroundColor: palette.surface }}>
                  <span className="text-xs font-semibold" style={{ color: palette.textSecondary }}>
                    Velocidade ({settings.playbackSpeed}x)
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => updateSettings({ playbackSpeed: spd })}
                        className="min-h-[34px] rounded-xl text-xs font-semibold tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: settings.playbackSpeed === spd ? dynamicAccent : palette.surfaceElevated,
                          color: settings.playbackSpeed === spd ? '#FFFFFF' : palette.text,
                        }}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Keep Screen On Toggle */}
                <div
                  className="rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3"
                  style={{ backgroundColor: palette.surface }}
                >
                  <span className="text-sm font-medium">Manter a tela ligada</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.wakeLockEnabled}
                    aria-label="Manter a tela ligada"
                    onClick={() => updateSettings({ wakeLockEnabled: !settings.wakeLockEnabled })}
                    className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center"
                    style={{
                      backgroundColor: settings.wakeLockEnabled ? dynamicAccent : palette.surfaceElevated,
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-full bg-white shadow transition-transform"
                      style={{
                        transform: settings.wakeLockEnabled ? 'translateX(20px)' : 'translateX(2px)',
                      }}
                    />
                  </button>
                </div>

                {linkedMv && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheet('none');
                      closeExpandedPlayer();
                      openVideoModal(linkedMv);
                    }}
                    className="w-full min-h-[46px] px-3 rounded-xl flex items-center gap-3 text-sm cursor-pointer"
                  >
                    <Film className="w-4 h-4" style={{ color: dynamicAccent }} />
                    Abrir Videoclipe vinculado
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSheet('none');
                    closeExpandedPlayer();
                    onOpenAudioLab();
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: palette.surface }}
                >
                  <span className="flex items-center gap-2.5">
                    <Sliders className="w-4 h-4" style={{ color: dynamicAccent }} />
                    Audio Lab & Equalizador 31 Bandas
                  </span>
                </button>
              </div>
            )}

            {sheet === 'eq' && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">Equalizador & DSP</span>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <EqualizerPanel
                  showLiveCurve
                  onExpand={() => {
                    setSheet('none');
                    closeExpandedPlayer();
                    onOpenAudioLab();
                  }}
                />
              </div>
            )}

            {sheet === 'sleep' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">Timer de Sono</span>
                  {sleepTimer.mode !== 'off' && (
                    <button
                      type="button"
                      onClick={() => {
                        cancelSleepTimer();
                        setSheet('none');
                      }}
                      className="text-xs font-semibold cursor-pointer"
                      style={{ color: '#FB7185' }}
                    >
                      Desativar
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        startSleepTimer('minutes', m, true);
                        setSheet('none');
                      }}
                      className="min-h-[42px] rounded-xl text-xs font-semibold tabular-nums cursor-pointer"
                      style={{ backgroundColor: palette.surface, color: palette.text }}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      startSleepTimer('end-of-track', 0, true);
                      setSheet('none');
                    }}
                    className="min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: palette.surface, color: palette.text }}
                  >
                    Fim da faixa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      startSleepTimer('end-of-album', 0, true);
                      setSheet('none');
                    }}
                    className="min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: palette.surface, color: palette.text }}
                  >
                    Fim do álbum
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      startSleepTimer('end-of-playlist', 0, true);
                      setSheet('none');
                    }}
                    className="min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: palette.surface, color: palette.text }}
                  >
                    Fim da fila
                  </button>
                </div>
              </div>
            )}

            {sheet === 'playlist' && currentMedia && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-sm font-bold">Adicionar à playlist</span>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {playlists.filter((p) => !p.smartRules).length === 0 ? (
                  <p className="text-xs py-4 text-center" style={{ color: palette.textSecondary }}>
                    Nenhuma playlist manual disponível. Crie uma na aba Playlists.
                  </p>
                ) : (
                  playlists
                    .filter((p) => !p.smartRules)
                    .map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          void addTracksToPlaylist(pl.id, [currentMedia.id]);
                          setSheet('none');
                        }}
                        className="w-full min-h-[48px] px-3 rounded-xl flex items-center justify-between text-sm cursor-pointer"
                        style={{ backgroundColor: palette.surface }}
                      >
                        <span className="font-medium truncate">{pl.name}</span>
                        <span className="text-xs tabular-nums" style={{ color: palette.textSecondary }}>
                          {resolvePlaylistTracks(pl).length}
                        </span>
                      </button>
                    ))
                )}
              </div>
            )}

            {sheet === 'info' && currentMedia && (
              <div className="flex flex-col gap-2.5 text-xs">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-sm font-bold">Detalhes técnicos</span>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl" style={{ backgroundColor: palette.surface }}>
                  <div>
                    <p style={{ color: palette.textSecondary }}>Formato</p>
                    <p className="font-semibold mt-0.5">{currentMedia.format}</p>
                  </div>
                  <div>
                    <p style={{ color: palette.textSecondary }}>Tamanho</p>
                    <p className="font-semibold mt-0.5 tabular-nums">{formatBytes(currentMedia.sizeBytes)}</p>
                  </div>
                  <div>
                    <p style={{ color: palette.textSecondary }}>Álbum</p>
                    <p className="font-semibold mt-0.5 truncate">{currentMedia.album}</p>
                  </div>
                  <div>
                    <p style={{ color: palette.textSecondary }}>Reproduções</p>
                    <p className="font-semibold mt-0.5 tabular-nums">{currentMedia.playCount}x</p>
                  </div>
                  <div className="col-span-2">
                    <p style={{ color: palette.textSecondary }}>SHA-256</p>
                    <p className="font-mono-tabular truncate mt-0.5">
                      {currentMedia.sha256 ?? 'Arquivo local (IndexedDB)'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <QuickMetadataEditModal media={editingMedia} onClose={() => setEditingMedia(null)} />
    </div>
  );
};
