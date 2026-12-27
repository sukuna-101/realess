import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { APP_VERSION } from '../utils/appVersion';
import { checkForNexusUpdates, UpdateCheckResult } from '../utils/updateChecker';

interface UpdateCheckCardProps {
  compact?: boolean;
}

/**
 * Real version & GitHub Releases update checker (Master 2.0 §5.3).
 * Never auto-downloads or auto-installs without explicit user action.
 */
export const UpdateCheckCard: React.FC<UpdateCheckCardProps> = ({ compact = false }) => {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const res = await checkForNexusUpdates(APP_VERSION);
      setResult(res);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className={`rounded-xl border flex flex-col gap-2.5 text-xs ${compact ? 'p-3.5' : 'p-4'}`}
      style={{
        backgroundColor: 'var(--nm-surface-muted)',
        borderColor: 'var(--nm-border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold" style={{ color: 'var(--nm-text)' }}>
            Verificação de Atualizações
          </p>
          <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
            Versão instalada: <span className="font-mono-tabular">v{APP_VERSION}</span> · Nunca instala sem sua confirmação.
          </p>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={() => void handleCheck()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Verificando...' : 'Buscar atualização'}
        </button>
      </div>

      {result?.status === 'up-to-date' && (
        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--nm-success)' }}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Você já está na versão mais recente (v{result.currentVersion}).</span>
        </div>
      )}

      {result?.status === 'update-available' && (
        <div className="flex flex-col gap-1.5 text-[11px]">
          <p className="font-semibold" style={{ color: 'var(--nm-accent-bright)' }}>
            Nova versão disponível: v{result.latestVersion} ({result.releaseName})
          </p>
          {result.releaseUrl && (
            <a
              href={result.releaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline w-fit"
              style={{ color: 'var(--nm-text)' }}
            >
              Abrir página de download oficial
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {result?.status === 'error' && (
        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--nm-warning)' }}>
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{result.errorMessage}</span>
        </div>
      )}
    </div>
  );
};
