// Reports stay in this dialog until the visitor chooses Send.
window.FervorBugReport = async function (workspace, capture) {
  if (document.getElementById('fv-bug-report')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'fv-bug-report';
  dialog.className = 'fv-app-dialog';
  dialog.setAttribute('aria-label', 'Report a bug');
  dialog.innerHTML = '<header><h2>Report a bug</h2><button type="button" aria-label="Close">×</button></header><label>What happened?<textarea maxlength="1500" rows="3" placeholder="What did you try, and what did you expect?"></textarea></label><canvas hidden aria-label="Draw on the preview to mark the problem"></canvas><div class="fv-bug-actions"><button data-tab>Capture tab…</button><button data-undo hidden>Undo mark</button><button data-remove hidden>Remove image</button></div><p data-details>Send the note and preview to the private FERVOR repair queue. Draw on the preview to mark the problem.</p><p role="status"></p><button data-send>Send report</button>';
  document.body.append(dialog);
  dialog.showModal();
  const q = selector => dialog.querySelector(selector);
  const canvas = q('canvas'), ctx = canvas.getContext('2d'), note = q('textarea'), status = q('[role=status]');
  const strokes = [];
  let image, stroke, submitting = false, revision = 0;
  const id = crypto.randomUUID();
  function draw() {
    if (!image) return;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const path of strokes) {
      for (const [color, width] of [['#171717', 6], ['#ffcf4b', 3]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(...path[0]);
        for (const point of path) ctx.lineTo(...point);
        ctx.lineTo(path.at(-1)[0]+.1, path.at(-1)[1]); ctx.stroke();
      }
    }
    q('[data-undo]').disabled = !strokes.length;
  }
  async function show(src, version) {
    if (!src) return;
    const img = new Image(); img.src = src; await img.decode();
    if (!dialog.open || revision !== version) return;
    image = img; strokes.length = 0;
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.hidden = q('[data-undo]').hidden = q('[data-remove]').hidden = false; draw();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*canvas.width/r.width, (e.clientY-r.top)*canvas.height/r.height];
  }
  canvas.onpointerdown = e => {
    if (stroke || submitting || !image || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId); stroke = [point(e)]; strokes.push(stroke); draw();
  };
  canvas.onpointermove = e => { if (stroke && canvas.hasPointerCapture(e.pointerId)) {stroke.push(point(e));draw();} };
  canvas.onlostpointercapture = () => { stroke = null; };
  q('[data-undo]').onclick = () => {strokes.pop();draw();};
  q('[data-remove]').onclick = () => {revision++;image=null;strokes.length=0;canvas.hidden=q('[data-remove]').hidden=q('[data-undo]').hidden=true;};
  q('[aria-label=Close]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  const tab = q('[data-tab]'); tab.hidden = !navigator.mediaDevices?.getDisplayMedia;
  tab.onclick = async () => {
    let stream; const version = ++revision;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,preferCurrentTab:true});
      if (stream.getVideoTracks()[0]?.getSettings().displaySurface !== 'browser') throw Error('Select a browser tab to include its image.');
      if (!dialog.open) return;
      dialog.style.visibility='hidden';
      const video = document.createElement('video');video.srcObject=stream;video.muted=true;await video.play();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const frame=document.createElement('canvas');frame.width=video.videoWidth;frame.height=video.videoHeight;
      frame.getContext('2d').drawImage(video,0,0);await show(await FervorChatReferences.view(frame),version);
    } catch(e) {status.textContent=e.name==='NotAllowedError'?'Capture cancelled. You can still send your note.':e.message;}
    finally {dialog.style.visibility='';stream?.getTracks().forEach(track=>track.stop());}
  };
  q('[data-send]').onclick = async () => {
    if (submitting) return;
    if (!note.value.trim()) {status.textContent='Describe the problem before sending.';note.focus();return;}
    submitting=true;const send=q('[data-send]');send.disabled=true;
    try {
      const picture=image ? await FervorChatReferences.view(canvas) : null;
      if (image && !picture) throw Error('The preview could not be included. Remove it or capture it again.');
      const response=await fetch('https://fervor-design-chat.onrender.com/api/bug-report',{
        method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({id, workspace, note:note.value.trim(), image:picture})
      });
      const result=await response.json();
      if (!response.ok || result.id!==id) throw Error(result.error||'Report was not received. Try again.');
      status.textContent='Queued for the hourly repair check. Reference '+id.slice(0,8)+'.';
      send.hidden=true;note.readOnly=true;tab.hidden=true;
      q('[data-remove]').hidden=q('[data-undo]').hidden=true;canvas.style.pointerEvents='none';
    } catch(e) {status.textContent=e.message;send.disabled=false;}
    finally {submitting=false;}
  };
  note.focus();
  try {const version=revision;await show(await capture?.(),version);} catch {status.textContent='A preview is unavailable. Capture a tab or send your note.';}
};
