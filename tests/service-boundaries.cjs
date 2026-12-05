const assert = require('node:assert/strict');
const test = require('node:test');
const routes = require('../studio/suite/file-routes.js');
const createLoader = require('../studio/core/feature-loader.js');
const createStore = require('../studio/bay/portable-project-store.js');

test('file selections dispatch as a unit to their owner', () => {
  const classify = (names, workspace) => routes.classify(names.map(name => ({ name })), workspace);
  for (const [names, workspace, result] of [
    [[], 'mold', 'empty'], [['a.PNG', 'b.jpg'], 'bay', 'bay-images'],
    [['a.DST'], 'bay', 'stitches'], [['a.svg'], 'stitch', 'artwork'],
    [['a.fer'], 'mold', 'fer'], [['a.json'], 'stitch', 'json'],
    [['paint.png', 'mesh.gltf', 'mesh.bin'], 'bay', 'mold'],
    [['sidecar.mtl'], 'mold', 'mold']
  ]) assert.equal(classify(names, workspace), result);
  for (const names of [['a.txt'], ['a.bin', 'b.fer'], ['unknown.zip']])
    assert.throws(() => classify(names, 'bay'));
  assert.ok(!routes.accept.includes('.bin'));
});

test('a failed read can retry without duplicating completed dependencies', async () => {
  const installed = [];
  let fail = true;
  const load = createLoader({
    dependencies: { art: ['catalog'] },
    blocksFor: name => name === 'art' ? ['controls', 'viewer'] : ['catalog'],
    read: async block => {
      if (block === 'viewer' && fail) throw Error('offline');
      return block;
    },
    install: block => installed.push(block),
    ready: name => installed.push(name + '-ready')
  });
  const first = load('art');
  assert.equal(load('art'), first);
  await assert.rejects(first, /offline/);
  assert.deepEqual(installed, ['catalog', 'catalog-ready']);
  fail = false;
  await Promise.all([load('art'), load('art')]);
  assert.deepEqual(installed, ['catalog', 'catalog-ready', 'controls', 'viewer', 'art-ready']);
});

test('save ordering survives a rejected write and preserves a verified recovery', async () => {
  const settings = new Map();
  let generation = 0;
  const store = createStore({
    database: async () => settings,
    transaction: (_db, _stores, _mode, run) => run({ settings: {
      get: key => settings.get(key), put: (value, key) => settings.set(key, value)
    } }),
    request: async value => value,
    title: value => value,
    key: () => String(++generation),
    saveEvent() {},
    decode: bytes => JSON.parse(new TextDecoder().decode(bytes))
  });
  function revision(name, id = 'one') {
    return { id: 'one', name, workspace: 'mold', blob: new Blob([
      JSON.stringify({ document: { id, workspace: 'mold', name } })
    ]) };
  }
  const a = revision('first'), b = revision('second');
  const saved = store.savePortable(a);
  const rejected = assert.rejects(store.savePortable(revision('invalid', 'other')), /identity/);
  const later = store.savePortable(b);
  await Promise.all([saved, rejected, later]);
  assert.equal(await (await store.openPortable('one')).text(), await b.blob.text());
  settings.set('fer-bytes:one', new Blob(['corrupt']));
  await assert.rejects(store.openPortable('one'), /integrity/);
  await store.savePortable(revision('third'));
  assert.equal(await (await store.openPortable('one', { previous: true })).text(), await a.blob.text());
});
