// Only the appearance preference crosses the boundary between the site and Studio.
(() => {
  if (window.parent === window || !window.FervorTheme) return;
  const origin = document.referrer ? new URL(document.referrer).origin : location.origin;
  const companyOrigins = ['https://usefervor.com', 'https://www.usefervor.com', 'https://usefervor-landing.onrender.com'];
  if (origin !== location.origin && !companyOrigins.includes(origin)) return;
  const target = origin === 'null' ? '*' : origin;
  function announce() {
    parent.postMessage({type:'fervor-theme', theme:window.FervorTheme.get()}, target);
  }
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== origin || event.data?.type !== 'fervor-set-theme') return;
    if (['art','art-light','auto','light','dark'].includes(event.data.theme)) window.FervorTheme.set(event.data.theme);
  });
  window.addEventListener('fervor:theme-change', announce);
  function reportHome() {
    parent.postMessage({type:'fervor-home-state', open:document.body.classList.contains('fervor-home-open')},target);
  }
  new MutationObserver(reportHome).observe(document.body,{attributes:true,attributeFilter:['class']});
  reportHome();
  announce();
})();
