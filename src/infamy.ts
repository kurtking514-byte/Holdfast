// The city's name for you, a price on your head, and turning back (section 14.15, step 23e).
// People give your group a name from what you've done: "the Butchers of the Mill", "the Healers
// on the Hill". It changes slowly. Every crime they hear of makes the price on your leader's head
// grow. You can let a belief go, but it fades over weeks, people who came for it may leave, and
// the city remembers: old crimes come back.

import type { GameState } from './state';
import { FACTION_IDS, type Log, moodChange, moodOf } from './factions';
import { dayOf } from './weather';
import { repOf } from './reputation';
import { type Act, type Path, creedOf, freeHand } from './dark';
import { CREED, PATHS, mainPath } from './creed';
import { W } from './wellbeing';

const PLACE: Record<string, string> = { warehouse: 'the Warehouse', gasstation: 'the Gas Station', farmstead: 'the Farm' };

export const INFAMY = {
  NAME_DAYS: 7, // the name is looked at once a week
  HOLD: 2, // ... and a new one sticks only after this many looks
  FADE: 0.1, // a day: a belief you've let go loses a step
  JOINED_LEAVE: 0.3, // when it does, someone who came for it may leave
  ECHO: 0.002, // a day, for each crime: an old crime comes back (at most ECHO_MAX)
  ECHO_MAX: 0.04,
  PRICE_PER_CRIME: 5,
  PRICE_MAX: 200,
};

/** Every act counted, for the name. */
export function counted(s: GameState, act: Act, priced: boolean): void {
  const c = creedOf(s);
  const acts = (c.acts ??= {});
  acts[act] = (acts[act] ?? 0) + 1;
  if (!priced) return;
  // The price on your head grows with every crime they hear of
  for (const b of s.bounties ?? []) if (b.kind === 'you') b.food = Math.min(INFAMY.PRICE_MAX, b.food + INFAMY.PRICE_PER_CRIME);
}

/** What the city would call you now, from what you've done most and how you're known. */
export function nameNow(s: GameState): string | null {
  const c = creedOf(s);
  const a = c.acts ?? {};
  const where = PLACE[s.site] ?? 'the edge of town';
  const top = (Object.keys(a) as Act[]).sort((x, y) => (a[y] ?? 0) - (a[x] ?? 0))[0];
  const n = top ? a[top] ?? 0 : 0;
  const rep = repOf(s);
  if (n >= 2) {
    if (top === 'eat' || top === 'hunt') return `the Butchers of ${where}`;
    if (top === 'sell' || top === 'chains') return 'the Chain Gang';
    if (top === 'drugs') return `the Pill Men of ${where}`;
    if (top === 'poison') return 'the Well Poisoners';
    if (top === 'burn') return 'the Burners';
    if (top === 'rob') return 'the Road Wolves';
  }
  const main = mainPath(s);
  if (main === 'mercy' || rep.kind >= 40) return `the Healers at ${where}`;
  if (main === 'faith') return `the Pyre Folk of ${where}`;
  if (main === 'coin') return 'the Traders at the Edge';
  if (main === 'iron' || rep.fear >= 50) return `the Iron of ${where}`;
  if (rep.kind <= -40) return 'the Closed Gate';
  return null;
}

/** The name the city uses now (it changes slowly). */
export const cityName = (s: GameState) => creedOf(s).name ?? null;

/** Once a day: the name, beliefs fading, and old crimes. */
export function infamyDay(s: GameState, log: Log): void {
  const c = creedOf(s);
  const day = dayOf(s);
  if (day % INFAMY.NAME_DAYS === 0) {
    const next = nameNow(s);
    if (next && next !== c.name) {
      c.next = next === c.next?.name ? { name: next, n: c.next.n + 1 } : { name: next, n: 1 };
      if (c.next.n >= INFAMY.HOLD || !c.name) {
        c.name = next;
        c.next = undefined;
        log(`📰 People out there have a name for you now: ${next}. You hear it from strangers at the gate.`);
      }
    }
  }
  // A belief you've let go fades a step at a time
  const p = c.fading;
  if (p && Math.random() < INFAMY.FADE) {
    c.held[p] = Math.max(0, c.held[p] - 1);
    c.pts[p] = Math.min(c.pts[p], CREED.NEED[c.held[p]] ?? 0);
    const who = s.survivors.filter((v) => !v.away && v.id !== s.leader && v.morale < W.HIGH);
    const goes = Math.random() < INFAMY.JOINED_LEAVE ? who[Math.floor(Math.random() * who.length)] : undefined;
    if (goes) {
      s.survivors = s.survivors.filter((x) => x !== goes);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== goes.id);
    }
    log(`📜 ${PATHS[p].icon} Fewer of your people talk about ${PATHS[p].name} now.${c.held[p] ? ` They still hold "${PATHS[p].beliefs[c.held[p] - 1]}".` : ' It\'s gone.'}${goes ? ` ${goes.name}, who came here for it, left.` : ''}`);
    if (!c.held[p]) c.fading = undefined;
  }
  // Old crimes come back
  if (!freeHand(s) && c.crimes && Math.random() < Math.min(INFAMY.ECHO_MAX, INFAMY.ECHO * c.crimes)) echo(s, log);
}

function echo(s: GameState, log: Log): void {
  const a = creedOf(s).acts ?? {};
  const roll = Math.random();
  if ((a.rob ?? 0) > 0 && roll < 0.4) {
    const took = Math.min(25, Math.floor(s.res.food * 0.15));
    s.res.food -= took;
    log(`🕯 Someone came over the fence in the night and took ${took} food. They left a note: "For what you took from us on the road."`);
  } else if ((a.sell ?? 0) > 0 && roll < 0.7) {
    const id = FACTION_IDS.filter((f) => !s.factions[f].gone && s.factions[f].met)[0];
    if (id) moodChange(s, id, -10, null, false);
    log(`🕯 Someone you sold got away, and they're talking: about you, your base, and what you are.`);
  } else {
    for (const id of FACTION_IDS) if (s.factions[id].met && !s.factions[id].gone && moodOf(s.factions[id].score) !== 'Allied') moodChange(s, id, -2, null, false);
    log(`🕯 An old story about you is going round again, with new details. Nobody you trade with likes it.`);
  }
}

/** Let a belief go: it fades over the weeks. */
export function letGo(s: GameState, p: Path, log: Log): void {
  const c = creedOf(s);
  if (!c.held[p]) return;
  c.fading = c.fading === p ? undefined : p;
  log(c.fading ? `📜 Your leader has stopped talking about ${PATHS[p].name}. It won't go away overnight.` : `📜 ${PATHS[p].name} is back in the talk around the fire.`);
}

/** In Contacts, under what you believe. */
export function infamyHtml(s: GameState): string {
  const n = cityName(s);
  const head = (s.bounties ?? []).find((b) => b.kind === 'you');
  if (!n && !head) return '';
  return `<p class="hint">📰 ${n ? `The city calls you <b>${n}</b>.` : ''}${head ? ` <span class="bad">The price on your leader's head: ${head.food} food.</span>` : ''}</p>`;
}
