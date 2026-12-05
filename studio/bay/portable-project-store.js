module.exports = function createPortableProjectStore({
  database,
  transaction,
  request,
  title,
  key,
  saveEvent,
  decode
}) {
  // Verify the real container before committing it, and retain one prior verified
  // revision. Never replace the recovery copy with an unreadable current file.
  async function validatePortable(blob, id, workspace) {
    if (!(blob instanceof Blob) || !blob.size)
      throw Error('Saved .fer file is missing or empty.');
    const decoded = await decode(await blob.arrayBuffer());
    if (
      decoded.document.id !== id ||
      (workspace && decoded.document.workspace !== workspace)
    )
      throw Error('Saved .fer identity does not match its Bay entry.');
    return blob;
  }
  const portableWrites = new Map();
  function savePortable(value) {
    const { id } = value;
    const previous = portableWrites.get(id) || Promise.resolve();
    const commit = () => commitPortable(value);
    const next = previous.then(commit, commit);
    portableWrites.set(id, next);
    function release() {
      if (portableWrites.get(id) === next) portableWrites.delete(id);
    }
    next.then(release, release);
    return next;
  }
  async function commitPortable({ id, name, workspace, blob, thumbnail }) {
    if (
      typeof id !== 'string' ||
      !id ||
      !['stitch', 'vector', 'mold', 'screen', 'pattern', 'laser'].includes(
        workspace
      )
    )
      throw Error('Invalid .fer project.');
    await validatePortable(blob, id, workspace);
    const db = await database(),
      metadataKey = 'fer-meta:' + id,
      bytesKey = 'fer-bytes:' + id,
      recoveryKey = 'fer-recovery:' + id;
    // Read and verify outside the write transaction (cryptographic checks are async).
    const prior = await transaction(
      db,
      ['settings'],
      'readonly',
      async ({ settings }) => ({
        meta: await request(settings.get(metadataKey)),
        blob: await request(settings.get(bytesKey))
      })
    );
    let lastGood = null;
    if (prior.meta && prior.blob instanceof Blob) {
      try {
        await validatePortable(prior.blob, id, prior.meta.workspace);
        lastGood = prior;
      } catch (_) {
        /* preserve the existing recovery instead */
      }
    }
    const record = {
      id,
      name: title(name),
      workspace,
      thumbnail,
      modified: Date.now(),
      bytes: blob.size,
      portable: true,
      saveToken: key()
    };
    await transaction(db, ['settings'], 'readwrite', async ({ settings }) => {
      const current = await request(settings.get(metadataKey));
      if (
        (current?.saveToken ?? current?.modified) !==
        (prior.meta?.saveToken ?? prior.meta?.modified)
      )
        throw Error(
          'Another window saved this project. Reopen or save a copy before overwriting.'
        );
      if (lastGood) settings.put(lastGood, recoveryKey);
      record.hasRecovery = !!lastGood || !!(await request(settings.get(recoveryKey)));
      settings.put(record, metadataKey);
      settings.put(blob, bytesKey);
    });
    saveEvent();
    return record;
  }
  async function listPortable() {
    const db = await database();
    return request(
      db
        .transaction('settings')
        .objectStore('settings')
        .getAll(IDBKeyRange.bound('fer-meta:', 'fer-meta:\uffff'))
    );
  }
  async function openPortable(id, { previous = false } = {}) {
    const db = await database();
    const data = await transaction(
      db,
      ['settings'],
      'readonly',
      async ({ settings }) =>
        previous
          ? await request(settings.get('fer-recovery:' + id))
          : {
              meta: await request(settings.get('fer-meta:' + id)),
              blob: await request(settings.get('fer-bytes:' + id))
            }
    );
    if (!data?.meta)
      throw Error(
        previous
          ? 'No previous verified revision is available.'
          : 'Saved .fer file not found.'
      );
    try {
      return await validatePortable(data.blob, id, data.meta.workspace);
    } catch (e) {
      throw Error(
        (previous
          ? 'Recovery copy could not be opened: '
          : 'Saved project failed integrity verification. Use Recover previous in Bay if available. ') +
          e.message
      );
    }
  }

  return { savePortable, listPortable, openPortable };
};
