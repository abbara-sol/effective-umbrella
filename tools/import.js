// npm run import -- MyGame.sb3   (unpacks a project saved from the TurboWarp editor into game/)
const fs = require('fs'), path = require('path'), JSZip = require('jszip');
const GAME = path.join(__dirname, '..', 'game');
(async () => {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: npm run import -- file.sb3');
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const project = JSON.parse(await zip.file('project.json').async('string'));
  fs.mkdirSync(path.join(GAME, 'extensions'), { recursive: true });
  // empty the folder but keep it, so a running server keeps watching it
  fs.mkdirSync(path.join(GAME, 'assets'), { recursive: true });
  for (const old of fs.readdirSync(path.join(GAME, 'assets'))) fs.rmSync(path.join(GAME, 'assets', old));
  for (const [name, entry] of Object.entries(zip.files))
    if (!entry.dir && name !== 'project.json') fs.writeFileSync(path.join(GAME, 'assets', path.basename(name)), await entry.async('nodebuffer'));
  // custom extensions embedded as data: URLs become normal .js files you can edit
  for (const [id, url] of Object.entries(project.extensionURLs || {})) {
    if (!url.startsWith('data:')) continue;
    if (!/^\w+$/.test(id)) throw new Error('Bad extension id: ' + id);
    const comma = url.indexOf(','), body = url.slice(comma + 1);
    fs.writeFileSync(path.join(GAME, 'extensions', id + '.js'),
      url.slice(0, comma).endsWith(';base64') ? Buffer.from(body, 'base64') : decodeURIComponent(body));
    project.extensionURLs[id] = 'local:' + id;
  }
  fs.writeFileSync(path.join(GAME, 'project.json'), JSON.stringify(project, null, 1));
  console.log('Imported into game/');
})().catch(e => { console.error(e.message); process.exit(1); });
