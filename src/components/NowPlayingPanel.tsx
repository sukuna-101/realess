import React from 'react';
import {
  AudioLines,
  BookOpen,
  Heart,
  Maximize2,
  Pause,
  Pencil,
  Play,
  Repeat,
  Repeat1,
  Shirt,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { useNexus, usePlaybackTime } from '../context/NexusContext';
import { MediaItem, VisualizerMode } from '../types/media';
import { formatDuration } from '../utils/classifier';
import { translate } from '../utils/i18n';
import { MediaArtwork } from './NeutralCover';
import { QuickMetadataEditModal } from './QuickMetadataEditModal';
import { VisualizerCanvas } from './VisualizerCanvas';
import { WaveformSeekbar } from './WaveformSeekbar';

export const NowPlayingPanel: React.FC<{
  onOpenAudioLab?: () => void;
  onOpenQueue?: () => void;
  onOpenSkinPicker?: () => void;
}> = ({ onOpenAudioLab, onOpenQueue, onOpenSkinPicker }) => {
  const {
    theme,
    resolvedTheme,
    settings,
    updateSettings,
    currentMedia,
    isPlaying,
    shuffle,
    repeat,
    eq,
    abLoop,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    toggleFavorite,
    library,
    openVideoModal,
    openPreviewModal,
    openExpandedPlayer,
    openAddContentModal,
    setActiveSection,
    setVisualizerMode,
  } = useNexus();
  const { currentTime, duration } = usePlaybackTime();
  const [editingMedia, setEditingMedia] = React.useState<MediaItem | null>(null);
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isVinylSkin = (settings.playerSkin ?? 'vinyl') === 'vinyl';
  const seekbarStyle = settings.playerSeekbarStyle ?? 'classic';
  const volumeBoost = Math.max(0, Math.min(200, settings.volumeBoostPercent ?? 100));

  const featuredVideo = library.find((m) => m.category === 'video');
  const attachedEncarte = currentMedia?.attachedDocumentIds?.length
    ? library.find((m) => currentMedia.attachedDocumentIds?.includes(m.id))
    : undefined;

  return (
    <div className="flex flex-col gap-3">
      <section
        aria-label={translate(settings.language, 'now_playing')}
        className="relative overflow-hidden rounded-xl border p-3.5 flex flex-col gap-3 nm-theme-surface"
        style={{
          backgroundColor: 'var(--nm-surface)',
          borderColor: isPlaying && currentMedia ? 'var(--nm-border)' : 'var(--nm-border)',
          boxShadow: isPlaying && currentMedia ? 'var(--nm-glow), var(--nm-shadow-sm)' : 'var(--nm-shadow-sm)',
        }}
      >
        {currentMedia?.coverUrl && (
          <img
            src={currentMedia.coverUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.14] blur-2xl scale-125"
          />
        )}
        <div className="relative z-10 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[11.5px] font-semibold tracking-tight whitespace-nowrap" style={{ color: 'var(--nm-text)' }}>
              {translate(settings.language, 'now_playing')}
            </h2>
            {currentMedia && (
              <span
                className={`nm-playing-bars ${isPlaying ? '' : 'is-paused'}`}
                aria-hidden="true"
                style={{ height: 11 }}
              >
                <span style={{ backgroundColor: 'var(--nm-accent-bright)' }} />
                <span style={{ backgroundColor: 'var(--nm-accent)' }} />
                <span style={{ backgroundColor: 'var(--nm-accent-bright)' }} />
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenQueue && (
              <button
                type="button"
                onClick={onOpenQueue}
                aria-label="Abrir fila de reprodução"
                className="text-[11px] font-medium hover:underline cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--nm-accent-bright)' }}
              >
                Fila
              </button>
            )}
            {onOpenSkinPicker && (
              <button
                type="button"
                onClick={onOpenSkinPicker}
                aria-label="Estilo do player"
                title="Estilo do player (Vinil, Capa, Aura, Minimal)"
                className="p-1 rounded hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--nm-text-secondary)' }}
              >
                <Shirt className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={openExpandedPlayer}
              aria-label="Expandir reprodutor"
              title="Expandir reprodutor"
              className="p-1 rounded hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--nm-text-secondary)' }}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Cover + Track Title/Artist OR Curated Idle Stage */}
        {currentMedia ? (
          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              onClick={openExpandedPlayer}
              className={`relative w-14 h-14 overflow-hidden shrink-0 border cursor-pointer nm-btn-press ${
                isVinylSkin ? 'rounded-full' : 'rounded-lg'
              }`}
              style={{
                borderColor: isVinylSkin ? 'var(--nm-accent-bright)' : 'var(--nm-border-subtle)',
                boxShadow: isVinylSkin ? '0 4px 16px rgba(0,0,0,0.4)' : undefined,
              }}
              title="Expandir reprodutor"
            >
              <div className={`w-full h-full ${isVinylSkin ? `nm-vinyl-spin ${isPlaying ? '' : 'is-paused'}` : ''}`}>
                <MediaArtwork
                  src={currentMedia.coverUrl}
                  alt={currentMedia.title}
                  kind={currentMedia.category}
                  className="w-full h-full object-cover"
                  iconSize={20}
                />
              </div>
              {isVinylSkin && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                  style={{
                    backgroundColor: 'var(--nm-accent-bright)',
                    boxShadow: '0 0 0 2px rgba(10,10,14,0.88)',
                  }}
                />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-snug line-clamp-2" style={{ color: 'var(--nm-text)' }}>
                {currentMedia.title}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setEditingMedia(currentMedia)}
                  title="Editar artista e metadados da faixa"
                  className="text-xs truncate text-left hover:underline cursor-pointer flex items-center gap-1"
                  style={{ color: 'var(--nm-text-secondary)' }}
                >
                  <span className="truncate">{currentMedia.artist}</span>
                  <Pencil className="w-2.5 h-2.5 shrink-0 opacity-75" />
                </button>
                {currentMedia.metadataInferred && (
                  <span
                    className="text-[9.5px] px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap"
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
              <p className="text-[11px] font-mono-tabular mt-0.5" style={{ color: 'var(--nm-text-muted)' }}>
                {`${currentMedia.format} · ${
                  currentMedia.technical.sampleRate ? `${Math.round(currentMedia.technical.sampleRate / 1000)} kHz` : 'Local'
                }`}
              </p>
            </div>
            <div className="flex flex-col items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={currentMedia.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                onClick={() => void toggleFavorite(currentMedia.id)}
                className="p-1.5 rounded-md transition-colors hover:opacity-80 cursor-pointer"
                style={{ color: currentMedia.favorite ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)' }}
              >
                <Heart className="w-4 h-4" fill={currentMedia.favorite ? 'currentColor' : 'none'} />
              </button>
              {onOpenAudioLab && (
                <button
                  type="button"
                  aria-label="Abrir Audio Lab"
                  onClick={onOpenAudioLab}
                  className="p-1.5 rounded-md transition-colors hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--nm-text-secondary)' }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              )}
              {attachedEncarte && (
                <button
                  type="button"
                  aria-label={`Abrir encarte: ${attachedEncarte.title}`}
                  title={`Encarte: ${attachedEncarte.title}`}
                  onClick={() => openPreviewModal(attachedEncarte)}
                  className="p-1.5 rounded-md transition-colors hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--nm-accent-bright)' }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className="rounded-xl border p-3.5 flex flex-col gap-3"
            style={{
              background:
                'radial-gradient(circle at 90% 10%, var(--nm-accent-soft), transparent 65%), var(--nm-surface-muted)',
              borderColor: 'var(--nm-border-subtle)',
            }}
          >
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
                <circle cx="32" cy="32" r="28" fill="var(--nm-surface)" stroke="var(--nm-border)" strokeWidth="1.2" />
                <circle cx="32" cy="32" r="19" fill="none" stroke="var(--nm-border-subtle)" strokeWidth="1" strokeDasharray="3 3" />
                <circle cx="32" cy="32" r="9" fill="var(--nm-accent-soft)" stroke="var(--nm-accent-bright)" strokeWidth="1.4" />
                <circle cx="32" cy="32" r="2.5" fill="var(--nm-accent-bright)" />
              </svg>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[15px] font-bold leading-snug" style={{ color: 'var(--nm-text)' }}>
                  {library.length === 0 ? 'Pronto para a primeira faixa' : 'Selecione uma música'}
                </p>
                <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--nm-text-secondary)' }}>
                  {library.length === 0
                    ? 'Motor DSP de 31 bandas, crossfade e letras sincronizadas offline.'
                    : `${library.length} mídia(s) locais indexadas e prontas para tocar.`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => (library.length === 0 ? openAddContentModal('files') : setActiveSection('musicas'))}
                className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer nm-btn-press"
                style={{
                  backgroundColor: 'var(--nm-accent)',
                  color: 'var(--nm-accent-btn-text)',
                }}
              >
                {library.length === 0 ? '+ Adicionar mídias locais' : 'Explorar biblioteca'}
              </button>
              {onOpenAudioLab && (
                <button
                  type="button"
                  onClick={onOpenAudioLab}
                  aria-label="Abrir Audio Lab"
                  title="Audio Lab & Equalizador"
                  className="py-1.5 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1 cursor-pointer nm-btn-press"
                  style={{
                    borderColor: 'var(--nm-border-subtle)',
                    backgroundColor: 'var(--nm-surface)',
                    color: 'var(--nm-text)',
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--nm-accent-bright)' }} />
                  DSP
                </button>
              )}
            </div>
          </div>
        )}

        {/* Progress Bar (classic line or waveform matching skin preference) */}
        <div className="relative z-10 flex flex-col gap-1.5">
          {seekbarStyle === 'waveform' ? (
            <WaveformSeekbar
              mediaId={currentMedia?.id}
              currentTime={currentTime}
              duration={duration}
              onSeek={seekTo}
              abLoop={abLoop}
              height={36}
              disabled={!currentMedia}
            />
          ) : (
            <div className="relative h-5 flex items-center">
              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--nm-slider-track)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress}%`,
                    backgroundColor: 'var(--nm-accent-bright)',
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
                aria-label="Progresso da reprodução"
                onChange={(e) => seekTo(Number(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-default"
              />
              {duration > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full shadow"
                  style={{
                    left: `${progress}%`,
                    backgroundColor: '#FFFFFF',
                    border: '2px solid var(--nm-accent-bright)',
                  }}
                />
              )}
            </div>
          )}
          <div className="flex items-center justify-between text-[11px] font-mono-tabular" style={{ color: 'var(--nm-text-secondary)' }}>
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="relative z-10 flex items-center justify-between px-1">
          <button
            type="button"
            aria-label="Alternar modo aleatório"
            aria-pressed={shuffle}
            onClick={toggleShuffle}
            className="p-2 rounded-lg transition-colors cursor-pointer"
            style={{ color: shuffle ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)' }}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Faixa anterior"
            onClick={() => void prevTrack()}
            className="p-2 rounded-lg transition-colors hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--nm-text)' }}
          >
            <SkipBack className="w-4 h-4" fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label={isPlaying ? 'Pausar reprodução' : 'Iniciar reprodução'}
            onClick={() => void togglePlay()}
            className="w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--nm-accent)',
              color: 'var(--nm-accent-btn-text)',
            }}
          >
            {isPlaying ? <Pause className="w-4 h-4" fill="currentColor" /> : <Play className="w-4 h-4 ml-0.5" fill="currentColor" />}
          </button>

          <button
            type="button"
            aria-label="Próxima faixa"
            onClick={() => void nextTrack()}
            className="p-2 rounded-lg transition-colors hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--nm-text)' }}
          >
            <SkipForward className="w-4 h-4" fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label="Alternar repetição"
            onClick={cycleRepeat}
            className="p-2 rounded-lg transition-colors cursor-pointer"
            style={{ color: repeat !== 'off' ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)' }}
          >
            {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>

        {/* Inline Real Amplifier Boost Selector */}
        <div
          className="relative z-10 pt-2.5 border-t flex items-center justify-between gap-1.5"
          style={{ borderColor: 'var(--nm-border-subtle)' }}
        >
          <span className="text-[10.5px] font-medium whitespace-nowrap" style={{ color: 'var(--nm-text-secondary)' }}>
            Amplificador
          </span>
          <div className="flex items-center gap-1">
            {[100, 125, 150, 200].map((pct) => {
              const selected = volumeBoost === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => updateSettings({ volumeBoostPercent: pct })}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selected ? 'var(--nm-accent-soft)' : 'transparent',
                    color: selected ? 'var(--nm-accent-bright)' : 'var(--nm-text-muted)',
                  }}
                >
                  {pct}%
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Audio Spectrum & Video Preview Card */}
      <section
        aria-label="Visualizador e Prévia"
        className="rounded-xl border overflow-hidden relative h-[142px] flex flex-col justify-between p-3 nm-theme-surface"
        style={{
          background:
            'radial-gradient(circle at 80% 15%, var(--nm-accent-soft), transparent 65%), var(--nm-surface)',
          borderColor: 'var(--nm-border)',
          boxShadow: 'var(--nm-shadow-sm)',
        }}
      >
        {resolvedTheme.blueOceanActive && resolvedTheme.blueOceanArtworkUrl && (
          <img
            src={resolvedTheme.blueOceanArtworkUrl}
            alt="Atmosfera BLUE — OCEANO"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className={`absolute inset-0 w-full h-full object-cover opacity-25 ${
              resolvedTheme.blueOceanConfig.artworkVariant === 'lightning' ? 'object-top' : 'object-center'
            }`}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: resolvedTheme.isDark
              ? 'linear-gradient(180deg, rgba(10,9,11,0.35) 0%, rgba(10,9,11,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(246,243,236,0.35) 0%, rgba(234,229,218,0.92) 100%)',
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-1.5 min-w-0">
          <span className="text-[11px] font-medium flex items-center gap-1 min-w-0 truncate" style={{ color: 'var(--nm-text)' }}>
            <AudioLines className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nm-accent-bright)' }} />
            <span className="truncate">Visualizador</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <select
              aria-label="Modo do visualizador"
              value={eq.visualizerMode}
              onChange={(e) => setVisualizerMode(e.target.value as VisualizerMode)}
              className="max-w-[92px] px-1.5 py-0.5 rounded border text-[10px] outline-none cursor-pointer truncate"
              style={{
                backgroundColor: 'var(--nm-surface-muted)',
                borderColor: 'var(--nm-border-subtle)',
                color: 'var(--nm-text)',
              }}
            >
              <option value="bars">Barras</option>
              <option value="spectrum">Espectro</option>
              <option value="waveform">Onda</option>
              <option value="circular">Circular</option>
              <option value="neon">Neon</option>
              <option value="particles">Partículas</option>
            </select>
            {featuredVideo && (
              <button
                type="button"
                onClick={() => openVideoModal(featuredVideo)}
                aria-label="Reproduzir vídeo em destaque"
                title="Abrir vídeo em destaque"
                className="px-1.5 py-0.5 rounded border text-[10px] font-medium flex items-center gap-1 hover:opacity-85 cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  borderColor: 'var(--nm-border-subtle)',
                  backgroundColor: 'var(--nm-surface-muted)',
                  color: 'var(--nm-accent-bright)',
                }}
              >
                <Maximize2 className="w-2.5 h-2.5 shrink-0" />
                <span>Vídeo</span>
              </button>
            )}
          </div>
        </div>
        <div className="relative z-10 h-[78px] w-full">
          <VisualizerCanvas
            mode={eq.visualizerMode}
            isPlaying={isPlaying}
            enabled={eq.visualizerEnabled}
            theme={theme}
          />
        </div>
      </section>
      <QuickMetadataEditModal media={editingMedia} onClose={() => setEditingMedia(null)} />
    </div>
  );
};
