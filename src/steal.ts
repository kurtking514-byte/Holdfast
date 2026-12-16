// Stealing the pot (section 14.10, step 18d). On fight night every faction's fee sits in the
// Tollmen's store and every eye is on the Pit. Send one or two quietly, pick the moment and how
// much to take, maybe start something first, or (close to suicide) go in openly.

import type { GameState } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, grudgeAttack, moodChange, nameIn, newsOf, type Log } from './factions';
import type { Games } from './games';
import { pitReady } from './pit';
import { bury } from './history';
import { moraleAll } from './wellbeing';
import { deed } from './reputation';

export type When = 'early' | 'loud'; // as the first bout starts, or in the roar of a knockout
export type Take = 'little' | 'half' | 'all';
export type Distraction = 'none' | 'fire' | 'brawl' | 'hollows';

export interface StealPlan {
  ids: number[]; // one or two quiet ones
  when: When;
  take: Take;
  distraction: Distraction;
  raid?: boolean; // in the open, with everyone you can send
}

export const STEAL = {
  SEEN: 0.22, // per crew guard, before the rest
  TAKE: { little: 0.15, half: 0.5, all: 1 } as Record<Take, number>, // share of the pot
  NOTICE: { little: 0.25, half: 0.9, all: 1 } as Record<Take, number>, // chance it's missed afterwards
  RISK: { little: 0.5, half: 1, all: 1.35 } as Record<Take, number>,
  FIRE_WOOD: 3,
  RAID_MIN: 6, // people to even try it in the open
  OTHERS: 0.1, // a faction tries it on a night
  YOU_CATCH: 0.35, // your people catch them, if you're there
};

const DISTRACT: Record<Distraction, number> = { none: 1, fire: 0.6, brawl: 0.5, hollows: 0.35 };

/** Chance your quiet ones are seen, for the panel. */
export function seenChance(s: GameState, g: Games, p: StealPlan): number {
  const people = p.ids.map((id) => s.survivors.find((v) => v.id === id)).filter((v) => !!v);
  if (!people.length) return 1;
  const who = people.every((v) => v.skill === 'scout') ? 0.55 : people.some((v) => v.skill === 'scout') ? 0.75 : 1;
  const two = people.length > 1 ? 1.25 : 1; // more hands, more to see
  const when = p.when === 'loud' ? 0.7 : 1;
  const c = (1 - Math.pow(1 - STEAL.SEEN, g.guards ?? 2)) * who * two * when * STEAL.RISK[p.take] * DISTRACT[p.distraction];
  return Math.min(0.95, Math.max(0.03, c));
}

/** Who you could send: at the base, fit, not your fighter. */
export const thieves = (s: GameState, g: Games) => pitReady(s).filter((v) => v.id !== g.you);

/** The plan goes ahead during the fights: called from resolveGames. Returns what the panel says. */
export function stealDuringFights(s: GameState, g: Games, pot: number): { taken: number; missing: number; lines: string[]; endNight: boolean } {
  const lines: string[] = [];
  let taken = 0;
  let missing = 0;
  let endNight = false;
  const p = g.steal;
  // Somebody else tries it too
  if (Math.random() < STEAL.OTHERS && g.entrants.length > 1) {
    const by = g.entrants.filter((e) => e !== 'tollmen')[0];
    if (by) {
      const there = g.you !== undefined || !!p;
      if (there && Math.random() < STEAL.YOU_CATCH) {
        moodChange(s, 'tollmen', 25, null, false);
        s.factions.tollmen.stock.ammo -= 20;
        s.res.ammo += 20;
        lines.push(`Your people catch two of ${nameIn(by)} coming out of the crew's store with sacks. The Tollmen owe you a big favour, and pay part of it in ammo (20).`);
        moodChange(s, by, -10, null, false);
      } else if (Math.random() < 0.5) {
        lines.push(`The crew catch two of ${nameIn(by)} in their store. What happens to them in the Pit afterwards, nobody talks about.`);
        s.factions[by].people = Math.max(0, s.factions[by].people - 2);
      } else {
        const t = Math.round(pot * 0.3);
        missing += t; // gone from the pot, not to you
        s.factions[by].stock.food += t;
        lines.push('Afterwards, part of the pot is missing. Nobody saw who.');
      }
    }
  }
  if (!p) return { taken, missing, lines, endNight };
  const people = p.ids.map((id) => s.survivors.find((v) => v.id === id)).filter((v) => !!v);
  // The distraction first
  if (p.distraction === 'fire') {
    s.res.wood = Math.max(0, s.res.wood - STEAL.FIRE_WOOD);
    lines.push('A fire goes up among the crew\'s trucks. Half the crowd runs to beat it out.');
  } else if (p.distraction === 'brawl') {
    const two = g.entrants.filter((e) => e !== 'tollmen').slice(0, 2);
    if (two.length === 2) {
      lines.push(`A word in the right ear, and ${nameIn(two[0])} and ${nameIn(two[1])} are at each other's throats by the fire. The crew wade in to keep the truce.`);
    }
  } else if (p.distraction === 'hollows') {
    endNight = true;
    lines.push('Your people banged on pots up the quarry road all evening. In the third bout the Hollows come over the rim, and fight night ends in screaming and gunfire.');
    for (const id of g.entrants) if (Math.random() < 0.5) s.factions[id].people = Math.max(0, s.factions[id].people - 1);
    const fighter = s.survivors.find((v) => v.id === g.you);
    if (fighter) fighter.injury = Math.min(9, fighter.injury + 3);
    // Your own people are in the middle of it too, and the Hollows stay at the quarry
    for (const v of people) {
      if (Math.random() < 0.15) {
        lines.push(`${v.name} is pulled down by the Hollows on the way out.`);
        loseOne(s, v.id);
      } else v.injury = Math.min(9, v.injury + 3);
    }
    if (s.city.quarry) s.city.quarry.undead += 8;
  }
  if (p.raid) {
    // In the open: the best fighters of every faction, with their companions, turn on you together
    const yours = people.length;
    const guns = people.filter((v) => v.skill === 'shooter').length;
    const theirs = g.entrants.length * 3 + 6;
    const win = Math.min(0.75, (yours + guns * 0.5) / (yours + theirs * 1.4) * (p.distraction === 'hollows' ? 1.8 : 1));
    const ok = Math.random() < win;
    const dead = people.filter(() => Math.random() < (ok ? 0.25 : 0.6));
    for (const v of dead) loseOne(s, v.id);
    for (const v of people) if (!dead.includes(v)) v.injury = Math.min(9, v.injury + 4);
    everyoneHates(s, g, 30);
    if (ok) {
      taken += pot;
      lines.push(`Your people go in with guns out and come out with the whole pot (${pot} food).${dead.length ? ` ${dead.map((v) => v.name).join(', ')} didn't make it out.` : ''} Every faction there saw who it was.`);
    } else lines.push(`It goes wrong fast. Every faction there turns on your people together.${dead.length ? ` ${dead.map((v) => v.name).join(', ')} ${dead.length > 1 ? 'are' : 'is'} left in the quarry.` : ''} The rest run for it with nothing.`);
    deed(s, 'You raided the Tollmen\'s store on fight night, in front of everyone.', -6, 10);
    return { taken, missing, lines, endNight: true };
  }
  const alive = people.filter((v) => s.survivors.includes(v));
  if (!alive.length) return { taken, missing, lines, endNight };
  const seen = Math.random() < seenChance(s, g, p);
  if (seen) {
    lines.push(`${people.map((v) => v.name).join(' and ')} ${people.length > 1 ? 'are' : 'is'} caught in the crew's store with their hands in the sacks. They're dragged into the Pit in front of everyone.`);
    for (const v of people) {
      if (Math.random() < 0.4) {
        lines.push(`${v.name} doesn't come home.`);
        loseOne(s, v.id);
      } else v.injury = Math.min(9, v.injury + 7);
    }
    everyoneHates(s, g, 20);
    deed(s, 'Your people were caught stealing the pot on fight night.', -5, 2);
    return { taken, missing, lines, endNight };
  }
  const got = Math.round((pot - missing) * STEAL.TAKE[p.take]);
  taken += got;
  lines.push(`${people.map((v) => v.name).join(' and ')} slip${people.length > 1 ? '' : 's'} out of the crew's store with ${got} food under their coats. Nobody saw.`);
  if (Math.random() < STEAL.NOTICE[p.take]) {
    // Missed afterwards: the crew blame someone, and it's not you
    const blame = g.entrants.filter((e) => e !== 'tollmen' && s.factions[e].people > 2);
    const b = blame[Math.floor(Math.random() * blame.length)];
    if (b) {
      g.blamed = b;
      lines.push(`The crew find the store light afterwards. They blame ${nameIn(b)}.`);
    } else lines.push('The crew find the store light afterwards. They don\'t know who to blame.');
  } else lines.push('So little is gone that nobody misses it.');
  return { taken, missing, lines, endNight };
}

/** After the night, the crew go after whoever they blamed. Called the next day. */
export function blameLands(s: GameState, g: Games, log: Log): void {
  if (!g.blamed) return;
  const b = g.blamed;
  g.blamed = undefined;
  if (s.factions[b].gone || s.factions.tollmen.gone) return;
  newsOf(s, `The Tollmen say ${nameIn(b)} robbed their store on fight night. ${FACTIONS.tollmen.name} have gone after them.`, log);
  grudgeAttack(s, 'tollmen', b, log);
}

function loseOne(s: GameState, id: number): void {
  const v = s.survivors.find((x) => x.id === id);
  if (!v) return;
  bury(s, v.name, 'killed on a raid');
  s.survivors = s.survivors.filter((x) => x.id !== id);
  for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== id);
  moraleAll(s, -8);
}

/** Everyone there saw it: the Tollmen become enemies, and every faction at the fights thinks less of you. */
function everyoneHates(s: GameState, g: Games, by: number): void {
  s.factions.tollmen.score = Math.min(s.factions.tollmen.score, -80);
  for (const id of FACTION_IDS) if (id !== 'tollmen' && g.entrants.includes(id as FactionId)) moodChange(s, id, -by, null, false);
}

const WHEN_TEXT: Record<When, string> = { early: 'As the first bout starts', loud: 'In the roar of a knockout' };
const TAKE_TEXT: Record<Take, string> = { little: 'A little', half: 'Half', all: 'All of it' };
const DISTRACT_TEXT: Record<Distraction, string> = { none: 'Nothing first', fire: `Set a fire by the trucks (${STEAL.FIRE_WOOD} 🪵)`, brawl: 'Start a brawl between two factions', hollows: 'Lure Hollows to the quarry' };

/** The store's part of the fight night panel. */
export function stealHtml(s: GameState, g: Games): string {
  const p = g.steal;
  const can = thieves(s, g);
  const opt = <T extends string>(action: string, cur: T, all: Record<T, string>) =>
    (Object.keys(all) as T[]).map((k) => `<button class="btn${cur === k ? ' primary' : ''}" data-action="${action}" data-v="${k}" ${k === 'fire' && s.res.wood < STEAL.FIRE_WOOD ? 'disabled' : ''}>${all[k]}</button>`).join('');
  const who = can.map((v) => `<button class="btn${p?.ids.includes(v.id) ? ' primary' : ''}" data-action="steal-who" data-id="${v.id}">${v.name}${v.skill === 'scout' ? ' <small>scout</small>' : ''}</button>`).join('');
  const risk = p && p.ids.length && !p.raid ? seenChance(s, g, p) : 0;
  const riskWord = risk < 0.15 ? 'small' : risk < 0.35 ? 'real' : risk < 0.6 ? 'high' : 'very high';
  return `<p><b>The crew's store</b> <small class="hint">(every fee sits in it tonight, and every eye is on the Pit; you count ${g.guards ?? 2} of the crew left on it)</small></p>
    <div class="row wrap">${who || '<small class="hint">Nobody else fit to go.</small>'}</div>
    ${p && p.ids.length ? `<div class="row wrap">${opt('steal-when', p.when, WHEN_TEXT)}</div>
      <div class="row wrap">${opt('steal-take', p.take, TAKE_TEXT)}</div>
      <div class="row wrap">${opt('steal-distract', p.distraction, DISTRACT_TEXT)}</div>
      <div class="row"><button class="btn${p.raid ? ' primary' : ''}" data-action="steal-raid" ${can.length >= STEAL.RAID_MIN ? '' : 'disabled'}>⚔ Go in openly with everyone (${can.length})</button></div>
      <p class="hint">${p.raid ? 'Close to suicide: the best fighters of every faction are here with their companions, and for once they would all turn on you together.' : `The chance they're seen: ${riskWord}. A scout is best; a little might never be missed, all of it always is. Caught, they're dragged into the Pit, the Tollmen become your enemies and every faction here saw it.`}${p.distraction === 'hollows' ? ' Hollows at the quarry: everyone is there, your people too.' : ''}</p>` : '<p class="hint">Pick one or two to go quietly while the fights are on.</p>'}`;
}

/** The panel's buttons: build up the plan. */
export function stealPick(s: GameState, g: Games, action: string, v: string | undefined, id: number | undefined): void {
  g.steal ??= { ids: [], when: 'loud', take: 'little', distraction: 'none' };
  const p = g.steal;
  if (action === 'steal-who' && id !== undefined) {
    if (p.ids.includes(id)) p.ids = p.ids.filter((x) => x !== id);
    else if (p.raid || p.ids.length < 2) p.ids.push(id);
    else p.ids = [p.ids[1], id];
  } else if (action === 'steal-when') p.when = v as When;
  else if (action === 'steal-take') p.take = v as Take;
  else if (action === 'steal-distract') p.distraction = v as Distraction;
  else if (action === 'steal-raid') {
    p.raid = !p.raid;
    p.ids = p.raid ? thieves(s, g).map((x) => x.id) : p.ids.slice(0, 2);
  }
  if (!p.ids.length) g.steal = undefined;
}
