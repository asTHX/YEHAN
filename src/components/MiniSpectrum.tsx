import React, { useEffect, useRef } from 'react';
import { radioEngine } from '../audio/radioEngine';

interface MiniSpectrumProps {
  signal: number;
  isHiddenLock?: boolean;
}

const BAND_COUNT = 16;

/**
 * Compact industrial FFT audio spectrum micro-screen ("音频频谱微型屏").
 * Renders 16 frequency bands + falling sodium-orange peak-hold caps directly
 * onto a DPR-capped 2D canvas without triggering React re-renders.
 */
export const MiniSpectrum: React.FC<MiniSpectrumProps> = ({
  signal,
  isHiddenLock = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const signalRef = useRef(signal);
  const hiddenRef = useRef(isHiddenLock);

  useEffect(() => {
    signalRef.current = signal;
    hiddenRef.current = isHiddenLock;
  }, [signal, isHiddenLock]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = 128;
    const height = 24;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const smoothed = new Float32Array(BAND_COUNT);
    const peaks = new Float32Array(BAND_COUNT);
    let rafId = 0;
    let lastDraw = 0;

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render);
      // Throttle smoothly to ~30fps for zero overhead alongside main Canvas
      if (now - lastDraw < 32) return;
      lastDraw = now;

      const t = now / 1000;
      const bands = radioEngine.getSpectrumBands(BAND_COUNT, t);
      const isHidden = hiddenRef.current;

      // Dark recessed glass background
      ctx.fillStyle = '#0D1012';
      ctx.fillRect(0, 0, width, height);

      // Faint CRT phosphor reference gridlines
      ctx.strokeStyle = isHidden ? 'rgba(216,214,208,0.08)' : 'rgba(74,107,105,0.18)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.stroke();

      const padX = 3;
      const gap = 2;
      const barW = (width - padX * 2 - gap * (BAND_COUNT - 1)) / BAND_COUNT;
      const usableH = height - 4;

      for (let i = 0; i < BAND_COUNT; i++) {
        const target = Math.min(1, Math.max(0.03, bands[i] || 0.03));
        smoothed[i] += (target - smoothed[i]) * (target > smoothed[i] ? 0.52 : 0.22);

        if (smoothed[i] >= peaks[i]) {
          peaks[i] = smoothed[i];
        } else {
          peaks[i] = Math.max(smoothed[i], peaks[i] - 0.028);
        }

        const x = padX + i * (barW + gap);
        const barH = Math.max(1.5, smoothed[i] * usableH);
        const y = height - 2 - barH;

        // Segmented VFD bar look
        ctx.fillStyle = isHidden
          ? 'rgba(216, 214, 208, 0.84)'
          : smoothed[i] > 0.72
            ? '#D8D6D0'
            : 'rgba(182, 198, 194, 0.72)';
        ctx.fillRect(x, y, barW, barH);

        // Micro phosphor base foot
        if (!isHidden) {
          ctx.fillStyle = 'rgba(74, 107, 105, 0.55)';
          ctx.fillRect(x, height - 3.5, barW, 1.5);
        }

        // Falling peak-hold cap
        const peakY = Math.max(1.5, height - 2 - peaks[i] * usableH - 1.5);
        ctx.fillStyle = peaks[i] > 0.56 ? '#E05A2B' : '#868B90';
        ctx.fillRect(x, peakY, barW, 1.5);
      }

      // Subtle horizontal scanline cut every 3px
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let sy = 1; sy < height; sy += 3) {
        ctx.fillRect(0, sy, width, 1);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      data-testid="mini-spectrum"
      className="flex flex-col items-end"
      aria-label={`实时音频频谱微型屏，当前信号 ${Math.round(signal * 100)}%`}
    >
      <div className="mb-1 flex w-[128px] items-center justify-between font-mono-tech text-[8px] tracking-[0.14em] text-[#868B90]">
        <span>SPEC 16B</span>
        <span className={isHiddenLock ? 'text-[#E05A2B]' : 'text-[#D8D6D0]'}>
          {isHiddenLock ? 'CIPHER' : `SIG ${Math.round(signal * 100)}%`}
        </span>
      </div>
      <div className="border border-[#2C3136] bg-[#0D1012] p-[1px]">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="block h-[24px] w-[128px]"
        />
      </div>
    </div>
  );
};
