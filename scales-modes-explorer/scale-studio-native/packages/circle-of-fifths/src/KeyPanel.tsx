// The key beside the circle: its name and signature, the related keys, and the seven chords in the key.
import React from 'react';
import { diatonicChords, keySignature, relatedKeys, sigText, type DiatonicChord, type KeyRef } from '@scale-studio/theory';

export interface KeyPanelProps {
  home: KeyRef;
  onSelectKey: (key: KeyRef) => void;
  /** a chord in the key was clicked */
  onChord: (c: DiatonicChord) => void;
  /** which chord button is lit */
  isChordOn?: (c: DiatonicChord) => boolean;
  /** the chord sounding now (gets a ring) */
  hotChord?: number | null;
}

export function KeyPanel({ home, onSelectKey, onChord, isChordOn, hotChord }: KeyPanelProps) {
  const sig = keySignature(home.name, home.minor);
  return (
    <div className="cof-side">
      <div className="coflab">Key</div>
      <div className="cofkey">{home.name}{home.minor ? ' Minor' : ' Major'}</div>
      <div className="cofsig">{sigText(sig)}</div>
      <div className="coflab">Related keys</div>
      <div className="cofrel">
        {relatedKeys(home.name, home.minor).map(r => (
          <button type="button" key={r.label} onClick={() => onSelectKey(r.key)}>{r.key.name}{r.key.minor ? 'm' : ''}<small>{r.label}</small></button>
        ))}
      </div>
      <div className="coflab">Chords in the key</div>
      <div className="cofdia">
        {diatonicChords(home.name, home.minor).map((c, k) => (
          <button type="button" key={k} className={(isChordOn?.(c) ? 'on' : '') + (hotChord === k ? ' hot' : '')} onClick={() => onChord(c)}>{c.name}<small>{c.roman}</small></button>
        ))}
      </div>
    </div>
  );
}

/** the wheel and the key panel side by side */
export function CircleOfFifthsPanel({ wheel, side }: { wheel: React.ReactNode; side: React.ReactNode }) {
  return <div className="cof-wrap"><div className="cof-fig">{wheel}</div>{side}</div>;
}
