// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 turbomursu
// Standalone ship page at http://127.0.0.1:4189: the MFD pages in a browser, left and right MFD side by side.
// The data comes from Star Citizen's own local telemetry API (read-only); only whether the helmet is on, which the API does
// not send, is read from Game.log. /test shows made-up data. Only this PC can open it.
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { find, gameFolder, versions } from './gamefolder.mjs';
import { follow } from './gamelog.mjs';
import { loadSchema, makeDecoder, ROOT } from './schema.mjs';
import * as test from './testdata.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = Number(process.env.SHIP_PAGE_PORT || 4189);
// LIVE, PTU ...: the one whose Game.log was written last is the one being played.
function target() {
  const library = gameFolder();
  if (!library) return null;
  let root = find(library, 'LIVE'), newest = 0;
  for (const dir of versions(library)) {
    try { const t = fs.statSync(find(dir, 'Game.log')).mtimeMs; if (t > newest) { newest = t; root = dir; } } catch { /* never started */ }
  }
  return { root, attributes: find(root, 'user/client/0/Profiles/default/attributes.xml') };
}
const openPage = () => { // --open: show the page in the browser
  if (!process.argv.includes('--open')) return;
  const url = `http://127.0.0.1:${PORT}/`, [cmd, ...args] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : ['xdg-open', url];
  spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => console.log('Open the page in your browser: ' + url)).unref();
};
const OFF = { ok: false, text: 'Connecting to the game' };
const unescapeXml = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const clients = new Set();
let game = null, connecting = false, retry = null, status = OFF, latest = null, events = [], lastSent = 0, lastFrame = 0;
let decoder = null, gameLog = null;

const write = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const push = (event, data) => { for (const c of clients) write(c, event, data); };
const say = (ok, text) => { if (status.ok !== ok || status.text !== text) { status = { ok, text }; push('status', status); } };
const helmetOn = () => gameLog?.state().helmet?.on ?? null; // null: not known
function followHelmet(root) {
  if (gameLog?.root === root) return;
  gameLog?.stop();
  let was;
  gameLog = { root, ...follow(path.join(root, 'Game.log'), s => { const on = s.helmet?.on ?? null; if (on !== was) { was = on; push('helmet', on); } }) };
}
const wanted = () => clients.size > 0; // connected to the game only while a page is open
function drop() { const g = game; game = null; g?.destroy(); latest = null; }
function lost(text) {
  drop(); say(false, text); clearTimeout(retry);
  retry = wanted() ? setTimeout(() => { retry = null; connect(); }, 3000) : null;
}
function rest() {
  if (wanted()) return;
  gameLog?.stop(); gameLog = null; clearTimeout(retry); retry = null;
  drop(); status = OFF;
}

async function connect() {
  if (game || connecting || retry || !wanted()) return;
  connecting = true;
  try {
    const game = target();
    if (!game) return lost('Star Citizen was not found. Run the installer again to choose its folder');
    const { root, attributes } = game;
    followHelmet(root);
    let xml; try { xml = await fs.promises.readFile(attributes, 'utf8'); } catch { return lost('Game settings file not found'); }
    const pass = /name="GameTelemetryPassphrase" value="([^"]*)"/.exec(xml)?.[1];
    if (!pass) return lost('Turn on Game Telemetry in the game options');
    const session = http2.connect('http://127.0.0.1:' + (process.env.SC_TELEMETRY_PORT || 2942));
    const up = await new Promise(resolve => { session.once('connect', () => resolve(true)); session.once('error', () => resolve(false)); });
    if (!up) { session.destroy(); return lost('Game telemetry is not running. Start the game with Game Telemetry on'); }
    // The layout is read only once the game answers: it comes from the exe of the game that is running.
    try { decoder = makeDecoder(await loadSchema(find(root, 'Bin64/StarCitizen.exe'), path.join(HERE, 'data', 'schema.json'))); }
    catch (e) { session.destroy(); return lost('Could not read the telemetry layout: ' + e.message); }
    if (!wanted()) { session.destroy(); return; }
    stream(session, unescapeXml(pass));
  } finally { connecting = false; }
}

function stream(g, pass) {
  game = g;
  const mine = f => (...a) => { if (game === g) f(...a); };
  g.on('error', mine(() => lost('The game closed the connection'))); g.on('close', mine(() => lost('The game closed the connection')));
  const r = g.request({ ':method': 'POST', ':path': '/sc.game.telemetry.v1.GameTelemetryService/TelemetryStream', 'content-type': 'application/grpc', te: 'trailers', authorization: 'Bearer ' + pass });
  const ended = mine(h => {
    const code = h['grpc-status'];
    if (code && code !== '0') lost(code === '16' ? 'The game did not accept the telemetry passphrase' : `The game ended the stream (code ${code})`);
  });
  r.on('response', mine(h => { ended(h); if (game) say(true, 'Connected, waiting for you to be in the game'); }));
  r.on('trailers', ended); r.on('error', mine(() => lost('The stream stopped'))); r.on('end', mine(() => lost('The stream ended')));
  let buf = Buffer.alloc(0);
  r.on('data', mine(d => {
    buf = Buffer.concat([buf, d]);
    let frame = null;
    while (buf.length >= 5) {
      const size = buf.readUInt32BE(1);
      if (size > 4e6) return lost('Unexpected data');
      if (buf.length < 5 + size) break;
      try { frame = decoder(buf.subarray(5, 5 + size), ROOT); } catch { return lost('Could not read the data (did a game update change it?)'); }
      buf = buf.subarray(5 + size);
      if (frame.events) events.push(...frame.events.events);
    }
    if (!frame) return;
    latest = frame; lastFrame = Date.now(); say(true, 'Live');
    if (lastFrame - lastSent >= 95 || events.length) { lastSent = lastFrame; push('frame', { at: lastFrame, events, frame }); events = []; }
  }));
  r.end(Buffer.alloc(5));
}

function testStream(req, res) {
  const start = Date.now(), first = test.LOOP / 6 * (Number(new URL(req.url, 'http://x').searchParams.get('scene')) || 0);
  let was = -1;
  const tick = () => {
    const t = first + (Date.now() - start) / 1000, n = test.scene(t), fresh = n !== was;
    was = n;
    if (fresh) write(res, 'status', { ok: true, text: test.label(t) });
    write(res, 'helmet', test.helmetOn(t));
    write(res, 'frame', { at: Date.now(), events: fresh ? test.happened(n) : [], frame: test.frame(t) });
  };
  tick();
  const timer = setInterval(tick, 100);
  req.on('close', () => clearInterval(timer));
}

const FILES = { '/': ['text/html', 'page.html'], '/test': ['text/html', 'page.html'], '/mfd.js': ['text/javascript', 'mfd.js'] };
const server = http.createServer((req, res) => {
  const reply = (type, text) => { res.setHeader('Content-Type', type + '; charset=utf-8'); res.end(text); };
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  if (req.headers.host !== '127.0.0.1:' + PORT || (req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate') || req.method !== 'GET') {
    res.writeHead(403); return res.end('Only this PC may read this page.');
  }
  const { pathname } = new URL(req.url, 'http://127.0.0.1');
  if (Object.hasOwn(FILES, pathname)) return reply(FILES[pathname][0], fs.readFileSync(path.join(HERE, 'web', FILES[pathname][1]), 'utf8'));
  if (pathname === '/test-stream' || pathname === '/stream') res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
  if (pathname === '/test-stream') return testStream(req, res);
  if (pathname === '/stream') {
    clients.add(res); connect(); write(res, 'status', status); write(res, 'helmet', helmetOn());
    if (latest) write(res, 'frame', { at: Date.now(), events: [], frame: latest });
    req.on('close', () => { clients.delete(res); rest(); });
    return;
  }
  res.writeHead(404); res.end();
});
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') { console.log(e.message); process.exit(1); }
  console.log(`The ship page is already running: http://127.0.0.1:${PORT}`); openPage(); // nothing else to do: the program ends here
});
server.listen(PORT, '127.0.0.1', () => { console.log(`Ship page: http://127.0.0.1:${PORT}   (made-up data: /test)`); openPage(); });
