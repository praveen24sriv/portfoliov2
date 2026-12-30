(() => {
  const root = document.documentElement, body = document.body;
  const canvas = document.querySelector('#field'), ctx = canvas?.getContext('2d');
  const button = document.querySelector('#motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:760px)');
  const cards = [...document.querySelectorAll('.project')];
  const sections = [...document.querySelectorAll('main section[id]')];
  const nav = [...document.querySelectorAll('nav a[href*="#"]')];
  const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a,x));
  let paused = reduced.matches, progress = 0, ticking = false;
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
      return {p,a,b,t};
    });
  }
  let ribs=[];
  const circle=Array.from({length:45},(_,i)=>[cos(i*tau/44),sin(i*tau/44)]);
  function draw(){
    if(!ctx||!w||!h)return;
    const mobile=small.matches, q=paused?0:progress;
    const radius=(mobile?Math.min(w*.298,h*.282):Math.min(w*.165,h*.219))*(1+q*.74);
    const x0=w*(mobile?.65:.777)-q*w*.12, y0=h*(mobile?.52:.476)+q*h*.07;
    const ax=.58+.22*sin(clock*.42)+dy*.27+q*1.8, ay=-.37+.32*cos(clock*.35)+dx*.33+q*1.5, az=-.64+clock*.084+q*1.45;
    const u=cos(ax),v=sin(ax),c=cos(ay),d=sin(ay),e=cos(az),f=sin(az);
    function turn([x,y,z]){
      const j=y*u-z*v,k=y*v+z*u,l=x*c+k*d;
      return [l*e-j*f,l*f+j*e,k*c-x*d];
    }
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='source-over';
    const glow=ctx.createRadialGradient(x0,y0,0,x0,y0,radius*2.15);
    glow.addColorStop(0,'#287ca637');glow.addColorStop(.55,'#385dd629');glow.addColorStop(1,'#16486b00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    const layers=ribs.map(({p,a,b,t})=>({p:turn(p),a:turn(a),b:turn(b),t})).sort((a,b)=>a.p[2]-b.p[2]);
    ctx.lineJoin='round';
    for(const {p,a,b,t} of layers){
      const r=.352+.10*sin(t*3-clock*.61)+.044*cos(5*t+clock*.48);
      const light=clamp(.53+p[2]*.28);
      const shade=.5+.5*cos(2*t+clock*.27);
      const hue=166+shade*78;
      const k=radius*5/(5-p[2]),px=x0+p[0]*k,py=y0+p[1]*k;
      const g=ctx.createLinearGradient(px-r*k,py-r*k,px+r*k,py+r*k);
      g.addColorStop(0,'hsla('+hue+',92%,76%,'+(.41+light*.5)+')');
      g.addColorStop(.28,'hsla('+(hue+8)+',93%,68%,'+(.18+light*.43)+')');
      g.addColorStop(.57,'hsla('+(hue+17)+',93%,46%,.15)');
      g.addColorStop(.86,'hsla('+(hue-9)+',100%,76%,'+(.25+light*.68)+')');
      g.addColorStop(1,'rgba(205,255,250,.92)');
      ctx.beginPath();
      for(const [s,j] of circle){
        const z=p[2]+r*(a[2]*s+b[2]*j),scale=radius*5/(5-z);
        ctx.lineTo(x0+(p[0]+r*(a[0]*s+b[0]*j))*scale,y0+(p[1]+r*(a[1]*s+b[1]*j))*scale);
      }
      ctx.closePath();ctx.fillStyle='rgba(4,13,32,.085)';ctx.fill();
      ctx.strokeStyle=g;ctx.lineWidth=mobile?.84:1.12;ctx.stroke();
    }
  }
  function size(){
    if(!ctx)return;
    const box=canvas.getBoundingClientRect();w=box.width;h=box.height;
    const ratio=Math.min(devicePixelRatio||1,1.65,2100/w);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    ribs=makeRibs(small.matches?166:290);draw();
  }
  function animate(now){
    frame=0;
    if(!visible||paused||document.hidden)return;
    if(now-last>=(small.matches?49:32)){
      clock+=Math.min((now-last)/1000,.075);last=now;
      dx+=(mx-dx)*.085;dy+=(my-dy)*.085;draw();
    }
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    if(!ctx)return;
    cancelAnimationFrame(frame);frame=0;last=0;
    button.hidden=false;button.textContent=paused?'▷ Play motion':'Ⅱ Pause motion';
    if(visible&&!paused&&!document.hidden)frame=requestAnimationFrame(animate);
    else if(visible)draw();
  }
  function update(){
    ticking=false;
    const y=scrollY,H=innerHeight;
    root.style.setProperty('--progress',clamp(y/Math.max(1,root.scrollHeight-H)));
    body.classList.toggle('scrolled',y>12);
    progress=clamp(y/H);
    const active=sections.filter(s=>s.getBoundingClientRect().top<H*.36).pop()?.id;
    nav.forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
    const bounds=cards.map(el=>el.getBoundingClientRect());
    cards.forEach((el,i)=>{
      const rect=bounds[i],next=bounds[i+1];
      const stack=next&&innerWidth>=960&&H>=780&&!document.querySelector('.project details[open]')?clamp((rect.bottom-next.top)/rect.height):0;
      el.style.transform=paused?'none':'scale('+(1-stack*.044)+')';
      el.style.setProperty('--lift',paused?'0px':clamp((rect.top+rect.height*.5-H*.5)/H,-.6,.6)*34+'px');
    });
  }
  function schedule(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
  addEventListener('pointermove',ev=>{if(ev.pointerType==='mouse'){mx=ev.clientX/innerWidth*2-1;my=ev.clientY/innerHeight*2-1}},{passive:true});
  for(const card of cards){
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
  if(ctx){
    button.addEventListener('click',()=>{paused=!paused;sync();schedule()});
    if('ResizeObserver' in window)new ResizeObserver(size).observe(canvas);else addEventListener('resize',size);
    if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
    document.addEventListener('visibilitychange',sync);size();sync();
  }
  reduced.addEventListener?.('change',ev=>{paused=ev.matches;sync();schedule()});
  update();
})();
