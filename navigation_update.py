from pathlib import Path

ROOT = Path(__file__).resolve().parent


def apply(change):
    change("let tool='orbit',pane='shape'", "let tool='shape',pane='shape'")
    change('title="Orbit the model (O)" aria-pressed="true"', 'title="Orbit the model (O)" aria-pressed="false"')
    change('title="Edit points on the canvas (S)" aria-pressed="false"', 'title="Edit points on the canvas (S)" aria-pressed="true"')
    change("setView(false);tab('shape',false);selectTool('orbit');return true;", "setView(false);tab('shape',false);selectTool('shape');return true;")
    change("selectTool(size==null?'shape':'orbit')", "selectTool('shape')")
    change("fabricationOutput();$('printer').onchange();selectTool('orbit');layers=false;", "fabricationOutput();$('printer').onchange();layers=false;")
    change("if(p.source&&p.mode==='outline')selectTool('shape');", "selectTool(external?'orbit':'shape');")
    # Load before both the chat and the existing suite guide's topic registration.
    change('<script data-fv-preview="fv-preview-block-56">', '<script>' + (ROOT/'navigation-help.js').read_text() + '</script>\n<script data-fv-preview="fv-preview-block-56">')
    change("function currentScope(){\n  const active=window.FervorApp?.active();", "window.FervorNavigation.index(allTopics);\n function currentScope(){\n  const active=window.FervorApp?.active();")
    change("const imageStart=node('button','Create image');", """const guide=node('button','Find a setting');
    guide.type='button';guide.className='dc-example';guide.onclick=()=>send('Find a setting');chips.prepend(guide);
    const imageStart=node('button','Create image');""")
    change("if(m.undoToken){const undo=node(", """if(m.navTopic && window.FervorNavigation.target(m.navTopic)){
      const locate=node('button','Show control');locate.type='button';
      locate.onclick=()=>window.FervorNavigation.highlight(m.navTopic);msg.append(document.createElement('br'),locate);
    }if(m.undoToken){const undo=node(""")
    change("const garmentRequest=name==='stitch'", """if(!chosen&&!images.length&&!t.imageMode&&!t.garmentMode){
    const guide=window.FervorNavigation.answer(commandDomain,text,preceding?.navTopic);
    if(guide){
      t.messages.push({role:'user',text},{role:'assistant',...guide});
      t.draft='';input.value='';fileStatus('');t.proposal=null;t.pendingProfile=null;t.materialDialogue=null;
      persist();draw();return;
    }
  }
  const garmentRequest=name==='stitch'""")
    change("button.title='Open design chat · '+shortcut.textContent", "button.title='Ask about tools and settings, even offline · '+shortcut.textContent")
    change("root.append(library);const work=root.querySelector('.bay-work');", "root.append(library);window.FervorNavigation.mountLibrary(library);const work=root.querySelector('.bay-work');")
