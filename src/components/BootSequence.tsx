import React, { useEffect, useRef, useState } from 'react';

interface BootSequenceProps {
  onComplete: () => void;
}

export const BootSequence: React.FC<BootSequenceProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'beam' | 'ident' | 'fade'>('beam');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('ident'), 480);
    const t2 = window.setTimeout(() => setPhase('fade'), 1080);
    const t3 = window.setTimeout(() => onCompleteRef.current(), 1340);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  return (
    <div
      data-testid="boot-sequence"
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#08090A] transition-opacity duration-250 ${
        phase === 'fade' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* CRT horizontal beam expanding vertically */}
      <div
        aria-hidden="true"
        className="animate-crt-beam pointer-events-none absolute inset-x-0 top-0 bottom-0 origin-center bg-[#D8D6D0]"
      />

      {/* Brief static lines & station rooftop node identifier */}
      <div
        className={`relative z-10 flex flex-col items-center gap-2 transition-opacity duration-150 ${
          phase === 'ident' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="h-[1px] w-24 bg-[#E05A2B]" />
        <p className="font-mono-tech text-[11px] font-medium tracking-[0.26em] text-[#D8D6D0]">
          PANEL 94 // ROOFTOP NODE
        </p>
        <p className="font-mono-tech text-[10px] tracking-[0.18em] text-[#868B90]">
          LOCKING CARRIER 88.6 MHz
        </p>
      </div>

      {/* Scanline overlay during boot */}
      <div aria-hidden="true" className="crt-scanlines pointer-events-none absolute inset-0 opacity-90" />
    </div>
  );
};
