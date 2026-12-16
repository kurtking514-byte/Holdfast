// Endless mode (step 27, section 14.19). Its own save (holdfast-endless-v1), so it never touches
// the story game: both can run side by side, and the Menu switches between them. No story push:
// just holding out, with the Hollows coming harder every few days. A score (days survived,
// people alive, places held), a personal best kept on the phone, and three challenges a day,
// the same for everyone that day.

import type { GameState } from './state';
import { FACTION_IDS, moodOf } from './factions';
import { needsPatch } from './siege';
import { BUILDINGS } from './data';

type Log = (msg: string) => void;

export const ENDLESS = {
  EVERY: 3, // days between waves
  ATTACK: 0.15, // more chance of a night attack, each wave
  SIZE: 0.2, // bigger, each wave
  HORDE: 0.15, // hordes bigger, each wave
  DAY: 10, // score: a day survived
  PERSON: 5, // a person alive
  PLACE: 20, // a place held
  CHALLENGE: 50, // a daily challenge done
};

export interface Endless {
  bonus: number; // from challenges
  done: string[]; // challenges done, as 'date:id'
  wave: number;
  prevBest: number; // the best when this run began
  hour?: number; // last hour checked
}

const BEST_KEY = 'holdfast-endless-best';
const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;

export interface Best { score: number; day: number }
export function best(): Best {
  try { return JSON.parse(store()?.getItem(BEST_KEY) ?? '') as Best; } catch { return { score: 0, day: 0 }; }
}

export const newEndless = (): Endless => ({ bonus: 0, done: [], wave: 0, prevBest: best().score });

/** The wave: every few days, they come harder. */
export const waveOf = (s: GameState) => (s.endless ? Math.floor((dayOf(s) - 1) / ENDLESS.EVERY) : 0);
/** How much likelier a night attack is, and how much bigger. */
export const waveAttack = (s: GameState) => 1 + ENDLESS.ATTACK * waveOf(s);
export const waveSize = (s: GameState) => 1 + ENDLESS.SIZE * waveOf(s);
export const waveHorde = (s: GameState) => 1 + ENDLESS.HORDE * waveOf(s);

export function scoreOf(s: GameState): { total: number; days: number; people: number; places: number; bonus: number } {
  const days = dayOf(s) - (s.survivors.length ? 1 : 0);
  const people = s.survivors.length;
  const places = Object.values(s.city).filter((r) => r.claimed).length;
  const bonus = s.endless?.bonus ?? 0;
  return { total: days * ENDLESS.DAY + people * ENDLESS.PERSON + places * ENDLESS.PLACE + bonus, days, people, places, bonus };
}

/** Keeps the personal best up to date: on the phone, apart from any save. */
export function noteBest(s: GameState): void {
  if (!s.endless) return;
  const sc = scoreOf(s).total;
  if (sc <= best().score) return;
  try { store()?.setItem(BEST_KEY, JSON.stringify({ score: sc, day: dayOf(s) })); } catch { /* storage blocked */ }
}

// ---------- Daily challenges ----------

interface Challenge { id: string; text: string; ok: (s: GameState) => boolean }
const heals = (s: GameState) => s.buildings.some((b) => b.built && BUILDINGS[b.type].heals && b.workers.length);
const CHALLENGES: Challenge[] = [
  { id: 'hold', text: 'Hold 3 places on the map', ok: (s) => Object.values(s.city).filter((r) => r.claimed).length >= 3 },
  { id: 'people', text: 'Have 12 people', ok: (s) => s.survivors.length >= 12 },
  { id: 'food', text: 'Store 150 food', ok: (s) => s.res.food >= 150 },
  { id: 'ammo', text: 'Keep 120 rounds', ok: (s) => s.res.ammo >= 120 },
  { id: 'tower', text: 'A lookout in a Watchtower', ok: (s) => s.buildings.some((b) => b.built && b.type === 'tower' && b.workers.length) },
  { id: 'morale', text: 'Everyone at morale 60 or more', ok: (s) => s.survivors.length >= 3 && s.survivors.every((v) => v.morale >= 60) },
  { id: 'friends', text: 'Two groups Friendly or better', ok: (s) => FACTION_IDS.filter((id) => { const f = s.factions[id]; const m = moodOf(f.score); return f.met && !f.gone && (m === 'Friendly' || m === 'Allied'); }).length >= 2 },
  { id: 'clinic', text: 'Someone working in a Clinic', ok: heals },
  { id: 'wave', text: 'Reach wave 3', ok: (s) => waveOf(s) >= 3 },
  { id: 'fence', text: 'No gaps in the fence after day 4', ok: (s) => dayOf(s) > 4 && !s.gaps.some(needsPatch) },
  { id: 'water', text: 'Store 150 water', ok: (s) => s.res.water >= 150 },
  { id: 'wood', text: 'Store 200 wood', ok: (s) => s.res.wood >= 200 },
];

/** Today's date on the phone: the challenges change at midnight, real time. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Three a day, the same for everyone on that date. */
export function todays(date = today()): Challenge[] {
  let h = 0;
  for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...CHALLENGES];
  const out: Challenge[] = [];
  while (out.length < 3) {
    h = (h * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

/** Every hour: the wave, and today's challenges. */
export function endlessTick(s: GameState, log: Log): void {
  const e = s.endless;
  if (!e) return;
  const hour = Math.floor(s.time);
  if (e.hour === hour) return;
  e.hour = hour;
  const w = waveOf(s);
  if (w > e.wave) {
    e.wave = w;
    log(`♾ Wave ${w}. Word gets round the country that someone's still alive here: they'll come harder now, and more of them.`);
  }
  const date = today();
  for (const c of todays(date)) {
    const key = `${date}:${c.id}`;
    if (e.done.includes(key) || !s.survivors.length || !c.ok(s)) continue;
    e.done.push(key);
    e.bonus += ENDLESS.CHALLENGE;
    log(`♾ Today's challenge done: ${c.text}. +${ENDLESS.CHALLENGE}`);
  }
}

// ---------- Panels ----------

export function endlessHtml(s: GameState): string {
  const sc = scoreOf(s);
  const b = best();
  const date = today();
  const left = ENDLESS.EVERY - ((dayOf(s) - 1) % ENDLESS.EVERY);
  const ch = todays(date).map((c) => {
    const done = s.endless?.done.includes(`${date}:${c.id}`);
    return `<p class="hint">${done ? '✅' : '⬜'} ${c.text} <small>+${ENDLESS.CHALLENGE}</small></p>`;
  }).join('');
  return `<div class="sheet-head"><b>♾ Endless</b><button class="btn" data-action="close">✕</button></div>
    <p>Wave <b>${waveOf(s)}</b>. The next in ${left} day${left === 1 ? '' : 's'}: they come harder every ${ENDLESS.EVERY} days.</p>
    <p class="journal-head">Score: ${sc.total}</p>
    <p class="hint">${sc.days} days held × ${ENDLESS.DAY} · ${sc.people} people × ${ENDLESS.PERSON} · ${sc.places} places × ${ENDLESS.PLACE}${sc.bonus ? ` · ${sc.bonus} from challenges` : ''}</p>
    <p class="hint">Your best: <b>${Math.max(b.score, sc.total)}</b>${sc.total > (s.endless?.prevBest ?? 0) && sc.total > 0 ? ' (this one!)' : b.day ? ` (day ${b.day})` : ''}</p>
    <p class="journal-head">Today's challenges</p>${ch}
    <p class="hint">New ones at midnight, the same for everyone.</p>`;
}

export function endlessFallenHtml(s: GameState): string {
  if (!s.endless) return '';
  noteBest(s);
  const sc = scoreOf(s).total;
  const prev = s.endless.prevBest;
  return `<p><b>Score: ${sc}</b>. ${sc > prev ? (prev ? `A new best! (It was ${prev}.)` : 'Your first, and your best so far.') : `Your best is ${best().score}.`}</p>`;
}

/** On the start screen and in the Menu: switch between the story and endless. */
export const switchHtml = (endless: boolean) => endless
  ? '<button class="btn" data-action="switch-mode">📖 Back to the story</button>'
  : '<button class="btn" data-action="switch-mode">♾ Endless mode</button>';
