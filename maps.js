// 13 worlds, 144 x 24 x 144. Every map has its own layout.
const W = 96, H = 16, D = 96, C = 48; // size of the central arena
const WW = 256, WH = 40, WD = 256, OFF = 80, DEEP = 8, TALL = 120 + DEEP; // size of the whole world
const MAP_NAMES = ['Desert Pyramid', 'Crystal Cave', 'Grand Plaza', 'Deep Dark Palace', 'Warrior Temple'];
const NEW = require('./newmaps');
function makeArena(kind, seed) {
  const m = new Array(W * D * H).fill('.');
  let s = ((seed === undefined ? Math.random() * 2147483000 : seed) | 0) % 2147483646 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  const set = (x, y, z, c) => { if (inside(x, y, z)) m[(x + z * W) * H + y] = c; };
  const get = (x, y, z) => inside(x, y, z) ? m[(x + z * W) * H + y] : '.';
  const box = (x1, y1, z1, x2, y2, z2, c) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) set(x, y, z, c); };
  const walls = (x1, y1, z1, x2, y2, z2, c) => { box(x1, y1, z1, x2, y2, z1, c); box(x1, y1, z2, x2, y2, z2, c); box(x1, y1, z1, x1, y2, z2, c); box(x2, y1, z1, x2, y2, z2, c); };
  const top = (x, z) => { for (let y = H - 1; y >= 0; y--) if (get(x, y, z) !== '.') return y; return -1; };
  const far = (x, z, d) => Math.hypot(x - C, z - C) > d;
  const each = fn => { for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) fn(x, z); };
  const ground = (hf, surf, under) => each((x, z) => { const h = Math.max(1, Math.min(10, Math.round(hf(x, z)))); for (let y = 0; y <= h; y++) set(x, y, z, y === 0 ? 'b' : y === h ? surf : y > h - 3 ? under : 's'); });
  const scatter = (n, fn) => { for (let i = 0; i < n; i++) { const x = ri(3, W - 4), z = ri(3, D - 4); fn(x, z, top(x, z)); } };
  const plants = (n, on) => scatter(n, (x, z, y) => { if (get(x, y, z) === on) set(x, y + 1, z, r() < .85 ? 't' : 'f'); });
  const oak = (x, z, y, th) => { for (let dy = th - 2; dy <= th + 1; dy++) { const R = dy < th ? 2 : 1; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) if (Math.abs(dx) + Math.abs(dz) < R * 2) set(x + dx, y + dy, z + dz, 'l'); } box(x, y, z, x, y + th - 1, z, 'w'); };
  const lamp = (x, z) => { const y = top(x, z); box(x, y + 1, z, x, y + 3, z, 'w'); set(x, y + 4, z, 'y'); };
  const house = (x, z, w, d, wall) => { const y = 3; box(x, y, z, x + w, y, z + d, 'c'); box(x, y + 1, z, x + w, y + 7, z + d, '.'); walls(x, y + 1, z, x + w, y + 3, z + d, wall);
    for (const [a, b] of [[x, z], [x + w, z], [x, z + d], [x + w, z + d]]) box(a, y + 1, b, a, y + 3, b, 'w');
    box(x + (w >> 1), y + 1, z, x + (w >> 1), y + 2, z, '.'); box(x + (w >> 1), y + 1, z + d, x + (w >> 1), y + 2, z + d, '.'); set(x, y + 2, z + (d >> 1), 'i'); set(x + w, y + 2, z + (d >> 1), 'i');
    for (let k = 0; k <= (w >> 1); k++) box(x - 1 + k, y + 4 + k, z - 1, x + w + 1 - k, y + 4 + k, z + d + 1, 'r'); set(x + 1, y + 1, z + 1, 'p'); set(x + w - 1, y + 3, z + d - 1, 'y'); };

  if (kind === 0) { // village with a river and bridges
    ground((x, z) => far(x, z, 34) ? 3 + 2.5 * Math.max(0, Math.sin(x / 8) * Math.cos(z / 10)) + (Math.hypot(x - C, z - C) - 34) / 9 : 3, 'g', 'd');
    each((x, z) => { const rv = 70 + Math.round(5 * Math.sin(x / 9)); if (Math.abs(z - rv) < 3) { box(x, 3, z, x, 14, z, '.'); set(x, 3, z, 'u'); set(x, 2, z, 'a'); } });
    for (const bx of [24, 48, 72]) { const rv = 70 + Math.round(5 * Math.sin(bx / 9)); box(bx - 1, 3, rv - 4, bx + 1, 3, rv + 4, 'p'); for (const o of [-2, 2]) for (let k = -4; k <= 4; k += 2) set(bx + o, 4, rv + k, 'w'); }
    for (const [x, z, w, d, c] of [[20, 22, 8, 6, 'p'], [34, 14, 6, 8, 'c'], [62, 18, 8, 8, 'p'], [72, 40, 6, 6, 'c'], [16, 46, 6, 8, 'p'], [60, 58, 8, 6, 'r']]) house(x, z, w, d, c);
    box(45, 3, 45, 51, 3, 51, 'c'); walls(45, 4, 45, 51, 4, 51, 's'); box(46, 4, 46, 50, 4, 50, 'u'); box(48, 4, 48, 48, 6, 48, 's'); set(48, 7, 48, 'y');
    for (let k = 10; k < 86; k++) if (k < 43 || k > 53) { if (get(k, 3, C) === 'g') { set(k, 3, C, 'c'); set(k, 3, C + 1, 'c'); } if (get(C, 3, k) === 'g') { set(C, 3, k, 'c'); set(C + 1, 3, k, 'c'); } }
    walls(78, 4, 76, 84, 11, 82, 'c'); box(79, 11, 77, 83, 11, 81, 'p'); box(81, 4, 76, 81, 5, 76, '.'); for (let k = 0; k < 7; k++) set(79 + k % 4, 4 + k, k < 4 ? 77 : 81, 'p');
    scatter(150, (x, z, y) => { if (get(x, y, z) === 'g' && far(x, z, 20) && get(x, y + 1, z) === '.') oak(x, z, y + 1, ri(4, 6)); }); plants(900, 'g');
    for (const [x, z] of [[41, 41], [55, 41], [41, 55], [55, 55], [30, 49], [66, 49]]) lamp(x, z);
  } else if (kind === 1) { // pyramid, colonnade, oasis, dunes
    ground((x, z) => far(x, z, 30) ? 3 + 2 * Math.abs(Math.sin(x / 11 + z / 17)) : 3, 'a', 'a');
    for (let k = 0; k < 9; k++) box(12 + k, 4 + k, 12 + k, 36 - k, 4 + k, 36 - k, k % 3 === 2 ? 'r' : 'e'); box(22, 4, 12, 26, 6, 36, '.'); box(12, 4, 22, 36, 6, 26, '.'); box(23, 3, 23, 25, 3, 25, 'o'); set(24, 7, 24, 'y');
    for (let x = 54; x <= 86; x += 6) for (const z of [20, 32]) { const h = ri(2, 6); box(x, 4, z, x + 1, 3 + h, z + 1, 'e'); if (h > 4) box(x, 4 + h, z, x + 6, 4 + h, z + 1, 'e'); }
    each((x, z) => { const d = Math.hypot(x - 70, z - 70); if (d < 9) { box(x, 3, z, x, 14, z, '.'); set(x, 3, z, 'u'); } else if (d < 13) { box(x, 3, z, x, 14, z, '.'); set(x, 3, z, 'g'); if (r() < .3) set(x, 4, z, 't'); } });
    for (let i = 0; i < 9; i++) { const a = i * .7, x = Math.round(70 + 11 * Math.cos(a)), z = Math.round(70 + 11 * Math.sin(a)), h = ri(5, 7); box(x, 4, z, x, 3 + h, z, 'w'); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { set(x + dx, 3 + h, z + dz, 'l'); set(x + 2 * dx, 3 + h, z + 2 * dz, 'l'); set(x + 3 * dx, 2 + h, z + 3 * dz, 'l'); } set(x, 4 + h, z, 'l'); }
    for (const [x, z] of [[18, 62], [30, 74], [14, 80]]) { walls(x, 4, z, x + 8, 7, z + 8, 'e'); box(x + 3, 4, z, x + 5, 6, z, '.'); for (let k = 0; k < 14; k++) set(x + ri(0, 8), ri(5, 7), z + (r() < .5 ? 0 : 8), '.'); }
    scatter(120, (x, z, y) => { if (get(x, y, z) === 'a' && far(x, z, 16) && get(x, y + 1, z) === '.') r() < .6 ? set(x, y + 1, z, 't') : box(x, y + 1, z, x, y + ri(1, 2), z, 'm'); });
  } else if (kind === 2) { // frozen lake, mountains, igloos, pines
    ground((x, z) => { const e = Math.hypot(x - C, z - C); return e < 24 ? 3 : 3 + (e - 24) / 4 + 2 * Math.sin(x / 6) * Math.sin(z / 7); }, 'n', 'd');
    each((x, z) => { const e = Math.hypot(x - C, z - C); if (e > 9 && e < 22) set(x, 3, z, 'i'); });
    box(C - 1, 3, C - 24, C + 1, 3, C + 24, 'p');
    for (const [x, z] of [[48, 16], [18, 48], [78, 50], [50, 80]]) { const y = top(x, z); for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = 0; dy <= 4; dy++) { const d = Math.hypot(dx, dy, dz); if (d <= 4.4 && d > 3.2) set(x + dx, y + 1 + dy, z + dz, 'n'); else if (d <= 3.2) set(x + dx, y + 1 + dy, z + dz, '.'); } box(x - 1, y + 1, z + 2, x, y + 2, z + 5, '.'); set(x, y + 4, z, 'y'); }
    scatter(220, (x, z, y) => { if (get(x, y, z) !== 'n' || !far(x, z, 24) || y > 8) return; const th = ri(4, 6); for (let k = 1; k <= th; k++) { const R = k < 2 ? 0 : Math.max(0, 2 - ((k - 2) >> 1)); box(x - R, y + k, z - R, x + R, y + k, z + R, 'l'); } box(x, y + 1, z, x, y + th - 1, z, 'w'); set(x, y + th + 1, z, 'n'); });
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 11 + r() * 9, x = Math.round(C + d * Math.cos(a)), z = Math.round(C + d * Math.sin(a)); box(x, 4, z, x, 3 + ri(1, 4), z, 'i'); }
  } else if (kind === 3) { // floating islands of different themes
    const isle = (cx, cz, cy, R, surf) => { for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const d = Math.hypot(x, z) + r(); if (d > R) continue; const depth = 1 + Math.round((R - d) / 2); for (let k = 0; k < depth && cy - k >= 0; k++) set(cx + x, cy - k, cz + z, k === 0 ? surf : k < 2 ? 'd' : 's'); if (surf === 'g' && r() < .15) set(cx + x, cy + 1, cz + z, r() < .8 ? 't' : 'f'); } };
    const bridge = (x1, z1, y1, x2, z2, y2) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1)); for (let k = 0; k <= n; k++) { const x = Math.round(x1 + (x2 - x1) * k / n), z = Math.round(z1 + (z2 - z1) * k / n), y = Math.round(y1 + (y2 - y1) * k / n); if (get(x, y, z) === '.') { set(x, y, z, 'p'); set(x + 1, y, z, 'p'); set(x, y, z + 1, 'p'); } } };
    isle(C, C, 6, 17, 'g'); const themes = ['n', 'a', 'g', 'o', 'e', 'i', 'g', 'c'];
    const turn = r() * .7; themes.sort(() => r() - .5).forEach((t, i) => { const a = turn + i * Math.PI / 4 + (r() - .5) * .25, d = (i % 2 ? 37 : 32) + ri(-3, 2), x = Math.round(C + d * Math.cos(a)), z = Math.round(C + d * Math.sin(a)), y = 4 + (i * 3) % 6; isle(x, z, y, ri(6, 10), t); bridge(C + Math.round(14 * Math.cos(a)), C + Math.round(14 * Math.sin(a)), 6, x - Math.round(5 * Math.cos(a)), z - Math.round(5 * Math.sin(a)), y); if (i % 3 === 0) oak(x, z, y + 1, 4); else if (i % 3 === 1) { box(x, y + 1, z, x, y + 4, z, 'c'); set(x, y + 5, z, 'y'); } else walls(x - 3, y + 1, z - 3, x + 3, y + 1, z + 3, 'p'); });
    box(C - 8, 7, C - 8, C - 7, 11, C - 7, 'c'); box(C - 11, 11, C - 8, C - 4, 11, C - 8, 'p'); box(C - 8, 8, C - 8, C - 8, 14, C - 8, 'p'); oak(C + 8, C + 7, 7, 5); oak(C - 9, C + 8, 7, 4);
  } else if (kind === 4) { // volcano
    ground(() => 3, 'c', 's');
    each((x, z) => { const d = Math.hypot(x - C, z - C), a = Math.atan2(z - C, x - C); const R = 36; if (d > 24 && d < 46) { const h = Math.round(12 - Math.abs(d - R) * .9 + 2 * Math.sin(a * 9)); for (let y = 4; y <= h; y++) set(x, y, z, y === h ? (r() < .5 ? 'o' : 'b') : 's'); }
      if (d > 16 && d < 20 || (Math.abs(Math.sin(a * 3 + d / 7)) < .09 && d > 12 && d < 30)) { box(x, 4, z, x, 14, z, '.'); set(x, 3, z, 'v'); } });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .3; for (let t = 12; t < 46; t++) for (let w = -2; w <= 2; w++) { const x = Math.round(C + t * Math.cos(a) - w * Math.sin(a)), z = Math.round(C + t * Math.sin(a) + w * Math.cos(a)); box(x, 4, z, x, 10, z, '.'); if (t < 24) set(x, 3, z, Math.abs(w) === 2 ? 'r' : 'c'); } }
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = 6 + r() * 9 + (i % 2) * 15, x = Math.round(C + d * Math.cos(a)), z = Math.round(C + d * Math.sin(a)); if (get(x, 3, z) === 'c' && (d > 9)) { const h = ri(2, 6); box(x, 4, z, x, 3 + h, z, 'o'); box(x + 1, 4, z, x + 1, 3 + (h >> 1), z, 'o'); } }
    for (const [x, z] of [[40, 40], [56, 40], [40, 56], [56, 56]]) { box(x, 4, z, x, 6, z, 'r'); set(x, 7, z, 'y'); }
  } else if (kind === 5) { // castle with moat, keep and towers
    ground(() => 3, 'g', 'd');
    each((x, z) => { const q = Math.max(Math.abs(x - C), Math.abs(z - C)); if (q > 33 && q < 38) { set(x, 3, z, 'u'); set(x, 2, z, 's'); } if (q < 30) set(x, 3, z, (x + z) % 7 === 0 ? 'm' : 'c'); });
    walls(18, 4, 18, 78, 8, 78, 's'); for (let i = 18; i <= 78; i += 2) for (const [x, z] of [[i, 18], [i, 78], [18, i], [78, i]]) set(x, 9, z, 'c');
    for (const [a, b, c, d] of [[45, 18, 51, 18], [45, 78, 51, 78], [18, 45, 18, 51], [78, 45, 78, 51]]) box(a, 4, b, c, 7, d, '.');
    for (const [a, b, c, d] of [[47, 9, 49, 17], [47, 79, 49, 87], [9, 47, 17, 49], [79, 47, 87, 49]]) box(a, 3, b, c, 3, d, 'p');
    for (const x of [15, 75]) for (const z of [15, 75]) { box(x, 4, z, x + 6, 12, z + 6, 's'); box(x + 1, 4, z + 1, x + 5, 12, z + 5, '.'); box(x + 3, 4, z, x + 3, 6, z + 6, '.'); box(x, 4, z + 3, x + 6, 6, z + 3, '.'); box(x, 9, z, x + 6, 9, z + 6, 'p'); for (let k = 0; k <= 3; k++) box(x + k, 13 + k, z + k, x + 6 - k, 13 + k, z + 6 - k, 'r'); }
    walls(24, 4, 24, 36, 10, 36, 'c'); box(24, 7, 24, 36, 7, 36, 'p'); box(29, 4, 36, 31, 6, 36, '.'); for (let k = 0; k < 4; k++) box(25, 4 + k, 30 - k, 27, 4 + k, 30 - k, 'p'); box(25, 7, 25, 27, 7, 30, '.'); box(30, 9, 24, 30, 9, 24, 'y');
    for (const [x, z] of [[60, 60], [66, 30], [30, 66]]) { box(x, 4, z, x + 6, 4, z + 6, 'p'); box(x + 2, 5, z + 2, x + 4, 5, z + 4, 'p'); }
    for (const [x, z] of [[40, 40], [56, 40], [40, 56], [56, 56]]) lamp(x, z); scatter(90, (x, z, y) => { if (get(x, y, z) === 'g' && (x < 8 || x > 88 || z < 8 || z > 88)) oak(x, z, y + 1, 5); }); plants(500, 'g');
  } else if (kind === 6) { // jungle: giant trees, canopy paths, temple
    ground((x, z) => far(x, z, 20) ? 3 + 1.5 * Math.max(0, Math.sin(x / 5) * Math.sin(z / 6)) : 3, 'g', 'd');
    each((x, z) => { if (Math.abs(x - 26 - 6 * Math.sin(z / 8)) < 2.5) { box(x, 3, z, x, 14, z, '.'); set(x, 3, z, 'u'); } });
    const giants = [[14, 16], [40, 12], [70, 18], [82, 44], [74, 76], [44, 82], [12, 66], [12, 42]];
    for (const [x, z] of giants) { box(x - 1, 4, z - 1, x, 13, z, 'w'); for (let dy = 11; dy <= 15; dy++) { const R = 7 - Math.abs(dy - 12); for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) if (dx * dx + dz * dz <= R * R && r() < .85) set(x + dx, dy, z + dz, 'l'); } box(x - 3, 8, z - 3, x + 2, 8, z + 2, 'p'); box(x - 1, 8, z - 1, x, 8, z, 'w'); for (let k = 0; k < 5; k++) set(x + 7 - k, 4 + k, z + 2, 'p'); }
    for (let i = 0; i < giants.length - 1; i++) { const [a, b] = giants[i], [c, d] = giants[i + 1], n = Math.max(Math.abs(c - a), Math.abs(d - b)); for (let k = 3; k < n - 2; k++) { const x = Math.round(a + (c - a) * k / n), z = Math.round(b + (d - b) * k / n); set(x, 8, z, 'p'); set(x + 1, 8, z, 'p'); } }
    for (let k = 0; k < 5; k++) box(58 + k, 4 + k, 52 + k, 76 - k, 4 + k, 70 - k, k % 2 ? 'm' : 'c'); box(65, 4, 52, 69, 6, 70, '.'); set(67, 9, 61, 'y'); box(66, 3, 60, 68, 3, 62, 'o');
    scatter(200, (x, z, y) => { if (get(x, y, z) === 'g' && far(x, z, 15) && get(x, y + 1, z) === '.') r() < .6 ? oak(x, z, y + 1, ri(3, 5)) : box(x, y + 1, z, x + 1, y + 1, z + 1, 'l'); }); plants(1600, 'g');
  } else if (kind === 7) { // city: streets, buildings with rooftops
    ground(() => 3, 'c', 's');
    each((x, z) => { if (x % 20 < 5 || z % 20 < 5) set(x, 3, z, (x % 20 === 2 && z % 4 < 2) || (z % 20 === 2 && x % 4 < 2) ? 'e' : 'b'); });
    for (let gx = 0; gx < 5; gx++) for (let gz = 0; gz < 5; gz++) { const x = gx * 20 + 6, z = gz * 20 + 6; if (x > 90 || z > 90) continue;
      if (gx === 2 && gz === 2) { box(x, 3, z, x + 12, 3, z + 12, 'g'); for (const [a, b] of [[2, 2], [10, 2], [2, 10], [10, 10]]) oak(x + a, z + b, 4, 4); continue; }
      const floors = ri(1, 3), h = floors * 3, w = ri(8, 12), c = ['r', 's', 'c', 'e', 'p'][ri(0, 4)]; walls(x, 4, z, x + w, 3 + h, z + w, c);
      for (let f = 0; f < floors; f++) { box(x, 6 + f * 3, z, x + w, 6 + f * 3, z + w, 'p'); for (let k = 2; k < w - 1; k += 3) for (const [a, b] of [[x + k, z], [x + k, z + w], [x, z + k], [x + w, z + k]]) set(a, 5 + f * 3, b, 'i'); }
      box(x + 3, 4, z, x + 4, 5, z, '.'); box(x + 3, 4, z + w, x + 4, 5, z + w, '.'); for (let k = 0; k < h; k++) { const sx = x + 1 + (k % 3); set(sx, 4 + k, z + 1 + ((k / 3) | 0), 'p'); set(sx, 6 + ((k / 3) | 0) * 3, z + 1 + ((k / 3) | 0), '.'); } set(x + (w >> 1), 3 + h + 1, z + (w >> 1), 'y'); }
    for (let k = 3; k < 96; k += 20) for (let j = 13; j < 96; j += 20) lamp(k, j);
  } else if (kind === 9) { // blast yard: marble court, glass bridges, basalt towers, explosive crates
    ground(() => 3, '6', 's');
    each((x, z) => { if (!far(x, z, 26)) set(x, 3, z, (((x >> 2) + (z >> 2)) % 2) ? '3' : '6'); });
    walls(6, 4, 6, 89, 6, 89, '6'); for (let i = 6; i <= 89; i += 5) for (const [x, z] of [[i, 6], [i, 89], [6, i], [89, i]]) { set(x, 7, z, '6'); set(x, 8, z, 'y'); }
    [[20, 20, '4'], [72, 20, '5'], [20, 72, '5'], [72, 72, '4']].forEach(([x, z, c]) => { box(x, 4, z, x + 4, 9, z + 4, '6'); box(x + 1, 4, z + 1, x + 3, 8, z + 3, '.'); box(x + 2, 4, z, x + 2, 5, z + 4, '.'); box(x - 1, 10, z - 1, x + 5, 10, z + 5, '7'); box(x, 11, z, x + 4, 11, z, c); box(x, 11, z + 4, x + 4, 11, z + 4, c); for (let k = 0; k < 6; k++) set(x + 5, 4 + k, z - 1 + k, '7'); });
    box(25, 9, 22, 71, 9, 22, 'h'); box(25, 9, 74, 71, 9, 74, 'h'); box(22, 9, 25, 22, 9, 71, 'h'); box(74, 9, 25, 74, 9, 71, 'h');
    for (const [x, z] of [[48, 30], [48, 66], [30, 48], [66, 48]]) { box(x - 1, 4, z - 1, x + 1, 4, z + 1, 'x'); set(x, 5, z, 'x'); }
    for (const [x, z] of [[38, 38], [58, 38], [38, 58], [58, 58]]) { box(x, 4, z, x, 7, z, '3'); set(x, 8, z, 'y'); box(x - 2, 3, z - 2, x + 2, 3, z + 2, 'o'); }
    scatter(70, (x, z, y) => { if (y === 3 && far(x, z, 14)) r() < .4 ? set(x, 4, z, 'x') : box(x, 4, z, x, 3 + ri(1, 2), z, r() < .5 ? '7' : '8'); });
  } else { // crystal cave: rock bowl, pillars, obsidian pads
    ground((x, z) => { const e = Math.hypot(x - C, z - C); return e < 36 ? 3 + (e > 22 && Math.sin(x / 4) * Math.sin(z / 5) > .5 ? 1 : 0) : 3 + (e - 36) / 1.2; }, 's', 's');
    each((x, z) => { if (!far(x, z, 36)) { if (Math.sin(x / 3.3) * Math.cos(z / 4.1) > .8) set(x, top(x, z), z, 'o'); else if (r() < .06) set(x, top(x, z), z, 'm'); } });
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 12 + r() * 22, x = Math.round(C + d * Math.cos(a)), z = Math.round(C + d * Math.sin(a)), h = ri(2, 9), c = ['o', 'i', 's', 'y'][ri(0, 3)]; box(x, 4, z, x, 3 + h, z, c === 'y' ? 's' : c); if (c === 'y') set(x, 4 + h, z, 'y'); box(x + 1, 4, z, x + 1, 3 + (h >> 1), z, 's'); box(x, 4, z + 1, x, 3 + (h >> 2), z + 1, 's'); }
    for (const [x, z] of [[30, 48], [66, 48], [48, 30], [48, 66]]) { box(x - 3, 4, z - 3, x + 3, 6, z + 3, '.'); box(x - 3, 3, z - 3, x + 3, 3, z + 3, 'o'); }
    box(20, 9, 47, 76, 9, 49, 'p'); for (let k = 0; k < 6; k++) { box(20 - 6 + k, 4 + k, 47, 20 - 6 + k, 4 + k, 49, 'p'); box(82 - k, 4 + k, 47, 82 - k, 4 + k, 49, 'p'); }
  }
  // landmarks: each round picks a different handful and scatters them around the outer ring
  if (kind !== 3) {
    const PAL = [['p', 'w', 'r'], ['e', 'r', '4'], ['n', 'w', 'i'], null, ['6', 'o', 'b'], ['c', 's', 'm'], ['m', 'w', 'l'], ['3', 's', '5'], ['6', 's', 'h'], ['7', '6', '4']][kind] || ['p', 'w', 'c'];
    const [A, B, T] = PAL;
    const lib = {
      tower: (x, z, y) => { const h = ri(7, 9); walls(x - 2, y + 1, z - 2, x + 2, y + h, z + 2, A); box(x, y + 1, z - 2, x, y + 2, z - 2, '.'); for (let k = 0; k < h; k++) set(x + [-1, 0, 1, 1, 1, 0, -1, -1][k % 8], y + 1 + k, z + [-1, -1, -1, 0, 1, 1, 1, 0][k % 8], B); for (let dx = -3; dx <= 3; dx += 2) for (const dz of [-3, 3]) { set(x + dx, y + h + 1, z + dz, T); set(x + dz, y + h + 1, z + dx, T); } box(x - 3, y + h, z - 3, x + 3, y + h, z - 3, A); box(x - 3, y + h, z + 3, x + 3, y + h, z + 3, A); set(x, y + 1, z, 'y'); },
      ruin: (x, z, y) => { for (let i = -4; i <= 4; i++) for (const [a, b] of [[i, -4], [i, 4], [-4, i], [4, i]]) { const h = ri(0, 3); if (h) box(x + a, y + 1, z + b, x + a, y + h, z + b, r() < .3 ? 'm' : A); } box(x - 1, y + 1, z - 1, x + 1, y + 1, z + 1, B); set(x, y + 2, z, 'x'); for (let i = 0; i < 6; i++) set(x + ri(-3, 3), y + 1, z + ri(-3, 3), 'm'); },
      arches: (x, z, y) => { for (const o of [-5, 0, 5]) { box(x + o, y + 1, z - 3, x + o, y + 5, z - 3, T); box(x + o, y + 1, z + 3, x + o, y + 5, z + 3, T); box(x + o, y + 6, z - 3, x + o, y + 6, z + 3, A); } box(x - 5, y + 7, z, x + 5, y + 7, z, B); set(x, y + 8, z, 'y'); },
      ship: (x, z, y) => { for (let i = -7; i <= 7; i++) { const w = Math.max(0, 3 - Math.floor(Math.max(0, Math.abs(i) - 3) / 1.5)); box(x + i, y + 1, z - w, x + i, y + 1, z + w, 'p'); set(x + i, y + 2, z - w, 'w'); set(x + i, y + 2, z + w, 'w'); if (Math.abs(i) > 5) box(x + i, y + 2, z - w, x + i, y + 3, z + w, '7'); } for (const o of [-2, 3]) { box(x + o, y + 2, z, x + o, y + 10, z, 'w'); box(x + o, y + 6, z - 3, x + o, y + 8, z + 3, o < 0 ? '4' : '5'); set(x + o, y + 11, z, 'y'); } set(x - 7, y + 2, z, '.'); set(x + 6, y + 2, z, 'x'); },
      windmill: (x, z, y) => { for (let k = 0; k < 8; k++) walls(x - 2 + (k > 5 ? 1 : 0), y + 1 + k, z - 2 + (k > 5 ? 1 : 0), x + 2 - (k > 5 ? 1 : 0), y + 1 + k, z + 2 - (k > 5 ? 1 : 0), k % 4 === 3 ? B : A); box(x, y + 1, z + 2, x, y + 2, z + 2, '.'); for (let k = 1; k < 6; k++) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) set(x + a * k, y + 6 + b * k, z + 3, k > 1 ? '4' : B); set(x, y + 6, z + 3, B); },
      skull: (x, z, y) => { box(x - 4, y + 1, z - 3, x + 4, y + 7, z + 3, '3'); box(x - 3, y + 1, z - 2, x + 3, y + 6, z + 2, '.'); for (const o of [-2, 2]) { box(x + o - 1, y + 4, z + 3, x + o, y + 5, z + 3, 'o'); } box(x, y + 2, z + 3, x, y + 3, z + 3, '.'); box(x - 2, y + 1, z + 3, x + 2, y + 1, z + 3, '.'); for (const o of [-1, 1]) set(x + o, y + 1, z + 3, '3'); box(x - 4, y + 7, z - 3, x + 4, y + 7, z + 3, '.'); box(x - 3, y + 7, z - 2, x + 3, y + 7, z + 2, '3'); set(x, y + 1, z, 'x'); },
      spiral: (x, z, y) => { box(x, y + 1, z, x, y + 10, z, B); for (let k = 0; k < 20; k++) { const a = k * .55, px = Math.round(x + 3 * Math.cos(a)), pz = Math.round(z + 3 * Math.sin(a)); box(px - 1 + (Math.cos(a) > 0 ? 1 : 0), y + 1 + (k >> 1), pz, px + (Math.cos(a) > 0 ? 1 : 0), y + 1 + (k >> 1), pz, A); } box(x - 2, y + 11, z - 2, x + 2, y + 11, z + 2, T); set(x, y + 12, z, 'y'); },
      market: (x, z, y) => { [[-4, -3, '4'], [2, -3, '5'], [-4, 3, '5'], [2, 3, '4']].forEach(([a, b, c]) => { for (const dx of [0, 3]) box(x + a + dx, y + 1, z + b, x + a + dx, y + 3, z + b, 'w'); box(x + a, y + 4, z + b - 1, x + a + 3, y + 4, z + b + 1, c); box(x + a + 1, y + 1, z + b, x + a + 2, y + 1, z + b, r() < .5 ? '8' : 'z'); }); box(x - 1, y + 1, z, x, y + 1, z, 'x'); },
      pond: (x, z, y) => { for (let dx = -6; dx <= 6; dx++) for (let dz = -4; dz <= 4; dz++) { const d = Math.hypot(dx / 1.5, dz); if (d < 3.6) { set(x + dx, y, z + dz, 'u'); set(x + dx, y - 1, z + dz, 'a'); } else if (d < 4.5) set(x + dx, y, z + dz, 'm'); } box(x - 6, y + 1, z, x + 6, y + 1, z, 'p'); },
      maze: (x, z, y) => { for (let a = -6; a <= 6; a += 2) for (let b = -6; b <= 6; b += 2) { box(x + a, y + 1, z + b, x + a, y + 2, z + b, A); const d = ri(0, 1); if (r() < .75) box(x + a + d, y + 1, z + b + 1 - d, x + a + d, y + 2, z + b + 1 - d, A); } set(x + 1, y + 1, z + 1, 'x'); set(x - 3, y + 1, z + 3, 'y'); },
      ziggurat: (x, z, y) => { for (let k = 0; k < 5; k++) box(x - 6 + k, y + 1 + k, z - 6 + k, x + 6 - k, y + 1 + k, z + 6 - k, k % 2 ? B : A); box(x - 1, y + 1, z - 6, x + 1, y + 2, z + 6, '.'); set(x, y + 6, z, 'x'); for (const a of [-2, 2]) box(x + a, y + 6, z + a, x + a, y + 7, z + a, 'y'); },
      platform: (x, z, y) => { for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) box(x + a, y + 1, z + b, x + a, y + 5, z + b, 'w'); box(x - 4, y + 6, z - 4, x + 4, y + 6, z + 4, 'p'); box(x - 1, y + 6, z - 1, x + 1, y + 6, z + 1, 'h'); for (let k = 0; k < 6; k++) box(x + 10 - k, y + 1 + k, z, x + 10 - k, y + 1 + k, z + 1, A); set(x, y + 1, z, 'o'); },
      obelisks: (x, z, y) => { for (let i = 0; i < 7; i++) { const a = i * .9, px = Math.round(x + 5 * Math.cos(a)), pz = Math.round(z + 5 * Math.sin(a)), h = ri(3, 6); box(px, y + 1, pz, px, y + h, pz, 'o'); set(px, y + h + 1, pz, i % 2 ? 'y' : 'j'); } box(x - 2, y, z - 2, x + 2, y, z + 2, 'o'); },
      bridge: (x, z, y) => { for (let i = -8; i <= 8; i++) { const h = Math.round(5 - (i * i) / 16); box(x + i, y + 1 + Math.max(0, h), z - 1, x + i, y + 1 + Math.max(0, h), z + 1, A); set(x + i, y + 2 + Math.max(0, h), z - 1, i % 4 === 0 ? 'w' : '.'); set(x + i, y + 2 + Math.max(0, h), z + 1, i % 4 === 0 ? 'w' : '.'); } box(x, y + 1, z - 1, x, y + 5, z - 1, B); box(x, y + 1, z + 1, x, y + 5, z + 1, B); },
    };
    const names = Object.keys(lib).sort(() => r() - .5).slice(0, 7), a0 = r() * 6.28;
    names.forEach((name, i) => {
      const a = a0 + i * 6.283 / 7 + (r() - .5) * .3, d = 25 + r() * 11, x = Math.round(C + d * Math.cos(a)), z = Math.round(C + d * Math.sin(a));
      if (x < 11 || x > W - 12 || z < 11 || z > D - 12) return;
      let y = 3; if (kind === 2 || kind === 8) y = Math.max(3, Math.min(5, top(x, z)));
      for (let dx = -8; dx <= 8; dx++) for (let dz = -7; dz <= 7; dz++) { // clear and level the plot
        if (Math.hypot(dx / 1.2, dz) > 7.2) continue;
        const surf = get(x + dx, top(x + dx, z + dz), z + dz); box(x + dx, y + 1, z + dz, x + dx, H - 1, z + dz, '.');
        for (let k = y; k > 0 && '.tfvu'.includes(get(x + dx, k, z + dz)); k--) set(x + dx, k, z + dz, k === y ? ('gnacs6'.includes(surf) ? surf : A) : 's');
      }
      lib[name](x, z, y);
    });
  }
  // details shared by the arenas
  const stations = [[41, 36], [55, 60]];
  if (kind !== 3) for (const [x, z] of stations) { const y = top(x, z); if (y < 9) { set(x, y + 1, z, 'z'); set(x + 1, y + 1, z, '1'); set(x - 1, y + 1, z, '8'); } }
  for (let i = 0; i < 260; i++) { const x = ri(1, W - 2), z = ri(1, D - 2); for (let y = 2; y < H - 1; y++) if (get(x, y, z) === 's' && (get(x + 1, y, z) === '.' || get(x - 1, y, z) === '.' || get(x, y + 1, z) === '.' || get(x, y, z + 1) === '.')) { set(x, y, z, r() < .6 ? 'j' : 'k'); break; } }
  if (kind !== 9 && kind !== 3) for (let i = 0; i < 14; i++) { const x = ri(8, W - 9), z = ri(8, D - 9), y = top(x, z); if (far(x, z, 16) && 'gcasnmoe6'.includes(get(x, y, z))) set(x, y + 1, z, 'x'); }
  if (kind === 0) for (let i = 0; i < 18; i++) { const x = ri(10, 85), z = ri(10, 85), y = top(x, z); if (far(x, z, 14) && get(x, y, z) === 'g') { oak(x, z, y + 1, 4); box(x - 2, y + 3, z - 2, x + 2, y + 6, z + 2, '.'); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy < 3; dy++) if (Math.abs(dx) + Math.abs(dz) + dy < 4) set(x + dx, y + 4 + dy, z + dz, '2'); box(x, y + 1, z, x, y + 4, z, 'w'); } }
  if (kind === 1) for (let x = 40; x <= 56; x += 8) for (const z of [30, 66]) { box(x, 4, z, x, 7, z, '3'); set(x, 8, z, 'y'); }
  if (kind === 5) { for (const x of [44, 52]) for (const z of [19, 77]) box(x, 6, z, x, 8, z, '4'); box(25, 4, 25, 25, 6, 29, '8'); }
  if (kind === 7) each((x, z) => { for (let y = 5; y < 13; y++) if (get(x, y, z) === 'i') set(x, y, z, 'h'); });
  if (kind === 4) each((x, z) => { if (get(x, 4, z) === 's' && r() < .5) set(x, 4, z, '6'); });
  return m;
}

// ---------- the big world around the arena ----------
function makeSurface(kind, seed) {
  if (seed === undefined) seed = Math.random() * 2147483000;
  let s = (seed | 0) % 2147483646 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const m = new Array(WW * WD * WH).fill('.');
  const inside = (x, y, z) => x >= 0 && x < WW && y >= 0 && y < WH && z >= 0 && z < WD;
  const set = (x, y, z, c) => { if (inside(x, y, z)) m[(x + z * WW) * WH + y] = c; };
  const get = (x, y, z) => inside(x, y, z) ? m[(x + z * WW) * WH + y] : '.';
  const box = (x1, y1, z1, x2, y2, z2, c) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) set(x, y, z, c); };
  const top = (x, z) => { for (let y = WH - 1; y >= 0; y--) if (get(x, y, z) !== '.') return y; return -1; };
  const disc = (cx, y, cz, R, c, p) => { for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (x * x + z * z <= R * R + 1 && (p === undefined || r() < p) && get(cx + x, y, cz + z) === '.') set(cx + x, y, cz + z, c); };
  const noise = (() => { const g = []; for (let i = 0; i < 1024; i++) g.push(r()); const at = (x, z) => g[(x & 31) + (z & 31) * 32];
    return (x, z, k) => { const fx = x / k, fz = z / k, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, sm = (t) => t * t * (3 - 2 * t);
      const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1); return a + (b - a) * sm(tx) + (c - a) * sm(tz) + (a - b - c + d) * sm(tx) * sm(tz); }; })();
  const tree = (x, z, type) => {
    const y = top(x, z) + 1; if (y < 1 || y > WH - 10 || !'gnad$^'.includes(get(x, y - 1, z))) return;
    if (type === 'oak' || type === 'cherry') { const h = ri(4, 6), log = type === 'oak' ? 'w' : '=', lf = type === 'oak' ? 'l' : '2';
      disc(x, y + h - 2, z, 2, lf, .95); disc(x, y + h - 1, z, type === 'cherry' ? 3 : 2, lf, .9); disc(x, y + h, z, type === 'cherry' ? 2 : 1, lf); set(x, y + h + 1, z, lf); box(x, y, z, x, y + h - 1, z, log); }
    else if (type === 'spruce') { const h = ri(6, 8); for (let k = 2; k <= h; k++) disc(x, y + k, z, k % 2 ? 1 : Math.max(1, 3 - (k >> 2)), '-'); set(x, y + h + 1, z, '-'); box(x, y, z, x, y + h - 1, z, '+'); }
    else if (type === 'jungle') { const h = ri(8, 11); disc(x, y + h - 1, z, 3, '~', .9); disc(x, y + h, z, 2, '~'); disc(x, y + h + 1, z, 1, '~'); box(x, y, z, x, y + h - 1, z, 'w'); }
    else if (type === 'cactus') box(x, y, z, x, y + ri(1, 3), z, 'm');
    else if (type === 'dead') set(x, y, z, '?');
  };
  const rock = (x, z, c, hmin, hmax, R) => { const y = top(x, z); if (y < 0) return; const h = ri(hmin, hmax); for (let k = 0; k <= h; k++) disc(x, y + k, z, Math.max(0, Math.round(R * (1 - k / (h + 1)))), c); set(x, y + 1, z, c); };
  const scatter = (n, fn) => { for (let i = 0; i < n; i++) { const x = ri(3, WW - 4), z = ri(3, WD - 4); if (x > OFF - 3 && x < OFF + W + 2 && z > OFF - 3 && z < OFF + D + 2) continue; fn(x, z); } };

  if (kind < 10) {
    const a = makeArena(kind, seed);
    const aget = (x, y, z) => a[(x + z * W) * H + y];
    if (kind !== 3) {
      //                 surface, under, amplitude
      const TH = [['g', 'd', 7], ['a', 'a', 4], ['n', 'd', 9], null, ['b', 's', 9], ['g', 'd', 6], ['g', 'd', 6], ['c', 's', 1], ['s', 's', 11], ['6', 's', 3]][kind];
      const edge = (x, z) => { const ax = Math.max(0, Math.min(W - 1, x - OFF)), az = Math.max(0, Math.min(D - 1, z - OFF)); for (let y = H - 1; y >= 0; y--) { const c = aget(ax, y, az); if ('gansdbc6o'.includes(c)) return y; } return 3; };
      for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) {
        const out = Math.max(OFF - x, x - (OFF + W - 1), OFF - z, z - (OFF + D - 1));
        if (out <= 0) continue;
        const t = Math.min(1, out / 10), far = noise(x, z, 17) * TH[2] + noise(x + 40, z + 9, 6) * 2 + 1.5 + Math.max(0, out - 15) / 3 * (kind === 7 ? 0 : 1);
        const h = Math.max(1, Math.min(WH - 9, Math.round(edge(x, z) * (1 - t) + far * t)));
        for (let y = 0; y <= h; y++) set(x, y, z, y === 0 ? 'b' : y === h ? TH[0] : y > h - 3 ? TH[1] : 's');
        if (kind === 4 && noise(x, z, 9) > .68 && h < 9) set(x, h, z, 'v');
        if (kind === 7 && (x % 20 < 5 || z % 20 < 5)) set(x, h, z, 'b');
      }
      if (kind === 0) scatter(600, (x, z) => tree(x, z, 'oak'));
      if (kind === 1) { scatter(260, (x, z) => tree(x, z, r() < .5 ? 'cactus' : 'dead')); scatter(30, (x, z) => rock(x, z, 'e', 2, 6, 4)); }
      if (kind === 2) scatter(520, (x, z) => tree(x, z, 'spruce'));
      if (kind === 4) { scatter(90, (x, z) => rock(x, z, r() < .6 ? 's' : 'o', 3, 9, 3)); scatter(150, (x, z) => tree(x, z, 'dead')); }
      if (kind === 5) scatter(520, (x, z) => tree(x, z, r() < .7 ? 'oak' : 'spruce'));
      if (kind === 6) { scatter(420, (x, z) => tree(x, z, 'jungle')); scatter(400, (x, z) => tree(x, z, 'oak')); }
      if (kind === 7) { for (const gx of [2, 22, 42, 62, 82, 102, 122]) for (const gz of [6, 126]) for (const [x, z] of [[gx + 6, gz], [gz, gx + 6]]) { const floors = ri(1, 4), h = floors * 3, w = 10, c = ['r', 's', 'c', 'e', '9'][ri(0, 4)], y = 4; box(x, y, z, x + w, y + h, z + w, c); box(x + 1, y, z + 1, x + w - 1, y + h - 1, z + w - 1, '.'); for (let f = 0; f < floors; f++) { for (let k = 2; k < w - 1; k += 3) for (const [a2, b2] of [[x + k, z], [x + k, z + w], [x, z + k], [x + w, z + k]]) set(a2, y + 1 + f * 3, b2, 'h'); box(x, y + 2 + f * 3, z, x + w, y + 2 + f * 3, z + w, 'p'); } box(x + 4, y, z, x + 5, y + 1, z, '.'); set(x + 5, y + h + 1, z + 5, 'y'); } }
      if (kind === 8) { scatter(140, (x, z) => rock(x, z, ['o', 'i', 's', '6'][ri(0, 3)], 3, 10, 2)); scatter(60, (x, z) => { const y = top(x, z); set(x, y + 1, z, 'y'); }); }
      if (kind === 9) { scatter(70, (x, z) => rock(x, z, '7', 3, 8, 1)); scatter(80, (x, z) => { const y = top(x, z); set(x, y + 1, z, 'x'); }); }
      if ([0, 5, 6].includes(kind)) scatter(1400, (x, z) => { const y = top(x, z); if (get(x, y, z) === 'g') set(x, y + 1, z, r() < .84 ? 't' : r() < .5 ? 'f' : r() < .5 ? '!' : ','); });
    }
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) { const c = aget(x, y, z); if (c !== '.') set(x + OFF, y, z + OFF, c); }
    if (kind === 3) { // more islands further out
      const isle = (cx, cz, cy, R, surf) => { for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const d = Math.hypot(x, z) + r(); if (d > R) continue; const depth = 1 + Math.round((R - d) / 2); for (let k = 0; k < depth && cy - k >= 0; k++) set(cx + x, cy - k, cz + z, k === 0 ? surf : k < 2 ? 'd' : 's'); } };
      for (let i = 0; i < 14; i++) { const an = i * 6.283 / 14 + r() * .2, d = 56 + ri(0, 10), x = Math.round(72 + d * Math.cos(an)), z = Math.round(72 + d * Math.sin(an)), y = ri(4, 11), R = ri(5, 9), th = ['g', 'n', 'a', 'g'][ri(0, 3)];
        isle(x, z, y, R, th); if (th === 'g') tree(x, z, r() < .5 ? 'oak' : 'cherry'); else if (th === 'n') tree(x, z, 'spruce'); else tree(x, z, 'cactus');
        for (let k = 6; k < d - 34; k++) { const px = Math.round(x - k * Math.cos(an)), pz = Math.round(z - k * Math.sin(an)), py = Math.round(y + (6 - y) * k / (d - 34)); if (get(px, py, pz) === '.') { set(px, py, pz, 'p'); set(px + 1, py, pz, 'p'); set(px, py, pz + 1, 'p'); } } }
    }
    return m;
  }
  if (kind === 10) { // cherry grove with a lake and a shrine
    for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) { const d = Math.hypot(x - 72, z - 72), h = Math.round(3 + noise(x, z, 19) * 7 * Math.min(1, Math.max(0, d - 22) / 24)); for (let y = 0; y <= h; y++) set(x, y, z, y === 0 ? 'b' : y === h ? 'g' : y > h - 3 ? 'd' : 's'); if (noise(x + 7, z + 3, 13) > .72 && d > 18 && h < 6) { set(x, h, z, 'u'); set(x, h - 1, z, 'a'); } }
    box(63, 3, 63, 81, 3, 81, '9'); box(66, 4, 66, 78, 4, 78, ';');
    for (const x of [66, 78]) for (const z of [66, 78]) box(x, 5, z, x, 9, z, '=');
    for (let k = 0; k < 5; k++) box(64 + k * 2, 10 + k, 64 + k * 2, 80 - k * 2, 10 + k, 80 - k * 2, k % 2 ? '4' : ';'); set(72, 9, 72, 'y'); box(70, 5, 70, 74, 5, 74, '.');
    for (let k = 14; k < 130; k++) if (k < 63 || k > 81) for (const [x, z] of [[k, 72], [72, k], [k, 73], [73, k]]) { const y = top(x, z); if (get(x, y, z) === 'g') set(x, y, z, 'c'); else if (get(x, y, z) === 'u') set(x, y, z, ';'); }
    for (let i = 0; i < 620; i++) { const x = ri(3, WW - 4), z = ri(3, WD - 4); if (Math.hypot(x - 72, z - 72) > 14 && Math.abs(x - 72) > 3 && Math.abs(z - 72) > 3) tree(x, z, r() < .8 ? 'cherry' : 'oak'); }
    for (let i = 0; i < 2600; i++) { const x = ri(1, WW - 2), z = ri(1, WD - 2), y = top(x, z); if (get(x, y, z) === 'g') set(x, y + 1, z, r() < .6 ? ',' : r() < .7 ? 't' : 'f'); }
  } else if (kind === 11) { // red canyon with mesas, arches and a river
    const bands = ['%', '^', '&', '%', '*', '^', '%', '&', '^', '%', '*', '&', '^', '%', '&', '^', '%', '*', '^', '%', '&', '^', '%', '&'];
    for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) { const n = noise(x, z, 16), d = Math.hypot(x - 72, z - 72); let h = 3; if (n > .56 && d > 20) h = Math.round(8 + (n - .56) * 18); else if (n > .5 && d > 20) h = 5; h = Math.min(h, 14);
      for (let y = 0; y <= h; y++) set(x, y, z, y === 0 ? 'b' : y === h && h === 3 ? '$' : y === h ? '$' : y < 3 ? 's' : bands[y]);
      const rv = 72 + Math.round(26 * Math.sin(x / 21)); if (Math.abs(z - rv) < 4) { box(x, 3, z, x, WH - 1, z, '.'); set(x, 2, z, 'u'); set(x, 1, z, '$'); } }
    for (const x of [30, 72, 114]) { const rv = 72 + Math.round(26 * Math.sin(x / 21)); box(x - 1, 3, rv - 5, x + 1, 3, rv + 5, 'p'); for (const o of [-2, 2]) for (let k = -4; k <= 4; k += 4) set(x + o, 4, rv + k, 'w'); }
    for (let i = 0; i < 5; i++) { const a2 = i * 1.256 + r(), x = Math.round(72 + 30 * Math.cos(a2)), z = Math.round(72 + 30 * Math.sin(a2)); box(x - 6, 4, z, x - 4, 11, z + 2, '^'); box(x + 4, 4, z, x + 6, 11, z + 2, '^'); box(x - 6, 12, z, x + 6, 13, z + 2, '&'); set(x, 11, z + 1, 'y'); }
    box(68, 3, 56, 76, 3, 60, '9'); for (const x of [68, 76]) box(x, 4, 56, x, 6, 56, '=');
    for (let i = 0; i < 420; i++) { const x = ri(3, WW - 4), z = ri(3, WD - 4); tree(x, z, r() < .5 ? 'cactus' : 'dead'); }
    for (let i = 0; i < 120; i++) { const x = ri(3, WW - 4), z = ri(3, WD - 4), y = top(x, z); if (y > 4) set(x, y, z, r() < .6 ? 'k' : 'y'); }
  } else { // nether fortress over a lava sea
    for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) { const n = noise(x, z, 14), d = Math.hypot(x - 72, z - 72); let h = 2 + Math.round(Math.max(0, n - .42) * 14); if (d < 26) h = Math.max(h, 3);
      for (let y = 0; y <= h; y++) set(x, y, z, y === 0 ? 'b' : y === h && n > .62 ? ':' : '@'); if (h <= 2) { set(x, 1, z, 'v'); set(x, 2, z, 'v'); }
      const out = Math.max(Math.abs(x - 72), Math.abs(z - 72)); if (out > 62) { const wh = 9 + Math.round(n * 8); box(x, 1, z, x, wh, z, '@'); } }
    box(56, 3, 56, 88, 3, 88, '#'); for (const x of [56, 88]) for (const z of [56, 88]) { box(x - 3, 4, z - 3, x + 3, 12, z + 3, '#'); box(x - 2, 4, z - 2, x + 2, 12, z + 2, '.'); box(x, 4, z - 3, x, 6, z + 3, '.'); box(x - 3, 4, z, x + 3, 6, z, '.'); set(x, 13, z, 'y'); }
    for (const [x1, z1, x2, z2] of [[20, 71, 55, 73], [89, 71, 124, 73], [71, 20, 73, 55], [71, 89, 73, 124]]) { box(x1, 6, z1, x2, 6, z2, '#'); for (let x = x1; x <= x2; x += 7) for (let z = z1; z <= z2; z += 7) box(x, 1, z, x, 5, z, '#'); if (x2 - x1 > 5) { box(x1, 7, z1, x2, 7, z1, '.'); for (let x = x1; x <= x2; x += 3) { set(x, 7, z1, '#'); set(x, 7, z2, '#'); } } else for (let z = z1; z <= z2; z += 3) { set(x1, 7, z, '#'); set(x2, 7, z, '#'); } }
    for (let k = 0; k < 3; k++) { box(53 + k, 4 + k, 71, 53 + k, 4 + k, 73, '#'); box(91 - k, 4 + k, 71, 91 - k, 4 + k, 73, '#'); box(71, 4 + k, 53 + k, 73, 4 + k, 53 + k, '#'); box(71, 4 + k, 91 - k, 73, 4 + k, 91 - k, '#'); }
    for (const [x, z] of [[62, 62], [82, 62], [62, 82], [82, 82]]) { box(x, 4, z, x, 7, z, '6'); set(x, 8, z, 'y'); box(x - 3, 3, z - 3, x - 2, 3, z - 2, 'o'); }
    for (let i = 0; i < 120; i++) { const x = ri(8, WW - 9), z = ri(8, WD - 9), y = top(x, z); if (Math.hypot(x - 72, z - 72) > 24 && y > 2 && y < 10) { const h = ri(2, 8); box(x, y + 1, z, x, y + h, z, r() < .5 ? '6' : '@'); if (r() < .4) set(x, y + h + 1, z, 'y'); } }
    for (let i = 0; i < 90; i++) { const x = ri(10, WW - 11), z = ri(10, WD - 11); set(x, WH - ri(1, 3), z, 'y'); }
  }
  return m;
}
// a 224 world in the middle of the 256 one: meadow, trees and ruins around it, mountains on the border
function widen(s, kind) {
  const h = s.length / (224 * 224), out = new Array(WW * WD * h).fill('.'), cave = kind === 3;
  for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) {
    const ix = x - 16, iz = z - 16, inside = ix >= 0 && iz >= 0 && ix < 224 && iz < 224, b = (x + z * WW) * h;
    const a = (Math.max(0, Math.min(223, ix)) + Math.max(0, Math.min(223, iz)) * 224) * h;
    if (inside || cave) for (let y = 0; y < h; y++) out[b + y] = s[a + y];
    else { out[b] = 'b'; out[b + 1] = out[b + 2] = 's'; out[b + 3] = 'g'; }
  }
  if (cave) return out;
  let seed = 7 + kind; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (x, y, z) => (x + z * WW) * h + y, set = (x, y, z, c) => { if (x >= 0 && z >= 0 && x < WW && z < WD && y < h) out[at(x, y, z)] = c; };
  const open = (x, z, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (x + a < 0 || z + b < 0 || x + a >= WW || z + b >= WD) return false; if (!'gn'.includes(out[at(x + a, 3, z + b)])) return false; for (let y = 4; y < 12; y++) if (out[at(x + a, y, z + b)] !== '.') return false; } return true; };
  for (let i = 0; i < 9000; i++) { // trees, boulders and broken columns
    const x = 14 + (R() * (WW - 28) | 0), z = 14 + (R() * (WD - 28) | 0), q = R();
    if (!open(x, z, 3) || (Math.abs(x - 128) < 12 && z > 180)) continue;
    if (q < .5) { const t = 4 + (R() * 3 | 0); for (let dy = t - 2; dy <= t + 1; dy++) { const r = dy < t ? 2 : 1; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) < r * 2) set(x + a, 4 + dy, z + b, 'l'); } for (let y = 0; y < t; y++) set(x, 4 + y, z, 'w'); }
    else if (q < .62) { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = 0; y < 3; y++) if (a * a + b * b + y * y * 2 < 4 + R() * 3) set(x + a, 4 + y, z + b, R() < .5 ? 'm' : 'c'); }
    else if (q < .67) { const t = 3 + (R() * 7 | 0); for (let y = 0; y < t; y++) set(x, 4 + y, z, y % 4 ? 'Б' : 'Г'); set(x, 4 + t, z, 'Ж'); set(x + 1, 4, z, 'Д'); set(x, 4, z + 1, 'Г'); }
  }
  for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) {
    const e = Math.min(x, z, WW - 1 - x, WD - 1 - z);
    if (e < 14) { const top = 3 + Math.round((14 - e) * 2.2 + 5 * Math.sin(x / 9) * Math.cos(z / 11) + R() * 2); for (let y = 3; y <= top && y < h; y++) set(x, y, z, y === top ? (y > 26 ? 'n' : 'g') : y > top - 3 && y < 24 ? 'd' : 's'); }
    else if (out[at(x, 3, z)] === 'g' && out[at(x, 4, z)] === '.') { const q = R(); if (q < (kind === 4 ? .5 : .28)) set(x, 4, z, q < .03 ? 'f' : 't'); }
  }
  return out;
}
// small picture of a world for the vote screen: 72 x 72 columns of (top, bottom, block)
// lift the world by DEEP layers and carve caves (3 blocks high, round rooms) under it
function makeMap(kind, seed) {
  // a converted Minecraft build (see convert.js) replaces the built-in map with the same number
  const file = require('path').join(__dirname, 'imported', kind + '.kmap');
  if (require('fs').existsSync(file)) { const m = require('zlib').gunzipSync(require('fs').readFileSync(file)).toString('utf8').split(''); if (m.length === WW * WD * TALL) { m.caves = []; return m; } console.log('ignored bad map file', file); }
  // 0 and 1 are the two kept classic worlds, the rest are built in newmaps.js
  let s = kind < 2 ? makeSurface([1, 8][kind], seed) : [NEW.grandPlaza, NEW.deepDark, NEW.warriorTemple][kind - 2]();
  let spawnAt = s.spawnAt; if (kind >= 2) { s = widen(s, kind); if (spawnAt) spawnAt = spawnAt.map(v => v + 16); }
  const m = new Array(WW * WD * TALL).fill('.'), solidCol = [];
  const SH = s.length / (WW * WD); // the classic worlds are 40 high, the large ones 88
  for (let c = 0; c < WW * WD; c++) {
    solidCol[c] = s[c * SH] !== '.';
    for (let y = 0; y < DEEP; y++) if (solidCol[c]) m[c * TALL + y] = 's';
    for (let y = 0; y < SH; y++) m[c * TALL + DEEP + y] = s[c * SH + y];
    if (s[c * SH] === 'b') { m[c * TALL] = 'b'; m[c * TALL + DEEP] = 's'; } // bedrock goes under the caves, not above them
  }
  const R = Math.random, idx = (x, y, z) => (x + z * WW) * TALL + y, ok = (x, z) => x > 1 && z > 1 && x < WW - 2 && z < WD - 2 && solidCol[x + z * WW];
  const air = [], caves = [];
  const dig = (x, y, z) => { if (ok(x, z)) m[idx(x, y, z)] = '.'; };
  const disc = (cx, cz, r) => { const ph = R() * 6; for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) { const a = Math.atan2(dz, dx); if (Math.hypot(dx, dz) <= r + .8 * Math.sin(a * 3 + ph)) for (let y = 2; y <= 4; y++) { dig(cx + dx, y, cz + dz); if (y === 2 && ok(cx + dx, cz + dz)) air.push([cx + dx, y, cz + dz]); } } };
  for (let t = 0; t < 400 && caves.length < 14; t++) {
    const x = 16 + (R() * (WW - 32) | 0), z = 16 + (R() * (WD - 32) | 0);
    if (ok(x, z) && caves.every(c => Math.hypot(c[0] - x, c[1] - z) > 17)) { caves.push([x, z]); disc(x, z, 4 + R() * 4); }
  }
  for (let i = 1; i < caves.length; i++) { // 3-wide tunnels to the nearest earlier room
    const [x, z] = caves[i], [a, b] = caves.slice(0, i).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0];
    const n = Math.ceil(Math.hypot(a - x, b - z));
    for (let k = 0; k <= n; k++) disc(Math.round(x + (a - x) * k / n), Math.round(z + (b - z) * k / n), 1.5);
  }
  for (const [cx, cz] of caves.filter(c => kind < 2 || Math.hypot(c[0] - WW / 2, c[1] - WD / 2) > 42).slice(0, 5)) // stair entrances up to the surface
    for (let k = 0; k < 24; k++) {
      const x = cx + k, y = 2 + k; if (x >= WW - 2 || y >= TALL - 3) break;
      const open = k >= 10 && [0, 1, 2].every(h => m[idx(x, y + h, cz)] === '.'); // reached open air
      for (let w = -1; w <= 1; w++) if (ok(x, cz + w)) { if (k && m[idx(x, y - 1, cz + w)] === '.') m[idx(x, y - 1, cz + w)] = 'c'; for (let h = 0; h < 3; h++) dig(x, y + h, cz + w); }
      if (open) break;
    }
  for (const [x, , z] of air) { // ores, glowstone, gravel
    for (const [dx, y, dz] of [[1, 3, 0], [-1, 2, 0], [0, 3, 1], [0, 4, -1], [0, 1, 0], [0, 5, 0]]) {
      const i = idx(x + dx, y, z + dz); if (m[i] !== 's') continue;
      const q = R(); if (y === 5) { if (q < .035) m[i] = 'y'; } else if (y === 1) { if (q < .15) m[i] = 'd'; } else if (q < .14) m[i] = q < .08 ? 'j' : 'k'; else if (q < .25) m[i] = 'c';
    }
  }
  m.caves = air; m.spawnAt = spawnAt;
  if (kind === 3) m.roof = DEEP + 46; // spawn and loot stay under the cavern ceiling
  return m;
}
function preview(map) {
  let out = '';
  for (let z = 0; z < 128; z++) for (let x = 0; x < 128; x++) {
    const base = (x * 2 + z * 2 * WW) * TALL;
    let t = -1; for (let y = map.roof || TALL - 1; y >= 0; y--) { const c = map[base + y]; if (c !== '.' && !'tfq!?,'.includes(c)) { t = y; break; } }
    if (t < 0) { out += '00.'; continue; }
    let b = 0; while (map[base + b] === '.') b++;
    out += String.fromCharCode(48 + t, 48 + b) + map[base + t];
  }
  return out;
}
module.exports = { W: WW, H: TALL, D: WD, MAP_NAMES, makeMap, preview };
