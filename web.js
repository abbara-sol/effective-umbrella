// Serves the game page and rebuilds it whenever something in game/ changes.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { fork } = require('child_process');
const PUBLIC = path.join(__dirname, 'public'), GAME = path.join(__dirname, 'game'), TOOLS = path.join(__dirname, 'tools');
let page = null, gz = null, version = '', building = false, again = false, timer;
function load() {
  try {
    page = fs.readFileSync(path.join(PUBLIC, 'index.html'));
    version = fs.readFileSync(path.join(PUBLIC, 'version'), 'utf8');
    gz = zlib.gzipSync(page);
  } catch (e) { /* not built yet */ }
}
function build() {
  if (building) { again = true; return; }
  building = true;
  // a separate process, so the game keeps ticking while packaging
  fork(path.join(TOOLS, 'build.js')).on('exit', code => {
    building = false;
    if (!code) load();
    if (again) { again = false; build(); }
  });
}
const changed = () => { clearTimeout(timer); timer = setTimeout(build, 1500); };
for (const [dir, options] of [[GAME, {}], [path.join(GAME, 'extensions'), {}], [path.join(GAME, 'assets'), {}]])
  if (fs.existsSync(dir)) fs.watch(dir, options, changed);
load(); build();
module.exports = (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/version') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end(version); }
  if (url !== '/' && url !== '/index.html') { res.writeHead(404); return res.end(); }
  if (!page) { res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', Refresh: '3' }); return res.end('<body style="background:#000;color:#fff">Loading...'); }
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: '"' + version + '"' };
  if (req.headers['if-none-match'] === headers.ETag) { res.writeHead(304, headers); return res.end(); }
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (zip) headers['Content-Encoding'] = 'gzip';
  res.writeHead(200, headers); res.end(zip ? gz : page);
};
