const { app, BrowserWindow, screen, session, desktopCapturer, ipcMain, globalShortcut } = require('electron');
let overlays = [], panel, settings, visible = true;
const prefs = { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false };

function makeOverlays() {
  overlays.forEach(w => w.destroy());
  overlays = screen.getAllDisplays().map(d => {
    const w = new BrowserWindow({ ...d.bounds, transparent: true, frame: false, resizable: false,
      focusable: false, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, webPreferences: prefs });
    w.setIgnoreMouseEvents(true);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    w.loadFile('overlay.html');
    w.webContents.on('did-finish-load', () => {
      if (settings) w.webContents.send('settings', settings);
      w.webContents.executeJavaScript('listen()', true); // true = counts as a user gesture
    });
    if (!visible) w.hide();
    return w;
  });
}

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler((req, done) => {
    desktopCapturer.getSources({ types: ['screen'] })
      .then(s => done({ video: s[0], audio: 'loopback' }))
      .catch(() => done({}));
  });
  panel = new BrowserWindow({ width: 380, height: 520, title: 'Rimglow', autoHideMenuBar: true, webPreferences: prefs });
  panel.loadFile('panel.html');
  panel.on('closed', () => app.quit());
  makeOverlays();
  ['display-added', 'display-removed', 'display-metrics-changed'].forEach(e => screen.on(e, makeOverlays));
  globalShortcut.register('CommandOrControl+Alt+L', () => {
    visible = !visible;
    overlays.forEach(w => visible ? w.showInactive() : w.hide());
  });
});
ipcMain.on('settings', (e, s) => {
  settings = s;
  overlays.forEach(w => w.webContents.send('settings', s));
});
