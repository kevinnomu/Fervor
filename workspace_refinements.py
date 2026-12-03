from pathlib import Path


def apply(change):
    change("const b=button('',()=>{family=item.id;searchValue='';by('md-mat-search').value='';drawFamilies();drawProfiles();},'md-mat-family');", """const b=button('',()=>{
    const s=state();if(!s)return;
    const current=profileId(s);
    const representative={ceramic:'stoneware',glass:'glassKiln',metal:'bronze',polymer:'pla',composite:'wood',concept:'concept:enamelNavy'};
    family=item.id;searchValue='';by('md-mat-search').value='';
    drawFamilies();choose(item.ids.includes(current)?current:representative[item.id]);drawProfiles();
   },'md-mat-family');""")
    change("function canPreview(s,id){return !s.fabrication||s.fabrication.id===id;}", "function canPreview(s,id){return id!=='concept:custom'||L.policy(s.fabrication).tint;}")
    change("adapter().setPreviewFinish(key);", "adapter().setPreviewFinish(key,!!s.fabrication&&s.fabrication.id!==selectedId);")
    change("function setPreviewFinish(key){","function setPreviewFinish(key,appearanceOnly=false){")
    change("function setStudioPreviewFinish(key){","function setStudioPreviewFinish(key,appearanceOnly=false){")
    change("||!policy.keys.includes(key))throw Error('Choose a finish available for this material.');",
           "||(!appearanceOnly&&!policy.keys.includes(key)))throw Error('Choose a finish available for this material.');",2)
    change("const config=p.fabrication?MoldLook.selectFinish(key,p.fabrication):null;",
           "const config=appearanceOnly?p.fabrication:p.fabrication?MoldLook.selectFinish(key,p.fabrication):null;")
    change("if(previous){setFabricationProfile(MoldLook.selectFinish(key,previous),false,patch);}","if(previous&&!appearanceOnly){setFabricationProfile(MoldLook.selectFinish(key,previous),false,patch);}")
    change("mode.textContent=s.fabrication?'Assigned for making':'Preview only';", "mode.textContent=s.fabrication?.id===actual?'Assigned for making':'Preview only';")
    change("const centers=Array.from({length:n+1},(_,i)=>{","const sweepFraction=i=>{const u=i/n;return u*u*(3-2*u);};\n  const centers=Array.from({length:n+1},(_,i)=>{")
    change("const t=i/n,b=Math.sin(Math.PI*t),v=Math.cos(Math.PI*t),z=horizontal", "const t=sweepFraction(i),b=Math.sin(Math.PI*t),v=Math.cos(Math.PI*t),z=horizontal")
    change("const t=i/n,a=tau*j/k+(style==='twist'", "const t=sweepFraction(i),a=tau*j/k+(style==='twist'")
    change("const rings=centers.map((c,i)=>{", (Path(__file__).parent/'handle-roots.js').read_text()+"\n  const rings=centers.map((c,i)=>{")
    change("return c.map((x,q)=>x+r*Math.cos(a)*normal[q]+s*Math.sin(a)*binormal[q]);", """const point=c.map((x,q)=>x+r*Math.cos(a)*normal[q]+s*Math.sin(a)*binormal[q]);
    return fitRoot(point,c,i);""")
    change("const faces=[];for(let j=0;j<k;j++)faces.push([centers[0],rings[0][(j+1)%k],rings[0][j]]);","const faces=[];capRoot(0,faces,rings[0]);")
    change("for(let j=0;j<k;j++)faces.push([centers[n],rings[n][j],rings[n][(j+1)%k]]);return faces;","capRoot(n,faces,rings[n]);return faces;")

    for var,original in [('saved','saved.profile?.length===9'),('state','state.profile?.length!==9'),('shape','shape.profile.length !== 9')]:
        valid=f"({var}.profile?.length===9||({var}.profile?.length>9&&({var}.mode==='outline'?{var}.profile.length<=32:{var}.profile.length===FervorUtensils.presets[{var}.startingPreset]?.knots.length)))"
        change(original,valid if var=='saved' else '!'+valid)
    change("vector(shape.profileZ, 9)", "vector(shape.profileZ, shape.profile.length)")
    change("shape.profileZ[8] !== 1","shape.profileZ.at(-1) !== 1")
    change("i===0||i===8?0:.5","i===0||i===p.profile.length-1?0:.5",2)
