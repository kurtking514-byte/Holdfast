// What makes each survivor their own person beyond their looks: one trait each, and
// experience that turns a rookie into a veteran. Everything a trait or rank changes is here,
// so the base and the fights ask this file instead of checking traits themselves.

import type { SkillId } from './data';
import type { Look } from './people';
import { GEAR, wornDefs } from './gear';

export type TraitId =
  | 'tough' | 'quick' | 'quiet' | 'brave' | 'nightowl' | 'hardworker' | 'lucky' | 'leader'
  | 'clumsy' | 'glutton';

export interface TraitDef {
  name: string;
  icon: string;
  desc: string;
  flaw?: boolean;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  tough: { name: 'Tough', icon: '🪨', desc: '+3 health in fights.' },
  quick: { name: 'Quick', icon: '👟', desc: 'Moves 15% faster.' },
  quiet: { name: 'Quiet', icon: '🤫', desc: 'Makes half the noise in melee. Good for sneaking.' },
  brave: { name: 'Brave', icon: '🦁', desc: 'Hits 25% harder up close, and never panics.' },
  leader: { name: 'Natural leader', icon: '📣', desc: 'Everyone else at the base is happier. Squad mates panic half as often.' },
  nightowl: { name: 'Night owl', icon: '🦉', desc: 'Works 30% faster at night, and carries a brighter light in night fights.' },
  hardworker: { name: 'Hard worker', icon: '💪', desc: '+20% at any job, building included.' },
  lucky: { name: 'Lucky', icon: '🍀', desc: 'Finds about a third more in crates and shelves.' },
  clumsy: { name: 'Clumsy', icon: '🫨', desc: 'Makes 50% more noise in melee, and searches slowly.', flaw: true },
  glutton: { name: 'Big eater', icon: '🍖', desc: 'Eats 50% more food.', flaw: true },
};

const GOOD = (Object.keys(TRAITS) as TraitId[]).filter((t) => !TRAITS[t].flaw);
const FLAWS = (Object.keys(TRAITS) as TraitId[]).filter((t) => TRAITS[t].flaw);

/** One trait for a new survivor. About one in four has a flaw instead of a strength. */
export function randomTrait(rnd: () => number = Math.random): TraitId {
  const list = rnd() < 0.25 ? FLAWS : GOOD;
  return list[Math.floor(rnd() * list.length)];
}

// ---------- Experience ----------

export type Rank = 0 | 1 | 2;
export const RANKS = [
  { name: 'Rookie', icon: '', at: 0 },
  { name: 'Seasoned', icon: '◆', at: 15 },
  { name: 'Veteran', icon: '★', at: 45 },
];

export function rankOf(xp: number): Rank {
  return xp >= RANKS[2].at ? 2 : xp >= RANKS[1].at ? 1 : 0;
}

/** How fast experience comes. A matched job earns about 2.4 a day; a fight about 5 to 10. */
export const XP = {
  JOB_MATCHED: 0.1, // per hour working at a job that suits their skill
  JOB_OTHER: 0.04, // per hour at any other job, building included
  TRAIN: 0.3, // per hour at the Training Hall
  KILL: 1,
  FIGHT: 3, // for coming home from a fight
};

/** Work speed from rank: rookies 1, seasoned 1.1, veterans 1.25. */
export const rankWork = (r: Rank) => [1, 1.1, 1.25][r];

// ---------- What each one changes ----------

export interface WorkerLike { skill: SkillId; trait: TraitId; xp: number }

/** Everything that scales how fast someone works at the base, besides their skill. */
export function workMult(v: WorkerLike, night: boolean): number {
  let m = rankWork(rankOf(v.xp));
  if (v.trait === 'hardworker') m *= 1.2;
  if (v.trait === 'nightowl' && night) m *= 1.3;
  return m;
}

export const eatMult = (v: { trait: TraitId }) => (v.trait === 'glutton' ? 1.5 : 1);

/** In a fight: skill, trait, rank and gear all together. */
export function fightStats(skill: SkillId, trait: TraitId, xp: number, look?: Look) {
  const rank = rankOf(xp);
  const worn = look ? wornDefs(look) : [];
  const clothes = worn.filter((g) => g.slot !== 'melee' && g.slot !== 'gun');
  const melee = look ? GEAR[look.weapon] : GEAR.pipe;
  const gun = GEAR[look?.gun ?? 'pistol'];
  const prod = (list: typeof worn, k: 'speed' | 'noise' | 'search' | 'loot' | 'infect' | 'heal' | 'gas') => list.reduce((n, g) => n * (g[k] ?? 1), 1);
  const sum = (k: 'hp' | 'armour' | 'bulletArmour') => worn.reduce((n, g) => n + (g[k] ?? 0), 0);
  return {
    maxHp: 10 + (trait === 'tough' ? 3 : 0) + rank + sum('hp'),
    speed: (trait === 'quick' ? 1.15 : 1) * (skill === 'scout' ? 1.15 : 1) * prod(worn, 'speed'),
    meleeNoise: (trait === 'quiet' ? 0.5 : trait === 'clumsy' ? 1.5 : 1) * (skill === 'scout' ? 0.75 : 1) * (melee.noise ?? 1) * prod(clothes, 'noise'),
    meleeDmg: (melee.dmg ?? 3) * (trait === 'brave' ? 1.25 : 1),
    meleeCd: melee.cd ?? 1,
    shotDmg: gun.dmg ?? 6,
    shotCd: gun.cd ?? 1,
    shotNoise: gun.noise ?? 1,
    aim: (skill === 'shooter' ? 0.1 : 0) + 0.04 * rank + (gun.hit ?? 0), // added to the chance to hit
    range: (skill === 'shooter' ? 1.5 : 0) + (gun.range ?? 0), // extra tiles of shooting range
    armour: sum('armour'),
    bulletArmour: sum('bulletArmour'),
    infect: prod(worn, 'infect'),
    searchTime: (trait === 'clumsy' ? 1.4 : 1) * prod(worn, 'search'),
    loot: (trait === 'lucky' ? 1.35 : 1) * prod(worn, 'loot'),
    light: trait === 'nightowl' ? 1.35 : 1,
    heals: skill === 'medic',
    healRate: prod(worn, 'heal'),
    gas: prod(worn, 'gas'),
  };
}
export type FightStats = ReturnType<typeof fightStats>;
