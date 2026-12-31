import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, detect, find, launcherFolders, versions } from '../gamefolder.mjs';
import { pageHtml } from '../web/mfd.js';
import * as scenes from '../testdata.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = t => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ship page ')));  t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const game = (dir, name = 'LIVE', bin = 'Bin64') => { fs.mkdirSync(path.join(dir, name, bin), { recursive: true }); fs.writeFileSync(path.join(dir, name, bin, 'StarCitizen.exe'), ''); return dir; };
const LIBRARY = 'Program Files/Roberts Space Industries/StarCitizen';

test('check accepts the game folder, a folder in it or one that holds it, and nothing else', t => {
  const dir = temp(t), sc = game(path.join(dir, 'drive_c', LIBRARY));
  for (const given of [sc, sc + path.sep, `"${sc}"`, path.join(sc, 'LIVE'), path.join(sc, 'LIVE', 'Bin64'), path.dirname(sc), dir]) assert.equal(check(given), sc, given);
  for (const given of ['', null, 'LIVE', path.join(dir, 'nothing'), os.tmpdir()]) assert.equal(check(given), null, String(given));
});
test('folder names are found in any case', t => {
  const dir = temp(t); game(dir, 'live', 'bin64');
  assert.equal(versions(dir).length, 1);
  assert.ok(fs.existsSync(find(dir, 'LIVE/Bin64/StarCitizen.exe')));
});
test("the launcher's log gives the library folders, newest first", () => {
  const log = String.raw`{ "x": "C:\\Program Files\\Roberts Space Industries\\StarCitizen\\LIVE\\StarCitizen_Launcher.exe" }
Installing to d:\Games\My SC\StarCitizen (type: update)
file C:\Games\StarCitizen Tools\x and "E:\\StarCitizen\\PTU"`;
  assert.deepEqual(launcherFolders(log), ['E:\\StarCitizen', 'D:\\Games\\My SC\\StarCitizen', 'C:\\Program Files\\Roberts Space Industries\\StarCitizen']);
});
test('Linux: finds the game in the usual Wine prefixes, the one played last', { skip: process.platform === 'win32' }, t => {
  const home = temp(t); assert.equal(detect(home), null);
  const old = game(path.join(home, '.wine/drive_c', LIBRARY)); fs.writeFileSync(path.join(old, 'LIVE/Game.log'), ''); fs.utimesSync(path.join(old, 'LIVE/Game.log'), 1, 1);
  assert.equal(detect(home), old);
  const lug = game(path.join(home, 'Games/star-citizen/drive_c', LIBRARY)); fs.writeFileSync(path.join(lug, 'LIVE/Game.log'), '');
  assert.equal(detect(home), lug);
  // Another library folder, named only in the launcher's log in the prefix.
  const other = game(path.join(home, '.wine/drive_c/My Games/StarCitizen')), logs = path.join(home, '.wine/drive_c/users/me/AppData/Roaming/rsilauncher/logs');
  fs.mkdirSync(logs, { recursive: true }); fs.writeFileSync(path.join(logs, 'log.log'), String.raw`"C:\\My Games\\StarCitizen\\LIVE"`);
  fs.writeFileSync(path.join(other, 'LIVE/Game.log'), ''); fs.utimesSync(path.join(other, 'LIVE/Game.log'), 4e9, 4e9);
  assert.equal(detect(home), other);
});
test('command line: the answer goes to a file for the installer', t => {
  const dir = temp(t), sc = game(path.join(dir, 'SC é')), out = path.join(dir, 'out.txt');
  const run = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'gamefolder.mjs'), ...args]);
  run('--check', path.join(sc, 'LIVE'), '--out', out); assert.equal(fs.readFileSync(out, 'utf8'), sc);
  run('--check', dir + 'x', '--out', out); assert.equal(fs.readFileSync(out, 'utf8'), '');
});
test('every page draws every test scene without broken values', () => {
  for (let n = 0; n < 6; n++) for (const page of ['ship', 'nav', 'combat', 'systems', 'pilot', 'mission', 'server']) {
    assert.doesNotMatch(pageHtml(page, scenes.frame(n * scenes.LOOP / 6 + 15)), /undefined|NaN|\[object/, `${page}, scene ${n}`);
  }
});
test('shields are grey in NAV mode, where the game drains them, and red when low in SCM mode', () => {
  const f = scenes.frame(3 * scenes.LOOP / 6); f.vehicle.state.shields.faces = [0, 0, 0, 0];
  for (const page of ['ship', 'combat']) for (const [mode, cls] of [['SCM', 'x'], ['NAVIGATION', 'm']]) {
    f.vehicle.state.master_mode.mode = 'VEHICLE_MASTER_MODE_' + mode;
    assert.ok(pageHtml(page, f).includes(`SHIELDS</div><div class="v ${cls}">0%`), page + ' ' + mode);
  }
  assert.ok(pageHtml('combat', f).includes('f fr m"'));
});
test('server: serves the page to this computer only, and says when the game is not running', { timeout: 20000 }, async t => {
  const dir = temp(t), port = 4391, sc = game(dir);
  fs.mkdirSync(path.join(sc, 'LIVE/USER/Client/0/profiles/Default'), { recursive: true });
  fs.writeFileSync(path.join(sc, 'LIVE/USER/Client/0/profiles/Default/attributes.xml'), '<Attr name="GameTelemetryPassphrase" value="x"/>');
  const server = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], { env: { ...process.env, SHIP_PAGE_PORT: String(port), SC_GAME_DIR: sc, SC_TELEMETRY_PORT: '4394' } });
  t.after(() => { server.kill(); });
  await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('exit', reject); });
  const get = (url, headers = {}) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port, path: url, headers }, resolve).on('error', reject));
  const status = async (...a) => { const r = await get(...a); r.destroy(); return r.statusCode; };
  assert.deepEqual([await status('/'), await status('/test'), await status('/mfd.js'), await status('/server.mjs')], [200, 200, 200, 404]);
  assert.equal(await status('/', { host: 'example.com' }), 403);
  const read = async (url, until) => { const r = await get(url); let text = ''; for await (const d of r) { text += d; if (until.test(text)) break; } return text; };
  assert.match(await read('/test-stream?scene=5', /event: frame/), /event: helmet\ndata: false/);
  await read('/stream', /Game telemetry is not running/);
});
