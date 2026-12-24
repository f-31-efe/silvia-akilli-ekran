// Electron Masaüstü Kiosk Uygulaması — Silvia Akıllı Ekran (Dörtyol Fen Lisesi · S?lv?a Stud?o)
// Özellikler:
// - Doğrudan çerçevesiz tam ekran kiosk modunda açılır
// - Ekran açıkken bilgisayarın uyku / ekran koruyucuya geçmesini engeller (powerSaveBlocker)
// - UDP broadcast (port 41819) ile aynı yerel ağdaki Silvia sunucusunu otomatik bulur
// - Ctrl+Shift+A ile ayar menüsünü açar; Ctrl+Shift+U ile elle güncelleme kontrolü yapar
// - Windows açılışında otomatik başlatma (kapatılıp açılabilir)
// - GitHub Releases otomatik güncelleme + bildirim ve indirme ilerleme penceresi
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
let updateWindow = null;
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

function showUpdateProgressWindow(version, percent, text) {
  const pct = Math.max(0, Math.min(100, Math.round(percent || 0)));
  const safeText = String(text || `v${version} indiriliyor...`)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  if (!updateWindow || updateWindow.isDestroyed()) {
    updateWindow = new BrowserWindow({
      width: 440,
      height: 175,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      frame: false,
      title: 'Silvia Akıllı Ekran Güncelleme',
      icon: getIconPath(),
      backgroundColor: '#050D20',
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
        body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#050D20; color:#F8FAFC; padding:24px 26px; border:1px solid #1E293B; }
        h3 { margin:0 0 6px; font-size:16px; font-weight:600; }
        p { margin:0 0 18px; font-size:13px; color:#94A3B8; }
        .bar { width:100%; height:10px; background:#1E293B; border-radius:999px; overflow:hidden; }
        .fill { height:100%; width:${pct}%; background:linear-gradient(90deg,#38BDF8,#2563EB); transition:width .25s ease; }
        .pct { margin-top:8px; text-align:right; font-size:12px; color:#CBD5E1; font-variant-numeric:tabular-nums; }
      </style>
    </head>
    <body>
      <h3>Silvia Akıllı Ekran Güncelleniyor</h3>
      <p>${safeText}</p>
      <div class="bar"><div class="fill"></div></div>
      <div class="pct">%${pct}</div>
    </body>
  </html>`;

  updateWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
}

function closeUpdateProgressWindow() {
  if (updateWindow && !updateWindow.isDestroyed()) {
    updateWindow.close();
    updateWindow = null;
  }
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
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    let latestVersion = '';

    autoUpdater.on('update-available', (info) => {
      latestVersion = info.version;
      showUpdateProgressWindow(info.version, 0, `Yeni sürüm (v${info.version}) bulundu, indirme başlıyor...`);
      win?.webContents.send('update:status', { status: 'available', version: info.version });
    });

    autoUpdater.on('download-progress', (progress) => {
      const pct = progress?.percent || 0;
      const mbDone = ((progress?.transferred || 0) / 1048576).toFixed(1);
      const mbTotal = ((progress?.total || 0) / 1048576).toFixed(1);
      showUpdateProgressWindow(latestVersion, pct, `İndiriliyor: ${mbDone} MB / ${mbTotal} MB`);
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
        autoUpdater.quitAndInstall(true, true);
      }, 2200);
    });

    autoUpdater.on('error', (err) => {
      closeUpdateProgressWindow();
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

function createWindow() {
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

  const targetUrl = process.env.SILVIA_DISPLAY_URL;
  if (targetUrl) {
    mainWindow.loadURL(targetUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.once('did-finish-load', async () => {
    initAutoUpdater(mainWindow);
    const discovered = await discoverServerUdp(1800);
    if (discovered && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('silvia:discovered-server', discovered);
    }
  });

  globalShortcut.register('CommandOrControl+Shift+A', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('silvia:open-settings');
    }
  });

  globalShortcut.register('CommandOrControl+Shift+U', () => {
    if (autoUpdaterRef) {
      autoUpdaterRef.checkForUpdates().catch(() => {});
    }
  });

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
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
    });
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
  closeUpdateProgressWindow();
  if (blockerId !== null && powerSaveBlocker.isStarted(blockerId)) {
    powerSaveBlocker.stop(blockerId);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});