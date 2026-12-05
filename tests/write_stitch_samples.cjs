// Exercise the exact codec registrations shipped in the self-contained Studio.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const [output, jefScript, machineScript] = process.argv.slice(2);
const window = {};
const context = vm.createContext({ window, TextEncoder });
for (const script of [jefScript, machineScript]) {
  vm.runInContext(fs.readFileSync(script, 'utf8'), context, { filename: script });
}
const { JefCore, FervorMachineFiles } = window;
const colourCodes = ['#000000', '#ff0000'].map(hex => {
  for (let code = 1; JefCore.threadHex(code); code++) {
    if (JefCore.threadHex(code) === hex) return code;
  }
  throw new Error('Missing thread ' + hex);
});
const formats = ['JEF', 'PES', 'DST', 'EXP'];
for (const [name, { events, cuts = [] }] of Object.entries(JSON.parse(fs.readFileSync(0, 'utf8')))) {
  for (const format of formats) {
    const write = () => format === 'JEF'
      ? JefCore.write(events, { palette: colourCodes }).buffer
      : FervorMachineFiles.write(format, events, { palette: ['#000000', '#ff0000'], cuts });
    if (name === 'empty') {
      assert.throws(write, /no (sewing|stitches)/i);
      continue;
    }
    fs.writeFileSync(path.join(output, name + '.' + format.toLowerCase()), Buffer.from(write()));
  }
}
