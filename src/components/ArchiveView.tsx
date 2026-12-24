import React, { useRef, useState } from 'react';
import { Trash2, Upload, Radio, Volume2, X, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { POSTCARDS } from '../data/postcards';
import { PUBLIC_STATIONS } from '../data/stations';
import { ClueId, CLUES } from '../data/clues';
import { CassetteDeck } from './CassetteDeck';
import { ClueBoard } from './ClueBoard';

export interface RecordedClip {
  id: string;
  frequency: number;
  stationName: string;
  timestamp: string;
  excerpt: string;
}

interface ArchiveViewProps {
  clips: RecordedClip[];
  stampedPostcardIds: string[];
  discoveredClues: ClueId[];
  isAudioActive: boolean;
  activeFrequency: number;
  activeStationName: string;
  boundFiles: Record<string, string>;
  staticEnabled: boolean;
  volume: number;
  onDeleteClip: (id: string) => void;
  onJumpToFrequency: (freq: number) => void;
  onRemoveStamp: (postcardId: string) => void;
  onOpenEndingLetter: () => void;
  onBindLocalMp3: (stationId: string, file: File) => void;
  onClearLocalMp3: (stationId: string) => void;
  onToggleStatic: () => void;
  onVolumeChange: (vol: number) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  clips,
  stampedPostcardIds,
  discoveredClues,
  isAudioActive,
  activeFrequency,
  activeStationName,
  boundFiles,
  staticEnabled,
  volume,
  onDeleteClip,
  onJumpToFrequency,
  onRemoveStamp,
  onOpenEndingLetter,
  onBindLocalMp3,
  onClearLocalMp3,
  onToggleStatic,
  onVolumeChange,
}) => {
  const [tab, setTab] = useState<'clips' | 'postcards' | 'clues'>('clues');
  const [workshopOpen, setWorkshopOpen] = useState<boolean>(false);
  const [uploadTargetStation, setUploadTargetStation] = useState<string>(PUBLIC_STATIONS[0].id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const savedPostcards = POSTCARDS.filter((p) => stampedPostcardIds.includes(p.id));
  const boundCount = Object.keys(boundFiles).length;

  const handleTriggerUpload = (stationId: string) => {
    setUploadTargetStation(stationId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onBindLocalMp3(uploadTargetStation, file);
  };

  const tapeRatio = Math.min(0.84, 0.22 + clips.length * 0.08);

  return (
    <div className="panel-scroll flex-1 overflow-y-auto px-3.5 pt-3 pb-4">
      {/* Dual-reel animated procedural cassette mechanism */}
      <CassetteDeck
        isPlaying={isAudioActive}
        frequencyLabel={`${activeFrequency.toFixed(1)} MHz`}
        stationName={activeStationName}
        clipCount={clips.length}
        tapeProgress={tapeRatio}
      />

      {/* Segmented Archive Tabs: Clues Board | Recorded Clips | Saved Postcards */}
      <div
        role="tablist"
        aria-label="录存箱分类"
        className="mt-3.5 grid grid-cols-3 border border-[#2C3136] bg-[#14171A]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'clues'}
          data-testid="archive-tab-clues"
          onClick={() => setTab('clues')}
          className={`flex h-10 items-center justify-center gap-1 font-mono-tech text-[10px] tracking-[0.06em] transition-colors ${
            tab === 'clues'
              ? 'bg-[#E05A2B] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>卷宗连线</span>
          <span>({discoveredClues.length}/{CLUES.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'clips'}
          onClick={() => setTab('clips')}
          className={`flex h-10 items-center justify-center gap-1 border-l border-[#2C3136] font-mono-tech text-[10px] tracking-[0.06em] transition-colors ${
            tab === 'clips'
              ? 'bg-[#D8D6D0] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>录存独白</span>
          <span>({clips.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'postcards'}
          onClick={() => setTab('postcards')}
          className={`flex h-10 items-center justify-center gap-1 border-l border-[#2C3136] font-mono-tech text-[10px] tracking-[0.06em] transition-colors ${
            tab === 'postcards'
              ? 'bg-[#D8D6D0] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>收藏明信片</span>
          <span>({savedPostcards.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-3">
        {tab === 'clues' ? (
          <ClueBoard
            discoveredClues={discoveredClues}
            onJumpToFrequency={onJumpToFrequency}
            onOpenEndingLetter={onOpenEndingLetter}
          />
        ) : tab === 'clips' ? (
          clips.length === 0 ? (
            <div className="border border-dashed border-[#2C3136] bg-[#15181B] px-4 py-6 text-center">
              <p className="font-mono-tech text-[11px] text-[#868B90]">
                磁带槽位为空
              </p>
              <p className="mt-1 font-serif-prose text-[12px] text-[#868B90]">
                在主台长按红色 REC 键 1.2 秒，可将当前电台独白刻录入盒。
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5" data-testid="recorded-clips-list">
              {clips.map((clip) => (
                <li
                  key={clip.id}
                  className="border border-[#2C3136] bg-[#1B1E21] p-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#2C3136]/75 pb-2">
                    <button
                      type="button"
                      onClick={() => onJumpToFrequency(clip.frequency)}
                      aria-label={`跳回 ${clip.frequency.toFixed(1)} 兆赫 ${clip.stationName}`}
                      className="flex items-center gap-2 font-mono-tech text-[10.5px] text-[#D8D6D0] active:text-[#E05A2B]"
                    >
                      <span className="bg-[#E05A2B] px-1.5 py-0.5 font-semibold text-[#111315]">
                        {clip.frequency.toFixed(1)}
                      </span>
                      <span>{clip.stationName}</span>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[9.5px] text-[#868B90]">
                        {clip.timestamp}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteClip(clip.id)}
                        aria-label={`删除录存片段 ${clip.stationName} ${clip.timestamp}`}
                        className="flex h-8 w-8 items-center justify-center border border-[#2C3136] bg-[#111315] text-[#868B90] active:border-[#E05A2B] active:text-[#E05A2B]"
                      >
                        <Trash2 size={13} strokeWidth={1.25} />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 font-serif-prose text-[12.5px] leading-[1.7] text-[#D8D6D0] select-text">
                    {clip.excerpt}
                  </p>
                </li>
              ))}
            </ul>
          )
        ) : savedPostcards.length === 0 ? (
          <div className="border border-dashed border-[#2C3136] bg-[#15181B] px-4 py-6 text-center">
            <p className="font-mono-tech text-[11px] text-[#868B90]">
              尚未盖戳收藏明信片
            </p>
            <p className="mt-1 font-serif-prose text-[12px] text-[#868B90]">
              前往明信片页翻开来信背面，点击「收藏盖戳」即可归档于此。
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" data-testid="saved-postcards-list">
            {savedPostcards.map((pc) => (
              <li
                key={pc.id}
                className="border border-[#2C3136] bg-[#1B1E21] p-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#2C3136]/75 pb-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10px] text-[#E05A2B]">
                        #{pc.issueNumber}
                      </span>
                      <span className="truncate font-display-ind text-[13px] font-semibold text-[#D8D6D0]">
                        {pc.location}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono-tech text-[9.5px] text-[#868B90]">
                      {pc.dateStamp} · {pc.coords}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToFrequency(pc.frequencyRef)}
                      aria-label={`收听 ${pc.location} 关联频率 ${pc.frequencyRef.toFixed(1)}`}
                      className="flex h-8 items-center gap-1 border border-[#2C3136] bg-[#111315] px-2 font-mono-tech text-[9.5px] text-[#D8D6D0] active:border-[#E05A2B]"
                    >
                      <Radio size={11} strokeWidth={1.25} />
                      <span>{pc.frequencyRef.toFixed(1)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveStamp(pc.id)}
                      aria-label={`移除收藏明信片 ${pc.location}`}
                      className="flex h-8 w-8 items-center justify-center border border-[#2C3136] bg-[#111315] text-[#868B90] active:text-[#E05A2B]"
                    >
                      <X size={13} strokeWidth={1.25} />
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-serif-prose text-[12px] leading-[1.68] text-[#D8D6D0]">
                  {pc.letter[0]}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Collapsible Tape Workshop & Local Audio Console (default collapsed to keep Archive clean) */}
      <section className="mt-5 border border-[#2C3136] bg-[#16191C]">
        <button
          type="button"
          onClick={() => setWorkshopOpen((prev) => !prev)}
          aria-expanded={workshopOpen}
          data-testid="tape-workshop-toggle"
          className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left transition-colors active:bg-[#1B1E21] focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#2C3136] bg-[#111315] text-[#E05A2B]">
              <SlidersHorizontal size={13} strokeWidth={1.25} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display-ind text-[12.5px] font-semibold tracking-wide text-[#D8D6D0]">
                  磁带灌录 / 音频工坊
                </span>
                {boundCount > 0 && (
                  <span className="bg-[#E05A2B]/15 px-1.5 py-0.5 font-mono-tech text-[8.5px] text-[#E05A2B]">
                    {boundCount} MP3
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono-tech text-[9px] tracking-[0.1em] text-[#868B90]">
                TAPE WORKSHOP · 底噪 / 音量 / 本地音频灌录
              </p>
            </div>
          </div>
          <ChevronDown
            size={15}
            strokeWidth={1.25}
            className={`shrink-0 text-[#868B90] transition-transform duration-200 ${
              workshopOpen ? 'rotate-180 text-[#E05A2B]' : ''
            }`}
          />
        </button>

        {/* Hidden local file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
          aria-label="选择本地 MP3 音频文件"
        />

        {workshopOpen && (
          <div className="border-t border-[#2C3136] p-3">
            {/* Static floor toggle & Master ambient volume */}
            <div className="space-y-3 border-b border-[#2C3136] pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[12px] font-medium text-[#D8D6D0]">静电底噪开关</p>
                  <p className="font-mono-tech text-[9.5px] text-[#868B90]">
                    SHORTWAVE STATIC &amp; TAPE HISS
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={staticEnabled}
                  aria-label="切换静电底噪开关"
                  onClick={onToggleStatic}
                  className={`flex h-8 min-w-[68px] items-center justify-between border px-2 font-mono-tech text-[10px] transition-colors ${
                    staticEnabled
                      ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                  }`}
                >
                  <span>{staticEnabled ? 'ON' : 'OFF'}</span>
                  <span
                    className={`h-2.5 w-2.5 ${
                      staticEnabled ? 'bg-[#E05A2B]' : 'bg-[#3A4046]'
                    }`}
                  />
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="ambient-volume-slider"
                    className="flex items-center gap-1.5 text-[12px] font-medium text-[#D8D6D0]"
                  >
                    <Volume2 size={13} strokeWidth={1.25} className="text-[#868B90]" />
                    <span>环境音量</span>
                  </label>
                  <span className="font-mono-tech text-[10.5px] text-[#D8D6D0]">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
                <input
                  id="ambient-volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  className="p94-slider w-full"
                />
              </div>
            </div>

            {/* Per-Station Local MP3 Binding */}
            <div className="mt-3">
              <p className="mb-2 font-mono-tech text-[9.5px] tracking-[0.12em] text-[#868B90]">
                导入本地 MP3（单频道独立循环淡入淡出 · LOCAL BLOB）
              </p>
              <div className="space-y-1.5">
                {PUBLIC_STATIONS.map((st) => {
                  const boundName = boundFiles[st.id];
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 border border-[#2C3136] bg-[#111315] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-mono-tech text-[10.5px]">
                          <span className="text-[#E05A2B]">{st.frequency.toFixed(1)}</span>
                          <span className="text-[#D8D6D0]">{st.nameZh}</span>
                        </div>
                        <p className="mt-0.5 truncate font-mono-tech text-[9.5px] text-[#868B90]">
                          {boundName ? boundName : '内置生成式短波原声配乐'}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {boundName && (
                          <button
                            type="button"
                            onClick={() => onClearLocalMp3(st.id)}
                            aria-label={`卸载 ${st.nameZh} 本地音频`}
                            className="flex h-8 w-8 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#868B90] active:text-[#E05A2B]"
                          >
                            <X size={12} strokeWidth={1.25} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(st.id)}
                          aria-label={`为 ${st.nameZh} 导入本地 MP3`}
                          className="flex h-8 items-center gap-1 border border-[#2C3136] bg-[#1B1E21] px-2 font-mono-tech text-[9.5px] text-[#D8D6D0] active:border-[#E05A2B]"
                        >
                          <Upload size={11} strokeWidth={1.25} />
                          <span>导入 MP3</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
