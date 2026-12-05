const { app, BrowserWindow, Tray, Menu, Notification, nativeImage } = require("electron");
const path = require("path");
let win, tray;
function createWindow(){
 win=new BrowserWindow({width:1280,height:850,minWidth:800,minHeight:600,backgroundColor:"#101214",title:"SALATI CONTROL",webPreferences:{contextIsolation:true,nodeIntegration:false}});
 win.loadFile(path.join(__dirname,"../dist/index.html"));
 win.on("close",e=>{if(process.platform==="win32" && tray){e.preventDefault();win.hide();}});
}
app.whenReady().then(()=>{createWindow();tray=new Tray(nativeImage.createEmpty());tray.setToolTip("SALATI CONTROL");tray.setContextMenu(Menu.buildFromTemplate([{label:"فتح SALATI CONTROL",click:()=>win.show()},{label:"خروج",click:()=>{tray.destroy();app.quit();}}]));});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit();});
