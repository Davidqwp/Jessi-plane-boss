const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const mainMenu = document.getElementById("main-menu");
const levelSelect = document.getElementById("level-select");
const levelGrid = document.getElementById("level-grid");
const levelComplete = document.getElementById("level-complete");
const completeLevelName = document.getElementById("complete-level-name");
const completeScore = document.getElementById("complete-score");
const nextLevelBtn = document.getElementById("next-level-btn");
const completeLevelsBtn = document.getElementById("complete-levels-btn");
const completeMenuBtn = document.getElementById("complete-menu-btn");
const gameOverScreen = document.getElementById("game-over");
const finalScoreEl = document.getElementById("final-score");
const finalLevelEl = document.getElementById("final-level");
const newGameBtn = document.getElementById("new-game-btn");
const levelsBtn = document.getElementById("levels-btn");
const backMenuBtn = document.getElementById("back-menu-btn");
const menuBtn = document.getElementById("menu-btn");
const restartBtn = document.getElementById("restart-btn");
const resultTitle = document.getElementById("result-title");

const W = 800, H = 600;
let gameRunning = false;
let score = 0;
let health = 3;
let frame = 0;
let level = 0;

const LEVEL_NAMES = [
  "Crimson Twilight", "Moonlit City", "Haunted Peaks", "The Abyss", "Phantom Storm",
  "Frozen Wastes", "Magma Depths", "Storm Front", "Shadow Realm", "Void Walker",
  "Thunder Ridge", "Crystal Cave", "Inferno Sky", "Ghost Fleet", "Nightmare End"
];
function getLevelConfig(idx) {
  const t = 15 + idx * 12 + Math.floor(idx / 3) * 10;
  const hue = (idx * 37 + 340) % 360;
  return {
    name: LEVEL_NAMES[idx < LEVEL_NAMES.length ? idx : (idx % LEVEL_NAMES.length) + " ⭐"],
    target: t,
    skyTop: `hsl(${hue}, 70%, 4%)`,
    skyMid: `hsl(${hue}, 50%, 10%)`,
    skyBot: `hsl(${hue}, 40%, 16%)`,
    enemyHP: 1,
    spawnRate: Math.max(35, 130 - idx * 5),
    speedMul: Math.min(3, 1 + idx * 0.08)
  };
}
function isBossLevel(lvl) {
  return (lvl + 1) % 10 === 0;
}

// progress
// migrate old localStorage keys from previous versions
if (!localStorage.getItem("cp_v2")) {
  for (let i = 0; i < 10; i++) localStorage.removeItem("cp_comp_" + i);
  localStorage.setItem("cp_v2", "1");
  if (!localStorage.getItem("cp_max")) localStorage.setItem("cp_max", "0");
}
function loadProgress() {
  let max = parseInt(localStorage.getItem("cp_max"));
  if (isNaN(max) || max < 0) { max = 0; localStorage.setItem("cp_max", "0"); }
  return { level: max };
}
function markCompleted(lvl) {
  const prev = parseInt(localStorage.getItem("cp_max")) || 0;
  if (lvl >= prev) localStorage.setItem("cp_max", (lvl + 1).toString());
  localStorage.setItem("cp_comp_" + lvl, "1");
}

// sound effects
let audioCtx = null;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}
function playTone(freq, duration, type, volume) {
  try {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume || 0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) { /* silent fail */ }
}
function playShoot() { playTone(880, 0.08, "square", 0.07); playTone(660, 0.06, "square", 0.05); }
function playHit() { playTone(300, 0.1, "sawtooth", 0.06); }
function playExplode() { playTone(150, 0.25, "sawtooth", 0.1); setTimeout(() => playTone(80, 0.2, "sawtooth", 0.08), 50); }
function playPlayerHit() { playTone(200, 0.15, "square", 0.08); setTimeout(() => playTone(120, 0.2, "square", 0.06), 80); }
function playLevelUp() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.2, "square", 0.08), i * 100)); }
function playVictory() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => setTimeout(() => playTone(f, 0.25, "square", 0.08), i * 120)); }
function playGameOver() { [400, 350, 300, 200].forEach((f, i) => setTimeout(() => playTone(f, 0.25, "sawtooth", 0.08), i * 150)); }
function playYahoo() {
  try {
    initAudio();
    const t = audioCtx.currentTime;
    [1, 1.5, 2.2].forEach((mul, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(400 * mul, t + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(900 * mul, t + i * 0.06 + 0.2);
      gain.gain.setValueAtTime(0, t + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.06, t + i * 0.06 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.3);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t + i * 0.06); osc.stop(t + i * 0.06 + 0.35);
    });
  } catch (e) {}
}

// background music
let bgMusicNodes = [];
let musicPlaying = false;
let musicTimeout = null;

const MELODY = [
  { f: 440, d: 0.4 }, { f: 523, d: 0.4 }, { f: 659, d: 0.6 }, { f: 523, d: 0.3 },
  { f: 440, d: 0.4 }, { f: 392, d: 0.4 }, { f: 349, d: 0.6 }, { f: 392, d: 0.3 },
  { f: 523, d: 0.4 }, { f: 659, d: 0.4 }, { f: 784, d: 0.6 }, { f: 659, d: 0.3 },
  { f: 523, d: 0.4 }, { f: 440, d: 0.4 }, { f: 392, d: 0.8 }, { f: 0, d: 0.3 },
  { f: 349, d: 0.4 }, { f: 440, d: 0.4 }, { f: 523, d: 0.6 }, { f: 440, d: 0.3 },
  { f: 349, d: 0.4 }, { f: 330, d: 0.4 }, { f: 392, d: 0.6 }, { f: 330, d: 0.3 },
  { f: 440, d: 0.5 }, { f: 0, d: 0.1 }, { f: 523, d: 0.5 }, { f: 0, d: 0.1 },
  { f: 659, d: 0.4 }, { f: 784, d: 0.4 }, { f: 523, d: 0.6 }, { f: 0, d: 0.4 }
];
const BASS = [110, 110, 130.8, 130.8, 98, 98, 110, 110];

function scheduleMusic() {
  if (!musicPlaying || !audioCtx) return;
  const now = audioCtx.currentTime;
  let t = 0;
  for (const note of MELODY) {
    if (note.f > 0 && musicPlaying) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(note.f, now + t);
      gain.gain.setValueAtTime(0, now + t);
      gain.gain.linearRampToValueAtTime(0.03, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + note.d);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now + t); osc.stop(now + t + note.d + 0.05);
      bgMusicNodes.push(osc);
    }
    t += note.d;
  }
  let bpm = 0;
  for (let i = 0; i < 8 && musicPlaying; i++) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(BASS[i % BASS.length], now + bpm);
    gain.gain.setValueAtTime(0, now + bpm);
    gain.gain.linearRampToValueAtTime(0.04, now + bpm + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + bpm + 1.8);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now + bpm); osc.stop(now + bpm + 1.9);
    bgMusicNodes.push(osc);
    bpm += 2;
  }
  const totalDuration = MELODY.reduce((s, n) => s + n.d, 0);
  musicTimeout = setTimeout(scheduleMusic, totalDuration * 1000);
}

function startMusic() {
  try {
    initAudio();
    if (musicPlaying) return;
    musicPlaying = true;
    scheduleMusic();
  } catch (e) {}
}

function stopMusic() {
  musicPlaying = false;
  if (musicTimeout) { clearTimeout(musicTimeout); musicTimeout = null; }
  for (const n of bgMusicNodes) { try { n.stop(); } catch(e) {} }
  bgMusicNodes = [];
}

// canvas resize
let scale = 1;
function resizeCanvas() {
  const ratio = W / H;
  const maxW = window.innerWidth;
  const maxH = window.innerHeight;
  let w, h;
  if (maxW / maxH > ratio) { h = maxH; w = h * ratio; }
  else { w = maxW; h = w / ratio; }
  canvas.width = Math.round(w * devicePixelRatio);
  canvas.height = Math.round(h * devicePixelRatio);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  scale = canvas.width / W;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

const PLAYER_X = 120;
let player = { x: PLAYER_X, y: 300 };
let bullets = [];
let enemies = [];
let boss = null;
let bossBullets = [];
let particles = [];
let scrollSpeed = 2;
let groundY = 520;

let mountains = [];
let trees = [];
let clouds2 = [];
let bgBuildings = [];

for (let i = 0; i < 8; i++)
  mountains.push({ x: i * 120, h: 40 + Math.random() * 80, w: 100 + Math.random() * 60 });
for (let i = 0; i < 20; i++)
  trees.push({ x: Math.random() * 1600, h: 20 + Math.random() * 30 });
let stars = [];
for (let i = 0; i < 100; i++)
  stars.push({ x: Math.random() * W, y: Math.random() * groundY, s: 0.5 + Math.random() * 1.5, b: 0.5 + Math.random() * 0.5 });
for (let i = 0; i < 5; i++)
  clouds2.push({ x: Math.random() * W, y: 30 + Math.random() * 150, w: 80 + Math.random() * 120 });
for (let i = 0; i < 6; i++)
  bgBuildings.push({ x: i * 200 + Math.random() * 100, w: 40 + Math.random() * 60, h: 40 + Math.random() * 80 });

let levelPage = 0;
const PER_PAGE = 15;
function renderLevelGrid() {
  const prog = loadProgress();
  levelGrid.innerHTML = "";
  const start = levelPage * PER_PAGE;
  const end = start + PER_PAGE;
  for (let i = start; i < end; i++) {
    const slot = document.createElement("div");
    slot.className = "level-slot";
    const lv = getLevelConfig(i);
    const isUnlocked = i <= prog.level;
    const isCompleted = parseInt(localStorage.getItem("cp_comp_" + i)) === 1;
    if (!isUnlocked) slot.classList.add("locked");
    else if (isCompleted) slot.classList.add("completed");
    else slot.classList.add("unlocked");
    slot.innerHTML = `<div class="lvl-num">${i + 1}</div>
      <div class="lvl-name">${lv.name}</div>
      <div class="lvl-status">${isCompleted ? "✅" : isUnlocked ? "🔓" : "🔒"}</div>`;
    if (isUnlocked) slot.addEventListener("click", () => startGame(i));
    levelGrid.appendChild(slot);
  }
  document.getElementById("page-info").textContent = `${start + 1}–${end}`;
  document.getElementById("prev-page").style.visibility = levelPage > 0 ? "visible" : "hidden";
}

// menu navigation
function showMainMenu() {
  stopMusic(); boss = null; bossBullets = [];
  mainMenu.style.display = "flex";
  levelSelect.style.display = "none";
  levelComplete.style.display = "none";
  gameOverScreen.style.display = "none";
  gameRunning = false;
}
function showLevelSelect() {
  stopMusic();
  renderLevelGrid();
  mainMenu.style.display = "none";
  levelSelect.style.display = "flex";
  levelComplete.style.display = "none";
  gameOverScreen.style.display = "none";
  gameRunning = false;
}

newGameBtn.addEventListener("click", () => startGame(0));
levelsBtn.addEventListener("click", showLevelSelect);
backMenuBtn.addEventListener("click", showMainMenu);
menuBtn.addEventListener("click", showMainMenu);
nextLevelBtn.addEventListener("click", () => startGame(level + 1));
completeLevelsBtn.addEventListener("click", showLevelSelect);
completeMenuBtn.addEventListener("click", showMainMenu);
document.getElementById("prev-page").addEventListener("click", () => { if (levelPage > 0) { levelPage--; renderLevelGrid(); } });
document.getElementById("next-page").addEventListener("click", () => { levelPage++; renderLevelGrid(); });

// game logic
function spawnEnemy() {
  const lv = getLevelConfig(level);
  enemies.push({
    x: W + 40, y: 60 + Math.random() * (groundY - 120),
    hp: lv.enemyHP, speed: (1 + Math.random() * 1.2) * lv.speedMul,
    wobble: Math.random() * 100, size: 16, flap: 0
  });
}

function shoot() {
  bullets.push({ x: player.x + 50, y: player.y, vx: 8 });
  playShoot();
}

function addParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    particles.push({ x, y, color, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 });
  }
}

function drawCatPlane(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.65, 0.65);
  const bob = Math.sin(frame * 0.06) * 2;
  ctx.fillStyle = "#4488cc";
  ctx.beginPath(); ctx.ellipse(0, bob, 40, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#336699";
  ctx.beginPath(); ctx.moveTo(-10, -4 + bob); ctx.lineTo(20, -36 + bob); ctx.lineTo(35, -34 + bob); ctx.lineTo(10, -2 + bob); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, 4 + bob); ctx.lineTo(20, 36 + bob); ctx.lineTo(35, 34 + bob); ctx.lineTo(10, 2 + bob); ctx.fill();
  ctx.fillStyle = "#225588";
  ctx.beginPath(); ctx.moveTo(-38, -2 + bob); ctx.lineTo(-52, -16 + bob); ctx.lineTo(-48, -18 + bob); ctx.lineTo(-36, -4 + bob); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-38, 2 + bob); ctx.lineTo(-52, 16 + bob); ctx.lineTo(-48, 18 + bob); ctx.lineTo(-36, 4 + bob); ctx.fill();
  ctx.fillStyle = "#88ccff";
  ctx.beginPath(); ctx.ellipse(20, bob - 2, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#886644";
  ctx.beginPath(); ctx.ellipse(42, bob, 3, 6, 0, 0, Math.PI * 2); ctx.fill();
  const spin = frame * 6;
  ctx.fillStyle = "rgba(200,200,200,0.6)";
  ctx.beginPath(); ctx.ellipse(44 + Math.cos(spin) * 5, bob + Math.sin(spin) * 3, 7, 2, spin * 0.5, 0, Math.PI * 2); ctx.fill();

  const cy = bob - 12;
  ctx.fillStyle = "#4a6a9a"; ctx.fillRect(-7, cy + 2, 6, 10); ctx.fillRect(1, cy + 2, 6, 10);
  ctx.fillStyle = "#5a7aaa"; ctx.beginPath(); ctx.ellipse(0, cy, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#eee"; ctx.fillRect(-5, cy - 6, 10, 6);
  ctx.fillStyle = "#885533"; ctx.fillRect(-6, cy + 2, 12, 2);
  ctx.fillStyle = "#f5c6a0"; ctx.fillRect(-13, cy - 2, 5, 4); ctx.fillRect(8, cy - 2, 5, 4);
  ctx.fillStyle = "#885533"; ctx.fillRect(-14, cy, 4, 4); ctx.fillRect(10, cy, 4, 4);
  ctx.fillStyle = "#f5c6a0"; ctx.beginPath(); ctx.arc(0, cy - 14, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#dd6633";
  ctx.beginPath(); ctx.arc(-8, cy - 14, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, cy - 14, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-10, cy - 18, 20, 4);
  ctx.beginPath(); ctx.ellipse(-11, cy - 8, 4, 6, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(11, cy - 8, 4, 6, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a5a3a";
  ctx.beginPath(); ctx.ellipse(0, cy - 20, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-12, cy - 22, 24, 5);
  ctx.fillStyle = "#5a3a1a"; ctx.fillRect(-13, cy - 20, 2, 8); ctx.fillRect(11, cy - 20, 2, 8);
  ctx.fillStyle = "#6a4a2a"; ctx.beginPath(); ctx.ellipse(0, cy - 17, 10, 3, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "#aaccdd";
  ctx.beginPath(); ctx.ellipse(-5, cy - 21, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, cy - 21, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#666"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-1, cy - 21); ctx.lineTo(1, cy - 21); ctx.stroke();
  ctx.fillStyle = "#88aabb";
  ctx.beginPath(); ctx.ellipse(-5, cy - 21, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, cy - 21, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#333";
  ctx.beginPath(); ctx.arc(-4, cy - 13, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, cy - 13, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(-3, cy - 14, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, cy - 14, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#cc8844";
  for (let fx = -4; fx <= 4; fx += 2) {
    ctx.beginPath(); ctx.arc(fx, cy - 9 + (fx === 0 ? 0 : 0), 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#cc6644"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, cy - 8, 3, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = "#dd4444";
  ctx.beginPath(); ctx.moveTo(4, cy - 5); ctx.lineTo(-14, cy - 1 + Math.sin(frame * 0.12) * 3); ctx.lineTo(-8, cy + 1); ctx.lineTo(6, cy - 3); ctx.fill();
  ctx.restore();
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(-1.5, 1.5);
  const flap = Math.sin(frame * 0.12 + e.wobble) * 12;
  const bodyColor = "#1a0a0a";

  // wings
  ctx.fillStyle = "#1a0a0a";
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-28, -18 - flap); ctx.lineTo(-22, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-28, 18 + flap); ctx.lineTo(-22, 2); ctx.closePath(); ctx.fill();

  // wing membrane lines
  ctx.strokeStyle = "rgba(60,20,20,0.4)"; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-20, -10 - flap * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-20, 10 + flap * 0.5); ctx.stroke();

  // body
  ctx.fillStyle = bodyColor;
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); ctx.fill();

  // head
  ctx.beginPath(); ctx.ellipse(10, -1, 6, 5, 0, 0, Math.PI * 2); ctx.fill();

  // ears
  ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(12, -14); ctx.lineTo(14, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(13, -4); ctx.lineTo(18, -12); ctx.lineTo(17, -3); ctx.closePath(); ctx.fill();

  // eyes
  ctx.shadowColor = "rgba(255,30,30,0.4)"; ctx.shadowBlur = 8;
  ctx.fillStyle = "#ff2222";
  ctx.beginPath(); ctx.arc(12, -2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16, -2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff8888";
  ctx.beginPath(); ctx.arc(12, -2, 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16, -2, 0.8, 0, Math.PI * 2); ctx.fill();

  // feet
  ctx.strokeStyle = "#2a0a0a"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(0, 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(7, 10); ctx.stroke();
  ctx.restore();
}

function drawBoss(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  const bob = Math.sin(frame * 0.04) * 6;
  const wingFlap = Math.sin(frame * 0.06) * 15;

  // body
  const bg = ctx.createRadialGradient(0, bob, 5, 0, bob, 30);
  bg.addColorStop(0, "#2a1a3a"); bg.addColorStop(0.6, "#1a0a2a"); bg.addColorStop(1, "#0a0510");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, bob, 28, 20, 0, 0, Math.PI * 2); ctx.fill();

  // head
  ctx.fillStyle = "#1a0a2a";
  ctx.beginPath(); ctx.ellipse(-32, bob - 2, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2a1a3a";
  ctx.beginPath(); ctx.ellipse(-32, bob - 2, 12, 9, 0, 0, Math.PI * 2); ctx.fill();

  // neck
  ctx.fillStyle = "#1a0a2a";
  ctx.beginPath(); ctx.ellipse(-18, bob - 1, 14, 12, -0.3, 0, Math.PI * 2); ctx.fill();

  // horns
  ctx.fillStyle = "#4a2a5a";
  ctx.beginPath(); ctx.moveTo(-38, bob - 12); ctx.lineTo(-44, bob - 32); ctx.lineTo(-34, bob - 10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-28, bob - 14); ctx.lineTo(-30, bob - 34); ctx.lineTo(-24, bob - 10); ctx.closePath(); ctx.fill();

  // wings
  ctx.fillStyle = "rgba(30,10,50,0.7)";
  ctx.beginPath(); ctx.moveTo(10, -2 + bob); ctx.lineTo(50, -30 - wingFlap + bob); ctx.lineTo(70, -10 + bob); ctx.lineTo(40, -2 + bob); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, 2 + bob); ctx.lineTo(50, 30 + wingFlap + bob); ctx.lineTo(70, 10 + bob); ctx.lineTo(40, 2 + bob); ctx.closePath(); ctx.fill();

  // wing membranes
  ctx.strokeStyle = "rgba(60,30,80,0.5)"; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(20 + i * 8, -2 + bob); ctx.lineTo(50 + i * 6, -20 - wingFlap * 0.5 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20 + i * 8, 2 + bob); ctx.lineTo(50 + i * 6, 20 + wingFlap * 0.5 + bob); ctx.stroke();
  }

  // tail
  ctx.strokeStyle = "#1a0a2a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(24, bob); ctx.lineTo(45, bob - 5 + Math.sin(frame * 0.08) * 5); ctx.lineTo(60, bob + Math.sin(frame * 0.1) * 8); ctx.stroke();
  ctx.fillStyle = "#4a2a5a";
  ctx.beginPath(); ctx.moveTo(58, bob + Math.sin(frame * 0.1) * 8); ctx.lineTo(66, bob - 8 + Math.sin(frame * 0.1) * 8); ctx.lineTo(70, bob + 4 + Math.sin(frame * 0.1) * 8); ctx.closePath(); ctx.fill();

  // glowing eyes
  ctx.shadowColor = "rgba(255,50,0,0.8)"; ctx.shadowBlur = 15;
  ctx.fillStyle = "#ff4400";
  ctx.beginPath(); ctx.arc(-38, bob - 4, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-26, bob - 5, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffaa00";
  ctx.beginPath(); ctx.arc(-38, bob - 4, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-26, bob - 5, 1.8, 0, Math.PI * 2); ctx.fill();

  // mouth
  ctx.strokeStyle = "#3a1a2a"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(-42, bob + 2, 5, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.fillStyle = "#ff4422";
  ctx.beginPath(); ctx.arc(-44, bob + 1, 2, 0, Math.PI * 2); ctx.fill();

  // scales
  ctx.strokeStyle = "rgba(60,30,80,0.3)"; ctx.lineWidth = 0.8;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(i * 8, bob + 5 + Math.abs(i) * 3, 4, 3, 0, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();
}

function update() {
  if (!gameRunning) return;
  frame++;
  const lv = getLevelConfig(level);
  if (isBossLevel(level)) {
    if (boss && boss.hp <= 0) {
      markCompleted(level);
      gameRunning = false; stopMusic();
      completeLevelName.textContent = lv.name;
      completeScore.textContent = "⭐ " + score;
      levelComplete.style.display = "flex";
      playLevelUp(); playYahoo();
      return;
    }
    if (boss) {
      if (boss.x > W - 100) {
        boss.x -= 2;
      } else {
        boss.x += Math.sin(frame * 0.02 + boss.wobble) * 0.8;
      }
      boss.y = groundY / 2 + Math.sin(frame * 0.025 + boss.wobble) * (groundY / 2 - 100);
      boss.y = Math.max(80, Math.min(groundY - 60, boss.y));
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (Math.abs(b.x - boss.x) < boss.size && Math.abs(b.y - boss.y) < boss.size) {
          boss.hp--; bullets.splice(j, 1); addParticles(b.x, b.y, "#ffcc00", 5); score += 3;
          if (boss.hp <= 0) {
            score += 50;
            addParticles(boss.x, boss.y, "#ff6600", 40);
            addParticles(boss.x, boss.y, "#ffcc00", 30);
            playExplode();
          } else { playHit(); }
          break;
        }
      }
      const dx2 = Math.abs(boss.x - player.x); const dy2 = Math.abs(boss.y - player.y);
      if (dx2 < 35 && dy2 < 35 && boss.hp > 0) { addParticles(boss.x, boss.y, "#ff4444", 15); hitPlayer(); }
      if (boss.hp > 0 && frame % 60 === 0) {
        bossBullets.push({ x: boss.x - 20, y: boss.y, vx: -2.5 - Math.random() * 0.5, vy: (Math.random() - 0.5) * 0.5 });
      }
    }
  } else {
    if (frame % lv.spawnRate === 0) spawnEnemy();
    if (frame % Math.round(lv.spawnRate * 1.6) === 0 && enemies.length < 4) spawnEnemy();
    if (score >= lv.target) {
      markCompleted(level);
      gameRunning = false; stopMusic();
      completeLevelName.textContent = lv.name;
      completeScore.textContent = "⭐ " + score;
      levelComplete.style.display = "flex";
      playLevelUp(); playYahoo();
      return;
    }
  }
  const s = scrollSpeed + score * 0.02;
  for (const m of mountains) { m.x -= s * 0.3; if (m.x < -m.w) m.x = 1200; }
  for (const t of trees) { t.x -= s; if (t.x < -20) t.x = 900 + Math.random() * 300; }
  for (const c of clouds2) { c.x -= s * 0.2; if (c.x < -c.w) c.x = W + 50; }
  for (const b of bgBuildings) { b.x -= s * 0.5; if (b.x < -b.w) b.x = 1000 + Math.random() * 200; }
  for (let i = bullets.length - 1; i >= 0; i--) { bullets[i].x += bullets[i].vx; if (bullets[i].x > W + 20) bullets.splice(i, 1); }
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i]; e.x -= e.speed; e.y += Math.sin((frame + e.wobble) * 0.04) * 0.5;
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (Math.abs(b.x - e.x) < e.size && Math.abs(b.y - e.y) < e.size) {
        e.hp--; bullets.splice(j, 1); addParticles(b.x, b.y, "#ffcc00", 5);
        if (e.hp <= 0) { addParticles(e.x, e.y, "#1a0a0a", 15); enemies.splice(i, 1); score += 3; playExplode(); }
        else { playHit(); }
        break;
      }
    }
    if (i >= enemies.length) continue;
    const e2 = enemies[i];
    if (e2 && e2.x < -50) enemies.splice(i, 1);
    if (e2) {
      const dx = Math.abs(e2.x - player.x); const dy = Math.abs(e2.y - player.y);
      if (dx < 25 && dy < 25) { addParticles(e2.x, e2.y, "#ff4444", 20); enemies.splice(i, 1); hitPlayer(); }
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.03; p.vy += 0.05;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = bossBullets.length - 1; i >= 0; i--) {
    const bb = bossBullets[i]; bb.x += bb.vx; bb.y += bb.vy;
    const dbx = Math.abs(bb.x - player.x); const dby = Math.abs(bb.y - player.y);
    if (dbx < 20 && dby < 20) { bossBullets.splice(i, 1); hitPlayer(); addParticles(bb.x, bb.y, "#ff4444", 8); continue; }
    if (bb.x < -30) bossBullets.splice(i, 1);
  }
  if (player.y < 30) player.y = 30;
  if (player.y > groundY - 30) player.y = groundY - 30;
}

function hitPlayer() {
  health--; playPlayerHit();
  if (health <= 0) {
    gameRunning = false; stopMusic();
    resultTitle.textContent = "💥 GAME OVER";
    finalScoreEl.textContent = `Score: ${score}`;
    finalLevelEl.textContent = `Reached: ${getLevelConfig(level).name}`;
    restartBtn.style.display = "inline-block";
    gameOverScreen.style.display = "flex";
    playGameOver();
  }
}

function draw() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const lv = getLevelConfig(level);
  const grad = ctx.createLinearGradient(0, 0, 0, groundY);
  grad.addColorStop(0, lv.skyTop); grad.addColorStop(0.5, lv.skyMid); grad.addColorStop(1, lv.skyBot);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, groundY);
  for (const s of stars) {
    const twinkle = 0.5 + Math.sin(frame * 0.015 + s.x * s.y) * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${s.b * twinkle})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowColor = "rgba(200,200,255,0.15)"; ctx.shadowBlur = 50;
  ctx.fillStyle = "#ddeeff"; ctx.beginPath(); ctx.arc(680, 60, 30, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = "#050510"; ctx.beginPath(); ctx.arc(670, 55, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0d0d1a";
  for (const m of mountains) { ctx.beginPath(); ctx.moveTo(m.x, groundY); ctx.lineTo(m.x + m.w / 2, groundY - m.h); ctx.lineTo(m.x + m.w, groundY); ctx.fill(); }
  ctx.fillStyle = "rgba(30,30,60,0.3)";
  for (const m of mountains) { ctx.beginPath(); ctx.moveTo(m.x + m.w * 0.3, groundY); ctx.lineTo(m.x + m.w / 2, groundY - m.h * 0.6); ctx.lineTo(m.x + m.w * 0.7, groundY); ctx.fill(); }
  ctx.fillStyle = "#0a0a18";
  for (const b of bgBuildings) {
    ctx.fillRect(b.x, groundY - b.h, b.w, b.h); ctx.fillStyle = "#ffdd66";
    for (let i = 0; i < 3; i++) { if (Math.random() > 0.3 || frame % 10 === 0) ctx.fillRect(b.x + 6 + i * 12, groundY - b.h + 8, 6, 8); }
    ctx.fillStyle = "#0a0a18";
  }
  ctx.fillStyle = "#0a120a";
  for (const t of trees) {
    ctx.beginPath(); ctx.moveTo(t.x - 12, groundY); ctx.lineTo(t.x, groundY - t.h); ctx.lineTo(t.x + 12, groundY); ctx.fill();
    ctx.fillStyle = "#0d180d"; ctx.beginPath(); ctx.moveTo(t.x - 8, groundY - 4); ctx.lineTo(t.x, groundY - t.h * 0.7); ctx.lineTo(t.x + 8, groundY - 4); ctx.fill();
    ctx.fillStyle = "#0a120a";
  }
  ctx.fillStyle = "rgba(20,20,40,0.3)";
  for (const c of clouds2) {
    ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.x - c.w * 0.3, c.y + 6, c.w * 0.5, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.x + c.w * 0.3, c.y + 4, c.w * 0.4, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#0d1a0d"; ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = "#1a2a1a"; ctx.fillRect(0, groundY, W, 3);
  for (const e of enemies) drawEnemy(e);
  if (boss && boss.hp > 0) drawBoss(boss);
  for (const b of bullets) {
    ctx.fillStyle = "#ffcc00"; ctx.shadowColor = "#ffcc00"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const bb of bossBullets) {
    ctx.shadowColor = "rgba(255,50,200,0.6)"; ctx.shadowBlur = 12;
    ctx.fillStyle = "#ff3366"; ctx.beginPath(); ctx.arc(bb.x, bb.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff88aa"; ctx.beginPath(); ctx.arc(bb.x, bb.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const p of particles) { ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  drawCatPlane(player.x, player.y);
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffcc00"; ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif"; ctx.textAlign = "left"; ctx.fillText("⭐ " + score, 16, 32);
  ctx.fillStyle = "#88aacc"; ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif"; ctx.fillText("LVL " + (level + 1), 16, 56);
  ctx.textAlign = "right";
  if (boss && boss.hp > 0) {
    const bw = 160, bh = 14;
    const bx = W - 16 - bw, by = 44;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = "#3a1a2a"; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#ff4422"; ctx.fillRect(bx, by, bw * (boss.hp / boss.maxHp), bh);
    ctx.fillStyle = "#ffaa66"; ctx.fillRect(bx, by, bw * (boss.hp / boss.maxHp), bh / 3);
    ctx.strokeStyle = "#ff6644"; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#fff"; ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.fillText("BOSS", bx + bw / 2, by + bh - 3);
    ctx.textAlign = "right";
  } else {
    ctx.fillStyle = "#aaa"; ctx.font = "13px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("NEXT: " + getLevelConfig(level).target + " ⭐", W - 16, 56);
  }
  ctx.textAlign = "right"; ctx.fillStyle = "#ff4444"; ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif"; ctx.fillText("❤".repeat(Math.max(0, health)), W - 16, 30);
  ctx.shadowBlur = 0; ctx.restore();

}

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }

// input
canvas.addEventListener("mousemove", (e) => {
  if (!gameRunning) return;
  const rect = canvas.getBoundingClientRect();
  player.y = (e.clientY - rect.top) / scale;
});
canvas.addEventListener("click", () => { initAudio(); if (gameRunning) shoot(); });
canvas.addEventListener("touchmove", (e) => {
  e.preventDefault(); if (!gameRunning) return;
  const rect = canvas.getBoundingClientRect();
  player.y = (e.touches[0].clientY - rect.top) / scale;
}, { passive: false });
canvas.addEventListener("touchstart", (e) => { e.preventDefault(); if (gameRunning) shoot(); }, { passive: false });

function startGame(fromLevel) {
  initAudio();
  startMusic();
  score = 0; health = 3; level = fromLevel;
  enemies = []; bullets = []; particles = []; bossBullets = [];
  if (isBossLevel(level)) {
    boss = { x: W + 40, y: groundY / 2, hp: 10 + Math.floor(level / 10) * 5, maxHp: 10 + Math.floor(level / 10) * 5, speed: 0.5 + Math.floor(level / 10) * 0.1, dir: 1, size: 30, wobble: Math.random() * 100 };
  } else { boss = null; }
  player.y = 300; frame = 0; gameRunning = true;
  mainMenu.style.display = "none";
  levelSelect.style.display = "none";
  levelComplete.style.display = "none";
  gameOverScreen.style.display = "none";
  restartBtn.style.display = "inline-block";
}

restartBtn.addEventListener("click", () => startGame(level));
gameLoop();
