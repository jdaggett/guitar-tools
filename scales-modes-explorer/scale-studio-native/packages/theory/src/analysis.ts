// Which scales fit a chord, how they're ranked, interval labels, avoid notes, pentatonic shortcuts, the chords of a scale.
import { mod, nm, setOf, spell, spellIv } from './notes';
import { CHORDS } from './chords';
import { FAM, OUTSIDE_FAMS, SCALES, rotatedScale, type Scale } from './scales';

export interface Ranked { s: Scale; av: number[]; score: number; miss?: number[]; grp?: string }

export function fits(scale: { ints: number[] }, cset: Set<number>) {
  const s = setOf(scale.ints); for (const x of cset) if (!s.has(x)) return false; return true;
}

/** scale tones a half step above a chord tone (the ♭9 over a dominant is allowed) */
export function avoidNotes(scale: { ints: number[] }, cset: Set<number>): number[] {
  const isDom = cset.has(10) && (cset.has(4) || cset.has(5)) && !cset.has(3);
  const out: number[] = [];
  for (const x of scale.ints) {
    if (cset.has(x)) continue;
    if (cset.has(mod(x - 1))) { if (isDom && x === 1) continue; out.push(x); }
  }
  return out;
}

/** the interval label of x (0–11) over a chord (cset) in a scale (sset). cid: the chord type (♯5 vs ♭13 on augmented chords) */
export function label(x: number, cset: Set<number>, sset: Set<number>, cid?: string | null): string {
  switch (x) {
    case 0: return 'R';
    case 1: return '♭9';
    case 2: return (!cset.has(3) && !cset.has(4) && !cset.has(10) && !cset.has(11) && cset.has(7) && cset.size === 3) ? '2' : '9';
    case 3: return (sset.has(4) || cset.has(4)) && !cset.has(3) ? '♯9' : '♭3';
    case 4: return '3';
    case 5: return (cset.has(5) && !cset.has(4) && !cset.has(3) && !cset.has(2)) ? '4' : '11';
    case 6: return (sset.has(7) || cset.has(7)) ? '♯11' : '♭5';
    case 7: return '5';
    case 8: return (cset.has(8) && cid && CHORDS[cid] && CHORDS[cid].aug) ? '♯5' : (cset.has(8) || sset.has(7) || cset.has(7)) ? '♭13' : '♯5';
    case 9: return (cset.has(9) && cset.has(6) && cset.has(3) && !cset.has(4) && !cset.has(7) && !cset.has(10)) ? '𝄫7' : (cset.has(9) && !cset.has(10) && !cset.has(11)) ? '6' : '13';
    case 10: return '♭7';
    case 11: return '7';
  }
  return '';
}

/** column headings of the scale grid */
export const HEAD = ['R', '♭9', '9', '♯9 ♭3', '3', '11', '♯11 ♭5', '5', '♭13 ♯5', '13 6', '♭7', '7'];

/** exotic / symmetric scales that don't fit as written: the first mode of each that contains every chord tone */
export function outsideScales(cset: Set<number>): Ranked[] {
  const sig = (ints: number[]) => ints.join(',');
  const seen = new Set(SCALES.filter(s => fits(s, cset)).map(s => sig(s.ints)));
  const out: Ranked[] = [];
  SCALES.filter(s => OUTSIDE_FAMS.has(s.fam) && !fits(s, cset)).forEach(base => {
    for (let k = 1; k < base.ints.length; k++) {
      const sc = rotatedScale(base, k); if (!fits(sc, cset) || seen.has(sig(sc.ints))) continue;
      seen.add(sig(sc.ints)); const av = avoidNotes(sc, cset);
      out.push({ s: sc, av, score: av.length + FAM[sc.fam].w * 0.6 + (sc.ints.length !== 7 ? 0.4 : 0) + 1.5 }); break;
    }
  });
  return out.sort((a, b) => a.score - b.score);
}

/** the scales that fit a chord with no key context: fewest avoid notes, simpler families first */
export function rankExplorer(cid: string): Ranked[] {
  const cset = setOf(CHORDS[cid].ints);
  return SCALES.filter(s => fits(s, cset)).map(s => {
    const av = avoidNotes(s, cset);
    return { s, av, score: av.length + FAM[s.fam].w * 0.6 + (s.ints.length !== 7 ? 0.4 : 0) - (CHORDS[cid].pref === s.id ? 5 : 0) };
  }).sort((a, b) => a.score - b.score).concat(outsideScales(cset));
}

/** the scales that fit a chord inside a progression: favour the key's notes (keySet) and the progression's pitch pool */
export function rankContext(cid: string, rootPc: number, pool: Set<number>, keySet: Set<number>): Ranked[] {
  const cset = setOf(CHORDS[cid].ints);
  return SCALES.filter(s => fits(s, cset)).map(s => {
    const av = avoidNotes(s, cset); let inK = 0, inP = 0, out = 0;
    for (const x of s.ints) { const a = mod(rootPc + x); if (keySet.has(a)) inK++; if (!pool.has(a)) out++; else if (!keySet.has(a)) inP++; }
    const exotic = (s.fam === 'harmonic' && ![0, 4, 6].includes(s.mode!)) || (s.fam === 'melodic' && [1, 2].includes(s.mode!));
    return { s, av, score: -(3 * inK + inP - 4 * out) + av.length + FAM[s.fam].w * 0.3 + (s.ints.length !== 7 ? 6 : 0) + (exotic ? 3.5 : 0) + (OUTSIDE_FAMS.has(s.fam) && s.fam !== 'sym' ? 4 : 0) };
  }).sort((a, b) => a.score - b.score).concat(outsideScales(cset));
}

/** the parent scale of a mode ("these are the notes of F major") */
export function parentInfo(s: Scale, spelled: string[]) {
  if (!FAM[s.fam].parent) return null;
  const d = (7 - s.mode!) % 7;
  return { name: spelled[d] + ' ' + FAM[s.fam].parent, isParent: s.mode === 0, tonic: spelled[d] };
}

// Five-note boxes that sit inside the scale. Minor pentatonic first; minor-6, minor-♭6 and dominant pentatonics cover scales
// (harmonic minor, Mixolydian ♭6, Phrygian dominant…) that contain no minor pentatonic.
export const PENT_TYPES = [
  { name: 'minor pent', ints: [0, 3, 5, 7, 10], bonus: 1, alt: 3, altName: 'major pent' },
  { name: 'minor 6 pent', ints: [0, 3, 5, 7, 9], bonus: 0 },
  { name: 'dominant pent', ints: [0, 2, 4, 7, 10], bonus: 0 },
  { name: 'minor ♭6 pent', ints: [0, 3, 5, 7, 8], bonus: 0 },
] as { name: string; ints: number[]; bonus: number; alt?: number; altName?: string }[];

export interface Pent { rel: number; set: number[]; score: number; name: string; alt: string | null; avoid: boolean }

export function pentShortcuts(rootPc: number, cset: Set<number>, s: { ints: number[] }, spellMap: Record<number, string>): Pent[] {
  const sset = setOf(s.ints), av = new Set(avoidNotes(s, cset));
  const find = (allowAvoid: boolean) => {
    const res: Pent[] = [];
    for (const T of PENT_TYPES) for (let r = 0; r < 12; r++) {
      const p = T.ints.map(x => mod(r + x));
      if (!p.every(x => sset.has(x))) continue;
      const nAv = p.filter(x => av.has(x)).length; if (nAv && !allowAvoid) continue;
      let sc = T.bonus - nAv * 2; for (const x of p) { if (cset.has(x) && x !== 0 && x !== 7) sc += 2; else if (!cset.has(x)) sc += 1; }
      if (p.includes(0)) sc += 3;
      const abs = mod(rootPc + r), nmOf = (pc: number) => spellMap[mod(pc)] || nm(pc);
      res.push({ rel: r, set: p, score: sc, name: nmOf(abs) + ' ' + T.name, alt: T.alt ? nmOf(abs + T.alt) + ' ' + T.altName : null, avoid: nAv > 0 });
    }
    return res.sort((a, b) => b.score - a.score).slice(0, 3);
  };
  const strict = find(false);
  return strict.length ? strict : find(true);
}

// ---- the chords built on each degree of a 7-note scale ----
const SC_QUAL: Record<string, string> = { '0,4,7,11': 'maj7', '0,4,7,10': 'dom7', '0,3,7,10': 'm7', '0,3,6,10': 'm7b5', '0,3,7,11': 'mM7', '0,3,6,9': 'dim7', '0,4,8,11': 'maj7s5', '0,4,8,10': 'aug7' };
const TRI_QUAL: Record<string, string> = { '0,4,7': 'maj', '0,3,7': 'min', '0,3,6': 'dim', '0,4,8': 'aug' };
const RN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export interface ScaleChord { cid: string; rootPc: number; rn: string; name: string }
export function scaleChords(rootPc0: number, scale: { ints: number[] }, spelled: string[]): ScaleChord[] {
  const I = scale.ints; if (I.length !== 7) return [];
  const out: ScaleChord[] = [];
  for (let d = 0; d < 7; d++) {
    const st = [0, 2, 4, 6].map(k => mod(I[(d + k) % 7] - I[d])), rootPc = mod(rootPc0 + I[d]);
    const cid = SC_QUAL[st.join(',')] || TRI_QUAL[st.slice(0, 3).join(',')]; if (!cid || !CHORDS[cid]) continue;
    const ci = CHORDS[cid].ints.map(mod), minor = ci.includes(3) && !ci.includes(4), dim = ci.includes(6) && !ci.includes(7);
    let rn = RN[d]; if (minor || dim) rn = rn.toLowerCase();
    if (dim && ci.includes(10)) rn += 'ø'; else if (dim) rn += '°'; else if (ci.includes(8) && !ci.includes(7)) rn += '+';
    out.push({ cid, rootPc, rn, name: spelled[d] + CHORDS[cid].sfx });
  }
  return out;
}

/** note names for every pitch class in the scale (plus chord tones an exotic scale leaves out) */
export function spellMapFor(rootName: string, rootPc: number, cid: string, scale: { ints: number[] }) {
  const spelled = spell(rootName, scale.ints);
  const spellMap: Record<number, string> = {};
  scale.ints.forEach((x, i) => spellMap[mod(rootPc + x)] = spelled[i]);
  const cset = setOf(CHORDS[cid].ints), sset = setOf(scale.ints);
  CHORDS[cid].ints.forEach(x => {
    const p = mod(rootPc + x);
    if (!spellMap[p]) {
      const m = mod(x), l = label(m, cset, sset, cid), st = /♭5|♯5/.test(l) ? 4 : [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][m];
      spellMap[p] = spellIv(rootName, m, st);
    }
  });
  return { spelled, spellMap };
}

/** group ranked scales by family, families in order of their best scale */
export function groupRanked(ranked: Ranked[]): { fam: string; rows: Ranked[] }[] {
  const groups: Record<string, Ranked[]> = {};
  ranked.forEach(r => { const f = r.grp || r.s.fam; (groups[f] = groups[f] || []).push(r); });
  return Object.keys(groups)
    .sort((a, b) => ranked.findIndex(r => (r.grp || r.s.fam) === a) - ranked.findIndex(r => (r.grp || r.s.fam) === b))
    .map(fam => ({ fam, rows: groups[fam] }));
}
