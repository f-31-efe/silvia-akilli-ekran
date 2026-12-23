const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('silviaDesktop', {
  isElectron: true,
  discoverServer: () => ipcRenderer.invoke('silvia:discover-server'),
  getAutoStart: () => ipcRenderer.invoke('silvia:get-autostart'),
  setAutoStart: (enabled) => ipcRenderer.invoke('silvia:set-autostart', Boolean(enabled)),
  quitApp: () => ipcRenderer.invoke('silvia:quit'),
  onOpenSettings: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('silvia:open-settings', handler);
    return () => ipcRenderer.removeListener('silvia:open-settings', handler);
  },
  onDiscoveredServer: (cb) => {
    const handler = (_e, url) => cb(url);
    ipcRenderer.on('silvia:discovered-server', handler);
    return () => ipcRenderer.removeListener('silvia:discovered-server', handler);
  },
});
