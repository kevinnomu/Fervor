// Inspector navigation uses the same page and tool buttons as a pointer action.
(() => {
  const model = [
    [/wraparound|wrap.around|dash.dot|dotted ring|ring pattern/i,'sculpt','emboss','#ms-wrap-patterns h2'],
    [/symmetr|mirr(or|oring)/i,'sculpt','sculpt','#ms-symmetry-settings h2'],
    [/brush|sculpt/i,'sculpt','sculpt','[data-ms-pane="sculpt"] h2'],
    [/cut|slice plane/i,'sculpt','cut','[data-ms-pane="cut"] h2'],
    [/material|finish|colou?r/i,'model','material','#ms-inline-material'],
    [/light/i,'model','light','#ms-inline-light'],
    [/transform|resize|scale|dimension|width|depth|height/i,'model','transform','[data-ms-pane="transform"] h2'],
    [/fabricat|export|output/i,'output','','#ms-export-settings h2'],
  ];
  const builder = [
    [/rim|lip/i,'#md-shape-tab','#md-vessel-details h3'],
    [/dimension|size|scale|width|height|depth|wall|base thickness|profile|node|transform/i,'#md-shape-tab','#md-profile-wrap h3'],
    [/handle/i,'#md-handles-tab','#md-handles-pane h2'],
    [/rib|texture|pattern|surface/i,'#md-surface-tab','#md-surface-pane h2'],
    [/fabricat|export|output/i,'#md-output-tab','#md-print-pane h2'],
  ];
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden';
  let release;
  function locate(header) {
    if (!visible(header)) return null;
    release?.();
    header.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    header.classList.add('fv-chat-tool-highlight');
    const timer=setTimeout(()=>header.classList.remove('fv-chat-tool-highlight'),5500);
    release=()=>{clearTimeout(timer);header.classList.remove('fv-chat-tool-highlight');};
    return 'I opened '+(header.textContent.trim().split('\n')[0]||'the setting').slice(0,75)+' in the right inspector. The highlighted section is ready to edit.';
  }
  window.FervorInspectorGuide = async (workspace, text) => {
    if (!['builder','mold'].includes(workspace) || !/\b(?:open|show|switch|reveal|find|locate|where|take me|bring up|go to|pull up)\b/i.test(text)) return null;
    const isModel=workspace==='mold', match=(isModel?model:builder).find(([words])=>words.test(text));
    if (!match) return null;
    const inspector=document.querySelector(isModel?'#ms-panel':'#md-inspector');
    if (!visible(inspector)) document.querySelector(isModel?'#ms-panel-toggle':'#md-inspector-toggle')?.click();
    if(isModel) {
      inspector.querySelector('[data-ms-page="'+match[1]+'"]')?.click();
      if(match[2]) {
        const button=inspector.querySelector('[data-ms-select="'+match[2]+'"]');
        if(!visible(button)||button.disabled) return 'This model does not expose that setting in its inspector.';
        button.click();
        if(match.at(-1)==='#ms-wrap-patterns h2'){const mark=inspector.querySelector('#ms-mark');mark.value='wrap';mark.onchange();}
        if(match[2]==='transform') {
          const dock=inspector.querySelector('[data-ms-pane="transform"] > button');
          if(visible(dock))dock.click();
        }
      }
    } else {
      document.querySelector(match[1])?.click();
    }
    await new Promise(resolve=>requestAnimationFrame(resolve));
    let header=inspector.querySelector(match.at(-1));
    if(header?.tagName==='SECTION')header=header.querySelector('h2,h3,summary,strong')||inspector.querySelector('[data-ms-select="'+match[2]+'"]');
    return locate(header)||'That control is unavailable for the current shape.';
  };
})();
