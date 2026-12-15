// Bridge between the sandboxed page and the main process. The page looks for window.wfpNative.
// Only these calls are exposed; main.js checks every one of them.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const str = v => (typeof v === 'string' ? v : '');

contextBridge.exposeInMainWorld('wfpNative', {
  // the real path of a File from <input type=file> or drag and drop
  pathFor: file => { try { return webUtils.getPathForFile(file) || null; } catch (e) { return null; } },
  openDialog: (prompt, mode, dir) => ipcRenderer.invoke('open-dialog', str(prompt), mode === 'settings' || mode === 'audio' ? mode : !!mode, str(dir)),
  settingsDir: () => ipcRenderer.invoke('settings-dir'),   // ~/.clip-studio, created if missing
  saveDialog: (name, dir, ext, desc) => ipcRenderer.invoke('save-dialog', str(name), str(dir), str(ext), str(desc)),
  fs: {
    stat: p => ipcRenderer.invoke('fs-stat', str(p)),
    readFile: (p, enc) => ipcRenderer.invoke('fs-read', str(p), enc === 'utf8' ? 'utf8' : null),
    writeFile: (p, data) => ipcRenderer.invoke('fs-write', str(p), data),
    exists: p => ipcRenderer.invoke('fs-exists', str(p))
  },
  onOpenPath: fn => { ipcRenderer.on('open-path', (e, p) => fn(str(p))); },
  onMenu: fn => { ipcRenderer.on('menu', (e, id) => { if (/^[a-zA-Z]+$/.test(str(id))) fn(id); }); },
  ready: () => ipcRenderer.send('ready')
});

// a file dropped anywhere outside the drop area must not replace the page
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());
