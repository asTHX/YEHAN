import React, { useState } from 'react';
import { LockOpen, Radio, Compass } from 'lucide-react';
import { CLUES, CLUE_BY_ID, CLUE_EDGES, ClueId } from '../data/clues';
import { ENDING_LETTER } from '../data/endingLetter';

interface ClueBoardProps {
  discoveredClues: ClueId[];
  onJumpToFrequency: (freq: number) => void;
  onOpenEndingLetter: () => void;
}

export const ClueBoard: React.FC<ClueBoardProps> = ({
  discoveredClues,
  onJumpToFrequency,
  onOpenEndingLetter,
}) => {
  const [selectedClueId, setSelectedClueId] = useState<ClueId>('CLUE-01');
  const allSolved = discoveredClues.length >= CLUES.length;
  const selectedClue = CLUE_BY_ID[selectedClueId];
  const isSelectedFound = discoveredClues.includes(selectedClueId);

  return (
    <div className="space-y-3" data-testid="clue-board">
      {/* Decoded 5-group cipher header */}
      <div className="border border-[#2C3136] bg-[#14171A] p-3">
        <div className="flex items-center justify-between font-mono-tech text-[9.5px] tracking-[0.14em]">
          <span className="text-[#868B90]">94.0 MHz 联防电文解译板</span>
          <span className={allSolved ? 'font-semibold text-[#E05A2B]' : 'text-[#D8D6D0]'}>
            {discoveredClues.length}/{CLUES.length} 线索已串联
          </span>
        </div>

        {/* 5 four-digit number groups lighting up in #E05A2B as discovered */}
        <div className="mt-2.5 grid grid-cols-5 gap-1">
          {CLUES.map((clue) => {
            const found = discoveredClues.includes(clue.id);
            const active = selectedClueId === clue.id;
            return (
              <button
                key={clue.id}
                type="button"
                onClick={() => setSelectedClueId(clue.id)}
                className={`border py-1.5 text-center transition-colors ${
                  active
                    ? 'border-[#E05A2B] bg-[#1E2226]'
                    : found
                      ? 'border-[#E05A2B]/55 bg-[#181514]'
                      : 'border-[#2C3136] bg-[#111315]'
                }`}
              >
                <div
                  className={`font-mono-tech text-[11px] font-bold tracking-[0.06em] ${
                    found ? 'text-[#E05A2B]' : 'text-[#52585E]'
                  }`}
                >
                  {found ? clue.code : '????'}
                </div>
                <div
                  className={`mt-0.5 text-[8.5px] ${
                    found ? 'text-[#D8D6D0]' : 'text-[#666C72]'
                  }`}
                >
                  {found ? clue.shortLabel : '未解译'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pure Math SVG Red-Thread Architectural Pinboard */}
      <div className="relative overflow-hidden border border-[#2C3136] bg-[#0F1215]">
        <svg
          viewBox="0 0 180 96"
          preserveAspectRatio="xMidYMid slice"
          className="block h-[196px] w-full"
          aria-label="卷宗红线连线板"
        >
          {/* Full-bleed blueprint hairline grid */}
          {Array.from({ length: 19 }, (_, i) => (
            <line
              key={`gv-${i}`}
              x1={i * 10}
              y1="0"
              x2={i * 10}
              y2="96"
              stroke="#1E2328"
              strokeWidth="0.4"
            />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <line
              key={`gh-${i}`}
              x1="0"
              y1={i * 10}
              x2="180"
              y2={i * 10}
              stroke="#1E2328"
              strokeWidth="0.4"
            />
          ))}

          {/* Connecting threads: dashed dim gray when partial, crisp glowing #E05A2B red thread when both clues discovered */}
          {CLUE_EDGES.map(([aId, bId], idx) => {
            const a = CLUE_BY_ID[aId];
            const b = CLUE_BY_ID[bId];
            const ax = a.boardPos.x * 1.8;
            const ay = a.boardPos.y * 1.04;
            const bx = b.boardPos.x * 1.8;
            const by = b.boardPos.y * 1.04;
            const aFound = discoveredClues.includes(aId);
            const bFound = discoveredClues.includes(bId);
            const bothFound = aFound && bFound;
            const eitherFound = aFound || bFound;
            return (
              <g key={idx}>
                {bothFound && (
                  <line
                    x1={ax}
                    y1={ay}
                    x2={bx}
                    y2={by}
                    stroke="#E05A2B"
                    strokeOpacity="0.28"
                    strokeWidth="2.4"
                  />
                )}
                <line
                  x1={ax}
                  y1={ay}
                  x2={bx}
                  y2={by}
                  stroke={bothFound ? '#E05A2B' : eitherFound ? '#6D4334' : '#2A3036'}
                  strokeWidth={bothFound ? '0.95' : '0.55'}
                  strokeDasharray={bothFound ? 'none' : '2.2 2.2'}
                />
              </g>
            );
          })}

          {/* Clue Pin Nodes */}
          {CLUES.map((clue) => {
            const found = discoveredClues.includes(clue.id);
            const active = selectedClueId === clue.id;
            const cx = clue.boardPos.x * 1.8;
            const cy = clue.boardPos.y * 1.04;
            return (
              <g
                key={clue.id}
                onClick={() => setSelectedClueId(clue.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 7.2 : 5.4}
                  fill="none"
                  stroke={found ? '#E05A2B' : '#3C434A'}
                  strokeOpacity={active ? 0.9 : 0.45}
                  strokeWidth="0.65"
                />
                <rect
                  x={cx - 2.6}
                  y={cy - 2.6}
                  width="5.2"
                  height="5.2"
                  fill={found ? '#E05A2B' : '#24292E'}
                  stroke={active ? '#F2EFE9' : '#111315'}
                  strokeWidth="0.55"
                />
                <text
                  x={cx}
                  y={cy + 10.6}
                  textAnchor="middle"
                  fill={found ? '#ECEAE4' : '#6E747A'}
                  fontSize="4.2"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {found ? clue.code : clue.id.replace('CLUE-', 'C')}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute top-2 left-2.5 font-mono-tech text-[8px] tracking-[0.14em] text-[#6E747A]">
          WATCHMAN WEB // N44° ARCHIVE
        </div>
      </div>

      {/* Selected Clue Dossier Card */}
      <div className="border border-[#2C3136] bg-[#1B1E21] p-3">
        <div className="flex items-center justify-between border-b border-[#2C3136] pb-1.5 font-mono-tech text-[9.5px]">
          <span className={isSelectedFound ? 'font-semibold text-[#E05A2B]' : 'text-[#868B90]'}>
            {isSelectedFound ? `${selectedClue.title} · ${selectedClue.shortLabel}` : `${selectedClue.id} · 未解译`}
          </span>
          <button
            type="button"
            onClick={() => onJumpToFrequency(selectedClue.frequencyRef)}
            className="flex items-center gap-1 border border-[#2C3136] bg-[#111315] px-2 py-0.5 text-[9px] text-[#D8D6D0] active:border-[#E05A2B]"
          >
            <Radio size={10} strokeWidth={1.25} />
            <span>{selectedClue.frequencyRef.toFixed(1)} MHz</span>
          </button>
        </div>

        {isSelectedFound ? (
          <div className="mt-2">
            <p className="font-serif-prose text-[12.5px] leading-[1.72] text-[#ECEAE4]">
              {selectedClue.decodedSentence}
            </p>
            <p className="mt-1.5 font-mono-tech text-[9px] text-[#868B90]">
              关联坐标：{selectedClue.locationLabel}
            </p>
          </div>
        ) : (
          <div className="mt-2 flex items-start gap-2">
            <Compass size={13} strokeWidth={1.25} className="mt-0.5 shrink-0 text-[#868B90]" />
            <p className="font-serif-prose text-[12px] leading-[1.66] text-[#9EA3A8]">
              线索指引：{selectedClue.hint}
            </p>
          </div>
        )}
      </div>

      {/* Final Unlock Banner: 1999 Returned Letter inside Biscuit Tin */}
      {allSolved && (
        <div
          data-testid="ending-letter-unlock-banner"
          className="border border-[#E05A2B] bg-[#1A1310] p-3.5"
        >
          <div className="font-mono-tech text-[9.5px] tracking-[0.14em] text-[#E05A2B]">
            DECRYPTED // 0407 · 1119 · 0420 · 4073 · 0094
          </div>
          <p className="mt-1.5 font-serif-prose text-[12.5px] leading-[1.7] text-[#F2EFE9]">
            {ENDING_LETTER.unlockPrompt}
          </p>
          <button
            type="button"
            data-testid="open-ending-letter-btn"
            onClick={onOpenEndingLetter}
            className="cut-corner-sm mt-3 flex h-10 w-full items-center justify-center gap-2 bg-[#E05A2B] font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[#111315]"
          >
            <LockOpen size={13} strokeWidth={1.5} />
            <span>开启铁皮饼干盒 · 1999 年退信终章</span>
          </button>
        </div>
      )}
    </div>
  );
};
