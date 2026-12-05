/* Admission is checked before navigation, document replacement or persistence.
   An unsupported project remains an untouched full-Fervor file. */
(() => {
  'use strict';
  const enabled = window.FervorMVP?.enabled === true;
  const reject = detail => {
    throw Error('This project uses ' + detail + ', which is outside the MVP. Open this file in full Fervor.');
  };
  const present = value => value !== undefined && value !== null;
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const positive = value => finite(value) && value > 0;
  const vector = (value, length) => Array.isArray(value) && value.length === length && value.every(finite);
  const list = (value, valid) => !present(value) || Array.isArray(value) && value.every(valid);

  function assertModel(model) {
    // The native reader is THREE.ObjectLoader. Check the actual serialized
    // geometry, references and transforms before switching away from a design.
    if (!record(model) || !record(model.object)) reject('an incomplete Mold model');
    window.FervorObjectCore?.inspectData(model);
    function collection(name) {
      const values=model[name]??[];
      if (!Array.isArray(values) || values.length>100000) reject('an invalid model '+name+' collection');
      const result=new Map();
      for (const value of values) {
        if (!record(value)||typeof value.uuid!=='string'||!value.uuid||result.has(value.uuid)) reject('invalid model '+name+' identities');
        result.set(value.uuid,value);
      }
      return result;
    }
    const geometries=collection('geometries'),materials=collection('materials'),shapes=collection('shapes');
    const textures=collection('textures'),images=collection('images');
    const arrayTypes={Float32Array,Float64Array,Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array};
    const arrayType=name=>typeof name==='string'&&Object.hasOwn(arrayTypes,name)?arrayTypes[name]:null;
    const primitives=new Set(['BoxGeometry','CapsuleGeometry','CircleGeometry','ConeGeometry','CylinderGeometry','DodecahedronGeometry','ExtrudeGeometry','IcosahedronGeometry','LatheGeometry','OctahedronGeometry','PlaneGeometry','PolyhedronGeometry','RingGeometry','ShapeGeometry','SphereGeometry','TetrahedronGeometry','TorusGeometry','TorusKnotGeometry','TubeGeometry']);
    const curvePoints={LineCurve:[2,['v1','v2']],LineCurve3:[3,['v1','v2']],QuadraticBezierCurve:[2,['v0','v1','v2']],QuadraticBezierCurve3:[3,['v0','v1','v2']],CubicBezierCurve:[2,['v0','v1','v2','v3']],CubicBezierCurve3:[3,['v0','v1','v2','v3']]};
    function validCurve(value,spatial=false){
      if(!record(value))return false;
      const spec=curvePoints[value.type];
      if(spec)return (!spatial||spec[0]===3)&&spec[1].every(key=>vector(value[key],spec[0]));
      if(value.type==='CatmullRomCurve3'||value.type==='SplineCurve')return (!spatial||value.type==='CatmullRomCurve3')&&Array.isArray(value.points)&&value.points.length>=2&&value.points.every(point=>vector(point,value.type==='CatmullRomCurve3'?3:2));
      return !spatial&&['ArcCurve','EllipseCurve'].includes(value.type)&&['aX','aY','xRadius','yRadius','aStartAngle','aEndAngle','aRotation'].every(key=>finite(value[key]));
    }
    for(const shape of shapes.values())if(!Array.isArray(shape.curves)||!shape.curves.every(curve=>validCurve(curve))||!Array.isArray(shape.holes)||!shape.holes.every(hole=>record(hole)&&Array.isArray(hole.curves)&&hole.curves.every(curve=>validCurve(curve))))reject('invalid model shape paths');
    for (const geometry of geometries.values()) {
      if (geometry.type==='BufferGeometry'||geometry.type==='InstancedBufferGeometry') {
        const data=geometry.data,attributes=data?.attributes,position=attributes?.position;
        if (!record(data)||!record(attributes)||!record(position)||position.itemSize!==3) reject('invalid model vertex geometry');
        // ObjectLoader stores an interleaved view as a buffer reference, not an
        // attribute.array. Its backing words are raw Uint32 bits, so checking
        // those integers alone would miss NaN/Infinity in Float32/64 views.
        const interleaved=new Map(),buffers=data.arrayBuffers??{},views=data.interleavedBuffers??{};
        if(!record(buffers)||!record(views))reject('invalid model interleaved buffers');
        for(const words of Object.values(buffers))if(!Array.isArray(words)||!words.length||words.length>36000000||!words.every(word=>Number.isInteger(word)&&word>=0&&word<=0xffffffff))reject('invalid model backing buffer');
        for(const [key,view]of Object.entries(views)){
          const Type=arrayType(view?.type),words=buffers[view?.buffer];
          if(!record(view)||view.uuid!==key||!Type||!Array.isArray(words)||words.length*4%Type.BYTES_PER_ELEMENT||!Number.isInteger(view.stride)||view.stride<1)reject('invalid model interleaved view');
          const values=new Type(Uint32Array.from(words).buffer);
          if(!values.length||values.length>18000000||values.length%view.stride||!values.every(finite))reject('invalid model interleaved values');
          interleaved.set(key,{stride:view.stride,count:values.length/view.stride});
        }
        const attributeCount=value=>{
          if(!record(value)||!Number.isInteger(value.itemSize)||value.itemSize<1||value.itemSize>16)return 0;
          if(value.isInterleavedBufferAttribute){const view=interleaved.get(value.data);return value.isInterleavedBufferAttribute===true&&view&&Number.isInteger(value.offset)&&value.offset>=0&&value.offset+value.itemSize<=view.stride?view.count:0;}
          return arrayType(value.type)&&Array.isArray(value.array)&&value.array.length>0&&value.array.length%value.itemSize===0&&value.array.length<=18000000&&value.array.every(finite)?value.array.length/value.itemSize:0;
        };
        if (!Object.values(attributes).every(value=>attributeCount(value)>0)) reject('invalid model vertex attributes');
        const vertices=attributeCount(position),index=data.index;
        if (index&&(!record(index)||!arrayType(index.type)||!Array.isArray(index.array)||index.array.length%3||!index.array.every(i=>Number.isInteger(i)&&i>=0&&i<vertices))) reject('invalid model triangle indices');
        if (data.morphAttributes&&(!record(data.morphAttributes)||!Object.values(data.morphAttributes).every(values=>Array.isArray(values)&&values.every(value=>attributeCount(value)>0)))) reject('invalid model morph geometry');
        if (data.groups&&(!Array.isArray(data.groups)||!data.groups.every(group=>record(group)&&Number.isInteger(group.start)&&group.start>=0&&Number.isInteger(group.count)&&group.count>=0&&Number.isInteger(group.materialIndex)&&group.materialIndex>=0))) reject('invalid model geometry groups');
      } else {
        if(!primitives.has(geometry.type))reject('an unsupported model geometry');
        if(geometry.type==='TubeGeometry'&&!validCurve(geometry.path,true))reject('invalid model tube path');
        if(['ExtrudeGeometry','ShapeGeometry'].includes(geometry.type)&&(!Array.isArray(geometry.shapes)||!geometry.shapes.length||!geometry.shapes.every(id=>shapes.has(id))))reject('missing model shape paths');
        if(geometry.type==='ExtrudeGeometry'&&(!record(geometry.options)||present(geometry.options.extrudePath)&&!validCurve(geometry.options.extrudePath,true)))reject('invalid model extrusion path');
      }
    }
    const materialTypes=new Set(['Material','ShadowMaterial','SpriteMaterial','RawShaderMaterial','ShaderMaterial','PointsMaterial','MeshPhysicalMaterial','MeshStandardMaterial','MeshPhongMaterial','MeshToonMaterial','MeshNormalMaterial','MeshLambertMaterial','MeshDepthMaterial','MeshDistanceMaterial','MeshBasicMaterial','MeshMatcapMaterial','LineDashedMaterial','LineBasicMaterial']);
    for (const material of materials.values()) if (!materialTypes.has(material.type)) reject('invalid model materials');
    for (const texture of textures.values()) if (texture.image&&!images.has(texture.image)) reject('a missing model image');
    const geometryTypes=new Set(['Mesh','SkinnedMesh','InstancedMesh','BatchedMesh','Line','LineLoop','LineSegments','Points','PointCloud']);
    const objectIds=new Set();let meshes=0;
    function node(value,depth=0) {
      if (!record(value)||depth>70||typeof value.uuid!=='string'||!value.uuid||objectIds.has(value.uuid)||typeof value.type!=='string') reject('invalid model objects');
      objectIds.add(value.uuid);
      for (const [key,size] of [['matrix',16],['position',3],['quaternion',4],['scale',3]]) if (present(value[key])&&!vector(value[key],size)) reject('invalid model transforms');
      if (value.geometry) {
        meshes++;
        if(!geometryTypes.has(value.type))reject('an unsupported geometry object');
        if (!geometries.has(value.geometry)) reject('missing model geometry');
        const assigned=Array.isArray(value.material)?value.material:[value.material];
        if (assigned.some(id=>id&&!materials.has(id))) reject('missing model materials');
      }
      if(value.type==='InstancedMesh'){
        const matrix=value.instanceMatrix,color=value.instanceColor;
        if(!Number.isInteger(value.count)||value.count<0||!record(matrix)||!Array.isArray(matrix.array)||matrix.array.length%16||matrix.array.length<value.count*16||matrix.array.length>18000000||!matrix.array.every(finite))reject('invalid model instance matrices');
        if(color&&(!record(color)||!Number.isInteger(color.itemSize)||color.itemSize<1||color.itemSize>16||!Array.isArray(color.array)||color.array.length%color.itemSize||color.array.length<value.count*color.itemSize||!color.array.every(finite)))reject('invalid model instance colors');
      }
      if (value.children!==undefined) {
        if (!Array.isArray(value.children)) reject('invalid model children');
        for (const child of value.children) node(child,depth+1);
      }
    }
    node(model.object);
    if (!meshes) reject('a model without editable geometry');
  }

  function assertBuilder(shape) {
    // Full Builder is one native format. Validate the structures its renderer
    // reads, without translating, filtering or normalizing authored fields.
    if (!record(shape) || !['vessel', 'outline'].includes(shape.mode) ||
        !Array.isArray(shape.profile) || !(shape.profile?.length===9||(shape.profile?.length>9&&(shape.mode==='outline'?shape.profile.length<=32:shape.profile.length===FervorUtensils.presets[shape.startingPreset]?.knots.length))) ||
        !shape.profile.every(value => finite(value) && value >= 0) ||
        !shape.profile.some(value => value > 0)) reject('an invalid Builder profile');
    for (const key of ['height', 'wall', 'base', 'outlineWidth', 'outlineHeight']) {
      if (present(shape[key]) && !positive(shape[key])) reject('invalid Builder dimensions');
    }
    if (present(shape.hollow) && typeof shape.hollow !== 'boolean' ||
        present(shape.crossSection) && !['circle', 'oval', 'rounded-square', 'rounded-rectangle'].includes(shape.crossSection) ||
        present(shape.crossAspect) && !positive(shape.crossAspect)) reject('an invalid Builder cross-section');
    if (shape.mode === 'vessel' && shape.hollow !== false &&
        (shape.profile.some(value => value <= 0) ||
         (shape.base ?? 3) >= (shape.height ?? 80) ||
         (shape.wall ?? 2) >= Math.min(...shape.profile) *
           (['oval', 'rounded-rectangle'].includes(shape.crossSection) ? (shape.crossAspect ?? 1) : 1))) {
      reject('invalid hollow Builder dimensions');
    }
    if (present(shape.profileZ) && (!vector(shape.profileZ, shape.profile.length) || shape.profileZ[0] !== 0 ||
        shape.profileZ.at(-1) !== 1 || !shape.profileZ.every((value, index) =>
          !index || value > shape.profileZ[index - 1] + 1e-6))) reject('an invalid Builder profile spacing');
    if (!list(shape.parts, group => Array.isArray(group) && group.length > 0 && group.every(loop =>
        Array.isArray(loop) && loop.length >= 3 && loop.every(point => vector(point, 2))))) {
      reject('invalid Builder outline parts');
    }
    if (present(shape.anchor) && !vector(shape.anchor, 2)) reject('an invalid Builder outline anchor');
    if (present(shape.source)) {
      const source = shape.source;
      if (!record(source) || !Number.isInteger(source.w) || source.w <= 0 ||
          !Number.isInteger(source.h) || source.h <= 0 || typeof source.gray !== 'string' ||
          source.gray.length !== source.w * source.h ||
          present(source.ink) && (typeof source.ink !== 'string' || source.ink.length !== source.gray.length) ||
          present(source.rgb) && !vector(source.rgb, 3)) reject('an invalid Builder outline source');
    }
    if (shape.marks === null || !list(shape.marks, mark => {
      if (!record(mark) || !record(mark.shape) || !positive(mark.size) ||
          present(mark.height) && !positive(mark.height) ||
          !['rise', 'x', 'y', 'angle'].every(key => finite(mark[key]))) return false;
      const mask = mark.shape;
      return Number.isInteger(mask.width) && mask.width > 0 && Number.isInteger(mask.height) && mask.height > 0 &&
        Array.isArray(mask.rows) && mask.rows.length === mask.height && mask.rows.every(row =>
          Array.isArray(row) && row.length % 2 === 0 && row.every((value, index) =>
            Number.isInteger(value) && value >= 0 && value <= mask.width && (!index || value >= row[index - 1])));
    })) reject('invalid saved Builder emboss geometry');
    if (!list(shape.bands, band => record(band) && typeof band.style === 'string' &&
        finite(band.z) && positive(band.width) && positive(band.pitch) && finite(band.rise))) {
      reject('invalid saved Builder bands');
    }
    if (!list(shape.clay, stroke => record(stroke) && typeof stroke.mode === 'string' &&
        positive(stroke.radius) && finite(stroke.strength) && stroke.strength >= 0 &&
        Array.isArray(stroke.points) && stroke.points.every(point =>
          vector(point, 2) || vector(point, 3)))) reject('invalid saved Builder sculpt strokes');
    if (!list(shape.guides, guide => record(guide) && ['x', 'z'].includes(guide.axis) && finite(guide.value))) {
      reject('invalid saved Builder guides');
    }
    for (const key of ['handleSpan', 'handleReach', 'handleThickness', 'handlePosition', 'handleAngle',
      'lipWidth', 'lipHeight', 'lipBias', 'notchDepth', 'notchWidth', 'pitch', 'relief', 'brush', 'strength', 'spacing']) {
      if (present(shape[key]) && !finite(shape[key])) reject('invalid saved Builder control values');
    }
    for (const key of ['handleStyle', 'handleFit', 'lipStyle', 'texture', 'pattern', 'material', 'customColor']) {
      if (present(shape[key]) && typeof shape[key] !== 'string') reject('invalid saved Builder appearance or detail');
    }
    if (present(shape.fabrication)) {
      const config = shape.fabrication;
      if (!record(config) || typeof config.id !== 'string' || !config.id ||
          window.MoldMaterialGuide?.profiles && !Object.hasOwn(window.MoldMaterialGuide.profiles, config.id) ||
          present(config.loss) && !vector(config.loss, 3) ||
          present(config.envelope) && (!vector(config.envelope, 3) || !config.envelope.every(positive)) ||
          present(config.wall) && !positive(config.wall) || present(config.detail) && !positive(config.detail) ||
          present(config.auto) && typeof config.auto !== 'boolean' ||
          present(config.confirmed) && typeof config.confirmed !== 'boolean' ||
          present(config.basis) && typeof config.basis !== 'string' ||
          present(config.surface) && !record(config.surface)) reject('invalid saved Builder fabrication settings');
    }
  }

  function assertNative(workspace, native) {
    if (!enabled) return native;
    if (!native || typeof native !== 'object' || Array.isArray(native)) reject('an unsupported editable source');
    if (workspace === 'stitch') {
      if (native.app !== 'NOMU Stitch Lab' || present(native.fvWorkspace) && native.fvWorkspace !== 'stitch') {
        reject('a different embroidery workspace');
      }
      if (!native.settings || typeof native.settings !== 'object' || Array.isArray(native.settings) ||
          !['image', 'jef'].includes(native.mode)) reject('an incomplete embroidery source');
      return native;
    }
    if (workspace !== 'mold') reject('the ' + String(workspace || 'unknown') + ' workspace');
    if (native.format === 'fervor-mold-builder') assertBuilder(native.state);
    else if (native.format === 'fervor-mold-json') assertModel(native.model);
    else reject('an unsupported Mold source');
    // Active Builder details, appearance, fabrication, provenance and document
    // IDs are retained exactly. Admission never rewrites the incoming source.
    return native;
  }

  function assertDocument(document) {
    if (!enabled) return document;
    if (!document || typeof document !== 'object') reject('an unsupported document');
    assertNative(document.workspace, document.native);
    if (document.workspace==='mold'&&document.native.format==='fervor-mold-builder'&&document.nativeHistory) {
      if (!window.FervorMold?.validateBuilderHistory) reject('unavailable Builder history validation');
      window.FervorMold.validateBuilderHistory(document.native.state,document.nativeHistory);
    }
    const machine = document.workspace === 'mold' && document.fabrication?.machineProfile;
    if (machine) {
      // The common restore path retains this historical metadata. Check its
      // existing reader contract now, before that path can replace the model.
      const definition = machine.definition;
      if (!Array.isArray(definition) || !['FDM', 'MSLA', 'SLS', 'CNC', 'Laser'].includes(definition[4]) ||
          definition.slice(1, 4).length !== 3 || !definition.slice(1, 4).every((value, index) =>
            Number.isFinite(value) && value <= 5000 && (value > 0 || index === 2 && definition[4] === 'Laser')) ||
          !Number.isFinite(definition[5]) || definition[5] < .005 || definition[5] > 30) reject('invalid saved machine metadata');
    }
    return document;
  }

  function isSupportedDocument(document) {
    try { assertDocument(document); return true; } catch (_) { return false; }
  }

  Object.defineProperty(window, 'FervorMVPAdmission', {
    value: Object.freeze({assertDocument, assertNative, isSupportedDocument}), configurable: false, writable: false
  });
})();
