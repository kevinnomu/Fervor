/* Shared commands, workspace metadata and observable local-save state. */
(()=>{'use strict';
 const studios=Object.freeze({bay:{label:'Bay',purpose:'Your saved projects'},vector:{label:'Bay · Vector',purpose:'Vector design within Bay'},stitch:{label:'Stitch',purpose:'Embroidery & digitization'},screen:{label:'Print',purpose:'Garment printing'},pattern:{label:'Pattern',purpose:'Textile construction'},mold:{label:'Mold',purpose:'3D design & fabrication'},laser:{label:'Laser',purpose:'Cutting & engraving'}});
 const adapters=new Map(),states=new Map(),commands=new Map(),running=new Map();
 const projectCommands=new Set(['save','export','archive','clientPreview','objectEngine','fabricationCheck','rename','undo','redo','share']);
 const family=k=>k==='screen'?'stitch':k;
 const stateKey=(kind,id)=>family(kind)+':'+(id||adapters.get(kind)?.id?.()||'new');
 function state(kind,id){const key=stateKey(kind,id);if(!states.has(key))states.set(key,{revision:0,saved:0,pending:0,error:null});return states.get(key);}
 function publish(){window.dispatchEvent(new Event('fervor:save-state'));}
 function dirty(kind,id){window.FervorDriveSync?.edited(kind,id);const s=state(kind,id);s.revision++;s.error=null;publish();}
 function track(kind,promise,id){const k=stateKey(kind,id),fresh=family(kind)+':new';if(k!==fresh&&states.has(fresh)){if(!states.has(k))states.set(k,states.get(fresh));states.delete(fresh);}const s=state(kind,id),revision=s.revision;s.pending++;s.error=null;publish();return Promise.resolve(promise).then(value=>{if(value===null)throw Error('This project is in Recently Deleted. Restore it before saving.');if(value!==false)s.saved=Math.max(s.saved,revision);return value;}).catch(e=>{s.error=e?.message||String(e);throw e;}).finally(()=>{s.pending--;publish();});}
 function reset(kind,id){const k=stateKey(kind,id),s=states.get(k);if(!s?.pending){states.delete(k);publish();}}
 function status(kind,id){const s=state(kind,id);return {status:s.error?'error':s.pending?'saving':s.saved<s.revision?'dirty':'saved',message:s.error,pending:s.pending,revision:s.revision};}
 function active(){if(window.FervorCompose?.active)return 'compose';if(document.getElementById('fervor-home')?.classList.contains('fv-arcade-active')&&!document.getElementById('fervor-home').hidden)return 'arcade';if(window.FervorArtPuzzle?.active())return 'puzzle';const art=document.getElementById('fv-art-viewer');if(art&&!art.hidden&&art.getClientRects().length)return 'art';if(document.body.classList.contains('fervor-home-open'))return 'home';if(window.FervorFabrication?.active)return window.FervorFabrication.kind;if(window.FervorScreen?.active)return 'screen';if(window.FervorVector?.active)return 'vector';if(document.getElementById('fv-mold')?.open)return 'mold';if(window.FervorBay?.active)return 'bay';return 'stitch';}
 function register(kind,adapter){if(!studios[kind])throw Error('Unknown workspace: '+kind);adapters.set(kind,Object.freeze(adapter));}
 async function flush(kind=active()){const a=adapters.get(kind);if(a?.flush)await a.flush();}
 async function flushAll(){const seen=new Set();for(const [kind,a]of adapters){if(seen.has(a.flush)||!a.flush)continue;seen.add(a.flush);await a.flush();}}
 function define(name,run){if(commands.has(name))throw Error('Duplicate application command: '+name);commands.set(name,run);}
 function canExecute(name,kind=active()){if(window.FervorMVP?.enabled&&(!['home','bay','stitch','mold'].includes(kind)||!['save','export','home','help','open','new','rename','undo','redo','history','exportAll','inspector','objectEngine','fabricationCheck','examples'].includes(name)))return false;return kind!=='mold'||!window.FervorMold?.isStarting||!projectCommands.has(name);}
 function execute(name,options={}){const run=commands.get(name);if(!run)return Promise.reject(Error('Unknown command: '+name));const kind=options.workspace||active();if(!canExecute(name,kind))return Promise.reject(Error(window.FervorMVP?.enabled?(kind==='mold'&&window.FervorMold?.isStarting?'Choose a starting shape or open a model first.':'This command is outside the MVP.'):'Choose a starting shape or import a model first.'));const key=name+':'+kind+(name==='save'?':'+(adapters.get(kind)?.id?.()||'new')+':'+!!options.as:'');if(running.has(key))return running.get(key);let result;try{result=run({...options,workspace:kind,adapter:adapters.get(kind)});}catch(e){return Promise.reject(e);}const pending=Promise.resolve(result).finally(()=>running.delete(key));running.set(key,pending);return pending;}
 function report(error){window.FervorWorkspace?.notify(error?.message||String(error),true);}
 define('save',({adapter,workspace,as,trigger})=>{if(!adapter?.save)throw Error('Choose a project to save.');if((!window.FervorMVP?.enabled||window.FervorExternal?.driveEnabled)&&!as&&window.FervorProjectSave?.supported(workspace))return window.FervorProjectSave.prompt(workspace,{trigger});return track(workspace,adapter.save(!!as));});
 define('open',o=>window.FervorFiles.choose(o.workspace));
 define('new',o=>window.FervorNewProject.show(o.workspace));
 define('export',o=>{if(!o.adapter?.export)throw Error('Choose a design to export.');return o.adapter.export(o.trigger);});
 define('archive',o=>window.FervorHub.archiveCurrent(o.workspace));
 define('home',async({workspace})=>{if(workspace==='mold')await window.FervorMold?.cancelNewProject?.({focus:false});await flush(workspace);window.FervorSuite.home();});
 define('help',o=>window.FervorHelp.open(o.workspace));
 define('inspector',o=>o.adapter?.inspector?.());
 define('copyTextile',()=>window.FervorDocs.copyToOther());
 define('clientPreview',o=>window.FervorClientShare.show(o.workspace));
 define('share',o=>window.FervorProjectShare.show(o.trigger));
 define('rename',o=>o.adapter?.rename?.());define('history',()=>window.FervorHistory.open());define('exportAll',()=>window.FervorDocument.migrate());
 define('undo',o=>o.adapter?.undo?.());define('redo',o=>o.adapter?.redo?.());
 window.FervorControlColors={inkOn(hex){const rgb=String(hex).match(/^#([a-f\d]{6})$/i);if(!rgb)return '#211b17';const value=parseInt(rgb[1],16),a=[value>>16,(value>>8)&255,value&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}),l=a[0]*.2126+a[1]*.7152+a[2]*.0722;return l>.179?'#111111':'#ffffff';}};
 window.FervorApp={studios,publicWorkspaces:Object.freeze(['bay','stitch','mold']),register,adapter:k=>adapters.get(k),active,execute,canExecute,define,report};
 window.FervorPersistence={dirty,track,status,reset,flush,flushAll,hasPending:()=>[...states.values()].some(s=>s.pending||s.error||s.saved<s.revision)};
 window.addEventListener('beforeunload',event=>{if(window.FervorPersistence.hasPending()){event.preventDefault();event.returnValue='';}});
 window.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented)return;const modal=[...document.querySelectorAll('dialog[open]:not(#fv-mold)')].filter(n=>n.getClientRects().length).pop();if(!modal)return;const cancel=new Event('cancel',{cancelable:true});if(modal.dispatchEvent(cancel))modal.close();event.preventDefault();event.stopImmediatePropagation();},true);
 // Shared shortcuts run once before individual workspace handlers.
 window.addEventListener('keydown',event=>{if(event.defaultPrevented||event.repeat||event.altKey||!(event.metaKey||event.ctrlKey)||document.querySelector('dialog[open]:not(#fv-mold)'))return;const key=event.key.toLowerCase(),kind=active();if(!['s','o','n'].includes(key)||!studios[kind]&&kind!=='home')return;event.preventDefault();event.stopImmediatePropagation();if(key==='s'){const field=document.activeElement;if(field?.matches('input:not([type=file]):not([type=password]),textarea'))field.dispatchEvent(new Event('change',{bubbles:true}));}execute(key==='s'?'save':key==='o'?'open':'new',{workspace:kind==='home'?'bay':kind,as:event.shiftKey}).catch(report);},true);
})();
