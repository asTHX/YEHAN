import React, { useEffect, useRef, useState } from 'react';
import { X, Radio } from 'lucide-react';
import { Station } from '../data/stations';
import { formatFrequency } from '../utils/radioMath';

interface BroadcastDrawerProps {
  open: boolean;
  station: Station;
  activeParagraphIndex: number;
  onSelectParagraph: (idx: number) => void;
  onClose: () => void;
}

export const BroadcastDrawer: React.FC<BroadcastDrawerProps> = ({
  open,
  station,
  activeParagraphIndex,
  onSelectParagraph,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollHighlight, setScrollHighlight] = useState(activeParagraphIndex);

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
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#08090B]/84"
      />

      {/* Crisp mechanical spring drawer */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${station.nameZh} 完整夜间广播文稿`}
        data-testid="broadcast-drawer"
        className="animate-drawer-up absolute inset-x-0 bottom-0 flex max-h-[86%] flex-col border-t border-[#2C3136] bg-[#14171A]"
      >
        {/* Top drag bar & header */}
        <div className="shrink-0 border-b border-[#2C3136] px-4 pt-2.5 pb-3">
          <div className="mx-auto mb-2.5 h-[2px] w-10 bg-[#3B4147]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.14em] text-[#868B90]">
                <span className="bg-[#D8D6D0] px-1.5 py-0.5 font-semibold text-[#111315]">
                  {formatFrequency(station.frequency)} MHz
                </span>
                <span>{station.channelCode}</span>
                <span>·</span>
                <span>{station.nameEn}</span>
              </div>
              <h2 className="mt-1.5 font-display-ind text-[19px] font-semibold tracking-wide text-[#D8D6D0]">
                {station.nameZh}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#868B90]">{station.hostNote}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭广播文稿抽屉"
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0] active:bg-[#2C3136]"
            >
              <X size={16} strokeWidth={1.25} />
            </button>
          </div>
        </div>

        {/* Scrollable editorial broadcast prose + tracklist + rooftop weather */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="panel-scroll flex-1 overflow-y-auto px-4 py-4 select-text"
        >
          {/* Hidden Number Station special letter header */}
          {station.scriptTitle && (
            <div className="mb-4 border border-[#E05A2B]/45 bg-[#0D0F11] px-3.5 py-3">
              <div className="flex items-center justify-between font-mono-tech text-[9.5px] tracking-[0.18em] text-[#E05A2B]">
                <span>DECRYPTED DISPATCH // 94.0 MHz</span>
                <span>EYES ONLY</span>
              </div>
              <h3 className="mt-1.5 font-serif-prose text-[18px] tracking-[0.08em] text-[#D8D6D0]">
                {station.scriptTitle}
              </h3>
            </div>
          )}

          {/* Full Broadcast Manuscript */}
          <div className="mb-3 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
            <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#868B90]">
              {station.hidden ? 'CIPHER LETTER' : 'NOCTURNAL SCRIPT'} ·{' '}
              {String(scrollHighlight + 1).padStart(2, '0')}/
              {String(station.paragraphs.length).padStart(2, '0')}
            </span>
            <span className="font-mono-tech text-[10px] text-[#E05A2B]">
              {station.hidden ? '00:00–05:00' : '23:00–05:00'}
            </span>
          </div>

          <div className="space-y-4">
            {station.paragraphs.map((para, idx) => {
              const isActive = idx === scrollHighlight;
              return (
                <article
                  key={idx}
                  onClick={() => {
                    setScrollHighlight(idx);
                    onSelectParagraph(idx);
                  }}
                  className={`cursor-pointer border-b border-[#2C3136]/55 pb-4 transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-70'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                    <span className={isActive ? 'text-[#E05A2B]' : 'text-[#868B90]'}>
                      SEG.{String(idx + 1).padStart(2, '0')}
                    </span>
                    {isActive && (
                      <span className="text-[9px] tracking-[0.14em] text-[#E05A2B]">
                        ON AIR EXCERPT
                      </span>
                    )}
                  </div>
                  <p className="font-serif-prose text-[14.5px] leading-[1.88] tracking-[0.015em] text-[#D8D6D0]">
                    {para}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Fictional Tracklist */}
          <div className="mt-6">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
              <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#868B90]">
                PROGRAM TRACKLIST
              </span>
              <Radio size={13} strokeWidth={1.25} className="text-[#868B90]" />
            </div>
            <ul className="divide-y divide-[#2C3136]/70 border border-[#2C3136] bg-[#1B1E21]">
              {station.tracks.map((tr) => (
                <li
                  key={tr.code}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10px] text-[#868B90]">
                        {tr.code}
                      </span>
                      <span className="truncate text-[12.5px] font-medium text-[#D8D6D0]">
                        {tr.title}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-10 text-[11px] text-[#868B90]">
                      {tr.artist}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-tech text-[11px] text-[#868B90]">
                    {tr.duration}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Rooftop Observatory Telemetry */}
          <div className="mt-6 mb-4">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
              <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#868B90]">
                ROOFTOP OBSERVATORY LOG
              </span>
              <span className="font-mono-tech text-[10px] text-[#868B90]">
                ELEV 114M
              </span>
            </div>
            <div className="grid grid-cols-2 gap-[1px] border border-[#2C3136] bg-[#2C3136]">
              <div className="bg-[#1B1E21] p-2.5">
                <div className="font-mono-tech text-[9.5px] tracking-wider text-[#868B90]">
                  干球气温 / TEMP
                </div>
                <div className="mt-1 font-mono-tech text-[15px] font-semibold text-[#D8D6D0]">
                  {station.weather.temp}
                </div>
              </div>
              <div className="bg-[#1B1E21] p-2.5">
                <div className="font-mono-tech text-[9.5px] tracking-wider text-[#868B90]">
                  露点温度 / DEW
                </div>
                <div className="mt-1 font-mono-tech text-[15px] font-semibold text-[#D8D6D0]">
                  {station.weather.dewPoint}
                </div>
              </div>
              <div className="bg-[#1B1E21] p-2.5">
                <div className="font-mono-tech text-[9.5px] tracking-wider text-[#868B90]">
                  供暖压差 / DELTA-P
                </div>
                <div className="mt-1 font-mono-tech text-[15px] font-semibold text-[#E05A2B]">
                  {station.weather.heatingDelta}
                </div>
              </div>
              <div className="bg-[#1B1E21] p-2.5">
                <div className="font-mono-tech text-[9.5px] tracking-wider text-[#868B90]">
                  能见度 / VIS
                </div>
                <div className="mt-1 font-mono-tech text-[13px] font-medium text-[#D8D6D0]">
                  {station.weather.visibility}
                </div>
              </div>
            </div>
            <p className="mt-2.5 border border-[#2C3136] bg-[#111315] px-3 py-2 font-serif-prose text-[12px] leading-relaxed text-[#868B90]">
              {station.weather.stationNote}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
