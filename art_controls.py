"""Restore the museum reader, puzzle exit and live programme listings."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Unexpected Studio template at ' + str(old)[:90])
    return source.replace(old, new, 1)


ARROW = ('<button type="button" data-radio-disclosure aria-label="Radio details" aria-expanded="false">'
         '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">'
         '<path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.6"/></svg></button>')

RADIO_CSS = """
:is(#fv-radio,.fv-radio-panel) button[data-radio-disclosure]{
 display:inline-grid;place-items:center;width:28px;min-width:28px;height:30px;padding:0!important;
 border:0!important;background:transparent!important;box-shadow:none!important;color:inherit;cursor:pointer}
:is(#fv-radio,.fv-radio-panel) button[data-radio-disclosure][aria-expanded=true] svg{transform:rotate(180deg)}
:is(#fv-radio,.fv-radio-panel) [hidden]{display:none!important}
"""


def studio(data):
    def patch(old, new):
        nonlocal data
        data = once(data, old.encode(), new.encode())

    patch('return female.find(natural)||female.find(voice=>voice.localService)||female[0];',
          'return female.find(natural)||female[0]||voices.filter(isBritish).find(natural)||voices.find(isBritish);')
    patch("if(!voice){fail(task,'A British female device voice is not installed. Connect AI narration in Voice settings.');return;}",
          "if(!voice){fail(task,'British narration is unavailable. Go online or install an English (UK) device voice.');return;}")
    marker = ' async function toggle(controls,description){'
    patch(marker, (ROOT / 'artwork-voice.js').read_text() + '\n' + marker)
    local = "const local=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);"
    patch(local + '\n  if(!local||!window.RTCPeerConnection){readLocally(task,text);return;}',
          'if(!local||!window.RTCPeerConnection){readWithArtworkVoice(task,text);return;}')
    patch('const task={controls,abort:new AbortController()};active=task;',
          'const task={controls,abort:new AbortController()};active=task;\n  '+local+
          '\n  if(!local&&!window.webkit?.messageHandlers?.fervorDesktop)prepareArtworkVoice(task);')
    patch('const available=Boolean(art.sourceDescription||metadataURL(art)&&!detailsWithoutDescription.has(art));',
          'const available=Boolean(art.title||art.sourceDescription||metadataURL(art));')
    patch("Promise.resolve(loadArtworkDetails(art)).then(()=>art.sourceDescription||''));",
          "Promise.resolve(loadArtworkDetails(art)).catch(()=>{}).then(()=>art.sourceDescription||"
          "[displayArtTitle(art.title,Infinity),displayArtArtist(art.artist),art.date,art.collection,art.material||art.medium].filter(Boolean).join('. ')));")
    patch('root.innerHTML=`<header class="fv-art-puzzle-header">',
          'root.innerHTML=`<button type="button" class="fv-puzzle-close" data-puzzle="exit" '
          'aria-label="Close puzzle" title="Back to artwork">×</button><header class="fv-art-puzzle-header">')
    patch('  <div class="fv-view-group"><button type="button" data-puzzle="exit">${artworkIcon(\'previous\')} Back to art</button></div>', '')
    marker = '#fv-art-puzzle .fv-art-puzzle-tools{justify-content:center}'
    patch(marker, marker + """
#fv-art-puzzle > .fv-puzzle-close{
 position:absolute;z-index:40;top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));
 display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid #ffffffab;border-radius:50%;
 background:#211b17eb;color:#fff;font:400 28px/1 system-ui;cursor:pointer;touch-action:manipulation;
}
#fv-art-puzzle > .fv-puzzle-close:focus-visible{outline:3px solid white;outline-offset:2px}
#fv-art-puzzle .fv-art-puzzle-header{max-width:calc(100% - 82px - env(safe-area-inset-left));box-sizing:border-box}
""")
    patch("fetch('/api/radio/schedule',{signal:session.abort.signal", "fetch(fromLauncher?'/api/radio/schedule':'https://fervor-design-chat.onrender.com/api/radio/schedule',{signal:session.abort.signal")
    patch('function startProgrammeGuide(session){\n if(!fromLauncher)return;', 'function startProgrammeGuide(session){')
    patch("status.classList.toggle('fv-radio-quiet',message==='On air'||message==='Paused');", '')
    marker = "const views=[root];"
    patch(marker, "root.querySelector('.fv-radio-actions').insertAdjacentHTML('beforeend',"+
          repr(ARROW)+");\n"+marker)
    patch('<div class="fv-radio-meta">', '<div class="fv-radio-meta" hidden>')
    patch('function startProgrammeGuide(session){',
          """let guideSession=null;
function cancelGuide(){
 if(guideSession){guideSession.abort.abort();clearTimeout(guideSession.guideTimer);guideSession=null;}
}
function setRadioExpanded(open){
 for(const view of views){
  const meta=view.querySelector('.fv-radio-meta'),button=view.querySelector('[data-radio-disclosure]');
  meta.hidden=!open;button.setAttribute('aria-expanded',String(open));
  if(!open)meta.querySelector('details').open=false;
 }
 if(!open||active?.mode==='bulletin'){cancelGuide();showProgrammeGuide(false);return;}
 if(!guideSession){guideSession={abort:new AbortController()};startProgrammeGuide(guideSession);}
 if(!active)publishStatus('Paused');
}
for(const view of views){
 const button=view.querySelector('[data-radio-disclosure]'),meta=view.querySelector('.fv-radio-meta');
 meta.id=view.id+'-details';button.setAttribute('aria-controls',meta.id);
 button.addEventListener('click',()=>setRadioExpanded(meta.hidden));
}
function startProgrammeGuide(session){""")
    begin=data.index(b'async function refreshProgrammeGuide(session)')
    end=data.index(b'let guideSession=null;',begin)
    guide=data[begin:end].replace(b'active!==session',b'guideSession!==session').replace(b'active===session',b'guideSession===session')
    guide=guide.replace(b'session.programmeTitle=',b"if(active?.mode==='live')active.programmeTitle=")
    data=data[:begin]+guide+data[end:]
    patch('if(sameMode){togglePause();return;}', 'if(sameMode){setRadioExpanded(true);togglePause();return;}')
    patch('active = session;\n session.audio.addEventListener', 'active = session;setRadioExpanded(true);\n session.audio.addEventListener')
    patch('  startProgrammeGuide(session);\n  session.sources', '  session.sources')
    patch(" showProgrammeGuide(false);\n publishStatus('');", " cancelGuide();showProgrammeGuide(false);\n publishStatus('');")
    marker='.fv-radio-schedule[open] summary {list-style:disclosure-open}'
    patch(marker, RADIO_CSS+"""
html body :is(#fv-radio,.fv-radio-panel) .fv-radio-schedule>summary{
 display:block!important;width:fit-content!important;min-height:0!important;margin-inline:auto;
 padding:5px 0!important;list-style:none!important;border:0!important;border-radius:0!important;
 background:transparent!important;box-shadow:none!important;cursor:pointer}
.fv-radio-schedule>summary::-webkit-details-marker{display:none}
""")
    marker = 'mini.innerHTML=`<button type="button" id="fv-art-info-toggle"'
    patch(marker, '''mini.innerHTML=`<button type="button" id="fv-art-credit-disclosure"
      aria-label="Artwork information" aria-expanded="false" aria-controls="fv-art-info-toggle">
      ${viewerIcon('info')}</button><button type="button" id="fv-art-info-toggle"''')
    marker = 'artSlot.append(mini,bar);'
    patch(marker, marker + """
const creditToggle=mini.querySelector('#fv-art-credit-disclosure');
const creditCaption=mini.querySelector('#fv-art-info-toggle');
function collapseCredit(){creditToggle.setAttribute('aria-expanded','false');}
creditToggle.onclick=()=>creditToggle.setAttribute('aria-expanded',String(creditToggle.getAttribute('aria-expanded')!=='true'));
document.addEventListener('pointerdown',event=>{
 if(!creditToggle.contains(event.target)&&!creditCaption.contains(event.target))collapseCredit();
});
mini.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&creditToggle.getAttribute('aria-expanded')==='true'){
   event.preventDefault();event.stopPropagation();collapseCredit();creditToggle.focus();
 }
});
matchMedia('(max-width:760px)').addEventListener('change',collapseCredit);
""")
    marker = '.fv-art-chrome :is(button,select,input):focus-visible'
    patch(marker, (ROOT / 'mobile-art-home.css').read_text() + '\n' + marker)
    patch('const shift=Math.max(edge-left,Math.min(0,limit-right));',
          "const shift=openPanel.wrap.classList.contains('fv-home-mobile-radio')"
          "?(document.documentElement.clientWidth-left-right)/2:Math.max(edge-left,Math.min(0,limit-right));")
    return data


def company(landing):
    marker = '<button type="button" data-transport aria-label="Play live radio" title="Play live radio">▶</button>'
    landing = once(landing, marker, marker + ARROW.replace('aria-expanded', 'aria-controls="radio-details" aria-expanded'))
    marker = '<p class="radio-state" role="status"></p>'
    landing = once(landing, marker, '<div id="radio-details" hidden>' + marker + """
    <div class="radio-guide" hidden><div class="radio-now" aria-live="polite">Checking the current programme…</div>
      <details><summary>Schedule · next 5 hours</summary><div class="radio-listings">
        <small>Local time</small><ol aria-label="Upcoming BBC World Service programmes"></ol>
        <p class="radio-notice"></p><a href="https://www.bbc.co.uk/sounds/schedules/bbc_world_service"
         target="_blank" rel="noopener noreferrer">Full schedule on BBC ↗</a>
      </div></details>
    </div>""")
    landing = once(landing, '  function display(next, message) {\n    state = next;',
                   (ROOT / 'company-radio-guide.js').read_text()+'\n  function display(next, message) {\n    state = next;\n    updateGuide();')
    marker = '<a class="radio-fallback" hidden>Listen on BBC ↗</a>'
    landing = once(landing, marker, marker + '</div>')
    landing = once(landing, '  function select(next) {', '  function select(next) {\n    setRadioExpanded(true);')
    css = RADIO_CSS + """
    .masthead #fv-radio .radio-state{position:static;width:auto;height:auto;overflow:visible;clip-path:none}
    .masthead #fv-radio .radio-guide{margin:3px auto 0;line-height:1.5}
    .masthead #fv-radio .radio-guide summary{display:block;list-style:none;
      width:fit-content;max-width:100%;min-height:0;margin-inline:auto;padding:5px 0;cursor:pointer;
      border:0;border-radius:0;background:transparent;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
    .masthead #fv-radio .radio-guide summary::-webkit-details-marker{display:none}
    .masthead #fv-radio .radio-guide summary::after{content:none}
    .masthead #fv-radio .radio-listings{position:absolute;z-index:25;left:50%;transform:translateX(-50%);
      box-sizing:border-box;width:min(340px,calc(100vw - 24px));max-height:45dvh;overflow:auto;
      text-align:left;padding:10px 12px;background:var(--paper);color:var(--ink);text-shadow:none;
      border:1px dotted currentColor;border-radius:8px;box-shadow:0 5px 16px #0003}
    .masthead #fv-radio .radio-listings ol{margin:4px 0;padding:0;list-style:none}
    .masthead #fv-radio .radio-listings li{display:flex;gap:8px;border-bottom:1px dotted var(--line);padding:4px 0}
    .masthead #fv-radio .radio-listings time{white-space:nowrap;font-variant-numeric:tabular-nums}
    .masthead #fv-radio .radio-notice:empty{display:none}
    @media(max-width:600px){.masthead #fv-radio .radio-listings{position:fixed;left:50%;width:min(340px,calc(100vw - 20px))}}
    """
    return landing.replace('</style>', css + '</style>', 1)
