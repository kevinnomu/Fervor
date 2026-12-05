let storageFilter='all';
const storageNames={all:'All storage locations',saved:'Saved to Drive',waiting:'Waiting to upload',device:'Only on this device'};
const locationSelect=document.createElement('select');
locationSelect.id='mvp-storage-filter';locationSelect.setAttribute('aria-label','Project storage location');
for(const [value,label] of Object.entries(storageNames))locationSelect.add(new Option(label,value));
if(window.FervorHostedSession?.id)by('mvp-bay-filter-label').after(locationSelect);
locationSelect.onchange=()=>{storageFilter=locationSelect.value;paint();};
function showStorage(value){
 showProjects();selectFilter('all');by('mvp-bay-search').value='';
 storageFilter=Object.hasOwn(storageNames,value)?value:'all';locationSelect.value=storageFilter;paint();
}
window.addEventListener('fervor:drive-state',()=>{if(!root.hidden)paint();});
