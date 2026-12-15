'use strict';

const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const conv = require('./converter');

let win = null;
const queue = [];          // { path, fmt? } items waiting to be converted (fmt forces one format)
let currentFile = null;    // last file read successfully: the format buttons convert it again
let busy = false;
let currentJob = null;     // { cancel }
let settings = null;

// ---------------------------------------------------------------------------
// Settings (quality presets per format, sample rate, last format used)
// ---------------------------------------------------------------------------
function settingsFile() { return path.join(app.getPath('userData'), 'settings.json'); }

function defaultSettings() {
  const presets = {};
  for (const k of conv.FORMAT_ORDER) presets[k] = conv.FORMATS[k].defaultPreset;
  return { presets, sampleRate: 'source', lastFormat: 'mp3' };
}

function loadSettings() {
  const d = defaultSettings();
  try {
    const s = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    settings = { ...d, ...s, presets: { ...d.presets, ...(s.presets || {}) } };
  } catch (_) { settings = d; }
}

function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (_) { /* best effort */ }
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
function createWindow() {
  win = new BrowserWindow({
    width: 364,
    height: 378,
    useContentSize: true,
    resizable: false,
    fullscreenable: false,
    maximizable: false,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#15171c',
    title: 'Audio Converter',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('will-navigate', e => e.preventDefault()); // a stray drop must not navigate away
  win.webContents.on('did-finish-load', () => processQueue());
  win.on('closed', () => { win = null; });
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// ---------------------------------------------------------------------------
// Queue
// ---------------------------------------------------------------------------
function enqueue(paths) {
  for (const p of paths) {
    if (!p) continue;
    let stat;
    try { stat = fs.statSync(p); } catch (_) { continue; }
    if (stat.isDirectory()) continue;
    queue.push({ path: p });
  }
  if (app.isReady()) {
    if (!win) createWindow(); else { if (win.isMinimized()) win.restore(); win.show(); processQueue(); }
  }
}

async function processQueue() {
  if (busy || !win || win.webContents.isLoading()) return;
  const next = queue.shift();
  if (!next) return;
  busy = true;
  try { await handleFile(next); } finally {
    busy = false;
    currentJob = null;
    if (queue.length) setImmediate(processQueue);
  }
}

async function handleFile(item) {
  const input = item.path;
  const forced = item.fmt || null;
  const name = path.basename(input);
  const srcKey = conv.sourceFormatKey(input);

  if (!conv.isSupportedInput(input)) {
    send('job', { state: 'error', name, message: 'Not a supported audio file.' });
    return;
  }

  send('job', { state: 'probing', name, source: srcKey });
  let info;
  try { info = await conv.probe(input); } catch (e) {
    send('job', { state: 'error', name, source: srcKey, message: e.message });
    if (currentFile && currentFile.path === input) { currentFile = null; send('current', null); }
    return;
  }
  currentFile = { path: input, name, source: srcKey };
  send('current', { name, source: srcKey });

  // Formats offered: all six except the source's own.
  const offered = forced ? [forced] : conv.FORMAT_ORDER.filter(k => k !== srcKey);
  const first = offered.includes(settings.lastFormat) ? settings.lastFormat : offered[0];
  const ordered = [first, ...offered.filter(k => k !== first)];
  const base = path.basename(input, path.extname(input));

  send('job', { state: 'choosing', name, source: srcKey });
  win.focus();
  const res = await dialog.showSaveDialog(win, {
    title: forced ? `Convert “${name}” to ${conv.FORMATS[forced].label}` : `Convert “${name}”`,
    message: forced ? `Convert “${name}” to ${conv.FORMATS[forced].label}` : `Convert “${name}” — choose a format from the Format menu`,
    buttonLabel: 'Convert',
    defaultPath: path.join(path.dirname(input), `${base}.${conv.FORMATS[first].ext}`),
    filters: ordered.map(k => ({ name: `${conv.FORMATS[k].label} — ${describePreset(k)}`, extensions: [conv.FORMATS[k].ext] })),
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  });

  if (res.canceled || !res.filePath) {
    send('job', { state: 'idle' });
    return;
  }

  // Name the file "<filename>.<format>" with the canonical extension; the extension chosen in
  // the save dialog (its Format menu) decides the format.
  const { fmtKey, output } = conv.canonicalOutput(res.filePath, { fallback: first, exclude: srcKey, only: forced });
  if (output !== res.filePath && fs.existsSync(output)) {
    // The dialog only confirmed overwriting the name as typed, so confirm the corrected name too.
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', buttons: ['Replace', 'Cancel'], defaultId: 1, cancelId: 1,
      message: `“${path.basename(output)}” already exists. Replace it?`,
      detail: 'A file with this name already exists in that folder.',
    });
    if (response !== 0) { send('job', { state: 'idle' }); return; }
  }
  if (path.resolve(output) === path.resolve(input)) {
    send('job', { state: 'error', name, source: srcKey, message: 'The output would replace the original file.' });
    return;
  }

  settings.lastFormat = fmtKey;
  saveSettings();

  const presetId = settings.presets[fmtKey];
  const label = `${conv.FORMATS[fmtKey].label} · ${conv.presetFor(fmtKey, presetId).label}`;
  send('job', { state: 'converting', name, source: srcKey, target: fmtKey, label, percent: 0 });
  if (win) win.setProgressBar(0);

  currentJob = conv.convert({
    input, output, fmtKey, presetId, sampleRate: settings.sampleRate, info,
    onProgress: f => {
      send('job', { state: 'converting', name, source: srcKey, target: fmtKey, label, percent: f });
      if (win) win.setProgressBar(f);
    },
  });

  try {
    await currentJob.promise;
    send('job', { state: 'done', name, source: srcKey, target: fmtKey, label, output, outName: path.basename(output) });
  } catch (e) {
    if (e.cancelled) send('job', { state: 'cancelled', name });
    else send('job', { state: 'error', name, source: srcKey, target: fmtKey, message: e.message });
  } finally {
    if (win) win.setProgressBar(-1);
  }
}

function describePreset(k) {
  return conv.presetFor(k, settings.presets[k]).label;
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------
ipcMain.on('enqueue', (_e, paths) => enqueue(Array.isArray(paths) ? paths : []));
// A format button was clicked: convert the current file to that format.
ipcMain.on('convert-as', (_e, fmtKey) => {
  if (!currentFile || !conv.FORMATS[fmtKey] || fmtKey === currentFile.source) return;
  if (busy || queue.length) return;
  if (!fs.existsSync(currentFile.path)) {
    send('job', { state: 'error', name: currentFile.name, message: 'The original file has been moved or deleted.' });
    currentFile = null; send('current', null);
    return;
  }
  queue.push({ path: currentFile.path, fmt: fmtKey });
  processQueue();
});
ipcMain.on('cancel', () => { if (currentJob) currentJob.cancel(); });
ipcMain.on('reveal', (_e, p) => { if (typeof p === 'string') shell.showItemInFolder(p); });
ipcMain.handle('choose-files', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose audio files to convert',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Audio', extensions: Object.keys(conv.INPUT_EXTS) }],
  });
  if (!r.canceled) enqueue(r.filePaths);
});
ipcMain.handle('get-config', () => ({
  formats: conv.FORMAT_ORDER.map(k => ({
    key: k, label: conv.FORMATS[k].label,
    presets: conv.FORMATS[k].presets.map(p => ({ id: p.id, label: p.label })),
  })),
  sampleRates: conv.SAMPLE_RATES,
  settings,
}));
ipcMain.handle('set-settings', (_e, patch) => {
  if (patch && patch.presets) {
    for (const [k, v] of Object.entries(patch.presets)) {
      if (conv.FORMATS[k] && conv.FORMATS[k].presets.some(p => p.id === v)) settings.presets[k] = v;
    }
  }
  if (patch && patch.sampleRate && conv.SAMPLE_RATES.some(r => r.id === patch.sampleRate)) settings.sampleRate = patch.sampleRate;
  saveSettings();
  return settings;
});

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------
// Files dropped on the Dock/Finder icon (or opened with "Open With") arrive here,
// possibly before the app is ready, so they are queued.
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  enqueue([filePath]);
});

app.whenReady().then(() => {
  loadSettings();
  buildMenu();
  // Paths passed on the command line (e.g. `npm start -- song.wav`).
  const argPaths = process.argv.slice(app.isPackaged ? 1 : 2).filter(a => !a.startsWith('-') && a !== '.');
  enqueue(argPaths);
  if (!win) createWindow();
  app.on('activate', () => { if (!win) createWindow(); });
});

app.on('window-all-closed', () => {
  if (currentJob) currentJob.cancel();
  app.quit();
});

function buildMenu() {
  const template = [
    { role: 'appMenu' },
    {
      label: 'File',
      submenu: [
        { label: 'Convert File…', accelerator: 'CmdOrCtrl+O', click: () => send('menu', 'open') },
        { label: 'Quality Settings…', accelerator: 'CmdOrCtrl+,', click: () => send('menu', 'settings') },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    { role: 'editMenu' },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
