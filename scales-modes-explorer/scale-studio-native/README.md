# Scale Studio

A native desktop app (Electron + React + TypeScript) for scales, modes, chords and progressions on the guitar fretboard.
It is a ground-up rewrite of the single-file HTML page, split into reusable packages.

## Build

Requires **Node 22.12 or newer** (Electron 45 needs it; `nvm use` picks it up from `.nvmrc`).

```bash
npm install
npm run dist          # macOS Apple Silicon: .dmg + .zip in apps/scale-studio/release/
```

Other targets:

| Command | Output |
|---|---|
| `npm run dist:zip` | macOS arm64 .zip only (quickest) |
| `npm run dist:x64` / `dist:universal` | Intel / Universal Mac |
| `npm run dist:win` / `dist:linux` | Windows installer / Linux AppImage |
| `npm run dev` | the app in a browser with hot reload (http://localhost:5173) |
| `npm run dev:electron -w @scale-studio/app` | the same, inside the Electron window |
| `npm start` | build, then run in Electron |
| `npm test` | theory tests (checked against fixtures captured from the HTML page) |
| `npm run typecheck` | TypeScript |

The app is signed ad hoc. On first launch, macOS may ask you to confirm: right-click the app → **Open**.

## Layout

```
packages/
  theory/            pure TypeScript, no React: notes, scales, chords, keys, voicings,
                     scale runs, fingerings, progressions, Guitar Pro (alphaTex) export
  audio/             Web Audio engine: sampled instruments (bundled, offline), pad, organ
  ui/                shared React pieces: Menu, MenuItem, Fader, PlayButton, IconSeg,
                     CollapseButton, ThemeToggle, icons, base styles and theme colours
  circle-of-fifths/  <CircleOfFifths>, <KeyPanel>, <CircleOfFifthsPanel>
  chords/            <ChordPicker>, <ScaleGrid> (scales that fit a chord), <ModesTable>
  fretboard/         buildFretboardModel() (pure data); <Neck3DView> / Neck3D, the 3D neck (three.js:
                     tilt, Body → Nut slope, preset views, wheel / pinch zoom, right-drag pan, frames
                     the position); <Fretboard> (the flat SVG board); <Legend>, toolbar icons
apps/
  scale-studio/      the app: state (zustand store + controller), sections, Electron main
```

Each package exports its TypeScript source directly (`main: src/index.ts`) and imports its own CSS, so another app in this
workspace can use one by adding it to its dependencies, e.g.:

```tsx
import { CircleOfFifths, KeyPanel } from '@scale-studio/circle-of-fifths';
import { Neck3DView, buildFretboardModel } from '@scale-studio/fretboard';
import { makeNeck, chordVoicing, scaleById } from '@scale-studio/theory';
import '@scale-studio/ui';   // theme variables and base styles

<CircleOfFifths home={{ name: 'C', minor: false }} onSelect={key => …} />
```

Components take plain props and callbacks; they hold no app state. All neck-dependent theory functions take an explicit
`Neck` (`makeNeck(strings, frets, { pos, width, … })`), so 6- and 7-string guitars and any fret count work everywhere.

## Sounds

Piano: Salamander Grand Piano by Alexander Holm (CC BY 3.0). Guitars, electric piano, harp and strings: FluidR3 GM soundfont
by Frank Wen (MIT), via midi-js-soundfonts. Synth pad and organ are synthesized.
