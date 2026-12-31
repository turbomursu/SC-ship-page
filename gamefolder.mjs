// SPDX-License-Identifier: GPL-2.0-only
// Finds Star Citizen's folder: the one that holds LIVE, PTU and so on. Used by the page and by both installers:
//   node gamefolder.mjs --detect [--out file]          prints the folder, or nothing
//   node gamefolder.mjs --check <folder> [--out file]  prints the game folder at or near <folder>, or nothing
//   node gamefolder.mjs --save <folder>                keeps it in data/settings.json
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SETTINGS = path.join(HERE, 'data', 'settings.json');
const WIN = process.platform === 'win32', RSI = 'Roberts Space Industries/StarCitizen';
const list = dir => { try { return fs.readdirSync(dir); } catch { return []; } };
const text = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

/** Joins a path; Linux tells upper and lower case apart and the game does not, so each part is looked up in any case. */
export function find(root, file) {
  return file.split('/').reduce((dir, part) => {
    const exact = path.join(dir, part);
    return fs.existsSync(exact) ? exact : path.join(dir, list(dir).find(name => name.toLowerCase() === part.toLowerCase()) ?? part);
  }, root);
}
const isVersion = dir => fs.existsSync(find(dir, 'Bin64/StarCitizen.exe'));
/** The installed versions (LIVE, PTU ...) in a game folder. */
export const versions = dir => list(dir).map(name => path.join(dir, name)).filter(isVersion);

/** The game folder for what somebody typed or chose: the folder itself, LIVE inside it, the launcher's library or a Wine prefix. */
export function check(given) {
  let dir = String(given || '').trim().replace(/^(["'])(.*)\1$/, '$2');
  if (/^~(?=$|\/)/.test(dir)) dir = os.homedir() + dir.slice(1);
  if (/^[a-z]:$/i.test(dir)) dir += '\\';
  if (!path.isAbsolute(dir)) return null;
  dir = path.resolve(dir);
  if (isVersion(dir)) return path.dirname(dir);
  if (/^bin64$/i.test(path.basename(dir)) && isVersion(path.dirname(dir))) return path.dirname(path.dirname(dir));
  return ['', 'StarCitizen', RSI, 'Program Files/' + RSI, 'drive_c/Program Files/' + RSI, 'pfx/drive_c/Program Files/' + RSI]
    .map(sub => (sub ? find(dir, sub) : dir)).find(d => versions(d).length) ?? null;
}

// The RSI Launcher's log names the library folder it installs to. Newest mention first. Only these paths are taken from it.
export const launcherFolders = log => [...new Set([...log.matchAll(/([A-Za-z]):((?:\\{1,2}[^\\/:*?"<>|\r\n]+)*?\\{1,2}StarCitizen)(?=["'\\,)\r\n]| \(|$)/g)]
  .map(m => `${m[1].toUpperCase()}:${m[2].replace(/\\+/g, '\\')}`).reverse())];
const launcherLogs = roaming => ['log.log', 'log.old.log'].map(f => text(path.join(roaming, 'rsilauncher', 'logs', f))).join('\n');

function windowsPlaces() {
  const places = launcherFolders(launcherLogs(process.env.APPDATA || ''));
  for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (!fs.existsSync(letter + ':\\')) continue;
    for (const sub of ['Program Files/' + RSI, RSI, 'Games/' + RSI, 'Games/StarCitizen', 'StarCitizen', 'RSI/StarCitizen', 'Program Files (x86)/' + RSI]) places.push(path.join(letter + ':\\', sub));
  }
  return places;
}
// On Linux the game is inside a Wine prefix: LUG Helper, Lutris, Bottles, Heroic, Steam or plain Wine.
function linuxPlaces(home) {
  const config = path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'starcitizen-lug'), each = dir => list(dir).map(name => path.join(dir, name));
  const steam = ['.local/share/Steam', '.steam/steam', '.var/app/com.valvesoftware.Steam/.local/share/Steam'].map(d => path.join(home, d));
  const prefixes = [text(path.join(config, 'winedir.conf')).trim(), process.env.WINEPREFIX, path.join(home, 'Games', 'star-citizen'), ...each(path.join(home, 'Games')),
    ...each(path.join(home, 'Games/Heroic/Prefixes/default')), path.join(home, '.wine'), ...each(path.join(home, '.local/share/bottles/bottles')),
    ...each(path.join(home, '.var/app/com.usebottles.bottles/data/bottles/bottles')), ...steam.flatMap(s => each(path.join(s, 'steamapps/compatdata')).map(d => path.join(d, 'pfx')))].filter(Boolean);
  const fromLogs = prefix => each(path.join(prefix, 'drive_c', 'users')).flatMap(user => launcherFolders(launcherLogs(path.join(user, 'AppData', 'Roaming'))))
    .map(dir => find(dir[0] === 'C' ? path.join(prefix, 'drive_c') : path.join(prefix, 'dosdevices', dir[0].toLowerCase() + ':'), dir.slice(3).replace(/\\/g, '/')));
  return [text(path.join(config, 'gamedir.conf')).trim(), ...prefixes.flatMap(p => [p, ...fromLogs(p)])].filter(Boolean);
}
const lastPlayed = dir => Math.max(0, ...versions(dir).map(v => { try { return fs.statSync(find(v, 'Game.log')).mtimeMs; } catch { return 0; } }));

/** Looks in the usual places; with several games, the one played last. */
export function detect(home = os.homedir()) {
  const found = [...new Set((WIN ? windowsPlaces() : linuxPlaces(home)).map(check).filter(Boolean))];
  return found.map(dir => ({ dir, at: lastPlayed(dir) })).sort((a, b) => b.at - a.at)[0]?.dir ?? null;
}

/** The folder to use now: SC_GAME_DIR, then the one chosen when installing, then a search (at most every 30 seconds). */
let searched = 0, last = null;
export function gameFolder() {
  if (process.env.SC_GAME_DIR) return check(process.env.SC_GAME_DIR) ?? process.env.SC_GAME_DIR;
  let chosen = null;
  try { chosen = check(JSON.parse(text(SETTINGS)).gameDir); } catch { /* not installed, or nothing chosen */ }
  if (chosen) return chosen;
  if (!last && Date.now() - searched > 30000) { searched = Date.now(); last = detect(); }
  return last;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), value = name => (args.includes(name) ? args[args.indexOf(name) + 1] ?? '' : null);
  if (value('--save') !== null) {
    fs.mkdirSync(path.dirname(SETTINGS), { recursive: true });
    fs.writeFileSync(SETTINGS, JSON.stringify({ gameDir: check(value('--save')) ?? value('--save') }, null, 2) + '\n');
  } else {
    const result = (args.includes('--detect') ? detect() : check(value('--check'))) ?? '';
    if (value('--out')) fs.writeFileSync(value('--out'), result); else console.log(result);
  }
}
