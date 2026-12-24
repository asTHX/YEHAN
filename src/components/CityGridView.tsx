import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Radio, Mail, X, Crosshair, Volume2, Sparkles } from 'lucide-react';
import {
  CITY_NODES,
  CityNode,
  PIPE_ANOMALY_POINT,
  computeSpatialReception,
} from '../data/cityNodes';
import { ClueId } from '../data/clues';
import { PUBLIC_STATIONS } from '../data/stations';
import { WORLD_ACTS, WorldActId } from '../data/worldTimeline';

interface CityGridViewProps {
  listenerPos: { x: number; y: number };
  worldAct: WorldActId;
  discoveredClues: ClueId[];
  onListenerMove: (pos: { x: number; y: number }) => void;
  onTuneToFrequency: (freq: number) => void;
  onOpenPostcard: (postcardId: string) => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
}

export const CityGridView: React.FC<CityGridViewProps> = ({
  listenerPos,
  worldAct,
  discoveredClues,
  onListenerMove,
  onTuneToFrequency,
  onOpenPostcard,
  onDiscoverClue,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<CityNode | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0 });

  const reception = useMemo(() => computeSpatialReception(listenerPos), [listenerPos]);
  const actCfg = WORLD_ACTS[worldAct];

  // Auto-discover CLUE-03 when listener crosshair hovers cleanly over underground pipe anomaly
  useEffect(() => {
    if (reception.overPipeAnomaly && !discoveredClues.includes('CLUE-03')) {
      onDiscoverClue('CLUE-03', 'GRID 地下供暖主管中点 0.420 低鸣脉冲');
    }
  }, [reception.overPipeAnomaly, discoveredClues, onDiscoverClue]);

  const stateRef = useRef({
    listenerPos,
    reception,
    selectedNodeId: selectedNode?.id ?? null,
    worldAct,
    discoveredClues,
  });

  useEffect(() => {
    stateRef.current = {
      listenerPos,
      reception,
      selectedNodeId: selectedNode?.id ?? null,
      worldAct,
      discoveredClues,
    };
  }, [listenerPos, reception, selectedNode, worldAct, discoveredClues]);

  // Pure Canvas Nocturnal Industrial City Map (Contours + River + Railway + Street Grid + 6 Landmarks)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 360;
    let height = 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(240, rect.width);
      height = Math.max(220, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let lastNow = performance.now();

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (now - lastNow < 30) return;
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      t += dt;

      const {
        listenerPos: lp,
        reception: rec,
        selectedNodeId,
        worldAct: act,
        discoveredClues: clues,
      } = stateRef.current;
      const cfg = WORLD_ACTS[act];

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Base industrial blueprint background (subtle pre-dawn tint in Act III)
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      if (cfg.skyMode === 'pre-dawn') {
        bg.addColorStop(0, '#10181D');
        bg.addColorStop(1, '#0D1215');
      } else if (cfg.skyMode === 'deep-freeze') {
        bg.addColorStop(0, '#0B0E11');
        bg.addColorStop(1, '#0F1317');
      } else {
        bg.addColorStop(0, '#0F1215');
        bg.addColorStop(1, '#121518');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 1) Northern Soviet city street block grid (红星路 & 铁西街区网格)
      const stepX = width / 10;
      const stepY = height / 9;
      ctx.strokeStyle = 'rgba(44, 49, 54, 0.42)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let i = 1; i < 10; i++) {
        ctx.moveTo(i * stepX, 0);
        ctx.lineTo(i * stepX, height);
      }
      for (let j = 1; j < 9; j++) {
        ctx.moveTo(0, j * stepY);
        ctx.lineTo(width, j * stepY);
      }
      ctx.stroke();

      // Major artery: 红星路 (horizontal-diagonal boulevard)
      ctx.strokeStyle = 'rgba(134, 139, 144, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.42);
      ctx.lineTo(width * 0.48, height * 0.44);
      ctx.lineTo(width, height * 0.36);
      ctx.stroke();

      // 2) Mathematical elevation contour ellipses (工业盆地等高线)
      const contourCenters = [
        { cx: 0.24, cy: 0.25, rx: 0.22, ry: 0.16 },
        { cx: 0.65, cy: 0.32, rx: 0.26, ry: 0.19 },
        { cx: 0.48, cy: 0.52, rx: 0.34, ry: 0.24 },
      ];
      ctx.strokeStyle = 'rgba(74, 107, 105, 0.24)';
      ctx.lineWidth = 0.85;
      contourCenters.forEach((c) => {
        for (let k = 1; k <= 3; k++) {
          ctx.beginPath();
          for (let a = 0; a <= Math.PI * 2 + 0.15; a += 0.22) {
            const wobble = 1 + Math.sin(a * 3 + k * 1.4) * 0.08 + Math.cos(a * 2 - k) * 0.05;
            const px = (c.cx + Math.cos(a) * c.rx * (0.45 + k * 0.32) * wobble) * width;
            const py = (c.cy + Math.sin(a) * c.ry * (0.45 + k * 0.32) * wobble) * height;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      });

      // 3) Frozen industrial river channel (西南冷河道)
      ctx.save();
      ctx.strokeStyle = 'rgba(42, 68, 76, 0.55)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, height * 0.84);
      ctx.bezierCurveTo(
        width * 0.22,
        height * 0.80,
        width * 0.36,
        height * 0.94,
        width * 0.64,
        height * 0.96
      );
      ctx.lineTo(width + 10, height * 0.92);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 174, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.restore();

      // 4) Railway mainlines (铁西货场线 + 编组站断头支线)
      ctx.save();
      ctx.strokeStyle = 'rgba(182, 186, 190, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(width * 0.06, height * 0.04);
      ctx.lineTo(width * 0.23, height * 0.23);
      ctx.lineTo(width * 0.68, height * 0.54);
      ctx.lineTo(width * 0.80, height * 0.78);
      ctx.lineTo(width * 0.96, height * 0.92);
      ctx.stroke();

      // Railway tie tick marks along the main corridor
      ctx.strokeStyle = 'rgba(216, 214, 208, 0.24)';
      ctx.lineWidth = 0.8;
      const railPts = [
        [0.23, 0.23, 0.68, 0.54],
        [0.68, 0.54, 0.80, 0.78],
      ];
      railPts.forEach(([x1, y1, x2, y2]) => {
        const steps = 16;
        const dx = (x2 - x1) * width;
        const dy = (y2 - y1) * height;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 3.5;
        const ny = (dx / len) * 3.5;
        for (let s = 1; s < steps; s++) {
          const rx = x1 * width + (dx * s) / steps;
          const ry = y1 * height + (dy * s) / steps;
          ctx.beginPath();
          ctx.moveTo(rx - nx, ry - ny);
          ctx.lineTo(rx + nx, ry + ny);
          ctx.stroke();
        }
      });

      // Dead-end rusty freight spur west of NODE-06 (C64-4073 parked here)
      ctx.strokeStyle = 'rgba(224, 90, 43, 0.52)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(width * 0.80, height * 0.78);
      ctx.lineTo(width * 0.62, height * 0.82);
      ctx.stroke();
      ctx.restore();

      // 5) Underground heating main pipe between NODE-02 & NODE-04 + 0.420 pulsing anomaly
      const n2 = CITY_NODES[1].mapPos;
      const n4 = CITY_NODES[3].mapPos;
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 90, 43, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(n2.x * width, n2.y * height);
      ctx.lineTo(n4.x * width, n4.y * height);
      ctx.stroke();
      ctx.restore();

      const ax = PIPE_ANOMALY_POINT.x * width;
      const ay = PIPE_ANOMALY_POINT.y * height;
      const pipePulse = 0.45 + 0.55 * Math.sin(t * 3.4);
      const clue3Found = clues.includes('CLUE-03');
      ctx.strokeStyle = clue3Found
        ? 'rgba(224, 90, 43, 0.75)'
        : `rgba(224, 90, 43, ${(0.25 + pipePulse * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay, 5 + pipePulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E05A2B';
      ctx.fillRect(ax - 1.5, ay - 1.5, 3, 3);

      // 6) Subtle radar sweep pulse emanating from PANEL 94 Tower
      const towerX = CITY_NODES[0].mapPos.x * width;
      const towerY = CITY_NODES[0].mapPos.y * height;
      const waveR = ((t * 38) % (Math.max(width, height) * 0.62)) + 8;
      const waveAlpha = Math.max(0, 1 - waveR / (Math.max(width, height) * 0.62)) * 0.22;
      ctx.strokeStyle = `rgba(224, 90, 43, ${waveAlpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(towerX, towerY, waveR, 0, Math.PI * 2);
      ctx.stroke();

      // 7) Six industrial landmarks
      CITY_NODES.forEach((node) => {
        const nx = node.mapPos.x * width;
        const ny = node.mapPos.y * height;
        const sig = rec.stationStrengths[node.stationId] ?? 0.5;
        const isSelected = selectedNodeId === node.id;
        const isNearest = rec.nearestNode.id === node.id;

        // Signal field ring around landmark
        const ringR = 14 + sig * 18;
        ctx.strokeStyle = isSelected
          ? 'rgba(224, 90, 43, 0.82)'
          : isNearest
            ? 'rgba(224, 90, 43, 0.44)'
            : 'rgba(134, 139, 144, 0.24)';
        ctx.lineWidth = isSelected ? 1.3 : 0.85;
        ctx.beginPath();
        ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Geometric node core marker
        ctx.fillStyle = isSelected || node.id === 'NODE-01' ? '#E05A2B' : '#D8D6D0';
        ctx.fillRect(nx - 3.5, ny - 3.5, 7, 7);
        ctx.strokeStyle = '#111315';
        ctx.lineWidth = 1;
        ctx.strokeRect(nx - 3.5, ny - 3.5, 7, 7);

        // Clean high-contrast micro label badge
        const label = node.nameZh;
        const freqTag = `${node.primaryFreq.toFixed(1)}`;
        ctx.font = '700 8px "IBM Plex Mono", monospace';
        const freqW = ctx.measureText(freqTag).width;
        ctx.font = '500 9px "Noto Sans SC", sans-serif';
        const lw = ctx.measureText(label).width;
        const boxW = Math.ceil(freqW + lw + 13);
        const lx = Math.max(6, Math.min(width - boxW - 6, nx - boxW * 0.5));
        const ly = ny > height * 0.72 ? ny - 23 : ny + 12;

        ctx.fillStyle = isSelected ? 'rgba(224, 90, 43, 0.92)' : 'rgba(17, 19, 21, 0.86)';
        ctx.fillRect(lx, ly, boxW, 14);
        ctx.strokeStyle = isSelected ? '#E05A2B' : 'rgba(66, 74, 82, 0.8)';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(lx, ly, boxW, 14);

        ctx.fillStyle = isSelected ? '#111315' : '#E05A2B';
        ctx.font = '700 8px "IBM Plex Mono", monospace';
        ctx.fillText(freqTag, lx + 4, ly + 10);

        ctx.fillStyle = isSelected ? '#111315' : '#ECEAE4';
        ctx.font = '500 9px "Noto Sans SC", sans-serif';
        ctx.fillText(label, lx + 4 + freqW + 5, ly + 10);
      });

      // 8) Draggable Listener Crosshair Reticle (移动收听点)
      const lx = lp.x * width;
      const ly = lp.y * height;

      // Dashed signal tether line to nearest node
      const nnx = rec.nearestNode.mapPos.x * width;
      const nny = rec.nearestNode.mapPos.y * height;
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 90, 43, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(nnx, nny);
      ctx.stroke();
      ctx.restore();

      // Crosshair outer arms & glowing center dot
      ctx.strokeStyle = '#E05A2B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(lx, ly, 11, 0, Math.PI * 2);
      ctx.moveTo(lx - 18, ly);
      ctx.lineTo(lx - 6, ly);
      ctx.moveTo(lx + 6, ly);
      ctx.lineTo(lx + 18, ly);
      ctx.moveTo(lx, ly - 18);
      ctx.lineTo(lx, ly - 6);
      ctx.moveTo(lx, ly + 6);
      ctx.lineTo(lx, ly + 18);
      ctx.stroke();

      ctx.fillStyle = '#F2EFE9';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Micro compass & sector annotation
      ctx.fillStyle = 'rgba(134, 139, 144, 0.72)';
      ctx.font = '500 8px "IBM Plex Mono", monospace';
      ctx.fillText('N44° // GRAY-WALL INDUSTRIAL BASIN', 8, 13);
      ctx.fillText('红星路', width * 0.04, height * 0.40);
      ctx.fillText('铁西货场线', width * 0.76, height * 0.65);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const toNormalized = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.06, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return;
    const dist = Math.hypot(
      e.clientX - dragStateRef.current.startX,
      e.clientY - dragStateRef.current.startY
    );
    if (dist > 5) {
      dragStateRef.current.moved = true;
      onListenerMove(toNormalized(e));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragStateRef.current.moved;
    dragStateRef.current.active = false;
    const norm = toNormalized(e);

    if (!wasMoved) {
      // Check if user tapped a city landmark node
      let hit: CityNode | null = null;
      let minDist = 0.095;
      for (const node of CITY_NODES) {
        const d = Math.hypot(norm.x - node.mapPos.x, norm.y - node.mapPos.y);
        if (d < minDist) {
          minDist = d;
          hit = node;
        }
      }
      if (hit) {
        setSelectedNode(hit);
        onListenerMove(hit.mapPos);
        return;
      }
      // Otherwise move listener crosshair directly to tap point
      onListenerMove(norm);
    }
  };

  const latNum = (44.18 + (1 - listenerPos.y) * 0.045).toFixed(3);
  const lonNum = (125.29 + listenerPos.x * 0.048).toFixed(3);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#111315]">
      {/* Top Grid Telemetry Bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#2C3136] bg-[#14171A] px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] tracking-[0.12em]">
            <Crosshair size={11} strokeWidth={1.25} className="text-[#E05A2B]" />
            <span className="font-semibold text-[#D8D6D0]">城市网格雷达</span>
            <span className="text-[#868B90]">
              {latNum}°N · {lonNum}°E
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono-tech text-[9px] text-[#868B90]">
            拖动十字准星测距衰减 · 点击地标查阅档案（当前时段：{actCfg.timeLabel} {actCfg.titleZh}）
          </p>
        </div>

        {reception.thermalHum > 0.35 && (
          <span className="ml-2 flex shrink-0 items-center gap-1 border border-[#E05A2B]/60 bg-[#E05A2B]/12 px-1.5 py-0.5 font-mono-tech text-[8.5px] text-[#E05A2B]">
            <Volume2 size={10} strokeWidth={1.25} />
            <span>50Hz 低鸣</span>
          </span>
        )}
      </div>

      {/* Interactive Canvas Map */}
      <div className="relative min-h-0 flex-1 border-b border-[#2C3136]">
        <canvas
          ref={canvasRef}
          data-testid="city-grid-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragStateRef.current.active = false;
          }}
          style={{ touchAction: 'none' }}
          className="block h-full w-full cursor-crosshair"
        />

        {/* Anomaly toast banner when hovering underground pipe midpoint */}
        {reception.overPipeAnomaly && (
          <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between border border-[#E05A2B] bg-[#111315]/94 px-2.5 py-1.5 font-mono-tech text-[9.5px] text-[#E05A2B]">
            <span>地下主管监测井 · 检测到 0.420 MPa 压差低鸣脉冲</span>
            <span>CLUE-03</span>
          </div>
        )}

        {/* Quick Landmark Selector Pills along map bottom edge */}
        <div className="absolute inset-x-2 bottom-2 flex items-center gap-1 overflow-x-auto pb-0.5">
          {CITY_NODES.map((node) => {
            const active = selectedNode?.id === node.id;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`grid-node-${node.id}`}
                onClick={() => {
                  setSelectedNode(node);
                  onListenerMove(node.mapPos);
                }}
                className={`shrink-0 border px-2 py-1 font-mono-tech text-[9px] whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#E05A2B] bg-[#E05A2B] font-semibold text-[#111315]'
                    : 'border-[#2C3136] bg-[#111315]/90 text-[#C8CBCF] active:border-[#E05A2B]'
                }`}
              >
                {node.code.replace('NODE-', 'N')} · {node.nameZh}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Spatial Signal Matrix (distance-coupled reception across 5 channels) */}
      <div className="shrink-0 bg-[#14171A] px-3.5 py-2.5">
        <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[9px] tracking-[0.12em] text-[#868B90]">
          <span>空间场强分布 · NEAR {reception.nearestNode.nameZh}</span>
          <span className="text-[#D8D6D0]">点按频段直跳调频</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {PUBLIC_STATIONS.map((st) => {
            const strength = reception.stationStrengths[st.id] ?? 0.5;
            const pct = Math.round(strength * 100);
            const isStrong = pct >= 82;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onTuneToFrequency(st.frequency)}
                className={`border px-1.5 py-1.5 text-left transition-colors active:border-[#E05A2B] ${
                  isStrong
                    ? 'border-[#E05A2B]/70 bg-[#1E2226]'
                    : 'border-[#2C3136] bg-[#111315]'
                }`}
              >
                <div className="flex items-baseline justify-between font-mono-tech">
                  <span className="text-[10px] font-bold text-[#ECEAE4]">
                    {st.frequency.toFixed(1)}
                  </span>
                  <span
                    className={`text-[8.5px] ${
                      isStrong ? 'text-[#E05A2B]' : 'text-[#868B90]'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>
                <div className="mt-1 h-[3px] w-full bg-[#24292E]">
                  <div
                    className={`h-full transition-all duration-150 ${
                      isStrong ? 'bg-[#E05A2B]' : 'bg-[#868B90]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 truncate text-[8.5px] text-[#9EA3A8]">{st.nameZh}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Landmark District Dossier Drawer Overlay */}
      {selectedNode && (
        <div className="absolute inset-x-0 bottom-0 z-30 max-h-[76%] border-t border-[#E05A2B]/60 bg-[#14171A] shadow-[0_-16px_40px_rgba(0,0,0,0.8)]">
          <div className="flex items-start justify-between border-b border-[#2C3136] px-4 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-tech text-[9.5px] text-[#868B90]">
                <span className="bg-[#E05A2B] px-1.5 py-0.5 font-semibold text-[#111315]">
                  {selectedNode.code}
                </span>
                <span className="truncate">{selectedNode.coords}</span>
              </div>
              <h2 className="mt-1 font-display-ind text-[16px] font-semibold text-[#ECEAE4]">
                {selectedNode.nameZh}
                <span className="ml-2 text-[11px] font-normal text-[#868B90]">
                  {selectedNode.subtitle}
                </span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              aria-label="关闭地标档案卡"
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0]"
            >
              <X size={14} strokeWidth={1.25} />
            </button>
          </div>

          <div className="panel-scroll max-h-[260px] space-y-2.5 overflow-y-auto px-4 py-3 text-[12px] select-text">
            <div className="grid grid-cols-1 gap-1.5 border border-[#2C3136] bg-[#111315] p-2.5 font-mono-tech text-[10px]">
              <div className="text-[#868B90]">
                海拔/结构：<span className="text-[#D8D6D0]">{selectedNode.elevation}</span>
              </div>
              <div className="text-[#868B90]">
                关联频点：<span className="text-[#E05A2B]">{selectedNode.freqNote}</span>
              </div>
            </div>

            <div>
              <p className="font-mono-tech text-[9px] tracking-[0.14em] text-[#868B90]">
                空间物理态 · PHYSICAL STATE
              </p>
              <p className="mt-1 font-serif-prose text-[12.5px] leading-[1.7] text-[#D8D6D0]">
                {selectedNode.physicalState}
              </p>
            </div>

            <div>
              <p className="font-mono-tech text-[9px] tracking-[0.14em] text-[#868B90]">
                环境底声 · ACOUSTIC FLOOR
              </p>
              <p className="mt-1 font-serif-prose text-[12px] leading-[1.66] text-[#B4B8BC]">
                {selectedNode.ambientSound}
              </p>
            </div>

            <div className="border-l-2 border-[#E05A2B]/70 bg-[#1B1E21] px-2.5 py-2">
              <p className="font-mono-tech text-[9px] tracking-[0.14em] text-[#E05A2B]">
                物件毛刺 · ARTIFACT DETAIL
              </p>
              <p className="mt-1 font-serif-prose text-[12px] leading-[1.66] text-[#D8D6D0]">
                {selectedNode.artifactDetail}
              </p>
            </div>

            {/* Special NODE-01 West Wall Loose Brick Interactive Discovery */}
            {selectedNode.directClueId && (
              <button
                type="button"
                data-testid="node01-brick-button"
                onClick={() =>
                  onDiscoverClue(
                    selectedNode.directClueId!,
                    'PANEL 94 西山墙内侧 1.1m 松动灰砖'
                  )
                }
                className={`flex w-full items-center justify-between border px-3 py-2 font-mono-tech text-[10.5px] transition-colors ${
                  discoveredClues.includes(selectedNode.directClueId)
                    ? 'border-[#E05A2B]/50 bg-[#E05A2B]/10 text-[#E05A2B]'
                    : 'border-[#E05A2B] bg-[#E05A2B]/20 text-[#F2EFE9] active:bg-[#E05A2B] active:text-[#111315]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles size={12} strokeWidth={1.25} />
                  <span>
                    {discoveredClues.includes(selectedNode.directClueId)
                      ? '已查验松砖暗格 · CLUE-05 (0094) 已入卷宗'
                      : selectedNode.directCluePrompt}
                  </span>
                </span>
                <span>0094</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-[#2C3136] bg-[#111315] px-4 py-2.5">
            <button
              type="button"
              onClick={() => onTuneToFrequency(selectedNode.primaryFreq)}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 border border-[#E05A2B] bg-[#E05A2B] font-mono-tech text-[10.5px] font-semibold text-[#111315]"
            >
              <Radio size={12} strokeWidth={1.5} />
              <span>调频至 {selectedNode.primaryFreq.toFixed(1)} MHz</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPostcard(selectedNode.postcardId)}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 border border-[#343A40] bg-[#1B1E21] font-mono-tech text-[10px] text-[#D8D6D0] active:border-[#D8D6D0]"
            >
              <Mail size={12} strokeWidth={1.25} />
              <span className="truncate">{selectedNode.postcardTitle}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
