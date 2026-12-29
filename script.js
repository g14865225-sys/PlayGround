const $ = (s) => document.querySelector(s);

const videos = [
  { creator:'@noura_trends', caption:'تحدي الدقائق الثلاث! هل قدرت؟', name:'الصوت الأصلي — noura_trends', emoji:'🎧', trend:true, likes:'128K', avatar:'ن' },
  { creator:'@chef_sami', caption:'وصفة تشيخك قبل ما تاكلها 😍', name:'بودرة سكر — ميميكس', emoji:'🍳', trend:true, likes:'94K', avatar:'س' },
  { creator:'@meme_arab', caption:'كلنا دخلنا كذا مرة… لا تكذب', name:'الصوت الأصلي — meme_arab', emoji:'😂', trend:false, likes:'76K', avatar:'م' },
  { creator:'@dance_z', caption:'الرقصة الجديدة لازم تتعلمها!', name:'midnight move — z7', emoji:'🪩', trend:true, likes:'210K', avatar:'ز' },
  { creator:'@daily_tips', caption:'3 نصايح تحسن يومك من أول الصبح', name:'soft morning — edit', emoji:'🌿', trend:false, likes:'52K', avatar:'د' },
  { creator:'@laro_travel', caption:'أجمل غروب شفناه في رحلتنا', name:'sunset moments — laro', emoji:'🌅', trend:true, likes:'186K', avatar:'ل' }
];

let score = 0, streak = 0, bestStreak = 0, likes = 0, shares = 0;
let current = 0, timeLeft = 60, playing = false, timerId = null;
let touchStart = null;

const scoreEl = $('#score');
const timerEl = $('#timer');
const card = $('#videoCard');
const visual = $('#visual');
const startOverlay = $('#startOverlay');
const resultOverlay = $('#resultOverlay');

function renderVideo(animate=false) {
  const v = videos[current % videos.length];
  visual.className = 'visual theme-' + (current % 4);
  $('#creator').textContent = v.creator;
  $('#caption').textContent = v.caption;
  $('#musicName').textContent = v.name;
  $('#discEmoji').textContent = v.emoji;
  $('#likesCount').textContent = v.likes;
  $('#avatarText').textContent = v.avatar;
  $('#trendBadge').classList.toggle('show', v.trend);
  $('#likeBtn').querySelector('.heart').classList.remove('liked');
  card.classList.remove('next');
  if (animate) {
    card.animate([{transform:'translateY(18px)',opacity:.25},{transform:'translateY(0)',opacity:1}],{duration:260,easing:'ease-out'});
  }
}

function setScore(delta) {
  score = Math.max(0, score + delta);
  scoreEl.textContent = score.toLocaleString('ar-EG');
  scoreEl.animate([{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:260});
}

function updateCombo() {
  const mult = Math.min(5, 1 + Math.floor(streak / 3));
  const combo = $('#combo');
  combo.innerHTML = `سلسلة <strong>×${mult}</strong>`;
  combo.classList.toggle('show', streak >= 2);
}

function addFloatingHeart(action) {
  const layer = $('#heartsLayer');
  for (let i=0;i<3;i++) {
    const h = document.createElement('span');
    h.className='floating-heart';
    h.textContent = action === 'share' ? '↗' : '♥';
    h.style.right=(18+Math.random()*50)+'px';
    h.style.bottom=(110+Math.random()*80)+'px';
    h.style.color = action === 'share' ? '#25f4ee' : '#fe2c55';
    h.style.animationDelay=(i*.08)+'s';
    layer.appendChild(h);
    setTimeout(()=>h.remove(),1100);
  }
}

function nextVideo(direction='up') {
  card.classList.add('next');
  setTimeout(() => {
    current++;
    renderVideo(true);
  },230);
}

function performAction(action) {
  if (!playing) return;
  const v = videos[current % videos.length];
  let delta = 0;

  if (action === 'like') {
    likes++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const mult = Math.min(5, 1 + Math.floor(streak / 3));
    delta = v.trend ? 350 * mult : 120;
    $('#likeBtn').querySelector('.heart').classList.add('liked');
    addFloatingHeart('like');
  } else if (action === 'share') {
    shares++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const mult = Math.min(5, 1 + Math.floor(streak / 3));
    delta = v.trend ? 500 * mult : 180;
    addFloatingHeart('share');
  } else {
    streak = 0;
  }

  setScore(delta);
  updateCombo();
  nextVideo(action);
}

function startGame() {
  score=0; streak=0; bestStreak=0; likes=0; shares=0; current=0; timeLeft=60; playing=true;
  scoreEl.textContent='0'; timerEl.textContent='01:00';
  $('#combo').classList.remove('show');
  startOverlay.classList.add('hidden');
  resultOverlay.classList.remove('show');
  renderVideo(true);
  clearInterval(timerId);
  timerId=setInterval(() => {
    timeLeft--;
    timerEl.textContent='00:' + String(timeLeft).padStart(2,'0');
    if (timeLeft <= 10) timerEl.style.background='linear-gradient(135deg,#ff1f43,#ff6b6b)';
    if (timeLeft <= 0) endGame();
  },1000);
}

function endGame() {
  playing=false;
  clearInterval(timerId);
  timerEl.textContent='00:00';
  const best = Math.max(score, Number(localStorage.getItem('tiktokRushBest')||0));
  localStorage.setItem('tiktokRushBest',String(best));
  $('#bestScore').textContent=best.toLocaleString('ar-EG');
  $('#finalScore').textContent=score.toLocaleString('ar-EG');
  $('#finalLikes').textContent=likes;
  $('#finalShares').textContent=shares;
  $('#finalStreak').textContent='×'+bestStreak;
  resultOverlay.classList.add('show');
}

$('#playButton').addEventListener('click',startGame);
$('#restartButton').addEventListener('click',startGame);
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>performAction(btn.dataset.action)));
$('#likeBtn').addEventListener('click',()=>performAction('like'));

window.addEventListener('keydown',(e)=>{
  if (e.key==='ArrowLeft' || e.key==='l') performAction('like');
  if (e.key==='ArrowRight' || e.key==='s') performAction('share');
  if (e.key==='ArrowUp' || e.key==='x') performAction('skip');
});

card.addEventListener('touchstart',(e)=>{touchStart={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY};},{passive:true});
card.addEventListener('touchend',(e)=>{
  if(!touchStart||!playing)return;
  const dx=e.changedTouches[0].clientX-touchStart.x;
  const dy=e.changedTouches[0].clientY-touchStart.y;
  if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)) performAction(dx>0?'share':'like');
  else if(dy< -35) performAction('skip');
  else if(dy>35) performAction('like');
  touchStart=null;
},{passive:true});

const stored=Number(localStorage.getItem('tiktokRushBest')||0);
$('#bestScore').textContent=stored.toLocaleString('ar-EG');
renderVideo();
