// three large hand-built worlds (176 x 88 x 176, ground level y = 3)
const N = 224, HH = 120, C = 112;
const hash = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 37.719 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
const mix = a => (x, y, z) => a[Math.floor(hash(x, y, z) * a.length)];
const wallMix = mix('ББББББГДИ'), greyMix = mix('ИИИИЗЗБα'), darkMix = mix('ηηηηηιιФθ');
function canvas() {
  const m = new Array(N * N * HH).fill('.');
  const o = [0, 0];
  const set = (x, y, z, c) => { x = Math.round(x) + o[0]; y = Math.round(y); z = Math.round(z) + o[1]; if (x >= 0 && z >= 0 && x < N && z < N && y >= 0 && y < HH) m[(x + z * N) * HH + y] = typeof c === 'function' ? c(x, y, z) : c; };
  const box = (x1, y1, z1, x2, y2, z2, c) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) set(x, y, z, c); };
  const floor = fn => { for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) { set(x, 0, z, 'b'); set(x, 1, z, 's'); set(x, 2, z, 's'); set(x, 3, z, fn(x, z)); } };
  const ball = (cx, cy, cz, r, c) => { const k = Math.ceil(r); for (let x = -k; x <= k; x++) for (let y = -k; y <= k; y++) for (let z = -k; z <= k; z++) if (x * x + y * y + z * z <= r * r + .6) set(cx + x, cy + y, cz + z, c); };
  const taper = (a, b, r1, r2, c) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) * 2 || 1; for (let i = 0; i <= n; i++) ball(...a.map((v, k) => Math.round(v + (b[k] - v) * i / n)), r1 + (r2 - r1) * i / n, c); };
  const roof = (x, y, z, r, h, c) => { for (let k = 0; k < h; k++) { const w = Math.round(r * Math.pow(1 - k / h, 1.15)); box(x - w, y + k, z - w, x + w, y + k, z + w, c); } set(x, y + h, z, c); };
  const dome = (x, y, z, r, c, rib) => { for (let a = -r; a <= r; a++) for (let b = 0; b <= r; b++) for (let d = -r; d <= r; d++) { const q = a * a + b * b + d * d; if (q <= r * r + 1 && q > (r - 2) * (r - 2)) set(x + a, y + b, z + d, a === 0 || d === 0 || Math.abs(a) === Math.abs(d) ? rib : c); } };
  return { o, m, set, box, floor, ball, taper, roof, dome };
}

function warriorTemple() {
  const { m, set, box, floor, o } = canvas();
  floor((x, z) => z > 150 && Math.abs(x - C) < 9 ? (Math.abs(x - C) > 6 || z % 5 === 0 ? 'И' : 'α') : 'g');
  for (let k = 0; k < 8; k++) for (const [a, b] of [[0, 30 - k * 3], [193 + k * 3, 223]]) { box(a, 4 + k, 192, b, 4 + k, 223, 'd'); box(a, 5 + k, 192, b, 5 + k, 223, 'g'); }
  const TOP = 86;
  // ---- colonnade: fluted piers with plinth, two-tier capital and medallion
  const pier = (x, z, dx, dz) => {
    const at = (s, o, y, c) => set(x + dz * s + dx * o, y, z + dx * s + dz * o, c);
    for (let y = 4; y <= TOP; y++) for (let s = -3; s <= 3; s++) { const a = Math.abs(s); at(s, 1, y, a === 3 ? 'П' : a % 2 ? 'Ы' : 'Б'); if (a === 0 || a === 2) at(s, 2, y, 'И'); }
    for (let y = 13; y < TOP - 10; y++) at(4, 1, y, 'Л');
    for (let s = -4; s <= 4; s++) for (let o = 1; o <= 5; o++) {
      for (let y = 4; y <= 7; y++) at(s, o, y, y === 7 ? 'α' : 'З'); if (o <= 4) { at(s, o, 9, 'Ж'); at(s, o, 12, 'α'); }
      if (o <= 3) { at(s, o, TOP - 10, 'α'); at(s, o, TOP - 2, 'З'); at(s, o, TOP, 'α'); } if (o <= 4) at(s, o, TOP - 1, 'Ж'); }
    for (let s = -3; s <= 3; s++) for (let y = TOP - 9; y < TOP - 2; y++) { const leaf = (Math.abs(s) + y) % 3; at(s, 3, y, leaf ? 'Ы' : 'И'); if (!leaf && y > TOP - 6) at(s, 4, y, 'Б'); }
    for (const c of [-3, 3]) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 5) at(c + a, 4, TOP - 4 + b, a || b ? 'Б' : 'П');
  };
  const entab = (x1, z1, x2, z2) => {
    const L = (y, o, c) => box(x1 - o, y, z1 - o, x2 + o, y, z2 + o, c);
    [[1, 2, 'α'], [2, 2, 'Ы'], [3, 2, 'И'], [4, 3, 'Ж'], [5, 2, 'Ы'], [6, 2, 'Ы'], [7, 3, 'α'], [8, 5, 'З'], [9, 6, 'α'], [10, 6, 'П'], [11, 4, 'Ц'], [12, 4, 'Ц'], [13, 5, 'Ч'], [14, 3, 'Ъ'], [15, 2, 'Ъ']].forEach(([y, o, c]) => L(TOP + y, o, c));
    for (let x = x1 - 5; x <= x2 + 5; x += 3) for (const z of [z1 - 5, z2 + 5]) { set(x, TOP + 7, z, 'Б'); set(x, TOP + 5, z + (z < z1 ? 2 : -2), 'П'); }
    for (let z = z1 - 5; z <= z2 + 5; z += 3) for (const x of [x1 - 5, x2 + 5]) { set(x, TOP + 7, z, 'Б'); set(x + (x < x1 ? 2 : -2), TOP + 5, z, 'П'); }
  };
  box(8, 4, 4, 216, TOP, 10, 'Ы'); box(8, 4, 11, 14, TOP, 164, 'Ы'); box(210, 4, 11, 216, TOP, 164, 'Ы');
  for (let x = 26; x <= 198; x += 11) pier(x, 10, 0, 1);
  for (let z = 22; z <= 143; z += 11) { pier(14, z, 1, 0); pier(210, z, -1, 0); }
  entab(8, 4, 216, 11); entab(8, 12, 15, 146); entab(209, 12, 216, 146);
  for (const [a, b] of [[6, 36], [188, 218]]) {
    box(a, 4, 154, b, TOP, 184, 'Ы');
    for (const s of [5, 15, 25]) { pier(a + s, 184, 0, 1); pier(a + s, 154, 0, -1); pier(a, 154 + s, -1, 0); pier(b, 154 + s, 1, 0); }
    entab(a, 154, b, 184);
    for (const [x, z] of [[a - 3, 151], [b + 3, 151], [a - 3, 187], [b + 3, 187]]) { box(x - 1, TOP + 14, z - 1, x + 1, TOP + 20, z + 1, 'Б'); box(x - 2, TOP + 21, z - 2, x + 2, TOP + 21, z + 2, 'α'); box(x - 1, TOP + 22, z - 1, x + 1, TOP + 23, z + 1, 'Ц'); set(x, TOP + 24, z, 'Ъ'); }
  }
  // ---- smooth solids for the statue
  const before = m.slice(); m.fill('.');
  const col = (c, x, y, z) => typeof c === 'function' ? c(x, y, z) : c;
  // capsule from a to b, radius ra..rb, depth squashed by q
  const cap = (a, b, ra, rb, c, q = 1) => {
    const R = Math.max(ra, rb) + 1, d = b.map((v, i) => v - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
    for (let x = Math.floor(Math.min(a[0], b[0]) - R); x <= Math.max(a[0], b[0]) + R; x++) for (let y = Math.floor(Math.min(a[1], b[1]) - R); y <= Math.max(a[1], b[1]) + R; y++) for (let z = Math.floor(Math.min(a[2], b[2]) - R); z <= Math.max(a[2], b[2]) + R; z++) {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L)), r = ra + (rb - ra) * t;
      if (Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, (z - a[2] - d[2] * t) / q) <= r) set(x, y, z, col(c, x, y, z)); }
  };
  const ell = (cx, cy, cz, rx, ry, rz, c) => { for (let x = -rx; x <= rx; x++) for (let y = -ry; y <= ry; y++) for (let z = -rz; z <= rz; z++) if ((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 <= 1.05) set(cx + x, cy + y, cz + z, col(c, cx + x, cy + y, cz + z)); };
  const S = mix('ЫЫЫЫЫИs'), T = mix('ιιηЯ'), D = 'η', E = 'И';
  // pedestal and rock
  box(46, 4, 66, 134, 5, 124, 'α'); box(48, 6, 68, 132, 10, 122, 'З'); box(47, 11, 67, 133, 11, 123, 'α');
  for (let y = 12; y <= 27; y++) { const k = 1 - (y - 12) / 19; for (let x = -24; x <= 24; x++) for (let z = -18; z <= 18; z++) if (Math.hypot(x / (23 * k + 3), z / (17 * k + 3)) <= 1 + (hash(x >> 2, y >> 1, z >> 2) - .5) * .45) set(72 + x, y, 107 + z, mix('sИИcЗ')); }
  // cloak behind the body
  for (let y = 26; y <= 82; y++) { const w = Math.round(12 + (82 - y) * .08); for (let x = 90 - w; x <= 90 + w; x++) { const z = 82 + Math.round(Math.sin(x / 2.2) * 1.3); if (y > 44 || x > 89) box(x, y, z - 1, x, y, z, T); } }
  // foot: heel to toe with sole and separate toes
  const foot = (x, y, z, turn) => { for (let k = 0; k <= 15; k++) { const w = k < 3 ? 4 : k < 11 ? 5 : 4, h = k < 6 ? 5 : k < 11 ? 4 : 3, cx = Math.round(x + turn * k), zz = z - 4 + k; box(cx - w, y, zz, cx + w, y, zz, D); box(cx - w, y + 1, zz, cx + w, y + h, zz, S); if (k > 11) for (const o of [-2, 1]) box(cx + o, y + 2, zz, cx + o, y + h, zz, D); } };
  // leg: thigh, knee cap, greave with a front ridge
  const leg = (hip, knee, ankle) => {
    cap(hip, knee, 8.5, 6, S); ell(knee[0], knee[1], knee[2] + 2, 6, 6, 6, S); ell(knee[0], knee[1], knee[2] + 7, 3, 4, 2, E);
    const calf = knee.map((v, i) => v + (ankle[i] - v) * .35); cap(knee, calf, 5.5, 6.5, S); cap(calf, ankle, 6.5, 3.8, S);
    cap([knee[0], knee[1] - 5, knee[2] + 5], [ankle[0], ankle[1] + 2, ankle[2] + 4], 1.2, 1, E);
    for (const t of [.18, .9]) { const p = knee.map((v, i) => v + (ankle[i] - v) * t), r = t < .5 ? 7 : 5.2; cap([p[0], p[1], p[2]], [p[0], p[1] + 1, p[2]], r, r, D); }
  };
  foot(70, 26, 108, -.2); leg([83, 57, 95], [69, 51, 112], [70, 32, 108]);     // left leg up on the rock
  foot(105, 12, 88, .25); leg([94, 57, 92], [99, 37, 92], [105, 18, 88]);      // right leg straight
  // hips, hanging armour strips
  ell(89, 58, 93, 14, 7, 10, S);
  for (let x = 75; x <= 103; x += 4) { const z = 103 - Math.round(((x - 89) / 8) ** 2), y = x < 83 ? 55 : x > 95 ? 46 : 41; box(x, y, z - 1, x + 2, 60, z, S); box(x, y, z - 1, x + 2, y, z + 1, D); box(x + 1, y + 2, z + 1, x + 1, 58, z + 1, E); }
  // torso
  cap([89, 62, 93], [87, 77, 93], 11, 15, S, .65); cap([75, 81, 93], [99, 81, 93], 6, 6, S);
  for (const s of [-1, 1]) ell(87 + s * 6, 76, 101, 7, 5, 3, S);
  box(87, 62, 101, 87, 70, 102, D); for (const y of [63, 67, 71]) box(81, y, 101, 93, y, 101, D);
  for (const [y, z] of [[60, 0], [61, 0]]) cap([77, y, 101], [101, y, 101], 1.3, 1.3, D);
  ell(89, 60, 104, 4, 4, 2, E);
  cap([76, 84, 100], [99, 62, 104], 2, 2, D);
  cap([87, 82, 94], [87, 86, 95], 6, 5.5, S);
  // ---- corinthian helmet
  ell(85, 94, 96, 9, 10, 9, S); box(77, 84, 92, 93, 93, 103, S);
  box(78, 84, 104, 83, 94, 105, S); box(87, 84, 104, 92, 94, 105, S);            // cheek guards
  box(84, 84, 103, 86, 91, 104, D);                                             // mouth gap
  box(78, 95, 104, 92, 97, 105, D); box(78, 95, 106, 83, 96, 106, D);            // eye slit
  box(87, 95, 106, 92, 96, 106, D); box(84, 90, 105, 86, 97, 107, E);            // nose guard
  box(77, 98, 103, 93, 99, 106, E); box(76, 84, 90, 94, 85, 101, D);             // brow and neck rim
  cap([85, 103, 103], [85, 106, 94], 1.6, 1.6, T); cap([85, 106, 94], [85, 98, 86], 1.6, 1.6, T);
  // sword arm: pauldron, upper arm, bracer, fist
  ell(74, 82, 95, 9, 7, 8, S); box(66, 79, 95, 80, 79, 103, D);
  cap([72, 81, 96], [61, 77, 101], 6.5, 5, S); ell(61, 77, 101, 5, 5, 5, S);
  cap([61, 77, 101], [62, 93, 106], 5, 3.5, S); cap([61, 84, 103], [61, 86, 104], 5.4, 5.4, D);
  ell(63, 97, 107, 5, 5, 5, S); for (const y of [95, 98, 100]) box(60, y, 112, 66, y, 112, D);
  cap([60, 91, 108], [58, 89, 108], 2.4, 2.4, T); cap([58, 101, 108], [70, 92, 108], 1.7, 1.7, T);
  for (let i = 0; i <= 44; i++) { const t = i / 44, x = 64 + i * .22, y = 100 + i * .42, w = t > .85 ? (1 - t) * 14 + .5 : 2.4; for (let o = -Math.ceil(w); o <= Math.ceil(w); o++) if (Math.abs(o) <= w) box(Math.round(x - o * .6), Math.round(y + o * .8), 108, Math.round(x - o * .6) + 1, Math.round(y + o * .8), 109, o === 0 ? 'П' : Math.abs(o) > 1 ? 'α' : E); }
  // shield arm and the domed round shield
  ell(100, 82, 95, 9, 7, 8, S); cap([101, 80, 95], [108, 68, 100], 6, 4.5, S); cap([108, 68, 100], [110, 73, 107], 4.5, 3.5, S);
  for (let x = -16; x <= 16; x++) for (let y = -20; y <= 20; y++) { const d = Math.hypot(x / 15.5, y / 19.5); if (d > 1) continue;
    const X = 111 + x, Y = 72 + y, Z = 112 - Math.round(d * d * 5 + x * .15);
    box(X, Y, Z - 2, X, Y, Z, S);
    if (d > .88) box(X, Y, Z + 1, X, Y, Z + 2, d > .94 ? D : E); else if (d > .62 && d < .7) set(X, Y, Z + 1, D); else if (d < .22) box(X, Y, Z + 1, X, Y, Z + (d < .12 ? 4 : 2), E); else set(X, Y, Z, (Math.round(Math.atan2(y, x) * 5) & 1) ? 'Ы' : S); }
  // fine detail: shield studs and emblem, crest, lion knee, rivets, fingers, scale seams
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, X = Math.round(111 + 14.6 * Math.cos(a)), Y = Math.round(72 + 18.5 * Math.sin(a)); box(X, Y, 109, X, Y, 110, E); set(X, Y, 111, 'Б'); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (let r = 5; r <= 9; r++) set(111 + r * Math.cos(a), 72 + r * Math.sin(a) * 1.2, 112 - Math.round((r / 16) ** 2 * 5 + r * Math.cos(a) * .15) + 1, D); }
  for (let i = 0; i <= 20; i++) { const z = 104 - i, y = 104 + Math.round(Math.sin(i / 20 * Math.PI) * 5) - (i > 12 ? i - 12 : 0); box(84, y, z, 86, y + 3 + (i % 2) * 2, z, T); }
  for (const [x, y, z] of [[69, 51, 121], [99, 37, 101]]) { ell(x, y, z, 4, 4, 2, E); for (const s of [-2, 2]) set(x + s, y + 1, z + 2, D); box(x - 1, y - 2, z + 2, x + 1, y - 2, z + 2, D); }
  for (let x = 77; x <= 101; x += 4) { set(x, 59, 105, E); set(x, 63, 104, 'Б'); }
  for (const x of [60, 62, 64, 66]) box(x, 94, 113, x, 101, 113, x % 4 ? E : 'Ы');
  for (let i = 0; i < m.length; i++) { const y = i % HH, x = Math.floor(i / HH) % N; if (m[i] === 'Ы' && y > 57 && y < 84 && (y % 4 === 0 || (x + (y >> 2) * 2) % 5 === 0)) m[i] = 'η'; }
  const st = m.slice(); for (let i = 0; i < m.length; i++) m[i] = before[i];
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) { const sx = Math.round(89 + (x - C) / 1.18), sz = Math.round(96 + (z - 122) / 1.18); if (sx < 0 || sz < 0 || sx >= N || sz >= N) continue;
    for (let y = 4; y < HH; y++) { const c = st[(sx + sz * N) * HH + y]; if (c !== '.') m[(x + z * N) * HH + y] = c; } }
  m.spawnAt = [C, 184];
  return m;
}

function grandPlaza() {
  const { m, set, box, floor, ball, taper, roof, dome, o } = canvas(), PZ = 140, R = 80;
  floor((x, z) => {
    const d = Math.hypot(x - C, z - PZ) * 62 / R, a = Math.atan2(z - PZ, x - C);
    if (d > R + 3) return 'n';
    if (d > 50) return hash(x >> 1, 0, z >> 1) < .06 ? 'Г' : (x >> 1) + (z >> 1) & 1 ? 'α' : 'И';
    if (d > 46) return 'β';
    const big = 26 + 16 * Math.pow(Math.abs(Math.cos(a * 6)), .5), mid = 11 + 23 * Math.pow(Math.abs(Math.sin(a * 6)), 1.6);
    if (d < 10) return d < 2 || (d > 4 && d < 5.5) || d > 8 ? 'γ' : 'α';
    if (d < mid) return d > mid - 1.5 ? 'И' : (x + z) % 2 ? 'δ' : 'α';
    if (d < big) return d < 22 ? 'δ' : 'β';
    return 'γ';
  });
  // palace (drawn in its own coordinates, centred on the bigger world)
  o[0] = 24;
  const block = (x1, x2, z1, z2, y2) => {
    box(x1, 4, z1, x2, y2, z2, greyMix);
    for (const y of [5, 18, 19, y2 - 1, y2 + 1]) box(x1 - 1, y, z1 - 1, x2 + 1, y, z2 + 1, 'α');
    for (let x = x1; x <= x2; x += 6) { box(x, 6, z2 + 1, x, y2 - 2, z2 + 1, 'Б'); for (const y of [6, 17, y2 - 2]) box(x - 1, y, z2 + 1, x + 1, y, z2 + 2, 'З'); box(x, y2 + 2, z2, x, y2 + 4, z2, 'И'); set(x, y2 + 5, z2, 'α'); }
    for (let x = x1 + 3; x < x2 - 1; x += 6) for (const [a, b] of [[7, 14], [21, y2 - 5]]) { if (b <= a) continue; box(x - 1, a, z2, x + 1, b, z2, '.'); box(x - 1, a, z2 - 1, x + 1, b, z2 - 1, 'β'); set(x, b + 1, z2, '.'); set(x, b + 1, z2 - 1, 'β'); box(x - 2, a - 1, z2 + 1, x + 2, a - 1, z2 + 1, 'α'); }
  };
  block(8, 168, 14, 32, 36); block(52, 124, 10, 30, 46);
  const spire = (x, z, base, r, top) => { box(x - r, base - 8, z - r, x + r, base, z + r, greyMix); box(x - r - 1, base + 1, z - r - 1, x + r + 1, base + 1, z + r + 1, 'α'); for (let y = base - 6; y < base - 1; y++) for (const o of [-1, 1]) set(x + o, y, z + r, 'β'); dome(x, base + 2, z, r, 'И', 'α'); box(x, base + r + 2, z, x, top, z, 'Л'); set(x, top + 1, z, 'Ш'); };
  spire(40, 22, 46, 6, 58); spire(136, 22, 46, 6, 58); spire(16, 22, 46, 5, 56); spire(160, 22, 46, 5, 56); spire(62, 18, 56, 6, 68); spire(114, 18, 56, 6, 68);
  box(76, 46, 10, 100, 62, 26, greyMix); box(74, 63, 8, 102, 64, 28, 'α'); for (let x = 79; x <= 97; x += 6) box(x, 50, 26, x + 1, 59, 26, 'β'); dome(88, 65, 18, 11, 'И', 'α'); box(86, 76, 16, 90, 80, 20, 'И'); box(88, 81, 18, 88, 86, 18, 'Л');
  // end pavilions with arched pediments and banners
  const arch = (cx, z1, z2, half, y, c) => { for (let a = -half; a <= half; a++) { const h = y + Math.round(Math.sqrt(Math.max(0, half * half - a * a))); box(cx + a, y, z1, cx + a, h, z2, greyMix); box(cx + a, h + 1, z1, cx + a, h + 2, z2 + 1, c); } };
  const banner = (x, z, y1, y2) => { box(x - 2, y1, z, x + 2, y2, z, 'γ'); box(x - 3, y2 + 1, z, x + 3, y2 + 1, z, 'w'); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const d = Math.hypot(a, b); if (d > .9 && d < 2.4) set(x + a, y2 - 5 + b, z + 1, 'Ш'); } set(x, y2 - 5, z + 1, 'Ш'); set(x, y1 - 1, z, 'γ'); };
  for (const cx of [36, 140]) { box(cx - 12, 4, 28, cx + 12, 38, 46, greyMix); for (const y of [5, 16, 17, 39]) box(cx - 13, y, 27, cx + 13, y, 47, 'α'); for (const s of [-11, -7, 7, 11]) { box(cx + s, 6, 47, cx + s, 37, 48, 'Б'); box(cx + s - 1, 36, 47, cx + s + 1, 37, 48, 'Ж'); } arch(cx, 30, 46, 11, 40, 'α'); box(cx - 4, 20, 46, cx + 4, 34, 46, '.'); box(cx - 4, 20, 45, cx + 4, 34, 45, 'β'); banner(cx, 47, 22, 33); box(cx - 3, 4, 44, cx + 3, 12, 46, '.'); }
  // central gate
  for (const s of [-15, 15]) { box(C + s - 3, 4, 33, C + s + 3, 42, 40, greyMix); for (const o of [-3, 0, 3]) box(C + s + o, 6, 41, C + s + o, 40, 41, 'Б'); box(C + s - 4, 43, 32, C + s + 4, 44, 42, 'α'); }
  arch(C, 33, 39, 12, 40, 'α');
  for (let a = -9; a <= 9; a++) { const h = 30 + Math.round(Math.sqrt(81 - a * a)); box(C + a, 4, 33, C + a, h, 40, '.'); box(C + a, 4, 32, C + a, h, 32, a % 3 ? 'β' : 'П'); }
  box(C - 2, 4, 10, C + 2, 16, 32, '.');
  for (let y = 4; y <= 12; y++) { box(C - 13, y, 46, C + 13, y, 52, y === 4 || y === 12 ? 'α' : greyMix); if (y > 5 && y < 11) for (let x = C - 12; x <= C + 12; x += 4) set(x, y, 53, 'Б'); }
  for (const x of [56, 64, 112, 120]) banner(x, 34, 22, 32);
  // the two giant guardians
  for (const x of [61, 115]) {
    const G = mix('ЫЫИs');
    box(x - 7, 4, 48, x + 7, 7, 62, 'З'); box(x - 8, 4, 47, x + 8, 4, 63, 'α');
    for (const s of [-4, 4]) { box(x + s - 2, 8, 53, x + s + 2, 10, 60, 'И'); taper([x + s, 9, 55], [x + s * .8, 18, 55], 2.2, 2.8, G); taper([x + s * .8, 18, 55], [x + s * .7, 26, 54], 3, 3.2, G); }
    box(x - 5, 26, 51, x + 5, 30, 57, 'З'); taper([x, 30, 54], [x, 38, 54], 4.5, 6, G); box(x - 6, 9, 49, x + 6, 39, 50, 'И');
    for (const s of [-7, 7]) { ball(x + s, 39, 54, 3.5, 'З'); taper([x + s, 38, 54], [x + s, 30, 58], 2.2, 2, G); taper([x + s, 30, 58], [x + s * .2, 32, 62], 2, 1.6, G); }
    for (let y = 9; y <= 40; y++) { const w = 7 + Math.floor((40 - y) / 10); for (let a = -w; a <= w; a++) set(x + a, y, 48 + (a & 2 ? 1 : 0), 'β'); }
    for (const s of [-4, 4]) { box(x + s - 3, 18, 57, x + s + 3, 19, 58, 'α'); box(x + s - 2, 9, 61, x + s + 2, 10, 62, 'Б'); }
    for (let a = -5; a <= 5; a += 2) box(x + a, 24, 58, x + a, 29, 58, a % 4 ? 'Б' : 'З');
    for (const s of [-7, 7]) { ball(x + s, 41, 54, 2, 'α'); set(x + s, 44, 54, 'Б'); }
    for (const a of [-3, -1, 1, 3]) box(x + a, 31, 64, x + a, 33, 64, 'α');
    for (let z = 49; z <= 58; z++) box(x, 50, z, x, 52 + (z & 1), z, 'З');
    ball(x, 45, 54, 4, G); box(x - 3, 45, 58, x + 3, 45, 58, 'β'); box(x, 49, 50, x, 51, 57, 'Б'); box(x - 3, 42, 56, x + 3, 43, 58, 'И');
    box(x - 1, 6, 63, x + 1, 28, 63, 'Ш'); set(x, 5, 63, 'Ш'); box(x - 5, 29, 63, x + 5, 30, 63, 'П'); box(x, 31, 63, x, 34, 63, 'П'); set(x, 35, 63, 'Ш');
  }
  o[0] = 0;
  // stretch the palace and guardians upwards so they tower over the plaza
  for (let x = 0; x < N; x++) for (let z = 0; z < 66; z++) { const at = (x + z * N) * HH, old = m.slice(at, at + HH); for (let y = 4; y < HH; y++) m[at + y] = old[4 + Math.floor((y - 4) / 1.4)]; }
  // ring wall with arches
  for (let i = 0; i < 2600; i++) { const a = i * Math.PI / 1300, x = Math.round(C + R * Math.cos(a)), z = Math.round(PZ + R * Math.sin(a));
    if (z < 96 || (Math.abs(x - C) < 7 && z > PZ)) continue; const k = i % 36; box(x, 4, z, x, 14, z, k < 7 ? 'И' : greyMix); if (k > 14 && k < 28) box(x, 6, z, x, 10, z, 'β'); set(x, 5, z, 'α'); box(x, 15, z, x, 15, z, 'α'); if (k % 12 < 6) box(x, 16, z, x, 17, z, 'И'); }
  // timber towers: stone base, corbelled gallery, framed upper floor, two-step roof with dormers
  for (const [dx, dz] of [[-92, -22], [92, -22], [-78, 34], [78, 34], [-52, 66], [52, 66], [-20, 73], [20, 73]]) {
    const x = C + dx, z = PZ + dz, ring = (r, y1, y2, c) => { box(x - r, y1, z - r, x + r, y2, z - r, c); box(x - r, y1, z + r, x + r, y2, z + r, c); box(x - r, y1, z - r, x - r, y2, z + r, c); box(x + r, y1, z - r, x + r, y2, z + r, c); };
    const side = (r, fn) => { for (let t = -r; t <= r; t++) { fn(t, (y, c, e = 0) => { set(x + t, y, z + r + e, c); set(x + t, y, z - r - e, c); set(x + r + e, y, z + t, c); set(x - r - e, y, z + t, c); }); } };
    box(x - 9, 4, z - 9, x + 9, 32, z + 9, greyMix);
    ring(10, 4, 6, 'З'); ring(10, 7, 7, 'α'); ring(10, 18, 18, 'Б');
    side(9, (t, p) => { const a = Math.abs(t); if (a >= 8 || a === 3) for (let y = 8; y <= 31; y++) p(y, y % 4 ? 'И' : 'З', 1);
      if (a === 6 || a === 0) { for (let y = 10; y <= 15; y++) p(y, 'β'); p(16, 'Ж', 1); p(9, 'α', 1); for (let y = 21; y <= 27; y++) p(y, 'β'); p(28, 'Ж', 1); p(20, 'α', 1); }
      if (t % 3 === 0) { p(30, 'Б', 1); p(31, 'Б', 2); p(32, 'α', 2); } });
    box(x - 12, 33, z - 12, x + 12, 34, z + 12, 'w'); ring(12, 35, 36, 'p'); side(12, (t, p) => { if (t % 3 === 0) { p(36, 'w'); p(37, 'w'); } });
    box(x - 9, 35, z - 9, x + 9, 46, z + 9, 'γ');
    side(9, (t, p) => { const a = Math.abs(t); if (a === 9 || a === 3) for (let y = 35; y <= 46; y++) p(y, 'w', 1); p(35, 'w', 1); p(46, 'w', 1);
      if (a === 6 || a === 0) { for (let y = 38; y <= 43; y++) p(y, '4'); p(37, 'p', 1); p(44, 'p', 1); }
      if (a === 5 || a === 7 || a === 1) for (let y = 38; y <= 43; y++) p(y, 'γ', y > 40 ? 0 : 0);
      if (a > 3 && a < 9) p(35 + Math.abs(a - 6) * 3, 'w', 0); });
    box(x - 13, 47, z - 13, x + 13, 47, z + 13, 'w'); box(x - 12, 48, z - 12, x + 12, 48, z + 12, 'Ф');
    roof(x, 49, z, 12, 34, mix('ФФФβ'));
    for (let k = 0; k < 34; k++) { const w = Math.round(12 * Math.pow(1 - k / 34, 1.15)); for (const [a, b] of [[-w, -w], [w, -w], [-w, w], [w, w]]) set(x + a, 49 + k, z + b, 'П'); }
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const cx = x + a * 10, cz = z + b * 10; box(cx - 2, 51, cz - 2, cx + 2, 55, cz + 2, 'γ'); box(cx + a * 2, 52, cz + b * 2, cx + a * 2, 54, cz + b * 2, '4'); roof(cx, 56, cz, 3, 6, 'Ф'); }
    box(x, 83, z, x, 89, z, 'Л'); set(x, 90, z, 'Ш'); }
  for (let z = 220; z < 224; z++) { box(C - 5, 3, z, C + 5, 3, z, z % 3 ? 'c' : 'Б'); }
  // kill board tower
  o[0] = 38; o[1] = 8;
  box(142, 4, 66, 162, 9, 78, 'Ж'); box(144, 10, 70, 160, 84, 74, 'α'); for (const x of [144, 160]) box(x, 10, 75, x, 84, 75, 'Ш');
  ['5', 'i', '7', '2', '3', 'l', '4', '6', 'k', '5'].forEach((c, i) => { const y = 14 + i * 7; box(146, y, 75, 149, y + 3, 75, c); box(144, y - 2, 75, 160, y - 2, 75, 'β');
    for (let n = 0; n < 2; n++) { const x = 152 + n * 4; box(x, y, 75, x + 2, y + 4, 75, 'γ'); box(x + 1, y + 1, 75, x + 1, y + 3, 75, 'α'); if (hash(n, i, 1) < .5) set(x, y + 1, 75, 'α'); } });
  o[0] = 0; o[1] = 0; m.spawnAt = [C, PZ];
  return m;
}

function deepDark() {
  const { m, set, box, floor, roof, ball, taper, o } = canvas();
  floor((x, z) => hash(x >> 2, 1, z >> 2) < .34 ? 'θ' : hash(x >> 2, 9, z >> 2) < .12 ? 'Э' : hash(x, 2, z) < .15 ? 'Ф' : 'η');
  for (const cx of [60, 164]) for (let x = cx - 48; x <= cx + 48; x++) for (let z = 82; z <= 200; z++) { const d = Math.hypot((x - cx) / 40, (z - 140) / 55) + (hash(x >> 2, 3, z >> 2) - .5) * .28; if (d < 1) { set(x, 3, z, 'u'); set(x, 2, z, d < .5 ? 'i' : 's'); } else if (d < 1.1) set(x, 3, z, 'θ'); }
  // cavern: walls that lean in and a domed rock ceiling
  const rock = (x, y, z) => { const h = hash((x + (y >> 1)) >> 3, y >> 2, z >> 3); return h < .2 ? 'θ' : h < .27 ? 'И' : h < .42 ? 's' : darkMix(x, y >> 2, z); };
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
    const e = Math.min(x, z, N - 1 - x) + (hash(x >> 3, 5, z >> 3) - .5) * 7 + (hash(x >> 1, 6, z >> 1) - .5) * 3;
    const low = Math.max(58, Math.min(84, Math.round(58 + Math.max(0, e - 10) * .8 + (hash(x >> 2, 7, z >> 2) - .5) * 6)));
    for (let y = low; y < HH; y++) set(x, y, z, rock);
    if (e < 14) { const top = Math.min(HH - 1, Math.round((14 - e) * 6)); for (let y = 4; y <= top; y++) set(x, y, z, rock); }
  }
  for (let z = 62; z < 220; z++) { box(C - 5, 3, z, C + 5, 4, z, 'Ю'); box(C - 1, 4, z, C + 1, 4, z, 'Я'); if (z % 6 === 0) set(C, 4, z, 'Щ'); for (const x of [C - 6, C + 6]) { box(x, 3, z, x, 5, z, 'П'); if (z % 7 === 0) { box(x, 6, z, x, 9, z, 'П'); set(x, 10, z, 'Щ'); } } }
  // cathedral castle
  o[0] = 24;
  { const C = 88;
  const spire = (x, z, y0, base, top, r) => { box(x - r, y0, z - r, x + r, base, z + r, 'Ю'); for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { box(x + a, y0, z + b, x + a, base + 1, z + b, 'П'); roof(x + a, base + 2, z + b, 1, 5, 'Ф'); }
    box(x - r - 1, base, z - r - 1, x + r + 1, base, z + r + 1, 'Я'); roof(x, base + 1, z, r, top - base - 1, 'Ф'); for (let y = base - 14; y < base - 2; y += 6) if (y > y0) { box(x, y, z + r, x, y + 3, z + r, 'β'); set(x, y + 1, z + r, 'Щ'); } };
  for (const [x1, x2, z1, z2, y1, y2] of [[40, 136, 18, 50, 4, 24], [54, 122, 20, 46, 25, 36], [70, 106, 22, 42, 37, 46]]) {
    box(x1, y1, z1, x2, y2, z2, 'Ю'); box(x1 - 1, y2 + 1, z1 - 1, x2 + 1, y2 + 1, z2 + 1, 'Я');
    for (let x = x1; x <= x2; x += 6) { box(x, y1, z2 + 1, x, y2, z2 + 2, 'П'); roof(x, y2 + 2, z2 + 1, 1, 6, 'Ф'); if (x + 3 < x2) { box(x + 3, y1 + 3, z2, x + 3, y2 - 3, z2, 'β'); box(x + 3, y2 - 8, z2, x + 3, y2 - 5, z2, 'Щ'); set(x + 3, y2 - 2, z2, 'Ж'); } }
  }
  for (const [x, z, y0, base, top, r] of [[42, 48, 4, 30, 44, 4], [56, 50, 4, 36, 52, 3], [72, 48, 4, 46, 64, 4], [104, 48, 4, 46, 64, 4], [120, 50, 4, 36, 52, 3], [134, 48, 4, 30, 44, 4], [60, 30, 30, 46, 58, 3], [116, 30, 30, 46, 58, 3], [78, 34, 40, 54, 70, 3], [98, 34, 40, 54, 70, 3], [88, 28, 40, 58, 86, 6]]) spire(x, z, y0, base, top, r);
  for (let a = -16; a <= 16; a++) { const h = 30 + Math.round((16 - Math.abs(a)) * .9); box(C + a, 4, 51, C + a, h, 53, Math.abs(a) > 13 ? 'П' : 'Ю'); box(C + a, h + 1, 51, C + a, h + 2, 54, 'Я'); }
  for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const d = Math.hypot(a, b); if (d <= 7.4) set(C + a, 30 + b, 54, d > 6.2 ? 'Я' : a && b && Math.abs(a) !== Math.abs(b) ? 'Щ' : 'П'); }
  for (let a = -5; a <= 5; a++) { const h = 14 + Math.round(Math.sqrt(25 - a * a)); box(C + a, 5, 44, C + a, h, 54, '.'); box(C + a, 5, 43, C + a, h, 43, 'β'); }
  o[0] = 0; }
  { const C = 112; // front wall with the entrance, side walls and the village
  for (let x = 16; x <= 208; x++) for (const z of [62, 208]) { if (Math.abs(x - C) < 6) continue; box(x, 4, z, x, 8, z, x % 8 ? 'П' : 'Ю'); if (x % 4 < 2) box(x, 9, z, x, 10, z, 'Ю'); }
  for (let z = 62; z <= 208; z++) for (const x of [16, 208]) box(x, 4, z, x, z % 4 < 2 ? 10 : 8, z, 'П');
  for (let x = 0; x < N; x++) if (Math.abs(x - C) > 6) { set(x, 3, 211, 'З'); set(x, 3, 212, 'З'); }
  for (const x of [10, 213]) for (let z = 58; z <= 190; z += 14) { const h = 11 + Math.floor(hash(x, 1, z) * 8); box(x - 5, 4, z - 5, x + 5, h, z + 5, x < C ? 'p' : 'Ю'); box(x - 4, 4, z - 4, x + 4, h, z + 4, '.'); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) box(x + a, 4, z + b, x + a, h, z + b, 'w'); const f = x < C ? 5 : -5; box(x + f, 4, z - 1, x + f, 7, z, '.'); for (const o of [-3, 3]) box(x + f, h - 4, z + o, x + f, h - 2, z + o, 'Щ'); roof(x, h + 1, z, 6, 8, 'Ф'); } }
  return m;
}
module.exports = { grandPlaza, deepDark, warriorTemple };
