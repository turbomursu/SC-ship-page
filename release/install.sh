#!/bin/sh
# Installs SC Ship Page for the current user; no root needed. Run it from the unpacked folder:
#   sh install.sh                          asks for the folder to install to and for Star Citizen's folder
#   sh install.sh --yes [--dir FOLDER] [--game FOLDER]    asks nothing
# Installing again updates the program.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
STATE="${XDG_CONFIG_HOME:-$HOME/.config}/sc-ship-page"
BIN="$HOME/.local/bin/sc-ship-page"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
DIR='' GAME='' YES=0
say() { printf '%s\n' "$*"; }
fail() { printf '%s\n' "$*" >&2; exit 1; }
shq() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }
home() { case "$1" in '~') printf '%s' "$HOME" ;; '~/'*) printf '%s/%s' "$HOME" "${1#'~/'}" ;; *) printf '%s' "$1" ;; esac; }
while [ $# -gt 0 ]; do
  case "$1" in
    --yes|-y) YES=1 ;;
    --dir) [ $# -gt 1 ] || fail "--dir needs a folder"; DIR=$2; shift ;;
    --game) [ $# -gt 1 ] || fail "--game needs a folder"; GAME=$2; shift ;;
    -h|--help) sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) fail "Unknown option: $1" ;;
  esac
  shift
done
[ "$(id -u)" != 0 ] || fail "Run this as your own user, not as root."
[ -f "$HERE/app/server.mjs" ] || fail "Run this from the unpacked folder (app/server.mjs was not found next to install.sh)."
case "$(uname -m)" in x86_64|amd64) ;; *) fail "This installer is for 64-bit Intel and AMD computers. The README tells how to run the page without it." ;; esac
"$HERE/app/node" --version >/dev/null 2>&1 || fail "The included Node.js does not run on this system. The README tells how to run the page with your own."
finder() { "$HERE/app/node" "$HERE/app/gamefolder.mjs" "$@"; }
[ -t 0 ] || YES=1

# ---- where to install ----
OLD=$(cat "$STATE/installed" 2>/dev/null || true)
DEFAULT=${OLD:-$HOME/.local/share/sc-ship-page}
if [ -z "$DIR" ]; then
  DIR=$DEFAULT
  if [ "$YES" = 0 ]; then
    printf 'Install to [%s]: ' "$DEFAULT"; read -r answer || answer=''
    [ -z "$answer" ] || DIR=$answer
  fi
fi
DIR=$(home "$DIR")
case "$DIR" in /*) ;; *) DIR="$PWD/$DIR" ;; esac
[ "$DIR" = / ] || DIR=${DIR%/}
# A folder with other things in it: use a folder of our own inside it.
if [ -e "$DIR" ] && [ ! -f "$DIR/gamefolder.mjs" ] && [ -n "$(ls -A "$DIR" 2>/dev/null)" ]; then DIR="${DIR%/}/sc-ship-page"; fi
mkdir -p "$DIR" 2>/dev/null && [ -w "$DIR" ] || fail "Cannot write to $DIR. Choose another folder."

# ---- Star Citizen ----
if [ -n "$GAME" ]; then
  FOUND=$(finder --check "$(home "$GAME")"); [ -n "$FOUND" ] || fail "Star Citizen was not found in $GAME. Give the folder that holds LIVE."
else
  before=$(sed -n 's/.*"gameDir": "\(.*\)".*/\1/p' "$DIR/data/settings.json" 2>/dev/null || true)
  FOUND=''; [ -z "$before" ] || FOUND=$(finder --check "$before")
  [ -n "$FOUND" ] || FOUND=$(finder --detect)
  if [ -n "$FOUND" ]; then
    say "Star Citizen was found: $FOUND"
    if [ "$YES" = 0 ]; then printf 'Press Enter if this is right, or type another folder: '; read -r answer || answer=''; else answer=''; fi
  else
    say "Star Citizen was not found automatically."
    answer=''
    if [ "$YES" = 0 ]; then printf 'Type its folder, the one that holds LIVE (Enter to skip): '; read -r answer || answer=''; fi
  fi
  while [ -n "$answer" ]; do
    try=$(finder --check "$(home "$answer")")
    if [ -n "$try" ]; then FOUND=$try; say "Using $FOUND"; break; fi
    printf 'Star Citizen is not in that folder. Try again%s: ' "$([ -n "$FOUND" ] && printf ' (Enter for %s)' "$FOUND" || printf ' (Enter to skip)')"
    read -r answer || answer=''
  done
fi

# ---- the program ----
[ ! -f "$DIR/uninstall.sh" ] || sh "$DIR/uninstall.sh" --stop
cp -R "$HERE/app/." "$DIR/"
cp "$HERE/README.txt" "$DIR/README.txt"
[ -z "$FOUND" ] || "$DIR/node" "$DIR/gamefolder.mjs" --save "$FOUND"
mkdir -p "$STATE" "$(dirname "$BIN")" "$APPS"
printf '%s\n' "$DIR" > "$STATE/installed"
cat > "$BIN" <<EOF
#!/bin/sh
# SC Ship Page (written by install.sh)
cd $(shq "$DIR") && exec ./node server.mjs --open
EOF
chmod 755 "$BIN"
cat > "$APPS/sc-ship-page.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=SC Ship Page
Comment=Live Star Citizen ship data in the browser
Exec="$(printf '%s' "$BIN" | sed 's/[\\"`$]/\\\\&/g')"
Icon=$DIR/icon.png
Terminal=true
Categories=Game;Utility;
EOF
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true

# An earlier installation in another folder is replaced by this one.
if [ -n "$OLD" ] && [ "$OLD" != "$DIR" ] && [ -f "$OLD/uninstall.sh" ]; then sh "$OLD/uninstall.sh" --files-only; fi
say ""
say "SC Ship Page is installed in $DIR"
say "Start it from the menu (SC Ship Page) or with: $BIN"
[ -n "$FOUND" ] || say "Star Citizen's folder is not set. The page looks for it by itself; if it is not found, run install.sh again."
say "Uninstall: sh $(shq "$DIR/uninstall.sh")"
