// PvP World server — authoritative: inventory, hits, HP, items, pearls, blocks, loot.
const WebSocket = require('ws');
const fs = require('fs'), http = require('http'), https = require('https');
const PORT = +process.env.PORT || 8080;
const BOTS = process.env.BOTS === undefined ? 2 : +process.env.BOTS;
const TICK = 50; // one update every 0.02 s
const ROUND = +process.env.ROUND || 300, VOTE = +process.env.VOTE || 15, WINDOW = 8;

const { W, H, D, MAP_NAMES, SOFT, makeMap, preview, wire } = require('./world');

// ---------- items ----------
// id: [name, maxStack, damage, armorSlot(0..3), defense]
const I = {
  1: ['Diamond Sword', 1, 7], 2: ['Netherite Sword', 1, 9], 3: ['Diamond Axe', 1, 8], 4: ['Diamond Pickaxe', 1, 3],
  5: ['Mace', 1, 6], 7: ['Golden Apple', 64], 8: ['Enchanted Golden Apple', 64], 9: ['Ender Pearl', 16],
  10: ['Elytra', 1, 0, 1, 0], 11: ['Firework Rocket', 64], 12: ['Totem of Undying', 1], 13: ['Cobweb', 64], 14: ['Oak Planks', 64],
  15: ['Splash Potion of Healing', 1], 16: ['Potion of Swiftness', 1], 17: ['Potion of Strength', 1],
  18: ['Diamond Helmet', 1, 0, 0, 3], 19: ['Diamond Chestplate', 1, 0, 1, 8], 20: ['Diamond Leggings', 1, 0, 2, 6], 21: ['Diamond Boots', 1, 0, 3, 3],
  26: ['Iron Sword', 1, 6], 29: ['Netherite Hoe', 1, 7], 30: ['War Hammer', 1, 11], 31: ['Spear', 1, 7], 32: ['Daggers', 1, 4],
  33: ['Stick', 1, 1], 34: ['Bow', 1, 1], 35: ['Arrow', 64], 36: ['Flint and Steel', 1], 6: ['Water Bucket', 1], 27: ['Bucket', 1], 37: ['Fire Charge', 16], 38: ['Trident', 1, 3], 39: ['Fishing Rod', 1, 2], 40: ['Wind Charge', 64], 41: ['Snowball', 16],
  42: ['Obsidian', 64], 43: ['End Crystal', 64],
  22: ['Netherite Helmet', 1, 0, 0, 4], 23: ['Netherite Chestplate', 1, 0, 1, 9], 24: ['Netherite Leggings', 1, 0, 2, 7], 25: ['Netherite Boots', 1, 0, 3, 4],
};
I[44] = ['Shield', 1];
// every solid block is also an item (ids 45+), same order as the client
const BLOCKS = 'gdswlcanrieymhjkxz123456789@#$%^&*=+-~;:'.replace('x', '');
[...BLOCKS].forEach((c, i) => I[45 + i] = ['Block', 64]);
const PLACE = { 13: 'q', 14: 'p', 42: 'o' }; [...BLOCKS].forEach((c, i) => PLACE[45 + i] = c);
Object.assign(I, { 84: ['Sticky Piston', 64], 85: ['Redstone Dust', 64], 86: ['Lever', 64], 87: ['Oak Button', 64], 88: ['Slime Block', 64], 89: ['Observer', 64], 90: ['Sculk Sensor', 64], 91: ['TNT', 64] });
for (let i = 84; i <= 91; i++) PLACE[i] = 'rs';
const BOWS = [34, 93, 94];
Object.assign(I, { 95: ['Echo Shard', 1], 97: ['Chorus Fruit', 16] });
I[99] = ['Broken Elytra', 1];
I[92] = ['Respawn Anchor', 64]; PLACE[92] = 'À';
const ANCHOR = 'ÀÁÂÃÄ', GLOW = 45 + BLOCKS.indexOf('y'); // block letter = number of charges
const dropOf = c => c >= 'À' && c <= 'Ä' ? 92 : rs.itemOf(c) || (c === 'p' ? 14 : c === 'q' ? 13 : c === 'o' ? 42 : BLOCKS.includes(c) ? 45 + BLOCKS.indexOf(c) : 0);
const MATS = [['grass', 'gl2-~tf!?,mx'], ['gravel', 'd'], ['sand', 'a$'], ['snow', 'n'], ['wood', 'wpz78=+;'], ['cloth', '45'], ['glass', 'hiy'], ['netherrack', '@'], ['nether_bricks', '#'], ['soul_sand', ':'], ['cobweb', 'q']];
const matOf = c => 'b' + ((MATS.find(m => m[1].includes(c)) || ['stone'])[0]); // place sound
// Java Edition durability
const DUR = { 1: 1561, 2: 2031, 3: 1561, 4: 1561, 5: 500, 6: 500, 10: 432, 18: 363, 19: 528, 20: 495, 21: 429, 22: 407, 23: 592, 24: 555, 25: 481, 26: 250, 27: 1561, 28: 1561, 29: 2031, 30: 500, 31: 1561, 32: 250, 34: 384, 38: 250, 39: 64, 44: 336, 93: 384, 94: 384, 98: 250, 36: 64 };
const lv = (s, k) => (s && s[3] && s[3][k]) || 0;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const SW = [1, 2, 26], AXE = [3], TOOL = [3, 4, 29], ARMOR = [18, 19, 20, 21, 22, 23, 24, 25];
// name: [max level, items it fits]
const ENCH = {
  lunge: [3, [31]], sharpness: [5, [...SW, ...AXE, 29, 30, 32]], fire_aspect: [2, [...SW, 32]], frost: [2, [...SW, 32]], knockback: [2, [...SW, 32, 33]],
  density: [5, [5]], wind_burst: [3, [5]], efficiency: [5, TOOL], power: [5, [34]], punch: [2, [34]], flame: [1, [34]], infinity: [1, [34]],
  protection: [4, ARMOR], fire_protection: [4, ARMOR], blast_protection: [4, ARMOR], projectile_protection: [4, ARMOR], breach: [4, [5]], thorns: [3, ARMOR], feather_falling: [4, [21, 25]], unbreaking: [3, Object.keys(DUR).map(Number).filter(i => i !== 31)],
};
const enchText = e => Object.entries(e || {}).map(([k, v]) => k.replace(/_/g, ' ').toUpperCase() + ' ' + (ROMAN[v] || v)).join(', ');
function enchant(p, name, level) { // /enchant: the held item only
  const s = p.inv[p.sel], e = ENCH[name];
  if (!e) return 'التطويرات: ' + Object.keys(ENCH).join(', ');
  if (!s[0] && e[1] !== ARMOR) return 'امسك ايتم اول';
  const n = Math.max(1, Math.min(255, level || 1)); // ops may go up to 255
  if (!e[1].includes(s[0])) { // armor enchants fall back to what you wear
    const worn = e[1] === ARMOR ? [36, 37, 38, 39].filter(i => ARMOR.includes(p.inv[i][0])) : [];
    if (!worn.length) return 'هذا التطوير ما يركب على ' + (I[s[0]] || ['air'])[0];
    for (const i of worn) p.inv[i][3] = { ...p.inv[i][3], [name]: n };
    p.invDirty = true; soundAt(p, 'level'); return 'Armor: ' + name + ' ' + n;
  }
  s[3] = { ...s[3], [name]: n }; p.invDirty = true; soundAt(p, 'level');
  return I[s[0]][0] + ': ' + enchText(s[3]);
}
function wear(p, i, n) {
  if (p.bot) return; const s = p.inv[i], max = DUR[s[0]]; if (!max) return;
  if (lv(s, 'unbreaking') && Math.random() > 1 / (lv(s, 'unbreaking') + 1)) return;
  s[2] = (s[2] || 0) + n; p.invDirty = true;
  if (s[0] === 10 && s[2] >= max) { p.inv[i] = [99, 1]; out(p, 'C', 'ELYTRA BROKEN!'); return; } // stays, but cannot fly
  if (s[2] >= max) { out(p, 'C', I[s[0]][0].toUpperCase() + ' BROKE!'); p.inv[i] = [0, 0]; soundAt(p, 'itembreak'); }
}
// which slot holds a shield that right click would raise (-1 = none)
function shieldSlot(p) {
  const it = p.inv[p.sel][0];
  if (it === 44) return p.sel;
  if (p.inv[40][0] !== 44) return -1;
  return EATS.includes(it) || SHOTS[it] || PLACE[it] || [6, 27, 11, 34, 38, 39, 43, 93, 94, 95, 96, 97, 98].includes(it) || (I[it] && I[it][3] !== undefined) ? -1 : 40;
}
const rep = (id, n, k) => Array.from({ length: k }, () => [id, n]);
const DIA = [18, 19, 20, 21], ONY = [22, 23, 24, 25];
const SHARP = [1, { sharpness: 5, unbreaking: 3 }], PROT = { protection: 4, unbreaking: 3 };
const E = (id, e) => [id, 1, 0, e];
const NETH = { sharpness: 5, unbreaking: 3 };
const KITS = [
  { name: 'Crystal PvP', armor: ONY, off: 12, items: [E(2, NETH), [42, 64], [43, 64], [92, 64], [56, 64], [8, 16], [9, 16], [4, 1], E(5, { density: 5 }), [42, 64], [43, 64], [7, 64], [13, 32], ...rep(12, 1, 12)] },
  { name: 'Anchor PvP', armor: ONY, off: 12, items: [E(2, NETH), [92, 64], [56, 64], [8, 16], [9, 16], [42, 64], [4, 1], [92, 64], [56, 64], [7, 64], ...rep(12, 1, 8)] },
  { name: 'Elytra Mace', armor: [22, 10, 24, 25], off: 12, items: [E(2, NETH), E(5, { wind_burst: 3, density: 5, breach: 4 }), [11, 64], [8, 8], [9, 16], [40, 64], [23, 1], [11, 64], [12, 1], [12, 1], ...rep(15, 1, 8)] },
  { name: 'Storm Stick', armor: ONY, off: 12, items: [E(33, { knockback: 2 }), E(38, { unbreaking: 3 }), [95, 1], E(2, NETH), [8, 8], [9, 16], [40, 64], [12, 1], [12, 1]] },
  { name: 'Redstone Trap', armor: ONY, off: 12, items: [E(2, NETH), [91, 64], [86, 64], [85, 64], [84, 64], [36, 1], [13, 64], [87, 64], [89, 64], [90, 64], [88, 32], [47, 64], [14, 64], [4, 1], [8, 8], [9, 16]] },
  { name: 'Netherite Pot', armor: ONY, off: 12, items: [E(2, NETH), [3, 1], [8, 16], [9, 16], [13, 64], [14, 64], [4, 1], [12, 1], [12, 1], ...rep(15, 1, 14), ...rep(16, 1, 4), ...rep(17, 1, 4)] },
  { name: 'War Tank', armor: ONY, off: 12, items: [E(30, { sharpness: 5 }), [44, 1], [8, 16], [7, 64], [14, 64], [17, 1], ...rep(12, 1, 6), ...rep(15, 1, 6)] },
  { name: 'Spear Mace Elytra', armor: [22, 10, 24, 25], off: 12, items: [E(31, { lunge: 3 }), E(5, { wind_burst: 3, density: 5, breach: 4 }), E(2, NETH), [11, 64], [40, 64], [8, 16], [9, 16], [11, 64], [23, 1], [12, 1], [12, 1], ...rep(15, 1, 8)] },
];

// ---------- rooms ----------
const TNT = String.fromCharCode(0x4E00 + 8 * 32);
const live = m => { for (let i = 0, x = 'x'.charCodeAt(0), t = TNT.charCodeAt(0); i < m.length; i++) if (m[i] === x) m[i] = t; return m; };
const game = { map: live(makeMap(+process.env.START_MAP || 0)), k: +process.env.START_MAP || 0, players: new Set(), loot: [], shots: [], crystals: [], temp: new Map(), lootT: 0, phase: 0, left: ROUND, options: [], votes: new Map(), skip: new Set(), n: 0 };
const rooms = [game];
let nextId = 1;
const inb = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
const get = (rm, x, y, z) => inb(x, y, z) ? String.fromCharCode(rm.map[(x + z * W) * H + y]) : '.';
const water = require('./water'), isWater = water.isWater;
const solid = c => !'.qtfu!?,Å'.includes(c) && !SOFT.includes(c) && !isWater(c) && !rs.thin(c);
const mobs = require('./mobs')({ solidAt: (...a) => solidAt(...a), damage: (...a) => damage(...a), sound: (...a) => sound(...a), out: (...a) => out(...a), nextId: () => nextId++ });
const flows = water({ get: (...a) => get(...a), set: (rm, x, y, z, c) => setBlock(rm, x, y, z, c), inb: (...a) => inb(...a),
  washes: c => 'tf!?,qÅ'.includes(c) || rs.thin(c),
  wash: (rm, x, y, z, c) => { const id = c === 'Å' ? 0 : dropOf(c); if (id) rm.loot.push({ x: x + .5, y: y + .2, z: z + .5, id, n: 1, t: 5, delay: .5 }); rm.temp.delete(x + ',' + y + ',' + z); } });
const accounts = require('./accounts');
const rs = require('./redstone')({
  get: (...a) => get(...a), inb: (...a) => inb(...a), solid: c => solid(c),
  set: (rm, p, c, from) => { // from = where a piston took the block, so its despawn timer moves with it
    if (from) { const k = from.join(','), t = rm.temp.get(k); if (t) { rm.temp.delete(k); rm.temp.set(p.join(','), t); } }
    setBlock(rm, ...p, c);
  },
  drop: (rm, p, c) => { const id = dropOf(c); if (id) rm.loot.push({ x: p[0] + .5, y: p[1] + .2, z: p[2] + .5, id, n: 1, t: 5, delay: .5 }); setBlock(rm, ...p, '.'); },
  push: (rm, b, d, slime) => { for (const o of rm.players) if (!o.dead && !o.bot && Math.abs(o.x - b[0] - .5) < .8 && Math.abs(o.z - b[2] - .5) < .8 && o.y < b[1] + 1.05 && o.y + 1.8 > b[1]) { o.safe = null; const v = slime ? 22 : 8;
    const to = [o.x, o.y, o.z], i = d.findIndex(Boolean);
    to[i] = i === 1 ? (d[1] > 0 ? b[1] + 1.001 : b[1] - 1.81) : b[i * 1] + .5 + d[i] * .81;
    const free = [-.3, .3].every(dx => [0, 1, 1.79].every(dy => [-.3, .3].every(dz => !solidAt(rm, to[0] + dx, to[1] + dy, to[2] + dz))));
    if (free) { const peak = Math.max(o.peak, to[1]); teleport(o, ...to); o.peak = peak; } // no room behind: they stay inside and suffocate
    out(o, 'K', f2(d[0] * v), d[1] > 0 ? v + 1 : 0, f2(d[2] * v)); } },
  boom: (rm, p, owner) => explode(rm, p[0] + .5, p[1] + .5, p[2] + .5, 3.5, 16, owner),
  sound: (rm, name, p) => sound(rm, name, p[0] + .5, p[1] + .5, p[2] + .5, .7),
});
const CX = W / 2, CZ = D / 2;
// seconds to fully charge an attack (Java attack speed)
const COOLDOWN = { 1: .625, 2: .625, 3: 1.0, 4: .83, 5: 1.6, 6: 1.6, 26: .625, 27: .625, 28: .625, 29: .9, 30: 1.25, 31: .95, 32: .3, 33: .8, 38: .8, 39: .6 };
const SWORDS = [1, 2, 26, 27, 28];
const humansOf = rm => [...rm.players].filter(p => !p.bot);
const f2 = v => v.toFixed(2);
// a raw message (world or preview data) goes out on its own, after whatever is already queued
function raw(p, msg) { if (p.bot || p.ws.readyState !== 1) return; if (p.q.length) { p.ws.send(p.q.join('|')); p.unacked++; p.sentAt = Date.now(); p.q.length = 0; } p.ws.send(msg); }
const sound = (rm, name, x, y, z, pitch = 1) => all(rm, 'N', name, x.toFixed(1), y.toFixed(1), z.toFixed(1), pitch);
const soundAt = (p, name, pitch) => sound(p.room, name, p.x, p.y + 1, p.z, pitch);
const fxAt = (p, t, dy = 1) => all(p.room, 'E', p.x.toFixed(2), (p.y + dy).toFixed(2), p.z.toFixed(2), t);
function sendPreviews(rm, only) { for (const p of rm.players) if (!only || p === only) rm.previews.forEach((v, i) => raw(p, '#W|' + i + '|' + v)); }
function sendOptions(rm) { const c = rm.options.map((_, i) => [...rm.votes.values()].filter(v => v === i).length); all(rm, 'O', ...rm.options.map(k => MAP_NAMES[k]), ...c); }
function startVote(rm) {
  rm.phase = 1; rm.left = VOTE; rm.votes.clear(); rm.skip.clear();
  const pool = MAP_NAMES.map((_, i) => i).filter(i => i !== rm.k).sort(() => Math.random() - .5); rm.options = pool.slice(0, 3);
  rm.seeds = rm.options.map(() => Math.random() * 2147483000 | 0); rm.previews = rm.options.map((k, i) => preview(makeMap(k, rm.seeds[i]))); sendPreviews(rm);
  const top = [...rm.players].sort((a, b) => b.kills - a.kills)[0];
  if (top && top.kills) all(rm, 'C', 'ROUND WINNER: ' + top.name + ' (' + top.kills + ')');
  all(rm, 'C', 'VOTE FOR THE NEXT MAP!'); sendOptions(rm);
}
function endVote(rm) {
  for (const o of rm.players) if (o.mob) rm.players.delete(o);
  const c = rm.options.map((_, i) => [...rm.votes.values()].filter(v => v === i).length);
  const best = c.indexOf(Math.max(...c)); rm.k = rm.options[best]; rm.map = live(makeMap(rm.k, rm.seeds && rm.seeds[best]));
  Object.assign(rm, { phase: 0, left: ROUND, loot: [], shots: [], crystals: [] }); rm.temp.clear(); rm.votes.clear();
  for (const p of [...rm.players]) if (p.bot) rm.players.delete(p);
  const str = wire(rm.map);
  for (const p of rm.players) { p.kills = p.deaths = 0; p.last = {}; out(p, 'M', MAP_NAMES[rm.k]); raw(p, '#M|' + MAP_NAMES[rm.k] + '|' + str); spawn(p); }
}
const wetAt = (rm, x, y, z) => { const c = get(rm, Math.floor(x), Math.floor(y), Math.floor(z)); return c === 'q' || isWater(c); };
const solidAt = (rm, x, y, z) => solid(get(rm, Math.floor(x), Math.floor(y), Math.floor(z)));
const out = (p, ...a) => { if (!p.bot) p.q.push(a.join('|')); };
const all = (rm, ...a) => rm.players.forEach(p => out(p, ...a));
function setBlock(rm, x, y, z, c) {
  const old = get(rm, x, y, z); if (old === c || !inb(x, y, z) || old === 'b' || old === 'o') return; rm.map[(x + z * W) * H + y] = c.charCodeAt(0); all(rm, 'B', x, y, z, c); rs.changed(rm, [x, y, z], old, c); flows.changed(rm, x, y, z); }

function spawnPoint(rm) {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * 6.28, d = 3 + Math.random() * 10, [sx, sz] = rm.map.spawnAt || [CX, CZ], x = Math.floor(sx + d * Math.cos(a)), z = Math.floor(sz + d * Math.sin(a));
    for (let y = rm.map.roof || H - 3; y > 0; y--) if (solidAt(rm, x, y, z)) { if (!solidAt(rm, x, y + 1, z) && !solidAt(rm, x, y + 2, z) && !'lwcpvy2-~'.includes(get(rm, x, y, z))) return [x + .5, y + 1.02, z + .5]; break; }
  }
  return [CX + .5, H - 4, CZ + .5];
}
function giveKit(p) {
  const k = KITS[p.kit];
  p.inv = Array.from({ length: 41 }, () => [0, 0]); p.cur = [0, 0];
  k.items.slice(0, 36).forEach((s, i) => p.inv[i] = s[3] ? [s[0], s[1], 0, { ...s[3] }] : [...s]);
  k.armor.forEach((id, i) => p.inv[36 + i] = k.armor === ONY || id === 22 ? [id, 1, 0, { ...PROT }] : [id, 1]);
  if (k.off) p.inv[40] = [k.off, 1];
  if (!k.off) p.inv[40] = [44, 1];
  else { const free = p.inv.findIndex((s, i) => i < 36 && !s[0]); if (free >= 0) p.inv[free] = [44, 1]; }
  p.invDirty = true;
}
function teleport(p, x, y, z) { Object.assign(p, { x, y, z, peak: y, seq: p.seq + 1 }); out(p, 'T', x.toFixed(2), y.toFixed(2), z.toFixed(2), p.seq); }
function spawn(p) {
  for (const id in p.cds || {}) cool(p, +id, 0); p.cds = {}; p.shieldCd = 0;
  Object.assign(p, { combo: 0, comboT: 0, burn: 0, slow: 0, burnBy: null, hp: 20, abs: 0, speed: 0, str: 0, regen: 0, res: 0, dead: false, cool: 0, useCool: 0, brk: null, hurt: 0, swing: 0, lastAtk: 0, draw: null, eating: null, sprint: false, glide: 0, food: 20, sat: 5, exh: 0, safe: null, starve: 0, blockAt: null, blockT: 0, shieldCd: 0, air: 0 });
  giveKit(p); teleport(p, ...spawnPoint(p.room));
}
function give(p, id, n, d, e) {
  const max = I[id][1];
  for (const s of p.inv.slice(0, 36)) if (s[0] === id && s[1] < max) { const t = Math.min(n, max - s[1]); s[1] += t; n -= t; if (!n) break; }
  for (let i = 0; i < 36 && n; i++) if (!p.inv[i][0]) { const t = Math.min(n, max); p.inv[i] = d || e ? e ? [id, t, d || 0, e] : [id, t, d] : [id, t]; n -= t; }
  p.invDirty = true; return n;
}
const held = p => p.inv[p.sel];
// what shines on this player: 1 = held item, then 2, 4, 8, 16 for helmet, chestplate, leggings, boots
const glintMask = p => (p.inv[p.sel][3] || p.inv[p.sel][0] === 8 ? 1 : 0) | [36, 37, 38, 39].reduce((m, s, i) => m | (p.inv[s][0] && p.inv[s][3] ? 2 << i : 0), 0);
// like Java, a worn out elytra stays in the slot with 1 durability left but can't fly
const canGlide = p => p.inv[37][0] === 10 && (p.inv[37][2] || 0) < DUR[10] - 1;
function tire(p, n) { p.exh += n; while (p.exh >= 4) { p.exh -= 4; if (p.sat > 0) p.sat = Math.max(0, p.sat - 1); else p.food = Math.max(0, p.food - 1); } }
function eat(p) { p.food = Math.min(20, p.food + 4); p.sat = Math.min(p.food, p.sat + 9.6); }
const armorPoints = p => [36, 37, 38, 39].reduce((t, i) => t + ((I[p.inv[i][0]] || [])[4] || 0), 0);
function consume(p, idx, n = 1) { const s = p.inv[idx]; s[1] -= n; if (s[1] <= 0) p.inv[idx] = [0, 0]; p.invDirty = true; }

// total level of one enchantment over the worn armor, and the share of damage it removes
const worn = (p, k) => [36, 37, 38, 39].reduce((t, i) => t + lv(p.inv[i], k), 0);
const guard = (p, k, per) => { const n = worn(p, k), op = [36, 37, 38, 39].some(i => lv(p.inv[i], k) > 4); return op ? Math.max(0, 1 - n / 255) : 1 - Math.min(.8, n * per); };
function damage(p, amt, from, pierce, invuln = .45, src = from, blasted = false) {
  if (p.god || p.dead || p.hurt > 0 || p.room.phase === 1) return false;
  if (!pierce && src && p.blockAt && Date.now() - p.blockAt >= 250 && shieldSlot(p) >= 0) {
    const d = dirOf(p.yaw, 0);
    if (d[0] * (src.x - p.x) + d[2] * (src.z - p.z) > 0) { // blocked: only from the front
      soundAt(p, 'shield'); p.hurt = .25;
      if (amt >= 3) wear(p, shieldSlot(p), 1 + Math.floor(amt));
      if (from && !from.bot && from !== p && held(from)[0] === 3) { p.shieldCd = 5; cool(p, 44, 5); p.blockAt = null; out(p, 'C', 'SHIELD DISABLED!'); }
      return false;
    }
  }
  if (!pierce) for (let i = 36; i < 40; i++) if (!p.bot && p.inv[i][0] !== 10) wear(p, i, Math.max(2, Math.ceil(blasted ? amt * .8 : amt / 2)));
  let def = 0; for (let i = 36; i < 40; i++) def += (I[p.inv[i][0]] || [])[4] || 0;
  if (blasted) { // Java armour formula, plus protection enchantments
    const d = Math.min(20, def), tough = [36, 37, 38, 39].reduce((t, i) => t + (p.inv[i][0] >= 22 && p.inv[i][0] <= 25 ? 3 : p.inv[i][0] >= 18 && p.inv[i][0] <= 21 ? 2 : 0), 0);
    amt *= (1 - Math.min(20, Math.max(d / 5, d - 4 * amt / (tough + 8))) / 25) * (d ? .45 : 1);
  } else if (!pierce) amt *= 1 - Math.min(def, 25) * 0.028 * Math.max(0, 1 - .15 * (from && from.inv && held(from)[0] === 5 ? lv(held(from), 'breach') : 0));
  amt *= guard(p, 'protection', .03);
  if (blasted) amt *= guard(p, 'blast_protection', .08);
  if (!pierce && from && from !== p && !from.bot && !from.dead) { const th = Math.max(...[36, 37, 38, 39].map(i => lv(p.inv[i], 'thorns'))); if (th && Math.random() < th * .15) { from.hp = Math.max(1, from.hp - 2 - Math.floor(th / 25)); soundAt(from, 'thorns'); } }
  if (p.res > 0) amt *= .7;
  const a = Math.min(p.abs, amt); p.abs -= a; p.hp -= amt - a; p.hurt = invuln; if (!p.bot) tire(p, .1);
  if (p.burn > 0) soundAt(p, 'burnhurt'); // normal hits already have their attack sound
  all(p.room, 'E', p.x.toFixed(2), (p.y + 1).toFixed(2), p.z.toFixed(2), 1);
  if (p.mob && p.hp > 0) mobs.snd(p.room, p, 'hurt');
  if (p.hp <= 0) {
    const ti = p.inv[40][0] === 12 ? 40 : p.inv[p.sel][0] === 12 ? p.sel : -1;
    if (ti >= 0) { consume(p, ti); Object.assign(p, { hp: 2, abs: 8, regen: 8 }); fxAt(p, 3); out(p, 'C', 'REVIVE CHARM SAVED YOU!'); }
    else die(p, from);
    if (ti >= 0 && !p.bot && p.ws.readyState === 1) p.ws.send('#H{"k":"pop"}');
  }
  return true;
}
// coins go only to the player who earned them, with a message only they see
function reward(p, n, why) {
  const u = p.ws && p.ws.user; if (!u) return;
  u.coins += n; accounts.save(); out(p, ...accounts.wallet(u)); out(p, 'C', '+' + n + ' COINS ' + why + ' (' + u.coins + ')');
}
function die(p, from) {
  if (p.mob) { if (p.dead) return; p.dead = true; mobs.snd(p.room, p, 'death'); p.room.players.delete(p); if (from && !from.bot) { from.kills++; reward(from, 10, 'KILL ' + (p.mob === 'z' ? 'ZOMBIE' : 'SKELETON')); } return; }
  if (from && from !== p && !from.bot && !p.dead) { // the same victim again within 2 minutes pays very little, to stop farming
    const seen = from.ws.killed || (from.ws.killed = new Map()), again = !p.bot && Date.now() - (seen.get(p.name) || 0) < 120000;
    seen.set(p.name, Date.now()); reward(from, p.bot || again ? 10 : 100, 'KILL ' + p.name);
  }
  p.dead = true; p.hp = 0; p.deaths++; p.brk = null;
  cmds.global(from && from !== p ? from.name + ' killed ' + p.name : p.name + ' died');
  if (from && from !== p) { from.kills++; if (!from.bot) out(from, 'N', 'level', from.x.toFixed(1), from.y.toFixed(1), from.z.toFixed(1), 1.4); }
  p.draw = p.eating = null;
  all(p.room, 'C', (from && from !== p ? from.name + ' KILLED ' + p.name : p.name + ' DIED'));
  if (p.bot) setTimeout(() => { p.dead = false; p.hp = 20; [p.x, p.y, p.z] = spawnPoint(p.room); }, 4000);
}
function dirOf(yaw, pitch) { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)]; }
function raycast(p, yaw, pitch, reach) {
  const d = dirOf(yaw, pitch), rm = p.room; let prev = null;
  for (let t = 0; t <= reach; t += .03) {
    const x = p.x + d[0] * t, y = p.y + 1.62 + d[1] * t, z = p.z + d[2] * t;
    for (const k of rm.crystals) if (Math.abs(x - k.x) < .7 && Math.abs(z - k.z) < .7 && y > k.y - .1 && y < k.y + 1.8) return { crystal: k };
    for (const o of rm.players) if (o !== p && !o.dead && Math.abs(x - o.x) < .5 && Math.abs(z - o.z) < .5 && y > o.y - .1 && y < o.y + (o.sneak ? 1.7 : 2)) return { player: o };
    const c = [Math.floor(x), Math.floor(y), Math.floor(z)], ch = get(rm, ...c);
    if (ch !== '.' && !isWater(ch) && ch !== 'Å') return { block: c, ch, prev };
    prev = c;
  }
  return {};
}
// ---------- spear: Lunge III, charge attack ----------
const speedToward = (p, d) => p.v && Date.now() - (p.pt || 0) < 300 ? p.v[0] * d[0] + p.v[1] * d[1] + p.v[2] * d[2] : 0;
function lunge(p, yaw) {
  const L = lv(held(p), 'lunge'); if (!L || Date.now() < (p.lungeAt || 0)) return; // Lunge I / II / III
  p.lungeAt = Date.now() + 1100; p.noFall = true;
  const d = dirOf(yaw, 0); out(p, 'K', f2(d[0] * (6 + 6 * L)), 5, f2(d[2] * (6 + 6 * L)));
}
// held right click: whoever is in front gets hit, harder the faster the two close in
function charge(p) {
  const d = dirOf(p.yaw, p.pitch);
  for (const o of p.room.players) {
    if (o === p || o.dead) continue;
    const x = o.x - p.x, y = o.y - p.y, z = o.z - p.z, dist = Math.hypot(x, y, z);
    if (dist > 4.5 || dist > 1 && (x * d[0] + y * d[1] + z * d[2]) / dist < .7) continue;
    const to = [x / (dist || 1), y / (dist || 1), z / (dist || 1)], v = speedToward(p, to) - speedToward(o, to);
    if (v < 3 || (o.spearHit || 0) > Date.now()) continue;
    o.spearHit = Date.now() + 800; o.hurt = 0;
    if (damage(o, 2 + (v - 3) * 1.4, p, v > 20)) { soundAt(o, 'spearhit'); fxAt(o, 16); wear(p, p.sel, 1);
      const kx = to[0] * v * .6, kz = to[2] * v * .6; if (o.bot) { o.vx = kx; o.vz = kz; } else out(o, 'K', f2(kx), 6, f2(kz)); }
  }
}
function attack(p, yaw, pitch, click) {
  if (p.dead) return;
  if (click && held(p)[0] === 31) { p.charge = 0; lunge(p, yaw); }
  const it = held(p)[0], r = raycast(p, yaw, pitch, it === 31 ? 6.2 : 4.2);
  if (click) { p.swing = .3; p.eating = null; p.draw = null; p.blockAt = null; if (it === 31) soundAt(p, 'spear'); else if ((it === 5 || it === 6) && !p.ground) soundAt(p, 'maceair', 1.2); }
  if (r.crystal) { p.brk = null; if (click) boom(p.room, r.crystal, p); return; }
  if (r.block && 'ob'.includes(r.ch)) { // aiming at the obsidian under a crystal counts as hitting it
    const k = p.room.crystals.find(k => k.x === r.block[0] + .5 && k.y === r.block[1] + 1 && k.z === r.block[2] + .5);
    if (k) { p.brk = null; if (click) boom(p.room, k, p); return; }
  }
  const cd = COOLDOWN[it] || .25, now0 = Date.now();
  const charge = Math.min(1, (now0 - p.lastAtk) / 1000 / cd + .05);
  if (click) p.lastAtk = now0;
  if (r.player) {
    p.brk = null;
    if (!click) return;
    const o = r.player; let dmg = (I[it] && I[it][2]) || 1; let kb = 7, up = 5;
    if (p.str > 0) dmg += 3;
    const hs = held(p); if (lv(hs, 'sharpness')) dmg += .5 * lv(hs, 'sharpness') + .5;
    if (p.comboT > 0) dmg += Math.min(2, p.combo * .25);
    dmg *= .2 + charge * charge * .8;
    if (it === 31) dmg += Math.max(0, speedToward(p, dirOf(yaw, pitch)) - 8) * 1.1; // a fast jab (elytra) hits very hard
    const strong = charge > .9;
    if (it === 33) { kb = 24; up = 11; } if (it === 30) { kb = 13; up = 7; }
    const fall = p.peak - p.y;
    const smash = it === 5 && fall > 1.5 && !p.ground && !p.glide;
    const crit = !smash && strong && !p.ground && !p.glide && !p.sprint && fall > .05;
    const knock = strong && p.sprint;
    const sweep = !smash && !crit && !knock && strong && p.ground && SWORDS.includes(it);
    if (smash) { // Java Edition smash: 4 a block for the first 3, 2 for the next 5, then 1. Heavy Mace = Density V, Storm Mace = Wind Burst III
      dmg += 4 * Math.min(fall, 3) + 2 * Math.min(Math.max(fall - 3, 0), 5) + Math.max(fall - 8, 0) + .5 * lv(hs, 'density') * fall;
      p.peak = p.y; p.safe = null; teleportless(p, lv(hs, 'wind_burst') ? 8 + 4 * lv(hs, 'wind_burst') : .1);
      for (const e of p.room.players) { const d = Math.hypot(e.x - o.x, e.z - o.z); if (e !== p && e !== o && !e.dead && d < 3.5 && Math.abs(e.y - o.y) < 2) { const n = d || 1, vx = (e.x - o.x) / n * 9, vz = (e.z - o.z) / n * 9; if (e.bot) { e.vx = vx; e.vz = vz; } else out(e, 'K', f2(vx), 7, f2(vz)); } }
      fxAt(o, 4, .1);
      soundAt(o, fall > 5 ? 'maceheavy' : 'maceground'); if (lv(hs, 'wind_burst')) soundAt(p, 'wind');
    } else if (crit) dmg *= 1.5;
    if (knock) kb *= 1.8;
    kb *= 1 + .5 * lv(hs, 'knockback');
    o.hurt = Math.min(o.hurt, smash || strong ? o.hurt : .25);
    if (damage(o, dmg, p, false, it === 32 ? .2 : .45)) {
      if (lv(hs, 'fire_aspect')) { o.burn = 4 * lv(hs, 'fire_aspect'); o.burnBy = p; fxAt(o, 14); }
      if (lv(hs, 'frost')) { o.slow = 2 * lv(hs, 'frost'); fxAt(o, 15); }
      if (it === 29) { p.hp = Math.min(20, p.hp + 2.5); fxAt(p, 20, 1.4); }
      combo(p, o);
      wear(p, p.sel, [3, 4, 29].includes(it) ? 2 : 1);
      if (crit) { fxAt(o, 16); soundAt(o, 'crit'); }
      if (strong && (p.str > 0 || it === 2 || lv(hs, 'sharpness'))) fxAt(o, 17);
      if (sweep) {
        const d = dirOf(yaw, 0); all(p.room, 'E', f2(p.x + d[0] * 1.4), f2(p.y + 1.1), f2(p.z + d[2] * 1.4), 18); soundAt(p, 'sweep');
        for (const e of p.room.players) if (e !== p && e !== o && !e.dead && Math.hypot(e.x - o.x, e.z - o.z) < 1.8 && Math.abs(e.y - o.y) < 1) { if (damage(e, 2, p, false)) { if (e.bot) { e.vx = d[0] * 5; e.vz = d[2] * 5; } else out(e, 'K', f2(d[0] * 5), 3, f2(d[2] * 5)); } }
      }
      if (knock) soundAt(p, 'knock');
      if (it === 31) soundAt(o, 'spearhit');
      else if (!smash && !crit && !sweep) soundAt(p, strong ? 'strong' : 'weak');
      kb *= 1.15; up *= 1.1; const d = dirOf(yaw, 0); if (o.bot) { o.vx = d[0] * kb; o.vz = d[2] * kb; } else out(o, 'K', (d[0] * kb).toFixed(2), up, (d[2] * kb).toFixed(2)); }
    else soundAt(p, 'weak');
    return;
  } else if (r.block && !'bvo'.includes(r.ch) && !isWater(r.ch)) {
    const key = r.block.join(',');
    if (!p.brk || p.brk.key !== key) p.brk = { key, prog: 0, last: Date.now() };
    const now = Date.now(), dt = Math.min(.5, (now - p.brk.last) / 1000); p.brk.last = now;
    const time = mineTime(r.ch, it) / (1 + .35 * lv(held(p), 'efficiency'));
    p.brk.prog += time ? dt / time : 1;
    if (p.brk.prog >= 1) {
      p.brk = null; const t = rs.type(r.ch); setBlock(p.room, ...r.block, '.'); p.room.temp.delete(key); rs.vibrate(p.room, ...r.block.map(v => v + .5));
      if (t === 3 || t === 4) for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { // the other half of an extended piston
        const q = r.block.map((v, i) => v + d[i]), o = get(p.room, ...q), n = o.charCodeAt(0);
        if (t === 3 && (r.ch.charCodeAt(0) & 1) && rs.type(o) === 4 && ((n & 31) === (r.ch.charCodeAt(0) & 31) >> 1)) setBlock(p.room, ...q, '.');
        if (t === 4 && rs.type(o) === 3 && (n & 1)) { setBlock(p.room, ...q, '.'); give(p, 84, 1); }
      }
      all(p.room, 'D', r.block[0] + .5, r.block[1] + .5, r.block[2] + .5, r.ch);
      const drop = dropOf(r.ch); // the block falls to the ground as an item
      if (drop) p.room.loot.push({ x: r.block[0] + .5, y: r.block[1] + .2, z: r.block[2] + .5, id: drop, n: 1, t: 5, delay: .6, vy: 2 });
      if (time) wear(p, p.sel, SWORDS.includes(it) ? 2 : 1);
      const up = get(p.room, r.block[0], r.block[1] + 1, r.block[2]); if (up !== '.' && 'tf!?,'.includes(up)) setBlock(p.room, r.block[0], r.block[1] + 1, r.block[2], '.');
    }
  } else p.brk = null;
}
function teleportless(p, vy) { out(p, 'K', 0, vy, 0); }
// Java Edition mining: hardness, the right tool, and the slow time when a block needs a tool you do not hold
const HARD = { s: 1.5, c: 2, m: 2, 1: 3.5, r: 2, 9: 1.5, 6: 1.5, o: 50, e: .8, 3: .8, '@': .4, '#': 2, '%': 1.25, '^': 1.25, '&': 1.25, '*': 1.25, j: 3, k: 3, i: .5, h: .3, y: .3,
  w: 2, p: 2, z: 2.5, 7: 2, 8: 1.5, '=': 2, '+': 2, ';': 2, g: .6, d: .5, a: .5, $: .5, ':': .5, n: .2, l: .2, 2: .2, '-': .2, '~': .2, 4: .8, 5: .8, q: 4 };
function mineTime(ch, it) {
  if ('tf!?,'.includes(ch) || rs.thin(ch)) return 0;
  const h = HARD[ch] === undefined ? 1.5 : HARD[ch], sword = [1, 2, 26, 27, 28].includes(it);
  if (ch === 'q') return sword ? h * 1.5 / 15 : h * 5;
  if ('scm1r96oe3@#%^&*jk'.includes(ch)) return it === 4 ? h * 1.5 / 8 : h * 5;
  let speed = 1;
  if (it === 3 && 'wpz78=+;'.includes(ch)) speed = 8;
  else if (it === 4 && ch === 'i') speed = 8;
  else if (sword && 'l2-~'.includes(ch)) speed = 1.5;
  return h * 1.5 / speed;
}
const EATS = [7, 8, 16, 17];
function finishEating(p) {
  const it = held(p)[0], slot = p.sel;
  if (it === 7) { eat(p); p.abs = Math.max(p.abs, 4); p.regen = Math.max(p.regen, 5); fxAt(p, 5); }
  else if (it === 8) { eat(p); p.abs = 16; p.regen = 20; p.res = 120; fxAt(p, 5); }
  else if (it === 16) { p.speed = 45; fxAt(p, 8); }
  else if (it === 17) { p.str = 45; fxAt(p, 9); }
  soundAt(p, 'burp'); consume(p, slot); p.eating = null; p.useCool = .3;
}
function release(p, yaw, pitch) {
  p.blockAt = null; p.charge = 0;
  const b = p.draw; p.draw = null; p.eating = null;
  const bow = held(p)[0];
  if (!b || p.dead || !BOWS.includes(bow)) return;
  const power = Math.min(1, (Date.now() - b) / 1000); if (power < .15) return;
  const ammo = p.inv.findIndex(s => s[0] === 35); if (ammo < 0) return;
  const d = dirOf(yaw, pitch), speed = 60 * Math.min(1, (power * power + power * 2) / 3);
  p.room.shots.push({ p, it: 35, x: p.x, y: p.y + 1.55, z: p.z, vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed, grav: 20, drag: .99, t: 0, power, flame: lv(held(p), 'flame') > 0, bonus: lv(held(p), 'power'), punch: lv(held(p), 'punch') });
  soundAt(p, 'shoot', .8 + power * .5); wear(p, p.sel, 1); if (!lv(held(p), 'infinity')) consume(p, ammo); p.useCool = .15; p.swing = .3;
}
// legendary items, each with its own cooldown
const WAIT = { 95: 7, 96: 20, 97: 1.5, 98: 3 };
function legend(p, it, yaw, pitch) {
  p.cds = p.cds || {};
  const left = Math.ceil(((p.cds[it] || 0) - Date.now()) / 1000);
  if (left > 0) return;
  p.cds[it] = Date.now() + WAIT[it] * 1000; cool(p, it, WAIT[it]); p.swing = .3;
  const rm = p.room, d = dirOf(yaw, pitch);
  if (it === 95) { // Warden sonic boom: charges, then a beam that ignores armor, shields and walls
    soundAt(p, 'sonicload');
    setTimeout(() => {
      if (p.dead || !rm.players.has(p)) return;
      const a = dirOf(p.yaw, p.pitch); soundAt(p, 'sonicboom', .7); soundAt(p, 'explode', 1.6);
      const hit = new Set(), points = [];
      for (let t = 1.5; t <= 18; t += 1) {
        const x = p.x + a[0] * t, y = p.y + 1.5 + a[1] * t, z = p.z + a[2] * t;
        points.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)]);
        for (const o of rm.players) if (o !== p && !o.dead && !hit.has(o) && Math.hypot(o.x - x, o.y + 1 - y, o.z - z) < 1.3) {
          hit.add(o); o.hurt = 0;
          if (damage(o, 10, p, true)) { if (o.bot) { o.vx = a[0] * 14; o.vz = a[2] * 14; } else out(o, 'K', f2(a[0] * 18), 7, f2(a[2] * 18)); }
        }
      }
      for (const o of rm.players) if (!o.bot && o.ws.readyState === 1) o.ws.send('#H' + JSON.stringify({ k: 'sonic', points }));
    }, 900);
  } else if (it === 96) { // goat horn: rally yourself and shove everyone close away
    soundAt(p, 'horn'); p.speed = 10; p.str = 10; p.abs = Math.max(p.abs, 6); fxAt(p, 8); fxAt(p, 9);
    for (const o of rm.players) { const n = Math.hypot(o.x - p.x, o.z - p.z); if (o !== p && !o.dead && n < 7) { const vx = (o.x - p.x) / (n || 1) * 14, vz = (o.z - p.z) / (n || 1) * 14; if (o.bot) { o.vx = vx; o.vz = vz; } else out(o, 'K', f2(vx), 8, f2(vz)); } }
  } else if (it === 97) { // chorus fruit: random safe teleport within 8 blocks
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(p.x + Math.random() * 16 - 8) + .5, z = Math.floor(p.z + Math.random() * 16 - 8) + .5;
      let y = Math.min(H - 3, Math.floor(p.y) + 5);
      while (y > 1 && !solidAt(rm, x, y - 1, z)) y--;
      if (y <= 1 || solidAt(rm, x, y, z) || solidAt(rm, x, y + 1, z) || !inb(Math.floor(x), y, Math.floor(z))) continue;
      soundAt(p, 'chorus'); teleport(p, x, y, z); soundAt(p, 'chorus', 1.3); eat(p); consume(p, p.sel); return;
    }
    p.cds[it] = 0; cool(p, it, 0);
  } else { // riptide: launch where you look and cut through anyone in the way
    soundAt(p, 'riptide'); out(p, 'K', f2(d[0] * 30), f2(d[1] * 24 + 6), f2(d[2] * 30));
    p.riptide = 1; p.ripped = new Set(); p.noFall = true; wear(p, p.sel, 1);
  }
}
// the grey square on the item icon: tell the player how long it has to wait
function cool(p, id, s) { if (!p.bot && p.ws.readyState === 1) p.ws.send('#H' + JSON.stringify({ k: 'cd', id, s })); }
function use(p, yaw, pitch, fresh) {
  const id = held(p)[0], before = p.useCool; useItem(p, yaw, pitch, fresh);
  if (p.useCool >= .3 && p.useCool > before) cool(p, id, p.useCool);
}
function useItem(p, yaw, pitch, fresh) {
  if (p.dead) return;
  if (held(p)[0] === 31) { if (fresh) soundAt(p, 'spearuse'); p.yaw = yaw; p.pitch = pitch; p.charge = Date.now() + 500; return; } // the client repeats this while the button is held
  if (!p.sneak) { // levers and buttons come before whatever is in your hands
    const r = raycast(p, yaw, pitch, 5);
    if (r.block && !r.player && [1, 2].includes(rs.type(r.ch))) { if (fresh && rs.interact(p.room, r.block)) { p.swing = .3; rs.vibrate(p.room, ...r.block.map(v => v + .5)); } return; }
  }
  if (!p.sneak) { // respawn anchor: glowstone charges it, anything else sets off a charged one
    const r = raycast(p, yaw, pitch, 5), n = r.block && !r.player ? ANCHOR.indexOf(r.ch) : -1;
    const glow = held(p)[0] === GLOW;
    if (n >= 0 && (glow || n > 0)) {
      if (!fresh) return;
      const rm = p.room, [x, y, z] = r.block.map(v => v + .5); p.swing = .3;
      if (glow && n < 4) { setBlock(rm, ...r.block, ANCHOR[n + 1]); consume(p, p.sel); sound(rm, 'anchor_charge', x, y, z); }
      else { setBlock(rm, ...r.block, '.'); rm.temp.delete(r.block.join(',')); sound(rm, 'anchor_deplete', x, y, z); blast(rm, x, y, z, 2 + n * 1.25, p, true); }
      return;
    }
  }
  if (held(p)[0] === 31) { // spear charge: damage grows with your speed toward the target
    const d = dirOf(yaw, pitch), v = p.v || [0, 0, 0], speed = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    const t = raycast(p, yaw, pitch, 5.5).player;
    if (t && speed > 3 && !(p.spearCd > Date.now())) {
      t.hurt = 0;
      if (damage(t, Math.min(45, 2 + speed * (p.glide ? 1.3 : .9)), p, false)) { p.spearCd = Date.now() + 600; p.swing = .3; wear(p, p.sel, 1); soundAt(t, 'spearhit'); fxAt(t, 16); if (t.bot) { t.vx = d[0] * speed; t.vz = d[2] * speed; } else out(t, 'K', f2(d[0] * speed * .6), 5, f2(d[2] * speed * .6)); }
    }
    return;
  }
  if (held(p)[0] >= 95 && held(p)[0] <= 98) { if (fresh) legend(p, held(p)[0], yaw, pitch); return; }
  if (shieldSlot(p) >= 0) { if (!(p.shieldCd > 0)) { p.blockAt = p.blockAt || Date.now(); p.blockT = .4; } return; }
  if (p.useCool > 0) return;
  let [it] = held(p); const rm = p.room, fx = t => fxAt(p, t);
  const slot = p.sel;
  const armorAt = I[it] && I[it][3];
  if (armorAt !== undefined) { // Java Edition: right click swaps the held armor/elytra with the worn one
    if (fresh) { const a = 36 + armorAt; [p.inv[slot], p.inv[a]] = [p.inv[a], p.inv[slot]]; p.invDirty = true; p.useCool = .25; }
    return;
  }
  if (BOWS.includes(it)) { if (fresh && !p.draw) { if (p.inv.some(s => s[0] === 35)) { p.draw = Date.now(); soundAt(p, 'draw'); } else out(p, 'C', 'NO ARROWS'); } return; }
  if (EATS.includes(it)) { if (!p.eating) p.eating = { it, slot, t: 0, next: .25 }; return; }
  if (SHOTS[it] && !fresh) return; // one click, one throw
  p.useCool = .25; p.swing = .3;
  if (SHOTS[it]) {
    const [speed, grav, cool, drag, lift] = SHOTS[it], d = dirOf(yaw, Math.min(89, pitch + (lift || 0)));
    rm.shots.push({ p, it, x: p.x, y: p.y + 1.52, z: p.z, vx: d[0] * speed, vy: d[1] * speed, vz: d[2] * speed, grav, drag, t: 0 });
    soundAt(p, it === 38 ? 'tthrow' : it === 37 ? 'shoot' : 'throw', it === 41 ? 1.6 : it === 9 ? 1.2 : 1);
    p.useCool = cool; consume(p, slot); return;
  }
  else if (it === 38 || it === 33) { // trident or Storm Stick: lightning at whatever you aim at
    const r = raycast(p, yaw, pitch, 28); const t = r.player || (r.block && { x: r.block[0] + .5, y: r.block[1] + 1, z: r.block[2] + .5 });
    if (!t) return;
    all(rm, 'E', f2(t.x), f2(t.y), f2(t.z), 12); strike(rm, t.x, t.y, t.z); wear(p, slot, 1); p.useCool = 3;
    for (const o of rm.players) if (o !== p && Math.hypot(o.x - t.x, o.z - t.z) < 2 && Math.abs(o.y - t.y) < 3) damage(o, 8, p, true);
    return;
  }
  else if (it === 39) { const r = raycast(p, yaw, pitch, 30); if (!r.block && !r.player) return; const d = dirOf(yaw, pitch); out(p, 'K', f2(d[0] * 20), f2(d[1] * 14 + 8), f2(d[2] * 20)); wear(p, slot, 1); p.peak = p.y; p.useCool = 1.5; fx(6); soundAt(p, 'throw', .7); return; }
  else if (it === 11) { if (!p.glide) return out(p, 'C', 'ROCKETS WORK WHILE GLIDING'); out(p, 'F', 1.6); fx(19); soundAt(p, 'rocket'); p.useCool = .5; }
  else if (it === 15) { p.hp = Math.min(20, p.hp + 8); fx(7); soundAt(p, 'splash'); p.useCool = .35; }
  else if (it === 43) {
    const r = raycast(p, yaw, pitch, 5.5);
    if (!r.block || !'ob'.includes(r.ch)) return;
    const [x, y, z] = [r.block[0] + .5, r.block[1] + 1, r.block[2] + .5];
    if (solidAt(rm, x, y, z) || rm.crystals.some(k => k.x === x && k.y === y && k.z === z) || rm.crystals.length >= 40) return;
    rm.crystals.push({ x, y, z }); sound(rm, 'sstone', x, y, z, .7); p.useCool = .06; consume(p, slot); return;
  }
  else if (it === 6 || it === 27) { // water bucket: pour a source, or scoop one up
    if (!fresh) return;
    const d = dirOf(yaw, pitch); let prev = null;
    for (let t = 0; t <= 5; t += .03) {
      const c = [p.x + d[0] * t, p.y + 1.62 + d[1] * t, p.z + d[2] * t].map(Math.floor), ch = get(rm, ...c);
      if (it === 27 && ch === 'u') { setBlock(rm, ...c, '.'); rm.temp.delete(c.join()); p.inv[slot] = [6, 1]; break; }
      if (ch !== '.' && !isWater(ch) && ch !== 'Å') {
        if (it !== 6) return;
        const to = rs.thin(ch) || 'tf!?,'.includes(ch) ? c : prev; if (!to || !inb(...to)) return;
        setBlock(rm, ...to, 'u'); rm.temp.set(to.join(), Date.now() + 60000); p.inv[slot] = [27, 1]; break;
      }
      prev = c; if (t > 4.97) return;
    }
    if (p.inv[slot][0] === it) return;
    sound(rm, 'bucket', p.x, p.y + 1, p.z); p.invDirty = true; p.useCool = .3; return;
  }
  else if (it === 36) { // flint and steel: lights TNT (4 s fuse) or starts a fire; 1 s cooldown
    if (!fresh) return;
    const r = raycast(p, yaw, pitch, 5); if (!r.block || r.player) return;
    if (r.ch === TNT) rs.prime(rm, r.block, p);
    else if (r.prev && inb(...r.prev) && get(rm, ...r.prev) === '.' && solid(get(rm, r.prev[0], r.prev[1] - 1, r.prev[2]))) { setBlock(rm, ...r.prev, 'Å'); rm.temp.set(r.prev.join(','), Date.now() + 8000 + Math.random() * 4000); }
    else return;
    sound(rm, 'flint', ...r.block.map(v => v + .5)); wear(p, slot, 1); p.useCool = 1; return;
  }
  else if (PLACE[it]) {
    const r = raycast(p, yaw, pitch, 5);
    const c = r.player ? [Math.floor(r.player.x), Math.floor(r.player.y), Math.floor(r.player.z)] : r.prev;
    if (!c || (it !== 13 && (!r.block || [...rm.players].some(o => !o.dead && Math.abs(c[0] + .5 - o.x) < .8 && Math.abs(c[2] + .5 - o.z) < .8 && c[1] > o.y - 1 && c[1] < o.y + 1.8) && ![85, 86, 87].includes(it)))) return;
    if (!inb(...c) || !'.tf!?,Å'.includes(get(rm, ...c)) && !isWater(get(rm, ...c))) return;
    const placed = PLACE[it] === 'rs' ? rs.place(p.room, it, c, r.block, dirOf(yaw, pitch)) : PLACE[it];
    if (!placed) return;
    if (it === 91) rs.own(rm, c, p);
    setBlock(rm, ...c, placed); sound(rm, matOf(placed), c[0] + .5, c[1] + .5, c[2] + .5, .8); rs.vibrate(rm, c[0] + .5, c[1] + .5, c[2] + .5);
    if (KITS[p.kit].name !== 'Redstone' || it === 13) rm.temp.set(c.join(','), Date.now() + 60000); // redstone builds stay until broken
    p.useCool = it === 91 ? 1 : it === 42 ? .06 : KITS[p.kit].name === 'Redstone' ? .08 : .2; // the trap kit builds fast
  } else if (I[it] && I[it][3] !== undefined) { const a = 36 + I[it][3]; [p.inv[slot], p.inv[a]] = [p.inv[a], p.inv[slot]]; p.invDirty = true; soundAt(p, it === 10 ? 'egen' : it >= 22 ? 'enether' : 'ediamond'); return; }
  else return;
  consume(p, slot);
}
function click(p, i, btn) { // inventory click, i = 0..40, btn 0 left 1 right 2 shift
  if (p.dead || !(i >= 0 && i <= 40) || !Number.isInteger(i)) return;
  const s = p.inv[i], c = p.cur, fits = id => i < 36 || i === 40 || (I[id] && I[id][3] === i - 36);
  p.invDirty = true;
  if (btn === 2) {
    if (!s[0]) return;
    if (i !== 40 && (s[0] === 12 || s[0] === 44)) { p.inv[i] = p.inv[40]; p.inv[40] = s; return; }
    const a = I[s[0]][3];
    if (i < 36 && a !== undefined && !p.inv[36 + a][0]) { p.inv[36 + a] = s; p.inv[i] = [0, 0]; return; }
    const [from, to] = i < 9 ? [9, 36] : i < 36 ? [0, 9] : [0, 36];
    for (let j = from; j < to; j++) if (!p.inv[j][0]) { p.inv[j] = s; p.inv[i] = [0, 0]; return; }
    return;
  }
  if (!c[0]) {
    if (!s[0]) return;
    if (btn === 1 && s[1] > 1) { const half = Math.ceil(s[1] / 2); p.cur = [s[0], half]; s[1] -= half; }
    else { p.cur = s; p.inv[i] = [0, 0]; }
  } else if (fits(c[0])) {
    const max = I[c[0]][1];
    if (!s[0]) { if (btn === 1) { p.inv[i] = c[3] ? [c[0], 1, c[2] || 0, c[3]] : [c[0], 1, c[2] || 0]; if (--c[1] <= 0) p.cur = [0, 0]; } else { p.inv[i] = c; p.cur = [0, 0]; } }
    else if (s[0] === c[0] && s[1] < max) { const t = Math.min(btn === 1 ? 1 : c[1], max - s[1]); s[1] += t; c[1] -= t; if (c[1] <= 0) p.cur = [0, 0]; }
    else { p.inv[i] = c; p.cur = s; }
  }
}
function stow(p) { if (p.cur[0]) { const [id, n, d, e] = p.cur; p.cur = [0, 0]; const left = give(p, id, n, d, e); if (left) p.room.loot.push({ x: p.x, y: p.y, z: p.z, id, d, e, n: left, t: 40, delay: 2 }); p.invDirty = true; } }

// [speed blocks/s, gravity, cooldown, drag per 1/20 s, extra throw angle] - Java Edition values
const SHOTS = { 15: [10, 20, .5, .99, 20], 9: [30, 12, 1, .99], 37: [22, 0, 1, 1], 40: [30, 0, .5, 1], 41: [30, 12, .25, .99] };
function windBurst(rm, x, y, z) {
  all(rm, 'E', f2(x), f2(y + .2), f2(z), 6); sound(rm, 'wind', x, y, z);
  for (const o of rm.players) {
    const d = Math.hypot(o.x - x, o.y + .9 - y, o.z - z); if (o.dead || d > 2.6) continue;
    const f = 1 - d / 4, n = Math.hypot(o.x - x, o.z - z), k = n > .15 ? 10 * f / n : 0, vx = (o.x - x) * k, vz = (o.z - z) * k, vy = 25 * f;
    if (o.bot) { o.vx = vx; o.vz = vz; o.vy = vy; } else { o.safe = o.y; out(o, 'K', f2(vx), f2(vy), f2(vz)); }
  }
}
function combo(p, o) { if (p === o) return; p.combo = p.comboT > 0 ? p.combo + 1 : 1; p.comboT = 2.5; o.combo = 0; o.comboT = 0;
  if (!p.bot && p.combo > 1 && p.ws.readyState === 1) p.ws.send('#H' + JSON.stringify({ k: 'combo', n: p.combo }));
  const bonus = p.combo === 3 ? 15 : p.combo === 5 ? 30 : p.combo % 5 === 0 && p.combo ? 50 : 0;
  if (bonus && !p.bot) reward(p, o.bot ? Math.ceil(bonus / 5) : bonus, 'COMBO X' + p.combo);
}
// Explosions as in Java Edition: rays eat blocks by their resistance; damage follows distance and exposure.
const resist = c => 'ob.vu'.includes(c) || c >= 'À' && c <= 'Ä' ? Infinity : 'gdlathy2-~:$'.includes(c) ? .5 : 'wpz78=+;'.includes(c) ? 3 : 6;
function exposure(rm, x, y, z, o) {
  let seen = 0;
  for (const h of [.1, .9, 1.7]) {
    const dx = o.x - x, dy = o.y + h - y, dz = o.z - z, n = Math.ceil(Math.hypot(dx, dy, dz) * 4) || 1;
    let open = true;
    for (let i = 1; i < n && open; i++) open = !solidAt(rm, x + dx * i / n, y + dy * i / n, z + dz * i / n);
    seen += open;
  }
  return Math.max(.15, seen / 3);
}
function blast(rm, x, y, z, P, from, fire) {
  all(rm, 'E', f2(x), f2(y), f2(z), 13); sound(rm, 'explode', x, y, z);
  for (const o of [...rm.players]) {
    const d = Math.hypot(o.x - x, o.y + .5 - y, o.z - z);
    if (o.dead || d >= P * 2) continue;
    const hit = (1 - d / (P * 2)) * exposure(rm, x, y, z, o), dmg = (hit * hit + hit) / 2 * 14 * P + 1;
    if (!damage(o, dmg, from, false, .3, { x, z }, true)) continue;
    if (from) combo(from, o);
    const n = Math.hypot(o.x - x, o.z - z) || 1, vx = (o.x - x) / n * 16 * hit, vz = (o.z - z) / n * 16 * hit;
    if (o.bot) { o.vx = vx; o.vz = vz; } else out(o, 'K', f2(vx), f2(4 + 9 * hit), f2(vz));
  }
  const gone = new Set();
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) for (let k = 0; k < 10; k++) {
    if (i % 9 && j % 9 && k % 9) continue;
    const v = [i, j, k].map(a => a / 4.5 - 1), n = Math.hypot(...v);
    let power = P * (.7 + Math.random() * .6), px = x, py = y, pz = z;
    for (; power > 0; power -= .225) {
      const b = [Math.floor(px), Math.floor(py), Math.floor(pz)], c = get(rm, ...b);
      if (c !== '.' && c !== 'Å') { power -= (resist(c) + .3) * .3; if (power > 0) gone.add(b.join()); }
      px += v[0] / n * .3; py += v[1] / n * .3; pz += v[2] / n * .3;
    }
  }
  for (const key of gone) {
    const b = key.split(',').map(Number), c = get(rm, ...b);
    if (rs.type(c) === 8) { rs.prime(rm, b, from, 10 + Math.floor(Math.random() * 20)); continue; }
    setBlock(rm, ...b, '.'); rm.temp.delete(key);
  }
  if (fire) for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) {
    const b = [Math.floor(x) + dx, Math.floor(y) + dy, Math.floor(z) + dz];
    if (Math.random() < .22 && inb(...b) && get(rm, ...b) === '.' && solid(get(rm, b[0], b[1] - 1, b[2]))) { setBlock(rm, ...b, 'Å'); rm.temp.set(b.join(','), Date.now() + 4000 + Math.random() * 3000); }
  }
  if (fire) sound(rm, 'ignite', x, y, z);
  for (const k of [...rm.crystals]) if (Math.hypot(k.x - x, k.y - y, k.z - z) < P) boom(rm, k, from);
}
// Fire spreads over anything that burns, creeping around it from different sides
const WOOD = 'wpz78=+;45', LEAFY = 'l2-~', PLANTS = 't!f?,';
const burns = c => c !== '.' && (WOOD + LEAFY + PLANTS).includes(c);
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function ignite(rm, b, life = 5000) {
  const c = get(rm, ...b);
  if (!inb(...b) || (c !== '.' && !PLANTS.includes(c))) return;
  if ([...rm.temp.keys()].length > 160) return; // cap, so a forest fire cannot lag the game
  setBlock(rm, ...b, 'Å'); rm.temp.set(b.join(','), Date.now() + life + Math.random() * 3000);
}
function spreadFire(rm) {
  for (const key of [...rm.temp.keys()]) {
    const f = key.split(',').map(Number);
    if (get(rm, ...f) !== 'Å') continue;
    const below = get(rm, f[0], f[1] - 1, f[2]);
    if (!solid(below) && !SIDES.some(d => burns(get(rm, f[0] + d[0], f[1] + d[1], f[2] + d[2])))) { rm.temp.delete(key); setBlock(rm, ...f, '.'); continue; }
    for (const d of SIDES) {
      const n = f.map((v, i) => v + d[i]), c = get(rm, ...n);
      if (!inb(...n) || !burns(c)) continue;
      if (PLANTS.includes(c)) { if (Math.random() < .35) ignite(rm, n); continue; }
      if (Math.random() < .3) { const e = SIDES[Math.random() * 6 | 0]; ignite(rm, n.map((v, i) => v + e[i])); } // catch on another side
      if (Math.random() < (LEAFY.includes(c) ? .12 : .04)) { setBlock(rm, ...n, '.'); ignite(rm, n, 2500); } // burnt away
    }
  }
}
function strike(rm, x, y, z) {
  for (const o of rm.players) if (!o.bot && o.ws.readyState === 1) o.ws.send('#H' + JSON.stringify({ k: 'bolt', x, y: Math.floor(y), z }));
  const cx = Math.floor(x), cz = Math.floor(z); let cy = Math.floor(y);
  ignite(rm, [cx, cy, cz]); ignite(rm, [cx, cy + 1, cz]);
  for (const d of SIDES) ignite(rm, [cx + d[0], cy + d[1], cz + d[2]]);
}
function boom(rm, k, from) {
  const i = rm.crystals.indexOf(k); if (i < 0) return; rm.crystals.splice(i, 1);
  blast(rm, k.x, k.y + .5, k.z, 6, from, true);
}
function explode(rm, x, y, z, R, power, from) { blast(rm, x, y, z, R * 1.15, from); }
function updateShots(rm, dt) {
  for (const e of [...rm.shots]) {
    let done = false, hit = null;
    for (let s = 0; s < 4 && !done; s++) {
      const h = dt / 4, nx = e.x + e.vx * h, ny = e.y + e.vy * h, nz = e.z + e.vz * h; const k = Math.pow(e.drag || 1, h * 20); e.vx *= k; e.vy = e.vy * k - e.grav * h; e.vz *= k;
      if (e.it !== 9) hit = [...rm.players].find(o => o !== e.p && !o.dead && Math.abs(nx - o.x) < .5 && Math.abs(nz - o.z) < .5 && ny > o.y && ny < o.y + 1.9);
      if (hit || solidAt(rm, nx, ny, nz)) done = true; else { e.x = nx; e.y = ny; e.z = nz; }
    }
    e.t += dt;
    const gone = e.y < -8 || e.t > 6;
    if (!done && !gone) continue;
    rm.shots.splice(rm.shots.indexOf(e), 1);
    if (gone || !rm.players.has(e.p)) continue;
    if (e.it === 40) windBurst(rm, e.x, e.y, e.z);
    else if (e.it === 35 && hit) { if (damage(hit, guard(hit, 'projectile_protection', .08) * (1 + 8 * (e.power || .7)) * (e.bonus ? 1 + .2 * (e.bonus + 1) : 1), e.p, false)) { out(e.p, 'N', 'ding', f2(e.p.x), f2(e.p.y), f2(e.p.z), 1); if (e.power >= 1) fxAt(hit, 16); if (e.flame) { hit.burn = 5; hit.burnBy = e.p; fxAt(hit, 14); } out(e.p, 'C', 'ARROW HIT ' + hit.name); soundAt(e.p, 'arrowhit', 1.3); const n = Math.hypot(e.vx, e.vz) || 1; if (hit.bot) { hit.vx = e.vx / n * 6; hit.vz = e.vz / n * 6; } else out(hit, 'K', f2(e.vx / n * (6 + 6 * (e.punch || 0))), 4, f2(e.vz / n * (6 + 6 * (e.punch || 0)))); } }
    else if (e.it === 41 && hit) { if (damage(hit, 1, e.p, false)) { hit.slow = 2; const n = Math.hypot(e.vx, e.vz) || 1; if (!hit.bot) out(hit, 'K', f2(e.vx / n * 7), 5, f2(e.vz / n * 7)); } }
    else if (e.it === 15) { soundAt({ room: rm, x: e.x, y: e.y - 1, z: e.z }, 'splash'); for (const o of rm.players) { const d = Math.hypot(o.x - e.x, o.y + .9 - e.y, o.z - e.z); if (!o.dead && d < 4) { o.hp = Math.min(20, o.hp + 8 * (1 - d / 8)); fxAt(o, 7); } } }
    else if (e.it === 37) { explode(rm, e.x, e.y, e.z, 2.2, 7, e.p); for (const o of rm.players) if (o !== e.p && Math.hypot(o.x - e.x, o.z - e.z) < 2.5) { o.burn = 3; o.burnBy = e.p; } }
    else if (e.it === 9 && !e.p.dead) {
      let y = e.y; const x = Math.min(W - .4, Math.max(.4, e.x)), z = Math.min(D - .4, Math.max(.4, e.z));
      if (solidAt(rm, x, y - .3, z)) y = Math.floor(y - .3) + 1.01;
      for (let k = 0; k < 4 && (solidAt(rm, x, y, z) || solidAt(rm, x, y + 1.7, z)); k++) y += solidAt(rm, x, y, z) ? 1 : -.5;
      teleport(e.p, x, y, z); e.p.hurt = 0; damage(e.p, 2, null, true); all(rm, 'E', f2(x), f2(y + 1), f2(z), 11);
    }
  }
}

// ---------- connections ----------
const cmds = require('./commands')({ I, KITS, players: () => [...game.players], enchant, ENCH, giveKit, give, die, wallet: accounts.wallet, save: accounts.save });
function handle(ws, str) {
  const a = String(str).split('|'), n = i => { const v = Number(a[i]); return Number.isFinite(v) ? v : 0; };
  let p = ws.p;
  const send = (...m) => ws.send(m.join('|')); // for the lobby, where there is no player yet
  const reply = (...m) => p && p.room.players.has(p) ? out(p, ...m) : send(...m);
  if (a[0] === 'A') {
    if (ws.busy || ws.user) return;
    if ((ws.tries || 0) >= 8) return ws.close();
    ws.busy = true;
    accounts.login(a[1] === 'R' ? 'R' : 'L', a[2] || '', a.slice(3).join('|')).then(([code, text, u]) => {
      ws.busy = false;
      if (code === '0') ws.tries = (ws.tries || 0) + 1;
      if (u) { // one session per account
        for (const c of wss.clients) if (c !== ws && c.user === u) c.close();
        ws.user = u; ws.username = text; send(...accounts.wallet(u));
      }
      send('A', code, text);
    }).catch(e => { ws.busy = false; console.error(e); });
    return;
  }
  if (!ws.user) return;
  if (a[0] === 'W') { // menu screen: watch the arena, nothing can be touched from here
    if (Date.now() - (ws.watched || 0) < 300) return;
    ws.watched = Date.now();
    const m = { k: 'watch', map: MAP_NAMES[game.k], players: [...game.players].filter(o => !o.dead && !o.mob).map(o => [o.name, +o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2), Math.round(o.yaw)]) };
    if (a[1] !== m.map) m.blocks = wire(game.map);
    return ws.send('#H' + JSON.stringify(m));
  }
  if (a[0] === 'b') { const text = accounts.buy(ws.user, n(1)); reply(...accounts.wallet(ws.user)); reply('A', '2', text); if (p && p.room.players.has(p)) out(p, 'C', text.toUpperCase()); return; }
  if (a[0] === 'Q' || a[0] === 'O') { // leave the game / log out
    if (p) { p.room.players.delete(p); all(p.room, 'C', p.name + ' LEFT'); ws.p = null; }
    if (a[0] === 'O') ws.user = null;
    return;
  }
  if (a[0] === 'J') {
    if (!ws.user.kits.includes(n(2))) return send('A', '2', 'Buy this kit first');
    if (p) p.room.players.delete(p);
    const rm = game;
    p = ws.p = { ws, q: [], unacked: 0, sentAt: 0, last: {}, id: nextId++, room: rm, name: ws.username, kit: n(2), sel: 0, seq: 0, kills: 0, deaths: 0, yaw: 0, pitch: 0, ground: true };
    rm.players.add(p);
    out(p, 'I', p.id); out(p, 'M', MAP_NAMES[rm.k]); raw(p, '#M|' + MAP_NAMES[rm.k] + '|' + wire(rm.map));
    if (rm.phase === 1) setImmediate(() => { sendPreviews(rm, p); sendOptions(rm); });
    spawn(p); all(rm, 'C', p.name + ' JOINED'); cmds.meta(); cmds.global(p.name + ' joined the game');
    return;
  }
  if (!p) return;
  if (a[0] === 't') return cmds.chat(p, a.slice(1).join('|'));
  if (a[0] === 'k') { if (p.unacked > 0) p.unacked--; p.sentAt = Date.now(); return; } // one ack per packet, so nothing can pile up
  if (a[0] === 'v') { const i = n(1); if (p.room.phase === 1 && [0, 1, 2].includes(i)) { p.room.votes.set(p.id, i); sendOptions(p.room); } return; }
  if (a[0] === 's') { const rm = p.room; if (rm.phase) return; rm.skip.add(p.id); const need = Math.floor(humansOf(rm).length / 2) + 1; all(rm, 'C', p.name + ' WANTS A NEW MAP ' + rm.skip.size + '/' + need); if (rm.skip.size >= need) startVote(rm); return; }
  if (a[0] === 'p') {
    if (p.dead || n(6) !== p.seq) return;
    const x = n(1), y = n(2), z = n(3);
    if (Math.hypot(x - p.x, z - p.z) > 12) return teleport(p, p.x, p.y, p.z);
    const moved = Math.hypot(x - p.x, z - p.z), wasGround = p.ground, sprint = !!(n(7) & 4);
    const dtp = Math.max(.03, Math.min(.5, (Date.now() - (p.pt || 0)) / 1000)); p.pt = Date.now();
    p.v = [x - p.x, y - p.y, z - p.z].map((d, i) => (p.v ? p.v[i] * .5 : 0) + Math.max(-45, Math.min(45, d / dtp)) * .5);
    p.x = x; p.y = y; p.z = z; p.yaw = n(4); p.pitch = n(5);
    p.sprint = sprint; p.sneak = !!(n(7) & 16); p.ground = !!(n(7) & 1); p.glide = (n(7) & 2) && canGlide(p) ? 1 : 0;
    if ((n(7) & 2) && !p.glide) out(p, 'G'); // elytra removed or broken: stop gliding on the client too
    if (sprint) tire(p, moved * .1);
    if (wasGround && !p.ground && !p.glide) tire(p, sprint ? .2 : .05);
    if (p.noFall && p.ground && !wasGround && !(p.riptide > .5)) { p.noFall = false; p.peak = y; p.safe = null; }
    else if (p.ground && !wasGround) { // fall damage, as in Java Edition: one point per block after the third
      const fall = (p.safe === null ? p.peak : Math.min(p.peak, p.safe)) - y; p.safe = null;
      if (!p.sneak && (moved > .05 || fall > .5)) rs.vibrate(p.room, x, y, z);
      if (fall > 3.5) soundAt(p, fall > 7 ? 'fallbig' : 'fallsmall');
      if (fall > 3.5 && (p.sneak || rs.type(get(p.room, Math.floor(x), Math.floor(y - .2), Math.floor(z))) !== 6) && !wetAt(p.room, x, y + .2, z)) { p.hurt = 0; damage(p, Math.ceil((fall - 3) * (1 - .12 * lv(p.inv[39], 'feather_falling'))), null, true); }
    }
    // Java Edition: fall distance resets on the ground, in water or cobweb, and while gliding slower than 10 blocks/s downwards
    const wet = wetAt(p.room, x, y + .2, z);
    const swim = isWater(get(p.room, Math.floor(x), Math.floor(y + .2), Math.floor(z))); // others hear the splash from where it happens
    if (swim && !p.swim && p.v[1] < -4) for (const o of p.room.players) if (o !== p) out(o, 'N', 'splash', x.toFixed(1), y.toFixed(1), z.toFixed(1), 1);
    p.swim = swim;
    if (p.ground || wet || p.glide && n(7) & 8) { p.peak = y; p.safe = null; } else p.peak = Math.max(p.peak, y);
    if (p.ground && !p.sneak && moved > .05) rs.vibrate(p.room, x, y, z);
    if (y < -8) p.god ? teleport(p, ...spawnPoint(p.room)) : die(p);
  } else if (a[0] === 'w') { // flew into a wall with the elytra (kinetic damage ignores armor)
    const d = Math.ceil(n(1)); if (d > 0 && canGlide(p)) { p.hurt = 0; damage(p, Math.min(d, 40), null, true); }
  } else if (a[0] === 'a') attack(p, n(1), n(2), n(3) === 1);
  else if (a[0] === 'u') use(p, n(1), n(2), n(3) === 1);
  else if (a[0] === 'U') release(p, n(1), n(2));
  else if (a[0] === 'h') { const s = n(1) - 1; if (s >= 0 && s < 9 && Number.isInteger(s)) { if (p.sel !== s) { p.draw = p.eating = null; p.charge = 0; p.lungeAt = 0; p.lastAtk = p.inv[s][0] === 31 ? 0 : Date.now(); } /* swapping slots resets the spear */ p.sel = s; p.brk = null; const h = p.inv[s]; if (h[3]) out(p, 'C', I[h[0]][0].toUpperCase() + ': ' + enchText(h[3])); } }
  else if (a[0] === 'c') click(p, n(1) - 1, n(2));
  else if (a[0] === 'x') stow(p);
  else if (a[0] === 'q') { // q|0 = one of the held item, q|slot = the whole hovered inventory stack
    if (p.dead) return;
    const k = n(1), cur = k && p.cur[0], i = k >= 1 && k <= 41 ? k - 1 : p.sel, st = cur ? p.cur : p.inv[i];
    const [id, have, wornOut, ench] = st; if (!id || !have) return;
    const count = k ? have : 1, d = dirOf(p.yaw, 0);
    p.room.loot.push({ x: p.x, y: p.y + 1, z: p.z, id, d: wornOut, e: ench, n: count, t: 5, delay: 1.2, vx: d[0] * 5, vy: 3, vz: d[2] * 5 });
    st[1] -= count; if (st[1] <= 0) { if (cur) p.cur = [0, 0]; else p.inv[i] = [0, 0]; }
    p.invDirty = true; p.draw = p.eating = null;
  }
  else if (a[0] === 'f') { [p.inv[p.sel], p.inv[40]] = [p.inv[40], p.inv[p.sel]]; p.invDirty = true; }
  else if (a[0] === 'r') { if (!ws.user.kits.includes(n(1))) { out(p, 'C', 'BUY THIS KIT FIRST'); return; } p.kit = n(1); if (p.dead) spawn(p); }
}

let last = Date.now();
function tick() {
  const now = Date.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
  for (const rm of rooms) {
    const humans = [...rm.players].filter(p => !p.bot);
    const bots = [...rm.players].filter(p => p.bot && !p.mob);
    if (!humans.length) { for (const b of rm.players) if (b.bot) rm.players.delete(b); continue; }
    mobs.tick(rm, dt, humans);
    while (bots.length < BOTS) { const [x, y, z] = spawnPoint(rm); const b = { bot: true, id: nextId++, name: 'DUMMY' + (bots.length + 1), room: rm, x, y, z, yaw: 0, pitch: 0, hp: 20, abs: 0, res: 0, hurt: 0, sel: 0, vx: 0, vz: 0, vy: 0, kills: 0, deaths: 0, inv: Array.from({ length: 41 }, (_, i) => i === 0 ? [1, 1] : i >= 36 && i < 40 ? [18 + i - 36, 1] : [0, 0]) }; rm.players.add(b); bots.push(b); }
    for (const b of bots) {
      b.hurt -= dt; if (b.dead) continue;
      b.yaw += (Math.random() - .5) * 19; const d = dirOf(b.yaw, 0);
      const mx = (d[0] * 1.3 + b.vx) * dt, mz = (d[2] * 1.3 + b.vz) * dt; b.vx *= .85; b.vz *= .85;
      if (!solidAt(rm, b.x + mx + Math.sign(mx) * .3, b.y + .1, b.z)) b.x += mx; else b.yaw += 90;
      if (!solidAt(rm, b.x, b.y + .1, b.z + mz + Math.sign(mz) * .3)) b.z += mz; else b.yaw += 90;
      b.vy -= 25 * dt; const ny = b.y + b.vy * dt;
      if (solidAt(rm, b.x, ny, b.z)) { b.y = Math.floor(ny) + 1; b.vy = 0; } else b.y = ny;
      if (b.y < -8) die(b);
    }
    for (const p of humans) {
      p.cool -= dt; p.useCool -= dt;
      if (p.riptide > 0 && !p.dead) { p.riptide -= dt; all(rm, 'E', f2(p.x), f2(p.y + 1), f2(p.z), 22); for (const o of rm.players) if (o !== p && !o.dead && !p.ripped.has(o) && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 2) { p.ripped.add(o); o.hurt = 0; damage(o, 12, p, false); } } p.shieldCd -= dt; p.blockT -= dt; if (p.blockT <= 0 || p.dead) p.blockAt = null;
      if (p.glide && !p.dead && canGlide(p) && (p.air += dt) >= 1) { p.air = 0; wear(p, 37, 1); } p.hurt -= dt; p.swing -= dt; p.speed -= dt; p.comboT -= dt; p.str -= dt; p.res -= dt;
      if (p.regen > 0) { p.regen -= dt; if (!p.dead) p.hp = Math.min(20, p.hp + dt * 1.6); }
      else if (!p.dead && p.food >= 18 && p.hp < 20) { p.hp = Math.min(20, p.hp + dt * .5); tire(p, dt * 1.5); }
      if (!p.dead && p.food <= 0 && (p.starve += dt) > 4) { p.starve = 0; if (p.hp > 1) { p.hurt = 0; damage(p, 1, null, true); } }
      if (p.charge && (p.dead || p.charge < now || held(p)[0] !== 31)) p.charge = 0;
      if (p.charge) charge(p);
      if (p.brk && now - p.brk.last > 700) p.brk = null;
      if (p.eating) {
        const e = p.eating;
        if (p.dead || p.sel !== e.slot || held(p)[0] !== e.it) p.eating = null;
        else { e.t += dt; if (e.t >= e.next) { e.next += .22; soundAt(p, e.it === 16 || e.it === 17 ? 'drink' : 'eat'); } if (e.t >= 1.6) finishEating(p); }
      }
      if (p.draw && (p.dead || !BOWS.includes(held(p)[0]))) p.draw = null;
    }
    rs.tick(rm, dt);
    flows.tick(rm, dt);
    if (rm.n % 30 === 0) spreadFire(rm);
    if (rm.n % 4 === 0) { // tell clients who is on fire
      const list = [...rm.players].filter(o => o.burn > 0 && !o.dead);
      for (const p of humans) {
        if (!list.length && !p.sawFire) continue;
        p.sawFire = list.length > 0;
        if (p.ws.readyState === 1) p.ws.send('#H' + JSON.stringify({ k: 'burn', me: list.includes(p), x: p.x, z: p.z, list: list.filter(o => o !== p).map(o => [+o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)]) }));
      }
    }
    if (rm.n % 200 === 0) for (const p of humans) { // hum of nearby charged anchors
      for (let dx = -4, done = false; dx <= 4 && !done; dx++) for (let dy = -2; dy <= 2 && !done; dy++) for (let dz = -4; dz <= 4 && !done; dz++) {
        const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy, z = Math.floor(p.z) + dz;
        if (ANCHOR.indexOf(get(rm, x, y, z)) > 0) { done = true; out(p, 'N', 'anchor_ambient', x + .5, y + .5, z + .5, 1); }
      }
    }
    for (const p of rm.players) { // suffocation, as in Java: head inside a solid block
      const head = get(rm, Math.floor(p.x), Math.floor(p.y + 1.62), Math.floor(p.z));
      if (p.dead || !rs.opaque(head) || rs.type(head) === 7) { p.choke = 0; continue; }
      if ((p.choke = (p.choke || 0) + dt) >= .5) { p.choke = 0; p.hurt = 0; damage(p, 2, null, true); }
    }
    updateShots(rm, dt);
    rm.n++; rm.left -= dt;
    if (rm.left <= 0) rm.phase ? endVote(rm) : startVote(rm);
    for (const p of rm.players) {
      p.slow -= dt;
      if (p.burn > 0 && !p.dead) { p.burn -= dt; if (isWater(get(rm, Math.floor(p.x), Math.floor(p.y + .2), Math.floor(p.z)))) { p.burn = 0; soundAt(p, 'fizz'); } if (rm.n % 25 === 0) { p.hurt = 0; damage(p, guard(p, 'fire_protection', .08), p.burnBy, true, 0); all(rm, 'E', f2(p.x), f2(p.y + 1), f2(p.z), 14); } }
      if (!p.dead && p.hurt <= 0 && get(rm, Math.floor(p.x), Math.floor(p.y + .2), Math.floor(p.z)) === 'Å') { if (!(p.burn > 0)) soundAt(p, 'burnhurt'); p.burn = Math.max(p.burn, 6); p.burnBy = null; damage(p, guard(p, 'fire_protection', .08), null, true); }
      if (!p.dead && get(rm, Math.floor(p.x), Math.floor(p.y - .1), Math.floor(p.z)) === 'v' && rm.n % 20 === 0) { p.burn = 1.5; p.burnBy = null; p.hurt = 0; damage(p, 3, null, true); }
    }
    if (rm.n % 3 === 0) for (const e of rm.shots) all(rm, 'E', f2(e.x), f2(e.y), f2(e.z), e.power >= 1 ? 21 : e.it === 37 ? 14 : e.it === 9 ? 22 : 10);
    for (const [key, t] of rm.temp) if (now > t) { rm.temp.delete(key); setBlock(rm, ...key.split(',').map(Number), '.'); }
    rm.lootT -= dt;
    if (rm.lootT <= 0 && rm.loot.length < 10) {
      rm.lootT = 8; const [ax, az, aw, ad] = rm.map.area, x = ax + (Math.random() * aw | 0), z = az + (Math.random() * ad | 0);
      const t = [[7, 4], [9, 4], [11, 16], [13, 8], [8, 1], [12, 1], [15, 2], [14, 32]];
      for (let y = rm.map.roof || H - 2; y >= 0; y--) if (solidAt(rm, x, y, z)) { const [id, n] = t[Math.random() * t.length | 0]; rm.loot.push({ x: x + .5, y: y + 1, z: z + .5, id, n, t: 90 }); break; }
    }
    for (const l of [...rm.loot]) {
      l.t -= dt; l.delay -= dt; l.t = Math.min(l.t, 5); // items vanish after 5 seconds
      if (l.vx || l.vz) { const nx = l.x + l.vx * dt, nz = l.z + l.vz * dt; if (!solidAt(rm, nx, l.y, nz)) { l.x = nx; l.z = nz; } l.vx *= .9; l.vz *= .9; }
      l.vy = (l.vy || 0) - 20 * dt;
      const ly = l.y + l.vy * dt;
      if (l.vy <= 0 && solidAt(rm, l.x, ly - .05, l.z)) { l.y = Math.floor(ly - .05) + 1.02; l.vy = l.vx = l.vz = 0; } else l.y = ly;
      if (l.y < -8) { rm.loot.splice(rm.loot.indexOf(l), 1); continue; }
      const p = !(l.delay > 0) && humans.find(p => !p.dead && Math.hypot(p.x - l.x, p.z - l.z) < 1.2 && Math.abs(p.y - l.y) < 1.8);
      if (p) { const left = give(p, l.id, l.n, l.d, l.e); if (left < l.n) out(p, 'N', 'pop', p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1), 1.8); if (left < l.n) out(p, 'C', 'LOOT: ' + I[l.id][0].toUpperCase() + ' X' + (l.n - left)); l.n = left; }
      if (!l.n || l.t <= 0) rm.loot.splice(rm.loot.indexOf(l), 1);
    }
    const lootMsg = ['L', rm.loot.length, ...rm.loot.flatMap(l => [l.x.toFixed(2), l.y.toFixed(2), l.z.toFixed(2), l.id])];
    for (const p of humans) {
      // flow control: wait until the client has processed earlier packets, so slow PCs never build lag
      if (p.q.length > 400) p.q = p.q.filter(m => m[0] !== 'E' && m[0] !== 'N');
      if (p.unacked >= WINDOW && now - p.sentAt > 5000) p.unacked = 0;
      if (p.unacked >= WINDOW || p.ws.bufferedAmount > 65536) continue;
      const changed = (k, msg) => { const t = msg.join('|'); if (p.last[k] !== t) { p.last[k] = t; p.q.push(t); } };
      const others = [...rm.players].filter(o => o !== p && !o.dead && (!o.mob || Math.hypot(o.x - p.x, o.z - p.z) < 24)); // far mobs are not sent
      const pm = ['P', others.length, ...others.flatMap(o => [o.name, o.x.toFixed(2), o.y.toFixed(2), o.z.toFixed(2), Math.round(o.yaw), Math.round(o.pitch), o.inv[o.sel][0], o.inv[36][0], o.inv[37][0], o.inv[38][0], o.inv[39][0], o.hurt > 0 ? 1 : 0, o.glide ? 1 : 0, o.swing > 0 ? 1 : 0, (o.blockAt && shieldSlot(o) >= 0 ? 3 : o.draw || o.charge ? 1 : o.eating ? 2 : 0) + (o.sneak ? 4 : 0) + 8 * glintMask(o)])];
      if (rm.n % 2 === 0) changed('P', pm); // other players 25 times a second; the game smooths between them
      changed('X', ['X', rm.crystals.length, ...rm.crystals.flatMap(k => [f2(k.x), k.y, f2(k.z)])]);
      changed('L', lootMsg);
      changed('Q', ['Q', rm.shots.length, ...rm.shots.flatMap(e => [f2(e.x), f2(e.y), f2(e.z), e.it])]);
      const top = [...rm.players].filter(o => !o.mob).reduce((a, b) => b.kills > (a ? a.kills : 0) ? b : a, null);
      changed('R', ['R', rm.phase, Math.max(0, Math.ceil(rm.left)), top ? top.name : '-', top ? top.kills : 0]);
      changed('S', ['S', Math.ceil(Math.max(0, p.hp)), Math.ceil(p.abs), Math.ceil(Math.max(0, p.speed)), Math.ceil(Math.max(0, p.str)), Math.ceil(Math.max(0, p.regen)), p.dead ? 1 : 0, p.kills, p.deaths, p.brk ? Math.round(p.brk.prog * 100) : 0, p.slow > 0 ? 1 : 0, p.comboT > 0 ? p.combo : 0, p.food, armorPoints(p), p.draw ? Math.min(100, Math.round((now - p.draw) / 10)) : p.eating ? Math.min(100, Math.round(p.eating.t / 1.6 * 100)) : 0, p.charge ? 4 : p.blockAt ? 3 : p.draw ? 1 : p.eating ? 2 : 0]);
      if (p.invDirty) {
        p.invDirty = false; out(p, 'V', ...p.inv.flatMap(s => [s[0], s[1]]), p.cur[0], p.cur[1]);
        const bars = '#D|' + p.inv.map((s, i) => s[2] && DUR[s[0]] ? i + ':' + Math.max(1, Math.round(100 - s[2] / DUR[s[0]] * 100)) : '').filter(Boolean).join(',');
        if (p.last.D !== bars) { p.last.D = bars; raw(p, bars); }
        const glint = '#G|' + p.inv.map((s, i) => s[0] && s[3] ? i + ':' + enchText(s[3]) : '').filter(Boolean).join(';');
        if (p.last.G !== glint) { p.last.G = glint; raw(p, glint); }
      }
      if (p.q.length && p.ws.readyState === 1) { p.ws.send(p.q.join('|')); p.unacked++; p.sentAt = now; }
      p.q.length = 0;
    }
  }
}

const tls = process.env.SSL_CERT && process.env.SSL_KEY;
const web = tls ? https.createServer({ cert: fs.readFileSync(process.env.SSL_CERT), key: fs.readFileSync(process.env.SSL_KEY) }) : http.createServer();
web.on('request', require('./web'));
const wss = new WebSocket.Server({ server: web, maxPayload: 1024, perMessageDeflate: { threshold: 2048 } }); // the map shrinks a lot; small game packets stay uncompressed
wss.on('connection', ws => {
  let count = 0; const reset = setInterval(() => count = 0, 1000);
  ws.on('message', m => { if (++count > 400) return; try { handle(ws, m); } catch (e) { console.error(e); } });
  ws.on('error', () => {});
  ws.on('close', () => { clearInterval(reset); const p = ws.p; if (p) { p.room.players.delete(p); all(p.room, 'C', p.name + ' LEFT'); cmds.meta(); cmds.global(p.name + ' left the game'); } });
});
setInterval(tick, 1000 / TICK);
web.listen(PORT, () => console.log(`PvP World on ${tls ? 'wss' : 'ws'}://localhost:${PORT}`));