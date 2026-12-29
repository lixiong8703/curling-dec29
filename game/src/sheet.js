// The arena and the sheet: stands, boards, pebbled ice with a sheen, the
// painted lines and house, and the glossy brush trails sweeping leaves.
import { W, H, SHEET, HOUSE } from './config.js';
import { mulberry32 } from './rng.js';

// Deterministic decoration, generated once: ice pebble, crowd, scuffs.
const rng = mulberry32(20261228);
const PEBBLE = Array.from({ length: 900 }, () => ({
  x: SHEET.x + rng() * SHEET.w, y: SHEET.y + rng() * SHEET.h,
  r: 0.6 + rng() * 1.5, a: 0.05 + rng() * 0.13,
}));
const SCUFFS = Array.from({ length: 46 }, () => ({
  x: SHEET.x + 60 + rng() * (SHEET.w - 120), y: SHEET.y + 30 + rng() * (SHEET.h - 60),
  len: 30 + rng() * 110, ang: (rng() - 0.5) * 0.5, a: 0.04 + rng() * 0.07,
}));
const CROWD_COLORS = ['#7d8aa5', '#a55d4d', '#5d7a8a', '#8a7d5d', '#6d5d8a', '#4d6d5d', '#9a8a7a', '#5d6d9a'];
const CROWD = [];
for (const bandY of [104, 126]) {
  for (let x = 30; x < W - 20; x += 17) {
    CROWD.push({ x: x + rng() * 8, y: bandY + rng() * 7, c: CROWD_COLORS[(rng() * CROWD_COLORS.length) | 0], ph: rng() * 6.28 });
  }
}
for (const bandY of [688, 710]) {
  for (let x = 30; x < W - 20; x += 17) {
    CROWD.push({ x: x + rng() * 8, y: bandY + rng() * 7, c: CROWD_COLORS[(rng() * CROWD_COLORS.length) | 0], ph: rng() * 6.28 });
  }
}

export function drawArena(ctx, time) {
  // Hall: deep blue-grey surround with a soft centre glow over the sheet.
  const bg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 880);
  bg.addColorStop(0, '#22304a');
  bg.addColorStop(0.62, '#16203a');
  bg.addColorStop(1, '#0b1224');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Stands: rows of heads, gently bobbing.
  for (const p of CROWD) {
    ctx.fillStyle = p.c;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(p.x, p.y + Math.sin(time * 1.6 + p.ph) * 1.1, 4.6, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Boards around the sheet with club lettering.
  ctx.fillStyle = '#101c33';
  ctx.fillRect(SHEET.x - 14, SHEET.y - 26, SHEET.w + 28, 20);
  ctx.fillRect(SHEET.x - 14, SHEET.y + SHEET.h + 6, SHEET.w + 28, 20);
  ctx.fillStyle = '#dfe9f7';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HAMMER HOUSE CURLING CLUB', SHEET.x + 6, SHEET.y - 12);
  ctx.textAlign = 'right';
  ctx.fillText('ICE · STONE · SWEEP', SHEET.x + SHEET.w - 6, SHEET.y - 12);
  ctx.textAlign = 'left';
  ctx.fillText('EST. 2026 — SHEET 1', SHEET.x + 6, SHEET.y + SHEET.h + 20);
  ctx.textAlign = 'right';
  ctx.fillText('SWEEP HARD, AIM TRUE', SHEET.x + SHEET.w - 6, SHEET.y + SHEET.h + 20);
  ctx.textAlign = 'left';
}

export function drawSheet(ctx) {
  const { x, y, w, h } = SHEET;
  // Ice base with a lengthwise sheen.
  const ice = ctx.createLinearGradient(x, y, x, y + h);
  ice.addColorStop(0, '#cfe2f2');
  ice.addColorStop(0.28, '#e8f2fa');
  ice.addColorStop(0.55, '#dcecf7');
  ice.addColorStop(1, '#c3d9ec');
  ctx.fillStyle = ice;
  ctx.fillRect(x, y, w, h);

  // Broad diagonal light bands, like arena spots on polished ice.
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#ffffff';
  for (const bx of [180, 560, 940]) {
    ctx.beginPath();
    ctx.moveTo(bx, y + h); ctx.lineTo(bx + 260, y); ctx.lineTo(bx + 420, y); ctx.lineTo(bx + 160, y + h);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pebble texture and old scuff marks.
  for (const p of PEBBLE) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.lineCap = 'round';
  for (const s of SCUFFS) {
    ctx.strokeStyle = `rgba(120,150,180,${s.a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }
  ctx.restore();

  // Painted lines.
  ctx.strokeStyle = 'rgba(70,110,160,0.55)';
  ctx.lineWidth = 2;
  line(ctx, x, SHEET.centerY, x + w, SHEET.centerY);                    // centre line
  line(ctx, SHEET.teeX, y, SHEET.teeX, y + h);                          // tee line
  ctx.strokeStyle = 'rgba(70,110,160,0.8)';
  line(ctx, SHEET.backX, y, SHEET.backX, y + h);                        // back line
  // Hog lines: broad red bands.
  ctx.fillStyle = 'rgba(198,48,38,0.75)';
  ctx.fillRect(SHEET.hogNearX - 5, y, 10, h);
  ctx.fillRect(SHEET.hogFarX - 5, y, 10, h);
  ctx.fillStyle = 'rgba(140,30,24,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('HOG', SHEET.hogFarX - 13, y + 16);

  drawAwayHouse(ctx);
  drawHouse(ctx);

  // Hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33506e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 34, 30, 13, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 21, 30, 13, 5); ctx.fill();
  ctx.fillStyle = 'rgba(51,80,110,0.75)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('HACK', SHEET.hackX - 30, SHEET.centerY - 44);

  // Sheet edge.
  ctx.strokeStyle = 'rgba(40,70,110,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
}

function drawHouse(ctx) {
  const rings = [
    [HOUSE.r, '#2f6fb2'],        // 12-foot
    [HOUSE.r * 0.67, '#f4f8fc'], // 8-foot
    [HOUSE.r * 0.36, '#cf3527'], // 4-foot
    [13, '#f4f8fc'],             // button
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.fill();
  }
  // Ring outlines and a gloss arc so the house reads as painted ice.
  ctx.strokeStyle = 'rgba(30,60,100,0.35)';
  ctx.lineWidth = 1.5;
  for (const [r] of rings) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r - 12, Math.PI * 1.08, Math.PI * 1.52); ctx.stroke();
  ctx.fillStyle = '#cf3527';
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4, 0, 6.29); ctx.fill();
}

// The far house at the delivery end, painted faint under the ice — every
// real sheet has one, and the stone slides out over it.
function drawAwayHouse(ctx) {
  const cx = 308, cy = SHEET.centerY;
  const rings = [[92, 'rgba(47,111,178,0.20)'], [62, 'rgba(244,248,252,0.35)'],
    [34, 'rgba(207,53,39,0.20)'], [12, 'rgba(244,248,252,0.5)']];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(47,111,178,0.28)';
  ctx.lineWidth = 1.5;
  for (const [r] of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  }
  // Club crest lettering frozen into the centre of the sheet.
  ctx.save();
  ctx.translate(600, SHEET.centerY);
  ctx.fillStyle = 'rgba(47,111,178,0.13)';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAMMER HOUSE', 0, 15);
  ctx.restore();
  ctx.textAlign = 'left';
}

// Brush trails: paired glossy streaks where brooms polished the ice.
// Each segment: {x, y, dx, dy, life, maxLife} (dx,dy = travel direction).
export function drawBrushTrails(ctx, trails) {
  ctx.lineCap = 'round';
  for (const t of trails) {
    const a = Math.max(0, t.life / t.maxLife);
    const px = -t.dy, py = t.dx;
    // Wet sheen down the middle: deeper blue, long overlapping segments so
    // the trail reads as one polished lane, not a string of beads.
    ctx.strokeStyle = `rgba(96,150,205,${0.30 * a})`;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(t.x - t.dx * 27, t.y - t.dy * 27);
    ctx.lineTo(t.x + t.dx * 27, t.y + t.dy * 27);
    ctx.stroke();
    // The two broom tracks, bright with a soft blue edge.
    for (const off of [-10, 10]) {
      ctx.strokeStyle = `rgba(70,125,185,${0.45 * a})`;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(t.x - t.dx * 27 + px * off, t.y - t.dy * 27 + py * off);
      ctx.lineTo(t.x + t.dx * 27 + px * off, t.y + t.dy * 27 + py * off);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.88 * a})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(t.x - t.dx * 27 + px * off, t.y - t.dy * 27 + py * off);
      ctx.lineTo(t.x + t.dx * 27 + px * off, t.y + t.dy * 27 + py * off);
      ctx.stroke();
    }
  }
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
