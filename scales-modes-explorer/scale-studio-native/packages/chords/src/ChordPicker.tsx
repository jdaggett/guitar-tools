// Every chord type on one root, grouped by family (Major, Minor, Dominant, …), named in the key.
import React from 'react';
import { CHORDS, CHORD_FAMILIES, chordName } from '@scale-studio/theory';

export interface ChordPickerProps {
  rootPc: number;
  /** the root's name as spelled in the key */
  rootName: string;
  flat: boolean;
  selected: string | null;
  onSelect: (cid: string) => void;
  families?: typeof CHORD_FAMILIES;
}

export function ChordPicker({ rootPc, rootName, flat, selected, onSelect, families = CHORD_FAMILIES }: ChordPickerProps) {
  return (
    <div className="fams">
      {families.map(f => (
        <div className="fam" key={f.name}>
          <div className="lbl">{f.name}</div>
          <div className="chips">
            {f.ids.map(id => (
              <span key={id} className={'chip' + (id === selected ? ' on' : '')} data-cid={id} title={CHORDS[id].n} role="button" tabIndex={0}
                onClick={() => onSelect(id)} onKeyDown={e => { if (e.key === 'Enter') onSelect(id); }}>{chordName(id, rootPc, flat, 'R', rootName)}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
