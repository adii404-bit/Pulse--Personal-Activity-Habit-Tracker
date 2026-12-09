const { app, BrowserWindow, ipcMain, Menu, nativeTheme, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const APP_SCHEME = 'app';
const WWW_DIR = path.join(__dirname, '..', 'www');

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function getDataFilePath() {
  return path.join(app.getPath('userData'), 'pulse-data.json');
}

function getThemeFilePath() {
  return path.join(app.getPath('userData'), 'pulse-theme.json');
}

function readJsonSafe(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (err) {
    console.error(`Failed reading ${filePath}:`, err);
  }
  return null;
}

function writeJsonAtomic(filePath, data) {
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch (err) {
    console.error(`Failed writing ${filePath}:`, err);
    return false;
  }
}

let mainWindow = null;

function createWindow() {
  const savedThemeObj = readJsonSafe(getThemeFilePath());
  const savedTheme = savedThemeObj && savedThemeObj.theme;
  if (savedTheme === 'dark' || savedTheme === 'light') {
    nativeTheme.themeSource = savedTheme;
  }

  const isDark = nativeTheme.shouldUseDarkColors;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 420,
    minHeight: 620,
    title: 'Pulse',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    backgroundColor: isDark ? '#000000' : '#ffffff',
    show: false,
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(`${APP_SCHEME}://pulse/index.html`);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [{ type: 'separator' }, { role: 'front' }] : [{ role: 'close' }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  app.setName('Pulse');

  protocol.handle(APP_SCHEME, (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (!relPath || relPath === '/') relPath = '/index.html';
    const fullPath = path.normalize(path.join(WWW_DIR, relPath));
    if (!fullPath.startsWith(WWW_DIR)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(fullPath).toString());
  });

  ipcMain.handle('pulse:loadState', () => readJsonSafe(getDataFilePath()));
  ipcMain.handle('pulse:saveState', (_evt, state) => writeJsonAtomic(getDataFilePath(), state));
  ipcMain.handle('pulse:getDataPath', () => getDataFilePath());
  ipcMain.handle('pulse:loadTheme', () => {
    const obj = readJsonSafe(getThemeFilePath());
    return obj && (obj.theme === 'dark' || obj.theme === 'light') ? obj.theme : null;
  });
  ipcMain.handle('pulse:setTheme', (_evt, theme) => {
    if (theme === 'dark' || theme === 'light') {
      nativeTheme.themeSource = theme;
      writeJsonAtomic(getThemeFilePath(), { theme });
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setBackgroundColor(theme === 'dark' ? '#000000' : '#ffffff');
      }
    }
    return true;
  });

  buildAppMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
