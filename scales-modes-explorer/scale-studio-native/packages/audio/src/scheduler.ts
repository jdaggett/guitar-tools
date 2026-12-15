// A playback session: notes on the audio clock, and UI callbacks on timers that line up with them.
// start() cancels whatever was playing; stop() cancels everything.
import { audio, type AudioEngine } from './engine';

export class Scheduler {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private t0 = 0;
  constructor(private engine: AudioEngine = audio) {}

  /** begin a new session; returns play(midi, at, dur, vel) with `at` in seconds from now */
  start() {
    this.cancel();
    this.t0 = this.engine.newBus();
    return (midi: number, at: number, dur = 1.6, vel = 1) => this.engine.note(midi, this.t0 + at, dur, vel);
  }

  /** run fn `sec` seconds after the session started */
  later(sec: number, fn: () => void) { this.timers.push(setTimeout(fn, Math.max(0, sec * 1000))); }

  /** stop the timers (sound keeps ringing) */
  cancel() { this.timers.forEach(clearTimeout); this.timers = []; }

  /** stop timers and fade out the sound */
  stop() { this.cancel(); this.engine.stop(); }

  get pluck() { return !!this.engine.instrument.pluck; }
  get sustain() { return !!this.engine.instrument.sustain; }
}
