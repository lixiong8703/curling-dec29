// Deterministic screenshot scenes (?shot=cover|aim|sweep|tally). Each one is
// a real game state rendered by the game's own code: a sheet from above,
// the house, stones from both teams, a brush trail, and the end / hammer /
// score scoreboard. Physics is frozen in shot mode so the frame is stable.
import { SHEET, HOUSE } from './config.js';
import { makeStone, deliver } from './physics.js';
import { scoreEnd } from './scoring.js';

function place(g, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  g.stones.push(s);
  return s;
}

// A long glossy brush trail behind a sliding stone, as sweeping leaves it.
function brushTrail(g, stone, length) {
  const sp = Math.hypot(stone.vx, stone.vy) || 1;
  const dx = stone.vx / sp, dy = stone.vy / sp;
  for (let d = 26; d < length; d += 24) {
    g.trails.push({
      x: stone.x - dx * d, y: stone.y - dy * d + Math.sin(d / 90) * 6,
      dx, dy, life: 9 - d / length * 5.5, maxLife: 9,
    });
  }
}

function houseCluster(g) {
  // A lived-in house: both teams counting, guards out front.
  place(g, 0, HOUSE.x - 18, HOUSE.y - 26, 0.7);          // Ember, shot stone
  place(g, 1, HOUSE.x + 34, HOUSE.y + 30, -0.5);         // Gold close behind
  place(g, 0, HOUSE.x + 58, HOUSE.y - 52, 1.9);
  place(g, 1, HOUSE.x - 64, HOUSE.y + 48, 2.6);
  place(g, 0, HOUSE.x - 88, HOUSE.y - 8, -1.2);
  place(g, 1, HOUSE.x + 6, HOUSE.y + 84, 0.2);
  place(g, 1, HOUSE.x - 196, HOUSE.y - 58, 1.1);         // Gold guard
  place(g, 0, HOUSE.x - 238, HOUSE.y + 66, -0.8);        // Ember guard
}

export function setupShot(g, name) {
  g.shotMode = true;
  if (name === 'cover') {
    g.end = 4; g.scores = [5, 4]; g.hammer = 1; g.thrown = [6, 5];
    houseCluster(g);
    const sliding = place(g, 1, 688, SHEET.centerY + 34, -0.6);
    deliver(sliding, -0.045, 238, -0.8);
    g.delivered = sliding;
    g.phase = 'slide'; g.turnTeam = 1; g.sweeping = true; g.canSweep = true;
    brushTrail(g, sliding, 430);
    g.hint = 'GOLD sweeps the draw in — EMBER holds shot stone';
  } else if (name === 'aim') {
    g.end = 2; g.scores = [1, 1]; g.hammer = 0; g.thrown = [3, 4];
    place(g, 1, HOUSE.x - 30, HOUSE.y + 18, 0.9);
    place(g, 0, HOUSE.x + 52, HOUSE.y - 44, -0.4);
    place(g, 1, HOUSE.x - 210, HOUSE.y - 30, 2.2);
    place(g, 0, HOUSE.x - 150, HOUSE.y + 92, 1.4);
    g.phase = 'aim'; g.turnTeam = 0;
    g.aim = { angle: -0.028, power: 0.47, spin: 0.8, charging: true };
    g.hint = 'EMBER to throw — aim, curl, hold & release';
  } else if (name === 'sweep') {
    g.end = 6; g.scores = [6, 6]; g.hammer = 0; g.thrown = [8, 8];
    houseCluster(g);
    const sliding = place(g, 0, 742, SHEET.centerY - 52, 0.5);
    deliver(sliding, 0.055, 196, 0.8);
    g.delivered = sliding;
    g.phase = 'slide'; g.turnTeam = 0; g.sweeping = true; g.canSweep = true;
    brushTrail(g, sliding, 500);
    g.hint = 'Last EMBER stone of the end — sweep it home!';
  } else if (name === 'tally') {
    g.end = 5; g.scores = [7, 5]; g.hammer = 1; g.thrown = [8, 8];
    place(g, 0, HOUSE.x - 16, HOUSE.y - 20, 0.7);
    place(g, 0, HOUSE.x + 40, HOUSE.y + 36, -0.5);
    place(g, 1, HOUSE.x + 74, HOUSE.y - 58, 1.9);
    place(g, 1, HOUSE.x - 70, HOUSE.y + 54, 2.6);
    place(g, 0, HOUSE.x - 96, HOUSE.y - 4, -1.2);
    place(g, 1, HOUSE.x - 205, HOUSE.y - 64, 1.1);
    const tally = scoreEnd(g.stones);
    g.counting = new Set(tally.counting);
    g.phase = 'tally'; g.turnTeam = 0;
    g.banner = { title: `EMBER scores ${tally.points}`, sub: 'End 5 complete — GOLD takes the hammer into End 6' };
    g.hint = 'Counting stones ringed in gold — measured from the button';
  } else {
    return false;
  }
  return true;
}
