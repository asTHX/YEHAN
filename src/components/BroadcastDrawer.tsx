import React, { useEffect, useRef, useState } from 'react';
import { X, Radio, PhoneCall, FileText, Eraser, Check, LockOpen } from 'lucide-react';
import { Station } from '../data/stations';
import {
  NIGHT_TELEMETRY_CURVE,
  PRESSURE_DANGER_LINE,
  RedactedSegment,
  WORLD_ACT_ORDER,
  WORLD_ACTS,
  WorldActId,
} from '../data/worldTimeline';
import { ClueId } from '../data/clues';
import { formatFrequency } from '../utils/radioMath';

interface BroadcastDrawerProps {
  open: boolean;
  station: Station;
  worldAct: WorldActId;
  discoveredClues: ClueId[];
  activeParagraphIndex: number;
  onSelectAct: (act: WorldActId) => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
  onOpenEndingLetter: () => void;
  onSelectParagraph: (idx: number) => void;
  onClose: () => void;
}

/**
 * Interactive Finger-Wipe Redacted Archive Strip.
 * Swipe pointer/finger across the charcoal ink bar (or tap to scrub) to reveal classified text & unlock clue.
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
    // Also advance slightly on tap so keyboard/tap users can scrub comfortably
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
      className={`border p-3 transition-colors ${
        isRevealed
          ? 'border-[#E05A2B]/65 bg-[#191C1F]'
          : 'border-[#343A40] bg-[#111315]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between font-mono-tech text-[9.5px]">
        <span className="flex items-center gap-1.5 tracking-[0.12em] text-[#E05A2B]">
          {isRevealed ? <Check size={11} strokeWidth={1.5} /> : <Eraser size={11} strokeWidth={1.25} />}
          <span>{segment.label}</span>
        </span>
        <span className={isRevealed ? 'text-[#E05A2B]' : 'text-[#868B90]'}>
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
        className="relative min-h-[62px] cursor-ew-resize overflow-hidden border border-[#2C3136] bg-[#0D0F11] px-3 py-2.5 select-none"
      >
        {/* Underlying classified text */}
        <p
          className={`font-serif-prose text-[12.5px] leading-[1.7] transition-opacity duration-300 ${
            isRevealed ? 'text-[#ECEAE4] opacity-100' : 'text-[#D8D6D0] opacity-40'
          }`}
        >
          {segment.revealedText}
        </p>

        {/* Charcoal ink redaction mask sliding/fading away as user wipes */}
        {!isRevealed && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#090A0C] transition-all duration-100"
            style={{
              clipPath: `inset(0 0 0 ${wipePct.toFixed(0)}%)`,
              backgroundImage:
                'repeating-linear-gradient(-45deg, #16191D 0px, #16191D 4px, #090A0C 4px, #090A0C 8px)',
            }}
          >
            <span className="border border-[#343A40] bg-[#111315]/95 px-2.5 py-1 font-mono-tech text-[9.5px] tracking-[0.12em] text-[#C4C8CC]">
              ← {segment.coverHint} →
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Pure math-plotted SVG dual telemetry mini-chart:
 * Night Temperature (-10°C..-18°C) + Heating Main Delta-P (0.485..0.420 MPa danger line).
 */
const NightTelemetryChart: React.FC<{ activeIndex: number }> = ({ activeIndex }) => {
  const w = 316;
  const h = 88;
  const padL = 26;
  const padR = 12;
  const padT = 12;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xAt = (idx: number) =>
    padL + (idx / (NIGHT_TELEMETRY_CURVE.length - 1)) * plotW;
  const tempY = (tempC: number) => {
    const norm = (tempC - -18) / (-9.5 - -18);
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

  return (
    <div className="border border-[#2C3136] bg-[#111315] p-2.5">
      <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[9px] tracking-[0.1em]">
        <span className="text-[#868B90]">夜间气温 &amp; 主干管供暖压差实测曲线</span>
        <div className="flex items-center gap-2.5">
          <span className="text-[#7BA7B5]">● 气温 {activePt.tempC.toFixed(1)}°C</span>
          <span className="text-[#E05A2B]">● 压差 {activePt.pressureMpa.toFixed(3)}</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full" aria-label="夜间气温与供暖压差折线图">
        {/* Horizontal reference lines */}
        {[0, 0.5, 1].map((r, i) => (
          <line
            key={i}
            x1={padL}
            y1={padT + r * plotH}
            x2={w - padR}
            y2={padT + r * plotH}
            stroke="#24292E"
            strokeWidth="0.7"
          />
        ))}

        {/* 0.420 MPa critical pressure redline */}
        <line
          x1={padL}
          y1={dangerY}
          x2={w - padR}
          y2={dangerY}
          stroke="#E05A2B"
          strokeOpacity="0.65"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        <text
          x={w - padR - 2}
          y={dangerY - 2.5}
          textAnchor="end"
          fill="#E05A2B"
          fontSize="6.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          红线 0.420 MPa
        </text>

        {/* Temperature curve (cold steel-cyan) */}
        <polyline
          points={tempPts}
          fill="none"
          stroke="#7BA7B5"
          strokeWidth="1.35"
          strokeOpacity="0.82"
        />

        {/* Heating pressure delta-P curve (sodium orange) */}
        <polyline
          points={pressPts}
          fill="none"
          stroke="#E05A2B"
          strokeWidth="1.5"
        />

        {/* Active act vertical cursor & points */}
        <line
          x1={xAt(activeIndex)}
          y1={padT - 2}
          x2={xAt(activeIndex)}
          y2={padT + plotH}
          stroke="#D8D6D0"
          strokeOpacity="0.32"
          strokeWidth="0.8"
          strokeDasharray="2 2"
        />
        <circle cx={xAt(activeIndex)} cy={tempY(activePt.tempC)} r="2.7" fill="#7BA7B5" />
        <circle cx={xAt(activeIndex)} cy={pressY(activePt.pressureMpa)} r="3.1" fill="#E05A2B" />

        {/* X-axis hour ticks */}
        {NIGHT_TELEMETRY_CURVE.map((pt, i) => (
          <text
            key={pt.hourLabel}
            x={xAt(i)}
            y={h - 4}
            textAnchor="middle"
            fill={i === activeIndex ? '#ECEAE4' : '#6E747A'}
            fontSize="7"
            fontFamily="IBM Plex Mono, monospace"
          >
            {pt.hourLabel}
          </text>
        ))}

        {/* Y-axis min/max labels */}
        <text x="2" y={padT + 4} fill="#6E747A" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
          0.50
        </text>
        <text x="2" y={padT + plotH} fill="#6E747A" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
          0.41
        </text>
      </svg>
    </div>
  );
};

export const BroadcastDrawer: React.FC<BroadcastDrawerProps> = ({
  open,
  station,
  worldAct,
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
  const actDispatch = actCfg.dispatches[station.id];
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

      {/* Crisp mechanical spring documentary drawer */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${station.nameZh} 完整夜间广播卷宗`}
        data-testid="broadcast-drawer"
        className="animate-drawer-up absolute inset-x-0 bottom-0 flex max-h-[88%] flex-col border-t border-[#2C3136] bg-[#14171A]"
      >
        {/* Top drag bar, header & Three-Act Switcher */}
        <div className="shrink-0 border-b border-[#2C3136] px-4 pt-2.5 pb-2.5">
          <div className="mx-auto mb-2 h-[2px] w-10 bg-[#3B4147]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.14em] text-[#868B90]">
                <span className="bg-[#D8D6D0] px-1.5 py-0.5 font-semibold text-[#111315]">
                  {formatFrequency(station.frequency)} MHz
                </span>
                <span>{station.channelCode}</span>
                <span>·</span>
                <span>{actCfg.actCode}</span>
              </div>
              <h2 className="mt-1 font-display-ind text-[18px] font-semibold tracking-wide text-[#D8D6D0]">
                {station.nameZh}
                <span className="ml-2 font-mono-tech text-[10px] font-normal text-[#868B90]">
                  {station.nameEn}
                </span>
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭广播文稿抽屉"
              className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0] active:bg-[#2C3136]"
            >
              <X size={15} strokeWidth={1.25} />
            </button>
          </div>

          {/* Inline 3-Act Timeline Switcher inside Drawer */}
          <div className="mt-2.5 grid grid-cols-3 gap-1">
            {WORLD_ACT_ORDER.map((actId) => {
              const item = WORLD_ACTS[actId];
              const isAct = actId === worldAct;
              return (
                <button
                  key={actId}
                  type="button"
                  onClick={() => onSelectAct(actId)}
                  className={`flex h-7 items-center justify-center gap-1 border font-mono-tech text-[9.5px] transition-colors ${
                    isAct
                      ? 'border-[#E05A2B] bg-[#E05A2B]/15 font-semibold text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90] active:text-[#D8D6D0]'
                  }`}
                >
                  <span>{item.timeLabel}</span>
                  <span>{item.titleZh}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Pseudo-Documentary Content */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="panel-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5 select-text"
        >
          {/* 94.0 MHz Final Decrypted Biscuit Tin Unlock Banner */}
          {station.hidden && allCluesSolved && (
            <div className="border border-[#E05A2B] bg-[#16110F] p-3">
              <div className="flex items-center justify-between font-mono-tech text-[9.5px] text-[#E05A2B]">
                <span>DECRYPTED // 0407 · 1119 · 0420 · 4073 · 0094</span>
                <span>5/5</span>
              </div>
              <p className="mt-1.5 font-serif-prose text-[12.5px] leading-relaxed text-[#ECEAE4]">
                在 94 号预制板墙后铁皮饼干盒里，压着一封 1999 年退回来的信。
              </p>
              <button
                type="button"
                onClick={onOpenEndingLetter}
                className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 bg-[#E05A2B] font-mono-tech text-[10.5px] font-semibold text-[#111315]"
              >
                <LockOpen size={13} strokeWidth={1.5} />
                <span>开启 94 号墙后铁皮饼干盒 · 终章信件</span>
              </button>
            </div>
          )}

          {/* Module 1: 值班交接日志 (Duty Handover Log) */}
          <div className="border border-[#2C3136] bg-[#191C1F] p-3">
            <div className="flex items-center justify-between border-b border-[#2C3136] pb-1.5 font-mono-tech text-[9.5px]">
              <span className="flex items-center gap-1.5 text-[#D8D6D0]">
                <FileText size={11} strokeWidth={1.25} className="text-[#E05A2B]" />
                <span>值班交接日志 · {actDispatch.dutyLog.time}</span>
              </span>
              <span className="bg-[#24292E] px-1.5 py-0.5 text-[8.5px] text-[#E05A2B]">
                {actDispatch.dutyLog.badge}
              </span>
            </div>
            <p className="mt-1.5 font-mono-tech text-[9px] text-[#868B90]">
              记录席位：{actDispatch.dutyLog.operator}
            </p>
            <p className="mt-1.5 font-serif-prose text-[13px] leading-[1.75] text-[#ECEAE4]">
              {actDispatch.dutyLog.content}
            </p>
          </div>

          {/* Module 2: Finger-Wipe Redacted Clue Strip (when present in this act/channel) */}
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

          {/* Module 3: Midnight Hotline Script Transcript (e.g. 102.8 Act II 1997.11.19 caller) */}
          {actDispatch.hotline && (
            <div className="border border-[#343A40] bg-[#121518] p-3">
              <div className="mb-2.5 flex items-center justify-between border-b border-[#2C3136] pb-1.5 font-mono-tech text-[9.5px]">
                <span className="flex items-center gap-1.5 text-[#E05A2B]">
                  <PhoneCall size={11} strokeWidth={1.25} />
                  <span>{actDispatch.hotline.title}</span>
                </span>
                <span className="text-[#868B90]">{actDispatch.hotline.lineCode}</span>
              </div>
              <div className="space-y-2.5">
                {actDispatch.hotline.turns.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      turn.role === 'host' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] border px-2.5 py-2 ${
                        turn.role === 'host'
                          ? 'border-[#2C3136] bg-[#1A1E22] text-right'
                          : 'border-[#E05A2B]/40 bg-[#181716] text-left'
                      }`}
                    >
                      <div className="font-mono-tech text-[8.5px] tracking-[0.1em] text-[#868B90]">
                        {turn.speaker}
                        {turn.stageNote && (
                          <span className="ml-1.5 text-[#E05A2B]/80">（{turn.stageNote}）</span>
                        )}
                      </div>
                      <p className="mt-1 font-serif-prose text-[12.5px] leading-[1.68] text-[#ECEAE4]">
                        {turn.text}
                      </p>
                    </div>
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
                      '102.8 深夜热线实录（1997.11.19）'
                    )
                  }
                  className={`mt-3 flex h-8 w-full items-center justify-center gap-1.5 border font-mono-tech text-[10px] transition-colors ${
                    discoveredClues.includes(actDispatch.hotline.unlockClueId)
                      ? 'border-[#E05A2B]/50 bg-[#E05A2B]/10 text-[#E05A2B]'
                      : 'border-[#E05A2B] bg-[#E05A2B] font-semibold text-[#111315]'
                  }`}
                >
                  <Check size={11} strokeWidth={1.5} />
                  <span>
                    {discoveredClues.includes(actDispatch.hotline.unlockClueId)
                      ? '已摘录日期证言 · CLUE-02 (1119) 已入卷宗'
                      : '标记关键日期 1119 并录入卷宗连线板'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Module 4: Real-Time Night Temperature & Heating Pressure Mini Line Chart */}
          <NightTelemetryChart activeIndex={actCfg.curveIndex} />

          {/* Module 5: Current Act Live Broadcast Lines */}
          <div>
            <div className="mb-2 flex items-center justify-between border-b border-[#2C3136] pb-1 font-mono-tech text-[9.5px] tracking-[0.14em] text-[#868B90]">
              <span>
                本幕播报摘录 · {actCfg.timeLabel} {actCfg.titleZh}
              </span>
              <span className="text-[#E05A2B]">{actDispatch.compactTelemetry}</span>
            </div>
            <div className="space-y-2 border-l-2 border-[#E05A2B]/60 pl-3">
              {actDispatch.monologues.map((line, i) => (
                <p
                  key={i}
                  className="font-serif-prose text-[13px] leading-[1.76] text-[#ECEAE4]"
                >
                  {line}
                </p>
              ))}
            </div>
          </div>

          {/* Module 6: Deep Archive Manuscript Paragraphs */}
          <div>
            <div className="mb-2.5 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
              <span className="font-mono-tech text-[9.5px] tracking-[0.16em] text-[#868B90]">
                {station.hidden ? 'CIPHER ARCHIVE' : 'EXTENDED MANUSCRIPT'} ·{' '}
                {String(scrollHighlight + 1).padStart(2, '0')}/
                {String(station.paragraphs.length).padStart(2, '0')}
              </span>
              <span className="font-mono-tech text-[9.5px] text-[#868B90]">
                {station.hostNote}
              </span>
            </div>

            <div className="space-y-3.5">
              {station.paragraphs.map((para, idx) => {
                const isActive = idx === scrollHighlight;
                return (
                  <article
                    key={idx}
                    onClick={() => {
                      setScrollHighlight(idx);
                      onSelectParagraph(idx);
                    }}
                    className={`cursor-pointer border-b border-[#2C3136]/55 pb-3.5 transition-opacity duration-200 ${
                      isActive ? 'opacity-100' : 'opacity-72'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between font-mono-tech text-[9.5px]">
                      <span className={isActive ? 'text-[#E05A2B]' : 'text-[#868B90]'}>
                        SEG.{String(idx + 1).padStart(2, '0')}
                      </span>
                      {isActive && (
                        <span className="text-[8.5px] tracking-[0.14em] text-[#E05A2B]">
                          ON AIR EXCERPT
                        </span>
                      )}
                    </div>
                    <p className="font-serif-prose text-[13.5px] leading-[1.82] tracking-[0.015em] text-[#D8D6D0]">
                      {para}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Module 7: Fictional Program Tracklist */}
          <div>
            <div className="mb-2 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
              <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#868B90]">
                PROGRAM TRACKLIST · 虚构唱片曲目单
              </span>
              <Radio size={13} strokeWidth={1.25} className="text-[#868B90]" />
            </div>
            <ul className="divide-y divide-[#2C3136]/70 border border-[#2C3136] bg-[#1B1E21]">
              {station.tracks.map((tr) => (
                <li
                  key={tr.code}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[9.5px] text-[#868B90]">
                        {tr.code}
                      </span>
                      <span className="truncate text-[12px] font-medium text-[#D8D6D0]">
                        {tr.title}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-9 text-[10.5px] text-[#868B90]">{tr.artist}</p>
                  </div>
                  <span className="shrink-0 font-mono-tech text-[10.5px] text-[#868B90]">
                    {tr.duration}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Module 8: Live Act Observatory Summary */}
          <div className="pb-3">
            <div className="mb-2 flex items-center justify-between border-b border-[#2C3136] pb-1">
              <span className="font-mono-tech text-[9.5px] tracking-[0.16em] text-[#868B90]">
                ROOFTOP OBSERVATORY · {actCfg.timeLabel}
              </span>
              <span className="font-mono-tech text-[9.5px] text-[#868B90]">ELEV 24.6M</span>
            </div>
            <div className="grid grid-cols-3 gap-[1px] border border-[#2C3136] bg-[#2C3136] font-mono-tech">
              <div className="bg-[#1B1E21] p-2">
                <div className="text-[8.5px] text-[#868B90]">干球气温</div>
                <div className="mt-0.5 text-[13px] font-semibold text-[#D8D6D0]">
                  {actCfg.tempC.toFixed(1)}°C
                </div>
              </div>
              <div className="bg-[#1B1E21] p-2">
                <div className="text-[8.5px] text-[#868B90]">主干压差</div>
                <div className="mt-0.5 text-[13px] font-semibold text-[#E05A2B]">
                  {actCfg.pressureMpa.toFixed(3)}
                </div>
              </div>
              <div className="bg-[#1B1E21] p-2">
                <div className="text-[8.5px] text-[#868B90]">板楼亮窗</div>
                <div className="mt-0.5 text-[13px] font-semibold text-[#D8D6D0]">
                  {Math.round(actCfg.litRatio * 100)}%
                </div>
              </div>
            </div>
            <p className="mt-2 border border-[#2C3136] bg-[#111315] px-3 py-2 font-serif-prose text-[11.5px] leading-relaxed text-[#868B90]">
              {actCfg.weatherSummary}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
