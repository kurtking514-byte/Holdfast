// The Kindled: the Choir splits (section 14.12, step 20b). When the Choir are hurting, a preacher
// and the hardliners behind them come to believe the Hum is the voice of the damned and fire the
// only mercy. Over about ten days the signs show; you can back the Choir, back the preacher, or
// talk them down. Do nothing, and it breaks on its own, often badly.

import type { GameState } from './state';
import { type Log, applyNames, findHome, homeZone, moodChange, moodOf, newsOf } from './factions';
import { cityZone, newRecord, the } from './city';
import { dayOf, seasonOf } from './weather';
import { deed } from './reputation';
import { BURN_WOOD } from './nests';
import { W, moraleAll } from './wellbeing';

export interface Split {
  day: number; // the day it started brewing
  signs: number; // signs shown so far
  backed?: 'choir' | 'preacher';
  done?: boolean; // it broke (or was talked down for good)
  calm?: number; // talked down: it can't brew again before this day
}

export const SPLIT = {
  FROM_DAY: 12,
  FATED: 0.5, // not every game
  CHANCE: 0.15, // a day, while the Choir are hurting
  DAYS: 10, // from the first sign to the break
  SIGN_DAYS: [0, 3, 6, 8],
  CALM_DAYS: 30,
  SHARE: { choir: 0.15, preacher: 0.45, none: 0.3 }, // of the Choir who leave with the preacher
  BACK_CHOIR: { food: 25, ammo: 10 },
  BACK_PREACHER: { ammo: 15, wood: 15 },
};

const SIGNS = [
  'Shouting at the Old Church half the night. Some of the Choir want the hearers out.',
  'A preacher in the Choir is saying the hearers must burn: the Hum is the voice of the damned, and fire is the only mercy.',
  'One of the Choir\'s hearers was found burned behind the church. Nobody will say who did it.',
  'Frightened Choir people on the road, carrying what they own. "It\'s going to break any day now."',
];

/** Are the Choir hurting enough for the hardliners to rise? */
function hurting(s: GameState): boolean {
  const c = s.factions.choir;
  const day = 24;
  return (c.hum?.length ?? 0) >= 2
    || (c.humLost !== undefined && s.time - c.humLost < 10 * day)
    || (seasonOf(s) === 'winter' && c.hungry > 0)
    || (c.beaten !== undefined && s.time - c.beaten < 5 * day);
}

/** Once a day: the split brews, shows its signs, and breaks. */
export function splitDay(s: GameState, log: Log): void {
  const c = s.factions.choir;
  const k = s.factions.kindled;
  if (!k || s.split?.done || c.gone || c.reborn) return;
  const today = dayOf(s);
  s.splitFated ??= Math.random() < SPLIT.FATED;
  if (!s.split || s.split.calm) {
    if (!s.splitFated || today < SPLIT.FROM_DAY || c.people < 10 || (s.split?.calm ?? 0) > today) return;
    if (!hurting(s) || Math.random() >= SPLIT.CHANCE) return;
    s.split = { day: today, signs: 0 };
  }
  const sp = s.split;
  const d = today - sp.day;
  while (sp.signs < SIGNS.length && d >= SPLIT.SIGN_DAYS[sp.signs]) {
    newsOf(s, SIGNS[sp.signs], log, 'choir');
    sp.signs++;
  }
  if (d >= SPLIT.DAYS) breakAway(s, log);
}

/** The Choir split: the Kindled walk out, few or many, quietly or with the church on fire. */
function breakAway(s: GameState, log: Log): void {
  const sp = s.split!;
  const c = s.factions.choir;
  const k = s.factions.kindled;
  sp.done = true;
  const share = SPLIT.SHARE[sp.backed ?? 'none'];
  let n = Math.max(3, Math.round(c.people * share));
  n = Math.min(n, c.people - 3);
  if (n < 3) return; // too few to go
  c.people -= n;
  let burned = '';
  if (!sp.backed) {
    // Nobody stepped in: it breaks with a fire at the church
    const choirDead = 1 + Math.floor(Math.random() * 3);
    const theirDead = 1 + Math.floor(Math.random() * 2);
    c.people = Math.max(1, c.people - choirDead);
    n = Math.max(3, n - theirDead);
    c.stock.food = Math.floor(c.stock.food * 0.8);
    const church = cityZone(homeZone('choir').id);
    if (church) (s.city[church.id] ??= newRecord(s.seed, church)).burned = Math.floor(s.time / 24) + 1;
    burned = ` It broke in the night with a fire at ${the(homeZone('choir').name)}: ${choirDead + theirDead} dead.`;
  }
  // They take their share of the stores, and find a place near the church to fight for it
  const home = findHome(s, 'kindled', homeZone('choir'), false);
  if (!home) return;
  Object.assign(k, { gone: false, people: n, beds: n + 6, hungry: 0, thirsty: 0, homeAt: home, met: c.met, clues: 2, age: 'new' });
  for (const r of ['food', 'materials', 'ammo', 'wood'] as const) {
    const took = Math.floor(c.stock[r] * share);
    c.stock[r] -= took;
    k.stock[r] = took + (r === 'wood' ? 20 : 0);
  }
  k.stock.water = 40;
  k.stock.food = Math.max(k.stock.food, n * 6 * 4);
  const r = (s.city[home] ??= newRecord(s.seed, cityZone(home)!));
  r.holder = 'kindled';
  r.guards = Math.min(2, n);
  r.undead = 0;
  applyNames(s);
  // How they feel about you depends on who you backed
  k.score = sp.backed === 'preacher' ? 25 : sp.backed === 'choir' ? -40 : -10;
  if (sp.backed === 'preacher') moodChange(s, 'choir', -30, null, false);
  const z = cityZone(home)!;
  const how = sp.backed === 'choir' ? `Only ${n} went with the preacher, quietly, cursing your name.`
    : sp.backed === 'preacher' ? `${n} of them walked out behind the preacher, armed with what you sent them.`
      : `${n} of them went with the preacher.`;
  newsOf(s, `The Lantern Choir have split.${burned} ${how} They call themselves the Kindled, and they've taken ${the(z.name)}. To them the Choir are heretics.`, log, 'choir');
}

// ---------- Stepping in ----------

export const splitBrewing = (s: GameState) => !!s.split && !s.split.done && !s.split.calm && !s.factions.choir.gone;

const has = (s: GameState, cost: Partial<Record<'food' | 'ammo' | 'wood', number>>) =>
  Object.entries(cost).every(([r, n]) => s.res[r as 'food'] >= (n ?? 0));
function pay(s: GameState, cost: Partial<Record<'food' | 'ammo' | 'wood', number>>, to: 'choir' | 'preacher'): void {
  for (const [r, n] of Object.entries(cost)) {
    s.res[r as 'food'] -= n ?? 0;
    if (to === 'choir') s.factions.choir.stock[r as 'food'] += n ?? 0;
  }
}

/** Someone the Choir would listen to: your leader at home, or one of yours who was in the Choir. */
function someoneTrusted(s: GameState): string | null {
  const v = s.survivors.find((x) => !x.away && (x.from === 'choir' || x.id === s.leader));
  return v?.name ?? null;
}
export function canTalk(s: GameState): boolean {
  const m = moodOf(s.factions.choir.score);
  return (m === 'Friendly' || m === 'Allied') && !!someoneTrusted(s);
}

export function stepIn(s: GameState, how: 'choir' | 'preacher' | 'talk', log: Log): void {
  if (!splitBrewing(s) || s.split!.backed) return;
  const sp = s.split!;
  if (how === 'talk') {
    if (!canTalk(s)) return;
    const who = someoneTrusted(s)!;
    sp.calm = dayOf(s) + SPLIT.CALM_DAYS;
    moodChange(s, 'choir', 8, null, false);
    deed(s, `${who} went to the Old Church and talked the Choir out of tearing themselves apart.`, 6);
    log(`🕯 ${who} sat with the Choir and the preacher until dawn. Nobody leaves, this time. It may come back if things get worse.`);
    return;
  }
  const cost = how === 'choir' ? SPLIT.BACK_CHOIR : SPLIT.BACK_PREACHER;
  if (!has(s, cost)) return;
  pay(s, cost, how === 'choir' ? 'choir' : 'preacher');
  sp.backed = how;
  if (how === 'choir') {
    moodChange(s, 'choir', 12, null, false);
    log('🕯 Your supplies reach the church. The Choir stand together, and the preacher\'s people are fewer by the day.');
  } else {
    deed(s, 'You armed the preacher who wants the Choir\'s hearers burned.', -8);
    log('🔥 Your crates reach the preacher at night. When it breaks, many will go with them.');
  }
}

export function splitHtml(s: GameState): string {
  if (!splitBrewing(s) || !s.factions.choir.met) return '';
  const sp = s.split!;
  const left = Math.max(0, SPLIT.DAYS - (dayOf(s) - sp.day));
  if (sp.backed) return `<p class="hint">🕯 The Choir are splitting. You backed ${sp.backed === 'choir' ? 'the Choir' : 'the preacher'}. It breaks in about ${left} day${left === 1 ? '' : 's'}.</p>`;
  const b = SPLIT.BACK_CHOIR;
  const p = SPLIT.BACK_PREACHER;
  return `<p><b>🕯 The Choir are splitting</b> <small class="hint">(it breaks in about ${left} day${left === 1 ? '' : 's'}; a preacher wants the hearers burned)</small></p>
    <div class="row wrap">
      <button class="btn" data-action="split" data-how="choir" ${has(s, b) ? '' : 'disabled'}>Back the Choir (${b.food} food, ${b.ammo} ammo)</button>
      <button class="btn" data-action="split" data-how="preacher" ${has(s, p) ? '' : 'disabled'}>Back the preacher (${p.ammo} ammo, ${p.wood} wood)</button>
      <button class="btn" data-action="split" data-how="talk" ${canTalk(s) ? '' : 'disabled'}>Talk them down</button>
    </div>
    ${canTalk(s) ? '' : '<p class="hint">To talk them down the Choir must trust you, and your leader or someone who was in the Choir must be home.</p>'}`;
}

// ---------- The Kindled and your hearers ----------

/** Once a week: they hear you hide people who hear the Hum. */
export function kindledDay(s: GameState, log: Log): void {
  const k = s.factions.kindled;
  if (!k || k.gone) return;
  burnNests(s, log);
  if (!k.met || dayOf(s) % 7 !== 0) return;
  const hearers = s.survivors.filter((v) => v.hum !== undefined && !v.away);
  if (!hearers.length) return;
  moodChange(s, 'kindled', -6, null, false);
  newsOf(s, `The Kindled know you keep people who hear the Hum. A soot cross was painted on your gate in the night.`, log, 'kindled');
}

/** They hunt the Hollows' nests near home and burn them, with the wood they hoard for it. */
function burnNests(s: GameState, log: Log): void {
  const k = s.factions.kindled;
  const home = homeZone('kindled');
  if (k.people < 5 || k.stock.wood < BURN_WOOD || Math.random() >= 0.25) return;
  const near = Object.keys(s.city).find((id) => {
    const z = cityZone(id);
    return !!s.city[id].nest && !!z && Math.hypot(z.x - home.x, z.y - home.y) < 3.5;
  });
  if (!near) return;
  k.stock.wood -= BURN_WOOD;
  delete s.city[near].nest;
  s.city[near].burned = dayOf(s);
  s.city[near].undead = Math.max(0, s.city[near].undead - 6);
  if (k.met) newsOf(s, `The Kindled burned the Hollows' nest at ${the(cityZone(near)!.name)}. You could hear them singing over the fire.`, log, 'kindled');
}

/** Hand one of your hearers over to the Kindled. */
export function handOver(s: GameState, id: number, log: Log): void {
  const v = s.survivors.find((x) => x.id === id && x.hum !== undefined && !x.away);
  if (!v || s.factions.kindled.gone) return;
  s.survivors = s.survivors.filter((x) => x !== v);
  for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
  moodChange(s, 'kindled', 20, null, false);
  moodChange(s, 'choir', -10, null, false);
  moodChange(s, 'mercy', -8, null, false);
  moraleAll(s, W.FRIEND_FELL);
  deed(s, `You handed ${v.name}, who heard the Hum, to the Kindled to be burned.`, -12);
  log(`🔥 The Kindled took ${v.name} away. Nobody at the base talks about it.`);
}

export function kindledHtml(s: GameState): string {
  const k = s.factions.kindled;
  if (!k.met || k.gone) return '';
  const hearers = s.survivors.filter((v) => v.hum !== undefined && !v.away);
  if (!hearers.length) return '';
  return `<p><b>🔥 They want your hearers</b> <small class="hint">(they'll burn them; the Kindled will like you for it, and nobody else will)</small></p>
    <div class="row wrap">${hearers.map((v) => `<button class="btn" data-action="hand-over" data-id="${v.id}">Hand over ${v.name}</button>`).join('')}</div>`;
}
