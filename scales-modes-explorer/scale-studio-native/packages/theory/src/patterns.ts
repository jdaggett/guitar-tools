// Scale fingering patterns.
//
// 3NPS (three notes per string): from the root on the 6th, 5th (or 7th) string, three consecutive scale notes on
// every string up to the 1st. Fingers on each string follow the standard rule: half then whole step 1-2-4,
// whole then half 1-3-4, two whole steps 1-2-4 (index–middle stretch).
//
// Horizontal: the scale along one string, root to octave, shifting up the neck. Two-finger shifts: each pair of
// notes starts with the index; a half step above it takes the middle finger, a whole step the ring finger
// (three frets or more, the pinky).
//
// CAGED positions are the one-finger-per-fret boxes of fingeringFor() (fingering.ts); this file only covers the
// patterns that leave a single position.
import { mod } from './notes';

export type FingerPattern = 'caged' | '3nps-7' | '3nps-6' | '3nps-5' | 'horizontal';

export const FINGER_PATTERNS: { id: FingerPattern; label: string; title: string; strings7?: boolean }[] = [
  { id: '3nps-7', label: '3NPS · 7th string', title: 'Three notes per string from the root on the 7th (low B) string', strings7: true },
  { id: '3nps-6', label: '3NPS · 6th string', title: 'Three notes per string from the root on the 6th string' },
  { id: '3nps-5', label: '3NPS · 5th string', title: 'Three notes per string from the root on the 5th string' },
  { id: 'caged', label: 'CAGED position', title: 'One finger per fret in the selected position (the CAGED box around it)' },
  { id: 'horizontal', label: 'Horizontal', title: 'The scale along one string, root to octave, shifting up the neck' },
];

export interface PatternNote { i: number; f: number; m: number; finger: string }
export interface Pattern { kind: FingerPattern; notes: PatternNote[]; lo: number; hi: number; string: number; name: string }

const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'];

/** fingers for three notes on one string (frets a < b < c) */
export function threeNoteFingers(a: number, b: number, c: number): [number, number, number] {
  const g1 = b - a, g2 = c - b;
  if (c - a <= 2) return [1, 2, 3];          // two half steps: one finger per fret
  return [1, g1 <= g2 ? 2 : 3, 4];          // H-W and W-W: 1-2-4; W-H: 1-3-4
}

/** fingers along one string: pairs, each starting with the index finger */
export function horizontalFingers(frets: number[]): number[] {
  return frets.map((f, k) => {
    if (k % 2 === 0) return 1;
    const g = f - frets[k - 1];
    return g <= 1 ? 2 : g === 2 ? 3 : 4;
  });
}

/**
 * The notes of a fingering pattern, or null (CAGED, or the pattern doesn't fit on the neck).
 * open: open-string MIDI notes, index 0 = high e. set: the scale's intervals over rootPc (0–11).
 * anchor: the selected fret position, or null (then the lowest place the pattern fits).
 */
export function fingerPattern(open: number[], frets: number, rootPc: number, set: Set<number>, kind: FingerPattern, anchor: number | null): Pattern | null {
  if (kind === 'caged' || !set.size) return null;
  const N = open.length, ok = (f: number) => f >= 0 && f <= frets;
  const rootFrets = (s: number) => { const out: number[] = []; for (let f = 0; f <= frets; f++) if (mod(open[s] + f - rootPc) === 0) out.push(f); return out; };
  const order = (fs: number[]) => fs.slice().sort((a, b) => anchor !== null ? Math.abs(a - anchor) - Math.abs(b - anchor) || a - b : a - b);   // the root closest to the nut (an open string counts)
  const nextUp = (m: number) => { let x = m + 1; while (!set.has(mod(x - rootPc))) x++; return x; };

  if (kind === 'horizontal') {
    // the low strings (6th and 5th, and the 7th on a 7-string): the root nearest the position, or the lowest one
    const strs = [N - 1, N - 2].filter(s => s >= 0);
    const cands: { s: number; f: number }[] = [];
    strs.forEach(s => rootFrets(s).forEach(f => cands.push({ s, f })));
    cands.sort((a, b) => anchor !== null ? Math.abs(a.f - anchor) - Math.abs(b.f - anchor) || b.s - a.s : a.f - b.f || b.s - a.s);   // closest to the nut
    for (const c of cands) {
      const m0 = open[c.s] + c.f, ms = [m0]; while (ms[ms.length - 1] < m0 + 12) ms.push(nextUp(ms[ms.length - 1]));
      const fs = ms.map(m => m - open[c.s]); if (!fs.every(ok)) continue;
      const fg = horizontalFingers(fs);
      return { kind, string: c.s, name: `Horizontal · ${ORD[c.s]} string`, lo: fs[0], hi: fs[fs.length - 1],
        notes: fs.map((f, k) => ({ i: c.s, f, m: ms[k], finger: String(fg[k]) })) };
    }
    return null;
  }

  const s0 = { '3nps-7': 6, '3nps-6': 5, '3nps-5': 4 }[kind];
  if (s0 >= N) return null;
  for (const f0 of order(rootFrets(s0))) {
    let m = open[s0] + f0; const notes: PatternNote[] = []; let good = true;
    for (let s = s0; s >= 0 && good; s--) {
      const trio: number[] = [];
      for (let q = 0; q < 3; q++) { if (s !== s0 || q > 0) m = nextUp(m); trio.push(m); }
      const fs = trio.map(x => x - open[s]); if (!fs.every(ok)) { good = false; break; }
      const fg = fs[0] === 0 ? fs.map(f => Math.min(4, f)) : threeNoteFingers(fs[0], fs[1], fs[2]);   // from an open string: one finger per fret
      fs.forEach((f, k) => notes.push({ i: s, f, m: trio[k], finger: String(f === 0 ? 0 : fg[k]) }));
    }
    if (!good) continue;
    const fr = notes.map(n => n.f);
    return { kind, string: s0, name: `3NPS · root on the ${ORD[s0]} string`, notes, lo: Math.min(...fr), hi: Math.max(...fr) };
  }
  return null;
}

/** ascending through the pattern, then back down */
export const patternRun = (p: Pattern) => { const up = p.notes.slice().sort((a, b) => a.m - b.m); return [...up, ...up.slice(0, -1).reverse()]; };

/** which CAGED shape a position window is (by where the roots sit), for a 6-string neck */
export function cagedShapeName(open: number[], rootPc: number, lo: number, hi: number): string | null {
  const strs = new Set<number>();
  for (let s = 0; s < Math.min(6, open.length); s++) for (let f = lo; f <= hi; f++) if (mod(open[s] + f - rootPc) === 0) strs.add(s);
  const SHAPES: [string, number[]][] = [['E', [5, 3, 0]], ['A', [4, 2]], ['G', [5, 2, 0]], ['C', [4, 1]], ['D', [3, 1]]];
  let best: string | null = null, sc = 0;
  for (const [n, ss] of SHAPES) { const hit = ss.filter(s => strs.has(s)).length, v = hit / ss.length - [...strs].filter(s => !ss.includes(s)).length * 0.2; if (hit === ss.length && v > sc) { sc = v; best = n; } }
  return best;
}
