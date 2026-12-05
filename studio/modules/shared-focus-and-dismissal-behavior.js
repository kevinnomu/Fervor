/* Shared focus and dismissal behavior, independent of workspace-specific tools. */
(()=>{'use strict';
 document.body.classList.add('fv-app');let opener=null;const bound=new WeakSet();
 document.addEventListener('pointerdown',event=>{opener=event.target.closest('button,a,summary,[role=button]')||null;},true);
 function bind(dialog){if(bound.has(dialog)||dialog.id==='fv-mold')return;bound.add(dialog);let restore=null;
  const observer=new MutationObserver(()=>{if(dialog.open)restore=opener;});observer.observe(dialog,{attributes:true,attributeFilter:['open']});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;const cancel=new Event('cancel',{cancelable:true});if(dialog.dispatchEvent(cancel))dialog.close();});
  dialog.addEventListener('close',()=>{if(restore?.isConnected&&restore.getClientRects().length)restore.focus({preventScroll:true});});
 }
 function scan(node){if(node.nodeType!==1)return;if(node.matches('dialog'))bind(node);for(const d of node.querySelectorAll('dialog'))bind(d);}
 scan(document.body);new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)scan(node);}).observe(document.body,{childList:true,subtree:true});
})();
