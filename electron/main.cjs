const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain } = require("electron");
const path = require("path");

let mainWindow = null, clockWindow = null, weatherWindow = null, tray = null, quitting = false;
let clockVisible = true, weatherVisible = true;
const page = path.join(__dirname, "..", "dist", "index.html");

function showMain() {
  if (!mainWindow || mainWindow.isDestroyed()) createMain();
  mainWindow.show();
  mainWindow.focus();
}
function createMain() {
  mainWindow = new BrowserWindow({ width:1280, height:850, minWidth:800, minHeight:600,
    backgroundColor:"#101214", title:"SALATI CONTROL", autoHideMenuBar:true,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, preload:path.join(__dirname,"preload.cjs") } });
  mainWindow.loadFile(page);
  mainWindow.on("minimize", () => { if (!quitting) showWidgets(); });
  mainWindow.on("close", event => {
    if (!quitting) { event.preventDefault(); mainWindow.hide(); showWidgets(); }
  });
  mainWindow.on("closed", () => { mainWindow = null; });
}
function createWidget(kind) {
  const isClock = kind === "clock";
  const win = new BrowserWindow({ width:isClock?410:360, height:isClock?205:235,
    minWidth:290, minHeight:150, transparent:true, backgroundColor:"#00000000", hasShadow:false,
    title:isClock?"SALATI CONTROL — الساعة":"SALATI CONTROL — الطقس",
    frame:false, transparent:true, alwaysOnTop:false, skipTaskbar:true, resizable:true, movable:true,
    autoHideMenuBar:true,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, backgroundThrottling:false } });
  // Widgets remain below normal application windows.
  win.loadFile(page, { query:{ widget:kind } });
  win.on("close", event => { if (!quitting) { event.preventDefault(); win.hide(); } });
  return win;
}
function showWidgets() {
  if (clockVisible) {
    if (!clockWindow || clockWindow.isDestroyed()) clockWindow = createWidget("clock");
    clockWindow.showInactive();
  }
  if (weatherVisible) {
    if (!weatherWindow || weatherWindow.isDestroyed()) weatherWindow = createWidget("weather");
    weatherWindow.showInactive();
  }
}
function hideWidgets() {
  if (clockWindow && !clockWindow.isDestroyed()) clockWindow.hide();
  if (weatherWindow && !weatherWindow.isDestroyed()) weatherWindow.hide();
}
function makeTray() {
  const icon = nativeImage.createFromDataURL("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAFElEQVR4nGP8z8Dwn4EIwESMolGFgQEAHh4CAfN7X1sAAAAASUVORK5CYII=");
  tray = new Tray(icon);
  tray.setToolTip("SALATI CONTROL");
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:"فتح مركز التحكم", click:showMain},
    {label:"إظهار الساعة والطقس", click:showWidgets},
    {label:"إخفاء الويدجت", click:hideWidgets},
    {type:"separator"},
    {label:"خروج", click:() => { quitting=true; app.quit(); }}
  ]));
  tray.on("double-click", showMain);
}
ipcMain.handle("salati:widget-visible", (_event, kind, visible) => {
  if (kind !== "clock" && kind !== "weather") return false;
  if (kind === "clock") clockVisible = Boolean(visible);
  else weatherVisible = Boolean(visible);
  let win = kind === "clock" ? clockWindow : weatherWindow;
  if (visible) {
    if (!win || win.isDestroyed()) {
      win = createWidget(kind);
      if (kind === "clock") clockWindow = win; else weatherWindow = win;
    }
    win.showInactive();
  } else if (win && !win.isDestroyed()) {
    win.hide();
  }
  return true;
});
ipcMain.handle("salati:show-widgets", () => { showWidgets(); return true; });
app.whenReady().then(() => { createMain(); makeTray(); });
app.on("before-quit", () => { quitting=true; });
app.on("activate", showMain);
