// Wood (step 11c): trees at the base you can chop, and the woods out past the Sawmill that
// everyone cuts from. Strip the woods and they're empty for everyone, you and the factions.

import { MAP_SIZE } from './data';
import { GameState, buildingAt, debrisAt, hq, isConcrete, rectOf } from './state';
import { seasonOf } from './weather';

export const WOODS_FULL = 3000; // the woods past the Sawmill, in wood
const WOODS_REGROW = 0.01; // a day: the woods grow back a hundredth of what's missing
const WOODS_REGROW_MIN = 6; // and at least this much, unless they're full
export const TREE_WOOD = 10; // one tree at the base
const SAPLING_CHANCE = 0.25; // a day in spring and summer: a new tree comes up on bare soil

/** Take wood from the woods: you get what's there, up to what you asked for. */
export function cutWoods(s: GameState, want: number): number {
  const got = Math.max(0, Math.min(want, s.woods));
  s.woods -= got;
  return got;
}

/** Each day the woods grow back a little, and the odd tree comes up at the base. */
export function woodsDay(s: GameState): void {
  if (s.woods < WOODS_FULL) s.woods = Math.min(WOODS_FULL, s.woods + Math.max(WOODS_REGROW_MIN, (WOODS_FULL - s.woods) * WOODS_REGROW));
  const season = seasonOf(s);
  if ((season === 'spring' || season === 'summer') && Math.random() < SAPLING_CHANCE) sprout(s);
}

/** A tree comes up on a bare soil tile, away from the buildings. */
function sprout(s: GameState): void {
  const trees = s.debris.filter((d) => d.tree).length;
  if (trees >= 30) return;
  const r = rectOf(hq(s));
  for (let tries = 0; tries < 40; tries++) {
    const x = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    const y = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    if (x >= r.x - 2 && x < r.x + r.w + 2 && y >= r.y - 2 && y < r.y + r.h + 2) continue;
    if (isConcrete(s, x, y) || debrisAt(s, x, y) || buildingAt(s, x, y)) continue;
    if (s.buildings.some((b) => { const q = rectOf(b); return x >= q.x - 1 && x <= q.x + q.w && y >= q.y - 1 && y <= q.y + q.h; })) continue;
    s.debris.push({ x, y, marked: false, progress: 0, tree: true });
    return;
  }
}

/** How the woods look to someone who's been there. */
export function woodsText(s: GameState): string {
  const k = s.woods / WOODS_FULL;
  if (k > 0.7) return 'The woods are thick: plenty of wood for anyone who goes out there.';
  if (k > 0.35) return 'The woods are thinning: stumps everywhere near the road.';
  if (k > 0.05) return 'The woods are nearly stripped. What\'s left is far in, and it grows back slowly.';
  return 'The woods are stripped bare. Nothing to cut until they grow back.';
}
