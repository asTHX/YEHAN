import React, { useEffect, useState } from 'react';
import { RotateCw, Radio, Send, X, Sparkles, Check } from 'lucide-react';
import {
  ECHO_DISTRICTS,
  ECHO_MOODS,
  POSTCARDS,
  Postcard,
  UserEchoPostcard,
} from '../data/postcards';
import { ClueId } from '../data/clues';
import { PostcardPoster } from './PostcardPoster';

interface PostcardsViewProps {
  stampedIds: string[];
  discoveredClues: ClueId[];
  userEchoes: UserEchoPostcard[];
  focusedPostcardId?: string | null;
  onClearFocusedPostcard?: () => void;
  onToggleStamp: (id: string) => void;
  onFlipCard: () => void;
  onTuneToFrequency: (freq: number) => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
  onSubmitEcho: (echo: Omit<UserEchoPostcard, 'id' | 'createdAt'>) => void;
}

const GeometricStampSeal: React.FC<{ issueNumber: string; dateStamp: string }> = ({
  issueNumber,
  dateStamp,
}) => {
  const shortDate = dateStamp.split(' ')[0];
  return (
    <svg
      width="72"
      height="72"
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

/**
 * Pure math-generated corner-spanning wavy airmail cancellation postmark.
 */
const AirmailCancellationMark: React.FC<{ issueNumber: string; stamped: boolean }> = ({
  issueNumber,
  stamped,
}) => {
  const strokeColor = stamped ? '#E05A2B' : '#868B90';
  const waveLines = [0, 1, 2, 3].map((row) => {
    const baseY = 12 + row * 7.5;
    const pts: string[] = [];
    for (let x = 0; x <= 62; x += 2) {
      const y = baseY + Math.sin(x * 0.24 + row * 0.55) * 2.1;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  });

  return (
    <svg
      width="112"
      height="46"
      viewBox="0 0 112 46"
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      {waveLines.map((points, i) => (
        <polyline
          key={i}
          points={points}
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.9"
          strokeOpacity={stamped ? 0.68 : 0.36}
        />
      ))}
      <g transform="translate(86, 23)" opacity={stamped ? 0.85 : 0.45}>
        <circle cx="0" cy="0" r="18" fill="none" stroke={strokeColor} strokeWidth="1.1" />
        <circle
          cx="0"
          cy="0"
          r="13.5"
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.7"
          strokeDasharray="2 2"
        />
        <line x1="-18" y1="-3" x2="18" y2="-3" stroke={strokeColor} strokeWidth="0.7" />
        <line x1="-18" y1="4" x2="18" y2="4" stroke={strokeColor} strokeWidth="0.7" />
        <text
          x="0"
          y="2.2"
          textAnchor="middle"
          fill={strokeColor}
          fontSize="5.2"
          fontWeight="600"
          fontFamily="IBM Plex Mono, monospace"
        >
          P94-{issueNumber}
        </text>
      </g>
    </svg>
  );
};

interface PostcardItemProps {
  card: Postcard;
  isFlipped: boolean;
  flipCount: number;
  isStamped: boolean;
  clueFound: boolean;
  onFlip: () => void;
  onToggleStamp: () => void;
  onTune: () => void;
  onInspectSecretMark: () => void;
}

const PostcardItem: React.FC<PostcardItemProps> = ({
  card,
  isFlipped,
  flipCount,
  isStamped,
  clueFound,
  onFlip,
  onToggleStamp,
  onTune,
  onInspectSecretMark,
}) => {
  return (
    <div className="perspective-1000 w-full" id={`card-${card.id}`} data-testid={`postcard-${card.id}`}>
      <div
        className={`preserve-3d relative h-[276px] w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped
            ? 'rotate-y-180 shadow-[0_14px_28px_rgba(0,0,0,0.68)]'
            : 'shadow-[0_6px_16px_rgba(0,0,0,0.45)]'
        }`}
      >
        {/* Front Face: Procedural Constructivist Print Poster */}
        <div className="backface-hidden absolute inset-0 overflow-hidden border border-[#2C3136] bg-[#171A1D]">
          <PostcardPoster postcard={card} stamped={isStamped} />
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
            <span className="flex items-center gap-1 border border-[#2C3136] bg-[#111315]/92 px-2 py-1 font-mono-tech text-[9.5px] tracking-[0.12em] text-[#D8D6D0]">
              <RotateCw size={11} strokeWidth={1.25} />
              <span>翻面读信</span>
            </span>
          </button>
        </div>

        {/* Back Face: Tactile Industrial Airmail Postcard + Hidden Clue Mark */}
        <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden border border-[#343A40] bg-[#191C1F] px-3.5 pt-2.5 pb-2.5 shadow-[inset_0_1px_0_rgba(216,214,208,0.06),inset_0_-18px_32px_rgba(0,0,0,0.44)]">
          {/* Top & bottom classic airmail border trim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] opacity-60"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #E05A2B 0px, #E05A2B 6px, transparent 6px, transparent 11px, #4A6B69 11px, #4A6B69 17px, transparent 17px, transparent 22px)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] opacity-55"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #4A6B69 0px, #4A6B69 6px, transparent 6px, transparent 11px, #E05A2B 11px, #E05A2B 17px, transparent 17px, transparent 22px)',
            }}
          />

          {/* Subtle paper fold crease + vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_12%,rgba(216,214,208,0.045),transparent_58%),linear-gradient(180deg,rgba(0,0,0,0)_62%,rgba(0,0,0,0.32)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-2 left-[57.5%] w-[3px] bg-gradient-to-r from-black/35 via-[#D8D6D0]/10 to-transparent"
          />

          {flipCount > 0 && isFlipped && (
            <div
              key={`back-sheen-${flipCount}`}
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-[44%] bg-gradient-to-r from-transparent via-[#E5E3DD]/22 to-transparent"
            />
          )}

          {/* Top Postcard Header */}
          <div className="relative z-10 flex items-center justify-between border-b border-[#2C3136] pb-1.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] text-[#868B90]">
                <span className="bg-[#24292E] px-1 py-0.5 text-[8.5px] font-semibold tracking-[0.12em] text-[#D8D6D0]">
                  AIRMAIL
                </span>
                <span className="text-[#D8D6D0]">NO.{card.issueNumber}</span>
                <span>·</span>
                <span className="truncate">{card.location}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono-tech text-[8.5px] text-[#868B90]">
                <span>{card.dateStamp}</span>
                <span className="text-[#596068]">|</span>
                <span className="truncate text-[#989EA4]">{card.coords}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onFlip}
              aria-label={`翻回 ${card.location} 海报正面`}
              className="ml-2 flex h-7 shrink-0 items-center gap-1 border border-[#2C3136] bg-[#111315] px-2 font-mono-tech text-[9px] text-[#989EA4] active:text-[#D8D6D0]"
            >
              <RotateCw size={10} strokeWidth={1.25} />
              <span>正面</span>
            </button>
          </div>

          {/* Authentic Split Airmail Body */}
          <div className="relative z-10 my-1.5 flex min-h-0 flex-1 gap-2.5">
            {/* Left Correspondence Area */}
            <div className="panel-scroll min-w-0 flex-1 overflow-y-auto pr-1.5 select-text">
              <div className="space-y-1.5">
                {card.letter.map((line, i) => (
                  <p
                    key={i}
                    className="font-serif-prose text-[11px] leading-[1.58] text-[#D8D6D0]"
                  >
                    {line}
                  </p>
                ))}
              </div>
              <p className="mt-2 font-mono-tech text-[8.5px] text-[#868B90]">
                — {card.signOff}
              </p>
            </div>

            {/* Right Ruled Address Block + Corner-Spanning Wavy Mark + Secret Clue Mark */}
            <div className="relative flex w-[130px] shrink-0 flex-col justify-between border-l border-[#2C3136]/85 pl-2.5">
              {/* Top-right Postage Box + Wavy Cancellation Mark */}
              <div className="relative flex justify-end">
                <div className="flex h-[36px] w-[30px] flex-col items-center justify-between border border-dashed border-[#495057] bg-[#14171A] p-0.5 font-mono-tech">
                  <span className="text-[6px] tracking-[0.1em] text-[#868B90]">P94</span>
                  <span className="text-[8px] font-semibold text-[#D8D6D0]">
                    {card.frequencyRef.toFixed(0)}
                  </span>
                  <span className="text-[5.5px] text-[#E05A2B]">POST</span>
                </div>
                <div className="pointer-events-none absolute -top-1 -right-2.5">
                  <AirmailCancellationMark issueNumber={card.issueNumber} stamped={isStamped} />
                </div>
              </div>

              {/* 6-box Postal Code Strip */}
              <div className="grid grid-cols-6 gap-[2px]">
                {card.postalDigits.map((digit, idx) => (
                  <span
                    key={idx}
                    className={`flex h-[15px] items-center justify-center border font-mono-tech text-[8.5px] ${
                      idx >= 2 && clueFound
                        ? 'border-[#E05A2B]/70 bg-[#1B1412] font-semibold text-[#E05A2B]'
                        : 'border-[#343A40] bg-[#131619] text-[#989EA4]'
                    }`}
                  >
                    {digit}
                  </span>
                ))}
              </div>

              {/* Ruled Address Lines */}
              <div className="space-y-1 font-mono-tech text-[7.5px] leading-none text-[#868B90]">
                <div className="truncate border-b border-[#2F353B] pb-0.5 text-[#C5C8CC]">
                  TO: 灰墙短波值班台
                </div>
                <div className="truncate border-b border-[#2F353B] pb-0.5">
                  SEC: {card.districtCode} · {card.frequencyRef.toFixed(1)}
                </div>
              </div>

              {/* Interactive Corner Secret Cipher Mark (pencil edit / blind-embossed / torn steel stamp) */}
              <button
                type="button"
                data-testid={`secret-mark-${card.id}`}
                onClick={onInspectSecretMark}
                aria-label={`查验暗记 ${card.secretMark.markLabel} ${card.secretMark.markValue}`}
                className={`flex w-full items-center justify-between border px-1.5 py-1 font-mono-tech text-[8px] transition-colors ${
                  clueFound
                    ? 'border-[#E05A2B]/70 bg-[#E05A2B]/14 text-[#E05A2B]'
                    : card.secretMark.isBlindEmbossed
                      ? 'border-dashed border-[#495057] bg-[#16191D] text-[#7E858C] hover:border-[#E05A2B] hover:text-[#E05A2B]'
                      : 'border-[#3B4249] bg-[#131619] text-[#B8BDC2] active:border-[#E05A2B] active:text-[#E05A2B]'
                }`}
              >
                <span className="truncate">
                  {card.secretMark.isBlindEmbossed && !clueFound
                    ? '复温显影'
                    : card.secretMark.markValue}
                </span>
                {clueFound ? (
                  <Check size={9} strokeWidth={1.5} className="shrink-0" />
                ) : (
                  <Sparkles size={9} strokeWidth={1.25} className="shrink-0 text-[#E05A2B]" />
                )}
              </button>
            </div>

            {/* Animated #E05A2B geometric stamp overlay */}
            {isStamped && (
              <div className="pointer-events-none absolute right-1 bottom-0 z-20 opacity-90">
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
              className="flex h-8 items-center gap-1.5 border border-[#2C3136] bg-[#111315] px-2.5 font-mono-tech text-[10px] text-[#989EA4] active:border-[#D8D6D0] active:text-[#D8D6D0]"
            >
              <Radio size={11} strokeWidth={1.25} />
              <span>{card.frequencyRef.toFixed(1)} MHz</span>
            </button>

            <button
              type="button"
              onClick={onToggleStamp}
              aria-pressed={isStamped}
              aria-label={isStamped ? `取消收藏 ${card.location}` : `收藏并盖戳 ${card.location}`}
              className={`cut-corner-sm flex h-8 items-center gap-1.5 border px-3 font-mono-tech text-[10px] font-medium tracking-[0.08em] transition-colors ${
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
  discoveredClues,
  userEchoes,
  focusedPostcardId,
  onClearFocusedPostcard,
  onToggleStamp,
  onFlipCard,
  onTuneToFrequency,
  onDiscoverClue,
  onSubmitEcho,
}) => {
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
  const [flipCountMap, setFlipCountMap] = useState<Record<string, number>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [echoDistrict, setEchoDistrict] = useState(ECHO_DISTRICTS[3].name);
  const [echoMood, setEchoMood] = useState<string>(ECHO_MOODS[0]);
  const [echoText, setEchoText] = useState('');
  const [droppingNotice, setDroppingNotice] = useState<string | null>(null);

  // Auto-scroll and flip when arriving from GRID landmark dossier
  useEffect(() => {
    if (!focusedPostcardId) return;
    setFlippedMap((prev) => ({ ...prev, [focusedPostcardId]: true }));
    const el = document.getElementById(`card-${focusedPostcardId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    onClearFocusedPostcard?.();
  }, [focusedPostcardId, onClearFocusedPostcard]);

  const toggleFlip = (id: string) => {
    onFlipCard();
    setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
    setFlipCountMap((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const handleEchoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = echoText.trim();
    if (!trimmed) return;
    const distMeta = ECHO_DISTRICTS.find((d) => d.name === echoDistrict) ?? ECHO_DISTRICTS[0];
    onSubmitEcho({
      district: echoDistrict,
      mood: echoMood,
      message: trimmed,
      frequencyRef: distMeta.freq,
    });
    setEchoText('');
    setComposerOpen(false);
    setDroppingNotice(`已盖朱红戳投入「${echoDistrict}」邮筒 · 88.6 / 102.8 稍后将念出你的回声`);
    window.setTimeout(() => setDroppingNotice(null), 4200);
  };

  return (
    <div className="panel-scroll relative flex-1 overflow-y-auto px-3.5 pt-3 pb-4">
      <div className="mb-3 flex items-center justify-between border-b border-[#2C3136] pb-2">
        <div>
          <h1 className="font-display-ind text-[16px] font-semibold tracking-wider text-[#D8D6D0]">
            街区来信明信片
          </h1>
          <p className="mt-0.5 font-mono-tech text-[9.5px] text-[#868B90]">
            DISTRICT DISPATCHES · 翻面查验暗记或投递回声
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[10px] text-[#868B90]">
            {String(stampedIds.length).padStart(2, '0')}/{String(POSTCARDS.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            data-testid="open-echo-composer-btn"
            onClick={() => setComposerOpen(true)}
            className="cut-corner-sm flex h-8 items-center gap-1 border border-[#E05A2B] bg-[#E05A2B]/15 px-2.5 font-mono-tech text-[10px] font-semibold text-[#E05A2B] active:bg-[#E05A2B] active:text-[#111315]"
          >
            <Send size={10} strokeWidth={1.5} />
            <span>投递回声</span>
          </button>
        </div>
      </div>

      {/* Mailbox drop confirmation feedback */}
      {droppingNotice && (
        <div
          data-testid="echo-dropped-banner"
          className="mb-3 border border-[#E05A2B] bg-[#1C1411] px-3 py-2 font-mono-tech text-[10px] text-[#E05A2B]"
        >
          {droppingNotice}
        </div>
      )}

      {/* User-authored Anonymous Echo Postcards */}
      {userEchoes.length > 0 && (
        <div className="mb-3.5 space-y-2">
          <div className="font-mono-tech text-[9px] tracking-[0.14em] text-[#E05A2B]">
            已投递匿名回声 · MY NIGHT ECHOES ({userEchoes.length})
          </div>
          {userEchoes.map((echo) => (
            <div
              key={echo.id}
              data-testid="user-echo-card"
              className="relative overflow-hidden border border-[#E05A2B]/55 bg-[#181B1E] p-3"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#E05A2B]/75"
              />
              <div className="flex items-center justify-between font-mono-tech text-[9px] text-[#868B90]">
                <div className="flex items-center gap-1.5">
                  <span className="bg-[#E05A2B] px-1.5 py-0.5 font-semibold text-[#111315]">
                    {echo.mood}
                  </span>
                  <span className="text-[#D8D6D0]">{echo.district}</span>
                </div>
                <span>{echo.createdAt}</span>
              </div>
              <p className="mt-2 font-serif-prose text-[12.5px] leading-[1.7] text-[#ECEAE4]">
                「{echo.message}」
              </p>
              <div className="mt-2 flex items-center justify-between font-mono-tech text-[8.5px] text-[#868B90]">
                <span>已纳入 88.6 / 102.8 夜间播报队列</span>
                <button
                  type="button"
                  onClick={() => onTuneToFrequency(88.6)}
                  className="text-[#E05A2B] underline underline-offset-2"
                >
                  切至 88.6 听回应
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6 Official Northern Industrial City Postcards */}
      <div className="space-y-3.5">
        {POSTCARDS.map((card) => (
          <PostcardItem
            key={card.id}
            card={card}
            isFlipped={Boolean(flippedMap[card.id])}
            flipCount={flipCountMap[card.id] ?? 0}
            isStamped={stampedIds.includes(card.id)}
            clueFound={discoveredClues.includes(card.secretMark.clueId)}
            onFlip={() => toggleFlip(card.id)}
            onToggleStamp={() => onToggleStamp(card.id)}
            onTune={() => onTuneToFrequency(card.frequencyRef)}
            onInspectSecretMark={() =>
              onDiscoverClue(
                card.secretMark.clueId,
                `明信片 PC-${card.issueNumber} ${card.secretMark.markLabel}（${card.secretMark.markValue}）`
              )
            }
          />
        ))}
      </div>

      {/* Anonymous Echo Composer Modal */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#060708]/85 p-3 sm:absolute sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="投递匿名夜行明信片"
          data-testid="echo-composer-modal"
        >
          <form
            onSubmit={handleEchoSubmit}
            className="w-full max-w-[362px] border border-[#E05A2B]/65 bg-[#15181B] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between border-b border-[#2C3136] pb-2">
              <div>
                <div className="font-mono-tech text-[9px] tracking-[0.16em] text-[#E05A2B]">
                  ANONYMOUS ECHO // 投递回声
                </div>
                <h2 className="mt-0.5 font-display-ind text-[15px] font-semibold text-[#ECEAE4]">
                  写一张夜行明信片
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="关闭投递窗"
                className="flex h-8 w-8 items-center justify-center border border-[#2C3136] bg-[#111315] text-[#D8D6D0]"
              >
                <X size={14} strokeWidth={1.25} />
              </button>
            </div>

            {/* District Selector */}
            <div className="mt-3">
              <label className="font-mono-tech text-[9px] tracking-[0.12em] text-[#868B90]">
                选择发出街区 · DISTRICT
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {ECHO_DISTRICTS.map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setEchoDistrict(d.name)}
                    className={`border px-1.5 py-1.5 text-[10px] transition-colors ${
                      echoDistrict === d.name
                        ? 'border-[#E05A2B] bg-[#E05A2B]/15 font-medium text-[#ECEAE4]'
                        : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Mood Selector */}
            <div className="mt-3">
              <label className="font-mono-tech text-[9px] tracking-[0.12em] text-[#868B90]">
                此刻心境 · MOOD
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ECHO_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setEchoMood(m)}
                    className={`border px-2.5 py-1 font-mono-tech text-[10px] transition-colors ${
                      echoMood === m
                        ? 'border-[#D8D6D0] bg-[#D8D6D0] font-semibold text-[#111315]'
                        : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Message Input */}
            <div className="mt-3">
              <div className="flex items-center justify-between font-mono-tech text-[9px] text-[#868B90]">
                <label htmlFor="echo-message-input">写给今晚的一句话</label>
                <span>{echoText.length}/64</span>
              </div>
              <textarea
                id="echo-message-input"
                data-testid="echo-message-input"
                rows={3}
                maxLength={64}
                value={echoText}
                onChange={(e) => setEchoText(e.target.value)}
                placeholder="例如：刚加完班走到楼下，发现厨房窗台还留着一盏小灯。"
                className="mt-1.5 w-full resize-none border border-[#343A40] bg-[#111315] p-2.5 font-serif-prose text-[12.5px] leading-relaxed text-[#ECEAE4] placeholder:text-[#5C6268] focus:border-[#E05A2B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              data-testid="submit-echo-btn"
              disabled={!echoText.trim()}
              className="cut-corner-sm mt-3 flex h-10 w-full items-center justify-center gap-2 bg-[#E05A2B] font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[#111315] disabled:opacity-40"
            >
              <Send size={12} strokeWidth={1.5} />
              <span>盖朱红邮戳并投入邮筒</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
