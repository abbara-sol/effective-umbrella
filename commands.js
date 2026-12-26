// Chat, ops and commands. Terminal: op NAME, deop NAME, say text, or any command without "/".
const fs = require('fs'), path = require('path');
const OPS = path.join(__dirname, 'ops.json');
const ops = new Set(fs.existsSync(OPS) ? JSON.parse(fs.readFileSync(OPS, 'utf8')) : []);
const slug = s => s.toLowerCase().replace(/ /g, '_');
const HELP = [
  ['help', '', 'قائمة الأوامر'],
  ['get', 'kit <kit> [player]', 'يبدل الكيت بدون شراء'],
  ['get', 'all kits [player]', 'يفتح كل الكيتات'],
  ['give', '<item> [count] [player]', 'يعطي أي غرض'],
  ['give', 'money <amount> [player]', 'يعطي فلوس'],
  ['enchant', '<name> [level] [player]', 'يطور الغرض اللي بيدك'],
  ['god', 'mode [player]', 'تشغيل/إيقاف عدم الموت'],
  ['kill', '<player|@a|@s>', 'يقتل'],
  ['clear', '<player|@a|@s>', 'يفضي الشنطة'],
];
module.exports = ({ I, KITS, players, enchant, ENCH, giveKit, give, die, wallet, save }) => {
  const items = {};
  for (const id in I) if (I[id][0] !== 'Block') items[slug(I[id][0])] = +id;
  const kits = KITS.map(k => slug(k.name));
  const frame = (p, o) => { if (!p.bot && p.ws.readyState === 1) p.ws.send('#H' + JSON.stringify(o)); };
  const tell = (p, text) => p ? frame(p, { k: 'client', text }) : console.log(text);
  const global = text => { players().forEach(p => frame(p, { k: 'global', text })); console.log('[Server Global] ' + text); };
  const meta = () => {
    const names = players().map(p => p.name);
    players().forEach(p => frame(p, { k: 'meta', op: ops.has(p.name), names, kits, enchants: Object.keys(ENCH), items: Object.keys(items), help: ops.has(p.name) ? HELP : [] }));
  };
  function targets(word, me) {
    if (!word || word === '@s') return me ? [me] : [];
    if (word === '@a') return players();
    return players().filter(p => p.name === word.toUpperCase());
  }
  function run(line, me) { // me = null for the terminal
    const a = line.trim().replace(/^\//, '').split(/\s+/), cmd = (a.shift() || '').toLowerCase();
    if (me && !ops.has(me.name)) return tell(me, 'هذا الأمر للـ OP فقط');
    if (cmd === 'help') return HELP.forEach(h => tell(me, '/' + h[0] + ' ' + h[1] + ' - ' + h[2]));
    const each = (word, fn, done) => {
      const t = targets(word, me);
      if (!t.length) return tell(me, 'ما لقيت اللاعب');
      t.forEach(fn); tell(me, done + ' ← ' + t.map(p => p.name).join(', '));
    };
    const coins = (p, n) => { const u = p.ws && p.ws.user; if (!u) return; u.coins = Math.max(0, Math.min(1e12, u.coins + n)); save(); p.q.push(wallet(u).join('|')); };
    if (cmd === 'get' && slug(a.join(' ')).startsWith('all_kits')) return each(a[2], p => {
      if (p.bot) return; p.ws.user.kits = KITS.map((_, i) => i); save(); p.q.push(wallet(p.ws.user).join('|'));
    }, 'انفتحت كل الكيتات');
    if (cmd === 'get' && a[0] === 'kit') {
      let word = a.slice(1), who;
      if (word.length > 1 && targets(word[word.length - 1], me).length) who = word.pop();
      const k = kits.indexOf(slug(word.join(' ')));
      if (k < 0) return tell(me, 'الكيتات: ' + kits.join(', '));
      return each(who, p => { if (!p.bot) { p.kit = k; giveKit(p); } }, 'كيت ' + kits[k]);
    }
    if (cmd === 'give') {
      const money = a[0] === 'money';
      if (money) a.shift();
      // optional player first or last, optional number, the rest is the item name
      let who, n = money ? NaN : 1;
      if (a.length > 1 && (a[0][0] === '@' || players().some(p => p.name === a[0].toUpperCase()))) who = a.shift();
      if (a.length > 1 && (a[a.length - 1][0] === '@' || players().some(p => p.name === a[a.length - 1].toUpperCase()))) who = a.pop();
      if (a.length && /^\d+$/.test(a[a.length - 1])) n = +a.pop();
      if (money) return Number.isFinite(n) ? each(who, p => coins(p, n), '+' + n + ' فلوس') : tell(me, '/give money 100000');
      const id = items[slug(a.join(' '))];
      if (!id) return tell(me, 'ما فيه غرض بهذا الاسم');
      n = Math.max(1, Math.min(n, I[id][1] * 36));
      return each(who, p => { if (!p.bot) give(p, id, n); }, n + 'x ' + slug(I[id][0]));
    }
    if (cmd === 'enchant') {
      let who; if (a.length > 1 && a[0][0] === '@') who = a.shift(); else if (a.length > 1 && targets(a[a.length - 1], me).length) who = a.pop();
      const level = /^\d+$/.test(a[a.length - 1] || '') ? +a.pop() : 1;
      const t = targets(who, me); if (!t.length) return tell(me, 'ما لقيت اللاعب');
      return t.forEach(p => { if (!p.bot) tell(me, enchant(p, slug(a.join(' ')), level)); });
    }
    if (cmd === 'god') { if (a[0] === 'mode') a.shift(); return each(a[0], p => { p.god = !p.god; tell(p, 'God mode: ' + (p.god ? 'ON' : 'OFF')); }, 'god mode'); }
    if (cmd === 'kill') return each(a[0], p => { if (!p.dead) { p.god = false; die(p); } }, 'تم القتل');
    if (cmd === 'clear') return each(a[0], p => { p.inv = p.inv.map(() => [0, 0]); p.cur = [0, 0]; p.invDirty = true; }, 'تم المسح');
    tell(me, 'أمر غير معروف، اكتب /help');
  }
  function chat(p, text) {
    text = text.replace(/[\x00-\x1f§]/g, '').trim().slice(0, 200);
    if (!text) return;
    if (text[0] === '/') return run(text, p); // commands are never shown to others
    if (Date.now() - (p.chatAt || 0) < 500) return;
    p.chatAt = Date.now();
    players().forEach(o => frame(o, { k: 'chat', name: p.name, text, op: ops.has(p.name) }));
    console.log('<' + p.name + '> ' + text);
  }
  require('readline').createInterface({ input: process.stdin }).on('line', line => {
    const [c, name] = line.trim().split(/\s+/);
    if (!c) return;
    if (c === 'say') return global(line.trim().slice(4));
    if ((c === 'op' || c === 'deop') && name) {
      const n = name.toUpperCase();
      c === 'op' ? ops.add(n) : ops.delete(n);
      fs.writeFileSync(OPS, JSON.stringify([...ops])); meta();
      players().filter(p => p.name === n).forEach(p => tell(p, c === 'op' ? 'صرت OP! اكتب /help' : 'انشال منك OP'));
      return console.log(n + (c === 'op' ? ' is now OP' : ' is no longer OP'));
    }
    run(line, null);
  });
  return { chat, global, meta };
};
