// How your people are doing at the base: wounds that take time to heal, bites that turn
// into death without a Clinic, and morale that rises and falls with how life is going.

import { BUILDINGS } from './data';
import { quartersOf } from './state';
import type { GameState, Survivor } from './state';
import { seasonOf } from './weather';
import { HUM } from './hum';
import { bury } from './history';
import { lean, mourning } from './group';
import { kinMood } from './kin';

type Log = (msg: string) => void;

export const W = {
  REST_HEAL: 1 / 8, // health back per hour for anyone resting at the base
  CLINIC_HEAL: 0.5, // health back per hour per point of Clinic worker power, for the most hurt patient
  INFECTION_HOURS: 36, // from a bite to turning
  WARN_AT: 12, // hours left when we warn again
  CURE_HOURS: 6, // Clinic hours (per point of worker power) to clean a bite
  HURT_WORK: 0.7, // work speed with 4 or more health missing
  BAD_HURT: 4,

  MORALE_START: 65,
  MORALE_BASE: 60,
  MORALE_DRIFT: 0.04, // share of the gap to the target closed per hour
  KITCHEN: 10, // a staffed Kitchen: hot meals
  COMMONS: 8, // a Common Room
  LEADER: 8, // a leader at the base
  HUNGRY: -30,
  THIRSTY: -35,
  FIRE: 5, // a fire burned last night: people sat round it
  COLD: -15, // a winter night with no fire
  HURT: -10,
  NO_BED: -10, // sleeping on the floor
  BITTEN: -15,
  HUM_QUIET: -20, // hearing the Hum, gone quiet
  LOW: 30, // below this they work slower and may panic
  HIGH: 75, // above this they work a little faster
  BREAKING: 15, // below this for a day, they leave
  LEAVE_HOURS: 24,

  // Moments that hit everyone at once
  FRIEND_FELL: -15,
  WAS_THERE: -10, // extra for the squad who saw it
  TURNED: -20,
  JOINED: 3,
  HELD: 4, // the fence held through the night, nobody lost
};

/** Fill in what older saves don't have. */
export function healthDefaults(v: Survivor): void {
  v.injury ??= 0;
  v.infected ??= 0;
  v.cure ??= 0;
  v.morale ??= W.MORALE_START;
  v.lowHours ??= 0;
}

export const moraleWork = (m: number) => (m < W.LOW ? 0.75 : m > W.HIGH ? 1.1 : 1);
export const hurtWork = (v: Survivor) => (v.injury >= W.BAD_HURT ? W.HURT_WORK : 1);

export function moodName(m: number): string {
  return m < W.BREAKING ? 'Breaking' : m < W.LOW ? 'Low' : m > W.HIGH ? 'Good' : 'Steady';
}

/** Where someone's morale is heading, and why. */
export function moraleTarget(s: GameState, v: Survivor): { target: number; why: string[] } {
  const why: string[] = [];
  let t = W.MORALE_BASE;
  const kitchen = s.buildings.some((b) => b.built && b.type === 'kitchen' && b.workers.length);
  if (kitchen) {
    t += W.KITCHEN;
    why.push(`+${W.KITCHEN} hot meals from the Kitchen`);
  }
  if (s.buildings.some((b) => b.built && b.type === 'commons')) {
    t += W.COMMONS;
    why.push(`+${W.COMMONS} evenings in the Common Room`);
  }
  const leader = s.survivors.find((o) => o !== v && o.trait === 'leader' && !o.away);
  if (leader) {
    t += W.LEADER;
    why.push(`+${W.LEADER} ${leader.name} keeps everyone going`);
  }
  const grief = mourning(s);
  if (grief) {
    t += grief.n;
    why.push(`${grief.n} ${grief.text}`);
  }
  // Hunger and thirst get worse the longer they last
  if (s.res.food <= 0.001) {
    const n = Math.round(W.HUNGRY * Math.max(0.3, Math.min(1, s.hungerHours / 72)));
    t += n;
    why.push(`${n} no food`);
  }
  if (s.res.water <= 0.001) {
    const n = Math.round(W.THIRSTY * Math.max(0.3, Math.min(1, s.thirstHours / 24)));
    t += n;
    why.push(`${n} no water`);
  }
  if (s.fireNight) {
    t += W.FIRE;
    why.push(`+${W.FIRE} sitting round the fire last night`);
  } else if (seasonOf(s) === 'winter') {
    t += W.COLD;
    why.push(`${W.COLD} a freezing night with no fire`);
  }
  if (!v.away && !quartersOf(s, v)) {
    t += W.NO_BED;
    why.push(`${W.NO_BED} no bed: sleeping on the floor`);
  }
  if (v.injury >= W.BAD_HURT) {
    t += W.HURT;
    why.push(`${W.HURT} badly hurt`);
  }
  if (v.hum !== undefined && v.hum >= HUM.QUIET_H) {
    t += W.HUM_QUIET;
    why.push(`${W.HUM_QUIET} the Hum: they've gone quiet`);
  }
  if (v.infected > 0) {
    t += W.BITTEN;
    why.push(`${W.BITTEN} bitten, and scared`);
  }
  for (const m of kinMood(s, v)) { // kids about, friends and rivals, a place that looks lived in, the memorial (kin.ts)
    t += m.n;
    why.push(`${m.n > 0 ? '+' : ''}${m.n} ${m.why[0]}`);
  }
  return { target: Math.max(0, Math.min(100, t)), why };
}

/** Everyone takes the same blow (a death, someone turning) or the same lift (a new face). */
export function moraleAll(s: GameState, delta: number): void {
  for (const v of s.survivors) v.morale = Math.max(0, Math.min(100, v.morale + delta));
}

/** Every hour of game time at the base. */
export function wellbeingTick(s: GameState, dt: number, log: Log, remove: (v: Survivor) => void): void {
  // The Clinic: bites first, then the worst wound
  for (const b of s.buildings) {
    if (!b.built || !BUILDINGS[b.type].heals || !b.workers.length) continue;
    const d = BUILDINGS[b.type];
    const meds = s.city.pharmacy?.claimed || s.city['sleep-clinic']?.claimed ? 2 : 1; // a claimed Pharmacy keeps it stocked
    const power = meds * b.workers.reduce((n, id) => {
      const w = s.survivors.find((x) => x.id === id);
      return n + (w ? 1 + (d.skill === w.skill ? 0.5 : 0) : 0);
    }, 0);
    const here = s.survivors.filter((v) => !v.away && !b.workers.includes(v.id));
    const bitten = here.filter((v) => v.infected > 0).sort((a, c) => a.infected - c.infected)[0];
    if (bitten) {
      bitten.cure += power * dt;
      if (bitten.cure >= W.CURE_HOURS) {
        bitten.infected = 0;
        bitten.cure = 0;
        log(`✚ The Clinic cleaned ${bitten.name}'s bite. They'll live.`);
      }
      continue;
    }
    const hurt = here.filter((v) => v.injury > 0).sort((a, c) => c.injury - a.injury)[0];
    if (hurt) hurt.injury = Math.max(0, hurt.injury - W.CLINIC_HEAL * power * lean(s).heal * dt);
  }

  for (const v of [...s.survivors]) {
    // Rest heals slowly, but not on the road
    if (!v.away && v.injury > 0) v.injury = Math.max(0, v.injury - W.REST_HEAL * lean(s).heal * dt);

    // A bite runs its course
    if (v.infected > 0) {
      const before = v.infected;
      v.infected -= dt;
      if (before > W.WARN_AT && v.infected <= W.WARN_AT) {
        log(`🦠 ${v.name}'s bite is getting worse: ${W.WARN_AT} hours left. ${s.buildings.some((b) => b.built && b.type === 'clinic') ? 'Staff the Clinic.' : 'Only a Clinic can save them.'}`);
      }
      if (v.infected <= 0) {
        turn(s, v, log, remove);
        continue;
      }
    }

    // Morale drifts toward how life is going
    const { target } = moraleTarget(s, v);
    v.morale += (target - v.morale) * Math.min(1, W.MORALE_DRIFT * dt);
    if (v.morale < W.BREAKING && !v.away) {
      if (v.lowHours === 0) log(`😟 ${v.name} is close to breaking. Feed them, heal them, give them a reason to stay.`);
      v.lowHours += dt;
      if (v.lowHours >= W.LEAVE_HOURS) {
        remove(v);
        // Some take something with them: a traitor out there now (bounties.ts, step 21e)
        const took = Math.random() < 0.35 ? Math.min(15, Math.floor(s.res.food * 0.1)) : 0;
        if (took >= 3) {
          s.res.food -= took;
          (s.traitors ??= []).push({ name: v.name, what: `took ${took} food and ran`, day: Math.floor(s.time / 24) + 1, v });
          log(`${v.name} couldn't take it any more and walked out in the night, with ${took} of your food.`);
        } else log(`${v.name} couldn't take it any more and walked out in the night.`);
      }
    } else v.lowHours = 0;
  }
}

/** A bite has run its course. */
function turn(s: GameState, v: Survivor, log: Log, remove: (v: Survivor) => void): void {
  remove(v);
  bury(s, v.name, v.away ? 'was bitten, and turned on the road' : 'was bitten, and turned');
  moraleAll(s, W.TURNED);
  if (v.away) {
    log(`🦠 ${v.name} turned on the road. The others had to put them down.`);
    return;
  }
  const near = s.survivors.filter((o) => !o.away);
  const unlucky = near[Math.floor(Math.random() * near.length)];
  if (unlucky) unlucky.injury += 3;
  log(`🦠 ${v.name} turned.${unlucky ? ` ${unlucky.name} was hurt stopping them.` : ''} Everyone is shaken.`);
}

/** The hard choice for someone bitten with no cure in sight: send them off while they're still themselves. */
export function letGo(s: GameState, v: Survivor, log: Log, remove: (v: Survivor) => void): void {
  remove(v);
  moraleAll(s, -5);
  log(`${v.name} said their goodbyes and walked out alone, before the bite could take them.`);
}
