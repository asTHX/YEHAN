import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, ChevronUp, Power, Clock, BookOpen, Sliders } from 'lucide-react';
import { PUBLIC_STATIONS, STATIONS } from './data/stations';
import {
  ClockMode,
  WORLD_ACT_ORDER,
  WORLD_ACTS,
  WorldActId,
  resolveActFromHour,
} from './data/worldTimeline';
import {
  AudioMixPreset,
  DEFAULT_AUDIO_MIX,
  DutyLogEntry,
  NODE_LORE,
  STATION_PRIMARY_NODE,
  TimeLayer,
  WEATHER_SEEDS,
  WEATHER_SEED_ORDER,
  WORLD_ACT_TO_ACT_ID,
  WeatherSeed,
  getDateWeatherSeed,
} from './data/lore';
import { computeSpatialReception } from './data/cityNodes';
import { CLUE_BY_ID, ClueId } from './data/clues';
import { UserEchoPostcard, formatEchoBroadcastLine } from './data/postcards';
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
import { CityGridView } from './components/CityGridView';
import { PostcardsView } from './components/PostcardsView';
import { ArchiveView, RecordedClip } from './components/ArchiveView';
import { EndingLetterModal } from './components/EndingLetterModal';
import { DutyLogDrawer } from './components/DutyLogDrawer';
import { AppTab, BottomNav } from './components/BottomNav';
import { VuMeter } from './components/VuMeter';
import { MiniSpectrum } from './components/MiniSpectrum';

const STORAGE_CLIPS_KEY = 'panel94_recorded_clips_v1';
const STORAGE_STAMPS_KEY = 'panel94_stamped_postcards_v1';
const STORAGE_CLUES_KEY = 'panel94_discovered_clues_v1';
const STORAGE_ECHOES_KEY = 'panel94_user_echoes_v1';
const STORAGE_MIX_KEY = 'panel94_audio_mix_v1';
const STORAGE_DUTY_LOG_KEY = 'panel94_duty_log_v1';
const STORAGE_WEATHER_KEY = 'panel94_weather_seed_v1';
const STORAGE_TIME_LAYER_KEY = 'panel94_time_layer_v1';

const SEED_CLIPS: RecordedClip[] = [
  {
    id: 'seed-01',
    frequency: 102.8,
    stationName: '熄灯之后',
    timestamp: '03:20:09',
    tapeSide: 'A',
    weatherName: '西北白毛风',
    customNote: '印刷厂旧排班表旁抄下来的频点',
    excerpt:
      '印刷机早就停了，车间里还留着一层厚厚的煤油和旧纸味道。值班老头戴着套袖在账本上勾勾画画，台灯灯罩边沿烤得发黄卷边。',
  },
  {
    id: 'seed-94b',
    frequency: 94.0,
    stationName: '编号站 94.0',
    timestamp: '02:17:04',
    tapeSide: 'B',
    weatherName: '干冷晴冻',
    customNote: '原速听不清，老郑说要切 0.5x 慢放',
    excerpt:
      '··· ─ ─ ··· 0407 / 1119 / 0420 / 4073 / 0094 · 楼顶私改短波中继台，02:17 弱信号载波。',
  },
];

function loadStorageArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function loadStorageObject<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

function loadStorageString<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw && (allowed as readonly string[]).includes(raw)) {
      return raw as T;
    }
    return fallback;
  } catch {
    return fallback;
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
  const [signOffLabel, setSignOffLabel] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('tuner');
  const [frequency, setFrequency] = useState<number>(88.6);
  const [muted, setMuted] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [staticEnabled, setStaticEnabled] = useState<boolean>(true);
  const [boundFiles, setBoundFiles] = useState<Record<string, string>>({});

  // Unified World State: 3-Act Clock + Dual-Layer Timeline + 4-Weather Seed + 3-Layer Audio Mix
  const [clockMode, setClockMode] = useState<ClockMode>('act2');
  const [timelineMenuOpen, setTimelineMenuOpen] = useState<boolean>(false);
  const [timeLayer, setTimeLayer] = useState<TimeLayer>(() =>
    loadStorageString<TimeLayer>(STORAGE_TIME_LAYER_KEY, ['LIVE', 'ARCHIVE'], 'LIVE')
  );
  const [weatherSeed, setWeatherSeed] = useState<WeatherSeed>(() =>
    loadStorageString<WeatherSeed>(STORAGE_WEATHER_KEY, WEATHER_SEED_ORDER, getDateWeatherSeed())
  );
  const [narrowbandNR, setNarrowbandNR] = useState<number>(0.18);
  const nrClueAwardedRef = useRef<boolean>(false);
  const [audioMix, setAudioMix] = useState<AudioMixPreset>(() =>
    loadStorageObject<AudioMixPreset>(STORAGE_MIX_KEY, DEFAULT_AUDIO_MIX)
  );
  const [signOffCountdownSec, setSignOffCountdownSec] = useState<number | null>(null);
  const [dutyLogOpen, setDutyLogOpen] = useState<boolean>(false);
  const [dutyLog, setDutyLog] = useState<DutyLogEntry[]>(() =>
    loadStorageArray<DutyLogEntry>(STORAGE_DUTY_LOG_KEY, [])
  );

  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const clockHoldTimerRef = useRef<number | null>(null);
  const clockDidLongPressRef = useRef<boolean>(false);

  // City Grid Spatial Listener position (defaults to PANEL 94 Tower)
  const [listenerPos, setListenerPos] = useState<{ x: number; y: number }>({ x: 0.48, y: 0.44 });
  const [focusedPostcardId, setFocusedPostcardId] = useState<string | null>(null);

  // Cross-frequency Mystery Clues, Ending Letter Modal & Toast
  const [discoveredClues, setDiscoveredClues] = useState<ClueId[]>(() =>
    loadStorageArray<ClueId>(STORAGE_CLUES_KEY, [])
  );
  const [endingLetterOpen, setEndingLetterOpen] = useState<boolean>(false);
  const [clueToast, setClueToast] = useState<{ title: string; subtitle: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Anonymous Echo Postcards / Personal Night-Shift QSL Cards submitted by user
  const [userEchoes, setUserEchoes] = useState<UserEchoPostcard[]>(() =>
    loadStorageArray<UserEchoPostcard>(STORAGE_ECHOES_KEY, [])
  );

  // Monologue rotation & Broadcast Drawer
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

  // Archive data (ensure Side B 94.0 weak-signal tape exists on fresh load)
  const [clips, setClips] = useState<RecordedClip[]>(() => {
    const loaded = loadStorageArray<RecordedClip>(STORAGE_CLIPS_KEY, SEED_CLIPS);
    const hasSideB = loaded.some((c) => c.tapeSide === 'B');
    return hasSideB ? loaded : [...loaded, SEED_CLIPS[1]];
  });
  const [stampedIds, setStampedIds] = useState<string[]>(() =>
    loadStorageArray<string>(STORAGE_STAMPS_KEY, [])
  );

  // Long-press 1.2s REC button state
  const [recProgress, setRecProgress] = useState<number>(0);
  const [recSavedFlash, setRecSavedFlash] = useState<boolean>(false);
  const recHoldRafRef = useRef<number | null>(null);
  const recStartTimeRef = useRef<number>(0);
  const recCompletedRef = useRef<boolean>(false);

  // Preset smooth glide animation ref
  const presetAnimRef = useRef<number | null>(null);

  const autoClock = useMemo(() => formatNocturnalClock(nowDate), [nowDate]);
  const worldAct: WorldActId = useMemo(() => {
    if (clockMode !== 'auto') return clockMode;
    const autoHour = Number(autoClock.timeString.slice(0, 2));
    return resolveActFromHour(autoHour);
  }, [clockMode, autoClock.timeString]);

  const actCfg = WORLD_ACTS[worldAct];

  // Live clock display anchored to active act (or natural auto time)
  const displayTimeString = useMemo(() => {
    const secs = String(nowDate.getSeconds()).padStart(2, '0');
    if (clockMode === 'auto') {
      return autoClock.timeString;
    }
    const hh = String(actCfg.baseHour).padStart(2, '0');
    const mm = String(actCfg.baseMinute).padStart(2, '0');
    return `${hh}:${mm}:${secs}`;
  }, [clockMode, autoClock.timeString, actCfg.baseHour, actCfg.baseMinute, nowDate]);

  const metrics = useMemo(() => computeSignalMetrics(frequency, STATIONS), [frequency]);
  const activeStation = metrics.nearestStation ?? STATIONS[0];
  const spatialReception = useMemo(() => computeSpatialReception(listenerPos), [listenerPos]);
  const actDispatch = actCfg.dispatches[activeStation.id];
  const allCluesSolved = discoveredClues.length >= 5;
  const activeActId = WORLD_ACT_TO_ACT_ID[worldAct];
  const primaryNode = NODE_LORE[STATION_PRIMARY_NODE[activeStation.id]];
  const weatherMeta = WEATHER_SEEDS[weatherSeed];
  const nearSecret94 = Math.abs(frequency - 94.0) <= 0.45;

  // Build active rolling monologues:
  // 1) Lead with authoritative verbatim NODE_LORE act script
  // 2) In ARCHIVE layer, weave in verbatim 2006 red/blue annotation
  // 3) Inject user personal night-shift QSL record into ACT_III (and 88.6 / 102.8)
  const activeMonologues = useMemo(() => {
    const base: string[] = [primaryNode.acts[activeActId]];
    if (timeLayer === 'ARCHIVE') {
      base.push(`【旧档 2006 补注】${primaryNode.archiveNote2006}`);
    }
    actDispatch.monologues.forEach((line) => {
      if (!base.includes(line)) base.push(line);
    });
    if (
      userEchoes.length > 0 &&
      (worldAct === 'act3' || activeStation.id === 'night-shift' || activeStation.id === 'after-lights')
    ) {
      const echoBroadcast = formatEchoBroadcastLine(userEchoes[0]);
      base.splice(1, 0, echoBroadcast);
    }
    return base;
  }, [primaryNode, activeActId, timeLayer, actDispatch.monologues, userEchoes, worldAct, activeStation.id]);

  // Persist user collections & state to localStorage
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

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CLUES_KEY, JSON.stringify(discoveredClues));
    } catch {
      // Ignore storage quota errors
    }
  }, [discoveredClues]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ECHOES_KEY, JSON.stringify(userEchoes));
    } catch {
      // Ignore storage quota errors
    }
  }, [userEchoes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DUTY_LOG_KEY, JSON.stringify(dutyLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [dutyLog]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_WEATHER_KEY, weatherSeed);
    } catch {
      // Ignore storage quota errors
    }
  }, [weatherSeed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TIME_LAYER_KEY, timeLayer);
    } catch {
      // Ignore storage quota errors
    }
  }, [timeLayer]);

  // Clean up timers & audio engine on unmount
  useEffect(() => {
    return () => {
      if (presetAnimRef.current) window.cancelAnimationFrame(presetAnimRef.current);
      if (recHoldRafRef.current) window.cancelAnimationFrame(recHoldRafRef.current);
      if (clockHoldTimerRef.current) window.clearTimeout(clockHoldTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      radioEngine.dispose();
    };
  }, []);

  const ensureAudioUnlocked = useCallback(() => {
    if (!radioEngine.isUnlocked()) {
      radioEngine.unlock();
      radioEngine.setAudioMix(audioMix);
      radioEngine.setWeatherSeed(weatherSeed);
      radioEngine.setNarrowbandFilter(narrowbandNR);
      setAudioUnlocked(true);
    }
  }, [audioMix, weatherSeed, narrowbandNR]);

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

  // Sync Three-Act state to audio engine (94.0 MHz 02:17 broadcast gate)
  useEffect(() => {
    radioEngine.setWorldAct(worldAct);
    setMonologueIdx(0);
  }, [worldAct]);

  // Sync 4-weather seed, 3-layer mix, and narrowband NR filter into audio engine
  useEffect(() => {
    radioEngine.setWeatherSeed(weatherSeed);
  }, [weatherSeed]);

  useEffect(() => {
    radioEngine.setAudioMix(audioMix);
  }, [audioMix]);

  useEffect(() => {
    radioEngine.setNarrowbandFilter(narrowbandNR);
  }, [narrowbandNR]);

  // Sync City Grid spatial proximity & 50Hz thermal plant hum into audio engine
  useEffect(() => {
    const stationSpatial = spatialReception.stationStrengths[activeStation.id] ?? 0.8;
    radioEngine.setSpatialProfile(stationSpatial, spatialReception.thermalHum);
  }, [spatialReception, activeStation.id]);

  // Attenuate static/hiss >= 85% and silence heterodyne when off TUNER
  useEffect(() => {
    radioEngine.setBackgroundTabMode(activeTab !== 'tuner');
  }, [activeTab]);

  // Nocturnal clock (1s tick)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowDate(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Rotate anchor monologue sentence every 7.5 seconds when locked
  useEffect(() => {
    if (!metrics.isLocked) return;
    const id = window.setInterval(() => {
      setMonologueIdx((prev) => (prev + 1) % activeMonologues.length);
    }, 7500);
    return () => window.clearInterval(id);
  }, [metrics.isLocked, activeMonologues.length, activeStation.id, worldAct]);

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

  // Clue discovery handler with chime + toast + persistence
  const handleDiscoverClue = useCallback(
    (clueId: ClueId, sourceLabel: string) => {
      ensureAudioUnlocked();
      const def = CLUE_BY_ID[clueId];
      setDiscoveredClues((prev) => {
        const already = prev.includes(clueId);
        if (!already) {
          triggerHaptic('heavy');
          radioEngine.playClueUnlockChime();
        } else {
          triggerHaptic('light');
        }
        const nextCount = already ? prev.length : prev.length + 1;
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        setClueToast({
          title: already
            ? `已收录卷宗 · ${def.code}（${def.shortLabel}）`
            : `新线索入卷 [${nextCount}/5] · ${def.code}（${def.shortLabel}）`,
          subtitle: nextCount >= 5 ? '五组电文已全解译！前往录存箱开启 1999 年退信' : sourceLabel,
        });
        toastTimerRef.current = window.setTimeout(() => setClueToast(null), 3800);
        return already ? prev : [...prev, clueId];
      });
    },
    [ensureAudioUnlocked]
  );

  // Submit Anonymous Echo Postcard -> persist & immediately queue into 88.6 / 102.8 broadcast
  const handleSubmitEcho = useCallback(
    (echoInput: Omit<UserEchoPostcard, 'id' | 'createdAt'>) => {
      ensureAudioUnlocked();
      triggerHaptic('heavy');
      radioEngine.playStampThud();
      const created: UserEchoPostcard = {
        ...echoInput,
        id: `echo-${Date.now()}`,
        createdAt: `${actCfg.timeLabel} · ${actCfg.titleZh}`,
      };
      setUserEchoes((prev) => [created, ...prev]);
      // Queue monologueIdx to 1 so when user tunes back to 88.6 or 102.8, their echo response plays immediately!
      setMonologueIdx(1);
    },
    [ensureAudioUnlocked, actCfg.timeLabel, actCfg.titleZh]
  );

  // Smoothly animate dial to a preset frequency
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
      radioEngine.setTuningActive(true);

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
          radioEngine.setTuningActive(false);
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

  const handleRulerTuningActive = useCallback((active: boolean) => {
    radioEngine.setTuningActive(active);
  }, []);

  const handleToggleMute = () => {
    ensureAudioUnlocked();
    const nextMuted = !muted;
    setMuted(nextMuted);
    radioEngine.setMuted(nextMuted);
    triggerHaptic('light');
  };

  // --- CRT Power-Off / Sleep & 05:00 Sign-Off Ritual ---
  const handlePowerOff = useCallback(
    (customReason?: string) => {
      ensureAudioUnlocked();
      triggerHaptic('heavy');
      if (customReason) {
        radioEngine.playSignOffRelay();
      } else {
        radioEngine.playPowerOffCrt();
      }
      radioEngine.setPoweredOff(true);
      setSignOffLabel(customReason ?? null);
      setSignOffCountdownSec(null);
      setDrawerOpen(false);
      setDutyLogOpen(false);
      setTimelineMenuOpen(false);
      setPoweredOff(true);
    },
    [ensureAudioUnlocked]
  );

  const handleTriggerSignOffNow = useCallback(() => {
    handlePowerOff('05:00 落闸收台 · 继电器已断开 · 轻触屏幕重新开机');
  }, [handlePowerOff]);

  // 05:00 sign-off countdown timer
  useEffect(() => {
    if (signOffCountdownSec === null) return;
    if (signOffCountdownSec <= 0) {
      handleTriggerSignOffNow();
      return;
    }
    const id = window.setInterval(() => {
      setSignOffCountdownSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [signOffCountdownSec, handleTriggerSignOffNow]);

  // Auto-unlock CLUE-05 (0094) when narrowband NR filter isolates 94.0 MHz signal cleanly
  useEffect(() => {
    if (metrics.isHiddenLock && narrowbandNR >= 0.72) {
      if (!nrClueAwardedRef.current && !discoveredClues.includes('CLUE-05')) {
        nrClueAwardedRef.current = true;
        handleDiscoverClue('CLUE-05', '94.0 MHz 窄带滤波 NR 滤除杂波 · PANEL 0094 在线');
      }
    } else if (!metrics.isHiddenLock) {
      nrClueAwardedRef.current = false;
    }
  }, [metrics.isHiddenLock, narrowbandNR, discoveredClues, handleDiscoverClue]);

  const handlePowerOn = useCallback(() => {
    ensureAudioUnlocked();
    triggerHaptic('medium');
    radioEngine.setPoweredOff(false);
    radioEngine.playPowerOnCrt();
    setSignOffLabel(null);
    setPoweredOff(false);
    setBooted(false);
  }, [ensureAudioUnlocked]);

  // Top Clock: short tap toggles Three-Act Timeline Bar; long-press triggers CRT sleep!
  const handleClockPointerDown = () => {
    clockDidLongPressRef.current = false;
    if (clockHoldTimerRef.current) window.clearTimeout(clockHoldTimerRef.current);
    clockHoldTimerRef.current = window.setTimeout(() => {
      clockHoldTimerRef.current = null;
      clockDidLongPressRef.current = true;
      handlePowerOff();
    }, 650);
  };

  const handleClockPointerUp = () => {
    if (clockHoldTimerRef.current) {
      window.clearTimeout(clockHoldTimerRef.current);
      clockHoldTimerRef.current = null;
    }
    if (!clockDidLongPressRef.current) {
      ensureAudioUnlocked();
      triggerHaptic('tick');
      radioEngine.playTick();
      setTimelineMenuOpen((prev) => !prev);
    }
  };

  const handleClockPointerCancel = () => {
    if (clockHoldTimerRef.current) {
      window.clearTimeout(clockHoldTimerRef.current);
      clockHoldTimerRef.current = null;
    }
  };

  const handleSelectClockMode = (mode: ClockMode) => {
    ensureAudioUnlocked();
    triggerHaptic('light');
    radioEngine.playTick();
    setClockMode(mode);
    setTimelineMenuOpen(false);
  };

  // Current displayed monologue line (scrambled when signal < 0.96)
  const rawMonologue =
    metrics.signal < 0.14
      ? '空白频段 · 仅检测到北方工业区夜间电离层底噪'
      : activeMonologues[monologueIdx % activeMonologues.length];

  const displayedMonologue = useMemo(
    () => scrambleText(rawMonologue, metrics.signal, scrambleTick),
    [rawMonologue, metrics.signal, scrambleTick]
  );

  // --- Long-press 1.2s REC handler ---
  const commitRecording = useCallback(() => {
    triggerHaptic('heavy');
    radioEngine.playRecLatch();

    const is94 = Math.abs(frequency - 94.0) < 0.15;
    const newClip: RecordedClip = {
      id: `clip-${Date.now()}`,
      frequency: Number(frequency.toFixed(1)),
      stationName: metrics.isLocked ? activeStation.nameZh : '空频杂波采样',
      timestamp: displayTimeString,
      tapeSide: is94 ? 'B' : 'A',
      weatherName: weatherMeta.nameZh,
      excerpt: rawMonologue,
    };

    setClips((prev) => [newClip, ...prev]);
    setRecSavedFlash(true);
    window.setTimeout(() => setRecSavedFlash(false), 1600);
  }, [activeStation.nameZh, displayTimeString, frequency, metrics.isLocked, rawMonologue, weatherMeta.nameZh]);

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
    setTimelineMenuOpen(false);
    tuneSmoothlyTo(targetFreq);
  };

  const handleOpenPostcardFromGrid = (postcardId: string) => {
    ensureAudioUnlocked();
    triggerHaptic('tick');
    setFocusedPostcardId(postcardId);
    setActiveTab('postcards');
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

  const handleAudioMixChange = (nextMix: AudioMixPreset) => {
    ensureAudioUnlocked();
    setAudioMix(nextMix);
    radioEngine.setAudioMix(nextMix);
  };

  const handleSaveMixPreset = () => {
    ensureAudioUnlocked();
    triggerHaptic('medium');
    radioEngine.playStampThud();
    try {
      window.localStorage.setItem(STORAGE_MIX_KEY, JSON.stringify(audioMix));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleUpdateClipNote = (clipId: string, note: string) => {
    setClips((prev) => prev.map((c) => (c.id === clipId ? { ...c, customNote: note } : c)));
  };

  const handleStampDutyLog = () => {
    ensureAudioUnlocked();
    triggerHaptic('heavy');
    radioEngine.playStampThud();
    const d = new Date();
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')} ${actCfg.timeLabel}`;
    const entry: DutyLogEntry = {
      id: `duty-${Date.now()}`,
      dateStr,
      actId: activeActId,
      weather: weatherSeed,
      mainStationFreq: Number(frequency.toFixed(1)),
      mainStationName: activeStation.nameZh,
      stampCode: `P94-${String(dutyLog.length + 1).padStart(2, '0')}`,
    };
    setDutyLog((prev) => [entry, ...prev]);
  };

  const handleSelectTab = (tab: AppTab) => {
    ensureAudioUnlocked();
    triggerHaptic('tick');
    radioEngine.playTick();
    setDrawerOpen(false);
    setDutyLogOpen(false);
    setTimelineMenuOpen(false);
    setActiveTab(tab);
  };

  // Compact signal bar count (0..4)
  const signalBars = metrics.isLocked
    ? 4
    : metrics.signal > 0.65
      ? 3
      : metrics.signal > 0.35
        ? 2
        : metrics.signal > 0.12
          ? 1
          : 0;

  return (
    <div
      className="flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#0A0B0C]"
      onPointerDown={ensureAudioUnlocked}
    >
      {/* Responsive Android Device Frame */}
      <main
        data-testid="panel94-shell"
        data-station={activeStation.id}
        data-act={worldAct}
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
        {poweredOff && <CrtPowerOverlay onWake={handlePowerOn} signOffLabel={signOffLabel} />}

        {/* Top Minimal Industrial Status Bar with Interactive 3-Act Clock & Duty Log */}
        <header className="pt-safe relative z-30 flex h-[44px] shrink-0 items-center justify-between border-b border-[#2C3136] bg-[#111315] px-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-block h-2 w-2 shrink-0 bg-[#E05A2B]" aria-hidden="true" />
            <span className="font-mono-tech text-[10.5px] font-bold tracking-[0.14em] text-[#D8D6D0] whitespace-nowrap">
              PANEL 94
            </span>
            {timeLayer === 'ARCHIVE' && (
              <span className="bg-[#E05A2B]/18 px-1 py-0.5 font-mono-tech text-[8px] font-semibold text-[#E05A2B] whitespace-nowrap">
                旧档
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Interactive Three-Act Clock + Weather + Dual-Layer Switcher Trigger */}
            <button
              type="button"
              data-testid="clock-act-toggle"
              aria-label={`当前时段 ${actCfg.timeLabel} ${actCfg.titleZh}，轻触展开时段、旧档与气象开关，长按显像管休眠`}
              aria-expanded={timelineMenuOpen}
              title="轻触展开三幕 / 旧档 / 气象开关 · 长按休眠"
              onPointerDown={handleClockPointerDown}
              onPointerUp={handleClockPointerUp}
              onPointerLeave={handleClockPointerCancel}
              onPointerCancel={handleClockPointerCancel}
              className={`flex h-7 items-center gap-1 border px-1.5 font-mono-tech text-[9.5px] tracking-[0.04em] transition-colors ${
                timelineMenuOpen
                  ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#ECEAE4]'
                  : 'border-[#2C3136] bg-[#16191D] text-[#C8CBCF] active:border-[#E05A2B]'
              }`}
            >
              <Clock size={10} strokeWidth={1.25} className="shrink-0 text-[#E05A2B]" />
              <span>{displayTimeString}</span>
              <span className="text-[8.5px] text-[#E05A2B]">{actCfg.titleZh}</span>
            </button>

            {/* Minimal Duty Log Book Button */}
            <button
              type="button"
              data-testid="duty-log-button"
              onClick={() => {
                ensureAudioUnlocked();
                triggerHaptic('light');
                setTimelineMenuOpen(false);
                setDutyLogOpen(true);
              }}
              aria-label="打开值班簿"
              title="值班簿签章"
              className="flex h-7 w-7 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0] active:border-[#E05A2B] active:text-[#E05A2B]"
            >
              <BookOpen size={12} strokeWidth={1.25} />
            </button>

            {/* Compact real-time signal strength bars */}
            <div
              className="flex items-end gap-[2px] px-0.5"
              aria-label={`当前信号强度 ${signalBars} 格`}
              title={`Signal ${Math.round(metrics.signal * 100)}%`}
            >
              {[4, 7, 10, 13].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h}px` }}
                  className={`block w-[2px] transition-colors ${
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
                <VolumeX size={12} strokeWidth={1.25} />
              ) : (
                <Volume2 size={12} strokeWidth={1.25} />
              )}
            </button>

            {/* Minimal CRT Power / Sleep Button */}
            <button
              type="button"
              onClick={() => handlePowerOff()}
              data-testid="power-off-button"
              aria-label="显像管关机休眠"
              title="显像管关机休眠"
              className="flex h-7 w-7 items-center justify-center border border-[#2C3136] bg-[#1B1E21] text-[#868B90] transition-colors hover:border-[#E05A2B]/60 hover:text-[#E05A2B] active:border-[#E05A2B] active:text-[#E05A2B] focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
            >
              <Power size={12} strokeWidth={1.25} />
            </button>
          </div>
        </header>

        {/* Collapsible World Control Strip: 3-Act Timeline + Dual-Layer (LIVE/ARCHIVE) + 4-Weather Seed */}
        {timelineMenuOpen && (
          <div
            data-testid="timeline-act-bar"
            className="relative z-30 shrink-0 space-y-2.5 border-b border-[#E05A2B]/55 bg-[#15181C] px-3 py-2.5"
          >
            {/* Row 1: Three-Act Timeline */}
            <div>
              <div className="mb-1 flex items-center justify-between font-mono-tech text-[8.5px] tracking-[0.1em] text-[#868B90]">
                <span>流动的深夜三幕 · TIMELINE</span>
                <span className="text-[#D8D6D0]">
                  {(actCfg.tempC + weatherMeta.tempOffsetC * 0.45).toFixed(1)}°C · {weatherMeta.nameZh}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {WORLD_ACT_ORDER.map((actId) => {
                  const item = WORLD_ACTS[actId];
                  const selected = clockMode === actId;
                  return (
                    <button
                      key={actId}
                      type="button"
                      data-testid={`select-${actId}`}
                      onClick={() => handleSelectClockMode(actId)}
                      className={`flex h-11 flex-col items-center justify-center border font-mono-tech transition-colors ${
                        selected
                          ? 'border-[#E05A2B] bg-[#E05A2B]/18 text-[#F2EFE9]'
                          : 'border-[#2C3136] bg-[#111315] text-[#868B90] active:text-[#D8D6D0]'
                      }`}
                    >
                      <span className={`text-[10px] font-bold ${selected ? 'text-[#E05A2B]' : 'text-[#D8D6D0]'}`}>
                        {item.timeLabel}
                      </span>
                      <span className="mt-0.5 text-[8.5px]">{item.titleZh}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectClockMode('auto')}
                  className={`flex h-11 flex-col items-center justify-center border font-mono-tech transition-colors ${
                    clockMode === 'auto'
                      ? 'border-[#E05A2B] bg-[#E05A2B]/18 text-[#F2EFE9]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90] active:text-[#D8D6D0]'
                  }`}
                >
                  <span className={`text-[10px] font-bold ${clockMode === 'auto' ? 'text-[#E05A2B]' : 'text-[#D8D6D0]'}`}>
                    AUTO
                  </span>
                  <span className="mt-0.5 text-[8.5px]">自然推进</span>
                </button>
              </div>
            </div>

            {/* Row 2: Dual-Layer Physical Toggle (LIVE vs ARCHIVE 1999·2006) */}
            <div>
              <div className="mb-1 flex items-center justify-between font-mono-tech text-[8.5px] tracking-[0.1em] text-[#868B90]">
                <span>双层时间轴 · TIME LAYER</span>
                <span className={timeLayer === 'ARCHIVE' ? 'text-[#E05A2B]' : 'text-[#868B90]'}>
                  {timeLayer === 'ARCHIVE' ? '旧磁带颗粒 + 2006 红蓝批注' : '今夜实况广播'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="layer-toggle-live"
                  onClick={() => {
                    radioEngine.playTick();
                    setTimeLayer('LIVE');
                  }}
                  className={`flex h-10 items-center justify-center gap-1.5 border font-mono-tech text-[10px] font-semibold ${
                    timeLayer === 'LIVE'
                      ? 'border-[#D8D6D0] bg-[#D8D6D0] text-[#111315]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                  }`}
                >
                  <span>今夜实时 · LIVE</span>
                </button>
                <button
                  type="button"
                  data-testid="layer-toggle-archive"
                  onClick={() => {
                    radioEngine.playTick();
                    setTimeLayer('ARCHIVE');
                  }}
                  className={`flex h-10 items-center justify-center gap-1.5 border font-mono-tech text-[10px] font-semibold ${
                    timeLayer === 'ARCHIVE'
                      ? 'border-[#E05A2B] bg-[#E05A2B]/20 text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                  }`}
                >
                  <span>旧档回放 · 1999·2006</span>
                </button>
              </div>
            </div>

            {/* Row 3: 4 Northern Winter Weather Seeds */}
            <div>
              <div className="mb-1 flex items-center justify-between font-mono-tech text-[8.5px] tracking-[0.1em] text-[#868B90]">
                <span>今夜气象种子 · WEATHER SEED</span>
                <span className="truncate pl-2 text-[#B8BDC2]">{weatherMeta.tempRange}</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {WEATHER_SEED_ORDER.map((seed) => {
                  const cfg = WEATHER_SEEDS[seed];
                  const active = weatherSeed === seed;
                  return (
                    <button
                      key={seed}
                      type="button"
                      data-testid={`weather-${seed}`}
                      onClick={() => {
                        radioEngine.playTick();
                        setWeatherSeed(seed);
                      }}
                      className={`flex h-10 items-center justify-center border px-1 font-mono-tech text-[9.5px] transition-colors ${
                        active
                          ? 'border-[#E05A2B] bg-[#E05A2B]/18 font-semibold text-[#F2EFE9]'
                          : 'border-[#2C3136] bg-[#111315] text-[#868B90]'
                      }`}
                    >
                      {cfg.nameZh}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Clue Unlocked Toast Overlay */}
        {clueToast && (
          <div
            data-testid="clue-toast"
            className="pointer-events-none absolute inset-x-3 top-[52px] z-50 border border-[#E05A2B] bg-[#141110]/96 px-3 py-2 shadow-[0_12px_30px_rgba(0,0,0,0.85)]"
          >
            <div className="font-mono-tech text-[10px] font-semibold tracking-[0.08em] text-[#E05A2B]">
              {clueToast.title}
            </div>
            <div className="mt-0.5 font-serif-prose text-[11px] text-[#ECEAE4]">
              {clueToast.subtitle}
            </div>
          </div>
        )}

        {/* Active Tab Viewport */}
        {activeTab === 'tuner' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Upper ~55%: Real-Time Canvas Viewport with Three-Act Atmosphere & Anchor Monologue */}
            <section
              aria-label="短波频道实时视口"
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerEnd}
              onPointerLeave={handleViewportPointerEnd}
              className="relative flex-[55] min-h-0 overflow-hidden border-b border-[#2C3136]"
            >
              <RadioVisualizer
                mode={activeStation.id}
                signal={metrics.signal}
                isLocked={metrics.isLocked}
                lockFlashNonce={lockFlashNonce}
                parallaxX={parallax.x}
                parallaxY={parallax.y}
                worldAct={worldAct}
                weatherSeed={weatherSeed}
                timeLayer={timeLayer}
                narrowbandNR={narrowbandNR}
                allCluesSolved={allCluesSolved}
              />

              {/* Foreground glass crosshair reticle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 transition-transform duration-150 ease-out"
                style={{
                  transform: `translate3d(${(-parallax.x * 5).toFixed(1)}px, ${(-parallax.y * 4).toFixed(1)}px, 0)`,
                }}
              >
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
                        ? allCluesSolved
                          ? 'DECRYPTED'
                          : 'CLASSIFIED'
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
                  <div className="bg-[#111315]/80 px-1.5 py-0.5 whitespace-nowrap">
                    {actDispatch.compactTelemetry}
                  </div>
                  {boundFiles[activeStation.id] && (
                    <div className="mt-1 bg-[#111315]/80 px-1.5 py-0.5 text-[8.5px] text-[#E05A2B] whitespace-nowrap">
                      LOCAL MP3 LOOP
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Viewport Overlay: 94.0 MHz Narrowband BW/NR Filter + Live Act Anchor Monologue */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#111315] via-[#111315]/90 to-transparent px-4 pt-8 pb-3">
                {nearSecret94 && (
                  <div
                    data-testid="narrowband-nr-strip"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="mb-2 flex items-center gap-2 border border-[#E05A2B]/65 bg-[#0C0E10]/92 px-2.5 py-1.5"
                  >
                    <Sliders size={11} strokeWidth={1.5} className="shrink-0 text-[#E05A2B]" />
                    <span className="shrink-0 font-mono-tech text-[9px] font-semibold text-[#E05A2B]">
                      BW/NR
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={narrowbandNR}
                      data-testid="narrowband-nr-slider"
                      aria-label="94.0 MHz 窄带滤波降噪旋钮"
                      onChange={(e) => setNarrowbandNR(Number(e.target.value))}
                      className="p94-slider h-1.5 min-w-0 flex-1"
                    />
                    <span className="shrink-0 font-mono-tech text-[9px] text-[#ECEAE4]">
                      {Math.round(narrowbandNR * 100)}%
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    ensureAudioUnlocked();
                    triggerHaptic('light');
                    setDrawerOpen(true);
                  }}
                  aria-label="展开当前频道完整夜间广播卷宗"
                  className="group w-full text-left focus-visible:outline-1 focus-visible:outline-[#E05A2B]"
                >
                  <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px] tracking-[0.14em] text-[#868B90]">
                    <span>
                      {actCfg.actCode} · {weatherMeta.nameZh} ·{' '}
                      {String((monologueIdx % activeMonologues.length) + 1).padStart(2, '0')}/
                      {String(activeMonologues.length).padStart(2, '0')}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#D8D6D0]/85 group-active:text-[#E05A2B]">
                      <span>
                        {metrics.isHiddenLock
                          ? allCluesSolved
                            ? '开启 1999 档案袋'
                            : '展开暗频热敏卷宗'
                          : '展开值班热敏单'}
                      </span>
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

            {/* Lower ~45% (One-Hand Thumb Zone) */}
            <section
              aria-label="单手调频操作台"
              className="flex flex-[45] flex-col justify-between bg-[#111315] px-3.5 pt-2 pb-2.5"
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

                {/* Unified Instrument Telemetry Cluster */}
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
                  onTuningActiveChange={handleRulerTuningActive}
                />
              </div>

              {/* 5 Official Quick-Jump Channel Presets (94.0 remains hidden) */}
              <div className="grid grid-cols-5 gap-1.5">
                {PUBLIC_STATIONS.map((st) => {
                  const isCurrent = Math.abs(frequency - st.frequency) < 0.08;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => tuneSmoothlyTo(st.frequency)}
                      aria-label={`切换至 ${st.frequency.toFixed(1)} 兆赫 ${st.nameZh}`}
                      aria-pressed={isCurrent}
                      className={`relative flex h-[46px] flex-col items-center justify-center overflow-hidden border px-0.5 transition-colors focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                        isCurrent
                          ? 'border-[#E05A2B] bg-[#202428] text-[#F2EFE9]'
                          : 'border-[#32383F] bg-[#16191D] text-[#C4C8CC] active:border-[#868B90] active:text-[#F2EFE9]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-[2px] ${
                          isCurrent ? 'bg-[#E05A2B]' : 'bg-transparent'
                        }`}
                      />
                      <span
                        className={`font-mono-tech text-[11.5px] font-bold leading-none tracking-[-0.02em] ${
                          isCurrent ? 'text-[#E05A2B]' : 'text-[#ECEAE4]'
                        }`}
                      >
                        {st.frequency.toFixed(1)}
                      </span>
                      <span
                        className={`mt-1.5 text-[10.5px] leading-none font-medium tracking-tight whitespace-nowrap ${
                          isCurrent ? 'text-[#F2EFE9]' : 'text-[#AEB3B8]'
                        }`}
                      >
                        {st.nameZh}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Thumb Bar: Long-Press 1.2s REC + Open Documentary Broadcast Drawer */}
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
                  aria-label="打开完整广播卷宗与气象折线图"
                  className={`col-span-5 flex h-[44px] items-center justify-center gap-1 border px-2 font-mono-tech text-[10.5px] tracking-[0.06em] whitespace-nowrap focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                    metrics.isHiddenLock
                      ? 'border-[#E05A2B] bg-[#E05A2B]/15 text-[#E05A2B]'
                      : 'border-[#2C3136] bg-[#1B1E21] text-[#D8D6D0] active:border-[#D8D6D0]'
                  }`}
                >
                  <ChevronUp size={13} strokeWidth={1.25} className="text-[#E05A2B]" />
                  <span>{metrics.isHiddenLock ? '94.0 卷宗' : '节目卷宗'}</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'grid' && (
          <CityGridView
            listenerPos={listenerPos}
            worldAct={worldAct}
            timeLayer={timeLayer}
            discoveredClues={discoveredClues}
            onListenerMove={setListenerPos}
            onTuneToFrequency={handleJumpFromOtherTab}
            onOpenPostcard={handleOpenPostcardFromGrid}
            onDiscoverClue={handleDiscoverClue}
          />
        )}

        {activeTab === 'postcards' && (
          <PostcardsView
            stampedIds={stampedIds}
            discoveredClues={discoveredClues}
            userEchoes={userEchoes}
            timeLayer={timeLayer}
            weatherSeed={weatherSeed}
            focusedPostcardId={focusedPostcardId}
            onClearFocusedPostcard={() => setFocusedPostcardId(null)}
            onToggleStamp={handleToggleStamp}
            onFlipCard={handleFlipCard}
            onTuneToFrequency={handleJumpFromOtherTab}
            onDiscoverClue={handleDiscoverClue}
            onSubmitEcho={handleSubmitEcho}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            clips={clips}
            stampedPostcardIds={stampedIds}
            discoveredClues={discoveredClues}
            isAudioActive={!muted && (audioUnlocked || metrics.isLocked)}
            activeFrequency={frequency}
            activeStationName={activeStation.nameZh}
            weatherSeed={weatherSeed}
            boundFiles={boundFiles}
            staticEnabled={staticEnabled}
            audioMix={audioMix}
            signOffCountdownSec={signOffCountdownSec}
            onDeleteClip={(id) => {
              triggerHaptic('light');
              setClips((prev) => prev.filter((c) => c.id !== id));
            }}
            onUpdateClipNote={handleUpdateClipNote}
            onJumpToFrequency={handleJumpFromOtherTab}
            onRemoveStamp={handleToggleStamp}
            onOpenEndingLetter={() => setEndingLetterOpen(true)}
            onDiscoverClue={handleDiscoverClue}
            onBindLocalMp3={handleBindLocalMp3}
            onClearLocalMp3={handleClearLocalMp3}
            onToggleStatic={handleToggleStatic}
            onAudioMixChange={handleAudioMixChange}
            onSaveMixPreset={handleSaveMixPreset}
            onTriggerSignOffNow={handleTriggerSignOffNow}
            onSetSignOffTimer={(mins) => {
              ensureAudioUnlocked();
              triggerHaptic('light');
              setSignOffCountdownSec(mins ? mins * 60 : null);
            }}
          />
        )}

        {/* 4-Entry Ultra-Thin Industrial Ruler Bottom Navigation */}
        <BottomNav
          activeTab={activeTab}
          clipBadgeCount={clips.length}
          clueCount={discoveredClues.length}
          onSelectTab={handleSelectTab}
        />

        {/* Layer 2: Yellowed Thermal Receipt Broadcast Duty Slip Drawer */}
        <BroadcastDrawer
          open={drawerOpen}
          station={activeStation}
          worldAct={worldAct}
          weatherSeed={weatherSeed}
          timeLayer={timeLayer}
          discoveredClues={discoveredClues}
          activeParagraphIndex={monologueIdx % activeStation.paragraphs.length}
          onSelectAct={(act) => handleSelectClockMode(act)}
          onDiscoverClue={handleDiscoverClue}
          onOpenEndingLetter={() => {
            setDrawerOpen(false);
            setEndingLetterOpen(true);
          }}
          onSelectParagraph={(idx) => setMonologueIdx(idx)}
          onClose={() => setDrawerOpen(false)}
        />

        {/* Minimal Kraft-Paper Duty Log Drawer */}
        <DutyLogDrawer
          open={dutyLogOpen}
          entries={dutyLog}
          currentAct={activeActId}
          currentWeather={weatherSeed}
          currentFreq={frequency}
          currentStationName={activeStation.nameZh}
          onLogCurrentShift={handleStampDutyLog}
          onClose={() => setDutyLogOpen(false)}
        />

        {/* Layer 3: Sealed Kraft Envelope & Verbatim 1999/2006 Epilogue Letter Modal */}
        <EndingLetterModal
          open={endingLetterOpen}
          onClose={() => setEndingLetterOpen(false)}
          onTriggerDawn={() => {
            setClockMode('act3');
            setActiveTab('tuner');
            tuneSmoothlyTo(88.6);
          }}
        />
      </main>
    </div>
  );
}
