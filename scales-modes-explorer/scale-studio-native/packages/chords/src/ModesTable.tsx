// Every scale and mode from a chosen root: the same table as the scale grid, without a chord.
import React from 'react';
import { AM_FAM, AM_IV, AM_ROOTS, ivColor, ivText, spell, type ModeRow } from '@scale-studio/theory';

export interface ModesTableProps {
  modes: ModeRow[];
  root: string;
  onRoot: (r: string) => void;
  selected: string | null;
  hot?: number | null;
  onSelect: (s: ModeRow) => void;
}

export function ModesTable({ modes, root, onRoot, selected, hot, onSelect }: ModesTableProps) {
  const cols = <colgroup><col style={{ width: '32%' }} />{AM_IV.map((_, i) => <col key={i} />)}</colgroup>;
  const headRef = React.useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="sgrid-head amhead" ref={headRef}>
        <table className="grid amhead">{cols}<tbody><tr>
          <th className="amroot"><label className="ctl">Root <select value={root} onChange={e => onRoot(e.target.value)}>{AM_ROOTS.map(n => <option key={n}>{n}</option>)}</select></label></th>
          {AM_IV.map(t => <th key={t}><span className="ivhead">{t}</span></th>)}
        </tr></tbody></table>
      </div>
      <div className="sgrid-body ambody" onScroll={e => { if (headRef.current) headRef.current.scrollLeft = (e.target as HTMLElement).scrollLeft; }}>
        <table className="grid">{cols}<tbody>
          {Object.keys(AM_FAM).map(f => {
            const rows = modes.filter(s => s.fam === f); if (!rows.length) return null;
            return (
              <React.Fragment key={f}>
                <tr className="fam"><td colSpan={13}>{AM_FAM[f]}</td></tr>
                {rows.map(s => {
                  const ss = new Set(s.ints), on = s.id === selected;
                  return (
                    <tr key={s.id} className={'sc' + (on ? ' on' : '')} data-id={s.id} title={s.desc || ''} onClick={() => onSelect(s)}>
                      <td className="name">{s.name}<small>{spell(root, s.ints).join(' ')}</small></td>
                      {Array.from({ length: 12 }, (_, x) => {
                        if (!ss.has(x)) return <td key={x} />;
                        const l = AM_IV[x];
                        return <td key={x}><span className={'cell' + (on && hot === x ? ' hot' : '')} data-x={x}
                          style={{ background: ivColor(l), color: ivText(l), ...(x === 0 ? { boxShadow: '0 0 0 2px var(--ring) inset' } : {}) }}>{l}</span></td>;
                      })}
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}
        </tbody></table>
      </div>
    </>
  );
}
