# Scales and Modes Explorer

A single-file web app for guitarists. You pick a chord, a key or a progression, and it shows:
- which scales and modes fit;
- where they sit on the fretboard;
- which notes to target or avoid;
- how they sound.

It runs entirely in the browser, with no install and no server. Open the HTML file in any modern browser. The only online dependency is alphaTab, which loads from a CDN the first time you export a Guitar Pro file.

---

## Layout at a glance

The page has three tabs:
- **Chord Explorer**: pick a key and a chord.
- **Progressions**: work through 20 standard and 40 custom progressions.
- **How modes work**: a short guided explanation of modes.

The instrument and volume menus sit at the right of the tab bar. A light/dark theme switch is at the top-right of the page.

Every section has a chevron (›) that collapses it to its title bar. The app remembers which sections you've opened or closed. On first load, every section except the Circle of Fifths starts collapsed.

---

## Chord Explorer

### Circle of Fifths
- The outer ring holds major keys and the inner ring their relative minors. Click a segment to set the key.
- Shows the key name and key signature, with enharmonic spellings handled (e.g. F♭ major → E major).
- **Related keys**: the relative major or minor, subdominant (IV) and dominant (V), each one click away.
- **Chords in the key**: the seven diatonic triads with Roman numerals.
  - Choosing a key selects its tonic chord.
  - Clicking a chord selects and plays it.
- **▶ Play** (right of the chords): plays I → vii → I, lighting each chord's shape on the fretboard. Its speed follows the playback-speed menu.

### Chords
- Chord types grouped into families: Major, Minor, Dominant, Augmented, Half-dim / dim and Suspended. Examples include maj7, m9, 13, 7♭13, m(maj7), quartal and slash chords.
- Clicking a chord selects it and plays it in the open or selected position.

---

## Mode section (the fretboard)

The heading reads **Mode → *Root Mode* over *Chord***. The **Mode** menu at the right lists every scale that fits the chord, with ★ marking the suggested one.

### Toolbar (left to right)

| Control | What it does |
|---|---|
| **Scale mode** | Shows the entire fretboard. Full Scale, Chord Tones and Pentatonic are available. |
| **Chord mode** | Pins the chord shape for the selected position, or the open chord near the nut. Click again to switch between the position and the whole neck. |
| **Ascending chords** | Plays the chord's shapes from the nut up the neck, each ringing for 3 s. |
| **Arpeggiate** | Strums the chord (3 s), arpeggiates it up and down, holds the last note (3 s), strums again (3 s), then returns to the open position. Stays on until you reset or leave Chord mode. |
| **Full Scale / Chord Tones / Pentatonic** | What Scale mode shows (disabled in Chord mode). |
| **Intervals / Notes / Fingerings** | Note labels: interval names, note names, or finger numbers (one finger per fret in a 4-fret hand position). In Chord mode, Notes and Fingerings show every scale note, with non-chord tones dimmed. |
| **R / 3 / 7 / 9 ▾** | The lowest chord tone: the bass note of chord voicings and the starting note of scale playback. The icon is filled with that interval's colour. |
| **Position width ↔ ▾** | How many frets the blue position outline covers (5–9). Locked to 4 (5 at the nut) while Fingerings is on in Scale mode. |
| **Playback speed ▾** | Slow, Medium or Fast. Applies to scales and arpeggios and is remembered. |
| **▶ Play** | Plays the current chord, scale, chord tones or pentatonic. The **spacebar** also plays and stops. |
| **↺ Reset** (red) | Returns to the defaults: C major, Scale mode, Full Scale, Intervals, root as lowest tone, medium speed. |

Menu buttons show a small chevron after their icon.

### Fretboard
- Six strings, 16 frets, with interval colours: root red, 3rd blue, 7th green, 9th orange, 13th gold.
- **Position buttons** under the neck select a fret range, shown with a blue outline.
- **Character notes** have a dotted halo; **avoid notes** are hollow.
- **Chord shapes** use CAGED voicings where they exist and standard open shapes near the nut (e.g. F as 1-3-3-2-1-1). They leave out the 5th when it isn't needed, and use inversions when you choose 3/7/9.

### How scale playback works
In Scale mode, Play stays in the position (the open position when the whole neck is showing) and plays up, then back down:
- **The tone is on two or more strings:** from the lowest occurrence of the chosen tone (R/3/7/9) to the highest, taking each note where the hand moves least.
- **The tone is on one string only:** it starts one string higher where possible and plays in a single 4-fret hand position (with an occasional one-fret stretch), up to the highest octave within reach.

---

## Insights

The heading reads **Insights → *Root Mode***. The section shows:
- **Note chips**: every scale note with its interval. Click one to hear it and light every place it appears on the neck.
- **Chords of the scale**: the 7th chord on each degree, with Roman numerals (7-note scales). Clicking one plays it in the selected position, or as an open chord, then puts the fretboard back as it was.
- **Shortcut**: the parent scale you probably already know (e.g. "these are the notes of G major").
- **Sound, Character, Land on, Avoid**, plus **Missing** when the scale leaves out a chord tone.
- **Pentatonic shortcuts**: five-note boxes inside the scale. Click one to see it on the neck.

## Scales That Fit This Chord

- A table of every scale that fits, grouped by family, with each scale's notes in interval columns. The chord-tone columns are highlighted.
- The table scrolls inside its own box while the header row stays fixed.
- Click a row to select that scale. Its ▶ plays the highlighted scale.

### Scale families
- **Major-scale modes**: Ionian to Locrian.
- **Melodic-minor modes** and **harmonic-minor modes**.
- **Pentatonic and blues**.
- **Symmetric**: diminished (half-whole and whole-half), whole tone, augmented (hexatonic), augmented inverse, tritone scale, chromatic.
- **Exotic 7-note**: Hungarian minor and major, double harmonic (Byzantine), Neapolitan minor and major, Persian, Enigmatic.
- **Japanese pentatonic**: Hirajōshi, Iwato, In (Miyako-bushi), Insen, Kumoi, Yo.
- **Other world scales**: Prometheus, Egyptian (suspended pentatonic), Bebop dominant, Bebop major.

When an exotic or symmetric scale doesn't contain every chord tone as written, the app offers the mode of it that does (e.g. "Hirajōshi, mode 5"). Its intervals then always match the chord.

---

## Progressions tab

- **Progression** (collapsible) has:
  - a **Progression** menu that opens as a two-column list;
  - **Type**: Standard (20 progressions) or Custom (40 neo-soul, jazz, modal and reharmonised progressions);
  - **Tempo** (bpm);
  - **Loop** (on or off), **▶ Play** and **Export**, which downloads a Guitar Pro `.gp` file with chord diagrams.
- **Chord cards** show each chord with its Roman numeral, its best-fit mode and what changes from the previous chord ("same notes as before", or which notes move). Click a card to select and play it.
- **One-scale view**: whether a single scale covers the whole progression, and how often the notes actually change from mode to mode.
- The **Mode** section, **Insights** and **Scales That Fit This Chord** work exactly as in the Chord Explorer, for the selected chord.

---

## Sound

- The instrument menu offers clean electric guitar, steel-string acoustic, nylon-string guitar, electric piano (Rhodes), acoustic piano, vibraphone, marimba, organ and synth pad. The guitars are synthesised plucked strings.
- The volume menu has a slider and a mute button.

## Saved in your browser

These settings persist across visits:
- which sections are collapsed or expanded;
- playback speed;
- position width;
- instrument, volume and mute;
- light or dark theme.

## Mobile

Works in phone browsers with a narrower layout. The spacebar shortcut is desktop-only.
