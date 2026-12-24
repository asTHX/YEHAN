import React from 'react';
import { Postcard } from '../data/postcards';

interface PostcardPosterProps {
  postcard: Postcard;
  stamped: boolean;
}

/**
 * Deterministic PRNG for procedural barcodes, halftone matrices, and geometric grids.
 * Strictly zero figurative hand-drawn SVG paths — 100% math/loop constructivist posters.
 */
function prng(seed: number, i: number): number {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const PostcardPoster: React.FC<PostcardPosterProps> = ({ postcard, stamped }) => {
  const { archetype, seed, issueNumber, districtCode, coords, frequencyRef } = postcard;

  // Deterministic barcode bars
  const barcodeBars = Array.from({ length: 24 }, (_, i) => {
    const w = prng(seed, i) > 0.55 ? 2.6 : 1.1;
    const gap = prng(seed + 7, i) > 0.6 ? 2.4 : 1.4;
    return { w, gap };
  });
  let bxCursor = 0;
  const barcodeRects = barcodeBars.map((b, i) => {
    const x = bxCursor;
    bxCursor += b.w + b.gap;
    return { x, w: b.w, key: i };
  });

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#171A1D]">
      {/* Procedural geometric composition SVG (100% loop/math primitives) */}
      <svg
        viewBox="0 0 320 210"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        {/* Base subtle paper-ink grid */}
        {Array.from({ length: 9 }, (_, i) => (
          <line
            key={`v-${i}`}
            x1={i * 40}
            y1="0"
            x2={i * 40}
            y2="210"
            stroke="#24292E"
            strokeWidth="0.75"
          />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <line
            key={`h-${i}`}
            x1="0"
            y1={i * 42}
            x2="320"
            y2={i * 42}
            stroke="#24292E"
            strokeWidth="0.75"
          />
        ))}

        {/* Archetype 1: Halftone Blocks (Thermal Plant) */}
        {archetype === 'halftone-blocks' && (
          <g>
            <rect x="0" y="0" width="142" height="210" fill="#121518" />
            {Array.from({ length: 12 }, (_, r) =>
              Array.from({ length: 10 }, (_, c) => {
                const rad = 1.1 + ((r + c) % 4) * 0.65;
                const highlight = r === 5 && c >= 4 && c <= 7;
                return (
                  <circle
                    key={`${r}-${c}`}
                    cx={16 + c * 12}
                    cy={18 + r * 16}
                    r={rad}
                    fill={highlight ? '#E05A2B' : '#3A4046'}
                  />
                );
              })
            )}
            <rect x="162" y="24" width="136" height="58" fill="none" stroke="#868B90" strokeWidth="1" />
            <line x1="162" y1="53" x2="298" y2="53" stroke="#E05A2B" strokeWidth="1.25" />
          </g>
        )}

        {/* Archetype 2: Diagonal Strata (West Overpass) */}
        {archetype === 'diagonal-strata' && (
          <g>
            {Array.from({ length: 16 }, (_, i) => {
              const y = -40 + i * 18;
              const isAccent = i === 7 || i === 8;
              return (
                <line
                  key={i}
                  x1="-20"
                  y1={y + 80}
                  x2="340"
                  y2={y - 30}
                  stroke={isAccent ? '#E05A2B' : '#2F353B'}
                  strokeWidth={isAccent ? 2.2 : 1 + (i % 3) * 0.7}
                />
              );
            })}
            <rect x="20" y="22" width="110" height="84" fill="#111315" stroke="#2C3136" strokeWidth="1" />
          </g>
        )}

        {/* Archetype 3: Grid Radar (Coal Yard Block 3) */}
        {archetype === 'grid-radar' && (
          <g>
            {Array.from({ length: 6 }, (_, i) => (
              <circle
                key={i}
                cx="228"
                cy="104"
                r={18 + i * 20}
                fill="none"
                stroke={i === 2 ? '#E05A2B' : '#30363C'}
                strokeWidth={i === 2 ? 1.2 : 0.85}
                strokeDasharray={i % 2 === 0 ? 'none' : '3 4'}
              />
            ))}
            <line x1="110" y1="104" x2="318" y2="104" stroke="#4A6B69" strokeWidth="0.9" />
            <line x1="228" y1="0" x2="228" y2="210" stroke="#4A6B69" strokeWidth="0.9" />
            {Array.from({ length: 8 }, (_, r) =>
              Array.from({ length: 4 }, (_, c) => (
                <rect
                  key={`b-${r}-${c}`}
                  x={22 + c * 18}
                  y={22 + r * 20}
                  width="11"
                  height="13"
                  fill={r === 4 && c === 2 ? '#E05A2B' : '#1E2226'}
                  stroke="#2C3136"
                  strokeWidth="0.8"
                />
              ))
            )}
          </g>
        )}

        {/* Archetype 4: Concentric Postmark Stamp (Red Star Cold Storage) */}
        {archetype === 'concentric-stamp' && (
          <g>
            {Array.from({ length: 8 }, (_, i) => (
              <circle
                key={i}
                cx="104"
                cy="105"
                r={14 + i * 14}
                fill="none"
                stroke={i === 4 ? '#E05A2B' : '#32383E'}
                strokeWidth={i === 4 ? 1.5 : 0.9}
              />
            ))}
            {Array.from({ length: 12 }, (_, i) => {
              const ang = (i / 12) * Math.PI * 2;
              return (
                <line
                  key={`r-${i}`}
                  x1={104 + Math.cos(ang) * 42}
                  y1={105 + Math.sin(ang) * 42}
                  x2={104 + Math.cos(ang) * 98}
                  y2={105 + Math.sin(ang) * 98}
                  stroke="#2C3136"
                  strokeWidth="0.8"
                />
              );
            })}
            <rect x="208" y="20" width="90" height="170" fill="#131619" stroke="#2C3136" strokeWidth="1" />
            {Array.from({ length: 10 }, (_, i) => (
              <line
                key={`s-${i}`}
                x1="218"
                y1={36 + i * 15}
                x2={218 + (i % 3 === 0 ? 68 : 42)}
                y2={36 + i * 15}
                stroke={i === 2 ? '#E05A2B' : '#4A5158'}
                strokeWidth="1.4"
              />
            ))}
          </g>
        )}

        {/* Archetype 5: Barcode Monolith (Cotton Mill Tower) */}
        {archetype === 'barcode-monolith' && (
          <g>
            {Array.from({ length: 28 }, (_, i) => {
              const h = 36 + Math.floor(prng(seed + 19, i) * 140);
              const isHot = i === 18 || i === 19;
              return (
                <rect
                  key={i}
                  x={16 + i * 10.4}
                  y={192 - h}
                  width={isHot ? 5.5 : 3.2}
                  height={h}
                  fill={isHot ? '#E05A2B' : i % 4 === 0 ? '#50575E' : '#24292E'}
                />
              );
            })}
            <line x1="0" y1="192" x2="320" y2="192" stroke="#868B90" strokeWidth="1" />
          </g>
        )}

        {/* Archetype 6: Coordinate Cross (Freight Crossing 02) */}
        {archetype === 'coordinate-cross' && (
          <g>
            <line x1="0" y1="88" x2="320" y2="88" stroke="#868B90" strokeWidth="0.9" />
            <line x1="184" y1="0" x2="184" y2="210" stroke="#868B90" strokeWidth="0.9" />
            <rect x="164" y="68" width="40" height="40" fill="none" stroke="#E05A2B" strokeWidth="1.4" />
            {Array.from({ length: 20 }, (_, i) => (
              <line
                key={`tx-${i}`}
                x1={i * 16}
                y1="84"
                x2={i * 16}
                y2="92"
                stroke="#4E555C"
                strokeWidth="0.9"
              />
            ))}
            {Array.from({ length: 13 }, (_, i) => (
              <line
                key={`ty-${i}`}
                x1="180"
                y1={i * 16}
                x2="188"
                y2={i * 16}
                stroke="#4E555C"
                strokeWidth="0.9"
              />
            ))}
            <circle cx="184" cy="88" r="56" fill="none" stroke="#2F353B" strokeWidth="1" strokeDasharray="4 3" />
          </g>
        )}

        {/* Cropped oversized constructivist issue numeral */}
        <text
          x="12"
          y="188"
          fill="#D8D6D0"
          fillOpacity="0.16"
          fontSize="126"
          fontWeight="700"
          fontFamily="Archivo, sans-serif"
          letterSpacing="-0.06em"
        >
          {issueNumber}
        </text>

        {/* Right-mid deterministic industrial barcode (clear of bottom-right flip button) */}
        <g transform="translate(216, 132)">
          {barcodeRects.map((rect) => (
            <rect
              key={rect.key}
              x={rect.x}
              y="0"
              width={rect.w}
              height="16"
              fill="#D8D6D0"
              fillOpacity="0.62"
            />
          ))}
        </g>

        {/* Top-right geometric postmark ring */}
        <g transform="translate(274, 42)" opacity={stamped ? 0.95 : 0.45}>
          <circle
            cx="0"
            cy="0"
            r="24"
            fill="none"
            stroke={stamped ? '#E05A2B' : '#868B90'}
            strokeWidth="1.2"
          />
          <circle
            cx="0"
            cy="0"
            r="17"
            fill="none"
            stroke={stamped ? '#E05A2B' : '#868B90'}
            strokeWidth="0.8"
            strokeDasharray="2 2"
          />
          <line
            x1="-26"
            y1="0"
            x2="26"
            y2="0"
            stroke={stamped ? '#E05A2B' : '#868B90'}
            strokeWidth="0.8"
          />
          <text
            x="0"
            y="-4"
            textAnchor="middle"
            fill={stamped ? '#E05A2B' : '#D8D6D0'}
            fontSize="6.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            P94-{issueNumber}
          </text>
          <text
            x="0"
            y="9"
            textAnchor="middle"
            fill={stamped ? '#E05A2B' : '#868B90'}
            fontSize="6"
            fontFamily="IBM Plex Mono, monospace"
          >
            {frequencyRef.toFixed(1)}
          </text>
        </g>
      </svg>

      {/* Soft local dark gradient scrims so orange geometric lines never slice across typography */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 42% at 14% 12%, rgba(17,19,21,0.86) 0%, rgba(17,19,21,0.45) 58%, rgba(17,19,21,0) 100%), radial-gradient(ellipse 76% 52% at 18% 92%, rgba(17,19,21,0.94) 0%, rgba(17,19,21,0.72) 55%, rgba(17,19,21,0) 100%)',
        }}
      />

      {/* Crisp typography overlay on poster front */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3.5">
        <div className="flex items-start justify-between">
          <div className="inline-block bg-[#111315]/55 px-1.5 py-1 backdrop-blur-[1px]">
            <span className="inline-block bg-[#D8D6D0] px-1.5 py-0.5 font-mono-tech text-[9.5px] font-semibold tracking-[0.14em] text-[#111315]">
              {districtCode}
            </span>
            <p className="mt-1 font-mono-tech text-[9.5px] tracking-[0.1em] text-[#A8ADB2]">
              {coords}
            </p>
          </div>
        </div>

        <div className="max-w-[70%] bg-gradient-to-r from-[#111315]/82 via-[#111315]/62 to-transparent py-1 pr-3 pl-0.5">
          <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#A8ADB2]">
            {postcard.headlineEn}
          </p>
          <h3 className="mt-0.5 font-display-ind text-[17px] font-semibold tracking-wide text-[#ECEAE4] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {postcard.location}
          </h3>
          <p className="mt-0.5 text-[11px] text-[#AEB3B8]">{postcard.subline}</p>
        </div>
      </div>
    </div>
  );
};
