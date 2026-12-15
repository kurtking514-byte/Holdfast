// Nests (step 12d, section 14.4). A zone nobody holds and nobody cleans out can grow a nest: a
// mound of rags and bodies where the Hollows bed down. It keeps drawing more of them in from the
// country round the city, filling the zone and spilling into the streets, until somebody burns
// it. You burn one in the fight there, with fire (zone.ts). The factions burn the ones near
// their homes too, with their own wood and people, all but the Choir, who leave candles instead.

import type { GameState } from './state';
import { CITY, ZoneRecord, cityZone, the, zonesFor } from './city';
import { FACTIONS, FACTION_IDS, FactionId, nameIn, newsOf } from './factions';
import { isCalm, makeNoise, theDeadRise } from './hollows';
import { radioOn } from './hordes';

type Log = (msg: string) => void;

export const NEST_FROM = 10; // the first day one can start
const NEST_CHANCE = 0.03; // a day, for each zone left full of Hollows
export const HORDE_NEST = 0.3; // the chance a horde that settles in an empty zone leaves one
const MAX_NESTS = 3;
const GROW_MAX = 3; // Hollows a day, at most
const SPILL = 1; // a day into the streets, once the zone is packed
const GROW_WEEK = 7; // one more a day for every week it has stood
const NEST_FULL = 2.5; // times the zone's starting number, plus 4: past this they spill into the streets
const BURN_REACH = 4; // map cells from a faction's home: close enough to be their problem
const BURN_CHANCE = 0.15; // a day, for a faction that can
const BURN_PEOPLE = 6; // they need this many to spare a party
export const BURN_WOOD = 6; // wood it takes them
const BITE_ARMED = 0.03;
const BITE_KNIFE = 0.1;

export interface Nest {
  since: number; // the day it appeared
  known: boolean; // the player knows it's there
  candles?: boolean; // the Choir has been to it
}

const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;
export const nestCount = (s: GameState) => Object.values(s.city).filter((r) => r.nest).length;

/** The zone's own record grows a nest. Known at once if your radio is on. */
export function startNest(s: GameState, zone: string, log: Log, why: string): void {
  const r = s.city[zone];
  if (!r || r.nest || r.claimed || r.holder || nestCount(s) >= MAX_NESTS) return;
  r.nest = { since: dayOf(s), known: radioOn(s) };
  const name = the(cityZone(zone)?.name ?? '');
  if (r.nest.known) newsOf(s, `${why} The Hollows have made a nest in ${name}. More of them will gather there every day until somebody burns it.`, log);
}

/** Once a day, at midnight: nests draw more Hollows in, new ones start, and the factions burn some. */
export function nestsDay(s: GameState, day: number, log: Log): void {
  const calm = isCalm(s);
  for (const [zone, r] of Object.entries(s.city)) {
    if (!r.nest) continue;
    if (r.claimed || r.holder) {
      delete r.nest;
      r.burned = Math.floor(s.time / 24) + 1; // the map remembers (step 17d)
      continue;
    }
    if (!calm) grow(s, r, day);
    if (!calm) factionsBurn(s, zone, log);
  }
  if (calm || day + 1 < NEST_FROM || nestCount(s) >= MAX_NESTS) return;
  // A zone left full of Hollows: one day they bed down there
  const busy = s.trip?.zone;
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r || r.nest || r.claimed || r.holder || z.id === busy) continue;
    if (r.undead < Math.max(3, r.start) || Math.random() >= NEST_CHANCE) continue;
    startNest(s, z.id, log, `Word on the radio:`);
    return; // one a night at most
  }
}

/** More of them come in: they fill the zone, and once it's packed a few spill into the streets. */
function grow(s: GameState, r: ZoneRecord, day: number): void {
  const n = Math.min(GROW_MAX, 1 + Math.floor((day + 1 - r.nest!.since) / GROW_WEEK));
  const room = Math.max(0, Math.ceil(r.start * NEST_FULL) + 4 - r.undead);
  const stay = Math.min(room, n);
  r.undead += stay;
  if (stay < n) s.wild += SPILL; // packed: a few wander off into the streets
}

/** A faction with a nest on its doorstep may burn it: wood, a few bullets, and sometimes a bite. */
function factionsBurn(s: GameState, zone: string, log: Log): void {
  const r = s.city[zone];
  const z = cityZone(zone);
  if (!z || !r.nest) return;
  const name = the(z.name);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || f.people < BURN_PEOPLE) continue;
    const home = cityZone(FACTIONS[id].home);
    if (!home || Math.hypot(home.x - z.x, home.y - z.y) > BURN_REACH) continue;
    if (id === 'choir') {
      // The Choir doesn't burn them: to them the Hollows are lost souls
      if (!r.nest.candles && Math.random() < BURN_CHANCE) {
        r.nest.candles = true;
        newsOf(s, `${nameIn(id, true)} went to the nest in ${name} with candles, and sang to the Hollows there. They left the candles burning.`, log, f.met ? id : undefined);
      }
      continue;
    }
    if ((f.stock.wood ?? 0) < BURN_WOOD || Math.random() >= BURN_CHANCE) continue;
    burnByFaction(s, id, zone, log);
    return;
  }
}

/** They go in at dawn with torches. The nest burns; half its Hollows burn or are shot, the rest scatter. */
function burnByFaction(s: GameState, id: FactionId, zone: string, log: Log): void {
  const r = s.city[zone];
  const f = s.factions[id];
  const n = r.undead;
  f.stock.wood -= BURN_WOOD;
  const shots = Math.min(Math.floor(f.stock.ammo), n);
  f.stock.ammo -= shots;
  let bitten = 0;
  for (let i = 0; i < Math.ceil(n / 2); i++) if (Math.random() < (i < shots ? BITE_ARMED : BITE_KNIFE)) bitten++;
  bitten = Math.min(bitten, 2, f.people - 1);
  f.people -= bitten;
  theDeadRise(s, bitten);
  const killed = Math.ceil(n / 2);
  s.wild += n - killed;
  r.undead = 0;
  delete r.nest;
  r.burned = Math.floor(s.time / 24) + 1; // the map remembers (step 17d)
  makeNoise(s, zone, shots);
  const who = f.met ? nameIn(id, true) : 'Somebody';
  const cost = bitten ? ` ${bitten === 1 ? 'One of them was' : `${bitten} of them were`} bitten.` : '';
  newsOf(s, `Smoke over ${the(cityZone(zone)?.name ?? '')} at dawn: ${who} burned out the Hollows' nest there.${cost}`, log, f.met ? id : undefined);
}

/** A nest the player has seen: scouted, or fought in. */
export function seeNest(s: GameState, zone: string): void {
  const r = s.city[zone];
  if (r?.nest) r.nest.known = true;
}

/** Your squad set the nest alight. */
export function nestBurned(s: GameState, zone: string, log: Log): void {
  const r = s.city[zone];
  if (!r?.nest) return;
  delete r.nest;
  r.burned = Math.floor(s.time / 24) + 1; // the map remembers (step 17d)
  log(`🔥 The nest in ${the(cityZone(zone)?.name ?? '')} is ash. No more Hollows will gather there.`);
}

/** A line for a zone's panel. */
export function nestText(s: GameState, zone: string): string {
  const n = s.city[zone]?.nest;
  if (!n?.known) return '';
  const days = dayOf(s) - n.since;
  const more = Math.min(GROW_MAX, 1 + Math.floor(days / GROW_WEEK));
  return `A nest: a mound of rags and bodies where the Hollows bed down. ${more === 1 ? 'One more of them gathers' : `${more} more of them gather`} here every night until somebody burns it. Take wood, and set it alight in the fight.${n.candles ? ' Somebody has left candles round it.' : ''}`;
}

/** The nests you know of, for the Journal. */
export function nestsText(s: GameState): string[] {
  return CITY.filter((z) => s.city[z.id]?.nest?.known).map((z) => `A nest of Hollows in ${the(z.name)}.`);
}
