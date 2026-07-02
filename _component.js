class Component extends DCLogic {
  state = { loaded:false, cart:[], cartOpen:false, openFaq:-1, tIndex:0, lightbox:null, filter:'all', toast:null };

  componentDidMount(){
    const p = this.props || {};
    this.reduce = p.reduceMotion ?? false;
    // belt-and-suspenders loader dismissal (CSS handles it too)
    this._lt = setTimeout(()=>{ const l=document.getElementById('au-loader'); if(l){ l.style.opacity='0'; l.style.visibility='hidden'; l.style.pointerEvents='none'; } }, 2400);
    try{
      if(!this.reduce){ this.setupParallax(); this.setupMagnetic(); this.setupTilt(); this.setupCursor(); }
      this.setupScrollVideo();
      this.setupCountUp();
      this.setupNav();
      this.setupProgress();
      this.setupBackToTop();
      this.setupScrollSpy();
      this.setupMobileNav();
      this.setupNewsletter();
      this.setupKeys();
    }catch(e){ console.warn('Aurora setup skipped:', e); }
    this.tCount = 4;
    this._auto = setInterval(()=>{ if((this.props||{}).reduceMotion) return; this.setState(s=>({ tIndex:(s.tIndex+1)%this.tCount })); }, 5200);
    setTimeout(()=>this.moveCarousel(), 100);
    this.loadCart();
  }
  componentDidUpdate(){ this.moveCarousel(); if(!this.reduce){ this.setupMagnetic(); this.setupTilt(); } }
  componentWillUnmount(){
    clearTimeout(this._lt); clearInterval(this._auto); clearTimeout(this._toastT);
    cancelAnimationFrame(this._raf);
    cancelAnimationFrame(this._vraf);
    cancelAnimationFrame(this._praf);
    cancelAnimationFrame(this._capRaf);
    cancelAnimationFrame(this._curRaf);
    if(this._vScroll){ window.removeEventListener('scroll', this._vScroll, true); }
    if(this._vResize){ window.removeEventListener('resize', this._vResize); }
    window.removeEventListener('mousemove', this._pm);
    window.removeEventListener('scroll', this._sc, true);
    if(this._prog) window.removeEventListener('scroll', this._prog);
    if(this._btt) window.removeEventListener('scroll', this._btt);
    if(this._spy) window.removeEventListener('scroll', this._spy);
  }

  moveCarousel(){
    const tr = document.querySelector('[data-carousel-track]');
    if(tr) tr.style.transform = `translateX(${-this.state.tIndex*100}%)`;
  }

  setupSteam(){
    const cv = document.getElementById('au-steam'); if(!cv) return;
    const ctx = cv.getContext('2d'); const W=cv.width, H=cv.height;
    const parts = [];
    const spawn = ()=>({ x:W/2+(Math.random()*40-20), y:H-10, r:8+Math.random()*14, vy:-(0.3+Math.random()*0.5), vx:(Math.random()-0.5)*0.25, life:0, max:120+Math.random()*80, sway:Math.random()*Math.PI*2 });
    for(let i=0;i<14;i++){ const p=spawn(); p.life=Math.random()*p.max; parts.push(p); }
    const tick=()=>{
      ctx.clearRect(0,0,W,H);
      for(const p of parts){
        p.life++; p.y+=p.vy; p.sway+=0.02; p.x+=p.vx+Math.sin(p.sway)*0.4; p.r+=0.18;
        if(p.life>p.max || p.y<-20){ Object.assign(p, spawn()); }
        const t=p.life/p.max;
        const a=Math.sin(t*Math.PI)*0.16;
        const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r);
        g.addColorStop(0,`rgba(244,236,223,${a})`);
        g.addColorStop(1,'rgba(244,236,223,0)');
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
      }
      this._raf=requestAnimationFrame(tick);
    };
    tick();
  }

  setupScrollVideo(){
    const sec = document.querySelector('[data-hero-pin]');
    const vid = document.getElementById('au-hero-video');
    const canvas = document.getElementById('au-hero-canvas');
    if(!sec || !vid || !canvas) return;
    const content = document.getElementById('au-hero-content');
    const hint = document.getElementById('au-hero-hint');
    const bar = document.getElementById('au-hero-progress');
    const ctx = canvas.getContext('2d', { alpha:false });

    const frames = [];          // captured ImageBitmaps, in time order
    let progress = 0;           // current scroll progress 0..1
    let captureDone = false;
    let started = false;
    let lastCapT = -1;
    const CAP_W = 1180;         // downscaled capture width
    const STEP = 0.055;         // seconds between captured frames (~18 fps)
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const sizeCanvas = ()=>{
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(2, Math.round(r.width * dpr));
      canvas.height = Math.max(2, Math.round(r.height * dpr));
      draw();
    };

    // cover-fit draw of a frame bitmap onto the canvas
    // crop the right edge of the source to drop the baked-in Gemini watermark (bottom-right ✦)
    const CROP_R = 0.16;
    const drawCover = (src, sw, sh)=>{
      const cw = canvas.width, ch = canvas.height;
      const useW = sw * (1 - CROP_R);
      const s = Math.max(cw / useW, ch / sh);
      const w = useW * s, h = sh * s;
      ctx.fillStyle = '#0b0807'; ctx.fillRect(0,0,cw,ch);
      ctx.drawImage(src, 0, 0, useW, sh, (cw - w)/2, (ch - h)/2, w, h);
    };
    const draw = ()=>{
      if(!frames.length){
        // immediate live poster from the video element until frames are captured
        if(vid.videoWidth){ try{ drawCover(vid, vid.videoWidth, vid.videoHeight); return; }catch(e){} }
        ctx.fillStyle = '#0b0807'; ctx.fillRect(0,0,canvas.width,canvas.height); return;
      }
      const maxIdx = frames.length - 1;
      const idx = Math.round(progress * maxIdx);
      const bmp = frames[Math.min(Math.max(idx,0), maxIdx)];
      if(!bmp) return;
      drawCover(bmp, bmp.width, bmp.height);
    };

    const onScroll = ()=>{
      const total = sec.offsetHeight - window.innerHeight;
      const scrolled = Math.min(Math.max(-sec.getBoundingClientRect().top, 0), total);
      const p = total > 0 ? scrolled / total : 0;
      progress = p;
      if(content){ content.style.opacity = String(1 - Math.min(Math.max((p - 0.06) / 0.34, 0), 1)); content.style.transform = `translateY(${-p*50}px) scale(${1 - p*0.04})`; }
      if(hint) hint.style.opacity = p < 0.04 ? '1' : '0';
      if(bar) bar.style.width = (p*100).toFixed(1) + '%';
      draw();
      if(!started) startCapture();
    };

    // capture frames by playing the clip through once (muted autoplay / first gesture)
    const grab = async ()=>{
      const vw = vid.videoWidth, vh = vid.videoHeight;
      if(!vw) return;
      const t = vid.currentTime;
      if(t - lastCapT < STEP && lastCapT >= 0) return;
      lastCapT = t;
      try{
        const bmp = await createImageBitmap(vid, { resizeWidth: CAP_W, resizeHeight: Math.round(CAP_W * vh / vw), resizeQuality: 'medium' });
        frames.push(bmp);
        if(frames.length <= 2 || progress > 0) draw();
      }catch(e){ /* ignore individual frame errors */ }
    };

    const useRVFC = typeof vid.requestVideoFrameCallback === 'function';
    const rvfc = ()=>{ grab(); if(!captureDone) vid.requestVideoFrameCallback(rvfc); };

    const startCapture = ()=>{
      if(started) return; started = true;
      vid.muted = true; vid.playsInline = true;
      const begin = ()=>{
        if(useRVFC){ vid.requestVideoFrameCallback(rvfc); }
        else { this._capRaf = requestAnimationFrame(function loop(){ grab(); if(!captureDone) this._capRaf = requestAnimationFrame(loop.bind(this)); }.bind(this)); }
      };
      vid.addEventListener('ended', ()=>{ captureDone = true; draw(); }, { once:true });
      const pr = vid.play();
      if(pr && pr.then){ pr.then(begin).catch(()=>{ started = false; armGesture(); }); }
      else begin();
    };

    // if autoplay is blocked, start on first user interaction
    let armed = false;
    const armGesture = ()=>{
      if(armed) return; armed = true;
      const go = ()=>{ ['pointerdown','touchstart','keydown','wheel'].forEach(ev=>window.removeEventListener(ev, go, true)); startCapture(); };
      ['pointerdown','touchstart','keydown','wheel'].forEach(ev=>window.addEventListener(ev, go, true));
    };

    if(vid.readyState >= 2) startCapture();
    else vid.addEventListener('loadeddata', startCapture, { once:true });
    armGesture(); // belt & suspenders

    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);
    window.addEventListener('scroll', onScroll, { passive:true, capture:true });
    this._vScroll = onScroll;
    this._vResize = sizeCanvas;
    onScroll();
  }

  setupParallax(){
    const els=[...document.querySelectorAll('[data-parallax]')];
    let tx=0,ty=0,cx=0,cy=0;
    this._pm=(e)=>{ tx=(e.clientX/window.innerWidth-0.5); ty=(e.clientY/window.innerHeight-0.5); };
    window.addEventListener('mousemove',this._pm);
    const loop=()=>{ cx+=(tx-cx)*0.06; cy+=(ty-cy)*0.06;
      for(const el of els){ const sp=parseFloat(el.dataset.parallax)*100; el.style.transform=`translate(${cx*sp}px,${cy*sp}px)`; }
      this._praf=requestAnimationFrame(loop);
    };
    loop();
  }

  setupMagnetic(){
    document.querySelectorAll('[data-magnetic]').forEach(el=>{
      if(el.dataset.mag) return; el.dataset.mag='1';
      el.addEventListener('mousemove',(e)=>{ const r=el.getBoundingClientRect(); const x=e.clientX-r.left-r.width/2; const y=e.clientY-r.top-r.height/2; el.style.transform=`translate(${x*0.3}px,${y*0.4}px)`; });
      el.addEventListener('mouseleave',()=>{ el.style.transform='translate(0,0)'; });
    });
  }

  setupTilt(){
    document.querySelectorAll('[data-tilt]').forEach(el=>{
      if(el.dataset.tlt) return; el.dataset.tlt='1';
      el.addEventListener('mousemove',(e)=>{ const r=el.getBoundingClientRect(); const px=(e.clientX-r.left)/r.width-0.5; const py=(e.clientY-r.top)/r.height-0.5; el.style.transform=`perspective(900px) rotateY(${px*9}deg) rotateX(${-py*9}deg) translateZ(8px)`; el.style.boxShadow='0 34px 60px rgba(0,0,0,.55)'; el.style.borderColor='rgba(201,168,106,.4)'; });
      el.addEventListener('mouseleave',()=>{ el.style.transform='perspective(900px) rotateY(0) rotateX(0)'; el.style.boxShadow='none'; el.style.borderColor='rgba(244,236,223,.07)'; });
    });
  }

  setupCountUp(){
    const fmt=(v,dec)=> dec>0 ? v.toFixed(dec).replace('.',',') : Math.round(v).toLocaleString('es-ES');
    const run=(el)=>{
      const target=parseFloat(el.dataset.count)||0; const dec=parseInt(el.dataset.decimals)||0;
      const pre=el.dataset.prefix||''; const suf=el.dataset.suffix||'';
      const dur=1800; const t0=performance.now();
      const step=(t)=>{ const p=Math.min((t-t0)/dur,1); const e=1-Math.pow(1-p,3); el.textContent=pre+fmt(target*e,dec)+suf; if(p<1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    const io=new IntersectionObserver((ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ run(en.target); io.unobserve(en.target); } }); },{threshold:0.5});
    document.querySelectorAll('[data-count]').forEach(el=>io.observe(el));
  }

  setupNav(){
    const nav=document.getElementById('au-nav'); if(!nav) return;
    const scTop=()=>{ const se=document.scrollingElement||document.documentElement; return Math.max(window.scrollY||0, se.scrollTop||0, document.body.scrollTop||0); };
    this._sc=()=>{ if(scTop()>40){ nav.style.background='rgba(11,8,7,.82)'; nav.style.backdropFilter='blur(14px)'; nav.style.borderBottomColor='rgba(244,236,223,.08)'; nav.style.padding='14px clamp(20px,5vw,64px)'; } else { nav.style.background='transparent'; nav.style.backdropFilter='none'; nav.style.borderBottomColor='transparent'; nav.style.padding='22px clamp(20px,5vw,64px)'; } };
    window.addEventListener('scroll',this._sc,{passive:true,capture:true}); this._sc();
  }

  // ===== Enhancement setups =====
  setupCursor(){
    const c=document.getElementById('au-cursor');
    if(!c || (window.matchMedia && window.matchMedia('(pointer:coarse)').matches)) return;
    let tx=window.innerWidth/2, ty=window.innerHeight/2, cx=tx, cy=ty;
    window.addEventListener('mousemove',(e)=>{ tx=e.clientX; ty=e.clientY; c.style.opacity='1'; });
    window.addEventListener('mouseleave',()=>{ c.style.opacity='0'; });
    const loop=()=>{ cx+=(tx-cx)*0.16; cy+=(ty-cy)*0.16; c.style.transform=`translate(${cx}px,${cy}px)`; this._curRaf=requestAnimationFrame(loop); };
    loop();
  }

  setupProgress(){
    const bar=document.getElementById('au-progress-top'); if(!bar) return;
    this._prog=()=>{ const h=document.documentElement.scrollHeight-window.innerHeight; bar.style.width=(h>0?Math.min(window.scrollY/h*100,100):0)+'%'; };
    window.addEventListener('scroll',this._prog,{passive:true});
    window.addEventListener('resize',this._prog);
    this._prog();
  }

  setupBackToTop(){
    const b=document.getElementById('au-top'); if(!b) return;
    b.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
    this._btt=()=>b.classList.toggle('show', window.scrollY>700);
    window.addEventListener('scroll',this._btt,{passive:true}); this._btt();
  }

  setupScrollSpy(){
    const links=[...document.querySelectorAll('.au-navlink2')];
    if(!links.length) return;
    const secs=links.map(l=>document.getElementById(l.dataset.spy));
    this._spy=()=>{ const y=window.scrollY+window.innerHeight*0.35; let act=-1; secs.forEach((s,i)=>{ if(s && s.offsetTop<=y) act=i; }); links.forEach((l,i)=>l.classList.toggle('au-active', i===act)); };
    window.addEventListener('scroll',this._spy,{passive:true}); this._spy();
  }

  setupMobileNav(){
    const b=document.getElementById('au-burger'); const m=document.getElementById('au-mobile');
    if(!b || !m) return;
    const close=()=>{ b.classList.remove('open'); m.classList.remove('open'); };
    b.addEventListener('click',()=>{ const o=m.classList.toggle('open'); b.classList.toggle('open',o); });
    m.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));
  }

  setupNewsletter(){
    const f=document.getElementById('au-news'); if(!f) return;
    const msg=document.getElementById('au-news-msg'); const inp=document.getElementById('au-news-input');
    f.addEventListener('submit',(e)=>{
      e.preventDefault();
      const v=((inp&&inp.value)||'').trim();
      if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){ if(msg){ msg.textContent='¡Gracias! Te has suscrito ☕'; msg.style.color='#c9a86a'; } if(inp) inp.value=''; }
      else { if(msg){ msg.textContent='Introduce un email válido.'; msg.style.color='#e08a6a'; } }
    });
  }

  setupKeys(){
    window.addEventListener('keydown',(e)=>{
      if(this.state.lightbox==null) return;
      if(e.key==='Escape') this.setState({lightbox:null});
      else if(e.key==='ArrowRight') this.lbStep(1);
      else if(e.key==='ArrowLeft') this.lbStep(-1);
    });
  }
  lbStep(d){ const n=this._galN||8; this.setState(s=>({ lightbox: s.lightbox==null ? 0 : (s.lightbox+d+n)%n })); }

  // ===== Cart =====
  addToCart(item){
    this.setState(s=>{
      const cart=s.cart.map(c=>({...c}));
      const ex=cart.find(c=>c.name===item.name);
      if(ex) ex.qty++; else cart.push({name:item.name, price:item.price, qty:1});
      return { cart, cartOpen:true, toast:item.name+' · añadido al carrito' };
    });
    setTimeout(()=>this.persistCart(),0); this.flashToast();
  }
  incItem(name){ this.setState(s=>({ cart:s.cart.map(c=>c.name===name?{...c,qty:c.qty+1}:c) })); setTimeout(()=>this.persistCart(),0); }
  decItem(name){ this.setState(s=>({ cart:s.cart.map(c=>c.name===name?{...c,qty:c.qty-1}:c).filter(c=>c.qty>0) })); setTimeout(()=>this.persistCart(),0); }
  removeItem(name){ this.setState(s=>({ cart:s.cart.filter(c=>c.name!==name) })); setTimeout(()=>this.persistCart(),0); }
  flashToast(){ clearTimeout(this._toastT); this._toastT=setTimeout(()=>this.setState({toast:null}), 2600); }
  persistCart(){ try{ localStorage.setItem('aurora_cart', JSON.stringify(this.state.cart)); }catch(e){} }
  loadCart(){ try{ const raw=JSON.parse(localStorage.getItem('aurora_cart')||'[]'); if(Array.isArray(raw)&&raw.length){ this.setState({ cart:raw.map(c=>({name:c.name, price:c.price, qty:c.qty||1})) }); } }catch(e){} }

  parsePrice(p){ const n=parseFloat(String(p).replace(/[^0-9,\.]/g,'').replace(',','.')); return isNaN(n)?0:n; }

  // ===== SVG illustrations (self-contained data-URIs) =====
  enc(s){ return "url('data:image/svg+xml," + encodeURIComponent(s).replace(/'/g,'%27').replace(/\(/g,'%28').replace(/\)/g,'%29') + "')"; }
  frame(c1,c2,inner){
    const s = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'>"
      + "<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='"+c1+"'/><stop offset='1' stop-color='"+c2+"'/></linearGradient>"
      + "<radialGradient id='s' cx='0.5' cy='0.3' r='0.85'><stop offset='0' stop-color='#fff' stop-opacity='0.16'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient></defs>"
      + "<rect width='400' height='300' fill='url(#g)'/><rect width='400' height='300' fill='url(#s)'/>"
      + inner + "</svg>";
    return this.enc(s);
  }
  mkArt(kind,c1,c2){
    const G='#c9a86a', CR='#f4ecdf';
    const steam = "<g fill='none' stroke='#fff' stroke-opacity='0.4' stroke-width='5' stroke-linecap='round'><path d='M182 128 q-13 -16 0 -31 q13 -15 0 -30'/><path d='M210 128 q-13 -16 0 -31 q13 -15 0 -30'/></g>";
    const cupBody = "<ellipse cx='196' cy='250' rx='90' ry='14' fill='#000' opacity='0.3'/><path d='M150 148 q46 7 92 0 q-5 72 -17 88 q-29 13 -58 0 q-12 -16 -17 -88 z' fill='"+CR+"'/><path d='M242 158 q42 0 42 33 q0 31 -42 35' fill='none' stroke='"+CR+"' stroke-width='13'/>";
    const surf = (col)=>"<ellipse cx='196' cy='149' rx='49' ry='12' fill='"+col+"'/>";
    const beanG = (arr,stroke)=>"<g>"+arr.map(b=>"<g transform='rotate("+b[3]+" "+b[0]+" "+b[1]+")'><ellipse cx='"+b[0]+"' cy='"+b[1]+"' rx='"+b[2]+"' ry='"+(b[2]*1.42)+"' fill='#1a0f08'/><path d='M"+b[0]+" "+(b[1]-b[2]*1.3)+" q"+(b[2]*0.52)+" "+(b[2]*1.3)+" 0 "+(b[2]*2.6)+"' stroke='"+stroke+"' stroke-width='"+(b[2]*0.26)+"' fill='none' opacity='0.7'/></g>").join("")+"</g>";
    let s='';
    switch(kind){
      case 'espresso': s=cupBody+surf('#3a2417')+"<ellipse cx='196' cy='148' rx='36' ry='8' fill='#6b4326'/>"+steam; break;
      case 'cappuccino': s=cupBody+surf('#caa377')+"<g fill='#3a2417'><circle cx='184' cy='148' r='2.4'/><circle cx='200' cy='151' r='2.4'/><circle cx='210' cy='146' r='2.4'/></g>"+steam; break;
      case 'latte': s=cupBody+surf('#caa377')+"<g fill='"+CR+"' opacity='0.95'><path d='M196 134 q-9 8 0 16 q9 -8 0 -16z'/><path d='M196 142 q-15 6 0 14 q15 -8 0 -14z'/><path d='M196 150 q-19 5 0 12 q19 -7 0 -12z'/><rect x='194.5' y='134' width='3' height='30' rx='1.5'/></g>"+steam; break;
      case 'mocha': s=cupBody+surf('#2a1810')+"<path d='M174 149 q22 -10 44 0' fill='none' stroke='#caa66a' stroke-width='3'/>"+steam; break;
      case 'coldbrew': s="<ellipse cx='200' cy='256' rx='66' ry='12' fill='#000' opacity='0.3'/><rect x='150' y='84' width='100' height='168' rx='14' fill='#fff' opacity='0.12'/><rect x='150' y='150' width='100' height='102' rx='14' fill='"+c1+"'/><rect x='150' y='132' width='100' height='22' fill='#caa377' opacity='0.85'/><g fill='#fff' opacity='0.3'><rect x='166' y='104' width='26' height='26' rx='5' transform='rotate(14 179 117)'/><rect x='206' y='120' width='24' height='24' rx='5' transform='rotate(-12 218 132)'/></g><rect x='214' y='56' width='8' height='130' rx='4' fill='"+G+"' transform='rotate(9 218 120)'/>"; break;
      case 'croissant': s="<ellipse cx='200' cy='220' rx='96' ry='16' fill='#000' opacity='0.28'/><path d='M104 196 q22 -70 96 -70 q74 0 96 70 q-40 26 -96 26 q-56 0 -96 -26 z' fill='#c9955a'/><path d='M104 196 q22 -70 96 -70 q74 0 96 70' fill='none' stroke='#7a5226' stroke-width='3' opacity='0.5'/><g stroke='#8a5e2e' stroke-width='3' opacity='0.5' fill='none'><path d='M150 150 q6 30 0 56'/><path d='M200 134 v62'/><path d='M250 150 q-6 30 0 56'/></g>"; break;
      case 'cake': s="<ellipse cx='200' cy='236' rx='86' ry='14' fill='#000' opacity='0.28'/><path d='M132 214 L268 214 L208 120 Z' fill='#ecdca0'/><path d='M132 214 L268 214 L268 236 Q200 250 132 236 Z' fill='#caa66a'/><circle cx='208' cy='150' r='8' fill='#8a9a5b'/><g fill='#8a9a5b'><circle cx='190' cy='180' r='4'/><circle cx='224' cy='176' r='4'/></g>"; break;
      case 'cookie': s="<ellipse cx='200' cy='232' rx='74' ry='12' fill='#000' opacity='0.28'/><circle cx='200' cy='162' r='64' fill='#a9743f'/><circle cx='200' cy='162' r='64' fill='url(#s)'/><g fill='#2a1810'><circle cx='180' cy='140' r='8'/><circle cx='220' cy='150' r='7'/><circle cx='196' cy='176' r='9'/><circle cx='168' cy='172' r='6'/><circle cx='224' cy='184' r='6'/></g>"; break;
      case 'bag': case 'bagground': { const lab = kind==='bag'?'#f4ecdf':'#e8d4ae';
        s="<ellipse cx='200' cy='262' rx='74' ry='12' fill='#000' opacity='0.3'/><path d='M142 116 h116 v126 q-58 16 -116 0 z' fill='"+c1+"'/><path d='M142 116 h116 v10 q-58 12 -116 0 z' fill='#000' opacity='0.25'/><rect x='150' y='92' width='100' height='26' rx='3' fill='#2a1810'/><rect x='150' y='100' width='100' height='6' fill='"+G+"' opacity='0.5'/><rect x='170' y='150' width='60' height='66' rx='5' fill='"+lab+"'/><path d='M200 166 q12 8 0 26 q-12 -8 0 -26z' fill='"+c1+"'/><rect x='180' y='200' width='40' height='4' rx='2' fill='"+c1+"' opacity='0.5'/>"; break; }
      case 'mug': s="<ellipse cx='196' cy='250' rx='86' ry='13' fill='#000' opacity='0.3'/><rect x='138' y='130' width='116' height='112' rx='16' fill='"+G+"'/><rect x='138' y='130' width='116' height='112' rx='16' fill='url(#s)'/><path d='M254 152 q44 0 44 36 q0 34 -44 36' fill='none' stroke='"+G+"' stroke-width='15'/><path d='M196 158 q12 8 0 24 q-12 -8 0 -24z' fill='"+CR+"' opacity='0.85'/>"; break;
      case 'tumbler': s="<ellipse cx='200' cy='262' rx='52' ry='11' fill='#000' opacity='0.3'/><path d='M164 96 q36 -10 72 0 l-6 158 q-30 10 -60 0 z' fill='"+c1+"'/><path d='M164 96 q36 -10 72 0 l-1 26 q-35 9 -70 0 z' fill='"+G+"'/><rect x='168' y='150' width='64' height='5' rx='2' fill='"+G+"' opacity='0.6'/><rect x='176' y='84' width='48' height='14' rx='7' fill='#2a1810'/>"; break;
      case 'gift': s="<ellipse cx='200' cy='254' rx='84' ry='13' fill='#000' opacity='0.3'/><rect x='128' y='150' width='144' height='96' rx='8' fill='"+c1+"'/><rect x='128' y='150' width='144' height='30' rx='8' fill='#000' opacity='0.18'/><rect x='190' y='150' width='20' height='96' fill='"+G+"'/><path d='M200 150 q-40 -44 -8 -44 q22 0 8 44 q14 -44 8 -44 q32 0 -8 44z' fill='"+G+"'/><circle cx='200' cy='108' r='10' fill='"+G+"'/>"; break;
      case 'press': s="<ellipse cx='200' cy='258' rx='66' ry='12' fill='#000' opacity='0.3'/><rect x='150' y='120' width='100' height='130' rx='12' fill='#fff' opacity='0.12'/><rect x='150' y='176' width='100' height='74' rx='12' fill='"+c1+"'/><rect x='146' y='110' width='108' height='18' rx='9' fill='#2a1810'/><rect x='194' y='60' width='12' height='56' rx='6' fill='"+G+"'/><circle cx='200' cy='56' r='12' fill='"+G+"'/><rect x='150' y='170' width='100' height='10' fill='#2a1810' opacity='0.8'/>"; break;
      case 'grinder': s="<ellipse cx='200' cy='258' rx='60' ry='12' fill='#000' opacity='0.3'/><rect x='158' y='150' width='84' height='100' rx='10' fill='"+c1+"'/><rect x='158' y='150' width='84' height='100' rx='10' fill='url(#s)'/><rect x='168' y='120' width='64' height='34' rx='6' fill='#2a1810'/><circle cx='200' cy='116' r='7' fill='"+G+"'/><path d='M200 116 q40 -6 40 -34' fill='none' stroke='"+G+"' stroke-width='7'/><circle cx='240' cy='82' r='8' fill='#2a1810'/><rect x='176' y='200' width='48' height='6' rx='3' fill='"+G+"' opacity='0.5'/>"; break;
      case 'farm': s="<circle cx='300' cy='84' r='38' fill='#e8d4ae' opacity='0.85'/><circle cx='300' cy='84' r='54' fill='"+G+"' opacity='0.18'/><path d='M0 220 L90 140 L170 210 L250 130 L330 200 L400 150 L400 300 L0 300 Z' fill='#160d07'/><path d='M0 250 L80 200 L160 250 L240 205 L320 255 L400 215 L400 300 L0 300 Z' fill='#2a190d'/><g stroke='#3f4a28' stroke-width='4' fill='none'><path d='M120 300 q4 -40 0 -60'/><path d='M120 252 q-18 -6 -22 -22'/><path d='M120 252 q18 -6 22 -22'/></g><g fill='#8a9a5b'><circle cx='98' cy='228' r='5'/><circle cx='142' cy='228' r='5'/></g>"; break;
      case 'select': s="<ellipse cx='196' cy='196' rx='118' ry='44' fill='#2a190d'/><ellipse cx='196' cy='190' rx='110' ry='40' fill='#3a2417'/>"+beanG([[150,180,12,-20],[188,196,13,18],[224,182,12,40],[170,206,12,-35],[210,208,13,25],[246,200,11,-10]],'#6b4326')+"<circle cx='258' cy='118' r='30' fill='none' stroke='"+CR+"' stroke-width='6'/><circle cx='258' cy='118' r='30' fill='#fff' opacity='0.08'/><line x1='280' y1='140' x2='306' y2='166' stroke='"+CR+"' stroke-width='8' stroke-linecap='round'/>"; break;
      case 'roast': s="<ellipse cx='200' cy='256' rx='90' ry='13' fill='#000' opacity='0.3'/><rect x='118' y='120' width='164' height='104' rx='24' fill='"+c2+"'/><rect x='118' y='120' width='164' height='104' rx='24' fill='url(#s)'/><circle cx='196' cy='172' r='44' fill='#0d0704'/><circle cx='196' cy='172' r='44' fill='"+G+"' opacity='0.12'/><g stroke='"+G+"' stroke-width='3' opacity='0.6'><line x1='196' y1='172' x2='196' y2='134'/><line x1='196' y1='172' x2='230' y2='190'/></g><rect x='150' y='224' width='92' height='14' rx='4' fill='#2a1810'/><circle cx='282' cy='150' r='9' fill='"+G+"'/><path d='M118 150 h-22' stroke='#2a1810' stroke-width='8'/>"; break;
      case 'brew': s="<ellipse cx='200' cy='262' rx='60' ry='11' fill='#000' opacity='0.3'/><path d='M150 118 L250 118 L216 178 L184 178 Z' fill='"+CR+"'/><path d='M150 118 L250 118 L240 134 L160 134 Z' fill='#000' opacity='0.12'/><rect x='180' y='178' width='40' height='8' fill='"+G+"'/><rect x='160' y='206' width='80' height='52' rx='8' fill='#fff' opacity='0.12'/><rect x='160' y='230' width='80' height='28' rx='8' fill='"+c1+"'/><rect x='197' y='186' width='6' height='30' fill='#6b4326' opacity='0.7'/><g fill='none' stroke='#fff' stroke-opacity='0.35' stroke-width='5' stroke-linecap='round'><path d='M186 112 q-12 -16 0 -30'/><path d='M214 112 q-12 -16 0 -30'/></g>"; break;
      case 'avatar1': case 'avatar2': case 'avatar3': case 'avatar4': {
        const hair = {avatar1:'#2a1810',avatar2:'#3a2417',avatar3:'#6b4326',avatar4:'#1a0f08'}[kind];
        const apron = {avatar1:'#3a2417',avatar2:'#6b4326',avatar3:'#8a6a3a',avatar4:'#2a1810'}[kind];
        s="<path d='M104 300 q0 -104 92 -104 q92 0 92 104 z' fill='"+apron+"'/><path d='M150 210 q46 26 92 0 l0 90 l-92 0 z' fill='#1a0f08' opacity='0.25'/><circle cx='196' cy='132' r='54' fill='#e8c9a0'/><path d='M142 128 q4 -58 54 -58 q50 0 54 58 q-14 -22 -54 -22 q-40 0 -54 22z' fill='"+hair+"'/><circle cx='196' cy='252' r='15' fill='"+G+"' opacity='0.5'/>"; break; }
      case 'beans': default: s=beanG([[140,120,16,-20],[210,110,15,18],[270,150,17,40],[150,200,16,-35],[225,205,15,25],[300,220,14,-10],[110,250,15,30],[262,92,13,15]],G); break;
    }
    return this.frame(c1,c2,s);
  }
  artFor(key){ this._am = this._am || this.buildArtMap(); return this._am[key] || this._am.__default; }
  catFor(key){ return ['Espresso Aurora','Cappuccino Sunrise','Latte Golden Hour','Mocha Eclipse','Cold Brew Midnight'].indexOf(key)>=0 ? 'bebida' : 'reposteria'; }
  buildArtMap(){
    const M=(k,a,b)=>this.mkArt(k,a,b);
    return {
      'Espresso Aurora':M('espresso','#3a2417','#16100a'),
      'Cappuccino Sunrise':M('cappuccino','#6b4326','#2a190d'),
      'Latte Golden Hour':M('latte','#b98f54','#5a3c20'),
      'Mocha Eclipse':M('mocha','#241712','#0d0704'),
      'Cold Brew Midnight':M('coldbrew','#1a120c','#080605'),
      'Croissant de mantequilla':M('croissant','#caa66a','#7a5a34'),
      'Cheesecake de pistacho':M('cake','#8a9a5b','#3f4a28'),
      'Cookies artesanales':M('cookie','#6b4326','#2a190d'),
      'Café en granos · 250g':M('bag','#3a2417','#1a0f08'),
      'Café molido · 250g':M('bagground','#6b4326','#2a190d'),
      'Taza premium Aurora':M('mug','#b98f54','#6b4a28'),
      'Termo de viaje':M('tumbler','#241712','#0d0704'),
      'Kit de regalo Sunrise':M('gift','#c9a86a','#6b4a28'),
      'Prensa francesa':M('press','#1f160f','#0b0807'),
      'Molinillo manual':M('grinder','#5a3c24','#2a190d'),
      'Origen del café':M('farm','#3a2417','#160d07'),
      'Selección de granos':M('select','#6b4326','#2a190d'),
      'Tueste artesanal':M('roast','#7a5230','#3a2417'),
      'Preparación':M('brew','#241712','#0d0704'),
      'Lucía Marín':M('avatar1','#3a2417','#1a0f08'),
      'Diego Ferrer':M('avatar2','#6b4326','#2a190d'),
      'Noa Ibáñez':M('avatar3','#8a6a3a','#4a3420'),
      'Marc Soler':M('avatar4','#241712','#0d0704'),
      __default:M('beans','#3a2417','#1a0f08')
    };
  }

  renderVals(){
    const gr=(a,b)=>`linear-gradient(150deg,${a},${b})`;
    const menu=[
      {name:'Espresso Aurora',desc:'Cuerpo intenso, notas de cacao y caramelo tostado.',price:'2,40€',tag:'SIGNATURE',grad:gr('#3a2417','#1a0f08')},
      {name:'Cappuccino Sunrise',desc:'Espuma sedosa y un toque cítrico al amanecer.',price:'3,10€',tag:'CLÁSICO',grad:gr('#6b4326','#2a190d')},
      {name:'Latte Golden Hour',desc:'Leche aterciopelada con miel y vainilla bourbon.',price:'3,60€',tag:'FAVORITO',grad:gr('#c9a86a','#6b4a28')},
      {name:'Mocha Eclipse',desc:'Chocolate negro 70% fundido con espresso doble.',price:'3,90€',tag:'INTENSO',grad:gr('#2a1810','#0d0704')},
      {name:'Cold Brew Midnight',desc:'18h de extracción en frío. Suave y profundo.',price:'3,40€',tag:'FRÍO',grad:gr('#1a120c','#0b0807')},
      {name:'Croissant de mantequilla',desc:'Hojaldre artesano horneado cada mañana.',price:'2,20€',tag:'HORNO',grad:gr('#caa66a','#7a5a34')},
      {name:'Cheesecake de pistacho',desc:'Cremoso, con base de galleta y pistacho siciliano.',price:'4,50€',tag:'POSTRE',grad:gr('#8a9a5b','#4a5230')},
      {name:'Cookies artesanales',desc:'Doble chocolate con sal de Maldon.',price:'1,90€',tag:'DULCE',grad:gr('#6b4326','#2a190d')},
    ].map(m=>({...m, art:this.artFor(m.name), cat:this.catFor(m.name), add:()=>this.addToCart(m)}));

    const shop=[
      {name:'Café en granos · 250g',price:'12,90€',grad:gr('#3a2417','#1a0f08')},
      {name:'Café molido · 250g',price:'12,50€',grad:gr('#6b4326','#2a190d')},
      {name:'Taza premium Aurora',price:'18,00€',grad:gr('#caa86a','#7a5a34')},
      {name:'Termo de viaje',price:'24,00€',grad:gr('#2a1810','#0d0704')},
      {name:'Kit de regalo Sunrise',price:'39,00€',grad:gr('#c9a86a','#6b4a28')},
      {name:'Prensa francesa',price:'29,00€',grad:gr('#1a120c','#0b0807')},
      {name:'Molinillo manual',price:'34,00€',grad:gr('#6b4326','#2a190d')},
    ].map(p=>({...p, art:this.artFor(p.name), add:()=>this.addToCart(p)}));

    const story=[
      {num:'01',title:'Origen del café',body:'Seleccionamos fincas de altura en Colombia, Etiopía y Guatemala, trabajando directamente con productores que cultivan con respeto por la tierra.',photo:'Finca de origen'},
      {num:'02',title:'Selección de granos',body:'Cada lote se cata y puntúa. Solo los granos de especialidad por encima de 84 puntos llegan a nuestra barra.',photo:'Selección de grano'},
      {num:'03',title:'Tueste artesanal',body:'Tostamos en pequeños lotes con curvas precisas para revelar el carácter único de cada origen.',photo:'Tostadora artesanal'},
      {num:'04',title:'Preparación',body:'Baristas formados, agua filtrada y máquinas calibradas al segundo. La ciencia al servicio del ritual.',photo:'Barista preparando'},
    ].map(s=>({...s, art:this.artFor(s.title)}));

    const senses=[
      {icon:'☁️',title:'Aroma',body:'Notas que despiertan los sentidos antes del primer sorbo.'},
      {icon:'◖',title:'Sabor',body:'Equilibrio perfecto entre dulzor, acidez y cuerpo.'},
      {icon:'◐',title:'Ambiente',body:'Luz cálida, música suave y el rumor de la máquina.'},
    ];

    const stats=[
      {value:50000,prefix:'+',suffix:'',decimals:0,label:'Cafés servidos'},
      {value:10,prefix:'+',suffix:'',decimals:0,label:'Años de experiencia'},
      {value:4.8,prefix:'',suffix:'',decimals:1,label:'Valoración media'},
      {value:2000,prefix:'+',suffix:'',decimals:0,label:'Clientes felices'},
    ];

    const team=[
      {name:'Lucía Marín',role:'Maestra barista'},
      {name:'Diego Ferrer',role:'Especialista en tueste'},
      {name:'Noa Ibáñez',role:'Chef pastelera'},
      {name:'Marc Soler',role:'Gerente de experiencia'},
    ].map(t=>({...t, art:this.artFor(t.name)}));

    const galKinds=['latte','beans','espresso','coldbrew','mug','croissant','cake','cookie'];
    const galCaps=['Latte art de la casa','Granos recién tostados','Espresso doble','Cold brew de 18h','Tazas Aurora','Croissants del horno','Cheesecake de pistacho','Cookies con sal'];
    const galPal=[['#b98f54','#5a3c20'],['#3a2417','#1a0f08'],['#3a2417','#16100a'],['#1a120c','#080605'],['#b98f54','#6b4a28'],['#caa66a','#7a5a34'],['#8a9a5b','#3f4a28'],['#6b4326','#2a190d']];
    const spans=[2,1,1,2,1,2,1,1];
    const gallery=galKinds.map((k,i)=>({ art:this.mkArt(k,galPal[i][0],galPal[i][1]), span:spans[i], caption:galCaps[i], open:()=>this.setState({lightbox:i}) }));
    this._galN=gallery.length;

    const F=this.state.filter;
    const tabs=[{label:'Todo',val:'all'},{label:'Bebidas',val:'bebida'},{label:'Repostería',val:'reposteria'}]
      .map(t=>({ label:t.label, on:()=>this.setState({filter:t.val}), cls: F===t.val?'active':'' }));
    const fmenu = F==='all' ? menu : menu.filter(m=>m.cat===F);

    const testimonials=[
      {quote:'El mejor flat white que he probado en la ciudad. Vengo cada mañana sin falta.',name:'Elena R.',role:'Cliente habitual'},
      {quote:'Un espacio que cuida cada detalle. Se nota el amor por el café en cada taza.',name:'Javier M.',role:'Crítico gastronómico'},
      {quote:'El Latte Golden Hour es pura poesía líquida. Aurora marca la diferencia.',name:'Sara L.',role:'Food blogger'},
      {quote:'Tueste impecable y un equipo que te trata como en casa. Diez sobre diez.',name:'Tomás V.',role:'Cliente'},
    ];

    const dots=testimonials.map((_,i)=>({ go:()=>this.setState({tIndex:i}), w:i===this.state.tIndex?'28px':'8px', bg:i===this.state.tIndex?'#c9a86a':'rgba(244,236,223,.25)' }));

    const faqsRaw=[
      {q:'¿De dónde proviene vuestro café?',a:'Trabajamos con fincas de especialidad en Colombia, Etiopía y Guatemala, mediante relaciones directas y comercio justo.'},
      {q:'¿Tenéis opciones de leche vegetal?',a:'Sí: avena barista, soja, almendra y coco, sin coste adicional en la mayoría de bebidas.'},
      {q:'¿Puedo comprar vuestro café para casa?',a:'Por supuesto. En nuestra tienda online encontrarás granos y molido recién tostado, además de accesorios.'},
      {q:'¿Hacéis eventos o catas privadas?',a:'Organizamos catas guiadas y eventos para grupos. Escríbenos a hola@aurora.coffee para reservar.'},
      {q:'¿Tenéis wifi y espacio para trabajar?',a:'Sí, wifi de alta velocidad, enchufes en cada mesa y un ambiente pensado para concentrarse.'},
    ];
    const faqs=faqsRaw.map((f,i)=>{ const open=this.state.openFaq===i; return {...f, open, toggle:()=>this.setState({openFaq:open?-1:i}), rot:open?'rotate(45deg)':'rotate(0deg)', h:open?'200px':'0px', op:open?'1':'0'}; });

    const cart=this.state.cart.map(c=>({
      name:c.name, qty:c.qty,
      lineTotal:(this.parsePrice(c.price)*c.qty).toFixed(2).replace('.',',')+'€',
      inc:()=>this.incItem(c.name), dec:()=>this.decItem(c.name), remove:()=>this.removeItem(c.name)
    }));
    const total=this.state.cart.reduce((a,c)=>a+this.parsePrice(c.price)*c.qty,0);
    const count=this.state.cart.reduce((a,c)=>a+c.qty,0);

    const lb=this.state.lightbox;

    return {
      showLoader:(this.props||{}).showLoader ?? true,
      cartCount:count,
      toggleCart:()=>this.setState(s=>({cartOpen:!s.cartOpen})),
      cartX:this.state.cartOpen?'0':'100%',
      cartOverlayOp:this.state.cartOpen?1:0,
      cartVis:this.state.cartOpen?'visible':'hidden',
      cartEmpty:this.state.cart.length===0,
      cart, cartTotal:total.toFixed(2).replace('.',',')+'€',
      menu:fmenu, tabs, shop, story, senses, stats, team, gallery, testimonials, dots, faqs,
      toast:this.state.toast,
      lbOp: lb!=null?1:0,
      lbVis: lb!=null?'visible':'hidden',
      lbArt: lb!=null ? gallery[lb].art : gallery[0].art,
      lbCaption: lb!=null ? gallery[lb].caption : '',
      closeLightbox:()=>this.setState({lightbox:null}),
      lbStop:(e)=>{ if(e && e.stopPropagation) e.stopPropagation(); },
      lbPrev:(e)=>{ if(e && e.stopPropagation) e.stopPropagation(); this.lbStep(-1); },
      lbNext:(e)=>{ if(e && e.stopPropagation) e.stopPropagation(); this.lbStep(1); },
    };
  }
}
