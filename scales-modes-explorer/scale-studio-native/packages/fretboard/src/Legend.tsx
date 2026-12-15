// What the colours, sizes and rings on the fretboard mean.
import React from 'react';

const COLOURS: [string, string][] = [
  ['--c-root', 'Root'], ['--c-third', '3rd'], ['--c-fifth', '5th'], ['--c-sixth', '6th'], ['--c-seventh', '7th'],
  ['--c-ninth', '9th (2 in sus2)'], ['--c-eleventh', '11th (4 in sus4)'], ['--c-thirteenth', '13th'], ['--c-alt', 'Altered (♭9 ♯9 ♯11 ♭5 ♭13 ♯5)'],
];

export function Legend() {
  return (
    <>
      <div className="legend">{COLOURS.map(([v, t]) => <span key={v}><i className="dot" style={{ background: `var(${v})` }} />{t}</span>)}</div>
      <div className="legend">
        <span><svg width="22" height="22"><circle cx="11" cy="11" r="8" fill="#8b949e" style={{ stroke: 'var(--ring)' }} strokeWidth="2.5" /></svg>Large ringed = chord tone (land here)</span>
        <span><svg width="22" height="22"><circle cx="11" cy="11" r="7" fill="#8b949e" /></svg>Small = scale tone / colour</span>
        <span><svg width="22" height="22"><circle cx="11" cy="11" r="6.5" fill="#8b949e" /><circle cx="11" cy="11" r="10" fill="none" style={{ stroke: 'var(--ring)' }} strokeWidth="1.6" strokeDasharray="2 2" /></svg>Dotted halo = character note (what makes the mode sound like itself)</span>
        <span><svg width="22" height="22"><circle cx="11" cy="11" r="7" style={{ fill: 'var(--bg)' }} stroke="#8b949e" strokeWidth="2" strokeDasharray="3 2" /></svg>Hollow dashed = avoid note (pass through it)</span>
        <span><svg width="26" height="26"><circle cx="13" cy="13" r="7" fill="#8b949e" /><circle cx="13" cy="13" r="11" fill="none" stroke="#e5534b" strokeWidth="3" /></svg>Red ring = root of the pentatonic (Pentatonic view)</span>
        <span>Click a fret number under the neck to focus a 5-fret position; click it again for the whole neck.</span>
        <span style={{ display: 'block' }}><b style={{ color: 'var(--text)' }}>Fingerings menu:</b> <b>CAGED position</b>: one finger per fret in the position box (notes a fret outside it are stretches with 1 or 4). <b>3NPS</b>: three notes on every string from the root on the 7th, 6th or 5th string; fingers 1-2-4 (half + whole, or two whole steps) or 1-3-4 (whole + half). <b>Horizontal</b>: the scale along one string, root to octave; each pair of notes starts on the index, the next note takes 2 (half step) or 3 (whole step). 1 index · 2 middle · 3 ring · 4 pinky · 0 open string.</span>
      </div>
    </>
  );
}
