import React from 'react';
import { X, Stamp, Check } from 'lucide-react';
import {
  ActId,
  DutyLogEntry,
  WEATHER_SEEDS,
  WeatherSeed,
} from '../data/lore';

interface DutyLogDrawerProps {
  open: boolean;
  entries: DutyLogEntry[];
  currentAct: ActId;
  currentWeather: WeatherSeed;
  currentFreq: number;
  currentStationName: string;
  onLogCurrentShift: () => void;
  onClose: () => void;
}

const ACT_LABELS: Record<ActId, string> = {
  ACT_I: '23:00 落闸',
  ACT_II: '02:00 深冻',
  ACT_III: '04:40 破晓',
};

/**
 * Kraft-paper Duty Watch Ledger (值班簿) drawer.
 * Records watch date, weather seed, nocturnal act, and primary tuned station with translucent ink stamps.
 */
export const DutyLogDrawer: React.FC<DutyLogDrawerProps> = ({
  open,
  entries,
  currentAct,
  currentWeather,
  currentFreq,
  currentStationName,
  onLogCurrentShift,
  onClose,
}) => {
  if (!open) return null;

  const weatherMeta = WEATHER_SEEDS[currentWeather];
  const todayStr = new Date().toISOString().slice(0, 10);
  const alreadyStampedToday = entries.some(
    (e) => e.dateStr === todayStr && e.actId === currentAct && Math.abs(e.mainStationFreq - currentFreq) < 0.2
  );

  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-[#060708]/84"
      role="dialog"
      aria-modal="true"
      aria-label="灰墙短波守夜值班簿"
      data-testid="duty-log-drawer"
    >
      <div className="paper-kraft animate-drawer-up relative flex max-h-[84%] w-full flex-col border-t-2 border-[#6e6250] shadow-[0_-18px_50px_rgba(0,0,0,0.8)]">
        {/* Kraft Ledger Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#7a6d59]/50 px-4 py-3">
          <div>
            <div className="font-mono-tech text-[9px] font-semibold tracking-[0.16em] text-[#5e5242]">
              PANEL 94 // NIGHT WATCH LEDGER
            </div>
            <h2 className="mt-0.5 font-display-ind text-[16px] font-bold text-[#1f1c18]">
              楼顶值班簿
              <span className="ml-2 font-mono-tech text-[10px] font-normal text-[#544a3c]">
                共 {entries.length} 次签章
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭值班簿"
            className="flex h-10 w-10 items-center justify-center border border-[#7a6d59]/60 bg-[#dfd6c5] text-[#26211b]"
          >
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>

        {/* Current Shift Quick Stamp Bar */}
        <div className="shrink-0 border-b border-[#7a6d59]/45 bg-[#dfd6c5]/70 px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 font-mono-tech text-[9.5px] text-[#3a332a]">
              <div>
                {todayStr} · {ACT_LABELS[currentAct]} · {weatherMeta.nameZh}
              </div>
              <div className="mt-0.5 text-[#5e5242]">
                主台：{currentFreq.toFixed(1)} MHz {currentStationName}
              </div>
            </div>
            <button
              type="button"
              data-testid="stamp-duty-log-btn"
              onClick={onLogCurrentShift}
              className={`flex min-h-[40px] shrink-0 items-center gap-1.5 border px-3 font-mono-tech text-[10px] font-semibold transition-colors ${
                alreadyStampedToday
                  ? 'border-[#8f3d28]/50 bg-[#8f3d28]/12 text-[#8f3d28]'
                  : 'border-[#9e311d] bg-[#b5361d] text-[#f5efe4]'
              }`}
            >
              {alreadyStampedToday ? (
                <>
                  <Check size={12} strokeWidth={1.6} />
                  <span>补盖一章</span>
                </>
              ) : (
                <>
                  <Stamp size={12} strokeWidth={1.5} />
                  <span>值班签章</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Kraft Ruled Ledger Grid */}
        <div className="panel-scroll flex-1 overflow-y-auto px-4 py-3">
          {entries.length === 0 ? (
            <div className="border border-dashed border-[#7a6d59] bg-[#d8ceb9]/50 p-5 text-center">
              <p className="font-serif-prose text-[12.5px] text-[#473f34]">
                值班簿尚为空白页。点击上方「值班签章」，在牛皮纸格里盖下今晚第一枚油墨章。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2" data-testid="duty-log-grid">
              {entries.map((entry) => {
                const wInfo = WEATHER_SEEDS[entry.weather];
                return (
                  <div
                    key={entry.id}
                    className="relative overflow-hidden border border-[#7a6d59]/65 bg-[#dfd7c7]/80 p-2.5"
                  >
                    <div className="font-mono-tech text-[9.5px] font-bold text-[#2a241d]">
                      {entry.dateStr}
                    </div>
                    <div className="mt-1 font-mono-tech text-[8.5px] text-[#544a3c]">
                      {ACT_LABELS[entry.actId]} · {wInfo.nameZh}
                    </div>
                    <div className="mt-1.5 border-t border-dashed border-[#8a7d69]/60 pt-1 font-serif-prose text-[11px] font-medium text-[#1f1c18]">
                      {entry.mainStationFreq.toFixed(1)} · {entry.mainStationName}
                    </div>
                    {/* Semi-transparent vermilion ink rubber stamp */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute right-1.5 bottom-1.5 -rotate-12 border border-[#b5361d]/65 px-1 py-0.5 font-mono-tech text-[7px] font-bold tracking-[0.08em] text-[#b5361d]/75"
                    >
                      {entry.stampCode}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
