import React, { useRef, useState } from 'react';
import {
  Trash2,
  Upload,
  Radio,
  X,
  ChevronDown,
  SlidersHorizontal,
  Play,
  FlipHorizontal2,
  Download,
  Save,
  Power,
  Timer,
  Edit3,
  Check,
} from 'lucide-react';
import { PUBLIC_STATIONS } from '../data/stations';
import { ClueId, CLUES } from '../data/clues';
import {
  AudioMixPreset,
  QSL_CARDS_LORE,
  WEATHER_SEEDS,
  WeatherSeed,
} from '../data/lore';
import { radioEngine } from '../audio/radioEngine';
import { downloadListeningReceiptPng } from '../utils/receiptCanvas';
import { CassetteDeck } from './CassetteDeck';
import { ClueBoard } from './ClueBoard';

export interface RecordedClip {
  id: string;
  frequency: number;
  stationName: string;
  timestamp: string;
  excerpt: string;
  customNote?: string;
  tapeSide?: 'A' | 'B';
  weatherName?: string;
}

interface ArchiveViewProps {
  clips: RecordedClip[];
  stampedPostcardIds: string[];
  discoveredClues: ClueId[];
  isAudioActive: boolean;
  activeFrequency: number;
  activeStationName: string;
  weatherSeed: WeatherSeed;
  boundFiles: Record<string, string>;
  staticEnabled: boolean;
  audioMix: AudioMixPreset;
  signOffCountdownSec: number | null;
  onDeleteClip: (id: string) => void;
  onUpdateClipNote: (id: string, note: string) => void;
  onJumpToFrequency: (freq: number) => void;
  onRemoveStamp: (postcardId: string) => void;
  onOpenEndingLetter: () => void;
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
  onBindLocalMp3: (stationId: string, file: File) => void;
  onClearLocalMp3: (stationId: string) => void;
  onToggleStatic: () => void;
  onAudioMixChange: (mix: AudioMixPreset) => void;
  onSaveMixPreset: () => void;
  onTriggerSignOffNow: () => void;
  onSetSignOffTimer: (minutes: number | null) => void;
}

const TAPE_SPEEDS: Array<0.5 | 1 | 2> = [0.5, 1, 2];

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  clips,
  stampedPostcardIds,
  discoveredClues,
  isAudioActive,
  activeFrequency,
  activeStationName,
  weatherSeed,
  boundFiles,
  staticEnabled,
  audioMix,
  signOffCountdownSec,
  onDeleteClip,
  onUpdateClipNote,
  onJumpToFrequency,
  onRemoveStamp,
  onOpenEndingLetter,
  onDiscoverClue,
  onBindLocalMp3,
  onClearLocalMp3,
  onToggleStatic,
  onAudioMixChange,
  onSaveMixPreset,
  onTriggerSignOffNow,
  onSetSignOffTimer,
}) => {
  const [tab, setTab] = useState<'clips' | 'postcards' | 'clues'>('clips');
  const [tapeSpeed, setTapeSpeed] = useState<0.5 | 1 | 2>(1);
  const [tapeSide, setTapeSide] = useState<'A' | 'B'>('A');
  const [playingClipId, setPlayingClipId] = useState<string | null>(null);
  const [decodeBanner, setDecodeBanner] = useState<string | null>(null);
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [mixSavedFlash, setMixSavedFlash] = useState<boolean>(false);
  const [workshopOpen, setWorkshopOpen] = useState<boolean>(false);
  const [uploadTargetStation, setUploadTargetStation] = useState<string>(PUBLIC_STATIONS[0].id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const savedQslCards = QSL_CARDS_LORE.filter((p) => stampedPostcardIds.includes(p.id));
  const boundCount = Object.keys(boundFiles).length;
  const visibleClips = clips.filter((c) => (c.tapeSide ?? 'A') === tapeSide);

  const handlePlayClip = (clip: RecordedClip) => {
    radioEngine.unlock();
    radioEngine.playTapeClip(clip.frequency, tapeSpeed);
    setPlayingClipId(clip.id);
    window.setTimeout(() => {
      setPlayingClipId((cur) => (cur === clip.id ? null : cur));
    }, 1500);

    // 0.5x slow playback on 94.0 MHz tape fragment decodes & registers CLUE-05 (0094)
    if (Math.abs(clip.frequency - 94.0) < 0.15 && tapeSpeed === 0.5) {
      setDecodeBanner('0.5x 慢放解译成功：PANEL 0094 在线 · 楼顶自动中继信标已对齐');
      onDiscoverClue('CLUE-05', '04 ARCHIVE 磁带 0.5x 慢放解译 94.0 MHz 脉冲（0094）');
      window.setTimeout(() => setDecodeBanner(null), 5000);
    }
  };

  const handleFlipTapeSide = () => {
    radioEngine.unlock();
    radioEngine.playCardFlip();
    setTapeSide((s) => (s === 'A' ? 'B' : 'A'));
  };

  const handleExportReceipt = (clip: RecordedClip) => {
    radioEngine.unlock();
    radioEngine.playStampThud();
    downloadListeningReceiptPng({
      frequency: clip.frequency,
      stationName: clip.stationName,
      timestamp: clip.timestamp,
      excerpt: clip.excerpt,
      customNote: clip.customNote,
      tapeSide: clip.tapeSide ?? 'A',
      speedLabel: `${tapeSpeed}x`,
      weather: weatherSeed,
      serialCode: `P94-${clip.frequency.toFixed(1).replace('.', '')}-${clip.id.slice(-4).toUpperCase()}`,
    });
  };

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

  const handleSavePresetClick = () => {
    onSaveMixPreset();
    setMixSavedFlash(true);
    window.setTimeout(() => setMixSavedFlash(false), 1800);
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const tapeRatio = Math.min(0.84, 0.22 + clips.length * 0.08);

  return (
    <div className="panel-scroll flex-1 overflow-y-auto px-3.5 pt-3 pb-4">
      {/* Dual-reel animated procedural cassette mechanism */}
      <CassetteDeck
        isPlaying={isAudioActive || playingClipId !== null}
        frequencyLabel={`${activeFrequency.toFixed(1)} MHz`}
        stationName={activeStationName}
        clipCount={clips.length}
        tapeProgress={tapeRatio}
        speed={tapeSpeed}
        tapeSide={tapeSide}
      />

      {/* Tape Transport Control Bar: 0.5x / 1x / 2x Speed + A/B Side Flip */}
      <div className="mt-2 flex items-center justify-between gap-2 border border-[#2C3136] bg-[#14171A] p-2">
        <div className="flex items-center gap-1" role="group" aria-label="磁带倍速控制">
          {TAPE_SPEEDS.map((spd) => {
            const active = tapeSpeed === spd;
            return (
              <button
                key={spd}
                type="button"
                data-testid={`tape-speed-${spd}`}
                onClick={() => {
                  radioEngine.playTick();
                  setTapeSpeed(spd);
                }}
                className={`h-10 min-w-[46px] border px-2 font-mono-tech text-[10px] font-semibold transition-colors ${
                  active
                    ? 'border-[#E05A2B] bg-[#E05A2B]/18 text-[#E05A2B]'
                    : 'border-[#2C3136] bg-[#111315] text-[#868B90] active:text-[#D8D6D0]'
                }`}
              >
                {spd}x
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="tape-flip-side-btn"
          onClick={handleFlipTapeSide}
          className={`flex h-10 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] font-semibold transition-colors ${
            tapeSide === 'B'
              ? 'border-[#E05A2B] bg-[#E05A2B]/16 text-[#E05A2B]'
              : 'border-[#2C3136] bg-[#111315] text-[#D8D6D0]'
          }`}
        >
          <FlipHorizontal2 size={12} strokeWidth={1.5} />
          <span>翻面 · {tapeSide} 面</span>
        </button>
      </div>

      {tapeSide === 'B' && (
        <div className="mt-1.5 border border-dashed border-[#E05A2B]/45 bg-[#191412] px-2.5 py-1.5 font-mono-tech text-[9px] text-[#D8A894]">
          B 面存有 94.0 MHz 凌晨弱信号母带 · 切换 <strong className="text-[#E05A2B]">0.5x 慢放</strong> 点击播放可解译 0094 脉冲
        </div>
      )}

      {decodeBanner && (
        <div
          data-testid="tape-decode-banner"
          className="mt-2 border border-[#E05A2B] bg-[#1E1410] px-3 py-2 font-mono-tech text-[10px] text-[#E05A2B]"
        >
          {decodeBanner}
        </div>
      )}

      {/* Segmented Archive Tabs: Tape Clips | Decrypt Files | Saved QSL */}
      <div
        role="tablist"
        aria-label="录存箱分类"
        className="mt-3 grid grid-cols-3 border border-[#2C3136] bg-[#14171A]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'clips'}
          data-testid="archive-tab-clips"
          onClick={() => setTab('clips')}
          className={`flex h-11 items-center justify-center gap-1 font-mono-tech text-[10px] tracking-[0.04em] transition-colors ${
            tab === 'clips'
              ? 'bg-[#D8D6D0] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>磁带库</span>
          <span>({clips.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'clues'}
          data-testid="archive-tab-clues"
          onClick={() => setTab('clues')}
          className={`flex h-11 items-center justify-center gap-1 border-l border-[#2C3136] font-mono-tech text-[10px] tracking-[0.04em] transition-colors ${
            tab === 'clues'
              ? 'bg-[#E05A2B] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>解密档案</span>
          <span>[{discoveredClues.length}/{CLUES.length}]</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'postcards'}
          onClick={() => setTab('postcards')}
          className={`flex h-11 items-center justify-center gap-1 border-l border-[#2C3136] font-mono-tech text-[10px] tracking-[0.04em] transition-colors ${
            tab === 'postcards'
              ? 'bg-[#D8D6D0] font-semibold text-[#111315]'
              : 'text-[#868B90] active:text-[#D8D6D0]'
          }`}
        >
          <span>收存卡</span>
          <span>({savedQslCards.length})</span>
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
          visibleClips.length === 0 ? (
            <div className="border border-dashed border-[#2C3136] bg-[#15181B] px-4 py-6 text-center">
              <p className="font-mono-tech text-[11px] text-[#868B90]">
                {tapeSide} 面磁带槽位为空
              </p>
              <p className="mt-1 font-serif-prose text-[12px] text-[#868B90]">
                在主台长按红色 REC 键 1.2 秒，可将当前电台独白刻录至磁带库。
              </p>
            </div>
          ) : (
            <ul className="space-y-3" data-testid="recorded-clips-list">
              {visibleClips.map((clip) => {
                const isEditing = editingClipId === clip.id;
                const isThisPlaying = playingClipId === clip.id;
                const isSecret94 = Math.abs(clip.frequency - 94.0) < 0.15;

                return (
                  <li
                    key={clip.id}
                    className="border border-[#343A40] bg-[#171A1E] p-2 shadow-[0_6px_14px_rgba(0,0,0,0.4)]"
                  >
                    {/* Handwritten Paper-Label Cassette Sticker */}
                    <div className="paper-yellowed border border-[#B5A88F] p-3 text-[#211E19]">
                      <div className="flex items-center justify-between gap-2 border-b border-[#211E19]/20 pb-2">
                        <button
                          type="button"
                          onClick={() => onJumpToFrequency(clip.frequency)}
                          className="flex min-w-0 items-center gap-1.5 font-mono-tech text-[10.5px] font-semibold text-[#1D1B17]"
                        >
                          <span
                            className={`px-1.5 py-0.5 text-[#F6F1E6] ${
                              isSecret94 ? 'bg-[#B5381A]' : 'bg-[#25282C]'
                            }`}
                          >
                            {clip.frequency.toFixed(1)}
                          </span>
                          <span className="truncate">{clip.stationName}</span>
                        </button>
                        <span className="shrink-0 font-mono-tech text-[9px] text-[#5B554A]">
                          SIDE {clip.tapeSide ?? 'A'} · {clip.timestamp}
                        </span>
                      </div>

                      <p className="mt-2 font-serif-prose text-[12.5px] leading-[1.68] text-[#1F1C18] select-text">
                        {clip.excerpt}
                      </p>

                      {/* Editable Pencil Note */}
                      <div className="mt-2 border-t border-dashed border-[#211E19]/20 pt-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={noteDraft}
                              maxLength={48}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="写一句铅笔备注..."
                              className="h-9 min-w-0 flex-1 border border-[#8E826B] bg-[#FAF6EC] px-2 font-serif-prose text-[11.5px] text-[#211E19] focus:border-[#B5381A] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateClipNote(clip.id, noteDraft.trim());
                                setEditingClipId(null);
                              }}
                              aria-label="保存铅笔备注"
                              className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#B5381A] text-[#F6F1E6]"
                            >
                              <Check size={14} strokeWidth={1.8} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="pencil-blue truncate font-serif-prose text-[11px]">
                              {clip.customNote
                                ? `铅笔注：${clip.customNote}`
                                : '铅笔注：点击右侧添加手写备注'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingClipId(clip.id);
                                setNoteDraft(clip.customNote ?? '');
                              }}
                              aria-label="编辑铅笔备注"
                              className="flex h-8 shrink-0 items-center gap-1 border border-[#B5A88F] bg-white/55 px-2 font-mono-tech text-[9px] text-[#4C463C]"
                            >
                              <Edit3 size={10} strokeWidth={1.5} />
                              <span>备注</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Cassette Slip Action Row */}
                      <div className="mt-2.5 flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          data-testid={`play-clip-${clip.id}`}
                          onClick={() => handlePlayClip(clip)}
                          className={`flex h-10 items-center gap-1.5 border px-2.5 font-mono-tech text-[10px] font-semibold ${
                            isThisPlaying
                              ? 'border-[#B5381A] bg-[#B5381A] text-[#F6F1E6]'
                              : 'border-[#211E19] bg-[#211E19] text-[#F4EFE3]'
                          }`}
                        >
                          <Play size={11} strokeWidth={1.6} />
                          <span>{isThisPlaying ? `播放中 ${tapeSpeed}x` : `播放 ${tapeSpeed}x`}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`export-receipt-${clip.id}`}
                            onClick={() => handleExportReceipt(clip)}
                            className="flex h-10 items-center gap-1 border border-[#8E826B] bg-[#F7F2E6] px-2.5 font-mono-tech text-[9.5px] font-semibold text-[#2A251E]"
                          >
                            <Download size={11} strokeWidth={1.5} />
                            <span>导出凭证长图</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteClip(clip.id)}
                            aria-label={`删除录存片段 ${clip.stationName}`}
                            className="flex h-10 w-10 items-center justify-center border border-[#B5A88F] bg-white/50 text-[#5B554A] active:border-[#B5381A] active:text-[#B5381A]"
                          >
                            <Trash2 size={13} strokeWidth={1.4} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : savedQslCards.length === 0 ? (
          <div className="border border-dashed border-[#2C3136] bg-[#15181B] px-4 py-6 text-center">
            <p className="font-mono-tech text-[11px] text-[#868B90]">尚未盖戳收藏 QSL 卡</p>
            <p className="mt-1 font-serif-prose text-[12px] text-[#868B90]">
              前往 03 CARDS 翻开背面，点击「收藏盖戳」即可收存于此。
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" data-testid="saved-postcards-list">
            {savedQslCards.map((pc) => (
              <li
                key={pc.id}
                className="paper-yellowed border border-[#B8AD95] p-3 text-[#211E19]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#211E19]/20 pb-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10px] font-bold text-[#B5381A]">
                        {pc.code}
                      </span>
                      <span className="truncate font-display-ind text-[13px] font-semibold">
                        {pc.location}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono-tech text-[9px] text-[#5B554A]">
                      {pc.postmarkDate} · {pc.sinpo}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToFrequency(pc.frequencyRef)}
                      className="flex h-9 items-center gap-1 border border-[#8E826B] bg-white/60 px-2 font-mono-tech text-[9.5px] font-semibold"
                    >
                      <Radio size={11} strokeWidth={1.4} />
                      <span>{pc.frequencyRef.toFixed(1)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveStamp(pc.id)}
                      aria-label={`移除收藏 ${pc.location}`}
                      className="flex h-9 w-9 items-center justify-center border border-[#8E826B] bg-white/60 text-[#5B554A]"
                    >
                      <X size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-serif-prose text-[12px] leading-[1.68]">{pc.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Collapsible 3-Layer Mixer, 05:00 Sign-Off Ritual & Local MP3 Console */}
      <section className="mt-5 border border-[#2C3136] bg-[#16191C]">
        <button
          type="button"
          onClick={() => setWorkshopOpen((prev) => !prev)}
          aria-expanded={workshopOpen}
          data-testid="tape-workshop-toggle"
          className="flex min-h-[54px] w-full items-center justify-between gap-2 px-3 py-3 text-left transition-colors active:bg-[#1B1E21] focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#2C3136] bg-[#111315] text-[#E05A2B]">
              <SlidersHorizontal size={14} strokeWidth={1.25} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display-ind text-[12.5px] font-semibold tracking-wide text-[#D8D6D0]">
                  三层混音台 · 05:00 收台 · MP3 灌录
                </span>
                {boundCount > 0 && (
                  <span className="bg-[#E05A2B]/15 px-1.5 py-0.5 font-mono-tech text-[8.5px] text-[#E05A2B]">
                    {boundCount} MP3
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono-tech text-[9px] tracking-[0.08em] text-[#868B90]">
                台内主音 / 电离层底噪 / 楼顶室外声 · 定时收台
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

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
          aria-label="选择本地 MP3 音频文件"
        />

        {workshopOpen && (
          <div className="space-y-4 border-t border-[#2C3136] p-3">
            {/* 3-Layer Independent Audio Mixer */}
            <div className="space-y-3 border-b border-[#2C3136] pb-3.5" data-testid="three-layer-mixer">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[9.5px] tracking-[0.12em] text-[#E05A2B]">
                  三层独立环境混音 · 3-LAYER MIXER
                </span>
                <button
                  type="button"
                  onClick={onToggleStatic}
                  className={`h-8 border px-2 font-mono-tech text-[9.5px] ${
                    staticEnabled
                      ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                  }`}
                >
                  静电底噪 {staticEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Layer 1: Station Main Audio */}
              <div>
                <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="text-[#D8D6D0]">01 台内主音（频道配乐 / 脉冲）</span>
                  <span className="text-[#E05A2B]">{Math.round(audioMix.stationVol * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={audioMix.stationVol}
                  aria-label="台内主音音量"
                  onChange={(e) =>
                    onAudioMixChange({ ...audioMix, stationVol: Number(e.target.value) })
                  }
                  className="p94-slider w-full"
                />
              </div>

              {/* Layer 2: Ionosphere Static Floor */}
              <div>
                <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="text-[#D8D6D0]">02 电离层底噪（静电与磁带嘶声）</span>
                  <span className="text-[#E05A2B]">{Math.round(audioMix.staticVol * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={audioMix.staticVol}
                  aria-label="电离层底噪音轨"
                  onChange={(e) =>
                    onAudioMixChange({ ...audioMix, staticVol: Number(e.target.value) })
                  }
                  className="p94-slider w-full"
                />
              </div>

              {/* Layer 3: Rooftop Outdoor Soundscape */}
              <div>
                <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="text-[#D8D6D0]">
                    03 楼顶室外声（{WEATHER_SEEDS[weatherSeed].nameZh} · 风雪 / 暖气 / 货车）
                  </span>
                  <span className="text-[#E05A2B]">{Math.round(audioMix.outdoorVol * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={audioMix.outdoorVol}
                  aria-label="楼顶室外声音量"
                  onChange={(e) =>
                    onAudioMixChange({ ...audioMix, outdoorVol: Number(e.target.value) })
                  }
                  className="p94-slider w-full"
                />
              </div>

              <button
                type="button"
                data-testid="save-mix-preset-btn"
                onClick={handleSavePresetClick}
                className="flex h-10 w-full items-center justify-center gap-1.5 border border-[#3B4249] bg-[#111315] font-mono-tech text-[10px] font-semibold text-[#D8D6D0] active:border-[#E05A2B] active:text-[#E05A2B]"
              >
                <Save size={12} strokeWidth={1.5} />
                <span>{mixSavedFlash ? '已保存个人混音预设' : '保存当前三层混音预设'}</span>
              </button>
            </div>

            {/* 05:00 Sign-Off Ritual & Sleep Timer */}
            <div className="space-y-2.5 border-b border-[#2C3136] pb-3.5" data-testid="signoff-ritual-panel">
              <div className="flex items-center justify-between font-mono-tech text-[9.5px]">
                <span className="tracking-[0.12em] text-[#E05A2B]">05:00 收台落闸仪式</span>
                {signOffCountdownSec !== null && (
                  <span className="text-[#ECEAE4]">
                    倒计时 {formatCountdown(signOffCountdownSec)}
                  </span>
                )}
              </div>
              <p className="font-serif-prose text-[11.5px] leading-relaxed text-[#9DA3A8]">
                音量渐弱、继电器咔哒落闸并触发显像管中心收缩断电。
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetSignOffTimer(15)}
                  className="flex h-10 items-center justify-center gap-1 border border-[#2C3136] bg-[#111315] font-mono-tech text-[10px] text-[#D8D6D0]"
                >
                  <Timer size={11} strokeWidth={1.4} />
                  <span>15 分钟</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetSignOffTimer(30)}
                  className="flex h-10 items-center justify-center gap-1 border border-[#2C3136] bg-[#111315] font-mono-tech text-[10px] text-[#D8D6D0]"
                >
                  <Timer size={11} strokeWidth={1.4} />
                  <span>30 分钟</span>
                </button>
                <button
                  type="button"
                  data-testid="trigger-signoff-now-btn"
                  onClick={onTriggerSignOffNow}
                  className="flex h-10 items-center justify-center gap-1 border border-[#E05A2B] bg-[#E05A2B]/16 font-mono-tech text-[10px] font-semibold text-[#E05A2B]"
                >
                  <Power size={11} strokeWidth={1.5} />
                  <span>立即收台</span>
                </button>
              </div>
              {signOffCountdownSec !== null && (
                <button
                  type="button"
                  onClick={() => onSetSignOffTimer(null)}
                  className="w-full border border-[#2C3136] py-1.5 font-mono-tech text-[9.5px] text-[#868B90]"
                >
                  取消定时收台
                </button>
              )}
            </div>

            {/* Per-Station Local MP3 Binding */}
            <div>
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
                            className="flex h-9 w-9 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#868B90] active:text-[#E05A2B]"
                          >
                            <X size={12} strokeWidth={1.25} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(st.id)}
                          aria-label={`为 ${st.nameZh} 导入本地 MP3`}
                          className="flex h-9 items-center gap-1 border border-[#2C3136] bg-[#1B1E21] px-2 font-mono-tech text-[9.5px] text-[#D8D6D0] active:border-[#E05A2B]"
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
