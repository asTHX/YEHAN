import { Station, STATIONS, VisualizerMode } from '../data/stations';
import { WorldActId } from '../data/worldTimeline';
import { AudioMixPreset, DEFAULT_AUDIO_MIX, WeatherSeed } from '../data/lore';
import { computeSignalMetrics } from '../utils/radioMath';

export interface BoundAudioMeta {
  stationId: string;
  fileName: string;
  objectUrl: string;
}

interface BoundChannelNodes {
  audio: HTMLAudioElement;
  source: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  objectUrl: string;
  fileName: string;
}

// International Morse pattern for "P 9 4" in deep, mysterious low-mid shortwave tones (<= 330 Hz)
const MORSE_PANEL94_SEQ: Array<{ dur: number; on: boolean; freq: number }> = [
  // P (.--.)
  { dur: 0.13, on: true, freq: 246.94 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.34, on: true, freq: 246.94 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.34, on: true, freq: 246.94 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.13, on: true, freq: 246.94 }, { dur: 0.36, on: false, freq: 0 },
  // 9 (----.)
  { dur: 0.32, on: true, freq: 220.0 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.32, on: true, freq: 220.0 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.32, on: true, freq: 220.0 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.32, on: true, freq: 220.0 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.13, on: true, freq: 220.0 }, { dur: 0.36, on: false, freq: 0 },
  // 4 (....-)
  { dur: 0.13, on: true, freq: 293.66 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.13, on: true, freq: 293.66 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.13, on: true, freq: 293.66 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.13, on: true, freq: 293.66 }, { dur: 0.11, on: false, freq: 0 },
  { dur: 0.36, on: true, freq: 293.66 }, { dur: 0.72, on: false, freq: 0 },
];

class ShortwaveRadioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeDomainBuf: Uint8Array<ArrayBuffer> | null = null;
  private freqDomainBuf: Uint8Array<ArrayBuffer> | null = null;

  // Studio DSP buses (Reverb + Tape Dub Delay + Music Master)
  private musicBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Static noise chain
  private staticSource: AudioBufferSourceNode | null = null;
  private staticFilter: BiquadFilterNode | null = null;
  private staticGain: GainNode | null = null;

  // Soft lowpass-filtered heterodyne beat whistle (active ONLY while tuning)
  private heteroOsc: OscillatorNode | null = null;
  private heteroFilter: BiquadFilterNode | null = null;
  private heteroGain: GainNode | null = null;
  private tuningActive = false;
  private heteroFadeTimer: number | null = null;
  private backgroundTabMode = false;

  // Dark ambient harmonic bed (drone underneath generative score)
  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private droneLfo: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  // Subtle ferric tape hiss floor
  private hissSource: AudioBufferSourceNode | null = null;
  private hissGain: GainNode | null = null;

  // Spatial 50Hz industrial transformer hum (audible near Thermal Plant / underground pipe)
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private spatialFactor = 1.0;
  private industrialHum = 0;
  private worldAct: WorldActId = 'act2';

  // Rooftop outdoor soundscape layer (wind + radiator knock + eaves drip + distant freight horn)
  private outdoorSource: AudioBufferSourceNode | null = null;
  private outdoorFilter: BiquadFilterNode | null = null;
  private outdoorGain: GainNode | null = null;
  private weatherSeed: WeatherSeed = 'NW_BLOWING';
  private mixPreset: AudioMixPreset = { ...DEFAULT_AUDIO_MIX };
  private narrowbandNR = 0.2; // 0 = wide, 1 = tight narrowband noise reduction for 94.0 MHz
  private outdoorTickCount = 0;

  // Per-station local MP3 bindings
  private boundTracks = new Map<string, BoundChannelNodes>();

  // Generative soundtrack sequencer state
  private seqTimer: number | null = null;
  private nextNoteTime = 0;
  private stepCount = 0;
  private morseIdx = 0;
  private nextMorseTime = 0;
  private lastKickAt = 0;
  private lastMorseAt = 0;
  private lastMorseDur = 0.13;

  private unlocked = false;
  private muted = false;
  private poweredOff = false;
  private staticEnabled = true;
  private masterVolume = 0.72;
  private currentFreq = 88.6;
  private currentStationId: VisualizerMode = 'night-shift';
  private currentSignal = 1;
  private isLocked = true;

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft analog tape saturation + warm EQ + glue compressor
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.createTapeSaturationCurve(2.2);
      shaper.oversample = '2x';

      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 90;
      lowShelf.gain.value = 2.4;

      const tapeAir = ctx.createBiquadFilter();
      tapeAir.type = 'lowpass';
      tapeAir.frequency.value = 8200;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.012;
      compressor.release.value = 0.22;

      const master = ctx.createGain();
      master.gain.value = this.muted || this.poweredOff ? 0 : this.masterVolume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      this.timeDomainBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.freqDomainBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      shaper.connect(lowShelf);
      lowShelf.connect(tapeAir);
      tapeAir.connect(compressor);
      compressor.connect(master);
      master.connect(analyser);
      analyser.connect(ctx.destination);

      this.masterGain = master;
      this.analyser = analyser;

      // Dedicated Music Bus feeding dry + procedural concrete reverb + tape dub delay
      const musicBus = ctx.createGain();
      musicBus.gain.value = 0;
      musicBus.connect(shaper);
      this.musicBus = musicBus;

      // Procedural 2.7s dark stereo concrete impulse reverb
      const convolver = ctx.createConvolver();
      convolver.buffer = this.createConcreteReverbIR(ctx, 2.7, 2.4);
      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.42;
      const reverbFilter = ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 2400;
      reverbSend.connect(convolver);
      convolver.connect(reverbFilter);
      reverbFilter.connect(musicBus);
      this.reverbSend = reverbSend;

      // Feedback analog tape delay (380ms dotted feel)
      const delayNode = ctx.createDelay(1.2);
      delayNode.delayTime.value = 0.385;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.42;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1350;
      const delaySend = ctx.createGain();
      delaySend.gain.value = 0.34;
      delaySend.connect(delayNode);
      delayNode.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delayNode);
      delayFilter.connect(musicBus);
      delayFilter.connect(reverbSend);
      this.delaySend = delaySend;

      this.noiseBuffer = this.createPinkNoiseBuffer(ctx, 3.5);
      this.setupNoiseAndHeterodyne(ctx, shaper);
      this.setupAmbientDrone(ctx, shaper);

      this.boundTracks.forEach((node) => {
        this.connectBoundTrack(node);
      });

      this.startSequencer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction before gesture
      });
    }

    this.unlocked = true;
    this.applyTuningState();
  }

  private createTapeSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  private createConcreteReverbIR(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        // Simple one-pole lowpass for warm dark industrial reflections
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.65;
      }
    }
    return ir;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 3.5): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
      b6 = white * 0.115926;

      const crackle = Math.random() > 0.9993 ? (Math.random() * 2 - 1) * 0.32 : 0;
      output[i] = Math.max(-1, Math.min(1, pink + white * 0.055 + crackle));
    }

    return buffer;
  }

  private setupNoiseAndHeterodyne(ctx: AudioContext, dest: AudioNode): void {
    if (!this.noiseBuffer) return;

    const staticSource = ctx.createBufferSource();
    staticSource.buffer = this.noiseBuffer;
    staticSource.loop = true;

    const staticFilter = ctx.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.value = 1350;
    staticFilter.Q.value = 0.72;

    const staticGain = ctx.createGain();
    staticGain.gain.value = 0.015;

    staticSource.connect(staticFilter);
    staticFilter.connect(staticGain);
    staticGain.connect(dest);
    staticSource.start();

    this.staticSource = staticSource;
    this.staticFilter = staticFilter;
    this.staticGain = staticGain;

    const hissSource = ctx.createBufferSource();
    hissSource.buffer = this.noiseBuffer;
    hissSource.loop = true;

    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'highpass';
    hissFilter.frequency.value = 3200;

    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.008;

    hissSource.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(dest);
    hissSource.start();

    this.hissSource = hissSource;
    this.hissGain = hissGain;

    const heteroOsc = ctx.createOscillator();
    heteroOsc.type = 'sine';
    heteroOsc.frequency.value = 420;

    // Warm lowpass filter strictly suppresses piercing high harmonics (< 850 Hz)
    const heteroFilter = ctx.createBiquadFilter();
    heteroFilter.type = 'lowpass';
    heteroFilter.frequency.value = 820;
    heteroFilter.Q.value = 0.7;

    const heteroGain = ctx.createGain();
    heteroGain.gain.value = 0;

    heteroOsc.connect(heteroFilter);
    heteroFilter.connect(heteroGain);
    heteroGain.connect(dest);
    heteroOsc.start();

    this.heteroOsc = heteroOsc;
    this.heteroFilter = heteroFilter;
    this.heteroGain = heteroGain;

    // Warm 50Hz industrial transformer hum (lowpassed at 135Hz, strictly subtle <= 0.055)
    const humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 50;

    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 135;
    humFilter.Q.value = 1.1;

    const humGain = ctx.createGain();
    humGain.gain.value = 0;

    humOsc.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(dest);
    humOsc.start();

    this.humOsc = humOsc;
    this.humGain = humGain;

    // Layer 3: Rooftop Outdoor Soundscape Bed (filtered nocturnal wind)
    const outdoorSource = ctx.createBufferSource();
    outdoorSource.buffer = this.noiseBuffer;
    outdoorSource.loop = true;

    const outdoorFilter = ctx.createBiquadFilter();
    outdoorFilter.type = 'bandpass';
    outdoorFilter.frequency.value = 310;
    outdoorFilter.Q.value = 2.4;

    const outdoorGain = ctx.createGain();
    outdoorGain.gain.value = 0.02;

    outdoorSource.connect(outdoorFilter);
    outdoorFilter.connect(outdoorGain);
    outdoorGain.connect(dest);
    outdoorSource.start();

    this.outdoorSource = outdoorSource;
    this.outdoorFilter = outdoorFilter;
    this.outdoorGain = outdoorGain;
  }

  private setupAmbientDrone(ctx: AudioContext, dest: AudioNode): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    filter.Q.value = 0.9;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 38;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const oscConfigs: Array<{ type: OscillatorType; detune: number; gain: number }> = [
      { type: 'sine', detune: -3, gain: 0.42 },
      { type: 'triangle', detune: 2.5, gain: 0.22 },
      { type: 'sine', detune: 6, gain: 0.14 },
    ];

    this.droneOscs = oscConfigs.map((cfg) => {
      const osc = ctx.createOscillator();
      osc.type = cfg.type;
      osc.detune.value = cfg.detune;
      osc.frequency.value = 55;

      const g = ctx.createGain();
      g.gain.value = cfg.gain;

      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    filter.connect(droneGain);
    droneGain.connect(dest);

    this.droneFilter = filter;
    this.droneLfo = lfo;
    this.droneGain = droneGain;
  }

  // --- Studio-Grade Generative Soundtrack Sequencer (6 Bespoke Free Scores) ---

  private startSequencer(): void {
    if (!this.ctx || this.seqTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.nextMorseTime = this.ctx.currentTime + 0.1;

    this.seqTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.poweredOff || this.ctx.state !== 'running') return;
      if (this.currentSignal < 0.25) return;
      // Yield to user's bound local MP3 if loaded for this channel
      if (this.boundTracks.has(this.currentStationId)) return;

      const now = this.ctx.currentTime;
      const lookahead = 0.24;

      if (this.currentStationId === 'number-station') {
        // Only transmit the mysterious low-frequency Morse code when strictly locked on 94.0 ± 0.05
        if (!this.isLocked) return;
        // Act I (23:00) & Act III (04:40): sparse standby calibration pulse; Act II (02:00): full 02:17 cipher broadcast
        if (this.worldAct !== 'act2') {
          if (now >= this.nextMorseTime) {
            this.playSoftStandbyTick(now + 0.02);
            this.nextMorseTime = now + (this.worldAct === 'act1' ? 3.2 : 4.5);
          }
          return;
        }
        while (this.nextMorseTime < now + lookahead) {
          this.scheduleMorseStep(this.nextMorseTime);
        }
        return;
      }

      while (this.nextNoteTime < now + lookahead) {
        this.scheduleMusicalStep(this.currentStationId, this.stepCount, this.nextNoteTime);
        const stepDur = this.getStepDuration(this.currentStationId);
        this.nextNoteTime += stepDur;
        this.stepCount = (this.stepCount + 1) % 64;
      }

      // Periodic rooftop outdoor soundscape foley (wind gusts, radiator knock, eaves drip, distant horn)
      this.outdoorTickCount = (this.outdoorTickCount + 1) % 120;
      if (this.mixPreset.outdoorVol > 0.05 && this.outdoorTickCount % 29 === 0) {
        this.triggerOutdoorFoley(now + 0.04);
      }
    }, 85);
  }

  private getStepDuration(mode: VisualizerMode): number {
    switch (mode) {
      case 'concrete-echo':
        return 60 / 58 / 2; // 58 BPM eighth-note dub grid (~0.517s)
      case 'rail-signal':
        return 60 / 72 / 2; // 72 BPM hypnotic rail-joint grid (~0.417s)
      case 'night-shift':
        return 60 / 64; // 64 BPM slow warm chord pulse (~0.937s)
      case 'permafrost-met':
        return 1.15; // slow arctic drift
      case 'after-lights':
        return 0.68; // intimate felt-piano nocturnal rubato pulse
      default:
        return 0.5;
    }
  }

  private scheduleMusicalStep(mode: VisualizerMode, step: number, time: number): void {
    if (!this.ctx || !this.musicBus) return;

    switch (mode) {
      case 'night-shift': {
        // Warm tape-wobbled Rhodes chords: Dm9 -> Bbmaj7 -> Gm9 -> A7sus4
        const chords = [
          [146.83, 220.0, 261.63, 329.63], // Dm9
          [116.54, 174.61, 220.0, 293.66], // Bbmaj7
          [98.0, 146.83, 174.61, 233.08], // Gm7
          [110.0, 164.81, 196.0, 293.66], // A7sus4
        ];
        if (step % 4 === 0) {
          const chord = chords[Math.floor(step / 4) % chords.length];
          chord.forEach((hz, idx) => {
            this.triggerWarmElectricPiano(hz, time + idx * 0.045, 3.6, 0.085);
          });
        }
        // Soft distant sub pulse
        if (step % 2 === 0) {
          const roots = [73.42, 58.27, 49.0, 55.0];
          const root = roots[Math.floor(step / 4) % roots.length];
          this.triggerSubPulse(root, time, 1.4, 0.14);
        }
        break;
      }

      case 'concrete-echo': {
        // 58 BPM Deep Basement Dub-Techno (feeds real sub-bass energy to AnalyserNode!)
        if (step % 2 === 0) {
          this.triggerDubKick(time, step % 8 === 0 ? 0.44 : 0.36);
          this.lastKickAt = performance.now();
        }
        // Syncopated filtered dub chord stabs sent into tape feedback delay
        if (step % 8 === 3 || step % 16 === 11) {
          const dubChords = [
            [130.81, 155.56, 196.0, 233.08], // Cm7
            [116.54, 146.83, 174.61, 220.0], // Bbmaj7
          ];
          const ch = dubChords[Math.floor(step / 16) % dubChords.length];
          this.triggerDubChordStab(ch, time, 0.11);
        }
        // Subtle metallic basement water-drop tick
        if (step % 4 === 1 && (step % 12 === 1 || step % 12 === 9)) {
          this.triggerWaterDropTick(time, 1850 + (step % 3) * 320, 0.032);
        }
        break;
      }

      case 'permafrost-met': {
        // Glacial glass pad chords + sparse sonar telemetry pings
        const pads = [
          [185.0, 277.18, 369.99, 415.3], // F#sus2
          [146.83, 220.0, 329.63, 369.99], // Dmaj7
          [164.81, 246.94, 329.63, 369.99], // Esus2
        ];
        if (step % 4 === 0) {
          const pad = pads[Math.floor(step / 4) % pads.length];
          pad.forEach((hz) => this.triggerGlassPad(hz, time, 4.4, 0.052));
        }
        // Delicate distant sonar weather-beacon sine chimes
        if (step % 3 === 1) {
          const beaconNotes = [739.99, 880.0, 1108.73, 659.25, 987.77];
          const note = beaconNotes[step % beaconNotes.length];
          this.triggerSonarPing(note, time, 1.8, 0.036);
        }
        break;
      }

      case 'after-lights': {
        // Intimate lo-fi felt piano arpeggio in C minor / Ab major
        const melody = [
          261.63, 311.13, 392.0, 349.23, 311.13, 0, 233.08, 261.63,
          207.65, 261.63, 311.13, 392.0, 349.23, 0, 293.66, 233.08,
        ];
        const note = melody[step % melody.length];
        if (note > 0) {
          this.triggerFeltPiano(note, time, 2.3, 0.085);
        }
        if (step % 8 === 0) {
          const bass = step % 16 === 0 ? 65.41 : 51.91; // C2 -> Ab1
          this.triggerSubPulse(bass, time, 4.5, 0.14);
        }
        break;
      }

      case 'rail-signal': {
        // 72 BPM Hypnotic nocturnal freight train rail-joint cadence: "clack-clack ... clack-clack"
        const pattern = step % 8;
        if (pattern === 0 || pattern === 1 || pattern === 4 || pattern === 5) {
          const accent = pattern === 0 || pattern === 4 ? 1.0 : 0.62;
          this.triggerRailClack(time, accent);
        }
        // Brooding baritone chord swells every 8 steps
        if (pattern === 0) {
          const chords = [
            [103.83, 155.56, 207.65], // Ab5
            [92.5, 138.59, 185.0], // F#5
            [82.41, 123.47, 164.81], // E5
            [98.0, 146.83, 196.0], // G5
          ];
          const ch = chords[Math.floor(step / 8) % chords.length];
          ch.forEach((hz) => this.triggerGlassPad(hz, time, 3.3, 0.068));
        }
        // Distant two-tone railway crossing bell echo every 16 steps
        if (step % 16 === 6 || step % 16 === 8) {
          const bellHz = step % 16 === 6 ? 622.25 : 466.16;
          this.triggerSonarPing(bellHz, time, 1.4, 0.032);
        }
        break;
      }

      default:
        break;
    }
  }

  private scheduleMorseStep(time: number): void {
    if (!this.ctx || !this.musicBus) return;
    const item = MORSE_PANEL94_SEQ[this.morseIdx % MORSE_PANEL94_SEQ.length];
    this.morseIdx = (this.morseIdx + 1) % MORSE_PANEL94_SEQ.length;
    this.nextMorseTime = time + item.dur;

    if (!item.on) return;
    this.lastMorseAt = performance.now();
    this.lastMorseDur = item.dur;

    // Deep, rounded low-mid shortwave pulse (warm lowpass <= 620 Hz, never piercing)
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(item.freq, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580, time);
    lp.Q.value = 1.2;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.018);
    gain.gain.setValueAtTime(0.095, time + Math.max(0.024, item.dur - 0.025));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + item.dur + 0.025);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicBus);
    if (this.delaySend) gain.connect(this.delaySend);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    osc.stop(time + item.dur + 0.04);

    // Subtle soft mechanical telegraph relay tick at onset
    const tick = this.ctx.createOscillator();
    const tickGain = this.ctx.createGain();
    tick.type = 'sine';
    tick.frequency.setValueAtTime(760, time);
    tick.frequency.exponentialRampToValueAtTime(190, time + 0.012);
    tickGain.gain.setValueAtTime(0.026, time);
    tickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.014);
    tick.connect(tickGain);
    tickGain.connect(this.musicBus);
    tick.start(time);
    tick.stop(time + 0.018);
  }

  // --- Bespoke Analog Synth Voices ---

  private triggerWarmElectricPiano(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const tine = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // Subtle analog tape wow detune
    const wow = (Math.random() - 0.5) * 6;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime(wow, time);

    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 2.0, time);

    const tineGain = this.ctx.createGain();
    tineGain.gain.setValueAtTime(0.18, time);
    tineGain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1250, time);
    lp.frequency.exponentialRampToValueAtTime(340, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    tine.connect(tineGain);
    tineGain.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    tine.start(time);
    osc.stop(time + dur + 0.05);
    tine.stop(time + 0.4);
  }

  private triggerDubKick(time: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
    osc.frequency.exponentialRampToValueAtTime(33, time + 0.42);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.46);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.48);
  }

  private triggerDubChordStab(freqs: number[], time: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(980, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + 0.34);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.42);

    filter.connect(env);
    env.connect(this.musicBus);
    if (this.delaySend) env.connect(this.delaySend);
    if (this.reverbSend) env.connect(this.reverbSend);

    freqs.forEach((hz, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(hz, time);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + 0.45);
    });
  }

  private triggerWaterDropTick(time: number, freq: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.45, time + 0.045);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);

    osc.connect(gain);
    if (this.delaySend) gain.connect(this.delaySend);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  private triggerGlassPad(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime((Math.random() - 0.5) * 8, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    osc.stop(time + dur + 0.08);
  }

  private triggerSonarPing(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicBus);
    if (this.delaySend) gain.connect(this.delaySend);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private triggerFeltPiano(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime((Math.random() - 0.5) * 9, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, time);
    lp.frequency.exponentialRampToValueAtTime(260, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    osc.stop(time + dur + 0.06);
  }

  private triggerSubPulse(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.06);
  }

  private triggerRailClack(time: number, accent: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;

    // Metallic rail thud
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(118 * accent, time);
    body.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(0.18 * accent, time + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    body.connect(bodyGain);
    bodyGain.connect(this.musicBus);
    body.start(time);
    body.stop(time + 0.13);

    // Filtered wheel-joint click transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, time);
    bp.Q.value = 2.6;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.09 * accent, time);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.musicBus);
    if (this.reverbSend) nGain.connect(this.reverbSend);
    src.start(time, Math.random() * 1.5, 0.065);
  }

  private connectBoundTrack(node: BoundChannelNodes): void {
    if (!this.ctx || !this.masterGain || node.source) return;
    try {
      const source = this.ctx.createMediaElementSource(node.audio);
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      // Connect directly to masterGain -> analyser so AnalyserNode reacts to user's real MP3!
      gain.connect(this.masterGain);
      node.source = source;
      node.gain = gain;
    } catch {
      // Fallback if already attached
    }
  }

  public updateFrequency(freq: number): void {
    this.currentFreq = freq;
    const metrics = computeSignalMetrics(freq, STATIONS);
    this.currentSignal = metrics.signal;
    this.isLocked = metrics.isLocked;
    const nextId = metrics.nearestStation?.id ?? 'night-shift';
    if (nextId !== this.currentStationId && this.ctx) {
      this.currentStationId = nextId;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      this.nextMorseTime = this.ctx.currentTime + 0.08;
    } else {
      this.currentStationId = nextId;
    }

    this.applyTuningState(metrics.heterodyneHz, metrics.nearestStation);
  }

  /**
   * Notify audio engine when the user starts or releases a manual tuning gesture.
   * Heterodyne whistle ONLY sounds during active tuning and fades out cleanly 0.8s after release.
   */
  public setTuningActive(active: boolean): void {
    if (this.heteroFadeTimer !== null) {
      window.clearTimeout(this.heteroFadeTimer);
      this.heteroFadeTimer = null;
    }

    if (active) {
      this.tuningActive = true;
      this.applyTuningState();
    } else {
      // Allow a brief 0.8s smooth fade after releasing the dial, then silence heterodyne completely
      this.heteroFadeTimer = window.setTimeout(() => {
        this.heteroFadeTimer = null;
        this.tuningActive = false;
        this.applyTuningState();
      }, 800);
    }
  }

  /**
   * When switching away from TUNER to POSTCARDS or ARCHIVE, immediately silence heterodyne
   * and attenuate static/hiss by 85%, leaving only the warm radio music & chord bed.
   */
  public setBackgroundTabMode(inBackgroundTab: boolean): void {
    this.backgroundTabMode = inBackgroundTab;
    if (inBackgroundTab) {
      this.tuningActive = false;
      if (this.heteroFadeTimer !== null) {
        window.clearTimeout(this.heteroFadeTimer);
        this.heteroFadeTimer = null;
      }
    }
    this.applyTuningState();
  }

  private applyTuningState(heterodyneHz?: number, nearestStation?: Station | null): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const metrics =
      heterodyneHz !== undefined && nearestStation !== undefined
        ? { heterodyneHz, nearestStation, signal: this.currentSignal, isLocked: this.isLocked }
        : computeSignalMetrics(this.currentFreq, STATIONS);

    const signal = metrics.signal;
    const staticAmount = 1 - signal;
    // Attenuate static & hiss by 85% when reading Postcards or browsing Archive
    const bgNoiseMult = this.backgroundTabMode ? 0.15 : 1.0;
    const isNear94 = Math.abs(this.currentFreq - 94.0) < 0.55;
    // Narrowband NR slider reduces static noise sharply near 94.0 MHz while keeping pulses crystal clear
    const nrNoiseMult = isNear94 ? 1 - this.narrowbandNR * 0.78 : 1 - this.narrowbandNR * 0.3;
    const userStaticMult = this.mixPreset.staticVol * 1.85;

    if (this.staticGain && this.staticFilter) {
      const baseStatic = this.staticEnabled
        ? 0.011 + Math.pow(staticAmount, 1.3) * 0.2
        : Math.pow(staticAmount, 1.55) * 0.06;
      const targetStatic = baseStatic * bgNoiseMult * nrNoiseMult * userStaticMult;
      this.staticGain.gain.setTargetAtTime(targetStatic, now, 0.065);
      this.staticFilter.frequency.setTargetAtTime(
        this.backgroundTabMode ? 680 : isNear94 ? 950 - this.narrowbandNR * 420 : 880 + staticAmount * 1150,
        now,
        0.08
      );
      this.staticFilter.Q.setTargetAtTime(isNear94 ? 0.9 + this.narrowbandNR * 4.5 : 0.72, now, 0.08);
    }

    if (this.hissGain) {
      const targetHiss = (this.staticEnabled ? 0.008 : 0) * bgNoiseMult * nrNoiseMult * userStaticMult;
      this.hissGain.gain.setTargetAtTime(targetHiss, now, 0.09);
    }

    // Strict gentle heterodyne: ONLY while actively tuning on TUNER tab, <= 860 Hz, gain <= 0.022
    if (this.heteroOsc && this.heteroGain && this.heteroFilter) {
      const canPlayHetero =
        this.tuningActive &&
        !this.backgroundTabMode &&
        metrics.heterodyneHz > 0 &&
        !metrics.isLocked;

      if (canPlayHetero) {
        const safeHz = Math.min(860, Math.max(150, metrics.heterodyneHz));
        this.heteroOsc.frequency.setTargetAtTime(safeHz, now, 0.035);
        this.heteroFilter.frequency.setTargetAtTime(Math.min(840, safeHz + 120), now, 0.04);
        const proximity = Math.sin(Math.min(1, metrics.signal) * Math.PI);
        const whistleGain = (this.staticEnabled ? 0.022 : 0.01) * Math.max(0.15, proximity) * nrNoiseMult;
        this.heteroGain.gain.setTargetAtTime(whistleGain, now, 0.05);
      } else {
        this.heteroGain.gain.setTargetAtTime(0, now, 0.14);
      }
    }

    const activeStation = metrics.nearestStation;
    const activeBound = activeStation ? this.boundTracks.get(activeStation.id) : undefined;
    const useInternalScore = !activeBound;
    const stationLayerMult = this.mixPreset.stationVol * 1.28;

    if (activeStation && this.droneOscs.length === 3 && this.droneFilter && this.droneLfo && this.droneGain) {
      this.droneOscs[0].frequency.setTargetAtTime(activeStation.drone.rootHz, now, 0.25);
      this.droneOscs[1].frequency.setTargetAtTime(activeStation.drone.secondHz, now, 0.25);
      this.droneOscs[2].frequency.setTargetAtTime(activeStation.drone.thirdHz, now, 0.25);
      this.droneFilter.frequency.setTargetAtTime(activeStation.drone.cutoffHz, now, 0.3);
      this.droneLfo.frequency.setTargetAtTime(activeStation.drone.lfoRate, now, 0.3);

      // Keep soft ambient bed gently present on background tabs even if dial was slightly off-carrier
      const effectiveBedSignal = this.backgroundTabMode
        ? Math.max(0.45, signal * this.spatialFactor)
        : signal * this.spatialFactor;
      const targetDroneGain = useInternalScore ? Math.pow(effectiveBedSignal, 1.7) * 0.17 * stationLayerMult : 0;
      this.droneGain.gain.setTargetAtTime(targetDroneGain, now, 0.14);
    }

    if (this.humGain) {
      const targetHum = this.muted || this.poweredOff ? 0 : this.industrialHum * 0.048 * this.mixPreset.outdoorVol * 2;
      this.humGain.gain.setTargetAtTime(targetHum, now, 0.18);
    }

    if (this.outdoorGain && this.outdoorFilter) {
      const windMult =
        this.weatherSeed === 'NW_BLOWING'
          ? 1.35
          : this.weatherSeed === 'DRY_FREEZE'
            ? 0.65
            : this.weatherSeed === 'DAWN_THAW'
              ? 0.85
              : 0.35;
      const outdoorTarget =
        this.muted || this.poweredOff
          ? 0
          : this.mixPreset.outdoorVol * 0.11 * windMult * (this.backgroundTabMode ? 0.55 : 1);
      this.outdoorGain.gain.setTargetAtTime(outdoorTarget, now, 0.22);
      const centerHz =
        this.weatherSeed === 'NW_BLOWING' ? 380 : this.weatherSeed === 'DRY_FREEZE' ? 540 : 250;
      this.outdoorFilter.frequency.setTargetAtTime(centerHz, now, 0.3);
    }

    if (this.musicBus) {
      const spatialMod = 0.55 + this.spatialFactor * 0.45;
      const nrBoost = isNear94 ? 1 + this.narrowbandNR * 0.45 : 1;
      const targetMusicGain = useInternalScore
        ? Math.pow(signal, 1.65) * 0.85 * spatialMod * stationLayerMult * nrBoost
        : 0;
      this.musicBus.gain.setTargetAtTime(targetMusicGain, now, 0.12);
    }

    this.boundTracks.forEach((node, stationId) => {
      const isCurrent = activeStation?.id === stationId;
      const spatialMod = 0.55 + this.spatialFactor * 0.45;
      const targetVol = isCurrent ? Math.pow(signal, 1.6) * 0.9 * spatialMod : 0;

      if (node.gain) {
        node.gain.gain.setTargetAtTime(targetVol, now, 0.16);
      } else {
        node.audio.volume = this.muted || this.poweredOff ? 0 : targetVol * this.masterVolume;
      }

      if (isCurrent && signal > 0.15 && !this.muted && !this.poweredOff && this.unlocked) {
        if (node.audio.paused) {
          node.audio.play().catch(() => {
            // Browser playback policy guard
          });
        }
      } else if (!isCurrent || signal <= 0.05) {
        if (!node.audio.paused && targetVol < 0.01) {
          node.audio.pause();
        }
      }
    });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterOutput();
  }

  public setPoweredOff(off: boolean): void {
    this.poweredOff = off;
    this.syncMasterOutput();
  }

  private syncMasterOutput(): void {
    const silenced = this.muted || this.poweredOff;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(silenced ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
    }
    if (silenced) {
      this.boundTracks.forEach((node) => {
        if (!node.audio.paused) node.audio.pause();
      });
    } else {
      this.applyTuningState();
    }
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && !this.muted && !this.poweredOff) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setStaticEnabled(enabled: boolean): void {
    this.staticEnabled = enabled;
    this.applyTuningState();
  }

  /**
   * Couples City Grid listener proximity with reception clarity and Thermal Plant 50Hz hum.
   */
  public setSpatialProfile(spatialFactor: number, industrialHum: number): void {
    this.spatialFactor = Math.max(0.35, Math.min(1, spatialFactor));
    this.industrialHum = Math.max(0, Math.min(1, industrialHum));
    this.applyTuningState();
  }

  /**
   * Syncs the active nocturnal act (23:00 / 02:00 / 04:40) to 94.0 MHz transmission state.
   */
  public setWorldAct(act: WorldActId): void {
    this.worldAct = act;
  }

  /**
   * Sets the 3-layer independent soundscape mix (station / static / rooftop outdoor).
   */
  public setAudioMix(mix: AudioMixPreset): void {
    this.mixPreset = {
      stationVol: Math.max(0, Math.min(1, mix.stationVol)),
      staticVol: Math.max(0, Math.min(1, mix.staticVol)),
      outdoorVol: Math.max(0, Math.min(1, mix.outdoorVol)),
    };
    this.applyTuningState();
  }

  /**
   * Sets active meteorological seed modulating rooftop outdoor wind, radiator knocks, drips, and horns.
   */
  public setWeatherSeed(seed: WeatherSeed): void {
    this.weatherSeed = seed;
    this.applyTuningState();
  }

  /**
   * Sets narrowband bandwidth / noise-reduction level [0..1] for 94.0 MHz weak-signal decoding.
   */
  public setNarrowbandFilter(level: number): void {
    this.narrowbandNR = Math.max(0, Math.min(1, level));
    this.applyTuningState();
  }

  private triggerOutdoorFoley(time: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const vol = this.mixPreset.outdoorVol * 0.14;
    if (vol < 0.005) return;

    if (this.weatherSeed === 'DAWN_THAW') {
      // Eaves thaw water drop
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1120 + Math.random() * 260, time);
      osc.frequency.exponentialRampToValueAtTime(1680, time + 0.038);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol * 0.55, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.08);
    } else if (this.weatherSeed === 'DRY_FREEZE' && this.outdoorTickCount % 58 === 0) {
      // Distant industrial freight horn through crisp cold air
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(146.8, time);
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol * 0.35, time + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 1.45);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 1.5);
    } else {
      // Cast-iron radiator pipe knock
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, time);
      osc.frequency.exponentialRampToValueAtTime(165, time + 0.045);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol * 0.45, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.11);
    }
  }

  /**
   * Plays a brief synthesized cassette playback burst at 0.5x / 1x / 2x tape speed.
   * For 94.0 MHz clips at 0.5x, produces unmistakable deep half-speed cipher pulses.
   */
  public playTapeClip(frequency: number, speed: 0.5 | 1 | 2): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const isDark94 = Math.abs(frequency - 94.0) < 0.2;
    const notes = isDark94
      ? [246.94, 220.0, 293.66, 220.0, 246.94]
      : [196.0, 220.0, 261.63, 220.0];
    const stepDur = (isDark94 ? 0.26 : 0.22) / speed;

    notes.forEach((baseHz, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * stepDur;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = isDark94 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseHz * speed, t);
      lp.type = 'lowpass';
      lp.frequency.value = isDark94 ? 620 * speed : 980;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 0.85);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + stepDur);
    });
  }

  /**
   * Tactile kraft paper tear sound when opening the sealed 1999 finale envelope.
   */
  public playPaperTear(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.sin(p * Math.PI) * (0.65 + 0.35 * Math.sin(p * 42));
      data[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.linearRampToValueAtTime(2900, now + dur);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /**
   * 05:00 Sign-Off Ritual: smooth 550ms audio fade-out + short mechanical relay drop.
   */
  public playSignOffRelay(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
    }
    // Mechanical breaker relay clack at +0.42s
    const click = this.ctx.createOscillator();
    const clickG = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(920, now + 0.42);
    click.frequency.exponentialRampToValueAtTime(120, now + 0.46);
    clickG.gain.setValueAtTime(0.12, now + 0.42);
    clickG.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    click.connect(clickG);
    clickG.connect(this.ctx.destination);
    click.start(now + 0.42);
    click.stop(now + 0.5);
  }

  private playSoftStandbyTick(time: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.025, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.1);
    this.lastMorseAt = performance.now();
    this.lastMorseDur = 0.08;
  }

  /**
   * Subtle analog harmonic chime when uncovering a redacted clue or secret mark.
   */
  public playClueUnlockChime(): void {
    if (!this.ctx || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const freqs = [293.66, 440.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      filt.type = 'lowpass';
      filt.frequency.value = 950;
      g.gain.setValueAtTime(0.0001, now + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.65);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.7);
    });
  }

  public bindStationAudio(stationId: string, file: File): BoundAudioMeta {
    this.clearStationAudio(stationId);

    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio(objectUrl);
    audio.loop = true;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';

    const node: BoundChannelNodes = {
      audio,
      source: null,
      gain: null,
      objectUrl,
      fileName: file.name,
    };

    this.boundTracks.set(stationId, node);
    if (this.ctx) {
      this.connectBoundTrack(node);
    }
    this.applyTuningState();

    return {
      stationId,
      fileName: file.name,
      objectUrl,
    };
  }

  public clearStationAudio(stationId: string): void {
    const existing = this.boundTracks.get(stationId);
    if (!existing) return;
    try {
      existing.audio.pause();
      existing.audio.src = '';
      existing.source?.disconnect();
      existing.gain?.disconnect();
      URL.revokeObjectURL(existing.objectUrl);
    } catch {
      // Ignore cleanup errors
    }
    this.boundTracks.delete(stationId);
    this.applyTuningState();
  }

  // --- Tactile Foley Effects ---

  public playTick(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.011);

    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.014);
  }

  public playLockRelay(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;

    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(132, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
    bodyGain.gain.setValueAtTime(0.18, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.07);

    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(2200, now + 0.008);
    clickOsc.frequency.exponentialRampToValueAtTime(640, now + 0.02);
    clickGain.gain.setValueAtTime(0.032, now + 0.008);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now + 0.008);
    clickOsc.stop(now + 0.024);
  }

  public playRecLatch(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;

    [0, 0.042].forEach((delay, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 220 : 148, now + delay);
      osc.frequency.exponentialRampToValueAtTime(58, now + delay + 0.045);

      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.22, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.055);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.06);
    });
  }

  public playCardFlip(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const dur = 0.095;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.linearRampToValueAtTime(2800, now + dur);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playStampThud(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.poweredOff) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.075);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Classic CRT flyback tube collapse power-down sweep + mechanical relay click.
   */
  public playPowerOffCrt(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.34);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /**
   * Subtle CRT degauss hum on wake-up.
   */
  public playPowerOnCrt(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(62, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  // --- Real-Time Audio Analysis for Visualizers & Mini Spectrum Screen ---

  /**
   * Real-time low-frequency bass energy [0..1] from Web Audio AnalyserNode.
   * Drives 91.4 MHz Concrete Echo Lissajous oscilloscope & perspective tunnel pulse!
   */
  public getBassEnergy(timeSec: number): number {
    if (this.analyser && this.freqDomainBuf && this.unlocked && !this.muted && !this.poweredOff) {
      this.analyser.getByteFrequencyData(this.freqDomainBuf);
      // Bins 0..6 correspond to sub-bass & kick fundamental (0Hz .. ~550Hz)
      let sum = 0;
      const count = 6;
      for (let i = 0; i < count; i++) {
        sum += this.freqDomainBuf[i];
      }
      const realBass = Math.min(1, (sum / (count * 255)) * 1.65);
      // Blend crisp kick impulse decay so even low-volume headphones show lively physics
      const kickAge = (performance.now() - this.lastKickAt) / 1000;
      const kickEnv = kickAge >= 0 && kickAge < 0.45 ? Math.pow(1 - kickAge / 0.45, 2.2) * 0.5 : 0;
      return Math.min(1, Math.max(realBass, kickEnv));
    }

    // Graceful deterministic 58 BPM pulse before user unlocks audio
    if (this.muted || this.poweredOff) return 0.04;
    const beatPhase = (timeSec * (58 / 60)) % 1;
    return Math.pow(Math.max(0, 1 - beatPhase * 2.7), 2.3) * 0.72;
  }

  /**
   * Real-time Morse carrier pulse [0..1] for 94.0 MHz Number Station chart recorder & waterfall.
   */
  public getMorsePulse(timeSec: number): number {
    if (this.unlocked && !this.muted && !this.poweredOff && this.isLocked && this.currentStationId === 'number-station') {
      const age = (performance.now() - this.lastMorseAt) / 1000;
      if (age >= 0 && age < this.lastMorseDur + 0.08) {
        return age < this.lastMorseDur ? 0.96 : Math.max(0.05, 1 - (age - this.lastMorseDur) / 0.08);
      }
      return 0.04;
    }
    // Pre-unlock fallback Morse cadence
    const cycle = (timeSec * 2.6) % 7;
    return cycle < 0.32 || (cycle > 1.0 && cycle < 1.9) || (cycle > 3.2 && cycle < 3.52) ? 0.88 : 0.06;
  }

  /**
   * Real-time N-band FFT spectrum array [0..1] for the Mini Audio Spectrum Screen.
   */
  public getSpectrumBands(bandCount = 16, timeSec = 0): number[] {
    const out = new Array<number>(bandCount).fill(0.04);

    if (this.analyser && this.freqDomainBuf && this.unlocked && !this.muted && !this.poweredOff) {
      this.analyser.getByteFrequencyData(this.freqDomainBuf);
      const maxBin = Math.min(this.freqDomainBuf.length - 1, 76);
      for (let b = 0; b < bandCount; b++) {
        // Log-skewed bin mapping so bass & low-mids get crisp visual presence
        const start = Math.floor(Math.pow(b / bandCount, 1.45) * maxBin);
        const end = Math.max(start + 1, Math.floor(Math.pow((b + 1) / bandCount, 1.45) * maxBin));
        let sum = 0;
        for (let i = start; i < end && i < this.freqDomainBuf.length; i++) {
          sum += this.freqDomainBuf[i];
        }
        const avg = sum / Math.max(1, end - start) / 255;
        // Slight static presence when off-carrier
        const noiseLift = (1 - this.currentSignal) * (0.12 + Math.random() * 0.25);
        out[b] = Math.max(0.05, Math.min(1, avg * 1.48 + noiseLift));
      }
      return out;
    }

    // Organic preview spectrum when muted/pre-unlock
    if (this.muted || this.poweredOff) {
      return out;
    }

    for (let b = 0; b < bandCount; b++) {
      const norm = b / (bandCount - 1);
      const tilt = 1 - norm * 0.55;
      const wave =
        0.26 +
        0.24 * Math.sin(timeSec * (2.6 + b * 0.45) + b * 0.9) +
        0.16 * Math.cos(timeSec * (5.1 - b * 0.2) + b * 1.7);
      const staticNoise = (1 - this.currentSignal) * Math.abs(Math.sin(timeSec * 19 + b * 4.3)) * 0.35;
      out[b] = Math.max(0.06, Math.min(0.95, wave * tilt * (0.45 + this.currentSignal * 0.55) + staticNoise));
    }
    return out;
  }

  public getVuLevel(timeSec: number): number {
    if (this.analyser && this.timeDomainBuf && this.unlocked && !this.muted && !this.poweredOff) {
      this.analyser.getByteTimeDomainData(this.timeDomainBuf);
      let sumSq = 0;
      for (let i = 0; i < this.timeDomainBuf.length; i++) {
        const centered = (this.timeDomainBuf[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / this.timeDomainBuf.length);
      const scaled = Math.min(1, rms * 4.6 + this.currentSignal * 0.22);
      return Math.max(0.04, scaled);
    }

    const base = this.muted || this.poweredOff ? 0.04 : 0.14 + this.currentSignal * 0.52;
    const wobble =
      Math.sin(timeSec * 3.7) * 0.08 +
      Math.sin(timeSec * 8.3) * 0.05 +
      (1 - this.currentSignal) * Math.abs(Math.sin(timeSec * 23.1)) * 0.22;
    return Math.max(0.03, Math.min(0.96, base + wobble));
  }

  public dispose(): void {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    if (this.heteroFadeTimer !== null) {
      window.clearTimeout(this.heteroFadeTimer);
      this.heteroFadeTimer = null;
    }
    try {
      this.staticSource?.stop();
      this.hissSource?.stop();
      this.outdoorSource?.stop();
      this.heteroOsc?.stop();
      this.humOsc?.stop();
      this.droneLfo?.stop();
      this.droneOscs.forEach((o) => o.stop());
      this.boundTracks.forEach((node) => {
        node.audio.pause();
        URL.revokeObjectURL(node.objectUrl);
      });
      this.boundTracks.clear();
      this.ctx?.close();
    } catch {
      // Ignore double-dispose
    }
    this.ctx = null;
    this.unlocked = false;
  }
}

export const radioEngine = new ShortwaveRadioEngine();
