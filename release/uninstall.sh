#!/bin/sh
# Uninstalls SC Ship Page: sh uninstall.sh
# Removes only the files that install.sh put there, so anything else in the folder stays.
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
STATE="${XDG_CONFIG_HOME:-$HOME/.config}/sc-ship-page"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
# A running page: only the one started from this folder.
for exe in /proc/[0-9]*/exe; do
  case "$(readlink "$exe" 2>/dev/null || true)" in "$DIR/node"|"$DIR/node (deleted)") pid=${exe#/proc/}; kill "${pid%/exe}" 2>/dev/null || true; sleep 0.3 ;; esac
done
[ "${1:-}" != --stop ] || { rm -f "$DIR/node"; exit 0; } # an update: the program file may be in use
cd "$DIR"
rm -f node server.mjs schema.mjs gamelog.mjs gamefolder.mjs testdata.mjs package.json LICENSE NODE-LICENSE.txt README.txt icon.png web/page.html web/mfd.js data/settings.json data/schema.json uninstall.sh
rmdir web data 2>/dev/null || true
cd /
rmdir "$DIR" 2>/dev/null || true
[ "${1:-}" != --files-only ] || exit 0
rm -f "$HOME/.local/bin/sc-ship-page" "$APPS/sc-ship-page.desktop" "$STATE/installed"
rmdir "$STATE" 2>/dev/null || true
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true
printf 'SC Ship Page is removed.\n'
[ ! -d "$DIR" ] || printf 'Other files are still in %s\n' "$DIR"
