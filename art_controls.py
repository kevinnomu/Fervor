"""Restore the museum reader, puzzle exit and live programme listings."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Unexpected Studio template at ' + str(old)[:90])
    return source.replace(old, new, 1)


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
    # Guide ownership is independent of the audio player, including before first play.
    start = data.index(b'async function refreshProgrammeGuide(session)')
    end = data.index(b'function publishStatus', start)
    guide = data[start:end].replace(b'active!==session', b'session.abort.signal.aborted')
    guide = guide.replace(b'if(active===session)', b'if(!session.abort.signal.aborted)')
    data = data[:start] + guide + data[end:]
    patch('function stop(keepSleep=false) {', """let idleGuide;
function startIdleGuide(){
 idleGuide={abort:new AbortController()};
 startProgrammeGuide(idleGuide);publishStatus('Paused');
}
function stop(keepSleep=false) {
 if(idleGuide){idleGuide.abort.abort();clearTimeout(idleGuide.guideTimer);idleGuide=null;}""")
    patch("for(const link of fallbacks)link.hidden=true;\n updateControls();",
          "for(const link of fallbacks)link.hidden=true;\n if(keepSleep!==true)startIdleGuide();\n updateControls();")
    patch('window.FervorRadio = {setNarrating};', 'startIdleGuide();\nwindow.FervorRadio = {setNarrating};')
    return data


def company(landing):
    marker = '<p class="radio-state" role="status"></p>'
    landing = once(landing, marker, marker + """
    <div class="radio-guide"><div class="radio-now" aria-live="polite">Checking the current programme…</div>
      <details><summary>Schedule · next 5 hours</summary><div class="radio-listings">
        <small>Local time</small><ol aria-label="Upcoming BBC World Service programmes"></ol>
        <p class="radio-notice"></p><a href="https://www.bbc.co.uk/sounds/schedules/bbc_world_service"
         target="_blank" rel="noopener noreferrer">Full schedule on BBC ↗</a>
      </div></details>
    </div>""")
    landing = once(landing, '  function display(next, message) {',
                   (ROOT / 'company-radio-guide.js').read_text()+'\n  function display(next, message) {\n    updateGuide();')
    landing = once(landing, 'status.textContent = message;', "status.textContent = message || (mode==='live'?'Paused':'');")
    css = """
    .masthead #fv-radio .radio-state{position:static;width:auto;height:auto;overflow:visible;clip-path:none}
    .masthead #fv-radio .radio-guide{margin:3px auto 0;line-height:1.5}
    .masthead #fv-radio .radio-guide summary{display:list-item;list-style:revert;cursor:pointer;padding:4px}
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
