// "Scales That Fit This Chord": a row per scale, a column per interval from the chord root, grouped by family.
// Chord tones are ringed, avoid notes hollow, character notes dotted; ✕ marks a chord tone the scale leaves out.
import React from 'react';
import { CHORDS, FAM, HEAD, groupRanked, ivColor, ivText, label, setOf, type Ranked } from '@scale-studio/theory';

export interface ScaleGridProps {
  cid: string;
  ranked: Ranked[];
  selected: string;
  suggested: string;
  /** the interval lit while the scale plays */
  hot?: number | null;
  onSelect: (sid: string) => void;
  /** show only this fraction of the table's height (e.g. 0.5); the rest scrolls vertically */
  heightFraction?: number;
}

export function ScaleGrid({ cid, ranked, selected, suggested, hot, onSelect, heightFraction = 1 }: ScaleGridProps) {
  const bodyRef = React.useRef<HTMLDivElement>(null), [maxH, setMaxH] = React.useState<number | null>(null);
  // a shorter window onto the table: measure the whole table, show a fraction of it
  React.useLayoutEffect(() => {
    if (heightFraction >= 1) { setMaxH(null); return; }
    const measure = () => { const t = bodyRef.current?.querySelector('table'); if (t && t.offsetHeight) setMaxH(Math.round(t.offsetHeight * heightFraction)); };
    measure(); addEventListener('resize', measure);
    const ro = typeof ResizeObserver !== 'undefined' && bodyRef.current ? new ResizeObserver(measure) : null; if (ro) ro.observe(bodyRef.current!);
    return () => { removeEventListener('resize', measure); ro?.disconnect(); };
  }, [heightFraction, ranked]);
  // keep the selected scale in view inside the scroll area (without scrolling the page)
  React.useLayoutEffect(() => {
    const b = bodyRef.current, r = b?.querySelector<HTMLElement>('tr.sc.on'); if (!b || !r || maxH === null) return;
    if (r.offsetTop < b.scrollTop || r.offsetTop + r.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = Math.max(0, r.offsetTop - b.clientHeight / 3);
  }, [selected, maxH]);
  const cset = setOf(CHORDS[cid].ints);
  const cols = <colgroup><col style={{ width: '30%' }} />{HEAD.map((_, i) => <col key={i} />)}</colgroup>;
  const headRef = React.useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="sgrid-head" ref={headRef}>
        <table className="grid">{cols}<tbody><tr><th />
          {HEAD.map((t, x) => {
            let [a, b] = t.split(' ');
            if (b && cset.has(x) && label(x, cset, cset, cid) === b) [a, b] = [b, a];
            return <th key={x}><span className={'ivbtn' + (cset.has(x) ? ' on' : '')}>{a}{b && <small>{b}</small>}</span></th>;
          })}
        </tr></tbody></table>
      </div>
      <div className="sgrid-body" ref={bodyRef} style={maxH !== null ? { maxHeight: maxH, overflowY: 'auto' } : undefined} onScroll={e => { if (headRef.current) headRef.current.scrollLeft = (e.target as HTMLElement).scrollLeft; }}>
        <table className="grid">{cols}<tbody>
          {groupRanked(ranked).map(({ fam, rows }) => (
            <React.Fragment key={fam}>
              <tr className="fam"><td colSpan={13}>{FAM[fam].label}</td></tr>
              {rows.map(r => {
                const s = r.s, ss = setOf(s.ints), a = r.av, on = s.id === selected;
                return (
                  <tr key={s.id} className={'sc' + (on ? ' on' : '')} data-sid={s.id} onClick={() => onSelect(s.id)}>
                    <td className="name">{s.id === suggested && <><span className="star">★</span> </>}{s.name}
                      {r.miss && r.miss.length > 0 && <small>missing {r.miss.map(x => label(x, cset, ss, cid)).join(' ')}</small>}
                      {a.length > 0 && <small>avoid {a.map(x => label(x, cset, ss, cid)).join(' ')}</small>}</td>
                    {Array.from({ length: 12 }, (_, x) => {
                      if (!ss.has(x)) return <td key={x}>{cset.has(x) && <span className="cell" title="Chord tone not in this scale" style={{ background: 'transparent', color: 'var(--mute)', boxShadow: '0 0 0 2px var(--line) inset' }}>✕</span>}</td>;
                      const l = label(x, cset, ss, cid), c = ivColor(l), isA = a.includes(x), isC = cset.has(x), ch = s.char.includes(x) && !isC;
                      const st: React.CSSProperties = isA ? { background: 'transparent', color: c, boxShadow: `0 0 0 2px ${c} inset` }
                        : { background: c, color: ivText(l), ...(isC ? { boxShadow: '0 0 0 2px var(--ring) inset' } : {}) };
                      if (ch) Object.assign(st, { outline: '2px dotted var(--ring)', outlineOffset: 1 });
                      return <td key={x}><span className={'cell' + (on && hot === x ? ' hot' : '')} data-x={x} style={st}>{l}</span></td>;
                    })}
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody></table>
      </div>
    </>
  );
}
