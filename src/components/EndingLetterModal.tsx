import React, { useState } from 'react';
import { X, RotateCw, Sunrise } from 'lucide-react';
import { ENDING_LETTER } from '../data/endingLetter';

interface EndingLetterModalProps {
  open: boolean;
  onClose: () => void;
  onTriggerDawn: () => void;
}

export const EndingLetterModal: React.FC<EndingLetterModalProps> = ({
  open,
  onClose,
  onTriggerDawn,
}) => {
  const [side, setSide] = useState<'front' | 'back'>('front');

  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-[#060708]/92 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="94 号预制板墙后 1999 年退信终章"
      data-testid="ending-letter-modal"
    >
      <div className="relative flex max-h-[92%] w-full flex-col overflow-hidden border border-[#E05A2B]/65 bg-[#16191C] shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
        {/* Top biscuit-tin archive header */}
        <div className="shrink-0 border-b border-[#2C3136] bg-[#111315] px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[#E05A2B]">
                PANEL 94 // DECRYPTED EPILOGUE · 0094
              </div>
              <h2 className="mt-1 font-display-ind text-[16px] font-semibold tracking-wide text-[#F2EFE9]">
                94 号墙后铁皮饼干盒 · 1999 年退信
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭终章信件"
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0]"
            >
              <X size={14} strokeWidth={1.25} />
            </button>
          </div>

          <p className="mt-2 border-l-2 border-[#3A4148] pl-2.5 font-serif-prose text-[11px] leading-[1.6] text-[#9EA3A8]">
            {ENDING_LETTER.tinDescription}
          </p>

          {/* Front / Back Letter Side Switcher */}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSide('front')}
              className={`flex h-8 items-center justify-center gap-1.5 border font-mono-tech text-[10px] transition-colors ${
                side === 'front'
                  ? 'border-[#7BA7B5] bg-[#7BA7B5]/15 font-semibold text-[#CBE0E7]'
                  : 'border-[#2C3136] bg-[#14171A] text-[#868B90]'
              }`}
            >
              <span>正面 · 蓝黑圆珠笔（建国）</span>
            </button>
            <button
              type="button"
              onClick={() => setSide('back')}
              className={`flex h-8 items-center justify-center gap-1.5 border font-mono-tech text-[10px] transition-colors ${
                side === 'back'
                  ? 'border-[#E05A2B] bg-[#E05A2B]/15 font-semibold text-[#E05A2B]'
                  : 'border-[#2C3136] bg-[#14171A] text-[#868B90]'
              }`}
            >
              <RotateCw size={10} strokeWidth={1.25} />
              <span>背面 · 红蓝铅笔批注（老郑）</span>
            </button>
          </div>
        </div>

        {/* Letter Paper Body (VERBATIM) */}
        <div className="panel-scroll flex-1 overflow-y-auto bg-[#181B1E] px-4 py-4 select-text">
          {side === 'front' ? (
            <article className="space-y-3 border border-[#2C3136] bg-[#14171A] p-3.5">
              <div className="border-b border-[#2C3136] pb-2 font-mono-tech text-[9.5px] text-[#7BA7B5]">
                【{ENDING_LETTER.frontHeader}】
              </div>
              <p className="font-serif-prose text-[13.5px] font-medium text-[#ECEAE4]">
                {ENDING_LETTER.frontSalutation}
              </p>
              {ENDING_LETTER.frontParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="font-serif-prose text-[13px] leading-[1.86] text-[#D8D6D0] indent-[2em]"
                >
                  {para}
                </p>
              ))}
              <p className="pt-2 text-right font-serif-prose text-[14px] tracking-[0.14em] text-[#ECEAE4]">
                {ENDING_LETTER.frontSignature}
              </p>
            </article>
          ) : (
            <article className="space-y-4 border border-[#343A40] bg-[#15171A] p-3.5">
              <div className="border-b border-[#2C3136] pb-2 font-mono-tech text-[9.5px] text-[#E05A2B]">
                【{ENDING_LETTER.backHeader}】
              </div>

              {/* Blue pencil annotation */}
              <div className="border-l-2 border-[#6C93A8] bg-[#12161A] px-3 py-2.5">
                <p className="font-mono-tech text-[9.5px] text-[#7BA7B5]">
                  {ENDING_LETTER.backBlueNoteDate}
                </p>
                <p className="mt-1.5 font-serif-prose text-[13px] leading-[1.82] font-medium text-[#CFE0E8]">
                  {ENDING_LETTER.backBlueNoteBody}
                </p>
              </div>

              {/* Red pencil annotation */}
              <div className="border-l-2 border-[#E05A2B] bg-[#1B1412] px-3 py-2.5">
                <p className="font-mono-tech text-[9.5px] text-[#E05A2B]">
                  {ENDING_LETTER.backRedNoteLabel}
                </p>
                <div className="mt-2 space-y-2.5">
                  {ENDING_LETTER.backRedNoteParagraphs.map((para, idx) => (
                    <p
                      key={idx}
                      className="font-serif-prose text-[13px] leading-[1.84] font-medium text-[#F0D6C8]"
                    >
                      {para}
                    </p>
                  ))}
                </div>
                <p className="mt-3 text-right font-serif-prose text-[14px] font-semibold text-[#E05A2B]">
                  {ENDING_LETTER.backSignature}
                </p>
              </div>
            </article>
          )}
        </div>

        {/* Footer: Switch Side or Trigger 04:40 Pre-Dawn Easter Egg */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#2C3136] bg-[#111315] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
            className="flex h-9 items-center gap-1.5 border border-[#343A40] bg-[#1B1E21] px-3 font-mono-tech text-[10px] text-[#D8D6D0]"
          >
            <RotateCw size={11} strokeWidth={1.25} />
            <span>{side === 'front' ? '翻看老郑批注' : '翻回建国来信'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerDawn();
              onClose();
            }}
            className="flex h-9 items-center gap-1.5 border border-[#E05A2B] bg-[#E05A2B] px-3 font-mono-tech text-[10px] font-semibold text-[#111315]"
          >
            <Sunrise size={12} strokeWidth={1.5} />
            <span>切至 04:40 破晓前</span>
          </button>
        </div>
      </div>
    </div>
  );
};
