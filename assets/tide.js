// A single character atlas, shared by the mural and the chapter headings.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mural = document.querySelector('.mural-wrap');
  const atlas = document.createElement('canvas');
  atlas.width = 480;
  atlas.height = 200;
  const pen = atlas.getContext('2d');
  if (!pen || !window.IntersectionObserver) return;

  // Back, flukes, ventral pleats and near flipper.
  function fill(path, shade) {
    pen.fillStyle = shade;
    pen.fill(new Path2D(path));
  }
  fill('M18 84 Q9 60 68 47 C149 21 209 51 263 69 Q285 64 301 50 L298 76 C352 94 385 98 408 61 Q382 54 368 18 Q406 19 420 44 Q443 21 473 32 Q446 64 426 64 C399 140 297 97 210 136 Q90 172 18 84Z','#fff');
  fill('M18 82 Q96 117 209 101 L250 125 Q97 184 18 82','#888');
  fill('M128 105 Q170 107 237 169 Q163 177 128 105','#ddd');
  const pixels = pen.getImageData(0,0,480,200).data;
  const points = [];
  for (let y=0; y<200; y+=8) {
    for (let x=0; x<480; x+=6) {
      const i = (y*480+x)*4;
      if (pixels[i+3]<128 || Math.hypot(x-78,y-80)<10) continue;
      const ink = pixels[i];
      const band = Math.sin(x*.14-y*.08);
      const chars = ink<180 ? '/:.' : y<65+band*6 ? '#%8@' : '01+=<>*';
      points.push({x,y, char:chars[(x/6*13+y/8*7+x*y)%chars.length],
        alpha:ink<180 ? .52 : .84+.15*band});
    }
  }

  const visible = new Set();
  let frame=0, last=-100;
  const watch = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    wake();
  });
  for (const host of [mural,...document.querySelectorAll('.card:not(.has-mural) .head')]) {
    const sea = document.createElement('canvas');
    sea.className = 'tide';
    sea.setAttribute('aria-hidden','true');
    sea.width=1200;
    sea.height=440;
    host.append(sea);
    watch.observe(sea);
  }
  function paint(sea,t) {
    const ctx=sea.getContext('2d');
    const hero=sea.parentElement===mural;
    const style=getComputedStyle(sea);
    const p=reduced.matches ? 0 : hero ? Math.min(1,Math.max(0,scrollY/innerHeight))
      : 1-sea.getBoundingClientRect().top/innerHeight;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,600,220);
    ctx.fillStyle=style.color;
    ctx.font='bold 10px monospace';
    ctx.globalAlpha=.38;
    for(let i=0;i<90;i++){
      const x=600-((i*137+t*9+p*210)%600);
      const y=16+(i*47)%190+5*Math.sin(t+i);
      ctx.fillText(i%6 ? '·' : '+',x,y);
    }
    ctx.save();
    ctx.translate(94-p*104+9*Math.sin(t*.6),32+4*Math.sin(t));
    ctx.rotate(.025+.02*Math.sin(t));
    for(const {x,y,char,alpha} of points){
      const u=x/480;
      const dy=20*u*u*Math.sin(t*1.6-5*u+p*7);
      ctx.globalAlpha=alpha;
      ctx.fillText(char,x,y+dy);
    }
    ctx.globalAlpha=1;
    ctx.fillStyle=style.getPropertyValue('--gold');
    ctx.beginPath();
    ctx.arc(78,78,5,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
  function wake(){
    if(!frame && visible.size && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(reduced.matches || now-last>=40){
      for(const sea of visible) paint(sea,reduced.matches ? 0 : now/1000);
      last=now;
    }
    if(!reduced.matches) wake();
  }
  reduced.addEventListener('change',wake);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',wake);
  new MutationObserver(wake).observe(document.documentElement,{attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',wake);
})();
