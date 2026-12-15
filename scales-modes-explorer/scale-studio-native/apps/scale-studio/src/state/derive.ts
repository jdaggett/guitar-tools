// Values computed from the state: the current chord and scale, the neck, the progression analysis.
import {
  CHORDS, PROG_SETS, MAJ_KEYS, fingerPattern, pentShortcuts, setOf, analyseProg, chordName, keyFlat, makeNeck, pcOf, rankExplorer, scaleById, spellMapFor,
  type Analysis, type Neck, type Ranked, type PChord, type Scale,
} from '@scale-studio/theory';
import type { State } from './store';

const memo = <A extends unknown[], R>(fn: (...a: A) => R) => {
  let last: A | null = null, val: R;
  return (...a: A): R => { if (!last || a.length !== last.length || a.some((x, i) => x !== last![i])) { last = a; val = fn(...a); } return val; };
};

const rankMemo = new Map<string, Ranked[]>();
export const ranked = (cid: string) => { if (!rankMemo.has(cid)) rankMemo.set(cid, rankExplorer(cid)); return rankMemo.get(cid)!; };

export interface ProgInfo { a: Analysis; keyName: string; keyPc: number }
const progMemo = new Map<string, ProgInfo>();
export function prog(s: State): ProgInfo {
  const P = PROG_SETS[s.pr.set][s.pr.i], keyName = s.pr.key || P.key, k = s.pr.set + s.pr.i + '|' + keyName;
  if (!progMemo.has(k)) progMemo.set(k, { a: analyseProg(P, keyName), keyName, keyPc: pcOf(keyName) });
  return progMemo.get(k)!;
}
export const ovKey = (s: State, i: number) => { const p = prog(s); return s.pr.set + s.pr.i + '|' + p.keyPc + '|' + i; };

export const exKeyName = (s: State) => s.ex.keyName && pcOf(s.ex.keyName) === s.ex.root ? s.ex.keyName : MAJ_KEYS[s.ex.root];

export interface Cur { rootPc: number; rootName: string; cid: string; name: string; ranked: Ranked[]; sid: string; suggested: string; ctx?: PChord }

const curExplore = memo((root: number, cid: string, sid: string | null, rootName: string, minor: boolean): Cur => {
  const r = ranked(cid), s = sid && r.some(x => x.s.id === sid) ? sid : r[0].s.id;
  return { rootPc: root, rootName, cid, name: chordName(cid, root, keyFlat(rootName, minor), 'R', rootName), ranked: r, sid: s, suggested: r[0].s.id };
});
const curProg = memo((c: PChord, sid: string | undefined): Cur =>
  ({ rootPc: c.rootPc, rootName: c.rootName, cid: c.cid, name: c.name, ranked: c.ranked, sid: sid || c.ranked[0].s.id, suggested: c.ranked[0].s.id, ctx: c }));

export function current(s: State): Cur {
  if (s.tab === 'prog') { const p = prog(s), c = p.a.chords[Math.min(s.pr.cur, p.a.chords.length - 1)]; return curProg(c, s.pr.ov[ovKey(s, s.pr.cur)]); }
  return curExplore(s.ex.root, s.ex.cid, s.ex.sid, exKeyName(s), !!s.ex.keyMinor);
}

const neckMemo = memo((strings: number, frets: number, pos: number | null, width: number, fingLock: boolean, bassSel: any): Neck =>
  makeNeck(strings, frets, { pos, width, fingLock, bassSel }));
/** the neck: Fingerings in Scale mode lock positions to 6 frets */
export const neckOf = (s: State) => neckMemo(s.strings, s.frets, s.pos, s.width, s.label === 'fing' && !s.pinned && s.fingPat === 'caged', s.bassSel);

export interface View { cur: Cur; scale: Scale; spelled: string[]; spellMap: Record<number, string> }
const viewMemo = memo((cur: Cur): View => {
  const scale = scaleById(cur.sid)!, { spelled, spellMap } = spellMapFor(cur.rootName, cur.rootPc, cur.cid, scale);
  return { cur, scale, spelled, spellMap };
});
export const view = (s: State) => viewMemo(current(s));

/** what the neck shows: the current chord and scale, or a chord of the scale as itself */
const scMemo = memo((sv: NonNullable<State['scView']>, base: View): View => {
  const scale = (sv.sid && scaleById(sv.sid)) || ({ id: 'scv', name: 'mode', ints: sv.ints, char: [], fam: 'major', desc: '' } as any);
  return { cur: { ...base.cur, cid: sv.cid, rootPc: sv.rootPc, rootName: sv.rootName, name: chordName(sv.cid, sv.rootPc, false, 'R', sv.rootName) }, scale, spelled: base.spelled, spellMap: base.spellMap };
});
export const boardView = (s: State) => s.scView ? scMemo(s.scView, view(s)) : view(s);

/** the fingering pattern on the neck now (3NPS / horizontal), as the fretboard draws it */
export function currentPattern(s: State) {
  if (s.label !== 'fing' || s.pinned || s.fingPat === 'caged') return null;
  const { cur, scale, spellMap } = view(s), k = neckOf(s), cset = setOf(CHORDS[cur.cid].ints);
  let set = setOf(scale.ints);
  if (s.view === 'arp') set = cset;
  else if (s.view === 'pent') { const p = s.pent || pentShortcuts(cur.rootPc, cset, scale, spellMap)[0]; if (p) set = new Set(p.set); }
  return fingerPattern(k.open, k.frets, cur.rootPc, set, s.fingPat, k.pos);
}
export const tempoFactor = (s: State) => ({ slow: 1.4, medium: 1, fast: 0.7 })[s.speed];
