import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, ChevronUp, Power } from 'lucide-react';
import { PUBLIC_STATIONS, STATIONS } from './data/stations';
import { radioEngine } from './audio/radioEngine';
import { triggerHaptic } from './utils/haptics';
import {
  clampFrequency,
  computeSignalMetrics,
  formatFrequency,
  formatNocturnalClock,
  scrambleText,
} from './utils/radioMath';
import { BootSequence } from './components/BootSequence';
import { CrtPowerOverlay } from './components/CrtPowerOverlay';
import { RadioVisualizer } from './components/RadioVisualizer';
import { TuningRuler } from './components/TuningRuler';
import { BroadcastDrawer } from './components/BroadcastDrawer';
import { PostcardsView } from './components/PostcardsView';
import { ArchiveView, RecordedClip } from './components/ArchiveView';
import { AppTab, BottomNav } from './components/BottomNav';
import { VuMeter } from './components/VuMeter';
import { MiniSpectrum } from './components/MiniSpectrum';

const STORAGE_CLIPS_KEY = 'panel94_recorded_clips_v1';
const STORAGE_STAMPS_KEY = 'panel94_stamped_postcards_v1';

const SEED_CLIP: RecordedClip = {
  id: 'seed-01',
  frequency: 102.8,
  stationName: '熄灯之后',
  timestamp: '03:20:09',
  excerpt:
    '对面七号楼一百四十四扇窗户里，现在只有五扇还亮着，其中三楼东头那扇已经亮了三个通宵。',
};

function loadInitialClips(): RecordedClip[] {
  if (typeof window === 'undefined') return [SEED_CLIP];
  try {
    const raw = window.localStorage.getItem(STORAGE_CLIPS_KEY);
    if (!raw) return [SEED_CLIP];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [SEED_CLIP];
  } catch {
    return [SEED_CLIP];
  }
}

function loadInitialStamps(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_STAMPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const REC_HOLD_MS = 1200;

export default function App() {
  const skipBoot = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [booted, setBooted] = useState(skipBoot);
  const [poweredOff, setPoweredOff] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('tuner');
  const [frequency, setFrequency] = useState<number>(88.6);
  const [muted, setMuted] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [staticEnabled, setStaticEnabled] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(0.68);
  const [boundFiles, setBoundFiles] = useState<Record<string, string>>({});
  const clockHoldTimerRef = useRef<number | null>(null);

  // Clock & rotating monologue
  const [clock, setClock] = useState(() => formatNocturnalClock(new Date()));
  const [monologueIdx, setMonologueIdx] = useState<number>(0);
  const [scrambleTick, setScrambleTick] = useState<number>(1);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  // Lock flash
  const [lockFlashNonce, setLockFlashNonce] = useState<number>(0);
  const prevLockedRef = useRef<boolean>(true);

  // Parallax (touch drag + safe DeviceOrientation)
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const viewportDragRef = useRef<{ active: boolean; startX: number; startY: number }>({
    active: false,
    startX: 0,
    startY: 0,
  });

  // Archive data
  const [clips, setClips] = useState<RecordedClip[]>(loadInitialClips);
  const [stampedIds, setStampedIds] = useState<string[]>(loadInitialStamps);

  // Long-press 1.2s REC button state
  const [recProgress, setRecProgress] = useState<number>(0);
  const [recSavedFlash, setRecSavedFlash] = useState<boolean>(false);
  const recHoldRafRef = useRef<number | null>(null);
  const recStartTimeRef = useRef<number>(0);
  const recCompletedRef = useRef<boolean>(false);

  // Preset smooth glide animation ref
  const presetAnimRef = useRef<number | null>(null);

  const metrics = useMemo(() => computeSignalMetrics(frequency, STATIONS), [frequency]);
  const activeStation = metrics.nearestStation ?? STATIONS[0];

  // Persist archive to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CLIPS_KEY, JSON.stringify(clips));
    } catch {
      // Ignore storage quota errors
    }
  }, [clips]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_STAMPS_KEY, JSON.stringify(stampedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [stampedIds]);

  // Clean up audio engine on unmount
  useEffect(() => {
    return () => {
      if (presetAnimRef.current) window.cancelAnimationFrame(presetAnimRef.current);
      if (recHoldRafRef.current) window.cancelAnimationFrame(recHoldRafRef.current);
      if (clockHoldTimerRef.current) window.clearTimeout(clockHoldTimerRef.current);
      radioEngine.dispose();
    };
  }, []);

  const ensureAudioUnlocked = useCallback(() => {
    if (!radioEngine.isUnlocked()) {
      radioEngine.unlock();
      setAudioUnlocked(true);
    }
  }, []);

  // Sync frequency to Web Audio engine & detect signal lock transitions
  useEffect(() => {
    radioEngine.updateFrequency(frequency);

    if (metrics.isLocked && !prevLockedRef.current) {
      setLockFlashNonce((n) => n + 1);
      triggerHaptic('medium');
      radioEngine.playLockRelay();
    }
    prevLockedRef.current = metrics.isLocked;
  }, [frequency, metrics.isLocked]);

  // Nocturnal clock (1s tick)
  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatNocturnalClock(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Rotate anchor monologue sentence every 9 seconds when locked
  useEffect(() => {
    if (!metrics.isLocked) return;
    const id = window.setInterval(() => {
      setMonologueIdx((prev) => (prev + 1) % activeStation.monologues.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [metrics.isLocked, activeStation.monologues.length, activeStation.id]);

  // Rapid scramble tick while signal is degraded (< 0.96)
  useEffect(() => {
    if (metrics.signal >= 0.96) return;
    const id = window.setInterval(() => {
      setScrambleTick((t) => t + 1);
    }, 85);
    return () => window.clearInterval(id);
  }, [metrics.signal]);

  // Safe gyroscope orientation parallax listener
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 28));
      const ny = Math.max(-1, Math.min(1, (e.beta - 42) / 28));
      setParallax({ x: nx, y: ny });
    };
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, []);

  // Smoothly animate dial to a preset frequency (gives authentic shortwave sweep!)
  const tuneSmoothlyTo = useCallback(
    (targetFreq: number) => {
      ensureAudioUnlocked();
      if (presetAnimRef.current) {
        window.cancelAnimationFrame(presetAnimRef.current);
      }

      const startFreq = frequency;
      const clampedTarget = clampFrequency(targetFreq, true);
      if (Math.abs(clampedTarget - startFreq) < 0.05) {
        setFrequency(clampedTarget);
        return;
      }

      const startTime = performance.now();
      const duration = Math.min(540, Math.max(240, Math.abs(clampedTarget - startFreq) * 46));
      let lastDetent = Math.round(startFreq * 10);

      const step = (now: number) => {
        const p = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const current = startFreq + (clampedTarget - startFreq) * eased;
        const detent = Math.round(current * 10);
        if (detent !== lastDetent) {
          lastDetent = detent;
          radioEngine.playTick();
          triggerHaptic('tick');
        }
        setFrequency(current);
        if (p < 1) {
          presetAnimRef.current = window.requestAnimationFrame(step);
        } else {
          setFrequency(clampedTarget);
          presetAnimRef.current = null;
        }
      };

      presetAnimRef.current = window.requestAnimationFrame(step);
    },
    [ensureAudioUnlocked, frequency]
  );

  const handleRulerFreqChange = useCallback((next: number) => {
    if (presetAnimRef.current) {
      window.cancelAnimationFrame(presetAnimRef.current);
      presetAnimRef.current = null;
    }
    setFrequency(next);
  }, []);

  const handleRulerTick = useCallback(() => {
    triggerHaptic('tick');
    radioEngine.playTick();
  }, []);

  const handleToggleMute = () => {
    ensureAudioUnlocked();
    const nextMuted = !muted;
    setMuted(nextMuted);
    radioEngine.setMuted(nextMuted);
    triggerHaptic('light');
  };

  // --- CRT Power-Off / Sleep Easter Egg ---
  const handlePowerOff = useCallback(() => {
    ensureAudioUnlocked();
    triggerHaptic('heavy');
    radioEngine.playPowerOffCrt();
    radioEngine.setPoweredOff(true);
    setDrawerOpen(false);
    setPoweredOff(true);
  }, [ensureAudioUnlocked]);

  const handlePowerOn = useCallback(() => {
    ensureAudioUnlocked();
    triggerHaptic('medium');
    radioEngine.setPoweredOff(false);
    radioEngine.playPowerOnCrt();
    setPoweredOff(false);
    setBooted(false);
  }, [ensureAudioUnlocked]);

  const handleClockPointerDown = () => {
    if (clockHoldTimerRef.current) window.clearTimeout(clockHoldTimerRef.current);
    clockHoldTimerRef.current = window.setTimeout(() => {
      clockHoldTimerRef.current = null;
      handlePowerOff();
    }, 650);
  };

  const handleClockPointerCancel = () => {
    if (clockHoldTimerRef.current) {
      window.clearTimeout(clockHoldTimerRef.current);
      clockHoldTimerRef.current = null;
    }
  };

  // Current displayed monologue line (scrambled when signal < 0.96)
  const rawMonologue =
    metrics.signal < 0.14
      ? '空白频段 · 仅检测到北方工业区夜间电离层底噪'
      : activeStation.monologues[monologueIdx % activeStation.monologues.length];

  const displayedMonologue = useMemo(
    () => scrambleText(rawMonologue, metrics.signal, scrambleTick),
    [rawMonologue, metrics.signal, scrambleTick]
  );

  // --- Long-press 1.2s REC handler ---
  const commitRecording = useCallback(() => {
    triggerHaptic('heavy');
    radioEngine.playRecLatch();

    const newClip: RecordedClip = {
      id: `clip-${Date.now()}`,
      frequency: Number(frequency.toFixed(1)),
      stationName: metrics.isLocked ? activeStation.nameZh : '空频杂波采样',
      timestamp: clock.timeString,
      excerpt: rawMonologue,
    };

    setClips((prev) => [newClip, ...prev]);
    setRecSavedFlash(true);
    window.setTimeout(() => setRecSavedFlash(false), 1600);
  }, [activeStation.nameZh, clock.timeString, frequency, metrics.isLocked, rawMonologue]);

  const stopRecHold = useCallback(() => {
    if (recHoldRafRef.current) {
      window.cancelAnimationFrame(recHoldRafRef.current);
      recHoldRafRef.current = null;
    }
    setRecProgress(0);
  }, []);

  const startRecHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    ensureAudioUnlocked();
    triggerHaptic('light');
    recCompletedRef.current = false;
    recStartTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - recStartTimeRef.current;
      const pct = Math.min(1, elapsed / REC_HOLD_MS);
      setRecProgress(pct);

      if (pct >= 1 && !recCompletedRef.current) {
        recCompletedRef.current = true;
        stopRecHold();
        commitRecording();
        return;
      }

      recHoldRafRef.current = window.requestAnimationFrame(tick);
    };

    recHoldRafRef.current = window.requestAnimationFrame(tick);
  };

  // Viewport touch/pointer parallax interaction
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    ensureAudioUnlocked();
    viewportDragRef.current = { active: true, startX: e.clientX, startY: e.clientY };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (viewportDragRef.current.active) {
      const dx = (e.clientX - viewportDragRef.current.startX) / (rect.width * 0.45);
      const dy = (e.clientY - viewportDragRef.current.startY) / (rect.height * 0.45);
      setParallax({
        x: Math.max(-1, Math.min(1, dx)),
        y: Math.max(-1, Math.min(1, dy)),
      });
    } else if (e.pointerType === 'mouse') {
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 1.1;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 1.1;
      setParallax({
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      });
    }
  };

  const handleViewportPointerEnd = () => {
    viewportDragRef.current.active = false;
    setParallax({ x: 0, y: 0 });
  };

  // Postcard & Archive callbacks
  const handleToggleStamp = (postcardId: string) => {
    ensureAudioUnlocked();
    triggerHaptic('medium');
    radioEngine.playStampThud();
    setStampedIds((prev) =>
      prev.includes(postcardId) ? prev.filter((id) => id !== postcardId) : [...prev, postcardId]
    );
  };

  const handleFlipCard = () => {
    ensureAudioUnlocked();
    triggerHaptic('light');
    radioEngine.playCardFlip();
  };

  const handleJumpFromOtherTab = (targetFreq: number) => {
    setActiveTab('tuner');
    tuneSmoothlyTo(targetFreq);
  };

  const handleBindLocalMp3 = (stationId: string, file: File) => {
    ensureAudioUnlocked();
    const meta = radioEngine.bindStationAudio(stationId, file);
    setBoundFiles((prev) => ({ ...prev, [stationId]: meta.fileName }));
    triggerHaptic('medium');
  };

  const handleClearLocalMp3 = (stationId: string) => {
    radioEngine.clearStationAudio(stationId);
    setBoundFiles((prev) => {
      const next = { ...prev };
      delete next[stationId];
      return next;
    });
    triggerHaptic('light');
  };

  const handleToggleStatic = () => {
    ensureAudioUnlocked();
    const next = !staticEnabled;
    setStaticEnabled(next);
    radioEngine.setStaticEnabled(next);
    triggerHaptic('light');
  };

  const handleVolumeChange = (nextVol: number) => {
    ensureAudioUnlocked();
    setVolume(nextVol);
    radioEngine.setMasterVolume(nextVol);
  };

  const handleSelectTab = (tab: AppTab) => {
    ensureAudioUnlocked();
    triggerHaptic('tick');
    radioEngine.playTick();
    setDrawerOpen(false);
    setActiveTab(tab);
  };

  // Compact signal bar count (0..4)
  const signalBars = metrics.isLocked ? 4 : metrics.signal > 0.65 ? 3 : metrics.signal > 0.35 ? 2 : metrics.signal > 0.12 ? 1 : 0;

  return (
    <div
      className="flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#0A0B0C]"
      onPointerDown={ensureAudioUnlocked}
    >
      {/* Responsive Android Device Frame: Full-bleed on mobile, refined 390×844 metallic frame on desktop */}
      <main
        data-testid="panel94-shell"
        data-station={activeStation.id}
        data-locked={metrics.isLocked ? 'true' : 'false'}
        data-hidden-lock={metrics.isHiddenLock ? 'true' : 'false'}
        className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#111315] text-[#D8D6D0] sm:h-[844px] sm:max-h-[95dvh] sm:w-[390px] sm:border sm:border-[#343A40] sm:shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_0_1px_rgba(216,214,208,0.06)]"
      >
        {/* Subtle industrial top bezel reflection line on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden h-[1px] w-full bg-gradient-to-r from-transparent via-[#D8D6D0]/20 to-transparent sm:block"
        />

        {/* Layer 0: Cold-Boot CRT Ritual */}
        {!booted && !poweredOff && <BootSequence onComplete={() => setBooted(true)} />}

        {/* CRT Power-Off / Sleep Easter Egg Overlay */}
        {poweredOff && <CrtPowerOverlay onWake={handlePowerOn} />}

        {/* Top Minimal Industrial Status Bar */}
        <header className="pt-safe flex h-[44px] shrink-0 items-center justify-between border-b border-[#2C3136] bg-[#111315] px-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 bg-[#E05A2B]" aria-hidden="true" />
            <span className="font-mono-tech text-[11.5px] font-bold tracking-[0.18em] text-[#D8D6D0] whitespace-nowrap">
              PANEL 94
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Live simulated nocturnal broadcast clock (long-press triggers CRT sleep) */}
            <time
              aria-label="电台深夜值班时钟，长按进入显像管休眠"
              title="长按进入显像管关机休眠"
              onPointerDown={handleClockPointerDown}
              onPointerUp={handleClockPointerCancel}
              onPointerLeave={handleClockPointerCancel}
              onPointerCancel={handleClockPointerCancel}
              className="cursor-pointer font-mono-tech text-[10.5px] tracking-[0.1em] text-[#868B90] active:text-[#D8D6D0]"
            >
              {clock.timeString}
            </time>

            {/* Compact real-time signal strength bars */}
            <div
              className="flex items-end gap-[2px] pl-0.5"
              aria-label={`当前信号强度 ${signalBars} 格`}
              title={`Signal ${Math.round(metrics.signal * 100)}%`}
            >
              {[4, 7, 10, 13].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h}px` }}
                  className={`block w-[2.5px] transition-colors ${
                    i < signalBars
                      ? metrics.isLocked
                        ? 'bg-[#E05A2B]'
                        : 'bg-[#D8D6D0]'
                      : 'bg-[#2C3136]'
                  }`}
                />
              ))}
            </div>

            {/* Mute / Audio Unlock Button */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? '取消静音并恢复短波声音' : '静音短波声音'}
              aria-pressed={muted}
              className={`flex h-7 w-7 items-center justify-center border transition-colors focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                muted
                  ? 'border-[#2C3136] bg-[#1B1E21] text-[#868B90]'
                  : 'border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0]'
              }`}
            >
              {muted ? (
                <VolumeX size={13} strokeWidth={1.25} />
              ) : (
                <Volume2 size={13} strokeWidth={1.25} />
              )}
            </button>

            {/* Minimal CRT Power / Sleep Button */}
            <button
              type="button"
              onClick={handlePowerOff}
              data-testid="power-off-button"
              aria-label="显像管关机休眠"
              title="显像管关机休眠"
              className="flex h-7 w-7 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#868B90] transition-colors hover:border-[#E05A2B]/60 hover:text-[#E05A2B] active:border-[#E05A2B] active:text-[#E05A2B] focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
            >
              <Power size={13} strokeWidth={1.25} />
            </button>
          </div>
        </header>

        {/* Active Tab Viewport */}
        {activeTab === 'tuner' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Upper ~58%: Real-Time Canvas Viewport with Parallax Reticle & Anchor Monologue */}
            <section
              aria-label="短波频道实时视口"
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerEnd}
              onPointerLeave={handleViewportPointerEnd}
              className="relative flex-[57] min-h-0 overflow-hidden border-b border-[#2C3136]"
            >
              <RadioVisualizer
                mode={activeStation.id}
                signal={metrics.signal}
                isLocked={metrics.isLocked}
                lockFlashNonce={lockFlashNonce}
                parallaxX={parallax.x}
                parallaxY={parallax.y}
              />

              {/* Foreground glass crosshair reticle shifting slightly opposite to depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 transition-transform duration-150 ease-out"
                style={{
                  transform: `translate3d(${(-parallax.x * 5).toFixed(1)}px, ${(-parallax.y * 4).toFixed(1)}px, 0)`,
                }}
              >
                {/* 4 corner hairline brackets */}
                <span
                  className={`absolute top-0 left-0 h-3 w-3 border-t border-l transition-colors ${
                    metrics.isLocked ? 'border-[#E05A2B]' : 'border-[#868B90]/60'
                  }`}
                />
                <span
                  className={`absolute top-0 right-0 h-3 w-3 border-t border-r transition-colors ${
                    metrics.isLocked ? 'border-[#E05A2B]' : 'border-[#868B90]/60'
                  }`}
                />
                <span
                  className={`absolute bottom-0 left-0 h-3 w-3 border-b border-l transition-colors ${
                    metrics.isLocked ? 'border-[#E05A2B]' : 'border-[#868B90]/60'
                  }`}
                />
                <span
                  className={`absolute right-0 bottom-0 h-3 w-3 border-r border-b transition-colors ${
                    metrics.isLocked ? 'border-[#E05A2B]' : 'border-[#868B90]/60'
                  }`}
                />
              </div>

              {/* Top HUD micro metadata inside viewport */}
              <div className="pointer-events-none absolute inset-x-4 top-3.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] tracking-[0.14em] whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 font-semibold whitespace-nowrap ${
                        metrics.isHiddenLock
                          ? 'border border-[#E05A2B] bg-[#0B0C0E] text-[#E05A2B]'
                          : metrics.isLocked
                            ? 'bg-[#E05A2B] text-[#111315]'
                            : 'bg-[#1B1E21]/90 text-[#868B90]'
                      }`}
                    >
                      {metrics.isHiddenLock
                        ? 'CLASSIFIED'
                        : metrics.isLocked
                          ? 'SIGNAL LOCKED'
                          : 'TUNING NOISE'}
                    </span>
                    <span className="bg-[#111315]/75 px-1.5 py-0.5 text-[#D8D6D0] whitespace-nowrap">
                      {activeStation.channelCode}
                    </span>
                  </div>
                  <p className="mt-1 font-display-ind text-[15px] font-semibold tracking-wider text-[#D8D6D0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {metrics.signal > 0.25 ? activeStation.nameZh : '未锁定空频'}
                    <span className="ml-2 font-mono-tech text-[9.5px] font-normal tracking-[0.14em] text-[#868B90]">
                      {metrics.signal > 0.25 ? activeStation.nameEn : 'STATIC BAND'}
                    </span>
                  </p>
                </div>

                <div className="shrink-0 text-right font-mono-tech text-[9.5px] leading-tight tracking-[0.08em] text-[#D8D6D0]/90">
                  <div className="bg-[#111315]/75 px-1.5 py-0.5 whitespace-nowrap">
                    {activeStation.compactTelemetry}
                  </div>
                  {boundFiles[activeStation.id] && (
                    <div className="mt-1 bg-[#111315]/80 px-1.5 py-0.5 text-[8.5px] text-[#E05A2B] whitespace-nowrap">
                      LOCAL MP3 LOOP
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Viewport Overlay: Live Anchor Monologue (clickable to open Broadcast Drawer) */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#111315] via-[#111315]/88 to-transparent px-4 pt-10 pb-3">
                <button
                  type="button"
                  onClick={() => {
                    ensureAudioUnlocked();
                    triggerHaptic('light');
                    setDrawerOpen(true);
                  }}
                  aria-label="展开当前频道完整夜间广播文稿"
                  className="group w-full text-left focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
                >
                  <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px] tracking-[0.14em] text-[#868B90]">
                    <span>
                      {metrics.isHiddenLock ? 'CIPHER LOG' : 'VOICE LOG'} ·{' '}
                      {String((monologueIdx % activeStation.monologues.length) + 1).padStart(2, '0')}/
                      {String(activeStation.monologues.length).padStart(2, '0')}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#D8D6D0]/80 group-active:text-[#E05A2B]">
                      <span>{metrics.isHiddenLock ? '读取《给守夜人的信》' : '展开文稿'}</span>
                      <ChevronUp size={11} strokeWidth={1.25} />
                    </span>
                  </div>
                  <p
                    data-testid="live-monologue"
                    className="min-h-[42px] font-serif-prose text-[13px] leading-[1.62] text-[#D8D6D0]"
                  >
                    {displayedMonologue}
                  </p>
                </button>
              </div>
            </section>

            {/* Lower ~43% (One-Hand Thumb Zone): Frequency Readout + Mini Spectrum & VU + Physical Ruler + 5 Presets & REC */}
            <section
              aria-label="单手调频操作台"
              className="flex flex-[43] flex-col justify-between bg-[#111315] px-3.5 pt-2 pb-2.5"
            >
              {/* Frequency Giant Display + Mini Audio Spectrum Screen & Compact VU Cluster */}
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span
                    data-testid="frequency-readout"
                    className={`font-mono-tech text-[40px] leading-none font-bold tracking-[-0.04em] transition-colors ${
                      metrics.isHiddenLock ? 'text-[#E05A2B]' : 'text-[#D8D6D0]'
                    }`}
                  >
                    {formatFrequency(frequency)}
                  </span>
                  <span className="font-mono-tech text-[10.5px] font-semibold tracking-[0.16em] text-[#E05A2B]">
                    MHz
                  </span>
                </div>

                {/* Unified Instrument Telemetry Cluster: 16-Band FFT Mini Spectrum + Compact VU Strip */}
                <div className="flex flex-col items-end gap-1">
                  <MiniSpectrum
                    signal={metrics.signal}
                    isHiddenLock={metrics.isHiddenLock}
                  />
                  <VuMeter signal={metrics.signal} compact />
                </div>
              </div>

              {/* Precision Inertia Tuning Ruler */}
              <div className="my-1.5">
                <TuningRuler
                  frequency={frequency}
                  isLocked={metrics.isLocked}
                  onFrequencyChange={handleRulerFreqChange}
                  onTickStep={handleRulerTick}
                  onUserInteract={ensureAudioUnlocked}
                />
              </div>

              {/* 5 Official Quick-Jump Channel Presets (94.0 MHz remains strictly hidden) */}
              <div className="grid grid-cols-5 gap-1">
                {PUBLIC_STATIONS.map((st) => {
                  const isCurrent = Math.abs(frequency - st.frequency) < 0.08;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => tuneSmoothlyTo(st.frequency)}
                      aria-label={`切换至 ${st.frequency.toFixed(1)} 兆赫 ${st.nameZh}`}
                      aria-pressed={isCurrent}
                      className={`flex h-[38px] flex-col items-center justify-center border px-0.5 transition-colors focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                        isCurrent
                          ? 'border-[#E05A2B] bg-[#1B1E21] text-[#D8D6D0]'
                          : 'border-[#2C3136] bg-[#15181B] text-[#868B90] active:border-[#868B90] active:text-[#D8D6D0]'
                      }`}
                    >
                      <span
                        className={`font-mono-tech text-[10.5px] font-semibold leading-none ${
                          isCurrent ? 'text-[#E05A2B]' : 'text-[#D8D6D0]'
                        }`}
                      >
                        {st.frequency.toFixed(1)}
                      </span>
                      <span className="mt-1 text-[9px] leading-none tracking-tight whitespace-nowrap">
                        {st.nameZh}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Thumb Bar: Long-Press 1.2s REC + Expand Full Broadcast Script */}
              <div className="mt-2 grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onPointerDown={startRecHold}
                  onPointerUp={stopRecHold}
                  onPointerLeave={stopRecHold}
                  onPointerCancel={stopRecHold}
                  aria-label="长按 1.2 秒录存当前独白片段"
                  data-testid="rec-hold-button"
                  style={{ touchAction: 'none' }}
                  className="cut-corner-sm relative col-span-7 flex h-[44px] items-center justify-between overflow-hidden border border-[#E05A2B]/80 bg-[#1B1E21] px-3 focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
                >
                  {/* Charge progress bar */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#E05A2B]/30"
                    style={{ width: `${Math.round(recProgress * 100)}%` }}
                  />
                  <div className="relative z-10 flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 ${
                        recProgress > 0 || recSavedFlash
                          ? 'bg-[#E05A2B]'
                          : 'border border-[#E05A2B] bg-[#E05A2B]/40'
                      }`}
                    />
                    <span className="font-mono-tech text-[11px] font-semibold tracking-[0.14em] text-[#D8D6D0] whitespace-nowrap">
                      {recSavedFlash
                        ? '已刻录入箱'
                        : recProgress > 0
                          ? `REC ${Math.round(recProgress * 100)}%`
                          : '长按 REC 录存'}
                    </span>
                  </div>
                  <span className="relative z-10 font-mono-tech text-[9.5px] text-[#868B90]">
                    1.2s
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    ensureAudioUnlocked();
                    triggerHaptic('light');
                    setDrawerOpen(true);
                  }}
                  data-testid="open-script-button"
                  aria-label={
                    metrics.isHiddenLock
                      ? '打开隐藏信件《给守夜人的信》'
                      : '打开完整广播文稿与气象记录'
                  }
                  className={`col-span-5 flex h-[44px] items-center justify-center gap-1 border px-2 font-mono-tech text-[10.5px] tracking-[0.06em] whitespace-nowrap focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                    metrics.isHiddenLock
                      ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0] active:border-[#D8D6D0]'
                  }`}
                >
                  <ChevronUp size={13} strokeWidth={1.25} className="text-[#E05A2B]" />
                  <span>{metrics.isHiddenLock ? '给守夜人的信' : '节目文稿'}</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'postcards' && (
          <PostcardsView
            stampedIds={stampedIds}
            onToggleStamp={handleToggleStamp}
            onFlipCard={handleFlipCard}
            onTuneToFrequency={handleJumpFromOtherTab}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            clips={clips}
            stampedPostcardIds={stampedIds}
            isAudioActive={!muted && (audioUnlocked || metrics.isLocked)}
            activeFrequency={frequency}
            activeStationName={activeStation.nameZh}
            boundFiles={boundFiles}
            staticEnabled={staticEnabled}
            volume={volume}
            onDeleteClip={(id) => {
              triggerHaptic('light');
              setClips((prev) => prev.filter((c) => c.id !== id));
            }}
            onJumpToFrequency={handleJumpFromOtherTab}
            onRemoveStamp={handleToggleStamp}
            onBindLocalMp3={handleBindLocalMp3}
            onClearLocalMp3={handleClearLocalMp3}
            onToggleStatic={handleToggleStatic}
            onVolumeChange={handleVolumeChange}
          />
        )}

        {/* Custom Ultra-Thin Industrial Ruler Bottom Navigation */}
        <BottomNav
          activeTab={activeTab}
          clipBadgeCount={clips.length}
          onSelectTab={handleSelectTab}
        />

        {/* Layer 2: Broadcast Deep-Dive Spring Drawer */}
        <BroadcastDrawer
          open={drawerOpen}
          station={activeStation}
          activeParagraphIndex={monologueIdx % activeStation.paragraphs.length}
          onSelectParagraph={(idx) => setMonologueIdx(idx)}
          onClose={() => setDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
