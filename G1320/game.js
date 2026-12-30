(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const retryBtn = document.getElementById("retryBtn");
  const muteBtn = document.getElementById("muteBtn");

  const cycleEl = document.getElementById("cycleValue");
  const scoreEl = document.getElementById("scoreValue");
  const inBandEl = document.getElementById("inBandValue");
  const bladderEl = document.getElementById("bladderValue");

  const W = canvas.width;
  const H = canvas.height;
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LEVEL_CONFIGS = {
    1: {
      inBandGoal: 12,
      coolRateBase: 2.6,
      bladderRechargeTime: 2.2,
      requireIndirectOnly: false,
      lockCycle: 6.0,
    },
    2: {
      inBandGoal: 16,
      coolRateBase: 3.1,
      bladderRechargeTime: 1.85,
      requireIndirectOnly: true,
      lockCycle: 6.0,
    },
  };

  const state = {
    level: 1,
    running: false,
    gameOver: false,
    completed: false,
    score: 0,
    cycle: 1,
    elapsed: 0,
    inBandTime: 0,
    inBandGoal: 12,
    coolRateBase: 2.6,
    bladderRechargeTime: 2.2,
    lastTime: 0,
    muted: false,
    audioCtx: null,
    warningCooldown: 0,
    maxBladders: 3,
    bladdersAvailable: 3,
    bladderRecharge: 0,
    dragStart: null,
    dragCurrent: null,
    activeBladderIndex: -1,
    selectedBellowsIndex: 0,
    heldKeys: new Set(),
    firstSuccess: false,
    pulses: [],
    particles: [],
    hearths: [],
    bellows: [],
    bumpers: [],
    locks: [],
    bladders: [],
  };

  function initLevel() {
    const isLevel2 = state.level === 2;
    const cfg = LEVEL_CONFIGS[state.level] || LEVEL_CONFIGS[1];
    state.score = 0;
    state.cycle = state.level;
    state.elapsed = 0;
    state.inBandTime = 0;
    state.inBandGoal = cfg.inBandGoal;
    state.coolRateBase = cfg.coolRateBase;
    state.bladderRechargeTime = cfg.bladderRechargeTime;
    state.completed = false;
    state.bladdersAvailable = state.maxBladders;
    state.bladderRecharge = 0;
    state.pulses = [];
    state.particles = [];
    state.dragStart = null;
    state.dragCurrent = null;
    state.activeBladderIndex = -1;
    state.selectedBellowsIndex = 0;
    state.heldKeys.clear();
    state.firstSuccess = isLevel2;

    // Three linked forge hearths on the right side
    state.hearths = [
      { id: 0, x: 865, y: 130, r: 28, shape: "circle", state: "idle", temp: 82, maxTemp: 100, resetTemp: 82, label: "NORTH HEARTH" },
      { id: 1, x: 865, y: 270, r: 28, shape: "circle", state: "idle", temp: 82, maxTemp: 100, resetTemp: 82, label: "CORE HEARTH" },
      { id: 2, x: 865, y: 410, r: 28, shape: "circle", state: "idle", temp: 82, maxTemp: 100, resetTemp: 82, label: "SOUTH HEARTH" },
    ];

    // Confluent-canal bellows arrays feeding the hearths
    state.bellows = [
      { id: 0, x: 720, y: 130, r: 26, shape: "circle", state: "idle", compression: 0, resetCompression: 0, feedback: null, feedbackTimer: 0, hearthIds: [0, 1] },
      { id: 1, x: 720, y: 270, r: 26, shape: "circle", state: "idle", compression: 0, resetCompression: 0, feedback: null, feedbackTimer: 0, hearthIds: [0, 1, 2] },
      { id: 2, x: 720, y: 410, r: 26, shape: "circle", state: "idle", compression: 0, resetCompression: 0, feedback: null, feedbackTimer: 0, hearthIds: [1, 2] },
    ];

    // Air bladders on the left side
    state.bladders = [
      { id: 0, x: 95, y: 145, r: 24, shape: "circle", state: "idle", resetState: "idle" },
      { id: 1, x: 95, y: 270, r: 24, shape: "circle", state: "idle", resetState: "idle" },
      { id: 2, x: 95, y: 395, r: 24, shape: "circle", state: "idle", resetState: "idle" },
    ];

    // Angled bumper walls for indirect rebounds
    if (isLevel2) {
      state.bumpers = [
        { id: 0, x1: 240, y1: 68, x2: 355, y2: 128, shape: "segment", state: "idle", resetState: "idle" },
        { id: 1, x1: 240, y1: 472, x2: 355, y2: 412, shape: "segment", state: "idle", resetState: "idle" },
        { id: 2, x1: 430, y1: 185, x2: 535, y2: 130, shape: "segment", state: "idle", resetState: "idle" },
        { id: 3, x1: 430, y1: 355, x2: 535, y2: 410, shape: "segment", state: "idle", resetState: "idle" },
        { id: 4, x1: 330, y1: 270, x2: 435, y2: 270, shape: "segment", state: "idle", resetState: "idle" },
      ];
      state.locks = [
        { x: 295, y: 190, w: 18, h: 58, baseY: 190, amp: 44, speed: 1.5, phase: 0, cycleTimer: 0, hazardState: "recovery" },
        { x: 565, y: 270, w: 18, h: 68, baseY: 270, amp: 95, speed: 1.9, phase: 1.4, cycleTimer: 2.0, hazardState: "recovery" },
      ];
    } else {
      state.bumpers = [
        { id: 0, x1: 280, y1: 70, x2: 390, y2: 138, shape: "segment", state: "idle", resetState: "idle" },
        { id: 1, x1: 280, y1: 470, x2: 390, y2: 402, shape: "segment", state: "idle", resetState: "idle" },
        { id: 2, x1: 470, y1: 210, x2: 560, y2: 155, shape: "segment", state: "idle", resetState: "idle" },
        { id: 3, x1: 470, y1: 330, x2: 560, y2: 385, shape: "segment", state: "idle", resetState: "idle" },
        { id: 4, x1: 350, y1: 270, x2: 430, y2: 228, shape: "segment", state: "idle", resetState: "idle" },
        { id: 5, x1: 350, y1: 270, x2: 430, y2: 312, shape: "segment", state: "idle", resetState: "idle" },
      ];
      // Guided starter stage: keep later silted floodgate lock hazards inactive
      state.locks = [];
    }

    updateHud();
  }

  function updateHud() {
    if (state.completed || state.gameOver) return;
    cycleEl.textContent = String(state.cycle);
    scoreEl.textContent = String(Math.floor(state.score));
    inBandEl.textContent = `${Math.min(state.inBandGoal, state.inBandTime).toFixed(1)} / ${state.inBandGoal}s`;
    bladderEl.textContent = `${state.bladdersAvailable} / ${state.maxBladders}`;
  }

  function ensureAudio() {
    if (!state.audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      state.audioCtx = new Ctx();
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      state.audioCtx.resume();
    }
  }

  function playCue(type) {
    if (state.muted) return;
    ensureAudio();
    const ctxAudio = state.audioCtx;
    if (!ctxAudio) return;

    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.connect(gain);
    gain.connect(ctxAudio.destination);

    if (type === "valid") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.11);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === "warning") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "complete") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  function toggleMute() {
    state.muted = !state.muted;
    muteBtn.textContent = state.muted ? "SOUND: OFF" : "SOUND: ON";
  }

  function spawnParticles(x, y, color, count = 10) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        color,
        r: 2 + Math.random() * 2.5,
      });
    }
  }

  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  function selectBellows(index) {
    if (index < 0 || index >= state.bellows.length) return;
    state.selectedBellowsIndex = index;
  }

  function pumpBellows(index, boost = 16, scoreGain = 50) {
    const bel = state.bellows[index];
    if (!bel) return;
    if (LEVEL_CONFIGS[state.level]?.requireIndirectOnly) {
      bel.feedback = "invalid";
      bel.feedbackTimer = 0.45;
      spawnParticles(bel.x, bel.y, "#ef4444", 6);
      return;
    }
    bel.compression = 1;
    bel.feedback = "success";
    bel.feedbackTimer = 0.45;
    state.firstSuccess = true;
    playCue("valid");
    for (const hid of bel.hearthIds) {
      const hearth = state.hearths[hid];
      hearth.temp = Math.min(hearth.maxTemp, hearth.temp + boost);
    }
    state.score += scoreGain;
    spawnParticles(bel.x, bel.y, "#f59e0b", 12);
    updateHud();
  }

  canvas.addEventListener("mousedown", (e) => {
    if (!state.running || state.gameOver) return;
    const pos = getCanvasPos(e);

    // Direct pointer click on a confluent-canal bellows
    for (let i = 0; i < state.bellows.length; i++) {
      const bel = state.bellows[i];
      const dx = pos.x - bel.x;
      const dy = pos.y - bel.y;
      if (dx * dx + dy * dy <= bel.r * bel.r) {
        selectBellows(i);
        pumpBellows(i);
        return;
      }
    }

    if (state.bladdersAvailable <= 0) return;
    for (let i = 0; i < state.bladders.length; i++) {
      const b = state.bladders[i];
      const dx = pos.x - b.x;
      const dy = pos.y - b.y;
      if (dx * dx + dy * dy <= (b.r + 14) * (b.r + 14)) {
        state.activeBladderIndex = i;
        b.state = "selected";
        state.dragStart = { x: b.x, y: b.y };
        state.dragCurrent = pos;
        break;
      }
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (!state.dragStart) return;
    state.dragCurrent = getCanvasPos(e);
  });

  window.addEventListener("mouseup", () => {
    if (!state.dragStart || !state.dragCurrent) return;
    const dx = state.dragCurrent.x - state.dragStart.x;
    const dy = state.dragCurrent.y - state.dragStart.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 14 && state.bladdersAvailable > 0) {
      const speed = Math.min(480, Math.max(220, dist * 3.1));
      const nx = dx / dist;
      const ny = dy / dist;
      state.pulses.push({
        x: state.dragStart.x,
        y: state.dragStart.y,
        vx: nx * speed,
        vy: ny * speed,
        r: 9,
        rebounds: 0,
        credited: false,
        life: 6.5,
      });
      state.bladdersAvailable -= 1;
      if (state.activeBladderIndex >= 0) {
        state.bladders[state.activeBladderIndex].state = "completed";
      }
      spawnParticles(state.dragStart.x, state.dragStart.y, "#2dd4bf", 8);
      updateHud();
    } else if (state.activeBladderIndex >= 0) {
      state.bladders[state.activeBladderIndex].state = "idle";
    }

    state.dragStart = null;
    state.dragCurrent = null;
    state.activeBladderIndex = -1;
    state.selectedBellowsIndex = 0;
    state.heldKeys.clear();
    state.firstSuccess = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "KeyR") {
      startGame();
      return;
    }
    if (e.code === "KeyM") {
      toggleMute();
      return;
    }
    if (!state.running || state.gameOver || state.completed) return;
    state.heldKeys.add(e.code);

    if (e.code === "Digit1") selectBellows(0);
    else if (e.code === "Digit2") selectBellows(1);
    else if (e.code === "Digit3") selectBellows(2);
    else if (e.code === "ArrowUp" || e.code === "KeyW") {
      selectBellows((state.selectedBellowsIndex + state.bellows.length - 1) % state.bellows.length);
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      selectBellows((state.selectedBellowsIndex + 1) % state.bellows.length);
    } else if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      pumpBellows(state.selectedBellowsIndex);
    }
  });

  window.addEventListener("keyup", (e) => {
    state.heldKeys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    state.heldKeys.clear();
    state.dragStart = null;
    state.dragCurrent = null;
    if (state.activeBladderIndex >= 0 && state.bladders[state.activeBladderIndex]) {
      state.bladders[state.activeBladderIndex].state = "idle";
    }
    state.activeBladderIndex = -1;
  });

  function reflectOffSegment(pulse, seg) {
    const sx = seg.x2 - seg.x1;
    const sy = seg.y2 - seg.y1;
    const lenSq = sx * sx + sy * sy;
    if (lenSq === 0) return false;

    const t = Math.max(0, Math.min(1, ((pulse.x - seg.x1) * sx + (pulse.y - seg.y1) * sy) / lenSq));
    const cx = seg.x1 + t * sx;
    const cy = seg.y1 + t * sy;
    const dx = pulse.x - cx;
    const dy = pulse.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist <= pulse.r + 4) {
      const nx = dist > 0.0001 ? dx / dist : -sy / Math.sqrt(lenSq);
      const ny = dist > 0.0001 ? dy / dist : sx / Math.sqrt(lenSq);
      const dot = pulse.vx * nx + pulse.vy * ny;
      if (dot < 0) {
        pulse.vx -= 2 * dot * nx;
        pulse.vy -= 2 * dot * ny;
        pulse.x = cx + nx * (pulse.r + 5);
        pulse.y = cy + ny * (pulse.r + 5);
        pulse.rebounds += 1;
        seg.state = "completed";
        spawnParticles(cx, cy, "#fbbf24", 10);
        return true;
      }
    }
    return false;
  }

  function update(dt) {
    state.elapsed += dt;
    state.cycle = 1 + Math.floor(state.elapsed / 18);

    // Recharge bladders
    if (state.bladdersAvailable < state.maxBladders) {
      state.bladderRecharge += dt;
      if (state.bladderRecharge >= state.bladderRechargeTime) {
        state.bladderRecharge = 0;
        state.bladdersAvailable += 1;
        for (const b of state.bladders) {
          if (b.state === "completed") b.state = "idle";
        }
      }
    }

    // Move silted floodgate locks and update warning -> active -> recovery cycle (6.0s total)
    for (const lock of state.locks) {
      lock.y = lock.baseY + Math.sin(state.elapsed * lock.speed + lock.phase) * lock.amp;
      lock.cycleTimer = (lock.cycleTimer + dt) % 6.0;
      if (lock.cycleTimer < 2.0) {
        lock.hazardState = "recovery";
      } else if (lock.cycleTimer < 3.5) {
        lock.hazardState = "warning";
      } else {
        lock.hazardState = "active";
      }
    }

    // Cool hearths over time; linked hearths equalize slightly
    const coolRate = 2.6 + (state.cycle - 1) * 0.45;
    // Cool hearths over time
    if (state.warningCooldown > 0) state.warningCooldown = Math.max(0, state.warningCooldown - dt);
    const coolRate = state.coolRateBase + (state.cycle - state.level) * 0.4;
    for (const h of state.hearths) {
      h.temp = Math.max(0, h.temp - coolRate * dt);
      if (h.temp > 0 && h.temp < 30 && state.warningCooldown === 0) {
        state.warningCooldown = 1.8;
        playCue("warning");
      }
      if (h.temp <= 0) {
        triggerGameOver(`${h.label} went cold!`);
        return;
      }
    }

    // Transfer a fraction of heat between linked neighbour hearths (0 <-> 1 <-> 2)
    const transferRate = 0.18;
    const deltas = [0, 0, 0];
    for (let i = 0; i < state.hearths.length - 1; i++) {
      const diff = state.hearths[i].temp - state.hearths[i + 1].temp;
      const flow = diff * transferRate * dt;
      deltas[i] -= flow;
      deltas[i + 1] += flow;
    }
    for (let i = 0; i < state.hearths.length; i++) {
      const h = state.hearths[i];
      h.temp = Math.max(0, Math.min(h.maxTemp, h.temp + deltas[i]));
      h.state = h.temp >= 65 && h.temp <= 95 ? "completed" : "idle";
    }

    // Track simultaneous in-band time (all 3 hearths within 65°–95°)
    if (state.hearths.every((h) => h.temp >= 65 && h.temp <= 95)) {
      state.inBandTime += dt;
      if (state.inBandTime >= state.inBandGoal) {
        state.inBandTime = state.inBandGoal;
        updateHud();
        triggerLevelComplete();
        return;
      }
    }

    // Decay bellows compression visual and feedback timer
    for (const bel of state.bellows) {
      bel.compression = Math.max(0, bel.compression - dt * 2.5);
      if (bel.feedbackTimer > 0) {
        bel.feedbackTimer = Math.max(0, bel.feedbackTimer - dt);
        if (bel.feedbackTimer === 0) bel.feedback = null;
      }
      const allStoked = bel.hearthIds.every((id) => state.hearths[id].temp >= 90);
      bel.state = bel.compression > 0.15 ? "selected" : allStoked ? "completed" : "idle";
    }

    // Update pulses
    for (let i = state.pulses.length - 1; i >= 0; i--) {
      const p = state.pulses[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.pulses.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Canal top/bottom bounds
      if (p.y - p.r < 36) {
        p.y = 36 + p.r;
        p.vy = Math.abs(p.vy);
      } else if (p.y + p.r > H - 36) {
        p.y = H - 36 - p.r;
        p.vy = -Math.abs(p.vy);
      }

      if (p.x < 20 || p.x > W - 20) {
        state.pulses.splice(i, 1);
        continue;
      }

      // Angled bumper walls
      for (const b of state.bumpers) {
        reflectOffSegment(p, b);
      }

      // Silted floodgate locks (only clog pulses during active interval)
      let clogged = false;
      for (const lock of state.locks) {
        if (lock.hazardState !== "active") continue;
        if (
          p.x + p.r > lock.x - lock.w / 2 &&
          p.x - p.r < lock.x + lock.w / 2 &&
          p.y + p.r > lock.y - lock.h / 2 &&
          p.y - p.r < lock.y + lock.h / 2
        ) {
          clogged = true;
          spawnParticles(p.x, p.y, "#78716c", 14);
          break;
        }
      }
      if (clogged) {
        state.pulses.splice(i, 1);
        continue;
      }

      // Confluent-canal bellows arrays (indirect rebounds only, prevent double credit)
      for (const bel of state.bellows) {
        const dist = Math.hypot(p.x - bel.x, p.y - bel.y);
        if (dist <= p.r + bel.r && !p.credited) {
          p.credited = true;
          if (p.rebounds >= 1) {
            bel.compression = 1;
            bel.feedback = "success";
            bel.feedbackTimer = 0.45;
            state.firstSuccess = true;
            const boost = 22 + Math.min(18, (p.rebounds - 1) * 8);
            for (const hid of bel.hearthIds) {
              const hearth = state.hearths[hid];
              hearth.temp = Math.min(hearth.maxTemp, hearth.temp + boost);
            }
            state.score += 100 * p.rebounds;
            playCue("valid");
            spawnParticles(bel.x, bel.y, "#f59e0b", 16);
          } else {
            // Direct hit without rebound fizzles
            bel.feedback = "invalid";
            bel.feedbackTimer = 0.45;
            spawnParticles(bel.x, bel.y, "#ef4444", 8);
          }
          state.pulses.splice(i, 1);
          break;
        }
      }
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    state.score += dt * 10;
    updateHud();
  }

  function triggerLevelComplete() {
    if (state.completed || state.gameOver) return;
    state.running = false;
    state.completed = true;
    playCue("complete");
    if (state.level === 1) {
      overlayTitle.textContent = "LEVEL 1 COMPLETE";
      overlayDesc.innerHTML = `All three linked hearths sustained in-band for <strong>${state.inBandGoal}s</strong>!<br/>Score: <strong>${Math.floor(state.score)}</strong>`;
      startBtn.textContent = "NEXT: LEVEL 2";
    } else {
      overlayTitle.textContent = "LEVEL 2 COMPLETE";
      overlayDesc.innerHTML = `Split-lane dual-target forge sustained for <strong>${state.inBandGoal}s</strong>!<br/>Score: <strong>${Math.floor(state.score)}</strong>`;
      startBtn.textContent = "PLAY AGAIN";
    }
    overlay.classList.remove("hidden");
  }

  function triggerGameOver(reason) {
    if (state.completed || state.gameOver) return;
    state.running = false;
    state.gameOver = true;
    overlayTitle.textContent = "FORGE EXTINGUISHED";
    overlayDesc.innerHTML = `${reason}<br/>Final Score: <strong>${Math.floor(state.score)}</strong> &bull; Level <strong>${state.level}</strong>`;
    startBtn.textContent = `RETRY LEVEL ${state.level}`;
    overlay.classList.remove("hidden");
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Low-contrast braided delta aqueducts background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#071014");
    bgGrad.addColorStop(0.5, "#0a171d");
    bgGrad.addColorStop(1, "#071014");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle delta stonework grid
    ctx.strokeStyle = "rgba(31, 59, 71, 0.22)";
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 36);
      ctx.lineTo(x, H - 36);
      ctx.stroke();
    }

    // Calm braided water channels
    ctx.strokeStyle = "rgba(20, 83, 95, 0.28)";
    ctx.lineWidth = 34;
    ctx.lineCap = "round";
    for (const y of [135, 270, 405]) {
      ctx.beginPath();
      ctx.moveTo(70, y);
      ctx.bezierCurveTo(260, y + 32, 480, y - 32, 740, y);
      ctx.stroke();
    }

    // Subtle animated water current lines (respects reduced motion)
    ctx.strokeStyle = "rgba(45, 212, 191, 0.08)";
    ctx.lineWidth = 2;
    const flowOffset = prefersReducedMotion ? 0 : (state.elapsed * 24) % 80;
    for (const y of [135, 270, 405]) {
      for (let x = 90 + flowOffset; x < 700; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 26, y);
        ctx.stroke();
      }
    }

    // Canal borders
    ctx.strokeStyle = "#1f3b47";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20, 36);
    ctx.lineTo(W - 20, 36);
    ctx.moveTo(20, H - 36);
    ctx.lineTo(W - 20, H - 36);
    ctx.stroke();

    // Linked pipe lines from bellows to hearths
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 5;
    for (const bel of state.bellows) {
      for (const hid of bel.hearthIds) {
        const h = state.hearths[hid];
        ctx.beginPath();
        ctx.moveTo(bel.x + 20, bel.y);
        ctx.lineTo(h.x - 28, h.y);
        ctx.stroke();
      }
    }

    // Angled bumper walls (idle / selected / completed)
    for (const b of state.bumpers) {
      ctx.strokeStyle =
        b.state === "completed" ? "#34d399" : b.state === "selected" ? "#fef08a" : "#f59e0b";
      ctx.lineWidth = b.state === "selected" ? 10 : 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }

    // Silted floodgate locks (recovery / warning / active)
    for (const lock of state.locks) {
      if (lock.hazardState === "recovery") {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(lock.x - lock.w / 2, lock.y - lock.h / 2, lock.w, lock.h);
        ctx.setLineDash([]);
      } else if (lock.hazardState === "warning") {
        ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.fillRect(lock.x - lock.w / 2, lock.y - lock.h / 2, lock.w, lock.h);
        ctx.strokeRect(lock.x - lock.w / 2, lock.y - lock.h / 2, lock.w, lock.h);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "#57534e";
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2.5;
        ctx.fillRect(lock.x - lock.w / 2, lock.y - lock.h / 2, lock.w, lock.h);
        ctx.strokeRect(lock.x - lock.w / 2, lock.y - lock.h / 2, lock.w, lock.h);
      }
    }

    // Air bladders (idle / selected / completed)
    for (let i = 0; i < state.bladders.length; i++) {
      const b = state.bladders[i];
      if (b.state === "selected") {
        ctx.strokeStyle = "rgba(94, 234, 212, 0.55)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle =
        b.state === "completed" || state.bladdersAvailable <= 0
          ? "#1e293b"
          : b.state === "selected"
          ? "#14b8a6"
          : "#0f766e";
      ctx.strokeStyle = b.state === "selected" ? "#99f6e4" : "#2dd4bf";
      ctx.lineWidth = b.state === "selected" ? 4 : 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.state === "completed" ? "#94a3b8" : "#ccfbf1";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.state === "completed" ? "WAIT" : "AIR", b.x, b.y + 4);
    }

    // Aiming line
    if (state.dragStart && state.dragCurrent) {
      ctx.strokeStyle = "rgba(45, 212, 191, 0.8)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(state.dragStart.x, state.dragStart.y);
      ctx.lineTo(state.dragCurrent.x, state.dragCurrent.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Confluent-canal bellows arrays (idle / selected / completed + success/invalid cue)
    for (let i = 0; i < state.bellows.length; i++) {
      const bel = state.bellows[i];
      const isSelected = i === state.selectedBellowsIndex;
      const scale = prefersReducedMotion ? 1 : 1 - bel.compression * 0.22;
      if (bel.feedback === "success") {
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(bel.x, bel.y, bel.r + 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (bel.feedback === "invalid") {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(bel.x, bel.y, bel.r + 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isSelected) {
        ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bel.x, bel.y, bel.r + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle =
        bel.state === "selected" ? "#d97706" : bel.state === "completed" ? "#065f46" : "#b45309";
      ctx.strokeStyle =
        bel.state === "selected" ? "#fef08a" : bel.state === "completed" ? "#34d399" : "#fbbf24";
      ctx.lineWidth = bel.state === "selected" ? 4 : 3;
      ctx.beginPath();
      ctx.arc(bel.x, bel.y, bel.r * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`BELLOWS ${i + 1}`, bel.x, bel.y + 4);
    }

    // Linked hearths (idle / completed)
    for (const h of state.hearths) {
      const ratio = h.temp / h.maxTemp;
      const color =
        h.state === "completed"
          ? "#34d399"
          : ratio > 0.5
          ? "#f59e0b"
          : ratio > 0.25
          ? "#ef4444"
          : "#dc2626";
      ctx.fillStyle = "#1c1917";
      ctx.strokeStyle = color;
      ctx.lineWidth = h.state === "completed" ? 4 : 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.ceil(h.temp)}°`, h.x, h.y + 5);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px Segoe UI, sans-serif";
      ctx.fillText(h.label, h.x, h.y + 44);
    }

    // Air pulses
    for (const p of state.pulses) {
      ctx.fillStyle = p.rebounds >= 1 ? "#fbbf24" : "#2dd4bf";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Guided starter hint (removed after first successful indirect hit)
    if (state.running && !state.firstSuccess) {
      ctx.fillStyle = "rgba(12, 26, 33, 0.88)";
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 1.5;
      ctx.fillRect(150, 48, 430, 32);
      ctx.strokeRect(150, 48, 430, 32);

      ctx.fillStyle = "#e6f1f5";
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Drag from an AIR bladder \u2192 bank off an amber bumper \u2192 hit BELLOWS",
        365,
        68
      );
    }

    ctx.globalAlpha = 1;
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    if (state.running && !state.gameOver) {
      update(dt);
    }
    draw();
    requestAnimationFrame(loop);
  }

  function startGame() {
    initLevel();
    state.running = true;
    state.gameOver = false;
    state.completed = false;
    overlay.classList.add("hidden");
    updateHud();
  }

  startBtn.addEventListener("click", () => {
    if (state.completed) {
      state.level = state.level === 1 ? 2 : 1;
    }
    startGame();
  });
  retryBtn.addEventListener("click", startGame);
  muteBtn.addEventListener("click", toggleMute);

  initLevel();
  requestAnimationFrame(loop);
})();
