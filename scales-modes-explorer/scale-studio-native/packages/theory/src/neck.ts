// The guitar neck: tuning (6 or 7 strings), number of frets, and the selected position window.
// Every fretboard function takes a Neck, so the theory code has no global state.
import { mod } from './notes';
import type { BassSel } from './chords';

/** standard tunings, high e → low (MIDI numbers) */
export const TUNINGS: Record<number, number[]> = { 6: [64, 59, 55, 50, 45, 40], 7: [64, 59, 55, 50, 45, 40, 35] };
export const STRING_NAMES = ['E', 'B', 'G', 'D', 'A', 'E', 'B'];

export interface Neck {
  /** open-string MIDI notes, index 0 = the high e string */
  open: number[];
  /** number of frets shown (12–16) */
  frets: number;
  /** selected position (a fret), or null for the whole fretboard */
  pos: number | null;
  /** position width in frets (5–8) */
  width: number;
  /** Fingerings in Scale mode: positions are 6 frets (one finger per fret, stretches with 1 and 4) */
  fingLock: boolean;
  /** which chord tone sits lowest in chord shapes (R / 3 / 7 / 9) */
  bassSel: BassSel;
}

export const makeNeck = (strings = 6, frets = 12, extra: Partial<Neck> = {}): Neck =>
  ({ open: TUNINGS[strings].slice(), frets, pos: null, width: 5, fingLock: false, bassSel: 'R', ...extra });

export const ns = (k: Neck) => k.open.length;
export const strs = (k: Neck) => [...Array(k.open.length).keys()];
/** how many frets a position spans */
export const pw = (k: Neck, _lo?: number) => k.fingLock ? 6 : k.width;
/** the lowest fret of the selected position (it ends at the last fret near the top of the neck) */
export const posLo = (k: Neck) => Math.min(k.pos!, k.frets - pw(k, k.pos === 0 ? 0 : 1) + 1);

export interface Zone { lo: number; hi: number; center: number }
/** the selected position, or a 5-fret window around the root on the low E string */
export function zone(k: Neck, rootPc: number): Zone {
  if (k.pos !== null) { const lo = posLo(k), w = pw(k, lo); return { lo, hi: lo + w - 1, center: lo + (w - 1) / 2 }; }
  const c = mod(rootPc - 4);
  return { lo: Math.max(0, c - 1), hi: Math.min(k.frets, c + 3), center: c + 1 };
}

/** a note on the neck: string i (0 = high e), fret f, MIDI m */
export interface Loc { i: number; f: number; m: number }
/** a note in a chord shape, with its finger (0 = open) */
export interface ShapeNote extends Loc { finger: number }
export type Shape = ShapeNote[] & { caged?: string };

/** the place nearest `center` that sounds `midi` (inside lo..hi when given) */
export function locate(k: Neck, midi: number, center: number, lo?: number, hi?: number): Loc | null {
  let best: (Loc & { d: number }) | null = null;
  for (let i = 0; i < ns(k); i++) {
    const f = midi - k.open[i]; if (f < 0 || f > k.frets) continue;
    const d = Math.abs(f - center) + (lo !== undefined && (f < lo || f > hi!) ? 20 : 0) + i * 0.01;
    if (!best || d < best.d) best = { i, f, d, m: midi };
  }
  return best;
}

/** every place a pitch class sounds on the neck */
export function placesOf(k: Neck, pc: number): Loc[] {
  const out: Loc[] = [];
  for (let i = 0; i < ns(k); i++) for (let f = 0; f <= k.frets; f++) if (mod(k.open[i] + f) === mod(pc)) out.push({ i, f, m: k.open[i] + f });
  return out;
}

/** the lowest fret of a shape (0 when it uses an open string) */
export function shapeLo(v: { f: number }[]): number {
  const fs = v.map(n => n.f), fr = fs.filter(f => f > 0);
  return fs.includes(0) || !fr.length ? 0 : Math.min(...fr);
}

/** the position window a shape sits in (width frets, starting at its lowest fret) */
export function shapeWindow(k: Neck, v: { f: number }[], width = k.width) {
  const lo = Math.max(0, Math.min(shapeLo(v), k.frets - width + 1));
  return { lo, hi: Math.min(k.frets, lo + width - 1) };
}
