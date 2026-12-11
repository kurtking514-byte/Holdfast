// The director: a hidden hand that watches how you fight and pushes back, so no single
// trick works forever. It also eases off when you're losing, so the game stays tough but fair.
// Nothing here runs inside a fight: it sets a fight up, and learns from it afterwards.

import type { GameState } from './state';
import type { ZoneState } from './zone';
import { MIX_KINDS, UndeadKind, alphaChance, isNight } from './zones';
import { zonesFor } from './city';
import { fromStreets, isCalm } from './hollows';

type Log = (msg: string) => void;

/** The habits it watches, each 0 (never) to 1 (always), as a running average over fights. */
export type Habit = 'loud' | 'hold' | 'night' | 'sneak';
export const HABITS: Habit[] = ['loud', 'hold', 'night', 'sneak'];

export interface Director {
  habits: Record<Habit, number>;
  heat: number; // -1 to 1: below 0 you're struggling and it eases off, above 0 you're winning easily
  fights: number;
  lastSquadDay: number; // the day a squad last went into a zone
  told: Partial<Record<Habit | 'ease' | 'push' | 'home', boolean>>; // which changes the player has been told about
  log: { day: number; text: string }[]; // for the Journal, oldest first
}

export function newDirector(): Director {
  return {
    habits: { loud: 0.3, hold: 0.2, night: 0.2, sneak: 0.2 },
    heat: 0,
    fights: 0,
    lastSquadDay: 1,
    told: {},
    log: [],
  };
}

// ---------- Numbers ----------

const LEARN = 0.3; // how far one fight moves a habit toward what you did in it
const NOTICE = 0.5; // a habit above this starts to draw a response
const FULL = 0.85; // and at this it draws the full response
const FORGET = 0.42; // below this, a response the player was told about is over
const RAMP_FROM = 2; // no response on days 1-2, full strength from day 6
const RAMP_DAYS = 4;
const HOME_DAYS = 3; // days without a squad out before the Hollows spread
const HOME_SPREAD = 2;
const HOME_FROM = 6; // not before this day: give a new base time to get going // zones that gain one undead each day you stay home

const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** How hard it answers a habit: 0 below NOTICE, 1 at FULL. */
export const pressure = (h: number) => clamp01((h - NOTICE) / (FULL - NOTICE));

/** The director grows into its role over the first days. */
const ramp = (day: number) => clamp01((day - RAMP_FROM) / RAMP_DAYS);

/** 0 to 1: how much it's easing off because you're losing people or nearly out of them. */
export function relief(s: GameState): number {
  const few = s.survivors.length <= 2 ? 0.5 : s.survivors.length <= 3 ? 0.2 : 0;
  return clamp01(Math.max(-s.director.heat, few));
}

/** 0 to 1: how much harder it pushes because you keep winning without losses. */
export const push = (s: GameState) => clamp01(s.director.heat * 1.5 - 0.25);

// ---------- Setting up a fight ----------

export interface FightPlan {
  undead: number;
  mix: Record<UndeadKind, number>;
  sightBonus: number; // tiles added to every undead's sight
  horde: { every: number; size: number }; // gunfire brings this many in from the street every N shots (every 0: never)
  alpha: boolean; // an alpha leads the undead here
}

/**
 * Shapes a fight in a zone before it starts. Loud fighting brings screamers and Hollows that
 * follow gunfire; holding doorways brings brutes; night fights bring runners; sneaking makes
 * them watchful. Easing off cuts the worst kinds and thins the zone out a little.
 */
export function planFight(s: GameState, undead: number, mix: Record<UndeadKind, number>, faction: boolean, danger = 1): FightPlan {
  const d = s.director;
  const day = dayOf(s);
  const ease = relief(s);
  const k = ramp(day) * (1 - ease);
  const P = (h: Habit) => pressure(d.habits[h]) * k;
  const night = isNight(s.time);
  const m = { ...mix };
  m.screamer += 0.12 * P('loud');
  m.brute += 0.12 * P('hold');
  m.climber += 0.1 * P('hold');
  if (night) {
    m.runner += 0.18 * P('night');
    m.crawler += 0.06 * P('night');
  }
  m.crawler += 0.1 * P('sneak');
  m.runner += 0.04 * P('sneak');
  // Winning easily: more of the special kinds. Losing: fewer.
  const scale = (1 + 0.3 * push(s) * ramp(day)) * (1 - 0.5 * ease);
  let special = 0;
  for (const kind of MIX_KINDS) {
    m[kind] *= scale;
    special += m[kind];
  }
  if (special > 0.7) for (const kind of MIX_KINDS) m[kind] *= 0.7 / special;
  m.shambler = 1 - MIX_KINDS.reduce((a, kind) => a + m[kind], 0);

  let n = undead;
  if (n > 0) n = Math.max(1, Math.round(n * (1 + 0.2 * push(s) * ramp(day)) * (1 - 0.25 * ease)));
  // Any extra come in from the streets, so only as many as are out there (main.ts takes them)
  if (n > undead) n = undead + Math.min(n - undead, Math.floor(s.wild));
  const calm = isCalm(s);

  const loud = P('loud');
  const horde = calm ? { every: 0, size: 0 } : faction
    ? { every: 5 - Math.round(2 * loud), size: 1 + Math.round(loud) }
    : loud > 0 ? { every: Math.round(9 - 4 * loud), size: 1 + Math.round(2 * loud) } : { every: 0, size: 0 };
  const alpha = n >= 6 && Math.random() < alphaChance(day, danger) * (1 + 0.5 * push(s)) * (1 - ease);
  return { undead: n, mix: m, sightBonus: calm ? -1 : 1.5 * P('sneak'), horde, alpha };
}

// ---------- Learning from a fight ----------

const UP: Record<Habit, string> = {
  loud: 'The Hollows are learning the sound of guns, yours and everyone else\'s. More screamers turn up where you fight loud, and gunfire pulls more of them in from the streets.',
  hold: "Brutes are turning up at your barricades, and climbers that go right over them. Holding one doorway won't work forever.",
  night: "More runners hunt at night now. They've noticed you like the dark.",
  sneak: 'The Hollows are restless and harder to creep up on. They spot you from further off, and crawlers lie in wait.',
};
const DOWN: Record<Habit, string> = {
  loud: 'Fewer screamers lately. Fighting quietly is paying off.',
  hold: "Fewer brutes and climbers lately, now that you're not holding doorways.",
  night: 'The night hunters have thinned out.',
  sneak: 'The Hollows seem to have settled down again.',
};

function tell(s: GameState, text: string, log: Log): void {
  s.director.log.push({ day: dayOf(s), text });
  if (s.director.log.length > 12) s.director.log.shift();
  log(`🧠 ${text}`);
}

/** After a fight in a zone: what did you do, and how did it go? */
export function afterFightDirector(s: GameState, z: ZoneState, log: Log): void {
  const d = s.director;
  const day = dayOf(s);
  d.fights++;
  d.lastSquadDay = day;
  d.told.home = false;
  const move = (h: Habit, v: number) => (d.habits[h] += LEARN * (v - d.habits[h]));
  if (z.shots + z.melees >= 3) move('loud', z.shots / (z.shots + z.melees));
  if (z.kills >= 3) move('hold', z.chokeKills / z.kills);
  if (z.kills >= 2) move('sneak', Math.min(1, z.sneaks / z.kills));
  move('night', z.night ? 1 : 0);

  // How it went: losing people cools it right down, a clean win warms it up a little
  const went = z.squad.length + z.fallen.length;
  if (z.fallen.length) d.heat -= 0.15 + 0.6 * (z.fallen.length / Math.max(1, went));
  else if (z.kills >= 3) d.heat += 0.12;
  d.heat = Math.max(-1, Math.min(1, d.heat));

  // Tell the player when something changes, so they can learn to read it
  const k = ramp(day);
  for (const h of HABITS) {
    if (!d.told[h] && pressure(d.habits[h]) * k > 0.25) {
      d.told[h] = true;
      tell(s, UP[h], log);
    } else if (d.told[h] && d.habits[h] < FORGET) {
      d.told[h] = false;
      tell(s, DOWN[h], log);
    }
  }
  sayHeat(s, log);
}

function sayHeat(s: GameState, log: Log): void {
  const d = s.director;
  const ease = relief(s) > 0.3;
  if (ease && !d.told.ease) {
    d.told.ease = true;
    tell(s, 'The streets feel a little quieter. Fewer of the worst kinds are about, for now.', log);
  } else if (!ease && d.told.ease && relief(s) < 0.1) d.told.ease = false;
  const hot = push(s) * ramp(dayOf(s)) > 0.3;
  if (hot && !d.told.push) {
    d.told.push = true;
    tell(s, 'Word of your wins travels. The Hollows gather thicker wherever you go.', log);
  } else if (!hot && d.told.push && push(s) < 0.1) d.told.push = false;
}

/**
 * Somebody else's gunfire: a faction war. The Hollows learn the sound of guns from everyone, so
 * a loud city teaches them as surely as a loud squad (a little less, since it's not you they hunt).
 */
export function hearGuns(s: GameState, shots: number): void {
  if (shots < 10) return;
  const d = s.director;
  d.habits.loud += LEARN * 0.25 * (1 - d.habits.loud);
}

// ---------- Every day ----------

/** At midnight: the heat fades, and if nobody goes out, the Hollows spread back through town. */
export function directorDay(s: GameState, log: Log): void {
  const d = s.director;
  const day = dayOf(s);
  d.heat *= 0.85;
  sayHeat(s, log);
  if (day < HOME_FROM || day - d.lastSquadDay < HOME_DAYS || s.trip?.kind === 'squad') return;
  const open = zonesFor(s.site).filter((z) => {
    const r = s.city[z.id];
    return r && !r.claimed && !r.holder && r.undead < r.start + 4;
  });
  for (let i = 0; i < HOME_SPREAD && open.length; i++) {
    const z = open.splice(Math.floor(Math.random() * open.length), 1)[0];
    s.city[z.id].undead += fromStreets(s, 1);
  }
  if (!d.told.home) {
    d.told.home = true;
    tell(s, 'With nobody out on the streets, the Hollows spread back through town. Zones fill up faster while your squads stay home.', log);
  }
}

// ---------- For the panels ----------

/** A short line on what the player has learned to expect in a zone right now ("" when nothing). */
export function expectText(s: GameState, night: boolean): string {
  const d = s.director;
  const k = ramp(dayOf(s)) * (1 - relief(s));
  const P = (h: Habit) => pressure(d.habits[h]) * k > 0.25 && d.told[h];
  const bits: string[] = [];
  if (P('loud')) bits.push('more screamers', 'Hollows following your gunfire');
  if (P('hold')) bits.push('brutes and climbers at your barricades');
  if (P('night') && night) bits.push('runners in the dark');
  if (P('sneak')) bits.push('sharper eyes', 'crawlers lying in wait');
  return bits.length ? `Expect ${bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}`}.` : '';
}
