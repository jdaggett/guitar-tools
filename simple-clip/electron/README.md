# Simple Clip (macOS)

The Electron build of `simple-clip.html`, with native macOS file handling.

## Install

1. Unzip the download for your Mac:
   - Apple silicon (M1–M4): `Simple Clip-mac-arm64.zip`
   - Intel: `Simple Clip-mac-x64.zip`
2. Drag **Simple Clip.app** into `/Applications`.
3. The app isn't signed with an Apple Developer ID, so the first time you open it, do one of the following:
   - Control-click the app, choose **Open**, then click **Open** in the dialog.
   - Or run this in Terminal:
     ```
     xattr -cr "/Applications/Simple Clip.app"
     ```

## What the Mac app adds

- **Real file paths.** Opening an audio file with the import button, Open (⌘O), drag and drop, or Finder records the file's full path. Exported settings files (`.wfp`) store that path in `audio.path`.
- **Opening a settings file reloads its audio.** When you open a `.wfp`, the app loads the audio from the saved path and then applies the loops, markers, zoom, speed, volume, color and view settings.
  - If the audio is no longer at that path, you're asked "Would you like to locate it?" Choosing **OK** opens a file dialog. The next export stores the new path.
  - The app also checks the file's SHA-256 and warns you if it differs from the one that was saved.
- **Settings folder.** The app creates `~/.simple-clip` the first time it starts. Export settings saves there by default, and each settings file records the full path to its audio, so one `.wfp` brings back one clip.
  - The **Import settings** button (next to Export settings), or **File ▸ Import Settings…** (⇧⌘O), opens a file dialog in that folder. Choosing a `.wfp` loads its audio and applies its loops, markers and settings.
  - **File ▸ Show Settings Folder** opens the folder in Finder.
- **Native dialogs.** Exporting settings, converting audio and exporting a loop all use macOS save dialogs. The save dialog opens next to the audio file by default.
- **Finder integration.** Double-click a `.wfp` file to open it in Simple Clip. You can also drop audio or `.wfp` files on the Dock icon, or use **File ▸ Open Recent**.
- **Menu shortcuts:**
  - **File ▸ Open…** (⌘O)
  - **File ▸ Export Settings…** (⌘S)
  - **File ▸ Import Settings…** (⇧⌘O)
  - **File ▸ Convert Audio…** (⇧⌘E)
- **Works fully offline.** The libraries and fonts are built into the app.

## Build it yourself (Node 22.12 or newer)

```
npm ci              # installs the exact versions in package-lock.json
npm audit           # should report 0 vulnerabilities
npm start           # run from source
npm run package     # .app for Apple silicon and Intel, in dist/
npm run dist        # .app, plus a .dmg and .zip for each architecture (macOS only)
```

When you build on a Mac, the build also hardens the app with Electron fuses and then ad-hoc signs it. Builds made on other systems skip both steps.

## Security

- **Up-to-date tooling.** The app uses Electron 45.7.0 and `@electron/packager` 20.3.1. `npm audit` reports 0 vulnerabilities. electron-builder was removed because its dependency tree carried the known advisories (node-tar and others); the DMG is now built with macOS's own `hdiutil`.
- **Locked-down page.**
  - The page runs sandboxed, with context isolation and no Node.js access.
  - A strict Content-Security-Policy blocks all network access, frames and plugins, and the app also cancels any web request.
  - The page can't navigate away or open new windows, and only `https:` links open, in your browser.
  - Every permission request (microphone, camera and so on) is denied.
- **Narrow file access.** The page can call only the functions in `preload.js`, and `main.js` checks that each call comes from the app's own page.
  - **Reads:** only audio and settings files (checked by file extension after symlinks are resolved), plus files you picked in an Open dialog or in Finder.
  - **Writes:** only to a path you chose in a Save dialog, and only once per choice.
  - Input is size- and type-checked.
- **Hardened binary (Mac builds).** Fuses turn off `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` and `--inspect`, require the app's code to load from its own `app.asar` with integrity checking, and encrypt cookies.
- **Release builds.** Developer tools are available only when running from source (`npm start`), and only one copy of the app runs at a time.

The page is `app/simple-clip.html`. `preload.js` exposes `window.wfpNative` to the page: open and save dialogs, file reads and writes, the paths of picked or dropped files, and Finder open events. `main.js` contains the window, the menu and those handlers, along with the checks described above.
