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
  if (app.dock) app.dock.setIcon(__dirname + '/icon.png');
  globalShortcut.register('CommandOrControl+Alt+C', openCover);
  ['display-added', 'display-removed', 'display-metrics-changed'].forEach(e => screen.on(e, makeOverlays));
  globalShortcut.register('CommandOrControl+Alt+L', () => {
    visible = !visible;
    overlays.forEach(w => visible ? w.showInactive() : w.hide());
  });
});
// --- cover view ---
const { execFile } = require('child_process');
const { net } = require('electron');
let cover, poll, player;
const run = (cmd, args) => new Promise(ok => execFile(cmd, args, (e, out) => ok(e ? '' : out.trim())));
const tell = line => run('osascript', ['-e', `tell application "${player}" to ${line}`]);
const tellCover = (...m) => cover && !cover.isDestroyed() && cover.webContents.send(...m);

async function nowPlaying() {
  if (process.platform !== 'darwin') return;
  player = (await run('pgrep', ['-x', 'Spotify'])) ? 'Spotify' : (await run('pgrep', ['-x', 'Music'])) ? 'Music' : null;
  if (!player) return tellCover('track', {});
  const art = player === 'Spotify' ? 'artwork url of current track' : '""';
  const [title, artist, url] = (await tell(`return (name of current track) & linefeed & (artist of current track) & linefeed & ${art}`)).split('\n');
  tellCover('track', { title, artist, url });
}
function openCover() {
  if (cover && !cover.isDestroyed()) return cover.close();
  cover = new BrowserWindow({ backgroundColor: '#000000', fullscreen: true, autoHideMenuBar: true, webPreferences: prefs });
  cover.loadFile('cover.html');
  cover.webContents.on('did-finish-load', nowPlaying);
  poll = setInterval(nowPlaying, 2000);
  cover.on('closed', () => clearInterval(poll));
}
ipcMain.on('cover', openCover);
ipcMain.on('levels', (e, ...v) => { if (overlays[0] && e.sender === overlays[0].webContents) tellCover('levels', ...v); });
ipcMain.on('control', async (e, c) => { if (player && ['playpause', 'next track', 'previous track'].includes(c)) { await tell(c); nowPlaying(); } });
ipcMain.handle('art', async (e, url) => {
  try {
    const r = await net.fetch(url);
    return `data:${r.headers.get('content-type')};base64,` + Buffer.from(await r.arrayBuffer()).toString('base64');
  } catch { return null; }
});

ipcMain.on('settings', (e, s) => {
  settings = s;
  overlays.forEach(w => w.webContents.send('settings', s));
});
