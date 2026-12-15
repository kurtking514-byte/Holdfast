// Small camps (section 14.14, step 22a). People who aren't factions: a family in an attic, five
// people in a school gym, a couple on a boat by the bridge. Real people with real supplies, found
// as you explore. Help them, recruit them, trade, rob them or leave them be. The factions find
// them too, and recruit, tax or raid them. Left alone, a camp can grow: strangers join, they put
// up a fence, and one day they're a faction with a name.

import { darkAct, walk } from './dark';
import { preachCampButton } from './spread';
import type { GameState } from './state';
import { makeSurvivor, totalBeds } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, applyNames, moodOf, newsOf } from './factions';
import { cityZone, newRecord, the } from './city';
import { dayOf } from './weather';
import { deed } from './reputation';
import { W, moraleAll } from './wellbeing';

export type CampId = 'attic' | 'gym' | 'boat' | 'hermit' | 'cabins';

interface CampDef { name: string; zone: string; people: number; food: number; who: string; grown: string }

export const CAMPS: Record<CampId, CampDef> = {
  attic: { name: 'the Ortegas', zone: 'maple-row', people: 4, food: 30, who: 'A family hiding in an attic on Maple Row: a mother, her father, two kids. They pull the ladder up at night.', grown: 'the Maple Row Folk' },
  gym: { name: 'the gym five', zone: 'school', people: 5, food: 40, who: 'Five people living in the High School gym: a coach, two students, a janitor and a bus driver. They\'ve barricaded the doors with bleachers.', grown: 'the Schoolhouse' },
  boat: { name: 'the Pells', zone: 'bridge', people: 2, food: 25, who: 'An old couple living on a boat moored under the Highway Bridge. They fish, and they pull up the gangplank at dusk.', grown: 'the River People' },
  hermit: { name: 'old Tobias', zone: 'sawmill', people: 1, food: 20, who: 'A hermit in the sawmill\'s office, with a shotgun and a lot of opinions. He was a hermit before, too.', grown: 'the Sawmill Lot' },
  cabins: { name: 'the cabin folk', zone: 'lake-cabins', people: 6, food: 35, who: 'Six people from three families in the Lake Cabins, sharing what they have. They fish the lake and keep a sharp watch.', grown: 'the Lake Folk' },
};

export const CAMP = {
  FIND: 0.6, // a trip to or near a camp finds it
  NEAR: 1.6,
  HELP: 10, // food
  HELP_TRUST: 20,
  RECRUIT_TRUST: 40,
  ROB_DEED: -6,
  JOIN: 0.05, // a day: a stranger joins a camp that's eating well
  FENCE: 7, // people: they put up a fence
  GROW: 11, // people, with a fence, from day 30: they're a faction now
  FACTION: 0.015, // a day: a faction nearby does something about them
  TRADE: 10, // materials for food
};

export interface Camp {
  people: number;
  food: number;
  trust: number; // 0 to 100
  found: boolean;
  gone?: boolean;
  fence?: boolean;
  robbed?: boolean;
  taxedBy?: FactionId;
  preached?: number; // the day you last told them what you believe (spread.ts)
}

export function camps(s: GameState): Record<CampId, Camp> {
  if (!s.camps) {
    s.camps = {} as Record<CampId, Camp>;
    for (const id of Object.keys(CAMPS) as CampId[]) {
      const d = CAMPS[id];
      // Not every camp is there every game, and never at your own start
      const here = s.city[d.zone] && Math.random() < 0.75;
      s.camps[id] = { people: d.people, food: d.food, trust: 20, found: false, gone: !here };
    }
  }
  return s.camps;
}

export const campAt = (s: GameState, zone: string) => (Object.keys(CAMPS) as CampId[]).find((id) => !camps(s)[id].gone && CAMPS[id].zone === zone) ?? null;

/** A trip to or near a camp may find it. */
export function campTrip(s: GameState, zone: string, log: Log): void {
  const z = cityZone(zone);
  if (!z) return;
  for (const id of Object.keys(CAMPS) as CampId[]) {
    const c = camps(s)[id];
    const cz = cityZone(CAMPS[id].zone);
    if (c.gone || c.found || !cz || Math.hypot(cz.x - z.x, cz.y - z.y) > CAMP.NEAR) continue;
    if (cz.id !== zone && Math.random() > CAMP.FIND) continue;
    c.found = true;
    log(`🏚 Your people found ${CAMPS[id].name} at ${the(cz.name)}. ${CAMPS[id].who} Tap the place on the map.`);
  }
}

/** Once a day: camps eat, grow, get found by the factions, and some become factions. */
export function campsDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  for (const id of Object.keys(CAMPS) as CampId[]) {
    const c = camps(s)[id];
    if (c.gone) continue;
    const d = CAMPS[id];
    // They forage and eat
    c.food += c.people * (0.9 + Math.random() * 0.4);
    c.food -= c.people;
    if (c.food < 0) {
      c.food = 0;
      if (Math.random() < 0.2) c.people--;
    }
    // Strangers join a camp that eats well
    if (c.food > c.people * 5 && Math.random() < CAMP.JOIN) c.people++;
    if (!c.fence && c.people >= CAMP.FENCE) {
      c.fence = true;
      if (c.found) newsOf(s, `${cap(d.name)} at ${the(cityZone(d.zone)!.name)} have put up a fence.`, log);
    }
    // A faction nearby finds them
    if (Math.random() < CAMP.FACTION) factionVisit(s, id, log);
    if (c.people <= 0) {
      c.gone = true;
      if (c.found) newsOf(s, `Nobody is left of ${d.name} at ${the(cityZone(d.zone)!.name)}.`, log);
      continue;
    }
    // Grown into a faction: they take a name, in the slot of a group that fell
    if (c.fence && c.people >= CAMP.GROW && day >= 30) becomeFaction(s, id, log);
  }
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

function factionVisit(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  const d = CAMPS[id];
  const z = cityZone(d.zone)!;
  let best: FactionId | null = null;
  let bd = 6;
  for (const f of FACTION_IDS) {
    const h = cityZone(FACTIONS[f].home);
    if (s.factions[f].gone || !h) continue;
    const dist = Math.hypot(h.x - z.x, h.y - z.y);
    if (dist < bd) { bd = dist; best = f; }
  }
  if (!best) return;
  const f = s.factions[best];
  const told = c.found || f.met;
  const roll = Math.random();
  // Kind groups take them in; hard ones tax or raid them
  const hard = (f.temper ?? 1) > 1.1 || best === 'tollmen' || best === 'kindled';
  if (!hard && roll < 0.5 && c.people <= 6) {
    f.people += c.people;
    c.gone = true;
    if (told) newsOf(s, `${cap(d.name)} from ${the(z.name)} ${c.people === 1 ? 'has' : 'have'} gone to live with ${FACTIONS[best].name}.`, log, best);
  } else if (roll < 0.75 || !hard) {
    const took = Math.floor(c.food * 0.3);
    c.food -= took;
    f.stock.food += took;
    c.taxedBy = best;
    if (told) newsOf(s, `${FACTIONS[best].name} came by ${the(z.name)} and took ${took} food off ${d.name}. They call it protection.`, log, best);
  } else {
    const dead = Math.min(c.people, 1 + Math.floor(Math.random() * 2));
    c.people -= dead;
    f.stock.food += c.food;
    c.food = 0;
    if (told) newsOf(s, `${FACTIONS[best].name} raided ${d.name} at ${the(z.name)}: ${dead} dead, and their food gone.`, log, best);
  }
}

/** A camp that grew big enough becomes a faction, if a group's place in the town is free. */
function becomeFaction(s: GameState, id: CampId, log: Log): void {
  const slot = FACTION_IDS.find((f) => s.factions[f].gone && s.factions[f].fell !== undefined);
  if (!slot) return;
  const c = camps(s)[id];
  const d = CAMPS[id];
  const f = s.factions[slot];
  f.reborn = { name: d.grown, home: d.zone, was: d.name, times: (f.reborn?.times ?? 0) + 1, camp: true };
  f.gone = false;
  f.people = c.people;
  f.beds = c.people + 4;
  f.hungry = 0;
  f.thirsty = 0;
  f.request = null;
  f.stock.food = Math.max(Math.floor(c.food), c.people * 10);
  f.stock.ammo = 10;
  f.stock.materials = 20;
  f.temper = c.robbed ? 1.3 : 0.8;
  f.score = c.trust > 50 ? 40 : c.robbed ? -40 : 0;
  f.met = c.found;
  const r = (s.city[d.zone] ??= newRecord(s.seed, cityZone(d.zone)!));
  r.holder = slot;
  r.guards = 2;
  r.undead = 0;
  c.gone = true;
  applyNames(s);
  newsOf(s, `${cap(d.name)} at ${the(cityZone(d.zone)!.name)} aren't a camp any more: ${c.people} of them, a fence and a name. They call themselves ${d.grown}.`, log, c.found ? slot : undefined);
}

// ---------- What you can do ----------

export function helpCamp(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  if (c.gone || s.res.food < CAMP.HELP) return;
  s.res.food -= CAMP.HELP;
  c.food += CAMP.HELP;
  c.trust = Math.min(100, c.trust + CAMP.HELP_TRUST);
  deed(s, `You brought food to ${CAMPS[id].name}.`, 2);
  walk(s, 'mercy');
  log(`🏚 ${cap(CAMPS[id].name)} took the ${CAMP.HELP} food with both hands.${c.trust >= CAMP.RECRUIT_TRUST ? ' They trust you now.' : ''}`);
}

export function recruitCamp(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  if (c.gone || c.trust < CAMP.RECRUIT_TRUST) return;
  const room = Math.max(0, totalBeds(s) - s.survivors.length);
  const come = Math.min(c.people, Math.max(1, room));
  for (let i = 0; i < come; i++) s.survivors.push(makeSurvivor(s));
  s.res.food += Math.floor(c.food * (come / c.people));
  c.food -= Math.floor(c.food * (come / c.people));
  c.people -= come;
  moraleAll(s, W.JOINED);
  if (c.people <= 0) c.gone = true;
  log(`🏚 ${come === 1 ? 'One' : come} of ${CAMPS[id].name} packed what they had and came back with your people.${c.people > 0 ? ` The rest stay: there aren't beds for them yet.` : ''}`);
}

export function tradeCamp(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  if (c.gone || s.res.materials < CAMP.TRADE || c.food < 15) return;
  s.res.materials -= CAMP.TRADE;
  s.res.food += 8;
  c.food -= 8;
  c.trust = Math.min(100, c.trust + 5);
  log(`🏚 ${cap(CAMPS[id].name)} traded 8 food for ${CAMP.TRADE} materials to fix their place up.`);
}

export function robCamp(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  if (c.gone) return;
  const took = Math.floor(c.food);
  s.res.food += took;
  c.food = 0;
  c.trust = 0;
  c.robbed = true;
  if (c.people > 1 && Math.random() < 0.4) c.people--;
  darkAct(s, 'rob', log, `They robbed ${CAMPS[id].name}, who had almost nothing`);
  log(`🏚 Your people took ${took} food off ${CAMPS[id].name}. Nobody fought back. ${c.fence ? 'They watched from behind their fence.' : 'The kids watched from the corner.'}`);
  for (const f of ['choir', 'mercy'] as FactionId[]) if (!s.factions[f].gone && s.factions[f].met && moodOf(s.factions[f].score) !== 'Hostile' && Math.random() < 0.5) s.factions[f].score -= 5;
}

/** A camp's part of a zone's sheet. */
export function campHtml(s: GameState, zone: string): string {
  const id = campAt(s, zone);
  if (!id) return '';
  const c = camps(s)[id];
  if (!c.found) return '';
  const d = CAMPS[id];
  const trust = c.trust >= 60 ? 'They\'re glad to see you.' : c.trust >= CAMP.RECRUIT_TRUST ? 'They trust you.' : c.robbed ? 'They remember you robbed them.' : 'They\'re wary of you.';
  return `<p>🏚 <b>${cap(d.name)}</b>: ${c.people} ${c.people === 1 ? 'person' : 'people'}${c.fence ? ', behind a fence' : ''}. ${c.food < c.people * 2 ? 'They\'re hungry.' : c.food > c.people * 8 ? 'They eat well.' : 'They get by.'} ${trust}${c.taxedBy ? ` ${FACTIONS[c.taxedBy].name} take a share of their food.` : ''}<br><small class="hint">${d.who}</small></p>
    <div class="row wrap">
      <button class="btn" data-action="camp" data-camp="${id}" data-how="help" ${s.res.food >= CAMP.HELP ? '' : 'disabled'}>Bring food (${CAMP.HELP} 🥫)</button>
      <button class="btn" data-action="camp" data-camp="${id}" data-how="recruit" ${c.trust >= CAMP.RECRUIT_TRUST ? '' : 'disabled'}>Ask them to join you</button>
      <button class="btn" data-action="camp" data-camp="${id}" data-how="trade" ${s.res.materials >= CAMP.TRADE && c.food >= 15 ? '' : 'disabled'}>Trade (${CAMP.TRADE} 🔩 for 8 🥫)</button>
      <button class="btn" data-action="camp" data-camp="${id}" data-how="rob">Rob them</button>
      ${preachCampButton(s, id)}
    </div>`;
}
