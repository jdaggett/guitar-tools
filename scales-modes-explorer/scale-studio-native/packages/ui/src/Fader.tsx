// A small vertical fader (Logic Pro style): a dark slot, a tick scale and a flat cap; the top is the maximum.
// Drag the cap or click the slot, use the mouse wheel, or the arrow / Page / Home / End keys.
import React, { useRef } from 'react';

export interface FaderProps {
  value: number; min?: number; max?: number;
  /** key / wheel steps */
  step?: number; bigStep?: number; wheelStep?: number;
  onChange: (v: number) => void;
  /** pointer released or a key let go (e.g. to preview a volume) */
  onRelease?: () => void;
  label: string;
  format?: (v: number) => string;
  height?: number;
  id?: string;
}

export function Fader({ value, min = 0, max = 100, step = 1, bigStep = 10, wheelStep = 2, onChange, onRelease, label, format = v => v + '%', height = 129, id }: FaderProps) {
  const ref = useRef<HTMLDivElement>(null), pad = 6, frac = (value - min) / (max - min);
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)));
  const at = (e: { clientY: number }) => { const r = ref.current!.getBoundingClientRect(); return min + (1 - (e.clientY - r.top - pad) / (r.height - 2 * pad)) * (max - min); };
  const down = (e: React.PointerEvent) => {
    const f = ref.current!; f.setPointerCapture(e.pointerId); onChange(clamp(at(e)));
    const mv = (ev: PointerEvent) => onChange(clamp(at(ev)));
    const up = () => { f.removeEventListener('pointermove', mv); f.removeEventListener('pointerup', up); f.removeEventListener('pointercancel', up); onRelease?.(); };
    f.addEventListener('pointermove', mv); f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
  };
  const key = (e: React.KeyboardEvent) => {
    const d = ({ ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: bigStep, PageDown: -bigStep } as Record<string, number>)[e.key];
    if (d !== undefined) { e.preventDefault(); onChange(clamp(value + d)); }
    else if (e.key === 'Home') { e.preventDefault(); onChange(max); } else if (e.key === 'End') { e.preventDefault(); onChange(min); }
  };
  const wheel = (e: React.WheelEvent) => onChange(clamp(value + (e.deltaY < 0 ? wheelStep : -wheelStep)));
  return (
    <div className="fader" id={id} ref={ref} role="slider" tabIndex={0} aria-label={label} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max}
      aria-valuenow={value} aria-valuetext={format(value)} style={{ height }} onPointerDown={down} onKeyDown={key}
      onKeyUp={e => { if (/Arrow|Page|Home|End/.test(e.key)) onRelease?.(); }} onWheel={wheel}>
      <div className="fscale">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
      <div className="fslot"><div className="ffill" style={{ height: frac * 100 + '%' }} /></div>
      <div className="fcap" style={{ top: pad + (1 - frac) * (height - 2 * pad) }} />
    </div>
  );
}
