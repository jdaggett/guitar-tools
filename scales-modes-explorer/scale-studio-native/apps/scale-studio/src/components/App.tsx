// Scale Studio: the page.
import React, { useEffect } from 'react';
import { audio } from '@scale-studio/audio';
import { Header } from './Header';
import { ChordsSection, CofSection } from './Explorer';
import { ModeSection } from './ModeSection';
import { GridSection, Insights } from './Insights';
import { ProgressionSection } from './Progressions';
import { ModesTab, TheoryTab } from './Tabs';
import { get, useS } from '../state/store';
import * as C from '../state/controller';

export function App() {
  const tab = useS(s => s.tab), theme = useS(s => s.theme);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    audio.setVolume(get().vol / 100);
    audio.setInstrument(get().sound).catch(() => {});
    // the spacebar is the Play / Stop button (not while typing or in a menu)
    const spaceOK = (e: KeyboardEvent) => (e.code === 'Space' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target as Element).closest?.('input,select,textarea,[contenteditable]');
    const down = (e: KeyboardEvent) => {
      if (!spaceOK(e)) return; e.preventDefault(); if (e.repeat) return;
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      if (get().tab === 'explore' || get().tab === 'prog') C.onPlay();
    };
    const up = (e: KeyboardEvent) => { if (spaceOK(e)) e.preventDefault(); };
    const ptr = (e: PointerEvent) => { audio.context(); C.transientClear(e.target as Element); };
    document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true); document.addEventListener('pointerdown', ptr, true);
    return () => { document.removeEventListener('keydown', down, true); document.removeEventListener('keyup', up, true); document.removeEventListener('pointerdown', ptr, true); };
  }, []);
  return (
    <>
      <Header />
      <main>
        {tab === 'explore' && <><CofSection /><ChordsSection /></>}
        {tab === 'prog' && <ProgressionSection />}
        {tab === 'modes' && <ModesTab />}
        {tab === 'learn' && <TheoryTab />}
        {(tab === 'explore' || tab === 'prog') && <div id="workspace"><ModeSection /><div className="two"><Insights /><GridSection /></div></div>}
      </main>
    </>
  );
}
