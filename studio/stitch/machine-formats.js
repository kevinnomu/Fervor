// Connect the standalone codecs to the existing Studio and offline preview.
window.FervorMachineFiles = {{FV:module:studio/stitch/formats/machine-files.js}}({
  machines: {{FV:module:studio/stitch/formats/machines.js}},
  collect: {{FV:module:studio/stitch/formats/movement-plan.js}},
  dst: {{FV:module:studio/stitch/formats/dst.js}},
  pes: {{FV:module:studio/stitch/formats/pes.js}},
  writeExp: {{FV:module:studio/stitch/formats/exp.js}}
});
