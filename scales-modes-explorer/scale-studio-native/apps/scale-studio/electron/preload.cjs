// The only bridge between the page and the system: saving a file through a native Save dialog.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('scaleStudio', {
  platform: process.platform,
  saveFile: (name, data) => ipcRenderer.invoke('save-file', name, data),
});
