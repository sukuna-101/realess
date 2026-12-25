import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Palette,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';
import { PRESET_THEMES } from '../../utils/themes';
import { ThemeStudioPanel } from '../ThemeStudioPanel';

interface MobileThemeStudioSheetProps {
  open: boolean;
  palette: MobileSurfacePalette;
  onClose: () => void;
}

type StudioCategory = 'todos' | 'arte' | 'temas' | 'avancado';

const ACCENT_SWATCHES = [
  { label: 'Laranja', color: '#FF6A00', bright: '#FF8F33' },
  { label: 'Carmim', color: '#B00020', bright: '#FF2E4C' },
  { label: 'Violeta', color: '#7E22CE', bright: '#A855F7' },
  { label: 'Azul Elétrico', color: '#0284C7', bright: '#38BDF8' },
  { label: 'Esmeralda', color: '#059669', bright: '#34D399' },
  { label: 'Rosa Neon', color: '#DB2777', bright: '#F472B6' },
  { label: 'Ouro', color: '#B45309', bright: '#FBBF24' },
  { label: 'Ciano', color: '#0891B2', bright: '#22D3EE' },
];

const BUILTIN_WALLPAPERS: {
  id: string;
  label: string;
  category: 'arte';
  url: string;
}[] = [
  {
    id: 'wp-dark-rose',
    label: 'Vinil Carmim',
    category: 'arte',
    url: '/src/assets/images/cover_dark_rose_vinyl_1797033266107.jpg',
  },
  {
    id: 'wp-banner-dark',
    label: 'Dark Romance',
    category: 'arte',
    url: '/src/assets/images/banner_dark_romance_1797033265773.jpg',
  },
  {
    id: 'wp-crimson',
    label: 'Escuro Rubi',
    category: 'arte',
    url: '/src/assets/images/cover_dark_crimson_1797033266772.jpg',
  },
  {
    id: 'wp-chess',
    label: 'Noturno',
    category: 'arte',
    url: '/src/assets/images/cover_chess_nocturne_1797033267983.jpg',
  },
  {
    id: 'wp-ivory',
    label: 'Clássico Marfim',
    category: 'arte',
    url: '/src/assets/images/cover_classical_ivory_1797033266887.jpg',
  },
  {
    id: 'wp-johan',
    label: 'Editorial',
    category: 'arte',
    url: '/src/assets/images/banner_johan_liebert_1797033264851.jpg',
  },
];

/**
 * Full-screen "Tema" Wallpaper & Accent Studio modeled after Reprodutor de Música v4.6.1:
 * - Accent color swatch grid
 * - Wallpaper category tabs + custom image upload ("Personalizar")
 * - Live phone-mockup editor ("Editar imagem") with Cor, Transparência & Embaçado sliders
 * - Full access to all 15 NEXUS Theme Studio presets in "Avançado"
 */
export const MobileThemeStudioSheet: React.FC<MobileThemeStudioSheetProps> = ({
  open,
  palette,
  onClose,
}) => {
  const {
    theme,
    setTheme,
    appearance,
    updateAppearance,
    settings,
    updateSettings,
    pushToast,
    registerBackHandler,
  } = useNexus();

  const [category, setCategory] = useState<StudioCategory>('todos');
  const [editingWallpaper, setEditingWallpaper] = useState<string | null>(null);
  const [draftOpacity, setDraftOpacity] = useState<number>(settings.wallpaperOpacity ?? 40);
  const [draftBlur, setDraftBlur] = useState<number>(settings.wallpaperBlurPx ?? 6);
  const [draftAccent, setDraftAccent] = useState<string | undefined>(appearance.accentOverride);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingWallpaper(null);
      return;
    }
    setDraftOpacity(settings.wallpaperOpacity ?? 40);
    setDraftBlur(settings.wallpaperBlurPx ?? 6);
    setDraftAccent(appearance.accentOverride);
    return registerBackHandler('mobile-theme-studio', () => {
      if (editingWallpaper) {
        setEditingWallpaper(null);
        return true;
      }
      onClose();
      return true;
    });
  }, [appearance.accentOverride, editingWallpaper, onClose, open, registerBackHandler, settings.wallpaperBlurPx, settings.wallpaperOpacity]);

  if (!open) return null;

  const handleUploadCustomImage = (file: File) => {
    if (!file.type.startsWith('image/')) {
      pushToast('Selecione um arquivo de imagem válido (JPG, PNG ou WEBP).', 'warning');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      pushToast('Imagem muito grande. Use uma foto de até 4 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftOpacity(settings.wallpaperOpacity ?? 48);
        setDraftBlur(settings.wallpaperBlurPx ?? 4);
        setEditingWallpaper(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyWallpaperEdit = () => {
    if (!editingWallpaper) return;
    updateSettings({
      customWallpaperUrl: editingWallpaper,
      wallpaperOpacity: draftOpacity,
      wallpaperBlurPx: draftBlur,
    });
    if (draftAccent) {
      updateAppearance({ accentOverride: draftAccent });
    }
    setEditingWallpaper(null);
    pushToast('Tema e papel de parede aplicados.', 'success');
    onClose();
  };

  const clearWallpaper = () => {
    updateSettings({ customWallpaperUrl: undefined });
    pushToast('Papel de parede removido.', 'info');
  };

  // Live "Editar imagem" phone mockup sub-screen
  if (editingWallpaper) {
    const previewAccent = draftAccent || palette.accent;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar imagem de fundo"
        className="fixed inset-0 z-[70] flex flex-col nm-animate-in"
        style={{ backgroundColor: '#0A0A0D', color: '#F4F4F5' }}
      >
        <header className="h-14 pt-safe px-3 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
          <button
            type="button"
            aria-label="Voltar"
            onClick={() => setEditingWallpaper(null)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold">Editar imagem</span>
          <button
            type="button"
            onClick={applyWallpaperEdit}
            className="min-h-[36px] px-4 rounded-full text-xs font-bold tracking-wide cursor-pointer text-white"
            style={{ backgroundColor: previewAccent }}
          >
            PRONTO
          </button>
        </header>

        {/* Live Phone Preview Mockup */}
        <div className="flex-1 min-h-0 flex items-center justify-center p-5">
          <div
            className="relative w-[min(64vw,248px)] aspect-[9/17] rounded-[30px] overflow-hidden border-[3px] border-white/20 shadow-2xl flex flex-col"
            style={{ backgroundColor: '#08080A' }}
          >
            <img
              src={editingWallpaper}
              alt="Prévia do papel de parede"
              className="absolute inset-0 w-full h-full object-cover scale-105"
              style={{
                opacity: draftOpacity / 100,
                filter: `blur(${draftBlur}px)`,
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.62) 100%)',
              }}
            />
            {/* Mock Phone UI Content */}
            <div className="relative z-10 flex-1 flex flex-col p-3.5 justify-between text-white">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>≡  Música</span>
                  <span style={{ color: previewAccent }}>●</span>
                </div>
                <div className="flex items-center gap-2 text-[9px] text-white/75 border-b border-white/10 pb-1.5">
                  <span className="font-bold text-white border-b-2 pb-1" style={{ borderColor: previewAccent }}>
                    Para você
                  </span>
                  <span>Faixas</span>
                  <span>Playlists</span>
                  <span>Álbuns</span>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-md shrink-0"
                        style={{
                          background:
                            row === 1
                              ? `linear-gradient(135deg, ${previewAccent}, #18181B)`
                              : 'rgba(255,255,255,0.16)',
                        }}
                      />
                      <div className="flex-1 flex flex-col gap-1">
                        <div className="h-1.5 w-3/4 rounded-full bg-white/75" />
                        <div className="h-1 w-1/2 rounded-full bg-white/35" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mock mini-player */}
              <div className="rounded-xl p-2 bg-black/55 backdrop-blur-md border border-white/10 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full shrink-0" style={{ backgroundColor: previewAccent }} />
                <div className="flex-1 flex flex-col gap-1">
                  <div className="h-1.5 w-2/3 rounded-full bg-white/80" />
                  <div className="h-1 w-1/2 rounded-full" style={{ backgroundColor: previewAccent }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Controls: Cor, Transparência, Embaçado */}
        <div className="p-5 pb-safe bg-[#141418] border-t border-white/10 flex flex-col gap-4 shrink-0">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-white/75">Cor de destaque</span>
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-0.5">
              {ACCENT_SWATCHES.map((sw) => {
                const active = (draftAccent || '').toLowerCase() === sw.color.toLowerCase();
                return (
                  <button
                    key={sw.color}
                    type="button"
                    aria-label={sw.label}
                    onClick={() => setDraftAccent(sw.color)}
                    className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    style={{
                      backgroundColor: sw.color,
                      boxShadow: active ? `0 0 0 2px #0A0A0D, 0 0 0 4px ${sw.bright}` : 'none',
                    }}
                  >
                    {active && <Check className="w-4 h-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white/80">Visibilidade da imagem</span>
              <span className="tabular-nums font-bold" style={{ color: previewAccent }}>
                {draftOpacity}%
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={95}
              value={draftOpacity}
              onChange={(e) => setDraftOpacity(Number(e.target.value))}
              className="nm-range w-full"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white/80">Embaçado (Blur)</span>
              <span className="tabular-nums font-bold" style={{ color: previewAccent }}>
                {draftBlur}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={draftBlur}
              onChange={(e) => setDraftBlur(Number(e.target.value))}
              className="nm-range w-full"
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de Temas e Papel de Parede"
      className="fixed inset-0 z-[65] flex flex-col nm-animate-in"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadCustomImage(f);
          e.target.value = '';
        }}
      />

      <header
        className="h-14 pt-safe px-3 flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: palette.glass,
          borderBottom: `1px solid ${palette.borderSubtle}`,
        }}
      >
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            aria-label="Fechar temas"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold truncate">Tema</span>
        </div>

        <div className="flex items-center gap-1">
          {settings.customWallpaperUrl && (
            <button
              type="button"
              onClick={clearWallpaper}
              aria-label="Remover papel de parede"
              className="min-h-[36px] px-2.5 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: '#FB7185', backgroundColor: 'rgba(225,29,72,0.14)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </button>
          )}
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 pb-safe flex flex-col gap-5">
        {/* Accent Color Swatches (instant one-tap color change like the video!) */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.textSecondary }}>
              Cores de destaque
            </h2>
            {appearance.accentOverride && (
              <button
                type="button"
                onClick={() => updateAppearance({ accentOverride: undefined })}
                className="text-[11px] font-semibold cursor-pointer"
                style={{ color: palette.accent }}
              >
                Usar cor do tema
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
            {ACCENT_SWATCHES.map((sw) => {
              const active =
                appearance.accentOverride?.toLowerCase() === sw.color.toLowerCase();
              return (
                <button
                  key={sw.color}
                  type="button"
                  onClick={() => updateAppearance({ accentOverride: sw.color })}
                  aria-label={`Cor ${sw.label}`}
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                >
                  <span
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-md"
                    style={{
                      background: `linear-gradient(135deg, ${sw.bright} 0%, ${sw.color} 100%)`,
                      boxShadow: active ? `0 0 0 2px ${palette.bg}, 0 0 0 4px ${sw.bright}` : undefined,
                    }}
                  >
                    {active && <Check className="w-5 h-5 text-white drop-shadow" />}
                  </span>
                  <span className="text-[10px] truncate w-full text-center" style={{ color: palette.textSecondary }}>
                    {sw.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Category Underline Tabs */}
        <div
          role="tablist"
          aria-label="Categorias de temas"
          className="flex items-center gap-5 overflow-x-auto no-scrollbar"
          style={{ borderBottom: `1px solid ${palette.borderSubtle}` }}
        >
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'arte', label: 'Papéis de parede' },
              { id: 'temas', label: `Paletas (${PRESET_THEMES.length})` },
              { id: 'avancado', label: 'Studio' },
            ] as const
          ).map((t) => {
            const active = category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(t.id)}
                className="relative pb-2.5 text-sm whitespace-nowrap cursor-pointer shrink-0"
                style={{
                  color: active ? palette.text : palette.textSecondary,
                  fontWeight: active ? 700 : 500,
                }}
              >
                {t.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full"
                    style={{ backgroundColor: palette.accent }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Wallpapers Grid with "Personalizar" Upload Card */}
        {(category === 'todos' || category === 'arte') && (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2.5">
              {/* Custom Upload Tile */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-[3/4] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 p-2 text-center cursor-pointer active:scale-[0.98] transition-transform"
                style={{
                  borderColor: palette.accent,
                  backgroundColor: palette.accentSoft,
                  color: palette.accent,
                }}
              >
                <ImagePlus className="w-7 h-7" />
                <span className="text-[11px] font-bold leading-tight">Personalizar</span>
              </button>

              {BUILTIN_WALLPAPERS.map((wp) => {
                const isActive = settings.customWallpaperUrl === wp.url;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      setDraftOpacity(settings.wallpaperOpacity ?? 45);
                      setDraftBlur(settings.wallpaperBlurPx ?? 4);
                      setEditingWallpaper(wp.url);
                    }}
                    className="relative aspect-[3/4] rounded-2xl overflow-hidden text-left cursor-pointer active:scale-[0.98] transition-transform"
                    style={{
                      border: isActive ? `2.5px solid ${palette.accent}` : `1px solid ${palette.borderSubtle}`,
                    }}
                  >
                    <img src={wp.url} alt={wp.label} className="w-full h-full object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.85) 100%)' }}
                    />
                    {isActive && (
                      <span
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: palette.accent, color: '#FFFFFF' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <span className="absolute bottom-2 left-2 right-2 text-[10.5px] font-bold text-white truncate">
                      {wp.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {settings.customWallpaperUrl && (
              <button
                type="button"
                onClick={() => setEditingWallpaper(settings.customWallpaperUrl!)}
                className="min-h-[44px] rounded-xl px-4 flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: palette.surfaceElevated,
                  border: `1px solid ${palette.borderSubtle}`,
                  color: palette.text,
                }}
              >
                <Sliders className="w-4 h-4" style={{ color: palette.accent }} />
                Ajustar visibilidade & embaçado do fundo atual
              </button>
            )}
          </section>
        )}

        {/* Preset Themes Quick Grid */}
        {(category === 'todos' || category === 'temas') && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: palette.textSecondary }}>
              <Palette className="w-3.5 h-3.5" />
              Paletas NEXUS MEDIA
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {PRESET_THEMES.map((preset) => {
                const active = theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      updateAppearance({ accentOverride: undefined });
                      setTheme(preset.id);
                    }}
                    className="rounded-2xl p-3 text-left flex flex-col gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                    style={{
                      background: `linear-gradient(135deg, ${preset.bg} 0%, ${preset.surfaceElevated} 100%)`,
                      border: active ? `2px solid ${preset.accentBright}` : '1px solid rgba(255,255,255,0.12)',
                      color: preset.text,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-5 h-5 rounded-full"
                        style={{ backgroundColor: preset.accentBright }}
                      />
                      {active && (
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: preset.accentBright, color: preset.bg }}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold truncate">{preset.name}</p>
                      <p className="text-[10px] opacity-75 truncate">{preset.badge}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Full NEXUS Theme Studio Panel */}
        {category === 'avancado' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: palette.accent }}>
              <Sparkles className="w-4 h-4" />
              Personalização avançada & temas salvos
            </div>
            <ThemeStudioPanel compact />
          </div>
        )}
      </div>
    </div>
  );
};
