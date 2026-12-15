// Keys, the circle of fifths, key signatures and spelling chord roots in a key.
import { mod, nm, pcOf, spell, spellIv, nameFor } from './notes';
import { MAJ, MINOR_KEY } from './scales';
import { chordName } from './chords';

export const MAJ_KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const MIN_KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
export const CIRCLE = {
  major: { sharp: ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'], flat: ['F', 'B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭'] },
  minor: { sharp: ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'], flat: ['D', 'G', 'C', 'F', 'B♭', 'E♭', 'A♭'] },
};
/** the wheel: 12 slots clockwise from the top */
export const COF = {
  major: ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'],
  minor: ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'B♭', 'F', 'C', 'G', 'D'],
};
/** sharps (+) / flats (−) for each slot */
export const SIGN = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1];
export const sigText = (n: number) => n === 0 ? 'No sharps or flats' : Math.abs(n) + (n > 0 ? ' sharp' : ' flat') + (Math.abs(n) > 1 ? 's' : '');

/** does a key use flats? */
export const keyFlat = (name: string, minor: boolean) => name.includes('♭') || (!minor && name === 'F') || (minor && ['D', 'G', 'C', 'F'].includes(name));
export const flatPref = (pc: number, minor: boolean) => (minor ? [2, 7, 0, 5, 10, 3] : [5, 10, 3, 8, 1]).includes(mod(pc));

/** every key on the circle, major or minor */
export const keyRing = (minor: boolean) => { const c = CIRCLE[minor ? 'minor' : 'major']; return [...c.sharp, ...c.flat]; };

/** a key name as it appears on the circle (F♭ major → E major, E♯ minor → F minor) */
export function normaliseKey(name: string, minor: boolean): string {
  const rg = keyRing(minor);
  return rg.includes(name) ? name : rg.find(n => pcOf(n) === pcOf(name)) || name;
}

/** the relative key (C major ↔ A minor) */
export function relativeKey(name: string, fromMinor: boolean): string {
  const a = CIRCLE[fromMinor ? 'minor' : 'major'], b = CIRCLE[fromMinor ? 'major' : 'minor'];
  let i = a.sharp.indexOf(name); if (i >= 0) return b.sharp[i];
  i = a.flat.indexOf(name); return i >= 0 ? b.flat[i] : name;
}

/** spell a chord root from the key: diatonic roots take the key's spelling; ♭/♯ numerals bend the neighbouring degree */
export function rootInKey(keyName: string, minor: boolean, semis: number, roman: string): string {
  const ints = minor ? MINOR_KEY : MAJ, names = spell(keyName, ints), kp = pcOf(keyName), flat = keyFlat(keyName, minor), pc = mod(kp + semis);
  const i = ints.indexOf(mod(semis)); if (i >= 0) return names[i];
  const ok = (n: string) => !/𝄫|𝄪/.test(n) && !['F♭', 'C♭', 'E♯', 'B♯'].includes(n);
  if (roman.startsWith('♯')) {
    const j = ints.indexOf(mod(semis - 1));
    if (j >= 0) { const n = nameFor(names[j][0], pc, flat); if (ok(n)) return n; }
    return nm(pc, false);
  }
  const j = ints.indexOf(mod(semis + 1));
  if (j >= 0) { const n = nameFor(names[j][0], pc, flat); if (ok(n)) return n; }
  return nm(pc, roman.startsWith('♭') || flat);
}

/** the slot of a key on the wheel */
export function cofIndex(name: string, minor: boolean): number {
  const ring = minor ? COF.minor : COF.major;
  let i = ring.indexOf(name); if (i < 0) i = ring.findIndex(n => pcOf(n) === pcOf(name)); return i;
}

/** a key's signature: sharps (+) or flats (−); enharmonic keys count right (G♭ = 6 flats, C♯ = 7 sharps) */
export function keySignature(name: string, minor: boolean): number {
  const idx = cofIndex(name, minor);
  let sig = SIGN[idx < 0 ? 0 : idx];
  if (keyFlat(name, minor) && sig > 0) sig -= 12; else if (!keyFlat(name, minor) && sig < 0) sig += 12;
  return sig;
}

export interface KeyRef { name: string; minor: boolean }

/** the relative key, IV and V, spelled from the key */
export function relatedKeys(name: string, minor: boolean): { key: KeyRef; label: string }[] {
  return [
    { key: { name: minor ? spellIv(name, 3, 2) : spellIv(name, 9, 5), minor: !minor }, label: minor ? 'relative major' : 'relative minor' },
    { key: { name: spellIv(name, 5, 3), minor }, label: 'IV · subdominant' },
    { key: { name: spellIv(name, 7, 4), minor }, label: 'V · dominant' },
  ];
}

export interface DiatonicChord { rootName: string; rootPc: number; cid: string; roman: string; name: string }

/** the key's seven triads */
export function diatonicChords(name: string, minor: boolean): DiatonicChord[] {
  const steps = minor ? MINOR_KEY : MAJ;
  const q7 = minor ? ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'] : ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'];
  const rom = minor ? ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const names = spell(name, steps);
  return steps.map((st, k) => {
    const pc = mod(pcOf(name) + st);
    return { rootName: names[k], rootPc: pc, cid: q7[k], roman: rom[k], name: chordName(q7[k], pc, keyFlat(name, minor), 'R', names[k]) };
  });
}

/** the wheel's 24 slots for a home key: the outer (major) and inner (minor) names, and how each relates to the home key */
export function wheelSlots(home: KeyRef) {
  const idx = cofIndex(home.name, home.minor), HN = home.name, minor = home.minor;
  return Array.from({ length: 12 }, (_, i) => {
    const d = (i - idx + 12) % 12, near = d === 1 || d === 11;
    const major = d === 0 ? (minor ? spellIv(HN, 3, 2) : HN) : COF.major[i];
    const minorName = d === 0 ? (minor ? HN : spellIv(HN, 9, 5)) : COF.minor[i];
    const majCls = !minor && d === 0 ? 'self' : minor && d === 0 ? 'rel' : near ? 'near' : '';
    const minCls = minor && d === 0 ? 'self' : !minor && d === 0 ? 'rel' : near ? 'near' : '';
    return { i, major, minor: minorName, majCls, minCls };
  });
}
