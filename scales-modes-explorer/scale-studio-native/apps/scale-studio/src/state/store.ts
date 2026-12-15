// The app's state: one zustand store. Components subscribe to slices; the controller changes it.
import { createStore } from 'zustand/vanilla';
import { useStore as useZ } from 'zustand';
import type { BassSel, FingerPattern, KeyRef, Pent, Shape, Win } from '@scale-studio/theory';
import type { FbLabel, FbView, IntervalPair } from '@scale-studio/fretboard';

export type Tab = 'explore' | 'prog' | 'modes' | 'learn';
export type Speed = 'slow' | 'medium' | 'fast';

export interface State {
  tab: Tab;
  ex: { root: number; cid: string; sid: string | null; keyName: string; keyMinor: boolean };
  /** the circle stays on this key while you try its chords */
  cofHome: KeyRef | null;
  pr: { set: 'standard' | 'custom'; i: number; key: string | null; keySel: string | null; cur: number; ov: Record<string, string>; tempo: number; loop: boolean; playing: boolean; msg: string };
  label: FbLabel; fingPat: FingerPattern; view: FbView; pent: Pent | null; pos: number | null; lastPos: number | null; bassSel: BassSel;
  strings: 6 | 7; frets: number; width: number; speed: Speed; zoom: number; sound: string; vol: number; theme: 'dark' | 'light';
  // Chord mode
  pinned: boolean; pinKey: string | null; pinV: Shape | null; chordRun: boolean; chordArp: boolean; chordOverlay: boolean;
  // what's lit on the fretboard
  hl: Set<string>; hlf: Map<string, string>; ovHot: Set<string>; arpWin: Win | null; ivl: IntervalPair | null;
  running: boolean; runSrc: string | null; shapeInfo: string | null;
  gridHot: number | null; chipHot: number | null; scSeq: boolean; scOn: number | null;
  /** a chord of the scale shown on the neck as itself (its own intervals, the mode it implies) */
  scView: { cid: string; rootPc: number; rootName: string; sid: string | null; ints: number[]; rn: string; of: string } | null;
  am: { root: string | null; sel: string | null; hot: number | null };
  coll: Record<string, boolean>;
}

const ls = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export const save = (k: string, v: string | number) => { try { localStorage.setItem(k, String(v)); } catch { /* private mode */ } };

function initial(): State {
  const n = (k: string, lo: number, hi: number, d: number) => { const v = ls(k); return v !== null && !isNaN(+v) && +v >= lo && +v <= hi ? +v : d; };
  const sp = ls('gsm-speed'), th = ls('gsm-theme');
  let snd = ls('gsm-sound'); if (snd === 'vibes' || snd === 'marimba') snd = 'harp';
  return {
    tab: 'explore',
    ex: { root: 0, cid: 'maj', sid: null, keyName: 'C', keyMinor: false }, cofHome: null,
    pr: { set: 'standard', i: 0, key: null, keySel: null, cur: 0, ov: {}, tempo: 120, loop: true, playing: false, msg: '' },
    label: 'int', fingPat: (['caged', '3nps-7', '3nps-6', '3nps-5', 'horizontal'].includes(ls('gsm-fingpat') || '') ? ls('gsm-fingpat') : 'caged') as FingerPattern, view: 'scale', pent: null, pos: null, lastPos: null, bassSel: 'R',
    strings: ls('gsm-strings') === '7' ? 7 : 6, frets: (f => f === 22 ? 24 : f)(n('gsm-frets24', 12, 24, 24)), width: Math.min(8, n('gsm-pw', 4, 9, 5)),
    speed: 'medium', zoom: n('gsm-zoom', 100, 300, 100),
    sound: snd && ['electric', 'acoustic', 'nylon', 'piano', 'rhodes', 'harp', 'strings', 'pad', 'organ'].includes(snd) ? snd : 'electric',
    vol: n('gsm-vol', 0, 100, 80),
    theme: th === 'light' || th === 'dark' ? th : (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'),
    pinned: false, pinKey: null, pinV: null, chordRun: false, chordArp: false, chordOverlay: false,
    hl: new Set(), hlf: new Map(), ovHot: new Set(), arpWin: null, ivl: null,
    running: false, runSrc: null, shapeInfo: null,
    gridHot: null, chipHot: null, scSeq: false, scOn: null, scView: null,
    am: { root: null, sel: null, hot: null },
    // every launch: all sections collapsed except the Circle of Fifths
    coll: { cofPanel: false, 'tab-explore': true, 'tab-prog': true, fbPanel: true, legendBox: true, gridPanel: true, info: true },
  };
  void sp;
}

export const store = createStore<State>(() => initial());
export const get = store.getState;
export const set = (p: Partial<State> | ((s: State) => Partial<State>)) => store.setState(p as any);
export function useS<T>(sel: (s: State) => T): T { return useZ(store, sel); }
