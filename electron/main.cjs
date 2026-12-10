const { app, BrowserWindow, Tray, Menu, nativeImage } = require("electron");
const path = require("path");

let mainWindow = null, clockWindow = null, weatherWindow = null, tray = null, quitting = false;
const page = path.join(__dirname, "..", "dist", "index.html");
const widgetPage = path.join(__dirname, "..", "dist", "widget.html");

function showMain() {
  if (!mainWindow || mainWindow.isDestroyed()) createMain();
  mainWindow.show();
  mainWindow.focus();
}
function createMain() {
  mainWindow = new BrowserWindow({ width:1280, height:850, minWidth:800, minHeight:600,
    backgroundColor:"#101214", title:"SALATI CONTROL", autoHideMenuBar:true,
    webPreferences:{ contextIsolation:true, nodeIntegration:false } });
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
    minWidth:290, minHeight:150, backgroundColor:"#101214",
    title:isClock?"SALATI CONTROL — الساعة":"SALATI CONTROL — الطقس",
    frame:false, alwaysOnTop:false, skipTaskbar:true, resizable:true, movable:true,
    autoHideMenuBar:true,
    webPreferences:{ contextIsolation:true, nodeIntegration:false, backgroundThrottling:false } });
  // Widgets remain below normal application windows.
  win.loadFile(widgetPage, { query:{ widget:kind } });
  win.on("close", event => { if (!quitting) { event.preventDefault(); win.hide(); } });
  return win;
}
function showWidgets() {
  if (!clockWindow || clockWindow.isDestroyed()) clockWindow = createWidget("clock");
  if (!weatherWindow || weatherWindow.isDestroyed()) weatherWindow = createWidget("weather");
  clockWindow.showInactive();
  weatherWindow.showInactive();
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
app.whenReady().then(() => { createMain(); makeTray(); });
app.on("before-quit", () => { quitting=true; });
app.on("activate", showMain);
