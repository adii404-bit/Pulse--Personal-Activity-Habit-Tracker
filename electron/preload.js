const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pulseNative', {
  platform: process.platform,
  isDesktopApp: true,
  loadState: () => ipcRenderer.invoke('pulse:loadState'),
  saveState: (state) => ipcRenderer.invoke('pulse:saveState', state),
  loadTheme: () => ipcRenderer.invoke('pulse:loadTheme'),
  setTheme: (theme) => ipcRenderer.invoke('pulse:setTheme', theme),
  getDataPath: () => ipcRenderer.invoke('pulse:getDataPath'),
});
