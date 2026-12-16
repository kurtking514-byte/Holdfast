// Gangs and their hideouts (section 14.13, step 21b). Smaller than factions: a handful of people
// who move between hideouts on the map, grow or get wiped out, and get hired by the factions.
// They hit whoever is close and weak, the factions as much as you. Their fights are told in text
// (like the factions' own battles), not on the fight map.

import type { GameState, Survivor, Trip } from './state';
import { makeSurvivor } from './state';
import { FACTIONS, type FactionId, type Log, factionAt, moodChange, moodOf, newsOf } from './factions';
import { safeTrip } from './territory';
import { CITY, cityZone, the } from './city';
import { dayOf, seasonOf } from './weather';
import { deed } from './reputation';
import { bury } from './history';
import { W, moraleAll } from './wellbeing';

export type GangId = 'dogs' | 'rats' | 'chainmen' | 'starvelings';
export const GANG_IDS: GangId[] = ['dogs', 'rats', 'chainmen', 'starvelings'];

export interface Gang {
  people: number;
  at: string | null; // the hideout zone
  known: boolean; // you know where they hide
  gone: boolean;
  moved: number; // the day they last moved
  stash: number; // what they've taken and not yet spent (food, roughly)
  holding?: Survivor; // the Chainmen: one of yours, for sale
  holdingSince?: number;
  paidUntil?: number; // you paid them to leave you alone
  hiredBy?: FactionId; // a faction pays them to hit someone
  atGate?: number; // the Starvelings: at your gate since this day
  headless?: boolean; // their leader was taken for a bounty (bounties.ts)
}

interface GangDef { name: string; icon: string; color: string; leader: string; start: number; power: number; foes: FactionId[]; what: string; loot: 'ammo' | 'materials' | 'food' }

export const GANGS: Record<GangId, GangDef> = {
  dogs: {
    name: "Royce's Dogs", icon: '🐕', color: '#8a7a50', leader: 'Sergeant Royce', start: 6, power: 1.6, foes: ['guard', 'ledger'], loot: 'ammo',
    what: 'Army deserters with rifles and attack dogs, led by Kell\'s old sergeant. They raid wanderers, squads and outposts.',
  },
  rats: {
    name: 'The Copper Rats', icon: '🐀', color: '#b07040', leader: 'nobody in particular', start: 5, power: 0.8, foes: ['grid'], loot: 'materials',
    what: 'They strip copper wire from the power lines and scrap from anywhere, at night. Fences are just more wire to them.',
  },
  chainmen: {
    name: 'The Chainmen', icon: '⛓', color: '#707070', leader: 'a man called Saltash', start: 5, power: 1.2, foes: ['choir', 'mercy'], loot: 'food',
    what: 'Slavers. They take people who travel alone and sell them to whoever pays.',
  },
  starvelings: {
    name: 'The Starvelings', icon: '🥣', color: '#a09080', leader: 'nobody', start: 0, power: 0.5, foes: [], loot: 'food',
    what: 'Hungry people in winter: no leader, no plan, just desperate. Feed them and some may stay.',
  },
};

export const GANG = {
  MOVE_MIN: 5, // days in one hideout
  MOVE_MAX: 9,
  NEAR: 2.6, // map units: close enough to hit a trip or be seen
  GROW: 0.08, // a day: someone joins
  MAX: 14,
  HUNT: 0.015, // a day, each foe: they send people after the gang
  HIT_FACTION: 0.1, // a day: they rob the nearest faction
  RATS_STEAL: 0.05, // a day: the Rats strip your fence
  DOGS_AMBUSH: 0.35, // a squad coming home near the Dogs
  CHAIN_SNATCH: 0.4, // someone alone near the Chainmen
  BUY_BACK: 40, // food
  SELL_DAYS: 6, // then they're sold on
  PAY: 25, // food: leave us alone for ten days
  PAY_DAYS: 10,
  HIRE: 0.02, // a day: a faction that hates you pays a gang to hit you
  FEED: 2, // food each, to feed the Starvelings
  STARVE_MIN: 5,
  STARVE_MAX: 11,
};

const near = (a: string | null, b: string) => {
  const za = a ? cityZone(a) : null;
  const zb = cityZone(b);
  return !!(za && zb && Math.hypot(za.x - zb.x, za.y - zb.y) <= GANG.NEAR);
};

import { PRISON, takePrisoner } from './prisoners';

export function gangs(s: GameState): Record<GangId, Gang> {
  if (!s.gangs) {
    s.gangs = {} as Record<GangId, Gang>;
    for (const id of GANG_IDS) s.gangs[id] = { people: GANGS[id].start, at: null, known: false, gone: id === 'starvelings', moved: 0, stash: 10 };
    for (const id of GANG_IDS) if (!s.gangs[id].gone) s.gangs[id].at = hideout(s, null);
  }
  return s.gangs;
}

/** An empty place nobody holds: a gang's next hideout, near the last one if it can be. */
function hideout(s: GameState, from: string | null): string | null {
  const taken = new Set(Object.values(s.gangs ?? {}).map((g) => g.at));
  const ok = CITY.filter((z) => {
    const r = s.city[z.id];
    return r && !z.home && !r.claimed && !r.holder && !taken.has(z.id) && z.id !== 'dam' && !factionAt(z.id);
  });
  if (!ok.length) return null;
  const f = from ? cityZone(from) : null;
  const close = f ? ok.filter((z) => Math.hypot(z.x - f.x, z.y - f.y) < 4.5) : ok;
  const list = close.length ? close : ok;
  return list[Math.floor(Math.random() * list.length)].id;
}

export const gangAt = (s: GameState, zone: string) => GANG_IDS.find((id) => !gangs(s)[id].gone && gangs(s)[id].at === zone) ?? null;

function wipe(s: GameState, id: GangId, by: string, log: Log): void {
  const g = gangs(s)[id];
  g.gone = true;
  g.people = 0;
  if (g.holding) {
    s.survivors.push(g.holding); // they come home
    g.holding.away = false;
    log(`⛓ ${g.holding.name} walks back in through your gate, thin and quiet, free.`);
    g.holding = undefined;
  }
  newsOf(s, `${GANGS[id].name} are finished: ${by}.`, log);
}

/** Once a day: gangs move, grow, rob, get hunted. */
export function gangsDay(s: GameState, log: Log): void {
  const all = gangs(s);
  const day = dayOf(s);
  // Winter brings the Starvelings; spring takes them away
  const st = all.starvelings;
  const winter = seasonOf(s) === 'winter';
  if (winter && st.gone && day - st.moved > 20 && Math.random() < 0.15) {
    Object.assign(st, { moved: day, gone: false, people: GANG.STARVE_MIN + Math.floor(Math.random() * (GANG.STARVE_MAX - GANG.STARVE_MIN)), at: null, atGate: day, known: true });
    log(`🥣 A crowd of hungry people stands in the snow at your gate: ${st.people} of them, children too. They don't have guns. They just look at the smoke from your chimney.`);
  } else if (!winter && !st.gone) {
    st.gone = true;
    st.atGate = undefined;
  }
  if (!st.gone && st.atGate !== undefined && day - st.atGate >= 2) {
    // Nobody fed them: they take what they can at night and drift off
    const took = Math.min(Math.floor(s.res.food * 0.15), st.people * 3);
    s.res.food -= took;
    st.gone = true;
    st.atGate = undefined;
    log(took > 0 ? `🥣 The hungry crowd broke over your fence in the night and took ${took} food. By morning they were gone. Someone had left a child's mitten in the snow.` : '🥣 The hungry crowd searched your sheds in the night and found nothing to eat. By morning they were gone, on into the snow.');
    deed(s, 'You turned away starving people in winter.', -3);
  }
  for (const id of ['dogs', 'rats', 'chainmen'] as GangId[]) {
    const g = all[id];
    if (g.gone) continue;
    // Move on
    if (!g.at || day - g.moved >= GANG.MOVE_MIN + Math.floor(Math.random() * (GANG.MOVE_MAX - GANG.MOVE_MIN))) {
      g.at = hideout(s, g.at) ?? g.at;
      g.moved = day;
      g.known = false; // you'll have to find them again
    }
    // Grow: deserters, drifters, the desperate
    if (g.people < GANG.MAX && Math.random() < GANG.GROW * (g.stash > 20 ? 1.5 : 0.7)) g.people++;
    g.stash = Math.max(0, g.stash - g.people * 0.15); // they eat
    if (g.stash <= 0 && Math.random() < 0.05) g.people--; // hungry ones leave
    // Rob the nearest faction
    if (Math.random() < GANG.HIT_FACTION) robFaction(s, id, log);
    // Hunted by those who want them gone
    for (const foe of GANGS[id].foes) {
      const f = s.factions[foe];
      if (f.gone || f.people < 5 || Math.random() >= GANG.HUNT) continue;
      const lost = 1 + Math.floor(Math.random() * Math.min(2, g.people));
      g.people -= lost;
      if (Math.random() < 0.4) f.people--;
      if (f.met) newsOf(s, `${FACTIONS[foe].name} went after ${GANGS[id].name} at ${the(cityZone(g.at!)?.name ?? 'their hideout')}: ${lost} of the gang dead.`, log, foe);
      if (g.people <= 0) { wipe(s, id, `${FACTIONS[foe].name} hunted down the last of them`, log); break; }
    }
    if (g.gone) continue;
    if (g.people <= 0) { wipe(s, id, 'the last of them drifted off', log); continue; }
    // Hired: a faction that hates you pays them to hit you
    if (!g.hiredBy && Math.random() < GANG.HIRE) {
      const who = (Object.keys(s.factions) as FactionId[]).find((f) => !s.factions[f].gone && s.factions[f].met && moodOf(s.factions[f].score) === 'Hostile' && s.factions[f].stock.food > 40);
      if (who && !GANGS[id].foes.includes(who)) {
        g.hiredBy = who;
        s.factions[who].stock.food -= 20;
        g.stash += 20;
      }
    }
    if (g.hiredBy || (id === 'rats' && Math.random() < GANG.RATS_STEAL * ((s.dealing ?? 0) > day ? 2.5 : 1))) hitBase(s, id, log);
    // The Chainmen sell on who they hold
    if (id === 'chainmen' && g.holding && day - (g.holdingSince ?? day) >= GANG.SELL_DAYS) {
      log(`⛓ The Chainmen have sold ${g.holding.name} on. Nobody knows to whom.`);
      moraleAll(s, W.FRIEND_FELL);
      g.holding = undefined;
      g.stash += 40;
    }
  }
}

function robFaction(s: GameState, id: GangId, log: Log): void {
  const g = gangs(s)[id];
  const z = cityZone(g.at!);
  if (!z) return;
  let best: FactionId | null = null;
  let bd = 5;
  for (const f of Object.keys(s.factions) as FactionId[]) {
    const fa = s.factions[f];
    const h = cityZone(FACTIONS[f].home);
    if (fa.gone || !h) continue;
    const d = Math.hypot(h.x - z.x, h.y - z.y);
    if (d < bd) { bd = d; best = f; }
  }
  if (!best) return;
  const f = s.factions[best];
  const res = GANGS[id].loot;
  const took = Math.min(Math.floor(f.stock[res] * 0.1), 4 + g.people * 2);
  if (took <= 0) return;
  f.stock[res] -= took;
  g.stash += took;
  if (f.met) newsOf(s, `${GANGS[id].name} hit ${FACTIONS[best].name} in the night and got away with ${took} ${res}.`, log, best);
}

/** A gang comes to your base at night: thieves, or a hired raid. */
function hitBase(s: GameState, id: GangId, log: Log): void {
  const g = gangs(s)[id];
  const day = dayOf(s);
  if (g.paidUntil && day < g.paidUntil) { g.hiredBy = undefined; return; }
  const hired = g.hiredBy;
  g.hiredBy = undefined;
  if (id === 'rats') {
    const took = Math.min(Math.floor(s.res.materials * 0.1), 12);
    if (took < 2) return;
    // Someone up at night (a night owl, or a watchtower) may catch one of them at it
    const watch = s.survivors.some((v) => !v.away && v.trait === 'nightowl') || s.buildings.some((b) => b.built && b.type === 'tower');
    if (watch && g.people > 1 && Math.random() < PRISON.THIEF) {
      g.people--;
      takePrisoner(s, id, 1, log);
      log(`🐀 Your night watch caught a Copper Rat with wire cutters in your fence.`);
      return;
    }
    s.res.materials -= took;
    g.stash += took;
    log(`🐀 Someone cut a stretch of wire out of your fence in the night and took ${took} materials with it. Copper Rats, by the bootprints.`);
    return;
  }
  const guns = s.survivors.filter((v) => !v.away && v.injury < 3).length;
  const fight = guns * (s.res.ammo > 10 ? 1.2 : 0.7) - g.people * GANGS[id].power;
  const res = GANGS[id].loot;
  if (fight > 0) {
    const lost = Math.min(g.people, 1 + Math.floor(Math.random() * 2));
    g.people -= lost;
    s.res.ammo = Math.max(0, s.res.ammo - 6);
    log(`${GANGS[id].icon} ${GANGS[id].name} came over your fence in the night${hired ? `, paid by ${FACTIONS[hired].name}` : ''}. Your people drove them off and ${lost} of them didn't make it out.`);
    if (g.people > 0) takePrisoner(s, id, PRISON.THIEF, log);
  } else {
    const took = Math.min(Math.floor(s.res[res] * 0.2), 30);
    s.res[res] -= took;
    g.stash += took;
    const hurt = s.survivors.filter((v) => !v.away)[0];
    if (hurt) hurt.injury += 4;
    log(`${GANGS[id].icon} ${GANGS[id].name} came over your fence in the night${hired ? `, paid by ${FACTIONS[hired].name}` : ''} and took ${took} ${res}.${hurt ? ` ${hurt.name} got hurt trying to stop them.` : ''}`);
  }
  if (g.people <= 0) wipe(s, id, 'the last of them died at your fence', log);
}

/** A trip comes home past a gang's hideout: the Dogs hit squads, the Chainmen take lone scouts. */
export function gangTrip(s: GameState, t: Trip, people: Survivor[], log: Log): void {
  const all = gangs(s);
  for (const id of ['dogs', 'chainmen', 'rats'] as GangId[]) {
    const g = all[id];
    if (g.gone || !g.at || !near(g.at, t.zone)) continue;
    if (!g.known && Math.random() < 0.5) {
      g.known = true;
      log(`👁 On the way back, ${people[0]?.name ?? 'your people'} saw ${GANGS[id].name} holed up at ${the(cityZone(g.at)!.name)}. ${GANGS[id].what}`);
    }
    if (g.paidUntil && dayOf(s) < g.paidUntil) continue;
    if (safeTrip(s, t.zone)) continue; // your own land, joined up: no side street they could wait in (territory.ts)
    if (id === 'dogs' && t.kind === 'squad' && Math.random() < GANG.DOGS_AMBUSH && g.people >= people.length) {
      const res = (['food', 'ammo', 'materials'] as const).find((k) => t.carry[k] > 4);
      const took = res ? Math.floor(t.carry[res] * 0.5) : 0;
      if (res) t.carry[res] -= took;
      const v = people[Math.floor(Math.random() * people.length)];
      if (v) v.injury += 5;
      g.stash += took;
      log(`🐕 Dogs came out of a side street, then the men behind them. ${v ? `${v.name} was bitten badly. ` : ''}${took ? `Royce's Dogs took ${took} ${res} off the squad and let them go.` : 'There was nothing to take, so they just laughed and let them go.'}`);
    }
    if (id === 'chainmen' && people.length === 1 && !g.holding && Math.random() < GANG.CHAIN_SNATCH) {
      const v = people[0];
      s.survivors = s.survivors.filter((x) => x !== v);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
      g.holding = v;
      g.holdingSince = dayOf(s);
      g.known = true;
      log(`⛓ ${v.name} never came home. In the morning a note was nailed to your gate: the Chainmen have them. ${GANG.BUY_BACK} food and they walk free. In ${GANG.SELL_DAYS} days they go to someone else.`);
    }
  }
}

// ---------- What you can do ----------

/** Hit a gang's hideout with whoever's fit at home. */
export function hitHideout(s: GameState, id: GangId, log: Log): void {
  const g = gangs(s)[id];
  if (g.gone || !g.known || s.trip) return;
  const team = s.survivors.filter((v) => !v.away && !v.hired && !v.age && v.injury < 3 && !(v.infected > 0)).slice(0, 5);
  if (team.length < 2) return;
  const ammo = Math.min(s.res.ammo, team.length * 4);
  s.res.ammo -= ammo;
  const ours = team.reduce((n, v) => n + (v.skill === 'shooter' ? 1.5 : 1), 0) * (ammo >= team.length * 3 ? 1.3 : 0.8);
  const theirs = g.people * GANGS[id].power;
  const won = Math.random() < ours / (ours + theirs);
  const zone = the(cityZone(g.at!)?.name ?? 'their hideout');
  if (won) {
    const dead = Math.min(g.people, Math.ceil(g.people * (0.5 + Math.random() * 0.5)));
    g.people -= dead;
    if (g.people > 0) takePrisoner(s, id, PRISON.TAKE, log);
    const res = GANGS[id].loot;
    const loot = Math.floor(g.stash * 0.8);
    s.res[res] += loot;
    g.stash -= loot;
    let lost: Survivor | null = null;
    if (Math.random() < theirs / (ours * 3)) lost = team[Math.floor(Math.random() * team.length)];
    if (lost) {
      s.survivors = s.survivors.filter((x) => x !== lost);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== lost!.id);
      bury(s, lost.name, 'killed fighting a gang');
      moraleAll(s, W.FRIEND_FELL);
    }
    for (const f of GANGS[id].foes) if (!s.factions[f].gone) moodChange(s, f, 8, null, false);
    deed(s, `Your people hit ${GANGS[id].name} at ${zone}.`, id === 'starvelings' ? -5 : 2, 4);
    log(`⚔ Your people hit ${GANGS[id].name} at ${zone}: ${dead} of them dead${loot ? `, and ${loot} ${res} brought home` : ''}.${lost ? ` ${lost.name} didn't come back.` : ''}`);
    if (g.holding) {
      s.survivors.push(g.holding);
      log(`⛓ ${g.holding.name} was chained in the back room. They're coming home.`);
      g.holding = undefined;
    }
    if (g.people <= 0) wipe(s, id, 'your people finished them', log);
    else { g.at = hideout(s, g.at) ?? g.at; g.known = false; g.moved = dayOf(s); }
  } else {
    for (const v of team) if (Math.random() < 0.5) v.injury += 4;
    const lost = Math.random() < 0.5 ? team[Math.floor(Math.random() * team.length)] : null;
    if (lost) {
      s.survivors = s.survivors.filter((x) => x !== lost);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== lost.id);
      bury(s, lost.name, 'killed fighting a gang');
      moraleAll(s, W.FRIEND_FELL);
    }
    log(`⚔ Your people hit ${GANGS[id].name} at ${zone} and were driven off.${lost ? ` ${lost.name} died there.` : ''} The rest came home hurt.`);
  }
}

export function payGang(s: GameState, id: GangId, log: Log): void {
  const g = gangs(s)[id];
  if (g.gone || s.res.food < GANG.PAY) return;
  s.res.food -= GANG.PAY;
  g.stash += GANG.PAY;
  g.paidUntil = dayOf(s) + GANG.PAY_DAYS;
  log(`${GANGS[id].icon} ${GANG.PAY} food left at the corner where they'll find it. ${GANGS[id].name} will leave you alone for ${GANG.PAY_DAYS} days.`);
}

export function buyBack(s: GameState, log: Log): void {
  const g = gangs(s).chainmen;
  if (!g.holding || s.res.food < GANG.BUY_BACK) return;
  s.res.food -= GANG.BUY_BACK;
  g.stash += GANG.BUY_BACK;
  s.survivors.push(g.holding);
  log(`⛓ You paid. ${g.holding.name} was left at the crossroads at dawn with a sack over their head, alive.`);
  g.holding = undefined;
}

export function feedStarvelings(s: GameState, log: Log): void {
  const g = gangs(s).starvelings;
  const cost = g.people * GANG.FEED;
  if (g.gone || g.atGate === undefined || s.res.food < cost) return;
  s.res.food -= cost;
  const stay = Math.min(3, Math.floor(g.people * (0.15 + Math.random() * 0.25)));
  for (let i = 0; i < stay; i++) s.survivors.push(makeSurvivor(s));
  g.gone = true;
  g.atGate = undefined;
  deed(s, 'You fed the hungry at your gate in winter.', 4, 3);
  log(`🥣 You gave the crowd ${cost} food and they ate it in the snow.${stay ? ` ${stay} of them asked to stay, and you let them.` : ''} The rest went on, slower than they came.`);
}

/** Gangs in the Contacts sheet. */
export function gangsHtml(s: GameState): string {
  const all = gangs(s);
  const rows: string[] = [];
  const st = all.starvelings;
  if (!st.gone && st.atGate !== undefined) {
    const cost = st.people * GANG.FEED;
    rows.push(`<p class="warn">🥣 <b>${st.people} hungry people</b> at your gate. Feed them (${cost} food) and some may stay. Leave them and they'll take it.</p>
      <div class="row"><button class="btn" data-action="gang-feed" ${s.res.food >= cost ? '' : 'disabled'}>Feed them (${cost} 🥫)</button></div>`);
  }
  for (const id of ['dogs', 'rats', 'chainmen'] as GangId[]) {
    const g = all[id];
    if (g.gone || (!g.known && !g.holding)) continue;
    const where = g.known && g.at ? ` Hiding out at ${the(cityZone(g.at)!.name)}, about ${g.people}.` : ' Nobody knows where they are right now.';
    const paid = g.paidUntil && dayOf(s) < g.paidUntil ? ` <small class="good">Paid off for ${g.paidUntil - dayOf(s)} more days.</small>` : '';
    rows.push(`<p>${GANGS[id].icon} <b>${GANGS[id].name}</b>, ${g.headless ? 'with nobody leading them now' : `led by ${GANGS[id].leader}`}.${where}${paid}<br><small class="hint">${GANGS[id].what}</small></p>
      ${g.holding ? `<p class="bad">⛓ They have ${g.holding.name}. ${GANG.SELL_DAYS - (dayOf(s) - (g.holdingSince ?? 0))} days before they sell them on.</p>` : ''}
      <div class="row wrap">${g.holding ? `<button class="btn primary" data-action="gang-buy" ${s.res.food >= GANG.BUY_BACK ? '' : 'disabled'}>Buy ${g.holding.name} back (${GANG.BUY_BACK} 🥫)</button>` : ''}
      ${g.known ? `<button class="btn" data-action="gang-hit" data-gang="${id}" ${!s.trip && s.survivors.filter((v) => !v.away && v.injury < 3).length >= 2 ? '' : 'disabled'}>⚔ Hit their hideout</button>` : ''}
      <button class="btn" data-action="gang-pay" data-gang="${id}" ${s.res.food >= GANG.PAY ? '' : 'disabled'}>Pay them off (${GANG.PAY} 🥫)</button></div>`);
  }
  return rows.length ? `<h3>Gangs</h3>${rows.join('')}` : '';
}

/** A line on a zone's sheet when a gang you know of hides out there. */
export function gangZoneText(s: GameState, zone: string): string {
  const id = gangAt(s, zone);
  if (!id || !gangs(s)[id].known) return '';
  return `<p class="bad">${GANGS[id].icon} ${GANGS[id].name} hide out here: about ${gangs(s)[id].people}. See Contacts.</p>`;
}
