const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function verify() {
  const adapters = new Map();
  const project = { id: 'sample', name: 'Cup' };
  const calls = [];
  const window = {
    FervorApp: { register: (key, adapter) => adapters.set(key, adapter) },
    FervorWorkspace: { notify: (...args) => calls.push(args) },
    FervorFabrication: { save() {}, snapshot: () => project },
    FervorMoldStudio: { flush() {}, archiveSnapshot: () => project, currentId: () => 'builder' }
  };
  const location = { protocol: 'file:' };
  vm.runInNewContext(fs.readFileSync(0, 'utf8'), { window, Blob, location });
  assert.deepEqual(
    [...adapters.keys()],
    ['stitch', 'screen', 'vector', 'bay', 'pattern', 'laser', 'mold']
  );
  // The shell starts before these services are ready, and can replace them after restore.
  window.FervorDocs = { currentFileId: (kind) => 'first-' + kind };
  assert.equal(adapters.get('stitch').id(), 'first-stitch');
  window.FervorDocs = { currentFileId: (kind) => 'restored-' + kind };
  assert.equal(adapters.get('screen').id(), 'restored-screen');
  window.FervorMold = {
    undoEdit: (redo) => calls.push(redo),
    flushDraft() {
      throw Error('Could not save draft');
    }
  };
  const mold = adapters.get('mold');
  mold.undo();
  mold.redo();
  await mold.flush();
  assert.deepEqual(calls, [false, true, ['Could not save draft', true]]);
  for (const kind of ['pattern', 'laser', 'mold']) {
    let saved;
    window.FervorFiles = {
      download: (blob, filename) => {
        saved = { blob, filename };
      }
    };
    assert.equal(await adapters.get(kind).save(), true);
    assert.equal(saved.filename, 'Cup.fervor.json');
    assert.equal(saved.blob.type, 'application/json');
    assert.equal(
      await saved.blob.text(),
      JSON.stringify({ format: 'FERVOR fabrication', version: 8, workspace: kind, project })
    );
  }
  assert.throws(() => adapters.get('pattern').preflight(), /desktop app/);
  location.protocol = 'https:';
  adapters.get('pattern').preflight();
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
