// Carrying home (section 14.16, step 24c). A squad can only bring back what it can carry: about a
// backpack and two bags each. What's left over is hidden where they found it, for next time. A
// cart carries more, but it's slow and squeaks; a pickup carries a lot and gets there fast, but it
// burns fuel and the engine is heard for blocks. Carts and trucks only cross the river by the
// highway bridge, the one the Tollmen hold: the girders and the weir are for people on foot.

import type { GameState, Trip } from './state';
import type { ResourceId } from './data';
import type { CityZone } from './city';
import { SITE_POS } from './city';
import { CROSSINGS, Crossing, crossingOpen, sameBank, travelHours, tripVia } from './river';
import { fuel } from './power';
import { makeNoise } from './hollows';

type Log = (msg: string) => void;
export type Ride = 'foot' | 'cart' | 'truck';

export const TRAVEL = {
  EACH: 25, // what one person carries home
  AMMO: 0.2, // a round weighs this much, next to a can of food or a bag of scrap
  CART: 50, // more, with a cart
  TRUCK: 160, // and with the pickup
  CART_SLOW: 1.2, // a cart makes the trip this much longer
  TRUCK_FAST: 0.4, // the pickup gets there in this much of the time
  TRUCK_FUEL: 1.2, // fuel for each map cell of road, each way
  TRUCK_NOISE: 25, // the engine, arriving: like this many shots, to the Hollows round the place
  CART_COST: { materials: 15, wood: 15 },
  TRUCK_COST: 120, // materials, and a mechanic at the Workshop to get it running
};

/** What you own to carry things in. */
export const hasRide = (s: GameState, r: Ride) => r === 'foot' || (r === 'cart' ? !!s.rides?.cart : !!s.rides?.truck);

/** The way on wheels: straight on this bank, or round by the highway bridge (null: it's shut). */
export function wheelRoute(s: GameState, z: CityZone): { dist: number; via: Crossing | null } | null {
  const a = SITE_POS[s.site];
  if (sameBank(a, z)) return { dist: Math.hypot(z.x - a.x, z.y - a.y), via: null };
  const c = CROSSINGS.find((x) => x.id === 'highway')!;
  if (!crossingOpen(s, c, 'us')) return null;
  return { dist: Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(z.x - c.x, z.y - c.y) + c.extra, via: c };
}

/** Fuel the pickup needs for a trip there and back. */
export function truckFuel(s: GameState, z: CityZone): number {
  return Math.ceil((wheelRoute(s, z)?.dist ?? 0) * 2 * TRAVEL.TRUCK_FUEL);
}

/** Hours one way, on foot or on wheels. */
export function tripHours(s: GameState, z: CityZone, r: Ride): number {
  if (r === 'foot') return travelHours(s, z);
  const w = wheelRoute(s, z);
  return rideHours(Math.max(1, Math.round(w?.dist ?? 1)), r);
}

/** The way across, on foot or on wheels. */
export const rideVia = (s: GameState, z: CityZone, r: Ride) => (r === 'foot' ? tripVia(s, z) : wheelRoute(s, z)?.via ?? null);

/** Why you can't take it on this trip, or '' if you can. */
export function rideBlocked(s: GameState, z: CityZone, r: Ride): string {
  if (r === 'foot') return '';
  if (!hasRide(s, r)) return r === 'cart' ? 'No cart yet: make one at the Workshop.' : 'No pickup yet: a mechanic can get one running at the Workshop.';
  if (!wheelRoute(s, z)) return 'Over the river, and the Tollmen have shut the highway bridge: only people on foot get across, by the girders or the weir.';
  if (r === 'truck' && fuel(s) < truckFuel(s, z)) return `Not enough fuel: the pickup needs ${truckFuel(s, z)} there and back.`;
  return '';
}

/** How much they can bring home. */
export const capacity = (people: number, r: Ride | undefined) => people * TRAVEL.EACH + (r === 'cart' ? TRAVEL.CART : r === 'truck' ? TRAVEL.TRUCK : 0);

/** Hours one way, by this ride, from the hours it would take by road. */
function rideHours(hours: number, r: Ride | undefined): number {
  return r === 'cart' ? Math.ceil(hours * TRAVEL.CART_SLOW) : r === 'truck' ? Math.max(1, Math.round(hours * TRAVEL.TRUCK_FAST)) : hours;
}

/** Setting out: the pickup takes its fuel up front, and the engine is heard where it's going. */
export function rideOut(s: GameState, z: CityZone, r: Ride): void {
  if (r !== 'truck') return;
  s.fuel = Math.max(0, fuel(s) - truckFuel(s, z));
  makeNoise(s, z.id, TRAVEL.TRUCK_NOISE);
}

const weight = (k: string, n: number) => n * (k === 'ammo' ? TRAVEL.AMMO : 1);

/**
 * Leaving a place: add what was hidden there last time, then keep what they can carry. The rest is
 * hidden there for next time. Returns what they carry, and tells you what stayed behind.
 */
export function packUp(s: GameState, t: Trip, found: Record<ResourceId, number>, log: Log): Record<ResourceId, number> {
  const cache = (s.caches ??= {})[t.zone] ?? {};
  const all = { ...found };
  for (const [k, n] of Object.entries(cache)) all[k as ResourceId] += n ?? 0;
  delete s.caches[t.zone];
  const room = capacity(t.ids.length, t.ride);
  const total = Object.entries(all).reduce((n, [k, v]) => n + weight(k, v), 0);
  if (total <= room) return all;
  // Too much: everything in the same share, and the rest is hidden in a back room for next time
  const keep = room / total;
  const left: Partial<Record<ResourceId, number>> = {};
  for (const k of Object.keys(all) as ResourceId[]) {
    const take = Math.floor(all[k] * keep);
    if (all[k] - take > 0) left[k] = all[k] - take;
    all[k] = take;
  }
  s.caches[t.zone] = left;
  const what = Object.entries(left).map(([k, n]) => `${n} ${k}`).join(', ');
  log(`🎒 They couldn't carry it all. ${what} is hidden there for next time${t.ride === 'truck' ? '' : t.ride === 'cart' ? ': the cart was full' : ': a cart would help'}.`);
  return all;
}

/** Room left for siphoned fuel, after the loot. */
export function roomLeft(t: Trip): number {
  const used = Object.entries(t.carry).reduce((n, [k, v]) => n + weight(k, v), 0);
  return Math.max(0, capacity(t.ids.length, t.ride) - used);
}

/** The squad didn't come back: whatever they took out there is lost with them. */
export function rideLost(s: GameState, t: Trip, log: Log): void {
  if (!t.ride || t.ride === 'foot' || !s.rides) return;
  s.rides[t.ride] = false;
  log(t.ride === 'truck' ? '🛻 The pickup is still out there, keys in it, with nobody to drive it home.' : '🛒 The cart is still out there, lying on its side.');
}

/** Make a cart, or get the pickup running, at the Workshop. */
export function makeRide(s: GameState, r: 'cart' | 'truck', mechanic: boolean, log: Log): void {
  if (hasRide(s, r)) return;
  if (r === 'cart') {
    const c = TRAVEL.CART_COST;
    if (s.res.materials < c.materials || s.res.wood < c.wood) return;
    s.res.materials -= c.materials;
    s.res.wood -= c.wood;
    log('🛒 A handcart: a pallet on two old bike wheels, with sides of planks. It squeaks.');
  } else {
    if (!mechanic || s.res.materials < TRAVEL.TRUCK_COST) return;
    s.res.materials -= TRAVEL.TRUCK_COST;
    log('🛻 A rusty pickup, pushed in off the road and put back together with parts from three others. It starts on the fourth try.');
  }
  (s.rides ??= {})[r] = true;
}

/** On the Workshop's sheet. */
export function ridesHtml(s: GameState, staffed: boolean, mechanic: boolean): string {
  const c = TRAVEL.CART_COST;
  const cart = hasRide(s, 'cart') ? '<li>🛒 <b>Handcart</b> <small class="hint">yours: carries ' + TRAVEL.CART + ' more home, but trips take a fifth longer.</small></li>'
    : `<li><span class="slot-what">🛒 <b>Handcart</b> <small class="hint">Carries ${TRAVEL.CART} more home. Trips take a fifth longer.</small></span>
      <button class="btn small" data-action="make-ride" data-what="cart" ${staffed && s.res.materials >= c.materials && s.res.wood >= c.wood ? '' : 'disabled'}>🔩 ${c.materials} 🪵 ${c.wood}</button></li>`;
  const truck = hasRide(s, 'truck') ? `<li>🛻 <b>Pickup</b> <small class="hint">yours: carries ${TRAVEL.TRUCK} more and gets there fast, for fuel. The engine carries for blocks.</small></li>`
    : `<li><span class="slot-what">🛻 <b>Pickup</b> <small class="hint">Carries ${TRAVEL.TRUCK} more and gets there in well under half the time, but it burns fuel and the engine draws the Hollows. ${mechanic ? '' : 'Needs a mechanic at the Workshop.'}</small></span>
      <button class="btn small" data-action="make-ride" data-what="truck" ${mechanic && s.res.materials >= TRAVEL.TRUCK_COST ? '' : 'disabled'}>🔩 ${TRAVEL.TRUCK_COST}</button></li>`;
  return `<p><b>Carrying home</b> <small class="hint">(each person carries about ${TRAVEL.EACH}; the rest is hidden where they found it)</small></p><ul class="slots gear">${cart}${truck}</ul>`;
}

/** The choice on the squad panel. */
export function rideHtml(s: GameState, z: CityZone, people: number, ride: Ride): string {
  if (!s.rides?.cart && !s.rides?.truck) return `<p class="hint">🎒 They can carry about ${capacity(people, 'foot')} home between them. More than that stays hidden there for next time.</p>`;
  const btn = (r: Ride, label: string) => {
    const why = rideBlocked(s, z, r);
    if (r !== 'foot' && !hasRide(s, r)) return '';
    return `<button class="btn small${ride === r ? ' primary' : ''}" data-action="squad-ride" data-what="${r}" ${why ? `disabled title="${why}"` : ''}>${label}</button>`;
  };
  const why = rideBlocked(s, z, ride);
  return `<div class="row wrap"><span>Take</span>${btn('foot', '🚶 On foot')}${btn('cart', '🛒 The cart')}${btn('truck', `🛻 The pickup (⛽ ${truckFuel(s, z)})`)}</div>
    <p class="hint">🎒 They can carry about ${capacity(people, ride)} home.${ride === 'truck' ? ' The engine will be heard for blocks round there.' : ''}${why ? ` <span class="bad">${why}</span>` : ''}</p>`;
}
