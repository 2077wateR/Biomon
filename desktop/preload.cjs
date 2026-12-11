const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('biomonDesktop', {
  isPinned: () => ipcRenderer.invoke('biomon:window', 'pinned'),
  togglePin: () => ipcRenderer.invoke('biomon:window', 'pin'),
  minimize: () => ipcRenderer.invoke('biomon:window', 'minimize'),
  close: () => ipcRenderer.invoke('biomon:window', 'close'),
})
