'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('converter', {
  // Dropped File objects -> real paths on disk.
  dropFiles(files) {
    const paths = Array.from(files).map(f => webUtils.getPathForFile(f)).filter(Boolean);
    ipcRenderer.send('enqueue', paths);
  },
  chooseFiles: () => ipcRenderer.invoke('choose-files'),
  cancel: () => ipcRenderer.send('cancel'),
  convertAs: fmtKey => ipcRenderer.send('convert-as', fmtKey),
  onCurrent: cb => ipcRenderer.on('current', (_e, cur) => cb(cur)),
  reveal: p => ipcRenderer.send('reveal', p),
  getConfig: () => ipcRenderer.invoke('get-config'),
  setSettings: patch => ipcRenderer.invoke('set-settings', patch),
  onJob: cb => ipcRenderer.on('job', (_e, job) => cb(job)),
  onMenu: cb => ipcRenderer.on('menu', (_e, what) => cb(what)),
});
