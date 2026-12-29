// End scoring, the curling way: only stones in the house can count; the
// team with the stone closest to the button scores one point for each of
// its stones that lies closer than the opponent's best stone.
import { HOUSE, SHEET } from './config.js';

export const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);

// A stone counts as in the house if any part of it overlaps the outer ring.
export const inHouse = (s) => !s.out && distToButton(s) <= HOUSE.r + SHEET.stoneR;

// Stones in the house, closest first, each tagged with its distance.
export function houseStones(stones) {
  return stones
    .filter(inHouse)
    .map((s) => ({ stone: s, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
}

// Returns { team, points, counting: [stoneIds], best: {0: d, 1: d} }.
// team is -1 for a blank end (nobody scores, hammer stays).
export function scoreEnd(stones) {
  const ranked = houseStones(stones);
  const best = { 0: Infinity, 1: Infinity };
  for (const { stone, d } of ranked) best[stone.team] = Math.min(best[stone.team], d);
  if (ranked.length === 0) return { team: -1, points: 0, counting: [], best };
  const winner = ranked[0].stone.team;
  const limit = best[1 - winner];
  const counting = ranked.filter((r) => r.stone.team === winner && r.d < limit);
  return { team: winner, points: counting.length, counting: counting.map((r) => r.stone.id), best };
}

// Who is counting right now, for the live "shot stone" marker.
export function shotStone(stones) {
  const ranked = houseStones(stones);
  return ranked.length ? ranked[0].stone : null;
}
