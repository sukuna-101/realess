import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import {
  getElectronAPI,
  isNativeAndroidRuntime,
  isNativeIOSRuntime,
} from '../services/nativeBridge';

/**
 * Controlled PWA Service Worker update & offline-ready banner.
 * Never reloads automatically so active audio/video playback is never interrupted.
 */
export const PWAUpdateBanner: React.FC = () => {
  const isWebPwaRuntime =
    !isNativeAndroidRuntime() && !isNativeIOSRuntime() && !getElectronAPI();
  const [dismissedOffline, setDismissedOffline] = useState(false);
  const pollTimerRef = useRef<number | null>(null);

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: isWebPwaRuntime,
    onRegisteredSW(_swUrl, registration) {
      if (!registration || !isWebPwaRuntime) return;
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
      // Gentle periodic background check every 60 minutes without forcing reloads
      pollTimerRef.current = window.setInterval(() => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          void registration.update().catch(() => {});
        }
      }, 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!offlineReady) return;
    const t = window.setTimeout(() => setDismissedOffline(true), 5000);
    return () => window.clearTimeout(t);
  }, [offlineReady]);

  if (!isWebPwaRuntime) return null;

  if (needRefresh) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 md:bottom-20 z-50 sm:max-w-sm rounded-2xl border p-3.5 flex flex-col gap-2.5 nm-animate-in"
        style={{
          backgroundColor: 'var(--nm-surface-elevated)',
          borderColor: 'var(--nm-accent)',
          boxShadow: 'var(--nm-shadow)',
          color: 'var(--nm-text)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nm-accent-bright)' }} />
              Nova versão do NEXUS MEDIA pronta
            </p>
            <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--nm-text-secondary)' }}>
              A atualização não interrompe sua música. Recarregue quando preferir para aplicar melhorias.
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar aviso de atualização"
            onClick={() => setNeedRefresh(false)}
            className="p-1 rounded hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: 'var(--nm-text-secondary)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
          >
            Atualizar agora
          </button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer"
            style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
          >
            Depois
          </button>
        </div>
      </div>
    );
  }

  if (offlineReady && !dismissedOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 md:bottom-20 z-50 sm:max-w-xs rounded-xl border px-3 py-2 flex items-center justify-between gap-2 nm-animate-in"
        style={{
          backgroundColor: 'var(--nm-surface-elevated)',
          borderColor: 'var(--nm-success)',
          boxShadow: 'var(--nm-shadow-sm)',
          color: 'var(--nm-text)',
        }}
      >
        <span className="text-[11px] font-medium flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nm-success)' }} />
          Pronto para uso offline
        </span>
        <button
          type="button"
          aria-label="Fechar confirmação offline"
          onClick={() => {
            setDismissedOffline(true);
            setOfflineReady(false);
          }}
          className="p-0.5 rounded hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--nm-text-secondary)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return null;
};
