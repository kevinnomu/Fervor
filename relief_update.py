"""Wire the shared relief picker into both editors in the packaged Studio."""
from pathlib import Path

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
           """const symbolIds=['circle','diamond','leaf','drop','hexagon','spark','arch-single','crescent','oval','triangle','cross','arrow'];
 const patternIds=['waves','herringbone','diamonds','dots','checker','flutes','arch','basket','honeycomb','scales','scallop','reed'];
 const visibleNames=[...symbolIds,...patternIds].map(id=>names.find(([key])=>key===id));""")
    change("label.textContent='Symbols & marks';el.before(label);", "label.hidden=true;")
    change(' return {fonts,names,visibleNames,pattern,legacy,fromLegacy,loadFont,patterns,fontPicker};',
           (ROOT / 'relief-menu.js').read_text() +
           ' return {fonts,names,visibleNames,pattern,legacy,fromLegacy,loadFont,patterns,fontPicker,reliefMenu,readReliefImage,uploadPreview};')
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
    return data
