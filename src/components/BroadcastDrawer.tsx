import React, { useEffect, useRef, useState } from 'react';
import { X, Radio, PhoneCall, FileText, Eraser, Check, LockOpen, AlertCircle } from 'lucide-react';
import { Station } from '../data/stations';
import {
  NIGHT_TELEMETRY_CURVE,
  PRESSURE_DANGER_LINE,
  RedactedSegment,
  WORLD_ACT_ORDER,
  WORLD_ACTS,
  WorldActId,
} from '../data/worldTimeline';
import {
  NODE_LORE,
  RELAY_WORLD_FOOTNOTE,
  STATION_PRIMARY_NODE,
  TimeLayer,
  WEATHER_SEEDS,
  WeatherSeed,
  WORLD_ACT_TO_ACT_ID,
} from '../data/lore';
import { ClueId } from '../data/clues';
import { formatFrequency } from '../utils/radioMath';

interface BroadcastDrawerProps {
  open: boolean;
  station: Station;
  worldAct: WorldActId;
  weatherSeed: WeatherSeed;
  timeLayer: TimeLayer;
  discoveredClues: ClueId[];
  activeParagraphIndex: number;
  onSelectAct: (act: WorldActId) => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
  onOpenEndingLetter: () => void;
  onSelectParagraph: (idx: number) => void;
  onClose: () => void;
}

/**
 * Interactive Finger-Wipe Redacted Archive Strip on Aged Thermal Receipt Paper.
 */
const RedactedWipeStrip: React.FC<{
  segment: RedactedSegment;
  alreadyDiscovered: boolean;
  onReveal: () => void;
}> = ({ segment, alreadyDiscovered, onReveal }) => {
  const [wipePct, setWipePct] = useState<number>(alreadyDiscovered ? 100 : 0);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const revealedRef = useRef(alreadyDiscovered);

  useEffect(() => {
    if (alreadyDiscovered) {
      setWipePct(100);
      revealedRef.current = true;
    } else {
      setWipePct(0);
      revealedRef.current = false;
    }
  }, [alreadyDiscovered, segment.id]);

  const advanceWipe = (deltaPct: number) => {
    setWipePct((prev) => {
      const next = Math.min(100, prev + deltaPct);
      if (next >= 78 && !revealedRef.current) {
        revealedRef.current = true;
        onReveal();
        return 100;
      }
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (revealedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    advanceWipe(28);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || revealedRef.current) return;
    const dx = Math.abs(e.clientX - lastXRef.current);
    lastXRef.current = e.clientX;
    if (dx > 1) {
      advanceWipe(dx * 0.65);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const isRevealed = wipePct >= 100;

  return (
    <div
      data-testid={`redacted-${segment.clueId}`}
      className={`border p-2.5 transition-colors ${
        isRevealed
          ? 'border-[#b5361d]/65 bg-[#f4eee0]'
          : 'border-[#9c917d] bg-[#e4dcc8]'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[9px]">
        <span className="flex items-center gap-1.5 font-semibold tracking-[0.1em] text-[#b5361d]">
          {isRevealed ? <Check size={11} strokeWidth={1.6} /> : <Eraser size={11} strokeWidth={1.4} />}
          <span>{segment.label}</span>
        </span>
        <span className={isRevealed ? 'font-semibold text-[#b5361d]' : 'text-[#5b5347]'}>
          {isRevealed ? `${segment.clueId} 已显影` : `擦拭进度 ${Math.round(wipePct)}%`}
        </span>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label={isRevealed ? segment.revealedText : `${segment.coverHint}，点击或滑动擦拭`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            advanceWipe(100);
          }
        }}
        style={{ touchAction: 'none' }}
        className="relative min-h-[58px] cursor-ew-resize overflow-hidden border border-[#8e826d] bg-[#faf5e8] px-3 py-2 select-none"
      >
        <p
          className={`font-serif-prose text-[12px] leading-[1.68] transition-opacity duration-300 ${
            isRevealed ? 'text-[#1c1a17] opacity-100' : 'text-[#3a342c] opacity-30'
          }`}
        >
          {segment.revealedText}
        </p>

        {!isRevealed && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#23211e] transition-all duration-100"
            style={{
              clipPath: `inset(0 0 0 ${wipePct.toFixed(0)}%)`,
              backgroundImage:
                'repeating-linear-gradient(-45deg, #2d2b27 0px, #2d2b27 4px, #1d1c19 4px, #1d1c19 8px)',
            }}
          >
            <span className="border border-[#5a544a] bg-[#161513]/95 px-2.5 py-1 font-mono-tech text-[9px] tracking-[0.1em] text-[#e5dec9]">
              ← {segment.coverHint} →
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Thermal-paper printed SVG dual telemetry curve with clickable red-circled 0.420 MPa redline breach (CLUE-03).
 */
const ThermalPressureChart: React.FC<{
  activeIndex: number;
  tempOffsetC: number;
  clue0420Found: boolean;
  onInspectRedline: () => void;
}> = ({ activeIndex, tempOffsetC, clue0420Found, onInspectRedline }) => {
  const w = 316;
  const h = 94;
  const padL = 26;
  const padR = 12;
  const padT = 12;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xAt = (idx: number) =>
    padL + (idx / (NIGHT_TELEMETRY_CURVE.length - 1)) * plotW;
  const tempY = (tempC: number) => {
    const adjusted = tempC + tempOffsetC * 0.45;
    const norm = (adjusted - -22) / (-6 - -22);
    return padT + (1 - Math.max(0, Math.min(1, norm))) * plotH;
  };
  const pressY = (p: number) => {
    const norm = (p - 0.41) / (0.5 - 0.41);
    return padT + (1 - Math.max(0, Math.min(1, norm))) * plotH;
  };

  const tempPts = NIGHT_TELEMETRY_CURVE.map((pt, i) => `${xAt(i).toFixed(1)},${tempY(pt.tempC).toFixed(1)}`).join(' ');
  const pressPts = NIGHT_TELEMETRY_CURVE.map((pt, i) => `${xAt(i).toFixed(1)},${pressY(pt.pressureMpa).toFixed(1)}`).join(' ');
  const dangerY = pressY(PRESSURE_DANGER_LINE);
  const activePt = NIGHT_TELEMETRY_CURVE[activeIndex] ?? NIGHT_TELEMETRY_CURVE[0];
  // Index 3 = 02:00 breach point (0.422 MPa right on redline)
  const breachX = xAt(3);
  const breachY = pressY(NIGHT_TELEMETRY_CURVE[3].pressureMpa);

  return (
    <div className="border border-[#9e937f] bg-[#f4eee0] p-2.5">
      <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[9px] tracking-[0.06em]">
        <span className="font-semibold text-[#2a2722]">热敏自记曲线 · 气温 &amp; 二号回水管压差</span>
        <div className="flex items-center gap-2">
          <span className="text-[#21578a]">● {(activePt.tempC + tempOffsetC * 0.45).toFixed(1)}°C</span>
          <span className="font-bold text-[#b5361d]">● {activePt.pressureMpa.toFixed(3)}</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full" aria-label="热敏纸气温与供暖压差曲线图">
        {[0, 0.5, 1].map((r, i) => (
          <line
            key={i}
            x1={padL}
            y1={padT + r * plotH}
            x2={w - padR}
            y2={padT + r * plotH}
            stroke="#c5baa4"
            strokeWidth="0.7"
          />
        ))}

        {/* 0.420 MPa critical pressure redline */}
        <line
          x1={padL}
          y1={dangerY}
          x2={w - padR}
          y2={dangerY}
          stroke="#b5361d"
          strokeWidth="1.05"
          strokeDasharray="3 2.5"
        />
        <text
          x={w - padR - 2}
          y={dangerY - 3}
          textAnchor="end"
          fill="#b5361d"
          fontSize="6.8"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
        >
          红线 0.420 MPa 勿越
        </text>

        {/* Temperature curve */}
        <polyline
          points={tempPts}
          fill="none"
          stroke="#21578a"
          strokeWidth="1.35"
          strokeOpacity="0.85"
        />

        {/* Pressure delta-P curve */}
        <polyline
          points={pressPts}
          fill="none"
          stroke="#22201d"
          strokeWidth="1.5"
        />

        {/* Hand-drawn red pencil circle around 02:00 0.420 MPa threshold breach */}
        <g
          onClick={onInspectRedline}
          className="cursor-pointer"
        >
          <ellipse
            cx={breachX}
            cy={breachY}
            rx="11"
            ry="8"
            fill="rgba(181,54,29,0.08)"
            stroke="#b5361d"
            strokeWidth="1.3"
            transform={`rotate(-8 ${breachX} ${breachY})`}
          />
        </g>

        {/* Active act vertical cursor */}
        <line
          x1={xAt(activeIndex)}
          y1={padT - 2}
          x2={xAt(activeIndex)}
          y2={padT + plotH}
          stroke="#5e564a"
          strokeOpacity="0.45"
          strokeWidth="0.8"
          strokeDasharray="2 2"
        />
        <circle cx={xAt(activeIndex)} cy={tempY(activePt.tempC)} r="2.7" fill="#21578a" />
        <circle cx={xAt(activeIndex)} cy={pressY(activePt.pressureMpa)} r="3.1" fill="#b5361d" />

        {NIGHT_TELEMETRY_CURVE.map((pt, i) => (
          <text
            key={pt.hourLabel}
            x={xAt(i)}
            y={h - 4}
            textAnchor="middle"
            fill={i === activeIndex ? '#1c1a17' : '#6c6457'}
            fontSize="7"
            fontWeight={i === activeIndex ? '700' : '400'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {pt.hourLabel}
          </text>
        ))}
        <text x="2" y={padT + 4} fill="#6c6457" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
          0.50
        </text>
        <text x="2" y={padT + plotH} fill="#6c6457" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
          0.41
        </text>
      </svg>

      {/* Interactive 0.420 redline verification strip */}
      <div className="mt-2 flex items-center justify-between border-t border-dashed border-[#a69a84] pt-2">
        <span className="flex items-center gap-1 font-mono-tech text-[8.5px] text-[#5c5347]">
          <AlertCircle size={10} strokeWidth={1.5} className="text-[#b5361d]" />
          <span>02:00 越线红圈标注：0.420 MPa</span>
        </span>
        <button
          type="button"
          data-testid="thermal-clue-0420"
          onClick={onInspectRedline}
          className={`min-h-[32px] border px-2 font-mono-tech text-[9px] font-semibold ${
            clue0420Found
              ? 'border-[#b5361d]/45 bg-[#b5361d]/12 text-[#b5361d]'
              : 'border-[#b5361d] bg-[#b5361d] text-[#f5efe4]'
          }`}
        >
          {clue0420Found ? '已核对 0420' : '点击红圈核对 0420'}
        </button>
      </div>
    </div>
  );
};

export const BroadcastDrawer: React.FC<BroadcastDrawerProps> = ({
  open,
  station,
  worldAct,
  weatherSeed,
  timeLayer,
  discoveredClues,
  activeParagraphIndex,
  onSelectAct,
  onDiscoverClue,
  onOpenEndingLetter,
  onSelectParagraph,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollHighlight, setScrollHighlight] = useState(activeParagraphIndex);

  const actCfg = WORLD_ACTS[worldAct];
  const actId = WORLD_ACT_TO_ACT_ID[worldAct];
  const actDispatch = actCfg.dispatches[station.id];
  const primaryNodeId = STATION_PRIMARY_NODE[station.id];
  const primaryNodeLore = NODE_LORE[primaryNodeId];
  const weatherMeta = WEATHER_SEEDS[weatherSeed];
  const isArchive = timeLayer === 'ARCHIVE';
  const allCluesSolved = discoveredClues.length >= 5;

  useEffect(() => {
    setScrollHighlight(activeParagraphIndex);
  }, [activeParagraphIndex, station.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = el.scrollTop / maxScroll;
    const idx = Math.min(
      station.paragraphs.length - 1,
      Math.max(0, Math.floor(ratio * station.paragraphs.length))
    );
    setScrollHighlight(idx);
  };

  if (!open) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-40">
      {/* Dimmed brutalist scrim */}
      <div onClick={onClose} className="absolute inset-0 bg-[#08090B]/84" />

      {/* Aged Yellowed Thermal Receipt Duty Slip Drawer (Distinct from dark tuner deck) */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${station.nameZh} 热敏打印纸值班单`}
        data-testid="broadcast-drawer"
        className="animate-drawer-up absolute inset-x-0 bottom-0 flex max-h-[89%] flex-col"
      >
        {/* Serrated zigzag thermal paper top tear edge */}
        <div className="thermal-zig-top h-[8px] w-full shrink-0" aria-hidden="true" />

        <div className="paper-thermal flex min-h-0 flex-1 flex-col">
          {/* Receipt Header & Three-Act Switcher */}
          <div className="shrink-0 border-b border-dashed border-[#8c816d] px-4 pt-2 pb-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[9.5px] tracking-[0.1em] text-[#5e5548]">
                  <span className="bg-[#1e1d1a] px-1.5 py-0.5 font-semibold text-[#ece5d5]">
                    {formatFrequency(station.frequency)} MHz
                  </span>
                  <span>{station.channelCode}</span>
                  <span>·</span>
                  <span>热敏值班单</span>
                  {isArchive && (
                    <span className="border border-[#b5361d] px-1 text-[8.5px] font-bold text-[#b5361d]">
                      2006 批注层
                    </span>
                  )}
                </div>
                <h2 className="mt-1 font-display-ind text-[18px] font-bold tracking-wide text-[#1c1a17]">
                  {station.nameZh}
                  <span className="ml-2 font-mono-tech text-[10px] font-normal text-[#635a4c]">
                    {station.nameEn}
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭热敏纸值班单"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#8c816d] bg-[#f5efe2] text-[#1f1d1a]"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            {/* Relay worldbuilding footnote */}
            <p className="mt-1 font-mono-tech text-[8.5px] text-[#665c4e]">
              {RELAY_WORLD_FOOTNOTE}
            </p>

            {/* Inline 3-Act Timeline Switcher */}
            <div className="mt-2 grid grid-cols-3 gap-1">
              {WORLD_ACT_ORDER.map((wActId) => {
                const item = WORLD_ACTS[wActId];
                const isAct = wActId === worldAct;
                return (
                  <button
                    key={wActId}
                    type="button"
                    onClick={() => onSelectAct(wActId)}
                    className={`flex min-h-[34px] items-center justify-center gap-1 border font-mono-tech text-[9.5px] transition-colors ${
                      isAct
                        ? 'border-[#b5361d] bg-[#b5361d] font-semibold text-[#f5efe2]'
                        : 'border-[#9c917d] bg-[#f4eee0] text-[#554c40]'
                    }`}
                  >
                    <span>{item.timeLabel}</span>
                    <span>{item.titleZh}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Thermal Receipt Body */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="panel-scroll flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 select-text"
          >
            {/* 94.0 MHz Final Decrypted Envelope Unlock Banner */}
            {station.hidden && allCluesSolved && (
              <div className="border-2 border-[#b5361d] bg-[#f7efe4] p-3">
                <div className="flex items-center justify-between font-mono-tech text-[9.5px] font-bold text-[#b5361d]">
                  <span>DECRYPTED // 0407 · 1119 · 0420 · 4073 · 0094</span>
                  <span>5/5</span>
                </div>
                <p className="mt-1 font-serif-prose text-[12.5px] leading-relaxed text-[#1f1c18]">
                  五组联防暗号核对完成，已解锁密封牛皮纸信封（1999 年林建国原信 + 2006 年老郑红蓝铅笔补记）。
                </p>
                <button
                  type="button"
                  onClick={onOpenEndingLetter}
                  className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 bg-[#b5361d] font-mono-tech text-[10.5px] font-semibold text-[#f5efe2]"
                >
                  <LockOpen size={13} strokeWidth={1.6} />
                  <span>拆封密封牛皮纸信封</span>
                </button>
              </div>
            )}

            {/* Module 1: Authoritative Node Act Entry (Verbatim from lore.ts) */}
            <div className="border border-[#9c917d] bg-[#f5efe2] p-3">
              <div className="flex items-center justify-between border-b border-dashed border-[#a69a84] pb-1.5 font-mono-tech text-[9px]">
                <span className="flex items-center gap-1.5 font-bold text-[#1f1c18]">
                  <FileText size={11} strokeWidth={1.5} className="text-[#b5361d]" />
                  <span>
                    {primaryNodeLore.id} · {primaryNodeLore.name}
                  </span>
                </span>
                <span className="bg-[#1f1c18] px-1.5 py-0.5 text-[8.5px] text-[#ece5d5]">
                  {actCfg.timeLabel} {actCfg.titleZh}
                </span>
              </div>
              <p className="mt-1 font-mono-tech text-[8.5px] text-[#6a6052]">
                {primaryNodeLore.coordsLabel} · 气象：{weatherMeta.nameZh}（{weatherMeta.tempRange}）
              </p>
              {/* Current active broadcast line highlighted in thermal ink */}
              <p className="mt-2 border-l-2 border-[#b5361d] bg-[#ebe2cf]/70 px-2.5 py-2 font-serif-prose text-[13px] leading-[1.78] font-medium text-[#1b1916]">
                {primaryNodeLore.acts[actId]}
              </p>

              {/* 2006 Old Zheng Red Pencil Margin Annotation (visible in ARCHIVE time layer) */}
              {isArchive && (
                <div className="mt-2.5 border-t border-dashed border-[#b5361d]/40 pt-2">
                  <div className="font-mono-tech text-[8px] font-bold tracking-[0.12em] text-[#b5361d]">
                    2006 旧档红铅笔批注 // ARCHIVE LAYER
                  </div>
                  <p className="pencil-red mt-1 text-[12px] leading-[1.72]">
                    {primaryNodeLore.archiveNote2006}
                  </p>
                </div>
              )}
            </div>

            {/* Module 2: Duty Handover Slip */}
            <div className="border border-dashed border-[#9c917d] bg-[#f1ead9] p-2.5">
              <div className="flex items-center justify-between font-mono-tech text-[9px] text-[#5e5548]">
                <span>值班交接：{actDispatch.dutyLog.operator}</span>
                <span className="font-bold text-[#b5361d]">{actDispatch.dutyLog.badge}</span>
              </div>
              <p className="mt-1.5 font-serif-prose text-[12px] leading-[1.7] text-[#28241e]">
                {actDispatch.dutyLog.content}
              </p>
            </div>

            {/* Module 3: Thermal Pressure Curve with Red-Circled 0.420 MPa Trigger */}
            <ThermalPressureChart
              activeIndex={actCfg.curveIndex}
              tempOffsetC={weatherMeta.tempOffsetC}
              clue0420Found={discoveredClues.includes('CLUE-03')}
              onInspectRedline={() =>
                onDiscoverClue('CLUE-03', '热敏值班单 · 压差红线 0.420 MPa 红圈标注')
              }
            />

            {/* Module 4: Finger-Wipe Redacted Clue Strip */}
            {actDispatch.redacted && (
              <RedactedWipeStrip
                segment={actDispatch.redacted}
                alreadyDiscovered={discoveredClues.includes(actDispatch.redacted.clueId)}
                onReveal={() =>
                  onDiscoverClue(
                    actDispatch.redacted!.clueId,
                    `${formatFrequency(station.frequency)} ${actDispatch.redacted!.label}`
                  )
                }
              />
            )}

            {/* Module 5: Midnight Hotline Transcript */}
            {actDispatch.hotline && (
              <div className="border border-[#9c917d] bg-[#f5efe2] p-3">
                <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#a69a84] pb-1.5 font-mono-tech text-[9px]">
                  <span className="flex items-center gap-1.5 font-bold text-[#b5361d]">
                    <PhoneCall size={11} strokeWidth={1.5} />
                    <span>{actDispatch.hotline.title}</span>
                  </span>
                  <span className="text-[#665c4e]">{actDispatch.hotline.lineCode}</span>
                </div>
                <div className="space-y-2">
                  {actDispatch.hotline.turns.map((turn, idx) => (
                    <div
                      key={idx}
                      className={`border px-2.5 py-1.5 ${
                        turn.role === 'host'
                          ? 'border-[#b5aa95] bg-[#ece4d2]'
                          : 'border-[#b5361d]/45 bg-[#faf4e8]'
                      }`}
                    >
                      <div className="font-mono-tech text-[8.5px] text-[#5e5548]">
                        {turn.speaker}
                        {turn.stageNote && (
                          <span className="ml-1 text-[#b5361d]">（{turn.stageNote}）</span>
                        )}
                      </div>
                      <p className="mt-0.5 font-serif-prose text-[12px] leading-[1.66] text-[#1f1c18]">
                        {turn.text}
                      </p>
                    </div>
                  ))}
                </div>
                {actDispatch.hotline.unlockClueId && (
                  <button
                    type="button"
                    data-testid="hotline-clue-button"
                    onClick={() =>
                      onDiscoverClue(
                        actDispatch.hotline!.unlockClueId!,
                        '热线抄录实录（1997-11-19 冻管事故）'
                      )
                    }
                    className={`mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 border font-mono-tech text-[10px] font-semibold ${
                      discoveredClues.includes(actDispatch.hotline.unlockClueId)
                        ? 'border-[#b5361d]/45 bg-[#b5361d]/10 text-[#b5361d]'
                        : 'border-[#b5361d] bg-[#b5361d] text-[#f5efe2]'
                    }`}
                  >
                    <Check size={11} strokeWidth={1.6} />
                    <span>
                      {discoveredClues.includes(actDispatch.hotline.unlockClueId)
                        ? '已登记线索 1119'
                        : '登记关键日期线索 1119'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Module 6: Program Tracklist */}
            <div>
              <div className="mb-1.5 flex items-center justify-between border-b border-dashed border-[#9c917d] pb-1 font-mono-tech text-[9.5px] font-semibold text-[#474036]">
                <span>磁带曲目单 · PROGRAM TRACKLIST</span>
                <Radio size={12} strokeWidth={1.4} />
              </div>
              <ul className="divide-y divide-dashed divide-[#b8ad98] border border-[#9c917d] bg-[#f5efe2]">
                {station.tracks.map((tr, i) => {
                  const isNowPlaying = i === (actCfg.curveIndex % station.tracks.length);
                  return (
                    <li
                      key={tr.code}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 ${
                        isNowPlaying ? 'bg-[#e6dcc6]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tech text-[9px] text-[#665c4e]">{tr.code}</span>
                          <span className="truncate text-[12px] font-semibold text-[#1f1c18]">
                            {tr.title}
                          </span>
                          {isNowPlaying && (
                            <span className="bg-[#b5361d] px-1 font-mono-tech text-[8px] text-[#f5efe2]">
                              ON AIR
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 pl-8 text-[10px] text-[#635a4c]">{tr.artist}</p>
                      </div>
                      <span className="shrink-0 font-mono-tech text-[10px] text-[#5e5548]">
                        {tr.duration}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Module 7: Extended Manuscript */}
            <div className="pb-3">
              <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#9c917d] pb-1 font-mono-tech text-[9px] text-[#5e5548]">
                <span>
                  长篇抄录 · {String(scrollHighlight + 1).padStart(2, '0')}/
                  {String(station.paragraphs.length).padStart(2, '0')}
                </span>
                <span>{weatherMeta.visualNote}</span>
              </div>
              <div className="space-y-3">
                {station.paragraphs.slice(0, 4).map((para, idx) => {
                  const isActive = idx === scrollHighlight;
                  return (
                    <article
                      key={idx}
                      onClick={() => {
                        setScrollHighlight(idx);
                        onSelectParagraph(idx);
                      }}
                      className={`cursor-pointer border-b border-dashed border-[#b8ad98] pb-2.5 ${
                        isActive ? 'opacity-100' : 'opacity-80'
                      }`}
                    >
                      <div className="mb-1 font-mono-tech text-[8.5px] font-bold text-[#b5361d]">
                        SEG.{String(idx + 1).padStart(2, '0')}
                      </div>
                      <p className="font-serif-prose text-[12.5px] leading-[1.8] text-[#22201c]">
                        {para}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
