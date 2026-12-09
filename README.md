# Pulse — Personal Activity & Habit Tracker

A local-first, cross-platform personal activity & habit tracker for **macOS, Windows, Linux, iPhone (iOS), and Android**.

All schedules, daily checklists, and completion history are saved **locally on your device** — no accounts, no cloud, and 100% offline.

## Where Your Data Is Saved On-Device
- **macOS App**: `~/Library/Application Support/Pulse/pulse-data.json`
- **Windows App**: `%APPDATA%\Pulse\pulse-data.json`
- **Linux App**: `~/.config/Pulse/pulse-data.json`
- **iPhone & Android**: Persistent on-device IndexedDB + LocalStorage (plus optional JSON export/import to transfer between devices).

---

## Desktop App (macOS, Windows, Linux)

### Run locally in development
```bash
npm install
npm start
```

### Build native desktop installers
- **macOS (`Pulse.app`)**:
  ```bash
  npm run build:mac
  ```
  Output: `dist/mac-arm64/Pulse.app` — drag into `/Applications` or double-click to launch.
- **Windows (`.exe` installer & portable)**:
  ```bash
  npm run build:win
  ```
- **Linux (`.AppImage` & `.deb`)**:
  ```bash
  npm run build:linux
  ```

---

## Mobile App (iPhone & Android)

### Option A — Native iOS / Android App via Capacitor
Install Capacitor once and open in Xcode (iPhone) or Android Studio (Android):
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npm run cap:ios      # Opens native iOS project in Xcode
npm run cap:android  # Opens native Android project in Android Studio
```
The Pulse icon files for mobile are already generated in `assets/` (`icon.png`, `icon-ios-fullbleed.png`, `apple-touch-icon.png`).

### Option B — Instant Offline App on iPhone & Android (No Xcode / Android Studio needed)
Serve `www/` once on your Wi-Fi network (e.g. `python3 -m http.server 8765 --directory www`), open it on your phone:
- **iPhone (Safari)**: Tap **Share → Add to Home Screen** (installs with the Pulse icon and works 100% offline via the bundled service worker).
- **Android (Chrome)**: Tap **Menu → Install App / Add to Home Screen**.
