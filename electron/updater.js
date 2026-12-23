const { autoUpdater } = require('electron-updater');

function initUpdater(mainWindow) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    mainWindow?.webContents.send('update:status', { status: 'available', version: info.version });
  });

  autoUpdater.on('update-downloaded', (info) => {
    mainWindow?.webContents.send('update:status', { status: 'downloaded', version: info.version });
  });

  autoUpdater.on('error', (err) => {
    console.warn('Güncelleme kontrolü başarısız:', err?.message);
  });

  autoUpdater.checkForUpdatesAndNotify().catch(() => {});
}

module.exports = { initUpdater };
