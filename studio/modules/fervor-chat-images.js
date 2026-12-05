window.FervorChatImages = (() => {
  function request(text, explicit=false) {
    const description=text.trim();
    if (explicit) return description;
    const command=/^(?:please\s+)?(?:(?:can|could|would) you\s+)?(?:create|generate|make|draw|paint|illustrate)\s+(?:me\s+)?(?:an?\s+)?(?:new\s+)?(?:(?:digital|black[- ]and[- ]white|realistic|photorealistic|vector|linocut|monochrome)\s+)*(?:image|illustration|picture|photo(?:graph)?|drawing|painting|poster|woodcut|linocut)\b/i;
    return command.test(description) ? description : '';
  }
  async function generate(prompt) {
    const res=await fetch('/api/generate-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})});
    const data=await res.json().catch(()=>({}));
    if (!res.ok) throw Error(data.error || 'Image generation could not finish. Try again.');
    const bytes=Uint8Array.from(atob(data.image), ch=>ch.charCodeAt(0));
    const name=(prompt.replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,64)||'Fervor image')+'.png';
    return window.FervorBay.saveGenerated(new File([bytes], name, {type:'image/png'}));
  }
  function card(host, artwork, status) {
    const figure=document.createElement('div');figure.className='dc-image-result';
    if (/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(artwork.thumb||'')) {
      const img=document.createElement('img');img.src=artwork.thumb;img.alt=artwork.name;figure.append(img);
    }
    const actions=document.createElement('div');figure.append(actions);
    for(const [label,act] of [['Open in Bay',()=>window.FervorBay.openGenerated(artwork.id)],
                              ['Save PNG',()=>window.FervorBay.saveOriginal(artwork.id)]]){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.onclick=async()=>{try{await act();}catch(error){status(error.message);}};
      actions.append(button);
    }
    host.append(figure);
  }
  return {request,generate,card};
})();
