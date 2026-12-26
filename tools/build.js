// Builds public/index.html with the official TurboWarp Packager (real TurboWarp runtime).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const Packager = require('@turbowarp/packager');
const { read, sb3 } = require('./project');
const { patchProject, patchExtension } = require('./autoconnect');
const OUT = path.join(__dirname, '..', 'public');
const SERVER_URL = process.env.SERVER_URL || ''; // only for static hosting such as GitHub Pages
(async () => {
  const project = read();
  if (!patchProject(project)) console.warn('WARNING: the server URL question was not found; the game will not auto-connect');
  const data = await sb3(project, (id, code) => patchExtension(id, code, SERVER_URL));
  const loaded = await Packager.loadProject(data);
  const packager = new Packager.Packager();
  packager.project = loaded;
  const o = packager.options;
  // same as the _twconfig_ comment in the project
  Object.assign(o, { framerate: 0, highQualityPen: true, maxClones: 300, fencing: false, miscLimits: false,
    stageWidth: 640, stageHeight: 400, autoplay: true, target: 'html' });
  for (const c of Object.values(o.controls)) c.enabled = false; // no green flag / stop / fullscreen buttons
  o.app.windowTitle = 'KitPVP';
  o.packagedRuntime = false;
  // the version changes only when the game or the builder changes (zip timestamps are ignored)
  const hash = crypto.createHash('sha256').update(JSON.stringify(project)).update(fs.readFileSync(__filename));
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'game', 'assets')).sort()) hash.update(f).update(fs.readFileSync(path.join(__dirname, '..', 'game', 'assets', f)));
  const version = hash.digest('hex').slice(0, 32);
  // reload open pages after a rebuild (only when served by server.js)
  o.custom.js = `if (/^https?:$/.test(location.protocol)) { const v = ${JSON.stringify(version)};
    setInterval(() => fetch('version', { cache: 'no-store' }).then(r => r.ok ? r.text() : v)
      .then(t => { if (/^[0-9a-f]{32}$/.test(t) && t !== v) location.reload(); }).catch(() => {}), 5000); }`;
  const result = await packager.package();
  fs.mkdirSync(OUT, { recursive: true });
  // write then rename: a failed build keeps the last good page
  fs.writeFileSync(path.join(OUT, 'index.tmp'), result.data);
  fs.renameSync(path.join(OUT, 'index.tmp'), path.join(OUT, 'index.html'));
  fs.writeFileSync(path.join(OUT, 'version'), version);
  console.log('Built public/index.html (' + (result.data.length / 1e6).toFixed(1) + ' MB)');
})().catch(e => { console.error('Build failed:', e); process.exit(1); });
