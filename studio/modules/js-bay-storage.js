/* Keep the original and its catalog row atomic, with media outside list reads. */
(() => {
 'use strict';
 let database;
 function open(){
  if(database)return database;
  database=new Promise((resolve,reject)=>{
   const request=indexedDB.open('fervor-bay-local',1);
   request.onupgradeneeded=()=>{
    for(const name of ['catalog','media','albums'])request.result.createObjectStore(name,{keyPath:'id'});
   };
   request.onsuccess=()=>{
    request.result.onversionchange=()=>{request.result.close();database=null;};
    resolve(request.result);
   };
   request.onerror=()=>{database=null;reject(request.error);};
  });
  return database;
 }
 async function run(names, mode, work){
  const db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(names,mode);
   let request;
   tx.oncomplete=()=>resolve(request?.result);
   tx.onabort=()=>reject(tx.error||Error('Bay storage was interrupted.'));
   tx.onerror=()=>reject(tx.error||Error('Bay could not save the library.'));
   try{request=work(name=>tx.objectStore(name));}
   catch(e){tx.abort();reject(e);}
  });
 }
 const getAll=name=>run([name],'readonly',store=>store(name).getAll());
 window.FervorBayStorage={
  catalog:()=>getAll('catalog'),albums:()=>getAll('albums'),
  media:id=>run(['media'],'readonly',store=>store('media').get(id)),
  update:item=>run(['catalog'],'readwrite',store=>store('catalog').put(item)),
  saveAlbum:album=>run(['albums'],'readwrite',store=>store('albums').put(album)),
  insert:(item,media)=>run(['catalog','media'],'readwrite',store=>{
   store('media').add({id:item.id,...media});
   store('catalog').add(item);
  }),
  replaceMedia:(item,media)=>run(['catalog','media'],'readwrite',store=>{
   store('media').put({id:item.id,...media});
   store('catalog').put(item);
  })
 };
})();
