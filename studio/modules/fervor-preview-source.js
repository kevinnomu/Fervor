/* Reassemble pristine source markup, never the already transformed workspace DOM. */
(()=>{'use strict';
function render(){
 const node=document.getElementById('fv-preview-skeleton');
 if(!node)throw Error('The project renderer source is missing. Reopen the complete Fervor file.');
 const data=JSON.parse(node.textContent);
 if(data.schema!==1||typeof data.html!=='string'||!Array.isArray(data.tokens))throw Error('The project renderer source is invalid.');
 const sources=new Map();
 for(const token of data.tokens){
  if(typeof token!=='string'||!/^fv-preview-block-\d+$/.test(token)||sources.has(token))throw Error('The project renderer source map is invalid.');
  const source=document.querySelector('[data-fv-preview="'+token+'"]');
  if(!source||!['SCRIPT','STYLE'].includes(source.tagName))throw Error('The project renderer is missing '+token+'.');
  sources.set(token,source.outerHTML);
 }
 let used=0;
 const html=data.html.replace(/%%(fv-preview-block-\d+)%%/g,(_match,token)=>{if(!sources.has(token))throw Error('The project renderer source map is incomplete.');used++;return sources.get(token);});
 if(used!==sources.size)throw Error('The project renderer source count differs.');
 return html;
}
window.FervorPreviewSource=Object.freeze({render});
})();
