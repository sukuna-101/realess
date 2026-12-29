import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  HardDrive,
  RefreshCw,
  Share,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { formatBytes } from '../utils/classifier';

interface PWAStatusCardProps {
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const PWAStatusCard: React.FC<PWAStatusCardProps> = ({ onNotify }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [swStatus, setSwStatus] = useState<'checking' | 'active' | 'registering' | 'unavailable'>('checking');
  const [storageInfo, setStorageInfo] = useState<{
    usage?: number;
    quota?: number;
    persisted?: boolean;
  }>({});
  const [busyAction, setBusyAction] = useState<'update' | 'cache' | 'persist' | null>(null);

  const inspectPwa = useCallback(async () => {
    if (typeof navigator === 'undefined') return;

    if (!('serviceWorker' in navigator)) {
      setSwStatus('unavailable');
    } else {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.active) setSwStatus('active');
        else if (reg?.installing || reg?.waiting) setSwStatus('registering');
        else setSwStatus('unavailable');
      } catch {
        setSwStatus('unavailable');
      }
    }

    if (navigator.storage?.estimate) {
      try {
        const [est, persisted] = await Promise.all([
          navigator.storage.estimate(),
          navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false),
        ]);
        setStorageInfo({ usage: est.usage, quota: est.quota, persisted });
      } catch {
        // Ignore restricted storage API
      }
    }
  }, []);

  useEffect(() => {
    void inspectPwa();
  }, [inspectPwa]);

  const handleCheckUpdate = async () => {
    if (!('serviceWorker' in navigator)) {
      onNotify?.('Service Worker não disponível neste navegador.', 'warning');
      return;
    }
    setBusyAction('update');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        onNotify?.('Nenhum Service Worker ativo registrado ainda.', 'info');
        return;
      }
      await reg.update();
      if (reg.waiting) {
        onNotify?.('Nova versão encontrada! Use o aviso de atualização para recarregar.', 'success');
      } else {
        onNotify?.('Seu PWA já está na versão mais recente.', 'success');
      }
      await inspectPwa();
    } catch {
      onNotify?.('Não foi possível verificar atualizações (verifique sua conexão).', 'warning');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestPersist = async () => {
    if (!navigator.storage?.persist) {
      onNotify?.('Armazenamento persistente não suportado neste navegador.', 'info');
      return;
    }
    setBusyAction('persist');
    try {
      const granted = await navigator.storage.persist();
      setStorageInfo((prev) => ({ ...prev, persisted: granted }));
      onNotify?.(
        granted
          ? 'Armazenamento persistente concedido pelo navegador.'
          : 'O navegador manteve o gerenciamento automático de espaço.',
        granted ? 'success' : 'info'
      );
    } catch {
      onNotify?.('Não foi possível solicitar armazenamento persistente.', 'warning');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearUiCache = async () => {
    if (typeof caches === 'undefined') {
      onNotify?.('Cache API indisponível neste navegador.', 'info');
      return;
    }
    setBusyAction('cache');
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      onNotify?.(
        `Cache de interface limpo (${keys.length} entrada(s)). Sua biblioteca e playlists foram preservadas.`,
        'success'
      );
      await inspectPwa();
    } catch {
      onNotify?.('Falha ao limpar o cache de interface.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const swLabel =
    swStatus === 'active'
      ? 'Ativo (offline pronto)'
      : swStatus === 'registering'
        ? 'Preparando cache...'
        : swStatus === 'checking'
          ? 'Verificando...'
          : 'Indisponível neste contexto';

  return (
    <section
      className="rounded-xl border p-4 flex flex-col gap-3 text-xs"
      style={{ backgroundColor: 'var(--nm-surface-muted)', borderColor: 'var(--nm-border-subtle)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--nm-text)' }}>
            <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nm-accent-bright)' }} />
            NEXUS MEDIA Web / PWA
          </h3>
          <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--nm-text-secondary)' }}>
            {isInstalled
              ? 'Executando como aplicativo instalado em janela dedicada com suporte offline.'
              : isIOS
                ? 'No Safari (iPhone/iPad), toque em Compartilhar → Adicionar à Tela de Início.'
                : 'Instale como aplicativo pelo navegador para abrir em janela própria e usar offline.'}
          </p>
        </div>

        {isInstallable && !isInstalled && (
          <button
            type="button"
            onClick={() => void install()}
            className="px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            Instalar App
          </button>
        )}

        {isInstalled && (
          <span
            className="px-2.5 py-1 rounded-md border text-[10.5px] font-semibold flex items-center gap-1 shrink-0"
            style={{
              borderColor: 'var(--nm-success)',
              color: 'var(--nm-success)',
              backgroundColor: 'var(--nm-surface)',
            }}
          >
            <CheckCircle2 className="w-3 h-3" />
            Instalado
          </span>
        )}
      </div>

      {isIOS && !isInstalled && (
        <div
          className="rounded-lg border px-2.5 py-2 text-[11px] flex items-start gap-2"
          style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)', color: 'var(--nm-text-secondary)' }}
        >
          <Share className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--nm-accent-bright)' }} />
          <span>No iOS Safari, os recursos seguem as APIs permitidas pelo WebKit (sem acesso irrestrito ao sistema de arquivos ou widgets nativos).</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-lg border p-2.5" style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)' }}>
          <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--nm-text-muted)' }}>
            Conexão
          </p>
          <p className="font-semibold mt-0.5" style={{ color: isOnline ? 'var(--nm-success)' : 'var(--nm-warning)' }}>
            {isOnline ? 'Online' : 'Offline (cache local)'}
          </p>
        </div>

        <div className="rounded-lg border p-2.5" style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)' }}>
          <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--nm-text-muted)' }}>
            Service Worker
          </p>
          <p className="font-semibold mt-0.5 truncate" style={{ color: 'var(--nm-text)' }}>
            {swLabel}
          </p>
        </div>

        <div className="rounded-lg border p-2.5" style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)' }}>
          <p className="text-[10px] uppercase tracking-wide flex items-center gap-1" style={{ color: 'var(--nm-text-muted)' }}>
            <HardDrive className="w-3 h-3" />
            Armazenamento Web
          </p>
          <p className="font-semibold mt-0.5 tabular-nums truncate" style={{ color: 'var(--nm-text)' }}>
            {storageInfo.usage !== undefined && storageInfo.quota !== undefined
              ? `${formatBytes(storageInfo.usage)} / ${formatBytes(storageInfo.quota)}`
              : 'Não informado'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void handleCheckUpdate()}
          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)', color: 'var(--nm-text)' }}
        >
          <RefreshCw className={`w-3 h-3 ${busyAction === 'update' ? 'animate-spin' : ''}`} />
          Verificar atualização
        </button>

        {!storageInfo.persisted && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleRequestPersist()}
            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)', color: 'var(--nm-text)' }}
          >
            <ShieldCheck className="w-3 h-3" style={{ color: 'var(--nm-accent-bright)' }} />
            Proteger armazenamento
          </button>
        )}

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void handleClearUiCache()}
          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)', color: 'var(--nm-text-secondary)' }}
        >
          <Trash2 className="w-3 h-3" />
          Limpar cache da interface
        </button>
      </div>

      <p className="text-[10.5px] leading-relaxed" style={{ color: 'var(--nm-text-muted)' }}>
        <strong>Recursos Web vs App Nativo:</strong> reprodução, equalizador Web Audio, letras LRC, temas, vídeos/galeria compatíveis, Multi-Queue e IndexedDB funcionam direto no navegador. Varredura automática em segundo plano, widgets da tela inicial e janela sempre-no-topo do sistema dependem dos apps Android/iOS/Windows/Linux.
      </p>
    </section>
  );
};
