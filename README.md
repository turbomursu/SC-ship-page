# SC ship page

Live ship data from Star Citizen in a browser, shown as two MFDs side by side.

![The page with made-up data: Combat on the left MFD, Pilot on the right](docs/screenshot.png)

## Install

Installers for Windows and 64-bit Linux are in [Releases](https://github.com/turbomursu/SC-ship-page/releases/latest):

- **Windows 10 or 11:** run `SC-Ship-Page-Setup-<version>.exe`. It is not signed, so Windows may warn you: click
  **More info**, then **Run anyway**.
- **Linux:** unpack `sc-ship-page-<version>-linux-x64.tar.gz` and run `sh install.sh` in it.

Both let you choose the folder to install to, look for Star Citizen by themselves, and ask for its folder if they cannot
find it. Node.js is included, and no administrator rights are needed. Step by step: [release/INSTALL.md](release/INSTALL.md).

Turn on **Game Telemetry** in Star Citizen's options, then start **SC Ship Page** from the menu. It has to run on the same
computer as the game. The page is at http://127.0.0.1:4189 while its window is open.

To try it without the game, open http://127.0.0.1:4189/test. It loops through six made-up situations; `/test?scene=3`
starts from combat (scenes are 0 to 5).

On Linux it is tested with a stand-in for the game, but not yet with the game itself under Wine or Proton.

## The page

- Each MFD has its own buttons for Ship, Navigation, Combat, Systems, Pilot, Mission and Server.
- NAV mode shows Navigation and SCM mode shows Combat on the left MFD.
- Out of the ship, the left MFD shows Pilot and the right one Server. Your earlier pages come back in the next ship.
- **HELMET** flashes over the whole page when your helmet is off and the air is not breathable.
- The game numbers the shield faces without saying which side they are. If a face is on the wrong side, click it and then
  the face to swap it with.
- A dash means that the game did not send the value.
- The Pilot page shows your aUEC balance; keep that in mind when you share your screen.

## Settings

Environment variables:

- `SC_GAME_DIR`: the folder that holds `LIVE`, `PTU` and so on. By default the
  one chosen in the installer, else the page looks for it. The version played last is used.
- `SHIP_PAGE_PORT`: the port, 4189 by default.

## What it reads

Everything is read-only and stays on your PC; the page cannot be opened from other devices.

- The game's local telemetry API on `127.0.0.1:2942`, with the passphrase from the game's `attributes.xml`. The
  passphrase is sent only to that local address, and is never shown or saved.
- The layout of the telemetry messages from `StarCitizen.exe`, kept in `data/schema.json` until the game is updated.
- The folder names in the RSI Launcher's log, only to find where the game is installed.
- `Game.log`, only to know whether your helmet is on, which the API does not send.

## Run from source

Needs [Node.js](https://nodejs.org) 18 or newer; there is nothing else to install.

```
npm start          # the page; opens the browser
npm test
npm run build      # the installer for the system it runs on, into dist/ (on Windows it needs Inno Setup 6)
```

GitHub Actions builds both installers, installs and uninstalls them. A tag such as `v1.0.0` publishes them as a release.

## License

Copyright (C) 2026 turbomursu. GNU General Public License, version 2 only (GPL-2.0-only); see [LICENSE](LICENSE). There is
no warranty.

This is an unofficial fan project, not affiliated with Cloud Imperium Games.

<p align="center">
  <img src="docs/logo.png" alt="Mursu-soft" width="240"><br>
  <b>Proudly vibe-coded with AI</b>
</p>
