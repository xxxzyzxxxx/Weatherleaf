// Weatherleaf · 桌面伴侣
// A frameless, transparent, always-on-top landscape window that holds the whole
// courtyard. Pixels outside the courtyard are click-through to the desktop.
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, powerMonitor, screen, session } = require('electron');
const { windowsLocation } = require('./windows-location.js');
const fs = require('fs');
const http = require('http');
const path = require('path');

const WEB_ROOT = path.join(__dirname, 'web');
const PREFERRED_PORT = 51740;
const WINDOW_SIZE = { initial: 640, min: 360, max: 920, step: 56 };
const DEFAULTS = { wideBounds: null, alwaysOnTop: true, openAtLogin: false, followLocation: true };
// On some Windows setups the default 'floating' level is refused outright (seen
// on an Insider build with security software running), while 'screen-saver'
// reliably puts the window in the top-most band. On Windows both mean HWND_TOPMOST.
const TOPMOST_LEVEL = 'screen-saver';

if (process.platform === 'win32') app.commandLine.appendSwitch('use-angle', 'gl');

const settings = loadSettings();
let win = null;
let windowWidth = null;
let tray = null;
let baseUrl = '';
let quitting = false;
// Lifecycle log for diagnosing a pet that fails to appear.
function log(message) {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'companion.log'), `${new Date().toISOString()} ${message}\n`);
  } catch {
    // Logging must never take the app down.
  }
}

process.on('uncaughtException', (error) => log(`uncaught ${error?.stack || error}`));
process.on('exit', (code) => log(`process exit ${code}`));
app.on('will-quit', () => log('will-quit'));
app.on('quit', (_event, code) => log(`quit ${code}`));
app.on('child-process-gone', (_event, details) => log(`child gone ${JSON.stringify(details)}`));
log(`start electron ${process.versions.electron} argv ${JSON.stringify(process.argv)}`);

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsPath(), 'utf8')) };
  } catch {
    return { ...DEFAULTS };
  }
}

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function saveSettings() {
  try {
    fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2));
  } catch {
    // Settings are a convenience; never block the app over them.
  }
}

// The web app is served from the bundled folder, exactly like start.ps1 does.
function startServer() {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.txt': 'text/plain; charset=utf-8',
  };
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    } catch {
      response.writeHead(400).end('Bad request');
      return;
    }
    const file = path.normalize(path.join(WEB_ROOT, pathname === '/' ? '/index.html' : pathname));
    const legal = file === WEB_ROOT || file.startsWith(WEB_ROOT + path.sep);
    if (!legal || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => {
    // A fixed port keeps the page origin stable from launch to launch, so the
    // weather cache saved by the page can serve as its offline fallback (and
    // saved cities survive). Fall back to any free port if it is taken.
    server.once('error', () => {
      server.once('error', () => resolve(''));
      server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
    });
    server.listen(PREFERRED_PORT, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

function companionUrl() {
  return baseUrl+'/?companion=1';
}

function heightFor(width) { return Math.round(width * 10 / 16); }

function fitWidth(width, area) {
  const { min, max } = WINDOW_SIZE;
  const aspect = 16 / 10;
  const available = Math.min(max, area.width - 16, Math.floor((area.height - 16) * aspect));
  return Math.round(Math.min(Math.max(width, min), available));
}

function visibleBounds() {
  const saved=settings.wideBounds;
  const area=(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))
    ? screen.getDisplayMatching(saved).workArea : screen.getPrimaryDisplay().workArea;
  const width=fitWidth(Number.isFinite(saved?.width) ? saved.width : WINDOW_SIZE.initial, area);
  const height=heightFor(width);
  if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)
      && saved.x>=area.x-40 && saved.y>=area.y-40
      && saved.x+width<=area.x+area.width+40 && saved.y+height<=area.y+area.height+40) {
    return {x:saved.x,y:saved.y,width,height};
  }
  return {x:area.x+area.width-width-24,y:area.y+area.height-height-32,width,height};
}

function persistBounds() {
  if (!win || win.isDestroyed()) return;
  const { x, y } = win.getBounds();
  settings.wideBounds = { x, y, width: windowWidth, height: heightFor(windowWidth) };
  saveSettings();
}

function createWindow() {
  const bounds = visibleBounds();
  windowWidth = bounds.width;
  win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: settings.alwaysOnTop,
    backgroundColor: '#00000000',
    title: 'Weatherleaf',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // The renderer only ever shows our own bundled page, so it gets no Node
      // and no way to navigate away.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false
    }
  });
  win.setAlwaysOnTop(settings.alwaysOnTop, TOPMOST_LEVEL);
  // Windows can drop the top-most state when the window is reshown or
  // refocused, so re-assert it on those events.
  const keepOnTop = () => {
    if (!settings.alwaysOnTop || !win || win.isDestroyed()) return;
    // Electron short-circuits a request for the level it already stores, and
    // Windows can refuse one that arrives while the window is still in the
    // background. Cycle the state so each call reaches the OS again.
    win.setAlwaysOnTop(false);
    win.setAlwaysOnTop(true, TOPMOST_LEVEL);
    log(`keepOnTop -> ${win.isAlwaysOnTop()}`);
  };
  win.on('show', keepOnTop);
  win.on('focus', keepOnTop);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(baseUrl)) event.preventDefault();
  });
  log(`window ${JSON.stringify(win.getBounds())} -> ${companionUrl()}`);
  win.webContents.on('did-start-loading', () => { dragOrigin = null; });
  win.webContents.setVisualZoomLevelLimits(1, 1);
  win.webContents.on('before-input-event', (event, input) => {
    if ((input.control || input.meta) && ['+', '=', '-', '0'].includes(input.key)) event.preventDefault();
  });
  win.webContents.on('did-finish-load', () => {
    win.webContents.setZoomFactor(1);
    log('page loaded');
  });
  win.webContents.on('did-fail-load', (_event, code, description) => log(`page failed ${code} ${description}`));
  win.webContents.on('render-process-gone', (_event, details) => log(`renderer gone ${JSON.stringify(details)}`));
  win.webContents.on('console-message', (_event, details) => {
    if (details.level === 'error') log(`page error ${details.message}`);
  });
  win.loadURL(companionUrl());

  // Re-assert once the native window and page exist: right after creation the
  // request can arrive before the window handle does.
  win.webContents.once('did-finish-load', () => {
    log('page did-finish-load');
    keepOnTop();
  });
  setTimeout(keepOnTop, 1500);

  // The page reports a right-click (no drag) as "open the menu". The browser's
  // own context-menu event would fire on right-button press and get in the
  // way of right-drag orbiting, so it is not used here.
  win.on('moved', persistBounds);

  // Closing hides the pet to the tray; only "退出" really quits.
  win.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      win.hide();
    }
  });
}

function toggleTop(checked) {
  settings.alwaysOnTop = checked;
  saveSettings();
  if (win) win.setAlwaysOnTop(checked, TOPMOST_LEVEL);
  refreshTrayMenu();
}

function showMenu() {
  // A widget menu stays short: what people actually change.
  Menu.buildFromTemplate([
    { label: '更换城市…', click: () => win?.webContents.send('companion:command', 'search') },
    {
      label: '自动跟随城市', type: 'checkbox', checked: settings.followLocation,
      click: (item) => {
        settings.followLocation = item.checked;
        saveSettings();
        win?.webContents.send('companion:command', 'follow-location', item.checked);
      }
    },
    { label: '置顶显示', type: 'checkbox', checked: settings.alwaysOnTop, click: (item) => toggleTop(item.checked) },
    {
      label: '开机自动启动',
      type: 'checkbox',
      checked: settings.openAtLogin,
      click: (item) => {
        settings.openAtLogin = item.checked;
        saveSettings();
        app.setLoginItemSettings({ openAtLogin: item.checked, path: process.execPath });
      }
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]).popup({ window: win });
}

function showPet() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Weatherleaf · 桌面伴侣');
  tray.on('click', showPet);
  refreshTrayMenu();
}

function refreshTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示伴侣', click: showPet },
    { label: '隐藏', click: () => win?.hide() },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]));
}

let hitShape = null;
let dragOrigin = null;
let ignoring = false;

function setClickThrough(ignore) {
  ignoring = Boolean(ignore);
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(ignoring, { forward: true });
}

ipcMain.on('companion:click-through', (_event, ignore) => setClickThrough(ignore));
ipcMain.on('companion:hit-shape', (_event, shape) => {
  if (shape && Number.isFinite(shape.x) && Number.isFinite(shape.width)) hitShape = shape;
});

// While the window is click-through the page may get no mouse events at all,
// so poll the global cursor and lift click-through ourselves when it enters
// the courtyard. Afterwards real mouse events take over again.
function insideHitShape(x, y) {
  if (!hitShape) return false;
  const insideX = x >= hitShape.x && x <= hitShape.x + hitShape.width;
  const insideY = y >= hitShape.y && y <= hitShape.y + hitShape.height;
  if (!insideX || !insideY || hitShape.kind === 'rect') return insideX && insideY;
  if (hitShape.kind === 'cut-corner') {
    const px=x-hitShape.x, py=y-hitShape.y;
    return Math.min(px,hitShape.width-px)+Math.min(py,hitShape.height-py)>=hitShape.corner;
  }
  const nx = (x - (hitShape.x + hitShape.width / 2)) / (hitShape.width / 2);
  const ny = (y - (hitShape.y + hitShape.height / 2)) / (hitShape.height / 2);
  return nx * nx + ny * ny <= 1;
}

setInterval(() => {
  if (!ignoring || !win || win.isDestroyed() || !win.isVisible()) return;
  const point = screen.getCursorScreenPoint();
  const bounds = win.getBounds();
  const scale = win.webContents.getZoomFactor() || 1;
  const x = (point.x - bounds.x) / scale;
  const y = (point.y - bounds.y) / scale;
  if (insideHitShape(x, y)) {
    setClickThrough(false);
    win.webContents.send('companion:command', 'pointer-enter', { x, y });
  }
}, 80);

ipcMain.on('companion:report', (_event, data) => {
  if (tray && data && data.label) tray.setToolTip(`Weatherleaf · ${data.label}`);
});

ipcMain.on('companion:menu', () => showMenu());

function isCompanionPage(event) {
  return win && !win.isDestroyed() && event.sender === win.webContents
    && event.senderFrame === win.webContents.mainFrame && event.senderFrame.url.startsWith(baseUrl + '/');
}

ipcMain.handle('companion:follow-location', (event) => isCompanionPage(event) && settings.followLocation);
ipcMain.on('companion:manual-city', (event) => {
  if (!isCompanionPage(event) || !settings.followLocation) return;
  settings.followLocation = false;
  saveSettings();
});

let pendingLocation = null;
ipcMain.handle('companion:position', async (event) => {
  if (!isCompanionPage(event) || !settings.followLocation) return null;
  pendingLocation ??= windowsLocation().finally(() => { pendingLocation = null; });
  const position = await pendingLocation;
  return settings.followLocation && isCompanionPage(event) ? position : null;
});

ipcMain.on('companion:resize-step', (event, direction, anchorX, anchorY) => {
  if (!win || win.isDestroyed() || event.sender !== win.webContents || dragOrigin) return;
  if (direction !== 1 && direction !== -1) return;
  if (![anchorX, anchorY].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) return;

  const old = win.getBounds();
  const area = screen.getDisplayMatching(old).workArea;
  const width = fitWidth(windowWidth + direction * WINDOW_SIZE.step, area);
  const height = heightFor(width);
  if (width === windowWidth) return;
  const place = (value, min, max) => Math.round(Math.min(max, Math.max(min, value)));
  const x = place(old.x + (old.width - width) * anchorX, area.x, area.x + area.width - width);
  const y = place(old.y + (old.height - height) * anchorY, area.y, area.y + area.height - height);
  windowWidth = width;
  win.setBounds({ x, y, width, height });
  persistBounds();
});

ipcMain.on('companion:drag', (event, phase, dx, dy) => {
  if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
  if (phase === 'start') {
    dragOrigin = win.getPosition();
  } else if (phase === 'move' && dragOrigin && Number.isFinite(dx) && Number.isFinite(dy)) {
    const x = Math.round(dragOrigin[0] + dx);
    const y = Math.round(dragOrigin[1] + dy);
    const [currentX, currentY] = win.getPosition();
    if (x !== currentX || y !== currentY) {
      win.setBounds({ x, y, width: windowWidth, height: heightFor(windowWidth) });
    }
  } else if (phase === 'end') {
    dragOrigin = null;
  }
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showPet);
  app.on('before-quit', () => {
    quitting = true;
  });
  // The pet lives in the tray, so closing its window must not end the app.
  app.on('window-all-closed', () => {});
  app.on('activate', showPet);

  app.whenReady().then(async () => {
    // The only permission the web app asks for is the optional "use my location".
    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => (
      callback(permission === 'geolocation')
    ));
    // Verification hook: route weather requests to a local fixture server so
    // the checks do not depend on the live API being reachable.
    const fixture = process.argv.find((arg) => arg.startsWith('--weather-origin='));
    if (fixture) {
      const origin = fixture.slice('--weather-origin='.length);
      const routes = [
        ['https://api.open-meteo.com/v1/forecast', `${origin}/forecast`],
        ['https://geocoding-api.open-meteo.com/v1/search', `${origin}/geocode`]
      ];
      session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
        const route = routes.find(([prefix]) => details.url.startsWith(prefix));
        callback(route ? { redirectURL: route[1] + details.url.slice(route[0].length) } : {});
      });
    }
    baseUrl = process.env.YIFANG_URL || await startServer();
    if (!baseUrl) {
      log('could not start the local server');
      app.quit();
      return;
    }
    createWindow();
    createTray();
    powerMonitor.on('resume', () => {
      if (settings.followLocation && win && !win.isDestroyed()) {
        win.webContents.send('companion:command', 'locate');
      }
    });
    app.setLoginItemSettings({ openAtLogin: settings.openAtLogin, path: process.execPath });
  });
}
