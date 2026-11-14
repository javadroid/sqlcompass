import { app, BrowserWindow, shell, nativeTheme } from 'electron';
import { join } from 'path';
import * as fs from 'fs';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { registerConnectionIPC } from './ipc/connection.ipc';
import { registerTransferIPC } from './ipc/transfer.ipc';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  nativeTheme.themeSource = 'dark';

  const preloadPath = fs.existsSync(join(__dirname, '../preload/index.cjs'))
    ? join(__dirname, '../preload/index.cjs')
    : fs.existsSync(join(__dirname, '../preload/index.mjs'))
    ? join(__dirname, '../preload/index.mjs')
    : join(__dirname, '../preload/index.js');

  const iconPath = fs.existsSync(join(__dirname, '../../build/icon.png'))
    ? join(__dirname, '../../build/icon.png')
    : fs.existsSync(join(__dirname, '../build/icon.png'))
    ? join(__dirname, '../build/icon.png')
    : undefined;

  console.log('[Main] Preload path resolved to:', preloadPath, 'Exists:', fs.existsSync(preloadPath));

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: 'SQLCompass',
    icon: iconPath,
    backgroundColor: '#001e2b',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#001e2b',
      symbolColor: '#889397',
      height: 38
    },
    webPreferences: {
      preload: preloadPath,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.setAlwaysOnTop(true);
    mainWindow?.focus();
    setTimeout(() => {
      mainWindow?.setAlwaysOnTop(false);
    }, 200);
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  // Load renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.portfolio.sqlcompass');

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  // Register IPC services
  registerConnectionIPC();
  registerTransferIPC();

  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
