"""Wire the shared relief picker into both editors in the packaged Studio."""
from pathlib import Path
import vessel_details

ROOT = Path(__file__).resolve().parent


def apply(data):
    def change(old, new):
        nonlocal data
        old = old.encode()
        if data.count(old) != 1:
            raise ValueError('Missing relief source: ' + old[:100].decode())
        data = data.replace(old, new.encode(), 1)

    change("names.push(...symbols);", "symbols.push(['leaf','Leaf'],['drop','Droplet'],['hexagon','Hexagon'],['spark','Four-point star']);names.push(...symbols);")
    change(" if(id==='square')x.fillRect", """ if(id==='leaf'){
   x.beginPath();x.moveTo(35,215);x.quadraticCurveTo(30,61,217,32);x.quadraticCurveTo(214,195,35,215);x.fill();
 }
 if(id==='drop'){
   x.beginPath();x.moveTo(128,19);x.bezierCurveTo(148,61,209,116,209,159);x.bezierCurveTo(209,260,47,260,47,159);x.bezierCurveTo(47,116,108,61,128,19);x.fill();
 }
 if(id==='hexagon')path([[69,27],[187,27],[245,128],[187,229],[69,229],[11,128]],true,true);
 if(id==='spark')path([[128,12],[153,102],[236,128],[153,154],[128,244],[103,154],[20,128],[103,102]],true,true);
 if(id==='square')x.fillRect""")
    change('const visibleNames=[...names.slice(0,8),...symbols];',
           """const symbolIds=['nomu-emblem','nomu','nomu-ring','circle','diamond','leaf','drop','hexagon','spark','arch-single','crescent','oval','triangle','cross','arrow'];
 const patternIds=['waves','herringbone','diamonds','dots','checker','flutes','arch','basket','honeycomb','scales','scallop','reed'];
 const visibleNames=[...symbolIds,...patternIds].map(id=>names.find(([key])=>key===id));""")
    change("label.textContent='Symbols & marks';el.before(label);", "label.hidden=true;")
    change(' return {fonts,names,visibleNames,pattern,legacy,fromLegacy,loadFont,patterns,fontPicker};',
           (ROOT / 'relief-menu.js').read_text() +
           ' return {fonts,names,visibleNames,pattern,legacy,fromLegacy,loadFont,patterns,fontPicker,reliefMenu,bandHeight,patternIds,readReliefImage,uploadPreview};')
    change("placing=false,markKind='text'", "placing=false,wrapArmed=false,markKind='text'")
    change("function selectTool(name){\n    placing=false;", "function selectTool(name){\n    wrapArmed=false;placing=false;")
    change("pane=name;for(const v of ['shape'", "if(name!=='surface')wrapArmed=false;pane=name;for(const v of ['shape'")
    change("id=>{markPattern=id;markKind=nomuVariant(id)?'logo':'pattern';markType();syncMarkDimensions();}",
           "id=>{wrapArmed=false;markPattern=id;markKind='pattern';markType();syncMarkDimensions();syncBuilderRelief();placing=true;reliefStatus('Click the piece to place this relief.');}")
    change("markInputs(p.marks[markIndex]);", "markInputs(p.marks[markIndex]);syncBuilderRelief();")
    change("syncMarks();syncBands();syncClayMove();", "syncMarks();syncBands();syncBuilderRelief();syncClayMove();")
    change("$('band-apply').onclick=()=>{", "function commitBand(){")
    change("say('Wraparound relief updated. Undo is available.');};", "reliefStatus('Wrap placed. Undo is available.');return true;}")
    marker="  $('band-remove').onclick="
    change(marker,(ROOT/'builder-relief.js').read_text()+'\n'+marker)
    change('<option value="dots">Dots</option></select></label><label>Height above base',
           '<option value="dots">Dots</option><option value="dashdot">Dash-dot</option></select></label><label>Height above base')
    change("b.style==='dots'?Math.hypot(dx/(b.w/2),dy):b.style==='dashes'",
           "b.style==='dashdot'?Math.min(Math.hypot((b.period*b.scale/2-dx)/(Math.min(b.w/2,b.period*b.scale*.12)),dy),Math.max(dx/(b.period*b.scale*.25),dy)):b.style==='dots'?Math.hypot(dx/(b.w/2),dy):b.style==='dashes'")
    change("const half=b.style==='dots'?b.w/(2*b.scale):b.period*.32;",
           """if(b.style==='dashdot'){
        for(let j=-Math.ceil(b.count/2);j<=Math.ceil(b.count/2);j++)for(const [offset,half] of [[0,b.period*.25],[.5,Math.min(b.w/(2*b.scale),b.period*.12)]])for(let k=-4;k<=4;k++){
          const v=(j+offset)*b.period+k*half/4;out.add(quant(((v+wrap/2)%wrap+wrap)%wrap-wrap/2));
        }continue;
      }const half=b.style==='dots'?b.w/(2*b.scale):b.period*.32;""")
    change("markKind==='text'?markTextShape():markKind==='logo'", "markKind==='text'?markTextShape():markKind==='image'?uploadShape:markKind==='logo'")
    change("const shape=markKind==='logo'?MoldEmboss.logo(markPattern)", "const shape=markKind==='image'?uploadShape:markKind==='logo'?MoldEmboss.logo(markPattern)")
    change("markKind=m?.kind||'text';markPattern=", "markKind=m?.kind||'text';if(markKind==='image'){uploadShape=m.shape;uploadName=m.pattern;}markPattern=")
    change("m.kind==='pattern'?m.pattern:m.word", "m.kind==='pattern'||m.kind==='image'?m.pattern:m.word")
    change(',Ee("mark").value==="image"&&!R3&&Ee("logo-file").click()', '')
    change('R3=await T5(e),Jl=null,Ee("logo-open").textContent=e.name,Do()',
           'const doc=Ie,mask=await T5(e);if(doc!==Ie)return;R3=mask;Ee("logo-open").textContent=e.name;Ee("mark").value="image";Ee("mark").onchange()')
    change('Ee("mark-row").hidden=s==="typography";', 'Ee("mark-row").hidden=true;')
    change('s==="emboss"&&Ee("mark").value==="text"', 's==="emboss"')
    change('Ee("mark").value="nomu-emblem";Ee("mark").onchange();','Ee("designs").querySelector(\'[data-pattern="circle"]\').click();')
    change('E3=s,Ee("mark").value=["nomu","nomu-emblem","nomu-ring"].includes(s)?s:"pattern",Jl=null,q3(),Do()',
           'E3=s,Ee("mark").value="pattern",Jl=null,Ee("mark").onchange()')
    change('<button data-ms-select="cut">Cut</button><button data-ms-select="typography">Typography</button><button data-ms-select="emboss">Emboss</button>',
           '<button data-ms-select="emboss">Emboss</button><button data-ms-select="typography">Text</button><button data-ms-select="cut">Cut</button>')
    change("button.title='Create a separate mesh copy for further sculpting and cutting. Shape Builder stays available.';",
           "button.title='Add detail and prepare for production';button.setAttribute('aria-description',button.title);")
    change("const q=b.style==='dashdot'", """if(b.style?.startsWith('band-')){
        const v=b.rise*FervorEmbossLibrary.bandHeight(b.style.slice(5),x/b.period,(y-b.z)/b.w+.5);
        high=Math.max(high,v);low=Math.min(low,v);continue;
      }const q=b.style==='dashdot'""")
    change("for(const b of bands){if(horizontal){if(b.style==='solid'", """for(const b of bands){if(b.style?.startsWith('band-')){
        const samples=horizontal?b.count*20:20;
        if(!horizontal||Math.abs(y-b.z)<=b.w*.51)for(let i=0;i<=samples;i++)
          out.add(quant(horizontal?(i/samples-.5)*wrap:b.z+(i/samples-.5)*b.w));
        continue;
      }if(horizontal){if(b.style==='solid'""")
    # The original buttons keep their tool shortcuts and pointer handlers.
    change('<button type="button" id="md-mold-tab"', '<button type="button" id="md-form-tab" aria-controls="md-form-sections" aria-pressed="true">Form</button>'
           '<button type="button" id="md-lip-tab" aria-controls="md-lip-pane" aria-pressed="false">Lip</button><button type="button" id="md-mold-tab"')
    change("sections.append(by('md-mold-tab'), material, by('md-surface-tab'), by('md-handles-tab'));",
           """sections.append(by('md-form-tab'), material, by('md-surface-tab'));
  const parts=document.createElement('div');
  parts.className='md-shape-sections';parts.id='md-form-sections';
  parts.setAttribute('role','group');parts.setAttribute('aria-label','Form settings');
  parts.append(by('md-mold-tab'),by('md-handles-tab'),by('md-lip-tab'));""")
    change("querySelector('.md-tabs').append(sections);","querySelector('.md-tabs').append(sections,parts);")
    start=data.index(b'<div class="md-source" id="md-vessel-details">')
    end=data.index(b'</button>',data.index(b'id="md-open-handles"',start))+len(b'</button>')
    end=data.index(b'</div>',end)+len(b'</div>')
    details=data[start:end].decode().replace('<h3>Vessel details</h3>','<h2>Lip</h2>').replace('id="md-open-handles"','hidden id="md-open-handles"')
    data=data[:start]+data[end:]
    change('<section id="md-handles-pane" hidden>', '<section id="md-lip-pane" hidden>'+details+'</section><section id="md-handles-pane" hidden>')
    change("for(const v of ['shape','handles','print','look','surface'])","for(const v of ['shape','handles','lip','print','look','surface'])")
    change("pressed($('handles-tab'),name==='handles');", """pressed($('form-tab'),['shape','handles','lip'].includes(name));pressed($('lip-tab'),name==='lip');
    pressed($('handles-tab'),name==='handles');""")
    change("$('mold-tab').onclick=$('shape-tab').onclick=", "$('lip-tab').onclick=()=>tab('lip');$('form-tab').onclick=$('mold-tab').onclick=$('shape-tab').onclick=")
    change("$('vessel-details').hidden=!vase||p.hollow===false;", """$('vessel-details').hidden=!vase||p.hollow===false;
    $('lip-tab').disabled=$('vessel-details').hidden;
    $('lip-tab').title=$('lip-tab').disabled?'Lip settings require a hollow vessel.':'';
    if(pane==='lip'&&$('lip-tab').disabled)tab('shape',false);""")
    vessel_details.install(change)
    return data
