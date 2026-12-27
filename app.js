(() => {
  'use strict';
  const canvas = document.querySelector('#world');
  const ctx = canvas.getContext('2d');
  const mapCanvas = document.querySelector('#minimap');
  const mctx = mapCanvas.getContext('2d');
  const ui = {
    timeLabel: document.querySelector('#timeLabel'), timeClock: document.querySelector('#timeClock'), weatherIcon: document.querySelector('#weatherIcon'),
    woodQty: document.querySelector('#woodQty'), stoneQty: document.querySelector('#stoneQty'), flowerQty: document.querySelector('#flowerQty'),
    inventoryCount: document.querySelector('#inventoryCount'), questCount: document.querySelector('#questCount'), questBar: document.querySelector('#questBar'),
    interaction: document.querySelector('#interaction'), interactionText: document.querySelector('#interactionText'), interactionKey: document.querySelector('#interactionKey'),
    actionLabel: document.querySelector('#actionLabel'), toast: document.querySelector('#toast')
  };
  const W = 9, CELLS = [];
  let width = 0, height = 0, dpr = 1, tileW = 40, tileH = 20, cubeH = 21;
  let camera = { x: 0, y: 0 }, player = { x: 0, y: 5, facing: 0 }, keys = new Set();
  let lastTime = performance.now(), elapsed = 0, phase = 0, toastTimer = 0, hintTimer = 0, lastInteract = null;
  let targetItem = null, built = false, selected = 'hand', muted = true, audioCtx = null;
  const bag = { wood: 0, stone: 0, flower: 0 };
  const nodes = [];
  const trees = [];
  const flowers = [];
  const rand = (x, y, salt = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453; return n - Math.floor(n); };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const keyOf = (x, y) => `${x},${y}`;
  function terrain(x, y) {
    x = Math.round(x); y = Math.round(y);
    const dx = x / 8.25, dy = y / 7.55;
    const r = Math.sqrt(dx * dx + dy * dy) + (rand(x, y, 2) - .5) * .075;
    if (r > 1) return 0;
    const ridge = Math.max(0, 1 - Math.sqrt((x + 1.2) ** 2 / 52 + (y + .4) ** 2 / 38));
    return Math.max(1, Math.min(5, 1 + Math.floor((1 - r) * 2.5 + ridge * 2 + rand(x, y, 4) * .75)));
  }
  for (let y = -W; y <= W; y++) for (let x = -W; x <= W; x++) { const h = terrain(x, y); if (h) CELLS.push({ x, y, h }); }
  function addNode(x, y, type) { if (terrain(x, y)) nodes.push({ x, y, type, active: true, bob: rand(x, y, 12) * Math.PI * 2 }); }
  [[-5,2],[-3,6],[3,5],[5,0],[-6,-2],[2,-6]].forEach(([x,y],i)=>trees.push({x,y,variant:i%3}));
  [[-4,1,'wood'],[-2,7,'wood'],[4,4,'wood'],[6,-1,'wood'],[-6,-3,'stone'],[5,-4,'stone'],[1,-7,'stone'],[-1,3,'flower'],[3,7,'flower'],[-7,1,'flower'],[6,2,'flower']].forEach(([x,y,t])=>addNode(x,y,t));
  for (let y=-8;y<=8;y++) for(let x=-8;x<=8;x++) if(terrain(x,y)&&rand(x,y,42)>.94&&Math.abs(x)<7) flowers.push({x,y,color:Math.floor(rand(x,y,7)*3)});
  function resize() {
    const rect = canvas.getBoundingClientRect(); width = rect.width; height = rect.height; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr); ctx.setTransform(dpr,0,0,dpr,0,0);
    tileW = clamp(width / 25, 18, 48); tileH = tileW * .5; cubeH = tileW * .52;
  }
  addEventListener('resize', resize); resize();
  function project(x,y,z=0) { return { x: width/2 + ((x-camera.x)-(y-camera.y))*tileW/2, y: height*.53 + ((x-camera.x)+(y-camera.y))*tileH/2 - z*cubeH }; }
  function poly(points, color, stroke) { ctx.beginPath(); ctx.moveTo(points[0][0],points[0][1]); for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]); ctx.closePath(); ctx.fillStyle=color; ctx.fill(); if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke();} }
  function diamond(x,y,z,rx=tileW/2,ry=tileH/2) { const p=project(x,y,z); return [[p.x,p.y],[p.x+rx,p.y+ry],[p.x,p.y+2*ry],[p.x-rx,p.y+ry]]; }
  const topColors = ['#8bbd78','#8fbd7b','#94c783','#a0c986','#98bd79'];
  function drawBlock(x,y,z,type='grass',variation=0) {
    const p=project(x,y,z+1), hw=tileW/2, hh=tileH/2, ch=cubeH;
    const top=[[p.x,p.y],[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x-hw,p.y+hh]];
    const colors = type==='grass' ? [topColors[(Math.abs(x*7+y*3)+variation)%topColors.length], '#729565', '#5f8058'] : type==='dirt' ? ['#937451','#816344','#70543f'] : ['#929f94','#7d8b82','#68776f'];
    poly([[p.x-hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x-hw,p.y+hh+ch]],colors[1]);
    poly([[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x+hw,p.y+hh+ch]],colors[2]);
    poly(top,colors[0],'rgba(55,91,56,.13)');
  }
  function drawTerrain(cell) {
    const {x,y,h}=cell;
    for(let z=0;z<h;z++) {
      const grass=z===h-1;
      const east=terrain(x+1,y)<=z, south=terrain(x,y+1)<=z;
      if(east||south) {
        const p=project(x,y,z+1),hw=tileW/2,hh=tileH/2,ch=cubeH;
        const side=grass?'#6f925f':(z===0?'#7a5e43':'#816548');
        const shade=grass?'#5d7d55':(z===0?'#654c39':'#70573e');
        if(south)poly([[p.x-hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x-hw,p.y+hh+ch]],side);
        if(east)poly([[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x+hw,p.y+hh+ch]],shade);
      }
    }
    const p=project(x,y,h),hw=tileW/2,hh=tileH/2;
    const grassColors=['#91bf78','#9bc681','#83b875','#a0c981','#8dbb77'];
    poly([[p.x,p.y],[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x-hw,p.y+hh]],grassColors[Math.floor(rand(x,y,6)*grassColors.length)],'rgba(63,107,62,.14)');
    if(rand(x,y,25)>.91){ctx.fillStyle='rgba(224,238,174,.48)';ctx.fillRect(p.x+(rand(x,y,8)-.5)*tileW*.5,p.y+hh+rand(x,y,9)*tileH*.4,Math.max(1,tileW*.045),Math.max(1,tileW*.045));}
  }
  function drawSea() {
    const p=project(0,0,-.28),rx=tileW*12.5,ry=tileH*12.5;
    const night=nightMix();
    const seaDay='#8dcac0',seaNight='#536f88';
    poly([[p.x,p.y-ry],[p.x+rx,p.y],[p.x,p.y+ry],[p.x-rx,p.y]],mix(seaDay,seaNight,night));
    for(let i=0;i<35;i++) {
      const a=rand(i,1,1)*Math.PI*2, r=.68+rand(i,2,2)*.26, wx=Math.cos(a)*12*r, wy=Math.sin(a)*9*r;
      if(terrain(wx,wy))continue;
      const q=project(wx,wy,-.2), wave=(Math.sin(elapsed*1.2+i)*.5+.5);
      ctx.globalAlpha=(.10+wave*.12)*(1-night*.5); ctx.fillStyle='#f1fff0';
      ctx.beginPath();ctx.ellipse(q.x,q.y+tileH*.4,tileW*(.13+rand(i,3)*.13),tileH*.07,0,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function mix(a,b,t) {const c=s=>parseInt(s.slice(1),16);const A=c(a),B=c(b),r=Math.round(((A>>16)&255)*(1-t)+((B>>16)&255)*t),g=Math.round(((A>>8)&255)*(1-t)+((B>>8)&255)*t),bl=Math.round((A&255)*(1-t)+(B&255)*t);return `rgb(${r},${g},${bl})`;}
  function nightMix() {return clamp((Math.sin(phase*Math.PI*2-Math.PI/2)+.18)*1.42,0,1);}
  function drawSky() {
    const night=nightMix(), dawn=Math.max(0,1-Math.abs(phase-.23)*9), dusk=Math.max(0,1-Math.abs(phase-.77)*9);
    const grad=ctx.createLinearGradient(0,0,0,height);
    const sky=mix('#a9dcd5','#172c4e',night), horizon=mix('#d9edce','#d18e87',Math.max(dawn,dusk)*.7);
    grad.addColorStop(0,sky);grad.addColorStop(.68,mix('#d7ead2','#365574',night));grad.addColorStop(1,horizon);
    ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
    const orbit=phase*Math.PI*2-Math.PI/2, sx=width*.5+Math.cos(orbit)*width*.38, sy=height*.39+Math.sin(orbit)*height*.21;
    const sunAlpha=1-night;ctx.globalAlpha=sunAlpha;
    const glow=ctx.createRadialGradient(sx,sy,2,sx,sy,54);glow.addColorStop(0,'rgba(255,244,189,.64)');glow.addColorStop(1,'rgba(255,244,189,0)');ctx.fillStyle=glow;ctx.fillRect(sx-56,sy-56,112,112);
    ctx.fillStyle='#fff1b8';ctx.beginPath();ctx.arc(sx,sy,10,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=night;
    ctx.fillStyle='#f8f5d2';ctx.beginPath();ctx.arc(width-sx,Math.max(40,sy-18),8,0,Math.PI*2);ctx.fill();
    for(let i=0;i<55;i++){const x=rand(i,8,2)*width,y=rand(i,9,4)*height*.52;ctx.globalAlpha=night*(.28+.5*(Math.sin(elapsed*1.2+i)*.5+.5));ctx.fillStyle='#fffbdc';ctx.fillRect(x,y,1.4,1.4);}
    ctx.globalAlpha=1;
    for(let i=0;i<5;i++){const x=(rand(i,2,5)*width+elapsed*(4+i))%(width+130)-65,y=height*(.13+rand(i,3,5)*.3);drawCloud(x,y,.65+rand(i,4)*.65,1-night*.35);}
  }
  function drawCloud(x,y,s,alpha) {ctx.globalAlpha=alpha*.46;ctx.fillStyle='#fffef1';ctx.beginPath();ctx.ellipse(x,y,27*s,8*s,0,0,Math.PI*2);ctx.ellipse(x-12*s,y-5*s,12*s,9*s,0,0,Math.PI*2);ctx.ellipse(x+2*s,y-9*s,15*s,12*s,0,0,Math.PI*2);ctx.ellipse(x+16*s,y-3*s,13*s,8*s,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
  function drawTree(tree) {
    const {x,y,variant}=tree,h=terrain(x,y),p=project(x,y,h);
    ctx.fillStyle='rgba(39,73,51,.15)';ctx.beginPath();ctx.ellipse(p.x,p.y+tileH*.85,tileW*.42,tileH*.2,0,0,Math.PI*2);ctx.fill();
    const trunkH=variant===1?2:3;
    for(let z=0;z<trunkH;z++)drawBlock(x,y,h+z,'wood');
    const leafColor=['#55956b','#68a974','#478b65'][variant];
    const levels=variant===2?2:3;
    for(let ly=0;ly<levels;ly++){
      const radius=ly===0?1:0;
      for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++){
        if(Math.abs(dx)+Math.abs(dy)>1+radius)continue;
        const z=h+trunkH+ly;
        drawLeaf(x+dx,y+dy,z,leafColor,dx,dy);
      }
    }
    drawLeaf(x,y,h+trunkH+levels-1,'#76b47a',0,0);
  }
  function drawLeaf(x,y,z,color,dx,dy) {const p=project(x,y,z+1),hw=tileW*.48,hh=tileH*.5,ch=cubeH*.92;poly([[p.x-hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x-hw,p.y+hh+ch]],'#4c895e');poly([[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x,p.y+2*hh+ch],[p.x+hw,p.y+hh+ch]],'#397950');poly([[p.x,p.y],[p.x+hw,p.y+hh],[p.x,p.y+2*hh],[p.x-hw,p.y+hh]],color,'rgba(42,98,59,.2)');if(dx===0&&dy===0){ctx.fillStyle='#a5d387';ctx.fillRect(p.x-tileW*.05,p.y+tileH*.47,tileW*.08,tileH*.08);}}
  function drawNode(n) {
    const z=terrain(n.x,n.y), p=project(n.x,n.y,z), bob=Math.sin(elapsed*2.1+n.bob)*tileH*.11;
    ctx.fillStyle='rgba(48,73,53,.18)';ctx.beginPath();ctx.ellipse(p.x,p.y+tileH*.72,tileW*.22,tileH*.1,0,0,Math.PI*2);ctx.fill();
    if(n.type==='wood'){
      ctx.save();ctx.translate(p.x,p.y+bob);ctx.rotate(-.27);ctx.fillStyle='#9e714a';ctx.fillRect(-tileW*.24,-tileH*.28,tileW*.47,tileH*.5);ctx.fillStyle='#d0a272';ctx.fillRect(-tileW*.17,-tileH*.25,tileW*.09,tileH*.43);ctx.fillStyle='#75563f';ctx.fillRect(tileW*.17,-tileH*.28,tileW*.07,tileH*.5);ctx.restore();
    } else if(n.type==='stone') {
      poly([[p.x,p.y+bob-tileH*.72],[p.x+tileW*.25,p.y+bob-tileH*.15],[p.x+tileW*.1,p.y+bob+tileH*.18],[p.x-tileW*.2,p.y+bob+tileH*.12],[p.x-tileW*.24,p.y+bob-tileH*.24]],'#a4ded3');poly([[p.x,p.y+bob-tileH*.72],[p.x+tileW*.25,p.y+bob-tileH*.15],[p.x+tileW*.02,p.y+bob-tileH*.05]],'#d8fff0');
    } else {
      ctx.strokeStyle='#688e63';ctx.lineWidth=Math.max(1,tileW*.035);ctx.beginPath();ctx.moveTo(p.x,p.y+tileH*.45);ctx.lineTo(p.x,p.y+bob);ctx.stroke();
      for(let j=0;j<5;j++){const a=j*Math.PI*2/5;ctx.fillStyle=['#f4c1b6','#f6d89c','#f3eee0'][j%3];ctx.beginPath();ctx.ellipse(p.x+Math.cos(a)*tileW*.12,p.y+bob+Math.sin(a)*tileH*.13,tileW*.07,tileH*.1,a,0,Math.PI*2);ctx.fill();}
      ctx.fillStyle='#d3a953';ctx.beginPath();ctx.arc(p.x,p.y+bob,tileW*.045,0,Math.PI*2);ctx.fill();
    }
    if(targetItem===n){ctx.strokeStyle='rgba(255,255,230,.8)';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(p.x,p.y+tileH*.5,tileW*.42,tileH*.22,0,0,Math.PI*2);ctx.stroke();}
  }
  function drawPlayer() {
    const h=terrain(player.x,player.y), p=project(player.x,player.y,h), step=keys.size?Math.sin(elapsed*12)*tileH*.06:0;
    ctx.fillStyle='rgba(31,67,53,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+tileH*.78,tileW*.31,tileH*.14,0,0,Math.PI*2);ctx.fill();
    const skin='#f2c7a2', shirt='#e58e67', pants='#527a71';
    // Tiny block-built explorer, facing the direction of travel.
    const side=player.facing<0?-1:1, baseY=p.y+tileH*.16;
    ctx.fillStyle=pants;ctx.fillRect(p.x-tileW*.2,baseY+tileH*.48+step,tileW*.17,tileH*.37);ctx.fillRect(p.x+tileW*.04,baseY+tileH*.48-step,tileW*.17,tileH*.37);
    ctx.fillStyle=shirt;ctx.fillRect(p.x-tileW*.26,baseY+tileH*.08,tileW*.52,tileH*.48);
    ctx.fillStyle=skin;ctx.fillRect(p.x-tileW*.18+side*tileW*.025,baseY-tileH*.36,tileW*.36,tileH*.39);
    ctx.fillStyle='#674a3b';ctx.fillRect(p.x-tileW*.2+side*tileW*.02,baseY-tileH*.4,tileW*.4,tileH*.12);
    ctx.fillStyle='#455f56';ctx.fillRect(p.x+side*tileW*.06,baseY-tileH*.19,tileW*.045,tileH*.045);
    ctx.fillStyle='#fff1d5';ctx.fillRect(p.x-tileW*.02,baseY-tileH*.07,tileW*.2,tileH*.08);
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y-tileH*.68,2.1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#eef8da';ctx.beginPath();ctx.arc(p.x,p.y-tileH*.68,4,0,Math.PI*2);ctx.fill();
  }
  function drawBeacon() {
    if(!built)return;
    const h=terrain(0,0),p=project(0,0,h);ctx.fillStyle='rgba(57,78,53,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+tileH*.75,tileW*.45,tileH*.2,0,0,Math.PI*2);ctx.fill();
    drawBlock(0,0,h,'stone');drawBlock(0,0,h+1,'stone');
    const top=project(0,0,h+3),glow=ctx.createRadialGradient(top.x,top.y,1,top.x,top.y,tileW*1.5);glow.addColorStop(0,'rgba(255,237,154,.72)');glow.addColorStop(1,'rgba(255,229,144,0)');ctx.fillStyle=glow;ctx.fillRect(top.x-tileW*1.5,top.y-tileW*1.5,tileW*3,tileW*3);
    ctx.fillStyle='#f6db87';ctx.beginPath();ctx.moveTo(top.x,top.y-tileH*.8);ctx.lineTo(top.x+tileW*.12,top.y+tileH*.1);ctx.lineTo(top.x,top.y+tileH*.3);ctx.lineTo(top.x-tileW*.12,top.y+tileH*.1);ctx.closePath();ctx.fill();
  }
  function drawWorld() {
    drawSky();drawSea();
    const items=CELLS.map(c=>({depth:c.x+c.y,type:'cell',value:c}));
    trees.forEach(t=>items.push({depth:t.x+t.y+.1,type:'tree',value:t}));
    nodes.filter(n=>n.active).forEach(n=>items.push({depth:n.x+n.y+.25,type:'node',value:n}));
    flowers.forEach(f=>items.push({depth:f.x+f.y+.15,type:'flower',value:f}));
    items.push({depth:player.x+player.y+.2,type:'player'});
    if(built)items.push({depth:.15,type:'beacon'});
    items.sort((a,b)=>a.depth-b.depth || (a.type==='cell'?-1:1));
    for(const item of items) {
      if(item.type==='cell')drawTerrain(item.value);
      else if(item.type==='tree')drawTree(item.value);
      else if(item.type==='node')drawNode(item.value);
      else if(item.type==='flower')drawTinyFlower(item.value);
      else if(item.type==='player')drawPlayer();
      else if(item.type==='beacon')drawBeacon();
    }
    if(nightMix()>.05){ctx.fillStyle=`rgba(24,42,74,${nightMix()*.19})`;ctx.fillRect(0,0,width,height);}
  }
  function drawTinyFlower(f){const p=project(f.x,f.y,terrain(f.x,f.y));ctx.strokeStyle='#679365';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y+tileH*.8);ctx.lineTo(p.x,p.y+tileH*.45);ctx.stroke();ctx.fillStyle=['#f4c2ae','#e8d99d','#f2ede0'][f.color];ctx.beginPath();ctx.arc(p.x,p.y+tileH*.42,tileW*.06,0,Math.PI*2);ctx.fill();}
  function drawMiniMap() {
    const w=mapCanvas.width,h=mapCanvas.height;mctx.clearRect(0,0,w,h);mctx.fillStyle='rgba(183,218,201,.42)';mctx.fillRect(0,0,w,h);
    for(const c of CELLS){const x=w/2+(c.x-c.y)*3.05,y=h/2+(c.x+c.y)*1.55;mctx.fillStyle=['#81b776','#8bbe7c','#9bc783','#74aa71','#a2c783'][Math.min(4,c.h-1)];mctx.fillRect(x-3,y-2.1,6.2,4.2);}
    for(const n of nodes.filter(n=>n.active)){const x=w/2+(n.x-n.y)*3.05,y=h/2+(n.x+n.y)*1.55;mctx.fillStyle=n.type==='stone'?'#d9f3df':n.type==='wood'?'#d9aa74':'#e8b3bd';mctx.beginPath();mctx.arc(x,y,1.5,0,Math.PI*2);mctx.fill();}
    const px=w/2+(player.x-player.y)*3.05,py=h/2+(player.x+player.y)*1.55;mctx.fillStyle='#fff';mctx.beginPath();mctx.arc(px,py,4.1,0,Math.PI*2);mctx.fill();mctx.fillStyle='#527f62';mctx.beginPath();mctx.arc(px,py,2.3,0,Math.PI*2);mctx.fill();
  }
  function nearby() {let best=null,dist=Infinity;for(const n of nodes){if(!n.active)continue;const d=Math.hypot(n.x-player.x,n.y-player.y);if(d<dist&&d<1.8){best=n;dist=d;}}return best;}
  function refreshUI() {
    ui.woodQty.textContent=bag.wood;ui.stoneQty.textContent=bag.stone;ui.flowerQty.textContent=bag.flower;
    const total=bag.wood+bag.stone+bag.flower;ui.inventoryCount.textContent=`${total} ${total===1?'item':'items'}`;
    const quests=[bag.wood>=4,bag.stone>=3,built],done=quests.filter(Boolean).length;ui.questCount.textContent=`${done} / 3`;ui.questBar.style.width=`${done/3*100}%`;
    ['woodCheck','stoneCheck','beaconCheck'].forEach((id,i)=>{const el=document.querySelector('#'+id);el.textContent=quests[i]?'✓':'○';el.parentElement.classList.toggle('done',quests[i]);});
    const found=nearby();targetItem=found;
    if(found){const names={wood:'Pick up the fallen timber',stone:'A moonstone is waiting',flower:'Pick a little wildflower'};ui.interactionText.textContent=names[found.type];ui.interactionKey.textContent='E';ui.interaction.classList.remove('hidden');ui.actionLabel.textContent=found.type==='wood'?'Collect timber':found.type==='stone'?'Gather moonstone':'Pick flower';}
    else if(!built&&Math.hypot(player.x,player.y)<1.65){ui.interactionText.textContent=bag.wood>=4&&bag.stone>=3?'Your beacon belongs here':'A beacon wants 4 timber + 3 moonstone';ui.interactionKey.textContent=bag.wood>=4&&bag.stone>=3?'E':'✦';ui.interaction.classList.remove('hidden');ui.actionLabel.textContent=bag.wood>=4&&bag.stone>=3?'Raise beacon':'Explore';}
    else {ui.interactionText.textContent='A curious island awaits';ui.interactionKey.textContent='WASD';ui.interaction.classList.remove('hidden');ui.actionLabel.textContent='Explore';}
  }
  function showToast(text) {ui.toast.textContent=text;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),2200);}
  function interact() {
    const n=nearby();
    if(n){n.active=false;bag[n.type]++;const msg={wood:'Timber tucked away. Nice find!',stone:'Moonstone! It catches the island light.',flower:'A wildflower for your pocket.'};showToast(msg[n.type]);refreshUI();return;}
    if(!built&&Math.hypot(player.x,player.y)<1.65){if(bag.wood>=4&&bag.stone>=3){bag.wood-=4;bag.stone-=3;built=true;showToast('Your beacon is shining. This little island is home. ✨');refreshUI();}else showToast(`You need ${Math.max(0,4-bag.wood)} timber and ${Math.max(0,3-bag.stone)} moonstone.`);return;}
    showToast('Wander around — there are little treasures nearby.');
  }
  function updateTime(dt) {
    elapsed+=dt;phase=(phase+dt/220)%1;
    const mins=Math.floor((phase*24*60+8*60+24)%(24*60)),hr=Math.floor(mins/60),mm=mins%60;
    const dayPhase=phase;
    ui.timeClock.innerHTML=`Day 1 <span>·</span> ${String(hr).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
    const labels=['A PERFECT MORNING','GOLDEN AFTERNOON','A HONEYED EVENING','A QUIET NIGHT','A SOFT SUNRISE'];
    const idx=dayPhase<.28?0:dayPhase<.42?1:dayPhase<.56?2:dayPhase<.9?3:4;ui.timeLabel.textContent=labels[idx];
    const night=nightMix();ui.weatherIcon.textContent=night>.75?'☾':(phase>.7&&phase<.84?'☼':'☀');
  }
  function frame(now) {
    const dt=Math.min(.05,(now-lastTime)/1000);lastTime=now;updateTime(dt);
    let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    const mag=Math.hypot(dx,dy);if(mag){dx/=mag;dy/=mag;player.facing=dx||player.facing;const nx=player.x+dx*dt*3.25,ny=player.y+dy*dt*3.25;
      if(terrain(nx,player.y)&&Math.abs(terrain(nx,player.y)-terrain(player.x,player.y))<=1)player.x=nx;
      if(terrain(player.x,ny)&&Math.abs(terrain(player.x,ny)-terrain(player.x,player.y))<=1)player.y=ny;
    }
    camera.x+=(player.x-camera.x)*Math.min(1,dt*3.6);camera.y+=(player.y-camera.y)*Math.min(1,dt*3.6);
    drawWorld();drawMiniMap();if(now-hintTimer>350)refreshUI();requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function keyDown(e){const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys.add(k);
    if(k==='e'||k===' ')interact();if(k==='r'){phase=(phase+.22)%1;showToast('Time drifts on…');}
    if(['1','2','3','4'].includes(k)){const items=['hand','wood','stone','flower'];selectItem(items[Number(k)-1]);}
  }
  function keyUp(e){keys.delete(e.key.toLowerCase());}
  addEventListener('keydown',keyDown);addEventListener('keyup',keyUp);addEventListener('blur',()=>keys.clear());
  function selectItem(item){selected=item;document.querySelectorAll('.slot').forEach(s=>s.classList.toggle('active',s.dataset.item===item));}
  document.querySelectorAll('.slot').forEach((s,i)=>s.addEventListener('click',()=>selectItem(['hand','wood','stone','flower'][i])));
  document.querySelector('#actionBtn').addEventListener('click',interact);
  document.querySelector('#cycleBtn').addEventListener('click',()=>{phase=(phase+.25)%1;showToast('The sky turns a little faster…');});
  document.querySelector('#soundBtn').addEventListener('click',()=>{muted=!muted;document.querySelector('#soundBtn').classList.toggle('sound-on',!muted);showToast(muted?'Ambient sound off':'Ambient sound on');});
  document.querySelectorAll('.mobile-pad button').forEach(btn=>{
    const dirs={up:'w',left:'a',down:'s',right:'d'};const key=dirs[btn.dataset.dir];
    btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);keys.add(key);});
    ['pointerup','pointercancel','lostpointercapture'].forEach(type=>btn.addEventListener(type,()=>keys.delete(key)));
  });
  let pointerDown=null;
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;pointerDown={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerup',e=>{if(!pointerDown)return;const moved=Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y);pointerDown=null;if(moved>8)return;
    // A tap/click nudges the explorer toward that patch of land.
    const sx=e.clientX-width/2,sy=e.clientY-height*.53;
    const wx=(sx/tileW+sy/tileH+camera.x+camera.y)/2,wy=(sy/tileH-sx/tileW+camera.y-camera.x)/2;
    const dx=wx-player.x,dy=wy-player.y;if(Math.hypot(dx,dy)>.8){const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'d':'a'):(dy>0?'s':'w');keys.add(dir);setTimeout(()=>keys.delete(dir),Math.min(900,Math.hypot(dx,dy)*230));}
  });
  function bootBadge(){setTimeout(()=>document.querySelector('#loadingBadge').classList.add('fade'),1700);}
  bootBadge();
})();
