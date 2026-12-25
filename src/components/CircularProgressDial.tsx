import React, { useCallback, useRef } from 'react';
import { MediaArtwork } from './NeutralCover';
import { formatDuration } from '../utils/classifier';

interface CircularProgressDialProps {
  src?: string;
  alt: string;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  accentColor: string;
  size?: number;
  disabled?: boolean;
  onSeek: (sec: number) => void;
  onCenterTap?: () => void;
}

/**
 * Iconic Circular Vinyl & Progress Ring Dial inspired by Reprodutor de Música v4.6.1:
 * - Rotating circular album artwork with subtle vinyl center groove
 * - Interactive SVG arc progress ring with draggable thumb dot
 * - Crisp live timer readout directly below or overlaid
 */
export const CircularProgressDial: React.FC<CircularProgressDialProps> = ({
  src,
  alt,
  currentTime,
  duration,
  isPlaying,
  accentColor,
  size = 264,
  disabled = false,
  onSeek,
  onCenterTap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const strokeWidth = 5;
  const ringGap = 14;
  const radius = size / 2 - strokeWidth - 6;
  const circumference = 2 * Math.PI * radius;
  const ratio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const dashOffset = circumference * (1 - ratio);

  // Start angle at 12 o'clock (-90deg)
  const angleRad = (ratio * 360 - 90) * (Math.PI / 180);
  const center = size / 2;
  const knobX = center + radius * Math.cos(angleRad);
  const knobY = center + radius * Math.sin(angleRad);

  const artSize = Math.max(120, (radius - ringGap) * 2);

  const seekFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled || !duration || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      let angle = Math.atan2(dy, dx) + Math.PI / 2;
      if (angle < 0) angle += Math.PI * 2;
      const nextRatio = Math.max(0, Math.min(1, angle / (Math.PI * 2)));
      onSeek(nextRatio * duration);
    },
    [disabled, duration, onSeek]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || !duration) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    // Only grab the ring area so taps inside center toggle play/pause cleanly
    const ringRadiusScaled = (radius / size) * rect.width;
    if (Math.abs(dist - ringRadiusScaled) > 28) return;

    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    seekFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <div
        ref={containerRef}
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        {/* Subtle outer aura glow */}
        <div
          aria-hidden="true"
          className="absolute rounded-full pointer-events-none blur-2xl transition-opacity duration-500"
          style={{
            width: artSize,
            height: artSize,
            backgroundColor: accentColor,
            opacity: isPlaying ? 0.28 : 0.1,
          }}
        />

        {/* Circular Spinning Album Artwork */}
        <button
          type="button"
          onClick={onCenterTap}
          aria-label={isPlaying ? 'Pausar música' : 'Tocar música'}
          className="relative rounded-full overflow-hidden shadow-2xl cursor-pointer focus-visible:ring-2"
          style={{
            width: artSize,
            height: artSize,
            boxShadow: '0 20px 50px rgba(0,0,0,0.68)',
          }}
        >
          <div className={`w-full h-full nm-vinyl-spin ${isPlaying ? '' : 'is-paused'}`}>
            <MediaArtwork
              src={src}
              alt={alt}
              kind="music"
              iconSize={Math.round(artSize * 0.28)}
              className="w-full h-full object-cover"
            />
          </div>
          {/* Vinyl center ring aesthetic */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at center, rgba(10,10,14,0.88) 0%, rgba(10,10,14,0.88) 7%, rgba(255,255,255,0.22) 7.6%, transparent 9.2%, transparent 62%, rgba(0,0,0,0.26) 100%)',
            }}
          />
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full pointer-events-none"
            style={{
              backgroundColor: accentColor,
              boxShadow: '0 0 0 3px rgba(0,0,0,0.5)',
            }}
          />
        </button>

        {/* Interactive Progress Ring Overlay */}
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="absolute inset-0 touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-hidden="true"
        >
          {/* Background track ring */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth={strokeWidth}
          />
          {/* Progress arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
            style={{ transition: draggingRef.current ? 'none' : 'stroke-dashoffset 120ms linear' }}
          />
          {/* Draggable thumb knob */}
          {duration > 0 && (
            <circle
              cx={knobX}
              cy={knobY}
              r={7.5}
              fill="#FFFFFF"
              stroke={accentColor}
              strokeWidth={3}
              className="cursor-grab active:cursor-grabbing"
              style={{ filter: `drop-shadow(0 0 6px ${accentColor})` }}
            />
          )}
        </svg>
      </div>

      {/* Prominent timer readout matching video 01:18 */}
      <div className="flex items-center gap-1.5 text-sm font-mono-tabular">
        <span className="font-bold" style={{ color: '#FFFFFF' }}>
          {formatDuration(currentTime)}
        </span>
        <span style={{ color: 'rgba(255,255,255,0.45)' }}>/</span>
        <span style={{ color: 'rgba(255,255,255,0.65)' }}>{formatDuration(duration)}</span>
      </div>
    </div>
  );
};
