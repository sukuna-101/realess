import { EqBandMode, EqState } from '../types/media';
import { computeAutoPreampDb, getEqFrequenciesForMode } from '../utils/eqPresets';
import { computeEqFrequencyCurvePoints } from '../utils/metadataHelpers';
import { equalPowerCrossfadeGains } from '../utils/playbackMath';

function createSyntheticImpulseResponse(ctx: AudioContext, durationSec = 1.4, decay = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * durationSec));
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const s = Math.sin(i * 0.137 + ch * 1.7) * Math.cos(i * 0.043 + ch * 0.9);
      data[i] = s * env * 0.45;
    }
  }
  return impulse;
}

export interface DeckEventHandlers {
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  onError?: () => void;
  onLoadedMetadata?: (duration: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
}

type DeckId = 'A' | 'B';

const MAX_EQ_SLOTS = 31;

type PitchAudioElement = HTMLAudioElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

class NexusAudioEngine {
  private decks: Record<DeckId, HTMLAudioElement | null> = { A: null, B: null };
  private deckUrls: Record<DeckId, string | null> = { A: null, B: null };
  private deckPendingSeekHandlers: Record<DeckId, (() => void) | null> = { A: null, B: null };
  private deckGainNodes: Record<DeckId, GainNode | null> = { A: null, B: null };
  private deckSources: Record<DeckId, MediaElementAudioSourceNode | null> = { A: null, B: null };
  private videoSources = new WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>();
  private activeDeck: DeckId = 'A';
  private preloadedStandbyKey: string | null = null;
  private preservesPitch = true;

  private ctx: AudioContext | null = null;
  private mixBus: GainNode | null = null;
  private preampNode: GainNode | null = null;
  private fadeNode: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private activeBandMode: EqBandMode = 10;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private loudnessHighFilter: BiquadFilterNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private convolverNode: ConvolverNode | null = null;
  private reverbDryGain: GainNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private reverbMergeGain: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private boostGainNode: GainNode | null = null;
  private volumeBoostGain = 1;
  private replayGainLinear = 1;
  private abPointA: number | null = null;
  private abPointB: number | null = null;
  private analyser: AnalyserNode | null = null;
  private peakBuffer: Float32Array<ArrayBuffer> | null = null;
  private graphSignature = '';

  private crossfadeTimer: number | null = null;
  private isCrossfading = false;
  private eventHandlers: DeckEventHandlers = {};

  private isLowPowerMobile(): boolean {
    if (typeof navigator === 'undefined') return false;
    return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');
  }

  private ensureConvolver(): ConvolverNode | null {
    if (!this.ctx) return null;
    if (!this.convolverNode) {
      this.convolverNode = this.ctx.createConvolver();
      this.convolverNode.buffer = createSyntheticImpulseResponse(
        this.ctx,
        this.isLowPowerMobile() ? 0.85 : 1.35,
        2.6
      );
    }
    return this.convolverNode;
  }

  private rewireDspGraph(options: {
    eqActive: boolean;
    mode: EqBandMode;
    useBassBoost: boolean;
    useLoudness: boolean;
    useCompressor: boolean;
    useReverb: boolean;
    usePanner: boolean;
    useLimiter: boolean;
  }): void {
    if (!this.ctx || !this.mixBus || !this.preampNode || !this.fadeNode || !this.boostGainNode || !this.analyser) {
      return;
    }
    const sig = [
      options.eqActive ? options.mode : 0,
      options.useBassBoost ? 1 : 0,
      options.useLoudness ? 1 : 0,
      options.useCompressor ? 1 : 0,
      options.useReverb ? 1 : 0,
      options.usePanner ? 1 : 0,
      options.useLimiter ? 1 : 0,
    ].join(':');
    if (sig === this.graphSignature) return;
    this.graphSignature = sig;

    const nodesToDisconnect: Array<AudioNode | null> = [
      this.mixBus,
      this.preampNode,
      ...this.eqFilters,
      this.bassBoostFilter,
      this.loudnessHighFilter,
      this.compressorNode,
      this.reverbDryGain,
      this.reverbWetGain,
      this.convolverNode,
      this.reverbMergeGain,
      this.pannerNode,
      this.fadeNode,
      this.boostGainNode,
      this.limiterNode,
      this.analyser,
    ];
    for (const node of nodesToDisconnect) {
      try {
        node?.disconnect();
      } catch {
        // Ignore unconnected nodes
      }
    }

    let prev: AudioNode = this.mixBus;

    if (options.eqActive) {
      prev.connect(this.preampNode);
      prev = this.preampNode;
      const activeCount = options.mode;
      for (let i = 0; i < activeCount && i < this.eqFilters.length; i++) {
        prev.connect(this.eqFilters[i]);
        prev = this.eqFilters[i];
      }
      if (options.useBassBoost && this.bassBoostFilter) {
        prev.connect(this.bassBoostFilter);
        prev = this.bassBoostFilter;
      }
      if (options.useLoudness && this.loudnessHighFilter) {
        prev.connect(this.loudnessHighFilter);
        prev = this.loudnessHighFilter;
      }
      if (options.useCompressor && this.compressorNode) {
        prev.connect(this.compressorNode);
        prev = this.compressorNode;
      }
      if (options.useReverb && this.reverbDryGain && this.reverbWetGain && this.reverbMergeGain) {
        const convolver = this.ensureConvolver();
        if (convolver) {
          prev.connect(this.reverbDryGain);
          this.reverbDryGain.connect(this.reverbMergeGain);
          prev.connect(convolver);
          convolver.connect(this.reverbWetGain);
          this.reverbWetGain.connect(this.reverbMergeGain);
          prev = this.reverbMergeGain;
        }
      }
    }

    if (options.usePanner && this.pannerNode) {
      prev.connect(this.pannerNode);
      prev = this.pannerNode;
    }

    prev.connect(this.fadeNode);
    this.fadeNode.connect(this.boostGainNode);
    prev = this.boostGainNode;

    if (options.useLimiter && this.limiterNode) {
      prev.connect(this.limiterNode);
      prev = this.limiterNode;
    }

    prev.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  private applyPitchSettingToElement(el: PitchAudioElement): void {
    el.preservesPitch = this.preservesPitch;
    el.mozPreservesPitch = this.preservesPitch;
    el.webkitPreservesPitch = this.preservesPitch;
  }

  private createDeckElement(id: DeckId): HTMLAudioElement {
    if (this.decks[id]) return this.decks[id]!;
    const el = new Audio() as PitchAudioElement;
    el.preload = 'metadata';
    el.crossOrigin = 'anonymous';
    this.applyPitchSettingToElement(el);

    el.addEventListener('timeupdate', () => {
      if (this.activeDeck === id) {
        if (
          this.abPointA !== null &&
          this.abPointB !== null &&
          this.abPointB > this.abPointA + 0.25 &&
          el.currentTime >= this.abPointB
        ) {
          el.currentTime = this.abPointA;
        }
        this.eventHandlers.onTimeUpdate?.(el.currentTime, el.duration);
      }
    });
    el.addEventListener('ended', () => {
      if (this.activeDeck === id) {
        this.eventHandlers.onEnded?.();
      }
    });
    el.addEventListener('error', () => {
      if (this.activeDeck === id) {
        this.eventHandlers.onError?.();
      }
    });
    el.addEventListener('loadedmetadata', () => {
      if (this.activeDeck === id) {
        this.eventHandlers.onLoadedMetadata?.(el.duration);
      }
    });
    el.addEventListener('play', () => {
      if (this.activeDeck === id) {
        this.eventHandlers.onPlayStateChange?.(true);
      }
    });
    el.addEventListener('pause', () => {
      if (this.activeDeck === id && !this.isCrossfading) {
        this.eventHandlers.onPlayStateChange?.(false);
      }
    });

    this.decks[id] = el;
    return el;
  }

  public setDeckEventHandlers(handlers: DeckEventHandlers): void {
    this.eventHandlers = handlers;
  }

  public getAudioElement(): HTMLAudioElement {
    return this.createDeckElement(this.activeDeck);
  }

  private getStandbyDeckId(): DeckId {
    return this.activeDeck === 'A' ? 'B' : 'A';
  }

  public ensureGraph(): void {
    const audioA = this.createDeckElement('A');
    const audioB = this.createDeckElement('B');

    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
      this.mixBus = this.ctx.createGain();
      this.mixBus.gain.value = 1;

      this.deckSources.A = this.ctx.createMediaElementSource(audioA);
      this.deckSources.B = this.ctx.createMediaElementSource(audioB);
      this.deckGainNodes.A = this.ctx.createGain();
      this.deckGainNodes.B = this.ctx.createGain();
      this.deckGainNodes.A.gain.value = this.activeDeck === 'A' ? 1 : 0;
      this.deckGainNodes.B.gain.value = this.activeDeck === 'B' ? 1 : 0;

      this.deckSources.A.connect(this.deckGainNodes.A);
      this.deckGainNodes.A.connect(this.mixBus);
      this.deckSources.B.connect(this.deckGainNodes.B);
      this.deckGainNodes.B.connect(this.mixBus);

      this.preampNode = this.ctx.createGain();
      this.fadeNode = this.ctx.createGain();
      this.fadeNode.gain.value = 1;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = this.isLowPowerMobile() ? 512 : 1024;
      this.analyser.smoothingTimeConstant = 0.8;
      this.peakBuffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));

      this.eqFilters = Array.from({ length: MAX_EQ_SLOTS }, () => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = 1000;
        filter.Q.value = 1.2;
        filter.gain.value = 0;
        return filter;
      });
      this.configureFilterSlots(10);

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 85;
      this.bassBoostFilter.gain.value = 0;

      this.loudnessHighFilter = this.ctx.createBiquadFilter();
      this.loudnessHighFilter.type = 'highshelf';
      this.loudnessHighFilter.frequency.value = 10000;
      this.loudnessHighFilter.gain.value = 0;

      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.compressorNode.threshold.value = 0;
      this.compressorNode.ratio.value = 1;
      this.compressorNode.knee.value = 18;
      this.compressorNode.attack.value = 0.005;
      this.compressorNode.release.value = 0.16;

      // Lazy ConvolverNode: never allocate/run heavy FFT convolution until reverb > 0
      this.convolverNode = null;
      this.reverbDryGain = this.ctx.createGain();
      this.reverbDryGain.gain.value = 1;
      this.reverbWetGain = this.ctx.createGain();
      this.reverbWetGain.gain.value = 0;
      this.reverbMergeGain = this.ctx.createGain();
      this.reverbMergeGain.gain.value = 1;

      this.pannerNode = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

      this.limiterNode = this.ctx.createDynamicsCompressor();
      this.limiterNode.threshold.value = -1.0;
      this.limiterNode.knee.value = 4;
      this.limiterNode.ratio.value = 12;
      this.limiterNode.attack.value = 0.002;
      this.limiterNode.release.value = 0.08;

      this.boostGainNode = this.ctx.createGain();
      this.boostGainNode.gain.value = this.volumeBoostGain;

      // Default straight-through ultra-light graph until EQ/effects are enabled
      this.graphSignature = '';
      this.rewireDspGraph({
        eqActive: false,
        mode: 10,
        useBassBoost: false,
        useLoudness: false,
        useCompressor: false,
        useReverb: false,
        usePanner: false,
        useLimiter: true,
      });
    } catch {
      // Fallback to native HTMLAudioElement playback when AudioContext is blocked
    }
  }

  public connectVideoElement(videoEl: HTMLVideoElement): boolean {
    this.ensureGraph();
    if (!this.ctx || !this.mixBus) return false;
    try {
      if (!this.videoSources.has(videoEl)) {
        const src = this.ctx.createMediaElementSource(videoEl);
        src.connect(this.mixBus);
        this.videoSources.set(videoEl, src);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  private configureFilterSlots(mode: EqBandMode): void {
    const freqs = getEqFrequenciesForMode(mode);
    const q = mode === 31 ? 2.8 : mode === 15 ? 1.7 : 1.15;
    this.activeBandMode = mode;

    this.eqFilters.forEach((filter, idx) => {
      if (idx < freqs.length) {
        filter.type = idx === 0 ? 'lowshelf' : idx === freqs.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freqs[idx];
        filter.Q.value = q;
      } else {
        filter.type = 'peaking';
        filter.gain.value = 0;
      }
    });
  }

  public getEffectivePreampDb(eq: EqState): number {
    const mode: EqBandMode = eq.eqBandMode === 31 ? 31 : eq.eqBandMode === 15 ? 15 : 10;
    const activeBands =
      mode === 31 && eq.bands31?.length === 31
        ? eq.bands31
        : mode === 15 && eq.bands15?.length === 15
        ? eq.bands15
        : eq.bands;
    const autoOffset = eq.autoPreamp ? computeAutoPreampDb(activeBands, eq.bassBoost, eq.loudness) : 0;
    return Math.max(-18, Math.min(12, eq.preampDb + autoOffset));
  }

  public applyEq(eq: EqState): void {
    if (!this.ctx || !this.preampNode || this.eqFilters.length === 0) return;
    const now = this.ctx.currentTime;
    const mode: EqBandMode = eq.eqBandMode === 31 ? 31 : eq.eqBandMode === 15 ? 15 : 10;

    if (mode !== this.activeBandMode) {
      this.configureFilterSlots(mode);
    }

    const panValue = Math.max(-1, Math.min(1, eq.stereoBalance ?? 0));
    const usePanner = Boolean(this.pannerNode && Math.abs(panValue) > 0.005);
    const limitActive = eq.limiterEnabled !== false;
    const eqActive = Boolean(eq.enabled && !eq.bypassAB);
    const wet = eqActive ? Math.max(0, Math.min(0.8, eq.reverbLevel ?? 0)) : 0;
    const useReverb = wet > 0.005;

    this.rewireDspGraph({
      eqActive,
      mode,
      useBassBoost: eqActive && Boolean(eq.bassBoost),
      useLoudness: eqActive && Boolean(eq.loudness),
      useCompressor: eqActive && Boolean(eq.compressorEnabled),
      useReverb,
      usePanner,
      useLimiter: limitActive,
    });

    if (this.pannerNode) {
      this.pannerNode.pan.setTargetAtTime(panValue, now, 0.02);
    }

    if (this.fadeNode) {
      if (eq.monoAudio) {
        this.fadeNode.channelCount = 1;
        this.fadeNode.channelCountMode = 'explicit';
      } else {
        this.fadeNode.channelCount = 2;
        this.fadeNode.channelCountMode = 'max';
      }
    }

    if (this.limiterNode) {
      this.limiterNode.threshold.setTargetAtTime(limitActive ? -1.0 : 0, now, 0.02);
      this.limiterNode.ratio.setTargetAtTime(limitActive ? 12 : 1, now, 0.02);
    }

    if (!eqActive) {
      this.preampNode.gain.setTargetAtTime(1, now, 0.02);
      this.bassBoostFilter?.gain.setTargetAtTime(0, now, 0.02);
      this.loudnessHighFilter?.gain.setTargetAtTime(0, now, 0.02);
      this.compressorNode?.threshold.setTargetAtTime(0, now, 0.02);
      this.compressorNode?.ratio.setTargetAtTime(1, now, 0.02);
      this.reverbDryGain?.gain.setTargetAtTime(1, now, 0.03);
      this.reverbWetGain?.gain.setTargetAtTime(0, now, 0.03);
      return;
    }

    const effectivePreamp = this.getEffectivePreampDb(eq);
    const linearGain = Math.pow(10, effectivePreamp / 20);
    this.preampNode.gain.setTargetAtTime(Math.min(1.6, linearGain * 0.72), now, 0.02);

    const activeBands =
      mode === 31 && eq.bands31?.length === 31
        ? eq.bands31
        : mode === 15 && eq.bands15?.length === 15
        ? eq.bands15
        : eq.bands;

    const activeCount = mode;
    this.eqFilters.forEach((f, idx) => {
      const db = idx < activeCount ? (activeBands[idx] ?? 0) : 0;
      f.gain.setTargetAtTime(db, now, 0.02);
    });

    this.bassBoostFilter?.gain.setTargetAtTime(eq.bassBoost ? 6.5 : 0, now, 0.03);
    this.loudnessHighFilter?.gain.setTargetAtTime(eq.loudness ? 3.5 : 0, now, 0.03);

    if (this.compressorNode) {
      this.compressorNode.threshold.setTargetAtTime(eq.compressorEnabled ? -18 : 0, now, 0.03);
      this.compressorNode.ratio.setTargetAtTime(eq.compressorEnabled ? 4.5 : 1, now, 0.03);
    }

    this.reverbDryGain?.gain.setTargetAtTime(1 - wet * 0.35, now, 0.03);
    this.reverbWetGain?.gain.setTargetAtTime(wet, now, 0.03);
  }

  public computeFilterFrequencyResponse(
    eq: EqState,
    numPoints = 64
  ): { hz: number; db: number }[] {
    const mode: EqBandMode = eq.eqBandMode === 31 ? 31 : eq.eqBandMode === 15 ? 15 : 10;
    const freqs = getEqFrequenciesForMode(mode);
    const activeBands =
      mode === 31 && eq.bands31?.length === 31
        ? eq.bands31
        : mode === 15 && eq.bands15?.length === 15
        ? eq.bands15
        : eq.bands;
    const bypassed = !eq.enabled || eq.bypassAB;
    const effectivePreamp = bypassed ? 0 : this.getEffectivePreampDb(eq);

    if (this.ctx && this.eqFilters.length >= mode && this.activeBandMode === mode) {
      const freqArray = new Float32Array(numPoints);
      const minLog = Math.log10(20);
      const maxLog = Math.log10(20000);
      for (let i = 0; i < numPoints; i++) {
        freqArray[i] = Math.pow(10, minLog + (i / Math.max(1, numPoints - 1)) * (maxLog - minLog));
      }
      const totalMag = new Float32Array(numPoints).fill(1);
      const magTmp = new Float32Array(numPoints);
      const phaseTmp = new Float32Array(numPoints);

      const activeNodes: BiquadFilterNode[] = this.eqFilters.slice(0, mode);
      if (this.bassBoostFilter) activeNodes.push(this.bassBoostFilter);
      if (this.loudnessHighFilter) activeNodes.push(this.loudnessHighFilter);

      try {
        for (const node of activeNodes) {
          node.getFrequencyResponse(freqArray, magTmp, phaseTmp);
          for (let i = 0; i < numPoints; i++) {
            totalMag[i] *= magTmp[i] || 1;
          }
        }
        return Array.from(freqArray).map((hz, i) => ({
          hz,
          db: bypassed
            ? 0
            : Math.max(-18, Math.min(18, 20 * Math.log10(Math.max(1e-4, totalMag[i])) + effectivePreamp * 0.25)),
        }));
      } catch {
        // Fallback below if browser refuses getFrequencyResponse
      }
    }

    return computeEqFrequencyCurvePoints(
      freqs,
      bypassed ? activeBands.map(() => 0) : activeBands,
      effectivePreamp,
      !bypassed && eq.bassBoost,
      !bypassed && eq.loudness,
      numPoints
    );
  }

  public cancelCrossfade(): void {
    if (this.crossfadeTimer !== null) {
      window.clearTimeout(this.crossfadeTimer);
      window.clearInterval(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }
    this.isCrossfading = false;

    const standby = this.getStandbyDeckId();
    const standbyEl = this.decks[standby];
    if (standbyEl) {
      standbyEl.pause();
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      const activeGain = this.deckGainNodes[this.activeDeck];
      const standbyGain = this.deckGainNodes[standby];
      if (activeGain) {
        activeGain.gain.cancelScheduledValues(now);
        activeGain.gain.setValueAtTime(1, now);
      }
      if (standbyGain) {
        standbyGain.gain.cancelScheduledValues(now);
        standbyGain.gain.setValueAtTime(0, now);
      }
    }
  }

  public preloadStandbyBlob(key: string, blob: Blob): void {
    if (this.preloadedStandbyKey === key) return;
    const standby = this.getStandbyDeckId();
    const el = this.createDeckElement(standby);
    if (this.deckUrls[standby]) {
      URL.revokeObjectURL(this.deckUrls[standby]!);
      this.deckUrls[standby] = null;
    }
    this.deckUrls[standby] = URL.createObjectURL(blob);
    el.src = this.deckUrls[standby]!;
    el.preload = 'auto';
    el.load();
    this.preloadedStandbyKey = key;
  }

  public async crossfadeToBlob(
    blob: Blob,
    crossfadeSec: number,
    options: { preloadKey?: string; startPositionSec?: number; volume: number; muted: boolean; playbackRate: number }
  ): Promise<void> {
    this.ensureGraph();
    this.cancelCrossfade();

    const outgoingId = this.activeDeck;
    const incomingId = this.getStandbyDeckId();
    const outgoingEl = this.createDeckElement(outgoingId);
    const incomingEl = this.createDeckElement(incomingId);

    if (!options.preloadKey || this.preloadedStandbyKey !== options.preloadKey || !incomingEl.src) {
      if (this.deckUrls[incomingId]) {
        URL.revokeObjectURL(this.deckUrls[incomingId]!);
        this.deckUrls[incomingId] = null;
      }
      this.deckUrls[incomingId] = URL.createObjectURL(blob);
      incomingEl.src = this.deckUrls[incomingId]!;
      incomingEl.load();
    }
    this.preloadedStandbyKey = null;

    incomingEl.volume = Math.max(0, Math.min(1, options.volume));
    incomingEl.muted = options.muted;
    incomingEl.playbackRate = Math.max(0.5, Math.min(2.0, options.playbackRate));
    this.applyPitchSettingToElement(incomingEl as PitchAudioElement);
    if (options.startPositionSec && options.startPositionSec > 0) {
      incomingEl.currentTime = options.startPositionSec;
    }

    if (crossfadeSec <= 0.1 || !this.ctx || !this.deckGainNodes[incomingId] || !this.deckGainNodes[outgoingId]) {
      outgoingEl.pause();
      outgoingEl.currentTime = 0;
      this.activeDeck = incomingId;
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.deckGainNodes[incomingId]?.gain.setValueAtTime(1, now);
        this.deckGainNodes[outgoingId]?.gain.setValueAtTime(0, now);
      }
      await incomingEl.play();
      return;
    }

    const outGainNode = this.deckGainNodes[outgoingId]!;
    const inGainNode = this.deckGainNodes[incomingId]!;
    const now = this.ctx.currentTime;
    inGainNode.gain.cancelScheduledValues(now);
    inGainNode.gain.setValueAtTime(0.001, now);
    outGainNode.gain.cancelScheduledValues(now);
    outGainNode.gain.setValueAtTime(1, now);

    this.isCrossfading = true;
    this.activeDeck = incomingId;
    await incomingEl.play();

    const durationMs = Math.max(200, Math.min(12000, crossfadeSec * 1000));
    const durSec = durationMs / 1000;
    const endAt = this.ctx.currentTime + durSec;

    // Schedule sample-accurate equal-power curve on the native audio thread (zero JS interval jitter!)
    const steps = 16;
    const outCurve = new Float32Array(steps);
    const inCurve = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const { outGain, inGain } = equalPowerCrossfadeGains(t);
      outCurve[i] = Math.max(0.0001, outGain);
      inCurve[i] = Math.max(0.0001, inGain);
    }
    outGainNode.gain.setValueCurveAtTime(outCurve, this.ctx.currentTime, durSec);
    inGainNode.gain.setValueCurveAtTime(inCurve, this.ctx.currentTime, durSec);

    this.crossfadeTimer = window.setTimeout(() => {
      this.crossfadeTimer = null;
      this.isCrossfading = false;
      outgoingEl.pause();
      outgoingEl.currentTime = 0;
      if (this.ctx) {
        const settleAt = Math.max(this.ctx.currentTime, endAt);
        outGainNode.gain.cancelScheduledValues(settleAt);
        inGainNode.gain.cancelScheduledValues(settleAt);
        outGainNode.gain.setValueAtTime(0, settleAt);
        inGainNode.gain.setValueAtTime(1, settleAt);
      }
    }, durationMs + 60);
  }

  public triggerFadeIn(durationSec = 0): void {
    if (!this.ctx || !this.fadeNode) return;
    const now = this.ctx.currentTime;
    this.fadeNode.gain.cancelScheduledValues(now);
    if (durationSec <= 0) {
      this.fadeNode.gain.setValueAtTime(1, now);
      return;
    }
    this.fadeNode.gain.setValueAtTime(0.02, now);
    this.fadeNode.gain.linearRampToValueAtTime(1, now + Math.min(4, durationSec));
  }

  public async fadeOutAndPause(durationSec = 0.25): Promise<void> {
    this.cancelCrossfade();
    if (!this.ctx || !this.fadeNode || durationSec <= 0) {
      this.pause();
      return;
    }
    const now = this.ctx.currentTime;
    const dur = Math.min(3, durationSec);
    this.fadeNode.gain.cancelScheduledValues(now);
    this.fadeNode.gain.setValueAtTime(this.fadeNode.gain.value, now);
    this.fadeNode.gain.linearRampToValueAtTime(0.01, now + dur);
    await new Promise((r) => window.setTimeout(r, dur * 1000));
    this.pause();
    this.fadeNode.gain.setValueAtTime(1, this.ctx.currentTime);
  }

  public getPeakTelemetry(): { peakNormalized: number; clipping: boolean; peakDb: number } {
    if (!this.analyser || !this.peakBuffer) {
      return { peakNormalized: 0, clipping: false, peakDb: -60 };
    }
    this.analyser.getFloatTimeDomainData(this.peakBuffer);
    let max = 0;
    for (let i = 0; i < this.peakBuffer.length; i++) {
      const abs = Math.abs(this.peakBuffer[i]);
      if (abs > max) max = abs;
    }
    const clipping = max >= 0.985;
    const peakDb = max > 0.0001 ? Math.max(-60, 20 * Math.log10(max)) : -60;
    return { peakNormalized: Math.min(1, max), clipping, peakDb };
  }

  public loadBlob(blob: Blob, startPositionSec = 0): void {
    this.cancelCrossfade();
    const id = this.activeDeck;
    const audio = this.createDeckElement(id);
    if (this.deckPendingSeekHandlers[id]) {
      audio.removeEventListener('loadedmetadata', this.deckPendingSeekHandlers[id]!);
      this.deckPendingSeekHandlers[id] = null;
    }
    if (this.deckUrls[id]) {
      URL.revokeObjectURL(this.deckUrls[id]!);
      this.deckUrls[id] = null;
    }
    this.deckUrls[id] = URL.createObjectURL(blob);
    audio.src = this.deckUrls[id]!;
    audio.load();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.deckGainNodes[id]?.gain.setValueAtTime(1, now);
      this.deckGainNodes[this.getStandbyDeckId()]?.gain.setValueAtTime(0, now);
    }
    if (startPositionSec > 0) {
      const seekOnMeta = () => {
        if (Number.isFinite(audio.duration) && startPositionSec < audio.duration) {
          audio.currentTime = startPositionSec;
        }
        audio.removeEventListener('loadedmetadata', seekOnMeta);
        if (this.deckPendingSeekHandlers[id] === seekOnMeta) {
          this.deckPendingSeekHandlers[id] = null;
        }
      };
      this.deckPendingSeekHandlers[id] = seekOnMeta;
      audio.addEventListener('loadedmetadata', seekOnMeta);
    }
  }

  public async play(fadeInSec = 0): Promise<void> {
    this.ensureGraph();
    this.triggerFadeIn(fadeInSec);
    const audio = this.getAudioElement();
    await audio.play();
  }

  public pause(): void {
    this.cancelCrossfade();
    this.decks.A?.pause();
    this.decks.B?.pause();
  }

  public stop(): void {
    this.cancelCrossfade();
    for (const id of ['A', 'B'] as DeckId[]) {
      const el = this.decks[id];
      if (el) {
        el.pause();
        el.currentTime = 0;
      }
    }
  }

  public seek(sec: number): void {
    this.cancelCrossfade();
    const audio = this.getAudioElement();
    audio.currentTime = Math.max(0, sec);
  }

  public setVolume(vol: number, muted: boolean): void {
    const clamped = Math.max(0, Math.min(1, vol));
    for (const id of ['A', 'B'] as DeckId[]) {
      const el = this.createDeckElement(id);
      el.volume = clamped;
      el.muted = muted;
    }
  }

  private applyEffectiveBoostGain(): void {
    const target = Math.max(0, Math.min(2.5, this.volumeBoostGain * this.replayGainLinear));
    if (this.boostGainNode && this.ctx) {
      this.boostGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  public setVolumeBoostPercent(percent: number): void {
    const clamped = Math.max(0, Math.min(200, Number.isFinite(percent) ? percent : 100));
    this.volumeBoostGain = clamped / 100;
    this.applyEffectiveBoostGain();
  }

  public setReplayGainDb(gainDb: number | null | undefined, peak?: number): void {
    if (gainDb === null || gainDb === undefined || !Number.isFinite(gainDb)) {
      this.replayGainLinear = 1;
    } else {
      const clampedDb = Math.max(-18, Math.min(12, gainDb));
      let linear = Math.pow(10, clampedDb / 20);
      // Clip protection when peak metadata is available
      if (peak && Number.isFinite(peak) && peak > 0 && linear * peak > 0.99) {
        linear = 0.99 / peak;
      }
      this.replayGainLinear = Math.max(0.1, Math.min(2.0, linear));
    }
    this.applyEffectiveBoostGain();
  }

  public setAbPointA(sec: number | null): void {
    this.abPointA = sec !== null && Number.isFinite(sec) && sec >= 0 ? sec : null;
    if (this.abPointA !== null && this.abPointB !== null && this.abPointB <= this.abPointA + 0.25) {
      this.abPointB = null;
    }
  }

  public setAbPointB(sec: number | null): void {
    if (sec === null || !Number.isFinite(sec)) {
      this.abPointB = null;
      return;
    }
    if (this.abPointA === null) {
      this.abPointA = 0;
    }
    this.abPointB = sec > this.abPointA + 0.25 ? sec : null;
  }

  public clearAbRepeat(): void {
    this.abPointA = null;
    this.abPointB = null;
  }

  public getAbRepeat(): { pointA: number | null; pointB: number | null } {
    return { pointA: this.abPointA, pointB: this.abPointB };
  }

  public setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.5, Math.min(2.0, rate));
    for (const id of ['A', 'B'] as DeckId[]) {
      const el = this.createDeckElement(id);
      el.playbackRate = clamped;
      this.applyPitchSettingToElement(el as PitchAudioElement);
    }
  }

  public setPreservesPitch(preserves: boolean): void {
    this.preservesPitch = preserves;
    for (const id of ['A', 'B'] as DeckId[]) {
      const el = this.decks[id] as PitchAudioElement | null;
      if (el) this.applyPitchSettingToElement(el);
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getEngineState(): {
    active: boolean;
    sampleRate: number | null;
    state: string;
    activeDeck: DeckId;
    crossfading: boolean;
    bandMode: EqBandMode;
  } {
    return {
      active: !!this.ctx,
      sampleRate: this.ctx?.sampleRate ?? null,
      state: this.ctx?.state ?? 'standby',
      activeDeck: this.activeDeck,
      crossfading: this.isCrossfading,
      bandMode: this.activeBandMode,
    };
  }

  public dispose(): void {
    this.cancelCrossfade();
    for (const id of ['A', 'B'] as DeckId[]) {
      if (this.deckUrls[id]) {
        URL.revokeObjectURL(this.deckUrls[id]!);
        this.deckUrls[id] = null;
      }
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new NexusAudioEngine();
