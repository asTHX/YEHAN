import React, { useEffect, useState } from 'react';
import { X, Sunrise, LockOpen, Mail } from 'lucide-react';
import { PencilAnnotation2006, VERBATIM_FINALE_LETTER } from '../data/lore';
import { radioEngine } from '../audio/radioEngine';

interface EndingLetterModalProps {
  open: boolean;
  onClose: () => void;
  onTriggerDawn: () => void;
}

/**
 * Highlights anchor token (0407 / 94.0 / 4073) with a hand-drawn red/blue pencil circle/underline
 * as the 2006 overlay slider increases.
 */
function renderParagraphWithAnchor(
  text: string,
  annotation: PencilAnnotation2006 | undefined,
  overlayAlpha: number
): React.ReactNode {
  if (!annotation?.anchorToken) return text;
  const idx = text.indexOf(annotation.anchorToken);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const token = text.slice(idx, idx + annotation.anchorToken.length);
  const after = text.slice(idx + annotation.anchorToken.length);

  const isRed = annotation.color === 'red';
  const strokeColor = isRed ? `rgba(181, 46, 28, ${overlayAlpha})` : `rgba(35, 84, 140, ${overlayAlpha})`;
  const bgTint = isRed
    ? `rgba(181, 46, 28, ${overlayAlpha * 0.12})`
    : `rgba(35, 84, 140, ${overlayAlpha * 0.12})`;

  return (
    <>
      {before}
      <span
        className="inline-block rounded-sm px-1.5 indent-0 font-semibold transition-all duration-200"
        style={{
          border: `1.5px solid ${strokeColor}`,
          backgroundColor: bgTint,
        }}
      >
        {token}
      </span>
      {after}
    </>
  );
}

export const EndingLetterModal: React.FC<EndingLetterModalProps> = ({
  open,
  onClose,
  onTriggerDawn,
}) => {
  const [stage, setStage] = useState<'sealed' | 'unsealing' | 'opened'>('sealed');
  // 0 = pure 1999 letter, 100 = full 2006 Zheng Shouye red/blue pencil layer
  const [pencilLayerPct, setPencilLayerPct] = useState<number>(68);

  useEffect(() => {
    if (!open) {
      setStage('sealed');
    }
  }, [open]);

  if (!open) return null;

  const overlayAlpha = Math.max(0, Math.min(1, pencilLayerPct / 100));

  const handleOpenEnvelope = () => {
    radioEngine.playPaperTear();
    setStage('unsealing');
    window.setTimeout(() => {
      setStage('opened');
    }, 340);
  };

  const dateAnnotation = VERBATIM_FINALE_LETTER.annotations2006.find(
    (a) => a.paragraphIndex === -1
  );
  const bottomAnnotation = VERBATIM_FINALE_LETTER.annotations2006.find(
    (a) => a.paragraphIndex === 5
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060708]/92 p-3 sm:absolute"
      role="dialog"
      aria-modal="true"
      aria-label="94 号预制板墙后密封档案袋与 1999 年退信"
      data-testid="ending-letter-modal"
    >
      {stage !== 'opened' ? (
        /* STAGE 1: Sealed Kraft Paper Archive Envelope */
        <div
          className={`paper-kraft relative w-full max-w-[366px] border-2 border-[#7E6D58] p-5 text-[#1F1A15] shadow-[0_24px_60px_rgba(0,0,0,0.92)] transition-all duration-300 ${
            stage === 'unsealing' ? 'scale-[1.03] opacity-0' : 'scale-100 opacity-100'
          }`}
          data-testid="sealed-kraft-envelope"
        >
          {/* Envelope top flap triangle SVG */}
          <svg
            viewBox="0 0 360 66"
            className="pointer-events-none absolute inset-x-0 top-0 h-[66px] w-full"
            aria-hidden="true"
          >
            <polygon
              points="0,0 360,0 180,58"
              fill="rgba(78,64,48,0.14)"
              stroke="#7A6954"
              strokeWidth="1.2"
            />
            {/* Red cotton string figure-8 between two washers */}
            <circle cx="180" cy="40" r="8" fill="#B59F82" stroke="#5E4F3D" strokeWidth="1.2" />
            <circle cx="180" cy="40" r="2.5" fill="#5E4F3D" />
            <line x1="180" y1="40" x2="180" y2="64" stroke="#A62D18" strokeWidth="2" />
          </svg>

          <div className="relative z-10 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭档案袋"
              className="flex h-10 w-10 items-center justify-center border border-[#7A6954] bg-[#E2D6C0]/70 text-[#231D17]"
            >
              <X size={15} strokeWidth={1.5} />
            </button>
          </div>

          <div className="relative z-10 mt-8 text-center">
            <div className="inline-block border border-[#9E2A14] px-2.5 py-0.5 font-mono-tech text-[9.5px] font-semibold tracking-[0.16em] text-[#9E2A14]">
              {VERBATIM_FINALE_LETTER.envelopeStamp}
            </div>
            <h2 className="mt-3 font-display-ind text-[19px] font-semibold tracking-wide text-[#1D1813]">
              1999 · 未寄出牛皮纸档案袋
            </h2>
            <p className="mt-1.5 font-mono-tech text-[11px] font-semibold tracking-[0.16em] text-[#4C4034]">
              {VERBATIM_FINALE_LETTER.envelopeSerial}
            </p>
            <p className="mt-3 border-t border-b border-[#7A6954]/50 py-2.5 font-serif-prose text-[12px] leading-[1.7] text-[#352D24]">
              五组数字线索已全部核对无误。袋口缠着半截褪色红棉线，背面用蓝黑钢笔写着“郑守业收 · 煤建院”。
            </p>

            {/* Circular vermilion seal */}
            <div className="my-4 flex justify-center">
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#A62D18] bg-[#A62D18]/12 font-mono-tech text-[#A62D18]">
                <span className="text-[7px] tracking-[0.14em]">SEALED</span>
                <span className="text-[11px] font-bold">0094</span>
                <span className="text-[6.5px]">1999·2006</span>
              </div>
            </div>

            <button
              type="button"
              data-testid="open-kraft-envelope-btn"
              onClick={handleOpenEnvelope}
              className="flex h-12 w-full items-center justify-center gap-2 bg-[#A62D18] font-mono-tech text-[11.5px] font-semibold tracking-[0.12em] text-[#F7F1E5] shadow-[0_6px_18px_rgba(166,45,24,0.35)] active:bg-[#8E2412]"
            >
              <LockOpen size={14} strokeWidth={1.6} />
              <span>解开红棉线 · 拆封读信</span>
            </button>
          </div>
        </div>
      ) : (
        /* STAGE 2: Aged Yellowed Lined Stationery (1999 Original + Interactive 2006 Red/Blue Pencil Overlay) */
        <div className="paper-yellowed relative flex max-h-[92%] w-full max-w-[382px] flex-col overflow-hidden border-2 border-[#A89C82] text-[#211E19] shadow-[0_24px_64px_rgba(0,0,0,0.92)]">
          {/* Letter Header */}
          <div className="shrink-0 border-b border-[#211E19]/20 bg-[#EAE1CD]/85 px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono-tech text-[9px] font-semibold tracking-[0.14em] text-[#A62D18]">
                  DECRYPTED ARCHIVE // 0407 · 1119 · 0420 · 4073 · 0094
                </div>
                <h2 className="mt-1 font-display-ind text-[15px] font-semibold leading-snug text-[#1C1915]">
                  {VERBATIM_FINALE_LETTER.layer1Title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭终章信件"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#211E19]/25 bg-white/55 text-[#211E19]"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Verbatim 1999 Letter Body + Slanted 2006 Red/Blue Pencil Overlay */}
          <div
            className="panel-scroll flex-1 overflow-y-auto px-4 py-4 select-text"
            style={{
              backgroundImage:
                'repeating-linear-gradient(180deg, transparent 0px, transparent 27px, rgba(46,74,108,0.12) 27px, rgba(46,74,108,0.12) 28px)',
            }}
          >
            {/* Opening date-margin blue pencil note (2006) */}
            {dateAnnotation && overlayAlpha > 0.02 && (
              <div
                className="pencil-blue mb-3 border-l-2 border-[#23548C]/60 bg-[#23548C]/8 px-2.5 py-1.5 font-serif-prose text-[11.5px] leading-[1.6] transition-opacity duration-200"
                style={{ opacity: overlayAlpha }}
              >
                <div className="font-mono-tech text-[8.5px] opacity-80">
                  [{dateAnnotation.anchorLabel}]
                </div>
                <p className="mt-0.5">{dateAnnotation.text}</p>
              </div>
            )}

            <p className="font-serif-prose text-[14px] font-semibold text-[#1A2B42]">
              {VERBATIM_FINALE_LETTER.salutation}
            </p>

            <div className="mt-2.5 space-y-3">
              {VERBATIM_FINALE_LETTER.paragraphs.map((para, idx) => {
                const ann = VERBATIM_FINALE_LETTER.annotations2006.find(
                  (a) => a.paragraphIndex === idx
                );
                return (
                  <div key={idx}>
                    <p className="font-serif-prose text-[13px] leading-[1.92] text-[#22252A] indent-[2em]">
                      {renderParagraphWithAnchor(para, ann, overlayAlpha)}
                    </p>

                    {ann && overlayAlpha > 0.02 && (
                      <div
                        className={`mt-1.5 ml-3 border-l-2 px-2.5 py-1.5 font-serif-prose text-[11.5px] leading-[1.6] transition-opacity duration-200 ${
                          ann.color === 'red'
                            ? 'pencil-red border-[#B52E1C]/65 bg-[#B52E1C]/7'
                            : 'pencil-blue border-[#23548C]/65 bg-[#23548C]/7'
                        }`}
                        style={{ opacity: overlayAlpha }}
                      >
                        <div className="font-mono-tech text-[8.5px] opacity-80">
                          [{ann.anchorLabel}]
                        </div>
                        <p className="mt-0.5">{ann.text}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 1999 Signature */}
            <div className="mt-4 text-right font-serif-prose text-[#1A2B42]">
              <div className="text-[14.5px] font-semibold tracking-[0.14em]">
                {VERBATIM_FINALE_LETTER.signatureName}
              </div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-[#4C5560]">
                {VERBATIM_FINALE_LETTER.signatureDate}
              </div>
            </div>

            {/* 2006 Bottom Blank Margin Red Pencil Note */}
            {bottomAnnotation && overlayAlpha > 0.02 && (
              <div
                className="pencil-red mt-4 border-t border-dashed border-[#B52E1C]/50 bg-[#B52E1C]/8 px-3 py-2.5 font-serif-prose text-[12px] leading-[1.72] transition-opacity duration-200"
                style={{ opacity: overlayAlpha }}
              >
                <div className="font-mono-tech text-[8.5px] font-semibold opacity-85">
                  {VERBATIM_FINALE_LETTER.layer2Title} · [{bottomAnnotation.anchorLabel}]
                </div>
                <p className="mt-1">{bottomAnnotation.text}</p>
                <div className="mt-1.5 text-right font-mono-tech text-[10px] font-semibold">
                  —— 郑守业 · 2006.11.19
                </div>
              </div>
            )}
          </div>

          {/* Interactive Bottom Comparison Slider: 1999 Original <-> 2006 Red/Blue Pencil Overlay */}
          <div className="shrink-0 border-t border-[#211E19]/20 bg-[#E6DCC6] px-4 py-2.5">
            <div className="flex items-center justify-between font-mono-tech text-[9.5px] text-[#3F3A32]">
              <span className="font-semibold">2006 红蓝铅笔补记叠印</span>
              <span className="font-semibold text-[#A62D18]">{pencilLayerPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={pencilLayerPct}
              data-testid="letter-pencil-slider"
              aria-label="调节 2006 年红蓝铅笔补记显影比例"
              onChange={(e) => setPencilLayerPct(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-[#A62D18]"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPencilLayerPct((v) => (v > 50 ? 0 : 100))}
                className="flex h-10 items-center gap-1.5 border border-[#8E826B] bg-[#F5EFE1] px-2.5 font-mono-tech text-[10px] font-medium text-[#24201A]"
              >
                <Mail size={12} strokeWidth={1.4} />
                <span>{pencilLayerPct > 50 ? '仅看 1999 原信' : '全显 2006 批注'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTriggerDawn();
                  onClose();
                }}
                className="flex h-10 items-center gap-1.5 bg-[#A62D18] px-3 font-mono-tech text-[10px] font-semibold text-[#F7F1E5]"
              >
                <Sunrise size={12} strokeWidth={1.5} />
                <span>切至 04:40 破晓前</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
