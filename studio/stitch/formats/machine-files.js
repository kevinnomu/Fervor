'use strict';

function createMachineFiles({ machines, collect, dst, pes, writeExp }) {
  function write(format, events, { name = 'FERVOR', palette = [], cuts = [] } = {}) {
    const label = name.replace(/[^A-Za-z0-9 _-]/g, '_').slice(0, 16);
    const plan = collect(events, format === 'DST' ? 121 : 127, new Set(cuts));
    switch (format) {
      case 'DST':
        return dst.writeDst(plan, label);
      case 'PES':
        return pes.writePes(plan, label, palette);
      case 'EXP':
        return writeExp(plan);
      default:
        throw new Error('Unsupported machine format.');
    }
  }
  return { ...machines, write, readDst: dst.readDst, pecColor: pes.pecColor };
}

module.exports = createMachineFiles;
