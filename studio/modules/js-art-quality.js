/* FERVOR / Art wallpaper selection: fit and pixel-density rules.
 * Image geometry is verified at decode-time, never inferred from a JPEG URL.
 * No image is promoted to wallpaper unless it meets the policy for this screen.
 */
(()=>{'use strict';
 const badMedia=/(?:sculptur|statu(?:e|ette)|figurine|ceramic|pottery|vase|vessel|bronze|metalwork|jewell?ery|necklace|mask\b|coin\b|armor|armour|weapon|\bbust\b|\brelief\b|\bcarving\b)/i;
 const quality={
  dpr:()=>Math.min(2.5,Math.max(1,window.devicePixelRatio||1)),
  viewport:()=>({w:Math.max(1,window.innerWidth),h:Math.max(1,window.innerHeight)}),
  excluded(art){return !art.wallpaperSafe&&badMedia.test([art.medium,art.type,art.classification].filter(Boolean).join(' '));},
  crop(aspect,vw=window.innerWidth,vh=window.innerHeight){const screen=vw/Math.max(1,vh);return Math.min(aspect/screen,screen/aspect);},
  check(art,width,height,vw=window.innerWidth,vh=window.innerHeight,dpr=quality.dpr()){
   if(quality.excluded(art))return {ok:false,reason:'Object photography is excluded from wallpapers'};
   if(!(width>0&&height>0))return {ok:false,reason:'Missing image dimensions'};
   const crop=quality.crop(width/height,vw,vh),minCrop=vw<700?.57:.69;
   if(crop<minCrop)return {ok:false,reason:'Composition does not fit the screen',crop};
   const pixelDensity=Math.min(width/Math.max(1,vw),height/Math.max(1,vh));
   if(pixelDensity<(vw<700?1.12:1.08))return {ok:false,reason:'Artwork is below display resolution',pixelDensity};
   return {ok:true,reason:'HD image',crop,pixelDensity};
  },
  known(art,vw=window.innerWidth,vh=window.innerHeight,dpr=quality.dpr()){
   if(quality.excluded(art))return false;
   const width=Number(art.imageWidth)||0,height=Number(art.imageHeight)||0,aspect=Number(art.aspect)||(width&&height?width/height:0);
   const cap=Number(art.maxServedWidth)||0;
   if(cap&&cap<vw*1.08)return false;
   if(aspect&&quality.crop(aspect,vw,vh)<(vw<700?.57:.69))return false;
   if(width&&height&&!quality.check(art,width,height,vw,vh,dpr).ok)return false;
   return true;
  },
  requestedWidth(art,fullscreen=false){const {w,h}=quality.viewport(),aspect=Number(art.aspect)||w/h;
   const pixels=Math.ceil(Math.max(w,h*aspect)*quality.dpr()*(fullscreen?1.2:1.09));
   return Math.max(fullscreen?3000:1800,Math.min(fullscreen?6000:4700,Math.ceil(pixels/200)*200));
  }
 };
 window.FervorArtQuality=quality;
})();
