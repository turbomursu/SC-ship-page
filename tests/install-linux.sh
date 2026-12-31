#!/bin/sh
# Installs the built package into a home folder of its own, starts the page, updates and uninstalls it:
#   sh tests/install-linux.sh [package.tar.gz]
set -eu
PACK=${1:-$(ls "$(dirname "$0")"/../dist/sc-ship-page-*-linux-x64.tar.gz)}
WORK=$(mktemp -d "${TMPDIR:-/tmp}/ship page.XXXXXX"); PAGE=''
trap '[ -z "$PAGE" ] || kill "$PAGE" 2>/dev/null || true; rm -rf "$WORK"' EXIT
ok() { if [ "$1" = "$2" ]; then echo "ok  $3"; else echo "FAILED: $3: got [$1], expected [$2]"; exit 1; fi; }
export HOME="$WORK/home" SHIP_PAGE_PORT=4393; unset XDG_CONFIG_HOME XDG_DATA_HOME WINEPREFIX SC_GAME_DIR 2>/dev/null || true
mkdir -p "$HOME"; tar -xzf "$PACK" -C "$WORK"; cd "$WORK"/sc-ship-page-*-linux-x64
APP="$HOME/.local/share/sc-ship-page"
saved() { sed -n 's/.*"gameDir": "\(.*\)".*/\1/p' "$1/data/settings.json" 2>/dev/null || true; }
# Answers typed at the questions, through a terminal like a person would.
typed() { printf "$1" | script -qec "sh install.sh" /dev/null; }

sh install.sh --yes > "$WORK/out"
ok "$(grep -c 'not found automatically' "$WORK/out")" 1 'without the game: says that it was not found, installs anyway'
ok "$(saved "$APP")" '' 'without the game: no folder is kept'

LUG="$HOME/Games/star-citizen/drive_c/Program Files/Roberts Space Industries/StarCitizen"
OTHER="$WORK/other place/StarCitizen"
mkdir -p "$LUG/LIVE/Bin64" "$OTHER/PTU/Bin64" "$WORK/full"; touch "$LUG/LIVE/Bin64/StarCitizen.exe" "$OTHER/PTU/Bin64/StarCitizen.exe" "$WORK/full/mine"
typed '\n\n' > "$WORK/out"
ok "$(saved "$APP")" "$LUG" 'Enter, Enter: the suggested folder and the game that was found'

"$HOME/.local/bin/sc-ship-page" > /dev/null 2>&1 & PAGE=$!
sleep 1.5; ok "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4393/test)" 200 'the installed page answers'
typed "$WORK/full\n/nowhere\n$OTHER/PTU\n" > "$WORK/out"
NEW="$WORK/full/sc-ship-page"
ok "$(saved "$NEW")" "$OTHER" 'another folder in a used one, a wrong game folder, then the right one'
ok "$(grep -c 'not in that folder' "$WORK/out")" 1 'the wrong game folder is refused'
ok "$([ -e "$APP" ] && echo there || echo gone)" gone 'the earlier installation is replaced'
ok "$(kill -0 "$PAGE" 2>/dev/null && echo runs || echo stopped)" stopped 'its running page is stopped'; PAGE=''

touch "$NEW/my notes"; sh "$NEW/uninstall.sh" > /dev/null
ok "$(ls -A "$NEW")" 'my notes' 'uninstalled; other files stay'
ok "$(find "$HOME/.local" "$HOME/.config" -type f | wc -l | tr -d ' ')" 0 'no command, menu entry or settings are left'
