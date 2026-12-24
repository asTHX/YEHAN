export const FREQ_MIN = 87.5;
export const FREQ_MAX = 108.0;
export const SIGNAL_LOCK_THRESHOLD = 0.94;
export const MAGNETIC_SNAP_RADIUS = 0.35;
export const SIGNAL_BANDWIDTH = 0.95;
export const HIDDEN_STATION_TOLERANCE = 0.05; // strict ±0.05 MHz manual precision

export interface StationRef {
  id: string;
  frequency: number;
  hidden?: boolean;
}

export interface SignalMetrics<T extends StationRef = StationRef> {
  nearestStation: T | null;
  distance: number;
  signal: number; // 0 (pure static) -> 1 (dead-on lock)
  isLocked: boolean;
  isHiddenLock: boolean;
  heterodyneHz: number; // gentle shortwave beat whistle frequency (strictly <= 860 Hz, 0 when locked or far away)
}

/**
 * Clamp frequency to [87.5, 108.0] and optionally round to 0.1 MHz precision.
 */
export function clampFrequency(freq: number, roundStep = false): number {
  const clamped = Math.min(FREQ_MAX, Math.max(FREQ_MIN, freq));
  return roundStep ? Math.round(clamped * 10) / 10 : clamped;
}

/**
 * Format frequency with fixed 1 decimal digit (e.g. "88.6").
 */
export function formatFrequency(freq: number): string {
  return clampFrequency(freq, false).toFixed(1);
}

/**
 * Compute continuous signal strength, lock state, and soft heterodyne beat pitch.
 * Supports hidden dark frequencies (e.g., 94.0 MHz Number Station) that require
 * strict manual precision (±0.05 MHz) with a narrow cryptic carrier skirt.
 */
export function computeSignalMetrics<T extends StationRef>(
  freq: number,
  stations: readonly T[]
): SignalMetrics<T> {
  if (stations.length === 0) {
    return {
      nearestStation: null,
      distance: Infinity,
      signal: 0,
      isLocked: false,
      isHiddenLock: false,
      heterodyneHz: 0,
    };
  }

  // First check if dial is inside a hidden station's narrow detection window
  for (const st of stations) {
    if (!st.hidden) continue;
    const d = Math.abs(freq - st.frequency);
    if (d <= HIDDEN_STATION_TOLERANCE + 1e-6) {
      return {
        nearestStation: st,
        distance: Math.round(d * 1000) / 1000,
        signal: 1,
        isLocked: true,
        isHiddenLock: true,
        heterodyneHz: 0,
      };
    }
    // Narrow cryptic interference ghost just outside ±0.05 MHz (0.05 .. 0.24 MHz)
    if (d < 0.24) {
      const normalized = 1 - (d - HIDDEN_STATION_TOLERANCE) / (0.24 - HIDDEN_STATION_TOLERANCE);
      const signal = Math.max(0.08, Math.pow(normalized, 2.2) * 0.68);
      return {
        nearestStation: st,
        distance: Math.round(d * 1000) / 1000,
        signal,
        isLocked: false,
        isHiddenLock: false,
        // Strictly gentle low-mid heterodyne <= 760 Hz
        heterodyneHz: Math.min(760, Math.round(190 + (d / 0.24) * 520)),
      };
    }
  }

  // Standard public broadcast stations
  const publicStations = stations.filter((s) => !s.hidden);
  if (publicStations.length === 0) {
    return {
      nearestStation: null,
      distance: Infinity,
      signal: 0,
      isLocked: false,
      isHiddenLock: false,
      heterodyneHz: 0,
    };
  }

  let nearest = publicStations[0];
  let minDist = Math.abs(freq - nearest.frequency);

  for (let i = 1; i < publicStations.length; i++) {
    const d = Math.abs(freq - publicStations[i].frequency);
    if (d < minDist) {
      minDist = d;
      nearest = publicStations[i];
    }
  }

  let signal = 0;
  if (minDist < SIGNAL_BANDWIDTH) {
    const normalized = 1 - minDist / SIGNAL_BANDWIDTH;
    signal = Math.pow(normalized, 1.55);
  }
  if (minDist <= 0.055) {
    signal = 1;
  }

  const isLocked = signal >= SIGNAL_LOCK_THRESHOLD;

  // Gentle low-pitched heterodyne strictly capped <= 860 Hz (never piercing)
  let heterodyneHz = 0;
  if (minDist > 0.05 && minDist < 1.1) {
    heterodyneHz = Math.min(860, Math.round(160 + (minDist / 1.1) * 680));
  }

  return {
    nearestStation: nearest,
    distance: Math.round(minDist * 1000) / 1000,
    signal: Math.min(1, Math.max(0, signal)),
    isLocked,
    isHiddenLock: false,
    heterodyneHz,
  };
}

/**
 * Determine if dial should magnetically snap to a nearby station on release.
 * Public stations snap crisply within ±0.35 MHz.
 * Hidden stations NEVER auto-capture from wide radius — only micro-seat when
 * the user has already manually aligned within ±0.05 MHz.
 */
export function computeMagneticSnap<T extends StationRef>(
  freq: number,
  stations: readonly T[],
  radius = MAGNETIC_SNAP_RADIUS
): T | null {
  // Check hidden station micro-detent first (±0.05 MHz only)
  for (const st of stations) {
    if (st.hidden && Math.abs(freq - st.frequency) <= HIDDEN_STATION_TOLERANCE + 1e-6) {
      return st;
    }
  }

  let candidate: T | null = null;
  let bestDist = Infinity;

  for (const st of stations) {
    if (st.hidden) continue;
    const dist = Math.abs(freq - st.frequency);
    if (dist <= radius + 1e-6 && dist < bestDist) {
      bestDist = dist;
      candidate = st;
    }
  }
  return candidate;
}

/**
 * Step inertial tuning wheel decay over dt seconds.
 * Velocity is measured in MHz / second.
 */
export function stepInertiaPhysics(
  freq: number,
  velocity: number,
  dtSeconds: number,
  frictionPerSecond = 4.6
): { frequency: number; velocity: number; stopped: boolean } {
  const safeDt = Math.min(0.05, Math.max(0, dtSeconds));
  const decay = Math.exp(-frictionPerSecond * safeDt);
  let nextVel = velocity * decay;
  let nextFreq = freq + nextVel * safeDt;

  if (nextFreq <= FREQ_MIN) {
    nextFreq = FREQ_MIN;
    nextVel = 0;
  } else if (nextFreq >= FREQ_MAX) {
    nextFreq = FREQ_MAX;
    nextVel = 0;
  }

  const stopped = Math.abs(nextVel) < 0.065;
  if (stopped) {
    nextVel = 0;
  }

  return {
    frequency: nextFreq,
    velocity: nextVel,
    stopped,
  };
}

const SCRAMBLE_GLYPHS = '░▒▓╳┼─│┌┐└┘▪▫·0123456789ABCDEFXZ/#%';

function seededHash(index: number, seed: number): number {
  let t = (index * 374761393 + seed * 668265263) | 0;
  t = (t ^ (t >>> 13)) * 1274126177;
  t = t ^ (t >>> 16);
  return (t >>> 0) / 4294967296;
}

/**
 * Progressively scramble broadcast monologue text when signal < 1.
 */
export function scrambleText(text: string, signal: number, tickSeed: number): string {
  if (signal >= 0.96) {
    return text;
  }

  const corruption = Math.min(1, Math.max(0, 1 - signal));
  const chars = Array.from(text);
  const out = new Array<string>(chars.length);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === ' ' || ch === '\n') {
      out[i] = ch;
      continue;
    }

    const r = seededHash(i + 1, tickSeed);
    if (r < corruption * 0.92) {
      const glyphIdx = Math.floor(seededHash(i + 97, tickSeed * 7 + 13) * SCRAMBLE_GLYPHS.length);
      out[i] = SCRAMBLE_GLYPHS[glyphIdx];
    } else {
      out[i] = ch;
    }
  }

  return out.join('');
}

/**
 * Format simulated rooftop nocturnal clock (locked to 23:00–04:59 broadcast window).
 */
export function formatNocturnalClock(date: Date): {
  timeString: string;
  shiftLabel: string;
} {
  const realHour = date.getHours();
  let broadcastHour: number;
  if (realHour >= 23 || realHour < 5) {
    broadcastHour = realHour;
  } else {
    const offset = realHour % 6;
    broadcastHour = (23 + offset) % 24;
  }

  const hh = String(broadcastHour).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  return {
    timeString: `${hh}:${mm}:${ss}`,
    shiftLabel: broadcastHour === 23 ? 'SHIFT A' : broadcastHour < 2 ? 'SHIFT B' : 'SHIFT C',
  };
}
