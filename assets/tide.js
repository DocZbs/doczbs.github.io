(() => {
  const mural = document.querySelector('.mural');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mask = document.createElement('canvas');
  mask.width = 600;
  mask.height = 560;
  const pen = mask.getContext('2d', {willReadFrequently:true});
  if (!pen || !window.IntersectionObserver) return;

  // Sample the actual mural geometry once, retaining strokes, fills and gilt details.
  function sample(symbol) {
    pen.resetTransform();
    pen.clearRect(0,0,600,560);
    const matrix = symbol.transform.baseVal.consolidate()?.matrix;
    if (matrix) pen.setTransform(matrix);
    for (const el of symbol.matches('circle') ? [symbol] : symbol.children) {
      const path = new Path2D(el.getAttribute('d') || '');
      if (el.matches('circle')) path.arc(el.cx.baseVal.value,el.cy.baseVal.value,el.r.baseVal.value,0,2*Math.PI);
      if (el.matches('.m-l')) {
        pen.strokeStyle='#fff';
        pen.lineWidth=4;
        pen.stroke(path);
      } else {
        pen.fillStyle=el.matches('.m-gold-fill')?'#f00':'#888';
        pen.fill(path);
      }
    }
    const data=pen.getImageData(0,0,600,560).data;
    const result=[];
    for(let y=0;y<560;y+=5) for(let x=0;x<600;x+=4){
      const i=4*(600*y+x);
      if(data[i+3]<70) continue;
      const gold=data[i+1]<60;
      const edge=data[i+1]>185;
      const chars=gold?'*+×#':edge?'#%01':'/:+=·';
      result.push({x,y,gold,edge,char:chars[(x/4*17+y/5*7)%chars.length]});
    }
    return result;
  }
  const symbols = {};
  for(const el of mural.querySelectorAll('[data-symbol]')) symbols[el.dataset.symbol]=sample(el);
  const visible = new Set();
  let frame=0, last=-100;
  const watch = new IntersectionObserver(entries => {
    for(const e of entries) {
      if(e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    wake();
  });
  function mount(host,kind){
    const canvas=document.createElement('canvas');
    canvas.className='tide';
    canvas.dataset.kind=kind;
    canvas.setAttribute('aria-hidden','true');
    canvas.width=1200;
    canvas.height=kind==='scene'?1120:440;
    host.append(canvas);
    watch.observe(canvas);
  }
  mount(mural.parentElement,'scene');
  document.querySelectorAll('.card:not(.has-mural) .head').forEach((h,i)=>{
    mount(h,['bird','ship','sun','bird'][i%4]);
  });

  const halos=mural.querySelectorAll('circle[cx="522"]:not([data-symbol])');
  function paint(canvas,t){
    const ctx=canvas.getContext('2d');
    const kind=canvas.dataset.kind;
    const scene=kind==='scene';
    const style=getComputedStyle(canvas);
    const ink=style.color;
    const gold=style.getPropertyValue('--gold');
    // Measure the mural in its own coordinates so a short swipe works on tall screens too.
    const rect=canvas.getBoundingClientRect();
    const clamp=v=>Math.max(0,Math.min(1,v));
    const progress=scene
      ? clamp(scrollY/(Math.max(0,rect.top+scrollY-40)+rect.height*.62))
      : clamp((innerHeight-rect.top)/(innerHeight*.85));
    const p=reduced.matches ? 0 : progress;
    const sunX=-192*p, sunY=-30*p;
    if(scene){
      // Keep both SVG halos attached to the character sun.
      for(const ring of halos){
        ring.setAttribute('transform', 'translate('+sunX+' '+sunY+')');
      }
    }else{
      const title=canvas.parentElement.querySelector('h2').getBoundingClientRect();
      const space=Math.max(0,canvas.parentElement.getBoundingClientRect().right-title.right-rect.width-12);
      const travel=kind==='bird' ? p : Math.sin(Math.PI*p);
      canvas.style.transform='translateX('+(-space*travel)+'px)';
    }
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,600,560);
    ctx.font='bold 7.2px monospace';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    for(const name of scene?['bird','ship','sun']:[kind]){
      ctx.save();
      if(scene && name==='bird'){
        ctx.translate(262+137*p,168+86*p);
        // The source beak points left; the mural travels right on scroll down.
        const size=1-.39*p;
        ctx.scale(-size,size);
        ctx.translate(-246,-168);
      }else if(scene && name==='ship'){
        ctx.translate(98*p,-9*Math.sin(p*Math.PI));
      }else if(scene){
        ctx.translate(sunX,sunY);
      }else{
        const [cx,cy,k]={bird:[248,182,.95],ship:[230,380,1.65],sun:[522,92,2.2]}[name];
        ctx.translate(410-175*p,110);
        ctx.scale(k,k);
        ctx.translate(-cx,-cy);
      }
      for(const point of symbols[name]){
        let {x,y,gold:g,edge,char}=point;
        ctx.fillStyle=g?gold:ink;
        ctx.globalAlpha=g||edge?1:.58;
        if(name==='bird'){
          const wing=Math.min(1,Math.abs(x-235)/175);
          y+=y<175?wing*wing*12*Math.sin(t*1.8+p*5):wing*6*Math.sin(t*2-x*.04);
        }else if(name==='ship'){
          y+=4*Math.sin(t*1.7+p*6)+(x-230)*.045*Math.cos(t*1.7);
        }else{
          const r=Math.hypot(x-522,y-92);
          ctx.globalAlpha=.75+.25*Math.cos(r*.25-t*2-p*10);
          if(r<22) char='#';
        }
        ctx.fillText(char,x,y);
      }
      ctx.restore();
    }
    if(scene) mural.classList.add('rendered');
  }
  function wake(){
    if(!frame && visible.size && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(reduced.matches || now-last>=30){
      for(const canvas of visible) paint(canvas,reduced.matches?0:now/1000);
      last=now;
    }
    if(!reduced.matches) wake();
  }
  reduced.addEventListener('change',wake);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',wake);
  new MutationObserver(wake).observe(document.documentElement,{attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',wake);
})();
