// The dam above town (section 14.9, step 17c). Whoever holds it holds the river: hold the water
// low, so the weir can be walked whatever the weather, or open the sluices and flood the low
// town: the Hollows by the river are swept away, and so is whatever the people living there
// had put by. Everybody knows who holds the dam.

import type { GameState } from './state';
import { CITY, cityZone, the } from './city';
import { P, RIVER } from './geo';
import { FACTIONS, FACTION_IDS } from './factions';
import { deed } from './reputation';

type Log = (msg: string) => void;

export const MAST_RADIO = 1.5; // the radio station held: your Radio Tower finds people this much faster

const FLOOD_HOURS = 72; // how long the low town is under water
const REFILL_DAYS = 14; // before the lake is full enough to do it again
const LOW_GROUND = 1.0; // this close to the river is the low town
const SWEPT = 0.7; // the share of the Hollows by the river that go downstream
const SPOILED = 0.4; // the share of a riverside faction's food and materials that's ruined
const ANGER = 25; // how much they hate whoever did it

/** How far a place is from the river. */
export function riverDist(p: P): number {
  let d = Infinity;
  for (const q of RIVER) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y));
  return d;
}

export const damHeld = (s: GameState) => !!s.city.dam?.claimed;
/** The low town is flooded right now. */
export const flooding = (s: GameState) => (s.dam?.flood ?? 0) > s.time;
/** You hold the water low: the weir is open whatever the weather (unless you flood the town). */
export const heldLow = (s: GameState) => damHeld(s) && !!s.dam?.low;

/** Can the sluices be opened now? Not till the lake has filled again. */
export function canFlood(s: GameState): boolean {
  return damHeld(s) && !flooding(s) && s.time >= (s.dam?.refill ?? 0);
}

export function setLow(s: GameState, low: boolean, log: Log): void {
  if (!damHeld(s)) return;
  s.dam = { ...(s.dam ?? {}), low };
  log(low
    ? '🌊 Your people at the dam let the water down, slowly. The weir stays low enough to walk, rain or not.'
    : '🌊 Your people at the dam let the river run as it likes again.');
}

/** Open the sluices: three days of flood in the low town. */
export function openSluices(s: GameState, log: Log): void {
  if (!canFlood(s)) return;
  s.dam = { ...(s.dam ?? {}), flood: s.time + FLOOD_HOURS, refill: s.time + REFILL_DAYS * 24 };
  let swept = 0;
  const places: string[] = [];
  for (const z of CITY) {
    const r = s.city[z.id];
    if (!r || z.home || riverDist(z) > LOW_GROUND) continue;
    const n = Math.round(r.undead * SWEPT);
    if (n) {
      r.undead -= n;
      swept += n;
      places.push(z.name);
    }
  }
  for (const h of s.hordes) {
    if (riverDist(h) > LOW_GROUND) continue;
    const n = Math.round(h.size * SWEPT);
    h.size -= n;
    swept += n;
  }
  s.hordes = s.hordes.filter((h) => h.size > 0);
  // The people living by the river lose what they had put by, and they know who to blame
  const hit: string[] = [];
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const home = cityZone(FACTIONS[id].home);
    if (f.gone || !home || riverDist(home) > LOW_GROUND * 1.3) continue;
    f.stock.food = Math.floor(f.stock.food * (1 - SPOILED));
    f.stock.materials = Math.floor(f.stock.materials * (1 - SPOILED));
    f.score = Math.max(-100, f.score - ANGER);
    hit.push(FACTIONS[id].name);
  }
  log(`🌊 Your people at the dam opened the sluices. The river came over its banks and the low town went under${places.length ? `, from ${places.slice(0, 3).map((n) => the(n)).join(', ')} down` : ''}. About ${swept} Hollows went downstream with it.`);
  if (hit.length) log(`🌊 ${hit.join(' and ')} lost half their stores to the water. They know who holds the dam.`);
  deed(s, 'You opened the sluices on the dam and flooded the low town.', hit.length ? -4 : -1, 6);
}

/** For the zone panel: what the dam is doing, and what you can do with it. */
export function damText(s: GameState): string {
  if (flooding(s)) return 'The sluices are open and the low town is under water. Nobody gets across the weir.';
  const low = heldLow(s) ? 'You hold the water low: the weir can be walked, rain or not.' : 'The river runs as it likes: high in the rain and the spring melt.';
  const refill = !canFlood(s) && damHeld(s) ? ` The lake is still filling: ${Math.ceil(((s.dam?.refill ?? 0) - s.time) / 24)} days before the sluices can flood the town again.` : '';
  return low + refill;
}
