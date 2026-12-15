// The Mode section: the scale over the chord on the fretboard, with the toolbar (modes, views, labels, menus, Play).
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { CHORDS, FAM, FINGER_PATTERNS, IVC, IV_NAMES, bassTone, ivLong, mod, nm, scaleChords } from '@scale-studio/theory';
import {
  ArpeggioIcon, BassToneIcon, ChordModeIcon, ChordTonesIcon, FingeringsIcon, Fretboard, FullScaleIcon, IntervalArrow, IntervalsIcon,
  Legend, Neck3DView, NotesIcon, OverlayIcon, PentatonicIcon, ScaleModeIcon, SpeedIcon, UpArrowIcon, WidthIcon, ZoomIcon, buildFretboardModel,
} from '@scale-studio/fretboard';
import { Chevron, CollapseButton, Fader, IconButton, IconSeg, Menu, MenuItem, MenuLabel, PlayButton, ResetButton, TitleArrow } from '@scale-studio/ui';
import { useS, type State } from '../state/store';
import { boardView, neckOf, view as viewOf } from '../state/derive';
import * as C from '../state/controller';

export function ModeSection() {
  const collapsed = useS(s => s.coll.fbPanel), v = useS(boardView), viewMode = useS(s => s.view), shapeInfo = useS(s => s.shapeInfo), scView = useS(s => s.scView);
  const model = useFretboardModel(), base = useS(viewOf).cur;
  const { cur, scale } = v, pent = model.pent;
  return (
    <div className={'panel' + (collapsed ? ' collapsed' : '')} id="fbPanel">
      <div className="row fbhead" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div className="row" style={{ gap: 0, flexWrap: 'nowrap', minWidth: 0 }}>
          <CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('fbPanel')} name="Mode" />
          <div className="fbtitle" id="fbTitle">Mode<TitleArrow />{cur.rootName} {scale.name} <span>over {cur.name}
            {scView ? (scView.rn ? ` · ${scView.rn} of ${scView.of}` : '') : viewMode === 'pent' ? (pent ? ' · ' + pent.name : ' · no pentatonic fits this scale, showing the full scale') : ''}</span>
            {model.patternName && <span> · {model.patternName}</span>}
            {shapeInfo && <span className="shp"> · {shapeInfo}</span>}</div>
        </div>
        <label className="ctl exroot fbmode">Mode <select id="exMode" value={base.sid} onChange={e => C.setMode(e.target.value)}>
          {groups(base.ranked).map(f => <optgroup key={f} label={FAM[f].label}>
            {base.ranked.filter(r => (r.grp || r.s.fam) === f).map(r => <option key={r.s.id} value={r.s.id}>{r.s.id === base.suggested ? '★ ' : ''}{base.rootName} {r.s.name}</option>)}
          </optgroup>)}
        </select></label>
      </div>
      <Toolbar />
      <FretboardView model={model} />
      <ScaleChordsBar />
      <LegendBox />
    </div>
  );
}

const groups = (ranked: { s: { fam: string }; grp?: string }[]) => { const f: string[] = []; ranked.forEach(r => { const g = r.grp || r.s.fam; if (!f.includes(g)) f.push(g); }); return f; };

function useFretboardModel() {
  const s = useS(st => st), v = boardView(s), neck = neckOf(s);
  return useMemo(() => buildFretboardModel({
    neck, cur: v.cur, scale: v.scale, spellMap: v.spellMap, view: s.view, label: s.label, pent: s.pent, pinned: s.pinned,
    hl: s.hl, hlf: s.hlf, overlay: s.chordOverlay, ovHot: s.ovHot, arpWin: s.arpWin, ivl: s.ivl, fingPat: s.fingPat,
  }), [neck, v, s.view, s.label, s.pent, s.pinned, s.hl, s.hlf, s.chordOverlay, s.ovHot, s.arpWin, s.ivl, s.fingPat]);
}

function FretboardView({ model }: { model: ReturnType<typeof buildFretboardModel> }) {
  const zoom = useS(s => s.zoom);
  return <Neck3DView data={model.board3d} zoom={zoom} onZoom={z => C.setZoom(z, true)} onNoteClick={C.noteClick} onFretClick={C.fretClick} />;
}

/** the chords of the scale, under the neck: click one, or Play them in order; each shows on the neck as itself */
function ScaleChordsBar() {
  const { cur, scale, spelled } = useS(viewOf), scOn = useS(s => s.scOn), scSeq = useS(s => s.scSeq);
  const sc = scaleChords(cur.rootPc, scale, spelled); if (!sc.length) return null;
  return (
    <div id="scChordsBox"><div className="scchords"><div className="posinfo" style={{ margin: '0 0 6px' }}>Chords of the scale</div><div className="chips">
      {sc.map((ch, j) => <button type="button" key={j} className={'chip scchord' + (scOn === j ? ' on' : '')} title={'Play ' + ch.name} onClick={() => C.scaleChordClick(j)}>{ch.name}<small>{ch.rn}</small></button>)}
      <PlayButton id="scPlay" playing={scSeq} label="Play the chords of the scale" title="Play the chords of the scale in order" onClick={() => C.toggleScaleChords(() => {})} />
    </div></div></div>
  );
}

function LegendBox() {
  const collapsed = useS(s => s.coll.legendBox);
  return (
    <div className={'legendbox' + (collapsed ? ' collapsed' : '')} id="legendBox">
      <div className="legendhead"><CollapseButton collapsed={collapsed} onToggle={() => C.toggleColl('legendBox')} name="Legend" /><span>Legend</span></div>
      <Legend />
    </div>
  );
}

const BASS_NAMES: Record<string, string> = { R: 'Root', 3: '3rd', 7: '7th', 9: '9th' };
const BASS_COL: Record<string, string> = { R: IVC.root, 3: IVC.third, 7: IVC.seventh, 9: IVC.ninth };
const SPEEDS: [State['speed'], string, number][] = [['slow', 'Slow', -50], ['medium', 'Medium', 0], ['fast', 'Fast', 50]];

function Toolbar() {
  const s = useS(st => st), cid = viewOf(s).cur.cid, ov = s.chordOverlay, pinned = s.pinned, fingLock = s.label === 'fing' && !pinned;
  const ref = useRef<HTMLDivElement>(null);
  // the toolbar starts under the "Mode" title (past the collapse chevron)
  useLayoutEffect(() => {
    const align = () => {
      const t = ref.current, h = document.querySelector('#fbPanel .fbtitle'); if (!t || !h || !h.getBoundingClientRect().width) return;
      t.style.setProperty('--toolx', '0px'); const d = h.getBoundingClientRect().left - t.getBoundingClientRect().left;
      t.style.setProperty('--toolx', Math.max(0, Math.round(d)) + 'px');
    };
    align(); addEventListener('resize', align); return () => removeEventListener('resize', align);
  }, []);
  const eff = bassTone(cid, s.bassSel) === null ? 'R' : s.bassSel;
  const offTitle = 'Select a chord (Chord mode) to use this';
  return (
    <div className="row" id="fbToolRow" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
      <div className="row" id="fbTools" ref={ref}>
        <IconSeg id="modeSeg" className="modeseg" label="Fretboard mode">
          <IconButton id="wholeNeck" className="btn chordbtn neckbtn" on={!pinned && !ov} label="Scale" onClick={C.onScaleMode}
            title="Scale mode: the scale on the entire fretboard (click again to return to the last position)"><ScaleModeIcon /></IconButton>
          <IconButton id="playChord" className={'btn chordbtn modebtn' + (s.running && s.runSrc === 'one' ? ' playing' : '')} on={pinned && !ov}
            label={s.running && s.runSrc === 'one' ? 'Stop' : 'Play chord'} onClick={C.onChordMode} title="Chord mode: play the chord (4 seconds) and keep it on the fretboard"><ChordModeIcon /></IconButton>
          <IconButton id="overlayBtn" on={ov} pressed={ov} label="Overlay" onClick={C.onOverlay}
            title={ov ? 'Overlay on: every scale tone, dimmed, under the chord shape. Click to turn it off' : 'Overlay: show every scale tone, dimmed, under the chord shape'}><OverlayIcon /></IconButton>
        </IconSeg>
        <IconSeg id="chordOpts" className="chordopts" label="Chord mode options">
          <IconButton id="playShapes" className={'btn chordbtn upbtn' + (s.running && s.runSrc === 'chord' ? ' playing' : '')} on={s.chordRun} pressed={s.chordRun} disabled={!pinned || ov}
            label="Play the chord up the fretboard" onClick={C.onShapes} title={ov ? 'Switch to Chord mode to use this' : pinned ? 'When on, Play runs every shape of the chord up the neck from the nut' : offTitle}><ChordModeIcon /><UpArrowIcon /></IconButton>
          <IconButton id="arpBtn" className="btn chordbtn upbtn" on={s.chordArp} pressed={s.chordArp} disabled={!pinned || ov} label="Arpeggiate the chord" onClick={C.onArp}
            title={ov ? 'Switch to Chord mode to use this' : pinned ? 'When on, Play rings the chord, then arpeggiates its notes string by string, low to high and back' : offTitle}><ArpeggioIcon /></IconButton>
        </IconSeg>
        <IconSeg id="viewIcons" label="Fretboard view" off={pinned}>
          {([['scale', 'fullBtn', 'Full Scale', <FullScaleIcon />], ['arp', 'ctBtn', 'Chord Tones', <ChordTonesIcon />], ['pent', 'pentBtn', 'Pentatonic', <PentatonicIcon />]] as const).map(([v, id, l, icon]) =>
            <IconButton key={v} id={id} on={s.view === v} pressed={s.view === v} disabled={pinned} label={l} title={pinned ? 'Switch to Scale mode to use this' : l} onClick={() => C.setView(v)}>{icon}</IconButton>)}
        </IconSeg>
        <IconSeg id="labelIcons" label="Fretboard labels">
          {([['int', 'intervalBtn', 'Intervals', <IntervalsIcon />], ['note', 'notesBtn', 'Notes', <NotesIcon />]] as const).map(([v, id, l, icon]) =>
            <IconButton key={v} id={id} on={s.label === v} pressed={s.label === v} label={l} onClick={() => C.setLabel(v)}>{icon}</IconButton>)}
          <Menu as="span" btnId="fingBtn" btnClass={'btn chordbtn' + (s.label === 'fing' ? ' on' : '')} popId="fingPop" popClass="basspop"
            ariaLabel={'Fingerings: ' + (FINGER_PATTERNS.find(x => x.id === s.fingPat)?.label || '')} title={'Fingerings: ' + (FINGER_PATTERNS.find(x => x.id === s.fingPat)?.label || '')}
            button={<><FingeringsIcon /><Chevron /></>}>
            {close => <><MenuLabel>Fingerings</MenuLabel>
              {FINGER_PATTERNS.filter(x => !x.strings7 || s.strings === 7).map(x =>
                <MenuItem key={x.id} on={s.label === 'fing' && s.fingPat === x.id} title={x.title} onSelect={() => { close(); C.setFingPat(x.id); }}>{x.label}</MenuItem>)}</>}
          </Menu>
        </IconSeg>
        <Menu btnId="bassBtn" btnClass="btn chordbtn" popId="bassPop" popClass="basspop" ariaLabel={'Lowest chord tone: ' + BASS_NAMES[eff]}
          title={pinned ? 'Which chord tone is lowest (in the bass) in the chord shapes, and where the arpeggio starts' : 'Play from the lowest of this chord tone in the position up to the highest one'}
          button={<><BassToneIcon tone={eff} color={BASS_COL[eff]} /><Chevron /></>}>
          {close => <><MenuLabel>Lowest chord tone</MenuLabel>
            {(['R', '3', '7', '9'] as const).map(k => { const ok = bassTone(cid, k) !== null; return (
              <MenuItem key={k} on={k === eff} off={!ok} title={ok ? undefined : 'Not in this chord'} onSelect={() => { close(); C.setBass(k); }}>
                <span className="dot" style={{ background: BASS_COL[k], width: 14, height: 14, marginRight: 8, verticalAlign: -2 }} />{BASS_NAMES[k]}</MenuItem>); })}</>}
        </Menu>
        <IntervalButton />
        <Menu btnId="pwBtn" btnClass="btn chordbtn" popId="pwPop" popClass="basspop" disabled={fingLock && s.pos !== null} ariaLabel={'Position width: ' + s.width + ' frets'}
          title={fingLock ? 'Fingerings use a 6-fret position (one finger per fret, stretches with 1 and 4)' : `Position width: ${s.width} frets · Fretboard width: ${s.frets} frets`} button={<><WidthIcon /><Chevron /></>}>
          {close => <><MenuLabel>Position width</MenuLabel>
            {[4, 5, 6, 7, 8].map(n => <MenuItem key={n} on={n === s.width} onSelect={() => { close(); C.setWidth(n); }}>{n} frets</MenuItem>)}
            <MenuLabel first={false}>Fretboard width</MenuLabel>
            {[12, 15, 17, 19, 21, 24].map(n => <MenuItem key={n} on={n === s.frets} onSelect={() => { close(); C.setFrets(n); }}>{n} frets{n === 24 ? ' (default)' : ''}</MenuItem>)}</>}
        </Menu>
        <Menu btnId="spdBtn" btnClass="btn chordbtn" popId="spdPop" popClass="basspop" ariaLabel={'Playback speed: ' + SPEEDS.find(x => x[0] === s.speed)![1]}
          title={'Playback speed: ' + SPEEDS.find(x => x[0] === s.speed)![1]} button={<><SpeedIcon angle={SPEEDS.find(x => x[0] === s.speed)![2]} /><Chevron /></>}>
          {close => <><MenuLabel>Playback speed</MenuLabel>{SPEEDS.map(([k, l]) => <MenuItem key={k} on={k === s.speed} onSelect={() => { close(); C.setSpeed(k); }}>{l}</MenuItem>)}</>}
        </Menu>
        <Menu btnId="zoomBtn" btnClass={'btn chordbtn' + (s.zoom > 100 ? ' zoomed' : '')} popId="zoomPop" popClass="volpop zoompop" title={'Fretboard zoom: ' + s.zoom + '%'} ariaLabel={'Fretboard zoom: ' + s.zoom + '%'} button={<><ZoomIcon /><Chevron /></>}>
          {() => <><b id="zoomPct">{s.zoom}%</b>
            <Fader value={s.zoom} min={100} max={300} step={5} bigStep={25} wheelStep={10} onChange={z => C.setZoom(z)} label="Fretboard zoom" id="zoomFader" />
            <button type="button" className="zoomreset" id="zoomReset" title="Back to 100%" onClick={() => C.setZoom(100)}>1:1</button></>}
        </Menu>
        <PlayButton id="playBtn" playing={s.running && s.runSrc === 'main'} onClick={C.onPlay} title="Play the selected scale, chord tones or pentatonic" />
        <ResetButton onClick={C.fullReset} title="Reset: stop playback, clear highlights and the fret position" />
      </div>
    </div>
  );
}

/** not a button: shows the interval from the first clicked note to the second, ↑ if it rises, ↓ if it falls */
function IntervalButton() {
  const ivl = useS(s => s.ivl), a = ivl?.a, b = ivl?.b;
  let content: React.ReactNode = null, title = 'Interval: click a note on the fretboard, then another, to see the interval between them';
  if (a && b) {
    const d = b.m - a.m, n = Math.abs(d);
    content = <>{d !== 0 && <IntervalArrow down={d < 0} />}<b className="ivn">{n <= 24 ? IV_NAMES[n] : IV_NAMES[n % 12]}</b></>;
    title = `${nm(mod(a.m))} → ${nm(mod(b.m))}: ${ivLong(d)}`;
  } else if (a) title = `From ${nm(mod(a.m))}: click another note on the fretboard`;
  return <div className="btn chordbtn ivshow" id="ivBtn" role="status" aria-live="polite" title={title} aria-label={title}>{content}</div>;
}
void CHORDS;
