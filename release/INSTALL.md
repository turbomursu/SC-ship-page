# Installing SC Ship Page

Install it on the computer that runs Star Citizen. Turn on **Game Telemetry** in the game's options.
Everything the page needs is included.

## Windows 10 or 11

1. Download `SC-Ship-Page-Setup-<version>.exe` from
   [Releases](https://github.com/turbomursu/SC-ship-page/releases/latest) and run it.
   Windows may say *"Windows protected your PC"*, because the installer is not signed: click **More info**, then
   **Run anyway**.
2. Choose the folder to install to. No administrator rights are needed for the suggested one.
3. The installer looks for Star Citizen. If it finds the right folder, click **Next**. If not, choose the folder that
   holds `LIVE`, usually named `StarCitizen`.
4. Start **SC Ship Page** from the Start menu. The page opens in your browser. Close the black window to stop it.

Uninstall: Windows **Settings > Apps > SC Ship Page > Uninstall**.

## Linux (64-bit)

1. Download `sc-ship-page-<version>-linux-x64.tar.gz` from
   [Releases](https://github.com/turbomursu/SC-ship-page/releases/latest).
2. Unpack it and run the installer as your own user, not as root:

   ```bash
   tar -xzf sc-ship-page-*-linux-x64.tar.gz
   cd sc-ship-page-*-linux-x64
   sh install.sh
   ```

3. Press Enter to install to the suggested folder, or type another one.
4. The installer looks for Star Citizen in the usual Wine prefixes (LUG Helper, Lutris, Bottles, Heroic, Steam). Press
   Enter if it found the right folder, or type the folder that holds `LIVE`.
5. Start **SC Ship Page** from the menu, or run `~/.local/bin/sc-ship-page`. Close the terminal window to stop it.

Uninstall: `sh ~/.local/share/sc-ship-page/uninstall.sh` (or the folder you installed to).

The Linux version is tested on Ubuntu with a stand-in for the game, not yet with the game itself under Wine or Proton.

## Try it without the game

While the page is running, open http://127.0.0.1:4189/test. It shows made-up data.

## Change the Star Citizen folder, or update

Run the installer again.
