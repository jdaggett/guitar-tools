// Buttons and small controls shared by every section.
import React from 'react';
import { CollapseIcon, PlayIcon, StopIcon, ResetIcon } from './icons';

/** the chevron before a section title: folds the section down to its title */
export function CollapseButton({ collapsed, onToggle, name, className = 'collbtn' }: { collapsed: boolean; onToggle: () => void; name: string; className?: string }) {
  return (
    <button type="button" className={className} aria-expanded={!collapsed} aria-label={(collapsed ? 'Expand' : 'Collapse') + ' the ' + name + ' section'} title="Collapse / expand"
      onClick={e => { e.stopPropagation(); onToggle(); }}><CollapseIcon /></button>
  );
}

/** a square blue Play button that turns into a red Stop */
export function PlayButton({ playing, onClick, id, label = 'Play', title, stopTitle = 'Stop' }: { playing: boolean; onClick: () => void; id?: string; label?: string; title?: string; stopTitle?: string }) {
  return (
    <button type="button" className={'btn playbtn iconplay' + (playing ? ' playing' : '')} id={id} onClick={onClick}
      aria-label={playing ? 'Stop' : label} title={playing ? stopTitle : title || label}>{playing ? <StopIcon /> : <PlayIcon />}</button>
  );
}

export const ResetButton = ({ onClick, title = 'Reset' }: { onClick: () => void; title?: string }) => (
  <button type="button" className="btn resetbtn" id="resetBtn" aria-label="Reset" title={title} onClick={onClick}><ResetIcon /></button>
);

/** an icon button: `on` lights it */
export function IconButton({ on, disabled, onClick, title, label, id, className = 'btn chordbtn', children, pressed }: {
  on?: boolean; disabled?: boolean; onClick: () => void; title?: string; label: string; id?: string; className?: string; children: React.ReactNode; pressed?: boolean;
}) {
  return (
    <button type="button" className={className + (on ? ' on' : '')} id={id} disabled={disabled} onClick={onClick} title={title ?? label} aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}>{children}</button>
  );
}

/** joined icon buttons */
export const IconSeg = ({ id, className = '', label, off, children }: { id?: string; className?: string; label: string; off?: boolean; children: React.ReactNode }) => (
  <div className={'iconseg ' + className + (off ? ' off' : '')} id={id} role="group" aria-label={label}>{children}</div>
);

/** the light / dark switch */
export function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  return (
    <button type="button" id="theme" className="tt" role="switch" aria-checked={dark} aria-label={dark ? 'Dark mode (on)' : 'Dark mode (off)'} onClick={onToggle}>
      <span className="ico sun" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><g strokeWidth="2" strokeLinecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></g></svg></span>
      <span className="ico moon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg></span>
      <span className="knob" aria-hidden="true" />
    </button>
  );
}
