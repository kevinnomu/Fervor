"""Check the production catalog against the finish settings consumed by both renderers."""
from pathlib import Path
import subprocess
import unittest

from source_build import Sources

ROOT = Path(__file__).resolve().parents[1]


class MoldFinishes(unittest.TestCase):
    def test_catalog_and_processes(self):
        subprocess.run(['node', '-e', """
          const assert = require('node:assert/strict');
          global.window = global;
          global.MoldBuilderDetails = {finishes:{}};
          require('./studio/modules/mold-material-guide.js');
          require('./studio/modules/mold-look.js');
          require('node:vm').runInThisContext(require('node:fs').readFileSync(0, 'utf8'));
          const finish = (key, pitch, texture) => MoldSurface.settings(key, pitch, texture);
          for (const key of Object.keys(MoldLook.presets)) {
            assert.equal(MoldLook.presets[key].finishName, key);
            assert(Object.values(finish(key)).flat().every(Number.isFinite), key);
          }
          assert.equal(finish('fp_pla', .12).layers[0], .12);
          assert.equal(finish('fp_sls', .12).layers[0], 0);
          assert(finish('fp_resin').layers[0] < finish('fp_pla').layers[0]);
          assert(finish('fp_stoneware_body_natural_none').layers[1] >
                 finish('fp_stoneware_body_natural_clearGloss').layers[1]);
          assert(finish('fp_stoneware_body_charcoal_none').layers[1] < .015);
          assert.equal(finish('fp_porcelain_body_natural_clearGloss').layers[0], 0);
          assert.equal(MoldMaterialGuide.defaultSurface('stoneware').glaze,'clearGloss');
          assert.equal(MoldLook.finishKey(MoldMaterialGuide.select('stoneware')),'fp_stoneware_body_natural_clearGloss');
          assert.deepEqual(MoldMaterialGuide.glazeKeys('stoneware').slice(0,4),['clearGloss','clearSatin','clearMatte','rustCream']);
          assert(MoldMaterialGuide.tonGlazes('porcelain').includes('matteWhite'));
          assert.equal(MoldMaterialGuide.glazeSheen('matteWhite'),'Matte');
          for(const id of MoldMaterialGuide.ceramicIds){for(const body of MoldMaterialGuide.bodyKeys(id)){for(const glaze of MoldMaterialGuide.glazeKeys(id)){const c=MoldMaterialGuide.normalize({id,surface:{body,glaze}});const key=MoldLook.finishKey(c);assert(MoldLook.presets[key],key);assert.deepEqual(MoldLook.selectFinish(key,c).surface,{body,glaze});}}}
          assert.equal(finish('fp_stoneware_body_natural_rustCream').optics[1],2);
          const authored='fp_stoneware_body_speckledStoneware_white';
          const a=MoldLook.presets[authored];
          const mock={traverse(fn){fn({isMesh:true});}};
          const mat={color:{getHexString:()=>a.color.slice(1)},roughness:a.roughness,metalness:a.metalness,userData:{moldSurface:{finishName:authored}}};
          assert.equal(MoldLook.material(mock,()=>mat).preset,authored);
          assert.equal(MoldLook.finishKey(MoldMaterialGuide.select('stoneware',{id:'stoneware',surface:{body:'natural',glaze:'none'}})),'fp_stoneware_body_natural_none');
          assert(MoldMaterialGuide.bodyKeys('porcelain').includes('highWhite'));
          assert(MoldMaterialGuide.bodyKeys('porcelain').includes('strengthened'));
          assert(!MoldMaterialGuide.bodyKeys('stoneware').includes('highWhite'));
          assert.equal(MoldLook.presets.fp_porcelain_body_highWhite_clearGloss.color,'#f7f6f2');
          assert.equal(finish('fp_stoneware_body_speckledStoneware_clearGloss').optics[0],1);
          assert.equal(finish('fp_stoneware_body_speckledStoneware_black').optics[0],0);
          for(const metal of ['fp_steel', 'steel', 'fp_steel_polished'])
            assert.deepEqual(finish(metal).layers.slice(0,2), [0,0]);
          for(const {id,finish:base} of Object.values(MoldMaterialGuide.profiles)){
            const surface=MoldLook.presets[base];
            assert(Number.isFinite(surface.roughness) && surface.roughness>0 && surface.roughness<=1,id);
            const pigment=MoldLook.presets[base+'_pigment_black'];
            if(pigment)assert.equal(pigment.roughness,surface.roughness,id);
          }
          const rough=id=>MoldLook.presets['fp_'+id].roughness;
          assert(rough('petg')<rough('pla') && rough('pla')<rough('cf'));
          assert(rough('lpbfSteel')>rough('steel'));
          assert(rough('gold')<rough('bronze') && rough('bronze')<rough('aluminum'));
          assert.equal(MoldLook.presets.fp_gold.color,'#ffd891');
          assert(finish('fp_gold').layers[3]<finish('fp_bronze').layers[3]);
          assert(finish('fp_aluminum').finish[0]>finish('fp_gold').finish[0]);
          assert(finish('fp_wood').finish[1]<0);
          assert(rough('glassPate')>rough('glassBlown'));
          const field=key=>finish(key).character[0];
          assert.equal(field('fp_steel_matte'),field('fp_lpbfSteel'));
          assert.notEqual(field('fp_steel_matte'),field('fp_steel_polished'));
          assert(finish('fp_steel_matte').layers[3]>finish('fp_steel_polished').layers[3]);
          assert(finish('fp_stoneware_body_natural_none').layers[3]>
                 finish('fp_porcelain_body_natural_clearGloss').layers[3]);
          const keys=['fp_pla','fp_stoneware','fp_sls','fp_glassPate','fp_steel_satin','fp_cf','fp_metalFilled'];
          assert.equal(new Set(keys.map(field)).size,keys.length);
          assert(finish('fp_stoneware_body_natural_celadon').character[2]);
          assert.equal(finish('fp_steel_polished').character[2],0);
          const pvd='fp_steel_black_pvd';
          assert.equal(MoldMaterialGuide.profileForFinish(pvd),'steel');
          assert(MoldLook.policy(MoldMaterialGuide.select('steel')).keys.includes(pvd));
          assert(!MoldLook.policy(MoldMaterialGuide.select('titanium')).keys.includes(pvd));
          assert.equal(MoldLook.names[pvd],'Satin black PVD');
          assert.deepEqual(finish(pvd).layers.slice(0,2),[0,0]);
          assert(finish(pvd).layers[3]>0 && finish(pvd).layers[3]<finish('fp_steel_matte').layers[3]);
          assert(finish('fp_glassBlown_glass_clear').character[3]);
          assert.equal(finish('fp_pla').character[3],0);
          require('./studio/mold/wood-grain.js');
          // Reproduce Three's per-material program cache, including the uniform
          // objects captured on first compilation of a program variant.
          const programs=new Map();
          const material={isMaterial:true,userData:{},onBeforeCompile(){},
            customProgramCacheKey(){return 'standard';},dispose(){programs.clear();}};
          function draw(key) {
            MoldLook.setOptics(material,{...MoldLook.presets[key],woodSeed:12});
            const id=material.customProgramCacheKey();
            if(!programs.has(id)){
              const shader={uniforms:{},vertexShader:'',fragmentShader:''};
              material.onBeforeCompile(shader);
              programs.set(id,shader.uniforms);
            }
            return programs.get(id);
          }
          assert.equal(draw('fp_stoneware_body_natural_none').fvLayers.value[0],1);
          draw('walnut');
          assert.equal(draw('fp_steel').fvLayers.value[0],0);
          assert.equal(draw('fp_pla').fvLayers.value[0],.20);
          draw('maple');
          assert.equal(draw('fp_porcelain_body_natural_clearGloss').fvLayers.value[0],0);
          assert.equal(finish('fp_porcelain_body_natural_speckled').optics[0], 1);
          assert.equal(finish('fp_porcelain_body_natural_clearGloss').optics[0], 0);
          assert(finish('fp_steel_satin').finish[0] > finish('fp_steel_matte').finish[0]);
          assert(finish('fp_glassPrint').layers[0] > finish('fp_pla').layers[0]);
          assert(finish('fp_pla', .2, 'linen').detail[1] > 0);
        """], cwd=ROOT, check=True, text=True,
            input=Sources(ROOT).render('studio/mold/material-surface.js'))

    def test_material_repair(self):
        subprocess.run(['node', '-e', """
          const assert=require('node:assert/strict');
          global.window=global;global.addEventListener=()=>{};
          global.MoldBuilderDetails={finishes:{}};
          require('./studio/modules/mold-material-guide.js');
          require('./studio/modules/mold-look.js');
          require('node:vm').runInThisContext(require('node:fs').readFileSync(0,'utf8'));
          const M=MoldMaterialGuide,P=FervorMaterialPicker;
          const s={mode:'vessel',hollow:true,profile:Array(9).fill(25),height:80,wall:2,base:3};
          const mesh={radiusAt:()=>25};
          const g=P.materialGeometry(s,[50,50,80],mesh),c=M.select('stoneware');
          assert.equal(P.materialCompatibility(s,'stoneware',g,c,M,null).level,'blocked');
          const repair=P.planMaterialRepair(s,'stoneware',g,c,M,null,mesh);
          assert.deepEqual(repair.changes,{wall:4,base:4});
          assert.equal(repair.after.level,'review');assert.equal(s.wall,2);
          assert.equal(P.planMaterialRepair(s,'stoneware',g,{...c,envelope:[20,20,20]},M,null,mesh),null);
          assert.equal(P.planMaterialRepair(s,'stoneware',{...g,decorated:true},c,M,null,mesh),null);
          assert.equal(P.planMaterialRepair(s,'stoneware',{...g,vessel:false},c,M,null,mesh),null);
        """], cwd=ROOT, check=True, text=True,
            input=Sources(ROOT).render('studio/modules/shape-materials.js'))
