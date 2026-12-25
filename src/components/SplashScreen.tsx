import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Music2 } from 'lucide-react';
import { APP_VERSION } from '../utils/appVersion';

interface SplashScreenProps {
  accentHex?: string;
  accentBrightHex?: string;
  onDone?: () => void;
}

const SESSION_KEY = 'nm_splash_shown_v110';

/**
 * Full-screen animated entry loading screen inspired by Reprodutor de Música v4.6.1:
 * - Deep obsidian canvas with atmospheric bottom violet/accent radial glow
 * - Glowing circular emblem with vinyl grooves and slow orbiting light arc
 * - Clean NEXUS MEDIA typography, animated soundwave bars, and subtle v1.1.0 label
 * - Smooth bottom loading bar with staged loading caption (tap anywhere to skip)
 * - Supports live replay via window event 'nm:replay-splash'
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  accentHex = '#FF6A00',
  accentBrightHex = '#FF9D3B',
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

  const dismiss = useCallback(() => {
    clearTimers();
    setFading(true);
    const t = window.setTimeout(() => {
      setVisible(false);
      onDone?.();
    }, 260);
    timersRef.current.push(t);
  }, [clearTimers, onDone]);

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
      timersRef.current.push(window.setTimeout(() => setFading(true), 160));
      timersRef.current.push(
        window.setTimeout(() => {
          setVisible(false);
          onDone?.();
        }, 300)
      );
      return clearTimers;
    }

    setStageIndex(0);
    timersRef.current.push(window.setTimeout(() => setStageIndex(1), 620));
    timersRef.current.push(window.setTimeout(() => setStageIndex(2), 1320));
    timersRef.current.push(window.setTimeout(() => setFading(true), 1780));
    timersRef.current.push(
      window.setTimeout(() => {
        setVisible(false);
        onDone?.();
      }, 2140)
    );

    return clearTimers;
  }, [clearTimers, onDone, runKey, visible]);

  if (!visible) return null;

  const stages = [
    'Carregando sua biblioteca local...',
    'Preparando motor de áudio...',
    'Tudo pronto',
  ];

  return (
    <div
      key={runKey}
      role="status"
      aria-live="polite"
      aria-label="Carregando NEXUS MEDIA"
      onClick={dismiss}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-between px-8 py-14 select-none cursor-pointer transition-opacity duration-300"
      style={{
        opacity: fading ? 0 : 1,
        background: `radial-gradient(ellipse 95% 58% at 50% 106%, rgba(102, 36, 176, 0.56) 0%, rgba(22, 12, 38, 0.92) 48%, #050508 86%)`,
      }}
    >
      {/* Top quiet spacing */}
      <div className="h-6 flex items-center">
        <span className="text-[11px] font-mono-tabular tracking-[0.2em] text-white/35">
          v{APP_VERSION}
        </span>
      </div>

      {/* Center Emblem + Title + Subtle Wave */}
      <div className="flex flex-col items-center gap-6 nm-splash-pop">
        <div className="relative flex items-center justify-center w-36 h-36">
          {/* Outer atmospheric halo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full blur-2xl nm-splash-glow"
            style={{
              background: `radial-gradient(circle, ${accentBrightHex}77 0%, ${accentHex}2A 58%, transparent 100%)`,
            }}
          />

          {/* Orbiting luminous vinyl ring arc */}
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
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.5"
            />
            <circle
              cx="72"
              cy="72"
              r="67"
              fill="none"
              stroke={accentBrightHex}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="88 340"
              style={{ filter: `drop-shadow(0 0 8px ${accentBrightHex})` }}
            />
          </svg>

          {/* Vinyl Disc Ring Emblem */}
          <div
            className="relative w-[108px] h-[108px] rounded-full flex items-center justify-center shadow-2xl"
            style={{
              background:
                'radial-gradient(circle at center, rgba(22,18,28,0.96) 0%, rgba(8,8,12,0.98) 54%, rgba(28,22,36,0.96) 56%, rgba(8,8,12,0.98) 72%, rgba(24,20,30,0.96) 74%, rgba(5,5,8,0.99) 100%)',
              border: `2px solid ${accentBrightHex}CC`,
              boxShadow: `0 0 38px ${accentHex}66, inset 0 0 22px ${accentHex}2E`,
            }}
          >
            <div
              className="w-[68px] h-[68px] rounded-full flex items-center justify-center"
              style={{
                background: `linear-gradient(145deg, ${accentBrightHex}28 0%, rgba(0,0,0,0.55) 100%)`,
                border: `1px solid ${accentBrightHex}66`,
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
          <div className="flex items-center gap-2.5 text-white/55">
            <span className="nm-playing-bars" aria-hidden="true">
              <span style={{ backgroundColor: accentBrightHex }} />
              <span style={{ backgroundColor: accentHex }} />
              <span style={{ backgroundColor: accentBrightHex }} />
            </span>
            <p className="text-xs font-medium tracking-[0.14em] uppercase">
              Música · Som · Estilo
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
        <p className="text-[11px] font-medium text-white/50 tracking-wide transition-opacity duration-200">
          {stages[stageIndex] ?? stages[0]}
        </p>
      </div>
    </div>
  );
};
