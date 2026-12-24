// Electron Masaüstü Uygulaması — Sılvıa Yönetim Paneli (Dörtyol Fen Lisesi · Sılvıa Studıo)
// Özellikler:
// - Terminal penceresi açmadan arka planda gömülü yerel sunucuyu otomatik başlatır
// - Sistem tepsisine (System Tray) küçülür; pencere kapatılsa bile yayın ve sunucu devam eder
// - Windows açılışında otomatik başlatma (kapatılıp açılabilir)
// - GitHub Releases otomatik güncelleme + bildirim ve indirme ilerleme penceresi
const { app, BrowserWindow, Tray, Menu, shell, nativeImage, dialog } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const PORT = Number(process.env.PORT || 4180);
const ADMIN_URL = `http://127.0.0.1:${PORT}/admin`;
const DISPLAY_URL = `http://127.0.0.1:${PORT}/display`;

let mainWindow = null;
let updateWindow = null;
let tray = null;
let serverProc = null;
let isQuitting = false;
let autoUpdaterRef = null;
let updateTimer = null;

// Tek örnek kilidi
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'public', 'branding', 'dortyol-fen-lisesi-logo.jpg'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function getAutoStart() {
  try {
    return app.getLoginItemSettings().openAtLogin;
  } catch {
    return false;
  }
}

function setAutoStart(enabled) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
    });
    return app.getLoginItemSettings().openAtLogin;
  } catch {
    return false;
  }
}

function showUpdateProgressWindow(version, percent, text) {
  const pct = Math.max(0, Math.min(100, Math.round(percent || 0)));
  const safeText = String(text || `v${version} indiriliyor...`)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  if (!updateWindow || updateWindow.isDestroyed()) {
    updateWindow = new BrowserWindow({
      width: 420,
      height: 170,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      title: 'Sılvıa Güncelleme',
      icon: getIconPath(),
      backgroundColor: '#0F172A',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      devTools: !app.isPackaged,
      },
    });
    updateWindow.setMenu(null);
    updateWindow.on('closed', () => {
      updateWindow = null;
    });
  }

  const html = `<!doctype html>
  <html lang="tr">
    <head>
      <meta charset="utf-8" />
      <style>
        body { margin:0; overflow:hidden; font-family: system-ui, -apple-system, sans-serif; background:#0F172A; color:#F8FAFC; padding:22px 24px; }
        h3 { margin:0 0 6px; font-size:16px; font-weight:600; }
        p { margin:0 0 16px; font-size:13px; color:#94A3B8; }
        .bar { width:100%; height:10px; background:#1E293B; border-radius:999px; overflow:hidden; }
        .fill { height:100%; width:${pct}%; background:linear-gradient(90deg,#38BDF8,#2563EB); transition:width .25s ease; }
        .pct { margin-top:8px; text-align:right; font-size:12px; color:#CBD5E1; font-variant-numeric:tabular-nums; }
      </style>
    </head>
    <body>
      <h3>Sılvıa Yönetim Paneli Güncelleniyor</h3>
      <p>${safeText}</p>
      <div class="bar"><div class="fill"></div></div>
      <div class="pct">%${pct}</div>
    </body>
  </html>`;

  updateWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setProgressBar(pct / 100);
  }
}

function closeUpdateProgressWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setProgressBar(-1);
  }
  if (updateWindow && !updateWindow.isDestroyed()) {
    updateWindow.close();
    updateWindow = null;
  }
}

function resolveServerEntry() {
  const packagedEntry = path.join(process.resourcesPath, 'server', 'dist', 'index.js');
  if (fs.existsSync(packagedEntry)) return packagedEntry;
  const devEntry = path.resolve(__dirname, '..', '..', 'server', 'dist', 'index.js');
  if (fs.existsSync(devEntry)) return devEntry;
  return null;
}

function waitForServer(timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const ping = () => {
      const req = http.get(`http://127.0.0.1:${PORT}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve(true);
          return;
        }
        retry();
      });
      req.on('error', retry);
      req.setTimeout(1000, () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - started >= timeoutMs) {
        reject(new Error('Yerel sunucu zamanında başlatılamadı.'));
        return;
      }
      setTimeout(ping, 250);
    };
    ping();
  });
}

async function ensureServerRunning() {
  try {
    await waitForServer(800);
    return;
  } catch {
    // Başlat
  }

  const entry = resolveServerEntry();
  if (!entry) {
    throw new Error('Sunucu dosyası bulunamadı (apps/server/dist/index.js). Önce "npm run build" çalıştırın.');
  }

  const dataDir = path.join(app.getPath('userData'), 'silvia-data');
  const uploadsDir = path.join(app.getPath('userData'), 'silvia-uploads');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  serverProc = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      PORT: String(PORT),
      SILVIA_DATA_DIR: dataDir,
      SILVIA_UPLOADS_DIR: uploadsDir,
    },
    windowsHide: true,
    stdio: 'ignore',
  });

  serverProc.on('exit', () => {
    serverProc = null;
  });

  await waitForServer(15000);
}

function initAutoUpdater(win) {
  if (!app.isPackaged) {
    return;
  }
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdaterRef = autoUpdater;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    let latestVersion = '';

    autoUpdater.on('update-available', (info) => {
      latestVersion = info.version;
      if (tray && process.platform === 'win32') {
        tray.displayBalloon({
          title: 'Yeni Güncelleme Bulundu',
          content: `Sılvıa Yönetim Paneli v${info.version} indiriliyor...`,
        });
      }
      showUpdateProgressWindow(info.version, 0, `Yeni sürüm (v${info.version}) bulundu, indirme başlıyor...`);
      win?.webContents.send('update:status', { status: 'available', version: info.version });
    });

    autoUpdater.on('download-progress', (progress) => {
      const pct = progress?.percent || 0;
      const mbDone = ((progress?.transferred || 0) / 1048576).toFixed(1);
      const mbTotal = ((progress?.total || 0) / 1048576).toFixed(1);
      showUpdateProgressWindow(
        latestVersion,
        pct,
        `İndiriliyor: ${mbDone} MB / ${mbTotal} MB`
      );
      win?.webContents.send('update:status', { status: 'downloading', version: latestVersion, percent: pct });
    });

    autoUpdater.on('update-downloaded', (info) => {
      showUpdateProgressWindow(
        info.version,
        100,
        `v${info.version} hazır! Otomatik kuruluyor ve yeniden başlatılıyor...`
      );
      win?.webContents.send('update:status', { status: 'downloaded', version: info.version });
      setTimeout(() => {
        isQuitting = true;
        autoUpdater.quitAndInstall(true, true);
      }, 2200);
    });

    autoUpdater.on('error', (err) => {
      closeUpdateProgressWindow();
      dialog.showErrorBox('G?ncelleme Hatas?', String(err?.message || err));
      console.warn('Güncelleme kontrolü başarısız:', err?.message);
      win?.webContents.send('update:status', { status: 'error', message: err?.message });
    });

    autoUpdater.checkForUpdates().catch(() => {});
    updateTimer = setInterval(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 6 * 60 * 60 * 1000);
  } catch (err) {
    console.warn('electron-updater yüklenemedi:', err?.message);
  }
}

async function manualCheckForUpdates() {
  if (!app.isPackaged || !autoUpdaterRef) {
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Güncelleme Kontrolü',
      message: `Mevcut sürüm: v${app.getVersion()}`,
      detail: 'Otomatik güncelleme yalnızca kurulu (.exe) sürümde çalışır.',
    });
    return;
  }
  try {
    const result = await autoUpdaterRef.checkForUpdates();
    if (!result || !result.updateInfo || result.updateInfo.version === app.getVersion()) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Güncelsiniz',
        message: `Sılvıa Yönetim Paneli güncel (v${app.getVersion()}).`,
      });
    }
  } catch (err) {
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Kontrol Başarısız',
      message: 'Güncelleme sunucusuna şu anda ulaşılamıyor.',
      detail: err?.message || 'İnternet bağlantınızı kontrol edip tekrar deneyin.',
    });
  }
}

function createTray() {
  const iconPath = getIconPath();
  const img = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  tray = new Tray(img);
  tray.setToolTip(`Sılvıa Yönetim Paneli v${app.getVersion()} · Dörtyol Fen Lisesi`);

  const menu = Menu.buildFromTemplate([
    {
      label: 'Yönetim Panelini Aç',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Akıllı Ekran Önizle (Tarayıcı)',
      click: () => shell.openExternal(DISPLAY_URL),
    },
    {
      label: 'Veri ve Medya Klasörünü Aç',
      click: () => shell.openPath(path.join(app.getPath('userData'), 'silvia-data')),
    },
    { type: 'separator' },
    {
      label: 'Windows Açılışında Otomatik Başlat',
      type: 'checkbox',
      checked: getAutoStart(),
      click: (menuItem) => {
        setAutoStart(menuItem.checked);
      },
    },
    {
      label: `Güncellemeleri Kontrol Et (v${app.getVersion()})`,
      click: () => manualCheckForUpdates(),
    },
    { type: 'separator' },
    {
      label: 'Sunucuyu ve Uygulamayı Kapat',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  const iconPath = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    title: 'Sılvıa Yönetim Paneli · Dörtyol Fen Lisesi',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#F8FAFC',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.setMenu(null);

  if (app.isPackaged) {
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('will-navigate', (event, url) => {
      const allowed = url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('file://');
      if (!allowed) event.preventDefault();
    });
    mainWindow.webContents.on('before-input-event', (event, input) => {
      const key = (input.key || '').toLowerCase();
      if (key === 'f12' || (input.control && input.shift && key === 'i')) {
        event.preventDefault();
      }
    });
  }

  mainWindow.loadURL(process.env.SILVIA_ADMIN_URL || ADMIN_URL);

  mainWindow.webContents.once('did-finish-load', () => {
    initAutoUpdater(mainWindow);
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
      if (tray && process.platform === 'win32') {
        tray.displayBalloon({
          title: 'Sılvıa Yönetim Paneli',
          content: 'Sunucu arka planda çalışmaya ve akıllı tahtalara yayın yapmaya devam ediyor.',
        });
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await ensureServerRunning();
    createTray();
    createWindow();
  } catch (err) {
    dialog.showErrorBox(
      'Sılvıa Yönetim Paneli Başlatılamadı',
      err?.message || 'Beklenmeyen bir hata oluştu.'
    );
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (updateTimer) {
    clearInterval(updateTimer);
    updateTimer = null;
  }
  closeUpdateProgressWindow();
  if (serverProc) {
    try {
      serverProc.kill();
    } catch {
      // ignore
    }
    serverProc = null;
  }
});

app.on('window-all-closed', () => {
  // Sistem tepsisinde çalışmaya devam et
});