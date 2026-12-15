// Web Audio engine: sampled instruments (decoded on first use) plus two synthesized ones.
// Samples are bundled with the app (src/audio/samples/*.json, base64 MP3) and loaded with dynamic import,
// so they work offline, from file:// (Electron) and from any web host.
import { INSTRUMENTS, instrumentById, nearestSample, type Instrument, type SampleBank } from './instruments';

const loaders: Record<SampleBank, () => Promise<{ default: Record<string, string> }>> = {
  piano: () => import('./samples/piano.json'),
  acoustic_guitar_steel: () => import('./samples/acoustic_guitar_steel.json'),
  acoustic_guitar_nylon: () => import('./samples/acoustic_guitar_nylon.json'),
  electric_guitar_clean: () => import('./samples/electric_guitar_clean.json'),
  electric_piano_1: () => import('./samples/electric_piano_1.json'),
  orchestral_harp: () => import('./samples/orchestral_harp.json'),
  string_ensemble_1: () => import('./samples/string_ensemble_1.json'),
};

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private banks = new Map<SampleBank, Map<number, AudioBuffer>>();
  private loading = new Map<SampleBank, Promise<void>>();
  instrument: Instrument = INSTRUMENTS[0];
  private volume = 0.8; // 0..1

  /** the AudioContext (created on first use, resumed if the browser suspended it) */
  context(): AudioContext {
    if (!this.ac) {
      this.ac = new AudioContext();
      const comp = this.ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master = this.ac.createGain();
      this.master.gain.value = this.curve(this.volume);
      this.master.connect(comp).connect(this.ac.destination);
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
    return this.ac;
  }

  private curve(v: number) { return Math.pow(v, 1.6) * 1.1; } // perceptual volume curve

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ac) this.master.gain.setTargetAtTime(this.curve(this.volume), this.ac.currentTime, 0.03);
  }

  /** choose an instrument; resolves when its samples are ready */
  async setInstrument(id: string): Promise<void> {
    this.instrument = instrumentById(id);
    if (this.instrument.type === 'sample') await this.loadBank(this.instrument.bank!);
  }

  loadBank(bank: SampleBank): Promise<void> {
    if (this.banks.has(bank)) return Promise.resolve();
    const pending = this.loading.get(bank);
    if (pending) return pending;
    const p = loaders[bank]().then(async mod => {
      const ac = this.context(), map = new Map<number, AudioBuffer>();
      await Promise.all(Object.entries(mod.default).map(async ([m, b64]) => {
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        try { map.set(+m, await ac.decodeAudioData(bytes.buffer)); } catch { /* skip a bad sample */ }
      }));
      this.banks.set(bank, map);
    });
    this.loading.set(bank, p);
    return p;
  }

  /** start a new playback group; stop() fades it out */
  newBus(): number {
    const ac = this.context();
    if (this.bus) this.fadeOut(this.bus);
    this.bus = ac.createGain();
    this.bus.connect(this.master!);
    return ac.currentTime + 0.06;
  }

  stop() { if (this.bus) { this.fadeOut(this.bus); this.bus = null; } }

  private fadeOut(g: GainNode) {
    const ac = this.ac!;
    g.gain.setTargetAtTime(0, ac.currentTime, 0.04);
    setTimeout(() => g.disconnect(), 300);
  }

  /** play one note: MIDI number, start time (AudioContext seconds), length in seconds, velocity 0..1 */
  note(midi: number, t: number, dur = 1.6, vel = 1) {
    const ac = this.context(), I = this.instrument;
    const out = ac.createGain();
    out.connect(this.bus ?? this.master!);
    if (I.type === 'sample') this.sample(I, out, midi, t, dur, vel);
    else if (I.type === 'organ') this.organ(out, midi, t, dur, vel);
    else this.pad(out, midi, t, dur, vel);
  }

  /** strum a chord: notes low to high, slightly staggered for plucked instruments */
  chord(midis: number[], t: number, dur = 1.8) {
    const gap = this.instrument.pluck ? 0.03 : 0.006;
    [...midis].sort((a, b) => a - b).forEach((m, j) => this.note(m, t + gap * j, dur, j === 0 ? 1 : 0.62));
  }

  private sample(I: Instrument, out: GainNode, midi: number, t: number, dur: number, vel: number) {
    const map = this.banks.get(I.bank!);
    if (!map) { this.loadBank(I.bank!); return; } // first use: still decoding
    const { sample, rate } = nearestSample(midi), buf = map.get(sample);
    if (!buf) return;
    const ac = this.ac!, src = ac.createBufferSource();
    src.buffer = buf; src.playbackRate.value = rate; src.connect(out);
    const g = (I.gain ?? 1) * vel * 0.32, hold = Math.max(dur, 0.1), rel = I.sustain ? 0.45 : 0.3;
    if (I.sustain) { out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(g, t + 0.08); }
    else out.gain.setValueAtTime(g, t);
    out.gain.setValueAtTime(g, t + hold);
    out.gain.exponentialRampToValueAtTime(0.0001, t + hold + rel);
    src.start(t); src.stop(t + hold + rel + 0.05);
  }

  private osc(type: OscillatorType, f: number, t: number, stop: number, dest: AudioNode) {
    const o = this.ac!.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(t); o.stop(stop);
  }

  private organ(out: GainNode, midi: number, t: number, dur: number, vel: number) {
    const ac = this.ac!, f = hz(midi), end = t + Math.max(dur, 0.2) + 0.6, g = ac.createGain(), peak = 0.055 * vel;
    g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.setValueAtTime(peak, t + Math.max(0.012, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
    // drawbars: fundamental, octave, 12th, 2 octaves, 3 octaves, sub-octave
    ([[1, 1], [2, 0.7], [3, 0.45], [4, 0.35], [8, 0.2], [0.5, 0.5]] as const).forEach(([m, amp]) => {
      const a = ac.createGain(); a.gain.value = amp; a.connect(g); this.osc('sine', f * m, t, end, a);
    });
  }

  private pad(out: GainNode, midi: number, t: number, dur: number, vel: number) {
    const ac = this.ac!, f = hz(midi), end = t + Math.max(dur, 0.2) + 0.6;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1500; fl.Q.value = 1.5; fl.connect(out);
    const g = ac.createGain(); g.connect(fl);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07 * vel, t + Math.min(0.25, dur * 0.4));
    g.gain.setValueAtTime(0.07 * vel, t + Math.max(0.26, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    [-8, 0, 8].forEach(c => this.osc('sawtooth', f * Math.pow(2, c / 1200), t, end, g)); // three slightly detuned saws
  }
}

/** one shared engine for the whole app */
export const audio = new AudioEngine();
