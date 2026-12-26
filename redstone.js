// Redstone, Java Edition style. A block state is one CJK character (no letter case, so Scratch can compare it).
const DUST = 0, LEVER = 1, BUTTON = 2, PISTON = 3, HEAD = 4, OBS = 5, SLIME = 6, SCULK = 7, TNT = 8;
const ch = (t, s = 0) => String.fromCharCode(0x4E00 + t * 32 + s);
const type = c => { const n = c.charCodeAt(0) - 0x4E00; return n >= 0 && n < 288 ? n >> 5 : -1; };
const state = c => (c.charCodeAt(0) - 0x4E00) & 31;
const thin = c => { const t = type(c); return t === DUST || t === LEVER || t === BUTTON; };
// faces: +y -y -z +z -x +x (opposite = f ^ 1)
const DIR = [[0, 1, 0], [0, -1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]], SIDES = [2, 3, 4, 5];
const at = (p, f, n = 1) => [p[0] + DIR[f][0] * n, p[1] + DIR[f][1] * n, p[2] + DIR[f][2] * n];
const ITEMS = { 84: PISTON, 85: DUST, 86: LEVER, 87: BUTTON, 88: SLIME, 89: OBS, 90: SCULK, 91: TNT };
const itemOf = c => { const t = type(c); if (t === HEAD) return 0; return +Object.keys(ITEMS).find(k => ITEMS[k] === t) || 0; };

module.exports = ({ get, set, inb, solid, drop, push, sound, boom }) => {
  const worlds = new WeakMap(); // a new map gets a fresh circuit
  const world = rm => { let w = worlds.get(rm.map); if (!w) worlds.set(rm.map, w = { parts: new Set(), events: [], pending: new Set(), signal: new Map(), owner: new Map(), now: 0, acc: 0, dirty: false }); return w; };
  const key = p => p.join(',');
  const g = (rm, p) => get(rm, ...p);
  const opaque = c => solid(c) && type(c) < 0 && !'lhwqu'.includes(c) || type(c) < 0 && c === 'w';
  function later(rm, ticks, id, fn) { const w = world(rm); if (w.pending.has(id)) return; w.pending.add(id); w.events.push({ at: w.now + ticks, id, fn }); }

  function changed(rm, p, old, c) {
    const w = world(rm), k = key(p);
    if (type(c) >= 0) w.parts.add(k); else w.parts.delete(k);
    w.dirty = true;
    for (let f = 0; f < 6; f++) { const q = at(p, f); if (type(g(rm, q)) === TNT) w.parts.add(key(q)); } // map TNT can be wired too
    for (let f = 0; f < 6; f++) { // observers looking at this position send a pulse
      const q = at(p, f), o = g(rm, q);
      if (type(o) === OBS && (state(o) >> 1) === (f ^ 1)) pulse(rm, q);
    }
  }
  function pulse(rm, q) {
    later(rm, 2, 'obs' + key(q), () => {
      const o = g(rm, q); if (type(o) !== OBS) return;
      set(rm, q, ch(OBS, state(o) | 1));
      later(rm, 2, 'obsoff' + key(q), () => { const n = g(rm, q); if (type(n) === OBS) set(rm, q, ch(OBS, state(n) & ~1)); });
    });
  }

  // power a component at q gives directly to its neighbour in direction f
  function emit(rm, q, f) {
    const c = g(rm, q), t = type(c), s = state(c);
    if ((t === LEVER || t === BUTTON) && (s & 1)) return 15;
    if (t === OBS && (s & 1) && f === ((s >> 1) ^ 1)) return 15;
    if (t === SCULK && s === 1) return world(rm).signal.get(key(q)) || 1;
    return 0;
  }
  // strong power of a solid block (this is what can feed dust)
  function strong(rm, p) {
    if (!opaque(g(rm, p))) return 0;
    let best = 0;
    for (let f = 0; f < 6; f++) {
      const q = at(p, f), c = g(rm, q), t = type(c);
      if ((t === LEVER || t === BUTTON) && (state(c) >> 1) === f || t === OBS) best = Math.max(best, emit(rm, q, f ^ 1));
    }
    return best;
  }
  const connectsTo = (rm, q, f) => { const c = g(rm, q), t = type(c); return t === DUST || t === LEVER || t === BUTTON || t === SCULK || t === PISTON || t === OBS && (state(c) >> 1) === f; };
  function dustLinks(rm, p) { // neighbouring dust, including one step up or down
    const out = [];
    for (const f of SIDES) {
      const q = at(p, f);
      if (type(g(rm, q)) === DUST) out.push(q);
      if (!opaque(g(rm, at(p, 0))) && type(g(rm, at(q, 0))) === DUST) out.push(at(q, 0));
      if (!opaque(g(rm, q)) && type(g(rm, at(q, 1))) === DUST) out.push(at(q, 1));
    }
    return out;
  }
  function points(rm, p, f) { // does the dust at p point in direction f
    const on = SIDES.filter(d => { const q = at(p, d); return connectsTo(rm, q, d) || type(g(rm, at(q, 0))) === DUST && !opaque(g(rm, at(p, 0))) || !opaque(g(rm, q)) && type(g(rm, at(q, 1))) === DUST; });
    return !on.length || on.includes(f) || on.length === 1 && on[0] === (f ^ 1);
  }
  // power that dust at q puts into position q+f
  const dustInto = (rm, q, f) => { const c = g(rm, q); return type(c) === DUST && state(c) && (f === 1 || f > 1 && points(rm, q, f)) ? state(c) : 0; };
  const blockPower = (rm, p) => { let b = strong(rm, p); for (let f = 0; f < 6; f++) b = Math.max(b, dustInto(rm, at(p, f), f ^ 1)); return b; };
  function powered(rm, p, front) {
    for (let f = 0; f < 6; f++) {
      if (f === front) continue;
      const q = at(p, f);
      if (emit(rm, q, f ^ 1) || dustInto(rm, q, f ^ 1) || opaque(g(rm, q)) && blockPower(rm, q)) return true;
    }
    return false;
  }

  function solveDust(rm, dust) {
    const level = new Map(), buckets = Array.from({ length: 16 }, () => []);
    for (const p of dust) {
      let v = 0;
      for (let f = 0; f < 6; f++) { const q = at(p, f); v = Math.max(v, emit(rm, q, f ^ 1), strong(rm, q)); }
      level.set(key(p), v); buckets[v].push(p);
    }
    for (let v = 15; v > 1; v--) for (const p of buckets[v]) {
      if (level.get(key(p)) !== v) continue;
      for (const q of dustLinks(rm, p)) if (level.get(key(q)) < v - 1) { level.set(key(q), v - 1); buckets[v - 1].push(q); }
    }
    for (const p of dust) set(rm, p, ch(DUST, level.get(key(p))));
  }

  // ---- pistons and slime
  const fragile = c => thin(c) || 'tf!?,q'.includes(c);
  const fixed = c => c === 'o' || c === 'b' || type(c) === HEAD || type(c) === SCULK || type(c) === PISTON && (state(c) & 1) || type(c) === TNT && (state(c) & 1);
  const empty = c => c === '.' || require('./water').isWater(c);
  function collect(rm, start, f, base) {
    const list = [], seen = new Set([key(base)]);
    const add = p => {
      if (seen.has(key(p))) return true;
      const c = g(rm, p); if (fixed(c) || list.length >= 12) return false;
      seen.add(key(p)); list.push(p); return true;
    };
    if (!add(start)) return null;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], n = at(p, f), c = g(rm, n);
      if (!inb(...n) || key(n) === key(base)) return null;
      if (!empty(c) && !fragile(c) && !add(n)) return null;
      if (type(g(rm, p)) === SLIME) for (let d = 0; d < 6; d++) {
        const q = at(p, d), b = g(rm, q);
        if (!empty(b) && !fragile(b) && !fixed(b) && key(q) !== key(base) && !add(q)) return null;
      }
    }
    return list;
  }
  function move(rm, list, f) {
    const owners = world(rm).owner, held = list.map(p => owners.get(key(p)));
    list.forEach(p => owners.delete(key(p)));
    held.forEach((o, i) => { if (o) owners.set(key(at(list[i], f)), o); });
    const blocks = list.map(p => g(rm, p)), moved = blocks.map((c, i) => [at(list[i], f), c]);
    for (const p of list) set(rm, p, '.');
    moved.forEach(([p, c], i) => {
      if (fragile(g(rm, p))) drop(rm, p, g(rm, p));
      set(rm, p, c, list[i]);
      push(rm, p, DIR[f], type(c) === SLIME);
      if (type(c) === OBS) pulse(rm, p);
    });
  }
  function piston(rm, p) {
    const c = g(rm, p); if (type(c) !== PISTON) return;
    const f = state(c) >> 1, out = state(c) & 1, on = powered(rm, p, f), front = at(p, f);
    if (on === !!out) return;
    if (on) {
      if (!inb(...front)) return;
      const b = g(rm, front);
      if (!empty(b) && !fragile(b)) { const list = collect(rm, front, f, p); if (!list) return; move(rm, list, f); }
      if (fragile(g(rm, front))) drop(rm, front, g(rm, front));
      set(rm, p, ch(PISTON, f * 2 + 1)); set(rm, front, ch(HEAD, f)); push(rm, front, DIR[f]);
    } else {
      if (type(g(rm, front)) === HEAD) set(rm, front, '.');
      set(rm, p, ch(PISTON, f * 2));
      const next = at(p, f, 2), b = g(rm, next);
      if (!empty(b) && !fragile(b) && !fixed(b)) { const list = collect(rm, next, f ^ 1, p); if (list) move(rm, list, f ^ 1); }
    }
    sound(rm, 'sstone', p);
  }

  function prime(rm, p, by, ticks = 80) { // lit TNT: 4 seconds like Java, then it explodes and the kills count for whoever placed it
    const w = world(rm), k = key(p); if (g(rm, p) !== ch(TNT)) return;
    const owner = w.owner.get(k) || by;
    set(rm, p, ch(TNT, 1)); sound(rm, 'fuse', p);
    later(rm, ticks, 'tnt' + k, () => { if (g(rm, p) !== ch(TNT, 1)) return; w.owner.delete(k); set(rm, p, '.'); boom(rm, p, owner); });
  }
  function supports(rm) { // dust, levers and buttons pop off when their block goes away
    for (const k of world(rm).parts) {
      const p = k.split(',').map(Number), c = g(rm, p), t = type(c);
      if (!thin(c)) continue;
      const under = g(rm, at(p, t === DUST ? 1 : (state(c) >> 1) ^ 1));
      if (!solid(under)) { drop(rm, p, c); set(rm, p, '.'); }
    }
  }
  function step(rm) {
    const w = world(rm); w.now++;
    const due = w.events.filter(e => e.at <= w.now); w.events = w.events.filter(e => e.at > w.now);
    for (const e of due) { w.pending.delete(e.id); e.fn(); }
    if (!w.dirty) return;
    w.dirty = false; supports(rm);
    const list = [...w.parts].map(k => k.split(',').map(Number));
    solveDust(rm, list.filter(p => type(g(rm, p)) === DUST));
    for (const p of list) {
      const c = g(rm, p);
      if (type(c) === TNT && !(state(c) & 1) && powered(rm, p, -1)) prime(rm, p, null);
      if (type(c) === PISTON && powered(rm, p, state(c) >> 1) !== !!(state(c) & 1)) later(rm, 2, 'pis' + key(p), () => piston(rm, p));
    }
  }
  return {
    changed, thin, itemOf, type, prime, opaque,
    own(rm, p, player) { world(rm).owner.set(key(p), player); },
    tick(rm, dt) { const w = world(rm); w.acc += dt; while (w.acc >= .05) { w.acc -= .05; step(rm); } }, // 20 game ticks a second
    place(rm, item, cell, on, look) { // returns the state to place, or null when it has nothing to hold on to
      const t = ITEMS[item], face = DIR.findIndex(d => d.every((v, i) => v === cell[i] - on[i]));
      const facing = Math.abs(look[1]) > .7 ? (look[1] > 0 ? 0 : 1) : Math.abs(look[0]) > Math.abs(look[2]) ? (look[0] > 0 ? 5 : 4) : (look[2] > 0 ? 3 : 2);
      if (t === DUST) return opaque(g(rm, at(cell, 1))) || type(g(rm, at(cell, 1))) >= 0 && solid(g(rm, at(cell, 1))) ? ch(DUST) : null;
      if (t === LEVER || t === BUTTON) return face >= 0 && solid(g(rm, on)) ? ch(t, face * 2) : null;
      if (t === PISTON) return ch(t, (facing ^ 1) * 2); // faces the player
      if (t === OBS) return ch(t, facing * 2);          // watches what the player looks at
      return ch(t);
    },
    interact(rm, p) { // right click on a lever or button
      const c = g(rm, p), t = type(c), s = state(c);
      if (t === LEVER) set(rm, p, ch(t, s ^ 1));
      else if (t === BUTTON) { if (!(s & 1)) { set(rm, p, ch(t, s | 1)); later(rm, 30, 'btn' + key(p), () => { if (type(g(rm, p)) === BUTTON) set(rm, p, ch(BUTTON, state(g(rm, p)) & ~1)); }); } }
      else return false;
      sound(rm, 'swood', p); return true;
    },
    vibrate(rm, x, y, z) {
      const w = world(rm);
      for (const k of w.parts) {
        const p = k.split(',').map(Number); if (g(rm, p) !== ch(SCULK)) continue;
        const d = Math.hypot(p[0] + .5 - x, p[1] + .5 - y, p[2] + .5 - z); if (d > 8) continue;
        w.signal.set(k, Math.max(1, Math.floor(15 - 15 / 8 * d))); set(rm, p, ch(SCULK, 1));
        later(rm, 30, 'sc' + k, () => { if (type(g(rm, p)) !== SCULK) return; set(rm, p, ch(SCULK, 2)); later(rm, 10, 'sccool' + k, () => { if (type(g(rm, p)) === SCULK) set(rm, p, ch(SCULK)); }); });
      }
    },
  };
};
