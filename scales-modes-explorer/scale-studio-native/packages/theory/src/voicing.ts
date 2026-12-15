// Playable chord shapes: open chords, CAGED shapes and a search for the fullest shape inside a position,
// with a fingering check (index barre, partial barres, at most 4 fingers, 4-fret reach). 6- and 7-string necks.
import { mod } from './notes';
import { CHORDS, bassTone } from './chords';
import { ns, strs, zone, type Neck, type Shape, type ShapeNote, type Zone } from './neck';

export interface ChordRef {
  cid: string;
  rootPc: number;
  rootName?: string;
  /** a progression chord: its slash bass ('R' / '3' / '7') */
  ctx?: { bass: string };
  /** search inside this window instead of the neck's position */
  zone?: Zone;
  bassIv?: number;
}

/** fingers for a shape. fr[i]: fret on string i (0 = high e), null = muted, 0 = open. null when unplayable */
export function fingerShape(fr: (number | null)[]): { fingers: (number | null)[]; cost: number } | null {
  const notes: { i: number; f: number }[] = []; fr.forEach((f, i) => { if (f !== null && f > 0) notes.push({ i, f }); });
  const fingers: (number | null)[] = fr.map(f => f === 0 ? 0 : null);
  if (!notes.length) return { fingers, cost: 0 };
  const lo = Math.min(...notes.map(n => n.f)), hi = Math.max(...notes.map(n => n.f));
  if (hi - lo > 3) return null;
  const frets = [...new Set(notes.map(n => n.f))].sort((a, b) => a - b);
  const groups = frets.map(f => notes.filter(n => n.f === f));
  const need = groups.map((g, k) => {
    if (g.length === 1) return 1;
    const a = Math.min(...g.map(n => n.i)), b = Math.max(...g.map(n => n.i));
    let ok = true;
    for (let i = a; i <= b; i++) {
      const f = fr[i];
      if (k === 0) { if (f === null || f === 0 || f < g[0].f) ok = false; } // index barre: everything under it fretted at or above
      else if (f !== g[0].f) ok = false; // partial barre with another finger: same fret, adjacent strings
    }
    return ok ? 'barre' : g.length;
  });
  const total = need.reduce<number>((t, x) => t + (x === 'barre' ? 1 : (x as number)), 0);
  if (total > 4) return null;
  let next = 1, left = total, cost = 0;
  groups.forEach((g, k) => {
    const n = need[k] === 'barre' ? 1 : g.length; left -= n;
    const fing = Math.max(next, Math.min(g[0].f - lo + 1, 4 - left - n + 1));
    if (need[k] === 'barre') { g.forEach(x => fingers[x.i] = fing); cost += k === 0 ? 0.6 : 1.2; }
    else g.sort((x, y) => y.i - x.i).forEach((x, j) => fingers[x.i] = fing + j);
    next = fing + n;
  });
  cost += (hi - lo) * 0.6 + total * 0.15;
  return { fingers, cost };
}

export function requiredTones(cid: string, bassIv: number, relax: boolean) {
  const ints = [...new Set(CHORDS[cid].ints.map(mod))];
  if (relax) { // fallback: keep only the 3rd (or sus 4th) and the 7th/6th, plus ♭5/♭13 that define the chord
    const keep = new Set([3, 4, 10, 11, 6, 8]); if (!ints.some(x => [10, 11].includes(x))) keep.add(9);
    if (!ints.some(x => [3, 4].includes(x))) keep.add(5);
    return { ints, req: ints.filter(x => keep.has(x) && x !== bassIv) };
  }
  const opt = new Set([7]); // the 5th can always go
  if (['13', 'm11', 'maj13', 'm13'].includes(cid)) opt.add(2); // 13 and m11 work as shells without the 9
  if (bassIv === 0) opt.add(0);
  return { ints, req: ints.filter(x => !opt.has(x) && x !== bassIv) };
}

interface Cand { fr: (number | null)[]; fingers: (number | null)[]; cost: number; inner: number; count: number; lo: number; hi: number; bs: number; avg: number }

/** every playable shape with every note inside frets lo..hi (open strings only at the nut). loose: allow a 2nd muted inner string */
export function searchVoicings(k: Neck, cur: { cid: string; rootPc: number; bassIv: number }, lo: number, hi: number, relax: boolean,
  pin?: { bs: number; bf: number }, loose = false): Cand[] {
  const N = ns(k), OPEN = k.open;
  const { ints, req } = requiredTones(cur.cid, cur.bassIv, relax);
  const cset = new Set(ints), out: Cand[] = [];
  for (let b = Math.max(0, lo); b <= Math.min(k.frets, hi); b++) {
    const allowOpen = lo === 0;
    for (const bs of (pin ? [pin.bs] : N === 7 ? [6, 5, 4, 3] : [5, 4, 3])) { // bass on the (7th,) 6th, 5th or 4th string
      const bassF: number[] = [];
      if (allowOpen && mod(OPEN[bs] - cur.rootPc) === cur.bassIv) bassF.push(0);
      for (let f = Math.max(1, b); f <= Math.min(hi, b + 3); f++) if (mod(OPEN[bs] + f - cur.rootPc) === cur.bassIv) bassF.push(f);
      for (const f0 of (pin ? bassF.filter(f => f === pin.bf) : bassF)) {
        const fr: (number | null)[] = Array(N).fill(null); fr[bs] = f0;
        const rec = (i: number, used: Set<number>, count: number) => {
          if (i < 0) {
            let top = 0; while (top < N && fr[top] === null) top++; // trailing muted strings are not inner skips
            let inner = 0; for (let q = top; q < bs; q++) if (fr[q] === null) inner++;
            if (inner > (loose ? 2 : 1) || count < 3) return;
            if (!req.every(x => used.has(x))) return;
            const fg = fingerShape(fr); if (!fg) return;
            const fretted = fr.filter(f => f !== null && f > 0) as number[];
            out.push({
              fr: fr.slice(), fingers: fg.fingers, cost: fg.cost, inner, count,
              lo: fretted.length ? Math.min(...fretted) : 0, hi: fretted.length ? Math.max(...fretted) : 0, bs,
              avg: fretted.length ? fretted.reduce((a, x) => a + x, 0) / fretted.length : 0,
            });
            return;
          }
          fr[i] = null; rec(i - 1, used, count); // mute this string
          if (count >= N) return;
          const opts: number[] = [];
          if (allowOpen && cset.has(mod(OPEN[i] - cur.rootPc))) opts.push(0);
          for (let f = Math.max(1, b); f <= Math.min(hi, b + 3); f++) if (cset.has(mod(OPEN[i] + f - cur.rootPc))) opts.push(f);
          for (const f of opts) {
            const x = mod(OPEN[i] + f - cur.rootPc);
            fr[i] = f; const u = new Set(used); u.add(x); rec(i - 1, u, count + 1);
          }
          fr[i] = null;
        };
        rec(bs - 1, new Set([cur.bassIv]), 1);
      }
    }
  }
  return out;
}

/** standard open-position shapes (low E → high E), keyed by chord type, then root */
export const OPEN_SHAPES: Record<string, Record<number, string>> = {
  maj: { 0: 'x-3-2-0-1-0', 2: 'x-x-0-2-3-2', 4: '0-2-2-1-0-0', 7: '3-2-0-0-0-3', 9: 'x-0-2-2-2-0' },
  min: { 0: 'x-3-5-5-4-3', 2: 'x-x-0-2-3-1', 4: '0-2-2-0-0-0', 9: 'x-0-2-2-1-0' },
  dim: { 11: 'x-2-3-4-3-x', 2: 'x-x-0-1-3-1' },
  dom7: { 9: 'x-0-2-0-2-0', 11: 'x-2-1-2-0-2', 0: 'x-3-2-3-1-0', 2: 'x-x-0-2-1-2', 4: '0-2-0-1-0-0', 7: '3-2-0-0-0-1' },
  m7: { 9: 'x-0-2-0-1-0', 2: 'x-x-0-2-1-1', 4: '0-2-0-0-0-0' },
  maj7: { 0: 'x-3-2-0-0-0', 9: 'x-0-2-1-2-0', 2: 'x-x-0-2-2-2', 7: '3-2-0-0-0-2', 4: '0-2-1-1-0-0', 5: 'x-x-3-2-1-0' },
  sus2: { 9: 'x-0-2-2-0-0', 0: 'x-3-0-0-1-x', 2: 'x-x-0-2-3-0' },
  sus4: { 9: 'x-0-2-2-3-0', 0: 'x-3-3-0-1-1', 2: 'x-x-0-2-3-3', 4: '0-2-2-2-0-0', 7: '3-x-0-0-1-3' },
  add9: { 9: 'x-0-2-4-2-0', 0: 'x-3-2-0-3-0', 4: '0-2-2-1-0-2', 7: '3-x-0-2-0-3' },
};

/** strings sounding a perfect 5th the chord doesn't need (4+ note chords): a small cost each */
export function fifthCost(k: Neck, cid: string, rootPc: number, fr: (number | null)[]) {
  if (new Set(CHORDS[cid].ints.map(mod)).size < 4) return 0;
  const n = fr.filter(f => f !== null && f !== undefined).length;
  return fr.filter((f, i) => f !== null && f !== undefined && mod(k.open[i] + f - rootPc) === 7).length * 2.6 + (n < 4 ? 3 : 0);
}

/** the chord tone in the bass: a progression's slash chord first, otherwise the neck's R / 3 / 7 / 9 choice */
export function bassFor(k: Neck, cur: ChordRef, cset: Set<number>) {
  if (cur.ctx && cur.ctx.bass !== 'R') return cur.ctx.bass === '3' ? (cset.has(4) ? 4 : 3) : (cset.has(11) ? 11 : 10);
  const b = bassTone(cur.cid, k.bassSel); return b === null ? 0 : b;
}

/** chord tones a shape leaves out (the 5th may be dropped) */
export function missingTones(k: Neck, cid: string, rootPc: number, fr: (number | null)[]) {
  const have = new Set(fr.map((f, i) => f === null || f === undefined ? null : mod(k.open[i] + f - rootPc)));
  return [...new Set(CHORDS[cid].ints.map(mod))].filter(x => x !== 7 && !have.has(x));
}

const frOf = (k: Neck, v: ShapeNote[]) => strs(k).map(i => { const n = v.find(n => n.i === i); return n ? n.f : null; });
const toShape = (k: Neck, fr: (number | null)[], fingers: (number | null)[]): Shape =>
  fr.map((f, i) => f === null ? null : { i, f, m: k.open[i] + f, finger: fingers[i] ?? 0 }).filter(Boolean).sort((a, b) => b!.i - a!.i) as Shape;

// ---------- CAGED shapes (low E → high E), fret offsets from the root on the root string ----------
export const CAGED: Record<string, [string, number, (number | null)[]][]> = {
  maj: [['E', 5, [0, 2, 2, 1, 0, 0]], ['D', 3, [null, null, 0, 2, 3, 2]], ['C', 4, [null, 0, -1, -3, -2, -3]], ['A', 4, [null, 0, 2, 2, 2, 0]], ['G', 5, [0, -1, -3, -3, -3, 0]]],
  min: [['E', 5, [0, 2, 2, 0, 0, 0]], ['D', 3, [null, null, 0, 2, 3, 1]], ['C', 4, [null, 0, -2, -3, -2, null]], ['A', 4, [null, 0, 2, 2, 1, 0]], ['G', 5, [0, -2, -3, -3, 0, 0]]],
  dom7: [['E', 5, [0, 2, 0, 1, 0, 0]], ['D', 3, [null, null, 0, 2, 1, 2]], ['C', 4, [null, 0, -1, 0, -2, null]], ['A', 4, [null, 0, 2, 0, 2, 0]], ['G', 5, [0, -1, -3, -3, -3, -2]]],
  maj7: [['E', 5, [0, 2, 1, 1, 0, 0]], ['D', 3, [null, null, 0, 2, 2, 2]], ['C', 4, [null, 0, -1, -3, -3, -3]], ['A', 4, [null, 0, 2, 1, 2, 0]], ['G', 5, [0, -1, -3, -3, -3, -1]]],
  m7: [['E', 5, [0, 2, 0, 0, 0, 0]], ['D', 3, [null, null, 0, 2, 1, 1]], ['C', 4, [null, 0, -2, 0, -2, null]], ['A', 4, [null, 0, 2, 0, 1, 0]], ['G', 5, [0, -2, -3, -3, 0, -2]]],
};

const lowFret = (v: ShapeNote[]) => { const fs = v.map(n => n.f), fr = fs.filter(x => x > 0); return fs.includes(0) || !fr.length ? 0 : Math.min(...fr); };
const avgFret = (v: ShapeNote[]) => v.reduce((t, n) => t + n.f, 0) / v.length;

/** every CAGED shape of the chord on the neck: playable, with every chord tone (a 7th string stays muted) */
export function cagedAll(k: Neck, cur: ChordRef): Shape[] {
  const T = CAGED[cur.cid]; if (!T) return [];
  const ints = [...new Set(CHORDS[cur.cid].ints.map(mod))], out: Shape[] = [];
  for (const [name, rs, off] of T) {
    for (let f = 0; f <= k.frets; f++) {
      if (mod(k.open[rs] + f - cur.rootPc) !== 0) continue;
      const fr = strs(k).map(i => { if (i > 5) return null; const o = off[5 - i]; return o === null ? null : f + o; });
      if (fr.some(x => x !== null && (x < 0 || x > k.frets))) continue;
      if (name === 'C' && cur.cid === 'min' && fr.includes(0)) continue; // no open-string C-shape minor
      const have = new Set(fr.map((x, i) => x === null ? null : mod(k.open[i] + x - cur.rootPc)));
      if (!ints.every(x => have.has(x))) continue;
      const fg = fingerShape(fr); if (!fg) continue;
      out.push(Object.assign(toShape(k, fr, fg.fingers), { caged: name }));
    }
  }
  return out.sort((a, b) => lowFret(a) - lowFret(b) || avgFret(a) - avgFret(b));
}

/** the CAGED shape for a window (or the lowest one on the neck); null when the type has none or the bass isn't the root */
export function cagedPick(k: Neck, cur: ChordRef, bassIv: number, z: Zone | null): Shape | null {
  if (bassIv !== 0 || !CAGED[cur.cid]) return null;
  const all = cagedAll(k, cur); if (!all.length) return null;
  if (!z) return all[0];
  const fit = all.filter(v => v.every(n => n.f >= z.lo && n.f <= z.hi && (n.f > 0 || z.lo === 0))); if (!fit.length) return null;
  const c = (z.lo + z.hi) / 2;
  return fit.sort((a, b) => b.length - a.length || Math.abs(avgFret(a) - c) - Math.abs(avgFret(b) - c))[0];
}

const VCACHE = new Map<string, Shape | null>();
const neckSig = (k: Neck) => k.open.join(',') + '/' + k.frets;

function chordVoicing6(k: Neck, cur: ChordRef): Shape | null {
  const ints = [...new Set(CHORDS[cur.cid].ints.map(mod))], cset = new Set(ints);
  const bassIv = bassFor(k, cur, cset);
  if (!cur.zone && k.pos === null && bassIv === 0) { // a textbook open chord, when there is one
    const sh = (OPEN_SHAPES[cur.cid] || {})[cur.rootPc];
    if (sh) {
      const fr: (number | null)[] = sh.split('-').map(x => x === 'x' ? null : +x).reverse(); while (fr.length < ns(k)) fr.push(null);
      const fg = fingerShape(fr); if (fg) return toShape(k, fr, fg.fingers);
    }
  }
  if (!cur.zone && k.pos === null) { const cg = cagedPick(k, cur, bassIv, null); if (cg) return cg; }
  if (!cur.zone && k.pos === null) { // whole fretboard: the complete shape closest to the nut
    const nk = ['nut', neckSig(k), cur.cid, cur.rootPc, bassIv].join('|');
    if (VCACHE.has(nk)) return VCACHE.get(nk)!;
    let res: Shape | null = null;
    for (let lo = 0; lo <= k.frets - 4 && !res; lo++) {
      if (!searchVoicings(k, { cid: cur.cid, rootPc: cur.rootPc, bassIv }, lo, lo + 4, false).length) continue;
      const v = chordVoicing6(k, { ...cur, zone: { lo, hi: lo + 4, center: lo + 2 } });
      if (v && !v.some(n => n.f < lo || n.f > lo + 4) && !missingTones(k, cur.cid, cur.rootPc, frOf(k, v)).length) res = v;
    }
    if (!res) res = chordVoicing6(k, { ...cur, zone: { lo: 0, hi: 4, center: 2 } });
    VCACHE.set(nk, res); return res;
  }
  const z = cur.zone || zone(k, cur.rootPc), key = [neckSig(k), cur.cid, cur.rootPc, bassIv, z.lo, z.hi].join('|');
  { const cg = cagedPick(k, cur, bassIv, z); if (cg) return cg; }
  if (VCACHE.has(key)) return VCACHE.get(key)!;
  const c = { cid: cur.cid, rootPc: cur.rootPc, bassIv };
  const complete = (v: Cand) => !missingTones(k, cur.cid, cur.rootPc, v.fr).length;
  let cands = searchVoicings(k, c, z.lo, z.hi, false);
  if (!cands.some(complete)) { // no shape has every chord tone: try muting one more inner string
    const more = searchVoicings(k, c, z.lo, z.hi, false, undefined, true).filter(complete);
    if (more.length) cands = more.map(v => ({ ...v, cost: v.cost + 1 }));
  }
  if (!cands.some(complete)) { // still nothing complete with the root in the bass: an inversion that has every tone
    const inv: Cand[] = [];
    for (const x of ints.filter(x => x !== bassIv).sort((p, q) => ([3, 4].includes(p) ? 0 : p === 7 ? 1 : 2) - ([3, 4].includes(q) ? 0 : q === 7 ? 1 : 2)))
      inv.push(...searchVoicings(k, { ...c, bassIv: x }, z.lo, z.hi, false).filter(complete).map(v => ({ ...v, cost: v.cost + 1.5 })));
    if (inv.length) cands = inv;
  }
  if (!cands.length) cands = searchVoicings(k, c, z.lo, z.hi, true); // never leave the window: drop colour tones instead
  if (!cands.length) { // last resort: a rootless voicing (3rd or 7th in the bass)
    for (const x of ints.filter(x => x !== bassIv).sort((p, q) => ([3, 4].includes(p) ? 0 : [10, 11].includes(p) ? 1 : 2) - ([3, 4].includes(q) ? 0 : [10, 11].includes(q) ? 1 : 2)))
      cands.push(...searchVoicings(k, { ...c, bassIv: x }, z.lo, z.hi, true).map(v => ({ ...v, cost: v.cost + 2 })));
  }
  if (!cands.length) { VCACHE.set(key, null); return null; }
  const score = (v: Cand) => {
    const outside = v.fr.filter(f => f !== null && f > 0 && (f < z.lo - 1 || f > z.hi + 1)).length;
    const optHave = ints.filter(x => v.fr.some((f, i) => f !== null && mod(k.open[i] + f - cur.rootPc) === x)).length;
    return Math.abs(v.avg - z.center) * 0.8 + outside * 3 + v.cost + v.inner * 1.2 + (v.bs === 3 ? 1 : 0)
      - optHave * 0.5 - v.count * 1.1 + missingTones(k, cur.cid, cur.rootPc, v.fr).length * 20 + fifthCost(k, cur.cid, cur.rootPc, v.fr);
  };
  cands.sort((a, b) => score(a) - score(b));
  const best = cands[0];
  const res = toShape(k, best.fr, best.fingers);
  VCACHE.set(key, res);
  return res;
}

/** 7-string guitar: a shape takes the low B too when it can double the bass note an octave lower inside the hand's reach */
export function addLowB(k: Neck, v: Shape | null, cur: ChordRef): Shape | null {
  if (ns(k) !== 7 || !v || !v.length || v.some(n => n.i === 6)) return v;
  const cset = new Set(CHORDS[cur.cid].ints.map(mod)), m0 = Math.min(...v.map(n => n.m)), bass = mod(m0 - cur.rootPc);
  const fs = v.map(n => n.f).filter(f => f > 0), lo = fs.length ? Math.min(...fs) : 0, hi = fs.length ? Math.max(...fs) : 0, open = v.some(n => n.f === 0);
  let best: { fr: (number | null)[]; fg: NonNullable<ReturnType<typeof fingerShape>> } | null = null;
  for (let f = 0; f <= k.frets; f++) {
    const m = k.open[6] + f; if (m >= m0 || mod(m - cur.rootPc) !== bass) continue;
    if (f === 0 ? !(open || lo <= 4) : (Math.max(hi, f) - Math.min(lo || f, f) > 3)) continue;
    const fr = strs(k).map(i => { if (i === 6) return f; const n = v.find(n => n.i === i); return n ? n.f : null; });
    if (fr[5] === null) { // the low E between them: fill it with a chord tone in reach when the fingers allow
      const all = fr.filter(x => x !== null && x > 0) as number[], a = all.length ? Math.min(...all) : 0, b = all.length ? Math.max(...all) : 0;
      for (let g = Math.max(0, b - 3); g <= Math.min(k.frets, a + 3); g++) {
        if (g === 0 && !(open || f === 0)) continue; if (!cset.has(mod(k.open[5] + g - cur.rootPc))) continue;
        const t = fr.slice(); t[5] = g; if (fingerShape(t)) { fr[5] = g; break; }
      }
    }
    if (fr[5] === null && fr[4] === null) continue; // never two muted strings above the low B
    const fg = fingerShape(fr); if (!fg) continue;
    best = { fr, fg }; break;
  }
  if (!best) return v;
  return toShape(k, best.fr, best.fg.fingers);
}

/** the chord's shape: in the selected position (or cur.zone), or the open / nut shape on the whole fretboard */
export function chordVoicing(k: Neck, cur: ChordRef): Shape | null {
  return addLowB(k, chordVoicing6(k, cur), cur);
}

/** every shape of the chord up the neck, one per position, lowest first (open chord first on the whole fretboard) */
export function chordShapes(k: Neck, cur: ChordRef): Shape[] {
  const ints = [...new Set(CHORDS[cur.cid].ints.map(mod))], cset = new Set(ints);
  const bassIv = bassFor(k, cur, cset);
  const ascending = (list: Shape[]) => {
    list = list.map((v, q) => ({ v, q, L: lowFret(v) })).sort((a, b) => a.L - b.L || a.q - b.q).map(x => x.v);
    const res: Shape[] = []; for (const v of list) { const L = lowFret(v); if (!res.length || L > lowFret(res[res.length - 1])) res.push(v); } return res;
  };
  if (bassIv === 0 && CAGED[cur.cid]) { // CAGED types: the open chord (if any), then each CAGED shape up the neck
    const all = cagedAll(k, cur), op = k.pos === null ? chordVoicing(k, { ...cur, zone: undefined }) : null;
    const res = ascending(op ? [op, ...all] : all);
    if (res.length) return res;
  }
  const c = { cid: cur.cid, rootPc: cur.rootPc, bassIv }, box = k.pos !== null ? zone(k, cur.rootPc) : { lo: 0, hi: k.frets };
  const score = (v: Cand) => {
    const have = ints.filter(x => v.fr.some((f, i) => f !== null && mod(k.open[i] + f - cur.rootPc) === x)).length;
    return v.cost + v.inner * 1.2 - have * 0.5 - v.count * 1.1 + missingTones(k, cur.cid, cur.rootPc, v.fr).length * 20 + fifthCost(k, cur.cid, cur.rootPc, v.fr);
  };
  const out: Shape[] = [], seen = new Set<string>();
  for (const bs of [5, 4, 3]) for (let bf = box.lo; bf <= box.hi; bf++) {
    if (mod(k.open[bs] + bf - cur.rootPc) !== bassIv) continue;
    for (const [lo0, hi0] of [[bf - 3, bf], [bf, bf + 3]]) { // reaching back from the root, and built forward from it
      const lo = Math.max(box.lo, lo0), hi = Math.min(box.hi, hi0); if (lo0 < 0 && bf > 0 && hi0 === bf && lo === hi) continue;
      let cands = searchVoicings(k, c, lo, hi, false, { bs, bf }); if (!cands.length) cands = searchVoicings(k, c, lo, hi, true, { bs, bf });
      if (!cands.length) continue;
      cands.sort((a, b) => score(a) - score(b));
      const r = toShape(k, cands[0].fr, cands[0].fingers);
      const key = r.map(n => n.i + ':' + n.f).join(); if (!seen.has(key)) { seen.add(key); out.push(r); }
    }
  }
  const full = out.filter(v => !missingTones(k, cur.cid, cur.rootPc, frOf(k, v)).length); if (full.length) out.splice(0, out.length, ...full);
  if (!out.length) { const v = chordVoicing(k, cur); if (v) out.push(v); }
  const posOf = (v: Shape) => { const f = v.map(n => n.f); return Math.min(...f) + f.reduce((a, x) => a + x, 0) / f.length / 100; };
  out.sort((a, b) => posOf(a) - posOf(b) || b[0].i - a[0].i);
  if (k.pos === null) { // start in the open position: the textbook open chord when there is one
    const hasOpen = !!(OPEN_SHAPES[cur.cid] || {})[cur.rootPc] && bassIv === 0;
    let nut = hasOpen ? chordVoicing(k, { ...cur, zone: undefined }) : chordVoicing(k, { ...cur, zone: { lo: 0, hi: 4, center: 2 } });
    if (!nut || nut.some(n => n.f > 4) || mod(Math.min(...nut.map(n => n.m)) - cur.rootPc) !== bassIv || missingTones(k, cur.cid, cur.rootPc, frOf(k, nut)).length)
      nut = chordVoicing(k, { ...cur, zone: undefined });
    if (nut) return ascending([nut, ...out]);
  }
  return ascending(out);
}

/** a finger number for a note inside a window starting at lo */
export const fingerAt = (n: { f: number }, lo: number) => n.f === 0 ? 0 : Math.min(4, Math.max(1, n.f - Math.max(lo, 1) + 1));

/** "x 3 2 0 1 0"-style fret list, low string first */
export const shapeFrets = (k: Neck, v: ShapeNote[]) => frOf(k, v).map(f => f === null ? 'x' : String(f)).reverse().join('-');
