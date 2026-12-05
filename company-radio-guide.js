  const guide=panel.querySelector('.radio-guide');
  const details=guide.querySelector('details');
  const nowPlaying=guide.querySelector('.radio-now');
  const listings=guide.querySelector('ol');
  const notice=guide.querySelector('.radio-notice');
  const localTime=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  let guideRequest,guideTimer;
  const radioDetails=panel.querySelector('#radio-details');
  const disclosure=panel.querySelector('[data-radio-disclosure]');
  const programme=panel.querySelector('#radio-programme');
  const programmeToggle=panel.querySelector('[data-radio-programme-toggle]');
  programmeToggle.addEventListener('click',()=>{
    programme.hidden=!programme.hidden;
    programmeToggle.setAttribute('aria-expanded',String(!programme.hidden));
    updateGuide();
  });
  function setRadioExpanded(open){
    radioDetails.hidden=!open;
    disclosure.setAttribute('aria-expanded',String(open));
    if(state==='idle')status.textContent=open?'Paused':'';
  }
  disclosure.addEventListener('click',()=>{
    setRadioExpanded(radioDetails.hidden);
    updateGuide();
  });
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!radioDetails.hidden){
      setRadioExpanded(false);
      updateGuide();
      disclosure.focus();
      event.preventDefault();
    }
  });
  function updateGuide(){
    const visible=mode==='live'&&!radioDetails.hidden&&!programme.hidden;
    guide.hidden=!visible;
    if(!visible||document.hidden){
      guideRequest?.abort();guideRequest=null;
      clearTimeout(guideTimer);guideTimer=0;
      if(!visible)details.open=false;
      return;
    }
    if(!guideRequest&&!guideTimer)loadGuide();
  }
  async function loadGuide(){
    const request=new AbortController();
    guideRequest=request;
    try{
      const response=await fetch(api+'/schedule',{signal:request.signal,cache:'no-store'});
      if(!response.ok)throw Error();
      const {programmes,partial}=await response.json();
      if(guideRequest!==request)return;
      const now=Date.now();
      const current=programmes.find(p=>Date.parse(p.start)<=now&&now<Date.parse(p.end));
      const next=programmes.filter(p=>now<Date.parse(p.start)&&Date.parse(p.start)<now+5*3600000);
      nowPlaying.textContent=current?'On BBC now · '+current.title:'Current programme unavailable';
      listings.replaceChildren(...next.map(p=>{
        const row=document.createElement('li'),time=document.createElement('time');
        time.dateTime=p.start;time.textContent=localTime.format(new Date(p.start));
        row.append(time,document.createTextNode(p.title));return row;
      }));
      notice.textContent=partial?'Some listings are unavailable.':next.length?'':'No upcoming listings.';
    }catch{
      if(guideRequest!==request)return;
      nowPlaying.textContent='Current programme unavailable';
      listings.replaceChildren();notice.textContent='Schedule temporarily unavailable.';
    }finally{
      if(guideRequest===request){
        guideRequest=null;
        guideTimer=setTimeout(()=>{guideTimer=0;updateGuide();},60000);
      }
    }
  }
  document.addEventListener('visibilitychange',updateGuide);
