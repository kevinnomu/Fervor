  function projectState(id, remote = false) {
    const row = read(id);
    if (row?.pending || row?.dirty || (row && !row.checksum)) return 'waiting';
    const inDrive = listedIds?.has(id);
    return remote || (listedIds ? inDrive : row?.checksum) ? 'saved' : 'device';
  }
  function accountStatus() {
    let lastSync = 0;
    const waiting = [];
    const saved = new Set();
    for (const id of records()) {
      const row = read(id);
      if (!row) continue;
      lastSync = Math.max(lastSync, row.syncedAt || 0);
      const state = projectState(id);
      if (state === 'saved') saved.add(id);
      if (state === 'waiting') waiting.push({id, name:row.name || 'Untitled project', message:messages.get(id) ||
        (row.dirty && !row.pending ? 'Reopen to finish saving changes' : 'Waiting to upload')});
    }
    for (const id of listedIds || []) {
      if (projectState(id, true) === 'saved') saved.add(id);
    }
    return {lastSync, waiting, saved:saved.size};
  }
  async function exportProjects() {
    const online = !!token() && navigator.onLine;
    const remote = online ? await list() : [];
    const portable = await FervorProjectFiles.listPortable();
    const files = new Map(), localHashes = new Map();
    let size = 0;
    function add(name, bytes) {
      size += bytes.byteLength;
      if (size > 192*1024*1024) throw Error('This export exceeds 192 MiB. Download individual projects in Bay.');
      const safeName = String(name || 'Untitled').replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(0,100).replace(/\.fer$/i,'');
      files.set((files.size+1)+' - '+safeName+'.fer', new Uint8Array(bytes));
    }
    for (const row of portable) {
      const bytes = await (await FervorProjectFiles.openPortable(row.id)).arrayBuffer();
      add(row.name, bytes);
      localHashes.set(row.id, await FervorObjectCore.hash(bytes));
    }
    for (const file of remote) {
      if (file.sha256Checksum && localHashes.get(file.appProperties?.projectId) === file.sha256Checksum) continue;
      const bytes = await (await googleCall(token(), 'drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media')).arrayBuffer();
      if (file.sha256Checksum && await FervorObjectCore.hash(bytes) !== file.sha256Checksum) throw Error('A Drive project changed during export. Try again.');
      add(file.name, bytes);
    }
    if (!files.size) throw Error('No saved .fer projects are available to export.');
    exportingAccount=true;
    try {FervorFiles.download(FervorFer.zip(files), online ? 'FERVOR-projects.zip' : 'FERVOR-device-projects.zip');}
    finally {exportingAccount=false;}
    return files.size;
  }
