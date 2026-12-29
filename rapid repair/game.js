const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const comboEl = document.getElementById('combo');
const waveEl = document.getElementById('wave-label');
const livesEl = document.getElementById('lives');
const energyBarEl = document.getElementById('energy-bar');
const startOverlay = document.getElementById('start-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const levelOverlay = document.getElementById('level-overlay');
const victoryOverlay = document.getElementById('victory-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const levelTitleEl = document.getElementById('level-title');
const levelSubtitleEl = document.getElementById('level-subtitle');
const levelScoreEl = document.getElementById('level-score');
const levelRepairsEl = document.getElementById('level-repairs');
const levelBestEl = document.getElementById('level-best');
const nextLevelBtn = document.getElementById('next-level-btn');
const victoryScoreEl = document.getElementById('victory-score');
const victoryRepairsEl = document.getElementById('victory-repairs');
const victoryBestEl = document.getElementById('victory-best');
const finalScoreEl = document.getElementById('final-score');
const finalRepairsEl = document.getElementById('final-repairs');
const finalBestEl = document.getElementById('final-best');
const soundBtn = document.getElementById('sound-btn');
const pauseBtn = document.getElementById('pause-btn');
const toolBtns = document.querySelectorAll('.tool-btn');

// Audio Context (Web Audio API)
let audioCtx = null;
let soundEnabled = true;

function playSound(type) {
  if (!soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'repair') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'wrong') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.15);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.16);
  } else if (type === 'fail') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.35);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.start(now);
    osc.stop(now + 0.36);
  } else if (type === 'tick') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.05);
  } else if (type === 'spawn') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

// Game Constants
const TOOLS = [
  { id: 0, name: 'Wrench', icon: '🔧', color: '#38bdf8' },
  { id: 1, name: 'Hammer', icon: '🔨', color: '#f97316' },
  { id: 2, name: 'Extinguisher', icon: '🧯', color: '#ef4444' },
  { id: 3, name: 'Battery', icon: '🔋', color: '#22c55e' }
];

const MACHINES = [
  { name: 'Toaster', icon: '🍞' },
  { name: 'Robot', icon: '🤖' },
  { name: 'Arcade', icon: '🕹️' },
  { name: 'Drone', icon: '🛸' },
  { name: 'Monitor', icon: '🖥️' },
  { name: 'Engine', icon: '⚙️' }
];

const BENCHES = [
  { id: 0, x: 220, y: 155, w: 130, h: 90 },
  { id: 1, x: 550, y: 155, w: 130, h: 90 },
  { id: 2, x: 220, y: 345, w: 130, h: 90 },
  { id: 3, x: 550, y: 345, w: 130, h: 90 }
];

const LEVELS = [
  { level: 1, name: 'Training', targetRepairs: 4, spawnInterval: 4.2, maxTime: 20.0, multiStepChance: 0, maxSteps: 1, maxEnemies: 0, enemySpeed: 0, enemyDamage: 0, repairRate: 160 },
  { level: 2, name: 'Master Mechanic', targetRepairs: 12, spawnInterval: 2.0, maxTime: 8.0, multiStepChance: 0.5, maxSteps: 2, maxEnemies: 2, enemySpeed: 105, enemyDamage: 0.95, repairRate: 120 },
  { level: 3, name: 'Workshop Overload', targetRepairs: 15, spawnInterval: 1.5, maxTime: 7.0, multiStepChance: 0.65, maxSteps: 3, maxEnemies: 3, enemySpeed: 130, enemyDamage: 1.15, repairRate: 110 }
];

// Game State
let state = 'start'; // 'start', 'playing', 'paused', 'levelcomplete', 'victory', 'gameover'
let score = 0;
let bestScore = Number(localStorage.getItem('rapid_repair_best') || 0);
let unlockedLevel = Number(localStorage.getItem('rapid_repair_unlocked') || 1);
let combo = 1;
let lives = 3;
let energy = 100;
const MAX_ENERGY = 100;
let repairsDone = 0;
let levelRepairs = 0;
let currentLevel = 1;
let attackWave = 1;
let waveTimer = 12;
let hasMoved = false;
let hasSwitchedTool = false;
let activeTool = 0;
let spawnTimer = 0;
let lastTime = 0;

const player = {
  x: 450,
  y: 280,
  vx: 0,
  vy: 0,
  radius: 20,
  speed: 310,
  targetX: null,
  targetY: null,
  facing: 0,
  isRepairing: false,
  hitFlash: 0
};

let shakeTime = 0;

const keys = {};
let benchJobs = [null, null, null, null];
let enemies = [];
let obstacles = [];
let blockers = [];
let enemySpawnTimer = 2.0;
let particles = [];
let rings = [];
let floatingTexts = [];

bestScoreEl.textContent = bestScore;

// Input Handling
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
  keys[key] = true;

  if (['1', '2', '3', '4'].includes(e.key)) {
    selectTool(Number(e.key) - 1);
  }

  if (key === 'p' || e.key === 'Escape') {
    if (state === 'playing' || state === 'paused') togglePause();
  }

  if ((e.key === ' ' || key === 'e') && state === 'playing') {
    tryRepairNearby();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

window.addEventListener('blur', () => {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
});

canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;

  player.targetX = mx;
  player.targetY = my;

  // If clicked directly on a bench and already close, repair immediately
  const clickedBench = BENCHES.find(
    (b) => mx >= b.x - 20 && mx <= b.x + b.w + 20 && my >= b.y - 20 && my <= b.y + b.h + 20
  );
  if (clickedBench) {
    const cx = clickedBench.x + clickedBench.w / 2;
    const cy = clickedBench.y + clickedBench.h / 2;
    if (Math.hypot(player.x - cx, player.y - cy) < 105) {
      repairBench(clickedBench.id);
    }
  }
});

toolBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectTool(Number(btn.dataset.tool));
  });
});

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
});

pauseBtn.addEventListener('click', togglePause);
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('victory-restart-btn').addEventListener('click', startGame);
nextLevelBtn.addEventListener('click', startNextLevel);

function selectTool(index) {
  activeTool = index;
  hasSwitchedTool = true;
  toolBtns.forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });
  playSound('tick');
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    pauseOverlay.classList.remove('hidden');
  } else if (state === 'paused') {
    state = 'playing';
    pauseOverlay.classList.add('hidden');
    lastTime = performance.now();
  }
}

function startGame() {
  score = 0;
  combo = 1;
  lives = 3;
  energy = MAX_ENERGY;
  repairsDone = 0;
  levelRepairs = 0;
  currentLevel = 1;
  attackWave = 1;
  waveTimer = 12;
  hasMoved = false;
  hasSwitchedTool = false;
  spawnTimer = 0.2;
  benchJobs = [null, null, null, null];
  enemies = [];
  enemySpawnTimer = 2.5;
  particles = [];
  rings = [];
  floatingTexts = [];
  player.x = 450;
  player.y = 280;
  player.vx = 0;
  player.vy = 0;
  player.isRepairing = false;
  player.hitFlash = 0;
  shakeTime = 0;
  player.targetX = null;
  player.targetY = null;

  updateHUD();
  startOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  levelOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  state = 'playing';
  lastTime = performance.now();
}

function setupLevelEnvironment(lvl) {
  obstacles = [];
  blockers = [];
  if (lvl >= 2) {
    // Static crates/pillars
    obstacles.push(
      { x: 425, y: 175, w: 50, h: 50 },
      { x: 425, y: 365, w: 50, h: 50 }
    );
    // Moving blockers
    blockers.push(
      { x: 380, y: 280, w: 64, h: 24, vx: 130, vy: 0, minX: 160, maxX: 676 },
      { x: 450, y: 120, w: 24, h: 64, vx: 0, vy: 110, minY: 80, maxY: 410 }
    );
  }
  if (lvl >= 3) {
    // Advanced Level 3 obstacles & extra fast blocker
    obstacles.push(
      { x: 130, y: 265, w: 46, h: 46 },
      { x: 724, y: 265, w: 46, h: 46 }
    );
    blockers.push(
      { x: 260, y: 265, w: 72, h: 22, vx: -165, vy: 0, minX: 180, maxX: 650 }
    );
  }
}

function startNextLevel() {
  currentLevel++;
  levelRepairs = 0;
  attackWave = 1;
  waveTimer = 12;
  spawnTimer = 0.6;
  benchJobs = [null, null, null, null];
  enemies = [];
  setupLevelEnvironment(currentLevel);
  enemySpawnTimer = 2.5;
  particles = [];
  floatingTexts = [];
  lives = Math.min(3, lives + 1);
  energy = MAX_ENERGY;
  updateHUD();
  levelOverlay.classList.add('hidden');
  state = 'playing';
  lastTime = performance.now();
}

function updateHUD() {
  const cfg = LEVELS[currentLevel - 1];
  scoreEl.textContent = score;
  bestScoreEl.textContent = bestScore;
  comboEl.textContent = `x${combo}`;
  waveEl.textContent = `LEVEL ${currentLevel} / 3 • ${levelRepairs}/${cfg.targetRepairs}`;
  livesEl.textContent = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, 3 - lives));
  if (energyBarEl) {
    energyBarEl.style.width = `${Math.max(0, Math.min(100, energy))}%`;
    energyBarEl.style.background = energy > 30 ? 'linear-gradient(90deg, #38bdf8, #22c55e)' : '#ef4444';
  }
}

function spawnJob() {
  const emptyIndices = benchJobs
    .map((job, idx) => (job === null ? idx : -1))
    .filter((idx) => idx !== -1);

  if (emptyIndices.length === 0) return;

  const cfg = LEVELS[currentLevel - 1];
  const benchIdx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  const machine = MACHINES[Math.floor(Math.random() * MACHINES.length)];
  const isMulti = Math.random() < cfg.multiStepChance;
  const stepsCount = isMulti ? 2 + Math.floor(Math.random() * (cfg.maxSteps - 1)) : 1;
  const compNames = ['Core', 'Wiring', 'Cooling'];
  const components = [];
  for (let i = 0; i < stepsCount; i++) {
    components.push({
      name: compNames[i % compNames.length],
      tool: Math.floor(Math.random() * TOOLS.length),
      health: 100,
      progress: 0,
      repaired: false
    });
  }

  const maxTime = cfg.maxTime;

  benchJobs[benchIdx] = {
    machine,
    components,
    health: 100,
    timeLeft: maxTime,
    maxTime
  };

  playSound('spawn');
}

function tryRepairNearby() {
  let closestIdx = -1;
  let closestDist = 110;

  BENCHES.forEach((b, idx) => {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const d = Math.hypot(player.x - cx, player.y - cy);
    if (d < closestDist && benchJobs[idx] !== null) {
      closestDist = d;
      closestIdx = idx;
    }
  });

  if (closestIdx !== -1) {
    repairBench(closestIdx);
  }
}

function repairBench(idx, dt = 0.25) {
  const job = benchJobs[idx];
  if (!job) return;

  const activeComp = job.components.find((c) => !c.repaired);
  if (!activeComp) return;

  const neededTool = activeComp.tool;
  const bench = BENCHES[idx];
  const cx = bench.x + bench.w / 2;
  const cy = bench.y + bench.h / 2;

  if (activeTool === neededTool) {
    if (energy < 2) {
      addFloatingText(cx, cy - 20, 'LOW ENERGY!', '#f87171');
      playSound('wrong');
      return;
    }
    energy = Math.max(0, energy - 22 * dt);
    const rate = LEVELS[currentLevel - 1].repairRate;
    activeComp.progress = Math.min(100, activeComp.progress + rate * dt);
    activeComp.health = Math.min(100, activeComp.health + 22 * dt);
    job.health = Math.min(100, job.health + 22 * dt);
    job.timeLeft = (job.health / 100) * job.maxTime;
    if (Math.random() < 0.35) {
      spawnParticles(cx, cy, TOOLS[neededTool].color, 3);
    }

    if (activeComp.progress >= 100) {
      activeComp.repaired = true;
      activeComp.health = 100;
      job.health = Math.min(100, job.health + 25);
      spawnParticles(cx, cy, TOOLS[neededTool].color, 12);

      const allRepaired = job.components.every((c) => c.repaired);
      if (allRepaired) {
        // Job complete!
        const points = 100 * combo;
        score += points;
        repairsDone++;
        levelRepairs++;
        energy = Math.min(MAX_ENERGY, energy + 15);
        combo = Math.min(8, combo + 1);

        if (score > bestScore) {
          bestScore = score;
          localStorage.setItem('rapid_repair_best', bestScore);
        }

        addFloatingText(cx, cy - 20, `+${points}`, '#4ade80');
        rings.push({ x: cx, y: cy, radius: 15, maxRadius: 85, alpha: 1, color: '#4ade80' });
        benchJobs[idx] = null;
        playSound('repair');
        updateHUD();

        const cfg = LEVELS[currentLevel - 1];
        if (levelRepairs >= cfg.targetRepairs) {
          if (currentLevel < LEVELS.length) {
            unlockedLevel = Math.max(unlockedLevel, currentLevel + 1);
            localStorage.setItem('rapid_repair_unlocked', unlockedLevel);
            state = 'levelcomplete';
            levelTitleEl.textContent = `✅ LEVEL ${currentLevel} COMPLETE!`;
            levelSubtitleEl.textContent = `Level ${currentLevel + 1} Unlocked! +1 ❤️ & Energy restored.`;
            levelScoreEl.textContent = score;
            levelRepairsEl.textContent = repairsDone;
            levelBestEl.textContent = bestScore;
            nextLevelBtn.textContent = `START LEVEL ${currentLevel + 1}`;
            levelOverlay.classList.remove('hidden');
          } else {
            state = 'victory';
            victoryScoreEl.textContent = score;
            victoryRepairsEl.textContent = repairsDone;
            victoryBestEl.textContent = bestScore;
            victoryOverlay.classList.remove('hidden');
          }
        }
      } else {
        // Next component
        job.timeLeft = Math.min(job.maxTime, job.timeLeft + 2.5);
        addFloatingText(cx, cy - 20, 'COMPONENT FIXED!', '#38bdf8');
        playSound('tick');
      }
    }
  } else {
    // Wrong tool penalty
    combo = 1;
    activeComp.health = Math.max(0, activeComp.health - 15);
    job.health = Math.max(0, job.health - 15);
    job.timeLeft = (job.health / 100) * job.maxTime;
    addFloatingText(cx, cy - 20, 'WRONG TOOL!', '#f87171');
    playSound('wrong');
    updateHUD();
  }
}

function spawnEnemy() {
  const cfg = LEVELS[currentLevel - 1];
  const waveCap = cfg.maxEnemies + Math.floor((attackWave - 1) / 2);
  if (enemies.length >= waveCap) return;

  const side = Math.floor(Math.random() * 4);
  let x = 0;
  let y = 0;
  if (side === 0) { x = -20; y = Math.random() * canvas.height; }
  else if (side === 1) { x = canvas.width + 20; y = Math.random() * canvas.height; }
  else if (side === 2) { x = Math.random() * canvas.width; y = -20; }
  else { x = Math.random() * canvas.width; y = canvas.height + 20; }

  enemies.push({
    x,
    y,
    radius: 16,
    speed: cfg.enemySpeed,
    attackCooldown: 0
  });
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      color,
      size: 3 + Math.random() * 3
    });
  }
}

function addFloatingText(x, y, text, color) {
  floatingTexts.push({ x, y, text, color, life: 0.9 });
}

function update(dt) {
  if (state !== 'playing') return;

  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
  if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.isRepairing = false;

  // Player Movement (Smooth Acceleration + Keyboard / Mouse)
  let dx = 0;
  let dy = 0;
  if (keys['w'] || keys['arrowup']) dy -= 1;
  if (keys['s'] || keys['arrowdown']) dy += 1;
  if (keys['a'] || keys['arrowleft']) dx -= 1;
  if (keys['d'] || keys['arrowright']) dx += 1;

  let targetVx = 0;
  let targetVy = 0;

  if (dx !== 0 || dy !== 0) {
    hasMoved = true;
    player.targetX = null;
    player.targetY = null;
    const len = Math.hypot(dx, dy);
    targetVx = (dx / len) * player.speed;
    targetVy = (dy / len) * player.speed;
    player.facing = Math.atan2(dy, dx);
  } else if (player.targetX !== null && player.targetY !== null) {
    hasMoved = true;
    const tdx = player.targetX - player.x;
    const tdy = player.targetY - player.y;
    const dist = Math.hypot(tdx, tdy);
    if (dist > 6) {
      targetVx = (tdx / dist) * player.speed;
      targetVy = (tdy / dist) * player.speed;
      player.facing = Math.atan2(tdy, tdx);
    } else {
      player.targetX = null;
      player.targetY = null;
    }
  }

  const accel = 16;
  player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
  player.vy += (targetVy - player.vy) * Math.min(1, accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Clamp player inside workshop
  player.x = Math.max(30, Math.min(canvas.width - 30, player.x));
  player.y = Math.max(30, Math.min(canvas.height - 30, player.y));

  // Solid Bench & Obstacle Collision (smooth push-out)
  [...BENCHES, ...obstacles].forEach((b) => {
    const closestX = Math.max(b.x, Math.min(player.x, b.x + b.w));
    const closestY = Math.max(b.y, Math.min(player.y, b.y + b.h));
    const cdx = player.x - closestX;
    const cdy = player.y - closestY;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist < player.radius && cdist > 0) {
      const overlap = player.radius - cdist;
      player.x += (cdx / cdist) * overlap;
      player.y += (cdy / cdist) * overlap;
    }
  });

  // Moving Blockers (Level 2+)
  blockers.forEach((bl) => {
    bl.x += bl.vx * dt;
    bl.y += bl.vy * dt;
    if (bl.vx !== 0 && (bl.x < bl.minX || bl.x > bl.maxX)) {
      bl.vx *= -1;
      bl.x = Math.max(bl.minX, Math.min(bl.maxX, bl.x));
    }
    if (bl.vy !== 0 && (bl.y < bl.minY || bl.y > bl.maxY)) {
      bl.vy *= -1;
      bl.y = Math.max(bl.minY, Math.min(bl.maxY, bl.y));
    }

    const closestX = Math.max(bl.x, Math.min(player.x, bl.x + bl.w));
    const closestY = Math.max(bl.y, Math.min(player.y, bl.y + bl.h));
    const cdx = player.x - closestX;
    const cdy = player.y - closestY;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist < player.radius && cdist > 0) {
      const overlap = player.radius - cdist + 4;
      player.x += (cdx / cdist) * overlap;
      player.y += (cdy / cdist) * overlap;
      if (player.hitFlash <= 0) {
        player.hitFlash = 0.15;
        shakeTime = 0.08;
        playSound('tick');
      }
    }
  });

  // Spawn Jobs
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnJob();
    spawnTimer = LEVELS[currentLevel - 1].spawnInterval;
  }

  // Spawn Enemies & Attack Waves (Level 2+)
  const cfg = LEVELS[currentLevel - 1];
  if (cfg.maxEnemies > 0) {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      attackWave++;
      waveTimer = 12;
      addFloatingText(canvas.width / 2, 70, `⚠️ ATTACK WAVE ${attackWave}!`, '#f87171');
      playSound('spawn');
    }

    enemySpawnTimer -= dt;
    if (enemySpawnTimer <= 0) {
      spawnEnemy();
      enemySpawnTimer = Math.max(1.8, (currentLevel === 2 ? 3.5 : 3.0) - (attackWave - 1) * 0.25);
    }
  }

  // Update Enemies
  enemies.forEach((enemy) => {
    // Find nearest active broken bench
    let targetBench = null;
    let bestDist = Infinity;
    BENCHES.forEach((b, idx) => {
      if (benchJobs[idx] !== null) {
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const d = Math.hypot(enemy.x - cx, enemy.y - cy);
        if (d < bestDist) {
          bestDist = d;
          targetBench = { idx, cx, cy };
        }
      }
    });

    if (targetBench) {
      const dx = targetBench.cx - enemy.x;
      const dy = targetBench.cy - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 58) {
        enemy.x += (dx / dist) * enemy.speed * dt;
        enemy.y += (dy / dist) * enemy.speed * dt;
      } else {
        // Attack the machine while player can still repair it
        const waveDmg = cfg.enemyDamage * (1 + (attackWave - 1) * 0.15);
        benchJobs[targetBench.idx].timeLeft -= waveDmg * dt;
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          spawnParticles(targetBench.cx, targetBench.cy, '#ef4444', 3);
          enemy.attackCooldown = 0.65;
        }
      }
    } else {
      // Idle patrol near center
      const dx = 450 - enemy.x;
      const dy = 280 - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 90) {
        enemy.x += (dx / dist) * (enemy.speed * 0.6) * dt;
        enemy.y += (dy / dist) * (enemy.speed * 0.6) * dt;
      }
    }

    // Player can bump enemies away with collision feedback
    const pdx = enemy.x - player.x;
    const pdy = enemy.y - player.y;
    const pdist = Math.hypot(pdx, pdy);
    if (pdist < player.radius + enemy.radius && pdist > 0) {
      const push = (player.radius + enemy.radius - pdist) + 14;
      enemy.x += (pdx / pdist) * push;
      enemy.y += (pdy / pdist) * push;
      if (player.hitFlash <= 0) {
        player.hitFlash = 0.2;
        shakeTime = 0.1;
        spawnParticles((player.x + enemy.x) / 2, (player.y + enemy.y) / 2, '#fca5a5', 5);
        playSound('tick');
      }
    }
  });

  // Continuous repair when holding Space or E
  if (keys[' '] || keys['e']) {
    let closestIdx = -1;
    let closestDist = 110;
    BENCHES.forEach((b, idx) => {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const d = Math.hypot(player.x - cx, player.y - cy);
      if (d < closestDist && benchJobs[idx] !== null) {
        closestDist = d;
        closestIdx = idx;
      }
    });
    if (closestIdx !== -1) {
      const activeComp = benchJobs[closestIdx].components.find((c) => !c.repaired);
      if (activeComp && activeTool === activeComp.tool) {
        player.isRepairing = true;
        repairBench(closestIdx, dt);
      }
    }
  }

  // Passive Energy Recovery when not repairing
  if (!player.isRepairing) {
    energy = Math.min(MAX_ENERGY, energy + 16 * dt);
  }
  updateHUD();
  benchJobs.forEach((job, idx) => {
    if (!job) return;
    job.timeLeft -= dt;
    job.health = Math.max(0, (job.timeLeft / job.maxTime) * 100);
    if (job.health <= 0 || job.timeLeft <= 0) {
      const bench = BENCHES[idx];
      const cx = bench.x + bench.w / 2;
      const cy = bench.y + bench.h / 2;
      spawnParticles(cx, cy, '#ef4444', 24);
      addFloatingText(cx, cy - 20, 'MACHINE DESTROYED!', '#ef4444');
      benchJobs[idx] = null;
      lives = 0;
      combo = 1;
      playSound('fail');
      updateHUD();

      state = 'gameover';
      finalScoreEl.textContent = score;
      finalRepairsEl.textContent = repairsDone;
      finalBestEl.textContent = bestScore;
      gameoverOverlay.classList.remove('hidden');
    }
  });

  // Update Particles & Rings
  particles = particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    return p.life > 0;
  });

  rings = rings.filter((r) => {
    r.radius += 180 * dt;
    r.alpha -= 2.2 * dt;
    return r.alpha > 0;
  });

  // Update Floating Texts
  floatingTexts = floatingTexts.filter((ft) => {
    ft.y -= 35 * dt;
    ft.life -= dt;
    return ft.life > 0;
  });
}

function draw() {
  ctx.save();
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  }

  // Workshop Floor Grid
  ctx.fillStyle = '#181d2a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#202738';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Draw Static Obstacles (Level 2+)
  obstacles.forEach((ob) => {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    roundRect(ctx, ob.x, ob.y, ob.w, ob.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📦', ob.x + ob.w / 2, ob.y + ob.h / 2 + 1);
  });

  // Draw Moving Blockers (Level 2+)
  const pulse = 0.7 + 0.3 * Math.sin(performance.now() * 0.008);
  blockers.forEach((bl) => {
    ctx.save();
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.lineWidth = 2.5;
    roundRect(ctx, bl.x, bl.y, bl.w, bl.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚧', bl.x + bl.w / 2, bl.y + bl.h / 2 + 1);
    ctx.restore();
  });

  // Draw Benches
  BENCHES.forEach((b, idx) => {
    const job = benchJobs[idx];
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const isNear = Math.hypot(player.x - cx, player.y - cy) < 110;

    // Bench Base
    ctx.fillStyle = job ? '#273045' : '#1e2433';
    ctx.strokeStyle = isNear && job ? '#fbbf24' : '#38435e';
    ctx.lineWidth = isNear && job ? 3 : 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.stroke();

    // Active Repair Pulse Ring
    if (isNear && job && player.isRepairing) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + 0.4 * Math.sin(performance.now() * 0.02)})`;
      ctx.lineWidth = 4;
      roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 14);
      ctx.stroke();
    }

    if (job) {
      const activeComp = job.components.find((c) => !c.repaired) || job.components[0];
      const tool = TOOLS[activeComp.tool];
      const ratio = Math.max(0, job.timeLeft / job.maxTime);

      // Machine Icon
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(job.machine.icon, cx - 22, cy - 6);

      // Required Tool Bubble
      ctx.fillStyle = tool.color;
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 8, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '20px sans-serif';
      ctx.fillText(tool.icon, cx + 26, cy - 7);

      // Component Status & Individual Bars
      const compCount = job.components.length;
      const barAreaW = b.w - 24;
      const segW = (barAreaW - (compCount - 1) * 4) / compCount;

      job.components.forEach((comp, cIdx) => {
        const sx = b.x + 12 + cIdx * (segW + 4);
        // Component Health
        ctx.fillStyle = '#111622';
        roundRect(ctx, sx, b.y + b.h - 22, segW, 6, 3);
        ctx.fill();

        const compHealthRatio = Math.max(0, Math.min(1, (comp.health / 100) * ratio));
        ctx.fillStyle = comp.repaired ? '#22c55e' : ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#fbbf24' : '#ef4444';
        roundRect(ctx, sx, b.y + b.h - 22, segW * (comp.repaired ? 1 : compHealthRatio), 6, 3);
        ctx.fill();

        // Component Repair Progress
        ctx.fillStyle = '#111622';
        roundRect(ctx, sx, b.y + b.h - 13, segW, 6, 3);
        ctx.fill();

        const prog = comp.repaired ? 1 : comp.progress / 100;
        if (prog > 0) {
          ctx.fillStyle = comp.repaired ? '#4ade80' : '#38bdf8';
          roundRect(ctx, sx, b.y + b.h - 13, segW * prog, 6, 3);
          ctx.fill();
        }
      });
    } else {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BENCH READY', cx, cy);
    }
  });

  // Draw Player (Mechanic)
  ctx.save();
  ctx.translate(player.x, player.y);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = player.hitFlash > 0 ? '#f87171' : '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e0f2fe';
  ctx.stroke();

  // Active Tool Held (with swing animation when repairing)
  const heldTool = TOOLS[activeTool];
  const swing = player.isRepairing ? Math.sin(performance.now() * 0.025) * 0.6 : 0;
  const toolAngle = player.facing + swing;
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(heldTool.icon, Math.cos(toolAngle) * 24, Math.sin(toolAngle) * 24);

  ctx.restore();

  // Draw Enemies
  const enemyBob = Math.sin(performance.now() * 0.01) * 2.5;
  enemies.forEach((enemy) => {
    ctx.save();
    ctx.translate(enemy.x, enemy.y + enemyBob);

    ctx.fillStyle = `rgba(239, 68, 68, ${0.2 + 0.15 * Math.sin(performance.now() * 0.012)})`;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fca5a5';
    ctx.stroke();

    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👾', 0, 1);

    ctx.restore();
  });

  // Draw Particles
  particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Draw Repair Shockwave Rings
  rings.forEach((r) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Draw Floating Texts
  floatingTexts.forEach((ft) => {
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = ft.color;
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  });
  ctx.globalAlpha = 1;

  // Level 1 Training Objectives & Instructions HUD
  if (state === 'playing' && currentLevel === 1) {
    const obj1 = hasMoved ? '☑ Move' : '☐ Move (WASD/Click)';
    const obj2 = hasSwitchedTool ? '☑ Pick Tool' : '☐ Pick Tool (1-4)';
    const obj3 = `☐ Repair Machines (${levelRepairs}/${LEVELS[0].targetRepairs})`;
    const hudText = `LEVEL 1 OBJECTIVES:   ${obj1}   |   ${obj2}   |   ${obj3}   •   Hold SPACE/E near bench`;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRect(ctx, 50, 14, canvas.width - 100, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hudText, canvas.width / 2, 31);
  } else if (state === 'playing' && currentLevel === 2) {
    const hudText = `LEVEL 2 OBJECTIVES:   ☐ Repair ${levelRepairs}/${LEVELS[1].targetRepairs} Machines   |   Wave ${attackWave}   •   Dodge 🚧 & 👾!`;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRect(ctx, 70, 14, canvas.width - 140, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hudText, canvas.width / 2, 31);
  } else if (state === 'playing' && currentLevel === 3) {
    const hudText = `LEVEL 3 FINAL:   ☐ Repair ${levelRepairs}/${LEVELS[2].targetRepairs} Machines   |   Wave ${attackWave}   •   Survive the Overload!`;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRect(ctx, 70, 14, canvas.width - 140, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#fecaca';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hudText, canvas.width / 2, 31);
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}

lastTime = performance.now();
requestAnimationFrame(gameLoop);
