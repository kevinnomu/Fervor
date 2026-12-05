"""Extend the packaged Shape Builder's editable vessel details."""
from pathlib import Path


def install(change):
    change('<option value="beaded">Beaded rim</option>', '<option value="beaded">Beaded rim</option>'
           '<option value="chamfer">Chamfered lip</option><option value="bell">Bell lip</option>'
           '<option value="double-bead">Double bead</option><option value="ogee">Ogee lip</option>')
    change('const t=clamp((z-p.height+h)/h,0,1),w=clamp',
           'const t=clamp((z-p.height+h)/h,0,1)**(clamp(Number(p.lipBias)||100,50,200)/100),w=clamp')
    change("return w*(p.lipStyle==='rolled'?", """if(p.lipStyle==='chamfer')return w*t;
    if(p.lipStyle==='bell')return w*t*t*t;
    if(p.lipStyle==='double-bead')return w*Math.sin(2*Math.PI*t)**2;
    if(p.lipStyle==='ogee')return w*(t+.14*Math.sin(2*Math.PI*t));
    return w*(p.lipStyle==='rolled'?""")
    change('<div id="md-lip-controls" hidden>', '<div id="md-lip-tiles" class="md-samples" role="group" aria-label="Lip profiles"></div>'
           '<div id="md-lip-controls" hidden><label class="md-field">Profile bias, % <input id="md-lip-bias" type="number" min="50" max="200" step="5" title="Higher values concentrate the profile toward the rim"></label>')
    change("lipStyle:'none',lipWidth:2,lipHeight:4,", "lipStyle:'none',lipWidth:2,lipHeight:4,lipBias:100,notchDepth:6,")
    change("const detailFields={'lip-width'", "const detailFields={'lip-bias':'lipBias','notch-depth':'notchDepth','notch-width':'notchWidth','lip-width'")
    change("'lipWidth', 'lipHeight', 'pitch',", "'lipWidth', 'lipHeight', 'lipBias', 'notchDepth', 'notchWidth', 'pitch',")
    change("for(const [id,key]of Object.entries(detailFields))$(id).value=p[key];",
           """for(const [id,key]of Object.entries(detailFields))$(id).value=p[key]??({lipBias:100,notchDepth:6})[key];
    for(const tile of $('lip-tiles').children)pressed(tile,tile.dataset.lip===p.lipStyle);
    const notch=details.isNotch(p);
    for(const id of ['handle-span','handle-reach','handle-thickness','handle-position','handle-fit'])if($(id))$(id).closest('label').hidden=notch;
    $('notch-width').parentElement.hidden=!notch;
    if(notch)$('notch-width').value=details.notchWidth(p);
    $('notch-depth').parentElement.hidden=!notch;""")
    change("  $('lip-style').onchange=", (Path(__file__).with_name('lip-previews.js')).read_text()+"\n  $('lip-style').onchange=")
    change("const active=p=>supported(p)&&styles.includes(p.handleStyle);",
           "const isNotch=p=>['notch','notch-pair'].includes(p.handleStyle);\n const active=p=>supported(p)&&(isNotch(p)||styles.includes(p.handleStyle));")
    change("return {finishes,styles,supported,active,tube,", "return {finishes,styles,supported,isNotch,notchWidth,active,tube,")
    change('<option value="beaded">Beaded loop</option></select>', '<option value="beaded">Beaded loop</option><option value="notch">Thumb notch</option><option value="notch-pair">Opposed notches</option></select>')
    tiles = []
    for value, title, profile in [('notch','Thumb notch','M9 18h21q10 24 20 0h23'),('notch-pair','Opposed notches','M5 18h8q8 21 16 0h22q8 21 16 0h10')]:
        tiles.append(f'<button type="button" data-md-handle-choice="{value}" aria-pressed="false"><svg viewBox="0 0 82 62" aria-hidden="true"><path d="{profile}v31H9" fill="currentColor" opacity=".15"/><path d="{profile}" fill="none" stroke="currentColor" stroke-width="3"/></svg><span>{title}</span></button>')
    change('</button></fieldset>\n          <select id="md-handle-style"', '</button>'+''.join(tiles)+'</fieldset>\n          <select id="md-handle-style"')
    change('<div id="md-handle-controls" hidden>', '<div id="md-handle-controls" hidden><label class="md-field" hidden>Notch width, mm <input id="md-notch-width" type="number" min="1" max="140" step=".5"></label><label class="md-field" hidden>Notch depth, mm <input id="md-notch-depth" type="number" min="1" max="35" step=".5"></label>')
    change('<div id="md-handle-options">\n          <p>Choose a profile. The model updates with real attached geometry. Orbit to inspect both attachment points.', '<div id="md-handle-options">\n          <p>Choose a handle to attach or a notch to cut into the rim.')
    change("?'Handle joined to the vessel. Export includes the solid geometry.'", "?(details.isNotch(p)?'Notch cut into the rim. Export includes the cut.':'Handle joined to the vessel. Export includes the solid geometry.')")
    change("function build(api,p,faces,limit=p.height)", """function notchWidth(p){
  const radius=MoldMesh.crossRadius(p,rad(p,p.height),(p.handleAngle||0)*Math.PI/180+Math.PI/2);
  return Number(p.notchWidth)||Math.max(1,Math.round(Math.min(28,radius*.85)*2)/2);
 }
 function notchCutter(api,p,angle){
  const width=notchWidth(p),depth=Number(p.notchDepth)||6;
  if(depth>=p.height-p.base)throw Error('Reduce notch depth to keep it above the base.');
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const sideRadius=MoldMesh.crossRadius(p,rad(p,p.height),a+Math.PI/2);
  if(width>=2*sideRadius)throw Error('Choose a notch width smaller than the rim diameter.');
  const reach=Math.max(...p.profile)+(Number(p.lipWidth)||0)+10;
  const cutter=api.Manifold.cylinder(1,1,1,80);
  try{return cutter.transform([-s*width/2,c*width/2,0,0, 0,0,depth,0, c*reach,s*reach,0,0, 0,0,p.height,1]);}
  finally{cutter.delete();}
 }
 function build(api,p,faces,limit=p.height)""")
    change("angles=p.handleStyle==='double'?", "angles=p.handleStyle==='double'||p.handleStyle==='notch-pair'?")
    change("operand=solid(api,tube(p,a,p.handleStyle==='double'?'vertical':p.handleStyle));next=body.add(operand);",
           """operand=isNotch(p)?notchCutter(api,p,a):solid(api,tube(p,a,p.handleStyle==='double'?'vertical':p.handleStyle));
   next=isNotch(p)?body.subtract(operand):body.add(operand);
   if(isNotch(p)&&body.volume()-next.volume()<1e-6)throw Error('The notch missed the rim. Check its depth and width.');""")
