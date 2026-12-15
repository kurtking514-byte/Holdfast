// Fire (step 11d): the early, cheap light before any Generator. A Fire Barrel burns wood at
// night so the people near it keep working, warms everyone on winter nights, and cooks for a
// Kitchen next to it. Rain puts it out, and it can set wooden buildings next to it alight.

import { BUILDINGS, BuildingId } from './data';
import { Building, GameState, Rect, rectOf, touches } from './state';
import { isNight } from './zones';
import { floodlit } from './power';

export const FIRE_BURN = 0.5; // wood an hour, each burning barrel, at night
export const FIRE_REACH = 2; // tiles of light around a barrel
export const DARK_MULT = 0.6; // work speed after dark, away from any fire
export const FIRE_COOK = 1.25; // a Kitchen touching a burning barrel cooks more
const CATCH_CHANCE = 0.0015; // an hour, for each wooden building touching a burning barrel: about one night in 60
const CATCH_HEAT = 3; // a heat wave dries everything out
export const WOODEN: BuildingId[] = ['shelter', 'woodshed', 'tower', 'commons'];

type Log = (msg: string) => void;

/** Rain and storms put fires out. */
export const rainedOut = (s: GameState) => s.weather.kind === 'rain' || s.weather.kind === 'storm';

/** Is this barrel burning right now: night, dry, and wood to burn. */
export function burning(s: GameState, b: Building): boolean {
  return b.built && !!BUILDINGS[b.type].fire && isNight(s.time) && !rainedOut(s) && s.res.wood > 0 && !s.quiet; // gone quiet: fires out
}

/** Is this spot within reach of a burning fire? */
export function litAt(s: GameState, r: Rect): boolean {
  if (floodlit(s)) return true; // the Generator's floodlights reach everywhere
  return s.buildings.some((b) => {
    if (!burning(s, b)) return false;
    const f = rectOf(b);
    const dx = Math.max(f.x - (r.x + r.w - 1), r.x - (f.x + f.w - 1), 0);
    const dy = Math.max(f.y - (r.y + r.h - 1), r.y - (f.y + f.h - 1), 0);
    return Math.max(dx, dy) <= FIRE_REACH;
  });
}

/** Work speed from the dark: full by day or by a fire, 60% in the dark. */
export function darkMult(s: GameState, r: Rect): number {
  return isNight(s.time) && !litAt(s, r) ? DARK_MULT : 1;
}

/** A Kitchen cooking over a burning barrel next to it. */
export function cookMult(s: GameState, b: Building): number {
  if (b.type !== 'kitchen') return 1;
  const r = rectOf(b);
  return s.buildings.some((o) => burning(s, o) && touches(r, rectOf(o))) ? FIRE_COOK : 1;
}

/** Would a building here sit right next to a fire (or, for a fire, next to something wooden)? */
export function sparkRisk(s: GameState, type: BuildingId, r: Rect): boolean {
  const isFire = !!BUILDINGS[type].fire;
  if (!isFire && !WOODEN.includes(type)) return false;
  return s.buildings.some((b) => (isFire ? WOODEN.includes(b.type) : !!BUILDINGS[b.type].fire) && touches(r, rectOf(b)));
}

/** A building burns to the ground: it's gone, and whoever worked there has no job. */
export function burnDown(s: GameState, b: Building): void {
  for (const v of s.survivors) if (v.job === b.id) v.job = null;
  s.buildings = s.buildings.filter((o) => o !== b);
}

/** Would a building here put a fire trap and a wooden building side by side? */
export function trapRisk(s: GameState, type: BuildingId, r: Rect): boolean {
  if (type !== 'firetrap' && !WOODEN.includes(type)) return false;
  return s.buildings.some((b) => (type === 'firetrap' ? WOODEN.includes(b.type) : b.type === 'firetrap') && touches(r, rectOf(b)));
}

/** Each hour: the fires eat wood, may catch a wooden building, and we note whether they burned tonight. */
export function fireTick(s: GameState, dt: number, log: Log, burnDown: (b: Building) => void): void {
  const night = isNight(s.time);
  if (!night) {
    // Morning: last night is over. Remember it for morale (warm or cold) until the next one.
    if (s.fireTonight !== null) {
      s.fireNight = s.fireTonight;
      s.fireTonight = null;
    }
    return;
  }
  const fires = s.buildings.filter((b) => burning(s, b));
  if (s.fireTonight === null) s.fireTonight = false;
  if (!fires.length) return;
  s.fireTonight = true;
  s.res.wood = Math.max(0, s.res.wood - fires.length * FIRE_BURN * dt);
  if (s.res.wood <= 0) log('🔥 The fires burned the last of the wood and went out.');
  // Sparks: a wooden building touching a fire may catch
  for (const f of fires) {
    const r = rectOf(f);
    for (const b of s.buildings) {
      if (!b.built || !WOODEN.includes(b.type) || !touches(r, rectOf(b))) continue;
      if (Math.random() < CATCH_CHANCE * (s.weather.kind === 'heat' ? CATCH_HEAT : 1) * dt) {
        burnDown(b);
        log(`🔥 Sparks from a Fire Barrel set the ${BUILDINGS[b.type].name} alight. It burned to the ground.`);
        return;
      }
    }
  }
}
