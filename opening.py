def apply(change):
    letters = ''.join(f'<text x="{x}" y="153" textLength="{w}" lengthAdjust="spacingAndGlyphs" style="--letter:{i}">{letter}</text>' for i,(letter,x,w) in enumerate(zip('FERVOR',[51,176,300,433,570,711],[99,103,111,119,122,113])))
    group = f'<g id="fv-opening-letters" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="148">{letters}</g>'
    svg = f'''<svg aria-hidden="true" viewBox="0 0 880 216" xmlns="http://www.w3.org/2000/svg">
    <defs>{group}<pattern id="fv-opening-bars" width="12" height="216" patternUnits="userSpaceOnUse"><rect x="1.2" y="4" width="8.6" height="208" fill="none" stroke="currentColor" stroke-width="1.3"/></pattern>
    <mask id="fv-opening-mask"><rect width="880" height="216" fill="white"/><use href="#fv-opening-letters" fill="black" stroke="black" stroke-width="1.8"/></mask>
    <g id="fv-opening-lines" mask="url(#fv-opening-mask)"><rect x="4" width="872" height="216" fill="url(#fv-opening-bars)"/></g>
    <clipPath id="fv-opening-reveal"><rect width="880" height="216"/></clipPath></defs>
    <use href="#fv-opening-lines" opacity=".14"/><use href="#fv-opening-lines" clip-path="url(#fv-opening-reveal)"/>
    <g class="fv-opening-ink" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round">{letters}</g>
    <rect class="fv-opening-frame" x="4" y="4" width="872" height="208" rx="4" fill="none" stroke="currentColor" stroke-width="8"/></svg>'''
    old = '<strong aria-hidden="true">'+''.join(f'<span aria-hidden="true" style="--i:{i}">{letter}</span>' for i,letter in enumerate('FERVOR'))+'</strong>'
    change('<h1 id="fv-startup-title" aria-label="FERVOR">'+old+'</h1>', '<h1 id="fv-startup-title" aria-label="FERVOR">'+svg+'</h1>')
    change('#fv-startup h1 span{opacity:clamp(0,calc(var(--fv-progress,0)*6 - var(--i)),1);transition:opacity .24s ease-out;}', """
#fv-startup h1{width:min(84vw,820px);height:auto;aspect-ratio:880/216;border:0;background:none;padding:0;overflow:visible;}
#fv-startup h1 svg{display:block;width:100%;height:auto;}
#fv-startup #fv-startup-progress{top:calc(42% + min(10.31vw,100.64px) + 13px);width:min(42vw,410px);}
#fv-startup .fv-opening-ink{font:900 148px 'Arial Black',Arial,sans-serif}
@keyframes fv-stripe-reveal{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes fv-ink-reveal{from{opacity:0}to{opacity:1}}
@keyframes fv-startup-exit{from{opacity:1}to{opacity:0;visibility:hidden}}
@keyframes fv-wordmark-arrive{to{transform:translate(var(--fv-logo-x),var(--fv-logo-y)) scale(var(--fv-logo-scale))}}
@keyframes fv-hero-controls{from{opacity:0;translate:0 5px}to{opacity:1;translate:0 0}}
html[data-fv-boot="ready"] #fv-startup-status{display:none}
@media(prefers-reduced-motion:no-preference){
 #fv-opening-reveal rect{transform-origin:left center;animation:fv-stripe-reveal .62s cubic-bezier(.25,.65,.3,1) both}
 .fv-opening-ink text{animation:fv-ink-reveal .28s ease-out calc(.36s + var(--letter)*.042s) both}
 .fv-opening-frame{animation:fv-ink-reveal .22s ease-out .72s both}
 html[data-fv-boot="ready"] #fv-startup{display:grid!important;pointer-events:none!important;animation:fv-startup-exit .24s ease-out var(--fv-exit-delay,0ms) forwards}
 html[data-fv-boot="ready"][data-fv-hero-entry] #fv-startup{animation-duration:640ms;animation-timing-function:cubic-bezier(.52,0,.48,1)}
 html[data-fv-boot="ready"][data-fv-hero-entry] #fv-startup-title svg{animation:fv-wordmark-arrive 470ms cubic-bezier(.22,.72,.26,1) var(--fv-exit-delay) both}
 html[data-fv-boot="ready"][data-fv-hero-entry] #fv-startup-progress{animation:fv-startup-exit 170ms ease-out var(--fv-exit-delay) forwards}
 html[data-fv-boot="ready"][data-fv-hero-entry] #fv-home-stage .fv-home-ctas>*,html[data-fv-boot="ready"][data-fv-hero-entry] #fv-home-stage .fv-home-tagline{animation:fv-hero-controls 380ms ease-out calc(var(--fv-exit-delay) + var(--fv-entry-offset,180ms)) backwards}
 #fv-home-stage .fv-home-tagline{--fv-entry-offset:120ms}
 #fv-home-stage .fv-home-quick{--fv-entry-offset:225ms}
 #fv-home-stage #fv-web-create{--fv-entry-offset:260ms}
 html[data-fv-hero-entry] #fv-home-stage .fv-home-ctas>:focus-within{animation:none!important}

}
""")
    change('const curtain = document.getElementById(\'fv-startup\');', """const curtain = document.getElementById('fv-startup');
      const frame=curtain?.querySelector('.fv-opening-frame');
      const intro=frame?.getAnimations()[0];
      const remaining=intro?Math.max(0,940-(Number(intro.currentTime)||0)):0;
      const motion=matchMedia('(prefers-reduced-motion: no-preference)').matches && !document.hidden;
      const hero=document.querySelector('#fv-home-stage .fv-home-main .fv-home-wordmark');
      const from=curtain?.querySelector('#fv-startup-title svg')?.getBoundingClientRect();
      const to=hero?.getBoundingClientRect();
      if(motion && document.body.classList.contains('fervor-home-open') && to?.width && from?.width && to.height && from.height){
        curtain.style.setProperty('--fv-logo-x',(to.x+to.width/2-from.x-from.width/2)+'px');
        curtain.style.setProperty('--fv-logo-y',(to.y+to.height/2-from.y-from.height/2)+'px');
        curtain.style.setProperty('--fv-logo-scale',String(Math.min(to.width/from.width,to.height/from.height)));
        root.setAttribute('data-fv-hero-entry','');
      }
      root.style.setProperty('--fv-exit-delay',(motion?remaining:0)+'ms');
      function finishEntry(){
        curtain?.remove();root.removeAttribute('data-fv-hero-entry');root.style.removeProperty('--fv-exit-delay');
      }
      if(!motion)finishEntry();
      else {
        const cleanup=setTimeout(finishEntry,remaining+780);
        curtain?.addEventListener('animationend',event=>{
          if(event.target===curtain && event.animationName==='fv-startup-exit'){clearTimeout(cleanup);finishEntry();}
        });
      }""")
