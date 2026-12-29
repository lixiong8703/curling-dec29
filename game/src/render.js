// Everything drawn on top of the sheet: stones, players, the scoreboard
// (end / hammer / score, always on screen), aiming guide, meters, banners.
import { W, H, SHEET, HOUSE, TEAMS, RULES, clamp } from './config.js';
import { roundRect, line } from './sheet.js';
import { predictPath } from './physics.js';
import { distToButton } from './scoring.js';

const FONT = 'system-ui, sans-serif';

// ---- stones ---------------------------------------------------------------
export function drawStone(ctx, s, time, opts = {}) {
  const r = SHEET.stoneR;
  const team = TEAMS[s.team];
  ctx.save();
  ctx.globalAlpha = s.fade;
  // Soft shadow on the ice.
  ctx.fillStyle = 'rgba(30,55,90,0.32)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 6, r * 0.98, r * 0.82, 0, 0, 6.29); ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r + 2);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.45, '#c9ced4');
  body.addColorStop(0.82, '#8d949e');
  body.addColorStop(1, '#6b727c');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(50,58,68,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 0.7, 0, 6.29); ctx.stroke();
  // Running band + granite speckle (seeded by stone id, so it never flickers).
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(s.x, s.y, r - 4.5, 0, 6.29); ctx.stroke();
  ctx.fillStyle = 'rgba(70,78,88,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = (s.id * 2.399 + i * 0.9) % 6.29;
    const rr = 5 + ((s.id * 7 + i * 5) % 9);
    ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, 1.1, 0, 6.29); ctx.fill();
  }
  // Coloured handle, rotated by the stone's spin.
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  const cap = ctx.createLinearGradient(0, -6, 0, 6);
  cap.addColorStop(0, team.light);
  cap.addColorStop(0.5, team.stone);
  cap.addColorStop(1, team.dark);
  ctx.fillStyle = cap;
  roundRect(ctx, -10, -5.5, 20, 8, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(ctx, -8, -4.6, 15, 2.4, 1.2); ctx.fill();
  ctx.restore();

  if (opts.counting) {
    const pulse = 3 + Math.sin(time * 5) * 1.6;
    ctx.strokeStyle = 'rgba(255,196,0,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 5 + pulse, 0, 6.29); ctx.stroke();
    // Measurement ring: this stone's distance from the button.
    ctx.strokeStyle = 'rgba(255,196,0,0.4)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, distToButton(s), 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
  } else if (opts.shot) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 4.5, time * 1.5, time * 1.5 + 6.29); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ---- people ---------------------------------------------------------------
function drawPlayer(ctx, x, y, facing, team, pose, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  ctx.scale(1.38, 1.38);
  ctx.fillStyle = 'rgba(30,55,90,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 5, 13, 9, 0, 0, 6.29); ctx.fill();
  // Legs (slider pose stretches one back), torso in team kit, head.
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5.5; ctx.lineCap = 'round';
  if (pose === 'slide') {
    line(ctx, -2, 3, -20, 9); line(ctx, -2, -3, 8, -8);
  } else {
    line(ctx, -2, 4, -9, 11); line(ctx, -2, -4, -9, -11);
  }
  ctx.fillStyle = team.kit;
  roundRect(ctx, -9, -9, 19, 18, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-9, -2, 19, 4);
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(13, 0, 6.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(12, 0, 6.4, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.restore();
}

function drawBroom(ctx, hx, hy, bx, by, team) {
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  line(ctx, hx, hy, bx, by);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(by - hy, bx - hx) + Math.PI / 2);
  ctx.fillStyle = team.stone;
  roundRect(ctx, -17, -5, 34, 10, 3.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-17, 3, 34, 2.4);
  ctx.restore();
}

// Two sweepers flanking a sliding stone, brooms working in front of it.
export function drawSweepers(ctx, stone, time, active) {
  const team = TEAMS[stone.team];
  const sp = Math.hypot(stone.vx, stone.vy) || 1;
  const dx = stone.vx / sp, dy = stone.vy / sp;
  const px = -dy, py = dx;
  const facing = Math.atan2(dy, dx);
  for (const side of [-1, 1]) {
    const wx = stone.x + dx * 16 + px * side * 40;
    const wy = stone.y + dy * 16 + py * side * 40;
    const scrub = active ? Math.sin(time * 17 + side * 2.1) * 11 : Math.sin(time * 2 + side) * 3;
    const bx = stone.x + dx * (30 + scrub * 0.4) + px * side * 13;
    const by = stone.y + dy * (30 + scrub * 0.4) + py * side * 13;
    drawBroom(ctx, wx + dx * 8, wy + dy * 8, bx, by, team);
    drawPlayer(ctx, wx, wy, facing, team, 'sweep', time);
  }
}

export function drawThrower(ctx, team, sliding) {
  const x = SHEET.hackX - (sliding ? 34 : 16);
  drawPlayer(ctx, x, SHEET.centerY, 0, TEAMS[team], 'slide', 0);
  // Broom held out for balance.
  drawBroom(ctx, x + 10, SHEET.centerY - 12, x + 34, SHEET.centerY - 30, TEAMS[team]);
}

export function drawSkip(ctx, team, time) {
  // The skip stands behind the house calling the shot.
  const x = HOUSE.x + HOUSE.r + 34;
  const y = HOUSE.y - 84 + Math.sin(time * 1.3) * 2;
  drawBroom(ctx, x - 6, y + 8, x - 26, y + 30, TEAMS[team]);
  drawPlayer(ctx, x, y, Math.PI, TEAMS[team], 'stand', time);
}

// ---- scoreboard -----------------------------------------------------------
function drawHammerIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -2.4, -2, 4.8, 20, 2.2); ctx.fill();
  ctx.fillStyle = '#e8edf4';
  roundRect(ctx, -11, -11, 22, 10, 2.5); ctx.fill();
  ctx.fillStyle = '#9fb2c8';
  ctx.fillRect(-11, -4.5, 22, 3.5);
  ctx.restore();
}

export function drawHUD(ctx, g) {
  // Top bar panel.
  ctx.fillStyle = 'rgba(9,16,32,0.88)';
  roundRect(ctx, 18, 12, W - 36, 82, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,175,220,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 18, 12, W - 36, 82, 14); ctx.stroke();

  ctx.fillStyle = '#f4f8fd';
  ctx.font = '800 25px ' + FONT;
  ctx.fillText('HAMMER HOUSE', 40, 48);
  ctx.fillStyle = '#9fc0e4';
  ctx.font = '600 14px ' + FONT;
  ctx.fillText(g.mode === '2p' ? 'CURLING · 2 PLAYERS' : 'CURLING · YOU ARE EMBER', 40, 72);

  // Scoreboard centre: EMBER 5 — 4 GOLD, hammer beside its owner.
  const cx = W / 2;
  ctx.textAlign = 'center';
  for (const t of TEAMS) {
    const dir = t.id === 0 ? -1 : 1;
    const nameX = cx + dir * 168;
    ctx.fillStyle = t.stone;
    ctx.beginPath(); ctx.arc(nameX - dir * 62, 40, 11, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(nameX - dir * 62, 40, 11, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#f4f8fd';
    ctx.font = '800 26px ' + FONT;
    ctx.fillText(t.name, nameX, 50);
    if (g.hammer === t.id) {
      drawHammerIcon(ctx, nameX + dir * 74, 38, 1.05);
      ctx.fillStyle = '#ffd968';
      ctx.font = '700 12px ' + FONT;
      ctx.fillText('HAMMER', nameX + dir * 74, 72);
    }
    // Stones still to throw this end.
    const left = RULES.stonesPerEnd - g.thrown[t.id];
    for (let i = 0; i < RULES.stonesPerEnd; i++) {
      ctx.globalAlpha = i < left ? 1 : 0.22;
      ctx.fillStyle = t.stone;
      ctx.beginPath();
      ctx.arc(nameX - 42 + i * 12, 82, 4.4, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px ' + FONT;
  ctx.fillText(`${g.scores[0]} — ${g.scores[1]}`, cx, 58);
  ctx.fillStyle = '#9fc0e4';
  ctx.font = '700 15px ' + FONT;
  ctx.fillText('SCORE', cx, 80);

  // End indicator, right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f8fd';
  ctx.font = '800 30px ' + FONT;
  ctx.fillText(`END ${g.end}`, W - 44, 50);
  ctx.fillStyle = '#9fc0e4';
  ctx.font = '600 14px ' + FONT;
  ctx.fillText(g.end > RULES.ends ? 'EXTRA END' : `OF ${RULES.ends} ENDS`, W - 44, 74);
  ctx.textAlign = 'left';
}

// ---- aiming + meters ------------------------------------------------------
export function drawAimGuide(ctx, g) {
  const { angle, power, spin } = g.aim;
  const speed = RULES.minSpeed + power * (RULES.maxSpeed - RULES.minSpeed);
  const { pts, stop } = predictPath(angle, speed, spin);
  pts.forEach((p, i) => {
    if (i === 0) return;
    ctx.globalAlpha = clamp(1 - i / pts.length, 0.35, 0.95);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1d4e79';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.1, 0, 6.29); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Predicted stopping ring.
  ctx.strokeStyle = TEAMS[g.turnTeam].stone;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(stop.x, stop.y, SHEET.stoneR + 3, 0, 6.29); ctx.stroke();
  ctx.setLineDash([]);
}

export function drawBottomBar(ctx, g, time) {
  ctx.fillStyle = 'rgba(9,16,32,0.85)';
  roundRect(ctx, 18, H - 58, W - 36, 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(140,175,220,0.3)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, 18, H - 58, W - 36, 46, 12); ctx.stroke();

  ctx.fillStyle = '#d7e6f5';
  ctx.font = '600 16px ' + FONT;
  ctx.fillText(g.hint, 40, H - 29);

  if (g.phase === 'aim') {
    // Power meter with draw / takeout landmarks.
    const mx = 640, mw = 360, my = H - 50;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, mx, my, mw, 15, 7); ctx.fill();
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#57b6e8'); grad.addColorStop(0.55, '#ffd968'); grad.addColorStop(1, '#e05240');
    ctx.fillStyle = grad;
    if (g.aim.power > 0.01) { roundRect(ctx, mx, my, mw * g.aim.power, 15, 7); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px ' + FONT;
    const drawP = (RULES.drawSpeed - RULES.minSpeed) / (RULES.maxSpeed - RULES.minSpeed);
    for (const [p, label] of [[drawP, 'DRAW'], [0.86, 'TAKEOUT']]) {
      ctx.fillRect(mx + mw * p - 1, my - 4, 2, 23);
      ctx.fillText(label, mx + mw * p - 16, my + 30);
    }
    ctx.fillStyle = '#d7e6f5';
    ctx.font = '700 13px ' + FONT;
    ctx.fillText('POWER', mx - 58, my + 13);
    // Curl indicator.
    const spin = g.aim.spin;
    ctx.fillText('CURL', mx + mw + 22, my + 13);
    ctx.strokeStyle = spin === 0 ? '#8aa4c0' : '#ffd968';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    const ax = mx + mw + 66, ay = my + 8;
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + 26, ay, ax + 40, ay + spin * 13);
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(ax + 40, ay + spin * 13, 4, 0, 6.29);
    ctx.fill();
  }

  if (g.phase === 'slide' && g.canSweep) {
    const pulse = 1 + Math.sin(time * 9) * 0.06;
    ctx.save();
    ctx.translate(880, H - 35);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = g.sweeping ? '#ffd968' : '#ffffff';
    ctx.font = '800 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(g.sweeping ? 'SWEEPING!' : 'HOLD SPACE / MOUSE — SWEEP!', 0, 7);
    ctx.restore();
    ctx.textAlign = 'left';
  }
}

// ---- banners & overlays ---------------------------------------------------
export function drawBanner(ctx, g) {
  if (!g.banner) return;
  const { title, sub } = g.banner;
  ctx.font = '800 34px ' + FONT;
  const titleW = ctx.measureText(title).width;
  ctx.font = '600 17px ' + FONT;
  const subW = sub ? ctx.measureText(sub).width : 0;
  const w = Math.min(W - 120, Math.max(titleW, subW) + 64);
  const x = (W - w) / 2, y = 104;
  ctx.font = '800 34px ' + FONT;
  ctx.fillStyle = 'rgba(9,16,32,0.88)';
  roundRect(ctx, x, y, w, sub ? 78 : 56, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, sub ? 78 : 56, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, W / 2, y + 40);
  if (sub) {
    ctx.fillStyle = '#c9dcf2';
    ctx.font = '600 17px ' + FONT;
    ctx.fillText(sub, W / 2, y + 66);
  }
  ctx.textAlign = 'left';
}

function panel(ctx, w, h) {
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = 'rgba(8,14,28,0.9)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(150,185,225,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 20); ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, g, time) {
  const { x, y } = panel(ctx, 660, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd968';
  ctx.font = '800 20px ' + FONT;
  ctx.fillText('HAMMER HOUSE CURLING CLUB PRESENTS', W / 2, y + 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px ' + FONT;
  ctx.fillText('HAMMER HOUSE', W / 2, y + 124);
  ctx.fillStyle = '#9fc0e4';
  ctx.font = '600 21px ' + FONT;
  ctx.fillText('Eight ends. Sixteen stones. One hammer.', W / 2, y + 162);
  ctx.fillStyle = '#d7e6f5';
  ctx.font = '500 18px ' + FONT;
  const lines = [
    'Mouse aims · hold & release to throw · A / D sets the curl',
    'Hold SPACE while your stone slides to sweep it farther',
    'Closest stone to the button scores — guard it, or take theirs out',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 212 + i * 30));
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd968';
  ctx.font = '800 24px ' + FONT;
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY', W / 2, y + 338);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#8aa4c0';
  ctx.font = '500 15px ' + FONT;
  ctx.fillText('T — two players · H — help · M — sound', W / 2, y + 368);
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx, g) {
  const { x, y } = panel(ctx, 620, 360);
  const winner = TEAMS[g.winner];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc0e4';
  ctx.font = '700 19px ' + FONT;
  ctx.fillText('FULL TIME', W / 2, y + 58);
  ctx.fillStyle = winner.stone;
  ctx.font = '800 56px ' + FONT;
  ctx.fillText(`${winner.name} WINS`, W / 2, y + 124);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px ' + FONT;
  ctx.fillText(`EMBER ${g.scores[0]} — ${g.scores[1]} GOLD`, W / 2, y + 192);
  ctx.fillStyle = '#c9dcf2';
  ctx.font = '500 18px ' + FONT;
  ctx.fillText(g.end > RULES.ends ? 'Settled in an extra end — a proper finish.' : 'The house is swept, the stones are racked.', W / 2, y + 238);
  ctx.fillStyle = '#ffd968';
  ctx.font = '800 23px ' + FONT;
  ctx.fillText('PRESS R FOR A REMATCH', W / 2, y + 300);
  ctx.textAlign = 'left';
}

export function drawHelp(ctx) {
  const { x, y } = panel(ctx, 680, 440);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px ' + FONT;
  ctx.fillText('HOW TO PLAY', x + 44, y + 58);
  ctx.font = '500 18px ' + FONT;
  ctx.fillStyle = '#d7e6f5';
  const rows = [
    ['Aim', 'Mouse, or ↑ / ↓ — the dotted line is the predicted path'],
    ['Curl', 'A / D bends the stone up or down as it slows'],
    ['Throw', 'Hold mouse or SPACE to charge power, release to deliver'],
    ['Sweep', 'Hold mouse or SPACE while it slides: farther, straighter'],
    ['Score', 'After 16 stones, closest to the button scores; only'],
    ['', 'stones nearer than the opponent\u2019s best count'],
    ['Hammer', 'Last stone of the end — the team that did not score'],
    ['', 'gets it next end; a blank end keeps the hammer'],
    ['Rules', 'Stones that miss the far hog line or leave the sheet'],
    ['', 'are removed. Ties after 8 ends go to an extra end'],
    ['Keys', 'P pause · M sound · T two players · R restart · H help'],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 18px ' + FONT;
    ctx.fillText(k, x + 44, y + 104 + i * 29);
    ctx.fillStyle = '#d7e6f5';
    ctx.font = '500 18px ' + FONT;
    ctx.fillText(v, x + 150, y + 104 + i * 29);
  });
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px ' + FONT;
  ctx.fillText('PAUSED', W / 2, H / 2);
  ctx.fillStyle = '#c9dcf2';
  ctx.font = '600 19px ' + FONT;
  ctx.fillText('Press P to resume', W / 2, H / 2 + 42);
  ctx.textAlign = 'left';
}
