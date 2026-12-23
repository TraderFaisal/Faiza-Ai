const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('faizaDesktop', {
  isDesktop: true,
  platform: process.platform,
});
