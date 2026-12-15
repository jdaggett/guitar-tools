// Chord types, names and families.
import { mod, nm, spellIv } from './notes';

export interface ChordType {
  /** full name */
  n: string;
  /** suffix after the root (e.g. "maj9") */
  sfx: string;
  /** intervals in semitones from the root (extensions above 12 allowed) */
  ints: number[];
  /** from the Gardiner chord set */
  g?: boolean;
  /** an example voicing */
  ex?: string;
  tip?: string;
  /** an augmented chord: interval 8 reads as ♯5 */
  aug?: boolean;
  /** a scale to prefer for this chord */
  pref?: string;
}

export const CHORDS: Record<string, ChordType> = {
  maj9: { n: 'Major 9', sfx: 'maj9', ints: [0, 4, 7, 11, 14], g: true, ex: 'x32430 (Cmaj9)', tip: 'His usual I or IV chord.' },
  m11: { n: 'Minor 11', sfx: 'm11', ints: [0, 3, 7, 10, 14, 17], g: true, ex: '5x553x (Am11)', tip: 'Sparse, open minor with the 11 rubbing against the ♭3.' },
  m9: { n: 'Minor 9', sfx: 'm9', ints: [0, 3, 7, 10, 14], g: true, ex: 'x3133x (Cm9)', tip: 'The standard neo-soul ii or vi chord.' },
  '13': { n: 'Dominant 13', sfx: '13', ints: [0, 4, 7, 10, 14, 21], g: true, ex: '3x345x (G13)', tip: 'Gospel-lift V chord.' },
  '7b13': { n: 'Dominant 7♭13', sfx: '7♭13', ints: [0, 4, 10, 20], g: true, ex: '3x344x (G7♭13)', tip: 'The darker partner of the 13 – one note moves down.' },
  maj7s11: { n: 'Major 7♯11', sfx: 'maj7♯11', ints: [0, 4, 7, 11, 18], g: true, ex: '8x997x (Cmaj7♯11)', tip: 'Lydian colour, his fusion sound.' },
  slash: { n: 'Triad over bass (♭VII/I)', sfx: '', ints: [0, 10, 14, 17], g: true, ex: '5x543x (G/A = A11)', tip: 'A triad a whole step below the bass: an 11 / 9sus4 sound with three notes.' },
  quartal: { n: 'Quartal voicing', sfx: ' quartal', ints: [0, 5, 10, 15], g: true, ex: 'xx7788 (A–D–G–C)', tip: 'Stacked 4ths; ambiguous, reads as m11 over this root.' },
  '69': { n: '6/9', sfx: '6/9', ints: [0, 4, 7, 9, 14], g: true, ex: 'x3223x (C6/9)', tip: 'Sweet and settled, no 7th. His phrase-ending chord.' },
  m7b5: { n: 'Half-diminished', sfx: 'm7♭5', ints: [0, 3, 6, 10], g: true, ex: 'x2323x (Bm7♭5)', tip: 'The ii of a minor ii–V–i.' },
  maj: { n: 'Major triad', sfx: '', ints: [0, 4, 7] },
  six: { n: 'Major 6th', sfx: '6', ints: [0, 4, 7, 9] },
  six11: { n: '6th sharp 11', sfx: '6(♯11)', ints: [0, 4, 7, 9, 18] },
  add9: { n: 'Add 9', sfx: 'add9', ints: [0, 4, 7, 14] },
  maj13: { n: 'Major 13th', sfx: 'maj13', ints: [0, 4, 7, 11, 14, 21] },
  m6: { n: 'Minor 6th', sfx: 'm6', ints: [0, 3, 7, 9] },
  m69: { n: 'Minor 6/9', sfx: 'm6/9', ints: [0, 3, 7, 9, 14] },
  m13: { n: 'Minor 13th', sfx: 'm13', ints: [0, 3, 7, 10, 14, 21] },
  mM9: { n: 'Minor (maj9)', sfx: 'm(maj9)', ints: [0, 3, 7, 11, 14] },
  dom9: { n: 'Dominant 9th', sfx: '9', ints: [0, 4, 7, 10, 14] },
  dom11: { n: 'Dominant 11th', sfx: '11', ints: [0, 7, 10, 14, 17] },
  aug: { n: 'Augmented', sfx: 'aug', ints: [0, 4, 8], aug: true },
  aug7: { n: 'Augmented 7th', sfx: '7♯5', ints: [0, 4, 8, 10], aug: true },
  aug9: { n: '9th sharp 5', sfx: '9♯5', ints: [0, 4, 8, 10, 14], aug: true },
  maj7s5: { n: 'Major 7th sharp 5', sfx: 'maj7♯5', ints: [0, 4, 8, 11], aug: true },
  sus2: { n: 'Suspended 2nd', sfx: 'sus2', ints: [0, 2, 7] },
  sus4: { n: 'Suspended 4th', sfx: 'sus4', ints: [0, 5, 7] },
  min: { n: 'Minor triad', sfx: 'm', ints: [0, 3, 7] },
  dim: { n: 'Diminished triad', sfx: '°', ints: [0, 3, 6] },
  maj7: { n: 'Major 7', sfx: 'maj7', ints: [0, 4, 7, 11] },
  m7: { n: 'Minor 7', sfx: 'm7', ints: [0, 3, 7, 10] },
  dom7: { n: 'Dominant 7', sfx: '7', ints: [0, 4, 7, 10] },
  sus7: { n: '7sus4', sfx: '7sus4', ints: [0, 5, 7, 10], pref: 'major4' },
  mM7: { n: 'Minor (maj7)', sfx: 'm(maj7)', ints: [0, 3, 7, 11] },
  dim7: { n: 'Diminished 7', sfx: '°7', ints: [0, 3, 6, 9] },
};

/** progression templates → chord types */
export const TPL: Record<string, string> = {
  maj9: 'maj9', m9: 'm9', m11: 'm11', '13': '13', '7b13': '7b13', maj7s11: 'maj7s11', slash: 'slash', quartal: 'quartal', '69': '69', m7b5: 'm7b5',
  s_7sus: 'sus7', s_vii: 'm7b5', s_mM7: 'mM7', s_ii: 'm7', s_iii: 'm7', s_vi: 'm7', s_I: 'maj7', s_V: 'dom7', s_dim: 'dim7', t_maj: 'maj', t_min: 'min', t_dim: 'dim',
};

/** the chord picker's groups, ordered from the plain chord up through the extensions */
export const CHORD_FAMILIES: { name: string; ids: string[] }[] = [
  { name: 'Major', ids: ['maj', 'six', '69', 'six11', 'add9', 'maj7', 'maj9', 'maj7s11', 'maj13'] },
  { name: 'Minor', ids: ['min', 'm6', 'm69', 'm7', 'm9', 'm11', 'm13', 'mM7', 'mM9', 'quartal'] },
  { name: 'Dominant', ids: ['dom7', 'dom9', 'dom11', '13', '7b13', 'slash'] },
  { name: 'Augmented', ids: ['aug', 'aug7', 'aug9', 'maj7s5'] },
  { name: 'Half-dim / dim', ids: ['dim', 'm7b5', 'dim7'] },
  { name: 'Suspended', ids: ['sus2', 'sus4', 'sus7'] },
];

export type BassSel = 'R' | '3' | '7' | '9';

/** a chord's name, e.g. "Cmaj7", "G/A", "C/E" (bass '3' / '7' adds a slash bass) */
export function chordName(cid: string, rootPc: number, flat?: boolean, bass?: string, rootName?: string): string {
  const c = CHORDS[cid], r = rootName || nm(rootPc, flat);
  let s = cid === 'slash' ? spellIv(r, 10, 6) + '/' + r : r + c.sfx;
  if (bass && bass !== 'R') {
    const set = new Set(c.ints.map(mod));
    const iv = bass === '3' ? (set.has(4) ? 4 : 3) : (set.has(11) ? 11 : 10);
    s += '/' + spellIv(r, iv, bass === '3' ? 2 : 6);
  }
  return s;
}

/** the interval of the chosen bass tone (R / 3 / 7 / 9), or null when the chord doesn't have it */
export function bassTone(cid: string, sel: BassSel): number | null {
  const c = new Set(CHORDS[cid].ints.map(mod));
  if (sel === '3') return c.has(4) ? 4 : c.has(3) ? 3 : null;
  if (sel === '7') return c.has(11) ? 11 : c.has(10) ? 10 : (cid === 'dim7' && c.has(9)) ? 9 : null;
  if (sel === '9') return c.has(2) ? 2 : null;
  return 0;
}

export const chordSet = (cid: string) => new Set(CHORDS[cid].ints.map(mod));
