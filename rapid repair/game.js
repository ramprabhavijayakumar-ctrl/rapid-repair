(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const comboEl = document.getElementById("comboValue");
  const levelEl = document.getElementById("levelValue");
  const repairsEl = document.getElementById("repairsValue");
  const livesEl = document.getElementById("livesValue");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const finalScoreText = document.getElementById("finalScoreText");
  const startBtn = document.getElementById("startBtn");
  const soundBtn = document.getElementById("soundBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const toolButtons = document.querySelectorAll(".tool-btn");

  const TOOLS = {
    wrench: { label: "Wrench", icon: "🔧", color: "#38bdf8" },
    welder: { label: "Welder", icon: "⚡", color: "#f59e0b" },
    circuit: { label: "Circuit", icon: "🔌", color: "#a855f7" },
  };
  const TOOL_KEYS = Object.keys(TOOLS);

  const DEVICES = [
    { name: "Drone", icon: "🛸" },
    { name: "Console", icon: "🎮" },
    { name: "Core", icon: "🔋" },
    { name: "Synth", icon: "🎛️" },
    { name: "Bot", icon: "🤖" },
    { name: "Radar", icon: "📡" },
  ];

  // 6 fixed repair stations in a 3x2 workshop grid
  const STATION_POSITIONS = [
    { x: 180, y: 155 },
    { x: 450, y: 155 },
    { x: 720, y: 155 },
    { x: 180, y: 385 },
    { x: 450, y: 385 },
    { x: 720, y: 385 },
  ];

  let soundEnabled = true;
  let audioCtx = null;

  function playTone(freq, duration = 0.08, type = "sine", gainVal = 0.08) {
    if (!soundEnabled) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  const LEVELS = [
    { level: 1, name: "Level 1: Warm-Up", targetRepairs: 5, spawnInterval: 2.8, maxTime: 11.0, repairTime: 1.0 },
    { level: 2, name: "Level 2: Rush Hour", targetRepairs: 8, spawnInterval: 2.1, maxTime: 8.5, repairTime: 1.3 },
    { level: 3, name: "Level 3: Overdrive", targetRepairs: 12, spawnInterval: 1.5, maxTime: 6.5, repairTime: 1.6 },
  ];

  // Game state
  let state = "menu"; // menu | playing | paused | gameover
  let score = 0;
  let combo = 1;
  let currentLevelIdx = 0;
  let levelRepairs = 0;
  let lives = 3;
  let selectedTool = "wrench";
  let spawnTimer = 0;
  let lastTime = 0;
  let sparkTick = 0;

  const player = {
    x: 450,
    y: 270,
    radius: 22,
    speed: 310,
    targetX: null,
    targetY: null,
    repairingStation: null,
  };

  const stations = STATION_POSITIONS.map((pos, idx) => ({
    id: idx,
    x: pos.x,
    y: pos.y,
    w: 150,
    h: 110,
    job: null, // { device, tool, timeLeft, maxTime, progress, repairTime }
  }));

  const particles = [];
  const floatingTexts = [];
  const keys = new Set();

  function selectTool(tool) {
    if (!TOOLS[tool]) return;
    selectedTool = tool;
    toolButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tool === tool);
    });
    playTone(520, 0.05, "triangle", 0.05);
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function addFloatingText(x, y, text, color = "#22c55e") {
    floatingTexts.push({ x, y, text, color, life: 0.9 });
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    scoreEl.textContent = score;
    comboEl.textContent = `x${combo}`;
    levelEl.textContent = `${lvl.level} / ${LEVELS.length}`;
    repairsEl.textContent = `${levelRepairs} / ${lvl.targetRepairs}`;
    livesEl.textContent = "♥".repeat(Math.max(0, lives)) || "✕";
  }

  function resetGame() {
    score = 0;
    combo = 1;
    currentLevelIdx = 0;
    levelRepairs = 0;
    lives = 3;
    spawnTimer = 0.6;
    player.x = 450;
    player.y = 270;
    player.targetX = null;
    player.targetY = null;
    player.repairingStation = null;
    stations.forEach((s) => (s.job = null));
    particles.length = 0;
    floatingTexts.length = 0;
    selectTool("wrench");
    updateHUD();
  }

  function spawnJob() {
    const empty = stations.filter((s) => !s.job);
    if (empty.length === 0) return;
    const lvl = LEVELS[currentLevelIdx];
    const station = empty[Math.floor(Math.random() * empty.length)];
    const device = DEVICES[Math.floor(Math.random() * DEVICES.length)];
    const tool = TOOL_KEYS[Math.floor(Math.random() * TOOL_KEYS.length)];

    station.job = {
      device,
      tool,
      timeLeft: lvl.maxTime,
      maxTime: lvl.maxTime,
      progress: 0,
      repairTime: lvl.repairTime,
    };
    playTone(340, 0.07, "sine", 0.05);
  }

  function startGame() {
    resetGame();
    state = "playing";
    overlay.classList.add("hidden");
    finalScoreText.classList.add("hidden");
    pauseBtn.textContent = "⏸ Pause";
    spawnJob();
  }

  function endGame(won = false) {
    state = "gameover";
    if (won) {
      overlayTitle.textContent = "SHIFT COMPLETE!";
      overlayDesc.textContent = "You cleared all 3 levels and kept the workshop running!";
      playTone(980, 0.25, "triangle", 0.1);
    } else {
      overlayTitle.textContent = "SHIFT OVER!";
      overlayDesc.textContent = "The workshop overheated. Ready for another shift?";
      playTone(150, 0.35, "sawtooth", 0.1);
    }
    finalScoreText.textContent = `Final Score: ${score}  •  Level ${LEVELS[currentLevelIdx].level} / ${LEVELS.length}`;
    finalScoreText.classList.remove("hidden");
    startBtn.textContent = "PLAY AGAIN";
    overlay.classList.remove("hidden");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pauseBtn.textContent = "▶ Resume";
    } else if (state === "paused") {
      state = "playing";
      pauseBtn.textContent = "⏸ Pause";
    }
  }

  function getNearestStation(x, y, maxDist = 95) {
    let best = null;
    let bestDist = maxDist;
    for (const s of stations) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  function update(dt) {
    if (state !== "playing") return;

    // Spawn jobs
    const lvl = LEVELS[currentLevelIdx];
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnJob();
      spawnTimer = lvl.spawnInterval;
    }

    // Player movement (keyboard overrides click target)
    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      player.targetX = null;
      player.targetY = null;
      const len = Math.hypot(dx, dy);
      player.x += (dx / len) * player.speed * dt;
      player.y += (dy / len) * player.speed * dt;
    } else if (player.targetX !== null && player.targetY !== null) {
      const tx = player.targetX - player.x;
      const ty = player.targetY - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        player.x += (tx / dist) * player.speed * dt;
        player.y += (ty / dist) * player.speed * dt;
      } else {
        player.x = player.targetX;
        player.y = player.targetY;
        player.targetX = null;
        player.targetY = null;
      }
    }

    // Keep player inside arena
    player.x = Math.max(30, Math.min(canvas.width - 30, player.x));
    player.y = Math.max(30, Math.min(canvas.height - 30, player.y));

    // Check repairing
    const nearStation = getNearestStation(player.x, player.y, 95);
    const isHoldingRepair = keys.has("Space") || keys.has("KeyE") || player.repairingStation === nearStation;

    if (nearStation && nearStation.job && isHoldingRepair) {
      const job = nearStation.job;
      if (job.tool === selectedTool) {
        job.progress += dt / job.repairTime;
        sparkTick += dt;
        if (sparkTick > 0.08) {
          sparkTick = 0;
          spawnParticles(nearStation.x, nearStation.y - 10, TOOLS[selectedTool].color, 4);
          playTone(680 + Math.random() * 160, 0.04, "square", 0.03);
        }

        if (job.progress >= 1) {
          const pts = 100 * combo;
          score += pts;
          combo = Math.min(8, combo + 1);
          levelRepairs += 1;
          spawnParticles(nearStation.x, nearStation.y, "#22c55e", 18);
          addFloatingText(nearStation.x, nearStation.y - 40, `+${pts}`, "#22c55e");
          nearStation.job = null;
          player.repairingStation = null;
          playTone(880, 0.12, "triangle", 0.09);

          if (levelRepairs >= LEVELS[currentLevelIdx].targetRepairs) {
            if (currentLevelIdx < LEVELS.length - 1) {
              currentLevelIdx += 1;
              levelRepairs = 0;
              lives = Math.min(3, lives + 1);
              addFloatingText(canvas.width / 2, canvas.height / 2 - 20, `LEVEL ${LEVELS[currentLevelIdx].level}!`, "#38bdf8");
              playTone(1046, 0.18, "triangle", 0.1);
            } else {
              updateHUD();
              endGame(true);
              return;
            }
          }
          updateHUD();
        }
      } else {
        // Wrong tool feedback
        sparkTick += dt;
        if (sparkTick > 0.25) {
          sparkTick = 0;
          addFloatingText(nearStation.x, nearStation.y - 45, `Need ${TOOLS[job.tool].icon}!`, "#f59e0b");
          playTone(190, 0.08, "sawtooth", 0.05);
        }
      }
    }

    // Update station timers
    for (const s of stations) {
      if (!s.job) continue;
      s.job.timeLeft -= dt;
      if (s.job.timeLeft <= 0) {
        s.job = null;
        lives -= 1;
        combo = 1;
        spawnParticles(s.x, s.y, "#ef4444", 20);
        addFloatingText(s.x, s.y - 35, "OVERHEAT!", "#ef4444");
        playTone(140, 0.22, "sawtooth", 0.1);
        updateHUD();
        if (lives <= 0) {
          endGame();
          return;
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  function drawGrid() {
    ctx.strokeStyle = "#141c27";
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
  }

  function drawStations() {
    for (const s of stations) {
      const left = s.x - s.w / 2;
      const top = s.y - s.h / 2;

      // Bench base
      ctx.fillStyle = "#161f2c";
      ctx.strokeStyle = s.job ? TOOLS[s.job.tool].color : "#293548";
      ctx.lineWidth = s.job ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(left, top, s.w, s.h, 12);
      ctx.fill();
      ctx.stroke();

      if (!s.job) {
        ctx.fillStyle = "#475569";
        ctx.font = "600 12px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`BAY ${s.id + 1} • READY`, s.x, s.y + 4);
        continue;
      }

      const job = s.job;
      const ratio = Math.max(0, job.timeLeft / job.maxTime);

      // Device icon
      ctx.font = "30px Segoe UI Emoji, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(job.device.icon, s.x - 24, s.y + 6);

      // Required tool badge
      ctx.fillStyle = "#0b111a";
      ctx.beginPath();
      ctx.arc(s.x + 28, s.y - 4, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = TOOLS[job.tool].color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = "20px Segoe UI Emoji, sans-serif";
      ctx.fillText(TOOLS[job.tool].icon, s.x + 28, s.y + 3);

      // Patience timer bar
      const barW = s.w - 24;
      ctx.fillStyle = "#0b111a";
      ctx.fillRect(left + 12, top + s.h - 18, barW, 8);
      ctx.fillStyle = ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#f59e0b" : "#ef4444";
      ctx.fillRect(left + 12, top + s.h - 18, barW * ratio, 8);

      // Repair progress bar (top)
      if (job.progress > 0) {
        ctx.fillStyle = "#0b111a";
        ctx.fillRect(left + 12, top + 10, barW, 6);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(left + 12, top + 10, barW * Math.min(1, job.progress), 6);
      }
    }
  }

  function drawPlayer() {
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 18, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bot body
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = TOOLS[selectedTool].color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Held tool icon
    ctx.font = "20px Segoe UI Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(TOOLS[selectedTool].icon, player.x, player.y + 7);
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = "700 15px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    if (state === "paused") {
      ctx.fillStyle = "rgba(9, 13, 19, 0.65)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#e6edf3";
      ctx.font = "800 32px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawStations();
    drawPlayer();
    drawEffects();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input listeners
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Digit1") selectTool("wrench");
    if (e.code === "Digit2") selectTool("welder");
    if (e.code === "Digit3") selectTool("circuit");
    if (e.code === "KeyP") togglePause();
    if (e.code === "Space" && state === "playing") e.preventDefault();
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("click", (e) => {
    if (state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const clickedStation = getNearestStation(cx, cy, 85);
    if (clickedStation) {
      player.targetX = clickedStation.x;
      player.targetY = clickedStation.y + 62;
      player.repairingStation = clickedStation;
    } else {
      player.targetX = cx;
      player.targetY = cy;
      player.repairingStation = null;
    }
  });

  toolButtons.forEach((btn) => {
    btn.addEventListener("click", () => selectTool(btn.dataset.tool));
  });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  });

  requestAnimationFrame(loop);
})();
