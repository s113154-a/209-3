const canvas = document.querySelector('#game-canvas');
const c = canvas.getContext('2d');
canvas.width = 1024;
canvas.height = 576;

let gravity = 0.7;
let gameActive = false;
let mode = 'PvP';
let difficulty = 'Normal';
let currentLevel = 0;
let timer = 60;
let timerId = null;

const levelConfigs = [
  { name: 'TRAINING', gravity: 0.5, bgClass: 'stage-1' },
  { name: 'NEON CITY', gravity: 0.7, bgClass: 'stage-2' },
  { name: 'THE VOID', gravity: 1.0, bgClass: 'stage-3' }
];

const difficultyMultipliers = {
  'Easy': { speed: 0.6, reaction: 0.015, damage: 0.5 },
  'Normal': { speed: 0.8, reaction: 0.035, damage: 1.0 },
  'Hard': { speed: 1.2, reaction: 0.09, damage: 1.6 }
};

class Sprite {
  constructor({ position, velocity, color, offset, isPlayerOne }) {
    this.initialPos = { ...position };
    this.position = { ...position };
    this.velocity = { ...velocity };
    this.width = 50;
    this.height = 150;
    this.color = color;
    this.isAttacking = false;
    this.health = 100;
    this.offset = offset;
    this.isPlayerOne = isPlayerOne;
    this.attackBox = { position: { x: this.position.x, y: this.position.y }, offset: offset, width: 100, height: 50 };
  }

  reset() {
    this.position = { ...this.initialPos };
    this.velocity = { x: 0, y: 0 };
    this.health = 100;
    this.isAttacking = false;
  }

  draw() {
    c.fillStyle = this.color;
    c.fillRect(this.position.x, this.position.y, this.width, this.height);
    if (this.isAttacking) {
      c.fillStyle = 'rgba(255, 255, 255, 0.4)';
      c.fillRect(this.attackBox.position.x, this.attackBox.position.y, this.attackBox.width, this.attackBox.height);
    }
  }

  update() {
    this.draw();
    this.attackBox.position.x = this.position.x + this.attackBox.offset.x;
    this.attackBox.position.y = this.position.y + 20;

    this.position.x += this.velocity.x;
    this.position.y += this.velocity.y;

    if (this.position.y + this.height + this.velocity.y >= canvas.height) {
      this.velocity.y = 0;
      this.position.y = canvas.height - this.height;
    } else {
      this.velocity.y += gravity;
    }

    if (this.position.x < 0) this.position.x = 0;
    if (this.position.x + this.width > canvas.width) this.position.x = canvas.width - this.width;
  }

  attack() {
    if (this.isAttacking) return;
    this.isAttacking = true;
    setTimeout(() => { this.isAttacking = false; }, 150);
  }
}

const p1 = new Sprite({ position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, color: '#ff0055', offset: { x: 0, y: 0 }, isPlayerOne: true });
const p2 = new Sprite({ position: { x: 800, y: 0 }, velocity: { x: 0, y: 0 }, color: '#00ccff', offset: { x: -50, y: 0 }, isPlayerOne: false });

const keys = { a: { pressed: false }, d: { pressed: false }, ArrowLeft: { pressed: false }, ArrowRight: { pressed: false } };

window.addEventListener('keydown', (event) => {
  if (!gameActive) return;
  
  // 防止方向鍵或跳躍鍵造成網頁捲動
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', ' '].includes(event.key.toLowerCase())) {
    event.preventDefault();
  }

  switch (event.key.toLowerCase()) {
    case 'd': keys.d.pressed = true; break;
    case 'a': keys.a.pressed = true; break;
    case 'w': if (p1.velocity.y === 0) p1.velocity.y = -20; break;
    case 'j': p1.attack(); break;
    
    // P2 控制 (僅在 PvP 模式有效)
    case 'arrowright': if (mode === 'PvP') keys.ArrowRight.pressed = true; break;
    case 'arrowleft': if (mode === 'PvP') keys.ArrowLeft.pressed = true; break;
    case 'arrowup': if (mode === 'PvP' && p2.velocity.y === 0) p2.velocity.y = -20; break;
    case '1': if (mode === 'PvP') p2.attack(); break;
  }
});

window.addEventListener('keyup', (event) => {
  switch (event.key.toLowerCase()) {
    case 'd': keys.d.pressed = false; break;
    case 'a': keys.a.pressed = false; break;
    case 'arrowright': keys.ArrowRight.pressed = false; break;
    case 'arrowleft': keys.ArrowLeft.pressed = false; break;
  }
});

function updateAI() {
  if (mode !== 'AI' || !gameActive) return;
  const diff = difficultyMultipliers[difficulty];
  const dist = p1.position.x - p2.position.x;

  // AI 追蹤邏輯
  if (Math.abs(dist) > 70) {
    p2.velocity.x = (dist > 0 ? 5 : -5) * diff.speed;
  } else {
    p2.velocity.x = 0;
  }

  // AI 攻擊邏輯
  if (Math.abs(dist) < 110 && Math.random() < diff.reaction) {
    p2.attack();
  }

  // AI 跳躍邏輯 (隨機)
  if (p1.position.y < p2.position.y - 40 && p2.velocity.y === 0 && Math.random() < 0.04) {
    p2.velocity.y = -18;
  }
}

function rectangularCollision({ rect1, rect2 }) {
  return (
    rect1.attackBox.position.x + rect1.attackBox.width >= rect2.position.x &&
    rect1.attackBox.position.x <= rect2.position.x + rect2.width &&
    rect1.attackBox.position.y + rect1.attackBox.height >= rect2.position.y &&
    rect1.attackBox.position.y <= rect2.position.y + rect2.height
  );
}

function setMode(m) {
  mode = m;
  document.getElementById('difficulty-section').style.display = m === 'AI' ? 'block' : 'none';
  document.getElementById('level-section').style.display = 'block';
  // 讓點擊後的按鈕失去焦點
  document.activeElement.blur();
}

function setDifficulty(d) {
  difficulty = d;
  document.activeElement.blur();
}

function startGame(levelIdx) {
  // 強制讓所有按鈕失去焦點，確保鍵盤事件能被 window 接收
  if (document.activeElement) {
    document.activeElement.blur();
  }

  currentLevel = levelIdx;
  const config = levelConfigs[levelIdx];
  gravity = config.gravity;
  
  // 重設遊戲狀態
  timer = 60;
  p1.reset();
  p2.reset();
  keys.a.pressed = keys.d.pressed = keys.ArrowLeft.pressed = keys.ArrowRight.pressed = false;
  
  // UI 顯示切換
  document.getElementById('menu').style.display = 'none';
  document.getElementById('game-ui').style.display = 'flex';
  document.getElementById('game-over-screen').style.display = 'none';
  document.getElementById('timer').innerHTML = timer;
  document.querySelector('#p1-hp').style.width = '100%';
  document.querySelector('#p2-hp').style.width = '100%';
  
  canvas.style.display = 'block';
  canvas.className = config.bgClass;
  
  gameActive = true;
  if (timerId) clearInterval(timerId);
  timerId = setInterval(decreaseTimer, 1000);
}

function decreaseTimer() {
  if (timer > 0 && gameActive) {
    timer--;
    document.querySelector('#timer').innerHTML = timer;
  } else if (timer === 0) {
    determineWinner();
  }
}

function determineWinner() {
  gameActive = false;
  if (timerId) clearInterval(timerId);
  const screen = document.querySelector('#game-over-screen');
  const text = document.querySelector('#winner-text');
  screen.style.display = 'block';

  if (p1.health === p2.health) text.innerHTML = 'DRAW';
  else if (p1.health > p2.health) text.innerHTML = 'PLAYER 1 WINS';
  else text.innerHTML = mode === 'AI' ? 'CPU WINS' : 'PLAYER 2 WINS';
}

function animate() {
  window.requestAnimationFrame(animate);
  if (!gameActive) return;
  
  c.clearRect(0, 0, canvas.width, canvas.height);

  p1.update();
  p2.update();

  p1.velocity.x = 0;
  if (keys.a.pressed) p1.velocity.x = -5;
  else if (keys.d.pressed) p1.velocity.x = 5;

  if (mode === 'PvP') {
    p2.velocity.x = 0;
    if (keys.ArrowLeft.pressed) p2.velocity.x = -5;
    else if (keys.ArrowRight.pressed) p2.velocity.x = 5;
  } else {
    updateAI();
  }

  // Hit detection
  if (rectangularCollision({ rect1: p1, rect2: p2 }) && p1.isAttacking) {
    p1.isAttacking = false;
    p2.health = Math.max(0, p2.health - 5);
    document.querySelector('#p2-hp').style.width = p2.health + '%';
  }
  if (rectangularCollision({ rect1: p2, rect2: p1 }) && p2.isAttacking) {
    p2.isAttacking = false;
    const damage = 5 * (mode === 'AI' ? difficultyMultipliers[difficulty].damage : 1);
    p1.health = Math.max(0, p1.health - damage);
    document.querySelector('#p1-hp').style.width = p1.health + '%';
  }

  if (p1.health <= 0 || p2.health <= 0) determineWinner();
}

// Start the one and only animation loop
animate();
