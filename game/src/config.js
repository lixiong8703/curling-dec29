// Hammer House Curling — shared constants: sheet geometry, teams, tuning.
export const W = 1280;
export const H = 800;

// The sheet, seen from above. The hack is on the left, the house on the right.
export const SHEET = {
  x: 64, y: 158, w: 1152, h: 500,          // ice rectangle
  centerY: 408,                             // centre line
  hackX: 196,                               // delivery point
  hogNearX: 352,                            // near hog line (decorative)
  hogFarX: 852,                             // far hog line: a delivered stone must cross it
  teeX: 1016,                               // tee line through the button
  backX: 1148,                              // back line: stones past it are out
  houseR: 118,                              // outer ring of the house
  stoneR: 17,
};
export const HOUSE = { x: SHEET.teeX, y: SHEET.centerY, r: SHEET.houseR };

export const TEAMS = [
  { id: 0, name: 'EMBER', stone: '#d63a2f', dark: '#8f1f16', light: '#ff8a75', kit: '#b02a20' },
  { id: 1, name: 'GOLD', stone: '#f2b01e', dark: '#9a6b08', light: '#ffd968', kit: '#c78d10' },
];

export const RULES = {
  ends: 8,            // ends in a match (extra ends break a tie)
  stonesPerEnd: 8,    // stones per team per end
  friction: 58,       // px/s^2 of ice friction on a sliding stone
  sweepFriction: 0.68,// sweeping multiplies friction by this (stone runs farther)
  sweepCurl: 0.55,    // sweeping also straightens the curl
  curlAccel: 28,      // peak lateral acceleration from the stone's rotation
  restitution: 0.96,  // stone-on-stone bounciness
  minSpeed: 150,      // slowest delivery (px/s)
  maxSpeed: 478,      // fastest delivery: a hard takeout
  drawSpeed: 308,     // speed that stops on the button, unswept, no curl
  stopSpeed: 5,       // below this a stone is at rest
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
