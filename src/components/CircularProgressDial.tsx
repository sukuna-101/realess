import React, { useCallback, useEffect, useRef } from 'react';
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
  playbackRate?: number;
  onSeek: (sec: number) => void;
  onCenterTap?: () => void;
}

/**
 * Iconic Circular Vinyl & Progress Ring Dial (fluid compositor-driven motion):
 * - Preserves 100% of the visual design (vinyl cover, luminous arc, glowing dot, live timer)
 * - Drives arc dashoffset + rotating thumb dot directly on SVG DOM refs via requestAnimationFrame
 *   for continuous 60/90/120Hz motion with ZERO React re-renders per frame
 * - Eliminates expensive per-frame SVG drop-shadow filters (replaced by soft layered SVG halo)
 * - Pauses rAF automatically when paused, hidden, or dragging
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
  playbackRate = 1,
  onSeek,
  onCenterTap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const knobGroupRef = useRef<SVGGElement | null>(null);
  const timeTextRef = useRef<HTMLSpanElement | null>(null);
  const draggingRef = useRef(false);

  // Playback anchor used to smoothly interpolate between coarse HTMLAudioElement timeupdate ticks
  const anchorTimeRef = useRef(currentTime);
  const anchorPerfRef = useRef(typeof performance !== 'undefined' ? performance.now() : 0);
  const lastRenderedSecRef = useRef(-1);

  const strokeWidth = 5;
  const ringGap = 14;
  const radius = size / 2 - strokeWidth - 6;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const artSize = Math.max(120, (radius - ringGap) * 2);

  const applyVisualRatio = useCallback(
    (sec: number) => {
      const safeDur = duration > 0 ? duration : 0;
      const clamped = safeDur > 0 ? Math.max(0, Math.min(safeDur, sec)) : 0;
      const ratio = safeDur > 0 ? clamped / safeDur : 0;
      const dashOffset = circumference * (1 - ratio);
      const deg = ratio * 360;

      if (progressCircleRef.current) {
        progressCircleRef.current.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
      }
      if (knobGroupRef.current) {
        knobGroupRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} ${center} ${center})`);
      }
      const wholeSec = Math.floor(clamped);
      if (timeTextRef.current && wholeSec !== lastRenderedSecRef.current) {
        lastRenderedSecRef.current = wholeSec;
        timeTextRef.current.textContent = formatDuration(clamped);
      }
    },
    [center, circumference, duration]
  );

  // Sync anchor softly with real audio time without jumping backwards on tiny tick jitter
  useEffect(() => {
    const now = performance.now();
    const predicted =
      isPlaying && !draggingRef.current
        ? anchorTimeRef.current + ((now - anchorPerfRef.current) / 1000) * playbackRate
        : anchorTimeRef.current;

    const drift = Math.abs(currentTime - predicted);
    if (!isPlaying || draggingRef.current || drift > 0.35 || currentTime < 0.25) {
      anchorTimeRef.current = currentTime;
      anchorPerfRef.current = now;
      applyVisualRatio(currentTime);
    } else if (drift > 0.04) {
      // Gently pull anchor halfway toward true audio clock to stay locked without visible snap
      anchorTimeRef.current = predicted + (currentTime - predicted) * 0.45;
      anchorPerfRef.current = now;
    }
  }, [applyVisualRatio, currentTime, isPlaying, playbackRate]);

  // Smooth display-native rAF interpolation loop (pauses cleanly when idle or tab/app hidden)
  useEffect(() => {
    applyVisualRatio(anchorTimeRef.current);
    if (!isPlaying || duration <= 0 || disabled) return;

    let rafId = 0;
    const tick = (now: number) => {
      if (!document.hidden && !draggingRef.current) {
        const elapsedSec = ((now - anchorPerfRef.current) / 1000) * playbackRate;
        const nextSec = Math.min(duration, Math.max(0, anchorTimeRef.current + elapsedSec));
        applyVisualRatio(nextSec);
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        anchorPerfRef.current = performance.now();
        anchorTimeRef.current = currentTime;
        applyVisualRatio(currentTime);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [applyVisualRatio, currentTime, disabled, duration, isPlaying, playbackRate]);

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
      const nextSec = nextRatio * duration;
      anchorTimeRef.current = nextSec;
      anchorPerfRef.current = performance.now();
      applyVisualRatio(nextSec);
      onSeek(nextSec);
    },
    [applyVisualRatio, disabled, duration, onSeek]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || !duration) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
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
    if (!draggingRef.current) return;
    draggingRef.current = false;
    anchorPerfRef.current = performance.now();
  };

  const initialRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const initialDashOffset = circumference * (1 - initialRatio);
  const initialDeg = initialRatio * 360;

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <div
        ref={containerRef}
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        {/* Subtle outer aura glow (static GPU layer — opacity transition only) */}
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

        {/* Interactive Progress Ring Overlay — updated directly via rAF refs */}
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
          {/* Luminous outer arc halo (cheap stroke opacity, zero filter rasterization) */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth + 4}
            strokeOpacity={isPlaying ? 0.14 : 0.05}
            transform={`rotate(-90 ${center} ${center})`}
          />
          {/* Progress arc */}
          <circle
            ref={progressCircleRef}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={initialDashOffset}
            transform={`rotate(-90 ${center} ${center})`}
          />
          {/* Draggable thumb knob rotated around dial center via pure SVG transform */}
          {duration > 0 && (
            <g ref={knobGroupRef} transform={`rotate(${initialDeg.toFixed(2)} ${center} ${center})`}>
              {/* Soft halo replacing expensive SVG drop-shadow filter */}
              <circle
                cx={center}
                cy={center - radius}
                r={12}
                fill={accentColor}
                fillOpacity={0.28}
              />
              <circle
                cx={center}
                cy={center - radius}
                r={7.5}
                fill="#FFFFFF"
                stroke={accentColor}
                strokeWidth={3}
                className="cursor-grab active:cursor-grabbing"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Prominent timer readout — updated directly on whole-second changes */}
      <div className="flex items-center gap-1.5 text-sm font-mono-tabular">
        <span ref={timeTextRef} className="font-bold" style={{ color: '#FFFFFF' }}>
          {formatDuration(currentTime)}
        </span>
        <span style={{ color: 'rgba(255,255,255,0.45)' }}>/</span>
        <span style={{ color: 'rgba(255,255,255,0.65)' }}>{formatDuration(duration)}</span>
      </div>
    </div>
  );
};
