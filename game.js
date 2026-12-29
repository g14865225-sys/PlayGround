(() => {
'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W=innerWidth,H=innerHeight,DPR=Math.min(devicePixelRatio||1,2);
function resize(){W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let state='lobby',mode='',completed={minecraft:false,pubg:false,ocean:false},keys={},touch={x:0,y:0},battery=100,flash=true,recTime=0,interact=false,gameOver=false;
let player={x:250,y:460,r:13},camera={x:0,y:0},enemies=[],particles=[],evidence=null,cutTimer=0,win=false,audioCtx;

function sound(freq=100,dur=.12,type='sawtooth',vol=.04){try{audioCtx||=new AudioContext();let o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+dur);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur)}catch(e){}}

const zones={minecraft:{name:'بيت البلوكات — الطابق الأرضي',objective:'ابحثوا عن الكاميرا وشغّلوا الكشاف'},pubg:{name:'البرية الحمراء — نقطة الإنزال',objective:'تتبعوا المؤثرات واحصلوا على تسجيل العدو'},ocean:{name:'الهاوية الزرقاء — العمق 600م',objective:'ابحثوا تحت الماء وتجنبوا المخلوق'}};

function setupMode(m){mode=m;state='playing';document.body.classList.add('playing');$('#lobby').classList.remove('visible');player={x:130,y:450,r:13};camera={x:0,y:0};battery=100;flash=true;recTime=0;enemies=[];particles=[];
  if(m==='minecraft'){evidence={x:780,y:430,r:18,label:'كاميرا التسجيل'};player.x=160;player.y=520;}
  if(m==='pubg'){evidence={x:820,y:300,r:18,label:'صندوق الأدلة'};player.x=160;player.y=450; for(let i=0;i<3;i++)enemies.push(makeEnemy(500+i*130,260+(i%2)*210,'wolf'));}
  if(m==='ocean'){evidence={x:820,y:470,r:18,label:'حزمة الصندوق'};player.x=160;player.y=450; for(let i=0;i<4;i++)enemies.push(makeEnemy(500+i*100,260+(i%2)*250,'fish'));}
  $('#zoneName').textContent=zones[m].name;$('#objective').textContent=zones[m].objective;$('#progress').textContent=Object.values(completed).filter(Boolean).length+' / 3';}
function makeEnemy(x,y,type){return{x,y,vx:(Math.random()-.5)*1.4,vy:(Math.random()-.5)*1.4,r:type==='wolf'?24:20,type,alert:0}}

$('#startAll').onclick=()=>setupMode('minecraft');$$('.mode-card').forEach(b=>b.onclick=()=>setupMode(b.dataset.mode));

addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='e')interactNow();if(e.key.toLowerCase()==='f')flash=!flash;if(e.key.toLowerCase()==='c')toggleCamera();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);

const joy=$('#joystick'),joyDot=joy.querySelector('i');let joyActive=false;
joy.addEventListener('pointerdown',e=>{joyActive=true;joy.setPointerCapture(e.pointerId)});joy.addEventListener('pointermove',e=>{if(!joyActive)return;let r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,l=Math.hypot(dx,dy)||1,s=Math.min(34,l);touch.x=dx/l*s/34;touch.y=dy/l*s/34;joyDot.style.transform=`translate(${touch.x*34}px,${touch.y*34}px)`});
joy.addEventListener('pointerup',()=>{joyActive=false;touch.x=touch.y=0;joyDot.style.transform=''});
$('#flashBtn').onclick=()=>flash=!flash;$('#cameraBtn').onclick=toggleCamera;$('#actionBtn').onclick=interactNow;

function toggleCamera(){if(state!=='playing')return;sound(180,.05,'square',.025);recTime=0}
function interactNow(){if(interact){sound(260,.12,'square',.05);if(evidence){completed[mode]=true;$('#progress').textContent=Object.values(completed).filter(Boolean).length+' / 3';setupComplete();}}}
function setupComplete(){if(Object.values(completed).every(Boolean)){setupRocket()}else{$('#objective').textContent='تم تسجيل دليل! اختر منطقة أخرى من شاشة الدخول';setTimeout(()=>{state='lobby';document.body.classList.remove('playing');$('#lobby').classList.add('visible')},700)}}

function setupRocket(){state='rocket';mode='rocket';player={x:130,y:520,r:13};evidence={x:830,y:505,r:24,label:'الصاروخ'};$('#zoneName').textContent='منصة الإقلاع — شمال المحطة';$('#objective').textContent='التحرك نحو الصاروخ واضغطوا E للإطلاق'}

function setupHouse(){state='house';mode='house';player={x:135,y:520,r:13};evidence={x:790,y:420,r:20,label:'كاميرا الرف'};$('#zoneName').textContent='البيت المستعاد — غرفة العرض';$('#objective').textContent='احصلوا على الكاميرا واستخرجوا الفيديو'}

$('#retry').onclick=()=>{gameOver=false;$('#deathModal').classList.remove('visible');setupMode(mode==='house'||mode==='rocket'?'minecraft':mode)};

function screenText(text,x,y,size=12,align='right',color='#fff'){ctx.save();ctx.textAlign=align;ctx.font=`800 ${size}px Cairo, sans-serif`;ctx.fillStyle=color;ctx.fillText(text,x,y);ctx.restore()}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}

function update(dt){if(state==='playing'||state==='rocket'||state==='house'){
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+touch.x,dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+touch.y,l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
  player.x=Math.max(35,Math.min(1000,player.x+dx*170*dt));player.y=Math.max(220,Math.min(650,player.y+dy*170*dt));
  if(flash)battery=Math.max(0,battery-dt*.8);$('#batteryFill').style.width=battery+'%';$('#batteryText').textContent=Math.ceil(battery)+'%';recTime+=dt;$('#recTime').textContent='00:'+String(Math.floor(recTime)%60).padStart(2,'0');
  for(let e of enemies){let ex=player.x-e.x,ey=player.y-e.y,d=Math.hypot(ex,ey)||1;e.alert+=d<170?dt:0;e.vx+=(ex/d)*.35*dt;e.vy+=(ey/d)*.35*dt;let sp=Math.hypot(e.vx,e.vy);if(sp>42){e.vx=e.vx/sp*42;e.vy=e.vy/sp*42}e.x+=e.vx;e.y+=e.vy;if(d<28&&!flash){gameOver=true;$('#deathModal').classList.add('visible');sound(45,.8,'sawtooth',.09)}}
  interact=evidence&&Math.hypot(player.x-evidence.x,player.y-evidence.y)<55;if(interact){$('#interactPrompt').classList.add('show');$('#interactPrompt span').textContent=evidence.label}else $('#interactPrompt').classList.remove('show');
 }
}

function drawBackground(){ctx.save();ctx.scale(W/1000,H/700);
 if(mode==='minecraft'||mode==='house'){drawRoom()}else if(mode==='pubg')drawPubg();else if(mode==='ocean')drawOcean();else if(mode==='rocket')drawRocket();ctx.restore()}
function drawRoom(){let night=mode==='minecraft';rect(0,0,1000,700,night?'#252929':'#15191a');for(let x=0;x<1000;x+=70){for(let y=220;y<700;y+=70){ctx.strokeStyle='rgba(160,160,160,.09)';ctx.strokeRect(x,y,70,70)}}rect(0,220,1000,20,'#151817');rect(0,240,18,460,'#1a1d1c');rect(982,240,18,460,'#1a1d1c');
 rect(95,300,250,145,'#4a3d31');rect(115,320,210,125,'#5e4d3c');rect(130,340,180,18,'#3c3026');rect(130,375,180,18,'#3c3026');rect(530,300,220,130,'#303638');rect(550,320,180,110,'#151919');screenText('MONITOR-03',640,350,18,'center','#6d9b94');
 rect(770,330,150,210,'#3c413a');rect(790,350,110,170,'#242827');rect(820,380,50,140,'#131616');
 rect(430,550,140,45,'#4b4434');rect(450,565,100,20,'#776b50');
}
function drawPubg(){rect(0,0,1000,700,'#3a3328');for(let i=0;i<90;i++){let x=(i*137)%1000,y=220+(i*83)%480;ctx.fillStyle=i%3?'#4a4436':'#2d3327';ctx.beginPath();ctx.arc(x,y,25+(i%4)*8,0,Math.PI*2);ctx.fill()}rect(0,210,1000,18,'#24291f');
 for(let i=0;i<5;i++){ctx.fillStyle='#62523e';ctx.beginPath();ctx.roundRect(80+i*190,270+(i%2)*190,90,55,4);ctx.fill();ctx.fillStyle='#252a27';ctx.fillRect(95+i*190,282+(i%2)*190,60,14)}
 rect(760,250,150,90,'#493e32');rect(780,270,110,50,'#2d302d');screenText('DANGER',835,300,15,'center','#bd4d3d')}
function drawOcean(){rect(0,0,1000,700,'#081b21');ctx.fillStyle='#0b3139';ctx.fillRect(0,220,1000,480);for(let i=0;i<15;i++){ctx.fillStyle='rgba(75,142,148,.16)';ctx.beginPath();ctx.arc((i*173)%1000,(i*97)%650,5+(i%4)*4,0,Math.PI*2);ctx.fill()}rect(0,620,1000,80,'#172322');
 ctx.strokeStyle='rgba(94,184,180,.25)';ctx.lineWidth=3;for(let i=0;i<8;i++){ctx.beginPath();ctx.arc(100+i*130,100+(i%3)*35,70,0,Math.PI*2);ctx.stroke()}rect(700,540,190,35,'#29372f');rect(730,520,130,25,'#425145')}
function drawRocket(){rect(0,0,1000,700,'#141b20');rect(0,520,1000,180,'#303336');for(let i=0;i<180;i+=30){ctx.fillStyle=i%60?'#4b4f4e':'#292d2e';ctx.beginPath();ctx.moveTo(i,520);ctx.lineTo(i+30,520);ctx.lineTo(i+15,700);ctx.lineTo(i-15,700);ctx.closePath();ctx.fill()}ctx.fillStyle='#9aa39f';ctx.beginPath();ctx.roundRect(760,250,150,270,50);ctx.fill();ctx.fillStyle='#1a2526';ctx.beginPath();ctx.arc(835,330,38,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d95d43';ctx.beginPath();ctx.moveTo(760,250);ctx.lineTo(835,150);ctx.lineTo(910,250);ctx.closePath();ctx.fill();rect(805,520,60,180,'#b0a95d')}

function draw(){ctx.clearRect(0,0,W,H);if(state==='win'){drawWinCanvas();return}ctx.save();ctx.scale(W/1000,H/700);
 if(state==='lobby'){ctx.restore();drawLobbyBg();return}
 drawBackground();ctx.restore();drawWorld()}
function drawLobbyBg(){let g=ctx.createRadialGradient(W*.7,H*.3,20,W*.7,H*.3,W*.8);g.addColorStop(0,'#232d2b');g.addColorStop(1,'#080b0b');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
function drawWorld(){ctx.save();ctx.scale(W/1000,H/700);
 for(let p of particles){ctx.fillStyle='rgba(200,220,210,.5)';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();p.y-=.2}
 if(evidence){ctx.fillStyle='#ddae54';ctx.shadowBlur=18;ctx.shadowColor='#ddae54';ctx.beginPath();ctx.arc(evidence.x,evidence.y,evidence.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#171b1a';ctx.beginPath();ctx.arc(evidence.x,evidence.y,7,0,Math.PI*2);ctx.fill();}
 for(let e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.atan2(player.y-e.y,player.x-e.x));ctx.fillStyle=e.type==='wolf'?'#7b3229':'#152e32';ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d6d4a6';ctx.beginPath();ctx.arc(10,-7,4,0,Math.PI*2);ctx.arc(10,7,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1a0807';ctx.fillRect(13,-10,5,3);ctx.fillRect(13,7,5,3);ctx.restore()}
 ctx.fillStyle='#d7ddd8';ctx.beginPath();ctx.arc(player.x,player.y,player.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1b2322';ctx.beginPath();ctx.arc(player.x,player.y,5,0,Math.PI*2);ctx.fill();
 if(flash){ctx.save();ctx.globalCompositeOperation='screen';let g=ctx.createRadialGradient(player.x,player.y,15,player.x,player.y,220);g.addColorStop(0,'rgba(215,230,192,.26)');g.addColorStop(.5,'rgba(215,230,192,.08)');g.addColorStop(1,'rgba(215,230,192,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(player.x,player.y,220,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.restore();
}

function loop(t=0){let dt=Math.min(.033,(t-(loop.last||t))/1000);loop.last=t;update(dt||0);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);

function openTV(){state='tv';document.body.classList.remove('playing');let modal=$('#tvModal');modal.classList.add('visible');modal.querySelector('.tv-shell').classList.remove('playing');$('#tvStatus').textContent='جارٍ فك تشويش التسجيل...';setTimeout(()=>{modal.querySelector('.tv-shell').classList.add('playing');$('#tvStatus').textContent='تشغيل — دليل 03';sound(70,2,'sawtooth',.025);let beep=setInterval(()=>sound(150+Math.random()*500,.06,'square',.018),220);setTimeout(()=>clearInterval(beep),5000)},900)}

// replace evidence action on house
const oldInteract=interactNow;interactNow=function(){if(!interact)return;if(state==='rocket'){sound(70,.7,'sawtooth',.08);cutTimer=1;setTimeout(setupHouse,900);return}if(state==='house'){openTV();return}oldInteract()}

$('#closeTV').onclick=()=>{$('#tvModal').classList.remove('visible');win=true;state='win';document.body.classList.remove('playing')};
function drawWinCanvas(){ctx.fillStyle='#080b0b';ctx.fillRect(0,0,W,H);ctx.fillStyle='#d64a35';ctx.font='800 54px Changa, sans-serif';ctx.textAlign='center';ctx.fillText('تم إنقاذ الفريق',W/2,H/2-35);ctx.fillStyle='#aab3b0';ctx.font='16px Cairo, sans-serif';ctx.fillText('اكتمل الدليل • تم إغلاق البرج الأسود',W/2,H/2+20);ctx.fillStyle='#e0e4e1';ctx.font='12px Cairo, sans-serif';ctx.fillText('إضغط F5 للعب مجددًا',W/2,H/2+60)}
})();