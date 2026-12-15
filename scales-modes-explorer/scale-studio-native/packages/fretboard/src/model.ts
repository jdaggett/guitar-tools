// The fretboard as data: geometry, the position outline, markers, barres and every note with its look.
// A pure function of the display state, so the view is a dumb SVG renderer and the rules are testable.
import type { Neck3DData } from './neck3d';
import {
  CHORDS, avoidNotes, fingeringFor, ivColor, ivText, label, mod, nm, ns, pentShortcuts, posLo, pw, setOf, STRING_NAMES,
  type Neck, type Pent, type Scale, type Win, type FingerPattern, type Pattern, fingerPattern, cagedShapeName,
} from '@scale-studio/theory';

// ---- geometry (SVG units): frets get closer together up the neck like a real guitar ----
export const X0 = 104, XN = 1385, OPENX = X0 - 34;
export const scaleK = (frets: number) => (XN - X0) / (1 - Math.pow(2, -frets / 12));
export const geometry = (frets: number) => {
  const K = scaleK(frets);
  const fx = (f: number) => X0 + K * (1 - Math.pow(2, -f / 12));
  const nx = (f: number) => f === 0 ? OPENX : (fx(f - 1) + fx(f)) / 2;
  const sy = (i: number) => 24 + i * 38;
  return { fx, nx, sy };
};

export type FbView = 'scale' | 'arp' | 'pent';
export type FbLabel = 'int' | 'note' | 'fing';
export interface IntervalPair { a: { i: number; f: number; m: number } | null; b: { i: number; f: number; m: number } | null; rings?: boolean }

export interface FretboardInput {
  neck: Neck;
  cur: { cid: string; rootPc: number };
  scale: Scale;
  spellMap: Record<number, string>;
  view: FbView;
  label: FbLabel;
  /** a pentatonic box picked by the user (otherwise the best one) */
  pent?: Pent | null;
  /** Chord mode */
  pinned: boolean;
  /** lit notes ("i,f") and their finger labels */
  hl: Set<string>;
  hlf: Map<string, string>;
  /** Overlay: every scale tone dimmed under the chord; ovHot = the note sounding now */
  overlay: boolean;
  ovHot?: Set<string>;
  /** the window an arpeggio sits in */
  arpWin?: Win | null;
  ivl?: IntervalPair | null;
  /** Fingerings: which pattern (CAGED position boxes, 3NPS, horizontal) */
  fingPat?: FingerPattern;
}

export interface FbNote {
  i: number; f: number; cx: number; cy: number; r: number; op: number; text: string; textColor: string; fontSize: number;
  fill: string; stroke?: string; strokeWidth?: number; dash?: string;
  /** rings around the note */
  now?: boolean; hot?: boolean; pentRoot?: boolean; char?: boolean;
}
export interface FbRect { x: number; y: number; w: number; h: number }
export interface FretboardModel {
  viewBox: string; top: number; bot: number;
  outline: FbRect | null;
  markers: { cx: number; cy: number }[];
  frets: { x: number; nut: boolean }[];
  strings: { y: number; w: number }[];
  stringLabels: { x: number; y: number; t: string }[];
  barres: FbRect[];
  notes: FbNote[];
  fretButtons: { f: number; cx: number; y: number; w: number; on: boolean; inWin: boolean; title: string }[];
  ivRings: { cx: number; cy: number; color: string }[];
  pent: Pent | null;
  /** the fingering pattern on the neck (3NPS / horizontal), if any */
  pattern: Pattern | null;
  /** e.g. "3NPS · root on the 6th string", "CAGED · E shape" */
  patternName: string | null;
  /** the same board for the 3D neck */
  board3d: Neck3DData;
}

export function buildFretboardModel(p: FretboardInput): FretboardModel {
  const { neck: k, cur, scale, spellMap, view, label: lab, hl, hlf } = p;
  const N = ns(k), FR = k.frets, { fx, nx, sy } = geometry(FR), W = k.width;
  const cset = setOf(CHORDS[cur.cid].ints), sset = setOf(scale.ints), av = avoidNotes(scale, cset);
  const pent = view === 'pent' ? (p.pent || pentShortcuts(cur.rootPc, cset, scale, spellMap)[0] || null) : null;
  const pset = pent ? new Set(pent.set) : null;
  const win = k.pos !== null ? { lo: posLo(k), hi: posLo(k) + pw(k, posLo(k)) - 1 } : null;
  const fz = win || (lab === 'fing' ? { lo: 0, hi: pw(k, 0) - 1 } : null);
  const shown = (x: number) => view === 'arp' ? cset.has(x) : pset ? pset.has(x) : true;
  const finger = lab === 'fing' && fz ? fingeringFor(k, cur.rootPc, sset, shown, fz) : null;
  // 3NPS / horizontal: the pattern's notes, bright with their fingers; everything else dimmed
  const fingPat = p.fingPat || 'caged';
  const pattern = lab === 'fing' && !p.pinned && fingPat !== 'caged'
    ? fingerPattern(k.open, FR, cur.rootPc, view === 'arp' ? cset : pset ? pset : sset, fingPat, k.pos) : null;
  const patF = pattern ? new Map(pattern.notes.map(n => [n.i + ',' + n.f, n.finger])) : null;
  const top = sy(0) - 14, bot = sy(N - 1) + 14;
  const box = (lo: number, hi: number): FbRect => { const a = lo === 0 ? X0 - 54 : fx(lo - 1), b = fx(hi); return { x: a, y: top - 6, w: b - a, h: bot - top + 12 }; };

  let outline: FbRect | null = null, outWin: { lo: number; hi: number } | null = null;
  if (pattern) { outline = box(pattern.lo, pattern.hi); outWin = { lo: pattern.lo, hi: pattern.hi }; }
  else if (win) { outline = box(win.lo, win.hi); outWin = win; }
  else if (view === 'pent' && lab === 'fing' && fz && !hlf.size) { outline = box(fz.lo, fz.hi); outWin = { lo: fz.lo, hi: fz.hi }; }
  else if (hlf.size && hl.size) { // a chord shape on the whole fretboard: the position it sits in
    const fs = [...hl].map(s => +s.split(',')[1]), fr = fs.filter(f => f > 0);
    let lo = p.arpWin ? p.arpWin.lo : fs.includes(0) || !fr.length ? 0 : Math.min(...fr); lo = Math.max(0, Math.min(lo, FR - W + 1));
    outline = box(lo, lo + W - 1); outWin = { lo, hi: lo + W - 1 };
  }
  const mid = (sy(0) + sy(N - 1)) / 2;
  const markers = [3, 5, 7, 9, 15, 17, 19, 21].filter(f => f <= FR).map(f => ({ cx: nx(f), cy: mid }));
  if (12 <= FR) markers.push({ cx: nx(12), cy: mid - 38 }, { cx: nx(12), cy: mid + 38 });

  // barres: one finger on one fret across 2+ strings (Chord mode; not open-position shapes, except in Overlay)
  const barres: FbRect[] = [], barres3d: Neck3DData['barres'] = [];
  if (p.pinned && hlf.size) {
    const held = [...hlf].filter(([, v]) => /^[1-4]$/.test(v)).map(([s, v]) => { const [i, f] = s.split(',').map(Number); return { i, f, v }; });
    const open = !p.overlay && [...hlf.keys()].some(s => s.endsWith(',0'));
    if (!open) {
      const byF = new Map<string, number[]>();
      held.forEach(({ i, f, v }) => { const q = f + '|' + v; if (!byF.has(q)) byF.set(q, []); byF.get(q)!.push(i); });
      byF.forEach((is, q) => {
        const f = +q.split('|')[0]; if (is.length < 2 || f < 1) return;
        const y1 = sy(Math.min(...is)) - 15, y2 = sy(Math.max(...is)) + 15;
        barres.push({ x: nx(f) - 19, y: y1, w: 38, h: y2 - y1 }); barres3d.push({ f, i1: Math.min(...is), i2: Math.max(...is) });
      });
    }
  }

  const notes: FbNote[] = [], ov = p.overlay && hlf.size > 0;
  for (let i = 0; i < N; i++) for (let f = 0; f <= FR; f++) {
    const pc = mod(k.open[i] + f), x = mod(pc - cur.rootPc), key = i + ',' + f;
    const missing = !sset.has(x) && cset.has(x);
    if (!sset.has(x) && !missing && !hl.has(key)) continue;
    const isChord = cset.has(x), isAvoid = av.includes(x), isChar = scale.char.includes(x) && !isChord;
    const lblInt = label(x, cset, sset, cur.cid), col = ivColor(lblInt);
    let op = 1, r = isChord ? 16 : 13;
    if (view === 'arp' && !isChord) { op = 0.18; r = 6; }
    if (pset && !pset.has(x)) { op = 0.18; r = 6; }
    if (win && (f < win.lo || f > win.hi)) op = Math.min(op, 0.16);
    const hot = hl.has(key);
    if (view === 'arp' && !hot && !ov && !(hlf.size && (lab === 'note' || lab === 'fing')) && !isChord) continue;
    if (view === 'arp' && !hot && !hlf.size && win && (f < win.lo || f > win.hi)) op = 0.3;
    const now = ov && !!p.ovHot && p.ovHot.has(key);
    if (hot) { op = 1; r = Math.max(r, 16); }
    else if (now) { op = 1; r = 16; }
    else if (ov) { op = 0.45; r = isChord ? 13 : 11; }   // Overlay's other scale tones: dimmed well below the chord shape
    else if (hlf.size && (lab === 'note' || lab === 'fing')) { if (isChord) { op = 0.5; r = Math.max(r, 13); } else { op = 0.16; r = Math.min(r, 11); } }
    else if (hlf.size) {
      const w2 = win || p.arpWin; if (!isChord || (w2 && (f < w2.lo || f > w2.hi))) continue;
      op = 0.24; r = Math.max(r, 13);
    }
    const inF = !!fz && f >= fz.lo && f <= fz.hi;
    if (lab === 'fing' && !inF && !hot && !hlf.size) op = Math.min(op, win ? 0.16 : 0.3);
    let text = lab === 'int' ? lblInt : lab === 'note' ? (spellMap[pc] || nm(pc)) : (hot && hlf.has(key) ? hlf.get(key)! : inF && finger ? finger(i, f) : '');
    if (patF && !hot) { if (patF.has(key)) { op = 1; r = Math.max(r, 13); text = patF.get(key)!; } else { op = Math.min(op, 0.16); text = ''; } }
    const n: FbNote = { i, f, cx: nx(f), cy: sy(i), r, op, text, fontSize: text.length > 2 ? 10.5 : 12.5, now, hot, fill: col, textColor: ivText(lblInt) };
    if (missing && !hot) Object.assign(n, { fill: '#14161a', stroke: '#e8e6e1', strokeWidth: 2, dash: '2 3', textColor: '#e8e6e1' });
    else if (isAvoid) Object.assign(n, { fill: '#14161a', stroke: col, strokeWidth: 2.2, dash: '3 2', textColor: col });
    else if (isChord) Object.assign(n, { stroke: '#e8e6e1', strokeWidth: 2.5 });
    n.pentRoot = !!pset && pc === mod(cur.rootPc + pent!.rel) && r > 8;
    n.char = isChar && r > 8;
    if (r <= 8) n.text = '';
    notes.push(n);
  }

  const by = bot + 14, fretButtons: FretboardModel['fretButtons'] = [];
  for (let f = 0; f <= FR; f++) {
    const cx = nx(f), w = f === 0 ? 40 : Math.min(fx(f) - fx(f - 1) - 6, 46), lo1 = Math.min(f, FR - pw(k, 1) + 1);
    fretButtons.push({ f, cx, y: by, w, on: k.pos === f, inWin: !!win && f >= win.lo && f <= win.hi,
      title: 'Show position ' + (f === 0 ? 'open–' + (pw(k, 0) - 1) : lo1 + '–' + (lo1 + pw(k, 1) - 1)) });
  }
  const ivRings: FretboardModel['ivRings'] = [], ivRings3d: Neck3DData['ivRings'] = [];
  if (p.ivl && p.ivl.rings !== false) ([[p.ivl.a, '#5bc0de'], [p.ivl.b, '#e3b341']] as const).forEach(([n, c]) => { if (n && n.i < N) { ivRings.push({ cx: nx(n.f), cy: sy(n.i), color: c }); ivRings3d.push({ i: n.i, f: n.f, color: c }); } });

  return {
    viewBox: `31 0 1369 ${292 + (N - 6) * 38}`, top, bot, outline, markers,
    frets: Array.from({ length: FR + 1 }, (_, f) => ({ x: fx(f), nut: f === 0 })),
    strings: Array.from({ length: N }, (_, i) => ({ y: sy(i), w: 1 + i * 0.35 })),
    stringLabels: STRING_NAMES.slice(0, N).map((t, i) => ({ x: 2 * OPENX - X0, y: sy(i) + 6, t })),
    barres, notes, fretButtons, ivRings, pent, pattern,
    patternName: pattern ? pattern.name : lab === 'fing' && !p.pinned && fz ? (n => n ? `CAGED · ${n} shape` : null)(cagedShapeName(k.open, cur.rootPc, fz.lo, fz.hi)) : null,
    board3d: { strings: N, frets: FR, notes, barres: barres3d, outline: outWin, fretButtons, ivRings: ivRings3d },
  };
}
