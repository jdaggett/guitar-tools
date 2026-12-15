// The fretboard SVG. Zoom (100–300%) widens the board inside a sideways-scrolling frame;
// trackpad pinch (ctrl+wheel, Safari gesture events) zooms around the pointer.
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { X0, XN, type FretboardModel } from './model';

export interface FretboardProps {
  model: FretboardModel;
  /** percent, 100–300 */
  zoom?: number;
  /** pinch: the new zoom and the pointer's x (client) to keep still */
  onZoom?: (z: number, anchorX?: number) => void;
  onNoteClick?: (i: number, f: number) => void;
  onFretClick?: (f: number) => void;
  /** the board's minimum width at 100% (it scrolls sideways below that) */
  minWidth?: number;
}

export function Fretboard({ model: m, zoom = 100, onZoom, onNoteClick, onFretClick, minWidth }: FretboardProps) {
  const wrap = useRef<HTMLDivElement>(null), anchor = useRef<{ x: number | null; c: number } | null>(null), zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const base = minWidth ?? (typeof window !== 'undefined' && window.innerWidth <= 700 ? 560 : 640);

  // keep the point under the pointer (or the centre) still while zooming
  const remember = (ax?: number) => {
    const w = wrap.current; if (!w || !w.scrollWidth) return;
    const ox = ax == null ? w.clientWidth / 2 : ax - w.getBoundingClientRect().left;
    anchor.current = { x: ox, c: (w.scrollLeft + ox) / w.scrollWidth };
  };
  useLayoutEffect(() => {
    const w = wrap.current, a = anchor.current; if (!w || !a) return;
    w.scrollLeft = a.c * w.scrollWidth - a.x!; anchor.current = null;
  }, [zoom]);
  useEffect(() => {
    const w = wrap.current; if (!w || !onZoom) return;
    let g0: number | null = null;
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); remember(e.clientX); onZoom(clampZ(zoomRef.current * Math.exp(-e.deltaY * 0.01)), e.clientX); };
    const gs = (e: any) => { e.preventDefault(); g0 = zoomRef.current; };
    const gc = (e: any) => { e.preventDefault(); if (g0 !== null) { remember(e.clientX); onZoom(clampZ(g0 * e.scale), e.clientX); } };
    const ge = (e: any) => { e.preventDefault(); g0 = null; };
    w.addEventListener('wheel', wheel, { passive: false }); w.addEventListener('gesturestart', gs); w.addEventListener('gesturechange', gc); w.addEventListener('gestureend', ge);
    return () => { w.removeEventListener('wheel', wheel); w.removeEventListener('gesturestart', gs); w.removeEventListener('gesturechange', gc); w.removeEventListener('gestureend', ge); };
  }, [onZoom]);
  const prevZoom = useRef(zoom);
  if (prevZoom.current !== zoom && !anchor.current) remember();
  prevZoom.current = zoom;

  return (
    <div className="fbwrap" ref={wrap}>
      <svg className="fretboard" viewBox={m.viewBox} style={{ width: zoom + '%', minWidth: Math.round(base * zoom / 100) }}>
        <rect x={X0} y={m.top} width={XN - X0} height={m.bot - m.top} fill="#3b2a1f" rx="3" />
        {m.outline && <rect x={m.outline.x} y={m.outline.y} width={m.outline.w} height={m.outline.h} fill="rgba(83,155,245,.18)" stroke="#539bf5" strokeWidth="2" rx="6" />}
        {m.markers.map((k, j) => <circle key={j} cx={k.cx} cy={k.cy} r="8.25" fill="#dcd8d2" />)}
        {m.frets.map((f, j) => <line key={j} x1={f.x} x2={f.x} y1={m.top} y2={m.bot} stroke={f.nut ? '#e8e6e1' : '#b9b2a6'} strokeWidth={f.nut ? 6 : 2} />)}
        {m.strings.map((s, j) => <line key={j} x1={X0} x2={XN} y1={s.y} y2={s.y} stroke="#cfc8bb" strokeWidth={s.w} />)}
        {m.stringLabels.map((s, j) => <text key={j} className="fbsn" x={s.x} y={s.y} fontSize="18.4" textAnchor="middle">{s.t}</text>)}
        {m.barres.map((b, j) => <rect key={j} className="barre" x={b.x} y={b.y} width={b.w} height={b.h} rx="19" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.75)" strokeWidth="2" strokeDasharray="5 3" />)}
        {m.notes.map(n => (
          <g key={n.i + ',' + n.f} className="nt" data-i={n.i} data-f={n.f} opacity={n.op} onClick={() => onNoteClick?.(n.i, n.f)}>
            {n.now && <circle cx={n.cx} cy={n.cy} r={n.r + 6} fill="rgba(227,179,65,.3)" stroke="#e3b341" strokeWidth="3" />}
            {n.hot && <circle cx={n.cx} cy={n.cy} r={n.r + 2.5} fill="rgba(255,255,255,.25)" stroke="#fff" strokeWidth="2.5" />}
            <circle cx={n.cx} cy={n.cy} r={n.r} fill={n.fill} stroke={n.stroke} strokeWidth={n.strokeWidth} strokeDasharray={n.dash} />
            {n.pentRoot && <circle cx={n.cx} cy={n.cy} r={n.r + 5} fill="none" stroke="#e5534b" strokeWidth="3" />}
            {n.char && <circle cx={n.cx} cy={n.cy} r={n.r + 4} fill="none" stroke="#e8e6e1" strokeWidth="1.8" strokeDasharray="2 2" />}
            {n.text && <text x={n.cx} y={n.cy + 4.5} fill={n.textColor} fontSize={n.fontSize} fontWeight="800" textAnchor="middle">{n.text}</text>}
          </g>
        ))}
        {m.fretButtons.map(b => (
          <g key={b.f} className="fretbtn" data-f={b.f} style={{ cursor: 'pointer' }} onClick={() => onFretClick?.(b.f)}>
            <title>{b.title}</title>
            <rect x={b.cx - b.w / 2} y={b.y} width={b.w} height="26" rx="6" className={b.on || b.inWin ? '' : 'fbr'} fill={b.on ? '#539bf5' : 'rgba(83,155,245,.22)'} stroke="#539bf5" />
            <text x={b.cx} y={b.y + 17.5} textAnchor="middle" className={b.on ? '' : 'fbn'} fill="#111" fontSize="12" fontWeight={b.on ? 800 : 600}>{b.f === 0 ? 'Open' : b.f}</text>
          </g>
        ))}
        {m.ivRings.map((r, j) => <circle key={j} cx={r.cx} cy={r.cy} r="22" fill="none" stroke={r.color} strokeWidth="3" strokeDasharray="6 3" pointerEvents="none" />)}
      </svg>
    </div>
  );
}

const clampZ = (z: number) => Math.max(100, Math.min(300, Math.round(z)));
