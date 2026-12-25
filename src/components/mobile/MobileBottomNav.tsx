import React from 'react';
import { FolderKanban, LayoutGrid, Music, Sliders } from 'lucide-react';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';

export type MobileNavTabId = 'musicas' | 'midias' | 'equalizador' | 'ferramentas';

interface MobileBottomNavProps {
  activeTab: MobileNavTabId;
  eqEnabled: boolean;
  eqSheetOpen: boolean;
  palette: MobileSurfacePalette;
  onSelectTab: (tab: MobileNavTabId) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  eqEnabled,
  eqSheetOpen,
  palette,
  onSelectTab,
}) => {
  const items: {
    id: MobileNavTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'musicas', label: 'Músicas', icon: Music },
    { id: 'midias', label: 'Mídias', icon: FolderKanban },
    { id: 'equalizador', label: 'Equalizador', icon: Sliders },
    { id: 'ferramentas', label: 'Mais', icon: LayoutGrid },
  ];

  return (
    <nav
      aria-label="Navegação principal mobile"
      className="h-[58px] px-2 grid grid-cols-4 items-center backdrop-blur-lg"
      style={{
        borderTop: `1px solid ${palette.borderSubtle}`,
        backgroundColor: palette.glass,
      }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isEq = item.id === 'equalizador';
        const active = isEq ? eqSheetOpen : activeTab === item.id && !eqSheetOpen;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={active ? 'page' : undefined}
            className="relative min-h-[44px] w-full flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer transition-all duration-150 active:scale-95"
            style={{
              color: active ? palette.accent : isEq && eqEnabled ? palette.text : palette.textSecondary,
            }}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute top-0 w-7 h-[2px] rounded-full"
                style={{ backgroundColor: palette.accent }}
              />
            )}
            <span
              className="px-3.5 py-0.5 rounded-full flex items-center justify-center transition-colors"
              style={{
                backgroundColor: active ? palette.accentSoft : 'transparent',
              }}
            >
              <Icon className="w-[19px] h-[19px]" />
            </span>
            <span
              className="text-[10px] tracking-tight leading-none"
              style={{ fontWeight: active ? 700 : 500 }}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
