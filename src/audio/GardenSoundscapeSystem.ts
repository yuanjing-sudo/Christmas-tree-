import { WeatherType } from '../types';

export interface SoundscapeOptions {
  masterVolume?: number;
  lowPower?: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Optional natural ambience. Audio is created only after an explicit user
 * gesture, respects the master mute toggle, and has a complete stop/dispose
 * path so the game never leaves a hidden audio loop running.
 */
export class GardenSoundscapeSystem {
  private readonly random: () => number;
  private readonly masterVolume: number;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private enabled = false;
  private muted = false;
  private weather: WeatherType = 'snow';
  private hour = 14;
  private wind = 0.2;
  private elapsed = 0;
  private nextCall = 2;
  private disposed = false;

  constructor(options: SoundscapeOptions = {}) {
    this.masterVolume = clamp(options.masterVolume ?? 0.32, 0, 0.8);
    this.random = seeded(424242);
  }

  start() {
    if (this.disposed || typeof window === 'undefined') return false;
    if (!this.context) this.createAudioGraph();
    if (!this.context || !this.master) return false;
    this.enabled = true;
    this.context.resume();
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.context.currentTime, 0.25);
    this.nextCall = 0.8 + this.random() * 2.2;
    return true;
  }

  stop() {
    this.enabled = false;
    if (this.context && this.master) {
      this.master.gain.cancelScheduledValues(this.context.currentTime);
      this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.18);
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.context || !this.master) return;
    this.master.gain.setTargetAtTime(muted || !this.enabled ? 0 : this.masterVolume, this.context.currentTime, 0.12);
  }

  setEnvironment(weather: WeatherType, hour: number, wind: number) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    this.wind = clamp(wind, 0, 1.5);
    if (!this.context || !this.windGain || !this.windFilter) return;
    const now = this.context.currentTime;
    const cold = weather === 'snow' || weather === 'frost';
    this.windFilter.frequency.setTargetAtTime(cold ? 420 : 680, now, 0.4);
    this.windGain.gain.setTargetAtTime((0.012 + this.wind * 0.035) * (weather === 'windy' ? 1.5 : 1), now, 0.5);
  }

  private createAudioGraph() {
    const AudioContextConstructor = window.AudioContext;
    this.context = new AudioContextConstructor();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);

    const bufferLength = this.context.sampleRate * 2;
    const buffer = this.context.createBuffer(1, bufferLength, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < bufferLength; i++) {
      channel[i] = (this.random() * 2 - 1) * (0.45 + Math.sin(i / bufferLength * Math.PI) * 0.12);
    }
    this.windSource = this.context.createBufferSource();
    this.windSource.buffer = buffer;
    this.windSource.loop = true;
    this.windFilter = this.context.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 520;
    const windEnvelope = this.context.createGain();
    windEnvelope.gain.value = 0.6;
    this.windGain = this.context.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(this.windFilter);
    this.windFilter.connect(windEnvelope);
    windEnvelope.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSource.start();
  }

  private playNatureCall() {
    if (!this.context || !this.master || this.muted || !this.enabled) return;
    const context = this.context;
    const now = context.currentTime;
    const night = this.hour < 6 || this.hour > 19;
    const cold = this.weather === 'snow' || this.weather === 'frost';
    if (cold && this.random() < 0.65) return;

    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const filter = context.createBiquadFilter();
    const frequency = night ? 1650 + this.random() * 450 : 1850 + this.random() * 950;
    const duration = night ? 0.24 + this.random() * 0.16 : 0.12 + this.random() * 0.12;
    oscillator.type = night ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * (0.78 + this.random() * 0.3), now + duration);
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = night ? 7 : 9;
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(night ? 0.018 : 0.025, now + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  animate(delta: number) {
    if (this.disposed || !this.enabled || this.muted || !this.context) return;
    this.elapsed += Math.min(0.05, Math.max(0, delta));
    this.nextCall -= delta;
    if (this.nextCall <= 0) {
      this.playNatureCall();
      const night = this.hour < 6 || this.hour > 19;
      const cold = this.weather === 'snow' || this.weather === 'frost';
      this.nextCall = (night ? 4.2 : 2.2) + this.random() * (cold ? 7 : 5);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    try { this.windSource?.stop(); } catch { /* already stopped */ }
    this.windSource?.disconnect();
    this.windFilter?.disconnect();
    this.windGain?.disconnect();
    this.master?.disconnect();
    void this.context?.close();
    this.context = null;
    this.windSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.master = null;
  }
}
