// The Progressions tab: pick a progression, play it, see the scale for each chord and what changes between them.
import React from 'react';
import { MAJ, PROG_SETS, SCALE_DEFS, SC, mod, parentInfo, rootInKey, spell } from '@scale-studio/theory';
import { DownloadIcon, LoopIcon } from '@scale-studio/fretboard';
import { Chevron, CollapseButton, Menu, MenuItem, PlayButton } from '@scale-studio/ui';
import { useS, type State } from '../state/store';
import { prog } from '../state/derive';
import * as C from '../state/controller';
import { saveFile } from '../platform';

function scaleFor(s: State, i: number) {
  const p = prog(s), c = p.a.chords[i], sid = s.pr.ov[s.pr.set + s.pr.i + '|' + p.keyPc + '|' + i] || c.ranked[0].s.id;
  const sc = SC[sid], sp = spell(c.rootName, sc.ints), map: Record<number, string> = {};
  sc.ints.forEach((x, k) => map[mod(c.rootPc + x)] = sp[k]);
  return { s: sc, sp, map, set: new Set(Object.keys(map).map(Number)) };
}

export function ProgressionSection() {
  const s = useS(st => st), collapsed = s.coll['tab-prog'], pr = s.pr, list = PROG_SETS[pr.set], P = list[pr.i];
  const { a, keyName, keyPc } = prog(s), n = a.chords.length;
  const label = (p: typeof P, i: number) => `${i + 1}. ${p.title} (${p.key}${p.minor ? ' minor' : ''})`;
  const [sn, sm] = C.progKeyValue(s).split('|'), other = (sm === 'min') !== P.minor;
  // summary
  const B = a.best, pname = rootInKey(keyName, P.minor, mod(B.p - keyPc), '') + ' ' + B.fam;
  let modeNote = '';
  if (B.fam === 'major' && B.set.has(keyPc)) { const m = MAJ.indexOf(mod(keyPc - B.p)); if (m > 0) modeNote = ` (= ${keyName} ${SCALE_DEFS.major[m][0].replace(/ \(.*\)/, '')})`; }
  const miss = [...new Set(a.chords.filter(c => ![...c.abs].every(x => B.set.has(x))).map(c => c.name))];
  const sets = a.chords.map((_, i) => scaleFor(s, i));
  const changes = a.chords.filter((_, i) => [...sets[i].set].some(x => !sets[(i - 1 + n) % n].set.has(x))).length;
  return (
    <section id="tab-prog" className={'panel' + (collapsed ? ' collapsed' : '')}>
      <div className="exhead prhead">
        <h2 className="sechead"><CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('tab-prog')} name="Progression" />Progression</h2>
        <div className="row prctl">
          <label className="ctl">Progression <Menu as="span" btnId="prSelBtn" btnClass="btn prselbtn" popId="prPop" popClass="prpop"
            popStyle={{ gridTemplateRows: `repeat(${Math.ceil(list.length / 2)},auto)`, gridAutoFlow: 'column' }}
            button={<><span className="prseltxt">{label(P, pr.i)}</span><Chevron /></>}>
            {close => list.map((p, i) => <MenuItem key={i} on={i === pr.i} onSelect={() => { close(); C.setProg(i); }}>{label(p, i)}</MenuItem>)}
          </Menu></label>
          <label className="ctl">Type <select id="prSet" value={pr.set} onChange={e => C.setProgSet(e.target.value as any)}><option value="standard">Standard</option><option value="custom">Custom</option></select></label>
          <label className="ctl">Tempo <input type="number" id="prTempo" value={pr.tempo} min={40} max={240} style={{ width: 62 }} onChange={e => C.setTempo(+e.target.value || 120)} /> bpm</label>
          <div className="row prbtns">
            <PlayButton id="prPlay" playing={pr.playing} label="Play progression" title="Play the progression" onClick={C.prPlay} />
            <button type="button" className="btn chordbtn" id="prLoopBtn" aria-pressed={pr.loop} aria-label="Loop" title={pr.loop ? 'Loop on: the progression repeats' : 'Loop off: play the progression once'} onClick={C.toggleLoop}><LoopIcon /></button>
            <button type="button" className="btn chordbtn" id="prExport" aria-label="Download Guitar Pro file" title="Download this progression as a Guitar Pro file (.gp)" onClick={() => C.exportGP(saveFile)}><DownloadIcon /></button>
          </div>
          {pr.msg && <span className="posinfo" id="prMsg" role="status">{pr.msg}</span>}
        </div>
      </div>
      <div className="desc" id="prDesc">{P.desc}{other ? ` (A ${P.minor ? 'minor' : 'major'} progression, so in ${sn} ${sm === 'min' ? 'minor' : 'major'} it plays in the relative ${P.minor ? 'minor' : 'major'}, ${keyName}.)` : ''}</div>
      <div className="bars" id="prBars">
        {P.bars.map((_, b) => <div className="bar" key={b}>{a.chords.map((c, i) => {
          if (c.bar !== b) return null;
          const cur = sets[i], prev = sets[(i - 1 + n) % n], par = parentInfo(cur.s, cur.sp);
          const added = [...cur.set].filter(x => !prev.set.has(x)), removed = [...prev.set].filter(x => !cur.set.has(x));
          const df = !added.length && !removed.length ? <span className="df same">same notes as before</span>
            : <span className="df chg">{added.map(x => { const r = removed.find(r => Math.abs(mod(x - r)) === 1 || mod(x - r) === 11); return r !== undefined ? `${prev.map[r]}→${cur.map[x]}` : `+${cur.map[x]}`; }).join(' ')}</span>;
          return <div key={i} className={'card' + (i === pr.cur ? ' on' : '')} data-i={i} onClick={() => C.selectBar(i)}>
            <div className="cn">{c.name}<small>{c.roman}</small></div><div className="sn">{c.rootName} {cur.s.name}</div>
            <div className="pn">{par && !par.isParent ? '= ' + par.name : ' '}</div>{df}</div>;
        })}</div>)}
      </div>
      <div className="summary" id="prSummary"><b>One-scale view:</b> {pname}{modeNote} covers <b>{B.hits} of {n}</b> chords
        {miss.length ? <>; switch scales only for <b>{miss.join(', ')}</b>.</> : ' – you can play it over the whole progression.'}
        {' '}&nbsp;·&nbsp; Mode-by-mode, the notes actually change on <b>{changes}</b> of {n} chord changes; every other move is just a new "home" note in the same set.</div>
    </section>
  );
}
