const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('xuongPhim', {
  isElectron: true,
  openProjectDir: () => ipcRenderer.invoke('project:openDir'),
  saveProject: (dir, json) => ipcRenderer.invoke('project:save', dir, json),
  loadProject: (dir) => ipcRenderer.invoke('project:load', dir),
  saveAsset: (dir, fileName, dataUrl) => ipcRenderer.invoke('asset:save', dir, fileName, dataUrl),
  readAsset: (dir, relativePath) => ipcRenderer.invoke('asset:read', dir, relativePath),
  checkEnvironment: () => ipcRenderer.invoke('env:check'),
  exportPackage: (dir, req) => ipcRenderer.invoke('package:export', dir, req),
  createKeyframeClip: (dir, req) => ipcRenderer.invoke('ffmpeg:keyframeClip', dir, req),
  assembleFilm: (dir, clips) => ipcRenderer.invoke('ffmpeg:assemble', dir, clips),
  onFfmpegProgress: (cb) => {
    const listener = (_e, line) => cb(line);
    ipcRenderer.on('ffmpeg:progress', listener);
    return () => ipcRenderer.removeListener('ffmpeg:progress', listener);
  },
});
