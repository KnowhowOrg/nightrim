const { app, BrowserWindow, screen, session, desktopCapturer, ipcMain, globalShortcut, Tray, Menu, nativeImage } = require('electron');
const { net } = require('electron');
let overlays = [], panel, settings, visible = true;
const prefs = { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false };

function makeOverlays() {
  overlays.forEach(w => w.destroy());
  const all = screen.getAllDisplays(), one = all[+settings?.display];
  overlays = (settings?.display !== 'all' && one ? [one] : all).map(d => {
    const w = new BrowserWindow({ ...d.bounds, transparent: true, frame: false, resizable: false,
      focusable: false, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, webPreferences: prefs });
    w.setIgnoreMouseEvents(true);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    w.loadFile('overlay.html');
    w.webContents.on('did-finish-load', () => {
      if (settings) w.webContents.send('settings', settings);
      w.webContents.send('art-colors', artColors());
      w.webContents.send('active', active());
      w.webContents.executeJavaScript('listen()', true); // true = counts as a user gesture
    });
    if (!visible) w.hide();
    return w;
  });
}

const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
let cover, player, tray, track = {}, busy = false, quitting = false;

const alive = w => w && !w.isDestroyed();
const tell2 = (w, ...m) => alive(w) && w.webContents.send(...m);
const all = (...m) => overlays.forEach(w => tell2(w, ...m));
const active = () => visible || alive(cover);
const artColors = () => (settings?.artColors && track.colors) || null;

function toggle() {
  visible = !visible;
  overlays.forEach(w => visible ? w.showInactive() : w.hide());
  all('active', active());
  menu();
}
function showPanel() { panel.show(); panel.focus(); }
function menu() {
  tray?.setContextMenu(Menu.buildFromTemplate([
    { label: visible ? 'Hide light' : 'Show light', click: toggle },
    { label: 'Settings', click: showPanel },
    { label: 'Cover view', click: openCover },
    { type: 'separator' },
    { label: 'Quit Nightrim', click: () => app.quit() }
  ]));
}

const run = (cmd, args) => new Promise(ok => execFile(cmd, args, (e, out) => ok(e ? '' : out.trim())));
const osa = script => run('osascript', ['-e', script]);
const tell = line => osa(`tell application "${player}" to ${line}`);

async function musicArt() {
  const file = path.join(app.getPath('temp'), 'nightrim-art');
  fs.rmSync(file, { force: true });
  await osa(`tell application "Music" to set d to raw data of artwork 1 of current track
set f to open for access POSIX file "${file}" with write permission
write d to f
close access f`);
  try { return nativeImage.createFromBuffer(fs.readFileSync(file)); } catch { return null; }
}
async function spotifyArt() {
  try {
    const r = await net.fetch(await tell('return artwork url of current track'));
    return nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
  } catch { return null; }
}
// two vivid, clearly different colors from a tiny copy of the artwork (BGRA bytes)
function palette(img) {
  const p = img.resize({ width: 16, height: 16 }).toBitmap(), list = [];
  for (let i = 0; i < p.length; i += 4) {
    const c = [p[i + 2], p[i + 1], p[i]], hi = Math.max(...c);
    list.push({ c, score: (hi - Math.min(...c)) * 2 + hi });
  }
  list.sort((a, b) => b.score - a.score);
  const first = list[0].c;
  const second = (list.find(o => o.c.reduce((n, v, i) => n + Math.abs(v - first[i]), 0) > 120) || list[0]).c;
  return [first, second].map(c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''));
}
// Windows: read and control the system media session through PowerShell
const WM = 'Windows.Media.Control.GlobalSystemMediaTransportControlsSession';
function winMedia(action) {
  const script = `$ProgressPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$as=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0]
function Await($op,$type){$t=$as.MakeGenericMethod($type).Invoke($null,@($op));$null=$t.Wait(3000);$t.Result}
$null=[${WM}Manager,Windows.Media.Control,ContentType=WindowsRuntime]
$s=(Await ([${WM}Manager]::RequestAsync()) ([${WM}Manager])).GetCurrentSession()
if($s){${action}}`;
  return run('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]);
}
const winActions = { playpause: 'TryTogglePlayPauseAsync', 'next track': 'TrySkipNextAsync', 'previous track': 'TrySkipPreviousAsync' };
let lastWin = 0;
async function winPlaying() {
  if (busy || !alive(cover) || Date.now() - lastWin < 4000) return;
  busy = true; lastWin = Date.now();
  try {
    const out = await winMedia(`$p=Await ($s.TryGetMediaPropertiesAsync()) ([${WM}MediaProperties]); $p.Title; $p.Artist`);
    const [title, artist] = out.split(/\r?\n/);
    track = { title, artist };
    tell2(cover, 'track', track);
  } finally { busy = false; }
}
async function nowPlaying() {
  if (process.platform === 'win32') return winPlaying();
  if (process.platform !== 'darwin' || busy || !(alive(cover) || settings?.artColors)) return;
  busy = true;
  try {
    player = (await run('pgrep', ['-x', 'Spotify'])) ? 'Spotify' : (await run('pgrep', ['-x', 'Music'])) ? 'Music' : null;
    const [title, artist] = player ? (await tell('return (name of current track) & linefeed & (artist of current track)')).split('\n') : [];
    if (title !== track.title || artist !== track.artist) {
      const img = title ? await (player === 'Spotify' ? spotifyArt() : musicArt()) : null;
      const ok = img && !img.isEmpty();
      track = { title, artist, art: ok ? img.toDataURL() : null, colors: ok ? palette(img) : null };
      all('art-colors', artColors());
    }
    tell2(cover, 'track', track);
  } finally { busy = false; }
}
function openCover() {
  if (alive(cover)) return cover.close();
  cover = new BrowserWindow({ backgroundColor: '#000000', fullscreen: true, autoHideMenuBar: true, webPreferences: prefs });
  cover.loadFile('cover.html');
  cover.webContents.on('did-finish-load', () => { tell2(cover, 'track', track); nowPlaying(); });
  cover.on('closed', () => all('active', active()));
  all('active', true);
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler((req, done) => {
    desktopCapturer.getSources({ types: ['screen'] })
      .then(s => done({ video: s[0], audio: 'loopback' }))
      .catch(() => done({}));
  });
  panel = new BrowserWindow({ width: 440, height: 760, title: 'Nightrim', autoHideMenuBar: true, backgroundColor: '#0d0a1f', webPreferences: prefs });
  panel.loadFile('panel.html');
  panel.on('close', e => { if (!quitting) { e.preventDefault(); panel.hide(); } });
  makeOverlays();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 18, height: 18 }));
  tray.setToolTip('Nightrim');
  menu();
  if (app.dock) app.dock.setIcon(path.join(__dirname, 'icon.png'));
  globalShortcut.register('CommandOrControl+Alt+C', openCover);
  globalShortcut.register('CommandOrControl+Alt+L', toggle);
  ['display-added', 'display-removed', 'display-metrics-changed'].forEach(e => screen.on(e, makeOverlays));
  setInterval(nowPlaying, 2000);
});
app.on('before-quit', () => { quitting = true; });
app.on('second-instance', () => panel && showPanel());
app.on('activate', () => panel && showPanel());

const main = e => overlays[0] && e.sender === overlays[0].webContents;
ipcMain.on('cover', openCover);
ipcMain.on('levels', (e, ...v) => {
  if (!main(e)) return;
  const k = settings?.calm ? .35 : 1;
  tell2(cover, 'levels', ...v.map(n => n * k));
  if (panel.isVisible()) tell2(panel, 'levels', ...v);
});
ipcMain.on('audio', (e, ok) => main(e) && tell2(panel, 'audio', ok));
ipcMain.on('retry', () => overlays.forEach(w => w.webContents.executeJavaScript('listen()', true)));
ipcMain.on('control', async (e, c) => {
  if (process.platform === 'win32' && winActions[c]) { await winMedia(`$null=Await ($s.${winActions[c]}()) ([bool])`); lastWin = 0; return nowPlaying(); }
  if (player && ['playpause', 'next track', 'previous track'].includes(c)) { await tell(c); nowPlaying(); } });
ipcMain.handle('login', (e, on) => {
  if (on !== undefined) app.setLoginItemSettings({ openAtLogin: on });
  return app.getLoginItemSettings().openAtLogin;
});
ipcMain.handle('displays', () => screen.getAllDisplays().map((d, i) => `Screen ${i + 1} (${d.size.width}×${d.size.height})`));
ipcMain.on('settings', (e, s) => {
  const moved = settings?.display !== s.display;
  settings = s;
  if (moved) makeOverlays(); else { all('settings', s); all('art-colors', artColors()); }
});

// --- update popup ---
let askedVersion;
async function checkUpdate() {
  if (!app.isPackaged) return; // skip during npm start
  try {
    const r = await net.fetch('https://api.github.com/repos/KnowhowOrg/nightrim/releases/latest');
    if (!r.ok) return;
    const release = await r.json();
    const latest = release.tag_name.replace(/^v/, '');
    if (latest === askedVersion || latest.localeCompare(app.getVersion(), undefined, { numeric: true }) <= 0) return;
    askedVersion = latest;
    const { dialog, shell } = require('electron');
    const { response } = await dialog.showMessageBox({
      message: 'An update is here. Please update your app.',
      detail: `Nightrim ${latest} is available. You have ${app.getVersion()}.`,
      buttons: ['Download update', 'Later'], defaultId: 0, cancelId: 1
    });
    if (response === 0) shell.openExternal(release.html_url);
  } catch {} // offline: try again later
}
app.whenReady().then(() => { checkUpdate(); setInterval(checkUpdate, 6 * 60 * 60 * 1000); });
