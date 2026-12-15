// Strangers at the gate (step 12h). People find a base on foot, not only by radio: down the road
// (the Gas Station, on the highway, most of all), or by its smoke and firelight. With a bed free
// they stay. With none they still come, and you choose: take them in to sleep on the floor
// (worse sleep, lower morale) or turn them away. The radio is different: whoever is on it only
// tells people to come while there's room.

import { BUILDINGS, SKILLS, SiteId } from './data';
import type { FactionId } from './factions';
import { GameState, Survivor, makeSurvivor, totalBeds } from './state';
import { TRAITS } from './traits';
import { W, moraleAll } from './wellbeing';
import { isCalm } from './hollows';
import { deed, newcomer, walkInMult, walkInSkill } from './reputation';
import { maybePlant } from './spies';
import { toldTheWay } from './fog';
import type { WolfId } from './wolves';
import { fallIll, maybeCarrying } from './sickness';
import { openGates } from './creed';
import { lawWalkIns } from './laws';

type Log = (msg: string) => void;

export interface Stranger {
  v: Survivor;
  how: string; // how they found you, to tell the player
  hum?: boolean; // thrown out by the Tollmen: they hear the Hum (hum.ts)
  wolf?: WolfId; // a lone wolf or a unique wanderer (wolves.ts)
  sick?: boolean; // coughing, flushed: they carry the fever (sickness.ts)
  past?: FactionId; // a stranger with a past: they ran from this faction, and know its secret (pasts.ts)
}

const WALK_IN: Record<SiteId, number> = { farmstead: 0.05, warehouse: 0.07, gasstation: 0.12 }; // a day, before smoke and fires
const PER_FIRE = 0.15; // each fire burning adds this much again: smoke by day, light by night...
const FIRE_MAX = 4; // ...up to this many
const QUIET = 0.3; // a quiet base is hard to find
const FROM_DAY = 2;

const ROAD: Record<SiteId, string> = {
  farmstead: 'came across the fields',
  warehouse: 'came along the road from town',
  gasstation: 'came walking up the highway',
};

const who = (v: Survivor) => `${v.name} (${SKILLS[v.skill].name}, ${TRAITS[v.trait].name.toLowerCase()})`;

/** Every tick at the base: now and then, someone finds you on their own. */
export function strangersTick(s: GameState, dt: number, log: Log): void {
  const day = Math.floor(s.time / 24) + 1;
  if (day < FROM_DAY || s.stranger || isCalm(s) || !s.survivors.length) return;
  const fires = s.quiet ? 0 : Math.min(FIRE_MAX, s.buildings.filter((b) => b.built && BUILDINGS[b.type].fire).length);
  const perDay = WALK_IN[s.site] * (1 + PER_FIRE * fires) * (s.quiet ? QUIET : 1) * walkInMult(s) * openGates(s) * lawWalkIns(s);
  if (Math.random() >= (perDay / 24) * dt) return;
  const v = makeSurvivor(s, walkInSkill(s));
  const why = newcomer(s, v); // what they'd heard of you, if anything
  maybePlant(s, v); // secretly someone's? Nobody can tell
  const smoke = Math.random() < (PER_FIRE * fires) / (1 + PER_FIRE * fires);
  const how = smoke ? 'followed your smoke' : ROAD[s.site];
  if (totalBeds(s) > s.survivors.length) {
    s.survivors.push(v);
    moraleAll(s, W.JOINED);
    log(`🚶 ${who(v)} ${how} and asked to stay.${why} There was a bed, so they're in.`);
    toldTheWay(s, v.name, log);
  } else s.stranger = { v, how, sick: maybeCarrying(s) }; // they wait at the gate for an answer
}

/** The text and choices for a stranger waiting at the gate with no bed for them. */
export function strangerText(s: GameState): string {
  const st = s.stranger!;
  if (st.hum) {
    const bed = totalBeds(s) > s.survivors.length;
    return `${who(st.v)} ${st.how} and walked to your gate. "They say I hear it. The Hum. I do, at night. But I'm still me, I swear. Please." Whoever hears it sleeps badly, then goes quiet, and one night is gone; until then, they hear what the Hollows hear.${bed ? '' : ' There\'s no free bed: they\'d sleep on the floor.'}`;
  }
  const why = st.v.came === 'kind' ? ' They\'d heard you take people in.' : st.v.came === 'cold' ? ' They\'d heard you turn people away, and came anyway.' : st.v.came === 'feared' ? ' They\'d heard nobody pushes you around, and keep their hands where you can see them.' : '';
  return `${who(st.v)} ${st.how} and is standing at your gate.${why} "Please. I can work. I just need somewhere safe to sleep." There's no free bed: they'd sleep on the floor until there is one, and nobody sleeps well like that.`;
}

/** Take them in (they sleep on the floor until a bed is free) or send them on. */
export function answerStranger(s: GameState, take: boolean, log: Log): void {
  const st = s.stranger;
  if (!st) return;
  s.stranger = null;
  if (take) {
    s.survivors.push(st.v);
    if (st.sick) fallIll(s, st.v, ', which they brought in with them', log);
    moraleAll(s, W.JOINED);
    log(totalBeds(s) >= s.survivors.length ? `🚶 ${st.v.name} is in.` : `🚶 ${st.v.name} is in. They sleep on the floor until there's a bed. A Shelter adds 3.`);
    toldTheWay(s, st.v.name, log);
    if (st.hum) deed(s, `You took in ${st.v.name}, who hears the Hum, when the Tollmen threw them out.`, 6);
    else deed(s, `You took in ${st.v.name} with no bed to give them.`, 4);
  } else {
    log(`🚶 You turned ${st.v.name} away. They walked on down the road, and they'll tell people.`);
    deed(s, st.hum ? `You turned away ${st.v.name}, who hears the Hum.` : `You turned ${st.v.name} away at your gate.`, st.hum ? -2 : -3);
  }
}
