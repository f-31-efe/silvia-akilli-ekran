// Electron Masaüstü Kiosk Uygulaması — Silvia Akıllı Ekran (Dörtyol Fen Lisesi · Silvia Studio)
// Özellikler:
// - Doğrudan çerçevesiz tam ekran kiosk modunda açılır
// - Ekran açıkken bilgisayarın uyku / ekran koruyucuya geçmesini engeller (powerSaveBlocker)
// - UDP broadcast (port 41819) ile aynı yerel ağdaki Silvia sunucusunu otomatik bulur
// - Ctrl+Shift+A ile ayar menüsünü açar; Ctrl+Shift+U ile elle güncelleme kontrolü yapar
// - GitHub Releases otomatik güncelleme (electron-updater, yalnızca paketlenmiş sürümde)
const {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  powerSaveBlocker,
} = require('electron');
const dgram = require('node:dgram');
const path = require('node:path');
const fs = require('node:fs');

const DISCOVERY_PORT = 41819;
const DISCOVERY_MAGIC = 'SILVIA_DISCOVER_V1';

let mainWindow = null;
let blockerId = null;
let autoUpdaterRef = null;
let updateTimer = null;

function getIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function discoverServerUdp(timeoutMs = 1800) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = dgram.createSocket('udp4');

    const finish = (result) => {
      if (settled) return;
      settled = true;
      try {
        socket.close();
      } catch {
        // ignore
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    socket.on('error', () => {
      clearTimeout(timer);
      finish(null);
    });

    socket.on('message', (msg) => {
      try {
        const parsed = JSON.parse(msg.toString('utf-8'));
        if (parsed && parsed.service === 'silvia-akilli-ekran' && parsed.primaryUrl) {
          clearTimeout(timer);
          finish(parsed.primaryUrl);
        }
      } catch {
        // ignore malformed packets
      }
    });

    socket.bind(0, () => {
      try {
        socket.setBroadcast(true);
        const buf = Buffer.from(DISCOVERY_MAGIC, 'utf-8');
        socket.send(buf, DISCOVERY_PORT, '255.255.255.255');
      } catch {
        clearTimeout(timer);
        finish(null);
      }
    });
  });
}

function initAutoUpdater(win) {
  if (!app.isPackaged) {
    return;
  }
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdaterRef = autoUpdater;
    // Kiosk ekranında yayın bölünmesin diye arka planda indir, kapanışta/yeniden başlatmada kur
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('update-available', (info) => {
      win?.webContents.send('update:status', { status: 'available', version: info.version });
    });

    autoUpdater.on('update-downloaded', (info) => {
      win?.webContents.send('update:status', { status: 'downloaded', version: info.version });
      // Kısa bir bekleme sonrasında ekran akışını engellemeden yeniden başlatmak isterseniz
      // aşağıdaki satırın yorumunu kaldırabilirsiniz:
      // setTimeout(() => autoUpdater.quitAndInstall(true, true), 5000);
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

function createWindow() {
  // Uyku modu ve ekran koruyucuyu engelle
  blockerId = powerSaveBlocker.start('prevent-display-sleep');

  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: true,
    kiosk: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#050D20',
    icon: getIconPath(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow.setMenu(null);
  const targetUrl = process.env.SILVIA_DISPLAY_URL;
  if (targetUrl) {
    mainWindow.loadURL(targetUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Sayfa yüklendikten sonra ağda UDP ile otomatik sunucu ara ve güncellemeyi kontrol et
  mainWindow.webContents.once('did-finish-load', async () => {
    initAutoUpdater(mainWindow);
    const discovered = await discoverServerUdp(1800);
    if (discovered && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('silvia:discovered-server', discovered);
    }
  });

  // Ayar penceresi kısayolu: Ctrl+Shift+A
  globalShortcut.register('CommandOrControl+Shift+A', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('silvia:open-settings');
    }
  });

  // Elle güncelleme kontrolü kısayolu: Ctrl+Shift+U
  globalShortcut.register('CommandOrControl+Shift+U', () => {
    if (autoUpdaterRef) {
      autoUpdaterRef.checkForUpdates().catch(() => {});
    }
  });

  // Güvenli çıkış kısayolu: Ctrl+Shift+Q
  globalShortcut.register('CommandOrControl+Shift+Q', () => {
    app.quit();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('silvia:discover-server', async () => {
  return await discoverServerUdp(2000);
});

ipcMain.handle('silvia:get-autostart', () => {
  try {
    return app.getLoginItemSettings().openAtLogin;
  } catch {
    return false;
  }
});

ipcMain.handle('silvia:set-autostart', (_e, enabled) => {
  try {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    return app.getLoginItemSettings().openAtLogin;
  } catch {
    return false;
  }
});

ipcMain.handle('silvia:quit', () => {
  app.quit();
});

app.whenReady().then(createWindow);

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (updateTimer) {
    clearInterval(updateTimer);
    updateTimer = null;
  }
  if (blockerId !== null && powerSaveBlocker.isStarted(blockerId)) {
    powerSaveBlocker.stop(blockerId);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});