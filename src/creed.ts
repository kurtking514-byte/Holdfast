// Your Creed: what your group believes (section 14.15, step 23b). Five paths, each a short line
// of beliefs taken one after another. A belief grows from what you keep doing, and when enough
// has been done the leader decides whether the group takes it on. Once held, the acts it makes
// normal cost your people nothing (dark.ts), and going deeper brings its own strength. The
// factions believe things too: the same beliefs draw groups together.

import type { GameState } from './state';
import { FACTION_IDS, type FactionId, type Log, moodChange } from './factions';
import { dayOf } from './weather';
import { type Path, PATH_IDS, FACTION_CREED, creedOf, holds } from './dark';
import { infamyHtml } from './infamy';

export const PATHS: Record<Path, { name: string; icon: string; who: string; beliefs: string[]; why: string[] }> = {
  faith: {
    name: 'Faith', icon: '🕯', who: 'zealots',
    beliefs: ['Penance labour', 'Burning the damned', 'Holy war'],
    why: ['The damned (hearers, prisoners, outsiders) work off their sins.', 'Fire makes things pure.', 'Your people fight harder against heretics.'],
  },
  iron: {
    name: 'Iron', icon: '⛓', who: 'strength rules',
    beliefs: ['Raiding is honest', 'Chains for the beaten', 'The Pit decides all'],
    why: ['Taking what you want is no crime.', 'The weak serve the strong.', 'Any quarrel is settled by a fight. Your raids and your poison are just war.'],
  },
  coin: {
    name: 'Coin', icon: '⚖', who: 'trade above all',
    beliefs: ['Everything has a price', 'Debt workers', 'The drug trade'],
    why: ['People can be sold.', 'A debt is worked off, however long it takes.', 'Drugs are just trade, and buyers come to your gate.'],
  },
  hunger: {
    name: 'Hunger', icon: '🦴', who: 'survival first',
    beliefs: ['Eat the dead', 'Hunting people'],
    why: ['Nothing goes to waste, not even the dead. Food keeps longer.', 'Anyone outside the walls is meat.'],
  },
  mercy: {
    name: 'Mercy', icon: '🤲', who: 'the good path',
    beliefs: ['Open gates', 'Shared stores', 'Healers'],
    why: ['More people come to your gate.', 'Sharing: everyone eats a little less and feels better for it.', 'The sick and the hurt do much better.'],
  },
};

export const CREED = {
  NEED: [0, 2, 5, 9], // deeds along a path before the next belief can take hold
  TAKE: 3, // morale when a belief takes hold
  CLASH: -10, // ... and when it clashes with one you hold (Mercy against a dark path)
  LIKE: 8, // factions who believe the same
  HATE: -8, // Mercy factions when you go dark; the Choir when you take Faith
  DRIFT_DAYS: 7,
  BUYERS: 0.12, // a day, with The drug trade: buyers come to your gate
};

/** The next belief along a path, if enough has been done to take it on. */
export function ready(s: GameState, p: Path): number | null {
  const c = creedOf(s);
  const next = c.held[p] + 1;
  if (next > PATHS[p].beliefs.length || c.fading === p) return null;
  if (c.pts[p] < CREED.NEED[next]) return null;
  if ((c.asked?.[p] ?? 0) >= next && c.pts[p] < CREED.NEED[next] + 3) return null; // turned down: ask again only after more of it
  return next;
}

const dark = (p: Path) => p !== 'mercy';
export const clashes = (s: GameState, p: Path) => (p === 'mercy' ? PATH_IDS.some((q) => dark(q) && holds(s, q)) : holds(s, 'mercy'));

/** The leader takes the group down a path, or doesn't. */
export function decide(s: GameState, p: Path, yes: boolean, log: Log): void {
  const level = ready(s, p);
  if (!level) return;
  const c = creedOf(s);
  if (!yes) {
    (c.asked ??= { faith: 0, iron: 0, coin: 0, hunger: 0, mercy: 0 })[p] = level;
    log(`📜 "Not us." Your people let it go, for now.`);
    return;
  }
  const clash = clashes(s, p);
  c.held[p] = level;
  for (const v of s.survivors) v.morale = Math.max(0, Math.min(100, v.morale + (clash ? CREED.CLASH : CREED.TAKE)));
  const b = PATHS[p].beliefs[level - 1];
  log(`📜 ${PATHS[p].icon} Your people hold it now: "${b}". ${PATHS[p].why[level - 1]}${clash ? ' Not everyone can square it with what else you believe.' : ''}`);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || !f.met) continue;
    const theirs = FACTION_CREED[id];
    if (theirs === p) moodChange(s, id, CREED.LIKE, null, false);
    else if ((theirs === 'mercy' && dark(p)) || (id === 'choir' && p === 'faith')) moodChange(s, id, CREED.HATE, null, false);
  }
}

/** Your deepest belief: the path the city sees you on. */
export function mainPath(s: GameState): Path | null {
  const c = creedOf(s);
  let best: Path | null = null;
  for (const p of PATH_IDS) if (c.held[p] && (!best || c.held[p] > c.held[best])) best = p;
  return best;
}

/** Once a day: a belief ready to take hold is told; the same beliefs draw groups together; buyers come. */
export function creedDay(s: GameState, log: Log): void {
  const c = creedOf(s);
  const day = dayOf(s);
  for (const p of PATH_IDS) {
    const level = ready(s, p);
    if (level && (s.creedTold ?? '') !== `${p}${level}`) {
      s.creedTold = `${p}${level}`;
      log(`📜 Your people have been talking. Some say it plainly now: "${PATHS[p].beliefs[level - 1]}". Will the group hold it? (Contacts)`);
    }
  }
  const main = mainPath(s);
  if (main && day % CREED.DRIFT_DAYS === 0) {
    for (const id of FACTION_IDS) {
      const f = s.factions[id];
      if (f.gone || !f.met) continue;
      const theirs = FACTION_CREED[id];
      if (theirs === main) moodChange(s, id, 2, null, false);
      else if (theirs === 'mercy' && dark(main) && c.held[main] >= 2) moodChange(s, id, -2, null, false);
    }
  }
  if (holds(s, 'coin', 3) && (s.drugs ?? 0) > 0 && Math.random() < CREED.BUYERS) {
    const food = (s.drugs ?? 0) * 5;
    log(`💊 Buyers came to your gate in the night, thin and twitchy, and took all ${s.drugs} doses for ${food} food.`);
    s.res.food += food;
    s.drugs = 0;
  }
}

// What each belief does, asked by the rest of the game
export const openGates = (s: GameState) => (holds(s, 'mercy', 1) ? 1.3 : 1); // walk-ins
export const sharing = (s: GameState) => (holds(s, 'mercy', 2) ? 0.95 : 1); // food eaten
export const healers = (s: GameState) => (holds(s, 'mercy', 3) ? 0.6 : 1); // the sick die less
export const noWaste = (s: GameState) => (holds(s, 'hunger', 1) ? 0.8 : 1); // food spoils slower
export const holyWar = (s: GameState) => (holds(s, 'faith', 3) ? 0.7 : 1); // panic in a fight

/** In Contacts: what your group believes, and a belief waiting on the leader. */
export function creedHtml(s: GameState): string {
  const c = creedOf(s);
  const held = PATH_IDS.filter((p) => c.held[p]);
  const waiting = PATH_IDS.map((p) => ({ p, level: ready(s, p) })).filter((x) => x.level) as { p: Path; level: number }[];
  if (!held.length && !waiting.length) return infamyHtml(s);
  const rows = held.map((p) => `<p>${PATHS[p].icon} <b>${PATHS[p].name}</b> <small class="hint">(${PATHS[p].who}): ${PATHS[p].beliefs.slice(0, c.held[p]).join(' → ')}${c.fading === p ? ', fading' : ''}</small> <button class="btn small" data-action="creed-fade" data-path="${p}">${c.fading === p ? 'Hold on to it' : 'Let it go'}</button></p>`);
  const asks = waiting.map(({ p, level }) => `<p class="good">📜 Your people are ready to believe: <b>"${PATHS[p].beliefs[level - 1]}"</b>. <small class="hint">${PATHS[p].why[level - 1]}${clashes(s, p) ? ' It clashes with what you already hold: people caught in between will take it hard.' : ''}</small></p>
    <div class="row"><button class="btn" data-action="creed" data-path="${p}" data-yes="1">Hold it</button><button class="btn" data-action="creed" data-path="${p}" data-yes="0">Not us</button></div>`);
  return `<h3>What you believe</h3>${infamyHtml(s)}${rows.join('')}${asks.join('')}<p class="hint">Acts your Creed holds as right cost your people nothing.</p>`;
}

/** On a faction's page: what they believe. */
export function factionCreedText(s: GameState, id: FactionId): string {
  const p = FACTION_CREED[id];
  const yours = mainPath(s);
  return `<p class="hint">${PATHS[p].icon} They believe in ${PATHS[p].name} (${PATHS[p].who}).${yours === p ? ' So do you: it draws you together.' : ''}</p>`;
}
