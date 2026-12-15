// The circle of fifths: major keys on the outer ring, their relative minors inside.
// The home key is solid blue, its relative key half-blue, the neighbouring keys light blue.
import React from 'react';
import { keySignature, sigText, wheelSlots, type KeyRef } from '@scale-studio/theory';

export interface CircleOfFifthsProps {
  home: KeyRef;
  onSelect: (key: KeyRef) => void;
  className?: string;
}

const P = (r: number, a: number) => [+(r * Math.sin(a)).toFixed(2), +(-r * Math.cos(a)).toFixed(2)];
const arc = (r1: number, r2: number, a0: number, a1: number) => {
  const [x0, y0] = P(r2, a0), [x1, y1] = P(r2, a1), [x2, y2] = P(r1, a1), [x3, y3] = P(r1, a0);
  return `M${x0} ${y0}A${r2} ${r2} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r1} ${r1} 0 0 0 ${x3} ${y3}Z`;
};

export function CircleOfFifths({ home, onSelect, className = '' }: CircleOfFifthsProps) {
  const slots = wheelSlots(home), sig = keySignature(home.name, home.minor);
  const slot = (k: KeyRef, cls: string, d: string, x: number, y: number, label: string, tcls: string) => (
    <g key={k.name + k.minor} className={'sl ' + cls} tabIndex={0} role="button" aria-label={`${k.name} ${k.minor ? 'minor' : 'major'}`}
      onClick={() => onSelect(k)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSelect(k); } }}>
      <path d={d} /><text className={tcls} x={x} y={y}>{label}</text>
    </g>
  );
  return (
    <svg className={'cof-svg ' + className} viewBox="-170 -170 340 340" role="group" aria-label="Circle of fifths: choose a key">
      {slots.map(s => {
        const a0 = (s.i - 0.5) * Math.PI / 6, a1 = (s.i + 0.5) * Math.PI / 6, am = s.i * Math.PI / 6;
        const [mx, my] = P(132, am), [nx, ny] = P(86, am);
        return (
          <React.Fragment key={s.i}>
            {slot({ name: s.major, minor: false }, s.majCls, arc(108, 160, a0, a1), mx, my, s.major, 'mj')}
            {slot({ name: s.minor, minor: true }, s.minCls, arc(62, 108, a0, a1), nx, ny, s.minor + 'm', 'mn')}
          </React.Fragment>
        );
      })}
      <text className="ctr1" x="0" y="-9">{home.name}{home.minor ? 'm' : ''}</text>
      <text className="ctr2" x="0" y="15">{sigText(sig).replace('No sharps or flats', 'no ♯ or ♭')}</text>
    </svg>
  );
}
