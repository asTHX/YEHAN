import { WEATHER_SEEDS, WeatherSeed } from '../data/lore';

export interface ListeningReceiptPayload {
  frequency: number;
  stationName: string;
  timestamp: string;
  excerpt: string;
  customNote?: string;
  tapeSide: 'A' | 'B';
  speedLabel: string;
  weather: WeatherSeed;
  serialCode: string;
}

/**
 * Pure procedural HTML5 Canvas generator that renders a vertical industrial
 * shortwave listening receipt PNG (收听凭证长图) and triggers a local browser download.
 * Zero external assets.
 */
export function downloadListeningReceiptPng(payload: ListeningReceiptPayload): void {
  const width = 640;
  const height = 980;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const weatherMeta = WEATHER_SEEDS[payload.weather];

  // Aged thermal receipt background
  ctx.fillStyle = '#ece5d5';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper fiber grain dots
  for (let i = 0; i < 1600; i++) {
    const x = (i * 197) % width;
    const y = (i * 353) % height;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(60, 50, 38, 0.05)' : 'rgba(255, 252, 240, 0.25)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer technical receipt frame
  ctx.strokeStyle = '#2d2b28';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, width - 52, height - 52);

  // Header bar
  ctx.fillStyle = '#1b1d1f';
  ctx.fillRect(42, 44, width - 84, 72);
  ctx.fillStyle = '#ece5d5';
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText('PANEL 94 · 灰墙短波', 62, 82);
  ctx.fillStyle = '#E05A2B';
  ctx.font = '600 14px "IBM Plex Mono", monospace';
  ctx.fillText(`RECEPTION VOUCHER // ${payload.serialCode}`, 62, 104);

  // Frequency & Station telemetry block
  ctx.fillStyle = '#1f2224';
  ctx.font = '700 62px "IBM Plex Mono", monospace';
  ctx.fillText(`${payload.frequency.toFixed(1)}`, 44, 198);
  ctx.fillStyle = '#E05A2B';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText('MHz', 228, 198);

  ctx.fillStyle = '#222426';
  ctx.font = '700 24px "Noto Sans SC", sans-serif';
  ctx.fillText(payload.stationName, 310, 178);
  ctx.fillStyle = '#5a564e';
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillText(`SIDE ${payload.tapeSide} · ${payload.speedLabel} · ${payload.timestamp}`, 310, 202);

  // Dashed divider
  ctx.save();
  ctx.strokeStyle = '#756e62';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(42, 232);
  ctx.lineTo(width - 42, 232);
  ctx.stroke();
  ctx.restore();

  // Procedural deterministic RF waveform plot
  const waveTop = 258;
  const waveH = 128;
  ctx.fillStyle = '#15181b';
  ctx.fillRect(42, waveTop, width - 84, waveH);
  ctx.strokeStyle = 'rgba(216, 214, 208, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(42, waveTop + waveH * 0.5);
  ctx.lineTo(width - 42, waveTop + waveH * 0.5);
  ctx.stroke();

  const seed = Math.round(payload.frequency * 10) + payload.excerpt.length;
  ctx.strokeStyle = Math.abs(payload.frequency - 94.0) < 0.2 ? '#E05A2B' : '#d8d6d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const barCount = 110;
  for (let i = 0; i < barCount; i++) {
    const x = 52 + (i / (barCount - 1)) * (width - 104);
    const amp =
      (0.18 +
        0.55 * Math.abs(Math.sin(i * 0.23 + seed * 0.17)) * Math.abs(Math.cos(i * 0.09 + seed))) *
      (waveH * 0.42);
    ctx.moveTo(x, waveTop + waveH * 0.5 - amp);
    ctx.lineTo(x, waveTop + waveH * 0.5 + amp);
  }
  ctx.stroke();

  ctx.fillStyle = '#868b90';
  ctx.font = '500 12px "IBM Plex Mono", monospace';
  ctx.fillText(`WEATHER: ${weatherMeta.nameZh} (${weatherMeta.tempRange})`, 52, waveTop + 20);
  ctx.fillText('TYPE-I FERRIC C-90 CAPTURE', width - 252, waveTop + 20);

  // Wrapped Chinese Broadcast Excerpt
  ctx.fillStyle = '#5a564e';
  ctx.font = '600 14px "IBM Plex Mono", monospace';
  ctx.fillText('RECORDED EXCERPT // 录存独白摘录', 44, 430);

  ctx.fillStyle = '#1d1f21';
  ctx.font = '500 22px "Noto Serif SC", serif';
  const maxTextW = width - 92;
  let y = 472;
  let line = '';
  for (const ch of payload.excerpt) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxTextW) {
      ctx.fillText(line, 44, y);
      line = ch;
      y += 38;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, 44, y);
    y += 46;
  }

  // Handwritten custom pencil note if present
  if (payload.customNote && payload.customNote.trim()) {
    ctx.save();
    ctx.translate(48, y + 12);
    ctx.rotate(-0.015);
    ctx.fillStyle = '#b5361d';
    ctx.font = 'italic 500 19px "Noto Serif SC", serif';
    ctx.fillText(`铅笔备注：${payload.customNote.trim()}`, 0, 0);
    ctx.restore();
  }

  // Bottom circular vermilion stamp & barcode footer
  const stampX = width - 134;
  const stampY = height - 156;
  ctx.save();
  ctx.translate(stampX, stampY);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#c43b20';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#c43b20';
  ctx.font = '700 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PANEL 94', 0, -14);
  ctx.font = '700 15px "IBM Plex Mono", monospace';
  ctx.fillText('VERIFIED', 0, 6);
  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.fillText(payload.timestamp, 0, 26);
  ctx.restore();

  // Procedural barcode strip bottom-left
  ctx.fillStyle = '#222426';
  for (let i = 0; i < 42; i++) {
    const bw = ((i * 7 + seed) % 3) + 1.5;
    ctx.fillRect(46 + i * 7, height - 122, bw, 44);
  }
  ctx.fillStyle = '#5a564e';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText('N44° / E126° · 楼顶私改短波中继台 · 本地生成凭证', 46, height - 56);

  // Trigger download
  const link = document.createElement('a');
  link.download = `PANEL94-${payload.frequency.toFixed(1)}MHz-${payload.serialCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
