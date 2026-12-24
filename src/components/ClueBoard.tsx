import React, { useState } from 'react';
import { LockOpen, Radio, Compass, CheckCircle2 } from 'lucide-react';
import { CLUES, CLUE_BY_ID, CLUE_EDGES, ClueId } from '../data/clues';
import { LORE_CLUES, RELAY_WORLD_FOOTNOTE } from '../data/lore';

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
  const selectedLore = LORE_CLUES.find((c) => c.clueId === selectedClueId) ?? LORE_CLUES[0];
  const isSelectedFound = discoveredClues.includes(selectedClueId);

  return (
    <div className="space-y-3" data-testid="clue-board">
      {/* Decoded 5-group cipher header */}
      <div className="border border-[#2C3136] bg-[#14171A] p-3">
        <div className="flex items-center justify-between font-mono-tech text-[9.5px] tracking-[0.12em]">
          <span className="text-[#868B90]">解密档案 · 94.0 联防暗频</span>
          <span className={allSolved ? 'font-semibold text-[#E05A2B]' : 'text-[#D8D6D0]'}>
            [{discoveredClues.length}/{CLUES.length}]
          </span>
        </div>

        <p className="mt-1 font-mono-tech text-[8.5px] leading-relaxed text-[#7A8188]">
          {RELAY_WORLD_FOOTNOTE}
        </p>

        {/* 5 ordered four-digit clue slots (0407 -> 1119 -> 0420 -> 4073 -> 0094) */}
        <div className="mt-2.5 grid grid-cols-5 gap-1">
          {LORE_CLUES.map((entry, idx) => {
            const found = discoveredClues.includes(entry.clueId);
            const active = selectedClueId === entry.clueId;
            return (
              <button
                key={entry.clueId}
                type="button"
                onClick={() => setSelectedClueId(entry.clueId)}
                className={`min-h-[46px] border py-1.5 text-center transition-colors ${
                  active
                    ? 'border-[#E05A2B] bg-[#1E2226]'
                    : found
                      ? 'border-[#E05A2B]/55 bg-[#181514]'
                      : 'border-[#2C3136] bg-[#111315]'
                }`}
              >
                <div className="font-mono-tech text-[7.5px] text-[#6E747A]">0{idx + 1}</div>
                <div
                  className={`font-mono-tech text-[11px] font-bold tracking-[0.06em] ${
                    found ? 'text-[#E05A2B]' : 'text-[#52585E]'
                  }`}
                >
                  {found ? entry.code : '????'}
                </div>
                <div
                  className={`mt-0.5 truncate px-0.5 text-[8px] ${
                    found ? 'text-[#D8D6D0]' : 'text-[#666C72]'
                  }`}
                >
                  {found ? CLUE_BY_ID[entry.clueId].shortLabel : '待查'}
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
          className="block h-[184px] w-full"
          aria-label="解密档案红线连线板"
        >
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
          DECRYPT WEB // 0407-1119-0420-4073-0094
        </div>
      </div>

      {/* Selected Clue Dossier Card */}
      <div className="border border-[#2C3136] bg-[#1B1E21] p-3">
        <div className="flex items-center justify-between gap-2 border-b border-[#2C3136] pb-2 font-mono-tech text-[9.5px]">
          <span className={isSelectedFound ? 'font-semibold text-[#E05A2B]' : 'text-[#868B90]'}>
            {isSelectedFound
              ? `${selectedLore.code} · ${selectedLore.meaning}`
              : `${selectedClue.id} · 未核验`}
          </span>
          <button
            type="button"
            onClick={() => onJumpToFrequency(selectedLore.frequencyRef)}
            className="flex h-8 items-center gap-1 border border-[#2C3136] bg-[#111315] px-2 text-[9.5px] text-[#D8D6D0] active:border-[#E05A2B]"
          >
            <Radio size={10} strokeWidth={1.25} />
            <span>{selectedLore.frequencyRef.toFixed(1)} MHz</span>
          </button>
        </div>

        {isSelectedFound ? (
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] text-[#E05A2B]">
              <CheckCircle2 size={12} strokeWidth={1.5} />
              <span>94.0 脉冲译文：{selectedLore.pulseDecodeHint}</span>
            </div>
            <p className="font-serif-prose text-[12.5px] leading-[1.72] text-[#ECEAE4]">
              {selectedLore.verifySentence}
            </p>
            <p className="font-mono-tech text-[9px] text-[#868B90]">
              物证来源：{selectedLore.hiddenLocation}
            </p>
          </div>
        ) : (
          <div className="mt-2 flex items-start gap-2">
            <Compass size={13} strokeWidth={1.25} className="mt-0.5 shrink-0 text-[#868B90]" />
            <div className="space-y-1">
              <p className="font-serif-prose text-[12px] leading-[1.66] text-[#C5C9CE]">
                线索指引：{selectedClue.hint}
              </p>
              <p className="font-mono-tech text-[9px] text-[#7D838A]">
                埋点位置：{selectedLore.hiddenLocation}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Final Unlock Banner: Sealed Kraft Envelope (1999 Lin Jianguo + 2006 Zheng Shouye) */}
      {allSolved && (
        <div
          data-testid="ending-letter-unlock-banner"
          className="paper-kraft border-2 border-[#9E2A14] p-3.5 text-[#1F1A15]"
        >
          <div className="font-mono-tech text-[9.5px] font-bold tracking-[0.14em] text-[#9E2A14]">
            核验通过 // 0407 · 1119 · 0420 · 4073 · 0094
          </div>
          <p className="mt-1.5 font-serif-prose text-[12.5px] leading-[1.68] text-[#2B241D]">
            五组数字线索已按序核对完毕。九十四号预制板墙后铁皮盒内的密封牛皮纸袋已解锁。
          </p>
          <button
            type="button"
            data-testid="open-ending-letter-btn"
            onClick={onOpenEndingLetter}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 bg-[#A62D18] font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[#F7F1E5]"
          >
            <LockOpen size={14} strokeWidth={1.5} />
            <span>拆开密封牛皮纸档案袋 · 1999 原信</span>
          </button>
        </div>
      )}
    </div>
  );
};
