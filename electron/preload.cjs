const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  load: () => ipcRenderer.invoke("data:load"),
  save: (json) => ipcRenderer.invoke("data:save", json),
  saveSync: (json) => ipcRenderer.sendSync("data:saveSync", json),
  savePng: (dataUrl, fileName) => ipcRenderer.invoke("png:save", dataUrl, fileName),
  dataDir: () => ipcRenderer.invoke("data:dir"),
  openDataDir: () => ipcRenderer.invoke("data:openDir"),
});
