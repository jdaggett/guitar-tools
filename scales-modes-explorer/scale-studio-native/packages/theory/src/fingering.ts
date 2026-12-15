// Scale-mode fingerings: one finger per fret inside a position, a hand shift per string when the top note needs a 5th finger,
// and in a 6-fret position a distinct finger for each of a string's notes.
import { mod } from './notes';
import { ns, type Neck } from './neck';
import type { Win } from './runs';

/** finger(i, f) → '0'..'4', or null when Fingerings has no position to number */
export function fingeringFor(k: Neck, rootPc: number, sset: Set<number>, shown: (x: number) => boolean, fz: Win): (i: number, f: number) => string {
  let idx: number | null = null, best = -1;
  for (let c = Math.max(1, fz.lo); c <= (fz.lo === 0 ? 1 : fz.lo + 1); c++) { // the open position: index on fret 1
    let n = 0; for (let i = 0; i < ns(k); i++) for (let f = c; f <= c + 3; f++) { const x = mod(k.open[i] + f - rootPc); if (sset.has(x) && shown(x)) n++; }
    if (n > best) { best = n; idx = c; }
  }
  const base: number[] = [], FG6: Record<number, Record<number, number>> = {};
  for (let i = 0; i < ns(k); i++) {
    const fs: number[] = [];
    for (let f = Math.max(1, fz.lo); f <= fz.hi; f++) { const x = mod(k.open[i] + f - rootPc); if (sset.has(x) && shown(x)) fs.push(f); }
    let b = idx!; if (fs.length && Math.max(...fs) > b + 3) b = Math.max(...fs) - 3;
    if (fz.hi - fz.lo + 1 >= 6 && fs.length && fs.length <= 4) {
      const want = (f: number) => Math.min(4, Math.max(1, f - idx! + 1)); let bestC: number[] | null = null, bc = 1e9;
      const combos = (from: number, acc: number[]) => {
        if (acc.length === fs.length) { const c = acc.reduce((t, g, q) => t + Math.abs(g - want(fs[q])), 0); if (c < bc) { bc = c; bestC = acc.slice(); } return; }
        for (let g = from; g <= 4 - (fs.length - acc.length - 1); g++) { acc.push(g); combos(g + 1, acc); acc.pop(); }
      };
      combos(1, []);
      if (bestC) fs.forEach((f, q) => { (FG6[i] = FG6[i] || {})[f] = bestC![q]; });
    }
    base[i] = b;
  }
  return (i, f) => f === 0 ? '0' : FG6[i] && FG6[i][f] ? String(FG6[i][f]) : String(Math.min(4, Math.max(1, f - base[i] + 1)));
}
