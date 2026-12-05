// Continue an editable demo after the normal hosted Studio sign-in completes.
(() => {
  if (!window.FervorHostedSession || window !== window.top) return;
  const hash = new URLSearchParams(location.hash.slice(1));
  if (!hash.has('vessel') && !hash.has('vessel-gz')) return;

  async function readVessel() {
    if (location.hash.length > 1800000) throw Error('This vessel link is too large.');
    if (hash.has('vessel')) return JSON.parse(hash.get('vessel'));
    const bytes = Uint8Array.from(atob(hash.get('vessel-gz')), c => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let length = 0;
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16 * 1024 * 1024) {
        await reader.cancel();
        throw Error('This vessel is too large to open from a link.');
      }
      chunks.push(value);
    }
    return JSON.parse(await new Blob(chunks).text());
  }

  function definition({version, state, tint}) {
    const invalid = () => { throw Error('This demo vessel contains invalid settings.'); };
    const number = (value, low, high) => Number.isFinite(value) && value >= low && value <= high ? value : invalid();
    const choice = (value, allowed) => allowed.includes(value) ? value : invalid();
    if (version !== 1 || state?.profile?.length !== 9 || !Array.isArray(state.profile)) invalid();
    const material = choice(state.material, ['fp_steel_polished','fp_steel_black_pvd','clay','fp_pla','chalk','copper']);
    const next = {
      mode:'vessel', name:'Demo vessel', foeDocumentId:crypto.randomUUID(), hollow:true, crossSection:'circle',
      height:number(state.height, 1, 300), profile:state.profile.map(r => number(r, 1, 100)),
      wall:number(state.wall, .1, 10), base:number(state.base, .1, 20),
      pattern:choice(state.pattern, ['none','spiral','flutes','bands','diamond']),
      pitch:number(state.pitch, 1, 40), relief:number(state.relief, 0, 5),
      handleStyle:choice(state.handleStyle, ['none','vertical','angular']),
      handleThickness:number(state.handleThickness, 1, 30), handleReach:number(state.handleReach, 1, 60),
      handleSpan:number(state.handleSpan, 1, 100), handleAngle:-20, material
    };
    if (state.profileZ) {
      if (!Array.isArray(state.profileZ) || state.profileZ.length !== 9) invalid();
      next.profileZ = state.profileZ.map(z => number(z, 0, 1));
    }
    if (material === 'fp_pla') {
      if (!/^#[0-9a-f]{6}$/i.test(tint)) invalid();
      next.fabrication = MoldLook.selectFinish(material, null);
      next.material = 'custom';
      next.customColor = tint;
    }
    if (state.light) next.light = MoldLook.light({
      azimuth:number(state.light.azimuth,-180,180), elevation:number(state.light.elevation,-20,90),
      brightness:number(state.light.brightness,0,3)
    });
    if (state.marks) next.marks = state.marks.map(mark => {
      const {width,height,rows,smoothEdges} = mark.shape;
      const label = String(mark.label).slice(0,256);
      return {
        kind:choice(mark.kind,['text','logo']), label, word:String(mark.word || '').slice(0,160),
        size:number(mark.size,6,52), height:number(mark.height,.01,1000), rise:number(mark.rise,.2,3),
        angle:0, x:number(mark.x,-100,100), y:number(mark.y,-100,100),
        shape:{width:number(width,1,4096),height:number(height,1,4096),rows,...(smoothEdges === true ? {smoothEdges:true} : {})}
      };
    });
    return next;
  }

  window.addEventListener('fervor:ready', async () => {
    try {
      const next = definition(await readVessel());
      FervorMold.validateBuilderHistory(next);
      await FervorSuite.open('mold');
      await FervorMoldStudio.selectBuilder();
      if (FervorMold.isStarting) FervorMold.cancelNewProject({focus:false});
      const previousId = FervorMold.builderDocumentId();
      if (await FervorObjectEngine.save(false,{fresh:true}) !== true) throw Error('Studio could not save your previous vessel.');
      if (FervorApp.active() !== 'mold' || FervorMoldStudio.currentId() !== 'builder' ||
          FervorMold.builderDocumentId() !== previousId) throw Error('The active design changed while Studio was opening.');
      FervorMold.restoreBuilderDefinition(next,{replace:true});
      FervorMold.flushDraft();
      const url = new URL(location.href);
      hash.delete('vessel');
      hash.delete('vessel-gz');
      url.hash = hash.toString();
      history.replaceState(history.state,'',url);
    } catch (error) {
      FervorWorkspace.notify('Could not open the demo vessel. '+error.message,true);
    }
  }, {once:true});
})();
