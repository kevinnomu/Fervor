// Classify a selection before any workspace is changed.
const imageExtensions = ['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif', 'bmp'];
const rawExtensions = ['dng'];
const bayPhotoExtensions = [...imageExtensions, 'avif', ...rawExtensions];
const stitchExtensions = ['jef', 'dst', 'pes', 'pec'];
const modelExtensions = [
  'stl',
  'glb',
  'gltf',
  'obj',
  'ply',
  '3mf',
  'fbx',
  'dae',
  'usd',
  'usda',
  'usdc',
  'usdz',
  'amf',
  '3ds',
  'wrl',
  'vrml'
];
const dependencies = ['bin', 'mtl', 'txt'];

const accepted = [
  'fer',
  'json',
  ...imageExtensions,
  ...rawExtensions,
  'avif',
  ...stitchExtensions,
  ...modelExtensions
];
const extension = (file) => file.name.split('.').pop().toLowerCase();
function classify(items, workspace) {
  if (!items.length) return 'empty';
  const kind = extension(items[0]);
  if (
    (workspace === 'bay' || items.some(item => rawExtensions.includes(extension(item)))) &&
    items.every((item) => bayPhotoExtensions.includes(extension(item)))
  )
    return 'bay-images';
  if (['dng','avif'].includes(kind) && items.length === 1) return 'bay-images';
  if (items.length > 1) {
    if (
      items.some((file) => modelExtensions.includes(extension(file))) &&
      items.every((file) =>
        [...imageExtensions, ...modelExtensions, ...dependencies].includes(
          extension(file)
        )
      )
    )
      return 'mold';
    throw Error('Choose one editable project or Stitch artwork at a time.');
  }
  if (!accepted.includes(kind) && !dependencies.includes(kind))
    throw Error(
      'Choose an editable .fer project, artwork, JEF/PES/PEC/DST stitches, or a supported 3D model.'
    );
  if (kind === 'fer' || kind === 'json') return kind;
  if (
    modelExtensions.includes(kind) ||
    (workspace === 'mold' &&
      [...imageExtensions, ...dependencies].includes(kind))
  )
    return 'mold';
  if (stitchExtensions.includes(kind)) return 'stitches';
  if (imageExtensions.includes(kind)) return 'artwork';
  throw Error('Open this supporting file together with its 3D model.');
}
module.exports = {
  classify,
  extension,
  accept: accepted.map((name) => '.' + name).join(',')
};
