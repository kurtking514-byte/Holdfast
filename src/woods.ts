// Wood (step 11c): trees at the base you can chop, and the woods out past the Sawmill that
// everyone cuts from. Strip the woods and they're empty for everyone, you and the factions.

import { MAP_SIZE } from './data';
import { GameState, buildingAt, debrisAt, hq, isConcrete, rectOf } from './state';
import { seasonOf } from './weather';
import { CITY, the } from './city';
import { FactionId, abandonZone, nameIn, newsOf } from './factions';
import { spawnHorde } from './hordes';

type Log = (msg: string) => void;

export const WOODS_FULL = 3000; // the woods past the Sawmill, in wood
const WOODS_REGROW = 0.02; // a day: the woods grow back a fiftieth of what's missing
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

// ---------- Wildfires (step 12d) ----------

const FIRE_SUMMER = 0.015; // a day: a dry summer day
const FIRE_HEAT = 0.08; // a heat wave
const FIRE_DAYS_MIN = 2;
const FIRE_DAYS_MAX = 4;
const FIRE_EATS = 0.25; // of what's left in the woods, each day it burns
const DRIVEN_MIN = 15; // Hollows driven out of the woods, new to the city
const DRIVEN_MAX = 30;

const SAWMILL = CITY.find((z) => z.woods)!;

/** Once a day: a dry summer can set the woods alight. It burns for days, and drives the Hollows out. */
export function wildfireDay(s: GameState, day: number, log: Log): void {
  const wet = s.weather.kind === 'rain' || s.weather.kind === 'storm' || s.weather.kind === 'snow';
  if (s.wildfire > 0) {
    s.wildfire--;
    s.woods = Math.max(0, s.woods - Math.round(s.woods * FIRE_EATS));
    if (wet || s.wildfire <= 0) {
      s.wildfire = 0;
      s.woodsBurnt = day; // the woods stay black on the map for a while (step 17d)
      newsOf(s, wet ? 'The rain put the wildfire out. The woods north of the river are black and smoking.' : `The wildfire in the woods has burned itself out. What's left of the woods north of the river is black stumps and ash.`, log);
    }
    return;
  }
  if (wet || day + 1 < 4 || s.woods < WOODS_FULL * 0.5) return; // burnt woods don't burn again until they grow back
  const chance = s.weather.kind === 'heat' ? FIRE_HEAT : seasonOf(s) === 'summer' ? FIRE_SUMMER : 0;
  if (Math.random() >= chance) return;
  startWildfire(s, log);
}

/** The woods catch: whoever holds the Sawmill loses it for now, and the Hollows come out of the trees. */
export function startWildfire(s: GameState, log: Log): void {
  s.wildfire = FIRE_DAYS_MIN + Math.floor(Math.random() * (FIRE_DAYS_MAX - FIRE_DAYS_MIN + 1));
  const z = SAWMILL;
  const r = s.city[z.id];
  newsOf(s, 'Smoke over the woods north of the river: a wildfire. You can see the glow from here at night.', log);
  let driven = DRIVEN_MIN + Math.floor(Math.random() * (DRIVEN_MAX - DRIVEN_MIN + 1));
  if (r) {
    if (r.holder) {
      const id = r.holder as FactionId;
      abandonZone(s, z.id);
      newsOf(s, `${s.factions[id].met ? nameIn(id, true) : 'Whoever held it'} ran from ${the(z.name)} ahead of the fire.`, log, s.factions[id].met ? id : undefined);
    } else if (r.claimed) {
      log(`🔥 The fire is all round ${the(z.name)}. Nothing will come from it until it burns out.`);
    }
    driven += r.undead; // the ones in the yard run with the rest
    r.undead = 0;
  }
  spawnHorde(s, z.x, z.y, driven, log, `About ${driven} Hollows came stumbling out of the burning woods.`);
}

/** Is the Sawmill cut off by a fire right now? */
export const burningWoods = (s: GameState, zone: string) => s.wildfire > 0 && !!CITY.find((z) => z.id === zone)?.woods;
