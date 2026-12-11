// The Hollows of the whole city (section 14.2, step 10d). Between the zones, the streets hold a
// real number of wandering Hollows. Everything that adds undead to a zone takes them from the
// streets: zones filling back up, gunfire drawing them in, the Choir leading them on ropes. If
// the streets are empty, nothing comes. Noise from anyone, you or a faction war, draws them for
// days, and faction guards have to fight off the ones that wander up, with real ammo.

import type { GameState } from './state';
import { REGROW_CAP, REGROW_CLEARED_DAYS, REGROW_UNCLEARED_DAYS, cityZone, the, zonesFor } from './city';
import { FactionId, GUARD_AMMO, abandonZone, nameIn, newsOf } from './factions';

type Log = (msg: string) => void;

export const STREETS_START = 60; // wandering Hollows in the city's streets on day one
const DRIFT_IN = 5; // a day, down the highway from the towns around Kestrel Falls
const TURN = 0.5; // the share of the dead in a faction fight whose bodies rise before anyone deals with them
const NOISE_FADE = 0.5; // what's left of a zone's noise after a day
const NOISE_PER_SHOT = 0.2; // one Hollow drawn for every five shots
const ZONE_FULL = 2; // times its starting number: past this, the rest mill about in the streets
const VISIT_FROM = 3; // the day wanderers start finding faction zones
const CALM_CHANCE = 0.05; // a day, from day 6
const BITE_ARMED = 0.03; // the chance a Hollow gets a guard who has bullets
const BITE_KNIFE = 0.12; // and one who has to use a knife

const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;

/** Takes up to n Hollows from the streets; returns how many came. */
export function fromStreets(s: GameState, n: number): number {
  const got = Math.max(0, Math.min(Math.floor(n), Math.floor(s.wild)));
  s.wild -= got;
  return got;
}

/** Noise in a zone: Hollows will walk toward it over the next days. */
export function makeNoise(s: GameState, zone: string, shots: number): void {
  if (shots <= 0) return;
  s.noise[zone] = (s.noise[zone] ?? 0) + shots * NOISE_PER_SHOT;
}

/** People died in the city: some of them get up again and join the streets. */
export function theDeadRise(s: GameState, dead: number): void {
  for (let i = 0; i < dead; i++) if (Math.random() < TURN) s.wild++;
}

/** Is today one of the quiet days? */
export const isCalm = (s: GameState) => s.calm === dayOf(s);

/**
 * Faction guards deal with Hollows that wander up to their zone: two bullets each if they have
 * them, knives if not. Sometimes one of the guards is bitten. If nobody is left, the zone is
 * overrun and the Hollows stay.
 */
export function siege(s: GameState, zone: string, n: number, log: Log): void {
  const r = s.city[zone];
  const id = r.holder as FactionId;
  const f = s.factions[id];
  let shots = 0;
  let lost = 0;
  let left = 0; // Hollows still standing at the end
  for (let i = 0; i < n; i++) {
    if (!(r.guards ?? 0)) {
      left++;
      continue;
    }
    const armed = f.stock.ammo >= 2 && shots < (r.guards ?? 0) * GUARD_AMMO[id];
    if (armed) {
      f.stock.ammo -= 2;
      shots += 2;
    } else if (Math.random() < 0.2) left++; // a knife doesn't always finish it
    if (Math.random() < (armed ? BITE_ARMED : BITE_KNIFE)) {
      r.guards!--;
      f.people = Math.max(0, f.people - 1);
      lost++;
      theDeadRise(s, 1);
    }
  }
  makeNoise(s, zone, shots / 2); // the gunfire draws a few more, but less than a real fight
  const z = cityZone(zone)!;
  if (!(r.guards ?? 0)) {
    abandonZone(s, zone);
    const room = Math.max(0, Math.ceil(r.start * ZONE_FULL) + 4 - r.undead);
    r.undead += Math.min(room, left);
    s.wild += left - Math.min(room, left);
    newsOf(s, `Hollows overran ${f.met ? nameIn(id) : 'whoever held'} ${the(z.name)}. Nobody holds it now.`, log, f.met ? id : undefined);
  } else if (lost && f.met) {
    newsOf(s, `Hollows came at ${nameIn(id)} at ${the(z.name)} in the night. ${lost === 1 ? 'One of them was bitten.' : `${lost} of them were bitten.`}`, log, id);
  }
}

/** Once a day, at midnight: the streets fill and drain, noise draws the dead, and faction guards stand their ground. */
export function hollowsDay(s: GameState, day: number, log: Log): void {
  s.wild += DRIFT_IN;
  // Some days the Hollows just go quiet, everywhere at once
  if (day >= 6 && Math.random() < CALM_CHANCE) {
    s.calm = day + 1;
    newsOf(s, 'The Hollows went quiet last night. All over town they stood still, heads tilted, as if listening to something. Nobody knows why.', log);
  }
  const calm = s.calm === day + 1;
  if (!calm && s.weather.kind === 'storm') thunder(s, log);
  // Noise draws them in, whoever made it
  for (const [zone, n] of Object.entries(s.noise)) {
    const r = s.city[zone];
    if (r && !calm && !r.claimed) {
      const come = fromStreets(s, n);
      if (r.holder) {
        if (come) siege(s, zone, come, log);
      } else {
        const room = Math.max(0, Math.ceil(r.start * ZONE_FULL) + 4 - r.undead);
        r.undead += Math.min(room, come);
        s.wild += come - Math.min(room, come);
      }
    }
    const left = n * NOISE_FADE;
    if (left < 0.5) delete s.noise[zone];
    else s.noise[zone] = left;
  }
  if (calm) return;
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r || r.claimed) continue;
    if (r.holder) {
      // Wanderers find faction zones too, more often when the streets are full
      if (day >= VISIT_FROM && Math.random() < Math.min(0.5, s.wild / 200)) {
        const come = fromStreets(s, 1 + Math.floor(Math.random() * 3));
        if (come) siege(s, z.id, come, log);
      }
      continue;
    }
    // Zones nobody holds fill back up slowly, from the streets
    if (s.trip?.kind === 'squad' && s.trip.zone === z.id && s.trip.phase === 'out' && s.trip.hours <= 0) continue; // a fight is on there
    const every = r.undead === 0 ? REGROW_CLEARED_DAYS : REGROW_UNCLEARED_DAYS;
    if (day % every === 0 && r.undead < Math.ceil(r.start * REGROW_CAP)) r.undead += fromStreets(s, 1);
  }
}

/**
 * Thunder: like a gunshot everywhere at once. Hollows pour out of the zones into the streets,
 * and the streets wash up against whoever holds a zone. Somebody may be overrun by morning.
 */
const THUNDER_STIR = 0.25; // the share of each zone's Hollows that wander out
function thunder(s: GameState, log: Log): void {
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r || r.claimed || r.holder || r.undead <= 0) continue;
    const out = Math.round(r.undead * THUNDER_STIR);
    r.undead -= out;
    s.wild += out;
  }
  const held = Object.keys(s.city).filter((z) => s.city[z].holder);
  for (const zone of held) {
    const come = fromStreets(s, 2 + Math.floor(Math.random() * 4));
    if (come && s.city[zone].holder) siege(s, zone, come, log);
  }
  newsOf(s, 'Thunder all night. The Hollows were on the move everywhere, howling at the sky.', log);
}

/** How the streets look, for the Journal. */
export function streetsText(s: GameState): string {
  const n = s.wild;
  const busy = n < 20 ? 'The streets are nearly empty of Hollows.' : n < 60 ? 'A few Hollows wander the streets between zones.'
    : n < 120 ? 'Plenty of Hollows wander the streets between zones.' : 'The streets are crawling with Hollows.';
  return isCalm(s) ? `${busy} Today they stand still and quiet.` : busy;
}

/** A line for a zone's panel when noise there is drawing them in. */
export function noiseText(s: GameState, zone: string): string {
  const n = s.noise[zone] ?? 0;
  return n >= 3 ? 'All the gunfire here lately is drawing Hollows in from the streets.' : n >= 1 ? 'There was gunfire here lately. Hollows will wander in.' : '';
}
