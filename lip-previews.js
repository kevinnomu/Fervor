// Draw the rim cross-section with the same profile function used for the vessel.
  for(const choice of $('lip-style').options){
    const style=choice.value,button=document.createElement('button');
    button.type='button';button.dataset.lip=style;
    const sample={height:32,hollow:true,lipStyle:style,lipHeight:18,lipWidth:8};
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),profile=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 72 48');svg.setAttribute('aria-hidden','true');
    const points=[];
    for(let j=0;j<=40;j++){
      const z=10+22*j/40;
      points.push((31+MoldMesh.lipOffset(sample,z)*1.8).toFixed(2)+' '+(39-30*j/40).toFixed(2));
    }
    profile.setAttribute('d','M22 39 L'+points.join(' L')+' L22 9 Z');
    svg.append(profile);const label=document.createElement('span');label.textContent=choice.text;
    button.append(svg,label);$('lip-tiles').append(button);
    button.onclick=()=>{if($('lip-style').value!==style){$('lip-style').value=style;$('lip-style').onchange();}};
  }
