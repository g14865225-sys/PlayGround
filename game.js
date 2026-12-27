(() => {
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d');
  const $ = (s) => document.querySelector(s);
  const ui = { blue: $('#blue-score'), orange: $('#orange-score'), timer: $('#timer'), boost: $('#boost-value'), fill: $('#boost-fill'), overlay: $('#overlay'), pause: $('#pause-overlay'), goal: $('#goal-banner'), goalDetail: $('#goal-detail'), callout: $('#callout'), toast: $('#toast') };
  const TAU = Math.PI * 2;
  let W = 0, H = 0, DPR = 1, last = performance.now(), elapsed = 120, running = false, paused = false, ended = false;
  let cameraShake = 0, goalTimer = 0, calloutTimer = 0, soundOn = false, audio;
  const keys = Object.create(null), touches = Object.create(null), particles = [];
  const field = { x: 455, y: 258, goalHalf: 92 };
  const player = makeCar(0, 105, -0.15, '#37c6ff', '#d9ff59', 'TOAD');
  const bot = makeCar(0, -105, Math.PI + 0.15, '#ff784a', '#ffcf45', 'KOOPA');
  const ball = { x: 0, y: 0, z: 22, vx: 0, vy: 0, vz: 0, r: 20, spin: 0 };
  let blueScore = 0, orangeScore = 0, kickoff = 1.25;
  function makeCar(x, y, heading, color, trim, name) { return { x, y, heading, speed: 0, z: 0, vz: 0, boost: 100, color, trim, name, steer: 0, trail: 0, invuln: 0 }; }
  function resize() { DPR = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  addEventListener('resize', resize); resize();
  function startMatch() { if (ended) resetMatch(); running = true; paused = false; ui.overlay.classList.add('hidden'); ui.pause.classList.add('hidden'); if (!calloutTimer) announce('KICK OFF!'); }
  function resetMatch() { blueScore = orangeScore = 0; elapsed = 120; ended = false; updateScore(); resetKickoff(); }
  function resetKickoff() { player.x = 0; player.y = 105; player.heading = -.15; player.speed = 0; player.z = 0; player.vz = 0; bot.x = 0; bot.y = -105; bot.heading = Math.PI + .15; bot.speed = 0; bot.z = 0; bot.vz = 0; ball.x = 0; ball.y = 0; ball.z = 22; ball.vx = ball.vy = ball.vz = 0; kickoff = 1.1; particles.length = 0; }
  function updateScore() { ui.blue.textContent = blueScore; ui.orange.textContent = orangeScore; }
  function announce(text) { ui.callout.textContent = text; ui.callout.classList.remove('show'); void ui.callout.offsetWidth; ui.callout.classList.add('show'); calloutTimer = 1.1; }
  function setPause(value) { if (!running || ended) return; paused = value; ui.pause.classList.toggle('hidden', !paused); }
  $('#play-button').addEventListener('click', () => { startMatch(); initAudio(); });
  $('#pause-button').addEventListener('click', () => setPause(true));
  $('#resume-button').addEventListener('click', () => setPause(false));
  $('#sound-toggle').addEventListener('click', (e) => { soundOn = !soundOn; e.currentTarget.innerHTML = `${soundOn ? '♫' : '♪'} <span>${soundOn ? 'SOUND ON' : 'SOUND'}</span>`; if (soundOn) initAudio(); });
  function initAudio() { if (!soundOn || audio) return; try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  function beep(freq = 190, duration = .12, type = 'sine', volume = .05) { if (!soundOn || !audio) return; const osc = audio.createOscillator(), gain = audio.createGain(); osc.type = type; osc.frequency.setValueAtTime(freq, audio.currentTime); osc.frequency.exponentialRampToValueAtTime(Math.max(45, freq * .52), audio.currentTime + duration); gain.gain.setValueAtTime(volume, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration); osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration); }
  addEventListener('keydown', (e) => { if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === 'Escape' || e.code === 'KeyP') setPause(!paused); if (e.code === 'KeyR' && running) resetKickoff(); });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  document.querySelectorAll('[data-control]').forEach((button) => {
    const control = button.dataset.control;
    const down = (e) => { e.preventDefault(); touches[control] = true; button.classList.add('active'); button.setPointerCapture?.(e.pointerId); };
    const up = () => { touches[control] = false; button.classList.remove('active'); };
    button.addEventListener('pointerdown', down); button.addEventListener('pointerup', up); button.addEventListener('pointercancel', up); button.addEventListener('lostpointercapture', up);
  });
  const isDown = (...codes) => codes.some((c) => keys[c]);
  function drive(dt) {
    const forward = isDown('KeyW','ArrowUp'), reverse = isDown('KeyS','ArrowDown');
    const left = isDown('KeyA','ArrowLeft') || touches.left, right = isDown('KeyD','ArrowRight') || touches.right;
    const boosting = (isDown('ShiftLeft','ShiftRight') || touches.boost) && player.boost > 0;
    const jumping = isDown('Space') || touches.jump;
    const steer = (left ? 1 : 0) - (right ? 1 : 0);
    const speedRatio = Math.min(1, Math.abs(player.speed) / 90);
    player.heading += steer * (1.8 + speedRatio * 1.15) * dt * (player.speed < -5 ? -1 : 1);
    if (forward) player.speed += 205 * dt;
    if (reverse) player.speed -= 165 * dt;
    if (!forward && !reverse) player.speed *= Math.pow(.985, dt * 60);
    player.speed *= Math.pow(.994, dt * 60);
    const maxSpeed = boosting ? 365 : 235;
    player.speed = Math.max(-100, Math.min(maxSpeed, player.speed));
    if (boosting) { player.boost = Math.max(0, player.boost - 34 * dt); player.speed = Math.min(365, player.speed + 300 * dt); player.trail += dt; if (player.trail > .028) { player.trail = 0; emit(player.x - Math.sin(player.heading) * 19, player.y + Math.cos(player.heading) * 19, 1, player.trim); } }
    else player.boost = Math.min(100, player.boost + 10 * dt);
    player.x += Math.sin(player.heading) * player.speed * dt; player.y -= Math.cos(player.heading) * player.speed * dt;
    if (jumping && player.z < 1) { player.vz = 275; player.z = 1; beep(330,.08,'triangle',.025); }
    player.z += player.vz * dt; player.vz -= 650 * dt; if (player.z < 0) { player.z = 0; player.vz = 0; }
    player.x = clamp(player.x, -field.x + 23, field.x - 23); player.y = clamp(player.y, -field.y + 23, field.y - 23);
    player.invuln = Math.max(0, player.invuln - dt);
    ui.boost.textContent = Math.round(player.boost); ui.fill.style.width = `${player.boost}%`;
  }
  function updateBot(dt) {
    const aimY = field.y + 58;
    const dx = ball.x - bot.x, dy = ball.y + 31 - bot.y;
    let desired = Math.atan2(dx, -dy);
    let diff = angleDelta(bot.heading, desired);
    bot.heading += clamp(diff, -2.1 * dt, 2.1 * dt);
    const distance = Math.hypot(dx, dy);
    const throttle = Math.abs(diff) > 1.7 ? .28 : distance > 45 ? 1 : .52;
    bot.speed += 170 * throttle * dt; bot.speed *= Math.pow(.991, dt * 60); bot.speed = Math.min(215, bot.speed);
    // Bot tries to get behind the ball and drive it toward the lower goal.
    if (ball.y > 100 && Math.abs(ball.x) < 150) bot.speed = Math.min(235, bot.speed + 20 * dt);
    bot.x += Math.sin(bot.heading) * bot.speed * dt; bot.y -= Math.cos(bot.heading) * bot.speed * dt;
    bot.x = clamp(bot.x, -field.x + 23, field.x - 23); bot.y = clamp(bot.y, -field.y + 23, field.y - 23);
    bot.z += bot.vz * dt; bot.vz -= 650 * dt; if (bot.z < 0) { bot.z = 0; bot.vz = 0; }
    if (Math.random() < dt * .12 && distance < 120 && bot.z < 1) bot.vz = 210;
    void aimY;
  }
  function updateBall(dt) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt; ball.spin += Math.hypot(ball.vx, ball.vy) * dt / 23;
    ball.vx *= Math.pow(.996, dt * 60); ball.vy *= Math.pow(.996, dt * 60); ball.vz -= 500 * dt;
    if (ball.z < ball.r) { if (ball.vz < -40) { ball.vz *= -.56; ball.vx *= .96; ball.vy *= .96; if (Math.abs(ball.vz) > 105) { emit(ball.x, ball.y, 5, '#eaf8ff'); beep(135,.09,'sine',.035); } } else ball.vz = 0; ball.z = ball.r; }
    if (Math.abs(ball.x) > field.x - ball.r) { ball.x = Math.sign(ball.x) * (field.x - ball.r); ball.vx *= -.72; emit(ball.x, ball.y, 3, '#9bd9e7'); }
    // End walls have an opening at the goals.
    if (ball.y < -field.y + ball.r && Math.abs(ball.x) > field.goalHalf) { ball.y = -field.y + ball.r; ball.vy = Math.abs(ball.vy) * .72; }
    if (ball.y > field.y - ball.r && Math.abs(ball.x) > field.goalHalf) { ball.y = field.y - ball.r; ball.vy = -Math.abs(ball.vy) * .72; }
    collideCarBall(player); collideCarBall(bot);
    if (ball.y < -field.y - 15 && Math.abs(ball.x) < field.goalHalf && ball.z < 100) scoreGoal('blue');
    if (ball.y > field.y + 15 && Math.abs(ball.x) < field.goalHalf && ball.z < 100) scoreGoal('orange');
  }
  function collideCarBall(car) {
    const dx = ball.x - car.x, dy = ball.y - car.y, dist = Math.hypot(dx, dy), min = 28 + ball.r;
    if (dist >= min || ball.z > car.z + 75) return;
    const nx = dist ? dx / dist : 0, ny = dist ? dy / dist : -1, overlap = min - dist;
    ball.x += nx * overlap; ball.y += ny * overlap;
    const carVx = Math.sin(car.heading) * car.speed, carVy = -Math.cos(car.heading) * car.speed;
    const impact = Math.max(115, Math.hypot(carVx, carVy) * .9);
    ball.vx = nx * impact + carVx * .56; ball.vy = ny * impact + carVy * .56;
    ball.vz = Math.max(ball.vz, car.z > 30 ? 145 : 52);
    if (car === player) { cameraShake = Math.min(9, impact / 40); beep(210 + impact * .12,.1,'triangle',.04); }
    emit(ball.x, ball.y, 7, car.trim);
  }
  function scoreGoal(team) {
    if (goalTimer > 0) return;
    if (team === 'blue') blueScore++; else orangeScore++;
    updateScore(); goalTimer = 2.4; cameraShake = 12; ui.goalDetail.textContent = team === 'blue' ? 'BLUE SHELLS TAKE THE LEAD!' : 'KOOPA CREW SCORES!';
    ui.goal.classList.remove('hidden','fade','show'); void ui.goal.offsetWidth; ui.goal.classList.add('show'); beep(520,.5,'sawtooth',.055); setTimeout(() => ui.goal.classList.add('fade'), 1500);
    setTimeout(() => { ui.goal.classList.add('hidden'); ui.goal.classList.remove('show','fade'); if (running && !ended) { resetKickoff(); announce('KICK OFF!'); } }, 2350);
  }
  function step(dt) {
    if (!running || paused || ended) return;
    if (goalTimer > 0) { goalTimer -= dt; return; }
    if (kickoff > 0) { kickoff -= dt; if (kickoff > 0) return; }
    elapsed -= dt; if (elapsed <= 0) { elapsed = 0; ended = true; ui.toast.textContent = blueScore === orangeScore ? 'IT’S A DRAW!' : blueScore > orangeScore ? 'BLUE SHELLS WIN!' : 'KOOPA CREW WIN!'; ui.toast.classList.add('show'); setTimeout(() => { ui.toast.classList.remove('show'); ui.overlay.classList.remove('hidden'); }, 2200); }
    ui.timer.textContent = `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2,'0')}`;
    drive(dt); updateBot(dt); updateBall(dt); updateParticles(dt);
    cameraShake = Math.max(0, cameraShake - dt * 25);
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function angleDelta(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
  function emit(x, y, count, color) { for (let i = 0; i < count; i++) particles.push({ x, y, z: 2 + Math.random() * 12, vx: (Math.random() - .5) * 100, vy: (Math.random() - .5) * 100, life: .25 + Math.random() * .42, max: .65, size: 2 + Math.random() * 5, color }); }
  function updateParticles(dt) { for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.z += 22 * dt; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); } }
  function project(x, y, z = 0) {
    const scale = Math.min(W / 1080, H / 710);
    const depth = .78 + ((y + field.y) / (field.y * 2)) * .24;
    return { x: W / 2 + x * scale * depth, y: H * .50 + y * scale * .73 + z * scale, scale: scale * depth };
  }
  function pathWorld(points, close = true) { ctx.beginPath(); points.forEach((p, i) => { const q = project(p[0], p[1], p[2] || 0); if (!i) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }); if (close) ctx.closePath(); }
  function draw() {
    ctx.setTransform(DPR,0,0,DPR,0,0); ctx.clearRect(0,0,W,H);
    const sky = ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#092332'); sky.addColorStop(.47,'#176072'); sky.addColorStop(1,'#11444e'); ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
    drawStadium(); drawPitch();
    const sorted = [bot, player].sort((a,b) => a.y - b.y);
    sorted.forEach(drawCar); drawBall(); drawParticles();
    if (kickoff > 0 && running && !paused) { ctx.fillStyle = '#ffffffcc'; ctx.textAlign='center'; ctx.font='900 48px Barlow Condensed, sans-serif'; ctx.fillText(Math.ceil(kickoff),W/2,H*.39); }
  }
  function drawStadium() {
    const scale = Math.min(W / 1080, H / 710); const top = project(0,-field.y-48), bottom = project(0,field.y+42);
    // Distant stands form a luminous bowl around the pitch.
    const g = ctx.createLinearGradient(0, top.y-100*scale, 0, bottom.y); g.addColorStop(0,'#102e3d');g.addColorStop(.56,'#26717c');g.addColorStop(1,'#83b478');
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    for(let row=0;row<5;row++){
      const y=top.y-45*scale+row*18*scale; ctx.fillStyle=['#183b4a','#235968','#2c6a72','#b4c37a','#577d60'][row];
      ctx.fillRect(0,y,W,8*scale+1);
      for(let i=0;i<Math.ceil(W/18);i++){
        const hue=(i*31+row*57)%360; ctx.fillStyle=`hsla(${hue},65%,${60+((i+row)%3)*8}%,.78)`;
        ctx.fillRect(i*18+((row%2)*9),y-5*scale,5*scale,4*scale);
      }
    }
    // Floodlights and supports
    for(const x of [W*.12,W*.88]){
      ctx.strokeStyle='#c7edf0aa';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,H*.18);ctx.lineTo(x,H*.31);ctx.stroke();
      ctx.fillStyle='#f5ffe1';ctx.shadowColor='#e4ffc4';ctx.shadowBlur=18;ctx.fillRect(x-23,H*.17,46,5);ctx.shadowBlur=0;
    }
    // Stadium boards behind each end line.
    for(let side=0;side<2;side++){
      const y=side===0?project(0,-field.y-30).y:project(0,field.y+28).y;
      ctx.fillStyle=side===0?'#193d4b':'#193b46';ctx.fillRect(W*.08,y,W*.84,12*scale);
      ctx.fillStyle='#d9ff59';ctx.font=`800 ${Math.max(7,9*scale)}px Barlow Condensed, sans-serif`;ctx.textAlign='center';ctx.fillText('MUSHROOM CUP  •  TURBO TOAD  •  MUSHROOM CUP  •  TURBO TOAD  •  MUSHROOM CUP',W/2,y+9*scale);
    }
  }
  function drawPitch() {
    const x=field.x,y=field.y;
    pathWorld([[-x-20,-y-22],[x+20,-y-22],[x+20,y+22],[-x-20,y+22]]); const grass=ctx.createLinearGradient(0,project(0,-y).y,0,project(0,y).y);grass.addColorStop(0,'#2d967e');grass.addColorStop(.5,'#32aa78');grass.addColorStop(1,'#247f70');ctx.fillStyle=grass;ctx.fill();
    // Alternating turf lanes
    for(let i=0;i<10;i++){const xa=-x+i*(2*x/10), xb=xa+2*x/10;pathWorld([[xa,-y],[xb,-y],[xb,y],[xa,y]]);ctx.fillStyle=i%2?'#ffffff08':'#003d3320';ctx.fill();}
    // Surrounding cushion and perimeter markings
    ctx.strokeStyle='#d9f7de';ctx.lineWidth=Math.max(1.5,2.2*Math.min(W/1080,H/710));pathWorld([[-x,-y],[x,-y],[x,y],[-x,y]]);ctx.stroke();
    ctx.strokeStyle='#d9f7deaa';ctx.lineWidth=1.5;pathWorld([[0,-y],[0,y]],false);ctx.stroke();
    const center=project(0,0), r=75*center.scale;ctx.beginPath();ctx.ellipse(center.x,center.y,r,r*.73,0,0,TAU);ctx.stroke();
    // Penalty boxes and target arcs
    for(const sign of [-1,1]){
      const edge=sign*y;
      pathWorld([[-155,edge-sign*100],[155,edge-sign*100],[155,edge],[-155,edge]]);ctx.stroke();
      pathWorld([[-95,edge],[95,edge]],false);ctx.stroke();
      drawGoal(sign);
    }
    // Dotted center line lights
    for(let i=-5;i<=5;i++){const p=project(i*24,0,1);ctx.fillStyle='#e9ffbb99';ctx.beginPath();ctx.arc(p.x,p.y,1.7,0,TAU);ctx.fill();}
  }
  function drawGoal(sign) {
    const y=sign*(field.y+10), hw=field.goalHalf, left=project(-hw,y), right=project(hw,y), backL=project(-hw,y+sign*54), backR=project(hw,y+sign*54);
    ctx.beginPath();ctx.moveTo(left.x,left.y-8);ctx.lineTo(backL.x,backL.y-5);ctx.lineTo(backR.x,backR.y-5);ctx.lineTo(right.x,right.y-8);ctx.closePath();ctx.fillStyle=sign<0?'#45cfff35':'#ff784a35';ctx.fill();ctx.strokeStyle=sign<0?'#4ad2ff':'#ff8c55';ctx.lineWidth=4;ctx.stroke();
    ctx.lineWidth=1;ctx.strokeStyle=sign<0?'#a9ecff7a':'#ffd0aa7a';for(let i=1;i<7;i++){const t=i/7;ctx.beginPath();ctx.moveTo(left.x+(right.x-left.x)*t,left.y-6);ctx.lineTo(backL.x+(backR.x-backL.x)*t,backL.y-4);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(left.x,left.y-6);ctx.lineTo(backL.x,backL.y-4);ctx.moveTo(right.x,right.y-6);ctx.lineTo(backR.x,backR.y-4);ctx.stroke();
    ctx.fillStyle=sign<0?'#52d7ff':'#ff8051';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=13;ctx.fillRect(left.x-3,left.y-13,6,13);ctx.fillRect(right.x-3,right.y-13,6,13);ctx.shadowBlur=0;
  }
  function drawCar(car) {
    const p=project(car.x,car.y,car.z), s=p.scale, size=clamp(s, .55, 1.25), shadow=project(car.x,car.y,0);
    ctx.fillStyle='#05192266';ctx.beginPath();ctx.ellipse(shadow.x,shadow.y+8*size,25*size,12*size,0,0,TAU);ctx.fill();
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(car.heading);ctx.scale(size,size);
    if(car===player && player.boost>0 && (isDown('ShiftLeft','ShiftRight')||touches.boost)){
      const flame=ctx.createLinearGradient(0,16,0,42);flame.addColorStop(0,'#d9ff59');flame.addColorStop(.5,'#ffb845');flame.addColorStop(1,'#ff603d00');ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(-8,16);ctx.quadraticCurveTo(-9,30,-3,42);ctx.lineTo(0,31);ctx.lineTo(4,42);ctx.quadraticCurveTo(10,28,8,16);ctx.fill();
    }
    // Tire pods and low kart chassis
    ctx.fillStyle='#101a20';rounded(-20,-11,10,18,3);rounded(10,-11,10,18,3);rounded(-20,8,10,17,3);rounded(10,8,10,17,3);
    ctx.fillStyle='#859ca2';ctx.fillRect(-18,-7,6,10);ctx.fillRect(12,-7,6,10);ctx.fillRect(-18,12,6,10);ctx.fillRect(12,12,6,10);
    ctx.fillStyle='#102632';rounded(-14,-23,28,48,8);
    const body=ctx.createLinearGradient(-15,-20,15,17);body.addColorStop(0,car.color);body.addColorStop(.55,car.color);body.addColorStop(1,shade(car.color,-28));ctx.fillStyle=body;rounded(-13,-22,26,43,8);
    ctx.fillStyle=car.trim;rounded(-11,-20,22,5,2);rounded(-11,14,22,4,2);
    // Hood, cockpit and driver
    ctx.fillStyle='#0b3040';rounded(-8,-13,16,17,5);ctx.fillStyle='#a9ecf2';rounded(-6,-12,12,8,4);ctx.fillStyle='#f2efcf';ctx.beginPath();ctx.arc(-3,-9,1.4,0,TAU);ctx.arc(3,-9,1.4,0,TAU);ctx.fill();
    ctx.fillStyle='#071a24';ctx.fillRect(-12,-23,24,3);ctx.fillStyle='#f5fbef';ctx.fillRect(-10,-21,5,2);ctx.fillRect(5,-21,5,2);
    // Signature shell-like roof cap
    ctx.fillStyle=car.trim;ctx.beginPath();ctx.moveTo(-8,5);ctx.quadraticCurveTo(-12,-2,-7,-6);ctx.quadraticCurveTo(0,-13,7,-6);ctx.quadraticCurveTo(12,-2,8,5);ctx.quadraticCurveTo(0,10,-8,5);ctx.fill();
    ctx.strokeStyle='#ffffffa8';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(-2,-3,4,Math.PI,Math.PI*1.7);ctx.stroke();
    // Small rear wing and team badge
    ctx.fillStyle='#122b35';rounded(-17,20,34,5,2);ctx.fillStyle=car.trim;ctx.fillRect(-15,20,30,2);
    ctx.restore();
    const badge=project(car.x,car.y-29,car.z+52);ctx.fillStyle='#041925aa';roundedAt(badge.x-28,badge.y-8,56,15,7);ctx.fillStyle=car.color;ctx.font='700 8px DM Mono, monospace';ctx.textAlign='center';ctx.fillText(car.name,badge.x,badge.y+3);
  }
  function rounded(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function roundedAt(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function shade(hex,amount){const num=parseInt(hex.slice(1),16);return `#${[16,8,0].map(s=>clamp(((num>>s)&255)+amount,0,255).toString(16).padStart(2,'0')).join('')}`;}
  function drawBall() {
    const p=project(ball.x,ball.y,ball.z), ground=project(ball.x,ball.y,0), r=ball.r*p.scale;
    ctx.fillStyle='#041b2366';ctx.beginPath();ctx.ellipse(ground.x,ground.y+3,r*1.15,r*.53,0,0,TAU);ctx.fill();
    const grad=ctx.createRadialGradient(p.x-r*.33,p.y-r*.42,r*.05,p.x,p.y,r);grad.addColorStop(0,'#ffffff');grad.addColorStop(.42,'#e8f3ee');grad.addColorStop(1,'#829a9c');ctx.fillStyle=grad;ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill();
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ball.spin*.08);ctx.strokeStyle='#83999a';ctx.lineWidth=Math.max(1,1.1*p.scale);ctx.beginPath();ctx.arc(0,0,r*.72,-.9,1.25);ctx.arc(0,0,r*.72,2.25,4.4);ctx.stroke();ctx.fillStyle='#263e47';for(let i=0;i<5;i++){const a=i*TAU/5+ball.spin*.06;ctx.beginPath();ctx.arc(Math.cos(a)*r*.7,Math.sin(a)*r*.7,r*.11,0,TAU);ctx.fill();}ctx.restore();
  }
  function drawParticles(){for(const p of particles){const q=project(p.x,p.y,p.z);ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(q.x,q.y,p.size*q.scale*.8,0,TAU);ctx.fill();}ctx.globalAlpha=1;}
  function frame(now) {
    const dt=Math.min(.035,(now-last)/1000);last=now;step(dt);draw();requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
