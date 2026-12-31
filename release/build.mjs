// Builds the installer for the system it runs on, into dist/: npm run build
//   Windows: SC-Ship-Page-Setup-<version>.exe (release/setup.iss; needs Inno Setup 6)
//   Linux:   sc-ship-page-<version>-linux-x64.tar.gz with install.sh
// Both bring the Node.js that runs this script. The version is package.json's.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIST = path.join(ROOT, 'dist'), WIN = process.platform === 'win32';
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
if (process.arch !== 'x64') throw new Error('The installers are for x64; build them with an x64 Node.js.');
const top = `sc-ship-page-${version}-linux-x64`, stage = path.join(DIST, WIN ? 'windows' : top), app = WIN ? stage : path.join(stage, 'app');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
for (const f of ['server.mjs', 'schema.mjs', 'gamelog.mjs', 'gamefolder.mjs', 'testdata.mjs', 'package.json', 'LICENSE']) fs.copyFileSync(path.join(ROOT, f), path.join(app, f));
fs.cpSync(path.join(ROOT, 'web'), path.join(app, 'web'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'release', 'INSTALL.md'), path.join(stage, 'README.txt'));
fs.copyFileSync(process.execPath, path.join(app, WIN ? 'node.exe' : 'node'));

// Node.js's own licence: next to its program in the official downloads, else from its repository.
const bin = path.dirname(process.execPath), near = [path.join(bin, 'LICENSE'), path.join(bin, '..', 'LICENSE')].find(f => fs.existsSync(f) && /Node\.js/.test(fs.readFileSync(f, 'utf8')));
let licence = near && fs.readFileSync(near, 'utf8');
if (!licence) {
  const r = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!r.ok) throw new Error('The Node.js licence could not be read: ' + r.status);
  licence = await r.text();
}
fs.writeFileSync(path.join(app, 'NODE-LICENSE.txt'), `This folder contains Node.js ${process.version} (https://nodejs.org).\n\n` + licence);

if (WIN) {
  fs.copyFileSync(path.join(ROOT, 'Start Ship Page.cmd'), path.join(app, 'Start Ship Page.cmd'));
  fs.copyFileSync(path.join(ROOT, 'release', 'icon.ico'), path.join(app, 'icon.ico'));
  const iscc = [process.env.ISCC, ...[process.env.LOCALAPPDATA + '\\Programs', process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map(d => d + '\\Inno Setup 6\\ISCC.exe')].find(f => f && fs.existsSync(f));
  if (!iscc) throw new Error('Inno Setup 6 was not found: https://jrsoftware.org/isdl.php');
  execFileSync(iscc, ['/Qp', `/DVersion=${version}`, path.join(ROOT, 'release', 'setup.iss')], { stdio: 'inherit' });
} else {
  fs.copyFileSync(path.join(ROOT, 'release', 'icon.png'), path.join(app, 'icon.png'));
  for (const [f, to] of [['install.sh', stage], ['uninstall.sh', app]]) { fs.copyFileSync(path.join(ROOT, 'release', f), path.join(to, f)); fs.chmodSync(path.join(to, f), 0o755); }
  fs.chmodSync(path.join(app, 'node'), 0o755);
  execFileSync('tar', ['--owner=0', '--group=0', '--numeric-owner', '-czf', path.join(DIST, top + '.tar.gz'), '-C', DIST, top], { stdio: 'inherit' });
}
fs.rmSync(stage, { recursive: true, force: true });
for (const f of fs.readdirSync(DIST)) console.log(`${f}  ${(fs.statSync(path.join(DIST, f)).size / 1e6).toFixed(1)} MB`);
