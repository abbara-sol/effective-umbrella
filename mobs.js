// underground zombies and skeletons: A* pathfinding, wandering, chasing
module.exports = ({ solidAt, damage, sound, out, nextId }) => {
  const MAX = 10, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const walk = (rm, x, y, z) => y >= 1 && y <= 4 && solidAt(rm, x, y - 1, z) && !solidAt(rm, x, y, z) && !solidAt(rm, x, y + 1, z);
  function path(rm, m, tx, ty, tz) { // A*
    const s = [Math.floor(m.x), Math.floor(m.y + .1), Math.floor(m.z)], key = p => p[0] + ',' + p[1] + ',' + p[2];
    const h = p => Math.hypot(p[0] - tx, p[1] - ty, p[2] - tz), open = [{ p: s, g: 0, f: h(s) }], seen = new Map([[key(s), 0]]);
    for (let n = 0; open.length && n < 250; n++) {
      let b = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[b].f) b = i;
      const c = open.splice(b, 1)[0];
      if (h(c.p) < 1) { const r = []; for (let q = c; q.from; q = q.from) r.unshift(q.p); return r; }
      for (const [dx, dz] of DIRS) for (const dy of [0, 1, -1]) {
        const x = c.p[0] + dx, y = c.p[1] + dy, z = c.p[2] + dz;
        if (!walk(rm, x, y, z) || (dx && dz && (dy || !walk(rm, x, y, c.p[2]) || !walk(rm, c.p[0], y, z))) || (dy === 1 && solidAt(rm, c.p[0], c.p[1] + 2, c.p[2]))) continue;
        const g = c.g + (dx && dz ? 1.41 : 1), k = key([x, y, z]);
        if (seen.has(k) && seen.get(k) <= g) continue;
        seen.set(k, g); open.push({ p: [x, y, z], g, f: g + h([x, y, z]), from: c }); break;
      }
    }
    return null;
  }
  const see = (rm, a, b) => { for (let i = 1; i < 16; i++) { const t = i / 16; if (solidAt(rm, a.x + (b.x - a.x) * t, a.y + 1.5 + (b.y - a.y) * t, a.z + (b.z - a.z) * t)) return false; } return true; };
  // only players within 10 blocks with no blocks in between hear a mob
  const hears = (rm, m, p) => { const dx = m.x - p.x, dy = m.y + 1 - p.y - 1.6, dz = m.z - p.z, d = Math.hypot(dx, dy, dz); if (d > 10) return false; for (let t = .25; t < d; t += .25) if (solidAt(rm, p.x + dx * t / d, p.y + 1.6 + dy * t / d, p.z + dz * t / d)) return false; return true; };
  const play = (rm, m, name) => { for (const p of rm.players) if (!p.bot && hears(rm, m, p)) out(p, 'N', name, m.x.toFixed(1), (m.y + 1).toFixed(1), m.z.toFixed(1), 1); };
  const snd = (rm, m, name) => play(rm, m, m.mob + name);
  function spawn(rm, humans) {
    const cells = rm.map.caves; if (!cells || !cells.length) return;
    let c; // a cave spot near a player, not right next to anyone
    for (let i = 0; i < 25 && !c; i++) { const q = cells[Math.random() * cells.length | 0]; if (humans.some(p => Math.hypot(p.x - q[0], p.z - q[2]) < 40)) c = q; }
    if (!c) return; const [x, y, z] = c;
    if (!walk(rm, x, y, z) || humans.some(p => Math.hypot(p.x - x, p.y - y, p.z - z) < 10)) return;
    const mob = Math.random() < .55 ? 'z' : 's', id = nextId();
    rm.players.add({ bot: true, mob, id, name: '~' + mob.toUpperCase() + id, room: rm, x: x + .5, y, z: z + .5, yaw: 0, pitch: 0, hp: 20, abs: 0, res: 0, hurt: 0, sel: 0, vx: 0, vz: 0, vy: 0, kills: 0, deaths: 0, swing: 0, way: [], think: 0, shoot: 2, say: Math.random() * 8, step: 0,
      inv: Array.from({ length: 41 }, (_, i) => i === 0 && mob === 's' ? [34, 1] : [0, 0]) });
  }
  // a mob wakes only when a nearby living player looks at it with no blocks in between
  const noticed = (rm, m, humans) => humans.some(p => { if (p.dead) return false; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, m.y - p.y, dz); if (d > 18) return false; const a = (p.yaw || 0) * Math.PI / 180; return (d < 5 || (dx * Math.sin(a) - dz * Math.cos(a)) / (Math.hypot(dx, dz) || 1) > .4) && see(rm, p, m); });
  function tick(rm, dt, humans) {
    let paths = 1; // at most one path search per tick
    const mobs = [...rm.players].filter(p => p.mob);
    if (mobs.length < MAX) spawn(rm, humans);
    for (const m of mobs) {
      if ((m.look = (m.look || 0) - dt) <= 0) {
        m.look = .25 + Math.random() * .1;
        if (!humans.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 56)) { rm.players.delete(m); continue; } // left behind
        if (noticed(rm, m, humans)) m.awake = 4;
      }
      if (m.hurt > 0) m.awake = 4;
      if (!(m.awake > 0)) continue; // asleep: no thinking, moving or sound
      m.awake -= dt;
      m.hurt -= dt; m.swing -= dt; m.think -= dt; m.shoot -= dt; m.say -= dt;
      let t = null, best = 16;
      for (const p of humans) { const d = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z); if (!p.dead && !p.god && p.y < 8 && d < best) { t = p; best = d; } }
      if (m.say <= 0) { m.say = 4 + Math.random() * 8; snd(rm, m, 'say'); }
      const aim = t && m.mob === 's' && best < 11 && best > 3 && see(rm, m, t);
      if (aim) {
        m.way = []; m.yaw = Math.atan2(t.x - m.x, m.z - t.z) * 180 / Math.PI;
        if (m.shoot <= 0) { m.shoot = 2.2; const f = .7, dx = t.x - m.x, dz = t.z - m.z; // flight time grows with distance
          const time = Math.max(.2, Math.hypot(dx, dz) / 18);
          rm.shots.push({ p: m, it: 35, x: m.x, y: m.y + 1.5, z: m.z, vx: dx / time, vy: (t.y + 1 - m.y - 1.5) / time + 10 * time, vz: dz / time, grav: 20, drag: 1, t: 0, power: f * .3 });
          play(rm, m, 'bow'); }
      } else if (m.think <= 0 && paths > 0) {
        paths--;
        m.think = t ? .5 + Math.random() * .3 : 2 + Math.random() * 3;
        let goal = t && [Math.floor(t.x), Math.floor(t.y + .1), Math.floor(t.z)];
        if (!goal) for (let i = 0; i < 8 && !goal; i++) { const x = Math.floor(m.x + Math.random() * 14 - 7), z = Math.floor(m.z + Math.random() * 14 - 7); if (walk(rm, x, Math.floor(m.y + .1), z)) goal = [x, Math.floor(m.y + .1), z]; }
        m.way = (goal && path(rm, m, ...goal)) || [];
      }
      let mx = m.vx * dt, mz = m.vz * dt; m.vx *= .85; m.vz *= .85;
      const w = m.way[0] || (t && !aim && best < 3 ? [t.x - .5, t.y, t.z - .5] : null);
      if (w && !(t && best < 1.1)) {
        const dx = w[0] + .5 - m.x, dz = w[2] + .5 - m.z, d = Math.hypot(dx, dz);
        if (d < .15) m.way.shift();
        else { const v = Math.min(d, (t ? 2.8 : 1.3) * dt); mx += dx / d * v; mz += dz / d * v; m.yaw = Math.atan2(dx, -dz) * 180 / Math.PI;
          if (w[1] > m.y + .5 && m.vy === 0) m.vy = 8;
          if ((m.step -= dt) <= 0) { m.step = .55; snd(rm, m, 'step'); } }
      }
      if (mx && !solidAt(rm, m.x + mx + Math.sign(mx) * .25, m.y + .1, m.z)) m.x += mx;
      if (mz && !solidAt(rm, m.x, m.y + .1, m.z + mz + Math.sign(mz) * .25)) m.z += mz;
      m.vy -= 25 * dt; const ny = m.y + m.vy * dt;
      if (m.vy < 0 && solidAt(rm, m.x, ny, m.z)) { m.y = Math.floor(ny) + 1; m.vy = 0; } else if (m.vy > 0 && solidAt(rm, m.x, ny + 1.8, m.z)) m.vy = 0; else m.y = ny;
      if (m.y < -8) rm.players.delete(m);
      if (t && m.mob === 'z' && best < 1.4 && m.shoot <= 0) { m.shoot = 1; m.swing = .3; const dx = (t.x - m.x) / (best || 1), dz = (t.z - m.z) / (best || 1);
        if (damage(t, 3, m, false)) out(t, 'K', (dx * 7).toFixed(2), 4, (dz * 7).toFixed(2)); }
    }
  }
  return { tick, snd };
};
