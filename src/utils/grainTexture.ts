/**
 * Generate a one-time static offscreen film grain tile data URL.
 * Zero per-frame SVG feTurbulence overhead.
 */
let cachedGrainDataUrl: string | null = null;

export function getFilmGrainDataUrl(): string {
  if (cachedGrainDataUrl) return cachedGrainDataUrl;
  if (typeof document === 'undefined') return '';

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Deterministic LCG noise so grain looks consistent and authentic
  let seed = 941994;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    // Slight cool cast matching #D8D6D0 / #111315
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = Math.min(255, v + 4);
    data[i + 3] = 28; // subtle tactile density
  }

  ctx.putImageData(imgData, 0, 0);
  cachedGrainDataUrl = canvas.toDataURL('image/png');
  return cachedGrainDataUrl;
}
