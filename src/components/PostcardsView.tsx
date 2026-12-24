import React, { useEffect, useState } from 'react';
import { RotateCw, Radio, Send, X, Check, Stamp, PenLine } from 'lucide-react';
import { ECHO_DISTRICTS, UserEchoPostcard } from '../data/postcards';
import { ClueId } from '../data/clues';
import {
  CLUE_CODE_TO_ID,
  NodeId,
  QSL_CARDS_LORE,
  QslCardLore,
  QslPaperStyle,
  TimeLayer,
  WEATHER_SEEDS,
  WEATHER_SEED_ORDER,
  WeatherSeed,
} from '../data/lore';

interface PostcardsViewProps {
  stampedIds: string[];
  discoveredClues: ClueId[];
  userEchoes: UserEchoPostcard[];
  timeLayer: TimeLayer;
  weatherSeed: WeatherSeed;
  focusedPostcardId?: string | null;
  onClearFocusedPostcard?: () => void;
  onToggleStamp: (id: string) => void;
  onFlipCard: () => void;
  onTuneToFrequency: (freq: number) => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
  onSubmitEcho: (echo: Omit<UserEchoPostcard, 'id' | 'createdAt'>) => void;
}

const PAPER_CLASS: Record<QslPaperStyle, string> = {
  yellowed: 'paper-yellowed',
  kraft: 'paper-kraft',
  blueprint: 'paper-blueprint',
};

const PAPER_PALETTE: Record<
  QslPaperStyle,
  {
    ink: string;
    muted: string;
    border: string;
    line: string;
    accent: string;
    badgeBg: string;
    badgeText: string;
    btnBg: string;
  }
> = {
  yellowed: {
    ink: '#211F1B',
    muted: '#615B50',
    border: '#B8AD95',
    line: 'rgba(33,31,27,0.16)',
    accent: '#B5381A',
    badgeBg: 'rgba(33,31,27,0.08)',
    badgeText: '#3A362E',
    btnBg: 'rgba(255,252,244,0.72)',
  },
  kraft: {
    ink: '#1E1A16',
    muted: '#4F453B',
    border: '#8E7D68',
    line: 'rgba(30,26,22,0.2)',
    accent: '#9E2A14',
    badgeBg: 'rgba(30,26,22,0.1)',
    badgeText: '#2A231C',
    btnBg: 'rgba(232,221,203,0.68)',
  },
  blueprint: {
    ink: '#E7F2FA',
    muted: '#9EC2DC',
    border: '#3C6D91',
    line: 'rgba(214,236,252,0.22)',
    accent: '#F07549',
    badgeBg: 'rgba(9,25,40,0.45)',
    badgeText: '#D9ECF9',
    btnBg: 'rgba(13,34,54,0.72)',
  },
};

/**
 * Pure procedural SVG QSL front diagram tailored to each landmark node & paper stock.
 */
const QslFrontMotif: React.FC<{ nodeId: NodeId; paperStyle: QslPaperStyle; freq: number }> = ({
  nodeId,
  paperStyle,
  freq,
}) => {
  const pal = PAPER_PALETTE[paperStyle];
  const stroke = pal.ink;
  const accent = pal.accent;

  return (
    <svg
      viewBox="0 0 220 92"
      className="h-[88px] w-full select-none"
      aria-hidden="true"
    >
      {/* Technical frame corner ticks */}
      <path d="M 4 14 V 4 H 14" fill="none" stroke={stroke} strokeOpacity="0.45" strokeWidth="1" />
      <path d="M 206 4 H 216 V 14" fill="none" stroke={stroke} strokeOpacity="0.45" strokeWidth="1" />
      <path d="M 4 78 V 88 H 14" fill="none" stroke={stroke} strokeOpacity="0.45" strokeWidth="1" />
      <path d="M 206 88 H 216 V 78" fill="none" stroke={stroke} strokeOpacity="0.45" strokeWidth="1" />

      {nodeId === 'NODE-06' && (
        <g stroke={stroke} fill="none" strokeWidth="1.1">
          {/* Marshaling yard converging rails & signal */}
          <line x1="18" y1="80" x2="96" y2="18" strokeOpacity="0.7" />
          <line x1="48" y1="80" x2="108" y2="18" strokeOpacity="0.7" />
          <line x1="88" y1="80" x2="122" y2="18" strokeOpacity="0.45" />
          <line x1="138" y1="80" x2="136" y2="18" strokeOpacity="0.4" />
          {[28, 40, 54, 70].map((y) => (
            <line key={y} x1="22" y1={y} x2="142" y2={y} strokeOpacity="0.22" strokeDasharray="3 3" />
          ))}
          <line x1="172" y1="16" x2="172" y2="80" strokeWidth="1.5" />
          <rect x="165" y="20" width="14" height="24" fill={pal.badgeBg} />
          <circle cx="172" cy="27" r="3.4" fill={accent} stroke="none" />
          <circle cx="172" cy="37" r="3" strokeOpacity="0.6" />
        </g>
      )}

      {nodeId === 'NODE-04' && (
        <g stroke={stroke} fill="none" strokeWidth="1">
          {/* Prefab facade windows + cast iron radiator ribs */}
          <rect x="18" y="10" width="118" height="58" strokeOpacity="0.7" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={28 + c * 26}
                y={17 + r * 23}
                width="16"
                height="15"
                fill={c === 2 && r === 1 ? accent : 'none'}
                fillOpacity={c === 2 && r === 1 ? 0.28 : 0}
                strokeOpacity="0.6"
              />
            ))
          )}
          {/* Pipe riser */}
          <line x1="156" y1="10" x2="156" y2="68" strokeWidth="1.5" />
          {[16, 25, 34, 43, 52, 61].map((y) => (
            <rect key={y} x="164" y={y} width="32" height="4.5" strokeOpacity="0.55" />
          ))}
        </g>
      )}

      {nodeId === 'NODE-02' && (
        <g stroke={stroke} fill="none" strokeWidth="1.1">
          {/* Anemometer / boiler pressure curve */}
          <line x1="16" y1="74" x2="204" y2="74" strokeOpacity="0.4" />
          <line x1="16" y1="32" x2="204" y2="32" stroke={accent} strokeDasharray="4 3" />
          <polyline
            points="18,62 46,56 76,48 106,36 132,26 158,34 198,42"
            strokeWidth="1.4"
          />
          <circle cx="132" cy="26" r="6" stroke={accent} strokeWidth="1.3" />
          <circle cx="132" cy="26" r="2.2" fill={accent} stroke="none" />
          <text
            x="144"
            y="24"
            fill={accent}
            stroke="none"
            fontSize="7.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            0.420 MPa
          </text>
        </g>
      )}

      {nodeId === 'NODE-03' && (
        <g stroke={stroke} fill="none" strokeWidth="1">
          {/* Footbridge steel truss */}
          <line x1="16" y1="54" x2="204" y2="54" strokeWidth="1.5" />
          <line x1="24" y1="30" x2="196" y2="30" strokeWidth="1.2" />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = 24 + i * 28;
            return (
              <g key={i}>
                <line x1={x} y1="30" x2={x} y2="54" strokeOpacity="0.65" />
                <line x1={x} y1="54" x2={x + 28} y2="30" strokeOpacity="0.45" />
              </g>
            );
          })}
          <line x1="42" y1="54" x2="42" y2="82" strokeWidth="1.5" />
          <line x1="178" y1="54" x2="178" y2="82" strokeWidth="1.5" />
          <circle cx="110" cy="22" r="3" fill={accent} stroke="none" />
        </g>
      )}

      {nodeId === 'NODE-05' && (
        <g stroke={stroke} fill="none" strokeWidth="1">
          {/* Printing press paper stack + rack 4073 */}
          <rect x="20" y="18" width="96" height="60" strokeOpacity="0.7" />
          {[28, 38, 48, 58, 68].map((y) => (
            <line key={y} x1="20" y1={y} x2="116" y2={y} strokeOpacity="0.35" />
          ))}
          <rect x="132" y="18" width="68" height="60" strokeOpacity="0.7" />
          <line x1="132" y1="56" x2="200" y2="56" strokeOpacity="0.7" />
          <rect x="142" y="61" width="48" height="12" stroke={accent} strokeWidth="1.2" />
          <text
            x="166"
            y="70"
            textAnchor="middle"
            fill={accent}
            stroke="none"
            fontSize="7.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            4073
          </text>
        </g>
      )}

      {nodeId === 'NODE-01' && (
        <g stroke={stroke} fill="none" strokeWidth="1.1">
          {/* Rooftop dipole + pulse train */}
          <line x1="56" y1="16" x2="56" y2="80" strokeWidth="1.5" />
          <line x1="34" y1="26" x2="78" y2="26" />
          <line x1="42" y1="36" x2="70" y2="36" />
          <circle cx="56" cy="14" r="3.5" fill={accent} stroke="none" />
          <polyline
            points="92,50 108,50 114,26 120,72 126,50 144,50 150,34 156,64 162,50 202,50"
            stroke={accent}
            strokeWidth="1.3"
          />
        </g>
      )}

      {/* Frequency readout bottom-left */}
      <text
        x="12"
        y="84"
        fill={pal.muted}
        fontSize="7"
        fontFamily="IBM Plex Mono, monospace"
      >
        FREQ {freq.toFixed(1)} MHz // {nodeId}
      </text>
    </svg>
  );
};

const CircularPostmark: React.FC<{ date: string; code: string; color: string }> = ({
  date,
  code,
  color,
}) => (
  <svg width="56" height="56" viewBox="0 0 64 64" className="shrink-0 select-none" aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="none" stroke={color} strokeWidth="1.4" strokeOpacity="0.72" />
    <circle
      cx="32"
      cy="32"
      r="22"
      fill="none"
      stroke={color}
      strokeWidth="0.8"
      strokeDasharray="2.5 2"
      strokeOpacity="0.65"
    />
    <line x1="8" y1="26" x2="56" y2="26" stroke={color} strokeWidth="0.8" strokeOpacity="0.65" />
    <line x1="8" y1="38" x2="56" y2="38" stroke={color} strokeWidth="0.8" strokeOpacity="0.65" />
    <text
      x="32"
      y="20"
      textAnchor="middle"
      fill={color}
      fontSize="6"
      fontFamily="IBM Plex Mono, monospace"
      fontWeight="600"
    >
      {code}
    </text>
    <text
      x="32"
      y="34.5"
      textAnchor="middle"
      fill={color}
      fontSize="6.4"
      fontFamily="IBM Plex Mono, monospace"
      fontWeight="700"
    >
      {date}
    </text>
    <text
      x="32"
      y="48"
      textAnchor="middle"
      fill={color}
      fontSize="5.2"
      fontFamily="IBM Plex Mono, monospace"
    >
      PANEL 94
    </text>
  </svg>
);

const CollectedStampSeal: React.FC<{ code: string }> = ({ code }) => (
  <svg
    width="62"
    height="62"
    viewBox="0 0 68 68"
    className="animate-stamp-drop pointer-events-none"
    aria-hidden="true"
  >
    <circle cx="34" cy="34" r="29" fill="none" stroke="#C73E1D" strokeWidth="2" strokeOpacity="0.86" />
    <circle
      cx="34"
      cy="34"
      r="23"
      fill="none"
      stroke="#C73E1D"
      strokeWidth="1"
      strokeDasharray="3 2"
      strokeOpacity="0.8"
    />
    <text
      x="34"
      y="28"
      textAnchor="middle"
      fill="#C73E1D"
      fontSize="6.5"
      fontWeight="700"
      fontFamily="IBM Plex Mono, monospace"
    >
      已收存
    </text>
    <text
      x="34"
      y="40"
      textAnchor="middle"
      fill="#C73E1D"
      fontSize="8"
      fontWeight="700"
      fontFamily="IBM Plex Mono, monospace"
    >
      {code}
    </text>
  </svg>
);

interface QslCardItemProps {
  card: QslCardLore;
  isFlipped: boolean;
  flipCount: number;
  isStamped: boolean;
  clueFound: boolean;
  timeLayer: TimeLayer;
  onFlip: () => void;
  onToggleStamp: () => void;
  onTune: () => void;
  onRegisterClue: () => void;
}

const QslCardItem: React.FC<QslCardItemProps> = ({
  card,
  isFlipped,
  flipCount,
  isStamped,
  clueFound,
  timeLayer,
  onFlip,
  onToggleStamp,
  onTune,
  onRegisterClue,
}) => {
  const pal = PAPER_PALETTE[card.paperStyle];
  const paperClass = PAPER_CLASS[card.paperStyle];
  const isBlueprint = card.paperStyle === 'blueprint';

  return (
    <div
      className="perspective-1000 w-full"
      id={`card-${card.id}`}
      data-testid={`postcard-${card.id}`}
    >
      <div
        className={`preserve-3d relative h-[346px] w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped
            ? 'rotate-y-180 shadow-[0_14px_28px_rgba(0,0,0,0.62)]'
            : 'shadow-[0_6px_16px_rgba(0,0,0,0.42)]'
        }`}
      >
        {/* Front Face: Physical QSL Confirmation Card */}
        <div
          className={`backface-hidden ${paperClass} absolute inset-0 flex flex-col justify-between overflow-hidden border p-3.5`}
          style={{ borderColor: pal.border, color: pal.ink }}
        >
          {flipCount > 0 && !isFlipped && (
            <div
              key={`front-sheen-${flipCount}`}
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-[44%] bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
          )}

          {/* Header Strip */}
          <div
            className="flex items-start justify-between gap-2 border-b pb-2"
            style={{ borderColor: pal.line }}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[9.5px]">
                <span
                  className="px-1.5 py-0.5 font-semibold tracking-[0.1em]"
                  style={{ backgroundColor: pal.badgeBg, color: pal.badgeText }}
                >
                  {card.code}
                </span>
                <span style={{ color: pal.muted }}>{card.paperStyleLabel}</span>
              </div>
              <h2 className="mt-1 truncate font-display-ind text-[15px] font-semibold tracking-wide">
                {card.location}
              </h2>
            </div>

            <CircularPostmark
              date={card.postmarkDate}
              code={card.code}
              color={isStamped ? '#C73E1D' : pal.muted}
            />
          </div>

          {/* Procedural Technical Motif */}
          <div
            className="my-2 border p-1.5"
            style={{ borderColor: pal.line, backgroundColor: pal.badgeBg }}
          >
            <QslFrontMotif
              nodeId={card.nodeId}
              paperStyle={card.paperStyle}
              freq={card.frequencyRef}
            />
          </div>

          {/* SINPO & Front Footer */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div
                className="font-mono-tech text-[10.5px] font-semibold tracking-[0.08em]"
                style={{ color: pal.accent }}
              >
                {card.sinpo}
              </div>
              <div className="mt-0.5 font-mono-tech text-[9px]" style={{ color: pal.muted }}>
                {card.frequencyRef.toFixed(1)} MHz · {card.postmarkDate}
              </div>
            </div>

            <button
              type="button"
              onClick={onFlip}
              aria-label={`翻转查看 ${card.location} QSL 卡背面`}
              className="flex h-11 items-center gap-1.5 border px-3 font-mono-tech text-[10px] font-semibold tracking-[0.1em] transition-opacity active:opacity-80"
              style={{
                borderColor: pal.border,
                backgroundColor: pal.btnBg,
                color: pal.ink,
              }}
            >
              <RotateCw size={12} strokeWidth={1.5} />
              <span>翻面读信</span>
            </button>
          </div>
        </div>

        {/* Back Face: Verbatim Body + Pencil Note + Clue Stamp + Archive 2006 Layer */}
        <div
          className={`backface-hidden rotate-y-180 ${paperClass} absolute inset-0 flex flex-col justify-between overflow-hidden border p-3.5`}
          style={{ borderColor: pal.border, color: pal.ink }}
        >
          {flipCount > 0 && isFlipped && (
            <div
              key={`back-sheen-${flipCount}`}
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-[44%] bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
          )}

          {/* Back Top Header */}
          <div
            className="flex items-center justify-between gap-2 border-b pb-1.5"
            style={{ borderColor: pal.line }}
          >
            <div className="min-w-0 font-mono-tech text-[9.5px]">
              <span className="font-semibold">{card.code}</span>
              <span className="mx-1.5 opacity-45">|</span>
              <span style={{ color: pal.muted }}>{card.sinpo}</span>
            </div>
            <button
              type="button"
              onClick={onFlip}
              aria-label={`翻回 ${card.location} 正面`}
              className="flex h-9 shrink-0 items-center gap-1 border px-2.5 font-mono-tech text-[9.5px]"
              style={{ borderColor: pal.border, backgroundColor: pal.btnBg, color: pal.ink }}
            >
              <RotateCw size={11} strokeWidth={1.35} />
              <span>正面</span>
            </button>
          </div>

          {/* Correspondence Body */}
          <div className="panel-scroll relative my-2 min-h-0 flex-1 overflow-y-auto pr-1 select-text">
            <p className="font-serif-prose text-[12.5px] leading-[1.72]">{card.body}</p>

            {/* Handwritten pencil note */}
            <p
              className={`mt-2 border-l-2 pl-2 font-serif-prose text-[11px] leading-[1.55] italic ${
                isBlueprint ? 'pencil-red-dark' : 'pencil-red'
              }`}
              style={{ borderColor: pal.accent }}
            >
              {card.backPencilNote}
            </p>

            {/* Dual-layer ARCHIVE 2006 red/blue annotation */}
            {timeLayer === 'ARCHIVE' && (
              <p
                className={`mt-1.5 rounded-none border border-dashed px-2 py-1 font-serif-prose text-[10.5px] leading-[1.55] ${
                  isBlueprint ? 'pencil-blue-dark border-[#7AB4DC]/50' : 'pencil-blue border-[#23548C]/40'
                }`}
              >
                {card.archiveNote2006}
              </p>
            )}

            {/* Clue registration stamp action */}
            {card.clueCode && (
              <div className="mt-2.5">
                <button
                  type="button"
                  data-testid={`secret-mark-${card.id}`}
                  onClick={onRegisterClue}
                  className="flex h-9 w-full items-center justify-between border px-2.5 font-mono-tech text-[10px] font-semibold transition-colors"
                  style={{
                    borderColor: clueFound ? '#C73E1D' : pal.border,
                    backgroundColor: clueFound ? 'rgba(199,62,29,0.14)' : pal.btnBg,
                    color: clueFound ? (isBlueprint ? '#FF8F6B' : '#A62D12') : pal.ink,
                  }}
                >
                  <span className="flex items-center gap-1.5">
                    <Stamp size={12} strokeWidth={1.5} />
                    <span>
                      {clueFound
                        ? `已登记线索 · ${card.clueCode}`
                        : card.clueStampLabel ?? `登记线索 ${card.clueCode}`}
                    </span>
                  </span>
                  {clueFound ? <Check size={12} strokeWidth={2} /> : <span>点击盖章</span>}
                </button>
              </div>
            )}

            {isStamped && (
              <div className="pointer-events-none absolute right-0 bottom-0 opacity-85">
                <CollectedStampSeal code={card.code} />
              </div>
            )}
          </div>

          {/* Back Footer Actions */}
          <div
            className="flex items-center justify-between gap-2 border-t pt-2"
            style={{ borderColor: pal.line }}
          >
            <button
              type="button"
              onClick={onTune}
              className="flex h-10 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] font-medium"
              style={{ borderColor: pal.border, backgroundColor: pal.btnBg, color: pal.ink }}
            >
              <Radio size={11} strokeWidth={1.5} />
              <span>调至 {card.frequencyRef.toFixed(1)} MHz</span>
            </button>

            <button
              type="button"
              onClick={onToggleStamp}
              aria-pressed={isStamped}
              className="flex h-10 items-center gap-1.5 border px-3 font-mono-tech text-[10px] font-semibold"
              style={{
                borderColor: isStamped ? '#C73E1D' : pal.ink,
                backgroundColor: isStamped ? 'rgba(199,62,29,0.15)' : pal.ink,
                color: isStamped
                  ? isBlueprint
                    ? '#FF8F6B'
                    : '#A62D12'
                  : isBlueprint
                    ? '#0F2A42'
                    : '#F2EAD9',
              }}
            >
              <span>{isStamped ? '已收存盖戳' : '收藏盖戳'}</span>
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
  timeLayer,
  weatherSeed,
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
  const [echoDistrict, setEchoDistrict] = useState(ECHO_DISTRICTS[0].name);
  const [selectedWeather, setSelectedWeather] = useState<WeatherSeed>(weatherSeed);
  const [echoText, setEchoText] = useState('');
  const [droppingNotice, setDroppingNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedWeather(weatherSeed);
  }, [weatherSeed]);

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
    const weatherMeta = WEATHER_SEEDS[selectedWeather];
    onSubmitEcho({
      district: echoDistrict,
      mood: weatherMeta.nameZh,
      message: trimmed,
      frequencyRef: distMeta.freq,
    });
    setEchoText('');
    setComposerOpen(false);
    setDroppingNotice(
      `已生成个人 QSL 夜班卡（${weatherMeta.nameZh}）· 将在第三幕 04:40 破晓前随机广播`
    );
    window.setTimeout(() => setDroppingNotice(null), 4600);
  };

  return (
    <div className="panel-scroll relative flex-1 overflow-y-auto px-3.5 pt-3 pb-4">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#2C3136] pb-2.5">
        <div className="min-w-0">
          <h1 className="font-display-ind text-[16px] font-semibold tracking-wider text-[#D8D6D0]">
            QSL 收听确认卡
          </h1>
          <p className="mt-0.5 font-mono-tech text-[9.5px] text-[#868B90]">
            泛黄旧卡 · 灰牛皮纸 · 蓝晒工程纸 · 翻面查验线索
          </p>
        </div>

        <button
          type="button"
          data-testid="open-echo-composer-btn"
          onClick={() => setComposerOpen(true)}
          className="cut-corner-sm flex h-11 shrink-0 items-center gap-1.5 border border-[#E05A2B] bg-[#E05A2B]/15 px-3 font-mono-tech text-[10px] font-semibold text-[#E05A2B] active:bg-[#E05A2B] active:text-[#111315]"
        >
          <PenLine size={12} strokeWidth={1.5} />
          <span>写一条夜班记录</span>
        </button>
      </div>

      {/* Collection status bar */}
      <div className="mb-3 flex items-center justify-between font-mono-tech text-[9.5px] text-[#868B90]">
        <span>
          已收存 {String(stampedIds.length).padStart(2, '0')} / {String(QSL_CARDS_LORE.length).padStart(2, '0')} 张
        </span>
        <span className={timeLayer === 'ARCHIVE' ? 'text-[#E05A2B]' : ''}>
          {timeLayer === 'ARCHIVE' ? '旧档层已开启 · 显示 2006 铅笔补注' : '今夜实时纸面'}
        </span>
      </div>

      {droppingNotice && (
        <div
          data-testid="echo-dropped-banner"
          className="mb-3 border border-[#E05A2B] bg-[#1C1411] px-3 py-2 font-mono-tech text-[10px] leading-relaxed text-[#E05A2B]"
        >
          {droppingNotice}
        </div>
      )}

      {/* User-authored Personal Night-Shift QSL Cards */}
      {userEchoes.length > 0 && (
        <div className="mb-4 space-y-2.5">
          <div className="font-mono-tech text-[9.5px] tracking-[0.12em] text-[#E05A2B]">
            个人夜班 QSL 卡 · MY NIGHT LOGS ({userEchoes.length})
          </div>
          {userEchoes.map((echo, idx) => (
            <div
              key={echo.id}
              data-testid="user-echo-card"
              className="paper-yellowed relative border border-[#B8AD95] p-3 text-[#211F1B] shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
            >
              <div className="flex items-center justify-between border-b border-[#211F1B]/15 pb-1.5 font-mono-tech text-[9px]">
                <div className="flex items-center gap-1.5">
                  <span className="bg-[#B5381A] px-1.5 py-0.5 font-semibold text-[#F4EFE3]">
                    QSL-U{String(userEchoes.length - idx).padStart(2, '0')}
                  </span>
                  <span className="border border-[#211F1B]/30 px-1.5 py-0.5 text-[#3A362E]">
                    {echo.mood}
                  </span>
                  <span className="text-[#5A5448]">{echo.district}</span>
                </div>
                <span className="text-[#615B50]">{echo.createdAt}</span>
              </div>
              <p className="mt-2 font-serif-prose text-[12.5px] leading-[1.7] text-[#1E1C18]">
                「{echo.message}」
              </p>
              <div className="mt-2 flex items-center justify-between font-mono-tech text-[9px] text-[#615B50]">
                <span>已纳入 04:40 破晓前广播循环</span>
                <button
                  type="button"
                  onClick={() => onTuneToFrequency(echo.frequencyRef)}
                  className="font-semibold text-[#B5381A] underline underline-offset-2"
                >
                  调至 {echo.frequencyRef.toFixed(1)} MHz
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6 Official Tactile Paper-Stock QSL Cards */}
      <div className="space-y-3.5">
        {QSL_CARDS_LORE.map((card) => {
          const clueId = card.clueCode ? CLUE_CODE_TO_ID[card.clueCode] : null;
          const clueFound = clueId ? discoveredClues.includes(clueId) : false;

          return (
            <QslCardItem
              key={card.id}
              card={card}
              isFlipped={Boolean(flippedMap[card.id])}
              flipCount={flipCountMap[card.id] ?? 0}
              isStamped={stampedIds.includes(card.id)}
              clueFound={clueFound}
              timeLayer={timeLayer}
              onFlip={() => toggleFlip(card.id)}
              onToggleStamp={() => onToggleStamp(card.id)}
              onTune={() => onTuneToFrequency(card.frequencyRef)}
              onRegisterClue={() => {
                if (!clueId || !card.clueCode) return;
                onDiscoverClue(clueId, `${card.code}（${card.location}）背面登记线索 ${card.clueCode}`);
              }}
            />
          );
        })}
      </div>

      {/* Personal Night-Shift QSL Composer Modal */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#060708]/85 p-3 sm:absolute sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="写一条夜班记录"
          data-testid="echo-composer-modal"
        >
          <form
            onSubmit={handleEchoSubmit}
            className="paper-yellowed w-full max-w-[366px] border border-[#B8AD95] p-4 text-[#211F1B] shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between border-b border-[#211F1B]/20 pb-2">
              <div>
                <div className="font-mono-tech text-[9px] tracking-[0.14em] text-[#B5381A]">
                  PERSONAL QSL // 夜班确认卡
                </div>
                <h2 className="mt-0.5 font-display-ind text-[16px] font-semibold">
                  写一条夜班记录
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="关闭夜班记录窗"
                className="flex h-10 w-10 items-center justify-center border border-[#211F1B]/30 bg-white/50 text-[#211F1B]"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            {/* Weather Tag */}
            <div className="mt-3">
              <label className="font-mono-tech text-[9.5px] font-semibold text-[#5A5448]">
                选择今夜气象 · WEATHER
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {WEATHER_SEED_ORDER.map((seed) => {
                  const meta = WEATHER_SEEDS[seed];
                  const active = selectedWeather === seed;
                  return (
                    <button
                      key={seed}
                      type="button"
                      onClick={() => setSelectedWeather(seed)}
                      className={`h-10 border px-2 font-mono-tech text-[10px] transition-colors ${
                        active
                          ? 'border-[#B5381A] bg-[#B5381A] font-semibold text-[#F6F1E6]'
                          : 'border-[#B8AD95] bg-white/45 text-[#3A362E]'
                      }`}
                    >
                      {meta.nameZh}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* District Selector */}
            <div className="mt-3">
              <label className="font-mono-tech text-[9.5px] font-semibold text-[#5A5448]">
                发出地标 · LOCATION
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {ECHO_DISTRICTS.map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setEchoDistrict(d.name)}
                    className={`h-9 border px-1.5 text-[10px] transition-colors ${
                      echoDistrict === d.name
                        ? 'border-[#211F1B] bg-[#211F1B] font-medium text-[#F4EFE3]'
                        : 'border-[#B8AD95] bg-white/45 text-[#4A453B]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Real Night-Shift Sentence */}
            <div className="mt-3">
              <div className="flex items-center justify-between font-mono-tech text-[9.5px] text-[#5A5448]">
                <label htmlFor="echo-message-input">留下一句真实夜班记录</label>
                <span>{echoText.length}/64</span>
              </div>
              <textarea
                id="echo-message-input"
                data-testid="echo-message-input"
                rows={3}
                maxLength={64}
                value={echoText}
                onChange={(e) => setEchoText(e.target.value)}
                placeholder="例：三点半走廊声控灯坏了，靠门缝里一点暖气味认出了自己家门。"
                className="mt-1.5 w-full resize-none border border-[#9E937C] bg-[#FAF6EC] p-2.5 font-serif-prose text-[12.5px] leading-relaxed text-[#1E1C18] placeholder:text-[#8E8677] focus:border-[#B5381A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              data-testid="submit-echo-btn"
              disabled={!echoText.trim()}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 bg-[#B5381A] font-mono-tech text-[11px] font-semibold tracking-[0.08em] text-[#F6F1E6] disabled:opacity-40"
            >
              <Send size={13} strokeWidth={1.5} />
              <span>盖戳生成个人 QSL 卡</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
