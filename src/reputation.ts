// Your name on the road (step 14b). What you do to people becomes a story, and someone carries it:
// the stranger you turned away, the runaway you kept, the faction whose guards you shot. Nothing is
// known the moment you do it. A story reaches the roads a few days later (sooner on the highway),
// and weaker if nobody lived to tell it. People forget, slowly, unless you keep doing it.
//
// Two things people say: how kind you are (do you take people in, or turn them away and hand them
// over) and how much you're feared (do you hurt the ones who cross you). Your name changes who comes
// looking for you and how they feel when they get here, how fast the radio gets answers, how
// readily runaways come to you, and how often enemies raid you or the Tollmen ask for a toll.

import { groupName } from './group';
import type { SiteId, SkillId } from './data';
import type { GameState, Survivor } from './state';

type Log = (msg: string) => void;

/** A story about you: what happened, and how it moves your name. */
export interface Story {
  day: number; // the day it happened, or (once told) the day it reached the roads
  text: string;
  kind: number;
  fear: number;
  at?: number; // on its way: the game hour it reaches the roads
}

export interface Rep {
  kind: number; // -100 (they turn people away and hand them over) to 100 (they take anyone in)
  fear: number; // 0 to 100: how dangerous you are to cross
  road: Story[]; // stories still on their way
  told: Story[]; // stories people tell now, oldest first, for the Journal
  said?: string | null; // what the roads say about you, once it has settled (see nameLine)
  settle?: number; // days in a row the roads have been saying something new
}

export const REP = {
  FORGET: 0.02, // a day, both drift this share back toward nothing: about five weeks to forget half
  UNSEEN: 0.5, // a story nobody lived to tell spreads this much, a day slower: only rumour and missing people
  TOLD: 12, // stories kept in the Journal
  SETTLE: 3, // days something new has to hold before it's what the roads say: no flipping back and forth
  WALK_KIND: 0.6, // walk-ins: up to this much more (kind) or less (cold)
  WALK_FEAR_COLD: 0.5, // a cold name that's feared too: up to this much fewer again
  WALK_FEAR_KIND: 0.2, // a kind name that's feared too: up to this much more (it's safe there)
  RADIO: 0.3, // the radio's answers come up to this much faster, or slower
  MORALE: 0.2, // newcomers arrive this many morale points happier per point of kindness
  FIGHTER: 1 / 300, // per point of fear, the chance a walk-in is a fighter (a Shooter)
  RAID_SKIP: 1 / 200, // per point of fear, the chance an enemy thinks better of tonight's raid
  REASON_KIND: 25, // a newcomer says they came because of your name, past these
  REASON_COLD: -25,
  REASON_FEAR: 40,
};

/** How long a story takes to reach the roads, in days: the highway carries it fastest, the fields slowest. */
const ROAD_DAYS: Record<SiteId, [number, number]> = { farmstead: [2, 4], warehouse: [1, 3], gasstation: [1, 2] };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const today = (s: GameState) => Math.floor(s.time / 24) + 1;

export function repOf(s: GameState): Rep {
  return (s.rep ??= { kind: 0, fear: 0, road: [], told: [] });
}

/**
 * Something you did that people will talk about. It sets off down the road now and is known in a
 * few days. Unseen: nobody lived to tell it, so it goes as rumour, weaker and slower.
 */
export function deed(s: GameState, text: string, kind: number, fear = 0, unseen = false): void {
  const r = repOf(s);
  const [a, b] = ROAD_DAYS[s.site] ?? [1, 3];
  const days = unseen ? b + 1 : a + Math.floor(Math.random() * (b - a + 1));
  const k = unseen ? REP.UNSEEN : 1;
  // It's known from the midnight that many days on
  r.road.push({ day: today(s), text, kind: kind * k, fear: fear * k, at: (today(s) - 1 + days) * 24 });
}

/** Once a day, at midnight: people forget a little, and the stories on their way arrive. */
export function repDay(s: GameState, log: Log): void {
  const r = s.rep;
  if (!r) return;
  r.kind *= 1 - REP.FORGET;
  r.fear *= 1 - REP.FORGET;
  const due = r.road.filter((st) => (st.at ?? 0) <= s.time + 0.01);
  for (const st of due) {
    r.kind = clamp(r.kind + st.kind, -100, 100);
    r.fear = clamp(r.fear + st.fear, 0, 100);
    r.told.push({ day: today(s), text: st.text, kind: st.kind, fear: st.fear });
  }
  r.road = r.road.filter((st) => !due.includes(st));
  if (r.told.length > REP.TOLD) r.told.splice(0, r.told.length - REP.TOLD);
  // Talk takes a while to settle: something new is what they say only once it has held a few days
  const now = nameLine(r);
  if (now === (r.said ?? null)) r.settle = 0;
  else if ((r.settle = (r.settle ?? 0) + 1) >= REP.SETTLE) {
    r.said = now;
    r.settle = 0;
    log(`🗣 Word on the road about ${groupName(s)} has changed: ${now ?? 'people are forgetting about you'}. (In the Journal.)`);
  }
}

// ---------- In words ----------

function kindWords(k: number): string | null {
  if (k >= 50) return 'they say you take in anyone who comes to your gate';
  if (k >= 15) return 'they say you\'re decent to strangers';
  if (k > -15) return null;
  if (k > -50) return 'they say you turn people away';
  return 'they say you turn away the starving and hand people over to whoever asks';
}

function fearWords(f: number): string | null {
  if (f >= 60) return 'nobody crosses you twice';
  if (f >= 30) return 'you\'re not to be crossed';
  return null;
}

/** What the roads say about you in one line, or null if they don't say much yet. */
export function nameLine(r: Rep): string | null {
  const k = kindWords(r.kind);
  const f = fearWords(r.fear);
  if (k && f) return `${k}, and ${f}`;
  if (k) return k;
  if (f) return `they say ${f}`;
  return null;
}

/** For the Journal: what people say, and the stories behind it, newest first. */
export function nameText(s: GameState): { line: string; stories: Story[] } | null {
  const r = s.rep;
  if (!r || (!r.told.length && !r.said)) return null; // nothing has reached the roads yet
  const line = r.said ?? null;
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return {
    line: line ? `${cap(line)}.` : 'Nobody on the road says much about you yet.',
    stories: r.told.slice().reverse(),
  };
}

// ---------- What it changes ----------

const kindK = (s: GameState) => (s.rep?.kind ?? 0) / 100;
const fearK = (s: GameState) => (s.rep?.fear ?? 0) / 100;

/** Strangers finding you on foot: more when you're kind, fewer when you're cold, fewer still when cold and feared. */
export function walkInMult(s: GameState): number {
  const k = kindK(s);
  const f = fearK(s);
  let m = 1 + REP.WALK_KIND * k;
  m *= k < 0 ? 1 - REP.WALK_FEAR_COLD * f * Math.min(1, -k * 4) : 1 + REP.WALK_FEAR_KIND * f * Math.min(1, k * 4);
  return clamp(m, 0.3, 1.8);
}

/** The radio: whoever hears it decides whether to come by what they've heard of you. */
export const radioMult = (s: GameState) => 1 + REP.RADIO * kindK(s);

/** Runaways with a past come sooner to a place known to take people in. */
export const pastMult = (s: GameState) => clamp(1 + kindK(s), 0.5, 2);

/** A walk-in's skill: fighters go where the strength is. Undefined: any. */
export const walkInSkill = (s: GameState): SkillId | undefined => (Math.random() < (s.rep?.fear ?? 0) * REP.FIGHTER ? 'shooter' : undefined);

/** Would an enemy raid you tonight? A feared base makes them think twice. */
export const raidGoes = (s: GameState) => Math.random() >= (s.rep?.fear ?? 0) * REP.RAID_SKIP;

/** Hours until the Tollmen ask for the next toll: longer when you're feared. */
export const tollWait = (s: GameState) => 72 * (1 + fearK(s));

/**
 * Someone new arrives (on foot or by radio): how they feel depends on what they heard, and they
 * may say why they came. Returns that, to add to the news of their coming.
 */
export function newcomer(s: GameState, v: Survivor): string {
  const r = s.rep;
  if (!r) return '';
  v.morale = clamp(v.morale + r.kind * REP.MORALE, 10, 100);
  if (r.kind >= REP.REASON_KIND) {
    v.came = 'kind';
    return ' They\'d heard you take people in.';
  }
  if (r.kind <= REP.REASON_COLD) {
    v.came = 'cold';
    return ' They\'d heard you turn people away, and came anyway: there was nowhere else.';
  }
  if (r.fear >= REP.REASON_FEAR) {
    v.came = 'feared';
    return ' They\'d heard nobody pushes you around.';
  }
  return '';
}
