// Market days and scrip (section 14.11, step 19b). Every third day the Ledger open the Town
// Square: the factions trade with each other from their real stocks, the Ledger take a cut of
// every deal, and you get the best prices in town. The Ledger pay in paper notes good for a meal
// at their storehouse: when the storehouse runs low, nobody wants them.

import { watcherBlocks } from './wolves';
import type { GameState } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, moodOf, nameIn, newsOf, relation } from './factions';
import { cityZone } from './city';
import { dayOf, seasonOf } from './weather';

export const MARKET = {
  EVERY: 3, // days
  CUT: 0.1, // the Ledger's share of every deal
  DEAL: 40, // food moved in one deal, at most
  SHORT: 4, // a faction with less than this many days of food is buying
  LONG: 8, // and one with more than this is selling
  HORDE_NEAR: 2.5, // cells: a horde this close to the square keeps everyone away
  PRICE: 1.15, // your prices on market day, everywhere
  EXTRA_TRADES: 2, // and everyone's at the square: more deals with each faction
  SCRIP_GOOD: 20, // days of food per person in the storehouse for notes to be worth their face
  SCRIP_BAD: 8, // below this, nobody wants them
};

const EAT = 6; // food a person eats a day, as everywhere

export type Scrip = 'good' | 'shaky' | 'worthless';

/** What the Ledger's notes are worth: as much as their storehouse holds. */
export function scrip(s: GameState): Scrip {
  const f = s.factions.ledger;
  if (!f || f.gone) return 'worthless';
  const perHead = f.stock.food / Math.max(1, f.people);
  return perHead >= MARKET.SCRIP_GOOD ? 'good' : perHead >= MARKET.SCRIP_BAD ? 'shaky' : 'worthless';
}

/** Why there's no market today, if there isn't. */
export function noMarket(s: GameState): string | null {
  const f = s.factions.ledger;
  if (!f || f.gone) return 'The Ledger are gone.';
  const sq = cityZone(FACTIONS.ledger.home);
  if (sq && s.hordes.some((h) => Math.hypot(h.x - sq.x, h.y - sq.y) < MARKET.HORDE_NEAR)) return 'A horde on the roads by the square: nobody comes.';
  if (f.beaten !== undefined && s.time - f.beaten < 48) return 'Fighting near the square: the stalls stay shut.';
  if (s.weather.kind === 'snow' || (seasonOf(s) === 'winter' && s.weather.kind === 'storm')) return 'The roads are snowed in: no market.';
  if (scrip(s) === 'worthless') return 'Nobody will take the Ledger\'s notes: the stalls are empty.';
  return null;
}

/** Market day for you: none if the Ledger are your enemies. */
export const marketDay = (s: GameState) => dayOf(s) % MARKET.EVERY === 0 && !noMarket(s) && moodOf(s.factions.ledger.score) !== 'Hostile';

/** The morning of market day: the factions trade with each other, and the Ledger take their cut. */
export function marketMorning(s: GameState, log: Log): void {
  if (dayOf(s) % MARKET.EVERY !== 0) return;
  const why = noMarket(s);
  const L = s.factions.ledger;
  if (!L || L.gone) return;
  if (why) {
    if (L.met && Math.random() < 0.5) newsOf(s, `No market at the Town Square today. ${why}`, log, 'ledger');
    return;
  }
  const open = FACTION_IDS.filter((id) => !s.factions[id].gone && (id === 'ledger' || relation('ledger', id) >= -1) && s.factions[id].people > 0);
  const days = (id: FactionId) => s.factions[id].stock.food / Math.max(1, s.factions[id].people * EAT);
  const buyers = open.filter((id) => days(id) < MARKET.SHORT).sort((a, b) => days(a) - days(b));
  const sellers = open.filter((id) => days(id) > MARKET.LONG).sort((a, b) => days(b) - days(a));
  let cut = 0;
  const deals: string[] = [];
  for (const b of buyers) {
    if (watcherBlocks(s) && deals.length >= 1) break; // the Watcher has a market road: only one deal gets through (wolves.ts)
    const sell = sellers.find((x) => x !== b && relation(x, b) >= -1);
    if (!sell) continue;
    const fb = s.factions[b];
    const fs = s.factions[sell];
    // They pay in materials or ammo, whichever they have more of: a food for a material, two food for a bullet
    const payAmmo = fb.stock.ammo * 2 > fb.stock.materials;
    const can = payAmmo ? fb.stock.ammo * 2 : fb.stock.materials;
    const food = Math.floor(Math.min(MARKET.DEAL, can * 0.5, fs.stock.food - fs.people * EAT * MARKET.LONG * 0.8));
    if (food < 8) continue;
    const c = Math.round(food * MARKET.CUT);
    fs.stock.food -= food;
    fb.stock.food += food - c;
    cut += c;
    if (payAmmo) {
      const n = Math.ceil(food / 2);
      fb.stock.ammo -= n;
      fs.stock.ammo += n;
    } else {
      fb.stock.materials -= food;
      fs.stock.materials += food;
    }
    deals.push(`${nameIn(sell)} sold ${nameIn(b)} ${food} food`);
  }
  // Every stall pays the square something, deals or not
  const stalls = open.length * 2;
  L.stock.food += cut + stalls;
  if (L.met && (deals.length || Math.random() < 0.3)) {
    newsOf(s, `Market day at the Town Square.${deals.length ? ` ${deals.join('; ').replace(/^./, (c) => c.toUpperCase())}.` : ' Not much changed hands.'} The Ledger took their cut.`, log, 'ledger');
  }
}

/** Once a day: when the notes are worth nothing, the Ledger's people drift off and their guards stop showing up. */
export function scripDay(s: GameState, log: Log): void {
  const f = s.factions.ledger;
  if (!f || f.gone) return;
  const now = scrip(s);
  const was = s.scrip ?? 'good';
  s.scrip = now;
  if (now !== was && f.met) {
    newsOf(s, now === 'worthless'
      ? 'Nobody will take the Ledger\'s notes any more: their storehouse is near empty. Their workers are drifting off, and their guards stop turning up.'
      : now === 'shaky'
        ? 'The Ledger\'s notes are buying less every day. Traders want food or bullets, not paper.'
        : 'The Ledger\'s storehouse is full again, and their notes are good for a meal.', log, 'ledger');
  }
  if (now !== 'worthless') return;
  // Workers drift off: some to the city, some to anyone who'll feed them (maybe you)
  if (f.people > 4 && Math.random() < 0.5) {
    f.people--;
    if (!s.event && f.met && moodOf(f.score) !== 'Hostile' && Math.random() < 0.4) {
      s.event = { faction: 'ledger', kind: 'defector', where: 'at your gate', name: undefined, starving: true };
    }
  }
  // Guards stop showing up at the places they hold
  for (const r of Object.values(s.city)) {
    if (r.holder === 'ledger' && (r.guards ?? 0) > 0 && Math.random() < 0.35) r.guards = (r.guards ?? 0) - 1;
  }
}

/** The panel's line on the Ledger's page. */
export function marketHtml(s: GameState): string {
  const f = s.factions.ledger;
  if (!f.met || f.gone) return '';
  const d = dayOf(s);
  const next = MARKET.EVERY - (d % MARKET.EVERY);
  const today = d % MARKET.EVERY === 0;
  const why = today ? noMarket(s) : null;
  const sc = scrip(s);
  return `<p><b>Market</b> ${today ? (why ? `<small class="bad">no market today: ${why}</small>` : '<small class="good">today, at the Town Square: better prices with everyone, and more deals</small>') : `<small class="hint">in ${next} day${next > 1 ? 's' : ''}</small>`}</p>
    <p class="hint">Their notes: <b class="${sc === 'good' ? 'good' : 'bad'}">${sc === 'good' ? 'good for a meal' : sc === 'shaky' ? 'shaky' : 'worth nothing'}</b>. A note is only worth what their storehouse holds.</p>`;
}
