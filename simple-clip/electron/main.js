// Simple Clip — macOS Electron shell around app/simple-clip.html
//
// Security model
//  - The page runs sandboxed with context isolation and no Node access. It talks to this process only through the
//    small API in preload.js, and every IPC call is checked to come from the app's own page.
//  - The page can read only audio files and Simple Clip settings files (by extension, after resolving symlinks),
//    plus files the user picked in an Open dialog. It can write only to paths the user chose in a Save dialog,
//    one write per choice.
//  - No navigation, no new windows, no remote content, and every permission request (camera, mic, etc.) is denied.
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const fss = require('fs');
const { pathToFileURL } = require('url');
const os = require('os');

const AUDIO = ['mp3', 'wav', 'wave', 'aif', 'aiff', 'aifc', 'flac', 'm4a', 'aac', 'ogg', 'oga', 'opus'];
const READABLE = new Set([...AUDIO, 'wfp', 'json']);
const MAX_READ = 2 * 1024 ** 3;            // 2 GB: refuse anything bigger than an audio file plausibly is
const MAX_WRITE = 2 * 1024 ** 3;
const PAGE = path.join(__dirname, 'app', 'simple-clip.html');
const SETTINGS_DIR = path.join(os.homedir(), '.simple-clip');   // where settings files (.wfp) are kept by default
const ensureSettingsDir = () => fs.mkdir(SETTINGS_DIR, { recursive: true }).then(() => SETTINGS_DIR);
const PAGE_URL = pathToFileURL(PAGE).href;

let win = null;
let rendererReady = false;
const queued = [];                          // paths opened from Finder before the page was ready
const pickedForRead = new Set();            // real paths the user chose in an Open dialog or in Finder
const pickedForWrite = new Set();           // paths the user chose in a Save dialog (removed once written)


/* ---------- helpers ---------- */
const extOf = p => path.extname(p).slice(1).toLowerCase();
const isStr = (v, max = 4096) => typeof v === 'string' && v.length > 0 && v.length <= max && !v.includes('\0');
function fromOurPage(e) {
  const f = e.senderFrame;
  return !!f && f === e.sender.mainFrame && f.url === PAGE_URL && win && e.sender === win.webContents;
}
async function canRead(p) {
  if (!isStr(p) || !path.isAbsolute(p)) return null;
  let real; try { real = await fs.realpath(p); } catch { return null; }
  if (pickedForRead.has(real) || READABLE.has(extOf(real))) return real;
  return null;
}
function guard(handler) {
  return async (e, ...args) => {
    if (!fromOurPage(e)) throw new Error('Blocked: request did not come from the Simple Clip page');
    return handler(...args);
  };
}
async function grantRead(p) { try { pickedForRead.add(await fs.realpath(p)); } catch {} }

function sendOpen(p) {
  if (win && rendererReady) { win.webContents.send('open-path', p); app.addRecentDocument(p); }
  else queued.push(p);
}

// macOS: double-click a file in Finder, drop it on the Dock icon, or File ▸ Open Recent
app.on('open-file', async (e, p) => { e.preventDefault(); await grantRead(p); sendOpen(p); if (!win && app.isReady()) createWindow(); });

/* ---------- window ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1320, height: 940, minWidth: 720, minHeight: 600,
    title: 'Simple Clip',
    backgroundColor: '#e6e4df',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInWorker: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, spellcheck: false,
      navigateOnDragDrop: false
    }
  });
  rendererReady = false;
  win.loadFile(PAGE);
  win.on('closed', () => { win = null; rendererReady = false; });
}

app.on('web-contents-created', (e, contents) => {
  // the page never navigates; a dropped file or a stray link must not replace it
  contents.on('will-navigate', ev => ev.preventDefault());
  contents.on('will-redirect', ev => ev.preventDefault());
  contents.on('will-attach-webview', ev => ev.preventDefault());
  // links open in the default browser, and only web links
  contents.setWindowOpenHandler(({ url }) => {
    try { const u = new URL(url); if (u.protocol === 'https:' || u.protocol === 'mailto:') shell.openExternal(u.href); } catch {}
    return { action: 'deny' };
  });
});

/* ---------- bridge used by the page (see preload.js) ---------- */
ipcMain.on('ready', e => { if (!fromOurPage(e)) return; rendererReady = true; while (queued.length) sendOpen(queued.shift()); });

// mode: true or 'audio' → audio files; 'settings' → .wfp settings files; anything else → audio or settings
ipcMain.handle('open-dialog', guard(async (prompt, mode, dir) => {
  const title = isStr(prompt, 200) ? prompt : 'Open';
  const filters = mode === true || mode === 'audio' ? [{ name: 'Audio', extensions: AUDIO }]
    : mode === 'settings' ? [{ name: 'Simple Clip settings', extensions: ['wfp', 'json'] }]
    : [{ name: 'Audio or settings', extensions: [...AUDIO, 'wfp', 'json'] }, { name: 'All files', extensions: ['*'] }];
  const r = await dialog.showOpenDialog(win, {
    title, message: title, properties: ['openFile', 'showHiddenFiles'], filters,
    ...(isStr(dir) && path.isAbsolute(dir) ? { defaultPath: dir } : {})
  });
  if (r.canceled || !r.filePaths.length) return null;
  const p = r.filePaths[0];
  await grantRead(p); app.addRecentDocument(p);
  return p;
}));

ipcMain.handle('save-dialog', guard(async (name, dir, ext, desc) => {
  const base = isStr(name, 255) ? path.basename(name) : 'Untitled';
  const where = isStr(dir) && path.isAbsolute(dir) ? path.join(dir, base) : base;
  const e = isStr(ext, 10) && /^[a-z0-9]+$/i.test(ext) ? ext : '';
  const r = await dialog.showSaveDialog(win, {
    title: 'Save as', defaultPath: where,
    filters: e ? [{ name: isStr(desc, 60) ? desc : e.toUpperCase(), extensions: [e] }] : []
  });
  if (r.canceled || !r.filePath) return null;
  pickedForWrite.add(path.resolve(r.filePath));
  return r.filePath;
}));

ipcMain.handle('settings-dir', guard(() => ensureSettingsDir()));

ipcMain.handle('fs-stat', guard(async p => {
  const real = await canRead(p); if (!real) throw new Error('Not allowed: ' + p);
  const s = await fs.stat(real); if (!s.isFile()) throw new Error('Not a file: ' + p);
  return { size: s.size, mtimeMs: s.mtimeMs };
}));

ipcMain.handle('fs-read', guard(async (p, enc) => {
  const real = await canRead(p); if (!real) throw new Error('Not allowed: ' + p);
  const s = await fs.stat(real);
  if (!s.isFile()) throw new Error('Not a file: ' + p);
  if (s.size > MAX_READ) throw new Error('File is too large: ' + p);
  return enc === 'utf8' ? fs.readFile(real, 'utf8') : new Uint8Array(await fs.readFile(real));
}));

ipcMain.handle('fs-write', guard(async (p, data) => {
  const target = isStr(p) ? path.resolve(p) : '';
  if (!pickedForWrite.has(target)) throw new Error('Not allowed: choose where to save first');
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : (data instanceof Uint8Array ? Buffer.from(data) : null);
  if (!buf) throw new Error('Nothing to write');
  if (buf.length > MAX_WRITE) throw new Error('Too much data to write');
  pickedForWrite.delete(target);
  await fs.writeFile(target, buf);
  return true;
}));

ipcMain.handle('fs-exists', guard(async p => !!(await canRead(p))));

/* ---------- menu ---------- */
const cmd = id => () => { if (!win) createWindow(); else win.webContents.send('menu', id); };
function buildMenu() {
  const tpl = [
    { role: 'appMenu' },
    { label: 'File', submenu: [
      { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: cmd('openBtn') },
      { role: 'recentDocuments', submenu: [{ role: 'clearRecentDocuments' }] },
      { type: 'separator' },
      { label: 'Export Settings…', accelerator: 'CmdOrCtrl+S', click: cmd('saveBtn') },
      { label: 'Import Settings…', accelerator: 'CmdOrCtrl+Shift+O', click: cmd('setImpBtn') },
      { label: 'Show Settings Folder', click: async () => shell.openPath(await ensureSettingsDir()) },
      { label: 'Convert Audio…', accelerator: 'CmdOrCtrl+Shift+E', click: cmd('convBtn') },
      { type: 'separator' },
      { role: 'close' }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [
      { role: 'reload' },
      ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]),   // developer tools only when running from source
      { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }
    ] },
    { role: 'windowMenu' }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// only one copy of the app runs; a second launch hands its file to the first
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', async (e, argv) => {
    const p = argv.slice(1).find(a => !a.startsWith('-') && path.isAbsolute(a) && fss.existsSync(a));
    if (p) { await grantRead(p); sendOpen(p); }
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(async () => {
    // no permissions for anything (camera, microphone, notifications, …)
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    // the page loads nothing from the network
    session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: /^(https?|wss?|ftp):/i.test(d.url) }));

    await ensureSettingsDir().catch(() => {});
    buildMenu();
    createWindow();
    // a file passed on the command line (`electron . song.wav` when running from source)
    const arg = process.argv.slice(app.isPackaged ? 1 : 2).find(a => !a.startsWith('-') && fss.existsSync(a));
    if (arg) { const p = path.resolve(arg); await grantRead(p); sendOpen(p); }
  });
  app.on('activate', () => { if (!win) createWindow(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
