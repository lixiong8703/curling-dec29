// The GOLD skip: reads the house, picks draw / guard / takeout, then solves
// an aim angle that compensates for curl by simulating the delivery and
// correcting the line — the same judgement a human skip makes, with a
// human-sized error added on top.
import { SHEET, HOUSE, RULES, clamp } from './config.js';
import { predictPath } from './physics.js';
import { houseStones, scoreEnd } from './scoring.js';
import { gauss } from './rng.js';

const FROM = { x: SHEET.hackX, y: SHEET.centerY };

// Find the delivery angle whose simulated stop point lands on (tx, ty).
function solveDraw(tx, ty, speed, spin) {
  let angle = Math.atan2(ty - FROM.y, tx - FROM.x);
  for (let i = 0; i < 4; i++) {
    const { stop } = predictPath(angle, speed, spin);
    const errY = stop.y - ty;
    if (Math.abs(errY) < 1.5) break;
    angle -= errY / Math.max(200, tx - FROM.x);
  }
  return angle;
}

// Find the delivery angle whose path passes through (tx, ty) — for takeouts.
function solveHit(tx, ty, speed, spin) {
  let angle = Math.atan2(ty - FROM.y, tx - FROM.x);
  for (let i = 0; i < 4; i++) {
    const { pts } = predictPath(angle, speed, spin);
    let best = null;
    for (const p of pts) {
      const d = Math.hypot(p.x - tx, p.y - ty);
      if (!best || d < best.d) best = { d, y: p.y };
    }
    const errY = best.y - ty;
    if (Math.abs(errY) < 1.5) break;
    angle -= errY / Math.max(200, tx - FROM.x);
  }
  return angle;
}

// Speed that stops at distance d from the hack on empty ice (v^2 = 2 a d),
// nudged up a touch because curl bleeds a little pace.
const speedToStopAt = (x) => Math.sqrt(2 * RULES.friction * Math.max(60, x - FROM.x)) * 1.012;

// state: { stones, team, stonesLeft, oppLeft, end, hammer }
// Returns { angle, speed, spin, kind, label }.
export function chooseShot(state, rng) {
  const { stones, team, stonesLeft, oppLeft, end } = state;
  const ranked = houseStones(stones);
  const tally = scoreEnd(stones);
  const oppBest = ranked.find((r) => r.stone.team !== team);
  const myBest = ranked.find((r) => r.stone.team === team);
  const iCount = tally.team === team;
  const oppCounts = tally.team === 1 - team;
  const lastStone = stonesLeft === 1;
  // The skip gets sharper as the match goes on.
  const skill = clamp(1.15 - end * 0.045, 0.72, 1.15);

  let plan;
  if (oppCounts && oppBest && (lastStone || tally.points >= 2 || stonesLeft <= oppLeft) && rng() < 0.86) {
    // Take out the shot stone.
    const t = oppBest.stone;
    const spin = t.y >= HOUSE.y ? -0.8 : 0.8;
    const speed = 428 + rng() * 26;
    plan = { angle: solveHit(t.x, t.y, speed, spin), speed, spin, kind: 'takeout', label: 'takeout' };
  } else if (iCount && myBest && stonesLeft > 2 && rng() < 0.62) {
    // Guard the counting stone.
    const gx = HOUSE.x - HOUSE.r - 92 - rng() * 40;
    const gy = clamp(myBest.stone.y + gauss(rng, 16), SHEET.y + 60, SHEET.y + SHEET.h - 60);
    const spin = gy >= HOUSE.y ? 0.7 : -0.7;
    const speed = speedToStopAt(gx);
    plan = { angle: solveDraw(gx, gy, speed, spin), speed, spin, kind: 'guard', label: 'guard' };
  } else if (oppBest && !iCount && rng() < 0.3) {
    // Freeze onto the opponent's stone: stop just in front of it.
    const t = oppBest.stone;
    const tx = t.x - SHEET.stoneR * 2 - 4;
    const spin = t.y >= HOUSE.y ? -0.75 : 0.75;
    const speed = speedToStopAt(tx);
    plan = { angle: solveDraw(tx, t.y, speed, spin), speed, spin, kind: 'freeze', label: 'freeze' };
  } else {
    // Draw into the house, favouring the open side of the button.
    const side = myBest && myBest.stone.y > HOUSE.y ? -1 : 1;
    const tx = HOUSE.x + gauss(rng, 26) - (lastStone ? 6 : 0);
    const ty = HOUSE.y + side * (18 + rng() * 44) + gauss(rng, 10);
    const spin = ty >= HOUSE.y ? 0.8 : -0.8;
    const speed = speedToStopAt(tx);
    plan = { angle: solveDraw(tx, ty, speed, spin), speed, spin, kind: 'draw', label: 'draw' };
  }

  // Human error, smaller for the skip's last stones.
  const nerves = lastStone ? 0.8 : 1;
  plan.angle += gauss(rng, 0.0075 * skill * nerves);
  plan.speed = clamp(plan.speed + gauss(rng, 8.5 * skill * nerves), RULES.minSpeed, RULES.maxSpeed);
  return plan;
}
