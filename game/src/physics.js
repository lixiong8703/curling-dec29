// Stone physics: ice friction, curl from rotation, sweeping, elastic
// stone-on-stone collisions, and the out-of-play rules (sidelines, back
// line, hog line). Pure functions over plain stone objects so the same code
// runs in the browser and in Node tests.
import { SHEET, RULES, clamp } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 0,          // -1 (curls up) .. +1 (curls down), set at delivery
    angle: 0,         // handle orientation, rotates with spin while sliding
    moving: false, out: false, touched: false, delivered: false,
    fade: 1,
  };
}

export function deliver(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.angle = angle + (spin >= 0 ? 0.5 : -0.5);
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);

// One physics step. `sweeping` is true while the delivered stone is being
// swept. Returns events: {type:'hit', a, b, force} and {type:'out', stone, why}.
export function stepStones(stones, dt, sweepingId = -1) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.moving) continue; // out stones keep gliding off, they just no longer collide
      const sp = speedOf(s);
      if (sp <= RULES.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const swept = s.id === sweepingId;
      // Friction opposes motion; sweeping warms the ice and cuts it.
      const fric = RULES.friction * (swept ? RULES.sweepFriction : 1);
      const drop = Math.min(sp, fric * h);
      s.vx -= (s.vx / sp) * drop;
      s.vy -= (s.vy / sp) * drop;
      // Curl: rotation bends the path sideways, more as the stone slows.
      if (s.spin !== 0 && sp > RULES.stopSpeed) {
        const grip = clamp(1.18 - sp / 430, 0.22, 1);
        const lat = s.spin * RULES.curlAccel * grip * (swept ? RULES.sweepCurl : 1);
        const px = -s.vy / sp, py = s.vx / sp; // perpendicular to travel
        // spin > 0 curls toward +y when travelling +x: rotate by sign of vx.
        const dir = s.vx >= 0 ? 1 : -1;
        s.vx += px * lat * dir * h;
        s.vy += py * lat * dir * h;
      }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
    }
    collide(stones, events);
  }
  // Rest + out-of-play checks once per frame.
  for (const s of stones) {
    if (s.out) continue;
    if (s.moving && speedOf(s) <= RULES.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    const r = SHEET.stoneR;
    if (s.y < SHEET.y - 2 || s.y > SHEET.y + SHEET.h + 2) markOut(s, events, 'side');
    else if (s.x > SHEET.backX + r) markOut(s, events, 'back');
    else if (s.x < SHEET.x - r) markOut(s, events, 'back');
  }
  return events;
}

function markOut(s, events, why) {
  if (!s.out) { s.out = true; events.push({ type: 'out', stone: s, why }); }
}

function collide(stones, events) {
  const r = SHEET.stoneR;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = r * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap evenly.
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        const impulse = -(1 + RULES.restitution) / 2 * along;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = speedOf(a) > RULES.stopSpeed;
        b.moving = speedOf(b) > RULES.stopSpeed;
        // A struck stone keeps a little of the striker's rotation.
        b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
        a.spin *= 0.55;
        a.touched = true; b.touched = true;
        events.push({ type: 'hit', a, b, force: Math.abs(along) });
      }
    }
  }
}

export const anyMoving = (stones) => stones.some((s) => !s.out && s.moving);

// Hog-line rule, checked when everything stops: the just-delivered stone is
// removed if it never crossed the far hog line and touched nothing.
export function applyHogRule(stone) {
  if (stone && !stone.out && stone.delivered && !stone.touched &&
      stone.x + SHEET.stoneR < SHEET.hogFarX) {
    stone.out = true;
    return true;
  }
  return false;
}

// Simulate a delivery on an empty sheet for the aiming guide. Returns points
// along the path plus where the stone would stop.
export function predictPath(angle, speed, spin, sweeping = false) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centerY);
  deliver(ghost, angle, speed, spin);
  const pts = [{ x: ghost.x, y: ghost.y }];
  let t = 0;
  while (ghost.moving && t < 14) {
    stepStones([ghost], 1 / 30, sweeping ? ghost.id : -1);
    t += 1 / 30;
    if (pts.length === 0 || Math.hypot(ghost.x - pts[pts.length - 1].x, ghost.y - pts[pts.length - 1].y) > 26) {
      pts.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.out) break;
  }
  return { pts, stop: { x: ghost.x, y: ghost.y }, out: ghost.out };
}
