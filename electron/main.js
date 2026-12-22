const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1120,
    minHeight: 760,
    backgroundColor: '#f5f5f7',
    autoHideMenuBar: true,
    title: 'IPTV Playlist Generator',
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
    },
  });

  // The window only ever shows the app; web links open in the system browser
  const openOutside = (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (event) => {
    if (event.url === win.webContents.getURL()) return; // reload
    event.preventDefault();
    openOutside(event.url);
  });

  win.loadFile(path.join(__dirname, '..', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
