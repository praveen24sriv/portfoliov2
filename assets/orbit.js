(() => {
  const root = document.documentElement, body = document.body;
  const theme = document.querySelector('.theme-switch');
  const menu = document.querySelector('.menu');
  const navigation = document.querySelector('#navigation');
  const meta = document.querySelector('meta[name="theme-color"]');
  function setMenu(open) {
    menu.setAttribute('aria-expanded',String(open));
    menu.textContent = open ? 'Close' : 'Menu';
    navigation.classList.toggle('open',open);
  }
  menu.addEventListener('click',()=>setMenu(!navigation.classList.contains('open')));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && navigation.classList.contains('open')){setMenu(false);menu.focus()}
  });
  document.addEventListener('focusin',e=>{if(!navigation.contains(e.target)&&!menu.contains(e.target))setMenu(false)});
  matchMedia('(max-width:760px)').addEventListener?.('change',()=>setMenu(false));
  function applyTheme(value){
    root.dataset.theme=value==='light'?'light':'dark';
    const light=root.dataset.theme==='light';
    meta.content=light?'#edf2e9':'#0c110f';
    theme.title='Switch to '+(light?'dark':'light')+' mode';
    theme.setAttribute('aria-label',theme.title);
    theme.hidden=false;
    if(ctx)draw();
  }
  theme.addEventListener('click',()=>{
    applyTheme(root.dataset.theme==='light'?'dark':'light');
    try{localStorage.setItem('prs-theme',root.dataset.theme)}catch{}
  });
  addEventListener('storage',e=>{if(e.key==='prs-theme')applyTheme(e.newValue)});
  const canvas = document.querySelector('#field'), ctx = canvas?.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:760px)');
  const cards = [...document.querySelectorAll('.project')];
  const sections = [...document.querySelectorAll('main section[id]')];
  const nav = [...document.querySelectorAll('nav a[href*="#"]')];
  const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a,x));
  let paused = reduced.matches, progress = 0, targetProgress = 0, ticking = false;
  let w=0,h=0,clock=0,last=0,frame=0,visible=true,dx=0,dy=0,mx=0,my=0;
  const {sin,cos,PI}=Math;
  const tau=PI*2;
  // Sample a closed space curve and build an orthogonal frame for each rib.
  function center(t) {
    const r=1+.38*cos(3*t);
    return [r*cos(2*t),r*sin(2*t),.56*sin(3*t)];
  }
  const norm=v=>{const d=Math.hypot(...v);return v.map(n=>n/d)};
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  function makeRibs(n){
    return Array.from({length:n},(_,i)=>{
      const t=tau*i/n, p=center(t), v=norm(center(t+.001).map((x,k)=>x-p[k]));
      const a=norm(cross(v,[0,0,1])),b=cross(v,a);
      return {origin:p,axisA:a,axisB:b,p:[0,0,0],a:[0,0,0],b:[0,0,0],t};
    });
  }
  let ribs=[], ratio=1;
  const gradients=new Map();
  const circle=Array.from({length:45},(_,i)=>[cos(i*tau/44),sin(i*tau/44)]);
  function draw(){
    if(!ctx||!w||!h)return;
    const mobile=small.matches, day=root.dataset.theme==='light', q=paused?0:progress;
    const radius=(mobile?Math.min(w*.245,h*.243):Math.min(w*.165,h*.219))*(1+q*(mobile?.38:.74));
    const x0=w*(mobile?.59:.777)-q*w*.12, y0=h*(mobile?.49:.476)+q*h*.07;
    const ax=.58+.22*sin(clock*.42)+dy*.27+q*1.8, ay=-.37+.32*cos(clock*.35)+dx*.33+q*1.5, az=-.64+clock*.084+q*1.45;
    const u=cos(ax),v=sin(ax),c=cos(ay),d=sin(ay),e=cos(az),f=sin(az);
    function turn([x,y,z],out){
      const j=y*u-z*v,k=y*v+z*u,l=x*c+k*d;
      out[0]=l*e-j*f;out[1]=l*f+j*e;out[2]=k*c-x*d;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='source-over';
    const glow=ctx.createRadialGradient(x0,y0,0,x0,y0,radius*2.15);
    glow.addColorStop(0,day?'#73ac8522':'#43917e37');glow.addColorStop(.55,day?'#cabb7520':'#b2914520');glow.addColorStop(1,'#42745900');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    for(const rib of ribs){
      turn(rib.origin,rib.p);turn(rib.axisA,rib.a);turn(rib.axisB,rib.b);
    }
    ribs.sort((a,b)=>a.p[2]-b.p[2]||a.t-b.t);
    ctx.lineJoin='round';
    for(const {p,a,b,t} of ribs){
      const r=.352+.10*sin(t*3-clock*.61)+.044*cos(5*t+clock*.48);
      // Reuse normalized gradients instead of constructing hundreds on every frame.
      const hueIndex=Math.round(60.5*(1+cos(2*t+clock*.27)));
      const key=hueIndex+(day?128:0);
      let g=gradients.get(key);
      if(!g){
        const hue=44+hueIndex;
        const tone=(h,l,opacity)=>'hsla('+h+','+(day?72:83)+'%,'+(day?l*.47:l)+'%,'+opacity+')';
        g=ctx.createLinearGradient(-1,-1,1,1);
        g.addColorStop(0,tone(hue,80,.86));
        g.addColorStop(.28,tone(hue+7,68,.52));
        g.addColorStop(.57,tone(hue+14,46,.19));
        g.addColorStop(.86,tone(hue-7,76,.92));
        g.addColorStop(1,day?'#235c48':'#fff6cf');
        gradients.set(key,g);
      }
      const k=radius*5/(5-p[2]),px=x0+p[0]*k,py=y0+p[1]*k,unit=r*k;
      ctx.setTransform(unit*ratio,0,0,unit*ratio,px*ratio,py*ratio);
      ctx.beginPath();
      for(let i=0;i<circle.length;i++){
        const s=circle[i][0],j=circle[i][1];
        const z=p[2]+r*(a[2]*s+b[2]*j),scale=radius*5/(5-z);
        ctx.lineTo(((p[0]+r*(a[0]*s+b[0]*j))*scale-p[0]*k)/unit,((p[1]+r*(a[1]*s+b[1]*j))*scale-p[1]*k)/unit);
      }
      ctx.closePath();ctx.fillStyle=day?'rgba(237,242,233,.10)':'rgba(7,17,14,.095)';ctx.fill();
      ctx.globalAlpha=clamp(.78+p[2]*.20,.46,1);
      ctx.strokeStyle=g;ctx.lineWidth=(mobile?.84:1.12)/unit;ctx.stroke();ctx.globalAlpha=1;
    }
  }
  function size(){
    if(!ctx)return;
    const box=canvas.getBoundingClientRect();w=box.width;h=box.height;
    if(!w||!h)return;
    ratio=Math.min(devicePixelRatio||1,1.65,2100/w);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    ribs=makeRibs(small.matches?166:290);draw();
  }
  function animate(now){
    frame=0;
    if(!visible||paused||document.hidden)return;
    // Use elapsed time so the motion stays consistent across screen refresh rates.
    const dt=last?clamp((now-last)/1000,0,.05):0;
    last=now;
    clock+=dt;
    const follow=1-Math.exp(-dt*5);
    dx+=(mx-dx)*follow;dy+=(my-dy)*follow;
    progress+=(targetProgress-progress)*(1-Math.exp(-dt*8));
    draw();
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    if(!ctx)return;
    cancelAnimationFrame(frame);frame=0;last=0;
    if(visible&&!paused&&!document.hidden)frame=requestAnimationFrame(animate);
    else if(visible)draw();
  }
  function update(){
    ticking=false;
    const y=scrollY,H=innerHeight;
    root.style.setProperty('--progress',clamp(y/Math.max(1,root.scrollHeight-H)));
    body.classList.toggle('scrolled',y>12);
    targetProgress=clamp(y/H);
    const active=sections.filter(s=>s.getBoundingClientRect().top<H*.36).pop()?.id;
    nav.forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
    const bounds=cards.map(el=>el.getBoundingClientRect());
    const stackable=!paused&&innerWidth>=960&&H>=780&&bounds.every(rect=>rect.height<H-130)&&!document.querySelector('.project details[open]');
    body.classList.toggle('stackable',stackable);
    cards.forEach((el,i)=>{
      const rect=bounds[i],next=bounds[i+1];
      const stack=next&&stackable?clamp((rect.bottom-next.top)/rect.height):0;
      el.style.transform=paused?'none':'scale('+(1-stack*.044)+')';
      el.style.setProperty('--lift',paused?'0px':clamp((rect.top+rect.height*.5-H*.5)/H,-.6,.6)*34+'px');
    });
  }
  function schedule(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
  addEventListener('pointermove',ev=>{if(ev.pointerType==='mouse'){mx=ev.clientX/innerWidth*2-1;my=ev.clientY/innerHeight*2-1}},{passive:true});
  // Move the original content, so each project has one description at every size.
  const compact=matchMedia('(max-width:760px), (max-width:900px) and (max-height:500px)');
  for(const card of cards){
    const info=card.querySelector('.project-info');
    const description=info.querySelector('.project-tagline + p'), tags=info.querySelector('.tags');
    const notes=info.querySelector('details'), summary=notes.querySelector('summary');
    const links=info.querySelector('.project-links');
    function layout(){
      if(compact.matches){
        summary.after(description,tags);
        summary.textContent='Project details';
      }else{
        links.before(description,tags);
        summary.textContent='Engineering notes';
      }
      schedule();
    }
    compact.addEventListener?.('change',layout);
    layout();
    const art=card.querySelector('.project-art');
    art.addEventListener('pointermove',ev=>{
      if(paused||ev.pointerType!=='mouse')return;
      const box=art.getBoundingClientRect(),x=(ev.clientX-box.left)/box.width,y=(ev.clientY-box.top)/box.height;
      art.style.setProperty('--rx',(0.5-y)*8+'deg');art.style.setProperty('--ry',(x-.5)*10+'deg');
      art.style.setProperty('--x',100*x+'%');art.style.setProperty('--y',100*y+'%');
    });
    art.addEventListener('pointerleave',()=>art.removeAttribute('style'));
    card.querySelector('details').addEventListener('toggle',schedule);
  }
  if('ResizeObserver' in window){
    const observer=new ResizeObserver(schedule);
    cards.forEach(c=>observer.observe(c));
  }
  if(ctx){
    if('ResizeObserver' in window)new ResizeObserver(size).observe(canvas);else addEventListener('resize',size);
    if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
    document.addEventListener('visibilitychange',sync);size();sync();
  }
  reduced.addEventListener?.('change',ev=>{paused=ev.matches;sync();schedule()});
  applyTheme(root.dataset.theme);
  update();
})();
