import React, { useEffect, useState } from 'react';

interface CrtPowerOverlayProps {
  onWake: () => void;
  signOffLabel?: string | null;
}

/**
 * Vintage CRT television / oscilloscope power-off sleep overlay.
 * Animates vertical collapse into a bright horizontal scanline, shrinks into
 * a burning center phosphor dot, and settles into quiet standby.
 * Tapping anywhere wakes the receiver back up.
 */
export const CrtPowerOverlay: React.FC<CrtPowerOverlayProps> = ({
  onWake,
  signOffLabel = null,
}) => {
  const [standbyReady, setStandbyReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStandbyReady(true);
    }, 640);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <button
      type="button"
      onClick={onWake}
      data-testid="crt-power-standby"
      aria-label="电台已关机休眠，轻触屏幕任意位置重新开机"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#060708] text-left focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
    >
      {/* Subtle unlit CRT phosphor scanline grain */}
      <div
        aria-hidden="true"
        className="crt-scanlines pointer-events-none absolute inset-0 opacity-30"
      />
      <div
        aria-hidden="true"
        className="crt-vignette pointer-events-none absolute inset-0 opacity-90"
      />

      {/* Phase 1 & 2: Classic CRT vertical collapse to horizontal beam -> center dot */}
      <div
        aria-hidden="true"
        className="animate-crt-collapse-beam pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#ECEAE4] shadow-[0_0_24px_rgba(216,214,208,0.9),0_0_48px_rgba(74,107,105,0.45)]"
      />
      <div
        aria-hidden="true"
        className="animate-crt-collapse-dot pointer-events-none absolute top-1/2 left-1/2 h-[8px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5F3EE] shadow-[0_0_18px_rgba(245,243,238,0.95),0_0_36px_rgba(74,107,105,0.55)]"
      />

      {/* Phase 3: Quiet standby prompt */}
      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-opacity duration-500 ${
          standbyReady ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="mb-3 flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.26em] text-[#666B70]">
          <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#E05A2B]" />
          <span>{signOffLabel ? 'PANEL 94 // 05:00 SIGN-OFF' : 'PANEL 94 // CRT STANDBY'}</span>
        </div>
        <p className="font-serif-prose text-[12.5px] tracking-[0.08em] text-[#9EA3A8]">
          {signOffLabel ?? '显像管灯丝已切断 · 轻触屏幕任意处重新开机'}
        </p>
        <span className="mt-4 border border-[#23272B] bg-[#0D0F11] px-3 py-1.5 font-mono-tech text-[9.5px] tracking-[0.18em] text-[#868B90]">
          TAP TO POWER ON
        </span>
      </div>

      {/* Bottom corner micro standby LED */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-5 bottom-5 flex items-center gap-1.5 font-mono-tech text-[8.5px] tracking-[0.2em] text-[#454A4F]"
      >
        <span>PWR</span>
        <span className="h-1.5 w-1.5 bg-[#E05A2B]/70" />
      </div>
    </button>
  );
};
