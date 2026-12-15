// Scale runs: the note sequences the fretboard plays (positions, whole neck, two octaves, fingered hand positions).
// Pure functions of the neck; the app only schedules them.
import { mod, setOf } from './notes';
import { CHORDS, bassTone } from './chords';
import { pentShortcuts, type Pent } from './analysis';
import { locate, ns, pw, zone, type Loc, type Neck } from './neck';

export interface Win { lo: number; hi: number; center?: number }
type Cur = { cid: string; rootPc: number };
const upDown = <T,>(up: T[]) => [...up, ...up.slice(0, -1).reverse()];

/** every place in frets lo..hi (all strings, low string first) that plays a note of the set (intervals over rootPc) */
export function locsIn(k: Neck, set: Set<number>, rootPc: number, lo: number, hi: number): Loc[] {
  const out: Loc[] = [];
  for (let i = ns(k) - 1; i >= 0; i--) for (let f = lo; f <= hi; f++) { const m = k.open[i] + f; if (set.has(mod(m - rootPc))) out.push({ i, f, m }); }
  return out;
}
/** each pitch once, at the place closest to the nut (lowest fret; lower string on a tie), sorted low → high */
function lowestStrings(locs: Loc[]): Loc[] {
  const byM = new Map<number, Loc>();
  for (const n of locs) { const o = byM.get(n.m); if (!o || n.f < o.f || (n.f === o.f && n.i > o.i)) byM.set(n.m, n); }   // closest to the nut
  return [...byM.values()].sort((a, b) => a.m - b.m);
}

/** the whole neck from the lowest root to the highest, spread diagonally across all strings */
export function wholeNeckRun(k: Neck, cur: Cur, set: Set<number>): Loc[] {
  const N = ns(k), minM = k.open[N - 1], maxM = k.open[0] + k.frets;
  let lowR = minM; while (mod(lowR - cur.rootPc) !== 0) lowR++;
  let highR = maxM; while (mod(highR - cur.rootPc) !== 0) highR--;
  const ms: number[] = []; for (let m = lowR; m <= highR; m++) if (set.has(mod(m - cur.rootPc))) ms.push(m);
  const per = Array(N).fill(Math.floor(ms.length / N)); for (let q = 0; q < ms.length % N; q++) per[q]++;
  const up: Loc[] = []; let q = 0;
  for (let si = 0; si < N; si++) {
    const i = N - 1 - si;
    for (let n = 0; n < per[si] && q < ms.length; n++, q++) {
      let ii = i; while (ii > 0 && ms[q] - k.open[ii] > k.frets) ii--;
      up.push({ i: ii, f: ms[q] - k.open[ii], m: ms[q] });
    }
  }
  return upDown(up);
}

/** the selected position from its lowest root to the top of the 1st string and back */
export function positionRun(k: Neck, cur: Cur, set: Set<number>): Loc[] {
  if (k.pos === null) return wholeNeckRun(k, cur, set);
  const z = zone(k, cur.rootPc), inZ = locsIn(k, set, cur.rootPc, z.lo, z.hi);
  if (!inZ.length) return [];
  const roots = inZ.filter(n => mod(n.m - cur.rootPc) === 0);
  const lowM = roots.length ? Math.min(...roots.map(n => n.m)) : Math.min(...inZ.map(n => n.m));
  const top1 = inZ.filter(n => n.i === 0);
  const highM = top1.length ? Math.max(...top1.map(n => n.m)) : Math.max(...inZ.map(n => n.m));
  return upDown(lowestStrings(inZ.filter(n => n.m >= lowM && n.m <= highM)));
}

/** the whole position: from the lowest root (or start interval) up to the top of the 1st string, then back down */
export function fullPositionRun(k: Neck, cur: Cur, set: Set<number>, zz?: Win, startIv?: number): Loc[] {
  let z = zz;
  if (!z && k.pos !== null) z = zone(k, cur.rootPc);
  else if (!z) {
    let r = k.open[ns(k) - 1]; while (mod(r - cur.rootPc)) r++; let bf = 99;
    for (let i = ns(k) - 1; i >= 0; i--) { const f = r - k.open[i]; if (f >= 0 && f <= k.frets && f < bf) bf = f; }
    const lo = Math.max(0, Math.min(k.frets - pw(k, 1) + 1, bf - 1)); z = { lo, hi: lo + pw(k, lo) - 1 };
  }
  const P = lowestStrings(locsIn(k, set, cur.rootPc, z.lo, z.hi)); if (!P.length) return [];
  let ir = P.findIndex(n => mod(n.m - cur.rootPc) === (startIv || 0)); if (ir < 0) ir = P.findIndex(n => mod(n.m - cur.rootPc) === 0); if (ir < 0) ir = 0;
  return [...P.slice(ir), ...P.slice(ir, -1).reverse()];
}

/** where a run starts: the chosen tone one string above the lowest string that has it (from the 6th/5th/4th), when there is one */
export function runStart(locs: Loc[], startPc: number): Loc | null {
  const T = locs.filter(n => mod(n.m) === startPc); if (!T.length) return null;
  const low = Math.max(...T.map(n => n.i)), up = T.filter(n => n.i === low - 1).sort((a, b) => a.m - b.m);
  return up.length && low >= 3 ? up[0] : T.filter(n => n.i === low).sort((a, b) => a.m - b.m)[0];
}

/** the chosen tone on two or more strings in the position: from the lowest to the highest, each note as far left as it goes */
export function rootSpanRun(k: Neck, set: Set<number>, rootPc: number, startPc: number, lo: number, hi: number): Loc[] | null {
  const locs = locsIn(k, set, rootPc, lo, hi);
  const T = locs.filter(n => mod(n.m) === startPc); if (new Set(T.map(n => n.i)).size < 2) return null;
  const low = runStart(locs, startPc), high = T.slice().sort((a, b) => b.m - a.m || a.i - b.i)[0]; if (!low || high.m <= low.m) return null;
  const run = [low]; let pf = low.f;
  for (let m = low.m + 1; m < high.m; m++) {
    if (!set.has(mod(m - rootPc))) continue;
    const c = locs.filter(n => n.m === m).sort((a, b) => a.f - b.f || Math.abs(a.f - pf) - Math.abs(b.f - pf))[0]; if (!c) continue; run.push(c); pf = c.f;
  }
  run.push(high); return run;
}

/** pentatonic: the chosen tone at the lowest fret on the 6th/5th/4th string, up to its octave on the top strings */
export function nutRootRun(k: Neck, set: Set<number>, rootPc: number, startPc: number, lo: number, hi: number): Loc[] | null {
  const locs = locsIn(k, set, rootPc, lo, hi);
  const T = locs.filter(n => mod(n.m) === startPc); if (!T.length) return null;
  const low3 = T.filter(n => n.i >= 3), st = (low3.length ? low3 : T).slice().sort((a, b) => a.f - b.f || a.m - b.m)[0];
  const hi3 = T.filter(n => n.i <= 2 && n.m > st.m).sort((a, b) => Math.abs(a.f - st.f) - Math.abs(b.f - st.f) || a.m - b.m)[0];
  const up = hi3 || T.filter(n => n.m > st.m).sort((a, b) => b.m - a.m)[0] || locs.filter(n => n.m > st.m && n.m <= st.m + 12).sort((a, b) => b.m - a.m)[0];
  return up ? [st, up] : null;
}

/** fill in a run's notes the way a hand plays them: one hand position, strings low → high, never back */
export function fingerRoute(k: Neck, run: Loc[], set: Set<number>, rootPc: number, lo: number, hi: number): Loc[] {
  const low = run[0], top = run[run.length - 1].m;
  const locs = locsIn(k, set, rootPc, lo, hi).filter(n => n.m >= low.m && n.m <= top);
  const pitches = [...new Set(locs.map(n => n.m))].sort((a, b) => a - b);
  const route = (w: number) => {
    const inHand = (n: Loc) => (n.f >= w && n.f <= w + 3) || (n.f === 0 && w <= 1), reach = (n: Loc) => inHand(n) || n.f === w - 1 || n.f === w + 4;
    const out = [low]; let str = low.i, stretch = 0;
    for (const m of pitches) {
      if (m === low.m) continue;
      const c = locs.filter(n => n.m === m && n.i <= str && reach(n)).sort((a, b) => a.f - b.f || (+inHand(b) - +inHand(a)))[0];
      if (!c) return null; if (!inHand(c)) stretch++; out.push(c); str = c.i;
    }
    return { out, stretch };
  };
  let best: { sc: number; out: Loc[] } | null = null;
  for (let w = Math.max(lo === 0 ? 1 : lo, low.f - 4); w <= Math.min(low.f + 1, Math.max(lo, hi - 3)); w++) {
    const r = route(w); if (!r) continue;
    const sc = -r.stretch * 3 - Math.abs(w - lo) * 0.5 - r.out.reduce((t, n) => t + n.f, 0) * 0.2;
    if (!best || sc > best.sc) best = { sc, out: r.out };
  }
  if (best) { const last = run[run.length - 1], o = best.out; if (o[o.length - 1].m === last.m) o[o.length - 1] = last; return o; }
  return run;
}

/** a 4-fret hand position holding the start tone, from it up to its highest octave in reach */
export function fingeredRun(k: Neck, set: Set<number>, rootPc: number, startPc: number, lo: number, hi: number): Loc[] | null {
  const locs = locsIn(k, set, rootPc, lo, hi);
  const R0 = runStart(locs, startPc); if (!R0) return null;
  let best: { sc: number; run: Loc[] } | null = null;
  for (let w = Math.max(lo, R0.f - 3); w <= Math.min(R0.f, hi); w++) {
    const dist = (n: Loc) => (n.f >= w && n.f <= w + 3) || (n.f === 0 && w <= 1) ? 0 : Math.min(Math.abs(n.f - w), Math.abs(n.f - w - 3));
    const run: Loc[] = []; let stretch = 0;
    for (let m = R0.m; m <= R0.m + 24; m++) {
      if (!set.has(mod(m - rootPc))) continue;
      const c = locs.filter(n => n.m === m).sort((a, b) => dist(a) - dist(b) || a.f - b.f)[0];
      if (!c || dist(c) > 1) break; if (dist(c)) stretch++; run.push(c);
    }
    const q = run.map(n => mod(n.m) === startPc).lastIndexOf(true); if (q < 1) continue; run.length = q + 1;
    const sc = run[q].m * 10 - stretch * 3 - Math.abs(R0.f - w - 1);
    if (!best || sc > best.sc) best = { sc, run };
  }
  return best && best.run;
}

/** the scale one octave from the lowest root in the position (no top root) and back */
export function octaveRun(k: Neck, cur: Cur, scale: { ints: number[] }): Loc[] {
  const z = zone(k, cur.rootPc); let r: number | null = null;
  for (let i = ns(k) - 1; i >= 0 && r === null; i--) for (let f = z.lo; f <= z.hi; f++) if (mod(k.open[i] + f - cur.rootPc) === 0) { r = k.open[i] + f; break; }
  if (r === null) { r = k.open[ns(k) - 1]; while (mod(r - cur.rootPc)) r++; }
  return upDown(scale.ints.map(x => locate(k, r! + x, z.center, z.lo, z.hi)).filter(Boolean) as Loc[]);
}

/** the lowest root in a box, two octaves up if the box holds both (otherwise one), and back */
export function boxTwoOctaves(k: Neck, cur: Cur, set: Set<number>, zz?: Win): Loc[] {
  const z = zz || zone(k, cur.rootPc), inZ = locsIn(k, set, cur.rootPc, z.lo, z.hi);
  const roots = inZ.filter(n => mod(n.m - cur.rootPc) === 0).map(n => n.m);
  if (!roots.length) return wholeNeckRun(k, cur, set);
  const r = Math.min(...roots), has = (m: number) => inZ.some(n => n.m === m);
  const top = has(r + 24) ? r + 24 : has(r + 12) ? r + 12 : Math.max(...inZ.map(n => n.m));
  return upDown(lowestStrings(inZ.filter(n => n.m >= r && n.m <= top)));
}

/** two octaves from the lowest root: in the selected box, or in the CAGED box around the lowest root near the nut */
export function twoOctaveRun(k: Neck, cur: Cur, set: Set<number>): Loc[] {
  if (k.pos !== null) return boxTwoOctaves(k, cur, set);
  const N = ns(k);
  let r = k.open[N - 1]; while (mod(r - cur.rootPc)) r++;
  let bf = 99, rs = N - 1; for (let i = N - 1; i >= 0; i--) { const f = r - k.open[i]; if (f >= 0 && f <= k.frets && f < bf) { bf = f; rs = i; } }
  let best: { sc: number; seq: Loc[] } | null = null;
  for (let lo = Math.max(0, bf - 3); lo <= Math.min(bf, k.frets - pw(k, 1) + 1); lo++) {
    const z = { lo, hi: lo + pw(k, lo) - 1, center: lo + (pw(k, lo) - 1) / 2 }, seq = boxTwoOctaves(k, cur, set, z), up = seq.slice(0, Math.ceil(seq.length / 2));
    if (!up.length || up[0].m !== r) continue;
    const sc = (up[up.length - 1].m - r) * 10 - Math.abs(lo - Math.max(0, bf - 1));
    if (!best || sc > best.sc) best = { sc, seq };
  }
  if (best) return best.seq;
  if (r + 24 > k.open[0] + k.frets) {
    while (r + 24 > k.open[0] + k.frets) r -= 12;
    let b: { i: number; d: number } | null = null;
    for (let i = N - 1; i >= 0; i--) { const f = r - k.open[i]; if (f < 0 || f > k.frets) continue; const d = Math.abs(f) + (N - 1 - i) * 0.01; if (!b || d < b.d) b = { i, d }; }
    rs = b ? b.i : N - 1;
  }
  const ms: number[] = []; for (let m = r; m <= r + 24; m++) if (set.has(mod(m - cur.rootPc))) ms.push(m);
  const nstr = rs + 1, per = Array(nstr).fill(Math.floor(ms.length / nstr)); for (let q = 0; q < ms.length % nstr; q++) per[q]++;
  const up: Loc[] = []; let q = 0;
  for (let si = 0; si < nstr; si++) {
    const i = rs - si;
    for (let n = 0; n < per[si] && q < ms.length; n++, q++) {
      let ii = i; while (ii > 0 && ms[q] - k.open[ii] > k.frets) ii--; while (ii < N - 1 && ms[q] - k.open[ii] < 0) ii++;
      up.push({ i: ii, f: ms[q] - k.open[ii], m: ms[q] });
    }
  }
  return upDown(up);
}

export type View = 'scale' | 'arp' | 'pent';
export interface ScalePlayArgs {
  cur: Cur;
  scale: { ints: number[] };
  spellMap: Record<number, string>;
  /** what the fretboard shows: the whole scale, chord tones, or a pentatonic box */
  view: View;
  /** 'main': the fretboard's Play (start tone from the bass menu, one hand position);
   *  'info': the STFTC row (scale notes one octave, no top root) */
  src?: 'main' | 'info' | string;
  force?: 'scale';
  shape?: 'full';
  /** the pentatonic box the user picked (default: the best one) */
  pent?: Pent | null;
}

/** the note sequence for Scale mode's Play button (and the scale grid's play buttons) */
export function scalePlaySequence(k: Neck, a: ScalePlayArgs): Loc[] {
  const { cur, scale } = a, src = a.src || 'main';
  let set = setOf(scale.ints);
  if (a.force !== 'scale' && a.view === 'arp') set = setOf(CHORDS[cur.cid].ints);
  let runCur = cur;
  if (a.force !== 'scale' && a.view === 'pent') {
    const p = a.pent || pentShortcuts(cur.rootPc, setOf(CHORDS[cur.cid].ints), scale, a.spellMap)[0];
    if (p) {
      if (p.set.map(mod).includes(0)) set = new Set(p.set.map(mod));
      else { runCur = { ...cur, rootPc: mod(cur.rootPc + p.rel) }; set = new Set(p.set.map(x => mod(x - p.rel))); }
    }
  }
  let startPc = runCur.rootPc;
  if (src === 'main') { const iv = bassTone(cur.cid, k.bassSel); if (iv !== null && iv !== 0 && set.has(mod(cur.rootPc + iv - runCur.rootPc))) startPc = mod(cur.rootPc + iv); }
  const startIv = mod(startPc - runCur.rootPc);
  let seq = a.shape === 'full' ? fullPositionRun(k, runCur, set, undefined, startIv) : a.force === 'scale' ? twoOctaveRun(k, cur, setOf(scale.ints)) : twoOctaveRun(k, runCur, set);
  if (!seq.length) return seq;
  if (a.force === 'scale' && src === 'info') { const up = seq.slice(0, Math.ceil(seq.length / 2)).slice(0, scale.ints.length); seq = upDown(up); }
  if (a.shape !== 'full' && src === 'main') {
    const up = seq.slice(0, Math.ceil(seq.length / 2));
    let lo: number, hi: number;
    if (k.pos !== null) { const z = zone(k, cur.rootPc); lo = z.lo; hi = z.hi; } else { lo = 0; hi = pw(k, 0) - 1; }
    const all = locsIn(k, set, runCur.rootPc, lo, hi), P = lowestStrings(all);
    let R = P.filter(n => mod(n.m) === startPc); { const st = runStart(all, startPc); if (st) R = R.filter(n => n.m >= st.m); }
    let o = R.length >= 2 ? P.filter(n => n.m >= R[0].m && n.m <= R[R.length - 1].m) : R.length === 1 ? P.filter(n => n.m >= R[0].m && n.m <= R[0].m + 12) : P;
    const span = rootSpanRun(k, set, runCur.rootPc, startPc, lo, hi);
    let fo = span || fingeredRun(k, set, runCur.rootPc, startPc, lo, hi);
    if (a.view === 'pent') { const pr = nutRootRun(k, set, runCur.rootPc, startPc, lo, hi); if (pr) fo = pr; }
    if (fo && fo.length > 1) fo = fingerRoute(k, fo, set, runCur.rootPc, lo, hi); if (fo && fo.length > 1) o = fo;
    if (!o.length) o = up;
    seq = upDown(o);
  }
  return seq;
}

/** Overlay's run: the mode up and back down inside the chord's window, from the root */
export function overlaySequence(k: Neck, rootPc: number, scale: { ints: number[] }, win: Win): Loc[] {
  const set = setOf(scale.ints), { lo, hi } = win;
  let seq = rootSpanRun(k, set, rootPc, rootPc, lo, hi) || fingeredRun(k, set, rootPc, rootPc, lo, hi);
  if (seq && seq.length > 1) seq = fingerRoute(k, seq, set, rootPc, lo, hi);
  if (!seq || seq.length < 2) {
    const byM = new Map<number, Loc>();
    for (const n of locsIn(k, set, rootPc, lo, hi)) if (!byM.has(n.m)) byM.set(n.m, n);
    seq = [...byM.values()].sort((a, b) => a.m - b.m); const r = seq.findIndex(n => mod(n.m) === rootPc); if (r > 0) seq = seq.slice(r);
  }
  return seq.length ? upDown(seq) : [];
}

/** a shape's own notes, low to high and back */
export const arpSequence = <T extends { m: number }>(v: T[]) => upDown(v.slice().sort((a, b) => a.m - b.m));
