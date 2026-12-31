# SC ship page

Live ship data from Star Citizen in a browser, shown as two MFDs side by side.

![The page with made-up data: Combat on the left MFD, Pilot on the right](docs/screenshot.png)

## Use

1. Install [Node.js](https://nodejs.org) 20.11 or newer. Nothing else needs installing.
2. Turn on **Game Telemetry** in Star Citizen's options.
3. Double-click `Start Ship Page.cmd`. The page opens at http://127.0.0.1:4189. Keep the black window open.

To try it without the game, open http://127.0.0.1:4189/test. It loops through six made-up situations; `/test?scene=3`
starts from combat (scenes are 0 to 5).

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

- `SC_GAME_DIR`: the folder that holds `LIVE`, `PTU` and so on. Default:
  `C:/Program Files/Roberts Space Industries/StarCitizen`. The version played last is used.
- `SHIP_PAGE_PORT`: the port, 4189 by default. `Start Ship Page.cmd` always opens 4189.

## What it reads

Everything is read-only and stays on your PC; the page cannot be opened from other devices.

- The game's local telemetry API on `127.0.0.1:2942`, with the passphrase from the game's `attributes.xml`. The
  passphrase is sent only to that local address, and is never shown or saved.
- The layout of the telemetry messages from `StarCitizen.exe`, kept in `data/schema.json` until the game is updated.
- `Game.log`, only to know whether your helmet is on, which the API does not send.

## License

Copyright (C) 2026 turbomursu. GNU General Public License, version 2 only (GPL-2.0-only); see [LICENSE](LICENSE). There is
no warranty.

This is an unofficial fan project, not affiliated with Cloud Imperium Games.

<p align="center">
  <img src="docs/logo.png" alt="Mursu-soft" width="240"><br>
  <b>Proudly vibe-coded with AI</b>
</p>
