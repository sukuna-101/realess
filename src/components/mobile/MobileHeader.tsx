import React from 'react';
import { Menu, Palette, Plus, Search, Settings } from 'lucide-react';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';

interface MobileHeaderProps {
  palette: MobileSurfacePalette;
  isDark?: boolean;
  themeName?: string;
  transparent?: boolean;
  onOpenDrawer: () => void;
  onOpenSearch: () => void;
  onOpenSettings?: () => void;
  onOpenThemeStudio?: () => void;
  onToggleTheme?: () => void;
  onPickAudioFiles?: () => void;
  title?: string;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  palette,
  transparent = false,
  onOpenDrawer,
  onOpenSearch,
  onOpenSettings,
  onOpenThemeStudio,
  onPickAudioFiles,
  title,
}) => {
  return (
    <header
      className="relative z-20 h-[52px] pt-safe px-2 flex items-center justify-between gap-2"
      style={{
        backgroundColor: transparent ? 'transparent' : palette.bg,
        color: palette.text,
      }}
    >
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Abrir menu do aplicativo"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
          style={{ color: palette.text }}
        >
          <Menu className="w-[22px] h-[22px]" />
        </button>

        <span className="font-sans text-[19px] font-bold tracking-tight truncate select-none whitespace-nowrap">
          {title ? (
            title
          ) : (
            <>
              NEXUS <span style={{ color: palette.accent }}>MEDIA</span>
            </>
          )}
        </span>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        {onOpenThemeStudio && (
          <button
            type="button"
            onClick={onOpenThemeStudio}
            aria-label="Temas e papel de parede"
            title="Tema"
            className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform"
            style={{ color: palette.accent }}
          >
            <Palette className="w-[20px] h-[20px]" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Pesquisar músicas"
          className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform"
          style={{ color: palette.text }}
        >
          <Search className="w-[20px] h-[20px]" />
        </button>

        {onOpenSettings ? (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Definições"
            title="Definições"
            className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform"
            style={{ color: palette.text }}
          >
            <Settings className="w-[20px] h-[20px]" />
          </button>
        ) : (
          onPickAudioFiles && (
            <button
              type="button"
              onClick={onPickAudioFiles}
              aria-label="Adicionar músicas e arquivos"
              title="Adicionar conteúdo"
              className="min-w-[42px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform"
              style={{ color: palette.accent }}
            >
              <Plus className="w-[22px] h-[22px]" />
            </button>
          )
        )}
      </div>
    </header>
  );
};
