// The Explorer tab's two sections: the Circle of Fifths (sets the key) and the chord picker.
import React, { useMemo } from 'react';
import { CircleOfFifths, CircleOfFifthsPanel, KeyPanel } from '@scale-studio/circle-of-fifths';
import { ChordPicker } from '@scale-studio/chords';
import { CollapseButton, TitleArrow } from '@scale-studio/ui';
import { keyFlat, pcOf } from '@scale-studio/theory';
import { useS } from '../state/store';
import { current, exKeyName } from '../state/derive';
import * as C from '../state/controller';

export function CofSection() {
  const collapsed = useS(s => s.coll.cofPanel), home = useHome(), ex = useS(s => s.ex), tab = useS(s => s.tab);
  return (
    <section id="cofPanel" className={'panel' + (collapsed ? ' collapsed' : '')}>
      <h2 className="sechead cofhead"><CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('cofPanel')} name="Circle of Fifths" />Circle of Fifths</h2>
      <CircleOfFifthsPanel
        wheel={<CircleOfFifths home={home} onSelect={k => C.setKey(k.name, k.minor)} />}
        side={<KeyPanel home={home} onSelectKey={k => C.setKey(k.name, k.minor)} onChord={c => C.cofChord(c, home)}
          isChordOn={c => tab !== 'prog' && ex.root === c.rootPc && ex.cid === c.cid} />} />
    </section>
  );
}

export function ChordsSection() {
  const collapsed = useS(s => s.coll['tab-explore']), ex = useS(s => s.ex), K = useS(exKeyName), cur = useS(current);
  return (
    <section id="tab-explore" className={'panel' + (collapsed ? ' collapsed' : '')}>
      <div className="exhead">
        <h2 className="sechead"><CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('tab-explore')} name="Chords" />Chords<span id="chTitle"><TitleArrow />{cur.name}</span></h2>
        <div className="exbar"><div className="exsel" /></div>
      </div>
      <div id="exChords"><ChordPicker rootPc={ex.root} rootName={K} flat={keyFlat(K, !!ex.keyMinor)} selected={ex.cid} onSelect={C.selectChordType} /></div>
    </section>
  );
}
void pcOf;

/** the circle's home key (a stable object) */
export function useHome() {
  const k = useS(s => { const h = C.cofHome(s); return h.name + '|' + (h.minor ? 'min' : 'maj'); });
  return useMemo(() => { const [name, m] = k.split('|'); return { name, minor: m === 'min' }; }, [k]);
}
