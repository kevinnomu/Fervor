/* .fer v2: typed object document, original editable source and checked embedded assets. */
(function (root) {
  'use strict';
  function createDocumentFormat({ core, archive, writerVersion }) {
    const enc = new TextEncoder(),
      dec = new TextDecoder('utf-8', { fatal: true });
    function envelope(buffer) {
      const files = archive().unzip(buffer);
      if (!files.has('manifest.json')) throw Error('Missing project manifest.');
      return {
        files,
        manifest: JSON.parse(dec.decode(files.get('manifest.json')))
      };
    }
    async function encode(
      document,
      { thumbnail = 'data:image/png;base64,iVBORw0KGgo=' } = {}
    ) {
      core.validate(document);
      if (!document.native)
        throw Error('The original editable workspace data is required.');
      const files = new Map(),
        seen = new Map();
      function asset(_key, value) {
        const m =
          typeof value === 'string' &&
          value.match(/^data:([\w/+.-]+);base64,([\s\S]*)$/);
        if (!m) return value;
        if (seen.has(value)) return seen.get(value);
        const path = 'assets/' + (seen.size + 1) + '.bin',
          bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
        files.set(path, bytes);
        const ref = { ferAsset: path, mime: m[1] };
        seen.set(value, ref);
        return ref;
      }
      const { native, ...body } = document;
      files.set('object.json', enc.encode(JSON.stringify(body, asset)));
      files.set('native.json', enc.encode(JSON.stringify(native, asset)));
      const preview = asset('', thumbnail);
      if (!preview?.ferAsset)
        throw Error('A self-contained preview image is required.');
      const members = [];
      for (const [name, bytes] of files)
        members.push({
          name,
          bytes: bytes.length,
          sha256: await core.hash(bytes)
        });
      const manifest = {
        format: 'FERVOR',
        version: 2,
        minimumReader: 2,
        writer: writerVersion(),
        workspace: document.workspace,
        kind: document.workspace,
        name: document.name,
        id: document.id,
        objectSchema: 1,
        object: 'object.json',
        native: 'native.json',
        preview: preview.ferAsset,
        members
      };
      files.set('manifest.json', enc.encode(JSON.stringify(manifest)));
      return archive().zip(files);
    }
    async function decode(buffer) {
      const { files, manifest: m } = envelope(buffer);
      if (
        m.format !== 'FERVOR' ||
        m.version !== 2 ||
        m.minimumReader !== 2 ||
        m.objectSchema !== 1 ||
        !Array.isArray(m.members) ||
        !core.workspaces.includes(m.workspace) ||
        m.object !== 'object.json' ||
        m.native !== 'native.json'
      )
        throw Error('Unsupported FERVOR object-container version.');
      const expected = new Set(['manifest.json']);
      for (const member of m.members) {
        if (
          !member ||
          typeof member.name !== 'string' ||
          expected.has(member.name) ||
          !files.has(member.name) ||
          !/^[a-f0-9]{64}$/.test(member.sha256)
        )
          throw Error('Invalid project integrity inventory.');
        const bytes = files.get(member.name);
        if (
          bytes.length !== member.bytes ||
          (await core.hash(bytes)) !== member.sha256
        )
          throw Error('Project SHA-256 verification failed for ' + member.name);
        expected.add(member.name);
      }
      if (
        files.size !== expected.size ||
        !expected.has(m.preview) ||
        !expected.has(m.object) ||
        !expected.has(m.native)
      )
        throw Error('Incomplete or undeclared project assets.');
      function read(name) {
        return JSON.parse(dec.decode(files.get(name)), (_key, value) => {
          if (
            !value ||
            typeof value !== 'object' ||
            !Object.hasOwn(value, 'ferAsset')
          )
            return value;
          if (
            !expected.has(value.ferAsset) ||
            !/^\w[\w/+.-]*$/.test(value.mime)
          )
            throw Error('Missing or invalid embedded asset.');
          return (
            'data:' +
            value.mime +
            ';base64,' +
            archive().base64(files.get(value.ferAsset))
          );
        });
      }
      const document = { ...read(m.object), native: read(m.native) };
      core.validate(document);
      if (
        document.id !== m.id ||
        document.workspace !== m.workspace ||
        document.name !== m.name
      )
        throw Error('Container and object identity differ.');
      return { manifest: m, document, project: document.native };
    }
    return {
      encode,
      decode,
      isV2: (buffer) => envelope(buffer).manifest.version === 2,
      envelope
    };
  }
  const api = createDocumentFormat({
    core: root.FervorObjectCore,
    archive: () => root.FervorFer,
    writerVersion: () => root.FervorRelease?.version || '8.1'
  });
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FervorObjectFormat = api;
})(typeof window !== 'undefined' ? window : globalThis);
