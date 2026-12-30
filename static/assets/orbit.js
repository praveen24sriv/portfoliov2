(() => {
  'use strict';
  const canvas = document.querySelector('#orbit');
  const button = document.querySelector('#motion-toggle');
  if (!canvas || !button) return;
  const stage = canvas.parentElement;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const TAU = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches, visible = true, raf = 0, w = 0, h = 0, time = 0, previous = 0, lastDraw = 0;
  let targetX = 0, targetY = 0, pointerX = 0, pointerY = 0;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const sin = Math.sin, cos = Math.cos;
  const rotate = (p, x, y, z) => {
    const a = p[0], b = p[1] * cos(x) - p[2] * sin(x), c = p[1] * sin(x) + p[2] * cos(x);
    const d = a * cos(y) + c * sin(y), e = -a * sin(y) + c * cos(y);
    return [d * cos(z) - b * sin(z), d * sin(z) + b * cos(z), e];
  };
  // A gyroscope constructed from true 3D torus meshes, with independent axes.
  const rings = [
    { r:1.30, tube:.085, color:[172,193,199], tilt: .72, phase:.32, speed:.20 },
    { r:1.04, tube:.073, color:[198,191,161], tilt:1.28, phase:2.1, speed:-.27 },
    { r:.76, tube:.077, color:[130,172,183], tilt:.93, phase:4.5, speed:.33 }
  ];
  const N = 64, M = 10;
  const meshes = rings.map(r => {
    const vertices = [], normals = [], faces = [];
    for (let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const u = i*TAU/N, v = j*TAU/M, cv = cos(v), sv = sin(v), cu = cos(u), su = sin(u);
      vertices.push([(r.r+r.tube*cv)*cu,(r.r+r.tube*cv)*su,r.tube*sv]);
      normals.push([cv*cu,cv*su,sv]);
    }
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const a=i*M+j,b=((i+1)%N)*M+j,c=((i+1)%N)*M+(j+1)%M,d=i*M+(j+1)%M;
      faces.push([a,b,c,d]);
    }
    return {r,vertices,normals,faces};
  });
  function draw() {
    if (!w || !h) return;
    ctx.clearRect(0,0,w,h);
    const scale = Math.min(w,h) * .318, cx = w/2, cy = h/2;
    const faces = [];
    const project = p => {
      const f=4.8/(4.8-p[2]);
      return [cx+p[0]*scale*f,cy+p[1]*scale*f,p[2]];
    };
    for(const {r,vertices,normals,faces:quads} of meshes){
      const rx = r.tilt + .29*sin(time*r.speed+r.phase), ry = .60*cos(time*r.speed+r.phase)+pointerX*.35, rz = r.phase + time*r.speed*.42 + pointerY*.24;
      const transform = p=>rotate(rotate(p,rx,ry,rz),.12+pointerY*.16,-.18+pointerX*.2,0);
      const points=vertices.map(p=>project(transform(p)));
      const ns=normals.map(transform);
      for(const ids of quads){
        const norm=ns[ids[0]];
        if(norm[2]<-.14) continue;
        const z=ids.reduce((a,i)=>a+points[i][2],0)/4;
        const dot=clamp(norm[0]*-.46+norm[1]*-.63+norm[2]*.63,0,1);
        const spec=Math.pow(clamp(norm[0]*-.23+norm[1]*-.36+norm[2]*.9,0,1),15);
        const col=r.color.map(v=>Math.round(clamp(v*(.40+.74*dot)+90*spec,0,255)));
        faces.push({z, points:ids.map(i=>points[i]), color:'rgb('+col.join(',')+')'});
      }
    }
    // Draw the core in the same depth order as the rings.
    faces.push({z:0,core:true});
    faces.sort((a,b)=>a.z-b.z);
    for(const face of faces){
      if(face.core){
        const rr=scale*.235;
        const g=ctx.createRadialGradient(cx-rr*.33,cy-rr*.39,rr*.05,cx,cy,rr);
        g.addColorStop(0,'#ffd2af');g.addColorStop(.28,'#ff8c64');g.addColorStop(.65,'#e44c32');g.addColorStop(1,'#7d241d');
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.fill();
      }else{
        const p=face.points;
        ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let j=1;j<p.length;j++)ctx.lineTo(p[j][0],p[j][1]);ctx.closePath();
        ctx.fillStyle=face.color;ctx.strokeStyle=face.color;ctx.lineWidth=.65;ctx.fill();ctx.stroke();
      }
    }
    // A small fixed reticle around the sculpture instead of extra moving elements.
    ctx.strokeStyle='rgba(209,226,230,.32)';ctx.lineWidth=1;
    for (const x of [-1,1]) for(const y of [-1,1]){
      const a=cx+x*scale*1.46,b=cy+y*scale*1.46;
      ctx.beginPath();ctx.moveTo(a-x*10,b);ctx.lineTo(a,b);ctx.lineTo(a,b-y*10);ctx.stroke();
    }
  }
  function render(now){
    raf=0;
    if(paused||!visible||document.hidden)return;
    if(previous)time+=Math.min((now-previous)/1000,.06);
    previous=now;
    if(now-lastDraw>=(w<450?55:34)){
      pointerX+=(targetX-pointerX)*.09;pointerY+=(targetY-pointerY)*.09;
      draw();lastDraw=now;
    }
    raf=requestAnimationFrame(render);
  }
  function update(){
    button.setAttribute('aria-pressed',String(paused));
    button.textContent=paused?'Resume motion ▶':'Pause motion Ⅱ';
    if(raf){cancelAnimationFrame(raf);raf=0;}
    previous=0;
    if(!paused&&visible&&!document.hidden)raf=requestAnimationFrame(render);
    else draw();
  }
  function size(){
    const bounds=stage.getBoundingClientRect();
    w=bounds.width;h=bounds.height;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,1.6);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    draw();stage.classList.add('ready');button.hidden=false;
  }
  button.addEventListener('click',()=>{paused=!paused;update();});
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const r=stage.getBoundingClientRect();
    targetX=clamp((e.clientX-r.left)/r.width*2-1,-1,1);
    targetY=clamp((e.clientY-r.top)/r.height*2-1,-1,1);
  });
  stage.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
  if('ResizeObserver'in window)new ResizeObserver(size).observe(stage);else addEventListener('resize',size);
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update();},{threshold:.05}).observe(stage);
  document.addEventListener('visibilitychange',update);
  reduced.addEventListener?.('change',e=>{paused=e.matches;update();});
  size();update();
})();
