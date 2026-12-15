// The theory package must reproduce the HTML app exactly: fixtures were captured from scale-studio.html.
import { describe, it, expect } from 'vitest';
import fx from './fixtures/html.json';
import {
  CHORDS, SC, makeNeck, chordVoicing, chordShapes, rankExplorer, setOf, twoOctaveRun, wholeNeckRun, positionRun,
  fullPositionRun, PROG_SETS, analyseProg, scaleChords, spell, pentShortcuts, label, mod, type BassSel,
} from '../src';

const S6 = (v: any[] | null) => v ? v.map(n => n.i + ':' + n.f + ':' + n.finger).join(' ') : null;
const L = (v: any[]) => v.map(n => n.i + ':' + n.f).join(' ');
const parse = (k: string) => { const [ns, pos, ...rest] = k.split('|'); return { ns: +ns, pos: pos === '' || pos === 'null' ? null : +pos, rest }; };

describe('chord voicings match the HTML', () => {
  const bad: string[] = [];
  for (const [k, want] of Object.entries(fx.voicing)) {
    const { ns, pos, rest: [bs, cid, r] } = parse(k);
    const got = S6(chordVoicing(makeNeck(ns, 12, { pos, bassSel: bs as BassSel }), { cid, rootPc: +r }));
    if (got !== want) bad.push(`${k}: ${got} ≠ ${want}`);
  }
  it(`${Object.keys(fx.voicing).length} voicings`, () => expect(bad.slice(0, 10)).toEqual([]));
});

describe('chord shapes up the neck match the HTML', () => {
  const bad: string[] = [];
  for (const [k, want] of Object.entries(fx.shapes)) {
    const { ns, pos, rest: [bs, cid, r] } = parse(k);
    const got = chordShapes(makeNeck(ns, 12, { pos, bassSel: bs as BassSel }), { cid, rootPc: +r }).map(S6);
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(k);
  }
  it(`${Object.keys(fx.shapes).length} shape lists`, () => expect(bad.slice(0, 10)).toEqual([]));
});

describe('scale runs match the HTML', () => {
  const bad: string[] = [];
  for (const [k, want] of Object.entries(fx.runs) as [string, any][]) {
    const { ns, pos, rest: [cid, r] } = parse(k);
    const nk = makeNeck(ns, 12, { pos }), set = setOf(rankExplorer(cid)[0].s.ints), cur = { cid, rootPc: +r };
    const got = { two: L(twoOctaveRun(nk, cur, set)), whole: L(wholeNeckRun(nk, cur, set)), pos: L(positionRun(nk, cur, set)), full: L(fullPositionRun(nk, cur, set)) };
    for (const q of Object.keys(want)) if (got[q] !== want[q]) bad.push(`${k} ${q}`);
  }
  it(`${Object.keys(fx.runs).length} run sets`, () => expect(bad.slice(0, 10)).toEqual([]));
});

describe('analysis matches the HTML', () => {
  it('scale ranking for every chord', () => {
    for (const cid of Object.keys(CHORDS)) expect(rankExplorer(cid).map(r => r.s.id + ':' + r.av.join(','))).toEqual(fx.rank[cid]);
  });
  it('every progression', () => {
    for (const set of ['standard', 'custom'] as const) PROG_SETS[set].forEach((P, i) => {
      const a = analyseProg(P, P.key), w = fx.prog[set + i];
      expect(a.chords.map(c => c.name)).toEqual(w.names);
      expect(a.chords.map(c => c.ranked.slice(0, 3).map(r => r.s.id))).toEqual(w.ranked);
      expect([a.best.fam, a.best.p, a.best.hits]).toEqual(w.best);
    });
  });
  it('chords of a scale', () => {
    for (const [sid, want] of Object.entries(fx.scaleChords)) expect(scaleChords(0, SC[sid], spell('C', SC[sid].ints)).map(c => c.name + '/' + c.rn)).toEqual(want);
  });
  it('pentatonic shortcuts and labels', () => {
    for (const cid of Object.keys(fx.pent)) {
      const sc = rankExplorer(cid)[0].s, cset = setOf(CHORDS[cid].ints), sp = spell('A', sc.ints), sm: Record<number, string> = {};
      sc.ints.forEach((x, i) => sm[mod(9 + x)] = sp[i]);
      expect(pentShortcuts(9, cset, sc, sm).map(p => p.name + '|' + p.set.join(','))).toEqual(fx.pent[cid]);
      expect([...Array(12).keys()].map(x => label(x, cset, setOf(sc.ints)))).toEqual(fx.labels[cid]);
    }
  });
});

describe('fingering patterns', () => {
  const open6 = [64, 59, 55, 50, 45, 40];
  it('3NPS from the 6th string: G major, standard fingers', async () => {
    const { fingerPattern, threeNoteFingers } = await import('../src');
    const p = fingerPattern(open6, 24, 7, setOf([0, 2, 4, 5, 7, 9, 11]), '3nps-6', null)!;
    expect(p.notes.slice(0, 3).map(n => n.f)).toEqual([3, 5, 7]);              // G A B on the low E
    expect(p.notes.slice(0, 3).map(n => n.finger)).toEqual(['1', '2', '4']);    // whole + whole
    expect(p.notes.length).toBe(18);
    expect(threeNoteFingers(5, 7, 8)).toEqual([1, 3, 4]);                      // whole + half
    expect(threeNoteFingers(4, 5, 7)).toEqual([1, 2, 4]);                      // half + whole
  });
  it('horizontal: C major on the 5th string, root to octave', async () => {
    const { fingerPattern } = await import('../src');
    const p = fingerPattern(open6, 24, 0, setOf([0, 2, 4, 5, 7, 9, 11]), 'horizontal', null)!;
    expect(p.notes.map(n => n.f)).toEqual([3, 5, 7, 8, 10, 12, 14, 15]);
    expect(p.notes.map(n => n.finger).join('')).toEqual('13121312');
  });
});
