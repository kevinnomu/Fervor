// Resolve the catalog when a finish is selected, including in an offline preview.
window.MoldSurface = ((settings) => {
  // Both render paths sample the same anchored 3D field. Suppress frequencies
  // smaller than a pixel before differentiating the relief to avoid moiré.
  const glsl = `
uniform vec4 fvLayers, fvCharacter;
uniform vec2 fvFinish;
uniform vec3 fvDetail, fvOptics;
float fvHash(vec3 v) {
  vec3 p = fract(v * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x+p.y)*p.z);
}
float fvNoise(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 x=vec2(1.,0.);
  return mix(mix(mix(fvHash(i),fvHash(i+x.xyy),f.x),mix(fvHash(i+x.yxy),fvHash(i+x.xxy),f.x),f.y),
             mix(mix(fvHash(i+x.yyx),fvHash(i+x.xyx),f.x),mix(fvHash(i+x.yxx),fvHash(i+1.),f.x),f.y),f.z)-.5;
}
float fvGrain(vec3 p,float size,float stretch,vec3 footprint) {
  vec3 frequency=vec3(1./stretch,1.,1./stretch)/size;
  vec3 w=footprint*frequency;
  // Rotate after directional stretching so individual grains have no visible
  // grid alignment while brushing and deposited layers keep their direction.
  const mat3 frame=mat3(0.,.8,.6, .8,-.36,.48, .6,.48,-.64);
  return fvNoise(frame*(p*frequency))*(1.-smoothstep(.34,.95,length(w)));
}
// All fields are fixed to the object. Filtering before the nonlinear profiles
// removes subpixel pits, inclusions and scratches as the camera pulls back.
float fvStructure(vec3 p,float size,float stretch,vec3 footprint,float kind) {
  float n=fvGrain(p,size,stretch,footprint);
  if(kind<.5)return n;
  float other=fvGrain(p.zxy+vec3(7.1,3.7,9.2),size*1.7,1.,footprint.zxy);
  if(kind<2.5){
    // Resolve the finer tooth up close. Larger pores and grain clusters remain
    // in the field when the finer structure falls below the pixel footprint.
    float tooth=fvGrain(p+vec3(3.1,9.7,1.8),size*.37,1.,footprint);
    if(kind<1.5)return .32*n-.60*smoothstep(.09,.36,-n)+.29*other+.095*tooth;
    return .69*smoothstep(-.04,.37,n)+.34*other+.13*tooth;
  }
  if(kind<3.5)return min(abs(n),abs(other)) * 2.4; // irregular frit boundaries
  if(kind<4.5)return -smoothstep(.06,.31,n)*smoothstep(-.22,.19,other); // short brushing scratches
  if(kind<5.5)return smoothstep(.06,.37,fvGrain(p,size,2.4,footprint))*smoothstep(-.21,.16,other);
  if(kind<6.5)return n*.35+smoothstep(.12,.30,other)*.7; // mineral inclusions
  if(kind<7.5)return -smoothstep(.09,.32,-n)*(.5+other); // pores between modeled creases
  return .55*n+.45*fvGrain(p.yzx,size,stretch,footprint.yzx); // intertwining fibres
}
float fvRecess(vec3 dx,vec3 dy,vec3 nx,vec3 ny){
  float xx=dot(dx,dx), yy=dot(dy,dy), xy=dot(dx,dy);
  float trace=yy*dot(nx,dx)+xx*dot(ny,dy)-xy*(dot(nx,dy)+dot(ny,dx));
  return smoothstep(.025,.55,-trace/max(xx*yy-xy*xy,1.e-10));
}
vec3 fvGlaze(vec3 color,float recess){
  return color*mix(vec3(1.),clamp(color,0.,1.),.25*fvCharacter.z*recess);
}
float fvOpacity(float base,float facing){
  // Approximate the greater path length through tinted glass at grazing angles.
  return mix(base,1.-pow(max(1.-base,0.),1./max(abs(facing),.24)),fvCharacter.w);
}
// Differentiate the layer profile analytically so highlights stay continuous
// across GPU pixel quads when a layer is only a few pixels high.
float fvLayerSlope(float y,float pixelHeight) {
  float pitch=max(.001,fvLayers.x);
  return -fvLayers.y*(6.2831853/pitch)*sin(6.2831853*y/pitch)
         *(1.-smoothstep(.22,.50,pixelHeight/pitch));
}
vec2 fvRelief(vec3 p,vec3 footprint) {
  float grain=fvStructure(p,fvLayers.z,fvFinish.x,footprint,fvCharacter.x);
  float detail=fvDetail.y>0.?fvStructure(p+vec3(2.7),fvDetail.x,fvDetail.z,footprint,fvCharacter.y):0.;
  return vec2(fvLayers.w*grain+fvDetail.y*detail,grain*fvFinish.y);
}
// Extended studio lights give reflective finishes a readable middle tone.
// The upright key and opposite fill follow the light around the vessel.
float fvStudioReflection(vec3 ray, vec3 key, float rough, float power){
  vec2 horizontal=key.xz+vec2(.0001,0.);
  horizontal=normalize(horizontal);
  vec3 front=vec3(horizontal.x,0.,horizontal.y);
  vec3 side=vec3(front.z,0.,-front.x);
  float blur=.08+.68*rough;
  float across=dot(ray,side), toward=dot(ray,front);
  float panel=(1.-smoothstep(.08,.30+blur,abs(across)))
    *smoothstep(.15,.65,toward)*(1.-smoothstep(.45,.70+blur,abs(ray.y-key.y*.38)));
  float bounce=smoothstep(-.22,.48,dot(ray,normalize(side-.55*front)))
    *(.7+.3*ray.y);
  float rim=pow(max(0.,dot(ray,normalize(-side-.52*front+vec3(0.,.22,0.)))),mix(14.,3.,rough));
  float overhead=smoothstep(-.45,.84,ray.y);
  return .025+.095*bounce+.085*overhead+.19*rim+power*panel*(.57-.26*rough);
}
vec3 fvSurface(vec3 p,vec3 footprint) {
  vec2 relief=fvRelief(p,footprint);
  float flecks=0.;
  if(fvOptics.x>.5){
    float inclusions=fvGrain(p,.31,1.,footprint);
    float fine=smoothstep(.16,.30,inclusions)*smoothstep(-.21,.01,fvGrain(p,1.37,1.,footprint));
    float coarse=smoothstep(.20,.35,fvGrain(p+vec3(4.3,8.2,1.4),.72,1.,footprint));
    flecks=max(fine,.8*coarse);
  }
  float pooling=0.;
  if(fvOptics.y+fvOptics.z>.5)pooling=fvGrain(p,2.8,1.,footprint)+.45*fvGrain(p,.83,1.,footprint);
  return vec3(relief.x, relief.y-.57*flecks, pooling);
}
vec3 fvColor(vec3 s){
  if(fvOptics.y>1.5){
    float transition=smoothstep(-.19,.18,s.z);
    return (1.+s.y)*mix(vec3(.65,.43,.29),vec3(1.22,1.28,1.38),transition);
  }
  return vec3(1.+s.y)+s.z*(fvOptics.y*vec3(.34,.19,-.19)+fvOptics.z*vec3(.08,.15,.12));
}`;
  const bound = new WeakMap();
  function clear(material) {
    const previous = bound.get(material);
    if (previous) {
      // Three caches the compiled program and its uniform objects per material.
      // Release those bindings before a different finish installs its own hook.
      material.dispose();
      material.onBeforeCompile = previous.compile;
      material.customProgramCacheKey = previous.cache;
      material.needsUpdate = true;
      bound.delete(material);
    }
    delete material.userData.moldSurface;
  }
  function apply(material, patch) {
    const { finishName, layerPitch, surfaceTexture } = patch;
    if (!finishName || patch.wood) {
      clear(material);
      return;
    }
    const current = bound.get(material);
    if (
      current &&
      current.key === finishName &&
      current.pitch === layerPitch &&
      current.texture === surfaceTexture
    )
      return;
    const values = settings(finishName, layerPitch, surfaceTexture);
    material.userData.moldSurface = { finishName, layerPitch, surfaceTexture };
    if (current) {
      Object.assign(current, { key: finishName, pitch: layerPitch, texture: surfaceTexture });
      for (const name of Object.keys(values)) current.uniforms[name].value = values[name];
      return;
    }
    const uniforms = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [name, { value }])
    );
    const compile = material.onBeforeCompile,
      cache = material.customProgramCacheKey;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, {
        fvLayers: uniforms.layers,
        fvFinish: uniforms.finish,
        fvDetail: uniforms.detail,
        fvOptics: uniforms.optics,
        fvCharacter: uniforms.character
      });
      shader.vertexShader =
        'varying vec3 fvPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfvPoint=position;'
        );
      shader.fragmentShader =
        'varying vec3 fvPoint;\n' +
        glsl +
        '\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\nvec3 finishSample=fvSurface(fvPoint,fwidth(fvPoint));diffuseColor.rgb*=fvColor(finishSample);'
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+finishSample.z*(.12*fvOptics.y+.04*fvOptics.z),.04,1.);'
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          diffuseColor.rgb=fvGlaze(diffuseColor.rgb,fvRecess(dx,dy,dFdx(normal),dFdy(normal)));
          diffuseColor.a=fvOpacity(diffuseColor.a,dot(normal,normalize(vViewPosition)));
          vec3 u=cross(dy,normal), v=cross(normal,dx);
          float det=dot(dx,u);
          float slope=fvLayerSlope(fvPoint.y,fwidth(fvPoint.y));
          vec3 px=dFdx(fvPoint), py=dFdy(fvPoint), footprint=abs(px)+abs(py);
          vec2 grad=2.*(vec2(fvRelief(fvPoint+.5*px,footprint).x,
                             fvRelief(fvPoint+.5*py,footprint).x)-finishSample.xx)
                    +slope*vec2(px.y,py.y);
          if(abs(det)>1.e-10)normal=normalize(normal-(u*grad.x+v*grad.y)/det);`
          )
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          if(metalnessFactor>0.){
            vec3 reflected=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
            vec3 key=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
            vec3 tint=mix(diffuseColor.rgb,vec3(1.),pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),5.));
            reflectedLight.indirectSpecular+=metalnessFactor*tint*fvStudioReflection(reflected,key,
                roughnessFactor,dot(directionalLights[0].color,vec3(.2126,.7152,.0722))*.38);
          }
          #endif`
          );
    };
    material.customProgramCacheKey = () => cache.call(material) + '-mold-surface-v4';
    bound.set(material, {
      compile,
      cache,
      uniforms,
      key: finishName,
      pitch: layerPitch,
      texture: surfaceTexture
    });
    material.needsUpdate = true;
  }
  return { settings, glsl, apply, clear };
})({{FV:module:studio/mold/finish-settings.js}}(() => window.MoldMaterialGuide));
