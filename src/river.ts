// The river through Kestrel Falls, and the few ways left across it (section 14.9, step 17a).
// The Tollmen blew the bridges in the first week; only the highway bridge still stands. On foot
// there are two other ways: the twisted girders of the rail bridge, and the weir when the river
// is low. Trips and hordes both have to go round by one of them.

import type { GameState } from './state';
import { moodOf } from './factions';
import { seasonOf, dayOf, SEASON_DAYS } from './weather';
import type { CityZone } from './city';
import { SITE_POS } from './city';
import { flooding, heldLow } from './dam';
import { OUTPOST, restStop } from './outposts';
import { CROSSINGS, Crossing, CrossingId, P, crossing, sameBank } from './geo';

export * from './geo';

const SLIP = 0.06; // the chance someone slips on the girders, each way
const BAG_LOST = 0.12; // the chance a bag goes in the river on the way home, girders or weir
const NEAR = 0.45; // this close to a crossing, you're on it: either bank

/** Spring melt fills the river for the first week of spring, and so does rain while it lasts. */
export function riverHigh(s: GameState): boolean {
  if (flooding(s)) return true; // the sluices are open: the low town is under water
  if (heldLow(s)) return false; // whoever holds the dam keeps the water down
  const k = s.weather.kind;
  const intoSeason = (dayOf(s) - 1) % SEASON_DAYS;
  return k === 'rain' || k === 'storm' || (seasonOf(s) === 'spring' && intoSeason < 7);
}

/** The Tollmen let you over their bridge unless they're out for your blood. */
export function bridgeShut(s: GameState): boolean {
  const t = s.factions.tollmen;
  return !t.gone && moodOf(t.score) === 'Hostile';
}

/** Harlan let you over their bridge unless they want nothing to do with you (14.16b). */
export function harlanOpen(s: GameState): boolean {
  const h = s.factions.harlan;
  return !h || h.gone || moodOf(h.score) !== 'Hostile';
}

/** Can they go this way today? The Hollows can't climb girders, but they wade a low weir and
 * shuffle over the bridge like anything else. */
export function crossingOpen(s: GameState, c: Crossing, who: 'us' | 'horde'): boolean {
  if (c.id === 'highway') return who === 'horde' || !bridgeShut(s);
  if (c.id === 'girders') return who === 'us';
  if (c.id === 'harlan') return who === 'horde' || harlanOpen(s); // Harlan's: they shut it to people they're at war with
  return !riverHigh(s);
}

/** The way from a to b: straight if they're on the same bank (or one of them is on a crossing
 * they can use), or else by the best way across that's open. */
export function routeVia(s: GameState, a: P, b: P, who: 'us' | 'horde'): { dist: number; via: Crossing | null } {
  const straight = Math.hypot(b.x - a.x, b.y - a.y);
  if (sameBank(a, b)) return { dist: straight, via: null };
  const open = CROSSINGS.filter((c) => crossingOpen(s, c, who));
  if (open.some((c) => Math.hypot(c.x - a.x, c.y - a.y) < NEAR || Math.hypot(c.x - b.x, c.y - b.y) < NEAR)) return { dist: straight, via: null };
  let best: { dist: number; via: Crossing | null } = { dist: straight * 3, via: null }; // no way across: never happens, the girders are always there
  for (const c of open) {
    const d = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y) + c.extra;
    if (d < best.dist || !best.via) best = { dist: d, via: c };
  }
  return best;
}

/** Travel hours from the base to a zone, one way, round by a crossing if it's over the river. */
export function travelHours(s: GameState, z: CityZone): number {
  return Math.max(1, Math.round(routeVia(s, SITE_POS[s.site], z, 'us').dist * (restStop(s, z) ? OUTPOST.REST : 1))); // an outpost on the way: they rest there
}

/** Which way your people would cross to get there, if they have to. */
export const tripVia = (s: GameState, z: CityZone) => routeVia(s, SITE_POS[s.site], z, 'us').via;

/** The next point a horde walks to on its way to p: p itself, or first the way across. */
export function hordeStep(s: GameState, h: P, p: P): P {
  const r = routeVia(s, h, p, 'horde');
  return r.via ? { x: r.via.x, y: r.via.y } : p;
}

/** A line for the zone panel: the way they'd go, if it's over the river. */
export function routeText(s: GameState, z: CityZone): string {
  const c = tripVia(s, z);
  if (!c) return '';
  const why = c.id !== 'highway' && bridgeShut(s) ? " (the Tollmen won't let you over the highway bridge)" : '';
  const risk = c.id === 'girders' ? ' Slow, and a slip could cost someone.' : c.id === 'weir' ? ' Slow and wet, and only while the river is low.' : '';
  return ` Across the river, by ${c.name}${why}.${risk}`;
}

/** Coming home over the girders or the weir: someone may slip, or a bag may go in the river. */
export function crossingMishap(
  via: CrossingId | undefined,
  people: { name: string; injury: number }[],
  carry: Record<string, number> | null,
  log: (m: string) => void,
): void {
  const c = crossing(via);
  if (!c || !c.foot || !people.length) return;
  if (c.id === 'girders' && Math.random() < SLIP * 2) {
    const v = people[Math.floor(Math.random() * people.length)];
    v.injury += 3 + Math.floor(Math.random() * 4);
    log(`🌊 ${v.name} slipped on the girders of the rail bridge and caught themselves on the steel, hard. They're hurt, but home.`);
  }
  if (carry && Math.random() < BAG_LOST) {
    const k = Object.keys(carry).sort((a, b) => carry[b] - carry[a])[0];
    if (k && carry[k] >= 3) {
      const lost = Math.ceil(carry[k] / 3);
      carry[k] -= lost;
      log(`🌊 A bag went in the river on the way back over ${c.name}: ${lost} ${k} gone downstream.`);
    }
  }
}

/** How the river is, for the Journal. */
export function riverText(s: GameState): string {
  const high = riverHigh(s);
  const shut = bridgeShut(s);
  if (!high && !shut) return '';
  return [
    high ? 'The river is high: nobody gets across the weir.' : '',
    shut ? "The Tollmen won't let you over the highway bridge. Across the river means the rail bridge girders." : '',
  ].filter(Boolean).join(' ');
}
