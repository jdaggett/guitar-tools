// The fretboard toolbar's icons (also usable as app marks).
import React from 'react';

type P = { className?: string; style?: React.CSSProperties };
const fixed = (w: number, h: number): React.CSSProperties => ({ flex: 'none', width: w, height: h });

/** Scale mode: a fretboard with two dots (also the app's logo) */
export const ScaleModeIcon = ({ className, style }: P) => (
  <svg className={className} viewBox="0 0 30 22" width="32" height="23" style={style ?? { flex: 'none', width: 32, maxWidth: 'none' }} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M3 2v18" strokeWidth="3" /><path d="M3 3h25M3 6.2h25M3 9.4h25M3 12.6h25M3 15.8h25M3 19h25" strokeWidth="1.1" />
    <path d="M10.5 2v18M18 2v18M25.5 2v18" strokeWidth="1.6" />
    <circle cx="14.25" cy="11" r="1.9" fill="currentColor" stroke="none" /><circle cx="21.75" cy="11" r="1.9" fill="currentColor" stroke="none" />
  </svg>
);
/** the app mark: a fretboard with a white nut and frets (put it on a brown tile) */
export const FretboardLogo = ({ className }: P) => (
  <svg className={className} viewBox="0 0 30 22" fill="none" strokeLinecap="round" aria-hidden="true">
    <path d="M2.5 3.6h26M2.5 6.6h26M2.5 9.6h26M2.5 12.6h26M2.5 15.6h26M2.5 18.6h26" stroke="#e8d5b5" strokeWidth="0.9" />
    <path d="M3.5 2v18.2" stroke="#fff" strokeWidth="3.2" />
    <path d="M11.5 2v18.2M18.8 2v18.2M25.4 2v18.2" stroke="#fff" strokeWidth="1.7" />
  </svg>
);
/** Chord mode: a chord diagram */
export const ChordModeIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" style={fixed(30, 30)} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M5 3.5h14" strokeWidth="2.4" /><path d="M5 3.5v17M9.67 3.5v17M14.33 3.5v17M19 3.5v17" strokeWidth="1.2" /><path d="M5 9h14M5 14.5h14M5 20h14" strokeWidth="1.2" />
    <circle cx="9.67" cy="11.75" r="2.1" fill="currentColor" stroke="none" /><circle cx="14.33" cy="6.25" r="2.1" fill="currentColor" stroke="none" /><circle cx="19" cy="11.75" r="2.1" fill="currentColor" stroke="none" />
  </svg>
);
/** Overlay: two overlapping squares */
export const OverlayIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" style={fixed(28, 28)} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <rect x="3.5" y="3.5" width="11" height="11" rx="2" /><rect x="9.5" y="9.5" width="11" height="11" rx="2" fill="currentColor" fillOpacity=".25" />
  </svg>
);
export const UpArrowIcon = () => (
  <svg viewBox="0 0 12 24" width="13" height="26" style={{ flex: 'none' }} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 20V5" /><path d="M2 9l4-4 4 4" /></svg>
);
export const ArpeggioIcon = () => (
  <svg viewBox="0 0 30 26" width="30" height="26" style={{ flex: 'none' }} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 23l-2.6-2.4 2.6-2.4-2.6-2.4 2.6-2.4-2.6-2.4 2.6-2.4-2.6-2.4" strokeWidth="2" /><path d="M2.2 6.2L4.6 2.4 7 6.2" strokeWidth="2" />
    <circle cx="14" cy="20.5" r="2.6" fill="currentColor" stroke="none" /><circle cx="19.5" cy="13.5" r="2.6" fill="currentColor" stroke="none" /><circle cx="25" cy="6.5" r="2.6" fill="currentColor" stroke="none" />
    <path d="M16.6 20.5V12M22.1 13.5V5M27.6 6.5V2" strokeWidth="1.6" />
  </svg>
);
export const FullScaleIcon = () => (
  <svg viewBox="0 0 30 22" width="32" height="23" style={{ flex: 'none', width: 32, maxWidth: 'none' }} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M1.5 3h27M1.5 6.2h27M1.5 9.4h27M1.5 12.6h27M1.5 15.8h27M1.5 19h27" strokeWidth="1.1" /><path d="M3 2v18M9.25 2v18M15.5 2v18M21.75 2v18M28 2v18" strokeWidth="1.6" />
    <circle cx="12.375" cy="11" r="1.9" fill="currentColor" stroke="none" /><circle cx="24.875" cy="11" r="1.9" fill="currentColor" stroke="none" />
  </svg>
);
export const ChordTonesIcon = () => (
  <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M2 4.5h24M2 12h24M2 19.5h24" strokeWidth="1.1" opacity=".4" />
    <circle cx="6" cy="19.5" r="2.6" fill="currentColor" stroke="none" /><circle cx="14" cy="12" r="2.6" fill="currentColor" stroke="none" /><circle cx="22" cy="4.5" r="2.6" fill="currentColor" stroke="none" />
    <circle cx="6" cy="19.5" r="3.9" strokeWidth="1.3" /><circle cx="14" cy="12" r="3.9" strokeWidth="1.3" /><circle cx="22" cy="4.5" r="3.9" strokeWidth="1.3" />
  </svg>
);
export const PentatonicIcon = () => (
  <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round">
    <path d="M14 3.2l8.6 6.2-3.3 10.1H8.7L5.4 9.4z" strokeWidth="1.5" opacity=".55" />
    <circle cx="14" cy="3.2" r="2.7" fill="currentColor" stroke="none" /><circle cx="22.6" cy="9.4" r="2.7" fill="currentColor" stroke="none" /><circle cx="19.3" cy="19.5" r="2.7" fill="currentColor" stroke="none" />
    <circle cx="8.7" cy="19.5" r="2.7" fill="currentColor" stroke="none" /><circle cx="5.4" cy="9.4" r="2.7" fill="currentColor" stroke="none" />
    <text x="14" y="14.4" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor" fontFamily="Barlow,system-ui,sans-serif">5</text>
  </svg>
);
export const IntervalsIcon = () => (
  <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6.5" cy="18" r="3.6" fill="currentColor" stroke="none" /><circle cx="21.5" cy="7" r="3.6" fill="currentColor" stroke="none" />
    <path d="M8.2 13.6C9.6 8.4 13 6.4 16.6 6.6" strokeWidth="1.9" strokeDasharray="2.4 2.2" /><path d="M14.6 3.9l2.4 2.8-3 1.9" strokeWidth="1.9" />
    <path d="M6.5 22.6h15M21.5 12.2v10.4" strokeWidth="1.3" opacity=".5" />
  </svg>
);
export const NotesIcon = () => (
  <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M1.5 4h25M1.5 8h25M1.5 12h25M1.5 16h25M1.5 20h25" strokeWidth="1" opacity=".4" />
    <ellipse cx="8" cy="18" rx="3.1" ry="2.3" transform="rotate(-22 8 18)" fill="currentColor" stroke="none" /><path d="M10.8 17.2V5" strokeWidth="1.7" />
    <ellipse cx="18" cy="14" rx="3.1" ry="2.3" transform="rotate(-22 18 14)" fill="currentColor" stroke="none" /><path d="M20.8 13.2V1.5" strokeWidth="1.7" />
  </svg>
);
export const FingeringsIcon = () => (
  <svg viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.4 21.6c-2.6-1.3-4.3-3.6-5-6.3l-.6-2.4c-.3-1 .9-1.6 1.6-.8l2 2.3V5.6a1.3 1.3 0 0 1 2.6 0v6.2V3.6a1.3 1.3 0 0 1 2.6 0v8.2V4.4a1.3 1.3 0 0 1 2.6 0v7.4V6.4a1.3 1.3 0 0 1 2.6 0v8.4c0 3.8-2.3 6.9-5.8 6.9z" />
    <circle cx="23.2" cy="7" r="4.2" fill="currentColor" stroke="none" />
    <text x="23.2" y="10" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="var(--panel2)" stroke="none" fontFamily="Barlow,system-ui,sans-serif">1</text>
  </svg>
);
/** a coloured disc with the bass tone (R / 3 / 7 / 9) */
export const BassToneIcon = ({ tone, color }: { tone: string; color: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill={color} />
    <text x="12" y="16.3" textAnchor="middle" fontSize={tone === 'R' ? 12 : 12.5} fontWeight="800" fill="#fff" fontFamily="Barlow,system-ui,sans-serif">{tone}</text></svg>
);
export const IntervalPairIcon = () => (
  <svg viewBox="0 0 38 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="5.5" cy="8" r="4" /><circle cx="32.5" cy="8" r="4" fill="currentColor" /><path d="M14 8h10M21 5l3 3-3 3" />
  </svg>
);
/** ↑ / ↓ beside an interval: the second note is higher / lower */
export const IntervalArrow = ({ down }: { down?: boolean }) => (
  <svg className="ivarrow" viewBox="0 0 12 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    {down ? <><path d="M6 2.5v11" /><path d="M2 9.5l4 4 4-4" /></> : <><path d="M6 13.5v-11" /><path d="M2 6.5l4-4 4 4" /></>}
  </svg>
);
export const WidthIcon = () => (
  <svg viewBox="0 0 26 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h20M7.5 3.5L3 8l4.5 4.5M18.5 3.5L23 8l-4.5 4.5" /></svg>
);
/** a speedometer: the needle angle shows the speed */
export const SpeedIcon = ({ angle }: { angle: number }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M3.5 17a9 9 0 1 1 17 0" /><path d="M12 5.2v1.6M5.6 9.4l1.2.9M18.4 9.4l-1.2.9" strokeWidth="1.6" />
    <g transform={`rotate(${angle} 12 16)`}><path d="M12 16V8.5" strokeWidth="2.4" /></g><circle cx="12" cy="16" r="1.9" fill="currentColor" stroke="none" />
  </svg>
);
export const ZoomIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" stroke="#fff" /><path d="M15.5 15.5L21 21" stroke="#fff" /><path d="M10.5 7.5v6M7.5 10.5h6" stroke="var(--accent)" strokeWidth="2.4" /></svg>
);
export const LoopIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 2.5l3 3-3 3" /><path d="M4 11.5v-1a5 5 0 0 1 5-5h11" /><path d="M7 21.5l-3-3 3-3" /><path d="M20 12.5v1a5 5 0 0 1-5 5H4" />
  </svg>
);
export const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5v11" /><path d="M7 10l5 5 5-5" /><path d="M4.5 19.5h15" /></svg>
);
