import React, { useEffect, useRef } from 'react';
import { VisualizerMode } from '../data/stations';
import { WORLD_ACTS, WorldActId } from '../data/worldTimeline';
import { TimeLayer, WEATHER_SEEDS, WeatherSeed } from '../data/lore';
import { radioEngine } from '../audio/radioEngine';
import { getFilmGrainDataUrl } from '../utils/grainTexture';

interface RadioVisualizerProps {
  mode: VisualizerMode;
  signal: number; // 0..1
  isLocked: boolean;
  lockFlashNonce: number;
  parallaxX: number; // -1..1
  parallaxY: number; // -1..1
  worldAct: WorldActId;
  weatherSeed?: WeatherSeed;
  timeLayer?: TimeLayer;
  narrowbandNR?: number; // 0..1 narrowband noise reduction on 94.0
  allCluesSolved?: boolean;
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

interface RainStreak {
  x: number;
  y: number;
  speed: number;
  len: number;
  wobblePhase: number;
  alpha: number;
}

type WindowLightKind = 'warm' | 'cool' | 'tv';

interface WindowCell {
  col: number;
  row: number;
  lit: boolean;
  kind: WindowLightKind;
  curtainSide: number; // -1 left, 0 none, 1 right
  curtainWidth: number;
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

interface WeatherCell {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  vx: number;
  vy: number;
  coreHot: boolean;
  glow: number;
}

interface RailSnowParticle {
  angle: number;
  dist: number;
  speed: number;
  size: number;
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
  const v1 = Math.sin(x * 1.45 + t * 0.24) * Math.cos(y * 1.32 - t * 0.19);
  const v2 = Math.sin((x * 0.85 - y * 1.15) * 1.65 + t * 0.14) * 0.56;
  const v3 = Math.cos(Math.hypot(x - 1.4 + Math.sin(t * 0.11) * 0.32, y - 1.1) * 2.8 - t * 0.2) * 0.48;
  return (v1 + v2 + v3) * 0.5;
}

const CIPHER_POOL = '0123456789ABCDEF9409419-/:+';

export const RadioVisualizer: React.FC<RadioVisualizerProps> = ({
  mode,
  signal,
  isLocked,
  lockFlashNonce,
  parallaxX,
  parallaxY,
  worldAct,
  weatherSeed = 'NW_BLOWING',
  timeLayer = 'LIVE',
  narrowbandNR = 0,
  allCluesSolved = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainUrl = getFilmGrainDataUrl();

  const stateRef = useRef({
    mode,
    signal,
    isLocked,
    parallaxX,
    parallaxY,
    worldAct,
    weatherSeed,
    timeLayer,
    narrowbandNR,
    allCluesSolved,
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
    stateRef.current.worldAct = worldAct;
    stateRef.current.weatherSeed = weatherSeed;
    stateRef.current.timeLayer = timeLayer;
    stateRef.current.narrowbandNR = narrowbandNR;
    stateRef.current.allCluesSolved = allCluesSolved;
  }, [
    mode,
    signal,
    isLocked,
    parallaxX,
    parallaxY,
    worldAct,
    weatherSeed,
    timeLayer,
    narrowbandNR,
    allCluesSolved,
  ]);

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

    // Dedicated compact offscreen waterfall canvas for 94.0 MHz RF spectrogram (zero per-frame alloc)
    const wfCanvas = document.createElement('canvas');
    wfCanvas.width = 128;
    wfCanvas.height = 54;
    const wfCtx = wfCanvas.getContext('2d', { alpha: false });
    if (wfCtx) {
      wfCtx.fillStyle = '#050607';
      wfCtx.fillRect(0, 0, wfCanvas.width, wfCanvas.height);
    }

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

    // --- Channel 1 (88.6) Asymmetric Night Shift: Snow + Wet Glass Rain Streaks ---
    const snow: SnowParticle[] = Array.from({ length: 125 }, (_, i) => {
      const depth = 0.25 + (((i * 37) % 100) / 100) * 1.1;
      return {
        x: Math.random(),
        y: Math.random(),
        vx: -0.05 - depth * 0.12,
        vy: 0.1 + depth * 0.22,
        size: depth > 1.05 ? 2.1 : depth > 0.72 ? 1.45 : 1.0,
        depth,
        alpha: 0.14 + depth * 0.38,
        inertia: 0.65 + (i % 5) * 0.16,
      };
    });

    const rainStreaks: RainStreak[] = Array.from({ length: 18 }, (_, i) => ({
      x: 0.06 + ((i * 53) % 88) / 100,
      y: Math.random(),
      speed: 0.06 + (i % 5) * 0.032,
      len: 22 + (i % 4) * 16,
      wobblePhase: i * 1.37,
      alpha: 0.16 + (i % 3) * 0.09,
    }));

    // --- Channel 2 (91.4) Lissajous CRT Phosphor Persistence History (14 frames) ---
    const lissajousHistory: Array<{ phase: number; ampX: number; ampY: number; bass: number }> = [];

    // --- Channel 3 (96.2) Permafrost Radar Blips & Drifting Storm Cells ---
    const radarBlips: RadarBlip[] = [
      { x: 0.27, y: 0.33, angle: 0, label: '41.8N 1024hPa', intensity: 0.35 },
      { x: 0.71, y: 0.29, angle: 0, label: 'SLAG-03 -14.2C', intensity: 0.35 },
      { x: 0.66, y: 0.69, angle: 0, label: 'FROST 118CM', intensity: 0.35 },
      { x: 0.31, y: 0.68, angle: 0, label: 'N-NODE 96.2', intensity: 0.35 },
    ].map((b) => ({
      ...b,
      angle: Math.atan2(b.y - 0.5, b.x - 0.5),
    }));

    const weatherCells: WeatherCell[] = [
      { x: 0.32, y: 0.42, rx: 46, ry: 26, rot: -0.35, vx: 0.008, vy: 0.004, coreHot: true, glow: 0.45 },
      { x: 0.67, y: 0.54, rx: 56, ry: 30, rot: 0.42, vx: -0.006, vy: 0.005, coreHot: false, glow: 0.45 },
      { x: 0.52, y: 0.28, rx: 38, ry: 22, rot: 0.15, vx: 0.005, vy: -0.003, coreHot: true, glow: 0.38 },
      { x: 0.44, y: 0.71, rx: 44, ry: 24, rot: -0.22, vx: 0.007, vy: -0.004, coreHot: false, glow: 0.35 },
    ];

    // --- Channel 4 (102.8) Brutalist Prefab Facade (with 2 vertical stairwell shafts + 3 light types) ---
    const cols = 12;
    const rows = 7;
    const stairwellCols = new Set([3, 8]);
    const windows: WindowCell[] = [];
    const initialLitMap: Record<string, WindowLightKind> = {
      '1-1': 'warm',
      '5-2': 'warm',
      '6-4': 'tv',
      '10-2': 'cool',
      '2-4': 'cool',
      '9-5': 'warm',
      '4-1': 'tv',
      '11-4': 'warm',
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (stairwellCols.has(c)) continue;
        const key = `${c}-${r}`;
        const presetKind = initialLitMap[key];
        const lit = Boolean(presetKind);
        const fallbackKind: WindowLightKind =
          (c * 3 + r * 5) % 7 === 0 ? 'tv' : (c + r) % 3 === 0 ? 'cool' : 'warm';
        windows.push({
          col: c,
          row: r,
          lit,
          kind: presetKind ?? fallbackKind,
          curtainSide: (c + r) % 3 === 0 ? 1 : (c + r) % 3 === 1 ? -1 : 0,
          curtainWidth: 0.28 + ((c * 7 + r * 3) % 4) * 0.08,
          phase: (c * 1.7 + r * 2.3) % (Math.PI * 2),
          speed: 0.6 + ((c * 13 + r * 7) % 10) * 0.14,
          baseAlpha: lit ? 0.68 + ((c * 5) % 3) * 0.1 : 0,
          nextToggleAt: 7 + ((c * 19 + r * 31) % 24),
        });
      }
    }

    const windStreaks = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + (i % 5) * 11,
      speed: 0.28 + (i % 4) * 0.11,
      alpha: 0.08 + (i % 3) * 0.045,
    }));

    // --- Channel 5 (106.4) Snowstorm Perspective Particles rushing from vanishing point ---
    const railSnow: RailSnowParticle[] = Array.from({ length: 95 }, (_, i) => ({
      angle: ((i * 137.5) % 360) * (Math.PI / 180),
      dist: Math.random(),
      speed: 0.55 + (i % 7) * 0.16,
      size: 0.9 + (i % 3) * 0.55,
    }));

    // --- Channel 6 (94.0 Hidden) Number Station Cipher Matrix + Scrolling Red Morse Tape + Waterfall ---
    const cipherCols: CipherColumn[] = Array.from({ length: 16 }, (_, i) => ({
      x: (i + 0.5) / 16,
      y: Math.random(),
      speed: 0.28 + ((i * 29) % 11) * 0.04,
      chars: Array.from({ length: 14 }, (__, k) => CIPHER_POOL[(i * 7 + k * 13) % CIPHER_POOL.length]),
      accentRow: (i * 5) % 14,
    }));
    const morseTapeHistory = new Float32Array(140);
    let morseTapeCursor = 0;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    // =========================================================================
    // 1) 88.6 MHz · NIGHT SHIFT (Asymmetric Receding Streetlights + Cooling Towers + Wet Glass Rain)
    // =========================================================================
    const renderNightShift = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      const actCfg = WORLD_ACTS[stateRef.current.worldAct];
      const bg = c.createLinearGradient(0, 0, 0, h);
      if (actCfg.skyMode === 'pre-dawn') {
        bg.addColorStop(0, '#0C1217');
        bg.addColorStop(0.45, '#19262D');
        bg.addColorStop(0.67, '#2A3B42');
        bg.addColorStop(1, '#101417');
      } else if (actCfg.skyMode === 'deep-freeze') {
        bg.addColorStop(0, '#06080B');
        bg.addColorStop(0.45, '#0D1218');
        bg.addColorStop(0.68, '#14191F');
        bg.addColorStop(1, '#090B0E');
      } else {
        bg.addColorStop(0, '#090B0D');
        bg.addColorStop(0.45, '#12161A');
        bg.addColorStop(0.68, '#1A1C1E');
        bg.addColorStop(1, '#0F1113');
      }
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      const horizonY = h * 0.67 + py * 8;
      const vpX = w * 0.24 + px * 10;

      // Distant industrial sky haze (shifts to cold steel-cyan at 04:40 pre-dawn)
      const skyGlow = c.createRadialGradient(w * 0.34 + px * 5, horizonY - 22, 10, w * 0.34, horizonY - 22, w * 0.58);
      if (actCfg.skyMode === 'pre-dawn') {
        skyGlow.addColorStop(0, 'rgba(130, 174, 184, 0.22)');
        skyGlow.addColorStop(0.5, 'rgba(92, 126, 138, 0.10)');
      } else {
        skyGlow.addColorStop(0, 'rgba(224, 90, 43, 0.14)');
        skyGlow.addColorStop(0.5, 'rgba(134, 139, 144, 0.06)');
      }
      skyGlow.addColorStop(1, 'rgba(10, 12, 14, 0)');
      c.fillStyle = skyGlow;
      c.fillRect(0, 0, w, horizonY + 30);

      // Rising cooling-tower steam plumes (drifting gently upward and rightward)
      for (let i = 0; i < 6; i++) {
        const cycle = (t * 0.09 + i / 6) % 1;
        const baseTowerX = i % 2 === 0 ? w * 0.22 : w * 0.37;
        const plumeX = baseTowerX + px * 5 + cycle * w * 0.34 + Math.sin(t * 0.5 + i) * 10;
        const plumeY = horizonY - h * 0.17 - cycle * h * 0.38 + py * 4;
        const plumeR = 24 + cycle * 64;
        const alpha = Math.sin(cycle * Math.PI) * 0.16;
        const plumeGrad = c.createRadialGradient(plumeX, plumeY, 4, plumeX, plumeY, plumeR);
        plumeGrad.addColorStop(0, `rgba(196, 200, 204, ${alpha.toFixed(3)})`);
        plumeGrad.addColorStop(0.55, `rgba(134, 139, 144, ${(alpha * 0.45).toFixed(3)})`);
        plumeGrad.addColorStop(1, 'rgba(17, 19, 21, 0)');
        c.fillStyle = plumeGrad;
        c.fillRect(plumeX - plumeR, plumeY - plumeR, plumeR * 2, plumeR * 2);
      }

      // Mathematical hyperbolic cooling towers (pure math curves, zero hand-drawn figurative SVG)
      const drawCoolingTower = (cx: number, baseW: number, towerH: number) => {
        c.fillStyle = '#15191D';
        c.beginPath();
        c.moveTo(cx - baseW * 0.5, horizonY);
        c.quadraticCurveTo(cx - baseW * 0.28, horizonY - towerH * 0.55, cx - baseW * 0.35, horizonY - towerH);
        c.lineTo(cx + baseW * 0.35, horizonY - towerH);
        c.quadraticCurveTo(cx + baseW * 0.28, horizonY - towerH * 0.55, cx + baseW * 0.5, horizonY);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(216, 214, 208, 0.08)';
        c.lineWidth = 0.8;
        c.stroke();
      };
      drawCoolingTower(w * 0.22 + px * 4, w * 0.16, h * 0.21);
      drawCoolingTower(w * 0.37 + px * 4.5, w * 0.13, h * 0.17);
      // Tall power plant smokestack with tiny red aviation beacon
      const stackX = w * 0.11 + px * 3.5;
      c.fillStyle = '#14171A';
      c.fillRect(stackX - 3, horizonY - h * 0.28, 6, h * 0.28);
      const beaconOn = Math.sin(t * 2.8) > 0.15;
      if (beaconOn) {
        c.fillStyle = '#E05A2B';
        c.fillRect(stackX - 1.5, horizonY - h * 0.285, 3, 3);
      }

      // Wet asphalt roadbed & asymmetric receding curb lines
      const roadGrad = c.createLinearGradient(0, horizonY, 0, h);
      roadGrad.addColorStop(0, '#14171A');
      roadGrad.addColorStop(1, '#0A0C0E');
      c.fillStyle = roadGrad;
      c.fillRect(0, horizonY, w, h - horizonY);

      c.strokeStyle = 'rgba(134, 139, 144, 0.18)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, horizonY);
      c.lineTo(w, horizonY);
      // Receding avenue edges from left-offset vanishing point
      c.moveTo(vpX, horizonY);
      c.lineTo(w * 0.96, h);
      c.moveTo(vpX, horizonY);
      c.lineTo(-w * 0.18, h);
      c.stroke();

      // Asymmetric receding perspective streetlights (near-right giant -> distant left curve)
      const streetLamps = [
        { x: 0.31, y: 0.59, groundY: 0.68, scale: 0.28, freq: 0.9, phase: 0.4 },
        { x: 0.42, y: 0.55, groundY: 0.70, scale: 0.44, freq: 0.74, phase: 1.7 },
        { x: 0.57, y: 0.48, groundY: 0.74, scale: 0.68, freq: 0.61, phase: 3.1 },
        { x: 0.79, y: 0.35, groundY: 0.84, scale: 1.06, freq: 0.48, phase: 4.6 },
        { x: 0.13, y: 0.56, groundY: 0.71, scale: 0.36, freq: 0.82, phase: 2.3 },
      ];

      streetLamps.forEach((lamp) => {
        const lx = lamp.x * w + px * (16 * lamp.scale);
        const ly = lamp.y * h + py * (9 * lamp.scale);
        const gy = lamp.groundY * h + py * (8 * lamp.scale);
        const breath = 0.78 + 0.22 * Math.sin(t * lamp.freq + lamp.phase) + 0.03 * Math.sin(t * 9.2 + lamp.phase);

        // Sleek dark streetlight mast & curved arm
        const poleX = lx + (lamp.x > 0.25 ? 14 : -10) * lamp.scale;
        c.strokeStyle = `rgba(18, 21, 24, ${(0.55 + lamp.scale * 0.4).toFixed(3)})`;
        c.lineWidth = Math.max(1.2, 3.2 * lamp.scale);
        c.beginPath();
        c.moveTo(poleX, gy);
        c.lineTo(poleX, ly + 8 * lamp.scale);
        c.quadraticCurveTo(poleX, ly, lx, ly);
        c.stroke();

        // Warm sodium atmospheric fog cone
        const haloR = 54 * lamp.scale;
        const halo = c.createRadialGradient(lx, ly, 1, lx, ly, haloR);
        halo.addColorStop(0, `rgba(246, 182, 134, ${(0.72 * breath).toFixed(3)})`);
        halo.addColorStop(0.28, `rgba(224, 90, 43, ${(0.34 * breath).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(224, 90, 43, 0)');
        c.fillStyle = halo;
        c.fillRect(lx - haloR, ly - haloR, haloR * 2, haloR * 2);

        // Wet asphalt shimmer reflection directly below lamp
        const reflTop = Math.max(horizonY + 2, gy - 8 * lamp.scale);
        const reflH = Math.min(h - reflTop, 90 * lamp.scale);
        if (reflH > 4) {
          const reflW = 20 * lamp.scale;
          const reflGrad = c.createLinearGradient(lx, reflTop, lx, reflTop + reflH);
          reflGrad.addColorStop(0, `rgba(224, 98, 48, ${(0.28 * breath).toFixed(3)})`);
          reflGrad.addColorStop(0.65, `rgba(224, 90, 43, ${(0.1 * breath).toFixed(3)})`);
          reflGrad.addColorStop(1, 'rgba(224, 90, 43, 0)');
          c.fillStyle = reflGrad;
          for (let ry = 0; ry < reflH; ry += 4) {
            const jitter = Math.sin(t * 2.4 + ry * 0.35 + lamp.phase) * 3.5 * lamp.scale;
            const segW = reflW * (1 - (ry / reflH) * 0.55);
            c.fillRect(lx - segW * 0.5 + jitter, reflTop + ry, segW, 2.2);
          }
        }

        // Crisp lamp filament bar
        c.fillStyle = `rgba(250, 232, 212, ${(0.9 * breath).toFixed(3)})`;
        c.fillRect(lx - 3.2 * lamp.scale, ly - 1.2 * lamp.scale, 6.4 * lamp.scale, 2.4 * lamp.scale);
      });

      // Inertial diagonal snow & sleet particles
      const windGust = 1 + 0.32 * Math.sin(t * 0.45) + 0.12 * Math.sin(t * 1.4);
      c.lineCap = 'round';
      for (let i = 0; i < snow.length; i++) {
        const p = snow[i];
        const targetVx = (-0.052 - p.depth * 0.12) * windGust;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 2.3 * p.inertia);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -0.06) p.x += 1.12;
        if (p.y > 1.06) {
          p.y -= 1.12;
          p.x = Math.random() * 1.16;
        }

        const sx = p.x * w + px * (16 * p.depth);
        const sy = p.y * h + py * (10 * p.depth);

        if (p.depth > 0.85) {
          c.strokeStyle = `rgba(216, 214, 208, ${p.alpha.toFixed(3)})`;
          c.lineWidth = p.size * 0.65;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + p.vx * 30, sy + p.vy * 24);
          c.stroke();
        } else {
          c.fillStyle = `rgba(216, 214, 208, ${p.alpha.toFixed(3)})`;
          c.fillRect(sx, sy, p.size, p.size);
        }
      }

      // Foreground wet bus-window rain streaks gliding down glass
      for (let i = 0; i < rainStreaks.length; i++) {
        const r = rainStreaks[i];
        r.y += r.speed * dt * (0.75 + 0.35 * Math.sin(t * 1.8 + r.wobblePhase));
        if (r.y > 1.15) {
          r.y = -0.15;
          r.x = 0.05 + Math.random() * 0.9;
        }
        const rx = r.x * w + Math.sin(r.y * 14 + r.wobblePhase) * 2.2 - px * 6;
        const ry = r.y * h - py * 4;
        const trailGrad = c.createLinearGradient(rx, ry - r.len, rx, ry);
        trailGrad.addColorStop(0, 'rgba(216, 214, 208, 0)');
        trailGrad.addColorStop(1, `rgba(216, 214, 208, ${(r.alpha * 0.9).toFixed(3)})`);
        c.strokeStyle = trailGrad;
        c.lineWidth = 1.15;
        c.beginPath();
        c.moveTo(rx, ry - r.len);
        c.lineTo(rx, ry);
        c.stroke();

        // Refractive droplet bead catching distant sodium light
        c.fillStyle = `rgba(242, 208, 184, ${(r.alpha * 1.55).toFixed(3)})`;
        c.beginPath();
        c.arc(rx, ry, 1.6, 0, Math.PI * 2);
        c.fill();
      }
    };

    // =========================================================================
    // 2) 91.4 MHz · CONCRETE ECHO (High-Contrast Brutalist Tunnel + True CRT Phosphor Trail & Beam Dot)
    // =========================================================================
    const renderConcreteEcho = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      px: number,
      py: number,
      bass: number
    ) => {
      c.fillStyle = '#090C0D';
      c.fillRect(0, 0, w, h);

      const cx = w * 0.5 + px * 15;
      const cy = h * 0.5 + py * 11;

      // Brutalist tunnel walls (subtle concrete shading contrast on ceiling/floor/side trapezoids)
      const wallShade = c.createRadialGradient(cx, cy, 8, cx, cy, Math.max(w, h) * 0.72);
      wallShade.addColorStop(0, `rgba(18, 26, 27, ${(0.85 + bass * 0.15).toFixed(3)})`);
      wallShade.addColorStop(0.55, '#121618');
      wallShade.addColorStop(1, '#080A0B');
      c.fillStyle = wallShade;
      c.fillRect(0, 0, w, h);

      // Perspective corner concrete ridges
      c.strokeStyle = `rgba(134, 139, 144, ${(0.24 + bass * 0.18).toFixed(3)})`;
      c.lineWidth = 1;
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

      // Deep ribbed concrete corridor frames rushing toward camera, pulsing with live bass
      const ringCount = 14;
      const travel = (t * 0.42) % 1;
      for (let i = 0; i < ringCount; i++) {
        const z = (i + travel) / ringCount;
        const scale = Math.pow(z, 1.95) * (1 + bass * 0.095);
        const rw = w * 1.12 * scale;
        const rh = h * 1.08 * scale;
        const rx = cx - rw * 0.5 - px * (1 - z) * 18;
        const ry = cy - rh * 0.5 - py * (1 - z) * 12;

        // Concrete frame rib highlight
        const alpha = Math.min(0.84, 0.08 + z * 0.48 + bass * 0.34 * z);
        c.strokeStyle =
          z > 0.65 && bass > 0.42
            ? `rgba(216, 214, 208, ${alpha.toFixed(3)})`
            : `rgba(134, 142, 148, ${(alpha * 0.85).toFixed(3)})`;
        c.lineWidth = Math.max(0.8, z * 2.2 + bass * z * 1.2);
        c.strokeRect(rx, ry, rw, rh);

        // Recessed underground bunker ceiling fluorescent bar every 3rd rib
        if (i % 3 === 0 && z > 0.16) {
          const barW = rw * 0.28;
          const barH = Math.max(1.2, z * 2.8);
          c.fillStyle = `rgba(196, 216, 212, ${(z * (0.3 + bass * 0.48)).toFixed(3)})`;
          c.fillRect(rx + rw * 0.5 - barW * 0.5, ry + 1, barW, barH);
        }
      }

      // Optical CRT phosphor center underglow reacting to bass energy
      const glowR = Math.min(w, h) * (0.42 + bass * 0.14);
      const underGlow = c.createRadialGradient(cx, cy, 2, cx, cy, glowR);
      underGlow.addColorStop(0, `rgba(120, 178, 172, ${(0.22 + bass * 0.26).toFixed(3)})`);
      underGlow.addColorStop(0.45, `rgba(74, 107, 105, ${(0.09 + bass * 0.11).toFixed(3)})`);
      underGlow.addColorStop(1, 'rgba(9, 12, 13, 0)');
      c.fillStyle = underGlow;
      c.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);

      // Calibrated oscilloscope graticule
      c.strokeStyle = 'rgba(74, 107, 105, 0.36)';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(w * 0.08, cy);
      c.lineTo(w * 0.92, cy);
      c.moveTo(cx, h * 0.1);
      c.lineTo(cx, h * 0.9);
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

      // 14-frame true CRT phosphor persistence trail
      const phase = t * 0.52 + bass * 0.38;
      const ampX = Math.min(w, h) * (0.3 + bass * 0.09);
      const ampY = Math.min(w, h) * (0.26 + bass * 0.08);
      lissajousHistory.push({ phase, ampX, ampY, bass });
      if (lissajousHistory.length > 14) {
        lissajousHistory.shift();
      }

      const evalLissajous = (a: number, snap: { phase: number; ampX: number; ampY: number; bass: number }) => ({
        x: cx + Math.sin(3 * a + snap.phase) * snap.ampX,
        y: cy + Math.sin(2 * a + Math.sin(snap.phase * 0.5) * (0.48 + snap.bass * 0.28)) * snap.ampY,
      });

      for (let hIdx = 0; hIdx < lissajousHistory.length; hIdx++) {
        const snap = lissajousHistory[hIdx];
        const ageNorm = (hIdx + 1) / lissajousHistory.length;
        const isFront = hIdx === lissajousHistory.length - 1;

        c.beginPath();
        const steps = 144;
        for (let s = 0; s <= steps; s++) {
          const pt = evalLissajous((s / steps) * Math.PI * 2, snap);
          if (s === 0) c.moveTo(pt.x, pt.y);
          else c.lineTo(pt.x, pt.y);
        }

        if (isFront) {
          // Outer soft phosphor bloom
          c.strokeStyle = `rgba(92, 148, 142, ${(0.42 + bass * 0.34).toFixed(3)})`;
          c.lineWidth = 6.2 + bass * 2.8;
          c.stroke();
          // Mid phosphor core
          c.strokeStyle = 'rgba(180, 214, 208, 0.78)';
          c.lineWidth = 2.1;
          c.stroke();
          // Hot white CRT electron filament
          c.strokeStyle = 'rgba(244, 242, 236, 0.96)';
          c.lineWidth = 1.05;
          c.stroke();
        } else {
          const decayAlpha = Math.pow(ageNorm, 2.2) * 0.34;
          c.strokeStyle = `rgba(74, 128, 122, ${decayAlpha.toFixed(3)})`;
          c.lineWidth = 0.85 + ageNorm * 0.85;
          c.stroke();
        }
      }

      // Moving burning electron-beam head dot + luminous central focal point
      const activeSnap = lissajousHistory[lissajousHistory.length - 1];
      const beamHead = evalLissajous((t * 2.8) % (Math.PI * 2), activeSnap);
      const beamGlow = c.createRadialGradient(beamHead.x, beamHead.y, 0.5, beamHead.x, beamHead.y, 14 + bass * 8);
      beamGlow.addColorStop(0, 'rgba(255, 255, 250, 0.98)');
      beamGlow.addColorStop(0.35, 'rgba(130, 198, 190, 0.58)');
      beamGlow.addColorStop(1, 'rgba(74, 107, 105, 0)');
      c.fillStyle = beamGlow;
      c.fillRect(beamHead.x - 22, beamHead.y - 22, 44, 44);

      // Center CRT focus bright dot
      const centerSpot = c.createRadialGradient(cx, cy, 0.5, cx, cy, 10 + bass * 7);
      centerSpot.addColorStop(0, `rgba(244, 242, 236, ${(0.72 + bass * 0.25).toFixed(3)})`);
      centerSpot.addColorStop(0.4, `rgba(224, 90, 43, ${(0.28 + bass * 0.32).toFixed(3)})`);
      centerSpot.addColorStop(1, 'rgba(224, 90, 43, 0)');
      c.fillStyle = centerSpot;
      c.fillRect(cx - 18, cy - 18, 36, 36);

      // Secondary phase-locked sodium harmonic trace
      c.beginPath();
      for (let s = 0; s <= 104; s++) {
        const a = (s / 104) * Math.PI * 2;
        const x = cx + Math.sin(2 * a - t * 0.33) * (ampX * (0.48 + bass * 0.16));
        const y = cy + Math.sin(5 * a + t * 0.24) * (ampY * (0.48 + bass * 0.16));
        if (s === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = `rgba(224, 90, 43, ${(0.34 + bass * 0.45).toFixed(3)})`;
      c.lineWidth = 1.05 + bass * 0.55;
      c.stroke();
    };

    // =========================================================================
    // 3) 96.2 MHz · PERMAFROST MET (High-Contrast Contours + Numerals + Sector Labels + Weather Echoes)
    // =========================================================================
    const renderPermafrostMet = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      c.fillStyle = '#0B1012';
      c.fillRect(0, 0, w, h);

      const cx = w * 0.5 + px * 11;
      const cy = h * 0.5 + py * 8;
      const maxR = Math.min(w, h) * 0.44;
      const sweepAngle = ((t * 0.88) % (Math.PI * 2)) - Math.PI;

      // Subtle tactical quadrant gridlines
      c.strokeStyle = 'rgba(74, 120, 118, 0.14)';
      c.lineWidth = 0.75;
      for (let gx = w * 0.2; gx < w; gx += w * 0.2) {
        c.beginPath();
        c.moveTo(gx, 0);
        c.lineTo(gx, h);
        c.stroke();
      }
      for (let gy = h * 0.2; gy < h; gy += h * 0.2) {
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(w, gy);
        c.stroke();
      }

      // Dynamic meteorological precipitation / frost echo blobs illuminated by radar sweep
      weatherCells.forEach((cell) => {
        cell.x += cell.vx * dt;
        cell.y += cell.vy * dt;
        if (cell.x < 0.16 || cell.x > 0.84) cell.vx *= -1;
        if (cell.y < 0.18 || cell.y > 0.82) cell.vy *= -1;

        const wx = cell.x * w + px * 13;
        const wy = cell.y * h + py * 9;
        const cellAng = Math.atan2(wy - cy, wx - cx);
        let diff = sweepAngle - cellAng;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        if (Math.abs(diff) < 0.16) {
          cell.glow = 1;
        } else {
          cell.glow = Math.max(0.24, cell.glow - dt * 0.26);
        }

        c.save();
        c.translate(wx, wy);
        c.rotate(cell.rot + Math.sin(t * 0.15) * 0.12);
        c.scale(1, cell.ry / cell.rx);
        const echoGrad = c.createRadialGradient(0, 0, 2, 0, 0, cell.rx);
        if (cell.coreHot) {
          echoGrad.addColorStop(0, `rgba(224, 98, 48, ${(0.34 * cell.glow).toFixed(3)})`);
          echoGrad.addColorStop(0.42, `rgba(112, 168, 162, ${(0.24 * cell.glow).toFixed(3)})`);
          echoGrad.addColorStop(1, 'rgba(74, 107, 105, 0)');
        } else {
          echoGrad.addColorStop(0, `rgba(138, 194, 188, ${(0.3 * cell.glow).toFixed(3)})`);
          echoGrad.addColorStop(0.55, `rgba(74, 128, 124, ${(0.18 * cell.glow).toFixed(3)})`);
          echoGrad.addColorStop(1, 'rgba(74, 107, 105, 0)');
        }
        c.fillStyle = echoGrad;
        c.beginPath();
        c.arc(0, 0, cell.rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      });

      // High-contrast multi-weight marching-squares topographic isobars
      const gxCount = 24;
      const gyCount = 18;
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

      const levels = [
        { val: -0.58, major: false, label: '1008' },
        { val: -0.32, major: true, label: '1014' },
        { val: -0.04, major: false, label: '1018' },
        { val: 0.24, major: true, label: '1024' },
        { val: 0.50, major: false, label: '1030' },
        { val: 0.72, major: true, label: '-18°' },
      ];

      const contourLabels: Array<{ x: number; y: number; text: string }> = [];

      for (let lIdx = 0; lIdx < levels.length; lIdx++) {
        const { val: level, major, label } = levels[lIdx];
        c.strokeStyle = major ? 'rgba(206, 214, 212, 0.62)' : 'rgba(92, 148, 144, 0.42)';
        c.lineWidth = major ? 1.35 : 0.82;
        c.beginPath();
        let labelPicked = false;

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
              if (major && !labelPicked && i > 3 && i < gxCount - 4 && j > 4 && j < gyCount - 4) {
                labelPicked = true;
                contourLabels.push({ x: pts[0][0], y: pts[0][1], text: label });
              }
            }
          }
        }
        c.stroke();
      }

      // Draw crisp micro elevation/isobar contour numerals with dark knockout backing
      c.font = '500 8.5px "IBM Plex Mono", monospace';
      contourLabels.forEach((lbl) => {
        c.fillStyle = 'rgba(11, 16, 18, 0.86)';
        c.fillRect(lbl.x - 2, lbl.y - 8, 28, 11);
        c.fillStyle = 'rgba(216, 224, 220, 0.84)';
        c.fillText(lbl.text, lbl.x, lbl.y);
      });

      // Radar range rings + degree ticks + sector labels
      c.strokeStyle = 'rgba(182, 196, 194, 0.34)';
      c.lineWidth = 0.95;
      [0.33, 0.66, 1.0].forEach((rFrac) => {
        c.beginPath();
        c.arc(cx, cy, maxR * rFrac, 0, Math.PI * 2);
        c.stroke();
      });

      for (let d = 0; d < 36; d++) {
        const ang = (d / 36) * Math.PI * 2;
        const rIn = d % 3 === 0 ? maxR - 7 : maxR - 3.5;
        c.beginPath();
        c.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        c.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
        c.stroke();
      }

      // Tactical radar sector identifiers (SEC-A4 .. SEC-D3)
      c.font = '500 8.5px "IBM Plex Mono", monospace';
      c.fillStyle = 'rgba(154, 186, 182, 0.56)';
      c.fillText('SEC-A4', w * 0.06, h * 0.25);
      c.fillText('SEC-B2', w * 0.81, h * 0.25);
      c.fillText('SEC-C1', w * 0.06, h * 0.74);
      c.fillText('SEC-D3', w * 0.81, h * 0.74);

      // Luminous phosphor radar sweep afterglow wedge
      const trailArc = 0.95;
      const slices = 12;
      for (let s = 0; s < slices; s++) {
        const frac = s / slices;
        const a0 = sweepAngle - frac * trailArc;
        const a1 = sweepAngle - ((s + 1) / slices) * trailArc;
        c.fillStyle = `rgba(98, 168, 162, ${(Math.pow(1 - frac, 1.4) * 0.28).toFixed(3)})`;
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, maxR, a1, a0);
        c.closePath();
        c.fill();
      }

      // Crisp leading sweep needle
      c.strokeStyle = 'rgba(232, 238, 236, 0.92)';
      c.lineWidth = 1.45;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR);
      c.stroke();

      // Radar station targets with post-sweep echo rings
      c.font = '500 9px "IBM Plex Mono", monospace';
      radarBlips.forEach((blip) => {
        let diff = sweepAngle - blip.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        if (Math.abs(diff) < 0.1) {
          blip.intensity = 1;
        } else {
          blip.intensity = Math.max(0.26, blip.intensity - dt * 0.3);
        }

        const bx = blip.x * w + px * 14;
        const by = blip.y * h + py * 10;
        const alpha = blip.intensity;

        if (alpha > 0.5) {
          c.strokeStyle = `rgba(224, 90, 43, ${((alpha - 0.5) * 1.1).toFixed(3)})`;
          c.lineWidth = 1.05;
          c.beginPath();
          c.arc(bx, by, (1 - alpha) * 28 + 4, 0, Math.PI * 2);
          c.stroke();
        }

        c.strokeStyle =
          alpha > 0.62
            ? `rgba(224, 90, 43, ${alpha.toFixed(3)})`
            : `rgba(216, 224, 222, ${(alpha * 0.88).toFixed(3)})`;
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(bx - 6, by);
        c.lineTo(bx + 6, by);
        c.moveTo(bx, by - 6);
        c.lineTo(bx, by + 6);
        c.stroke();

        c.fillStyle = `rgba(224, 228, 226, ${(alpha * 0.9).toFixed(3)})`;
        c.fillText(blip.label, bx + 8, by + 3);
      });
    };

    // =========================================================================
    // 4) 102.8 MHz · AFTER LIGHTS (Brutalist Slab Architecture + Roof Lightning Rod + Boiler Plume + 3 Light Types)
    // =========================================================================
    const renderAfterLights = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      // Cold deep northern night sky at top
      const sky = c.createLinearGradient(0, 0, 0, h * 0.35);
      sky.addColorStop(0, '#090C0F');
      sky.addColorStop(1, '#14181C');
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      const shiftX = px * 11;
      const shiftY = py * 8;
      const roofY = h * 0.22 + shiftY * 0.55;
      const bLeft = w * 0.06 + shiftX * 0.6;
      const bWidth = w * 0.88;
      const bHeight = h - roofY + 12;

      // Rooftop boiler chimney & drifting rightward smoke plume
      const chimX = bLeft + bWidth * 0.22;
      const chimW = 14;
      const chimH = 26;
      for (let i = 0; i < 8; i++) {
        const cycle = (t * 0.14 + i / 8) % 1;
        const sx = chimX + chimW * 0.5 + cycle * w * 0.62;
        const sy = roofY - chimH - cycle * 38 + Math.sin(t * 0.8 + i) * 4;
        const sr = 10 + cycle * 32;
        const sa = Math.sin(cycle * Math.PI) * 0.17;
        const sg = c.createRadialGradient(sx, sy, 2, sx, sy, sr);
        sg.addColorStop(0, `rgba(182, 188, 194, ${sa.toFixed(3)})`);
        sg.addColorStop(1, 'rgba(20, 24, 28, 0)');
        c.fillStyle = sg;
        c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      }

      // Chimney masonry block
      c.fillStyle = '#181C20';
      c.fillRect(chimX, roofY - chimH, chimW, chimH);
      c.strokeStyle = 'rgba(216, 214, 208, 0.14)';
      c.lineWidth = 0.8;
      c.strokeRect(chimX, roofY - chimH, chimW, chimH);

      // Rooftop elevator penthouse & TV dipole aerial
      c.fillStyle = '#14181B';
      c.fillRect(bLeft + bWidth * 0.63, roofY - 18, bWidth * 0.16, 18);
      const antX = bLeft + bWidth * 0.48;
      c.strokeStyle = 'rgba(156, 162, 168, 0.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(antX, roofY);
      c.lineTo(antX, roofY - 24);
      c.moveTo(antX - 8, roofY - 19);
      c.lineTo(antX + 8, roofY - 19);
      c.moveTo(antX - 5, roofY - 14);
      c.lineTo(antX + 5, roofY - 14);
      c.stroke();

      // Tall rooftop lightning rod (避雷针) with slow red warning bead
      const rodX = bLeft + bWidth * 0.82;
      c.strokeStyle = 'rgba(216, 214, 208, 0.55)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(rodX, roofY);
      c.lineTo(rodX, roofY - 40);
      c.stroke();
      if (Math.sin(t * 2.2) > 0) {
        const bGlow = c.createRadialGradient(rodX, roofY - 40, 0.5, rodX, roofY - 40, 8);
        bGlow.addColorStop(0, 'rgba(224, 90, 43, 0.9)');
        bGlow.addColorStop(1, 'rgba(224, 90, 43, 0)');
        c.fillStyle = bGlow;
        c.fillRect(rodX - 8, roofY - 48, 16, 16);
      }

      // Main brutalist prefabricated concrete facade block
      c.fillStyle = '#171B1F';
      c.fillRect(bLeft, roofY, bWidth, bHeight);
      // Crisp top roof parapet cornice line
      c.fillStyle = '#252B30';
      c.fillRect(bLeft - 3, roofY - 4, bWidth + 6, 5);
      c.strokeStyle = 'rgba(216, 214, 208, 0.14)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(bLeft - 3, roofY - 4);
      c.lineTo(bLeft + bWidth + 3, roofY - 4);
      c.stroke();

      const cellW = bWidth / cols;
      const cellH = (h * 0.72) / rows;

      // Concrete prefabricated slab horizontal & vertical expansion joints (with highlight bevel)
      for (let r = 0; r <= rows; r++) {
        const y = roofY + 8 + r * cellH;
        c.strokeStyle = '#0B0D0F';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(bLeft, y);
        c.lineTo(bLeft + bWidth, y);
        c.stroke();
        c.strokeStyle = 'rgba(216, 214, 208, 0.05)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(bLeft, y + 1.4);
        c.lineTo(bLeft + bWidth, y + 1.4);
        c.stroke();
      }
      for (let col = 0; col <= cols; col++) {
        const x = bLeft + col * cellW;
        c.strokeStyle = col % 2 === 0 ? 'rgba(9, 11, 13, 0.9)' : 'rgba(9, 11, 13, 0.42)';
        c.lineWidth = col % 2 === 0 ? 1.4 : 0.8;
        c.beginPath();
        c.moveTo(x, roofY + 4);
        c.lineTo(x, h);
        c.stroke();
      }

      // Two recessed vertical stairwell dark shafts (竖向楼梯间暗井) with narrow dim landing windows
      stairwellCols.forEach((sc) => {
        const sx = bLeft + sc * cellW + 2;
        const sw = cellW - 4;
        c.fillStyle = '#0F1215';
        c.fillRect(sx, roofY + 8, sw, bHeight);
        // Vertical concrete shaft seam borders
        c.strokeStyle = '#252B30';
        c.lineWidth = 1;
        c.strokeRect(sx, roofY + 8, sw, bHeight);

        // Offset half-landing stairwell strip lights
        for (let r = 0; r < rows; r++) {
          const ly = roofY + 8 + (r + 0.55) * cellH;
          const isLitStair = (sc === 3 && (r === 1 || r === 4)) || (sc === 8 && r === 2);
          c.fillStyle = isLitStair ? 'rgba(188, 198, 196, 0.34)' : '#0A0C0E';
          c.fillRect(sx + sw * 0.25, ly, sw * 0.5, cellH * 0.42);
          c.strokeStyle = '#1E2328';
          c.lineWidth = 0.7;
          c.strokeRect(sx + sw * 0.25, ly, sw * 0.5, cellH * 0.42);
        }
      });

      const actCfg = WORLD_ACTS[stateRef.current.worldAct];
      // Subtle pre-dawn sky glow along rooftop when in Act III (04:40)
      if (actCfg.skyMode === 'pre-dawn') {
        const dawnSky = c.createLinearGradient(0, 0, 0, roofY + 24);
        dawnSky.addColorStop(0, 'rgba(54, 82, 92, 0.34)');
        dawnSky.addColorStop(1, 'rgba(17, 20, 23, 0)');
        c.fillStyle = dawnSky;
        c.fillRect(0, 0, w, roofY + 24);
      }

      // Target lit windows coupled directly to Three-Act Timeline (22% -> 5% -> 11%)
      const targetLitCount = Math.max(3, Math.round(windows.length * actCfg.litRatio));
      let currentLit = 0;
      for (let i = 0; i < windows.length; i++) {
        if (windows[i].lit) currentLit++;
      }

      // Apartment windows: 3 light temperatures (warm sodium / cool fluorescent / flickering blue TV) + curtains + cross-mullions
      for (let i = 0; i < windows.length; i++) {
        const win = windows[i];
        if (currentLit > targetLitCount + 1 && win.lit && i % 3 === 0) {
          win.lit = false;
          currentLit--;
        } else if (currentLit < targetLitCount - 1 && !win.lit && (win.col * 7 + win.row * 3) % 5 === 0) {
          win.lit = true;
          win.kind = actCfg.skyMode === 'pre-dawn' ? 'cool' : win.kind;
          win.baseAlpha = 0.65 + Math.random() * 0.25;
          currentLit++;
        } else if (t > win.nextToggleAt) {
          win.nextToggleAt = t + 8 + Math.random() * 18;
          if (win.lit && currentLit > targetLitCount && Math.random() < 0.45) {
            win.lit = false;
            currentLit--;
          } else if (!win.lit && currentLit < targetLitCount && Math.random() < 0.16) {
            win.lit = true;
            win.kind = actCfg.skyMode === 'pre-dawn' ? 'cool' : win.kind;
            win.baseAlpha = 0.62 + Math.random() * 0.28;
            currentLit++;
          }
        }

        const wx = bLeft + win.col * cellW + cellW * 0.16;
        const wy = roofY + 8 + win.row * cellH + cellH * 0.18;
        const ww = cellW * 0.68;
        const wh = cellH * 0.62;

        // Deep dark recessed concrete window reveal
        c.fillStyle = '#090B0D';
        c.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

        if (win.lit) {
          let flicker = 0.88 + 0.09 * Math.sin(t * win.speed + win.phase);
          if (win.kind === 'tv') {
            // Authentic CRT television scene-cut flicker
            flicker =
              0.68 +
              0.22 * Math.sin(t * 6.4 + win.phase) +
              0.12 * Math.cos(t * 14.2 + win.phase * 2.1);
          }
          const alpha = Math.min(0.96, Math.max(0.38, win.baseAlpha * flicker));

          // Soft ambient window light spill onto surrounding concrete panels
          const spillR = Math.max(ww, wh) * 2.15;
          const spill = c.createRadialGradient(
            wx + ww * 0.5,
            wy + wh * 0.5,
            2,
            wx + ww * 0.5,
            wy + wh * 0.5,
            spillR
          );
          if (win.kind === 'warm') {
            spill.addColorStop(0, `rgba(224, 102, 46, ${(alpha * 0.34).toFixed(3)})`);
            spill.addColorStop(1, 'rgba(224, 90, 43, 0)');
          } else if (win.kind === 'tv') {
            spill.addColorStop(0, `rgba(116, 162, 198, ${(alpha * 0.32).toFixed(3)})`);
            spill.addColorStop(1, 'rgba(116, 162, 198, 0)');
          } else {
            spill.addColorStop(0, `rgba(212, 220, 222, ${(alpha * 0.24).toFixed(3)})`);
            spill.addColorStop(1, 'rgba(212, 220, 222, 0)');
          }
          c.fillStyle = spill;
          c.fillRect(wx + ww * 0.5 - spillR, wy + wh * 0.5 - spillR, spillR * 2, spillR * 2);

          // Interior window glass illumination
          if (win.kind === 'warm') {
            c.fillStyle = `rgba(232, 126, 66, ${alpha.toFixed(3)})`;
          } else if (win.kind === 'tv') {
            c.fillStyle = `rgba(136, 178, 208, ${(alpha * 0.85).toFixed(3)})`;
          } else {
            c.fillStyle = `rgba(210, 218, 218, ${(alpha * 0.82).toFixed(3)})`;
          }
          c.fillRect(wx, wy, ww, wh);

          // Curtain silhouette (窗帘剪影) draped along left or right edge
          if (win.curtainSide !== 0) {
            c.fillStyle = 'rgba(16, 19, 22, 0.42)';
            const cw = ww * win.curtainWidth;
            const cxStart = win.curtainSide < 0 ? wx : wx + ww - cw;
            c.fillRect(cxStart, wy, cw, wh);
          }
        } else {
          // Unlit dark glass with faint cold sky reflection gradient
          c.fillStyle = (win.col + win.row) % 4 === 0 ? '#161B20' : '#101418';
          c.fillRect(wx, wy, ww, wh);
        }

        // Crisp cross-mullion window frame (窗框十字分格)
        c.strokeStyle = 'rgba(14, 17, 20, 0.9)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(wx + ww * 0.5, wy);
        c.lineTo(wx + ww * 0.5, wy + wh);
        c.moveTo(wx, wy + wh * 0.36);
        c.lineTo(wx + ww, wy + wh * 0.36);
        c.stroke();

        // Projecting concrete window sill
        c.fillStyle = 'rgba(56, 63, 70, 0.75)';
        c.fillRect(wx - 2, wy + wh + 1, ww + 4, 1.8);
      }

      // Fine diagonal nocturnal snow streaks blowing across facade
      c.lineWidth = 0.85;
      for (let i = 0; i < windStreaks.length; i++) {
        const s = windStreaks[i];
        s.x -= s.speed * dt;
        s.y += s.speed * 0.26 * dt;
        if (s.x < -0.15) {
          s.x = 1.15;
          s.y = Math.random();
        }
        if (s.y > 1.1) s.y = -0.05;
        const x1 = s.x * w + shiftX * 1.4;
        const y1 = s.y * h + shiftY * 1.2;
        c.strokeStyle = `rgba(216, 214, 208, ${s.alpha.toFixed(3)})`;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x1 - s.len, y1 + s.len * 0.26);
        c.stroke();
      }
    };

    // =========================================================================
    // 5) 106.4 MHz · RAIL SIGNAL (COMPLETE REWRITE: High-Speed Snowy Night Railway Cab View)
    // =========================================================================
    const renderRailSignal = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number
    ) => {
      // Deep snowy winter night sky -> frost horizon -> dark ballast roadbed
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070A0D');
      bg.addColorStop(0.42, '#10151A');
      bg.addColorStop(0.47, '#1B2127');
      bg.addColorStop(1, '#0C0E11');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Dynamic cab rail sway + parallax vanishing point
      const swayX = Math.sin(t * 2.2) * 2.6 + Math.sin(t * 5.7) * 0.8;
      const swayY = Math.cos(t * 4.4) * 1.1;
      const vpX = w * 0.5 + px * 20 + swayX;
      const vpY = h * 0.45 + py * 10 + swayY;

      // Distant snow-covered hillside ridge along horizon
      c.fillStyle = '#12161B';
      c.beginPath();
      c.moveTo(0, vpY);
      for (let x = 0; x <= w; x += 24) {
        const ridge = Math.sin(x * 0.022 + 1.2) * 9 + Math.cos(x * 0.055) * 5;
        c.lineTo(x, vpY - 8 - Math.abs(ridge));
      }
      c.lineTo(w, vpY);
      c.closePath();
      c.fill();

      // Snowy embankment shoulders on left and right of ballast corridor
      c.fillStyle = '#191E23';
      c.beginPath();
      c.moveTo(vpX - 8, vpY);
      c.lineTo(0, vpY + 6);
      c.lineTo(0, h);
      c.lineTo(vpX - w * 0.46, h);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(vpX + 8, vpY);
      c.lineTo(w, vpY + 6);
      c.lineTo(w, h);
      c.lineTo(vpX + w * 0.46, h);
      c.closePath();
      c.fill();

      // Occasional distant oncoming locomotive headlight fog-cone on parallel left track
      const trainCycle = (t * 0.085) % 1;
      const headlightStrength =
        trainCycle > 0.15 && trainCycle < 0.72
          ? Math.sin(((trainCycle - 0.15) / 0.57) * Math.PI)
          : 0;
      if (headlightStrength > 0.02) {
        const hlX = vpX - 18 - trainCycle * 22;
        const hlY = vpY + 2 + trainCycle * 10;
        const coneR = 45 + headlightStrength * 115;
        const cone = c.createRadialGradient(hlX, hlY, 2, hlX, hlY, coneR);
        cone.addColorStop(0, `rgba(244, 240, 224, ${(0.88 * headlightStrength).toFixed(3)})`);
        cone.addColorStop(0.28, `rgba(218, 226, 232, ${(0.34 * headlightStrength).toFixed(3)})`);
        cone.addColorStop(1, 'rgba(180, 198, 210, 0)');
        c.fillStyle = cone;
        c.fillRect(hlX - coneR, hlY - coneR, coneR * 2, coneR * 2);

        // Twin locomotive beam flare
        c.fillStyle = `rgba(255, 252, 242, ${(0.95 * headlightStrength).toFixed(3)})`;
        c.beginPath();
        c.arc(hlX, hlY, 1.8 + headlightStrength * 2.2, 0, Math.PI * 2);
        c.fill();
      }

      // Horizon atmospheric fog band
      const fog = c.createLinearGradient(0, vpY - 28, 0, vpY + 34);
      fog.addColorStop(0, 'rgba(180, 190, 198, 0)');
      fog.addColorStop(0.5, 'rgba(168, 178, 188, 0.14)');
      fog.addColorStop(1, 'rgba(168, 178, 188, 0)');
      c.fillStyle = fog;
      c.fillRect(0, vpY - 28, w, 62);

      // Determine active rhythmic block signal color (cycles Crimson Red -> Amber -> Cold White)
      const signalPhase = Math.floor(t * 0.55) % 3;
      const sigColorRGB =
        signalPhase === 0 ? [232, 74, 42] : signalPhase === 1 ? [232, 148, 48] : [214, 228, 236];

      // Rushing perspective railway sleepers (枕木) + subtle ballast snow highlight
      const speed = 2.15;
      const tieCount = 28;
      for (let i = 0; i < tieCount; i++) {
        const zRaw = (i / tieCount + ((t * speed) % 1)) % 1;
        const z = Math.pow(zRaw, 2.55);
        const y = vpY + z * (h - vpY + 24);
        const halfSpan = 10 + z * w * 0.44;
        const tieH = Math.max(1, z * 5.2);
        const alpha = Math.min(0.82, 0.08 + z * 0.72);

        // Dark creosote wood sleeper
        c.fillStyle = `rgba(38, 43, 48, ${alpha.toFixed(3)})`;
        c.fillRect(vpX - halfSpan, y, halfSpan * 2, tieH);
        // Thin frost edge catching overhead moonlight / signal glow
        c.fillStyle = `rgba(${sigColorRGB[0]}, ${sigColorRGB[1]}, ${sigColorRGB[2]}, ${(z * 0.14).toFixed(3)})`;
        c.fillRect(vpX - halfSpan * 0.85, y, halfSpan * 1.7, Math.max(0.6, tieH * 0.28));
      }

      // Twin gleaming steel rails catching both moonlight and active signal lamp color
      const railBottomHalf = w * 0.31;
      const drawRail = (dir: -1 | 1) => {
        // Dark rail shadow base
        c.strokeStyle = 'rgba(12, 15, 18, 0.9)';
        c.lineWidth = 4.2;
        c.beginPath();
        c.moveTo(vpX + dir * 3.5, vpY);
        c.lineTo(vpX + dir * railBottomHalf, h);
        c.stroke();

        // Cold steel specular top surface
        const railGrad = c.createLinearGradient(vpX, vpY, vpX + dir * railBottomHalf, h);
        railGrad.addColorStop(0, 'rgba(180, 188, 194, 0.25)');
        railGrad.addColorStop(0.45, 'rgba(226, 230, 232, 0.82)');
        railGrad.addColorStop(1, `rgba(${sigColorRGB[0]}, ${sigColorRGB[1]}, ${sigColorRGB[2]}, 0.72)`);
        c.strokeStyle = railGrad;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(vpX + dir * 3, vpY);
        c.lineTo(vpX + dir * railBottomHalf, h);
        c.stroke();
      };
      drawRail(-1);
      drawRail(1);

      // Parallel overhead catenary contact & messenger wires converging to vanishing point
      c.strokeStyle = 'rgba(162, 170, 178, 0.24)';
      c.lineWidth = 0.85;
      [-0.44, -0.34, 0.34, 0.44].forEach((offset) => {
        c.beginPath();
        c.moveTo(vpX + offset * 10, vpY - 12);
        c.lineTo(vpX + offset * w * 1.12, 0);
        c.stroke();
      });

      // High-speed passing overhead catenary steel truss gantries & lattice poles on BOTH sides
      const gantryCount = 6;
      for (let i = 0; i < gantryCount; i++) {
        const cycle = (i / gantryCount + ((t * 0.72) % 1)) % 1;
        const z = Math.pow(cycle, 2.45);
        const sideOffset = 14 + z * w * 0.5;
        const baseY = vpY + z * (h - vpY + 46);
        const poleH = 34 + z * h * 1.15;
        const topY = baseY - poleH;
        const poleW = Math.max(1.5, z * 9.5);
        const poleAlpha = Math.min(0.96, 0.25 + z * 0.75);

        const leftX = vpX - sideOffset;
        const rightX = vpX + sideOffset;

        // Left & right steel lattice masts
        c.fillStyle = `rgba(11, 14, 17, ${poleAlpha.toFixed(3)})`;
        c.fillRect(leftX - poleW * 0.5, topY, poleW, poleH);
        c.fillRect(rightX - poleW * 0.5, topY, poleW, poleH);

        // Overhead horizontal steel truss bridge connecting both masts (catenary gantry)
        const bridgeY = topY + poleH * 0.1;
        const trussH = Math.max(2, z * 11);
        c.strokeStyle = `rgba(18, 22, 26, ${poleAlpha.toFixed(3)})`;
        c.lineWidth = Math.max(1, z * 2.6);
        c.beginPath();
        c.moveTo(leftX, bridgeY);
        c.lineTo(rightX, bridgeY);
        c.moveTo(leftX, bridgeY + trussH);
        c.lineTo(rightX, bridgeY + trussH);
        c.stroke();

        // Subtle metallic rim catchlight on closer gantries
        if (z > 0.22) {
          c.strokeStyle = `rgba(168, 176, 184, ${(z * 0.22).toFixed(3)})`;
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(leftX + poleW * 0.5, topY);
          c.lineTo(leftX + poleW * 0.5, baseY);
          c.moveTo(rightX - poleW * 0.5, topY);
          c.lineTo(rightX - poleW * 0.5, baseY);
          c.stroke();
        }

        // Wayside multi-aspect block signal mast on right gantry (Red / Amber / Cold White fog halo!)
        if (i % 2 === 0 && z > 0.035) {
          const lampX = rightX - poleW - z * 12;
          const lampY = topY + poleH * 0.34;
          const aspect = (i / 2 + signalPhase) % 3;
          const rgb = aspect === 0 ? [232, 74, 42] : aspect === 1 ? [232, 148, 48] : [224, 236, 242];
          const lampR = 20 + z * 68;
          const intensity = Math.min(1, z * 2.8);

          // Signal housing hood
          c.fillStyle = '#090B0D';
          c.fillRect(lampX - Math.max(2, z * 6), lampY - Math.max(4, z * 12), Math.max(4, z * 12), Math.max(8, z * 24));

          // Volumetric fog bloom illuminating nearby air & rails
          const halo = c.createRadialGradient(lampX, lampY, 1, lampX, lampY, lampR);
          halo.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.92 * intensity).toFixed(3)})`);
          halo.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.42 * intensity).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
          c.fillStyle = halo;
          c.fillRect(lampX - lampR, lampY - lampR, lampR * 2, lampR * 2);

          // Hot lens core
          c.fillStyle = `rgb(${Math.min(255, rgb[0] + 25)}, ${Math.min(255, rgb[1] + 25)}, ${Math.min(255, rgb[2] + 25)})`;
          c.beginPath();
          c.arc(lampX, lampY, Math.max(1.8, z * 5.2), 0, Math.PI * 2);
          c.fill();
        }
      }

      // Radial perspective windblown snow streaks rushing out from vanishing point into viewer!
      c.lineCap = 'round';
      for (let i = 0; i < railSnow.length; i++) {
        const sp = railSnow[i];
        sp.dist += sp.speed * dt * (0.35 + sp.dist * 1.45);
        if (sp.dist > 1.12) {
          sp.dist = 0.02 + Math.random() * 0.08;
          sp.angle = Math.random() * Math.PI * 2;
        }
        const r0 = Math.pow(sp.dist, 1.9) * Math.max(w, h) * 0.72;
        const r1 = Math.pow(Math.min(1.2, sp.dist + 0.055), 1.9) * Math.max(w, h) * 0.72;
        const x0 = vpX + Math.cos(sp.angle) * r0;
        const y0 = vpY + Math.sin(sp.angle) * r0 * 0.85;
        const x1 = vpX + Math.cos(sp.angle) * r1;
        const y1 = vpY + Math.sin(sp.angle) * r1 * 0.85;

        const alpha = Math.min(0.72, sp.dist * 0.78);
        c.strokeStyle = `rgba(220, 224, 228, ${alpha.toFixed(3)})`;
        c.lineWidth = sp.size * (0.45 + sp.dist * 0.85);
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
      }
    };

    // =========================================================================
    // 6) 94.0 MHz · NUMBER STATION (COMPLETE REWRITE: Cipher Matrix + Red Morse Tape + RF Waterfall)
    // =========================================================================
    const renderNumberStation = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      px: number,
      py: number,
      morsePulse: number,
      locked: boolean
    ) => {
      c.fillStyle = '#050607';
      c.fillRect(0, 0, w, h);

      // --- Zone 1 (Full Backdrop + Top): Vertical Cold-War Encrypted Number Matrix ---
      c.font = '500 9.5px "IBM Plex Mono", monospace';
      c.textAlign = 'center';
      const rowHeight = 15;

      for (let i = 0; i < cipherCols.length; i++) {
        const col = cipherCols[i];
        col.y += col.speed * dt;
        if (col.y > 1) col.y -= 1;

        if (Math.random() < 0.28) {
          const idx = Math.floor(Math.random() * col.chars.length);
          col.chars[idx] = CIPHER_POOL[Math.floor(Math.random() * CIPHER_POOL.length)];
        }

        const cxPos = col.x * w + px * 6;
        for (let r = 0; r < col.chars.length; r++) {
          const yPos = ((col.y * (h * 0.72) + r * rowHeight) % (h * 0.72)) + 16;
          const isHead = r === col.accentRow;
          if (isHead) {
            c.fillStyle =
              morsePulse > 0.45
                ? `rgba(224, 90, 43, ${(0.72 + morsePulse * 0.26).toFixed(3)})`
                : 'rgba(216, 214, 208, 0.56)';
          } else {
            const fade = Math.max(0.08, 0.34 - (r / col.chars.length) * 0.16);
            c.fillStyle = `rgba(182, 188, 192, ${(fade * (0.75 + morsePulse * 0.35)).toFixed(3)})`;
          }
          c.fillText(col.chars[r], cxPos, yPos);
        }
      }
      c.textAlign = 'left';

      // --- Zone 2 (Middle Band): Horizontal Red Morse Pulse Oscilloscope Paper Tape ---
      const tapeY = h * 0.41 + py * 4;
      const tapeH = h * 0.21;
      const tapeLeft = 14;
      const tapeW = w - 28;

      // Dark chart-recorder paper strip background
      c.fillStyle = 'rgba(11, 13, 15, 0.92)';
      c.fillRect(tapeLeft, tapeY, tapeW, tapeH);
      c.strokeStyle = locked ? 'rgba(224, 90, 43, 0.58)' : 'rgba(134, 139, 144, 0.32)';
      c.lineWidth = 1;
      c.strokeRect(tapeLeft, tapeY, tapeW, tapeH);

      // Millimeter chart-paper gridlines
      c.strokeStyle = 'rgba(224, 90, 43, 0.12)';
      c.lineWidth = 0.6;
      for (let gx = tapeLeft + 14; gx < tapeLeft + tapeW; gx += 14) {
        c.beginPath();
        c.moveTo(gx, tapeY);
        c.lineTo(gx, tapeY + tapeH);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(tapeLeft, tapeY + tapeH * 0.5);
      c.lineTo(tapeLeft + tapeW, tapeY + tapeH * 0.5);
      c.stroke();

      // Sample current Morse envelope into scrolling tape history
      morseTapeHistory[morseTapeCursor] = morsePulse;
      morseTapeCursor = (morseTapeCursor + 1) % morseTapeHistory.length;

      // Render crisp red/sodium square-wave Morse pulse trace scrolling left-to-right
      const baselineY = tapeY + tapeH * 0.78;
      const peakAmp = tapeH * 0.56;
      c.beginPath();
      for (let i = 0; i < morseTapeHistory.length; i++) {
        const sampleIdx = (morseTapeCursor + i) % morseTapeHistory.length;
        const val = morseTapeHistory[sampleIdx];
        const x = tapeLeft + (i / (morseTapeHistory.length - 1)) * (tapeW - 14);
        const jitter = val > 0.3 ? (Math.sin(t * 48 + i * 1.9) * 1.4) : (Math.sin(i * 3.1 + t * 14) * 0.6);
        const y = baselineY - val * peakAmp + jitter;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      // Subtle red phosphor glow under trace
      c.strokeStyle = 'rgba(224, 90, 43, 0.34)';
      c.lineWidth = 4.2;
      c.stroke();
      // Razor-sharp red ink trace
      c.strokeStyle = '#E05A2B';
      c.lineWidth = 1.5;
      c.stroke();

      // Live stylus needle at right end of paper tape
      const tipX = tapeLeft + tapeW - 14;
      const tipY = baselineY - morsePulse * peakAmp;
      c.fillStyle = '#F2EBE2';
      c.fillRect(tipX - 2, tipY - 2, 4, 4);

      // Tape header micro-legend
      c.font = '500 8px "IBM Plex Mono", monospace';
      c.fillStyle = 'rgba(216, 214, 208, 0.72)';
      c.fillText('MORSE TAPE // P-9-4', tapeLeft + 6, tapeY + 11);
      c.fillStyle = locked ? '#E05A2B' : '#868B90';
      c.fillText(locked ? 'CARRIER LOCKED' : 'SEEKING 94.00', tapeLeft + tapeW - 76, tapeY + 11);

      // --- Zone 3 (Lower Band): Scrolling Distorted RF Spectrogram Waterfall ---
      const wfY = tapeY + tapeH + 8;
      const wfH = Math.max(38, h * 0.17);
      if (wfCtx) {
        const wW = wfCanvas.width;
        const wH = wfCanvas.height;
        // Shift waterfall down 1 row
        wfCtx.drawImage(wfCanvas, 0, 0, wW, wH - 1, 0, 1, wW, wH - 1);

        // Paint fresh RF spectrum scanline at top row (y = 0)
        for (let x = 0; x < wW; x++) {
          const norm = x / wW;
          const distFromCenter = Math.abs(norm - 0.5);
          // Central 94.0 MHz carrier + Morse sideband bloom + cold shortwave noise floor
          const carrier = Math.exp(-Math.pow(distFromCenter / 0.022, 2)) * (0.45 + morsePulse * 0.55);
          const sideband =
            Math.exp(-Math.pow((distFromCenter - 0.085) / 0.032, 2)) * morsePulse * 0.65;
          const noise = Math.random() * 0.18 + Math.sin(x * 0.45 + t * 9) * 0.04;
          const energy = Math.min(1, carrier + sideband + noise);

          if (energy > 0.62) {
            wfCtx.fillStyle = `rgba(224, 90, 43, ${energy.toFixed(2)})`;
          } else if (energy > 0.28) {
            wfCtx.fillStyle = `rgba(196, 202, 200, ${(energy * 0.78).toFixed(2)})`;
          } else {
            wfCtx.fillStyle = `rgba(48, 66, 68, ${(energy * 1.4).toFixed(2)})`;
          }
          wfCtx.fillRect(x, 0, 1, 1);
        }

        c.save();
        c.imageSmoothingEnabled = false;
        c.drawImage(wfCanvas, tapeLeft, wfY, tapeW, wfH);
        c.restore();

        // Center 94.00 MHz vertical carrier marker hairline
        c.strokeStyle = 'rgba(224, 90, 43, 0.55)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(tapeLeft + tapeW * 0.5, wfY);
        c.lineTo(tapeLeft + tapeW * 0.5, wfY + wfH);
        c.stroke();

        c.strokeStyle = 'rgba(134, 139, 144, 0.28)';
        c.lineWidth = 0.9;
        c.strokeRect(tapeLeft, wfY, tapeW, wfH);

        c.font = '500 8px "IBM Plex Mono", monospace';
        c.fillStyle = 'rgba(7, 8, 10, 0.76)';
        c.fillRect(tapeLeft + 3, wfY + 2, 74, 11);
        c.fillRect(tapeLeft + tapeW - 62, wfY + 2, 59, 11);
        c.fillStyle = 'rgba(216, 214, 208, 0.78)';
        c.fillText('RF WATERFALL', tapeLeft + 6, wfY + 10);
        c.fillStyle = 'rgba(224, 90, 43, 0.85)';
        c.fillText('94.00 MHz', tapeLeft + tapeW - 56, wfY + 10);
      }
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
      if (now - lastTime < 28) return;
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const st = stateRef.current;
      st.smoothPx += (st.parallaxX - st.smoothPx) * Math.min(1, dt * 8);
      st.smoothPy += (st.parallaxY - st.smoothPy) * Math.min(1, dt * 8);

      const rawBass = radioEngine.getBassEnergy(elapsed);
      st.smoothBass += (rawBass - st.smoothBass) * Math.min(1, dt * 16);
      const rawMorse = radioEngine.getMorsePulse(elapsed);
      st.smoothMorse += (rawMorse - st.smoothMorse) * Math.min(1, dt * 18);

      // Hardware lock-in momentary optical compression/recoil bounce
      let recoilScale = 1;
      if (st.lockRecoil > 0.005) {
        recoilScale = 1 - Math.sin(st.lockRecoil * Math.PI) * 0.022;
        st.lockRecoil = Math.max(0, st.lockRecoil - dt * 4.2);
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
          renderRailSignal(ctx, width, height, elapsed, dt, st.smoothPx, st.smoothPy);
          break;
        case 'number-station':
          renderNumberStation(
            ctx,
            width,
            height,
            elapsed,
            dt,
            st.smoothPx,
            st.smoothPy,
            st.smoothMorse,
            st.isLocked
          );
          break;
      }
      ctx.restore();

      // Global atmospheric snow/frost wind overlay modulated by active Three-Act + WeatherSeed
      const activeAct = WORLD_ACTS[st.worldAct];
      const wCfg = WEATHER_SEEDS[st.weatherSeed];
      if (st.mode === 'night-shift' || st.mode === 'after-lights' || st.mode === 'rail-signal') {
        const extraFlakes = Math.min(72, Math.floor(activeAct.snowDensity * 34 * wCfg.snowMultiplier));
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle =
          st.weatherSeed === 'NW_BLOWING'
            ? 'rgba(226, 232, 238, 0.30)'
            : st.weatherSeed === 'DAWN_THAW'
              ? 'rgba(176, 198, 206, 0.22)'
              : activeAct.skyMode === 'deep-freeze'
                ? 'rgba(216, 224, 232, 0.24)'
                : 'rgba(216, 214, 208, 0.16)';
        ctx.lineWidth = st.weatherSeed === 'NW_BLOWING' ? 1.15 : 0.85;
        const windDx = activeAct.windKmh * (0.45 + wCfg.windIntensity * 1.15);
        ctx.beginPath();
        for (let i = 0; i < extraFlakes; i++) {
          const sx =
            ((i * 97.3 + elapsed * (42 + activeAct.windKmh * (1.2 + wCfg.windIntensity * 2.1))) %
              (width + 40)) -
            20;
          const sy = ((i * 53.7 + elapsed * (40 + (i % 5) * 14)) % (height + 20)) - 10;
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - windDx * 0.42, sy + (st.weatherSeed === 'NW_BLOWING' ? 3.2 : 5.5));
        }
        ctx.stroke();
        ctx.restore();
      }

      // 94.0 MHz Act Status + Narrowband Filter Clarity Readout
      if (st.mode === 'number-station' && st.isLocked) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const nrActive = st.narrowbandNR >= 0.72;
        const tagText =
          st.allCluesSolved
            ? 'DECRYPTED // 0094 · 密封牛皮纸档案已解封'
            : nrActive
              ? 'NR LOCK // 0407·1119·0420·4073·0094 · PANEL 0094 在线'
              : st.worldAct === 'act1'
                ? 'STANDBY // 02:17 定时发报待机中'
                : st.worldAct === 'act2'
                  ? 'TX 02:17 // 调高窄带滤波 NR 滤除杂波'
                  : '04:40 END TX // 压差回稳安全线内';
        ctx.font = '600 8.5px "IBM Plex Mono", monospace';
        const tw = Math.min(width - 28, ctx.measureText(tagText).width + 14);
        ctx.fillStyle = 'rgba(10, 12, 14, 0.88)';
        ctx.fillRect(14, height - 102, tw, 16);
        ctx.strokeStyle =
          nrActive || st.allCluesSolved || st.worldAct === 'act2'
            ? 'rgba(224, 90, 43, 0.78)'
            : 'rgba(134, 139, 144, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(14, height - 102, tw, 16);
        ctx.fillStyle = nrActive || st.allCluesSolved || st.worldAct === 'act2' ? '#E05A2B' : '#A8B0B6';
        ctx.fillText(tagText, 21, height - 91, width - 42);
        ctx.restore();
      }

      applyTuningDistortion(ctx, canvas.width, canvas.height, st.signal, elapsed);

      // Clear optical lock convergence frame flash (especially crisp when catching 94.0 MHz!)
      if (st.lockFlash > 0.01) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const inset = 4 + (1 - st.lockFlash) * 14;
        ctx.fillStyle = `rgba(216, 214, 208, ${(st.lockFlash * 0.14).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(224, 90, 43, ${(st.lockFlash * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
        ctx.restore();
        st.lockFlash = Math.max(0, st.lockFlash - dt * 4.2);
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
          className="pointer-events-none absolute inset-0 opacity-42"
          style={{ backgroundImage: `url(${grainUrl})`, backgroundRepeat: 'repeat' }}
        />
      )}
      {timeLayer === 'ARCHIVE' && (
        <div
          aria-hidden="true"
          className="archive-layer-grain pointer-events-none absolute inset-0"
        />
      )}
      <div aria-hidden="true" className="crt-scanlines pointer-events-none absolute inset-0 opacity-70" />
      <div aria-hidden="true" className="crt-vignette pointer-events-none absolute inset-0" />
    </div>
  );
};
