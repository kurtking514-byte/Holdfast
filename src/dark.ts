// The dark side (section 14.15, step 23a). Nothing is ever blocked: you can eat the dead, cook
// and sell drugs, put prisoners in chains, sell people, rob the weak and foul a rival's water.
// The world reacts the way it would. Your own people take it hard, each by their nature, unless
// your Creed (creed.ts) holds the act as right. Word spreads, and the factions judge it by what
// they believe. Told in short lines in the log, never shown.

import type { GameState, Survivor } from './state';
import { FACTION_IDS, type FactionId, type Log, moodChange, moodOf, nameIn } from './factions';
import { dayOf } from './weather';
import { deed } from './reputation';
import { fallIll } from './sickness';
import { counted } from './infamy';

export type Path = 'faith' | 'iron' | 'coin' | 'hunger' | 'mercy';
export const PATH_IDS: Path[] = ['faith', 'iron', 'coin', 'hunger', 'mercy'];

export type Act = 'eat' | 'hunt' | 'drugs' | 'chains' | 'sell' | 'rob' | 'poison' | 'burn' | 'betray';

export interface Creed {
  held: Record<Path, number>; // how deep your group's belief in each path goes (0: not held)
  pts: Record<Path, number>; // what you've done along each path: a belief grows from it
  asked?: Record<Path, number>; // the level the leader last turned down
  fading?: Path; // you're turning away from it (23e)
  crimes: number; // dark acts the city has heard of
  acts?: Partial<Record<Act, number>>; // each act, counted (infamy.ts)
  name?: string; // what the city calls you
  next?: { name: string; n: number }; // a new name catching on
}

/** What each act costs and which path makes it normal (at which belief). */
export const ACTS: Record<Act, { path: Path; level: number; karma: number; fear: number; hurt: number; text: string }> = {
  eat: { path: 'hunger', level: 1, karma: -10, fear: 8, hurt: 14, text: 'ate their dead' },
  hunt: { path: 'hunger', level: 2, karma: -20, fear: 15, hurt: 22, text: 'hunted people on the road for meat' },
  drugs: { path: 'coin', level: 3, karma: -4, fear: 1, hurt: 4, text: 'cook and sell drugs' },
  chains: { path: 'iron', level: 2, karma: -3, fear: 3, hurt: 4, text: 'work prisoners in chains' },
  sell: { path: 'coin', level: 1, karma: -8, fear: 4, hurt: 9, text: 'sell people' },
  rob: { path: 'iron', level: 1, karma: -4, fear: 3, hurt: 3, text: 'rob the weak' },
  poison: { path: 'iron', level: 3, karma: -9, fear: 8, hurt: 8, text: 'fouled a rival\'s water' },
  burn: { path: 'faith', level: 2, karma: -8, fear: 8, hurt: 10, text: 'burn the damned' },
  betray: { path: 'iron', level: 3, karma: -6, fear: 2, hurt: 5, text: 'broke their word' },
};

/** What each faction believes, and what they make of each act. */
export const FACTION_CREED: Record<FactionId, Path> = { kindled: 'faith', tollmen: 'iron', ledger: 'coin', choir: 'mercy', mercy: 'mercy', grid: 'iron', guard: 'iron', grange: 'faith', yard: 'iron', harlan: 'coin' };

export const DARK = {
  BODY_FOOD: 12, // food from one body
  BODY_DAYS: 3, // the dead keep this long
  HUNT_FOOD: 14, // a day's hunting: each person
  EATER_SICK: 0.01, // a day: someone who ate people falls slowly sick
  DREAMS: 0.03, // a day: bad dreams
  COOK_FOOD: 10, // food (and a staffed Clinic or pharmacy stock) for a batch
  BATCH: 4, // doses
  DOSE_FOOD: 6,
  DOSE_AMMO: 3,
  HOOKED_DAYS: 20, // a faction that buys keeps buying, and is weaker for it
  DEALING_DAYS: 10, // addicts and thieves come round while you deal
  SELL_FOOD: 20, // a prisoner sold
  SELL_AMMO: 10,
  POISON_CAUGHT: 0.4,
  LEAVE: 0.04, // each person who can't stomach it: they refuse and leave
};

export function creedOf(s: GameState): Creed {
  const zero = () => ({ faith: 0, iron: 0, coin: 0, hunger: 0, mercy: 0 });
  return (s.creed ??= { held: zero(), pts: zero(), crimes: 0 });
}

export const freeHand = (s: GameState) => !!s.group?.freeHand;
export const holds = (s: GameState, p: Path, level = 1) => creedOf(s).held[p] >= level;
export const darkHeld = (s: GameState) => PATH_IDS.some((p) => p !== 'mercy' && holds(s, p));

/** A point along a path: what you do is what you come to believe. */
export function walk(s: GameState, p: Path, n = 1): void {
  creedOf(s).pts[p] += n;
}

/** Someone's nature: how hard a dark act hits them. */
function stomach(v: Survivor): number {
  return v.trait === 'tough' || v.trait === 'brave' ? 0.5 : v.trait === 'lucky' || v.trait === 'glutton' ? 0.8 : v.trait === 'leader' ? 1.2 : 1;
}

/**
 * A dark act. Your people take it by their nature, unless your Creed holds it as right (then
 * believers feel better for it); holding Mercy as well brings the cost back. Word spreads.
 */
export function darkAct(s: GameState, act: Act, log: Log, what?: string): void {
  const a = ACTS[act];
  walk(s, a.path);
  counted(s, act, !freeHand(s)); // the city's name for you, and the price on your head (infamy.ts)
  if (freeHand(s)) return;
  const c = creedOf(s);
  c.crimes++;
  const normal = holds(s, a.path, a.level);
  const torn = normal && holds(s, 'mercy'); // caught between two beliefs
  if (normal && !torn) {
    for (const v of s.survivors) v.morale = Math.min(100, v.morale + 2);
  } else {
    const hurt = a.hurt * (torn ? 0.6 : 1) * (holds(s, 'mercy') && !torn ? 1.4 : 1);
    for (const v of s.survivors) v.morale = Math.max(0, v.morale - hurt * stomach(v));
    const good = s.survivors.filter((v) => v.id !== s.leader && !v.hired && !v.away && v.trait !== 'tough' && v.trait !== 'brave');
    const goes = good.find(() => Math.random() < DARK.LEAVE * (a.hurt / 10));
    if (goes) {
      s.survivors = s.survivors.filter((x) => x !== goes);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== goes.id);
      log(`${goes.name} wouldn't be part of it. They packed what was theirs and left before morning.`);
    }
  }
  // Word spreads, and each faction judges it by what they believe
  deed(s, `${what ?? `They ${a.text}`}.`, a.karma, a.fear);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || !f.met) continue;
    const theirs = FACTION_CREED[id];
    const d = theirs === a.path ? 2 : theirs === 'mercy' ? -6 : id === 'kindled' && act === 'burn' ? 4 : -2;
    moodChange(s, id, d, null, false);
  }
}

// ---------- Eating the dead ----------

/** Your dead from the last few days that nobody has buried properly yet. */
export function bodies(s: GameState): number {
  const day = dayOf(s);
  return (s.graves ?? []).filter((g, i) => day - g.day <= DARK.BODY_DAYS && !(s.eaten ?? []).includes(i)).length;
}

export function eatTheDead(s: GameState, log: Log): void {
  const day = dayOf(s);
  const list = (s.graves ?? []).map((g, i) => ({ g, i })).filter(({ g, i }) => day - g.day <= DARK.BODY_DAYS && !(s.eaten ?? []).includes(i));
  if (!list.length) return;
  for (const { i } of list) (s.eaten ??= []).push(i);
  const food = list.length * DARK.BODY_FOOD;
  s.res.food += food;
  for (const v of s.survivors) if (!v.away) v.ate = true;
  log(`🦴 Nothing went to waste. ${food} food, from ${list.map(({ g }) => g.name).join(', ')}. Nobody says it out loud.`);
  darkAct(s, 'eat', log, 'They ate their own dead');
}

/** Once a day: the marks that stay (eaters fall slowly sick and dream badly), drugs, and dealing. */
export function darkDay(s: GameState, log: Log): void {
  if (freeHand(s)) return;
  const hunger = holds(s, 'hunger');
  for (const v of s.survivors) {
    if (!v.ate) continue;
    if (Math.random() < DARK.EATER_SICK) fallIll(s, v, ', a slow wasting sickness nobody wants to name', log);
    if (!hunger && Math.random() < DARK.DREAMS) {
      v.morale = Math.max(0, v.morale - 8);
      log(`🦴 ${v.name} woke up shouting again. They won't say what they dreamed.`);
    }
  }
}

// ---------- Drugs ----------

export function canCook(s: GameState): boolean {
  const clinic = s.buildings.some((b) => b.built && b.type === 'clinic' && b.workers.length);
  return (clinic || !!s.city.pharmacy?.claimed || !!s.city['sleep-clinic']?.claimed) && s.res.food >= DARK.COOK_FOOD;
}

export function cookDrugs(s: GameState, log: Log): void {
  if (!canCook(s)) return;
  s.res.food -= DARK.COOK_FOOD;
  s.drugs = (s.drugs ?? 0) + DARK.BATCH;
  log(`💊 ${DARK.BATCH} doses cooked in the back room, from pharmacy stock and whatever grows by the fence. Pills that let you work through anything, for a while.`);
  darkAct(s, 'drugs', log, 'They cook drugs at their base');
}

/** Who'll buy: not Mercy Ward, not the Choir, not anyone who hates you. */
export const buysDrugs = (s: GameState, id: FactionId) => id !== 'mercy' && id !== 'choir' && !s.factions[id].gone && s.factions[id].met && moodOf(s.factions[id].score) !== 'Hostile';

export function sellDrugs(s: GameState, id: FactionId, log: Log): void {
  if (!buysDrugs(s, id) || (s.drugs ?? 0) < 1) return;
  const n = s.drugs ?? 0;
  const f = s.factions[id];
  const food = Math.min(n * DARK.DOSE_FOOD, Math.floor(f.stock.food * 0.3));
  const ammo = Math.min(n * DARK.DOSE_AMMO, Math.floor(f.stock.ammo * 0.3));
  s.drugs = 0;
  f.stock.food -= food;
  f.stock.ammo -= ammo;
  s.res.food += food;
  s.res.ammo += ammo;
  f.hooked = dayOf(s) + DARK.HOOKED_DAYS;
  s.dealing = dayOf(s) + DARK.DEALING_DAYS;
  log(`💊 ${nameIn(id, true)} took ${n} doses for ${food} food and ${ammo} ammo. They'll want more.`);
  darkAct(s, 'drugs', log, `They sell drugs to ${nameIn(id)}`);
}

export const hooked = (s: GameState, id: FactionId) => (s.factions[id].hooked ?? 0) > dayOf(s);

// ---------- Poison ----------

export function canPoison(s: GameState, id: FactionId): boolean {
  const f = s.factions[id];
  return f.met && !f.gone && !s.trip;
}

export function poison(s: GameState, id: FactionId, log: Log): void {
  if (!canPoison(s, id)) return;
  const f = s.factions[id];
  const lost = Math.min(f.people - 1, 1 + Math.floor(Math.random() * 3));
  f.people -= lost;
  f.stock.water = 0;
  f.thirsty = (f.thirsty ?? 0) + 1;
  log(`☠ Someone went over at night with a jerrycan. By morning ${nameIn(id)}'s water was foul${lost ? `, and ${lost} of them were dead by the next` : ''}.`);
  if (Math.random() < DARK.POISON_CAUGHT) {
    moodChange(s, id, -40, log, false);
    log(`☠ They know it was you. Someone saw the jerrycan.`);
  }
  darkAct(s, 'poison', log, `They poisoned ${nameIn(id)}'s water`);
}

// ---------- Selling people ----------

/** Who buys people: the Ledger for workers, the Tollmen and the Guard for hands. */
export const BUYERS: FactionId[] = ['ledger', 'tollmen', 'guard'];
export function buyer(s: GameState): FactionId | null {
  return BUYERS.find((id) => !s.factions[id].gone && s.factions[id].met && moodOf(s.factions[id].score) !== 'Hostile') ?? null;
}

/** On the faction page: the dark things you could do to (or with) them. */
export function darkFactionHtml(s: GameState, id: FactionId): string {
  const f = s.factions[id];
  if (!f.met || f.gone) return '';
  const drugs = (s.drugs ?? 0) > 0 && buysDrugs(s, id)
    ? `<button class="btn" data-action="dark" data-what="sell-drugs" data-faction="${id}">💊 Sell them ${s.drugs} doses</button>` : '';
  const foul = `<button class="btn" data-action="dark" data-what="poison" data-faction="${id}" ${canPoison(s, id) ? '' : 'disabled'}>☠ Foul their water</button>`;
  return `<details class="dark"><summary class="hint">Darker ways</summary><div class="row wrap">${drugs}${foul}</div>${hooked(s, id) ? `<p class="hint">💊 They're hooked on what you sold them: weaker, and they'll want more.</p>` : ''}</details>`;
}

/** In Contacts: hard choices the base can make now. */
export function darkHtml(s: GameState): string {
  const rows: string[] = [];
  const n = bodies(s);
  if (n && s.res.food < s.survivors.length * 3) rows.push(`<p class="hint">🦴 There's almost no food, and ${n === 1 ? 'one of your dead isn\'t' : `${n} of your dead aren't`} in the ground yet.</p><div class="row"><button class="btn" data-action="dark" data-what="eat">Eat the dead (+${n * DARK.BODY_FOOD} 🥫)</button></div>`);
  if (canCook(s)) rows.push(`<div class="row"><button class="btn" data-action="dark" data-what="cook">💊 Cook drugs (${DARK.COOK_FOOD} 🥫 → ${DARK.BATCH} doses)</button></div>${s.drugs ? `<p class="hint">You have ${s.drugs} doses. Sell them from a faction's page.</p>` : ''}`);
  if (!rows.length) return '';
  return `<h3>Hard choices</h3>${rows.join('')}<p class="hint">Nobody will stop you. Your people and the city will make up their own minds about it.</p>`;
}
