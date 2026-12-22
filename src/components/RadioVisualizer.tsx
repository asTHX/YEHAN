import React, { useEffect, useRef } from 'react';
import { VisualizerMode } from '../data/stations';
import { radioEngine } from '../audio/radioEngine';
import { getFilmGrainDataUrl } from '../utils/grainTexture';

interface RadioVisualizerProps {
  mode: VisualizerMode;
  signal: number; // 0..1
  isLocked: boolean;
  lockFlashNonce: number;
  parallaxX: number; // -1..1
  parallaxY: number; // -1..1
}

interface SnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  alpha: number;
  inertia: number;
}

interface WindowCell {
  col: number;
  row: number;
  lit: boolean;
  warm: boolean;
  phase: number;
  speed: number;
  baseAlpha: number;
  nextToggleAt: number;
}

interface RadarBlip {
  x: number;
  y: number;
  angle: number;
  label: string;
  intensity: number;
}

interface CipherColumn {
  x: number;
  y: number;
  speed: number;
  chars: string[];
  accentRow: number;
}

// Fast smooth 2D trigonometric field for real-time marching-squares contour topography
function topoField(x: number, y: number, t: number): number {
  const v1 = Math.sin(x * 1.45 + t * 0.28) * Math.cos(y * 1.35 - t * 0.21);
  const v2 = Math.sin((x * 0.85 - y * 1.15) * 1.6 + t * 0.16) * 0.55;
  const v3 = Math.cos(Math.hypot(x - 0.5 + Math.sin(t * 0.12) * 0.35, y - 0.5) * 3.1 - t * 0.22) * 0.45;
  return (v1 + v2 + v3) * 0.5;
}

const CIPHER_POOL = '0123456789ABCDEF94-/:+░▒';

export const RadioVisualizer: React.FC<RadioVisualizerProps> = ({
  mode,
  signal,
  isLocked,
  lockFlashNonce,
  parallaxX,
  parallaxY,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainUrl = getFilmGrainDataUrl();

  const stateRef = useRef({
    mode,
    signal,
    isLocked,
    parallaxX,
    parallaxY,
    smoothPx: 0,
    smoothPy: 0,
    lockFlash: 0,
    lockRecoil: 0,
    smoothBass: 0,
    smoothMorse: 0,
  });

  useEffect(() => {
    stateRef.current.mode = mode;
    stateRef.current.signal = signal;
    stateRef.current.isLocked = isLocked;
    stateRef.current.parallaxX = parallaxX;
    stateRef.current.parallaxY = parallaxY;
  }, [mode, signal, isLocked, parallaxX, parallaxY]);

  useEffect(() => {
    if (lockFlashNonce > 0) {
      stateRef.current.lockFlash = 1;
      stateRef.current.lockRecoil = 1;
    }
  }, [lockFlashNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const scratch = document.createElement('canvas');
    const sCtx = scratch.getContext('2d', { alpha: false });

    let width = 360;
    let height = 360;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, Math.floor(rect.width));
      height = Math.max(120, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      scratch.width = canvas.width;
      scratch.height = canvas.height;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // --- Channel 1 (88.6) Enhanced Multi-Depth Snow & Inertial Wind State ---
    const snow: SnowParticle[] = Array.from({ length: 150 }, (_, i) => {
      const depth = 0.28 + ((i * 37) % 100) / 100 * 1.1;
      return {
        x: Math.random(),
        y: Math.random(),
        vx: -0.05 - depth * 0.13,
        vy: 0.11 + depth * 0.24,
        size: depth > 1.05 ? 2.2 : depth > 0.72 ? 1.5 : 1.0,
        depth,
        alpha: 0.12 + depth * 0.42,
        inertia: 0.6 + (i % 5) * 0.18,
      };
    });

    // --- Channel 2 (91.4) Lissajous Phosphor Persistence History ---
    const lissajousHistory: Array<{ phase: number; ampX: number; ampY: number; bass: number }> = [];

    // --- Channel 3 (96.2) Permafrost Radar Blips ---
    const radarBlips: RadarBlip[] = [
      { x: 0.28, y: 0.34, angle: 0, label: '41.8N 1024hPa', intensity: 0 },
      { x: 0.71, y: 0.29, angle: 0, label: 'SLAG-03 +2.1C', intensity: 0 },
      { x: 0.64, y: 0.68, angle: 0, label: 'FROST 118CM', intensity: 0 },
      { x: 0.33, y: 0.66, angle: 0, label: 'N-NODE 96.2', intensity: 0 },
    ].map((b) => ({
      ...b,
      angle: Math.atan2(b.y - 0.5, b.x - 0.5),
    }));

    // --- Channel 4 (102.8) Prefab Facade Windows ---
    const cols = 12;
    const rows = 9;
    const windows: WindowCell[] = [];
    const initialLitSet = new Set(['2-2', '7-3', '4-5', '9-6', '5-2', '10-4']);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const key = `${c}-${r}`;
        const lit = initialLitSet.has(key);
        windows.push({
          col: c,
          row: r,
          lit,
          warm: (c + r) % 3 !== 0,
          phase: (c * 1.7 + r * 2.3) % (Math.PI * 2),
          speed: 0.55 + ((c * 13 + r * 7) % 10) * 0.12,
          baseAlpha: lit ? 0.58 + ((c * 5) % 3) * 0.12 : 0,
          nextToggleAt: 6 + ((c * 19 + r * 31) % 24),
        });
      }
    }

    const windStreaks = Array.from({ length: 38 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      len: 18 + (i % 5) * 12,
      speed: 0.32 + (i % 4) * 0.12,
      alpha: 0.08 + (i % 3) * 0.05,
    }));

    // --- Channel 6 (94.0 Hidden) Number Station Cipher Columns & Expanding Pulse Rings ---
    const cipherCols: CipherColumn[] = Array.from({ length: 18 }, (_, i) => ({
      x: (i + 0.5) / 18,
      y: Math.random(),
      speed: 0.24 + ((i * 29) % 11) * 0.045,
      chars: Array.from({ length: 16 }, (__, k) => CIPHER_POOL[(i * 7 + k * 13) % CIPHER_POOL.length]),
      accentRow: (i * 5) % 16,
    }));
    const pulseRings: Array<{ r: number; alpha: number }> = [];
    let prevMorseHigh = false;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    // 1) 88.6 MHz · NIGHT SHIFT (Enhanced Multi-Depth Snow + Inertial Wind + Optical Sodium Streaks)
    const renderNightShift = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0A0C0E');
      bg.addColorStop(0.58, '#131619');
      bg.addColorStop(1, '#1A1D20');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Far cooling-tower structural silhouettes (minimal geometric rectangles in deep fog)
      const horizonY = h * 0.72 + py * 8;
      c.fillStyle = 'rgba(22, 26, 30, 0.75)';
      c.fillRect(w * 0.09 + px * 4, horizonY - h * 0.16, w * 0.11, h * 0.16);
      c.fillRect(w * 0.23 + px * 4, horizonY - h * 0.12, w * 0.08, h * 0.12);
      c.fillRect(w * 0.64 + px * 5, horizonY - h * 0.19, w * 0.14, h * 0.19);

      // Subtle architectural power-plant cooling vapor haze
      c.save();
      for (let i = 0; i < 3; i++) {
        const driftX = ((t * (7 + i * 3) + i * 130) % (w + 180)) - 90 + px * 10;
        const plumeY = h * (0.28 + i * 0.12) + py * 6;
        const plumeR = w * 0.36;
        const plumeGrad = c.createRadialGradient(driftX, plumeY, 10, driftX, plumeY, plumeR);
        plumeGrad.addColorStop(0, 'rgba(134, 139, 144, 0.09)');
        plumeGrad.addColorStop(1, 'rgba(17, 19, 21, 0)');
        c.fillStyle = plumeGrad;
        c.fillRect(driftX - plumeR, plumeY - plumeR, plumeR * 2, plumeR * 2);
      }
      c.restore();

      c.strokeStyle = 'rgba(44, 49, 54, 0.7)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, horizonY);
      c.lineTo(w, horizonY);
      c.stroke();

      // Breathing vertically-streaked sodium-vapor lamp pillars with optical anamorphic flare
      const lamps = [
        { x: 0.18, y: 0.44, scale: 0.72, freq: 0.7, phase: 0.2 },
        { x: 0.46, y: 0.37, scale: 1.08, freq: 0.52, phase: 1.9 },
        { x: 0.74, y: 0.46, scale: 0.86, freq: 0.85, phase: 3.4 },
        { x: 0.89, y: 0.54, scale: 0.58, freq: 0.63, phase: 4.8 },
      ];

      lamps.forEach((lamp) => {
        const lx = lamp.x * w + px * (15 * lamp.scale);
        const ly = lamp.y * h + py * (9 * lamp.scale);
        const breath = 0.72 + 0.28 * Math.sin(t * lamp.freq + lamp.phase) + 0.04 * Math.sin(t * 7.3 + lamp.phase);

        const pillarH = h * 0.7 * lamp.scale;
        const pillarW = 48 * lamp.scale;
        const streakGrad = c.createLinearGradient(lx, ly - pillarH * 0.36, lx, ly + pillarH * 0.76);
        streakGrad.addColorStop(0, 'rgba(224, 90, 43, 0)');
        streakGrad.addColorStop(0.32, `rgba(224, 90, 43, ${(0.22 * breath).toFixed(3)})`);
        streakGrad.addColorStop(0.55, `rgba(224, 90, 43, ${(0.12 * breath).toFixed(3)})`);
        streakGrad.addColorStop(1, 'rgba(224, 90, 43, 0)');

        c.fillStyle = streakGrad;
        c.fillRect(lx - pillarW * 0.5, ly - pillarH * 0.36, pillarW, pillarH * 1.12);

        // Subtle horizontal optical wet-glass anamorphic streak
        const hFlareW = 64 * lamp.scale;
        const hFlare = c.createLinearGradient(lx - hFlareW, ly, lx + hFlareW, ly);
        hFlare.addColorStop(0, 'rgba(224, 90, 43, 0)');
        hFlare.addColorStop(0.5, `rgba(232, 130, 76, ${(0.18 * breath).toFixed(3)})`);
        hFlare.addColorStop(1, 'rgba(224, 90, 43, 0)');
        c.fillStyle = hFlare;
        c.fillRect(lx - hFlareW, ly - 1.5, hFlareW * 2, 3);

        c.fillStyle = `rgba(224, 112, 64, ${(0.18 * breath).toFixed(3)})`;
        c.fillRect(lx - 1.5, ly - pillarH * 0.16, 3, pillarH * 0.64);

        const haloR = 46 * lamp.scale;
        const halo = c.createRadialGradient(lx, ly, 1, lx, ly, haloR);
        halo.addColorStop(0, `rgba(242, 168, 120, ${(0.62 * breath).toFixed(3)})`);
        halo.addColorStop(0.28, `rgba(224, 90, 43, ${(0.3 * breath).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(224, 90, 43, 0)');
        c.fillStyle = halo;
        c.fillRect(lx - haloR, ly - haloR, haloR * 2, haloR * 2);

        c.fillStyle = `rgba(242, 224, 206, ${(0.84 * breath).toFixed(3)})`;
        c.fillRect(lx - 2.3, ly - 1.2, 4.6, 2.4);
      });

      // Halftone micro-dot band on wet tarmac below horizon
      c.fillStyle = 'rgba(216, 214, 208, 0.05)';
      const step = 10;
      for (let gy = Math.floor(horizonY); gy < h; gy += step) {
        for (let gx = gy % 20 === 0 ? 0 : 5; gx < w; gx += step) {
          c.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      // Inertial diagonal snow & sleet particles with wind gust drift
      const windGust = 1 + 0.34 * Math.sin(t * 0.45) + 0.14 * Math.sin(t * 1.35);
      c.lineCap = 'round';
      for (let i = 0; i < snow.length; i++) {
        const p = snow[i];
        const targetVx = (-0.055 - p.depth * 0.13) * windGust;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 2.2 * p.inertia);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -0.06) p.x += 1.12;
        if (p.y > 1.06) {
          p.y -= 1.12;
          p.x = Math.random() * 1.16;
        }

        const sx = p.x * w + px * (18 * p.depth);
        const sy = p.y * h + py * (11 * p.depth);

        if (p.depth > 0.85) {
          c.strokeStyle = `rgba(216, 214, 208, ${p.alpha.toFixed(3)})`;
          c.lineWidth = p.size * 0.65;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + p.vx * 34, sy + p.vy * 26);
          c.stroke();
        } else {
          c.fillStyle = `rgba(216, 214, 208, ${p.alpha.toFixed(3)})`;
          c.fillRect(sx, sy, p.size, p.size);
        }
      }
    };

    // 2) 91.4 MHz · CONCRETE ECHO (Live Web Audio AnalyserNode Bass-Reactive Tunnel & Lissajous Scope!)
    const renderConcreteEcho = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      px: number,
      py: number,
      bass: number
    ) => {
      c.fillStyle = '#0B0E0F';
      c.fillRect(0, 0, w, h);

      const cx = w * 0.5 + px * 13;
      const cy = h * 0.5 + py * 10;

      // Optical CRT phosphor underglow driven directly by real-time AnalyserNode low-end energy
      const glowR = Math.min(w, h) * (0.46 + bass * 0.12);
      const underGlow = c.createRadialGradient(cx, cy, 6, cx, cy, glowR);
      underGlow.addColorStop(0, `rgba(74, 107, 105, ${(0.22 + bass * 0.24).toFixed(3)})`);
      underGlow.addColorStop(0.55, `rgba(74, 107, 105, ${(0.06 + bass * 0.08).toFixed(3)})`);
      underGlow.addColorStop(1, 'rgba(11, 14, 15, 0)');
      c.fillStyle = underGlow;
      c.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);

      // Monochrome perspective rectangular concrete tunnel pulsing to live bass energy
      const ringCount = 13;
      const travel = (t * 0.36) % 1;
      for (let i = 0; i < ringCount; i++) {
        const z = (i + travel) / ringCount;
        const scale = Math.pow(z, 1.82) * (1 + bass * 0.085);
        const rw = w * 1.08 * scale;
        const rh = h * 1.04 * scale;
        const rx = cx - rw * 0.5 - px * (1 - z) * 16;
        const ry = cy - rh * 0.5 - py * (1 - z) * 11;

        const alpha = Math.min(0.68, z * 0.34 + bass * 0.28 * z);
        c.strokeStyle =
          bass > 0.55 && i >= ringCount - 3
            ? `rgba(216, 214, 208, ${(alpha * 0.85).toFixed(3)})`
            : `rgba(134, 139, 144, ${alpha.toFixed(3)})`;
        c.lineWidth = z > 0.72 ? 1.2 + bass * 0.6 : 0.75;
        c.strokeRect(rx, ry, rw, rh);
      }

      // Perspective corner diagonals
      c.strokeStyle = 'rgba(44, 49, 54, 0.55)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(cx, cy);
      c.moveTo(w, 0);
      c.lineTo(cx, cy);
      c.moveTo(0, h);
      c.lineTo(cx, cy);
      c.moveTo(w, h);
      c.lineTo(cx, cy);
      c.stroke();

      // Calibrated oscilloscope graticule axes
      c.strokeStyle = 'rgba(74, 107, 105, 0.34)';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(w * 0.09, cy);
      c.lineTo(w * 0.91, cy);
      c.moveTo(cx, h * 0.11);
      c.lineTo(cx, h * 0.89);
      c.stroke();

      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const tx = cx + i * (w * 0.072);
        const ty = cy + i * (h * 0.068);
        c.beginPath();
        c.moveTo(tx, cy - 3);
        c.lineTo(tx, cy + 3);
        c.moveTo(cx - 3, ty);
        c.lineTo(cx + 3, ty);
        c.stroke();
      }

      // Push bass-modulated Lissajous state into optical phosphor trail buffer
      const phase = t * 0.48 + bass * 0.35;
      const ampX = Math.min(w, h) * (0.29 + bass * 0.085);
      const ampY = Math.min(w, h) * (0.25 + bass * 0.075);
      lissajousHistory.push({ phase, ampX, ampY, bass });
      if (lissajousHistory.length > 8) {
        lissajousHistory.shift();
      }

      for (let hIdx = 0; hIdx < lissajousHistory.length; hIdx++) {
        const snap = lissajousHistory[hIdx];
        const ageNorm = (hIdx + 1) / lissajousHistory.length;
        const isFront = hIdx === lissajousHistory.length - 1;

        c.beginPath();
        const steps = 148;
        for (let s = 0; s <= steps; s++) {
          const a = (s / steps) * Math.PI * 2;
          const x = cx + Math.sin(3 * a + snap.phase) * snap.ampX;
          const y = cy + Math.sin(2 * a + Math.sin(snap.phase * 0.5) * (0.45 + snap.bass * 0.25)) * snap.ampY;
          if (s === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }

        if (isFront) {
          c.strokeStyle = `rgba(74, 107, 105, ${(0.5 + bass * 0.28).toFixed(3)})`;
          c.lineWidth = 4.8 + bass * 2.4;
          c.stroke();
          c.strokeStyle = 'rgba(216, 214, 208, 0.94)';
          c.lineWidth = 1.45;
          c.stroke();
        } else {
          c.strokeStyle = `rgba(74, 107, 105, ${(ageNorm * 0.26).toFixed(3)})`;
          c.lineWidth = 1.05;
          c.stroke();
        }
      }

      // Secondary phase-locked harmonic trace reacting to bass surge
      c.beginPath();
      for (let s = 0; s <= 104; s++) {
        const a = (s / 104) * Math.PI * 2;
        const x = cx + Math.sin(2 * a - t * 0.31) * (ampX * (0.5 + bass * 0.14));
        const y = cy + Math.sin(5 * a + t * 0.22) * (ampY * (0.5 + bass * 0.14));
        if (s === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = `rgba(224, 90, 43, ${(0.3 + bass * 0.42).toFixed(3)})`;
      c.lineWidth = 1 + bass * 0.5;
      c.stroke();
    };

    // 3) 96.2 MHz · PERMAFROST MET (Contour Topography + Rotating Radar + Optical Blips)
    const renderPermafrostMet = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      c.fillStyle = '#0F1214';
      c.fillRect(0, 0, w, h);

      const gxCount = 22;
      const gyCount = 16;
      const cellW = w / gxCount;
      const cellH = h / gyCount;

      const grid: number[][] = new Array(gyCount + 1);
      for (let j = 0; j <= gyCount; j++) {
        grid[j] = new Array(gxCount + 1);
        for (let i = 0; i <= gxCount; i++) {
          const nx = (i / gxCount) * 3.1 + px * 0.16;
          const ny = (j / gyCount) * 2.5 + py * 0.16;
          grid[j][i] = topoField(nx, ny, t);
        }
      }

      const levels = [-0.54, -0.26, 0.02, 0.3, 0.56];
      c.lineWidth = 0.95;

      for (let lIdx = 0; lIdx < levels.length; lIdx++) {
        const level = levels[lIdx];
        const isMajor = lIdx === 2 || lIdx === 4;
        c.strokeStyle = isMajor ? 'rgba(134, 139, 144, 0.38)' : 'rgba(74, 107, 105, 0.28)';
        c.beginPath();

        for (let j = 0; j < gyCount; j++) {
          for (let i = 0; i < gxCount; i++) {
            const v0 = grid[j][i];
            const v1 = grid[j][i + 1];
            const v2 = grid[j + 1][i + 1];
            const v3 = grid[j + 1][i];

            const x0 = i * cellW;
            const y0 = j * cellH;

            const pts: Array<[number, number]> = [];
            const interp = (a: number, b: number) => {
              const denom = b - a;
              return Math.abs(denom) < 1e-5 ? 0.5 : (level - a) / denom;
            };

            if ((v0 < level) !== (v1 < level)) pts.push([x0 + interp(v0, v1) * cellW, y0]);
            if ((v1 < level) !== (v2 < level)) pts.push([x0 + cellW, y0 + interp(v1, v2) * cellH]);
            if ((v2 < level) !== (v3 < level)) pts.push([x0 + (1 - interp(v2, v3)) * cellW, y0 + cellH]);
            if ((v3 < level) !== (v0 < level)) pts.push([x0, y0 + (1 - interp(v3, v0)) * cellH]);

            if (pts.length >= 2) {
              c.moveTo(pts[0][0], pts[0][1]);
              c.lineTo(pts[1][0], pts[1][1]);
              if (pts.length === 4) {
                c.moveTo(pts[2][0], pts[2][1]);
                c.lineTo(pts[3][0], pts[3][1]);
              }
            }
          }
        }
        c.stroke();
      }

      const cx = w * 0.5 + px * 12;
      const cy = h * 0.5 + py * 9;
      const maxR = Math.min(w, h) * 0.44;

      c.strokeStyle = 'rgba(134, 139, 144, 0.22)';
      c.lineWidth = 0.85;
      [0.33, 0.66, 1.0].forEach((rFrac) => {
        c.beginPath();
        c.arc(cx, cy, maxR * rFrac, 0, Math.PI * 2);
        c.stroke();
      });

      for (let d = 0; d < 36; d++) {
        const ang = (d / 36) * Math.PI * 2;
        const rIn = d % 3 === 0 ? maxR - 6 : maxR - 3;
        c.beginPath();
        c.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        c.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
        c.stroke();
      }

      const sweepAngle = (t * 0.92) % (Math.PI * 2) - Math.PI;
      const trailArc = 0.82;
      const slices = 8;
      for (let s = 0; s < slices; s++) {
        const frac = s / slices;
        const a0 = sweepAngle - frac * trailArc;
        const a1 = sweepAngle - ((s + 1) / slices) * trailArc;
        c.fillStyle = `rgba(74, 107, 105, ${((1 - frac) * 0.19).toFixed(3)})`;
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, maxR, a1, a0);
        c.closePath();
        c.fill();
      }

      c.strokeStyle = 'rgba(216, 214, 208, 0.82)';
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR);
      c.stroke();

      c.font = '500 9px "IBM Plex Mono", monospace';
      radarBlips.forEach((blip) => {
        let diff = sweepAngle - blip.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        if (Math.abs(diff) < 0.09) {
          blip.intensity = 1;
        } else {
          blip.intensity = Math.max(0.12, blip.intensity - dt * 0.34);
        }

        const bx = blip.x * w + px * 15;
        const by = blip.y * h + py * 11;
        const alpha = blip.intensity;

        // Subtle optical echo ring right after radar sweep hit
        if (alpha > 0.55) {
          c.strokeStyle = `rgba(224, 90, 43, ${((alpha - 0.55) * 0.9).toFixed(3)})`;
          c.lineWidth = 0.9;
          c.beginPath();
          c.arc(bx, by, (1 - alpha) * 26 + 4, 0, Math.PI * 2);
          c.stroke();
        }

        c.strokeStyle =
          alpha > 0.65
            ? `rgba(224, 90, 43, ${alpha.toFixed(3)})`
            : `rgba(216, 214, 208, ${(alpha * 0.75).toFixed(3)})`;
        c.lineWidth = 1;

        c.beginPath();
        c.moveTo(bx - 6, by);
        c.lineTo(bx + 6, by);
        c.moveTo(bx, by - 6);
        c.lineTo(bx, by + 6);
        c.stroke();

        c.fillStyle = `rgba(216, 214, 208, ${(alpha * 0.75).toFixed(3)})`;
        c.fillText(blip.label, bx + 8, by + 3);
      });
    };

    // 4) 102.8 MHz · AFTER LIGHTS (Monumental Prefab Facade + Warm Flicker + Depth Snow Streaks)
    const renderAfterLights = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      c.fillStyle = '#0D0F11';
      c.fillRect(0, 0, w, h);

      const padX = w * 0.07;
      const padY = h * 0.08;
      const gridW = w - padX * 2;
      const gridH = h - padY * 2;
      const cellW = gridW / cols;
      const cellH = gridH / rows;

      const shiftX = px * 13;
      const shiftY = py * 9;

      c.fillStyle = '#15181B';
      c.fillRect(padX - 10 + shiftX * 0.6, padY - 10 + shiftY * 0.6, gridW + 20, gridH + 20);

      // Prefab concrete panel expansion joints
      c.strokeStyle = '#0A0C0E';
      c.lineWidth = 1.6;
      for (let r = 0; r <= rows; r++) {
        const y = padY + r * cellH + shiftY * 0.6;
        c.beginPath();
        c.moveTo(padX - 10 + shiftX * 0.6, y);
        c.lineTo(padX + gridW + 10 + shiftX * 0.6, y);
        c.stroke();
      }
      for (let col = 0; col <= cols; col += 2) {
        const x = padX + col * cellW + shiftX * 0.6;
        c.beginPath();
        c.moveTo(x, padY - 10 + shiftY * 0.6);
        c.lineTo(x, padY + gridH + 10 + shiftY * 0.6);
        c.stroke();
      }

      for (let i = 0; i < windows.length; i++) {
        const win = windows[i];
        if (t > win.nextToggleAt) {
          win.nextToggleAt = t + 8 + Math.random() * 18;
          const litCount = windows.reduce((acc, item) => acc + (item.lit ? 1 : 0), 0);
          if (win.lit && litCount > 4 && Math.random() < 0.45) {
            win.lit = false;
          } else if (!win.lit && litCount < 8 && Math.random() < 0.06) {
            win.lit = true;
            win.baseAlpha = 0.55 + Math.random() * 0.3;
          }
        }

        const wx = padX + win.col * cellW + cellW * 0.22 + shiftX * 0.78;
        const wy = padY + win.row * cellH + cellH * 0.22 + shiftY * 0.78;
        const ww = cellW * 0.56;
        const wh = cellH * 0.58;

        c.fillStyle = '#0B0D0F';
        c.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

        if (win.lit) {
          const flicker =
            0.84 +
            0.12 * Math.sin(t * win.speed + win.phase) +
            0.04 * Math.sin(t * 11.4 + win.phase);
          const alpha = Math.min(0.95, win.baseAlpha * flicker);

          const spillR = Math.max(ww, wh) * 2.05;
          const spill = c.createRadialGradient(
            wx + ww * 0.5,
            wy + wh * 0.5,
            2,
            wx + ww * 0.5,
            wy + wh * 0.5,
            spillR
          );
          if (win.warm) {
            spill.addColorStop(0, `rgba(224, 90, 43, ${(alpha * 0.36).toFixed(3)})`);
            spill.addColorStop(1, 'rgba(224, 90, 43, 0)');
          } else {
            spill.addColorStop(0, `rgba(216, 214, 208, ${(alpha * 0.24).toFixed(3)})`);
            spill.addColorStop(1, 'rgba(216, 214, 208, 0)');
          }
          c.fillStyle = spill;
          c.fillRect(wx + ww * 0.5 - spillR, wy + wh * 0.5 - spillR, spillR * 2, spillR * 2);

          c.fillStyle = win.warm
            ? `rgba(224, 114, 62, ${alpha.toFixed(3)})`
            : `rgba(196, 200, 198, ${(alpha * 0.74).toFixed(3)})`;
          c.fillRect(wx, wy, ww, wh);

          c.fillStyle = 'rgba(17, 19, 21, 0.24)';
          c.fillRect(wx, wy, ww * 0.38, wh);
        } else {
          c.fillStyle = (win.col + win.row) % 5 === 0 ? '#181C20' : '#121518';
          c.fillRect(wx, wy, ww, wh);
        }

        c.strokeStyle = 'rgba(14, 16, 18, 0.78)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(wx + ww * 0.5, wy);
        c.lineTo(wx + ww * 0.5, wy + wh);
        c.moveTo(wx, wy + wh * 0.38);
        c.lineTo(wx + ww, wy + wh * 0.38);
        c.stroke();

        c.fillStyle = 'rgba(44, 49, 54, 0.65)';
        c.fillRect(wx - 2, wy + wh + 1.5, ww + 4, 1.5);
      }

      c.lineWidth = 0.85;
      for (let i = 0; i < windStreaks.length; i++) {
        const s = windStreaks[i];
        s.x -= s.speed * dt;
        s.y += s.speed * 0.28 * dt;
        if (s.x < -0.15) {
          s.x = 1.15;
          s.y = Math.random();
        }
        if (s.y > 1.1) {
          s.y = -0.05;
        }
        const x1 = s.x * w + shiftX * 1.7;
        const y1 = s.y * h + shiftY * 1.4;
        c.strokeStyle = `rgba(216, 214, 208, ${s.alpha.toFixed(3)})`;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x1 - s.len, y1 + s.len * 0.28);
        c.stroke();
      }
    };

    // 5) 106.4 MHz · RAIL SIGNAL (Nocturnal Perspective Rails + Passing Red/White Signal Lamps + Sweeping Poles)
    const renderRailSignal = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      px: number,
      py: number
    ) => {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#090B0D');
      bg.addColorStop(0.46, '#101316');
      bg.addColorStop(1, '#16191C');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Vanishing point slightly off-center with subtle rail sway + parallax
      const swayX = Math.sin(t * 1.9) * 2.2;
      const vpX = w * 0.5 + px * 18 + swayX;
      const vpY = h * 0.44 + py * 11;

      // Horizon mist band
      const mist = c.createLinearGradient(0, vpY - 28, 0, vpY + 34);
      mist.addColorStop(0, 'rgba(134, 139, 144, 0)');
      mist.addColorStop(0.5, 'rgba(134, 139, 144, 0.08)');
      mist.addColorStop(1, 'rgba(134, 139, 144, 0)');
      c.fillStyle = mist;
      c.fillRect(0, vpY - 28, w, 62);

      c.strokeStyle = 'rgba(44, 49, 54, 0.7)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, vpY);
      c.lineTo(w, vpY);
      c.stroke();

      // Overhead catenary wires converging to vanishing point
      c.strokeStyle = 'rgba(134, 139, 144, 0.16)';
      c.lineWidth = 0.8;
      [-0.36, 0.36].forEach((side) => {
        c.beginPath();
        c.moveTo(vpX + side * 6, vpY - 4);
        c.lineTo(vpX + side * w * 0.92, 0);
        c.stroke();
      });

      // Rhythmic passing railway wooden sleepers/ties rushing forward toward camera
      const speed = 1.45;
      const tieCount = 22;
      for (let i = 0; i < tieCount; i++) {
        const zRaw = (i / tieCount + ((t * speed) % 1)) % 1;
        const z = Math.pow(zRaw, 2.35); // true foreshortening perspective
        const y = vpY + z * (h - vpY + 18);
        const halfSpan = (14 + z * w * 0.42);
        const alpha = Math.min(0.65, 0.06 + z * 0.55);

        c.strokeStyle = `rgba(82, 88, 94, ${alpha.toFixed(3)})`;
        c.lineWidth = Math.max(0.8, z * 3.4);
        c.beginPath();
        c.moveTo(vpX - halfSpan, y);
        c.lineTo(vpX + halfSpan, y);
        c.stroke();
      }

      // Twin gleaming steel rails converging to vanishing point
      const railBottomHalf = w * 0.31;
      c.strokeStyle = 'rgba(216, 214, 208, 0.62)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(vpX - 3, vpY);
      c.lineTo(vpX - railBottomHalf, h);
      c.moveTo(vpX + 3, vpY);
      c.lineTo(vpX + railBottomHalf, h);
      c.stroke();

      // Inner secondary rail glint
      c.strokeStyle = 'rgba(224, 90, 43, 0.22)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(vpX - 2, vpY);
      c.lineTo(vpX - railBottomHalf + 3, h);
      c.moveTo(vpX + 2, vpY);
      c.lineTo(vpX + railBottomHalf - 3, h);
      c.stroke();

      // Sweeping dark utility pole silhouettes + passing rhythmic block signal lamps (dim-red & cold-white)
      const poleCount = 5;
      for (let i = 0; i < poleCount; i++) {
        const cycle = (i / poleCount + ((t * 0.56) % 1)) % 1;
        const z = Math.pow(cycle, 2.2);
        const side = i % 2 === 0 ? 1 : -1;
        const pxPos = vpX + side * (16 + z * w * 0.54);
        const baseY = vpY + z * (h - vpY + 40);
        const poleH = 26 + z * h * 0.92;
        const topY = baseY - poleH;
        const poleW = Math.max(1.2, z * 7.5);

        // Dark concrete pole silhouette + cross-arm
        c.fillStyle = `rgba(10, 12, 14, ${(0.35 + z * 0.65).toFixed(3)})`;
        c.fillRect(pxPos - poleW * 0.5, topY, poleW, poleH);
        const armW = 10 + z * 34;
        c.fillRect(pxPos - armW * 0.5, topY + poleH * 0.14, armW, Math.max(1.2, z * 3.2));

        // Signal lamp mounted on right-side poles (alternating dim-red #E05A2B and cold-white #D8D6D0)
        if (side === 1 && z > 0.04) {
          const lampY = topY + poleH * 0.3;
          const isRed = i % 4 === 0;
          const lampR = 16 + z * 42;
          const halo = c.createRadialGradient(pxPos - poleW, lampY, 1, pxPos - poleW, lampY, lampR);
          if (isRed) {
            halo.addColorStop(0, `rgba(240, 108, 66, ${(0.85 * Math.min(1, z * 2.5)).toFixed(3)})`);
            halo.addColorStop(0.32, `rgba(224, 90, 43, ${(0.38 * Math.min(1, z * 2)).toFixed(3)})`);
            halo.addColorStop(1, 'rgba(224, 90, 43, 0)');
          } else {
            halo.addColorStop(0, `rgba(232, 234, 236, ${(0.8 * Math.min(1, z * 2.5)).toFixed(3)})`);
            halo.addColorStop(0.32, `rgba(180, 192, 196, ${(0.28 * Math.min(1, z * 2)).toFixed(3)})`);
            halo.addColorStop(1, 'rgba(180, 192, 196, 0)');
          }
          c.fillStyle = halo;
          c.fillRect(pxPos - poleW - lampR, lampY - lampR, lampR * 2, lampR * 2);

          // Core lamp bulb
          c.fillStyle = isRed ? '#E05A2B' : '#D8D6D0';
          c.beginPath();
          c.arc(pxPos - poleW, lampY, Math.max(1.5, z * 4.5), 0, Math.PI * 2);
          c.fill();
        }
      }
    };

    // 6) 94.0 MHz · NUMBER STATION (Hidden Dark Frequency: Pure Black + Frantic Cipher Matrix + Monochrome Pulse Rings)
    const renderNumberStation = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number,
      morsePulse: number
    ) => {
      // Pure cold obsidian black
      c.fillStyle = '#050607';
      c.fillRect(0, 0, w, h);

      // Frantic scrolling monochrome cipher matrix columns
      c.font = '500 10px "IBM Plex Mono", monospace';
      c.textAlign = 'center';
      const rowHeight = 17;

      for (let i = 0; i < cipherCols.length; i++) {
        const col = cipherCols[i];
        col.y += col.speed * dt;
        if (col.y > 1) col.y -= 1;

        // Mutate a random cipher glyph rapidly
        if (Math.random() < 0.35) {
          const idx = Math.floor(Math.random() * col.chars.length);
          col.chars[idx] = CIPHER_POOL[Math.floor(Math.random() * CIPHER_POOL.length)];
        }

        const cxPos = col.x * w + px * 7;
        for (let r = 0; r < col.chars.length; r++) {
          const yPos = ((col.y * h + r * rowHeight) % (h + rowHeight)) - rowHeight * 0.5;
          const isHead = r === col.accentRow;
          const distCenter = Math.hypot(cxPos - w * 0.5, yPos - h * 0.5) / (Math.min(w, h) * 0.55);
          const fade = Math.max(0.06, Math.min(0.55, 0.48 - distCenter * 0.22));

          if (isHead && morsePulse > 0.45) {
            c.fillStyle = `rgba(224, 90, 43, ${(0.55 + morsePulse * 0.4).toFixed(3)})`;
          } else {
            c.fillStyle = `rgba(216, 214, 208, ${(fade * (0.7 + morsePulse * 0.5)).toFixed(3)})`;
          }
          c.fillText(col.chars[r], cxPos, yPos);
        }
      }
      c.textAlign = 'left';

      // Spawn monochrome pulse ring on each Morse transmission edge
      const cx = w * 0.5 + px * 12;
      const cy = h * 0.48 + py * 9;
      if (morsePulse > 0.55 && !prevMorseHigh) {
        pulseRings.push({ r: 10, alpha: 0.92 });
      }
      prevMorseHigh = morsePulse > 0.55;

      // Update & draw expanding monochrome pulse rings
      for (let i = pulseRings.length - 1; i >= 0; i--) {
        const ring = pulseRings[i];
        ring.r += dt * 115;
        ring.alpha -= dt * 0.72;
        if (ring.alpha <= 0.01) {
          pulseRings.splice(i, 1);
          continue;
        }
        c.strokeStyle = `rgba(216, 214, 208, ${ring.alpha.toFixed(3)})`;
        c.lineWidth = ring.alpha > 0.5 ? 1.4 : 0.9;
        c.beginPath();
        c.arc(cx, cy, ring.r, 0, Math.PI * 2);
        c.stroke();
      }

      // Central cryptographic crosshair beacon
      const coreR = 26 + morsePulse * 8;
      c.strokeStyle = `rgba(224, 90, 43, ${(0.45 + morsePulse * 0.5).toFixed(3)})`;
      c.lineWidth = 1.25;
      c.beginPath();
      c.arc(cx, cy, coreR, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = 'rgba(216, 214, 208, 0.35)';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(cx - coreR - 14, cy);
      c.lineTo(cx - coreR + 5, cy);
      c.moveTo(cx + coreR - 5, cy);
      c.lineTo(cx + coreR + 14, cy);
      c.moveTo(cx, cy - coreR - 14);
      c.lineTo(cx, cy - coreR + 5);
      c.moveTo(cx, cy + coreR - 5);
      c.lineTo(cx, cy + coreR + 14);
      c.stroke();

      // Blinking center carrier core dot
      c.fillStyle = morsePulse > 0.35 ? '#E05A2B' : '#D8D6D0';
      c.fillRect(cx - 2.5, cy - 2.5, 5, 5);
    };

    // Real-time Tuning Distortion Pass
    const applyTuningDistortion = (
      mainCtx: CanvasRenderingContext2D,
      cw: number,
      ch: number,
      sig: number,
      t: number
    ) => {
      const dist = Math.max(0, 1 - sig);
      if (dist <= 0.01 || !sCtx) return;

      sCtx.setTransform(1, 0, 0, 1, 0, 0);
      sCtx.drawImage(canvas, 0, 0);

      mainCtx.save();
      mainCtx.setTransform(1, 0, 0, 1, 0, 0);

      if (dist > 0.35) {
        mainCtx.fillStyle = `rgba(14, 16, 18, ${((dist - 0.35) * 1.25).toFixed(3)})`;
        mainCtx.fillRect(0, 0, cw, ch);
      }

      const sliceCount = Math.floor(4 + dist * 22);
      for (let i = 0; i < sliceCount; i++) {
        const sy = Math.floor(Math.random() * ch);
        const sh = Math.max(2, Math.floor((2 + Math.random() * 14) * dpr));
        const maxShift = (6 + Math.pow(dist, 1.3) * 44) * dpr;
        const dx = Math.round((Math.random() * 2 - 1) * maxShift);
        mainCtx.drawImage(scratch, 0, sy, cw, sh, dx, sy, cw, sh);
      }

      if (dist > 0.06 && dist < 0.92) {
        const chromaShift = Math.round((1.5 + dist * 6.5) * dpr);
        mainCtx.globalCompositeOperation = 'screen';
        mainCtx.globalAlpha = 0.14 * Math.min(1, dist * 1.4);
        mainCtx.drawImage(scratch, chromaShift, 0);
        mainCtx.fillStyle = 'rgba(224, 90, 43, 0.10)';
        mainCtx.fillRect(0, 0, cw, ch);
        mainCtx.globalCompositeOperation = 'source-over';
        mainCtx.globalAlpha = 1;
      }

      const grainStrips = Math.floor(24 + dist * 210);
      for (let i = 0; i < grainStrips; i++) {
        const gx = Math.random() * cw;
        const gy = Math.random() * ch;
        const gw = (3 + Math.random() * (14 + dist * 58)) * dpr;
        const gh = (1 + Math.random() * 1.8) * dpr;
        const shade = Math.random() > 0.45 ? 216 : 64;
        const alpha = (0.06 + Math.random() * 0.34) * dist;
        mainCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha.toFixed(3)})`;
        mainCtx.fillRect(gx, gy, gw, gh);
      }

      const humY = ((t * 140 * dpr) % (ch + 80 * dpr)) - 40 * dpr;
      const humGrad = mainCtx.createLinearGradient(0, humY - 26 * dpr, 0, humY + 26 * dpr);
      humGrad.addColorStop(0, 'rgba(216, 214, 208, 0)');
      humGrad.addColorStop(0.5, `rgba(216, 214, 208, ${(0.09 * dist).toFixed(3)})`);
      humGrad.addColorStop(1, 'rgba(216, 214, 208, 0)');
      mainCtx.fillStyle = humGrad;
      mainCtx.fillRect(0, humY - 26 * dpr, cw, 52 * dpr);

      mainCtx.restore();
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastTime < 30) return;
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const st = stateRef.current;
      st.smoothPx += (st.parallaxX - st.smoothPx) * Math.min(1, dt * 8);
      st.smoothPy += (st.parallaxY - st.smoothPy) * Math.min(1, dt * 8);

      // Smooth real-time AnalyserNode bass energy & Morse pulse
      const rawBass = radioEngine.getBassEnergy(elapsed);
      st.smoothBass += (rawBass - st.smoothBass) * Math.min(1, dt * 16);
      const rawMorse = radioEngine.getMorsePulse(elapsed);
      st.smoothMorse += (rawMorse - st.smoothMorse) * Math.min(1, dt * 18);

      // Hardware lock-in momentary optical compression/recoil bounce
      let recoilScale = 1;
      if (st.lockRecoil > 0.005) {
        recoilScale = 1 - Math.sin(st.lockRecoil * Math.PI) * 0.018;
        st.lockRecoil = Math.max(0, st.lockRecoil - dt * 4.5);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (recoilScale !== 1) {
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(recoilScale, recoilScale);
        ctx.translate(-width * 0.5, -height * 0.5);
      }

      switch (st.mode) {
        case 'night-shift':
          renderNightShift(ctx, width, height, elapsed, dt, st.smoothPx, st.smoothPy);
          break;
        case 'concrete-echo':
          renderConcreteEcho(ctx, width, height, elapsed, st.smoothPx, st.smoothPy, st.smoothBass);
          break;
        case 'permafrost-met':
          renderPermafrostMet(ctx, width, height, elapsed, dt, st.smoothPx, st.smoothPy);
          break;
        case 'after-lights':
          renderAfterLights(ctx, width, height, elapsed, dt, st.smoothPx, st.smoothPy);
          break;
        case 'rail-signal':
          renderRailSignal(ctx, width, height, elapsed, st.smoothPx, st.smoothPy);
          break;
        case 'number-station':
          renderNumberStation(ctx, width, height, elapsed, dt, st.smoothPx, st.smoothPy, st.smoothMorse);
          break;
      }
      ctx.restore();

      applyTuningDistortion(ctx, canvas.width, canvas.height, st.signal, elapsed);

      if (st.lockFlash > 0.01) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = `rgba(216, 214, 208, ${(st.lockFlash * 0.16).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(224, 90, 43, ${(st.lockFlash * 0.9).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(4, 4, width - 8, height - 8);
        ctx.restore();
        st.lockFlash = Math.max(0, st.lockFlash - dt * 5.0);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#111315]">
      <canvas
        ref={canvasRef}
        data-testid="radio-visualizer-canvas"
        data-mode={mode}
        data-locked={isLocked ? 'true' : 'false'}
        className="block h-full w-full"
      />
      {grainUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{ backgroundImage: `url(${grainUrl})`, backgroundRepeat: 'repeat' }}
        />
      )}
      <div aria-hidden="true" className="crt-scanlines pointer-events-none absolute inset-0 opacity-75" />
      <div aria-hidden="true" className="crt-vignette pointer-events-none absolute inset-0" />
    </div>
  );
};
