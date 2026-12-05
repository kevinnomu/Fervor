/* FERVOR 5 · Home launcher: one equal tile per workspace, with live Radar status. */
(()=>{'use strict';
const home=document.getElementById('fervor-home'),ctas=home?.querySelector('.fv-home-ctas');
if(!home||!ctas||!window.FervorSuite)return;
const tiles=[
 ['stitch','Stitch','Digitize artwork and export a file for your embroidery machine.'],
 ['bay','Bay','Edit images, trace artwork and design vector paths.'],
 ['mold','Mold','Design objects for physical fabrication.']];
const nav=document.createElement('nav');nav.className='fv-launch';nav.setAttribute('aria-label','Workspaces');
for(const [name,label,caption] of tiles){
 const b=document.createElement('button');b.type='button';b.className='fv-launch-tile';b.dataset.launch=name;
 const strong=document.createElement('strong');strong.textContent=label;
 const text=document.createElement('span');text.textContent=caption;
 const status=document.createElement('em');status.hidden=true;
 b.append(strong,text,status);
 // Stitch keeps its original entry point so recent-file handling is unchanged.
 b.addEventListener('click',()=>name==='stitch'?document.getElementById('fv-home-continue')?.click():window.FervorSuite.open(name));
 nav.append(b);
}
// Keep the author's three large hero pills visible. Secondary suite shortcuts
// are placed after the introduction, not over the original entry points.
const description=home.querySelector('.fv-home-description');
(description||ctas).after(nav);

})();
