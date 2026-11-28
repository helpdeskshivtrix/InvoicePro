const {app,BrowserWindow}=require('electron'),path=require('path');
function win(){const w=new BrowserWindow({width:1280,height:820,webPreferences:{contextIsolation:true}});w.setMenuBarVisibility(false);w.loadFile(path.join(__dirname,'../www/index.html'))}
app.whenReady().then(win);app.on('window-all-closed',()=>app.quit());
