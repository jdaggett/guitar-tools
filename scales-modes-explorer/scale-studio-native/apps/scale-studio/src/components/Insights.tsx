// "Scales That Fit This Chord" and Insights: what the selected scale means over the chord.
import React from 'react';
import { ScaleGrid } from '@scale-studio/chords';
import { CHORDS, avoidNotes, ivColor, ivText, label, mod, parentInfo, pentShortcuts, scaleChords, setOf } from '@scale-studio/theory';
import { CollapseButton, PlayButton, TitleArrow } from '@scale-studio/ui';
import { useS } from '../state/store';
import { view as viewOf } from '../state/derive';
import * as C from '../state/controller';

export function GridSection() {
  const collapsed = useS(s => s.coll.gridPanel), { cur } = useS(viewOf), hot = useS(s => s.gridHot), n = cur.ranked.length;
  return (
    <div className={'panel' + (collapsed ? ' collapsed' : '')} id="gridPanel">
      <div className="infohead" style={{ marginBottom: 6 }}>
        <h3 className="sechead"><CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('gridPanel')} name="Scales That Fit This Chord" />Scales That Fit This Chord</h3>
        <span className="gridcount" id="gridCount">{n}{n === 1 ? ' scale' : ' scales'}</span>
      </div>
      <div style={{ color: 'var(--mute)', fontSize: 12, marginBottom: 6 }}>Each row is a scale; columns are notes measured from the chord root. Highlighted columns are the chord's own notes, which every row must contain. Click a row to put it on the fretboard and hear it. ★ = suggested.</div>
      <ScaleGrid cid={cur.cid} ranked={cur.ranked} selected={cur.sid} suggested={cur.suggested} hot={hot} onSelect={C.selectScaleRow} heightFraction={0.5} />
    </div>
  );
}

/** bring the Mode section into view, expanding it if needed */
function showModeSection() {
  C.expand('fbPanel');
  requestAnimationFrame(() => document.getElementById('fbPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

export function Insights() {
  const collapsed = useS(s => s.coll.info), { cur, scale, spelled, spellMap } = useS(viewOf);
  const chipHot = useS(s => s.chipHot), scSeq = useS(s => s.scSeq), scOn = useS(s => s.scOn), sview = useS(s => s.view), pent = useS(s => s.pent);
  const c = CHORDS[cur.cid], cset = setOf(c.ints), sset = setOf(scale.ints), av = avoidNotes(scale, cset), cid = cur.cid;
  const par = parentInfo(scale, spelled), shortcuts = pentShortcuts(cur.rootPc, cset, scale, spellMap), sc = scaleChords(cur.rootPc, scale, spelled);
  const L = (x: number) => label(x, cset, sset, cid), nameOf = (x: number) => spellMap[mod(cur.rootPc + x)];
  const shownPent = sview === 'pent' ? (pent || shortcuts[0]) : null;
  const chars = scale.char.filter(x => !cset.has(x)), miss = [...cset].filter(x => !sset.has(x)).sort((a, b) => a - b);
  const pcs = scale.ints.map(x => mod(cur.rootPc + x));
  return (
    <div className={'panel' + (collapsed ? ' collapsed' : '')} id="info">
      <div className="infohead"><h2><CollapseButton className="collbtn infocoll" collapsed={collapsed} onToggle={() => C.toggleColl('info')} name="Insights" />Insights<TitleArrow />{cur.rootName} {scale.name}</h2></div>
      <div className="sub">over <b style={{ color: 'var(--text)' }}>{cur.name}</b> · {c.n}</div>
      {par && (par.isParent
        ? <div className="callout">This <b>is</b> a parent scale. Its other modes are the same notes started from a different degree.</div>
        : <div className="callout">Shortcut: these are exactly the notes of <b>{par.name}</b>. Play the {par.name} shapes you already know, but treat <b>{cur.rootName}</b> as home.</div>)}
      <div className="kv">
        <div>Sound</div><div>{scale.desc}</div>
        <div>Character</div><div>{chars.length ? <>{chars.map((x, i) => <React.Fragment key={x}>{i ? ', ' : ''}<b style={{ color: ivColor(L(x)) }}>{L(x)}</b> ({nameOf(x)})</React.Fragment>)} – lean on this to make the mode audible</> : '–'}</div>
        <div>Land on</div><div>{[...cset].sort((a, b) => a - b).filter(x => x !== 0 && x !== 7).map(x => `${L(x)} (${nameOf(x)})`).join(', ') || 'Root'} – the guide tones that spell the chord</div>
        {miss.length > 0 && <><div>Missing</div><div>{miss.map((x, i) => <React.Fragment key={x}>{i ? ', ' : ''}<b>{L(x)}</b> ({nameOf(x)})</React.Fragment>)} – a chord tone this scale leaves out: shown hollow on the neck; let the chord supply it</div></>}
        <div>Avoid</div><div>{av.length ? av.map(x => `${L(x)} (${nameOf(x)})`).join(', ') + ' – a half step above a chord tone; use as a passing note' : 'None – every note is safe to hold'}</div>
      </div>
      {cur.ctx && <div style={{ color: 'var(--mute)', fontSize: 12 }}>{cur.sid === cur.suggested ? 'Chosen to match the notes of the surrounding chords.' : 'Your pick (★ is the context suggestion).'} Other options: {cur.ranked.slice(1, 3).map(r => `${cur.rootName} ${r.s.name}`).join(', ')}.</div>}
      <h3 style={{ marginTop: 14 }}>Pentatonic shortcuts</h3>
      {shortcuts.length ? <>
        <div style={{ color: 'var(--mute)', fontSize: 12, marginBottom: 6 }}>Five-note boxes that sit inside this scale (minor, minor 6, minor ♭6 or dominant pentatonic), avoiding the avoid notes where possible. Click one to see it on the neck and hear it.</div>
        <div className="chips">{shortcuts.map((p, i) => <span key={i} role="button" tabIndex={0} className={'chip' + (shownPent && shownPent.rel === p.rel ? ' on' : '')} data-pent={i} onClick={() => C.selectPent(i)}>
          {p.name}{p.alt && <span style={{ opacity: 0.7 }}> (= {p.alt})</span>}{p.avoid && <span style={{ opacity: 0.7 }}> · has an avoid note</span>}</span>)}</div>
      </> : <div style={{ color: 'var(--mute)' }}>No minor-pentatonic box fits inside this scale without an avoid note.</div>}
    </div>
  );
}
