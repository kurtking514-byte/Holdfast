// People and life at the base (step 25): kids and elders, friends and rivals, people asking to go
// and look for their own, the fallen remembered (a memorial, notes they left, and the ones who
// turned out there met again), a cat and a dog, upkeep (rats, wear, storms), decorations, and
// fire signals from the Watchtower.

import { BUILDINGS, MAP_SIZE, type SkillId } from './data';
import { type Building, type GameState, type Survivor, NAMES, makeSurvivor, quartersOf } from './state';
import { FACTIONS, FACTION_IDS, OUTFIT, type FactionId, moodChange, moodOf } from './factions';
import { type Look, factionLook } from './people';
import { cityZone, the, zonesFor } from './city';
import { travelHours } from './river';
import { bury, gateTile } from './history';
import { homecoming } from './life';
import { isLeader } from './group';
import { wornDefs } from './gear';
import type { AttackReport } from './siege';
import type { ZoneState } from './zone';

type Log = (msg: string) => void;

export const KIN = {
  KID_WORK: 0.5, // a kid at a job: fetching, carrying, weeding
  ELDER_WORK: 0.8, // an elder: slower, but they know how
  TEACH: 1.5, // everyone working beside an elder learns this much faster
  TEACH_TRAIN: 2, // and at the Training Hall, twice as fast
  KID_CHEER: 3, // morale for everyone, for each kid at home...
  KID_CHEER_MAX: 8,
  KID_GRIEF: -10, // ...and what losing one does to everyone, on top of the usual
  FAMILY: 0.15, // the chance a newcomer brings a kid or an elder with them
  GROW_AGE: 15, // a kid is old enough to fight
  YEAR_DAYS: 60,

  FRIEND_AT: 40, // how close two people have to get to be friends (and how far apart for rivals)
  WORK_TOGETHER: 8, // closer each day, working the same job
  FRICTION: 12, // further apart, on a bad day
  FRIEND_WORK: 0.1, // a job goes this much faster for each pair of friends at it
  RIVAL_WORK: 0.15, // and this much slower for each pair of rivals
  FRIEND_MOOD: 4,
  RIVAL_MOOD: -6,
  FRIEND_GRIEF: -20,

  ASK_FROM: 5, // the first day someone may ask to go and look for their own
  ASK_CHANCE: 0.12, // a day
  ASK_GAP: 6, // days between asks
  SEARCH_HOURS: 5, // looking round once they get there
  SLIP_OUT: 0.3, // told no: the chance they go anyway, at night

  CAT_FROM: 3,
  DOG_FROM: 6,
  DOG_CHANCE: 0.05,
  DOG_FOOD: 1, // a day

  RATS_FROM: 40, // rats only get at a store this big
  RATS: 0.02, // the share they get each day
  CELLAR_KEEPS: 80, // more food that keeps in a root cellar
  WEAR: 0.03, // the chance a day a building wears (a leak, a rotten beam)
  STORM_FENCE: 0.5, // a storm: the chance it knocks a stretch of fence down

  SIGNAL_WOOD: 10,
  HELP_FROM: 12, // hours until a faction that saw the fire comes...
  HELP_HOURS: 48, // ...and how long they stay ready for a night attack
  HELP_GAP: 5, // days before you can call again
  NORTH_NIGHTS: 3, // fires to the north on this many nights before anyone answers

  RISE: 0.6, // someone who died out there, not buried: the chance they get up again
};

export interface Bond { a: number; b: number; an: string; bn: string; n: number; kin?: string } // n: -100 (rivals) to 100 (friends); kin: how b is related to a
export interface Letter { name: string; day: number; text: string }
export interface Risen { name: string; look: Look; skill: SkillId; zone: string; day: number }
export type Ask = { kind: 'seek'; id: number; rel: string; kinName: string; zone: string } | { kind: 'dog' };
export interface Seek { ids: number[]; zone: string; hours: number; rel: string; kinName: string; who: number; slipped?: boolean }

export interface KinState {
  bonds: Bond[];
  ask?: Ask | null;
  seek?: Seek | null;
  lastAsk?: number; // the day of the last ask
  asked?: number[]; // people who have asked already
  cat?: string; // its name, once it has moved in
  dog?: string;
  letters?: Letter[];
  risen?: Risen[];
  help?: { f: FactionId; from: number; until: number; n: number; came?: boolean; sent?: number } | null;
  helpDay?: number;
  north?: number[]; // the days a fire was lit for North Light
  northSeen?: boolean; // and they answered
  ratsDay?: number;
}

export const kin = (s: GameState): KinState => (s.kin ??= { bonds: [] });
const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const built = (s: GameState, t: Building['type']) => s.buildings.some((b) => b.built && b.type === t);
const home = (s: GameState) => s.survivors.filter((v) => !v.away && !v.lent && !v.hired);

// ---------- Kids and elders ----------

/** Kids and elders can't fight: they stay off squads, trips and the fence. */
export const canFight = (v: Survivor) => !v.age;
export const ageWork = (v: Survivor) => (v.age === 'kid' ? KIN.KID_WORK : v.age === 'elder' ? KIN.ELDER_WORK : 1);
export const ageText = (v: Survivor) =>
  v.age === 'kid' ? `${v.years ?? 10} years old` : v.age === 'elder' ? 'getting on' : '';

/** Working beside an elder, people pick things up faster. */
export function teachMult(s: GameState, b: Building, v: Survivor): number {
  if (v.age) return 1;
  const elder = b.workers.some((id) => id !== v.id && s.survivors.find((x) => x.id === id)?.age === 'elder');
  return elder ? (BUILDINGS[b.type].trains ? KIN.TEACH_TRAIN : KIN.TEACH) : 1;
}

const KID_NAMES = ['Mia', 'Theo', 'Lily', 'Finn', 'Ruby', 'Sam', 'Nell', 'Owen', 'Ada', 'Jory', 'Bo', 'Etta'];
const ELDER_NAMES = ['Agnes', 'Walt', 'Edith', 'Harold', 'Mae', 'Bernard', 'Ida', 'Clem', 'Opal', 'Ruth', 'Amos', 'Vera'];

function freeName(s: GameState, list: string[]): string | null {
  const used = new Set([...s.survivors.map((v) => v.name), ...(s.graves ?? []).map((g) => g.name)]);
  const free = list.filter((n) => !used.has(n));
  return free.length ? pick(free) : null;
}

/** Someone new who can't fight: a kid or an elder. */
export function makeKin(s: GameState, age: 'kid' | 'elder', name?: string): Survivor {
  const v = makeSurvivor(s);
  v.age = age;
  v.name = name ?? freeName(s, age === 'kid' ? KID_NAMES : ELDER_NAMES) ?? v.name;
  if (age === 'kid') {
    v.years = 6 + Math.floor(Math.random() * 8);
    v.grow = dayOf(s) + (KIN.GROW_AGE - v.years) * KIN.YEAR_DAYS;
    v.look.build = 0;
  } else {
    v.look.hairColor = 5; // grey
    if (Math.random() < 0.4) v.look.hair = 4; // bald
  }
  v.look.gun = undefined;
  v.look.head = v.look.body = v.look.back = null;
  return v;
}

const KID_REL = ['daughter', 'son', 'niece', 'nephew', 'little sister', 'little brother', 'grandson', 'granddaughter'];
const ELDER_REL = ['mother', 'father', 'grandmother', 'grandfather', 'old neighbour', 'aunt', 'uncle'];

/** A newcomer who heard the radio: now and then they didn't come alone. */
export function family(s: GameState, v: Survivor, log: Log): void {
  if (v.age || Math.random() >= KIN.FAMILY) return;
  const isKid = Math.random() < 0.6;
  const k = makeKin(s, isKid ? 'kid' : 'elder');
  const rel = pick(isKid ? KID_REL : ELDER_REL);
  s.survivors.push(k);
  bondKin(s, v, k, rel);
  log(`👪 ${v.name} didn't come alone: ${k.name}, their ${rel}, ${isKid ? `${k.years} years old` : 'too old to fight'}, came too. ${isKid ? 'Kids lift everyone. Keep them safe.' : 'Elders teach anyone working beside them.'}`);
}

/** Kids grow up: old enough to fight. */
function growUp(s: GameState, log: Log): void {
  for (const v of s.survivors) {
    if (v.age !== 'kid' || !v.grow || dayOf(s) < v.grow) continue;
    v.age = undefined;
    v.grow = undefined;
    v.years = undefined;
    log(`🧒 ${v.name} is ${KIN.GROW_AGE} now. Old enough to stand at the fence, and to go out with a squad.`);
  }
}

/** Morale from the people round you: kids at home, friends, rivals. */
export function kinMood(s: GameState, v: Survivor): { n: number; why: string[] }[] {
  const out: { n: number; why: string[] }[] = [];
  const kids = home(s).filter((o) => o !== v && o.age === 'kid').length;
  if (kids) out.push({ n: Math.min(KIN.KID_CHEER_MAX, kids * KIN.KID_CHEER), why: [`the kid${kids > 1 ? 's' : ''} running about`] });
  if (v.away) return out;
  const here = new Set(home(s).map((o) => o.id));
  let friend: string | null = null;
  const rivals: string[] = [];
  for (const b of kin(s).bonds) {
    const other = b.a === v.id ? b.bn : b.b === v.id ? b.an : null;
    const id = b.a === v.id ? b.b : b.a;
    if (!other || !here.has(id)) continue;
    if (b.kin || b.n >= KIN.FRIEND_AT) friend ??= other;
    else if (b.n <= -KIN.FRIEND_AT) rivals.push(other);
  }
  if (friend) out.push({ n: KIN.FRIEND_MOOD, why: [`${friend} is here`] });
  if (rivals.length) out.push({ n: Math.max(-12, rivals.length * KIN.RIVAL_MOOD), why: [`can't stand ${rivals.join(' or ')}`] });
  const deco = decorMood(s);
  if (deco) out.push({ n: deco, why: ['a place that looks lived in'] });
  if ((s.graves?.length ?? 0) && built(s, 'memorial')) out.push({ n: 3, why: ['the names on the memorial'] });
  return out;
}

// ---------- Friends and rivals ----------

const bondOf = (s: GameState, a: number, b: number) => kin(s).bonds.find((o) => (o.a === a && o.b === b) || (o.a === b && o.b === a));

function bondKin(s: GameState, a: Survivor, b: Survivor, rel: string): void {
  kin(s).bonds.push({ a: a.id, b: b.id, an: a.name, bn: b.name, n: 80, kin: rel });
}

export const friends = (b: Bond) => !!b.kin || b.n >= KIN.FRIEND_AT;
export const rivals = (b: Bond) => !b.kin && b.n <= -KIN.FRIEND_AT;

/** Two people came to blows: rivals now, even if they were friends. */
export function fellOut(s: GameState, a: Survivor, b: Survivor): void {
  const bd = bondOf(s, a.id, b.id);
  if (bd?.kin) return;
  if (bd) bd.n = Math.min(bd.n - 50, -50);
  else kin(s).bonds.push({ a: a.id, b: b.id, an: a.name, bn: b.name, n: -50 });
}

/** Each day: people who work side by side get closer, or get on each other's nerves. */
function bondsDay(s: GameState, log: Log): void {
  const k = kin(s);
  for (const b of s.buildings) {
    if (!b.built) continue;
    const ws = b.workers.map((id) => s.survivors.find((v) => v.id === id)).filter((v): v is Survivor => !!v && !v.away && !v.hired && !v.lent);
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
      const [x, y] = [ws[i], ws[j]];
      let bd = bondOf(s, x.id, y.id);
      if (bd?.kin) continue;
      const before = bd?.n ?? 0;
      // A bad day: someone with a flaw, someone miserable, someone hungry
      const rough = (x.morale < 35 || y.morale < 35 || s.hungerHours > 12 || [x, y].some((v) => v.trait === 'clumsy' || v.trait === 'glutton')) && Math.random() < 0.4;
      const delta = rough ? -KIN.FRICTION : KIN.WORK_TOGETHER * (x.trait === 'leader' || y.trait === 'leader' ? 1.5 : 1);
      if (!bd) k.bonds.push((bd = { a: x.id, b: y.id, an: x.name, bn: y.name, n: 0 }));
      bd.n = Math.max(-100, Math.min(100, bd.n + delta));
      const where = BUILDINGS[b.type].name;
      if (before < KIN.FRIEND_AT && bd.n >= KIN.FRIEND_AT) log(`🤝 ${x.name} and ${y.name} have become friends, working side by side at the ${where}.`);
      if (before > -KIN.FRIEND_AT && bd.n <= -KIN.FRIEND_AT) log(`😠 ${x.name} and ${y.name} can't stand each other any more. Working together at the ${where} is slower for it. Give one of them another job.`);
    }
  }
  // Nobody working together: it fades a little either way
  k.bonds = k.bonds.filter((bd) => bd.kin || Math.abs(bd.n) >= 4 || Math.random() < 0.5);
}

/** A job goes faster with friends at it, slower with rivals. */
export function bondMult(s: GameState, b: Building): number {
  if (b.workers.length < 2 || !s.kin?.bonds.length) return 1;
  let f = 0;
  let r = 0;
  for (let i = 0; i < b.workers.length; i++) for (let j = i + 1; j < b.workers.length; j++) {
    const bd = bondOf(s, b.workers[i], b.workers[j]);
    if (!bd) continue;
    if (friends(bd)) f++;
    else if (rivals(bd)) r++;
  }
  return 1 + Math.min(0.2, f * KIN.FRIEND_WORK) - Math.min(0.3, r * KIN.RIVAL_WORK);
}

/** Someone left with no-one: a friend or kin gone. Grief for the one left behind. */
const kidsSeen = new Map<number, string>(); // kids at the base last time we looked (not saved: only for noticing a loss)
function lostTies(s: GameState, log: Log): void {
  const k = kin(s);
  const ids = new Set(s.survivors.map((v) => v.id));
  const died = (name: string) => (s.graves ?? []).some((g) => g.name === name && s.time - (g.at ?? 0) < 48);
  for (const bd of [...k.bonds]) {
    const aGone = !ids.has(bd.a);
    const bGone = !ids.has(bd.b);
    if (!aGone && !bGone) continue;
    k.bonds = k.bonds.filter((o) => o !== bd);
    if ((aGone && bGone) || !friends(bd)) continue;
    const left = s.survivors.find((v) => v.id === (aGone ? bd.b : bd.a))!;
    const gone = aGone ? bd.an : bd.bn;
    const rel = bd.kin ? (aGone ? 'kin' : bd.kin) : null;
    if (died(gone)) {
      left.morale = Math.max(0, left.morale + KIN.FRIEND_GRIEF);
      log(`🕯 ${left.name} has lost ${rel && rel !== 'kin' ? `their ${rel}` : rel ? 'their family' : 'a friend'}: ${gone}. They'll take it hard.`);
    } else left.morale = Math.max(0, left.morale - 8);
  }
  for (const [id, name] of kidsSeen) {
    if (ids.has(id)) continue;
    kidsSeen.delete(id);
    if (!died(name)) continue;
    for (const v of s.survivors) v.morale = Math.max(0, v.morale + KIN.KID_GRIEF);
    log(`🕯 ${name} was only a kid. Nobody at the base talks much today.`);
  }
  for (const v of s.survivors) if (v.age === 'kid') kidsSeen.set(v.id, v.name);
}

// ---------- Asking to go and look for their own ----------

const REL = ['sister', 'brother', 'mother', 'father', 'son', 'daughter', 'wife', 'husband', 'best friend', 'cousin'];
const PLACE_WHY = [
  'last heard from at', 'was meant to meet me at', 'worked at', 'said they\'d hole up at', 'had a key to',
];

function askDay(s: GameState): void {
  const k = kin(s);
  const day = dayOf(s);
  if (k.ask || k.seek || day < KIN.ASK_FROM || day - (k.lastAsk ?? 0) < KIN.ASK_GAP || s.quiet || Math.random() >= KIN.ASK_CHANCE) return;
  const who = home(s).filter((v) => canFight(v) && !(k.asked ?? []).includes(v.id) && !v.spy && v.infected <= 0 && v.injury < 3);
  if (!who.length) return;
  const v = pick(who);
  // A place on the map no faction lives in, not too far
  const places = zonesFor(s.site).filter((z) => z.kind !== 'home' && z.kind !== 'corner' && !s.city[z.id]?.claimed && travelHours(s, z) <= 10);
  if (!places.length) return;
  const z = pick(places);
  const kinName = freeName(s, NAMES) ?? pick(NAMES);
  k.ask = { kind: 'seek', id: v.id, rel: pick(REL), kinName, zone: z.id };
  k.lastAsk = day;
  (k.asked ??= []).push(v.id);
}

export function askTitle(s: GameState): string {
  const a = s.kin?.ask;
  if (!a) return '';
  return a.kind === 'dog' ? '🐕 A dog at the gate' : `🙏 ${s.survivors.find((v) => v.id === a.id)?.name ?? 'Someone'} asks a favour`;
}

export function askText(s: GameState): string {
  const a = s.kin?.ask;
  if (!a) return '';
  if (a.kind === 'dog') return 'A dog is sitting outside the gate: ribs showing, a frayed collar with no tag. It doesn\'t bark. It watches the road behind it, and whines now and then. A dog hears and smells things long before people do.';
  const v = s.survivors.find((o) => o.id === a.id);
  const z = cityZone(a.zone);
  if (!v || !z) return '';
  const h = travelHours(s, z);
  const how = pick(['twisting a cap in their hands', 'not quite meeting your eye', 'holding a photo gone soft from folding', 'late, after the fire has burned down']);
  return `${v.name} comes to you, ${how}. "My ${a.rel}, ${a.kinName}. They ${pick(PLACE_WHY)} ${the(z.name)}. I keep thinking they might still be there. Let me go and look." <small class="hint">About ${h} hour${h > 1 ? 's' : ''} each way and a few hours looking. ${z.danger >= 3 ? 'A dangerous place.' : z.danger === 2 ? 'Not a safe place.' : 'Quieter than most.'} ${s.city[z.id]?.scouted ? `${s.city[z.id].undead} Hollows there when last seen.` : 'Nobody knows what\'s there now.'}</small>`;
}

/** Who'd go with them: a friend first, anyone free who can fight. */
function companion(s: GameState, v: Survivor): Survivor | null {
  const free = home(s).filter((o) => o !== v && canFight(o) && !isLeader(s, o));
  const friend = free.find((o) => { const b = bondOf(s, v.id, o.id); return b && friends(b); });
  return friend ?? free.find((o) => o.job === null) ?? null;
}

export function askChoices(s: GameState): { label: string; hint: string; ok: boolean }[] {
  const a = s.kin?.ask;
  if (!a) return [];
  if (a.kind === 'dog') return [
    { label: 'Take it in', hint: `It eats ${KIN.DOG_FOOD} food a day. It will growl at the dark when Hollows gather, and it smells crawlers before anyone sees them.`, ok: true },
    { label: 'Chase it off', hint: 'One less mouth.', ok: true },
  ];
  const v = s.survivors.find((o) => o.id === a.id);
  const c = v ? companion(s, v) : null;
  return [
    { label: 'Let them go', hint: 'Alone. They\'ll leave their job until they\'re back.', ok: !!v && !v.away },
    { label: c ? `Send ${c.name} too` : 'Send someone with them', hint: c ? `Two are safer than one, and ${c.name} leaves their job too.` : 'Nobody free who could go.', ok: !!v && !v.away && !!c },
    { label: 'Not now', hint: 'They won\'t like it. Some go anyway, in the night, alone.', ok: true },
  ];
}

function setOff(s: GameState, ids: number[], zone: string, a: Extract<Ask, { kind: 'seek' }>, slipped = false): void {
  const z = cityZone(zone);
  if (!z) return;
  for (const id of ids) {
    const v = s.survivors.find((o) => o.id === id);
    if (!v) continue;
    v.away = true;
    v.watch = false;
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== id);
    v.job = null;
  }
  kin(s).seek = { ids, zone, hours: travelHours(s, z) * 2 + KIN.SEARCH_HOURS, rel: a.rel, kinName: a.kinName, who: a.id, slipped };
}

export function answerAsk(s: GameState, i: number, log: Log): void {
  const k = kin(s);
  const a = k.ask;
  if (!a) return;
  k.ask = null;
  if (a.kind === 'dog') {
    if (i === 0) {
      k.dog = pick(['Biscuit', 'Rook', 'Patch', 'Duke', 'Ash', 'Bones', 'Mabel', 'Scout', 'Moss']);
      log(`🐕 The dog came in, wary, and ate like it hadn't in a week. Somebody called it ${k.dog}, and it stuck.`);
    } else log('🐕 Someone threw a stone. The dog limped off up the road, and looked back once.');
    return;
  }
  const v = s.survivors.find((o) => o.id === a.id);
  const z = cityZone(a.zone);
  if (!v || !z) return;
  if (i === 0) {
    setOff(s, [v.id], a.zone, a);
    log(`🔦 ${v.name} heads out for ${the(z.name)} to look for their ${a.rel}.`);
  } else if (i === 1) {
    const c = companion(s, v);
    setOff(s, c ? [v.id, c.id] : [v.id], a.zone, a);
    log(`🔦 ${v.name}${c ? ` and ${c.name}` : ''} head out for ${the(z.name)} to look for ${v.name}'s ${a.rel}.`);
  } else {
    v.morale = Math.max(0, v.morale - 15);
    if (Math.random() < KIN.SLIP_OUT) {
      setOff(s, [v.id], a.zone, a, true);
      log(`🔦 ${v.name} slipped out in the night, alone, to look for their ${a.rel} at ${the(z.name)}.`);
    } else log(`${v.name} nods and says nothing. They don't sit at the fire tonight.`);
  }
}

/** Every hour: the ones out looking for their own come home, with or without them. */
function seekTick(s: GameState, dt: number, log: Log): void {
  const k = kin(s);
  const sk = k.seek;
  if (!sk) return;
  sk.hours -= dt;
  if (sk.hours > 0) return;
  k.seek = null;
  const z = cityZone(sk.zone);
  const people = s.survivors.filter((v) => sk.ids.includes(v.id));
  const v = people.find((o) => o.id === sk.who) ?? people[0];
  if (!v || !z) return;
  const where = the(z.name);
  const r = s.city[sk.zone];
  const two = people.length > 1;
  // How dangerous it was: the place, the Hollows in it, someone holding it, going at night alone
  const holder = r?.holder as FactionId | undefined;
  const hostile = holder && moodOf(s.factions[holder].score) === 'Hostile';
  let risk = 0.04 * z.danger + Math.min(0.15, (r?.undead ?? 5) * 0.005) + (hostile ? 0.1 : 0) + (sk.slipped ? 0.08 : 0);
  if (two) risk *= 0.5;
  for (const p of people) p.away = false;
  homecoming(s, people.map((p) => p.id));
  if (Math.random() < risk) {
    if (two) {
      const hurt = pick(people);
      hurt.injury += 4;
      log(`🔦 ${people.map((p) => p.name).join(' and ')} ran into Hollows at ${where} and had to run for it. ${hurt.name} is hurt. No sign of ${sk.kinName}.`);
      return;
    }
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
    s.survivors = s.survivors.filter((o) => o !== v);
    bury(s, v.name, `went to look for their ${sk.rel} at ${where}, and never came back`);
    rise(s, v, sk.zone);
    log(`💀 ${v.name} never came back from ${where}. Someone found their torch on the road, still on.`);
    return;
  }
  const roll = Math.random();
  const alive = z.danger >= 3 ? 0.25 : 0.35;
  if (roll < alive) {
    const rel = sk.rel;
    const age = /son|daughter/.test(rel) && Math.random() < 0.6 ? 'kid' : /mother|father/.test(rel) && Math.random() < 0.5 ? 'elder' : null;
    const found = age ? makeKin(s, age, sk.kinName) : makeSurvivor(s);
    if (!age) found.name = sk.kinName;
    found.morale = 45;
    s.survivors.push(found);
    bondKin(s, v, found, rel);
    v.morale = Math.min(100, v.morale + 25);
    for (const o of s.survivors) if (o !== v && o !== found) o.morale = Math.min(100, o.morale + 3);
    homecoming(s, [...people.map((p) => p.id), found.id]);
    log(`🫂 ${v.name} found their ${rel}! ${sk.kinName} was holed up at ${where}, half starved. ${age === 'kid' ? `${found.years} years old.` : age === 'elder' ? 'Too old to fight, but alive.' : `A ${found.skill}.`} The whole base turns out at the gate.`);
  } else if (roll < alive + 0.3) {
    v.morale = Math.max(20, v.morale - 10);
    const note = pick([
      `"Gone to the river. If you find this, I waited three days. I love you. Don't come after me." In ${sk.kinName}'s hand.`,
      `${sk.kinName}'s coat, folded on a cot, a name tag sewn in the collar. The cot was cold. The window was broken from the inside.`,
      `A list scratched on a wall at ${where}: names, and lines through most of them. ${sk.kinName}'s is the last one crossed out.`,
      `${sk.kinName} was there. Among the Hollows in the back room, still in the jacket ${v.name} remembered. ${v.name} did what had to be done.`,
    ]);
    letter(s, sk.kinName, note);
    log(`🕯 ${v.name} came back from ${where} without their ${sk.rel}, but they know now. What they found is in the Journal.`);
  } else if (roll < alive + 0.4) {
    v.injury += 3;
    log(`🔦 ${v.name} fell through a rotten floor at ${where}. They limped home hurt, with no sign of ${sk.kinName}.`);
  } else {
    v.morale = Math.max(0, v.morale - 5);
    k.asked = (k.asked ?? []).filter((id) => id !== v.id); // they may ask again, another day
    log(`🔦 ${people.map((p) => p.name).join(' and ')} ${two ? 'are' : 'is'} back from ${where}. No sign of ${sk.kinName}. ${v.name} says they'll try again some day.`);
  }
}

export function seekLine(s: GameState): string {
  const sk = s.kin?.seek;
  const z = sk && cityZone(sk.zone);
  if (!sk || !z) return '';
  const v = s.survivors.find((o) => o.id === sk.who);
  return `🔦 ${v?.name ?? 'Someone'} looking for their ${sk.rel} at ${the(z.name)}: back in ${Math.max(1, Math.ceil(sk.hours))}h`;
}

// ---------- The fallen ----------

/** A note someone left, or something found of them: kept in the Journal. */
export function letter(s: GameState, name: string, text: string): void {
  const k = kin(s);
  k.letters = [...(k.letters ?? []), { name, day: dayOf(s), text }].slice(-30);
}

const LAST_WORDS = [
  (n: string, f: string | null) => `Folded in ${n}'s boot: "If you're reading this, give my knife to ${f ?? 'whoever needs it'}. And don't leave me out there."`,
  (n: string) => `Scratched inside the lid of ${n}'s tin: a tally of days, and under it, "Still here."`,
  (n: string, f: string | null) => `A note under ${n}'s pillow: "${f ? `${f}, ` : ''}you were right about the fence. Fix the north side. Look after each other."`,
  (n: string) => `In ${n}'s coat pocket, a photo of a house with a red door, and on the back: "Going home when this is over."`,
  (n: string) => `${n}'s notebook, mostly sums of food and water. The last page: "Can't sleep. Nobody can. Whatever happens, it wasn't anyone's fault."`,
  (n: string, f: string | null) => `A letter ${n} never sent, to someone outside the city. It ends: "I've found people. ${f ? `${f} makes me laugh. ` : ''}It's almost all right here."`,
  (n: string) => `On a scrap of cardboard by ${n}'s bed: a recipe for bread, written out carefully, "for when we have flour again."`,
  (n: string) => `${n} had carved their initials into the doorframe, and the date they arrived. Somebody adds the date they died.`,
];

/** Someone died: sometimes they left something behind. Called from history.ts's bury(). */
export function lastWords(s: GameState, name: string): void {
  if (Math.random() >= 0.35) return;
  const bd = s.kin?.bonds.find((b) => (b.an === name || b.bn === name) && friends(b));
  const f = bd ? (bd.an === name ? bd.bn : bd.an) : null;
  letter(s, name, pick(LAST_WORDS)(name, f));
}

/** Someone died out there and nobody could bury them: they may get up again. */
export function rise(s: GameState, v: { name: string; look: Look; skill: SkillId }, zone: string): void {
  if (Math.random() >= KIN.RISE) return;
  const k = kin(s);
  k.risen = [...(k.risen ?? []), { name: v.name, look: { ...v.look }, skill: v.skill, zone, day: dayOf(s) }].slice(-12);
}

const met = new WeakMap<ZoneState, string[]>();

/** A fight is starting: one of yours who turned out there may be among the Hollows, still in their gear. */
export function risenFight(s: GameState, z: ZoneState, zone: string | null, log: Log): void {
  const k = s.kin;
  if (!k?.risen?.length) return;
  // In the zone where they fell; at the base, sometimes one has drifted home
  const r = zone ? k.risen.find((o) => o.zone === zone) : Math.random() < 0.35 ? pick(k.risen) : undefined;
  if (!r) return;
  const zb = z.zombies.find((o) => !o.known && (o.kind === 'shambler' || o.kind === 'runner'));
  if (!zb) return;
  zb.known = { name: r.name, look: r.look, skill: r.skill };
  met.set(z, [...(met.get(z) ?? []), r.name]);
  const worn = wornDefs(r.look).map((g) => g.name.toLowerCase());
  log(`🕯 Among the Hollows ${zone ? 'here' : 'at the fence'}: ${r.name}. ${worn.length ? `Still in the ${worn[0]} they wore the day they fell.` : 'Still in their own clothes, what\'s left of them.'}`);
}

/** The fight is over: anyone of yours put down out there is at rest now. */
export function risenAfter(s: GameState, z: ZoneState, log: Log): void {
  const names = met.get(z);
  if (!names?.length || !s.kin) return;
  for (const name of names) {
    if (z.zombies.some((o) => o.known?.name === name)) continue;
    s.kin.risen = (s.kin.risen ?? []).filter((o) => o.name !== name);
    const g = (s.graves ?? []).find((o) => o.name === name);
    if (g) g.rest = true;
    for (const v of s.survivors) v.morale = Math.min(100, v.morale + 3);
    log(`🕯 ${name} is at rest now. Nobody says much on the way home, but it's better than knowing they were still out there.`);
  }
  met.delete(z);
}

/** The memorial and the Journal: everyone who died, and how. */
export function fallenList(s: GameState): string {
  const gs = (s.graves ?? []).slice().reverse();
  if (!gs.length) return '';
  return gs.map((g) => `<div class="note fallen"><b>🕯 ${g.name}</b> <small class="hint">day ${g.day}</small><p>${g.how ? `${g.how.charAt(0).toUpperCase()}${g.how.slice(1)}.` : 'Gone.'}${g.rest ? ' Met again out there, and put to rest.' : (s.kin?.risen ?? []).some((r) => r.name === g.name) ? ' <span class="warn">Never buried. They may still be walking.</span>' : ''}</p></div>`).join('');
}

export function lettersHtml(s: GameState): string {
  return (s.kin?.letters ?? []).slice().reverse().map((l) => `<div class="note letter"><b>✉ ${l.name}</b> <small class="hint">day ${l.day}</small><p>${l.text}</p></div>`).join('');
}

// ---------- Pets ----------

function petsDay(s: GameState, log: Log): void {
  const k = kin(s);
  const day = dayOf(s);
  if (!k.cat && day >= KIN.CAT_FROM && s.res.food >= 15 && Math.random() < 0.25) {
    k.cat = pick(['Mouse', 'Smoke', 'Tins', 'Mister', 'Kettle', 'Soot', 'Pudding']);
    log(`🐈 A stray cat has moved in, after the rats round the food store. Someone's calling it ${k.cat}. Fewer rats now.`);
  }
  if (!k.dog && !k.ask && day >= KIN.DOG_FROM && Math.random() < KIN.DOG_CHANCE) k.ask = { kind: 'dog' };
  if (k.dog) {
    if (s.res.food >= KIN.DOG_FOOD) s.res.food -= KIN.DOG_FOOD;
    else if (Math.random() < 0.5) {
      log(`🐕 ${k.dog} is gone. There was nothing to feed it, and one morning the gate was scratched and it wasn't there.`);
      k.dog = undefined;
    }
  }
  if (k.cat && s.hungerHours > 48 && Math.random() < 0.3) {
    log('🐈 The cat is gone. Nobody asks what was in the pot last night.');
    k.cat = undefined;
  }
}

/** At dusk, with Hollows gathering for tonight: the dog knows first. */
export function dogDusk(s: GameState, log: Log): void {
  const dog = s.kin?.dog;
  if (!dog || !s.attack || s.attack.warned) return;
  s.attack.warned = true;
  s.attack.dog = true;
  log(`🐕 ${dog} won't settle. It stands at the fence, hackles up, growling at the dark. Something is coming tonight. Get everyone up.`);
}

/** In a fight at the base, the dog smells crawlers before anyone sees them. */
export const dogSmells = (s: GameState) => !!s.kin?.dog;

// ---------- Upkeep ----------

/** Rats in the food: a cat, sealed crates and a cool cellar keep them down. */
export function ratsMult(s: GameState): number {
  return (s.kin?.cat ? 0.3 : 1) * (built(s, 'crates') ? 0.5 : 1) * (built(s, 'cellar') ? 0.6 : 1);
}

/** More food keeps in a cool cellar. */
export const cellarKeeps = (s: GameState) => (built(s, 'cellar') ? KIN.CELLAR_KEEPS : 0);

function upkeepDay(s: GameState, log: Log): void {
  const k = kin(s);
  const day = dayOf(s);
  // Rats
  if (s.res.food > KIN.RATS_FROM) {
    const lost = (s.res.food - KIN.RATS_FROM / 2) * KIN.RATS * (1 + Math.min(1, (s.junk?.length ?? 0) / 40)) * ratsMult(s);
    s.res.food = Math.max(0, s.res.food - lost);
    if (lost >= 3 && day - (k.ratsDay ?? -99) >= 7) {
      k.ratsDay = day;
      log(`🐀 Rats have been at the food store: about ${Math.round(lost)} food a day lost.${k.cat ? '' : ' A cat would help.'}${built(s, 'crates') ? '' : ' So would sealed crates,'}${built(s, 'cellar') ? '' : ' or a root cellar.'}`.replace(/,$/, '.'));
    }
  }
  // Wear: roofs leak, beams rot, hinges rust. Idle hands mend it, for materials.
  const storm = s.weather.kind === 'storm';
  const worn: string[] = [];
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    if (!b.built || (!d.workers && !d.beds) || (b.damage ?? 0) >= 0.3) continue;
    if (Math.random() < KIN.WEAR * (storm ? 3 : 1) * (s.weather.kind === 'snow' ? 2 : 1)) {
      b.damage = Math.min(0.9, (b.damage ?? 0) + 0.1);
      b.repair = 0;
      worn.push(b.type === 'hq' ? 'main building' : d.name);
    }
  }
  if (worn.length) log(`🔨 ${storm ? 'The storm has' : 'Wear and weather have'} got at the ${worn.slice(0, 3).join(', the ')}: ${pick(['a leak', 'a rotten beam', 'a door off its hinges', 'a sagging roof'])}. Idle hands will mend it, for a few materials.`);
  // A storm knocks a stretch of fence down
  if (storm && Math.random() < KIN.STORM_FENCE) {
    const g = gateTile(s);
    const n = 1 + (Math.random() < 0.4 ? 1 : 0);
    let down = 0;
    for (let t = 0; t < 30 && down < n; t++) {
      const k2 = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
      const side = Math.floor(Math.random() * 4);
      const [x, y] = [[k2, 0], [k2, MAP_SIZE - 1], [0, k2], [MAP_SIZE - 1, k2]][side];
      if ((x === g.x && y === g.y) || s.gaps.some((o) => o.x === x && o.y === y)) continue;
      s.gaps.push({ x, y, down: true });
      down++;
    }
    if (down) log(`🌩 The storm blew ${down === 1 ? 'a stretch' : 'two stretches'} of the fence down in the night. Idle hands will stand ${down === 1 ? 'it' : 'them'} back up, with wood.`);
  }
}

// ---------- Decorations ----------

const DECOR: Partial<Record<Building['type'], number>> = { flowers: 2, bench: 2, mural: 3 };

/** A place that looks lived in: flowers, a bench, a mural. Each kind counts once, more of one a little. */
export function decorMood(s: GameState): number {
  let n = 0;
  const seen = new Set<string>();
  for (const b of s.buildings) {
    const v = DECOR[b.type];
    if (!b.built || !v) continue;
    n += seen.has(b.type) ? 1 : v;
    seen.add(b.type);
  }
  return Math.min(8, n);
}

// ---------- Fire signals from the Watchtower ----------

/** The friendliest faction that would come if they saw a fire. */
function helper(s: GameState): FactionId | null {
  const ok = FACTION_IDS.filter((id) => {
    const f = s.factions[id];
    const m = moodOf(f.score);
    return f.met && !f.gone && f.people >= 6 && (m === 'Friendly' || m === 'Allied');
  });
  return ok.sort((a, b) => s.factions[b].score - s.factions[a].score)[0] ?? null;
}

export function signalHtml(s: GameState, b: Building): string {
  if (b.type !== 'tower' || !b.built) return '';
  const k = s.kin;
  const f = helper(s);
  const wait = (k?.helpDay ?? -99) + KIN.HELP_GAP - dayOf(s);
  const coming = k?.help && s.time < k.help.until ? k.help : null;
  const north = k?.north ?? [];
  const lit = north.includes(dayOf(s));
  const wood = s.res.wood >= KIN.SIGNAL_WOOD;
  return `<p><b>🔥 Fire signals</b> <small class="hint">(${KIN.SIGNAL_WOOD} wood a fire)</small></p>
    ${coming ? `<p class="good">${FACTIONS[coming.f].icon} ${FACTIONS[coming.f].name} saw your fire. ${s.time < coming.from ? 'They\'re on their way.' : `${coming.n} of them are ready to come to the fence if the Hollows come, until ${Math.ceil((coming.until - s.time) / 24)} day${coming.until - s.time > 24 ? 's' : ''} from now.`}</p>` : ''}
    <div class="row wrap">
      <button class="btn" data-action="signal" data-what="help" ${f && wood && wait <= 0 && !coming ? '' : 'disabled'}>Call for help</button>
      <button class="btn" data-action="signal" data-what="north" ${wood && !lit && !k?.northSeen ? '' : 'disabled'}>Signal North Light</button>
    </div>
    <p class="hint">${coming ? '' : f ? `${FACTIONS[f].name} would see a fire from here and send people for a couple of nights.${wait > 0 ? ` You called them ${KIN.HELP_GAP - wait} day${KIN.HELP_GAP - wait === 1 ? '' : 's'} ago: wait ${wait} more.` : ''} Call them for nothing, and they won't be pleased.` : 'Only a Friendly or Allied faction would answer a fire.'}
    ${k?.northSeen ? 'North Light answered your fire.' : `A big fire pointed north, night after night${north.length ? ` (${north.length} so far)` : ''}. Someone up there may see it.`}</p>`;
}

export function signal(s: GameState, what: 'help' | 'north', log: Log): void {
  const tower = s.buildings.find((b) => b.built && b.type === 'tower');
  if (!tower || s.res.wood < KIN.SIGNAL_WOOD) return;
  const k = kin(s);
  if (what === 'help') {
    const f = helper(s);
    if (!f || (k.help && s.time < k.help.until) || dayOf(s) - (k.helpDay ?? -99) < KIN.HELP_GAP) return;
    s.res.wood -= KIN.SIGNAL_WOOD;
    k.help = { f, from: s.time + KIN.HELP_FROM, until: s.time + KIN.HELP_FROM + KIN.HELP_HOURS, n: Math.min(4, Math.max(2, Math.floor(s.factions[f].people / 6))) };
    k.helpDay = dayOf(s);
    log(`🔥 A fire on the Watchtower, smoke going up black with green wood on it. ${FACTIONS[f].name} will see it. If they come, they'll be here in about ${KIN.HELP_FROM} hours.`);
    return;
  }
  if (k.northSeen || (k.north ?? []).includes(dayOf(s))) return;
  s.res.wood -= KIN.SIGNAL_WOOD;
  k.north = [...(k.north ?? []), dayOf(s)];
  if (k.north.length >= KIN.NORTH_NIGHTS) {
    k.northSeen = true;
    letter(s, 'North Light', '"...this is North Light. We see your fire in the south, Kestrel Falls. We see you. Come north. Bring who you can. It is quieter here." (Nobody gave them the name of the town.)');
    log('📻 The radio crackles in the night, and the voice is new: "This is North Light. We see your fire in the south, Kestrel Falls. Come north." Nobody told them where you are. It\'s in the Journal.');
  } else log(`🔥 A big fire on the Watchtower, banked up to burn all night, pointed north. ${k.north.length === 1 ? 'Nothing answers.' : 'Still nothing. Someone swears they saw a light flash, far off.'}`);
}

/** Tonight's attack: people a faction sent after your fire come to the fence. */
export function helpArrive(s: GameState, log: Log): void {
  const h = s.kin?.help;
  if (!h || s.time < h.from || s.time > h.until) return;
  const f = s.factions[h.f];
  const n = Math.min(h.n, Math.max(0, f.people - 4));
  for (let i = 0; i < n; i++) {
    const v = makeSurvivor(s, i % 2 ? 'shooter' : pick(['builder', 'scout', 'shooter'] as SkillId[]));
    v.look = factionLook(OUTFIT[h.f]);
    v.lent = h.f;
    v.morale = 65;
    s.survivors.push(v);
    f.people--;
  }
  h.came = true;
  h.sent = n;
  if (n) log(`${FACTIONS[h.f].icon} ${n} of ${FACTIONS[h.f].name} came when they saw your fire. They're at the fence with you.`);
}

/** The fight is over: the helpers go home (the ones they lost are theirs to bury), and the kids and elders come out of hiding. */
export function helpHome(s: GameState, report: AttackReport, log: Log): void {
  const h = s.kin?.help;
  const lent = s.survivors.filter((v) => v.lent);
  if (h?.sent) {
    const lost = Math.max(0, h.sent - lent.length);
    s.factions[h.f].people += lent.length;
    s.survivors = s.survivors.filter((v) => !v.lent);
    log(`${FACTIONS[h.f].icon} ${FACTIONS[h.f].name}'s people head home${lost ? `, carrying ${lost === 1 ? 'one of their own' : `${lost} of their own`}` : report.held ? ', with your thanks' : ''}.`);
    moodChange(s, h.f, lost ? -2 * lost : report.held ? 4 : 1, null, false);
    s.kin!.help = null;
  }
  // Kids and elders hid indoors: if the Hollows broke into where they hid, not all of them made it
  for (const v of [...s.survivors]) {
    if (!v.age || v.away) continue;
    const q = quartersOf(s, v);
    if (!q || (q.damage ?? 0) < 0.6 || Math.random() >= 0.5) continue;
    const where = q.type === 'hq' ? 'main building' : BUILDINGS[q.type].name;
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
    s.survivors = s.survivors.filter((o) => o !== v);
    bury(s, v.name, `hid in the ${where} when the Hollows broke in`);
    report.fallen.push(v.name);
    log(`💀 The Hollows broke into the ${where} where ${v.name} was hiding.`);
  }
}

/** At the end of each day of a help window that saw no attack: they came for nothing. */
function helpDay(s: GameState, log: Log): void {
  const h = s.kin?.help;
  if (!h || s.time < h.until) return;
  if (!h.came) {
    moodChange(s, h.f, -3, null, false);
    log(`${FACTIONS[h.f].icon} ${FACTIONS[h.f].name} sat by your fence two nights for nothing, and went home grumbling.`);
  }
  s.kin!.help = null;
}

// ---------- Each day and each hour ----------

export function kinDay(s: GameState, log: Log): void {
  growUp(s, log);
  bondsDay(s, log);
  askDay(s);
  petsDay(s, log);
  upkeepDay(s, log);
  helpDay(s, log);
}

export function kinTick(s: GameState, dt: number, log: Log): void {
  seekTick(s, dt, log);
  lostTies(s, log);
}

/** One survivor's people, for their card. */
export function tiesHtml(s: GameState, v: Survivor): string {
  const lines: string[] = [];
  if (v.age === 'kid') lines.push(`🧒 <b>A kid</b>, ${v.years ?? 10}. Can't fight or go out; works at half speed. Everyone's morale is a little higher with kids about, and losing one hits everyone.${v.grow ? ` Old enough to fight in ${Math.max(1, v.grow - dayOf(s))} days.` : ''}`);
  if (v.age === 'elder') lines.push('🧓 <b>An elder.</b> Can\'t fight or go out, and works a little slower, but anyone working beside them learns half again as fast (twice as fast at the Training Hall). Elders sleep little: they can keep watch.');
  for (const b of s.kin?.bonds ?? []) {
    if (b.a !== v.id && b.b !== v.id) continue;
    const other = b.a === v.id ? b.bn : b.an;
    if (b.kin) lines.push(`👪 ${b.a === v.id ? `${other} is their ${b.kin}` : `Came with ${other}, their ${b.kin}'s family`}.`.replace(/their (\w+)'s family/, 'family'));
    else if (friends(b)) lines.push(`🤝 Friends with ${other}: they work better together.`);
    else if (rivals(b)) lines.push(`😠 Can't stand ${other}: slower working together, and unhappier with them about.`);
  }
  return lines.map((l) => `<p class="hint">${l}</p>`).join('');
}

/** For the sandbox and the bot: what's waiting. */
export const kinWaiting = (s: GameState) => !!s.kin?.ask;
