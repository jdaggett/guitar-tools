// Scales and modes: the three parent scales' modes, pentatonics/blues, symmetric, exotic, Japanese and other world scales.
import { mod } from './notes';

export interface Scale {
  id: string;
  name: string;
  fam: string;
  ints: number[];
  /** mode number within its parent (major / melodic / harmonic families) */
  mode?: number;
  /** character notes: what makes the mode sound like itself */
  char: number[];
  desc: string;
  /** a rotation of another scale (for "Other scales") */
  rotOf?: string;
}

export const MAJ = [0, 2, 4, 5, 7, 9, 11], MEL = [0, 2, 3, 5, 7, 9, 11], HAR = [0, 2, 3, 5, 7, 8, 11];
export const MINOR_KEY = [0, 2, 3, 5, 7, 8, 10];
export const modesOf = (p: number[]) => p.map((_, m) => p.map((_, i) => mod(p[(m + i) % 7] - p[m])));

export interface Family { w: number; label: string; parent?: string }
export const FAM: Record<string, Family> = {
  major: { w: 0, label: 'Major-scale modes', parent: 'major' },
  pent: { w: 1, label: 'Pentatonic & blues' },
  melodic: { w: 2, label: 'Melodic-minor modes', parent: 'melodic minor' },
  harmonic: { w: 3, label: 'Harmonic-minor modes', parent: 'harmonic minor' },
  sym: { w: 4, label: 'Symmetric' },
  exotic: { w: 5, label: 'Exotic 7-note' },
  japan: { w: 6, label: 'Japanese pentatonic' },
  world: { w: 7, label: 'Other world scales' },
  other: { w: 9, label: 'Other scales (missing chord tones)' },
};
/** families whose scales are still offered (as a rotation, under their family) when they don't contain every chord tone */
export const OUTSIDE_FAMS = new Set(['sym', 'exotic', 'japan', 'world']);

export const SCALE_DEFS: Record<string, [string, number[], string][]> = {
  major: [
    ['Ionian (major)', [5, 11], 'Happy and settled. The 4th clashes with a major 3rd, so pass through it.'],
    ['Dorian', [9], 'Minor but warm and hopeful: the natural 6th is the whole flavour. The neo-soul minor sound.'],
    ['Phrygian', [1], 'Dark and Spanish-tinged from the ♭2.'],
    ['Lydian', [6], 'Major with the 4th raised: bright, floating, cinematic. The maj7♯11 sound.'],
    ['Mixolydian', [10], 'Major with a ♭7: bluesy, funky, the default dominant sound.'],
    ['Aeolian (natural minor)', [8], 'Plain sad minor; the ♭6 makes it darker than Dorian.'],
    ['Locrian', [1, 6], 'Unstable and dark, built for the m7♭5 chord. The ♭2 is an avoid note.']],
  melodic: [
    ['Melodic minor', [11], 'Minor with a major 7th: mysterious, "film noir". Made for m(maj7).'],
    ['Dorian ♭2', [1, 9], 'Dorian with a ♭2 – exotic, sus-flavoured.'],
    ['Lydian augmented', [8, 6], 'Lydian with a ♯5: very bright and unresolved.'],
    ['Lydian dominant', [6, 10], 'Mixolydian with a ♯11: dominant without the 4th clash. Great on 13 chords and tritone subs.'],
    ['Mixolydian ♭6', [8], 'Dominant with a ♭13 – bittersweet, the 7♭13 sound pulling toward minor.'],
    ['Locrian ♮2', [2, 6], 'Locrian with a natural 9: the smoother choice over m7♭5.'],
    ['Altered (super-Locrian)', [1, 3, 6, 8], 'Every tension altered (♭9 ♯9 ♯11 ♭13): maximum pull back to the tonic.']],
  harmonic: [
    ['Harmonic minor', [8, 11], 'Minor with a major 7th and ♭6: classical, dramatic.'],
    ['Locrian ♮6', [9, 6], 'm7♭5 with a natural 6.'],
    ['Ionian ♯5', [8], 'Major with a raised 5th.'],
    ['Dorian ♯4', [6, 9], 'Minor with a ♯4: eerie, Eastern European.'],
    ['Phrygian dominant', [1, 4], 'The V7 of a minor key: ♭9 and ♭13 over a major 3rd, Spanish/Middle-Eastern.'],
    ['Lydian ♯2', [3, 6], 'Bright and exotic.'],
    ['Ultralocrian', [9, 1], 'The vii°7 of harmonic minor: the diminished chord with a harmonic-minor parent.']],
};

export const SCALES: Scale[] = [];
for (const [fam, parentInts] of [['major', MAJ], ['melodic', MEL], ['harmonic', HAR]] as [string, number[]][]) {
  modesOf(parentInts).forEach((ints, m) => {
    const [name, ch, desc] = SCALE_DEFS[fam][m];
    SCALES.push({ id: fam + m, name, fam, ints, mode: m, char: ch, desc });
  });
}
SCALES.push(
  { id: 'majpent', name: 'Major pentatonic', fam: 'pent', ints: [0, 2, 4, 7, 9], char: [], desc: 'Five safe notes, no half steps, so nothing clashes.' },
  { id: 'minpent', name: 'Minor pentatonic', fam: 'pent', ints: [0, 3, 5, 7, 10], char: [], desc: 'The classic rock/blues box. Over minor chords it is the safest starting point.' },
  { id: 'blues', name: 'Minor blues', fam: 'pent', ints: [0, 3, 5, 6, 7, 10], char: [6], desc: 'Minor pentatonic plus the ♭5 "blue note".' },
  { id: 'majblues', name: 'Major blues', fam: 'pent', ints: [0, 2, 3, 4, 7, 9], char: [3], desc: 'Major pentatonic plus the ♭3 – gospel/country slide into the 3rd.' },
  { id: 'dimHW', name: 'Half-whole diminished', fam: 'sym', ints: [0, 1, 3, 4, 6, 7, 9, 10], char: [1, 3, 9], desc: 'Over dominant chords: ♭9, ♯9, ♯11 and 13 together. Repeats every minor 3rd.' },
  { id: 'dimWH', name: 'Whole-half diminished', fam: 'sym', ints: [0, 2, 3, 5, 6, 8, 9, 11], char: [2, 11], desc: 'The scale of the °7 chord: alternating whole and half steps.' },
  { id: 'whole', name: 'Whole tone', fam: 'sym', ints: [0, 2, 4, 6, 8, 10], char: [6, 8], desc: 'All whole steps: dreamy and unresolved, fits 7♯5 / 7♭13 chords.' },
  { id: 'augHex', name: 'Augmented (hexatonic)', fam: 'sym', ints: [0, 3, 4, 7, 8, 11], char: [3, 8], desc: 'Two augmented triads a half step apart (minor 3rd, half step, repeating): the maj7♯5 sound.' },
  { id: 'augInv', name: 'Augmented inverse', fam: 'sym', ints: [0, 1, 4, 5, 8, 9], char: [1, 8], desc: 'Half step, minor 3rd, repeating every major 3rd: a mirror of the augmented scale.' },
  { id: 'tritone', name: 'Tritone scale', fam: 'sym', ints: [0, 1, 4, 6, 7, 10], char: [1, 6], desc: 'Two major triads a tritone apart: a dominant with ♭9 and ♯11, the tritone-sub sound in one scale.' },
  { id: 'chromatic', name: 'Chromatic', fam: 'sym', ints: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], char: [], desc: 'All twelve notes. Every chord tone is in; everything else is a passing note.' },
  { id: 'hungMin', name: 'Hungarian minor', fam: 'exotic', ints: [0, 2, 3, 6, 7, 8, 11], char: [6, 11], desc: 'Harmonic minor with a ♯4: two augmented 2nds, the "Gypsy" minor sound. Made for m(maj7).' },
  { id: 'hungMaj', name: 'Hungarian major', fam: 'exotic', ints: [0, 3, 4, 6, 7, 9, 10], char: [3, 6], desc: '♯9 and ♯11 around a major 3rd and ♭7: a bright, exotic dominant.' },
  { id: 'dblHarm', name: 'Double harmonic (Byzantine)', fam: 'exotic', ints: [0, 1, 4, 5, 7, 8, 11], char: [1, 8, 11], desc: '♭2 and ♭6 around a major triad and major 7th: the Arabic / Byzantine sound, with two augmented 2nds.' },
  { id: 'neaMin', name: 'Neapolitan minor', fam: 'exotic', ints: [0, 1, 3, 5, 7, 8, 11], char: [1, 11], desc: 'Harmonic minor with a ♭2: dark and operatic.' },
  { id: 'neaMaj', name: 'Neapolitan major', fam: 'exotic', ints: [0, 1, 3, 5, 7, 9, 11], char: [1, 9], desc: 'Melodic minor with a ♭2: minor, but bright on top.' },
  { id: 'persian', name: 'Persian', fam: 'exotic', ints: [0, 1, 4, 5, 6, 8, 11], char: [1, 6, 8], desc: '♭2, ♭5 and ♭6 around a major 3rd and major 7th: very tense, Middle-Eastern.' },
  { id: 'enigmatic', name: 'Enigmatic', fam: 'exotic', ints: [0, 1, 4, 6, 8, 10, 11], char: [1, 6, 8], desc: 'Verdi\'s puzzle scale: a ♭2, then whole steps up to the leading tone.' },
  { id: 'hirajoshi', name: 'Hirajōshi', fam: 'japan', ints: [0, 2, 3, 7, 8], char: [8], desc: 'Japanese koto tuning: minor with a ♭6 and no 4th or 7th – Aeolian with gaps.' },
  { id: 'iwato', name: 'Iwato', fam: 'japan', ints: [0, 1, 5, 6, 10], char: [1, 6], desc: 'Stark and dark: ♭2 and ♭5, no 3rd and no 5th. Very tense.' },
  { id: 'inScale', name: 'In (Miyako-bushi)', fam: 'japan', ints: [0, 1, 5, 7, 8], char: [1, 8], desc: 'The urban Japanese scale: half steps above the root and the 5th, no 3rd.' },
  { id: 'insen', name: 'Insen', fam: 'japan', ints: [0, 1, 5, 7, 10], char: [1], desc: 'In with a ♭7 instead of the ♭6: the shakuhachi sound.' },
  { id: 'kumoi', name: 'Kumoi', fam: 'japan', ints: [0, 2, 3, 7, 9], char: [9], desc: 'Minor with a 6th and no 4th or 7th: gentle and melancholy.' },
  { id: 'yo', name: 'Yo', fam: 'japan', ints: [0, 2, 5, 7, 9], char: [], desc: 'Folk-song scale with no half steps and no 3rd – neither major nor minor.' },
  { id: 'prometheus', name: 'Prometheus', fam: 'world', ints: [0, 2, 4, 6, 9, 10], char: [6, 10], desc: 'Scriabin\'s "mystic chord" as a scale: whole-tone colour with a 6th.' },
  { id: 'egyptian', name: 'Egyptian (suspended pentatonic)', fam: 'world', ints: [0, 2, 5, 7, 10], char: [], desc: 'No 3rd: an open, sus-sounding pentatonic, great over 7sus4.' },
  { id: 'bebopDom', name: 'Bebop dominant', fam: 'world', ints: [0, 2, 4, 5, 7, 9, 10, 11], char: [11], desc: 'Mixolydian plus a passing major 7th, so chord tones fall on the beat in eighth-note lines.' },
  { id: 'bebopMaj', name: 'Bebop major', fam: 'world', ints: [0, 2, 4, 5, 7, 8, 9, 11], char: [8], desc: 'Major plus a passing ♯5 / ♭6, so chord tones fall on the beat.' },
);

/** every scale by id (rotations are added on demand by rotatedScale) */
export const SC: Record<string, Scale> = Object.fromEntries(SCALES.map(s => [s.id, s]));

const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
/** a scale started on its k-th note (so its intervals line up with a chord); cached in SC */
export function rotatedScale(base: Scale, k: number): Scale {
  const id = base.id + '@' + k; if (SC[id]) return SC[id];
  const r = base.ints[k], ints = base.ints.map(x => mod(x - r)).sort((a, b) => a - b);
  const sc: Scale = {
    id, name: `${base.name}, mode ${k + 1}`, fam: base.fam, ints, char: (base.char || []).map(x => mod(x - r)).filter(x => x !== 0),
    desc: `${base.name} started on its ${ORD[k]} note, so its intervals line up with this chord. ${base.desc}`, rotOf: base.id,
  };
  SC[id] = sc; return sc;
}

/** look up a scale by id, including rotations ("dimHW@2") */
export function scaleById(id: string): Scale | undefined {
  if (SC[id]) return SC[id];
  const m = /^(.+)@(\d+)$/.exec(id);
  if (m && SC[m[1]]) return rotatedScale(SC[m[1]], +m[2]);
  return undefined;
}

// ---- the Modes tab's extra families ----
export const AM_FAM: Record<string, string> = {
  major: 'Major-scale modes', melodic: 'Melodic-minor modes', harmonic: 'Harmonic-minor modes', harmMaj: 'Harmonic-major modes', dblHarmM: 'Double-harmonic modes',
  pent: 'Pentatonic, hexatonic & blues', sym: 'Symmetric', messiaen: 'Messiaen modes of limited transposition', exotic: 'Exotic 7-note', japan: 'Japanese pentatonic', world: 'Other world scales',
};
const HMAJ = [0, 2, 4, 5, 7, 8, 11], DBLH = [0, 1, 4, 5, 7, 8, 11];
export interface ModeRow { id: string; fam: string; ints: number[]; name: string; desc?: string }
const AM_EXTRA: ModeRow[] = [
  ...modesOf(HMAJ).map((ints, m) => ({
    id: 'hmaj' + m, fam: 'harmMaj', ints,
    name: ['Harmonic major', 'Dorian ♭5', 'Phrygian ♭4', 'Lydian ♭3', 'Mixolydian ♭2', 'Lydian augmented ♯2', 'Locrian ♭♭7'][m],
    desc: ['Major with a ♭6: bright, with a sudden shadow.', 'Dorian with a ♭5.', 'Phrygian with a ♭4 (a major 3rd).', 'Lydian with a minor 3rd.', 'Mixolydian with a ♭2.', 'Lydian augmented with a ♯2.', 'Locrian with a diminished 7th.'][m],
  })),
  ...modesOf(DBLH).map((ints, m) => ({
    id: 'dblh' + m, fam: 'dblHarmM', ints,
    name: ['Double harmonic major (Byzantine)', 'Lydian ♯2 ♯6', 'Ultraphrygian', 'Hungarian minor', 'Oriental', 'Ionian ♯2 ♯5', 'Locrian ♭♭3 ♭♭7'][m],
    desc: ['Two augmented 2nds around a major triad: the Arabic / Byzantine sound.', 'Lydian with ♯2 and ♯6.', 'Phrygian with a ♭4 and diminished 7th.', 'Harmonic minor with a ♯4: the "Gypsy" minor.', 'Mixolydian with ♭2 and ♭5.', 'Ionian with ♯2 and ♯5.', 'Locrian with a diminished 3rd and 7th.'][m],
  })),
  { id: 'hexMaj', fam: 'pent', ints: [0, 2, 4, 5, 7, 9], name: 'Hexatonic major', desc: 'Major pentatonic plus the 4 (the major scale without its 7th): fits Ionian and Mixolydian.' },
  { id: 'hexMin', fam: 'pent', ints: [0, 2, 3, 5, 7, 10], name: 'Hexatonic minor', desc: 'Minor pentatonic plus the 2 (natural minor without its 6th): fits Dorian and Aeolian.' },
  { id: 'mess1', fam: 'messiaen', ints: [0, 2, 4, 6, 8, 10], name: 'Messiaen mode 1', desc: '= the whole-tone scale. 2 transpositions.' },
  { id: 'mess2', fam: 'messiaen', ints: [0, 1, 3, 4, 6, 7, 9, 10], name: 'Messiaen mode 2', desc: '= the half-whole diminished (octatonic) scale. 3 transpositions.' },
  { id: 'mess3', fam: 'messiaen', ints: [0, 2, 3, 4, 6, 7, 8, 10, 11], name: 'Messiaen mode 3', desc: 'Whole step, half, half, repeating every major 3rd. 4 transpositions.' },
  { id: 'mess4', fam: 'messiaen', ints: [0, 1, 2, 5, 6, 7, 8, 11], name: 'Messiaen mode 4', desc: 'Half, half, minor 3rd, half, repeating every tritone. 6 transpositions.' },
  { id: 'mess5', fam: 'messiaen', ints: [0, 1, 5, 6, 7, 11], name: 'Messiaen mode 5', desc: 'Half, major 3rd, half, repeating every tritone. 6 transpositions.' },
  { id: 'mess6', fam: 'messiaen', ints: [0, 2, 4, 5, 6, 8, 10, 11], name: 'Messiaen mode 6', desc: 'Whole, whole, half, half, repeating every tritone. 6 transpositions.' },
  { id: 'mess7', fam: 'messiaen', ints: [0, 1, 2, 3, 5, 6, 7, 8, 9, 11], name: 'Messiaen mode 7', desc: 'Half, half, half, whole, half, repeating every tritone. 6 transpositions.' },
];
/** every scale and mode for the Modes tab */
export function allModes(): ModeRow[] {
  const out: ModeRow[] = SCALES.filter(s => !s.rotOf && s.id !== 'dblHarm').map(s => ({ ...s }));
  out.forEach(s => { if (s.id === 'hungMin') s.fam = 'exotic'; });
  return out.concat(AM_EXTRA).filter(s => AM_FAM[s.fam]);
}
export const AM_ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const AM_IV = ['R', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
