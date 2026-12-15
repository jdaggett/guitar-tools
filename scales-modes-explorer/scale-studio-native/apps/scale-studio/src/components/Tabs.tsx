// The Modes and Theory tabs.
import React from 'react';
import { ModesTable } from '@scale-studio/chords';
import { CHORDS } from '@scale-studio/theory';
import { useS } from '../state/store';
import { ranked } from '../state/derive';
import * as C from '../state/controller';

export function ModesTab() {
  const am = useS(s => s.am);
  return (
    <section id="tab-modes" className="panel">
      <div className="infohead" style={{ marginBottom: 6 }}><h3 className="sechead">Modes</h3><span className="posinfo" id="amInfo">{C.MODES.length} scales and modes</span></div>
      <div style={{ color: 'var(--mute)', fontSize: 12, marginBottom: 6 }}>Every scale and mode, whatever the chord. Each row is a scale; columns are its notes measured from the root. Click a row to hear it.</div>
      <ModesTable modes={C.MODES} root={am.root || 'C'} onRoot={C.setAmRoot} selected={am.sel || C.MODES[0].id} hot={am.hot} onSelect={C.playAllMode} />
    </section>
  );
}

const LADDER_HEAD = ['1', '♭2', '2', '♭3', '3', '4', '♯4/♭5', '5', '♭6', '6', '♭7', '7'];

export function TheoryTab() {
  const ladder = React.useMemo(C.brightnessLadder, []);
  const cheat = React.useMemo(() => Object.keys(CHORDS).map(cid => { const all = ranked(cid), r = all.filter((x, i) => i > 0 && x.s.ints.length === 7); return { cid, first: all[0].s.name, also: r.slice(0, 3).map(x => x.s.name).join(', ') }; }), []);
  return (
    <section id="tab-learn" className="panel learn">
      <h2>The one idea that makes modes easy</h2>
      <p>Think of a parent scale as a street with seven houses. Every mode lives on the same street; a mode just tells you <b>which house you call home</b>. D Dorian, E Phrygian and G Mixolydian all use the notes of C major, so the shapes under your fingers don't change. What changes is the note you start on, resolve to and lean on, and that is what the ear hears as a different mode.</p>
      <ol>
        <li><b>Find the parent.</b> Every major-mode, melodic-minor and harmonic-minor option in this tool says "these are the notes of X". Play X; aim at the chord's root.</li>
        <li><b>Don't change what doesn't change.</b> In the progressions tab, a green "same notes" badge means the next chord needs no new notes, so keep the phrase going. An orange badge shows the one or two notes that move (e.g. F→F♯). Learn just those.</li>
        <li><b>Land on chord tones, colour with character notes.</b> The large ringed dots on strong beats keep you inside the harmony; the character note with the dotted halo is the one that makes Dorian sound Dorian.</li>
        <li><b>Treat avoid notes as passing notes.</b> They sit a half step above a chord tone, so holding them sounds like a wrong note. Walk through them.</li>
        <li><b>Start with the pentatonic shortcut,</b> then add the two missing notes. That's how most players, Gardiner included, move from pentatonic boxes to modal lines.</li>
      </ol>
      <h2 style={{ marginTop: 18 }}>The Brightness Ladder</h2>
      <p>Ordered from brightest to darkest, each major-scale mode is the one above it with exactly one note lowered (in blue). Lydian → Ionian lowers the ♯4, Ionian → Mixolydian lowers the 7, and so on down to Locrian.</p>
      <table className="ladder"><tbody>
        <tr><td className="nm" />{LADDER_HEAD.map(t => <td key={t} style={{ color: 'var(--mute)', fontWeight: 600 }}>{t}</td>)}</tr>
        {ladder.map(r => <tr key={r.name}><td className="nm">{r.name}</td>{r.cells.map((c, x) => c ? <td key={x} style={{ background: c === 'root' ? '#e5534b' : c === 'low' ? 'var(--accent)' : 'var(--panel2)', color: c === 'on' ? 'var(--mute)' : '#fff' }}>●</td> : <td key={x} />)}</tr>)}
      </tbody></table>
      <h2 style={{ marginTop: 18 }}>Cheat sheet: first-choice mode for each chord</h2>
      <p style={{ color: 'var(--mute)' }}>With no key context, ranked by fewest avoid notes. In a progression, the best choice is the one that shares notes with the chords around it, which is what the progressions tab works out for you.</p>
      <table className="cheat"><tbody><tr><th>Chord</th><th>First choice</th><th>Also works</th></tr>
        {cheat.map(r => <tr key={r.cid}><td><b>{CHORDS[r.cid].n}</b></td><td>{r.first}</td><td>{r.also}</td></tr>)}</tbody></table>
    </section>
  );
}
