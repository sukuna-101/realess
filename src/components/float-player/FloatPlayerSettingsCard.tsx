import React, { useEffect, useState } from 'react';
import { AppWindow, RotateCcw, ShieldAlert } from 'lucide-react';
import {
  ElectronDesktopSettings,
  FloatPlayerMode,
  FloatPlayerTheme,
  getElectronAPI,
} from '../../services/nativeBridge';
import {
  DEFAULT_FLOAT_SETTINGS,
  FLOAT_AUTO_OPEN_OPTIONS,
  FLOAT_MODE_DIMENSIONS,
  FLOAT_THEME_PALETTES,
} from './types';

export const FloatPlayerSettingsCard: React.FC<{ onNotify?: (msg: string, tone?: 'info' | 'success') => void }> = ({
  onNotify,
}) => {
  const electron = getElectronAPI();
  const [cfg, setCfg] = useState<ElectronDesktopSettings>(DEFAULT_FLOAT_SETTINGS);
  const [shortcutDraft, setShortcutDraft] = useState(DEFAULT_FLOAT_SETTINGS.shortcut);

  useEffect(() => {
    if (!electron) return;
    void electron.miniPlayer.getSettings().then((loaded) => {
      const merged = { ...DEFAULT_FLOAT_SETTINGS, ...loaded };
      setCfg(merged);
      setShortcutDraft(merged.shortcut || DEFAULT_FLOAT_SETTINGS.shortcut);
    });
    return electron.onMiniSettingsChanged((updated) => {
      const merged = { ...DEFAULT_FLOAT_SETTINGS, ...updated };
      setCfg(merged);
      setShortcutDraft(merged.shortcut || DEFAULT_FLOAT_SETTINGS.shortcut);
    });
  }, [electron]);

  const apply = async (partial: Partial<ElectronDesktopSettings>) => {
    setCfg((prev) => ({ ...prev, ...partial }));
    if (!electron) return;
    const updated = await electron.miniPlayer.updateSettings(partial);
    setCfg({ ...DEFAULT_FLOAT_SETTINGS, ...updated });
  };

  return (
    <section
      className="rounded-2xl p-4 flex flex-col gap-4 border"
      style={{
        backgroundColor: 'var(--nm-surface-elevated)',
        borderColor: 'rgba(139, 92, 246, 0.28)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.22), rgba(109,40,217,0.32))', color: '#A78BFA' }}
          >
            <AppWindow className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--nm-text)' }}>
              NEXUS FLOAT PLAYER (Desktop)
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
              Janela flutuante independente para Windows e Linux sincronizada ao player principal.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (electron) {
              void electron.miniPlayer.toggle();
            } else {
              window.open('/?mode=mini-player', 'nexus-float-player', 'width=420,height=290');
            }
          }}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
          style={{ background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#FFFFFF' }}
        >
          Abrir / Alternar
        </button>
      </div>

      {!electron && (
        <div className="rounded-xl p-2.5 text-[11px] border border-white/10 bg-white/5" style={{ color: 'var(--nm-text-secondary)' }}>
          Modo navegador ativo: recursos de janela nativa (sempre no topo, atalho global, minimizar automático) são ativados no app Desktop (Windows `.exe` / Linux `.AppImage` / `.deb`).
        </div>
      )}

      {cfg.isWayland && (
        <div className="rounded-xl p-2.5 text-[11px] border border-amber-500/30 bg-amber-500/10 flex items-start gap-2 text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Sessão <b>Linux Wayland</b> detectada: posicionamento absoluto e “sempre no topo” podem ser limitados pelo compositor. Use o atalho global ou o modo XWayland se precisar de fixação total.
          </span>
        </div>
      )}

      {/* SMART MODE */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold" style={{ color: 'var(--nm-text)' }}>
          Modo Inteligente (Abertura automática sem roubar foco)
        </span>
        <div className="grid grid-cols-2 gap-2">
          {FLOAT_AUTO_OPEN_OPTIONS.map((opt) => {
            const active = (cfg.autoOpenMode ?? 'off') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void apply({ autoOpenMode: opt.id, autoOpenMiniOnPlay: opt.id === 'always' })}
                className="p-2.5 rounded-xl border text-left cursor-pointer transition-colors"
                style={{
                  borderColor: active ? '#8B5CF6' : 'var(--nm-border)',
                  backgroundColor: active ? 'rgba(139,92,246,0.16)' : 'transparent',
                }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--nm-text)' }}>
                  {opt.label}
                </p>
                <p className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--nm-text-secondary)' }}>
                  {opt.hint}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode & Theme */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold" style={{ color: 'var(--nm-text)' }}>
            Modo padrão da janela
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['compact', 'expanded', 'immersive'] as FloatPlayerMode[]).map((m) => {
              const active = (cfg.floatMode ?? 'expanded') === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    void apply({ floatMode: m });
                    void electron?.miniPlayer.setMode?.(m);
                  }}
                  className="min-h-[34px] rounded-xl text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? '#8B5CF6' : 'rgba(255,255,255,0.06)',
                    color: active ? '#FFFFFF' : 'var(--nm-text-secondary)',
                  }}
                >
                  {FLOAT_MODE_DIMENSIONS[m].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold" style={{ color: 'var(--nm-text)' }}>
            Tema Dark Romance
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(FLOAT_THEME_PALETTES) as FloatPlayerTheme[]).map((t) => {
              const active = (cfg.floatTheme ?? 'dark-romance') === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => void apply({ floatTheme: t })}
                  className="min-h-[32px] px-2 rounded-xl text-[11px] font-semibold cursor-pointer border"
                  style={{
                    borderColor: active ? FLOAT_THEME_PALETTES[t].accent : 'var(--nm-border)',
                    backgroundColor: active ? `rgba(${FLOAT_THEME_PALETTES[t].glowRgb}, 0.18)` : 'transparent',
                    color: 'var(--nm-text)',
                  }}
                >
                  {FLOAT_THEME_PALETTES[t].label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Opacity & Glow */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <label className="flex flex-col gap-1">
          <div className="flex justify-between">
            <span>Opacidade</span>
            <span className="font-mono-tabular">{Math.round((cfg.opacity ?? 0.94) * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1}
            step={0.05}
            value={cfg.opacity ?? 0.94}
            onChange={(e) => void apply({ opacity: Number(e.target.value) })}
            className="nm-range w-full"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between">
            <span>Intensidade do brilho</span>
            <span className="font-mono-tabular">{cfg.floatGlowIntensity ?? 65}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={cfg.floatGlowIntensity ?? 65}
            onChange={(e) => void apply({ floatGlowIntensity: Number(e.target.value) })}
            className="nm-range w-full"
          />
        </label>
      </div>

      {/* Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {(
          [
            { key: 'alwaysOnTop' as const, label: 'Fixar sempre no topo' },
            { key: 'floatShowVolume' as const, label: 'Exibir controle de volume' },
            { key: 'floatShowFavorite' as const, label: 'Exibir botão de curtir' },
            { key: 'floatShowAlbum' as const, label: 'Exibir nome do álbum' },
            { key: 'floatShowVisualizer' as const, label: 'Aviso de visualizador (modo imersivo)' },
          ]
        ).map((item) => {
          const val = item.key === 'alwaysOnTop' ? Boolean(cfg.alwaysOnTop) : Boolean(cfg[item.key] ?? (item.key !== 'floatShowVisualizer'));
          return (
            <label key={item.key} className="flex items-center justify-between gap-2 cursor-pointer py-1">
              <span style={{ color: 'var(--nm-text-secondary)' }}>{item.label}</span>
              <input
                type="checkbox"
                checked={val}
                onChange={(e) => void apply({ [item.key]: e.target.checked })}
              />
            </label>
          );
        })}
      </div>

      {/* Shortcut & Reset position */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
        <div className="flex items-center gap-2 text-xs">
          <span style={{ color: 'var(--nm-text-secondary)' }}>Atalho global:</span>
          <input
            type="text"
            value={shortcutDraft}
            onChange={(e) => setShortcutDraft(e.target.value)}
            className="px-2 py-1 rounded-lg bg-black/30 border border-white/15 text-xs font-mono-tabular w-44"
          />
          <button
            type="button"
            onClick={() => {
              void apply({ shortcut: shortcutDraft.trim() || DEFAULT_FLOAT_SETTINGS.shortcut });
              onNotify?.('Atalho global do Float Player atualizado.', 'success');
            }}
            className="px-2.5 py-1 rounded-lg border border-white/15 text-xs cursor-pointer hover:bg-white/10"
          >
            Salvar
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (electron?.miniPlayer.resetPosition) {
              void electron.miniPlayer.resetPosition().then(() => {
                onNotify?.('Posição padrão do Float Player restaurada.', 'success');
              });
            }
          }}
          className="px-3 py-1.5 rounded-xl border border-white/15 text-xs flex items-center gap-1.5 cursor-pointer hover:bg-white/10"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar posição
        </button>
      </div>
    </section>
  );
};
