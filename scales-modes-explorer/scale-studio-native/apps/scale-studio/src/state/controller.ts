// Everything the app does: playback, Chord / Scale / Overlay modes, menus, progressions.
// A port of the original page's logic onto the store: handlers change state, React redraws.
import {
  CHORDS, MAJ, PROG_SETS, SC, SCALES, SCALE_DEFS, allModes, arpSequence, bassTone, chordShapes, chordVoicing, fingerAt, gpFileName,
  keyFlat, mod, nm, normaliseKey, overlaySequence, pcOf, pentShortcuts, posLo, progressionTex, pw, relativeKey, rootInKey,
  scaleChords, scalePlaySequence, setOf, patternRun, spell, type DiatonicChord, type KeyRef, type Loc, type ModeRow, type Shape, type Win,
} from '@scale-studio/theory';
import { audio, instrumentById } from '@scale-studio/audio';
import { get, set, save, type State, type Tab } from './store';
import { current, currentPattern, exKeyName, neckOf, ovKey, prog, tempoFactor, view } from './derive';

// ---------------- timers and sound ----------------
let anim: ReturnType<typeof setTimeout>[] = [];
const later = (sec: number, fn: () => void) => { anim.push(setTimeout(fn, Math.max(0, sec * 1000))); };
const cancelAnim = () => { anim.forEach(clearTimeout); anim = []; };
/** a new sound group (the previous one fades out); play(midi, offsetSec, dur, vel) */
function clock() { const t0 = audio.newBus(); return (m: number, off: number, d: number, v: number) => audio.note(m, t0 + off, d, v); }
const killBus = () => audio.stop();
const instr = () => instrumentById(get().sound);
const key = (n: { i: number; f: number }) => n.i + ',' + n.f;
const fingerLabel = (n: { finger?: number; f: number }) => n.finger === 0 ? '0' : String(n.finger);

/** light a chord shape (its notes with their fingers) */
function shapeHL(v: Shape | { i: number; f: number; finger?: number }[]) {
  const hl = new Set<string>(), hlf = new Map<string, string>();
  v.forEach((n: any) => { hl.add(key(n)); hlf.set(key(n), fingerLabel(n)); });
  return { hl, hlf };
}
function flash(locs: { i: number; f: number }[], start: number, dur: number) {
  later(start, () => set(s => { const hl = new Set(s.hl); locs.forEach(l => hl.add(key(l))); return { hl }; }));
  later(start + dur, () => set(s => { const hl = new Set(s.hl); locs.forEach(l => hl.delete(key(l))); return { hl }; }));
}

// ---------------- running state ----------------
export const setRunning = (on: boolean, src?: string) => set({ running: on, runSrc: on ? src || 'main' : null, ...(on ? {} : { shapeInfo: null }) });

/** clear highlights and timers (Chord mode off) */
export function clearAnim() {
  cancelAnim();
  set({ pinned: false, arpWin: null, hl: new Set(), hlf: new Map(), gridHot: null, chipHot: null, scView: null });
  syncModes();
}

/** the Chord-mode options only work in Chord mode */
export function syncModes() {
  const s = get();
  if (!s.pinned && (s.chordRun || s.chordArp || s.chordOverlay)) set({ chordRun: false, chordArp: false, chordOverlay: false });
}

let scTimers: ReturnType<typeof setTimeout>[] = [], scStep = false;
export function stopScaleChords() { if (!get().scSeq) return; scTimers.forEach(clearTimeout); scTimers = []; set({ scSeq: false, scOn: null }); }

export function stopAll() {
  if (!scStep) stopScaleChords();
  clearAnim(); set({ shapeInfo: null });
  killBus(); setRunning(false);
  if (playTimer) stopPlay();
}

/** after a state change that redraws the page: stop sounds, keep a pinned chord if it's still the same chord */
export function refresh() {
  const s = get();
  if (s.pos !== null) set({ lastPos: s.pos });
  if (s.running) { killBus(); setRunning(false); }
  const c = current(get()), keep = s.pinned && s.pinKey === c.cid + '|' + c.rootPc ? { hl: new Set(s.hl), hlf: new Map(s.hlf) } : null;
  clearAnim();
  if (keep) set({ hl: keep.hl, hlf: keep.hlf, pinned: true });
  syncModes();
}

// ---------------- chords ----------------
/** show (without sounding) the current chord where the position puts it, and keep it up */
export function pinChord() {
  const cur = current(get()), v = chordVoicing(neckOf(get()), cur); if (!v) return;
  clearAnim();
  set({ ...shapeHL(v), pinned: true, pinKey: cur.cid + '|' + cur.rootPc, pinV: v });
  syncModes();
}

export function playChordNow(dur = 1.8, lit?: number | null, showFor?: number | null, pin?: boolean, useV?: Shape | null) {
  const cur = current(get()); setRunning(false);
  let v = useV || null;
  if (!v) v = chordVoicing(neckOf(get()), cur);
  if (!v) return;
  const play = clock();
  v.forEach((n, k) => play(n.m, 0.006 * k, dur, k === 0 ? 1 : 0.62));
  clearAnim();
  const L = lit || showFor || Math.max(0.6, dur);
  if (pin) { set({ ...shapeHL(v), pinned: true, pinKey: cur.cid + '|' + cur.rootPc, pinV: v }); syncModes(); return; }
  later(0.05, () => set(s => { const hlf = new Map(s.hlf); v!.forEach(n => hlf.set(key(n), fingerLabel(n))); return { hlf }; }));
  if (lit) { set(shapeHL(v)); later(L, () => set({ hl: new Set(), hlf: new Map() })); return; }
  later(0.06 + L, () => set({ hlf: new Map() }));
  flash(v, 0.06, L);
}

let chordTok: symbol | null = null;
function runOne(src: string, ms = 4060) {
  setRunning(true, src);
  const tok = Symbol(); chordTok = tok;
  setTimeout(() => { if (chordTok === tok && get().runSrc === src) setRunning(false); }, ms);
}
/** a chord button: play it (4 s) and pin it in Chord mode */
export function chordButtonPlay() { stopAll(); playChordNow(4, undefined, undefined, true); runOne('one'); }

// ---------------- scale playback ----------------
export function playView(force?: 'scale', src?: string, shape?: 'full') {
  const s = get(), { cur, scale, spellMap } = view(s), k = neckOf(s);
  const pat = !force && !shape && (src || 'main') === 'main' && s.label === 'fing' && !s.pinned && s.fingPat !== 'caged' ? currentPattern(s) : null;
  const seq = pat ? patternRun(pat) : scalePlaySequence(k, { cur, scale, spellMap, view: s.view, src: src || 'main', force, shape, pent: s.pent });
  if (!seq.length) return;
  clearAnim();
  const I = instr(), step = 0.29 * tempoFactor(s), play = clock(), rootPc = cur.rootPc;
  setRunning(true, src || (force === 'scale' ? 'info' : 'main'));
  seq.forEach((n, q) => {
    play(n.m, q * step, I.sustain ? 0.26 : 0.6, 0.85); flash([n], 0.06 + q * step, step * 0.92);
    const x = mod(n.m - rootPc);
    later(0.06 + q * step, () => set({ gridHot: x }));
    later(0.06 + q * step + step * 0.92, () => set(st => st.gridHot === x ? { gridHot: null } : {}));
  });
  later(0.06 + seq.length * step + 0.2, () => setRunning(false));
}

/** Overlay: the window the chord shape sits in */
function overlayWindow(): Win {
  const s = get(), k = neckOf(s);
  if (s.pos !== null) { const lo = posLo(k); return { lo, hi: lo + pw(k, lo) - 1 }; }
  const fs = (s.pinV || []).map(n => n.f), fr = fs.filter(f => f > 0);
  let lo = fs.includes(0) || !fr.length ? 0 : Math.min(...fr); lo = Math.max(0, Math.min(lo, s.frets - s.width + 1));
  return { lo, hi: Math.min(s.frets, lo + s.width - 1) };
}
export function stopOverlay() { cancelAnim(); set({ ovHot: new Set() }); killBus(); setRunning(false); }
/** Overlay's Play: the chord, the mode up and back down in the chord's window, the chord again */
export function playOverlay() {
  const s = get(); if (!s.pinV) return;
  const v = s.pinV, { cur, scale } = view(s), seq = overlaySequence(neckOf(s), cur.rootPc, scale, overlayWindow());
  if (!seq.length) return;
  stopOverlay();
  const I = instr(), ks = !!I.pluck, step = 0.29 * tempoFactor(s), RING = 2.4, play = clock();
  const strum = (t: number) => v.forEach((n, j) => play(n.m, t + (ks ? 0.03 : 0.006) * j, RING, j === 0 ? 1 : 0.62));
  setRunning(true, 'main');
  strum(0); const t1 = RING + 0.2;
  seq.forEach((n, q) => {
    const t = t1 + q * step, kk = key(n); play(n.m, t, I.sustain ? 0.26 : 0.6, 0.85);
    later(t + 0.06, () => set(st => ({ ovHot: new Set(st.ovHot).add(kk) })));
    later(t + 0.06 + step * 0.92, () => set(st => { const o = new Set(st.ovHot); o.delete(kk); return { ovHot: o }; }));
  });
  const t2 = t1 + seq.length * step + 0.3; strum(t2);
  later(t2 + RING + 0.1, () => { set({ ovHot: new Set() }); setRunning(false); });
}

const windowOf = (v: { f: number }[]): Win => {
  const s = get(), fs = v.map(n => n.f), fr = fs.filter(f => f > 0);
  let lo = fs.includes(0) || !fr.length ? 0 : Math.min(...fr); lo = Math.max(0, Math.min(lo, s.frets - s.width + 1));
  return { lo, hi: lo + s.width - 1 };
};

/** Arpeggiate: the chord rings 3 s, its notes low → high → low, the last one rings, then the chord again */
export function playArp() {
  const s = get(), cur = current(s), v = s.pinV || chordVoicing(neckOf(s), cur); if (!v) return;
  const z = windowOf(v), lo = z.lo, seq = arpSequence(v); if (!seq.length) return;
  const I = instr(), step = 0.3 * tempoFactor(s), ks = !!I.pluck, play = clock();
  set({ arpWin: z, pinned: true }); setRunning(true, 'main');
  v.forEach((n, j) => play(n.m, (ks ? 0.03 : 0.006) * j, 3, j === 0 ? 1 : 0.62));
  set(shapeHL(v));
  const t0 = 3.2, last = seq.length - 1, RING = 3;
  seq.forEach((n, q) => {
    play(n.m, t0 + q * step, q === last ? RING : (I.sustain ? 0.26 : 0.6), 0.85);
    later(t0 + 0.04 + q * step, () => set({ hl: new Set([key(n)]), hlf: new Map([[key(n), n.finger === 0 || n.f === 0 ? '0' : String(n.finger || fingerAt(n, lo))]]) }));
  });
  const t2 = t0 + last * step + RING;
  v.forEach((n, j) => play(n.m, t2 + (ks ? 0.03 : 0.006) * j, 3, j === 0 ? 1 : 0.62));
  later(t2 + 0.04, () => set({ arpWin: null, ...shapeHL(v) }));
  later(t2 + 3, () => { // done: back to the open position (chord at the nut); Arpeggiate stays on
    set({ arpWin: null }); setRunning(false);
    set({ pos: null, hl: new Set(), hlf: new Map(), pinned: false, pinV: null }); refresh(); pinChord(); syncModes();
  });
}

/** every shape of the chord up the neck, from the nut; with Arpeggiate on, each shape is arpeggiated too */
export function playShapes(src?: string, keepChord?: boolean) {
  let s = get();
  const chordMode = s.pinned || !!keepChord;
  if (chordMode) set({ pinned: true, chordRun: true });
  if (s.pos !== null) { set({ pos: null }); refresh(); }
  s = get();
  const cur = current(s), shapes = chordShapes(neckOf(s), cur); if (!shapes.length) return;
  clearAnim(); if (chordMode) set({ pinned: true, pinKey: cur.cid + '|' + cur.rootPc, chordRun: true });
  set(shapeHL(shapes[0]));
  const I = instr(), step = chordMode ? 3 : 5, ks = !!I.pluck, play = clock();
  setRunning(true, src || 'chord');
  const arp = chordMode && !!get().chordArp, ring = 2, ast = 0.3 * tempoFactor(s);
  const show = (v: Shape, q: number) => set({ arpWin: null, ...shapeHL(v), shapeInfo: `shape ${q + 1} of ${shapes.length}` });
  let t = 0;
  shapes.forEach((v, q) => {
    const t0 = t, seq = arpSequence(v), len = arp ? ring + seq.length * ast + 0.4 : step;
    v.forEach((n, j) => play(n.m, t0 + (ks ? 0.03 : 0.006) * j, arp ? ring : step * 0.95, j === 0 ? 1 : 0.62));
    later(0.06 + t0, () => show(v, q));
    if (arp) {
      const z = windowOf(v);
      seq.forEach((n, r) => {
        const tq = t0 + ring + r * ast; play(n.m, tq, I.sustain ? 0.26 : 0.6, 0.85);
        later(tq + 0.04, () => set({ arpWin: z, hl: new Set([key(n)]), hlf: new Map([[key(n), n.finger === 0 || n.f === 0 ? '0' : String(n.finger || fingerAt(n, z.lo))]]) }));
      });
    }
    t += len;
  });
  later(0.06 + t, () => {
    set({ arpWin: null, shapeInfo: null }); setRunning(false);
    if (chordMode) { set({ chordRun: false }); pinChord(); syncModes(); } else set({ hl: new Set(), hlf: new Map() });
  });
}

// ---------------- notes, intervals, chips ----------------
let ivlTimer: ReturnType<typeof setTimeout> | null = null;
/** click a note: it sounds; the first click is the reference, the second shows the interval */
export function noteClick(i: number, f: number) {
  stopAll();
  const s = get(), n = { i, f, m: neckOf(s).open[i] + f }, play = clock();
  play(n.m, 0, 1.2, 0.9); flash([n], 0.06, 0.9);
  const ivl = !s.ivl || !s.ivl.a || s.ivl.b ? { a: n, b: null, rings: true } : { ...s.ivl, b: n };
  set({ ivl });
  if (ivl.b) { if (ivlTimer) clearTimeout(ivlTimer); ivlTimer = setTimeout(() => { if (get().ivl === ivl) set({ ivl: null }); }, 1300); }
}
export const clearIvl = () => set({ ivl: null });

/** an Insights note chip: the scale from that note, each note shown everywhere on the neck */
export function playNoteChip(pc: number, pcs: number[]) {
  stopAll(); if (!pcs.length) return;
  const k0 = Math.max(0, pcs.indexOf(pc)), order = [...pcs.slice(k0), ...pcs.slice(0, k0)];
  let m = 52 + mod(order[0] - 4); const seq = order.map((p, q) => { if (q) while (mod(m) !== p) m++; return m; });
  const s = get(), I = instr(), play = clock(), step = 0.29 * tempoFactor(s), k = neckOf(s); setRunning(true, 'one');
  seq.forEach((x, q) => {
    play(x, q * step, I.sustain ? 0.26 : 0.6, 0.85);
    later(q * step, () => {
      set({ chipHot: mod(x) });
      const locs: Loc[] = []; for (let i = 0; i < k.open.length; i++) for (let f = 0; f <= k.frets; f++) if (mod(k.open[i] + f) === mod(x)) locs.push({ i, f, m: 0 });
      flash(locs, 0, step * 0.95);
    });
  });
  later(seq.length * step + 0.2, () => { set({ chipHot: null }); setRunning(false); });
}

/** a chord of the scale (Insights) or of the key in the progressions tab: play it and pin it in Chord mode */
export function playScaleChord(cid: string, rootPc: number) {
  const s = get(), v = chordVoicing({ ...neckOf(s), bassSel: 'R' }, { cid, rootPc, rootName: nm(rootPc) }); if (!v) return;
  stopAll();
  const I = instr(), ks = !!I.pluck, play = clock();
  v.forEach((n, j) => play(n.m, (ks ? 0.03 : 0.006) * j, 2.5, j === 0 ? 1 : 0.62));
  const cc = current(get()), { scale: sc0, spelled } = view(get());
  // the neck shows the chord as itself: its own intervals, and the scale from its root (the mode it implies)
  const d = mod(rootPc - cc.rootPc), ints = sc0.ints.map(x => mod(x - d)).sort((a, b) => a - b), key = ints.join();
  const found = SCALES.find(x => x.ints.join() === key) || MODES.find(x => x.ints.join() === key);
  const rn = scaleChords(cc.rootPc, sc0, spelled).find(c => c.rootPc === rootPc && c.cid === cid)?.rn || '';
  const sm = view(get()).spellMap;
  set({ ...shapeHL(v), pinned: true, pinKey: cc.cid + '|' + cc.rootPc, pinV: v,
    scView: { cid, rootPc, rootName: sm[rootPc] || nm(rootPc), sid: found ? found.id : null, ints, rn, of: cc.rootName + ' ' + sc0.name } });
  syncModes(); setRunning(true, 'one');
  later(2.6, () => setRunning(false));
}
export function scaleChordClick(j: number) {
  const { cur, scale, spelled } = view(get()), c = scaleChords(cur.rootPc, scale, spelled)[j]; if (!c) return;
  set({ scOn: j }); playScaleChord(c.cid, c.rootPc); later(2.6, () => set(s => s.scOn === j ? { scOn: null } : {}));
}
/** Insights Play: the chords of the scale in order, each pinned as it plays */
export function playScaleChords() {
  const { cur, scale, spelled } = view(get()), chips = scaleChords(cur.rootPc, scale, spelled); if (!chips.length) return;
  stopAll(); const gap = 2.2 * tempoFactor(get()); set({ scSeq: true });
  chips.forEach((c, j) => scTimers.push(setTimeout(() => {
    if (!get().scSeq) return;
    set({ scOn: j }); scStep = true; try { playScaleChord(c.cid, c.rootPc); } finally { scStep = false; }
  }, j * gap * 1000)));
  scTimers.push(setTimeout(() => { if (!get().scSeq) return; set({ scSeq: false, scOn: null }); scTimers = []; }, (chips.length * gap + 0.4) * 1000));
}
export function toggleScaleChords(showMode: () => void) {
  if (get().scSeq) { stopScaleChords(); killBus(); cancelAnim(); setRunning(false); return; }
  playScaleChords(); showMode();
}

// ---------------- toolbar ----------------
export function onScaleMode() {
  set({ chordOverlay: false });
  const s = get();
  if (s.pinned) { stopAll(); clearAnim(); refresh(); return; }
  if (s.pos === null) { stopAll(); clearAnim(); set({ pos: s.lastPos != null ? s.lastPos : 0 }); refresh(); return; }
  stopAll(); clearAnim(); set({ pos: null }); refresh();
}
export function onChordMode() {
  const s = get();
  if (s.chordOverlay && s.pinned) { set({ chordOverlay: false }); const v = s.pinV; stopAll(); playChordNow(4, undefined, undefined, true, v); runOne('one'); return; }
  if (s.pinned) set({ pos: s.pos === null ? (s.lastPos != null ? s.lastPos : 0) : null });
  stopAll(); refresh();
  playChordNow(4, undefined, undefined, true); runOne('one');
}
export function onOverlay() {
  if (get().running || !get().pinned) { stopAll(); pinChord(); if (!get().pinned) return; }
  const on = !get().chordOverlay;
  set({ chordOverlay: on, ...(on ? { chordArp: false, chordRun: false } : {}) });
}
export function onShapes() {
  if (!get().pinned) return; if (get().running) { stopAll(); pinChord(); }
  const on = !get().chordRun; set({ chordRun: on, ...(on && get().chordOverlay ? { chordOverlay: false } : {}) });
}
export function onArp() {
  if (!get().pinned) return; if (get().running) { stopAll(); pinChord(); }
  const on = !get().chordArp; set({ chordArp: on, ...(on && get().chordOverlay ? { chordOverlay: false } : {}) });
}
/** Fingerings with the full scale on the whole fretboard: go to the open position so the fingers have a position */
const fingOpen = () => { const s = get(); if (s.label === 'fing' && s.fingPat === 'caged' && s.view === 'scale' && s.pos === null && !s.pinned) set({ pos: 0 }); };
/** the Fingerings menu: a pattern (3NPS from the 7th / 6th / 5th string, CAGED position, horizontal) */
export function setFingPat(p: State['fingPat']) {
  if (p === '3nps-7' && get().strings !== 7) p = '3nps-6';
  set({ fingPat: p, label: 'fing' }); save('gsm-fingpat', p);
  if (p !== 'caged' && get().pos === 0) set({ pos: null });
  fingOpen(); refresh();
}
export function setLabel(l: State['label']) { set({ label: l }); fingOpen(); refresh(); }
export function setView(v: State['view']) { if (get().pinned) return; set({ view: v, ...(v !== 'pent' ? { pent: null } : {}) }); fingOpen(); refresh(); }
export function setBass(b: State['bassSel']) { set({ bassSel: b }); if (get().pinned) { if (get().running) stopAll(); pinChord(); } }
export function setWidth(n: number) { set({ width: n }); save('gsm-pw', n); rePin(); }
export function setFrets(n: number) {
  const s = get(); set({ frets: n, pos: s.pos != null && s.pos > n ? null : s.pos, lastPos: s.lastPos != null && s.lastPos > n ? null : s.lastPos }); save('gsm-frets24', n); rePin();
}
function rePin() { const had = get().pinned; if (get().running) stopAll(); set({ pinned: false }); refresh(); if (had) pinChord(); }
export function setStrings(n: 6 | 7) {
  if (n === get().strings) return;
  const had = get().pinned, ov = get().chordOverlay; if (get().running) stopAll();
  set({ strings: n, pinned: false, ...(n === 6 && get().fingPat === '3nps-7' ? { fingPat: '3nps-6' as const } : {}) }); save('gsm-strings', n); refresh();
  if (had) { pinChord(); set({ chordOverlay: ov }); }
}
export function setSpeed(sp: State['speed']) { set({ speed: sp }); save('gsm-speed', sp); }
export function setZoom(z: number, fine?: boolean) {
  z = Math.max(100, Math.min(300, fine ? Math.round(z) : Math.round(z / 5) * 5)); if (z === get().zoom) return;
  set({ zoom: z }); save('gsm-zoom', z);
}
export async function setSound(id: string) {
  set({ sound: id }); save('gsm-sound', id);
  await audio.setInstrument(id).catch(() => {}); playChordNow(1.4);
}
export function setVol(v: number) { v = Math.max(0, Math.min(100, Math.round(v))); if (v === get().vol) return; set({ vol: v }); audio.setVolume(v / 100); save('gsm-vol', v); }
export const previewVol = () => playChordNow(1.2);

export function fretClick(f: number) { const had = get().pinned; set({ pos: get().pos === f ? null : f, pinned: false }); refresh(); if (had) pinChord(); }

/** the scale menu (and the scale grid): a different scale over the same chord */
export function setScale(id: string) {
  const s = get();
  if (s.tab === 'prog') set({ pr: { ...s.pr, ov: { ...s.pr.ov, [ovKey(s, s.pr.cur)]: id } } });
  else set({ ex: { ...s.ex, sid: id } });
  set({ pent: null }); refresh();
}
/** picking a mode switches to Scale mode */
export function setMode(id: string) { if (get().pinned || get().running) { stopAll(); clearAnim(); } setScale(id); }
/** a scale-grid row: show it and hear it */
export function selectScaleRow(id: string) { stopAll(); setScale(id); playView('scale', 'info'); }
export function selectPent(i: number) {
  stopAll(); const { cur, scale, spellMap } = view(get());
  const p = pentShortcuts(cur.rootPc, setOf(CHORDS[cur.cid].ints), scale, spellMap)[i];
  set({ pent: p, view: 'pent' }); refresh(); playView(undefined, 'main');
}

/** the big Play button: plays what the fretboard shows (scale, chord, overlay, arpeggio, shapes) */
export function onPlay() {
  const s = get(), pinned = s.pinned;
  if (s.running && s.runSrc === 'main' && pinned && s.chordOverlay) { stopOverlay(); return; }
  if (s.running && s.runSrc === 'main') {
    if (pinned && (s.chordRun || s.chordArp)) { cancelAnim(); set({ arpWin: null, shapeInfo: null }); killBus(); setRunning(false); set({ chordRun: false }); pinChord(); return; }
    if (pinned) { killBus(); setRunning(false); return; }
    stopAll(); return;
  }
  if (pinned && s.chordOverlay) { playOverlay(); return; }
  if (pinned && s.chordArp && !s.chordRun) { cancelAnim(); killBus(); setRunning(false); playArp(); return; }
  if (pinned && s.chordRun) { cancelAnim(); killBus(); setRunning(false); playShapes('main', true); return; }
  stopAll();
  if (pinned) { playChordNow(4, undefined, undefined, true, s.pinV); runOne('main'); }
  else playView(undefined, 'main');
}

/** Reset: C major, Scale mode, Full Scale, Intervals, Root lowest, medium speed, nothing playing */
export function fullReset() {
  set(s => ({ cofHome: null, ex: { ...s.ex, keyName: 'C', keyMinor: false, root: 0, cid: 'maj', sid: null }, bassSel: 'R', label: 'int', view: 'scale', pent: null, pos: null, speed: 'medium' }));
  save('gsm-speed', 'medium');
  stopAll(); clearAnim();
  set({ arpWin: null, pinned: false, chordArp: false, chordOverlay: false, shapeInfo: null, pinV: null, chordRun: false, ivl: null });
  refresh();
}

/** a click on a control clears a chord that was only flashed (not playback, not a pinned chord) */
export function transientClear(target: Element | null) {
  const s = get();
  if (!s.hlf.size || s.running || playTimer || s.pinned) return;
  if (target && target.closest('button,select,input,.chip,.card,.fretbtn,.nt,.mi,tr.sc')) clearAnim();
}

// ---------------- explorer / circle of fifths ----------------
export function cofHome(s: State): KeyRef {
  if (s.tab === 'prog') { const [n, m] = progKeySel(s); return { name: n, minor: m === 'min' }; }
  return s.cofHome || { name: exKeyName(s), minor: !!s.ex.keyMinor };
}
function progKeySel(s: State) { const P = PROG_SETS[s.pr.set][s.pr.i], k = s.pr.key || P.key; return (s.pr.keySel || k + '|' + (P.minor ? 'min' : 'maj')).split('|'); }
export const progKeyValue = (s: State) => progKeySel(s).join('|');

/** a key on the circle: its tonic chord, played */
export function setKey(name: string, minor: boolean) {
  name = normaliseKey(name, minor);
  if (get().tab === 'prog') { setProgKey(name + '|' + (minor ? 'min' : 'maj')); return; }
  set(s => ({ cofHome: null, ex: { ...s.ex, keyName: name, keyMinor: minor, root: pcOf(name), cid: minor ? 'min' : 'maj', sid: null }, pent: null }));
  refresh();
  cofChord({ rootName: name, rootPc: pcOf(name), cid: minor ? 'min' : 'maj' } as DiatonicChord, { name, minor });
}
/** a chord in the key: becomes the Explorer's chord (the circle stays on the key) */
export function cofChord(c: DiatonicChord, home: KeyRef) {
  if (get().tab === 'prog') { playScaleChord(c.cid, c.rootPc); return; }
  set(s => ({ ex: { ...s.ex, keyName: c.rootName, keyMinor: false, root: pcOf(c.rootName), cid: c.cid, sid: null }, pent: null, cofHome: home }));
  refresh(); chordButtonPlay();
}
export function selectChordType(cid: string) { set(s => ({ ex: { ...s.ex, cid, sid: null }, pent: null })); refresh(); chordButtonPlay(); }

// ---------------- tabs ----------------
export function setTab(t: Tab) {
  stopPlay(); set({ tab: t, pent: null });
  if (t === 'modes') { const s = get(); if (s.am.root === null) set({ am: { ...s.am, root: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'].find(n => pcOf(n) === s.ex.root) || 'C' } }); }
  else if (t !== 'learn') refresh();
}
export const toggleColl = (id: string) => set(s => ({ coll: { ...s.coll, [id]: !s.coll[id] } }));
export function expand(id: string) { set(s => ({ coll: { ...s.coll, [id]: false } })); }
export function toggleTheme() { const t = get().theme === 'light' ? 'dark' : 'light'; set({ theme: t }); save('gsm-theme', t); }

// ---------------- progressions ----------------
let playTimer: ReturnType<typeof setTimeout> | null = null;
export function stopPlay() { if (playTimer) clearTimeout(playTimer); playTimer = null; set(s => s.pr.playing ? { pr: { ...s.pr, playing: false } } : {}); }
const setPr = (p: Partial<State['pr']>) => set(s => ({ pr: { ...s.pr, ...p } }));
function step() {
  const s = get(), a = prog(s).a, c = a.chords[s.pr.cur];
  set({ pent: null }); refresh();
  const beats = 4 / c.of, ms = beats * 60000 / (get().pr.tempo || 120);
  playChordNow(ms / 1000 * 0.95, null, null, true); // the Mode section follows in Chord mode
  playTimer = setTimeout(() => {
    const st = get();
    if (st.pr.cur + 1 >= a.chords.length) { if (!st.pr.loop) { stopPlay(); return; } setPr({ cur: 0 }); }
    else setPr({ cur: st.pr.cur + 1 });
    step();
  }, ms);
}
export function prPlay() { if (playTimer) { stopPlay(); return; } setPr({ playing: true }); step(); }
export function setProgSet(v: 'standard' | 'custom') { stopPlay(); setPr({ set: v, i: 0, key: null, keySel: null, cur: 0 }); set({ pent: null }); refresh(); }
export function setProg(i: number) { stopPlay(); setPr({ i, key: null, keySel: null, cur: 0 }); set({ pent: null }); refresh(); }
/** a key of the other mode plays the progression in its relative key (C major ↔ A minor) */
export function setProgKey(v: string) {
  stopPlay(); const [n, m] = v.split('|'), s = get(), P = PROG_SETS[s.pr.set][s.pr.i];
  setPr({ keySel: v, key: (m === 'min') === P.minor ? n : relativeKey(n, m === 'min'), cur: 0 }); set({ pent: null }); refresh();
}
export const setTempo = (t: number) => setPr({ tempo: t });
export const toggleLoop = () => setPr({ loop: !get().pr.loop });
export function selectBar(i: number) { setPr({ cur: i }); set({ pent: null }); refresh(); chordButtonPlay(); }

/** the progression as a Guitar Pro file */
export async function exportGP(saveFile: (name: string, data: Uint8Array) => Promise<boolean>) {
  const s = get(), { a, keyName } = prog(s), k = neckOf({ ...s, pos: null } as State);
  setPr({ msg: 'Building Guitar Pro file…' });
  try {
    const at: any = await import('@coderline/alphatab');
    const chords = a.chords.map((c, i) => {
      const sid = s.pr.ov[s.pr.set + s.pr.i + '|' + pcOf(keyName) + '|' + i] || c.ranked[0].s.id;
      return { name: c.name, rootName: c.rootName, mode: `${c.rootName} ${(SC[sid] || c.ranked[0].s).name}`, shape: chordVoicing(k, { cid: c.cid, rootPc: c.rootPc, ctx: c }) };
    });
    const tex = progressionTex(k, a, keyName, chords, s.pr.tempo);
    const settings = new at.Settings(), imp = new at.importer.AlphaTexImporter();
    imp.initFromString(tex, settings);
    const data: Uint8Array = new at.exporter.Gp7Exporter().export(imp.readScore(), settings);
    const name = gpFileName(a.P.title, keyName, a.P.minor);
    const ok = await saveFile(name, data);
    setPr({ msg: ok ? 'Saved ' + name : 'Download cancelled.' });
    if (ok) setTimeout(() => { if (get().pr.msg.startsWith('Saved')) setPr({ msg: '' }); }, 5000);
  } catch (e) {
    console.error(e); setPr({ msg: 'Could not build the Guitar Pro file.' });
  }
}

// ---------------- Modes tab ----------------
export const MODES: ModeRow[] = allModes();
export const setAmRoot = (r: string) => set(s => ({ am: { ...s.am, root: r } }));
export function playAllMode(sc: ModeRow) {
  stopAll(); set(s => ({ am: { ...s.am, sel: sc.id, hot: null } }));
  const rp = pcOf(get().am.root || 'C'), base = 48 + mod(rp), up = [...sc.ints].sort((x, y) => x - y).map(x => base + x), seq = [...up, ...up.slice(0, -1).reverse()];
  const I = instr(), play = clock(), step = 0.29 * tempoFactor(get()); setRunning(true, 'modes');
  seq.forEach((m, q) => { play(m, q * step, I.sustain ? 0.26 : 0.6, 0.85); later(q * step, () => set(s => ({ am: { ...s.am, hot: mod(m - rp) } }))); });
  later(seq.length * step + 0.3, () => { setRunning(false); set(s => ({ am: { ...s.am, hot: null } })); });
}

// ---------------- the Theory tab's tables ----------------
export function brightnessLadder() {
  const order = [3, 0, 4, 1, 5, 2, 6], rows: { name: string; cells: ('' | 'root' | 'low' | 'on')[] }[] = [];
  let prev: Set<number> | null = null;
  order.forEach(m => {
    const ints = MAJ.map((_, i) => mod(MAJ[(m + i) % 7] - MAJ[m])), st = new Set(ints), lowered = prev ? ints.filter(x => !prev!.has(x)) : [];
    rows.push({ name: SCALE_DEFS.major[m][0], cells: Array.from({ length: 12 }, (_, x) => !st.has(x) ? '' : x === 0 ? 'root' : lowered.includes(x) ? 'low' : 'on') });
    prev = st;
  });
  return rows;
}

// the bass-tone menu: which tones the current chord has
export const bassAvailable = (b: State['bassSel']) => bassTone(current(get()).cid, b) !== null;
export { rootInKey, keyFlat, spell };
