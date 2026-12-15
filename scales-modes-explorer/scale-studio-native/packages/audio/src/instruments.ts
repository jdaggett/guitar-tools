// The instruments in the sound menu.
// Piano: Salamander Grand Piano by Alexander Holm (CC BY 3.0).
// Guitars, electric piano, harp and strings: FluidR3 GM soundfont by Frank Wen (MIT), via midi-js-soundfonts.
// Synth pad and organ are synthesized in the browser.

export type SampleBank =
  | 'piano' | 'acoustic_guitar_steel' | 'acoustic_guitar_nylon' | 'electric_guitar_clean'
  | 'electric_piano_1' | 'orchestral_harp' | 'string_ensemble_1';

export interface Instrument {
  id: string;
  name: string;
  type: 'sample' | 'pad' | 'organ';
  /** which sample set (for type 'sample') */
  bank?: SampleBank;
  /** level trim so all instruments sound about equally loud */
  gain?: number;
  /** plucked: chords are strummed (notes slightly staggered) */
  pluck?: boolean;
  /** held sound: fades in and holds until released */
  sustain?: boolean;
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'electric', name: 'Clean electric guitar', type: 'sample', bank: 'electric_guitar_clean', gain: 4.5, pluck: true },
  { id: 'acoustic', name: 'Steel-string acoustic', type: 'sample', bank: 'acoustic_guitar_steel', gain: 5, pluck: true },
  { id: 'nylon', name: 'Nylon-string guitar', type: 'sample', bank: 'acoustic_guitar_nylon', gain: 5, pluck: true },
  { id: 'piano', name: 'Grand piano', type: 'sample', bank: 'piano', gain: 1.7 },
  { id: 'rhodes', name: 'Electric piano', type: 'sample', bank: 'electric_piano_1', gain: 4.5 },
  { id: 'harp', name: 'Harp', type: 'sample', bank: 'orchestral_harp', gain: 5, pluck: true },
  { id: 'strings', name: 'Strings', type: 'sample', bank: 'string_ensemble_1', gain: 6, sustain: true },
  { id: 'pad', name: 'Synth pad', type: 'pad', sustain: true },
  { id: 'organ', name: 'Organ', type: 'organ', sustain: true },
];

export const SOUND_CREDITS =
  'Piano: Salamander Grand Piano by Alexander Holm (CC BY 3.0). Guitars, electric piano, harp and strings: ' +
  'FluidR3 GM soundfont by Frank Wen (MIT), via midi-js-soundfonts. Synth pad and organ are synthesized in the browser.';

/** Samples exist every minor third from C2 (36) to C7 (96). */
export const SAMPLE_LO = 36, SAMPLE_HI = 96, SAMPLE_STEP = 3;

/** The sample to use for a MIDI note, and how far to re-pitch it (playback rate). */
export function nearestSample(midi: number): { sample: number; rate: number } {
  const sample = Math.max(SAMPLE_LO, Math.min(SAMPLE_HI, SAMPLE_LO + SAMPLE_STEP * Math.round((midi - SAMPLE_LO) / SAMPLE_STEP)));
  return { sample, rate: Math.pow(2, (midi - sample) / 12) };
}

export const instrumentById = (id: string) => INSTRUMENTS.find(i => i.id === id) ?? INSTRUMENTS[0];
