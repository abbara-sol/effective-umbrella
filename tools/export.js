// npm run export   ->  game.sb3 (open it in turbowarp.org/editor)
const fs = require('fs'), { read, sb3 } = require('./project');
sb3(read()).then(b => { fs.writeFileSync('game.sb3', b); console.log('Saved game.sb3'); });
