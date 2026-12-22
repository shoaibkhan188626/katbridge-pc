# KatBridge PC (Tauri) — v2.2.1

## v2.2.1

- Removed the PC self-control card/page from the PC app (lock, volume/media keys, app launchers, Tailscale toggles, shutdown/restart). Phone controls, Today, Music, Notes/Expenses/Habits, Monitor, Chat and Settings remain. Bridge start/stop is kept minimal in Settings for recovery.

Native Windows app: Catherine chat + call screen + phone/PC control over
Tailscale. No browser. Tauri (Rust backend + React + Tailwind CSS + shadcn/ui frontend),
Prism/macOS look with luxury polish — near-black `#0B0B10`, glass cards,
violet `#6C5CE7`, gradient accents, soft shadows, smooth motion.

Replaces the egui build (`katbridge-pc-rust`), whose UI could not reach
web-grade polish.

## Features

- **Chat with Catherine** — Muse-web-like layout; messages go via the phone
  bridge queue (`POST /messages`) into the main Muse chat. Honest limit:
  replies appear in main chat, not back in this app (no reply channel yet).
- **Call Catherine** — avatar with pulse ring, timer, live mic waveform;
  Catherine's fresh voice line plays on the phone. No two-way PC audio yet.
- **Dashboard / Phone / PC** — status (battery, storage, steps, network,
  disk, Tailscale), ring/torch/DND/vibrate/toast/speak, bridge start/stop
  (hidden, no console window), lock, volume/media, app launcher, Tailscale
  controls, shutdown/restart timer with confirm.
- **Clipboard sync + file drop** to phone Download (50 MB cap).
- **System tray** — close hides to tray (toggle in Settings), tray menu
  Open / Quit, click restores.
- **Settings** — Prism grouped violet toggles: launch at startup, start
  minimized, close-to-tray, auto-start bridge; editable bridge URLs
  (defaults phone `http://100.127.240.16:8789`, PC `http://100.101.8.108:8788`).
- PowerShell always hidden: `CREATE_NO_WINDOW` + `-WindowStyle Hidden`,
  local first, PC bridge `POST /run` fallback.

Requirements: Tailscale on PC + phone, KatBridge service on in Android app,
WebView2 runtime (preinstalled on Windows 11; installer can fetch it).

## Get the exe

GitHub Actions builds it: **Actions → Build KatBridge PC (Tauri, Windows) →
Run workflow**, then download the `KatBridge-Windows` artifact
(`KatBridge.exe` portable + NSIS/MSI installers).

## Build locally (Windows)

```powershell
# Rust (MSVC): https://rustup.rs
cargo install tauri-cli --version "^2" --locked
python icons/generate_icon.py   # needs pillow
cd src-tauri; cargo tauri build
# -> target\release\KatBridge.exe + target\release\bundle\{nsis,msi}\
```

## Dev

```bash
npm install && npm run dev        # frontend only (Vite, port 5173)
npm run build                     # frontend production build -> dist/
cd src-tauri && cargo tauri dev   # full app, needs Tauri system deps per OS
```


## v2.1.0 — feature pack (same luxury Prism design as Android)
- **Today**: Nanded weather + Salah countdown (live, via phone `/weather` `/salah`), quick actions, habits + spending glance.
- **Music**: phone remote (`/media`, `/volume`) + local downloaded-files player (playlist, shuffle/repeat, seek, visualizer). Nothing streams.
- **Notes / Expenses / Habits**: synced with phone Life endpoints, local note fallback when phone offline.
- **Monitor**: live CPU/RAM/disk/uptime/top processes, network up/down speed, phone ping, sparklines.
- **Screenshot tools**: PC capture to Pictures\KatBridge + clipboard, phone capture, Windows snip.
- **Clipboard history**: PC clipboard watcher (local only, 50 items), copy back / send to phone.

## v2.2.0 — React + Tailwind + shadcn/ui frontend
- Frontend rebuilt from vanilla HTML/CSS/JS to **React 19 + Vite + Tailwind CSS v4 + shadcn/ui** (new-york style, `components.json`, components in `src/components/ui/`: sidebar, card, button, input, textarea, switch, dialog, tabs, badge, slider, progress, separator, command palette).
- **Ctrl+K command palette** (shadcn Command / cmdk): jump to any page or run quick actions (ring, torch, vibrate, DND, lock PC, play/pause).
- Same luxury Prism/macOS design tokens as Android (near-black `#0B0B10`, glass cards, violet `#6C5CE7`, indigo selected pill), now expressed as shadcn CSS variables in `src/index.css`.
- All v2.1 features preserved: chat, call, Today (weather/Salah/quick actions), music (phone remote + local downloaded-files player), notes, expenses, habits, dashboard/phone/PC controls, monitor + screenshot tools, clipboard history, settings, tray.
- English only throughout the UI.
- Build: GitHub Actions runs `npm ci` then `cargo tauri build` (Tauri `beforeBuildCommand` runs the Vite build into `dist/`).
