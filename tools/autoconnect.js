// Applied only to the built page: the game connects to its server by itself.
// Your project files in game/ are never changed by this.
function patchProject(project) {
  let found = 0;
  for (const target of project.targets) {
    const B = target.blocks;
    for (const [askId, ask] of Object.entries(B)) {
      if (ask.opcode !== 'sensing_askandwait' || !JSON.stringify(ask.inputs).includes('WSS')) continue;
      const setId = ask.next, set = B[setId];
      if (!set || set.opcode !== 'data_setvariableto') continue;
      const id = n => 'auto' + found + '_' + n;
      const add = (n, opcode, parent, inputs = {}, fields = {}, next = null) =>
        (B[id(n)] = { opcode, next, parent, inputs, fields, shadow: false, topLevel: false }, id(n));
      const value = block => [3, block, [10, '']];
      add('if', 'control_if_else', ask.parent, { CONDITION: [2, id('gt')], SUBSTACK: [2, id('set')], SUBSTACK2: [2, askId] }, {}, set.next);
      add('gt', 'operator_gt', id('if'), { OPERAND1: value(id('len')), OPERAND2: [1, [10, '3']] });
      add('len', 'operator_length', id('gt'), { STRING: value(id('url1')) });
      add('url1', 'pvpInput_serverurl', id('len'));
      add('set', 'data_setvariableto', id('if'), { VALUE: value(id('url2')) }, set.fields, id('wait'));
      add('url2', 'pvpInput_serverurl', id('set'));
      add('wait', 'control_wait', id('set'), { DURATION: [1, [5, '0.5']] });
      // the "Enter your WSS server URL" title becomes "Connecting..." when the address is known
      for (let p = ask.parent; p && B[p]; p = B[p].parent) {
        const key = Object.keys(B[p].inputs).find(k => B[p].inputs[k][1]?.[1] === 'Enter your WSS server URL');
        if (key) { B[p].inputs[key] = value(add('label', 'pvpInput_serverlabel', p)); break; }
      }
      B[ask.parent].next = id('if');
      if (set.next) B[set.next].parent = id('if');
      ask.parent = id('if'); set.next = null;
      found++;
    }
  }
  return found;
}
function patchExtension(id, code, serverURL) {
  if (id !== 'pvpInput') return code;
  const line = 'Scratch.extensions.register(new PvPInput());';
  if (!code.includes(line)) throw new Error('pvpInput.js: cannot find the register line');
  return code.replace(line, () => `{
    const fixed = ${JSON.stringify(serverURL)};
    const url = () => fixed || (/^https?:$/.test(location.protocol) && !location.hostname.endsWith('.github.io')
      ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host : '');
    PvPInput.prototype.serverurl = url;
    PvPInput.prototype.serverlabel = () => url() ? 'Connecting...' : 'Enter your WSS server URL';
    const info = PvPInput.prototype.getInfo;
    PvPInput.prototype.getInfo = function () {
      const i = info.call(this);
      for (const opcode of ['serverurl', 'serverlabel']) i.blocks.push({ opcode, blockType: Scratch.BlockType.REPORTER, text: opcode });
      return i;
    };
  }
  ${line}`);
}
module.exports = { patchProject, patchExtension };
