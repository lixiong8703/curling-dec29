// Hammer House Curling — game state machine and main loop.
// Eight ends, eight stones a side, hammer to the team that did not score.
// You play EMBER against the GOLD skip, or switch to two-player with T.
import { W, H, SHEET, HOUSE, TEAMS, RULES, clamp } from './config.js';
import { makeStone, deliver, stepStones, anyMoving, applyHogRule, speedOf } from './physics.js';
import { scoreEnd, shotStone } from './scoring.js';
import { chooseShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { Input } from './input.js';
import { drawArena, drawSheet, drawBrushTrails } from './sheet.js';
import {
  drawStone, drawSweepers, drawThrower, drawSkip, drawHUD, drawAimGuide,
  drawBottomBar, drawBanner, drawTitle, drawGameOver, drawHelp, drawPaused,
} from './render.js';
import { setupShot } from './shots.js';
import { mulberry32 } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const rng = mulberry32(Number(params.get('seed')) || 987654321);
const audio = new RinkAudio();

const g = {
  phase: 'title', mode: 'ai', shotMode: false,
  stones: [], trails: [], particles: [],
  scores: [0, 0], thrown: [0, 0], end: 1, hammer: 0, turnTeam: 1,
  aim: { angle: 0, power: 0, spin: 0.8, charging: false },
  delivered: null, aiPlan: null, counting: new Set(),
  banner: null, bannerUntil: 0, hint: '', sweeping: false, canSweep: false,
  paused: false, help: false, winner: -1, time: 0, timer: 0, trailClock: 0,
  lastSpin: 0.8, keyboardAim: false, lastMouse: { x: -1, y: -1 }, pressGuard: false,
};

const isHuman = (team) => g.mode === '2p' || team === 0;
const firstTeam = () => 1 - g.hammer;

function setHint(text) {
  if (g.hint !== text) { g.hint = text; statusEl.textContent = text; }
}
function showBanner(title, sub, seconds = 2.2) {
  g.banner = { title, sub };
  g.bannerUntil = g.time + seconds;
}

function newMatch() {
  g.scores = [0, 0];
  g.end = 1;
  g.hammer = 0; // EMBER throws last in the first end
  g.winner = -1;
  startEnd();
}

function startEnd() {
  g.stones = [];
  g.trails = [];
  g.thrown = [0, 0];
  g.counting = new Set();
  g.delivered = null;
  showBanner(
    g.end > RULES.ends ? `Extra End` : `End ${g.end} of ${RULES.ends}`,
    `${TEAMS[g.hammer].name} has the hammer — ${TEAMS[firstTeam()].name} throws first`,
    2.0,
  );
  nextTurn();
}

function nextTurn() {
  const thrownTotal = g.thrown[0] + g.thrown[1];
  if (thrownTotal >= RULES.stonesPerEnd * 2) return tallyEnd();
  g.turnTeam = thrownTotal % 2 === 0 ? firstTeam() : g.hammer;
  g.counting = new Set();
  const stoneNo = g.thrown[g.turnTeam] + 1;
  const hammerNote = stoneNo === RULES.stonesPerEnd && g.turnTeam === g.hammer ? ' — the hammer!' : '';
  if (isHuman(g.turnTeam)) {
    g.phase = 'aim';
    g.aim = { angle: Math.atan2(HOUSE.y - SHEET.centerY, HOUSE.x - SHEET.hackX), power: 0, spin: g.lastSpin, charging: false };
    setHint(`${TEAMS[g.turnTeam].name} stone ${stoneNo} of ${RULES.stonesPerEnd}${hammerNote} — aim, then hold & release`);
  } else {
    g.phase = 'aiAim';
    g.timer = 1.0;
    g.aiPlan = chooseShot({
      stones: g.stones, team: g.turnTeam,
      stonesLeft: RULES.stonesPerEnd - g.thrown[g.turnTeam],
      oppLeft: RULES.stonesPerEnd - g.thrown[1 - g.turnTeam],
      end: g.end,
    }, rng);
    g.aim = {
      angle: g.aiPlan.angle,
      power: (g.aiPlan.speed - RULES.minSpeed) / (RULES.maxSpeed - RULES.minSpeed),
      spin: g.aiPlan.spin, charging: false,
    };
    setHint(`GOLD skip calls a ${g.aiPlan.label} — stone ${stoneNo} of ${RULES.stonesPerEnd}${hammerNote}`);
  }
}

function throwStone(angle, speed, spin) {
  const stone = makeStone(g.turnTeam, SHEET.hackX, SHEET.centerY);
  deliver(stone, angle, speed, spin);
  g.stones.push(stone);
  g.thrown[g.turnTeam]++;
  g.delivered = stone;
  g.phase = 'slide';
  g.canSweep = isHuman(g.turnTeam);
  g.sweeping = false;
  setHint(g.canSweep
    ? 'Stone away — hold SPACE or mouse to sweep'
    : `GOLD ${g.aiPlan ? g.aiPlan.label : 'stone'} away…`);
}

function tallyEnd() {
  const tally = scoreEnd(g.stones);
  g.counting = new Set(tally.counting);
  g.phase = 'tally';
  g.timer = 3.4;
  if (tally.team === -1) {
    showBanner('Blank end', `No score — ${TEAMS[g.hammer].name} keeps the hammer`, 3.4);
    setHint('Blank end — nobody scores');
    audio.chime(false);
  } else {
    g.scores[tally.team] += tally.points;
    showBanner(
      `${TEAMS[tally.team].name} scores ${tally.points}`,
      `End ${g.end} complete — EMBER ${g.scores[0]} · ${g.scores[1]} GOLD`,
      3.4,
    );
    setHint(`${TEAMS[tally.team].name} scores ${tally.points} in end ${g.end}`);
    audio.chime(tally.team === 0 || g.mode === '2p');
    g.nextHammer = 1 - tally.team;
  }
  if (tally.team === -1) g.nextHammer = g.hammer;
}

function afterTally() {
  g.banner = null;
  if (g.end >= RULES.ends && g.scores[0] !== g.scores[1]) {
    g.winner = g.scores[0] > g.scores[1] ? 0 : 1;
    g.phase = 'gameover';
    setHint(`${TEAMS[g.winner].name} wins ${g.scores[g.winner]} to ${g.scores[1 - g.winner]}`);
    audio.chime(g.winner === 0 || g.mode === '2p');
    return;
  }
  g.end++;
  g.hammer = g.nextHammer ?? g.hammer;
  startEnd();
}

function spray(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.29, v = 24 + rng() * 90;
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
      life: 0.45 + rng() * 0.4, maxLife: 0.85, r: 1.4 + rng() * 2.2, color,
    });
  }
}

function update(dt) {
  g.time += dt;
  if (g.banner && g.time > g.bannerUntil && g.phase !== 'tally') g.banner = null;
  for (const t of g.trails) t.life -= dt;
  g.trails = g.trails.filter((t) => t.life > 0);
  for (const p of g.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const s of g.stones) if (s.out) s.fade = Math.max(0, s.fade - dt * 1.1);
  g.stones = g.stones.filter((s) => !(s.out && s.fade <= 0));

  if (g.phase === 'aim') {
    // Mouse aims unless the player nudged with arrow keys since moving it.
    const m = input.mouse;
    if (Math.abs(m.x - g.lastMouse.x) > 2 || Math.abs(m.y - g.lastMouse.y) > 2) {
      g.keyboardAim = false;
      g.lastMouse = { x: m.x, y: m.y };
    }
    if (!g.keyboardAim) {
      g.aim.angle = clamp(Math.atan2(m.y - SHEET.centerY, Math.max(60, m.x - SHEET.hackX)), -0.17, 0.17);
    }
    if (g.pressGuard && !input.charging) g.pressGuard = false;
    if (input.charging && !g.pressGuard) {
      g.aim.charging = true;
      g.aim.power = clamp(g.aim.power + dt / 1.35, 0, 1);
    } else if (g.aim.charging) {
      const power = Math.max(0.16, g.aim.power);
      const speed = RULES.minSpeed + power * (RULES.maxSpeed - RULES.minSpeed);
      g.lastSpin = g.aim.spin;
      throwStone(g.aim.angle, speed, g.aim.spin);
    }
  } else if (g.phase === 'aiAim') {
    g.timer -= dt;
    if (g.timer <= 0) throwStone(g.aiPlan.angle, g.aiPlan.speed, g.aiPlan.spin);
  } else if (g.phase === 'slide') {
    const stone = g.delivered;
    const aiSweeps = !isHuman(g.turnTeam) && stone && !stone.out &&
      g.aiPlan && g.aiPlan.kind !== 'takeout' &&
      speedOf(stone) < 185 && stone.x < HOUSE.x - 30 && speedOf(stone) > 40;
    g.sweeping = !!stone && !stone.out && stone.moving &&
      ((g.canSweep && input.charging) || aiSweeps);
    const events = stepStones(g.stones, dt, g.sweeping ? stone.id : -1);
    for (const e of events) {
      if (e.type === 'hit') {
        audio.clack(e.force);
        spray((e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2, Math.min(16, 4 + e.force / 22), '#ffffff');
      }
    }
    if (g.sweeping && stone.moving) {
      g.trailClock -= dt;
      if (g.trailClock <= 0) {
        g.trailClock = 0.045;
        const sp = speedOf(stone) || 1;
        g.trails.push({
          x: stone.x, y: stone.y, dx: stone.vx / sp, dy: stone.vy / sp,
          life: 7, maxLife: 7,
        });
        if (g.trails.length > 260) g.trails.splice(0, g.trails.length - 260);
        spray(stone.x + 22, stone.y + (rng() - 0.5) * 26, 2, '#eaf4fd');
      }
    }
    audio.setSlide(stone && stone.moving ? speedOf(stone) : 0, g.sweeping);
    if (!anyMoving(g.stones)) {
      audio.setSlide(0, false);
      g.sweeping = false;
      if (applyHogRule(stone)) {
        showBanner('Hogged!', 'The stone never crossed the hog line — removed', 1.8);
        setHint('Hogged stone removed');
      }
      g.phase = 'settle';
      g.timer = 0.75;
    }
  } else if (g.phase === 'settle') {
    g.timer -= dt;
    if (g.timer <= 0) nextTurn();
  } else if (g.phase === 'tally') {
    g.timer -= dt;
    if (g.timer <= 0) afterTally();
  }
}

function draw() {
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  drawArena(ctx, g.time);
  drawSheet(ctx);
  drawBrushTrails(ctx, g.trails);
  if (g.phase === 'aim' || g.phase === 'aiAim') drawAimGuide(ctx, g);

  const shot = (g.phase === 'aim' || g.phase === 'aiAim' || g.phase === 'slide')
    ? shotStone(g.stones) : null;
  // Resting stones first, the sliding stone on top.
  const ordered = [...g.stones].sort((a, b) => (a.moving ? 1 : 0) - (b.moving ? 1 : 0));
  for (const s of ordered) {
    drawStone(ctx, s, g.time, {
      counting: g.counting.has(s.id),
      shot: shot && s.id === shot.id && !s.moving,
    });
  }
  // Particles above the ice.
  for (const p of g.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1) * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // People: thrower at the hack, sweepers with the stone, skip by the house.
  if (g.phase === 'aim' || g.phase === 'aiAim') drawThrower(ctx, g.turnTeam, false);
  if (g.phase === 'slide' && g.delivered && !g.delivered.out) {
    drawThrower(ctx, g.turnTeam, true);
    if (g.delivered.moving) drawSweepers(ctx, g.delivered, g.time, g.sweeping);
  }
  if (g.phase !== 'title') drawSkip(ctx, 1 - g.turnTeam, g.time);

  drawHUD(ctx, g);
  drawBottomBar(ctx, g, g.time);
  if (g.phase === 'title') drawTitle(ctx, g, g.time);
  else drawBanner(ctx, g);
  if (g.phase === 'gameover') drawGameOver(ctx, g);
  if (g.help) drawHelp(ctx);
  if (g.paused) drawPaused(ctx);
}

// ---- input wiring ---------------------------------------------------------
const input = new Input(canvas, {
  onPress() {
    audio.ensure();
    if (g.help) { g.help = false; return; }
    if (g.phase === 'title') { newMatch(); g.pressGuard = true; }
    else if (g.phase === 'gameover') { newMatch(); g.pressGuard = true; }
    else if (g.phase === 'tally') { g.timer = Math.min(g.timer, 0.01); }
  },
  onRelease() {},
  onKey(code) {
    audio.ensure();
    if (code === 'KeyM') setHint(audio.toggleMute() ? 'Sound off' : 'Sound on');
    else if (code === 'KeyH') g.help = !g.help;
    else if (code === 'KeyP' && g.phase !== 'title') g.paused = !g.paused;
    else if (code === 'KeyT') {
      g.mode = g.mode === 'ai' ? '2p' : 'ai';
      newMatch();
      setHint(g.mode === '2p' ? 'Two players — EMBER and GOLD share the mouse' : 'You are EMBER — GOLD is the AI skip');
    } else if (code === 'KeyR' && g.phase !== 'title') newMatch();
    else if (code === 'Enter' || code === 'Space') {
      if (g.phase === 'title' || g.phase === 'gameover') newMatch();
      else if (g.phase === 'tally') g.timer = Math.min(g.timer, 0.01);
    } else if (g.phase === 'aim') {
      if (code === 'KeyA' || code === 'ArrowLeft') g.aim.spin = clamp(g.aim.spin - 0.5, -1, 1);
      if (code === 'KeyD' || code === 'ArrowRight') g.aim.spin = clamp(g.aim.spin + 0.5, -1, 1);
      if (code === 'ArrowUp') { g.keyboardAim = true; g.aim.angle = clamp(g.aim.angle - 0.004, -0.17, 0.17); }
      if (code === 'ArrowDown') { g.keyboardAim = true; g.aim.angle = clamp(g.aim.angle + 0.004, -0.17, 0.17); }
    }
  },
});

// ---- sizing + loop --------------------------------------------------------
let viewScale = 1;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.width = Math.floor(W * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
  viewScale = scale * dpr;
}
window.addEventListener('resize', resize);
resize();

const shotName = params.get('shot');
if (shotName && setupShot(g, shotName)) {
  g.phase = g.phase; // scene already set by setupShot
} else {
  setHint('Click or press Enter to play');
}
window.__game = g;

let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused && !g.help) {
    if (g.shotMode) g.time += dt; // frozen scene, living details
    else update(dt);
  }
  draw();
  frames++;
  if (g.shotMode && frames >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
