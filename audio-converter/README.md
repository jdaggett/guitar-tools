# Audio Converter

A small macOS app. Drop an audio file on its icon (in the window, on the Dock icon, or on the app in Finder) and a save dialog opens. Choose a name, a folder and a format from the **Format** menu. The menu offers MP3, WAV, AIFF, FLAC, M4A and OGG, minus the format the file already has.

Built with Electron. Conversions use a bundled copy of ffmpeg (`ffmpeg-static`), so nothing else needs installing.

## Run it

```bash
npm install
npm start
```

## Build the Mac app

Uses electron-builder 27 (pre-release), pinned to an exact version: it is the first line with no deprecated or vulnerable dependencies. `package.json` also forces `tar` to the patched 8.x line through `overrides`.

```bash
npm run dist            # Apple Silicon .app, .dmg and .zip in dist/
npm run dist:universal  # Intel + Apple Silicon (larger)
```

The app isn't code-signed (`"identity": null`), so macOS blocks it the first time. To open it, either right-click the app and choose **Open**, or run `xattr -dr com.apple.quarantine "/Applications/Audio Converter.app"`.

After you build the app and copy it to /Applications, Finder registers it for audio files. You can then drop files on its Dock icon or use **Open With → Audio Converter**. It is registered as an *alternate* handler, so it won't take over as the default app for any file type.

## Using it

- **Drop** one or more files on the icon. You can also click the icon or press ⌘O to choose files. If you drop several files, you get one save dialog per file, in order.
- **Format**: pick it from the save dialog's Format menu. The menu starts on the last format you used.
- **File name**: the name field shows the full `filename.<format>`, and picking another format changes the extension. The saved file is always named `filename.<format>`, using exactly one of `.mp3 .wav .aiff .flac .m4a .ogg`. Leftover or doubled extensions are cleaned up (`Song.wav.mp3` → `Song.mp3`, `Song.aif` → `Song.aiff`). If that cleanup changes the name to one that already exists, the app asks before replacing it.
- **Convert again**: once a file has been dropped, the format buttons under the icon convert that same file to another format. The save dialog opens already set to the format you clicked. The file's own format, and every button while a conversion is running, are disabled.
- **While converting**: a wave runs through the icon's bars from left to right and the arrows spin. The progress line under the status text fills, and a small ring spinner under it turns until the file is done.
- **Quality**: click the sliders button (top right) or press ⌘,. Each format has its own preset, and you can set one sample rate for all of them:

| Format | Presets (default first) |
|---|---|
| MP3 | 320 kbps CBR · VBR V0 · 256 · 192 · 128 kbps |
| WAV | Match source (16/24-bit) · 16-bit · 24-bit · 32-bit float |
| AIFF | Match source (16/24-bit) · 16-bit · 24-bit |
| FLAC | Match source, level 5 · Match source, level 8 · 16-bit · 24-bit |
| M4A | AAC 256 · 320 · 192 · 128 kbps · Apple Lossless (ALAC) |
| OGG | Vorbis q6 (~192) · q8 · q10 · q4 |

"Match source" keeps 16-bit sources at 16-bit and makes deeper sources 24-bit. Lossy sources (MP3, AAC, Vorbis) count as 16-bit. Above 48 kHz, MP3 output is resampled to 48 kHz; above 96 kHz, M4A output is resampled to 96 kHz.

Tags such as title and artist carry over. Cover art does not. The app converts into a hidden temporary file and renames it when the conversion finishes, so a cancelled or failed conversion leaves nothing behind.

Accepted input: mp3, wav, aif/aiff/aifc, flac, m4a, ogg/oga, plus aac, mp4, caf, opus, wma, m4b, webm and mka.

## Files

- `main.js`: window, Dock drops (`open-file`), the save dialog, and the conversion queue
- `converter.js`: formats, presets, ffmpeg arguments, probing and progress (no Electron, so it can be tested on its own)
- `preload.js`: the bridge between the window and the main process
- `renderer/`: the window UI and the icon
- `build/`: icon source (`icon.svg`), `icon.png` and `icon.icns`
- `test/convert-test.js`: `npm test` converts every format to every other format with each preset, and checks cancelling and tags

Settings are saved to `~/Library/Application Support/Audio Converter/settings.json`.
