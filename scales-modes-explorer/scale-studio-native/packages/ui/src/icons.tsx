// Small shared icons.
import React from 'react';

export const Chevron = () => (
  <svg className="chev" viewBox="0 0 10 6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5L5 4.5l3.5-3" /></svg>
);
export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="#fff" /></svg>
);
export const StopIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="#fff" /></svg>
);
export const ResetIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4 3.5v4.2h4.2" /></svg>
);
/** the → between a section title and what it shows */
export const TitleArrow = () => (
  <svg className="fbarrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const CollapseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const SpeakerIcon = ({ muted }: { muted?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 0 1 0 6" /><path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
    {muted && <path d="M3 3l18 18" strokeWidth="2.4" />}
  </svg>
);
