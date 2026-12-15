// The title, the tabs, and the global menus (strings, instrument, volume) on the tab bar.
import React from 'react';
import { INSTRUMENTS, instrumentById } from '@scale-studio/audio';
import { Chevron, Fader, Menu, MenuItem, MenuLabel, SpeakerIcon, ThemeToggle } from '@scale-studio/ui';
import { FretboardLogo } from '@scale-studio/fretboard';
import { useS, type Tab } from '../state/store';
import * as C from '../state/controller';

const TABS: [Tab, string][] = [['explore', 'Explorer'], ['prog', 'Progressions'], ['modes', 'Modes'], ['learn', 'Theory']];

export function Header() {
  const tab = useS(s => s.tab), theme = useS(s => s.theme);
  return (
    <>
      <ThemeToggle dark={theme !== 'light'} onToggle={C.toggleTheme} />
      <header>
        <h1><span className="applogo" aria-hidden="true"><FretboardLogo /></span>Scale Studio</h1>
        <p>Pick a chord or a progression and see which scales fit, what to target, and how little actually changes from chord to chord.</p>
        <div className="tabbar">
          <nav className="tabs">{TABS.map(([t, l]) => <button key={t} type="button" data-tab={t} className={t === tab ? 'on' : ''} onClick={() => C.setTab(t)}>{l}</button>)}</nav>
          <div id="tabMenus"><div className="row" id="soundMenus" style={{ gap: 8 }}><StringsMenu /><SoundMenu /><VolumeMenu /></div></div>
        </div>
      </header>
    </>
  );
}

function StringsMenu() {
  const n = useS(s => s.strings);
  return (
    <Menu btnId="strBtn" popId="strPop" ariaLabel={'Strings: ' + n} title={`Strings: ${n}-string guitar` + (n === 7 ? ' (low B)' : '')} button={<><b className="strn">{n}</b><Chevron /></>}>
      {close => <><MenuLabel>Strings</MenuLabel>
        {([6, 7] as const).map(k => <MenuItem key={k} on={k === n} onSelect={() => { close(); C.setStrings(k); }}>{k} Strings</MenuItem>)}</>}
    </Menu>
  );
}

function SoundMenu() {
  const sound = useS(s => s.sound), I = instrumentById(sound);
  return (
    <Menu btnId="sndBtn" popId="sndPop" button={<><span className="ni" aria-hidden="true">♪</span>{I.name}<Chevron /></>}>
      {close => INSTRUMENTS.map(i => <MenuItem key={i.id} on={i.id === sound} onSelect={() => { close(); C.setSound(i.id); }}>{i.name}</MenuItem>)}
    </Menu>
  );
}

function VolumeMenu() {
  const vol = useS(s => s.vol);
  return (
    <Menu btnId="volBtn" btnClass="btn volbtn" popId="volPop" popClass="volpop" title={'Volume: ' + vol + '%'} ariaLabel={'Volume: ' + vol + '%'} button={<><SpeakerIcon muted={vol === 0} /><Chevron /></>}>
      {() => <><b id="volPct">{vol}%</b><Fader value={vol} onChange={C.setVol} onRelease={C.previewVol} label="Volume" id="volFader" /></>}
    </Menu>
  );
}
