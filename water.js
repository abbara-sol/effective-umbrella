// Water, Java Edition style: sources ('u'), seven flowing levels and falling water.
const FLOW = l => String.fromCharCode(0x5000 + l);   // 1..7, 8 = falling
const CHARS = [1, 2, 3, 4, 5, 6, 7, 8].map(FLOW).join('');
const isWater = c => c === 'u' || CHARS.includes(c);
const level = c => c === 'u' ? 0 : c === FLOW(8) ? 0 : c.charCodeAt(0) - 0x5000;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
module.exports = ({ get, set, inb, washes, wash }) => {
  const queues = new WeakMap();
  const state = rm => { let q = queues.get(rm.map); if (!q) queues.set(rm.map, q = { cells: new Set(), acc: 0 }); return q; };
  const add = (rm, x, y, z) => { if (inb(x, y, z)) state(rm).cells.add(x + ',' + y + ',' + z); };
  function changed(rm, x, y, z) { add(rm, x, y, z); add(rm, x, y + 1, z); add(rm, x, y - 1, z); for (const [a, b] of SIDES) add(rm, x + a, y, z + b); }
  const open = (rm, x, y, z) => { if (!inb(x, y, z)) return false; const c = get(rm, x, y, z); return c === '.' || washes(c); };
  function put(rm, x, y, z, c) { const old = get(rm, x, y, z); if (old !== '.' && washes(old)) wash(rm, x, y, z, old); set(rm, x, y, z, c); }
  // how far to the nearest drop going this way, so water runs towards edges as in the game
  function drop(rm, x, y, z, from, depth) {
    if (open(rm, x, y - 1, z)) return depth;
    let best = 9;
    if (depth < 4) for (const [a, b] of SIDES) {
      if (a === -from[0] && b === -from[1]) continue;
      if (open(rm, x + a, y, z + b)) best = Math.min(best, drop(rm, x + a, y, z + b, [a, b], depth + 1));
    }
    return best;
  }
  function update(rm, x, y, z) {
    let c = get(rm, x, y, z);
    if (!isWater(c)) return;
    if (c !== 'u') { // what should this flowing block be now?
      let best = 99, sources = 0;
      for (const [a, b] of SIDES) { const n = get(rm, x + a, y, z + b); if (isWater(n)) { if (n === 'u') sources++; best = Math.min(best, level(n)); } }
      const under = y > 0 ? get(rm, x, y - 1, z) : 's';
      let next = isWater(get(rm, x, y + 1, z)) ? FLOW(8) : best < 7 ? FLOW(best + 1) : '.';
      if (sources >= 2 && (under === 'u' || (under !== '.' && !isWater(under) && !washes(under)))) next = 'u'; // infinite source
      if (next !== c) { set(rm, x, y, z, next); if (next === '.') return; c = next; }
    }
    if (y > 0 && open(rm, x, y - 1, z)) { put(rm, x, y - 1, z, FLOW(8)); if (c !== 'u') return; }
    else if (y > 0 && c !== 'u' && isWater(get(rm, x, y - 1, z))) return;
    const l = level(c) + 1; if (l > 7) return;
    const ways = SIDES.filter(([a, b]) => { const n = get(rm, x + a, y, z + b); return open(rm, x + a, y, z + b) || (isWater(n) && n !== 'u' && level(n) > l); });
    const far = ways.map(([a, b]) => drop(rm, x + a, y, z + b, [a, b], 1)), near = Math.min(...far, 9);
    ways.forEach(([a, b], i) => { if (far[i] === near) put(rm, x + a, y, z + b, FLOW(l)); });
  }
  function tick(rm, dt) {
    const q = state(rm); q.acc += dt; if (q.acc < .25) return; q.acc = 0; // 5 game ticks, as in Java
    const due = [...q.cells].slice(0, 300); for (const k of due) q.cells.delete(k);
    for (const k of due) update(rm, ...k.split(',').map(Number));
  }
  return { changed, tick };
};
module.exports.isWater = isWater;
module.exports.CHARS = CHARS;
