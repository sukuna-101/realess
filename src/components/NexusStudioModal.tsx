import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ElectronDesktopSettings, getElectronAPI } from '../services/nativeBridge';
import {
  applyGlassPreset,
  applyStudioVarsToDocument,
  DEFAULT_DESKTOP_STUDIO_CONFIG,
  deleteStudioProfile,
  DesktopStudioConfig,
  DesktopStudioProfile,
  duplicateStudioProfile,
  hexToRgb,
  loadSavedStudioConfig,
  loadStudioProfiles,
  normalizeStudioHex,
  parseStudioProfilesJson,
  renameStudioProfile,
  rgbToHex,
  saveStudioConfig,
  saveStudioProfiles,
  serializeStudioProfiles,
  STUDIO_PRESETS,
  StudioColorsConfig,
  StudioGlassMode,
  StudioOpacityConfig,
  upsertStudioProfile,
} from '../utils/nexusStudio';

type StudioTab = 'presets' | 'opacity' | 'colors' | 'components' | 'miniplayer';

interface NexusStudioModalProps {
  open: boolean;
  onClose: () => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onOpenMiniPlayerPopup?: () => void;
}

const OPACITY_ITEMS: Array<{ key: keyof StudioOpacityConfig; label: string }> = [
  { key: 'mainBg', label: 'Fundo principal' },
  { key: 'sidebar', label: 'Barra lateral' },
  { key: 'topbar', label: 'Barra superior' },
  { key: 'panels', label: 'Painéis laterais' },
  { key: 'cards', label: 'Cards e itens' },
  { key: 'modals', label: 'Janelas e modais' },
  { key: 'expandedPlayer', label: 'Player expandido' },
  { key: 'miniPlayer', label: 'Mini player' },
  { key: 'menus', label: 'Menus' },
  { key: 'popups', label: 'Pop-ups' },
  { key: 'floating', label: 'Elementos flutuantes' },
];

const COLOR_ITEMS: Array<{ key: keyof StudioColorsConfig; label: string }> = [
  { key: 'bg', label: 'Fundo base' },
  { key: 'surface', label: 'Superfície / Painel' },
  { key: 'surfaceElevated', label: 'Superfície elevada' },
  { key: 'primary', label: 'Cor primária' },
  { key: 'secondary', label: 'Cor secundária' },
  { key: 'accent', label: 'Destaque / Acento' },
  { key: 'buttonBg', label: 'Fundo de botões' },
  { key: 'buttonText', label: 'Texto de botões' },
  { key: 'text', label: 'Texto principal' },
  { key: 'textSecondary', label: 'Texto secundário' },
  { key: 'icon', label: 'Ícones' },
  { key: 'border', label: 'Bordas' },
  { key: 'glow', label: 'Brilho / Glow' },
  { key: 'playbackIndicator', label: 'Indicador de reprodução' },
  { key: 'progressBar', label: 'Barra de progresso' },
];

/**
 * NEXUS STUDIO — DESKTOP CUSTOMIZATION (Exclusively Desktop)
 * Never rendered inside MobileShell. Applies live CSS variables without page reload.
 */
export const NexusStudioModal: React.FC<NexusStudioModalProps> = ({
  open,
  onClose,
  onNotify,
  onOpenMiniPlayerPopup,
}) => {
  const [tab, setTab] = useState<StudioTab>('presets');
  const [config, setConfig] = useState<DesktopStudioConfig>(
    () => loadSavedStudioConfig() ?? DEFAULT_DESKTOP_STUDIO_CONFIG
  );
  const [profiles, setProfiles] = useState<DesktopStudioProfile[]>(() => loadStudioProfiles());
  const [newProfileName, setNewProfileName] = useState('');
  const [selectedColorKey, setSelectedColorKey] = useState<keyof StudioColorsConfig>('accent');
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const electron = getElectronAPI();
  const [desktopCfg, setDesktopCfg] = useState<ElectronDesktopSettings>({
    alwaysOnTop: true,
    borderless: false,
    opacity: 0.96,
    keepAliveOnClose: true,
    startMinimized: false,
    autoOpenMiniOnPlay: false,
    shortcut: 'CommandOrControl+Shift+M',
  });

  useEffect(() => {
    if (!open || !electron) return;
    void electron.miniPlayer.getSettings().then((s) => setDesktopCfg(s));
  }, [open, electron]);

  const applyAndPersist = (next: DesktopStudioConfig) => {
    setConfig(next);
    saveStudioConfig(next);
    applyStudioVarsToDocument(next);
  };

  const selectedColorHex = useMemo(() => {
    const raw = config.colors[selectedColorKey];
    return typeof raw === 'string' ? normalizeStudioHex(raw, '#FF2E4C') : '#FF2E4C';
  }, [config.colors, selectedColorKey]);

  const rgb = useMemo(() => hexToRgb(selectedColorHex), [selectedColorHex]);

  if (!open) return null;

  const updateColor = (key: keyof StudioColorsConfig, val: string) => {
    applyAndPersist({
      ...config,
      enabled: true,
      activePresetId: 'custom-studio',
      colors: { ...config.colors, [key]: val },
    });
  };

  const updateOpacity = (key: keyof StudioOpacityConfig, val: number) => {
    applyAndPersist({
      ...config,
      enabled: true,
      opacity: { ...config.opacity, [key]: val },
    });
  };

  const handleSaveProfile = () => {
    const name = newProfileName.trim() || `Perfil ${profiles.length + 1}`;
    const next = upsertStudioProfile(profiles, name, config);
    setProfiles(next);
    saveStudioProfiles(next);
    setNewProfileName('');
    onNotify?.(`Perfil "${name}" salvo no Nexus Studio.`, 'success');
  };

  const handleExportJson = () => {
    const payload = serializeStudioProfiles(profiles, config);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-studio-perfis-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Perfis do Nexus Studio exportados em JSON.', 'success');
  };

  const handleImportJson = async (file: File) => {
    const parsed = parseStudioProfilesJson(await file.text());
    if (!parsed.valid) {
      onNotify?.(parsed.reason || 'JSON inválido.', 'error');
      return;
    }
    const merged = [...parsed.profiles, ...profiles];
    setProfiles(merged);
    saveStudioProfiles(merged);
    if (parsed.current) applyAndPersist(parsed.current);
    onNotify?.(`Importação concluída (${parsed.profiles.length} perfil(is)).`, 'success');
  };

  const handleRestoreDefaults = () => {
    saveStudioConfig(null);
    applyStudioVarsToDocument(null);
    setConfig(DEFAULT_DESKTOP_STUDIO_CONFIG);
    onNotify?.('Estilo padrão restaurado no desktop.', 'info');
  };

  const updateElectronCfg = async (partial: Partial<ElectronDesktopSettings>) => {
    const next = { ...desktopCfg, ...partial };
    setDesktopCfg(next);
    if (electron) {
      const updated = await electron.miniPlayer.updateSettings(partial);
      setDesktopCfg(updated);
    }
  };

  return (
    <div
      className="hidden md:flex fixed inset-0 z-[80] items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-label="NEXUS STUDIO — Desktop Customization"
      style={{ backgroundColor: 'rgba(4, 3, 8, 0.72)', backdropFilter: 'blur(8px)' }}
    >
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportJson(f);
          e.target.value = '';
        }}
      />

      <div
        className="w-full max-w-[1080px] h-[min(760px,88vh)] rounded-2xl border overflow-hidden flex flex-col shadow-2xl nm-animate-in"
        style={{
          backgroundColor: 'var(--nm-surface-elevated)',
          borderColor: 'var(--nm-border)',
          color: 'var(--nm-text)',
        }}
      >
        {/* Header */}
        <header
          className="px-5 py-3.5 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--nm-accent-soft)', color: 'var(--nm-accent-bright)' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-wide truncate">
                NEXUS STUDIO — DESKTOP CUSTOMIZATION
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--nm-text-secondary)' }}>
                Exclusivo para computador · Alterações aplicadas ao vivo sem recarregar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar padrão
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Nexus Studio"
              className="p-2 rounded-lg border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-text)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 min-h-0 flex">
          {/* Left Nav */}
          <nav
            className="w-52 shrink-0 border-r p-3 flex flex-col gap-1"
            style={{ borderColor: 'var(--nm-border-subtle)', backgroundColor: 'var(--nm-surface-muted)' }}
          >
            {(
              [
                { id: 'presets', label: 'Presets & Perfis', icon: Sparkles },
                { id: 'opacity', label: 'Opacidade & Vidro', icon: Sliders },
                { id: 'colors', label: 'Cores & Gradientes', icon: Palette },
                { id: 'components', label: 'Componentes & Fonte', icon: Sliders },
                { id: 'miniplayer', label: 'Mini Player Desktop', icon: Monitor },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--nm-accent-soft)' : 'transparent',
                    color: active ? 'var(--nm-accent-bright)' : 'var(--nm-text-secondary)',
                    border: active ? '1px solid var(--nm-border)' : '1px solid transparent',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Live Mini Preview inside Sidebar */}
            <div className="mt-auto pt-3 border-t" style={{ borderColor: 'var(--nm-border-subtle)' }}>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--nm-text-muted)' }}>
                Prévia ao vivo
              </p>
              <div
                className="rounded-xl p-2.5 border flex flex-col gap-2"
                style={{
                  backgroundColor: config.colors.bg,
                  borderColor: config.colors.border,
                  borderRadius: `${Math.min(18, config.components.borderRadiusPx)}px`,
                }}
              >
                <div
                  className="h-5 rounded px-2 flex items-center justify-between text-[9px] font-semibold"
                  style={{ backgroundColor: config.colors.surface, color: config.colors.text }}
                >
                  <span>NEXUS</span>
                  <span style={{ color: config.colors.accent }}>●</span>
                </div>
                <div className="flex gap-1.5">
                  <div className="w-8 h-10 rounded" style={{ backgroundColor: config.colors.surfaceElevated }} />
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="h-2 rounded w-3/4" style={{ backgroundColor: config.colors.text }} />
                    <div className="h-1.5 rounded w-1/2" style={{ backgroundColor: config.colors.textSecondary }} />
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
                      <div className="h-full w-2/3" style={{ backgroundColor: config.colors.progressBar }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </nav>

          {/* Right Workspace */}
          <div className="flex-1 min-w-0 overflow-y-auto p-5 flex flex-col gap-5">
            {tab === 'presets' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">10 Temas Prontos Desktop</h3>
                    <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                      Escolha uma base e personalize opacidade, vidro, cores e bordas em seguida.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      style={{ borderColor: 'var(--nm-border-subtle)' }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Importar JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      style={{ borderColor: 'var(--nm-border-subtle)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar JSON
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                  {STUDIO_PRESETS.map((preset) => {
                    const active = config.activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          applyAndPersist(JSON.parse(JSON.stringify(preset.config)));
                          onNotify?.(`Tema "${preset.label}" aplicado ao desktop.`, 'info');
                        }}
                        className="rounded-xl border p-3 text-left flex flex-col gap-2 cursor-pointer hover:opacity-95 transition-transform active:scale-[0.99]"
                        style={{
                          backgroundColor: preset.config.colors.surface,
                          borderColor: active ? preset.config.colors.accent : preset.config.colors.border,
                          boxShadow: active ? `0 0 18px ${preset.config.colors.glow}44` : undefined,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold" style={{ color: preset.config.colors.text }}>
                            {preset.label}
                          </span>
                          <div className="flex gap-1">
                            {[preset.config.colors.bg, preset.config.colors.primary, preset.config.colors.accent].map((c, idx) => (
                              <span
                                key={idx}
                                className="w-3 h-3 rounded-full border border-white/20"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-[11px] leading-snug" style={{ color: preset.config.colors.textSecondary }}>
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Profiles Manager */}
                <div className="pt-4 border-t flex flex-col gap-3" style={{ borderColor: 'var(--nm-border-subtle)' }}>
                  <h4 className="text-xs font-semibold">Seus Perfis Salvos ({profiles.length})</h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Nome do novo perfil (ex.: Noite OLED)"
                      className="flex-1 px-3 py-2 rounded-lg border text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--nm-surface)',
                        borderColor: 'var(--nm-border-subtle)',
                        color: 'var(--nm-text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleSaveProfile}
                      className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Salvar perfil
                    </button>
                  </div>

                  {profiles.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                      {profiles.map((prof) => (
                        <div
                          key={prof.id}
                          className="rounded-xl border p-2.5 flex items-center justify-between gap-2 text-xs"
                          style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                        >
                          {editingProfileId === prof.id ? (
                            <input
                              type="text"
                              value={renameDraft}
                              autoFocus
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => {
                                const next = renameStudioProfile(profiles, prof.id, renameDraft);
                                setProfiles(next);
                                saveStudioProfiles(next);
                                setEditingProfileId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const next = renameStudioProfile(profiles, prof.id, renameDraft);
                                  setProfiles(next);
                                  saveStudioProfiles(next);
                                  setEditingProfileId(null);
                                }
                              }}
                              className="flex-1 px-2 py-1 rounded border text-xs outline-none"
                              style={{ backgroundColor: 'var(--nm-surface-muted)', borderColor: 'var(--nm-border)' }}
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                applyAndPersist(prof.config);
                                onNotify?.(`Perfil "${prof.name}" aplicado.`, 'info');
                              }}
                              className="flex-1 text-left font-semibold truncate cursor-pointer hover:underline"
                            >
                              {prof.name}
                            </button>
                          )}

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title="Renomear"
                              onClick={() => {
                                setEditingProfileId(prof.id);
                                setRenameDraft(prof.name);
                              }}
                              className="px-2 py-1 rounded border text-[10px] cursor-pointer"
                              style={{ borderColor: 'var(--nm-border-subtle)' }}
                            >
                              Renomear
                            </button>
                            <button
                              type="button"
                              title="Duplicar"
                              onClick={() => {
                                const next = duplicateStudioProfile(profiles, prof.id);
                                setProfiles(next);
                                saveStudioProfiles(next);
                              }}
                              className="p-1.5 rounded border cursor-pointer"
                              style={{ borderColor: 'var(--nm-border-subtle)' }}
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Excluir"
                              onClick={() => {
                                const next = deleteStudioProfile(profiles, prof.id);
                                setProfiles(next);
                                saveStudioProfiles(next);
                              }}
                              className="p-1.5 rounded border cursor-pointer"
                              style={{ borderColor: 'var(--nm-border-subtle)', color: 'var(--nm-error)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === 'opacity' && (
              <>
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold">Estilo de Transparência & Vidro</h3>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'solid', label: 'Sólido' },
                        { id: 'translucent', label: 'Translúcido' },
                        { id: 'frosted', label: 'Fosco' },
                        { id: 'glass', label: 'Glass' },
                      ] as Array<{ id: StudioGlassMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => applyAndPersist(applyGlassPreset(m.id, config))}
                        className="py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: config.glassMode === m.id ? 'var(--nm-accent)' : 'var(--nm-surface)',
                          color: config.glassMode === m.id ? 'var(--nm-accent-btn-text)' : 'var(--nm-text)',
                          borderColor: config.glassMode === m.id ? 'var(--nm-accent)' : 'var(--nm-border-subtle)',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {OPACITY_ITEMS.map((item) => (
                    <label key={item.key} className="flex flex-col gap-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span>{item.label}</span>
                        <span className="font-mono-tabular font-semibold" style={{ color: 'var(--nm-accent-bright)' }}>
                          {config.opacity[item.key]}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={100}
                        value={config.opacity[item.key]}
                        onChange={(e) => updateOpacity(item.key, Number(e.target.value))}
                        className="nm-range w-full"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}

            {tab === 'colors' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 flex flex-col gap-1.5 max-h-[460px] overflow-y-auto pr-1">
                  {COLOR_ITEMS.map((item) => {
                    const raw = String(config.colors[item.key] ?? '#FF2E4C');
                    const active = selectedColorKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setSelectedColorKey(item.key)}
                        className="px-3 py-2 rounded-xl border flex items-center justify-between text-xs cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--nm-accent-soft)' : 'var(--nm-surface)',
                          borderColor: active ? 'var(--nm-accent-bright)' : 'var(--nm-border-subtle)',
                        }}
                      >
                        <span className="font-medium">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                            {raw.toUpperCase()}
                          </span>
                          <span className="w-5 h-5 rounded-md border border-white/25" style={{ backgroundColor: raw }} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="lg:col-span-6 rounded-2xl border p-4 flex flex-col gap-4"
                  style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold">
                      {COLOR_ITEMS.find((c) => c.key === selectedColorKey)?.label}
                    </h4>
                    <input
                      type="color"
                      value={selectedColorHex}
                      onChange={(e) => updateColor(selectedColorKey, e.target.value.toUpperCase())}
                      className="w-10 h-8 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>

                  <label className="flex flex-col gap-1 text-xs">
                    <span style={{ color: 'var(--nm-text-secondary)' }}>Código Hexadecimal</span>
                    <input
                      type="text"
                      value={selectedColorHex}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (/^#[0-9a-fA-F]{6}$/.test(val)) updateColor(selectedColorKey, val.toUpperCase());
                        else updateColor(selectedColorKey, val);
                      }}
                      className="px-3 py-2 rounded-lg border font-mono-tabular text-xs outline-none"
                      style={{ backgroundColor: 'var(--nm-surface-muted)', borderColor: 'var(--nm-border-subtle)' }}
                    />
                  </label>

                  <div className="flex flex-col gap-2.5 text-xs">
                    <label className="flex items-center gap-3">
                      <span className="w-6 font-bold text-rose-400">R</span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={rgb.r}
                        onChange={(e) => updateColor(selectedColorKey, rgbToHex(Number(e.target.value), rgb.g, rgb.b))}
                        className="nm-range flex-1"
                      />
                      <span className="w-8 font-mono-tabular text-right">{rgb.r}</span>
                    </label>
                    <label className="flex items-center gap-3">
                      <span className="w-6 font-bold text-emerald-400">G</span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={rgb.g}
                        onChange={(e) => updateColor(selectedColorKey, rgbToHex(rgb.r, Number(e.target.value), rgb.b))}
                        className="nm-range flex-1"
                      />
                      <span className="w-8 font-mono-tabular text-right">{rgb.g}</span>
                    </label>
                    <label className="flex items-center gap-3">
                      <span className="w-6 font-bold text-sky-400">B</span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={rgb.b}
                        onChange={(e) => updateColor(selectedColorKey, rgbToHex(rgb.r, rgb.g, Number(e.target.value)))}
                        className="nm-range flex-1"
                      />
                      <span className="w-8 font-mono-tabular text-right">{rgb.b}</span>
                    </label>
                  </div>

                  <div className="pt-3 border-t flex flex-col gap-3 text-xs" style={{ borderColor: 'var(--nm-border-subtle)' }}>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Gradiente de ambiente no fundo</span>
                      <input
                        type="checkbox"
                        checked={config.colors.useGradients}
                        onChange={(e) =>
                          applyAndPersist({
                            ...config,
                            colors: { ...config.colors, useGradients: e.target.checked },
                          })
                        }
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between">
                        <span>Ângulo do gradiente</span>
                        <span className="font-mono-tabular">{config.colors.gradientAngle}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={config.colors.gradientAngle}
                        onChange={(e) =>
                          applyAndPersist({
                            ...config,
                            colors: { ...config.colors, gradientAngle: Number(e.target.value) },
                          })
                        }
                        className="nm-range w-full"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {tab === 'components' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                {[
                  { key: 'borderRadiusPx', label: 'Arredondamento de cantos', min: 0, max: 24, unit: 'px' },
                  { key: 'borderWidthPx', label: 'Espessura das bordas', min: 0, max: 3, unit: 'px' },
                  { key: 'shadowIntensity', label: 'Intensidade das sombras', min: 0, max: 100, unit: '%' },
                  { key: 'glowIntensity', label: 'Intensidade do brilho (glow)', min: 0, max: 100, unit: '%' },
                  { key: 'blurPx', label: 'Desfoque de fundo (blur)', min: 0, max: 32, unit: 'px' },
                  { key: 'transitionSpeedMs', label: 'Velocidade de transições', min: 60, max: 420, unit: 'ms' },
                  { key: 'fontScale', label: 'Escala de texto', min: 0.88, max: 1.18, step: 0.02, unit: 'x' },
                  { key: 'iconScale', label: 'Escala de ícones', min: 0.85, max: 1.25, step: 0.05, unit: 'x' },
                ].map((sl) => {
                  const val = config.components[sl.key as keyof typeof config.components] as number;
                  return (
                    <label key={sl.key} className="flex flex-col gap-1.5">
                      <div className="flex justify-between">
                        <span>{sl.label}</span>
                        <span className="font-mono-tabular font-semibold" style={{ color: 'var(--nm-accent-bright)' }}>
                          {sl.step ? val.toFixed(2) : val}
                          {sl.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={sl.min}
                        max={sl.max}
                        step={sl.step ?? 1}
                        value={val}
                        onChange={(e) =>
                          applyAndPersist({
                            ...config,
                            components: { ...config.components, [sl.key]: Number(e.target.value) },
                          })
                        }
                        className="nm-range w-full"
                      />
                    </label>
                  );
                })}

                <label className="flex flex-col gap-1.5">
                  <span>Tipografia do desktop</span>
                  <select
                    value={config.components.fontProfile}
                    onChange={(e) =>
                      applyAndPersist({
                        ...config,
                        components: {
                          ...config.components,
                          fontProfile: e.target.value as 'modern' | 'editorial' | 'technical',
                        },
                      })
                    }
                    className="px-3 py-2 rounded-lg border outline-none"
                    style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                  >
                    <option value="modern">Moderna (Plus Jakarta Sans)</option>
                    <option value="editorial">Editorial (Cormorant Garamond)</option>
                    <option value="technical">Técnica (JetBrains Mono)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between pt-5 cursor-pointer">
                  <span>Animações suaves de interface</span>
                  <input
                    type="checkbox"
                    checked={config.components.animationsEnabled}
                    onChange={(e) =>
                      applyAndPersist({
                        ...config,
                        components: { ...config.components, animationsEnabled: e.target.checked },
                      })
                    }
                  />
                </label>
              </div>
            )}

            {tab === 'miniplayer' && (
              <div className="flex flex-col gap-4 text-xs">
                <div
                  className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                  style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                >
                  <div className="space-y-1 max-w-md">
                    <h3 className="text-sm font-bold">Mini Player Pop-up Independente</h3>
                    <p style={{ color: 'var(--nm-text-secondary)' }}>
                      {electron
                        ? 'No app Desktop (Windows/Linux), o Mini Player abre em uma janela própria sempre no topo, com controle pela bandeja e atalho Ctrl+Shift+M.'
                        : 'No navegador, você pode abrir o Mini Player em janela pop-up sincronizada em tempo real com este player.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (electron) void electron.miniPlayer.toggle();
                      else onOpenMiniPlayerPopup?.();
                    }}
                    className="px-4 py-2 rounded-xl font-semibold cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-btn-text)' }}
                  >
                    Abrir / Alternar Mini Player
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {[
                    {
                      key: 'alwaysOnTop' as const,
                      label: 'Manter sempre no topo de outros apps',
                      desc: 'Permanece visível enquanto você trabalha ou joga.',
                    },
                    {
                      key: 'borderless' as const,
                      label: 'Modo compacto sem bordas',
                      desc: 'Visual discreto sobre a área de trabalho.',
                    },
                    {
                      key: 'keepAliveOnClose' as const,
                      label: 'Continuar tocando ao fechar a janela principal',
                      desc: 'Minimiza para a bandeja do sistema sem cortar a música.',
                    },
                    {
                      key: 'autoOpenMiniOnPlay' as const,
                      label: 'Abrir Mini Player automaticamente ao dar Play',
                      desc: 'Ativa a janela flutuante ao iniciar reprodução.',
                    },
                    {
                      key: 'startMinimized' as const,
                      label: 'Iniciar minimizado (apenas Mini Player)',
                      desc: 'Abre direto no modo compacto ao iniciar o PC.',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="rounded-xl border p-3.5 flex items-center justify-between gap-3 cursor-pointer"
                      style={{ backgroundColor: 'var(--nm-surface)', borderColor: 'var(--nm-border-subtle)' }}
                    >
                      <div>
                        <p className="font-semibold">{opt.label}</p>
                        <p className="text-[11px]" style={{ color: 'var(--nm-text-secondary)' }}>
                          {opt.desc}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(desktopCfg[opt.key])}
                        onChange={(e) => void updateElectronCfg({ [opt.key]: e.target.checked })}
                      />
                    </label>
                  ))}
                </div>

                <label className="flex flex-col gap-1.5 max-w-sm">
                  <div className="flex justify-between">
                    <span>Transparência do Mini Player</span>
                    <span className="font-mono-tabular font-semibold">{Math.round(desktopCfg.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.05}
                    value={desktopCfg.opacity}
                    onChange={(e) => void updateElectronCfg({ opacity: Number(e.target.value) })}
                    className="nm-range w-full"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
