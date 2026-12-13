const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('xuongPhim', {
  isElectron: true,
  openProjectDir: () => ipcRenderer.invoke('project:openDir'),
  saveProject: (dir, json) => ipcRenderer.invoke('project:save', dir, json),
  loadProject: (dir) => ipcRenderer.invoke('project:load', dir),
  saveAsset: (dir, fileName, dataUrl) => ipcRenderer.invoke('asset:save', dir, fileName, dataUrl),
  checkEnvironment: () => ipcRenderer.invoke('env:check'),
});
