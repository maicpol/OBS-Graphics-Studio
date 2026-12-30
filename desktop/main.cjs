const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let serverProc = null;
let mainWindow = null;

function startServer() {
  const serverEntry = path.resolve(__dirname, '../apps/server/dist/index.js');
  const dataDir = path.join(app.getPath('userData'), 'data');
  serverProc = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      HOST: '0.0.0.0',
      PORT: '3000',
      OGS_DATA_DIR: dataDir,
    },
    stdio: 'ignore',
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    backgroundColor: '#0a0d14',
    title: 'OBS Graphics Studio',
    webPreferences: {
      contextIsolation: true,
    },
  });
  setTimeout(() => {
    mainWindow.loadURL('http://localhost:3000');
  }, 1200);
}

app.whenReady().then(() => {
  startServer();
  createWindow();
});

app.on('window-all-closed', () => {
  if (serverProc) {
    try { serverProc.kill(); } catch {}
  }
  if (process.platform !== 'darwin') app.quit();
});
