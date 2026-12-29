import React, { Suspense, useEffect, useState } from 'react';
import { Pause, Play, WifiOff, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileShell } from './components/MobileShell';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { NexusProvider, useNexus } from './context/NexusContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { translate } from './utils/i18n';
import { SplashScreen } from './components/SplashScreen';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { getElectronAPI } from './services/nativeBridge';
import { applyStudioVarsToDocument, loadSavedStudioConfig } from './utils/nexusStudio';
import { resolveShortcutSection } from './utils/pwaValidation';

const AddContentModal = React.lazy(() => import('./components/AddContentModal').then((m) => ({ default: m.AddContentModal })));
const AnalyticsView = React.lazy(() => import('./components/AnalyticsView').then((m) => ({ default: m.AnalyticsView })));
const AudioLabView = React.lazy(() => import('./components/AudioLabView').then((m) => ({ default: m.AudioLabView })));
const BottomPlayerBar = React.lazy(() =>
  import('./components/BottomPlayerBar').then((m) => ({ default: m.BottomPlayerBar }))
);
const CommandPaletteModal = React.lazy(() =>
  import('./components/CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal }))
);
const ConverterView = React.lazy(() => import('./components/ConverterView').then((m) => ({ default: m.ConverterView })));
const DesktopMiniPlayer = React.lazy(() =>
  import('./components/DesktopMiniPlayer').then((m) => ({ default: m.DesktopMiniPlayer }))
);
const DocumentsView = React.lazy(() => import('./components/DocumentsView').then((m) => ({ default: m.DocumentsView })));
const DownloadCenterView = React.lazy(() =>
  import('./components/DownloadCenterView').then((m) => ({ default: m.DownloadCenterView }))
);
const EqualizerPanel = React.lazy(() => import('./components/EqualizerPanel').then((m) => ({ default: m.EqualizerPanel })));
const ExpandedPlayerModal = React.lazy(() =>
  import('./components/ExpandedPlayerModal').then((m) => ({ default: m.ExpandedPlayerModal }))
);
const FloatingMediaWidgets = React.lazy(() =>
  import('./components/FloatingMediaWidgets').then((m) => ({ default: m.FloatingMediaWidgets }))
);
const GalleryView = React.lazy(() => import('./components/GalleryView').then((m) => ({ default: m.GalleryView })));
const HomeView = React.lazy(() => import('./components/HomeView').then((m) => ({ default: m.HomeView })));
const KeyboardShortcutsModal = React.lazy(() =>
  import('./components/KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal }))
);
const LibraryViews = React.lazy(() => import('./components/LibraryViews').then((m) => ({ default: m.LibraryViews })));
const MediaHubView = React.lazy(() => import('./components/MediaHubView').then((m) => ({ default: m.MediaHubView })));
const MusicScannerModal = React.lazy(() =>
  import('./components/MusicScannerModal').then((m) => ({ default: m.MusicScannerModal }))
);
const NexusStudioModal = React.lazy(() =>
  import('./components/NexusStudioModal').then((m) => ({ default: m.NexusStudioModal }))
);
const NowPlayingPanel = React.lazy(() => import('./components/NowPlayingPanel').then((m) => ({ default: m.NowPlayingPanel })));
const PlayerSkinPickerModal = React.lazy(() =>
  import('./components/PlayerSkinPickerModal').then((m) => ({ default: m.PlayerSkinPickerModal }))
);
const QueueDrawer = React.lazy(() => import('./components/QueueDrawer').then((m) => ({ default: m.QueueDrawer })));
const QuickRingtoneModal = React.lazy(() =>
  import('./components/QuickRingtoneModal').then((m) => ({ default: m.QuickRingtoneModal }))
);
const SettingsView = React.lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const TokenizerView = React.lazy(() => import('./components/TokenizerView').then((m) => ({ default: m.TokenizerView })));
const TransferView = React.lazy(() => import('./components/TransferView').then((m) => ({ default: m.TransferView })));
const VideoAndPreviewModal = React.lazy(() =>
  import('./components/VideoAndPreviewModal').then((m) => ({ default: m.VideoAndPreviewModal }))
);

const DesktopModuleFallback = () => (
  <div
    className="rounded-2xl border p-8 text-center text-xs animate-pulse"
    style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
  >
    Carregando módulo...
  </div>
);

const NexusShell: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    resolvedTheme,
    settings,
    updateSettings,
    toasts,
    dismissToast,
    currentMedia,
    isPlaying,
    library,
    importBatchProgress,
    pauseImportBatch,
    resumeImportBatch,
    cancelImportBatch,
    interruptedImportCheckpoint,
    dismissInterruptedImportCheckpoint,
    openAddContentModal,
  } = useNexus();
  const isOnline = useOnlineStatus();
  const [showRightPanels, setShowRightPanels] = useState(true);
  const [queueOpen, setQueueOpen] = useState(false);
  const [desktopThemeStudioOpen, setDesktopThemeStudioOpen] = useState(false);
  const [desktopScannerOpen, setDesktopScannerOpen] = useState(false);
  const [desktopSkinPickerOpen, setDesktopSkinPickerOpen] = useState(false);
  const [splashBlocking, setSplashBlocking] = useState(false);

  const openDesktopMiniPlayer = () => {
    const electron = getElectronAPI();
    if (electron) {
      void electron.miniPlayer.toggle();
      return;
    }
    if (typeof window !== 'undefined') {
      const popupUrl = `${window.location.origin}/?mode=mini-player`;
      window.open(popupUrl, 'nexus_mini_player', 'width=390,height=176,menubar=no,toolbar=no,location=no,status=no');
    }
  };

  // Apply desktop-exclusive Nexus Studio CSS vars only on desktop viewports
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncStudio = () => {
      if (window.innerWidth >= 768) {
        const saved = loadSavedStudioConfig();
        if (saved?.enabled) applyStudioVarsToDocument(saved);
      } else {
        applyStudioVarsToDocument(null);
      }
    };
    syncStudio();
    window.addEventListener('resize', syncStudio);
    return () => window.removeEventListener('resize', syncStudio);
  }, []);

  const compactIdleRightPanel = currentMedia === null && library.length === 0;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('transfer')) {
      setActiveSection('transferencia');
      return;
    }
    const shortcutSection = resolveShortcutSection(window.location.search);
    if (shortcutSection) {
      setActiveSection(shortcutSection);
    }
  }, [setActiveSection]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseTitle = 'NEXUS MEDIA — Your Media. Your Space. Your Experience.';
    if (isPlaying && currentMedia) {
      document.title = `▶ ${currentMedia.title} — ${currentMedia.artist} · NEXUS MEDIA`;
    } else {
      document.title = baseTitle;
    }

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')
      ?? document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      if (isPlaying && currentMedia) {
        const playingSvg =
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="%23050508"/><circle cx="16" cy="16" r="12.5" stroke="%233B82F6" stroke-width="1.4" fill="none"/><path d="M10 8h3.4l5.2 6.8V8H22v16h-3.4l-5.2-6.8V24H10V8z" fill="%23CBD5E1"/><path d="M13.5 12l8 4-8 4v-8z" fill="%23FF1E42"/><circle cx="26" cy="6" r="4" fill="%234ADE80"/></svg>';
        iconLink.href = `data:image/svg+xml,${playingSvg}`;
      } else {
        iconLink.href = '/icon.svg';
      }
    }
  }, [currentMedia, isPlaying]);

  const renderDesktopMain = () => {
    switch (activeSection) {
      case 'inicio':
        return (
          <HomeView
            onOpenThemeStudio={() => setDesktopThemeStudioOpen(true)}
            onOpenScanner={() => setDesktopScannerOpen(true)}
          />
        );
      case 'galeria':
        return <GalleryView />;
      case 'documentos':
        return <DocumentsView />;
      case 'download-center':
        return <DownloadCenterView />;
      case 'media-hub':
        return <MediaHubView />;
      case 'audio-lab':
        return <AudioLabView />;
      case 'conversor':
        return <ConverterView />;
      case 'transferencia':
        return <TransferView />;
      case 'memorias':
        return <AnalyticsView />;
      case 'tokenizer':
        return <TokenizerView />;
      case 'configuracoes':
        return <SettingsView />;
      default:
        return <LibraryViews section={activeSection} />;
    }
  };

  const desktopWallpaperOn = Boolean(
    settings.customWallpaperUrl && settings.desktopWallpaperEnabled !== false
  );
  const wallpaperOpacity = Math.max(0.08, Math.min(0.95, (settings.wallpaperOpacity ?? 40) / 100));
  const wallpaperBlur = Math.max(0, Math.min(24, settings.wallpaperBlurPx ?? 6));

  return (
    <div className="min-h-screen w-full relative" style={{ backgroundColor: 'var(--nm-bg)', color: 'var(--nm-text)' }}>
      {/* Animated Launch Splash Screen (100% opaque, zero bleed-through) */}
      <SplashScreen
        accentHex={resolvedTheme.cssVars['--nm-accent']}
        accentBrightHex={resolvedTheme.cssVars['--nm-accent-bright']}
        onVisibilityChange={setSplashBlocking}
      />

      {/* Desktop Optional Wallpaper Backdrop */}
      {desktopWallpaperOn && (
        <div className="hidden md:block fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
          <img
            src={settings.customWallpaperUrl}
            alt=""
            className="w-full h-full object-cover scale-105"
            style={{
              opacity: wallpaperOpacity * 0.65,
              filter: wallpaperBlur > 0 ? `blur(${wallpaperBlur}px)` : undefined,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: resolvedTheme.isDark
                ? 'linear-gradient(180deg, rgba(6,7,11,0.72) 0%, rgba(6,7,11,0.82) 55%, rgba(6,7,11,0.92) 100%)'
                : 'linear-gradient(180deg, rgba(248,247,244,0.78) 0%, rgba(248,247,244,0.86) 55%, rgba(248,247,244,0.94) 100%)',
            }}
          />
        </div>
      )}

      {/* Desktop Multi-Panel Shell */}
      <div
        className="hidden md:flex flex-col h-screen overflow-hidden relative z-10"
        style={{ visibility: splashBlocking ? 'hidden' : 'visible' }}
        aria-hidden={splashBlocking || undefined}
      >
        <div className="flex flex-1 min-h-0">
          <Sidebar />

          <div className="flex-1 min-w-0 flex flex-col">
            <TopBar
              showRightPanels={showRightPanels}
              onToggleRightPanels={() => setShowRightPanels((p) => !p)}
              onOpenThemeStudio={() => setDesktopThemeStudioOpen(true)}
              onOpenScanner={() => setDesktopScannerOpen(true)}
              onOpenMiniPlayer={openDesktopMiniPlayer}
            />

            <div className="flex-1 min-h-0 flex overflow-hidden">
              <main
                className={`flex-1 min-w-0 overflow-y-auto ${
                  settings.density === 'compact' ? 'p-3 lg:p-4' : 'p-4 lg:p-6'
                }`}
              >
                <div className="max-w-[1440px] mx-auto w-full">
                  <ErrorBoundary key={activeSection} sectionName={activeSection}>
                    <Suspense fallback={<DesktopModuleFallback />}>{renderDesktopMain()}</Suspense>
                  </ErrorBoundary>
                </div>
              </main>

              {/* Right Docked Panels */}
              {showRightPanels && activeSection === 'inicio' && (
                <aside
                  aria-label="Painéis do reprodutor e equalizador"
                  className={`hidden lg:grid lg:grid-cols-1 items-start content-start gap-3 p-3 pl-0 shrink-0 overflow-y-auto ${
                    compactIdleRightPanel ? 'w-[296px] xl:w-[324px] xl:grid-cols-1' : 'w-[296px] xl:w-[536px] xl:grid-cols-2'
                  }`}
                >
                  <Suspense fallback={<DesktopModuleFallback />}>
                    <NowPlayingPanel
                      onOpenAudioLab={() => setActiveSection('audio-lab')}
                      onOpenQueue={() => setQueueOpen(true)}
                      onOpenSkinPicker={() => setDesktopSkinPickerOpen(true)}
                    />
                  </Suspense>
                  {!compactIdleRightPanel && (
                    <div className="flex flex-col gap-3">
                      <Suspense fallback={null}>
                        <EqualizerPanel compact onExpand={() => setActiveSection('audio-lab')} />
                      </Suspense>
                      <button
                        type="button"
                        onClick={() => setActiveSection('download-center')}
                        className="rounded-xl border p-3 text-left flex items-center justify-between gap-2 transition-colors hover:opacity-90 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--nm-surface)',
                          borderColor: 'var(--nm-border)',
                          boxShadow: 'var(--nm-shadow-sm)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate" style={{ color: 'var(--nm-text)' }}>
                            Download Center
                          </p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--nm-text-secondary)' }}>
                            Receber e classificar arquivos locais
                          </p>
                        </div>
                        <span
                          className="px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0"
                          style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                        >
                          Abrir
                        </span>
                      </button>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </div>
        </div>

        <Suspense fallback={null}>
          <BottomPlayerBar
            onToggleQueue={() => setQueueOpen((p) => !p)}
            onOpenSkinPicker={() => setDesktopSkinPickerOpen(true)}
            onOpenMiniPlayer={openDesktopMiniPlayer}
          />
        </Suspense>
      </div>

      {/* Dedicated Mobile Experience */}
      <div
        style={{ visibility: splashBlocking ? 'hidden' : 'visible' }}
        aria-hidden={splashBlocking || undefined}
      >
        <ErrorBoundary sectionName="Mobile">
          <MobileShell onOpenQueue={() => setQueueOpen(true)} />
        </ErrorBoundary>
      </div>

      {/* Shared Drawers & Lazy Modals */}
      <Suspense fallback={null}>
        <AddContentModal />
        <CommandPaletteModal />
        <KeyboardShortcutsModal />
        {queueOpen && <QueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} />}
        <ExpandedPlayerModal onOpenQueue={() => setQueueOpen(true)} />
        <VideoAndPreviewModal />
        <FloatingMediaWidgets />
        <QuickRingtoneModal />
        {desktopThemeStudioOpen && (
          <NexusStudioModal
            open={desktopThemeStudioOpen}
            onClose={() => setDesktopThemeStudioOpen(false)}
            onOpenMiniPlayerPopup={openDesktopMiniPlayer}
          />
        )}
        {desktopScannerOpen && (
          <MusicScannerModal
            open={desktopScannerOpen}
            accentHex={resolvedTheme.cssVars['--nm-accent-bright']}
            onClose={() => setDesktopScannerOpen(false)}
          />
        )}
        {desktopSkinPickerOpen && (
          <PlayerSkinPickerModal
            open={desktopSkinPickerOpen}
            currentSkin={settings.playerSkin ?? 'vinyl'}
            seekbarStyle={settings.playerSeekbarStyle ?? 'classic'}
            coverUrl={currentMedia?.coverUrl}
            trackTitle={currentMedia?.title}
            trackArtist={currentMedia?.artist}
            accentHex={resolvedTheme.cssVars['--nm-accent'] || '#FF6A00'}
            onSelectSkin={(playerSkin) => updateSettings({ playerSkin })}
            onChangeSeekbarStyle={(playerSeekbarStyle) => updateSettings({ playerSeekbarStyle })}
            onClose={() => setDesktopSkinPickerOpen(false)}
          />
        )}
      </Suspense>

      {/* Live Batch Import Progress Banner (Desktop & Mobile) */}
      {importBatchProgress.active && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 z-50 rounded-xl border p-3.5 flex flex-col gap-2 shadow-xl nm-animate-in"
          style={{
            backgroundColor: 'var(--nm-surface-elevated)',
            borderColor: 'var(--nm-accent-bright)',
            color: 'var(--nm-text)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold truncate">
              {importBatchProgress.status === 'paused' ? 'Importação pausada' : 'Importando em lote'} (
              {importBatchProgress.processed}/{importBatchProgress.total})
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={importBatchProgress.status === 'paused' ? resumeImportBatch : pauseImportBatch}
                className="px-2 py-0.5 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text)' }}
              >
                {importBatchProgress.status === 'paused' ? (
                  <>
                    <Play className="w-3 h-3" />
                    Retomar
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3" />
                    Pausar
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={cancelImportBatch}
                className="px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer"
                style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-accent-bright)' }}
              >
                Cancelar
              </button>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--nm-slider-track)' }}>
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((importBatchProgress.processed / Math.max(1, importBatchProgress.total)) * 100)
                )}%`,
                backgroundColor: 'var(--nm-accent-bright)',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono-tabular" style={{ color: 'var(--nm-text-secondary)' }}>
            <span>Encontrados: {importBatchProgress.found}</span>
            <span>Importados: {importBatchProgress.imported}</span>
            <span>Duplicados: {importBatchProgress.duplicates}</span>
            <span>Ignorados: {importBatchProgress.ignored}</span>
            {importBatchProgress.errors > 0 && (
              <span style={{ color: 'var(--nm-warning)' }}>Erros: {importBatchProgress.errors}</span>
            )}
          </div>
          <p className="text-[11px] font-mono-tabular truncate" style={{ color: 'var(--nm-text-secondary)' }}>
            {importBatchProgress.status === 'paused'
              ? 'Aguardando retomada · Checkpoint local salvo.'
              : importBatchProgress.currentFile || 'Processando metadados locais...'}
          </p>
        </div>
      )}

      {/* Recoverable Checkpoint Notice After Interrupted Session */}
      {!importBatchProgress.active && interruptedImportCheckpoint && (
        <div
          role="status"
          className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 z-40 rounded-xl border p-3.5 flex flex-col gap-2 shadow-xl nm-animate-in"
          style={{
            backgroundColor: 'var(--nm-surface-elevated)',
            borderColor: 'var(--nm-border)',
            color: 'var(--nm-text)',
          }}
        >
          <div className="flex items-start justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold">Importação anterior interrompida</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--nm-text-secondary)' }}>
                {interruptedImportCheckpoint.imported} de {interruptedImportCheckpoint.total} já salvos. Restaram{' '}
                {interruptedImportCheckpoint.pendingCount} arquivo(s) — selecione a pasta novamente para retomar sem duplicar.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dispensar aviso de retomada"
              onClick={dismissInterruptedImportCheckpoint}
              className="p-1 rounded hover:opacity-80 cursor-pointer shrink-0"
              style={{ color: 'var(--nm-text-secondary)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                dismissInterruptedImportCheckpoint();
                openAddContentModal('folders');
              }}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
            >
              Retomar pasta
            </button>
            <button
              type="button"
              onClick={dismissInterruptedImportCheckpoint}
              className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer"
              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
            >
              Dispensar
            </button>
          </div>
        </div>
      )}

      {/* Controlled PWA Service Worker Update & Offline-Ready Prompt */}
      <PWAUpdateBanner />

      {/* Offline Mode Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed top-3 left-3 md:top-auto md:bottom-16 md:left-4 z-50 px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 shadow-lg"
          style={{
            backgroundColor: 'var(--nm-surface-elevated)',
            borderColor: 'var(--nm-border)',
            color: 'var(--nm-text)',
          }}
        >
          <WifiOff className="w-3.5 h-3.5" style={{ color: 'var(--nm-accent-bright)' }} />
          {translate(settings.language, 'offline_notice')}
        </div>
      )}

      {/* Interactive Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-14 left-3 right-3 sm:left-auto sm:right-4 md:top-auto md:bottom-16 z-50 flex flex-col gap-2 sm:max-w-sm pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto pl-3.5 pr-2 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2.5 nm-animate-in"
              style={{
                backgroundColor: 'var(--nm-surface-elevated)',
                borderColor:
                  t.tone === 'error'
                    ? 'var(--nm-error)'
                    : t.tone === 'warning'
                    ? 'var(--nm-warning)'
                    : t.tone === 'success'
                    ? 'var(--nm-success)'
                    : 'var(--nm-border)',
                color: 'var(--nm-text)',
                boxShadow: 'var(--nm-shadow)',
              }}
            >
              <span className="leading-snug">{t.text}</span>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded hover:opacity-75 shrink-0 cursor-pointer"
                style={{ color: 'var(--nm-text-secondary)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  const isMiniPlayerMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'mini-player';

  if (isMiniPlayerMode) {
    return (
      <Suspense fallback={null}>
        <DesktopMiniPlayer />
      </Suspense>
    );
  }

  return (
    <NexusProvider>
      <NexusShell />
    </NexusProvider>
  );
}
