import React, { useEffect, useRef } from 'react';
import { MusicSubTab } from '../../types/media';
import { MobileSurfacePalette } from '../../utils/mobileMusicData';

// Exact tab order from Reprodutor de Música v4.6.1 reference video
const TABS: { id: MusicSubTab; label: string }[] = [
  { id: 'para-voce', label: 'Para você' },
  { id: 'faixas', label: 'Faixas' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'pastas', label: 'Pastas' },
  { id: 'albuns', label: 'Álbuns' },
  { id: 'artistas', label: 'Artistas' },
  { id: 'generos', label: 'Gêneros' },
];

interface MobileMusicTabsProps {
  activeTab: MusicSubTab;
  onChange: (tab: MusicSubTab) => void;
  palette: MobileSurfacePalette;
  transparent?: boolean;
}

export const MobileMusicTabs: React.FC<MobileMusicTabsProps> = ({
  activeTab,
  onChange,
  palette,
  transparent = false,
}) => {
  const tabRefs = useRef<Partial<Record<MusicSubTab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    const el = tabRefs.current[activeTab];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  return (
    <div
      role="tablist"
      aria-label="Categorias musicais"
      className="relative z-10 flex items-center gap-5 overflow-x-auto no-scrollbar px-4 pt-1"
      style={{
        backgroundColor: transparent ? 'transparent' : palette.bg,
        borderBottom: `1px solid ${palette.borderSubtle}`,
      }}
    >
      {TABS.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              tabRefs.current[tab.id] = node;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className="relative min-h-[40px] pb-2 flex items-center justify-center text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            style={{
              color: active ? palette.text : palette.textSecondary,
              fontWeight: active ? 700 : 500,
              opacity: active ? 1 : 0.82,
            }}
          >
            {tab.label}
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
  );
};
