import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Music2 } from 'lucide-react';
import { APP_VERSION } from '../utils/appVersion';

interface SplashScreenProps {
  accentHex?: string;
  accentBrightHex?: string;
  onVisibilityChange?: (active: boolean) => void;
  onDone?: () => void;
}

const SESSION_KEY = 'nm_splash_shown_v200';

/**
 * 100% opaque full-screen launch screen (Master 2.0 §6):
 * - Solid obsidian backing (#050508) guarantees ZERO bleed-through of underlying UI on any GPU/platform
 * - Dark Romance atmospheric purple/crimson radial glow rendered INSIDE the opaque frame
 * - Smooth fade transition once the app shell is ready
 * - Supports live replay via window event 'nm:replay-splash'
 * - Respects prefers-reduced-motion
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  accentHex = '#B00020',
  accentBrightHex = '#FF2E4C',
  onVisibilityChange,
  onDone,
}) => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    onVisibilityChange?.(visible && !fading);
  }, [visible, fading, onVisibilityChange]);

  const dismiss = useCallback(() => {
    clearTimers();
    setFading(true);
    const t = window.setTimeout(() => {
      setVisible(false);
      onVisibilityChange?.(false);
      onDone?.();
    }, 280);
    timersRef.current.push(t);
  }, [clearTimers, onDone, onVisibilityChange]);

  useEffect(() => {
    const handleReplay = () => {
      clearTimers();
      setStageIndex(0);
      setFading(false);
      setRunKey((k) => k + 1);
      setVisible(true);
    };
    window.addEventListener('nm:replay-splash', handleReplay);
    return () => window.removeEventListener('nm:replay-splash', handleReplay);
  }, [clearTimers]);

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Ignore restricted storage
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      timersRef.current.push(window.setTimeout(() => setFading(true), 180));
      timersRef.current.push(
        window.setTimeout(() => {
          setVisible(false);
          onVisibilityChange?.(false);
          onDone?.();
        }, 320)
      );
      return clearTimers;
    }

    setStageIndex(0);
    timersRef.current.push(window.setTimeout(() => setStageIndex(1), 550));
    timersRef.current.push(window.setTimeout(() => setStageIndex(2), 1200));
    timersRef.current.push(window.setTimeout(() => setFading(true), 1650));
    timersRef.current.push(
      window.setTimeout(() => {
        setVisible(false);
        onVisibilityChange?.(false);
        onDone?.();
      }, 2020)
    );

    return clearTimers;
  }, [clearTimers, onDone, onVisibilityChange, runKey, visible]);

  if (!visible) return null;

  const stages = [
    'Inicializando NEXUS MEDIA...',
    'Preparando motor de áudio e biblioteca...',
    'Pronto para reproduzir',
  ];

  return (
    <div
      key={runKey}
      role="dialog"
      aria-modal="true"
      aria-label="Carregando NEXUS MEDIA"
      onClick={dismiss}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-between px-8 py-14 select-none cursor-pointer transition-opacity duration-300 isolate"
      style={{
        backgroundColor: '#050508',
        opacity: fading ? 0 : 1,
        pointerEvents: fading ? 'none' : 'auto',
      }}
    >
      {/* Solid opaque inner ambient backdrop (never bleeds content behind) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          backgroundColor: '#050508',
          backgroundImage: `radial-gradient(ellipse 92% 62% at 50% 106%, rgba(114, 34, 178, 0.52) 0%, rgba(42, 10, 34, 0.94) 44%, #050508 82%), radial-gradient(ellipse 65% 38% at 50% -10%, ${accentHex}33 0%, transparent 72%)`,
        }}
      />

      <div className="h-6 flex items-center">
        <span className="text-[11px] font-mono-tabular tracking-[0.22em] text-white/45">
          v{APP_VERSION} · MASTER
        </span>
      </div>

      {/* Center Emblem + Title + Animated Soundwave */}
      <div className="flex flex-col items-center gap-6 nm-splash-pop">
        <div className="relative flex items-center justify-center w-36 h-36">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full blur-2xl nm-splash-glow"
            style={{
              background: `radial-gradient(circle, ${accentBrightHex}77 0%, ${accentHex}2A 58%, transparent 100%)`,
            }}
          />

          <svg
            viewBox="0 0 144 144"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full nm-splash-orbit"
          >
            <circle
              cx="72"
              cy="72"
              r="67"
              fill="none"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="1.5"
            />
            <circle
              cx="72"
              cy="72"
              r="67"
              fill="none"
              stroke={accentBrightHex}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="88 340"
              style={{ filter: `drop-shadow(0 0 8px ${accentBrightHex})` }}
            />
          </svg>

          <div
            className="relative w-[108px] h-[108px] rounded-full flex items-center justify-center shadow-2xl"
            style={{
              background:
                'radial-gradient(circle at center, #18121E 0%, #09080D 54%, #1C1422 56%, #08070B 72%, #19121F 74%, #050508 100%)',
              border: `2px solid ${accentBrightHex}D9`,
              boxShadow: `0 0 42px ${accentHex}6E, inset 0 0 24px ${accentHex}33`,
            }}
          >
            <div
              className="w-[68px] h-[68px] rounded-full flex items-center justify-center"
              style={{
                background: `linear-gradient(145deg, ${accentBrightHex}33 0%, #07060A 100%)`,
                border: `1px solid ${accentBrightHex}77`,
              }}
            >
              <Music2
                className="w-8 h-8 drop-shadow-lg"
                style={{ color: accentBrightHex }}
                strokeWidth={2.2}
              />
            </div>
          </div>
        </div>

        <div className="text-center flex flex-col items-center gap-2">
          <h1 className="font-sans text-[28px] font-bold tracking-tight text-white leading-none">
            NEXUS <span style={{ color: accentBrightHex }}>MEDIA</span>
          </h1>
          <div className="flex items-center gap-2.5 text-white/60">
            <span className="nm-playing-bars" aria-hidden="true">
              <span style={{ backgroundColor: accentBrightHex }} />
              <span style={{ backgroundColor: accentHex }} />
              <span style={{ backgroundColor: accentBrightHex }} />
            </span>
            <p className="text-xs font-medium tracking-[0.16em] uppercase">
              Dark Romance · Hi-Fi Local
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Thin Loading Bar + Stage Caption */}
      <div className="w-full max-w-[272px] flex flex-col items-center gap-3 pb-safe">
        <div
          className="w-full h-[4px] rounded-full overflow-hidden"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.14)' }}
        >
          <div
            className="h-full w-full rounded-full nm-splash-fill"
            style={{
              background: `linear-gradient(90deg, ${accentHex} 0%, ${accentBrightHex} 100%)`,
              boxShadow: `0 0 14px ${accentBrightHex}BB`,
            }}
          />
        </div>
        <p className="text-[11px] font-medium text-white/55 tracking-wide transition-opacity duration-200">
          {stages[stageIndex] ?? stages[0]}
        </p>
      </div>
    </div>
  );
};
