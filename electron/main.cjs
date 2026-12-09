const { app, BrowserWindow, Tray, Menu, nativeImage } = require("electron");
const path = require("path");

let mainWindow = null;
let widgetWindow = null;
let tray = null;
let quitting = false;
const page = path.join(__dirname, "..", "dist", "index.html");

function showMain() {
  if (!mainWindow || mainWindow.isDestroyed()) createMain();
  mainWindow.show();
  mainWindow.focus();
}
function createMain() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 850, minWidth: 800, minHeight: 600,
    backgroundColor: "#101214", title: "SALATI CONTROL",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  mainWindow.loadFile(page);
  mainWindow.on("minimize", () => { if (!quitting) showWidget(); });
  mainWindow.on("close", event => {
    if (!quitting) { event.preventDefault(); mainWindow.hide(); showWidget(); }
  });
  mainWindow.on("closed", () => { mainWindow = null; });
}
function showWidget() {
  if (!widgetWindow || widgetWindow.isDestroyed()) {
    widgetWindow = new BrowserWindow({
      width: 390, height: 490, minWidth: 320, minHeight: 390,
      backgroundColor: "#101214", title: "SALATI CONTROL Widget",
      frame: false, alwaysOnTop: false, skipTaskbar: true, resizable: true,
      movable: true, autoHideMenuBar: true,
      webPreferences: { contextIsolation: true, nodeIntegration: false }
    });
    widgetWindow.loadFile(page, { query: { widget: "1" } });
    // Keep the widget on the normal desktop window layer: other apps cover it.
    // It is deliberately NOT always-on-top.
    widgetWindow.setVisibleOnAllWorkspaces(true);
    widgetWindow.on("close", event => { if (!quitting) { event.preventDefault(); widgetWindow.hide(); } });
    widgetWindow.on("closed", () => { widgetWindow = null; });
  }
  widgetWindow.showInactive();
}
function makeTray() {
  const icon = nativeImage.createFromDataURL("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAFElEQVR4nGP8z8Dwn4EIwESMolGFgQEAHh4CAfN7X1sAAAAASUVORK5CYII=");
  tray = new Tray(icon);
  tray.setToolTip("SALATI CONTROL");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "فتح التطبيق", click: showMain },
    { label: "إظهار الويدجت", click: showWidget },
    { label: "إخفاء الويدجت", click: () => widgetWindow && widgetWindow.hide() },
    { type: "separator" },
    { label: "خروج", click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on("double-click", showMain);
}
app.whenReady().then(() => { createMain(); makeTray(); });
app.on("before-quit", () => { quitting = true; });
app.on("activate", showMain);
