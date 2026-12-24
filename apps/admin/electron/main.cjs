// Electron Masaüstü Uygulaması — Silvia Yönetim Paneli (Dörtyol Fen Lisesi · Silvia Studio)
// Özellikler:
// - Terminal penceresi açmadan arka planda gömülü yerel sunucuyu otomatik başlatır
// - Sistem tepsisine (System Tray) küçülür; pencere kapatılsa bile yayın ve sunucu devam eder
// - Tek örnek kilidi (Single Instance Lock)
// - GitHub Releases otomatik güncelleme (electron-updater, yalnızca paketlenmiş sürümde)
const { app, BrowserWindow, Tray, Menu, shell, nativeImage, dialog } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const PORT = Number(process.env.PORT || 4180);
const ADMIN_URL = `http://127.0.0.1:${PORT}/admin`;
const DISPLAY_URL = `http://127.0.0.1:${PORT}/display`;

let mainWindow = null;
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

function resolveServerEntry() {
  // Paketlenmiş (electron-builder extraResources) yolu
  const packagedEntry = path.join(process.resourcesPath, 'server', 'dist', 'index.js');
  if (fs.existsSync(packagedEntry)) return packagedEntry;
  // Geliştirme / monorepo yolu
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
  // Zaten çalışıyorsa yeniden başlatma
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

  // Terminal açmadan Electron'ın kendi Node runtime'ı ile arka planda çalıştır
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

    autoUpdater.on('update-available', (info) => {
      if (tray && process.platform === 'win32') {
        tray.displayBalloon({
          title: 'Yeni Güncelleme Bulundu',
          content: `Silvia Yönetim Paneli v${info.version} arka planda indiriliyor...`,
        });
      }
      win?.webContents.send('update:status', { status: 'available', version: info.version });
    });

    autoUpdater.on('update-downloaded', async (info) => {
      win?.webContents.send('update:status', { status: 'downloaded', version: info.version });
      const result = await dialog.showMessageBox(win, {
        type: 'info',
        title: 'Güncelleme Hazır',
        message: `Silvia Yönetim Paneli v${info.version} indirildi.`,
        detail: 'Değişikliklerin geçerli olması için uygulama yeniden başlatılsın mı?',
        buttons: ['Şimdi Kur ve Yeniden Başlat', 'Sonra'],
        defaultId: 0,
        cancelId: 1,
      });
      if (result.response === 0) {
        isQuitting = true;
        autoUpdater.quitAndInstall();
      }
    });

    autoUpdater.on('error', (err) => {
      console.warn('Güncelleme kontrolü başarısız:', err?.message);
      win?.webContents.send('update:status', { status: 'error', message: err?.message });
    });

    // Açılışta ve 6 saatte bir sessizce kontrol et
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
        message: `Silvia Yönetim Paneli güncel (v${app.getVersion()}).`,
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
  tray.setToolTip(`Silvia Yönetim Paneli v${app.getVersion()} · Dörtyol Fen Lisesi`);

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
    title: 'Silvia Yönetim Paneli · Dörtyol Fen Lisesi',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#F8FAFC',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.setMenu(null);
  mainWindow.loadURL(process.env.SILVIA_ADMIN_URL || ADMIN_URL);

  mainWindow.webContents.once('did-finish-load', () => {
    initAutoUpdater(mainWindow);
  });

  // Pencere kapatıldığında sistem tepsisine küçült; yayın devam etsin
  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
      if (tray && process.platform === 'win32') {
        tray.displayBalloon({
          title: 'Silvia Yönetim Paneli',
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
      'Silvia Yönetim Paneli Başlatılamadı',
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