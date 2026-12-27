const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,dpr;
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}addEventListener('resize',resize);resize();
const map=[
'1111111111111111',
'1000000000000001',
'1011111111111101',
'1000001000000101',
'1111101011110101',
'1000001010000101',
'1011101010111101',
'1010001000100001',
'1010111110111111',
'1010000000100001',
'1011110111101101',
'1000000100000001',
'1111111111111111'
];
const MH=map.length,MW=map[0].length;
let player={x:1.7,y:11.2,a:-Math.PI/2};
let portal=null,goal={x:14.2,y:1.7},started=false,won=false,cooldown=0,keys={};
const start=document.getElementById('start'),finish=document.getElementById('finish'),hint=document.getElementById('hint'),portalValue=document.getElementById('portalValue'),toast=document.getElementById('toast');
function blocked(x,y){return x<0||y<0||x>=MW||y>=MH||map[Math.floor(y)][Math.floor(x)]==='1'}
function cast(rx,ry,ra){let dist=0,sx=Math.cos(ra),sy=Math.sin(ra),px=rx,py=ry;for(let i=0;i<650;i++){px+=sx*.018;py+=sy*.018;dist+=.018;if(blocked(px,py))break}return dist}
function normalize(a){while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a}
function placePortal(){if(!started||won)return;let a=player.a;let px=player.x+Math.cos(a)*.8,py=player.y+Math.sin(a)*.8;let bx=player.x+Math.cos(a)*.28,by=player.y+Math.sin(a)*.28;if(blocked(px,py)||blocked(bx,by)){toastText('PLACE ON OPEN FLOOR');return}portal={x:px,y:py,a:a};portalValue.textContent='READY';portalValue.className='value ready';toastText('PORTAL PLACED')}
function toastText(t){toast.textContent=t;toast.className='toast show';clearTimeout(toast._t);toast._t=setTimeout(()=>toast.className='toast',900)}
function reset(){player={x:1.7,y:11.2,a:-Math.PI/2};portal=null;won=false;cooldown=0;portalValue.textContent='NOT PLACED';portalValue.className='value none';finish.style.display='none';start.style.display='none';started=true}
document.getElementById('play').onclick=()=>reset();document.getElementById('again').onclick=()=>reset();
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='e')placePortal();if(e.key.toLowerCase()==='r')reset();});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener('mousemove',e=>{if(started&&!won)player.a+=e.movementX*.0022});canvas.addEventListener('click',()=>placePortal());
let last=performance.now();
function update(t){let dt=Math.min(.035,(t-last)/1000);last=t;if(started&&!won){let move=0,strafe=0;if(keys.w)move+=1;if(keys.s)move-=1;if(keys.a)strafe-=1;if(keys.d)strafe+=1;if(keys.arrowleft)player.a-=2.2*dt;if(keys.arrowright)player.a+=2.2*dt;let sp=2.15*dt,nx=player.x+(Math.cos(player.a)*move-Math.sin(player.a)*strafe)*sp,ny=player.y+(Math.sin(player.a)*move+Math.cos(player.a)*strafe)*sp;if(!blocked(nx,player.y))player.x=nx;if(!blocked(player.x,ny))player.y=ny;if(portal&&cooldown<=0){let dx=player.x-portal.x,dy=player.y-portal.y;if(Math.hypot(dx,dy)<.38){ // leap to opposite side of maze via portal pair
      player.x=13.8;player.y=2.2;cooldown=1.2;toastText('TELEPORTED');}}
 if(cooldown>0)cooldown-=dt;if(Math.hypot(player.x-goal.x,player.y-goal.y)<.55){won=true;finish.style.display='grid'}}
 hint.textContent=portal?'PORTAL ACTIVE  •  FIND THE BLUE EXIT':'LOOK AT WALL & PRESS E TO PLACE';}
function wallColor(tx,ty,shade){let n=(Math.floor(tx)+Math.floor(ty))&1;let r=n?82:67,g=n?91:78,b=n?86:72;return `rgb(${r*shade|0},${g*shade|0},${b*shade|0})`}
function draw(){ctx.clearRect(0,0,W,H);let sky=ctx.createLinearGradient(0,0,0,H*.55);sky.addColorStop(0,'#8fb0b4');sky.addColorStop(1,'#ced2c2');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*.55);let floor=ctx.createLinearGradient(0,H*.55,0,H);floor.addColorStop(0,'#4b504c');floor.addColorStop(1,'#242928');ctx.fillStyle=floor;ctx.fillRect(0,H*.55,W,H*.45);
 // floor grid
 for(let y=Math.floor(H*.55);y<H;y+=Math.max(3,(y-H*.55)/12)){ctx.strokeStyle=`rgba(20,24,23,${.08+(y-H*.55)/H*.12})`;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 let fisheye=.69*Math.min(W,H);ctx.beginPath();
 for(let i=0;i<W;i+=2){let ra=player.a+(i/W-.5)*Math.PI*.72,dist=cast(player.x,player.y,ra);dist*=Math.cos(ra-player.a);let h=Math.min(H*2,H*.82/(dist+.01));let shade=Math.max(.28,1-dist*.055);let cx=player.x+Math.cos(ra)*dist,cy=player.y+Math.sin(ra)*dist;let wall=wallColor(cx,cy,shade);ctx.fillStyle=wall;ctx.fillRect(i,(H-h)/2,3,h);}
 // voxel edge highlights in walls
 ctx.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<W;i+=64)ctx.fillRect(i,H*.5,1,H*.5);
 // goal beacon
 let dx=goal.x-player.x,dy=goal.y-player.y;let ang=normalize(Math.atan2(dy,dx)-player.a);if(Math.abs(ang)<.65&&cast(player.x,player.y,Math.atan2(dy,dx))<Math.hypot(dx,dy)+.2){let sx=W/2+Math.tan(ang)*W*.82,sz=Math.max(10,Math.min(160,120/Math.hypot(dx,dy)));ctx.globalAlpha=.95;ctx.fillStyle='#74cde8';ctx.fillRect(sx-sz*.34,H*.5-sz,sz*.68,sz*1.7);ctx.fillStyle='#d9f8ff';ctx.fillRect(sx-sz*.22,H*.5-sz*.82,sz*.44,sz*1.28);ctx.globalAlpha=1}
 // portal overlay
 if(portal){let dx=portal.x-player.x,dy=portal.y-player.y,ang=normalize(Math.atan2(dy,dx)-player.a);if(Math.abs(ang)<.9){let sx=W/2+Math.tan(ang)*W*.72,dist=Math.hypot(dx,dy),sz=Math.max(12,Math.min(220,190/dist));ctx.save();ctx.translate(sx,H*.5);ctx.scale(.55,1);let gr=ctx.createRadialGradient(0,0,sz*.1,0,0,sz);gr.addColorStop(0,'#d9f5ff');gr.addColorStop(.25,'#69bfe9');gr.addColorStop(.65,'#397aa9');gr.addColorStop(1,'#17233a');ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(0,0,sz*.4,sz,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#bcecff';ctx.lineWidth=5;ctx.stroke();ctx.restore()}}
 // subtle vignette
 let vg=ctx.createRadialGradient(W/2,H/2,W*.12,W/2,H/2,W*.75);vg.addColorStop(.6,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.48)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H)
}
function loop(t){update(t);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
