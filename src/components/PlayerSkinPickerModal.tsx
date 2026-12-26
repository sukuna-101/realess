import React from 'react';
import { ArrowLeft, Check, Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { AppSettings } from '../types/media';

type PlayerSkinId = NonNullable<AppSettings['playerSkin']>;

interface PlayerSkinPickerModalProps {
  open: boolean;
  currentSkin: PlayerSkinId;
  seekbarStyle: NonNullable<AppSettings['playerSeekbarStyle']>;
  coverUrl?: string;
  trackTitle?: string;
  trackArtist?: string;
  accentHex: string;
  onSelectSkin: (skin: PlayerSkinId) => void;
  onChangeSeekbarStyle: (style: NonNullable<AppSettings['playerSeekbarStyle']>) => void;
  onClose: () => void;
}

const SKIN_OPTIONS: {
  id: PlayerSkinId;
  name: string;
  subtitle: string;
}[] = [
  { id: 'circular', name: 'Circular Dark Romance', subtitle: 'Anel luminoso roxo, azul e carmesim' },
  { id: 'vinyl', name: 'Vinil Circular', subtitle: 'Disco giratório com anel de progresso' },
  { id: 'square', name: 'Capa Clássica', subtitle: 'Capa quadrada em destaque total' },
  { id: 'aura', name: 'Aura Glow', subtitle: 'Halo colorido dinâmico da capa' },
  { id: 'minimal', name: 'Minimalista', subtitle: 'Poster editorial limpo e amplo' },
];

/**
 * Horizontal swipeable "Tema do aplicativo" Now Playing Skin carousel
 * matching Reprodutor de Música v4.6.1 (video 01:17-01:26).
 */
export const PlayerSkinPickerModal: React.FC<PlayerSkinPickerModalProps> = ({
  open,
  currentSkin,
  seekbarStyle,
  coverUrl,
  trackTitle = 'Sua música',
  trackArtist = 'Artista',
  accentHex,
  onSelectSkin,
  onChangeSeekbarStyle,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tema do reprodutor"
      className="fixed inset-0 z-[80] flex flex-col nm-animate-in"
      style={{ backgroundColor: '#0A0A0E', color: '#F4F4F5' }}
    >
      <header className="h-14 pt-safe px-3 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          aria-label="Voltar"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold">Tema do aplicativo</h2>
        <div className="w-[44px]" />
      </header>

      <div className="flex-1 flex flex-col justify-between py-5 overflow-y-auto">
        {/* Horizontal Preview Cards Carousel */}
        <div className="flex items-stretch gap-4 overflow-x-auto no-scrollbar px-6 py-2 snap-x snap-mandatory">
          {SKIN_OPTIONS.map((skin) => {
            const active = currentSkin === skin.id;
            return (
              <div
                key={skin.id}
                className="snap-center shrink-0 w-[238px] flex flex-col gap-3 items-center"
              >
                {/* Phone Preview Card */}
                <button
                  type="button"
                  onClick={() => onSelectSkin(skin.id)}
                  className="relative w-full aspect-[9/16] rounded-[26px] overflow-hidden border-2 p-4 flex flex-col justify-between text-left cursor-pointer transition-transform active:scale-[0.98]"
                  style={{
                    borderColor: active ? accentHex : 'rgba(255,255,255,0.16)',
                    background:
                      skin.id === 'circular'
                        ? 'radial-gradient(circle at 50% 34%, rgba(139,92,246,0.34) 0%, rgba(14,18,40,0.92) 48%, #08080C 100%)'
                        : skin.id === 'aura'
                        ? `radial-gradient(circle at 50% 35%, ${accentHex}66 0%, #0E0B14 68%)`
                        : skin.id === 'minimal'
                        ? 'linear-gradient(180deg, #16161C 0%, #09090D 100%)'
                        : 'linear-gradient(180deg, #1D1528 0%, #0A0A0E 100%)',
                    boxShadow: active ? `0 16px 40px ${accentHex}33` : '0 10px 26px rgba(0,0,0,0.5)',
                  }}
                >
                  {coverUrl && (skin.id === 'aura' || skin.id === 'square') && (
                    <img
                      src={coverUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl scale-125 pointer-events-none"
                    />
                  )}

                  {/* Top mini header */}
                  <div className="relative z-10 flex items-center justify-between text-[10px] text-white/70">
                    <span>⌄</span>
                    <span className="font-bold text-white">Música · Letra</span>
                    <span>⋮</span>
                  </div>

                  {/* Center Artwork Preview according to skin */}
                  <div className="relative z-10 flex-1 flex items-center justify-center my-2">
                    {skin.id === 'circular' && (
                      <div className="relative w-32 h-32 rounded-full flex items-center justify-center">
                        <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full">
                          <defs>
                            <linearGradient id="nmCircularPreviewGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#3B82F6" />
                              <stop offset="50%" stopColor="#8B5CF6" />
                              <stop offset="100%" stopColor="#FF1E42" />
                            </linearGradient>
                          </defs>
                          <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(139,92,246,0.2)" strokeWidth="4" />
                          <circle
                            cx="60"
                            cy="60"
                            r="56"
                            fill="none"
                            stroke="url(#nmCircularPreviewGrad)"
                            strokeWidth="4.5"
                            strokeDasharray="352"
                            strokeDashoffset="115"
                            strokeLinecap="round"
                            transform="rotate(-90 60 60)"
                          />
                        </svg>
                        <div className="w-[98px] h-[98px] rounded-full overflow-hidden border border-white/20 bg-zinc-900 shadow-xl">
                          {coverUrl ? (
                            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div
                              className="w-full h-full"
                              style={{ background: 'linear-gradient(135deg, #3B82F6, #6D28D9, #B00020)' }}
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {skin.id === 'vinyl' && (
                      <div className="relative w-32 h-32 rounded-full flex items-center justify-center">
                        <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full">
                          <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3.5" />
                          <circle
                            cx="60"
                            cy="60"
                            r="56"
                            fill="none"
                            stroke={accentHex}
                            strokeWidth="3.5"
                            strokeDasharray="352"
                            strokeDashoffset="140"
                            strokeLinecap="round"
                            transform="rotate(-90 60 60)"
                          />
                        </svg>
                        <div className="w-[100px] h-[100px] rounded-full overflow-hidden bg-zinc-800 relative">
                          {coverUrl ? (
                            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div
                              className="w-full h-full"
                              style={{ background: `linear-gradient(135deg, ${accentHex}, #1E1B4B)` }}
                            />
                          )}
                          <span
                            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                            style={{ backgroundColor: accentHex, border: '2px solid #09090D' }}
                          />
                        </div>
                      </div>
                    )}

                    {skin.id === 'square' && (
                      <div className="w-32 h-32 rounded-2xl overflow-hidden shadow-xl bg-zinc-800">
                        {coverUrl ? (
                          <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{ background: `linear-gradient(135deg, ${accentHex}, #18181B)` }}
                          />
                        )}
                      </div>
                    )}

                    {skin.id === 'aura' && (
                      <div className="relative flex items-center justify-center">
                        <div
                          className="absolute w-32 h-32 rounded-full blur-2xl opacity-70"
                          style={{ backgroundColor: accentHex }}
                        />
                        <div className="relative w-28 h-28 rounded-3xl overflow-hidden border border-white/25 shadow-2xl bg-zinc-900">
                          {coverUrl ? (
                            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div
                              className="w-full h-full"
                              style={{ background: `linear-gradient(135deg, ${accentHex}, #312E81)` }}
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {skin.id === 'minimal' && (
                      <div className="w-full px-1 flex flex-col gap-3">
                        <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-zinc-800 shadow-lg">
                          {coverUrl ? (
                            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div
                              className="w-full h-full"
                              style={{ background: `linear-gradient(135deg, ${accentHex}AA, #09090D)` }}
                            />
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="h-2 w-2/3 rounded-full bg-white/80" />
                          <div className="h-1.5 w-1/3 rounded-full bg-white/40" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mock controls footer */}
                  <div className="relative z-10 flex flex-col gap-2.5">
                    {skin.id !== 'minimal' && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold truncate">{trackTitle}</p>
                          <p className="text-[9px] text-white/60 truncate">{trackArtist}</p>
                        </div>
                        <Heart className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex }} fill={accentHex} />
                      </div>
                    )}
                    <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full w-2/5 rounded-full" style={{ backgroundColor: accentHex }} />
                    </div>
                    <div className="flex items-center justify-around text-white/85">
                      <SkipBack className="w-3.5 h-3.5" fill="currentColor" />
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center text-black"
                        style={{ backgroundColor: '#FFFFFF' }}
                      >
                        {active ? <Pause className="w-3.5 h-3.5" fill="currentColor" /> : <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />}
                      </span>
                      <SkipForward className="w-3.5 h-3.5" fill="currentColor" />
                    </div>
                  </div>
                </button>

                <div className="text-center">
                  <p className="text-sm font-bold">{skin.name}</p>
                  <p className="text-[11px] text-white/60">{skin.subtitle}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectSkin(skin.id);
                    onClose();
                  }}
                  className="min-h-[40px] px-7 rounded-full text-xs font-bold tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.12)' : accentHex,
                    color: '#FFFFFF',
                    border: active ? `1px solid ${accentHex}` : 'none',
                  }}
                >
                  {active ? (
                    <>
                      <Check className="w-3.5 h-3.5" style={{ color: accentHex }} />
                      USANDO
                    </>
                  ) : (
                    'APLICAR'
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Seekbar style toggle */}
        <div className="px-6 pt-4 pb-safe">
          <div className="max-w-sm mx-auto rounded-2xl p-3 bg-white/5 border border-white/10 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white/80">Barra de progresso</span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'classic', label: 'Linha' },
                  { id: 'waveform', label: 'Onda' },
                ] as const
              ).map((opt) => {
                const selected = seekbarStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSeekbarStyle(opt.id)}
                    className="min-h-[32px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selected ? accentHex : 'transparent',
                      color: selected ? '#FFFFFF' : 'rgba(255,255,255,0.6)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
