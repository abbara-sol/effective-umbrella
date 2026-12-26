// The 512 x 264 x 512 world. Maps 2 and 4 are block-for-block builds in maps/; the other three
// come from the generator in maps.js (256 wide) and sit in the middle with flat ground around them.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const gen = require('./maps');
const W = 512, H = 264, D = 512, AIR = 46, OFF = 128;
const SOFT = "㐂㒼㓁㓷㔉㔋㖙㛏㜆㝦㟥㟭㟯"; // carpets, lanterns...: you walk through them
const cache = new Map();

function fromFile(kind) {
  let c = cache.get(kind);
  if (!c) {
    const text = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'maps', kind + '.map.gz'))).toString('utf8');
    const nl = text.indexOf('\n'), info = JSON.parse(text.slice(0, nl)), data = new Uint16Array(W * D * H).fill(AIR);
    let col = 0, y = 0;
    for (let i = nl + 1; i < text.length; i++) {
      const k = text.charCodeAt(i);
      if (k === 10) { col++; y = 0; } else data[col * H + y++] = k;
    }
    cache.set(kind, c = { data, info });
  }
  return Object.assign(c.data.slice(), { caves: [], spawnAt: c.info.spawn, area: c.info.area });
}

function generated(kind, seed) {
  const s = gen.makeMap(kind, seed), h = gen.H, out = new Uint16Array(W * D * H).fill(AIR);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const a = x - OFF, c = z - OFF, at = (x + z * W) * H;
    if (a >= 0 && c >= 0 && a < gen.W && c < gen.D) { const from = (a + c * gen.W) * h; for (let y = 0; y < h; y++) out[at + y] = s[from + y].charCodeAt(0); }
    else if (kind === 3) { const from = (1 + gen.W * ((x * 7 + z * 13) % 128)) * h; for (let y = 0; y < h; y++) out[at + y] = s[from + y].charCodeAt(0); } // the cavern stays closed
    else { out[at] = 98; out.fill(115, at + 1, at + 11); out[at + 11] = 103; } // bedrock, stone, grass
  }
  return Object.assign(out, {
    caves: (s.caves || []).map(([x, y, z]) => [x + OFF, y, z + OFF]), roof: s.roof,
    spawnAt: s.spawnAt && s.spawnAt.map(v => v + OFF), area: [OFF + 28, OFF + 28, gen.W - 56, gen.D - 56],
  });
}

const makeMap = (kind, seed) => fs.existsSync(path.join(__dirname, 'maps', kind + '.map.gz')) ? fromFile(kind) : generated(kind, seed);

// what goes over the network: one line per column, the air above it left out
function wire(map) {
  const cols = new Array(W * D);
  for (let c = 0; c < W * D; c++) {
    const at = c * H; let n = H; while (n && map[at + n - 1] === AIR) n--;
    cols[c] = String.fromCharCode.apply(null, map.subarray(at, at + n));
  }
  return cols.join('\n');
}

// small picture for the vote screen: 128 x 128 columns over the built part of the map
function preview(map) {
  const [ax, az, aw, ad] = map.area, side = Math.max(aw, ad), step = side / 128;
  const x0 = ax + aw / 2 - side / 2, z0 = az + ad / 2 - side / 2;
  let out = '';
  for (let z = 0; z < 128; z++) for (let x = 0; x < 128; x++) {
    const wx = Math.max(0, Math.min(W - 1, Math.floor(x0 + x * step))), wz = Math.max(0, Math.min(D - 1, Math.floor(z0 + z * step)));
    const base = (wx + wz * W) * H;
    let t = -1; for (let y = map.roof || H - 1; y >= 0; y--) { const c = map[base + y]; if (c !== AIR && !'tfq!?,'.includes(String.fromCharCode(c))) { t = y; break; } }
    if (t < 0) { out += '00.'; continue; }
    out += String.fromCharCode(48 + Math.round(t * 2 / Math.max(2, step)), 48) + String.fromCharCode(map[base + t]);
  }
  return out;
}

module.exports = { W, H, D, MAP_NAMES: gen.MAP_NAMES, SOFT, makeMap, preview, wire };
