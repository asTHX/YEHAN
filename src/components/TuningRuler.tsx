import React, { useEffect, useRef } from 'react';
import { PUBLIC_STATIONS, STATIONS } from '../data/stations';
import {
  clampFrequency,
  computeMagneticSnap,
  FREQ_MAX,
  FREQ_MIN,
  stepInertiaPhysics,
} from '../utils/radioMath';

interface TuningRulerProps {
  frequency: number;
  isLocked: boolean;
  onFrequencyChange: (nextFreq: number) => void;
  onTickStep: () => void;
  onUserInteract: () => void;
  onTuningActiveChange?: (active: boolean) => void;
}

const PIXELS_PER_MHZ = 54; // 5.4px per 0.1 MHz tick -> crisp tactile spacing

export const TuningRuler: React.FC<TuningRulerProps> = ({
  frequency,
  isLocked,
  onFrequencyChange,
  onTickStep,
  onUserInteract,
  onTuningActiveChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const freqRef = useRef(frequency);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragMovedRef = useRef(false);
  const lastClientXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const velocityRef = useRef(0); // MHz / sec
  const snapTargetRef = useRef<number | null>(null);
  const springVelRef = useRef(0);
  const lastTickIntRef = useRef(Math.round(frequency * 10));
  const rafRef = useRef<number | null>(null);

  const onFrequencyChangeRef = useRef(onFrequencyChange);
  const onTickStepRef = useRef(onTickStep);
  const onTuningActiveChangeRef = useRef(onTuningActiveChange);
  useEffect(() => {
    onFrequencyChangeRef.current = onFrequencyChange;
    onTickStepRef.current = onTickStep;
    onTuningActiveChangeRef.current = onTuningActiveChange;
  }, [onFrequencyChange, onTickStep, onTuningActiveChange]);

  useEffect(() => {
    if (!draggingRef.current && snapTargetRef.current === null && Math.abs(velocityRef.current) < 0.01) {
      freqRef.current = frequency;
      lastTickIntRef.current = Math.round(frequency * 10);
    }
  }, [frequency]);

  const emitFreq = (next: number) => {
    const clamped = clampFrequency(next, false);
    freqRef.current = clamped;
    const tickInt = Math.round(clamped * 10);
    if (tickInt !== lastTickIntRef.current) {
      lastTickIntRef.current = tickInt;
      onTickStepRef.current();
    }
    onFrequencyChangeRef.current(clamped);
  };

  const stopPhysicsLoop = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startPhysicsLoop = () => {
    stopPhysicsLoop();
    let prev = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;

      if (draggingRef.current) {
        rafRef.current = null;
        return;
      }

      // Phase A: Inertial flick decay (weighted flywheel)
      if (snapTargetRef.current === null && Math.abs(velocityRef.current) > 0.01) {
        const res = stepInertiaPhysics(freqRef.current, velocityRef.current, dt, 5.4);
        velocityRef.current = res.velocity;
        emitFreq(res.frequency);

        // Engage crisp magnetic snap immediately once flick slows below 0.55 MHz/s inside ±0.35 MHz
        const earlySnap =
          Math.abs(res.velocity) < 0.55 ? computeMagneticSnap(res.frequency, STATIONS) : null;
        if (earlySnap) {
          velocityRef.current = 0;
          springVelRef.current = res.velocity * 0.35;
          snapTargetRef.current = earlySnap.frequency;
          rafRef.current = window.requestAnimationFrame(step);
          return;
        }

        if (res.stopped) {
          const snap = computeMagneticSnap(res.frequency, STATIONS);
          if (snap) {
            springVelRef.current = 0;
            snapTargetRef.current = snap.frequency;
          } else {
            // Settle cleanly onto nearest 0.1 MHz detent
            emitFreq(clampFrequency(res.frequency, true));
            rafRef.current = null;
            return;
          }
        }
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      // Phase B: Crisp mechanical spring snap into exact station frequency (no lingering drift!)
      if (snapTargetRef.current !== null) {
        const target = snapTargetRef.current;
        const displacement = target - freqRef.current;
        // Critically-damped / slightly snappy hardware spring (stiffness 320, damping 28)
        const accel = displacement * 320 - springVelRef.current * 28;
        springVelRef.current += accel * dt;
        const nextFreq = freqRef.current + springVelRef.current * dt;

        if (Math.abs(target - nextFreq) < 0.004 && Math.abs(springVelRef.current) < 0.08) {
          snapTargetRef.current = null;
          springVelRef.current = 0;
          emitFreq(target);
          rafRef.current = null;
          return;
        }

        emitFreq(nextFreq);
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      rafRef.current = null;
    };

    rafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => stopPhysicsLoop();
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onUserInteract();
    onTuningActiveChangeRef.current?.(true);
    stopPhysicsLoop();
    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragMovedRef.current = false;
    snapTargetRef.current = null;
    springVelRef.current = 0;
    velocityRef.current = 0;
    lastClientXRef.current = e.clientX;
    lastMoveTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    // 2px tap deadzone prevents accidental finger-lift micro-drift off 106.4 -> 106.3
    if (!dragMovedRef.current && Math.abs(e.clientX - dragStartXRef.current) < 2) {
      return;
    }
    dragMovedRef.current = true;

    const now = performance.now();
    const dx = e.clientX - lastClientXRef.current;
    const dt = Math.max(0.004, (now - lastMoveTimeRef.current) / 1000);

    // Dragging left moves dial up in frequency (physical moving tape scale)
    const deltaFreq = -dx / PIXELS_PER_MHZ;
    const nextFreq = clampFrequency(freqRef.current + deltaFreq, false);

    // Low-pass filtered instantaneous velocity for natural flick momentum
    const instVel = deltaFreq / dt;
    velocityRef.current = velocityRef.current * 0.5 + Math.max(-20, Math.min(20, instVel)) * 0.5;

    lastClientXRef.current = e.clientX;
    lastMoveTimeRef.current = now;
    emitFreq(nextFreq);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    onTuningActiveChangeRef.current?.(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }

    const timeSinceLastMove = performance.now() - lastMoveTimeRef.current;
    if (timeSinceLastMove > 75 || !dragMovedRef.current) {
      velocityRef.current = 0;
    }

    // Immediate crisp spring capture if released calmly inside ±0.35 MHz of a station
    const directSnap = computeMagneticSnap(freqRef.current, STATIONS);
    if (directSnap && Math.abs(velocityRef.current) < 1.15) {
      velocityRef.current = 0;
      springVelRef.current = 0;
      snapTargetRef.current = directSnap.frequency;
      startPhysicsLoop();
      return;
    }

    if (Math.abs(velocityRef.current) > 0.55) {
      startPhysicsLoop();
    } else {
      velocityRef.current = 0;
      if (directSnap) {
        springVelRef.current = 0;
        snapTargetRef.current = directSnap.frequency;
        startPhysicsLoop();
      } else {
        emitFreq(clampFrequency(freqRef.current, true));
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onUserInteract();
      onTuningActiveChangeRef.current?.(true);
      onTuningActiveChangeRef.current?.(false);
      stopPhysicsLoop();
      const step = e.shiftKey ? 0.5 : 0.1;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      emitFreq(clampFrequency(freqRef.current + dir * step, true));
    }
  };

  // Pre-build static ruler tick elements once (87.5 to 108.0 MHz in 0.1 MHz steps)
  const scaleWidth = (FREQ_MAX - FREQ_MIN) * PIXELS_PER_MHZ;
  const offsetPx = (frequency - FREQ_MIN) * PIXELS_PER_MHZ;

  const staticTicks = React.useMemo(() => {
    const totalSteps = Math.round((FREQ_MAX - FREQ_MIN) * 10);
    return Array.from({ length: totalSteps + 1 }, (_, idx) => {
      const freqVal = Math.round(FREQ_MIN * 10 + idx) / 10;
      const x = idx * (PIXELS_PER_MHZ / 10);
      const tenths = Math.round(freqVal * 10) % 10;
      const isWhole = tenths === 0;
      const isHalf = tenths === 5;
      const yTop = isWhole ? 18 : isHalf ? 25 : 31;

      return (
        <g key={idx}>
          <line
            x1={x}
            y1={yTop}
            x2={x}
            y2="40"
            stroke={isWhole ? '#D8D6D0' : isHalf ? '#868B90' : '#3C4248'}
            strokeWidth={isWhole ? 1.25 : 0.85}
          />
          {isWhole && (
            <text
              x={x}
              y="13"
              textAnchor="middle"
              fill="#868B90"
              fontSize="9"
              fontFamily="IBM Plex Mono, monospace"
            >
              {freqVal.toFixed(0)}
            </text>
          )}
        </g>
      );
    });
  }, []);

  return (
    <div className="relative w-full select-none">
      {/* Recessed precision tuning well */}
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="短波调频标尺"
        aria-valuemin={FREQ_MIN}
        aria-valuemax={FREQ_MAX}
        aria-valuenow={Number(frequency.toFixed(1))}
        aria-valuetext={`${frequency.toFixed(1)} 兆赫`}
        data-testid="tuning-ruler"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
        className="relative h-[58px] w-full cursor-ew-resize overflow-hidden border-y border-[#2C3136] bg-[#14171A] focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
      >
        {/* Edge depth gradient masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#111315] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#111315] to-transparent"
        />

        {/* Moving geometric tick strip centered at 50% */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 will-change-transform"
          style={{
            width: `${scaleWidth}px`,
            transform: `translate3d(${-offsetPx}px, 0, 0)`,
          }}
        >
          <svg
            width={scaleWidth}
            height="58"
            viewBox={`0 0 ${scaleWidth} 58`}
            className="block overflow-visible"
            aria-hidden="true"
          >
            {/* Baseline */}
            <line x1="0" y1="40" x2={scaleWidth} y2="40" stroke="#2C3136" strokeWidth="1" />

            {/* Memoized procedural tick marks */}
            {staticTicks}

            {/* Public station carrier notches below baseline (94.0 remains unmarked & hidden) */}
            {PUBLIC_STATIONS.map((st) => {
              const x = (st.frequency - FREQ_MIN) * PIXELS_PER_MHZ;
              const isNear = Math.abs(frequency - st.frequency) < 0.08;
              return (
                <g key={st.id}>
                  <line
                    x1={x}
                    y1="40"
                    x2={x}
                    y2="52"
                    stroke="#E05A2B"
                    strokeWidth={isNear ? 2 : 1.25}
                  />
                  <rect
                    x={x - 2}
                    y="49"
                    width="4"
                    height="4"
                    fill={isNear ? '#E05A2B' : 'none'}
                    stroke="#E05A2B"
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Fixed center sodium-orange tuning needle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 -translate-x-1/2"
        >
          <div className="mx-auto h-full w-[1.5px] bg-[#E05A2B]" />
          <div
            className={`absolute top-0 left-1/2 h-[6px] w-[7px] -translate-x-1/2 transition-opacity duration-150 ${
              isLocked ? 'bg-[#E05A2B] opacity-100' : 'bg-[#D8D6D0] opacity-75'
            }`}
            style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
          />
        </div>
      </div>
    </div>
  );
};
