// A button that opens a pop-up menu. Only one menu is open at a time; a click elsewhere or Escape closes it.
import React, { useEffect, useId, useRef, useState } from 'react';

const OPEN_EVENT = 'ss-menu-open';

export interface MenuProps {
  /** the button's contents */
  button: React.ReactNode;
  btnId?: string;
  btnClass?: string;
  popId?: string;
  popClass?: string;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** called when the menu opens */
  onOpen?: () => void;
  /** the menu's contents; call close() after a choice */
  children: (close: () => void) => React.ReactNode;
  popStyle?: React.CSSProperties;
  as?: 'div' | 'span';
}

export function Menu({ button, btnId, btnClass = 'btn', popId, popClass = '', title, ariaLabel, disabled, onOpen, children, popStyle, as = 'div' }: MenuProps) {
  const [open, setOpen] = useState(false), me = useId(), ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const other = (e: Event) => { if ((e as CustomEvent).detail !== me) setOpen(false); };
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener(OPEN_EVENT, other); document.addEventListener('click', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener(OPEN_EVENT, other); document.removeEventListener('click', away); document.removeEventListener('keydown', esc); };
  }, [me]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!open) { document.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: me })); onOpen?.(); }
    setOpen(!open);
  };
  const Tag = as as any;
  return (
    <Tag className="menu" ref={ref}>
      <button type="button" className={btnClass} id={btnId} title={title} aria-label={ariaLabel} aria-haspopup="true" aria-expanded={open} disabled={disabled} onClick={toggle}>{button}</button>
      {open && <div className={'pop ' + popClass} id={popId} style={popStyle} onClick={e => e.stopPropagation()}>{children(() => setOpen(false))}</div>}
    </Tag>
  );
}

export function MenuItem({ on, off, title, onSelect, children }: { on?: boolean; off?: boolean; title?: string; onSelect: () => void; children: React.ReactNode }) {
  return (
    <div className={'mi' + (on ? ' on' : '') + (off ? ' off' : '')} role="menuitemradio" aria-checked={!!on} title={title}
      onClick={e => { e.stopPropagation(); if (!off) onSelect(); }}>
      <span className="ck">{on ? '✓' : ''}</span>{children}
    </div>
  );
}

export const MenuLabel = ({ children, first = true }: { children: React.ReactNode; first?: boolean }) => (
  <div className="posinfo" style={first ? { padding: '4px 10px 6px' } : { padding: '10px 10px 6px', borderTop: '1px solid var(--line)', marginTop: 4 }}>{children}</div>
);
