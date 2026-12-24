import React, { useEffect, useRef } from 'react';

interface CassetteDeckProps {
  isPlaying: boolean;
  frequencyLabel: string;
  stationName: string;
  clipCount: number;
  tapeProgress: number; // 0..1 tape ratio between supply and take-up reel
  speed?: 0.5 | 1 | 2;
  tapeSide?: 'A' | 'B';
}

/**
 * Pure procedural dual-reel cassette tape mechanism.
 * Rotates smoothly via requestAnimationFrame whenever audio is active.
 */
export const CassetteDeck: React.FC<CassetteDeckProps> = ({
  isPlaying,
  frequencyLabel,
  stationName,
  clipCount,
  tapeProgress,
  speed = 1,
  tapeSide = 'A',
}) => {
  const leftReelRef = useRef<SVGGElement | null>(null);
  const rightReelRef = useRef<SVGGElement | null>(null);
  const playingRef = useRef(isPlaying);
  const speedRef = useRef<number>(speed);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    let rafId = 0;
    let angle = 0;
    let last = performance.now();

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step);
      if (now - last < 33) return;
      const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (playingRef.current) {
        angle = (angle + dt * 52 * speedRef.current) % 360;
        if (leftReelRef.current) {
          leftReelRef.current.setAttribute('transform', `rotate(${angle.toFixed(2)} 88 64)`);
        }
        if (rightReelRef.current) {
          rightReelRef.current.setAttribute('transform', `rotate(${(angle * 1.18).toFixed(2)} 232 64)`);
        }
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Tape pack outer radii reflect realistic supply -> take-up transfer
  const clampedProgress = Math.max(0.15, Math.min(0.85, tapeProgress));
  const leftTapeR = 23 + (1 - clampedProgress) * 16;
  const rightTapeR = 23 + clampedProgress * 16;

  const renderHubTeeth = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const deg = i * 60;
      return (
        <rect
          key={i}
          x={cx - 1.5}
          y={cy - 13}
          width="3"
          height="5.5"
          fill="#D8D6D0"
          transform={`rotate(${deg} ${cx} ${cy})`}
        />
      );
    });

  return (
    <div className="border border-[#2C3136] bg-[#16191C] p-3">
      <div className="mb-2 flex items-center justify-between gap-2 font-mono-tech text-[9.5px] tracking-[0.12em] text-[#868B90]">
        <span className="whitespace-nowrap">
          TYPE-I FERRIC · SIDE {tapeSide} · {speed}x
        </span>
        <span className={`shrink-0 whitespace-nowrap ${isPlaying ? 'text-[#E05A2B]' : 'text-[#868B90]'}`}>
          {isPlaying ? (speed === 0.5 ? 'HALF-SPEED' : speed === 2 ? 'FAST-FWD' : 'PLAYING') : 'STANDBY'}
        </span>
      </div>

      {/* Procedural Cassette Shell & Dual Transparent Reel Window */}
      <svg
        viewBox="0 0 320 124"
        className="block w-full border border-[#2C3136] bg-[#111315]"
        aria-label="双轨磁带录存卷轴"
      >
        {/* Outer screw rivets */}
        {[
          [12, 12],
          [308, 12],
          [12, 112],
          [308, 112],
        ].map(([x, y], idx) => (
          <g key={idx}>
            <circle cx={x} cy={y} r="3.2" fill="none" stroke="#363C42" strokeWidth="1" />
            <line x1={x - 2} y1={y - 2} x2={x + 2} y2={y + 2} stroke="#363C42" strokeWidth="0.9" />
          </g>
        ))}

        {/* Label strip top */}
        <rect
          x="24"
          y="10"
          width="272"
          height="20"
          fill={tapeSide === 'B' ? '#231C16' : '#1B1E21'}
          stroke={tapeSide === 'B' ? '#8C4D32' : '#2C3136'}
          strokeWidth="1"
        />
        <text
          x="32"
          y="23"
          fill="#D8D6D0"
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
          letterSpacing="0.08em"
        >
          SIDE {tapeSide} · {frequencyLabel} · {stationName}
        </text>
        <text
          x="288"
          y="23"
          textAnchor="end"
          fill="#E05A2B"
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          {speed}x · {String(clipCount).padStart(2, '0')}
        </text>

        {/* Transparent recessed window housing both reels */}
        <rect x="34" y="37" width="252" height="54" fill="#0C0E10" stroke="#2C3136" strokeWidth="1" />

        {/* Tape path spanning bottom guides */}
        <line x1="66" y1="90" x2="254" y2="90" stroke="#4A423A" strokeWidth="1.5" />

        {/* Center gauge scale ticks inside cassette window */}
        {Array.from({ length: 11 }, (_, i) => {
          const x = 128 + i * 6.4;
          return (
            <line
              key={i}
              x1={x}
              y1={i % 5 === 0 ? 58 : 61}
              x2={x}
              y2="68"
              stroke={i === Math.round(clampedProgress * 10) ? '#E05A2B' : '#3A4046'}
              strokeWidth={i % 5 === 0 ? 1.2 : 0.85}
            />
          );
        })}

        {/* Left Supply Reel */}
        <g>
          {/* Wound ferric tape pack */}
          <circle cx="88" cy="64" r={leftTapeR} fill="#1E1C1B" stroke="#36312E" strokeWidth="1" />
          <circle
            cx="88"
            cy="64"
            r={Math.max(17, leftTapeR - 5)}
            fill="none"
            stroke="#2B2826"
            strokeWidth="0.75"
          />
          <g ref={leftReelRef}>
            <circle cx="88" cy="64" r="15" fill="#14171A" stroke="#868B90" strokeWidth="1.1" />
            {renderHubTeeth(88, 64)}
            <circle cx="88" cy="64" r="5" fill="#0B0D0F" stroke="#2C3136" strokeWidth="1" />
          </g>
        </g>

        {/* Right Take-up Reel */}
        <g>
          <circle cx="232" cy="64" r={rightTapeR} fill="#1E1C1B" stroke="#36312E" strokeWidth="1" />
          <circle
            cx="232"
            cy="64"
            r={Math.max(17, rightTapeR - 5)}
            fill="none"
            stroke="#2B2826"
            strokeWidth="0.75"
          />
          <g ref={rightReelRef}>
            <circle cx="232" cy="64" r="15" fill="#14171A" stroke="#868B90" strokeWidth="1.1" />
            {renderHubTeeth(232, 64)}
            <circle cx="232" cy="64" r="5" fill="#0B0D0F" stroke="#2C3136" strokeWidth="1" />
          </g>
        </g>

        {/* Bottom capstan alignment bridge */}
        <polygon
          points="72,124 84,100 236,100 248,124"
          fill="#1B1E21"
          stroke="#2C3136"
          strokeWidth="1"
        />
        <circle cx="114" cy="112" r="3" fill="#0D0F11" stroke="#3D4349" strokeWidth="1" />
        <circle cx="206" cy="112" r="3" fill="#0D0F11" stroke="#3D4349" strokeWidth="1" />
        <rect x="148" y="108" width="24" height="8" fill="#111315" stroke="#2C3136" strokeWidth="0.9" />
      </svg>
    </div>
  );
};
