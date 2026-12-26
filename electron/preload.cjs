const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexusElectron', {
  isElectron: true,
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('nexus:get-version'),
  miniPlayer: {
    open: (opts) => ipcRenderer.invoke('nexus:mini-open', opts),
    close: () => ipcRenderer.invoke('nexus:mini-close'),
    toggle: () => ipcRenderer.invoke('nexus:mini-toggle'),
    setAlwaysOnTop: (enabled) => ipcRenderer.invoke('nexus:mini-pin', Boolean(enabled)),
    setBorderless: (borderless) => ipcRenderer.invoke('nexus:mini-borderless', Boolean(borderless)),
    setMode: (mode) => ipcRenderer.invoke('nexus:mini-set-mode', String(mode)),
    resetPosition: () => ipcRenderer.invoke('nexus:mini-reset-position'),
    setOpacity: (opacity) => ipcRenderer.invoke('nexus:mini-opacity', Number(opacity)),
    focusMain: () => ipcRenderer.invoke('nexus:focus-main'),
    getSettings: () => ipcRenderer.invoke('nexus:get-desktop-settings'),
    updateSettings: (partial) => ipcRenderer.invoke('nexus:update-desktop-settings', partial),
  },
  syncPlaybackState: (state) => ipcRenderer.send('nexus:playback-state', state),
  sendMediaAction: (action, value) => ipcRenderer.send('nexus:media-action', { action, value }),
  onMediaAction: (callback) => {
    const handler = (_evt, payload) => callback(payload);
    ipcRenderer.on('nexus:media-action', handler);
    return () => ipcRenderer.removeListener('nexus:media-action', handler);
  },
  onPlaybackState: (callback) => {
    const handler = (_evt, state) => callback(state);
    ipcRenderer.on('nexus:playback-state', handler);
    return () => ipcRenderer.removeListener('nexus:playback-state', handler);
  },
  onMiniSettingsChanged: (callback) => {
    const handler = (_evt, cfg) => callback(cfg);
    ipcRenderer.on('nexus:desktop-settings', handler);
    return () => ipcRenderer.removeListener('nexus:desktop-settings', handler);
  },
});
