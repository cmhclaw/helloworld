const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const fireBtn = document.getElementById('fireBtn');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');

const W = canvas.width;
const H = canvas.height;

let keys = {};
let virtualFire = false;
let touchDragging = false;
let bullets = [];
let enemies = [];
let particles = [];
let stars = [];
let score = 0;
let lives = 3;
let gameOver = false;
let paused = false;
let frame = 0;
let enemySpawnRate = 50;
let best = Number(localStorage.getItem('plane-war-best') || 0);
bestEl.textContent = best;

const player = {
  w: 38,
  h: 48,
  x: W / 2 - 19,
  y: H - 80,
  speed: 5,
  cooldown: 0,
};

for (let i = 0; i < 100; i++) {
  stars.push({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.8,
    s: 0.4 + Math.random() * 1.1,
    a: 0.25 + Math.random() * 0.55,
  });
}

function resetGame() {
  bullets = [];
  enemies = [];
  particles = [];
  score = 0;
  lives = 3;
  gameOver = false;
  paused = false;
  virtualFire = false;
  frame = 0;
  enemySpawnRate = 50;
  player.x = W / 2 - player.w / 2;
  player.cooldown = 0;
  scoreEl.textContent = '0';
  livesEl.textContent = '3';
  hideOverlay();
}

function showOverlay(title, text) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function createExplosion(x, y, color = '#ffb703', count = 20) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      life: 20 + Math.random() * 18,
      color,
      size: 1 + Math.random() * 3,
    });
  }
}

function spawnEnemy() {
  const size = 26 + Math.random() * 18;
  const speed = 1.5 + Math.random() * 2.4 + Math.min(score / 400, 2.5);
  enemies.push({
    x: Math.random() * (W - size),
    y: -size,
    w: size,
    h: size,
    speed,
    hp: 1 + Math.floor(score / 300),
    hue: 0 + Math.random() * 40,
  });
}

function shoot() {
  bullets.push({
    x: player.x + player.w / 2 - 2,
    y: player.y - 8,
    w: 4,
    h: 12,
    speed: 8,
  });
}

function hit(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function drawPlayer() {
  const x = player.x;
  const y = player.y;

  // body
  ctx.fillStyle = '#8ecae6';
  ctx.beginPath();
  ctx.moveTo(x + player.w / 2, y);
  ctx.lineTo(x + player.w, y + player.h);
  ctx.lineTo(x, y + player.h);
  ctx.closePath();
  ctx.fill();

  // cockpit
  ctx.fillStyle = '#caf0f8';
  ctx.fillRect(x + player.w / 2 - 4, y + 14, 8, 14);

  // wings
  ctx.fillStyle = '#219ebc';
  ctx.fillRect(x - 8, y + 26, 12, 8);
  ctx.fillRect(x + player.w - 4, y + 26, 12, 8);

  // engine flame
  ctx.fillStyle = `rgba(255, ${120 + Math.random() * 80}, 40, .9)`;
  ctx.beginPath();
  ctx.moveTo(x + player.w / 2 - 4, y + player.h);
  ctx.lineTo(x + player.w / 2 + 4, y + player.h);
  ctx.lineTo(x + player.w / 2, y + player.h + 10 + Math.random() * 4);
  ctx.fill();
}

function drawEnemy(e) {
  ctx.fillStyle = `hsl(${e.hue}, 90%, 56%)`;
  ctx.fillRect(e.x, e.y, e.w, e.h);
  ctx.fillStyle = '#111';
  ctx.fillRect(e.x + 5, e.y + 6, e.w - 10, 5);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(e.x + e.w / 2 - 4, e.y + e.h - 10, 8, 6);
}

function drawBullet(b) {
  ctx.fillStyle = '#90e0ef';
  ctx.fillRect(b.x, b.y, b.w, b.h);
}

function drawStars() {
  for (const s of stars) {
    s.y += s.s;
    if (s.y > H) {
      s.y = -3;
      s.x = Math.random() * W;
    }
    ctx.fillStyle = `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function update() {
  if (gameOver || paused) return;
  frame++;

  if (keys['ArrowLeft'] || keys['a']) player.x -= player.speed;
  if (keys['ArrowRight'] || keys['d']) player.x += player.speed;
  player.x = Math.max(0, Math.min(W - player.w, player.x));

  if ((keys[' '] || keys['Space'] || virtualFire) && player.cooldown <= 0) {
    shoot();
    player.cooldown = 10;
  }
  if (player.cooldown > 0) player.cooldown--;

  if (frame % enemySpawnRate === 0) {
    spawnEnemy();
    enemySpawnRate = Math.max(22, 50 - Math.floor(score / 80));
  }

  for (const b of bullets) b.y -= b.speed;
  bullets = bullets.filter(b => b.y + b.h > 0);

  for (const e of enemies) e.y += e.speed;

  // bullet-enemy collisions
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (hit(e, b)) {
        bullets.splice(j, 1);
        e.hp -= 1;
        createExplosion(b.x, b.y, '#90e0ef', 6);
        if (e.hp <= 0) {
          score += 10;
          scoreEl.textContent = String(score);
          createExplosion(e.x + e.w / 2, e.y + e.h / 2, '#ffb703', 16);
          enemies.splice(i, 1);
        }
        break;
      }
    }
  }

  // enemy-player / enemy-bottom
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (hit(e, player)) {
      enemies.splice(i, 1);
      lives -= 1;
      livesEl.textContent = String(lives);
      createExplosion(player.x + player.w / 2, player.y + player.h / 2, '#ef476f', 22);
      if (lives <= 0) endGame();
      continue;
    }

    if (e.y > H) {
      enemies.splice(i, 1);
      lives -= 1;
      livesEl.textContent = String(lives);
      if (lives <= 0) endGame();
    }
  }

  // particles
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 1;
    p.vx *= 0.99;
    p.vy *= 0.99;
  }
  particles = particles.filter(p => p.life > 0);
}

function endGame() {
  gameOver = true;
  if (score > best) {
    best = score;
    localStorage.setItem('plane-war-best', String(best));
    bestEl.textContent = String(best);
  }
  showOverlay('游戏结束', `得分 ${score} ｜ 按 R 重新开始`);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawStars();

  for (const b of bullets) drawBullet(b);
  for (const e of enemies) drawEnemy(e);

  for (const p of particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / 28);
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.globalAlpha = 1;
  }

  if (!gameOver) drawPlayer();

  if (paused && !gameOver) {
    ctx.fillStyle = 'rgba(5, 9, 20, .55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('暂停', W / 2, H / 2);
  }
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (paused) showOverlay('已暂停', '按 P 或“暂停”继续');
  else hideOverlay();
}

function movePlayerToClientX(clientX) {
  const rect = canvas.getBoundingClientRect();
  const ratio = W / rect.width;
  const x = (clientX - rect.left) * ratio;
  player.x = Math.max(0, Math.min(W - player.w, x - player.w / 2));
}

function setupTouchControls() {
  if (fireBtn) {
    const startFire = e => {
      e.preventDefault();
      virtualFire = true;
    };
    const stopFire = e => {
      e.preventDefault();
      virtualFire = false;
    };

    fireBtn.addEventListener('pointerdown', startFire);
    fireBtn.addEventListener('pointerup', stopFire);
    fireBtn.addEventListener('pointercancel', stopFire);
    fireBtn.addEventListener('pointerleave', stopFire);
  }

  if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
  if (restartBtn) restartBtn.addEventListener('click', resetGame);

  canvas.addEventListener('pointerdown', e => {
    touchDragging = true;
    movePlayerToClientX(e.clientX);
  });

  canvas.addEventListener('pointermove', e => {
    if (!touchDragging) return;
    movePlayerToClientX(e.clientX);
  });

  const stopDrag = () => {
    touchDragging = false;
  };

  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);
  canvas.addEventListener('pointerleave', stopDrag);
}

document.addEventListener('keydown', e => {
  keys[e.key] = true;

  if (e.key === 'p' || e.key === 'P') {
    togglePause();
  }

  if (e.key === 'r' || e.key === 'R') resetGame();
});

document.addEventListener('keyup', e => {
  keys[e.key] = false;
});

setupTouchControls();
resetGame();
gameLoop();
