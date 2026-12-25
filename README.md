<p align="center">
  <img src="assets/hero.svg" alt="Nightrim: a light around your screen edges that reacts to sound. Free, for Windows and macOS." width="100%">
</p>

<h3 align="center"><a href="https://github.com/KnowhowOrg/nightrim/releases/latest">⬇ Download the latest version</a></h3>

Nightrim is a free desktop app that puts a glowing border around your screen and moves it to your computer's sound. The light sits on top of your other windows and lets clicks pass through it. The artwork on this page is illustrative, not screenshots.

<img src="assets/divider.svg" alt="" width="100%">

## ✨ Effects

<img src="assets/effects.svg" alt="Effects: beat pulse, ripples, comets, sparks, spectrum bars or wave, and breathing when quiet" width="100%">

Also available: corner flashes, color by frequency (separate layers for bass, mids and highs), rainbow and color cycling.

## 🎨 Presets

<img src="assets/presets.svg" alt="Built-in presets: Club, Chill, Retro, Neon and Minimal" width="100%">

Pick a built-in preset or save your own. Your presets can be renamed, deleted, copied to the clipboard and pasted back.

<img src="assets/divider.svg" alt="" width="100%">

## 📦 Install

Get the file for your computer from the [latest release](https://github.com/KnowhowOrg/nightrim/releases/latest):

| Your computer | File to download |
|---|---|
| Windows | the `.exe` installer |
| Apple silicon Mac, macOS 12 or later | `Nightrim-new-mac-arm64.dmg` |
| Intel Mac, macOS 12 or later | `Nightrim-new-mac-x64.dmg` |
| Intel Mac, macOS 10.15 to 11 | `Nightrim-old-mac-intel.dmg` |

**First launch:** the builds are not signed with a paid publisher certificate, and the Mac builds are not notarized, so your system may warn you.

- **Windows:** if SmartScreen appears, choose **More info**, then **Run anyway**.
- **macOS:** try to open the app once, then go to **System Settings → Privacy & Security** and choose **Open Anyway**. On older versions, right-click the app and choose **Open**.

### 🔊 Audio access

- Allow audio or screen recording for Nightrim if your system asks. Then press **Retry audio** in Settings.
- **macOS older than 13** can't capture system sound directly. Install the [BlackHole](https://github.com/ExistentialAudio/BlackHole) virtual audio device and send your sound to it. To keep hearing it, use a Multi-Output Device in Audio MIDI Setup.

## ⌨️ Shortcuts

<img src="assets/shortcuts.svg" alt="Ctrl+Alt+L (Cmd+Option+L on Mac) shows or hides the light. Ctrl+Alt+C (Cmd+Option+C on Mac) opens or closes cover view." width="100%">

Closing the Settings window keeps Nightrim running in the tray or menu bar.

<img src="assets/divider.svg" alt="" width="100%">

## ⚙️ Settings

| Setting | What you can change |
|---|---|
| Color | Two colors, rainbow, cycle speed, color by frequency, match album art (Mac) |
| Light | Thickness, glow, beat sensitivity, spectrum style, spark density, each effect on or off |
| Screen | All screens or one, any of the four edges, wrap around the MacBook notch |
| Comfort | **Calm mode**: less motion, no flashes |
| Startup | Open at login |

## 💿 Cover view

A full-screen view of album art that pulses with the music. Open it from Settings, the tray menu or the shortcut.

| | Windows | macOS |
|---|---|---|
| Song title and artist | From the system media session | From Spotify or Music |
| Album art | Drop an image onto the window | From Spotify or Music, or drop an image |
| Play, pause, skip | ✅ | ✅ Spotify and Music |

Click **Change layout** for the large view. There, click the art to cycle between glitch, dots and original. Press <kbd>Esc</kbd> to close.

<img src="assets/divider.svg" alt="" width="100%">

## 🧠 How it works

<img src="assets/flow.svg" alt="How it works: system sound, analyser, beat detection, edge light" width="100%">

Nightrim is built with [Electron](https://www.electronjs.org/). To get system sound it may request a screen capture stream, but the code only analyzes the audio.

**Network use:** installed builds check GitHub for a new release at startup and every 6 hours, then offer a download. On Mac, Spotify album art is downloaded from the address Spotify provides.

## 🛠️ Run from source

```bash
git clone https://github.com/KnowhowOrg/nightrim.git
cd nightrim
npm install
npm start
```

`npm run dist` builds an installer with electron-builder.

| File | Role |
|---|---|
| `main.js` | Windows, tray, shortcuts, media info, update check |
| `overlay.html` | Audio capture and the edge light |
| `panel.html` | Settings window |
| `cover.html` | Cover view |

<img src="assets/divider.svg" alt="" width="100%">
