import React, { useEffect, useRef } from 'react';
import { radioEngine } from '../audio/radioEngine';

interface VuMeterProps {
  signal: number;
  compact?: boolean;
}

const VU_SEGMENTS = 16;

/**
 * Self-contained analog VU bar meter.
 * Updates DOM bar styles directly via refs so parent Tuner & SVG ruler
 * never suffer unnecessary React re-renders.
 */
export const VuMeter: React.FC<VuMeterProps> = ({ signal, compact = false }) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const level = radioEngine.getVuLevel(performance.now() / 1000);
      const activeBars = Math.round(level * VU_SEGMENTS);
      for (let i = 0; i < VU_SEGMENTS; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const lit = i < activeBars;
        const isPeak = i >= VU_SEGMENTS - 3;
        el.style.backgroundColor = lit
          ? isPeak
            ? '#E05A2B'
            : '#D8D6D0'
          : '#262B30';
      }
    }, 95);

    return () => window.clearInterval(id);
  }, []);

  if (compact) {
    return (
      <div
        aria-hidden="true"
        className="flex h-[8px] w-[130px] items-end gap-[2px] border border-[#2C3136] bg-[#14171A] px-1 py-[1.5px]"
      >
        {Array.from({ length: VU_SEGMENTS }, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              barRefs.current[i] = el;
            }}
            className="block h-full flex-1 bg-[#262B30]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end pb-1">
      <div className="mb-1 flex items-center gap-1.5 font-mono-tech text-[8.5px] tracking-[0.14em] text-[#868B90]">
        <span>VU LEVEL</span>
        <span className="text-[#D8D6D0]">{Math.round(signal * 100)}%</span>
      </div>
      <div
        aria-hidden="true"
        className="flex h-[14px] items-end gap-[2.5px] border border-[#2C3136] bg-[#16191C] px-1.5 py-[2px]"
      >
        {Array.from({ length: VU_SEGMENTS }, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              barRefs.current[i] = el;
            }}
            className="block h-full w-[3.5px] bg-[#262B30]"
          />
        ))}
      </div>
    </div>
  );
};
