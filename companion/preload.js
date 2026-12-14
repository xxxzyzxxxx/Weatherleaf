// Runs inside the pet's page in an isolated context and exposes a tiny bridge.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('companion', {
  setClickThrough: (ignore) => ipcRenderer.send('companion:click-through', Boolean(ignore)),
  report: (data) => ipcRenderer.send('companion:report', data),
  reportHitShape: (shape) => ipcRenderer.send('companion:hit-shape', shape),
  openMenu: () => ipcRenderer.send('companion:menu'),
  followsLocation: () => ipcRenderer.invoke('companion:follow-location'),
  getPosition: () => ipcRenderer.invoke('companion:position'),
  useManualCity: () => ipcRenderer.send('companion:manual-city'),
  resizeStep: (direction, x, y) => ipcRenderer.send('companion:resize-step', direction, x, y),
  dragWindow: (phase, dx, dy) => ipcRenderer.send('companion:drag', phase, dx, dy),
  onCommand: (handler) => {
    ipcRenderer.on('companion:command', (_event, command, payload) => handler(command, payload));
  }
});
