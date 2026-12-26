// Accounts, passwords (salted scrypt, never stored as text), coins and owned kits.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = process.env.ACCOUNTS_FILE || path.join(__dirname, 'accounts.json');
let db = Object.create(null);
if (fs.existsSync(FILE)) Object.assign(db, JSON.parse(fs.readFileSync(FILE, 'utf8'))); // a broken file stops the server instead of wiping everyone
const save = () => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); };
const hash = (pass, salt) => new Promise((ok, no) => crypto.scrypt(pass, salt, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))));
const START = 500;
// same order as KITS in server.js: the stronger and rarer the kit, the higher the price
const PRICES = [3000, 3000, 3500, 2500, 1500, 2000, 500, 2000];

async function login(mode, rawName, pass) { // returns [code, name or error text, account]
  const name = String(rawName).toUpperCase();
  if (!/^[A-Z0-9_]{3,12}$/.test(name) || name.startsWith('DUMMY')) return ['0', 'Name: 3-12 letters or numbers'];
  if (pass.length < 4 || pass.length > 32) return ['0', 'Password: 4-32 characters'];
  let u = db[name];
  if (mode === 'L') {
    if (!u) return ['N', name];
    if (await hash(pass, u.salt) !== u.hash) return ['0', 'Wrong password'];
  } else {
    if (u) return ['0', 'Name already taken'];
    const salt = crypto.randomBytes(16).toString('hex'), h = await hash(pass, salt);
    if (db[name]) return ['0', 'Name already taken'];
    u = db[name] = { salt, hash: h, coins: START, kits: [] }; save();
  }
  return ['1', name, u];
}
const wallet = u => ['$', u.coins, ...PRICES, ...PRICES.map((_, i) => u.kits.includes(i) ? 1 : 0)];
function buy(u, kit) {
  if (PRICES[kit] === undefined) return 'No such kit';
  if (u.kits.includes(kit)) return 'You already own this kit';
  if (u.coins < PRICES[kit]) return 'Not enough coins: need ' + (PRICES[kit] - u.coins) + ' more';
  u.coins -= PRICES[kit]; u.kits.push(kit); save(); return 'Kit bought!';
}
module.exports = { login, wallet, buy, save };
