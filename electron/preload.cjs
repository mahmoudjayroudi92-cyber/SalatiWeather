const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("salatiDesktop", {
  setWidgetVisible: (kind, visible) => ipcRenderer.invoke("salati:widget-visible", kind, visible),
  showWidgets: () => ipcRenderer.invoke("salati:show-widgets")
});
