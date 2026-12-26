// reads game/ and turns it back into an sb3 in memory
const fs = require('fs'), path = require('path'), JSZip = require('jszip');
const GAME = path.join(__dirname, '..', 'game');
const read = () => JSON.parse(fs.readFileSync(path.join(GAME, 'project.json'), 'utf8'));
const dataURL = code => 'data:text/javascript;charset=utf-8;base64,' + Buffer.from(code).toString('base64');
const extFile = id => path.join(GAME, 'extensions', id + '.js');
// patchExtension is given by the build; export keeps official extension links as they are
async function sb3(project, patchExtension) {
  // a local file wins over the online URL, so building works without downloading anything
  for (const [id, url] of Object.entries(project.extensionURLs || {}))
    if (fs.existsSync(extFile(id)) && (patchExtension || url.startsWith('local:'))) {
      const code = fs.readFileSync(extFile(id), 'utf8');
      project.extensionURLs[id] = dataURL(patchExtension ? patchExtension(id, code) : code);
    }
  const zip = new JSZip();
  zip.file('project.json', JSON.stringify(project));
  for (const name of fs.readdirSync(path.join(GAME, 'assets'))) zip.file(name, fs.readFileSync(path.join(GAME, 'assets', name)));
  return zip.generateAsync({ type: 'nodebuffer' });
}
module.exports = { read, sb3 };
