const { app, BrowserWindow, shell, Menu, Tray, ipcMain, globalShortcut, nativeImage, screen } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

app.setName('NEXUS MEDIA');
if (process.platform === 'win32') {
  app.setAppUserModelId('app.nexusmedia.desktop');
}

// Fixed loopback port so IndexedDB, OPFS, and localStorage persist across restarts.
const PREFERRED_PORT = 41783;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PRELOAD_PATH = path.join(__dirname, 'preload.cjs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

let server = null;
let appBaseUrl = '';
let mainWindow = null;
let miniWindow = null;
let tray = null;
let isQuitting = false;
const IS_WAYLAND =
  process.platform === 'linux' &&
  (process.env.XDG_SESSION_TYPE === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY));

const FLOAT_MODE_SIZES = {
  compact: { width: 360, height: 108 },
  expanded: { width: 420, height: 274 },
  immersive: { width: 440, height: 432 },
};

const VALID_FLOAT_MODES = new Set(['compact', 'expanded', 'immersive']);
const VALID_AUTO_OPEN_MODES = new Set(['off', 'minimized', 'background', 'always']);
const VALID_FLOAT_THEMES = new Set(['dark-romance', 'obsidian', 'purple-night', 'graphite']);
const VALID_MEDIA_ACTIONS = new Set([
  'play',
  'pause',
  'toggle',
  'next',
  'prev',
  'seek',
  'volume',
  'favorite',
  'shuffle',
  'repeat',
  'stop',
]);
const VALID_REPEAT_MODES = new Set(['off', 'all', 'one']);

function isSameAppOrigin(rawUrl) {
  if (!rawUrl || !appBaseUrl) return false;
  try {
    return new URL(rawUrl).origin === new URL(appBaseUrl).origin;
  } catch {
    return false;
  }
}

function isSafeExternalHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizePlaybackState(partial, base = latestPlaybackState) {
  if (!partial || typeof partial !== 'object') return base;
  const next = { ...base };
  if (typeof partial.title === 'string') next.title = partial.title.slice(0, 200);
  if (typeof partial.artist === 'string') next.artist = partial.artist.slice(0, 200);
  if (typeof partial.album === 'string') next.album = partial.album.slice(0, 200);
  if (typeof partial.coverUrl === 'string') {
    const raw = partial.coverUrl.trim();
    if (
      !raw ||
      raw.startsWith('blob:') ||
      raw.startsWith('data:image/') ||
      raw.startsWith('/') ||
      isSafeExternalHttpUrl(raw)
    ) {
      next.coverUrl = raw.slice(0, 2048);
    }
  }
  if (typeof partial.isPlaying === 'boolean') next.isPlaying = partial.isPlaying;
  if (typeof partial.isFavorite === 'boolean') next.isFavorite = partial.isFavorite;
  if (typeof partial.shuffle === 'boolean') next.shuffle = partial.shuffle;
  if (typeof partial.repeat === 'string' && VALID_REPEAT_MODES.has(partial.repeat)) {
    next.repeat = partial.repeat;
  }
  if (typeof partial.volume === 'number' && Number.isFinite(partial.volume)) {
    next.volume = Math.max(0, Math.min(1, partial.volume));
  }
  if (typeof partial.positionSec === 'number' && Number.isFinite(partial.positionSec)) {
    next.positionSec = Math.max(0, partial.positionSec);
  }
  if (typeof partial.durationSec === 'number' && Number.isFinite(partial.durationSec)) {
    next.durationSec = Math.max(0, partial.durationSec);
  }
  return next;
}

let miniManuallyClosed = false;

let latestPlaybackState = {
  title: 'NEXUS MEDIA',
  artist: '',
  album: '',
  coverUrl: '',
  isPlaying: false,
  isFavorite: false,
  volume: 0.85,
  shuffle: false,
  repeat: 'off',
  positionSec: 0,
  durationSec: 0,
};

let desktopSettings = {
  alwaysOnTop: true,
  borderless: false,
  opacity: 0.94,
  keepAliveOnClose: true,
  startMinimized: false,
  autoOpenMiniOnPlay: false,
  autoOpenMode: 'off',
  floatMode: 'expanded',
  floatTheme: 'dark-romance',
  floatGlowIntensity: 65,
  floatShowVisualizer: false,
  floatShowVolume: true,
  floatShowFavorite: true,
  floatShowAlbum: true,
  shortcut: 'CommandOrControl+Shift+M',
  isWayland: IS_WAYLAND,
};

let windowState = {
  mainBounds: null,
  mainMaximized: false,
  miniBounds: null,
};

function sanitizeDesktopSettings(partial, base = desktopSettings) {
  if (!partial || typeof partial !== 'object') return { ...base, isWayland: IS_WAYLAND };
  const next = { ...base };
  if (typeof partial.alwaysOnTop === 'boolean') next.alwaysOnTop = partial.alwaysOnTop;
  if (typeof partial.borderless === 'boolean') next.borderless = partial.borderless;
  if (typeof partial.keepAliveOnClose === 'boolean') next.keepAliveOnClose = partial.keepAliveOnClose;
  if (typeof partial.startMinimized === 'boolean') next.startMinimized = partial.startMinimized;
  if (typeof partial.autoOpenMiniOnPlay === 'boolean') {
    next.autoOpenMiniOnPlay = partial.autoOpenMiniOnPlay;
    if (partial.autoOpenMiniOnPlay && !partial.autoOpenMode && next.autoOpenMode === 'off') {
      next.autoOpenMode = 'always';
    }
  }
  if (typeof partial.autoOpenMode === 'string' && VALID_AUTO_OPEN_MODES.has(partial.autoOpenMode)) {
    next.autoOpenMode = partial.autoOpenMode;
    next.autoOpenMiniOnPlay = partial.autoOpenMode === 'always';
  }
  if (typeof partial.floatMode === 'string' && VALID_FLOAT_MODES.has(partial.floatMode)) {
    next.floatMode = partial.floatMode;
    next.borderless = partial.floatMode === 'compact';
  }
  if (typeof partial.floatTheme === 'string' && VALID_FLOAT_THEMES.has(partial.floatTheme)) {
    next.floatTheme = partial.floatTheme;
  }
  if (typeof partial.floatGlowIntensity === 'number' && Number.isFinite(partial.floatGlowIntensity)) {
    next.floatGlowIntensity = Math.max(0, Math.min(100, Math.round(partial.floatGlowIntensity)));
  }
  if (typeof partial.floatShowVisualizer === 'boolean') next.floatShowVisualizer = partial.floatShowVisualizer;
  if (typeof partial.floatShowVolume === 'boolean') next.floatShowVolume = partial.floatShowVolume;
  if (typeof partial.floatShowFavorite === 'boolean') next.floatShowFavorite = partial.floatShowFavorite;
  if (typeof partial.floatShowAlbum === 'boolean') next.floatShowAlbum = partial.floatShowAlbum;
  if (typeof partial.opacity === 'number' && Number.isFinite(partial.opacity)) {
    next.opacity = Math.max(0.45, Math.min(1, partial.opacity));
  }
  if (typeof partial.shortcut === 'string' && partial.shortcut.trim().length <= 48) {
    next.shortcut = partial.shortcut.trim() || 'CommandOrControl+Shift+M';
  }
  next.isWayland = IS_WAYLAND;
  return next;
}

function isBoundsVisible(bounds) {
  if (!bounds || typeof bounds.x !== 'number' || typeof bounds.y !== 'number') return false;
  if (typeof bounds.width !== 'number' || typeof bounds.height !== 'number') return false;
  try {
    return screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return (
        bounds.x < a.x + a.width - 60 &&
        bounds.x + bounds.width > a.x + 60 &&
        bounds.y < a.y + a.height - 40 &&
        bounds.y + bounds.height > a.y + 40
      );
    });
  } catch {
    return false;
  }
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'nexus-desktop-config.json');
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'nexus-window-state.json');
}

function loadDesktopConfig() {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      desktopSettings = sanitizeDesktopSettings(parsed, desktopSettings);
    }
  } catch {
    // Use defaults
  }
  try {
    const sp = getWindowStatePath();
    if (fs.existsSync(sp)) {
      const parsed = JSON.parse(fs.readFileSync(sp, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        windowState = {
          mainBounds: parsed.mainBounds || null,
          mainMaximized: Boolean(parsed.mainMaximized),
          miniBounds: parsed.miniBounds || null,
        };
      }
    }
  } catch {
    // Use defaults
  }
}

function saveDesktopConfig() {
  try {
    fs.writeFileSync(getConfigPath(), JSON.stringify(desktopSettings, null, 2), 'utf8');
  } catch {
    // Ignore restricted disk
  }
}

function saveWindowState() {
  try {
    fs.writeFileSync(getWindowStatePath(), JSON.stringify(windowState, null, 2), 'utf8');
  } catch {
    // Ignore restricted disk
  }
}

function resolveIconPath() {
  const iconCandidates = process.platform === 'win32'
    ? [
        path.join(__dirname, 'icon.ico'),
        path.join(DIST_DIR, 'pwa-512x512.png'),
        path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
      ]
    : [
        path.join(DIST_DIR, 'pwa-512x512.png'),
        path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
      ];
  return iconCandidates.find((p) => fs.existsSync(p));
}

function resolveSafeDistFile(urlPath) {
  let clean;
  try {
    clean = decodeURIComponent((urlPath || '/').split('?')[0]);
  } catch {
    return { status: 400, filePath: null };
  }
  if (clean.includes('\0')) {
    return { status: 403, filePath: null };
  }
  const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
  const full = path.resolve(DIST_DIR, rel);
  const safePrefix = DIST_DIR.endsWith(path.sep) ? DIST_DIR : `${DIST_DIR}${path.sep}`;
  if (full !== DIST_DIR && !full.startsWith(safePrefix)) {
    return { status: 403, filePath: null };
  }
  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    return { status: 200, filePath: full };
  }
  if (!path.extname(rel)) {
    return { status: 200, filePath: path.join(DIST_DIR, 'index.html') };
  }
  return { status: 404, filePath: null };
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const method = String(req.method || 'GET').toUpperCase();
        if (method !== 'GET' && method !== 'HEAD') {
          res.writeHead(405, {
            'Content-Type': 'text/plain; charset=utf-8',
            Allow: 'GET, HEAD',
          });
          res.end('Method Not Allowed');
          return;
        }
        const resolved = resolveSafeDistFile(req.url || '/');
        if (!resolved.filePath) {
          res.writeHead(resolved.status, {
            'Content-Type': 'text/plain; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(resolved.status === 403 ? 'Forbidden' : resolved.status === 400 ? 'Bad Request' : 'Not Found');
          return;
        }
        const filePath = resolved.filePath;
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Referrer-Policy': 'no-referrer',
        });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });

    srv.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        srv.listen(0, '127.0.0.1');
      } else {
        reject(err);
      }
    });

    srv.on('listening', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : PREFERRED_PORT;
      server = srv;
      resolve(`http://127.0.0.1:${port}`);
    });

    srv.listen(PREFERRED_PORT, '127.0.0.1');
  });
}

function broadcastDesktopSettings() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('nexus:desktop-settings', desktopSettings);
  }
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.webContents.send('nexus:desktop-settings', desktopSettings);
  }
}

function getDefaultMiniBounds(mode = desktopSettings.floatMode || 'expanded') {
  const size = FLOAT_MODE_SIZES[mode] || FLOAT_MODE_SIZES.expanded;
  try {
    const wa = screen.getPrimaryDisplay().workArea;
    return {
      x: Math.round(wa.x + wa.width - size.width - 28),
      y: Math.round(wa.y + wa.height - size.height - 28),
      width: size.width,
      height: size.height,
    };
  } catch {
    return { x: undefined, y: undefined, width: size.width, height: size.height };
  }
}

function createMiniPlayerWindow(opts = {}) {
  const inactive = Boolean(opts.inactive);
  if (!inactive) miniManuallyClosed = false;

  if (miniWindow && !miniWindow.isDestroyed()) {
    if (inactive) {
      if (typeof miniWindow.showInactive === 'function') miniWindow.showInactive();
      else miniWindow.show();
    } else {
      miniWindow.show();
      miniWindow.focus();
    }
    return miniWindow;
  }

  const iconPath = resolveIconPath();
  const mode = VALID_FLOAT_MODES.has(desktopSettings.floatMode) ? desktopSettings.floatMode : 'expanded';
  const modeSize = FLOAT_MODE_SIZES[mode];
  const savedMini = isBoundsVisible(windowState.miniBounds) ? windowState.miniBounds : getDefaultMiniBounds(mode);

  const win = new BrowserWindow({
    x: savedMini.x,
    y: savedMini.y,
    width: modeSize.width,
    height: modeSize.height,
    minWidth: 300,
    minHeight: 96,
    maxWidth: 640,
    maxHeight: 560,
    frame: false,
    transparent: true,
    alwaysOnTop: Boolean(desktopSettings.alwaysOnTop),
    skipTaskbar: false,
    resizable: true,
    maximizable: false,
    backgroundColor: '#00000000',
    title: 'NEXUS FLOAT PLAYER',
    icon: iconPath,
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const clampedOpacity = Math.max(0.45, Math.min(1, Number(desktopSettings.opacity) || 0.94));
  win.setOpacity(clampedOpacity);

  win.once('ready-to-show', () => {
    if (inactive && typeof win.showInactive === 'function') {
      win.showInactive();
    } else {
      win.show();
    }
    win.webContents.send('nexus:playback-state', latestPlaybackState);
    win.webContents.send('nexus:desktop-settings', desktopSettings);
  });

  const persistMiniBounds = () => {
    if (!win.isDestroyed()) {
      windowState.miniBounds = win.getBounds();
      saveWindowState();
    }
  };
  win.on('moved', persistMiniBounds);
  win.on('resized', persistMiniBounds);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalHttpUrl(url) && !isSameAppOrigin(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!isSameAppOrigin(url)) {
      event.preventDefault();
      if (isSafeExternalHttpUrl(url)) {
        void shell.openExternal(url);
      }
    }
  });

  win.on('closed', () => {
    miniWindow = null;
  });

  void win.loadURL(`${appBaseUrl}/?mode=mini-player`);
  miniWindow = win;
  return win;
}

function maybeSmartOpenMini(reason) {
  if (miniManuallyClosed || !latestPlaybackState.isPlaying) return;
  const mode = desktopSettings.autoOpenMode || (desktopSettings.autoOpenMiniOnPlay ? 'always' : 'off');
  if (mode === 'off') return;
  if (mode === 'minimized' && reason !== 'minimized') return;
  if (mode === 'background' && reason !== 'background' && reason !== 'minimized') return;
  if (mode === 'always' || mode === reason || (mode === 'background' && reason === 'minimized')) {
    createMiniPlayerWindow({ inactive: true });
  }
}

function toggleMiniPlayer() {
  if (miniWindow && !miniWindow.isDestroyed() && miniWindow.isVisible()) {
    miniManuallyClosed = true;
    miniWindow.hide();
  } else if (miniWindow && !miniWindow.isDestroyed()) {
    miniManuallyClosed = false;
    miniWindow.show();
    miniWindow.focus();
  } else {
    miniManuallyClosed = false;
    createMiniPlayerWindow({ inactive: false });
  }
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendActionToMain(action, value) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('nexus:media-action', { action, value });
  }
}

function refreshTrayMenu() {
  if (!tray) return;
  const trackLabel = latestPlaybackState.title
    ? `${latestPlaybackState.isPlaying ? '▶ ' : '⏸ '}${latestPlaybackState.title.slice(0, 32)}`
    : 'NEXUS MEDIA';
  const menu = Menu.buildFromTemplate([
    { label: trackLabel, enabled: false },
    { type: 'separator' },
    { label: latestPlaybackState.isPlaying ? 'Pausar' : 'Reproduzir', click: () => sendActionToMain('toggle') },
    { label: 'Próxima faixa', click: () => sendActionToMain('next') },
    { label: 'Faixa anterior', click: () => sendActionToMain('prev') },
    { type: 'separator' },
    { label: 'Mostrar / Ocultar Mini Player', click: () => toggleMiniPlayer() },
    { label: 'Abrir NEXUS MEDIA', click: () => focusMainWindow() },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function setupTray() {
  const iconPath = resolveIconPath();
  if (!iconPath) return;
  try {
    const img = nativeImage.createFromPath(iconPath);
    tray = new Tray(process.platform === 'darwin' ? img.resize({ width: 18, height: 18 }) : img);
    tray.setToolTip('NEXUS MEDIA');
    tray.on('double-click', () => focusMainWindow());
    refreshTrayMenu();
  } catch {
    tray = null;
  }
}

function registerShortcuts() {
  try {
    globalShortcut.unregisterAll();
    const accel = desktopSettings.shortcut || 'CommandOrControl+Shift+M';
    globalShortcut.register(accel, () => toggleMiniPlayer());
  } catch {
    // Ignore shortcut conflict with OS
  }
}

function registerIpcHandlers() {
  ipcMain.handle('nexus:get-version', () => app.getVersion());
  ipcMain.handle('nexus:get-desktop-settings', () => desktopSettings);
  ipcMain.handle('nexus:focus-main', () => {
    focusMainWindow();
    return true;
  });
  ipcMain.handle('nexus:mini-open', () => {
    miniManuallyClosed = false;
    createMiniPlayerWindow({ inactive: false });
    return true;
  });
  ipcMain.handle('nexus:mini-close', () => {
    miniManuallyClosed = true;
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.close();
    return true;
  });
  ipcMain.handle('nexus:mini-toggle', () => {
    toggleMiniPlayer();
    return Boolean(miniWindow && !miniWindow.isDestroyed() && miniWindow.isVisible());
  });
  ipcMain.handle('nexus:mini-pin', (_evt, enabled) => {
    desktopSettings.alwaysOnTop = Boolean(enabled);
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.setAlwaysOnTop(desktopSettings.alwaysOnTop);
    saveDesktopConfig();
    broadcastDesktopSettings();
    return desktopSettings.alwaysOnTop;
  });
  ipcMain.handle('nexus:mini-borderless', (_evt, borderless) => {
    desktopSettings.borderless = Boolean(borderless);
    desktopSettings.floatMode = borderless ? 'compact' : 'expanded';
    const size = FLOAT_MODE_SIZES[desktopSettings.floatMode];
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.setSize(size.width, size.height);
    }
    saveDesktopConfig();
    broadcastDesktopSettings();
    return desktopSettings.borderless;
  });
  ipcMain.handle('nexus:mini-set-mode', (_evt, rawMode) => {
    const mode = VALID_FLOAT_MODES.has(rawMode) ? rawMode : 'expanded';
    desktopSettings.floatMode = mode;
    desktopSettings.borderless = mode === 'compact';
    const size = FLOAT_MODE_SIZES[mode];
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.setSize(size.width, size.height);
    }
    saveDesktopConfig();
    broadcastDesktopSettings();
    return mode;
  });
  ipcMain.handle('nexus:mini-reset-position', () => {
    const mode = VALID_FLOAT_MODES.has(desktopSettings.floatMode) ? desktopSettings.floatMode : 'expanded';
    const defaults = getDefaultMiniBounds(mode);
    windowState.miniBounds = defaults;
    saveWindowState();
    if (miniWindow && !miniWindow.isDestroyed() && typeof defaults.x === 'number' && typeof defaults.y === 'number') {
      miniWindow.setBounds(defaults);
    }
    return true;
  });
  ipcMain.handle('nexus:mini-opacity', (_evt, opacity) => {
    const val = Math.max(0.45, Math.min(1, Number(opacity) || 0.94));
    desktopSettings.opacity = val;
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.setOpacity(val);
    saveDesktopConfig();
    broadcastDesktopSettings();
    return val;
  });
  ipcMain.handle('nexus:update-desktop-settings', (_evt, partial) => {
    if (!partial || typeof partial !== 'object') return desktopSettings;
    desktopSettings = sanitizeDesktopSettings(partial, desktopSettings);
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.setAlwaysOnTop(Boolean(desktopSettings.alwaysOnTop));
      miniWindow.setOpacity(desktopSettings.opacity);
      const size = FLOAT_MODE_SIZES[desktopSettings.floatMode || 'expanded'];
      if (partial.floatMode && size) {
        miniWindow.setSize(size.width, size.height);
      }
    }
    saveDesktopConfig();
    registerShortcuts();
    broadcastDesktopSettings();
    return desktopSettings;
  });

  ipcMain.on('nexus:playback-state', (_evt, state) => {
    if (!state || typeof state !== 'object') return;
    const wasPlaying = latestPlaybackState.isPlaying;
    const prevTitle = latestPlaybackState.title;
    latestPlaybackState = sanitizePlaybackState(state, latestPlaybackState);
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.webContents.send('nexus:playback-state', latestPlaybackState);
    }
    if (!wasPlaying && latestPlaybackState.isPlaying) {
      if (latestPlaybackState.title !== prevTitle) {
        miniManuallyClosed = false;
      }
      maybeSmartOpenMini('always');
    }
    refreshTrayMenu();
  });

  ipcMain.on('nexus:media-action', (_evt, payload) => {
    if (!payload || typeof payload.action !== 'string' || !VALID_MEDIA_ACTIONS.has(payload.action)) return;
    const safeVal =
      typeof payload.value === 'number' && Number.isFinite(payload.value)
        ? payload.value
        : typeof payload.value === 'boolean'
          ? payload.value
          : typeof payload.value === 'string'
            ? payload.value.slice(0, 64)
            : undefined;
    sendActionToMain(payload.action, safeVal);
  });
}

function createMainWindow() {
  Menu.setApplicationMenu(null);
  const iconPath = resolveIconPath();

  const savedMain = isBoundsVisible(windowState.mainBounds) ? windowState.mainBounds : null;
  const win = new BrowserWindow({
    x: savedMain ? savedMain.x : undefined,
    y: savedMain ? savedMain.y : undefined,
    width: savedMain ? Math.max(900, savedMain.width) : 1280,
    height: savedMain ? Math.max(600, savedMain.height) : 820,
    minWidth: 900,
    minHeight: 600,
    title: 'NEXUS MEDIA',
    backgroundColor: '#050508',
    autoHideMenuBar: true,
    icon: iconPath,
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const persistMainBounds = () => {
    if (win.isDestroyed()) return;
    windowState.mainMaximized = win.isMaximized();
    if (!win.isMaximized() && !win.isMinimized()) {
      windowState.mainBounds = win.getBounds();
    }
    saveWindowState();
  };
  win.on('resize', persistMainBounds);
  win.on('move', persistMainBounds);
  win.on('maximize', persistMainBounds);
  win.on('unmaximize', persistMainBounds);

  win.on('minimize', () => {
    maybeSmartOpenMini('minimized');
  });
  win.on('blur', () => {
    if (!win.isDestroyed() && !win.isFocused()) {
      maybeSmartOpenMini('background');
    }
  });

  win.once('ready-to-show', () => {
    if (windowState.mainMaximized) {
      win.maximize();
    }
    if (!desktopSettings.startMinimized) {
      win.show();
    } else if (!miniWindow) {
      createMiniPlayerWindow({ inactive: true });
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    if (details.reason !== 'clean-exit' && !isQuitting && !win.isDestroyed()) {
      setTimeout(() => {
        if (!win.isDestroyed() && appBaseUrl) {
          void win.loadURL(appBaseUrl);
        }
      }, 600);
    }
  });

  win.webContents.on('did-fail-load', (_event, errorCode, _desc, _url, isMainFrame) => {
    if (isMainFrame && errorCode !== -3 && !isQuitting && !win.isDestroyed()) {
      setTimeout(() => {
        if (!win.isDestroyed() && appBaseUrl) {
          void win.loadURL(appBaseUrl);
        }
      }, 800);
    }
  });

  win.on('close', (event) => {
    persistMainBounds();
    if (!isQuitting && desktopSettings.keepAliveOnClose && tray) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    mainWindow = null;
    if (miniWindow && !miniWindow.isDestroyed() && isQuitting) {
      miniWindow.close();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSameAppOrigin(url)) {
      return { action: 'allow' };
    }
    if (isSafeExternalHttpUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!isSameAppOrigin(url)) {
      event.preventDefault();
      if (isSafeExternalHttpUrl(url)) {
        void shell.openExternal(url);
      }
    }
  });

  void win.loadURL(appBaseUrl);
  mainWindow = win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    focusMainWindow();
  });

  app.whenReady().then(async () => {
    loadDesktopConfig();
    appBaseUrl = await startStaticServer();
    registerIpcHandlers();
    createMainWindow();
    setupTray();
    registerShortcuts();

    app.on('activate', () => {
      focusMainWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
    if (server) {
      server.close();
      server = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && (!tray || isQuitting)) {
      app.quit();
    }
  });
}
