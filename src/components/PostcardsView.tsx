import React, { useState } from 'react';
import { RotateCw, Radio } from 'lucide-react';
import { Postcard, POSTCARDS } from '../data/postcards';
import { PostcardPoster } from './PostcardPoster';

interface PostcardsViewProps {
  stampedIds: string[];
  onToggleStamp: (id: string) => void;
  onFlipCard: () => void;
  onTuneToFrequency: (freq: number) => void;
}

const GeometricStampSeal: React.FC<{ issueNumber: string; dateStamp: string }> = ({
  issueNumber,
  dateStamp,
}) => {
  const shortDate = dateStamp.split(' ')[0];
  return (
    <svg
      width="74"
      height="74"
      viewBox="0 0 80 80"
      className="animate-stamp-drop pointer-events-none"
      aria-hidden="true"
    >
      <circle cx="40" cy="40" r="35" fill="none" stroke="#E05A2B" strokeWidth="2" />
      <circle
        cx="40"
        cy="40"
        r="28"
        fill="none"
        stroke="#E05A2B"
        strokeWidth="1"
        strokeDasharray="3 2"
      />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={40 + Math.cos(a) * 31}
            y1={40 + Math.sin(a) * 31}
            x2={40 + Math.cos(a) * 35}
            y2={40 + Math.sin(a) * 35}
            stroke="#E05A2B"
            strokeWidth="1"
          />
        );
      })}
      <line x1="9" y1="33" x2="71" y2="33" stroke="#E05A2B" strokeWidth="1" />
      <line x1="9" y1="47" x2="71" y2="47" stroke="#E05A2B" strokeWidth="1" />
      <text
        x="40"
        y="25"
        textAnchor="middle"
        fill="#E05A2B"
        fontSize="6.8"
        fontWeight="600"
        fontFamily="IBM Plex Mono, monospace"
        letterSpacing="0.12em"
      >
        PANEL 94
      </text>
      <text
        x="40"
        y="42.5"
        textAnchor="middle"
        fill="#E05A2B"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="IBM Plex Mono, monospace"
      >
        已收存 #{issueNumber}
      </text>
      <text
        x="40"
        y="58"
        textAnchor="middle"
        fill="#E05A2B"
        fontSize="6"
        fontFamily="IBM Plex Mono, monospace"
      >
        {shortDate}
      </text>
    </svg>
  );
};

interface PostcardItemProps {
  card: Postcard;
  isFlipped: boolean;
  flipCount: number;
  isStamped: boolean;
  onFlip: () => void;
  onToggleStamp: () => void;
  onTune: () => void;
}

const PostcardItem: React.FC<PostcardItemProps> = ({
  card,
  isFlipped,
  flipCount,
  isStamped,
  onFlip,
  onToggleStamp,
  onTune,
}) => {
  return (
    <div className="perspective-1000 w-full" data-testid={`postcard-${card.id}`}>
      <div
        className={`preserve-3d relative h-[242px] w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped
            ? 'rotate-y-180 shadow-[0_14px_28px_rgba(0,0,0,0.68)]'
            : 'shadow-[0_6px_16px_rgba(0,0,0,0.45)]'
        }`}
      >
        {/* Front Face: Procedural Constructivist Print Poster */}
        <div className="backface-hidden absolute inset-0 overflow-hidden border border-[#2C3136] bg-[#171A1D]">
          <PostcardPoster postcard={card} stamped={isStamped} />
          {/* Specular sheen sweep when flipping back to front */}
          {flipCount > 0 && !isFlipped && (
            <div
              key={`front-sheen-${flipCount}`}
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-[44%] bg-gradient-to-r from-transparent via-[#E5E3DD]/25 to-transparent"
            />
          )}
          <button
            type="button"
            onClick={onFlip}
            aria-label={`翻转查看 ${card.location} 明信片来信`}
            className="absolute inset-0 z-10 flex items-end justify-end p-2.5 focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
          >
            <span className="flex items-center gap-1 border border-[#2C3136] bg-[#111315]/90 px-2 py-1 font-mono-tech text-[9.5px] tracking-[0.12em] text-[#D8D6D0]">
              <RotateCw size={11} strokeWidth={1.25} />
              <span>翻面读信</span>
            </span>
          </button>
        </div>

        {/* Back Face: Restrained Letter + Interactive Stamp + Backface Depth Shading */}
        <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden border border-[#343A40] bg-[#181B1E] p-3.5 shadow-[inset_0_1px_0_rgba(216,214,208,0.06),inset_0_-18px_32px_rgba(0,0,0,0.42)]">
          {/* Specular sheen sweep when flipping onto backface */}
          {flipCount > 0 && isFlipped && (
            <div
              key={`back-sheen-${flipCount}`}
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-[44%] bg-gradient-to-r from-transparent via-[#E5E3DD]/22 to-transparent"
            />
          )}

          {/* Subtle paper grain corner depth shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(216,214,208,0.035),transparent_60%),linear-gradient(180deg,rgba(0,0,0,0)_65%,rgba(0,0,0,0.28)_100%)]"
          />

          {/* Top header bar */}
          <div className="relative z-10 flex items-center justify-between border-b border-[#2C3136] pb-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-tech text-[9.5px] text-[#868B90]">
                <span className="text-[#D8D6D0]">NO.{card.issueNumber}</span>
                <span>·</span>
                <span className="truncate">{card.location}</span>
              </div>
              <div className="font-mono-tech text-[9px] text-[#868B90]">
                {card.dateStamp}
              </div>
            </div>
            <button
              type="button"
              onClick={onFlip}
              aria-label={`翻回 ${card.location} 海报正面`}
              className="flex h-8 items-center gap-1 border border-[#2C3136] bg-[#111315] px-2 font-mono-tech text-[9.5px] text-[#868B90] active:text-[#D8D6D0]"
            >
              <RotateCw size={11} strokeWidth={1.25} />
              <span>正面</span>
            </button>
          </div>

          {/* Letter prose */}
          <div className="panel-scroll relative z-10 my-2 flex-1 overflow-y-auto pr-1 pb-2 select-text">
            <div className="space-y-1.5">
              {card.letter.map((line, i) => (
                <p
                  key={i}
                  className="font-serif-prose text-[12px] leading-[1.68] text-[#D8D6D0]"
                >
                  {line}
                </p>
              ))}
            </div>
            <p className="mt-2.5 pr-16 font-mono-tech text-[9.5px] text-[#868B90]">
              — {card.signOff}
            </p>

            {/* Animated #E05A2B geometric stamp overlay anchored cleanly at bottom-right */}
            {isStamped && (
              <div className="pointer-events-none absolute right-0.5 bottom-0 opacity-85">
                <GeometricStampSeal
                  issueNumber={card.issueNumber}
                  dateStamp={card.dateStamp}
                />
              </div>
            )}
          </div>

          {/* Back footer actions */}
          <div className="relative z-10 flex items-center justify-between gap-2 border-t border-[#2C3136] pt-2">
            <button
              type="button"
              onClick={onTune}
              aria-label={`调频至 ${card.frequencyRef.toFixed(1)} 兆赫`}
              className="flex h-9 items-center gap-1.5 border border-[#2C3136] bg-[#111315] px-2.5 font-mono-tech text-[10px] text-[#868B90] active:border-[#D8D6D0] active:text-[#D8D6D0]"
            >
              <Radio size={12} strokeWidth={1.25} />
              <span>{card.frequencyRef.toFixed(1)} MHz</span>
            </button>

            <button
              type="button"
              onClick={onToggleStamp}
              aria-pressed={isStamped}
              aria-label={isStamped ? `取消收藏 ${card.location}` : `收藏并盖戳 ${card.location}`}
              className={`cut-corner-sm flex h-9 items-center gap-1.5 border px-3 font-mono-tech text-[10.5px] font-medium tracking-[0.08em] transition-colors ${
                isStamped
                  ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#E05A2B]'
                  : 'border-[#D8D6D0] bg-[#D8D6D0] text-[#111315] active:bg-[#E05A2B] active:border-[#E05A2B] active:text-[#111315]'
              }`}
            >
              <span>{isStamped ? '已盖戳收存' : '收藏盖戳'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PostcardsView: React.FC<PostcardsViewProps> = ({
  stampedIds,
  onToggleStamp,
  onFlipCard,
  onTuneToFrequency,
}) => {
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
  const [flipCountMap, setFlipCountMap] = useState<Record<string, number>>({});

  const toggleFlip = (id: string) => {
    onFlipCard();
    setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
    setFlipCountMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  return (
    <div className="panel-scroll flex-1 overflow-y-auto px-3.5 pt-3 pb-4">
      <div className="mb-3 flex items-baseline justify-between border-b border-[#2C3136] pb-2">
        <div>
          <h1 className="font-display-ind text-[16px] font-semibold tracking-wider text-[#D8D6D0]">
            街区来信明信片
          </h1>
          <p className="mt-0.5 font-mono-tech text-[10px] text-[#868B90]">
            DISTRICT DISPATCHES · 轻触卡片翻转并盖戳
          </p>
        </div>
        <span className="font-mono-tech text-[10.5px] text-[#E05A2B]">
          {String(stampedIds.length).padStart(2, '0')}/{String(POSTCARDS.length).padStart(2, '0')}
        </span>
      </div>

      <div className="space-y-3.5">
        {POSTCARDS.map((card) => (
          <PostcardItem
            key={card.id}
            card={card}
            isFlipped={Boolean(flippedMap[card.id])}
            flipCount={flipCountMap[card.id] ?? 0}
            isStamped={stampedIds.includes(card.id)}
            onFlip={() => toggleFlip(card.id)}
            onToggleStamp={() => onToggleStamp(card.id)}
            onTune={() => onTuneToFrequency(card.frequencyRef)}
          />
        ))}
      </div>
    </div>
  );
};
