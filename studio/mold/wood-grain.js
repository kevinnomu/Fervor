// Sample the stock in object space. A cut through the ends shows rings while a
// cut along the board exposes long fibres, even on a mesh without UV coordinates.
window.FervorWood = (() => {
  const species = { maple: 1, oak: 2, walnut: 3 };
  const glsl = `
float fvWoodHash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float fvWoodNoise(vec3 p){
 vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(mix(fvWoodHash(i),fvWoodHash(i+vec3(1,0,0)),u.x),
                mix(fvWoodHash(i+vec3(0,1,0)),fvWoodHash(i+vec3(1,1,0)),u.x),u.y),
            mix(mix(fvWoodHash(i+vec3(0,0,1)),fvWoodHash(i+vec3(1,0,1)),u.x),
                mix(fvWoodHash(i+vec3(0,1,1)),fvWoodHash(i+vec3(1,1,1)),u.x),u.y),u.z);
}
// An offset and a slight change in sawing angle select a different piece of stock.
float fvWood(vec3 p,float kind,float seed){
 float oak=1.-step(.4,abs(kind-2.)),walnut=step(2.5,kind);
 vec3 offset=vec3(fvWoodHash(vec3(seed,kind,2.)),fvWoodHash(vec3(seed,kind,7.)),fvWoodHash(vec3(seed,kind,9.)));
 p+=offset*45.;
 p.xz+=(offset.xz-.5)*p.y*.28;
 vec2 q=p.xz-vec2(12.,22.);
 float sweep=fvWoodNoise(p*vec3(.039,.016,.037));
 q+=vec2(6.*sweep,3.2*sin(.046*p.y+4.*offset.y)) + 1.4*(fvWoodNoise(p*.077)-.5);
 float radius=length(q*vec2(.83,1.12));
 float band=radius*(.31+.08*oak-.04*walnut)+.66*sin(radius*.37)+1.3*sweep;
 float latewood=smoothstep(.58,.96,.5+.5*cos(band*6.28318));
 vec3 fibrePoint=vec3(q.x*2.7,p.y*.19,q.y*2.7);
 float fibres=fvWoodNoise(fibrePoint);
 float flecks=fvWoodNoise(fibrePoint*vec3(1.9,2.4,1.9));
 float pores=smoothstep(.61,.88,fibres)*(.10+.36*oak+.14*walnut);
 float rays=smoothstep(.64,.87,fvWoodNoise(vec3(q.x*1.6,p.y*.31,q.y*.16)));
 float broad=fvWoodNoise(vec3(q*.12,p.y*.028));
 return 1.06-(.12+.16*oak+.10*walnut)*latewood-pores+.38*(broad-.5)+(.24+.06*walnut)*(fibres-.5)+.17*(flecks-.5)+oak*.19*rays;
}`;
  const bound = new WeakMap();
  function newSeed() {
    return crypto.getRandomValues(new Uint16Array(1))[0] / 128;
  }
  function seedFor(id) {
    let hash = 2166136261;
    for (const ch of String(id || 'wood')) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
    return (hash & 65535) / 128;
  }
  function apply(m, kind, seed = m?.userData?.woodSeed ?? seedFor(m?.uuid)) {
    if (!m?.isMaterial) return;
    kind = species[kind] ? kind : null;
    const old = bound.get(m);
    if (old && old.kind === kind) {
      old.uniform.value = seed;
      m.userData.woodSeed = seed;
      return;
    }
    if (old) m.dispose();
    if (!kind) {
      delete m.userData.fervorWood;
      if (old) {
        m.onBeforeCompile = old.compile;
        m.customProgramCacheKey = old.cache;
        bound.delete(m);
        m.needsUpdate = true;
      }
      return;
    }
    const compile = old?.compile || m.onBeforeCompile,
      cache = old?.cache || m.customProgramCacheKey;
    const uniform = { value: seed };
    m.userData.fervorWood = kind;
    m.userData.woodSeed = seed;
    m.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.vertexShader =
        'varying vec3 fvTimberPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfvTimberPoint=position;'
        );
      shader.uniforms.fvWoodSeed = uniform;
      shader.fragmentShader =
        'uniform float fvWoodSeed; varying vec3 fvTimberPoint;\n' +
        glsl +
        '\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\nfloat timber=fvWood(fvTimberPoint,' +
              species[kind] +
              '. ,fvWoodSeed);diffuseColor.rgb*=timber;'
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(1.-timber)*.26,.08,1.);'
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
      vec3 timberDx=dFdx(-vViewPosition),timberDy=dFdy(-vViewPosition);
      vec3 timberU=cross(timberDy,normal),timberV=cross(normal,timberDx);
      float timberDet=dot(timberDx,timberU);
      if(abs(timberDet)>1e-8)normal=normalize(normal-.15*(dFdx(timber)*timberU+dFdy(timber)*timberV)/timberDet);`
          );
    };
    m.customProgramCacheKey = () => cache.call(m) + '-fervor-wood-' + kind;
    bound.set(m, { kind, uniform, compile, cache });
    m.needsUpdate = true;
  }
  function restore(root) {
    root.traverse((o) => {
      if (o.isMesh)
        for (const m of [].concat(o.material || [])) {
          const key =
            m.userData.fervorWood ||
            Object.keys(species).find(
              (k) =>
                m.color?.getHexString() === MoldLook.presets[k].color.slice(1) &&
                m.roughness === MoldLook.presets[k].roughness
            );
          if (m.userData.moldSurface) MoldSurface.apply(m, m.userData.moldSurface);
          else if (key) apply(m, key);
          else {
            const finish = window.MoldLook?.finishKey(root.userData?.fervorFabrication);
            const preset = window.MoldLook?.presets[finish];
            if (
              preset &&
              m.color &&
              Math.abs(m.roughness - preset.roughness) < 0.015 &&
              Math.abs(m.metalness - preset.metalness) < 0.015
            )
              MoldSurface.apply(m, preset);
          }
        }
    });
  }
  return { species, glsl, apply, restore, newSeed, seedFor };
})();
