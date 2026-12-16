// Spies (step 14c), both ways. Yours: someone goes to live with a faction that will have them, and
// reports by radio (what they're short of, what they know about the Hum, their supply runs, where
// they steer the hordes, a raid coming your way). Caught, the faction holds them: pay, break them
// out, or leave them to it. Theirs: a newcomer who secretly works for a faction, stealing from the
// stores or slipping out at night to tell them what you have. A night watch or a manned Watchtower
// can catch them; then throw them out, forgive them, or feed them false word and send their
// faction into a trap. And the factions spy on each other: you mostly hear about it when one falls.

import { lawSpies } from './laws';
import { BUILDINGS, ResourceId } from './data';
import { GameState, Survivor, hq, rectOf } from './state';
import { removeSurvivor } from './sim';
import {
  FACTIONS, FactionId, FACTION_IDS, TRUTH_NOTES, foodDays, homeZone, moodChange, moodOf, nameIn, newsOf, relation, spyTip, waterDays,
} from './factions';
import { cityZone, the } from './city';
import { theDeadRise } from './hollows';
import { plantDone } from './plant';
import { W, moraleAll } from './wellbeing';
import { deed } from './reputation';

type Log = (msg: string) => void;

/** One of yours, living with a faction. Not at the base while they're there. */
export interface MySpy {
  v: Survivor;
  at: FactionId;
  since: number; // game hour they moved in
  next: number; // game hour of their next report
  past?: boolean; // a stranger with a past, sent back: they're watched closely
  held?: number; // caught: the game hour they were caught
  left?: number; // caught and left to their fate: the game hour the faction decides
  home?: boolean; // called home: back at the next midnight
}

/** A faction's spy living with another faction. */
export interface FactionSpy { from: FactionId; in: FactionId; since: number }

/** A spy was caught, and you have to decide what happens. */
export interface SpyCase {
  kind: 'mine' | 'theirs'; // one of yours they caught, or one of theirs you caught
  faction: FactionId;
  id: number; // the survivor
}

export const SPY = {
  REPORT_DAYS: 3, // a report this often...
  REPORT_SCOUT: 2, // ...or this often from a Scout
  CAUGHT: 0.02, // a day, that they're found out
  SCOUT: 0.5, // a Scout is caught this much as often
  PAST: 1.5, // someone who ran once is watched: this much more
  COOL: 2, // and this much more once the faction stops trusting you
  RANSOM: { tollmen: ['ammo', 20], choir: ['food', 30], mercy: ['food', 25], grid: ['materials', 30] } as Record<FactionId, [ResourceId, number]>,
  RESCUE_AMMO: 8, // rounds a rescue takes with it
  RESCUE_MAX: 4, // people who go
  LEAVE_DAYS: 4, // days before a faction decides what to do with a spy nobody came for
  // Theirs at your base
  PLANT: 0.03, // the chance a newcomer is secretly someone's
  PLANT_COLD: 0.12, // up to this much more with a cold name...
  PLANT_FEAR: 0.08, // ...and with a feared one: everyone wants to know what you're up to
  PLANT_DEFECTOR: 0.2, // a defector from a faction that doesn't trust you may be sent
  ACT: 0.4, // a night, the chance their spy does something
  STEAL: 0.5, // ...and that it's stealing (the rest: slipping out to report)
  CATCH_BASE: 0.05, // somebody wakes up
  CATCH_WATCH: 0.3, // a night watch is out
  CATCH_TOWER: 0.3, // a manned Watchtower
  KNOWS_DAYS: 5, // after a report, the faction knows what you have for this long
  KNOWS_RAID: 1.5, // their raids take this much more
  TRAP_LOST: [2, 4] as [number, number], // a faction sent into a trap loses this many
  TRAP_FOUND: 0.5, // the chance they work out who set it
  // Factions on each other
  F_PLANT: 0.03, // a day, an enemy plants someone
  F_CAUGHT: 0.04, // a day, a planted spy is caught
  F_HEARD: 0.3, // and the chance you hear of it
};

/** How eager each faction is to put someone inside your fence. */
const NOSY: Record<FactionId, number> = { tollmen: 3, grid: 2, choir: 1, mercy: 0.5, ledger: 3.5, kindled: 1.5, guard: 1, grange: 0.5, yard: 2.5, harlan: 2 }; // the Ledger buy information about anyone

const rank = (m: string) => ['Hostile', 'Wary', 'Neutral', 'Friendly', 'Allied'].indexOf(m);
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** A Radio Tower stands: your spies can call in (it needn't be staffed: they call at a set hour). */
export const radioBuilt = (s: GameState) => s.buildings.some((b) => b.built && BUILDINGS[b.type].recruit);

export const spiesOf = (s: GameState) => (s.spies ??= []);
export const mySpyAt = (s: GameState, id: FactionId) => s.spies?.find((sp) => sp.at === id);
/** A spy of yours there now, free and reporting (and so with ears on their raids and hordes). */
export const listening = (s: GameState, id: FactionId) => !!s.spies?.some((sp) => sp.at === id && sp.held === undefined && !sp.home) && radioBuilt(s);

// ---------- Yours ----------

/** Where this person could go to live as your spy: factions you know, that trust you enough to take them in. */
export function spyTargets(s: GameState, v: Survivor): FactionId[] {
  if (v.away || v.infected > 0 || v.id === s.leader) return []; // away: out on a trip; your leader can't vanish into another group
  return FACTION_IDS.filter((id) => {
    const f = s.factions[id];
    return f.met && !f.gone && rank(moodOf(f.score)) >= rank('Neutral') && !mySpyAt(s, id) && f.people < f.beds;
  });
}

/** Send them to live with a faction, as one of theirs. */
export function sendSpy(s: GameState, v: Survivor, id: FactionId, log: Log, past = false): void {
  if (!past && !spyTargets(s, v).includes(id)) return;
  if (!past) removeSurvivor(s, v);
  s.factions[id].people++; // they eat and sleep there now
  const days = v.skill === 'scout' ? SPY.REPORT_SCOUT : SPY.REPORT_DAYS;
  spiesOf(s).push({ v, at: id, since: s.time, next: s.time + days * 24, past });
  log(`🕵 ${v.name} has gone to live with ${nameIn(id)}.${radioBuilt(s) ? ' They\'ll call in by radio.' : ' With no Radio Tower, they can\'t call in.'}`);
}

/** Call them home: they slip away and are back by midnight. */
export function callHome(s: GameState, id: FactionId, log: Log): void {
  const sp = mySpyAt(s, id);
  if (!sp || sp.held !== undefined) return;
  sp.home = true;
  log(`🕵 You sent word for ${sp.v.name} to come home. They'll slip away tonight.`);
}

/** Someone walks back in through the gate. */
function backAtGate(s: GameState, v: Survivor): void {
  const h = rectOf(hq(s));
  v.away = false;
  v.job = null;
  v.x = v.tx = h.x + h.w / 2 + (Math.random() - 0.5);
  v.y = v.ty = h.y + h.h + 0.4;
  s.survivors.push(v);
}

function comeHome(s: GameState, sp: MySpy, log: Log, text?: string): void {
  s.spies = spiesOf(s).filter((o) => o !== sp);
  const f = s.factions[sp.at];
  if (!f.gone) f.people = Math.max(0, f.people - 1);
  backAtGate(s, sp.v);
  moraleAll(s, W.JOINED / 2);
  log(text ?? `🕵 ${sp.v.name} is home from ${nameIn(sp.at)}.`);
}

/** What a spy has to tell, if anything new. */
function report(s: GameState, sp: MySpy, log: Log): void {
  const id = sp.at;
  const f = s.factions[id];
  const who = `🕵 ${sp.v.name}, with ${nameIn(id)}:`;
  // What they're short of, in real numbers: someone inside can count
  const numbers = () => {
    const fd = Math.floor(foodDays(f));
    const wd = Math.floor(waterDays(f));
    const each = Math.floor(f.stock.ammo / Math.max(1, f.people));
    const left = { food: foodDays(f), water: waterDays(f), ammo: f.stock.ammo / Math.max(1, f.people * 3) }; // ammo as days, at three rounds a head
    const worst = (Object.keys(left) as (keyof typeof left)[]).sort((a, b) => left[a] - left[b])[0];
    const plant = id === 'grid' && !f.plantOn ? ` The plant is ${Math.floor(plantDone(s) * 100)}% repaired.` : '';
    log(`${who} "${f.people} of them here. Food for ${fd > 30 ? 'a month or more' : `${fd} day${fd === 1 ? '' : 's'}`}, water for ${wd > 30 ? 'a month or more' : `${wd} day${wd === 1 ? '' : 's'}`}, ${each} round${each === 1 ? '' : 's'} each. They're shortest of ${worst}.${plant}"`);
  };
  // What they know about the Hum, piece by piece
  const notes = TRUTH_NOTES[id];
  if (f.truth < notes.length && Math.random() < 0.5) {
    const note = notes[f.truth++];
    if (!s.notes.includes(note)) s.notes.push(note);
    f.knowLikes = true;
    f.knowRivals = true;
    log(`${who} "I heard what they really think about the Hum. I wrote it all down." It's in the Journal.`);
    return;
  }
  // Their next supply run, for whoever would pay to hear of it: now and then
  if (!s.event && !s.stranger && !s.spyCase && Math.random() < 0.35 && spyTip(s, id)) {
    log(`${who} "Their carts go out tomorrow, light on guards. I know the road they'll take."`);
    return;
  }
  numbers();
}

/** The chance a spy of yours is found out today. */
export function caughtChance(s: GameState, sp: MySpy): number {
  const m = moodOf(s.factions[sp.at].score);
  return SPY.CAUGHT * (sp.v.skill === 'scout' ? SPY.SCOUT : 1) * (sp.past ? SPY.PAST : 1) * (rank(m) < rank('Neutral') ? SPY.COOL : 1);
}

/** The ransom a faction wants for your spy. */
export const ransom = (id: FactionId) => SPY.RANSOM[id];

/** Who would go on a rescue: the best fighters at home. */
function rescuers(s: GameState): Survivor[] {
  return s.survivors
    .filter((v) => !v.away && !v.sleeping && v.infected <= 0) // a hidden spy of theirs goes too: nobody knows
    .sort((a, b) => (b.skill === 'shooter' ? 1 : 0) - (a.skill === 'shooter' ? 1 : 0) || b.xp - a.xp)
    .slice(0, SPY.RESCUE_MAX);
}

const GUARDED: Record<FactionId, number> = { tollmen: 0.8, grid: 0.9, choir: 1.1, mercy: 1.2, ledger: 0.9, kindled: 1, guard: 1.3, grange: 1.1, yard: 1.3, harlan: 1 };

/** The chance a rescue gets them out. */
export function rescueChance(s: GameState, id: FactionId): number {
  const go = rescuers(s);
  if (!go.length) return 0;
  const k = 0.2 + go.reduce((n, v) => n + (v.skill === 'shooter' ? 0.12 : 0.06) + v.xp / 2000, 0);
  return Math.max(0.05, Math.min(0.85, k * GUARDED[id] * (s.res.ammo >= SPY.RESCUE_AMMO ? 1 : 0.6)));
}

/** What a faction does with a spy nobody came for. */
function fateOf(s: GameState, sp: MySpy, log: Log): void {
  const id = sp.at;
  s.spies = spiesOf(s).filter((o) => o !== sp);
  const n = sp.v.name;
  if (id === 'mercy') {
    sp.v.injury = Math.max(sp.v.injury, 3);
    s.factions.mercy.people = Math.max(0, s.factions.mercy.people - 1);
    backAtGate(s, sp.v);
    log(`➕ Mercy Ward let ${n} go: thin, and with a needle mark on one arm nobody can explain. They walked home.`);
  } else if (id === 'choir') {
    log(`🔔 The Choir kept ${n}. They say ${n} sings with them now. Nobody here knows if that's true.`);
  } else {
    s.factions[id].people = Math.max(0, s.factions[id].people - 1);
    log(`${FACTIONS[id].icon} ${n}'s body was left at your gate in the night. ${nameIn(id, true)} sent their answer.`);
    moraleAll(s, -8);
  }
}

// ---------- Theirs ----------

/** Who wants a spy inside your fence: factions that aren't your friends, with people to spare. */
function nosy(s: GameState): FactionId[] {
  return FACTION_IDS.filter((id) => {
    const f = s.factions[id];
    return !f.gone && f.people > 3 && rank(moodOf(f.score)) <= rank('Neutral');
  });
}

/**
 * A newcomer arrives: are they secretly someone's? More likely the colder and more feared your
 * name, and only for a faction that isn't your friend. Whoever they work for, nobody here knows.
 */
export function maybePlant(s: GameState, v: Survivor): void {
  const kind = s.rep?.kind ?? 0;
  const fear = s.rep?.fear ?? 0;
  const p = (SPY.PLANT + SPY.PLANT_COLD * Math.max(0, -kind) / 100 + SPY.PLANT_FEAR * fear / 100) * lawSpies(s); // harsh laws scare them off
  const who = nosy(s);
  if (!who.length || Math.random() >= p) return;
  const total = who.reduce((n, id) => n + NOSY[id], 0);
  let r = Math.random() * total;
  v.spy = who.find((id) => (r -= NOSY[id]) < 0) ?? who[0];
}

const watchers = (s: GameState, not: Survivor) => s.survivors.some((o) => o !== not && o.watch && !o.away);
const tower = (s: GameState) => s.buildings.some((b) => b.built && b.type === 'tower' && b.workers.length > 0);

/** The chance one of theirs is caught on a night they do something. */
export const catchChance = (s: GameState, v: Survivor) =>
  Math.min(0.75, SPY.CATCH_BASE + (watchers(s, v) ? SPY.CATCH_WATCH : 0) + (tower(s) ? SPY.CATCH_TOWER : 0));

/** A night for one of theirs: steal, or slip out to tell them what you have. */
function theirNight(s: GameState, v: Survivor, log: Log): void {
  const id = v.spy!;
  const f = s.factions[id];
  if (f.gone) { delete v.spy; return; } // nobody left to work for: they just live here now
  if (v.turned) { trap(s, v, log); return; }
  if (v.away || Math.random() >= SPY.ACT) return;
  const steal = Math.random() < SPY.STEAL;
  if (Math.random() < catchChance(s, v)) {
    if (!s.spyCase) s.spyCase = { kind: 'theirs', faction: id, id: v.id };
    return;
  }
  if (steal) {
    const res = pick(['food', 'ammo', 'materials'] as ResourceId[]);
    const n = Math.floor(Math.min(s.res[res] * 0.05, res === 'food' ? 10 : 5));
    if (n < 1) return;
    s.res[res] -= n;
    f.stock[res] += n; // it goes somewhere real
    log(`📦 ${n} ${res} ${n === 1 ? 'is' : 'are'} missing from the stores. Nobody knows where ${n === 1 ? 'it' : 'they'} went.`);
  } else {
    f.knows = s.time + SPY.KNOWS_DAYS * 24;
    if (watchers(s, v) && Math.random() < 0.5) log('🌙 The night watch saw someone by the fence after midnight, but lost them in the dark.');
  }
}

/** A caught spy fed false word: their faction walks into the Hollows for a stash that isn't there. */
function trap(s: GameState, v: Survivor, log: Log): void {
  const id = v.spy!;
  const f = s.factions[id];
  delete v.spy;
  delete v.turned;
  const zones = Object.entries(s.city).filter(([, r]) => !r.holder && !r.claimed).sort((a, b) => b[1].undead - a[1].undead);
  const zone = zones.length ? cityZone(zones[0][0]) : null;
  const [lo, hi] = SPY.TRAP_LOST;
  const lost = Math.min(Math.max(0, f.people - 1), lo + Math.floor(Math.random() * (hi - lo + 1)));
  f.people -= lost;
  f.stock.ammo = Math.max(0, f.stock.ammo - 10);
  theDeadRise(s, lost);
  v.morale = Math.min(100, v.morale + 10); // they can never go back now: this is home
  const where = zone ? the(zone.name) : 'the old depot';
  log(`🕵 ${v.name} sent word to ${nameIn(id)} of an unguarded stash at ${where}. ${lost ? `${lost} of them went for it, and the Hollows there were waiting.` : 'Nobody came back to say what they found.'} ${v.name} can never go back now.`);
  if (Math.random() < SPY.TRAP_FOUND) {
    moodChange(s, id, -15, log);
    deed(s, `You fed ${nameIn(id)} false word through their own spy, and sent ${lost} of them to the Hollows.`, -2, 4 + lost);
  }
}

// ---------- The factions on each other ----------

/** Does this faction have someone inside that one? */
export const hasSpyIn = (s: GameState, from: FactionId, inside: FactionId) => !!s.fspies?.some((x) => x.from === from && x.in === inside);

function factionSpiesDay(s: GameState, log: Log): void {
  const list = (s.fspies ??= []);
  for (const a of FACTION_IDS) {
    for (const b of FACTION_IDS) {
      if (a === b || relation(a, b) >= 0 || s.factions[a].gone || s.factions[b].gone || hasSpyIn(s, a, b)) continue;
      if (Math.random() < SPY.F_PLANT) list.push({ from: a, in: b, since: s.time });
    }
  }
  for (const x of [...list]) {
    if (s.factions[x.from].gone || s.factions[x.in].gone) continue; // when one falls, it comes out (spiesFall)
    if (Math.random() >= SPY.F_CAUGHT) continue;
    s.fspies = list.filter((o) => o !== x);
    if (Math.random() < SPY.F_HEARD && (s.factions[x.in].met || s.factions[x.from].met)) {
      const text = `${nameIn(x.in, true)} caught someone in their own ranks working for ${nameIn(x.from)}. Nobody has seen them since.`;
      newsOf(s, text, log, s.factions[x.in].met ? x.in : undefined);
    }
  }
}

/** A faction is gone: the spies that were inside it come out, and so does what they did. */
export function spiesFall(s: GameState, id: FactionId, log: Log): void {
  const inside = (s.fspies ?? []).filter((x) => x.in === id && !s.factions[x.from].gone);
  for (const x of inside) {
    const days = Math.max(1, Math.round((s.time - x.since) / 24));
    newsOf(s, `It comes out that ${nameIn(x.from)} had someone living among ${nameIn(id)} for ${days} day${days > 1 ? 's' : ''}, telling them everything.`, log, s.factions[x.from].met ? x.from : undefined);
  }
  s.fspies = (s.fspies ?? []).filter((x) => x.in !== id && x.from !== id);
  // Yours there come home with the last of them
  const mine = mySpyAt(s, id);
  if (mine && mine.held === undefined) comeHome(s, mine, log, `🕵 ${mine.v.name} came home: there's nobody left at ${the(homeZone(id).name)}.`);
  else if (mine) {
    s.spies = spiesOf(s).filter((o) => o !== mine);
    backAtGate(s, mine.v);
    log(`🕵 ${mine.v.name} walked out of ${the(homeZone(id).name)}: nobody was left to hold them.`);
  }
}

// ---------- Every day ----------

/** Once a day, at midnight: your spies report or are caught, theirs act, and the factions watch each other. */
export function spiesDay(s: GameState, log: Log): void {
  for (const sp of [...spiesOf(s)]) {
    const f = s.factions[sp.at];
    if (f.gone) continue; // spiesFall saw to it
    if (sp.left !== undefined) {
      if (s.time >= sp.left) fateOf(s, sp, log);
      continue;
    }
    if (sp.held !== undefined) continue; // waiting on your answer
    if (sp.home) { comeHome(s, sp, log); continue; }
    if (!s.spyCase && Math.random() < caughtChance(s, sp)) {
      sp.held = s.time;
      moodChange(s, sp.at, -25, log);
      deed(s, `${sp.v.name} was caught living with ${nameIn(sp.at)} as your spy.`, -2);
      s.spyCase = { kind: 'mine', faction: sp.at, id: sp.v.id };
      continue;
    }
    if (s.time >= sp.next) {
      sp.next = s.time + (sp.v.skill === 'scout' ? SPY.REPORT_SCOUT : SPY.REPORT_DAYS) * 24;
      if (radioBuilt(s)) report(s, sp, log);
    }
  }
  for (const v of [...s.survivors]) if (v.spy) theirNight(s, v, log);
  factionSpiesDay(s, log);
}

// ---------- A caught spy: what you decide ----------

export function spyCaseTitle(s: GameState): string {
  const c = s.spyCase!;
  return c.kind === 'mine' ? `${FACTIONS[c.faction].icon} Your spy is caught` : '🕵 A spy at your base';
}

function caseSpy(s: GameState): Survivor | undefined {
  const c = s.spyCase!;
  return c.kind === 'mine' ? mySpyAt(s, c.faction)?.v : s.survivors.find((v) => v.id === c.id);
}

export function spyCaseText(s: GameState): string {
  const c = s.spyCase!;
  const v = caseSpy(s);
  const n = v?.name ?? 'Someone';
  if (c.kind === 'mine') {
    const [r, amount] = ransom(c.faction);
    return `${nameIn(c.faction, true)} found out what ${n} was doing there. They're holding ${n} at ${the(homeZone(c.faction).name)}, and they want ${amount} ${r} to give them back. Or you could go and get them.`;
  }
  const how = watchers(s, v ?? s.survivors[0]) ? 'The night watch' : tower(s) ? 'The lookout in the Watchtower' : 'Someone who couldn\'t sleep';
  return `${how} caught ${n} at the fence after midnight, passing a note to someone from ${nameIn(c.faction)}, who ran. ${n} works for them, and has since they came here. What now?`;
}

export function spyCaseChoices(s: GameState): { label: string; hint: string; ok: boolean }[] {
  const c = s.spyCase!;
  if (c.kind === 'mine') {
    const [r, amount] = ransom(c.faction);
    const go = rescuers(s);
    const p = Math.round(rescueChance(s, c.faction) * 100);
    return [
      { label: `Pay ${amount} ${r}`, hint: `Pay, and they send ${caseSpy(s)?.name ?? 'them'} home. They won't trust you again soon.`, ok: s.res[r] >= amount },
      { label: 'Break them out', hint: go.length ? `${go.map((v) => v.name).join(', ')} go in at night with ${SPY.RESCUE_AMMO} rounds: about ${p}% they get out. If it goes wrong, people get hurt and you don't get them back.` : 'There\'s nobody at home to send.', ok: go.length > 0 },
      { label: 'Leave them', hint: `${nameIn(c.faction, true)} will decide what to do with them in ${SPY.LEAVE_DAYS} days. ${c.faction === 'mercy' ? 'Mercy Ward might let them go.' : c.faction === 'choir' ? 'The Choir might keep them.' : 'They aren\'t known for mercy.'}`, ok: true },
    ];
  }
  return [
    { label: 'Throw them out', hint: 'They go back to the ones they work for, with what they know.', ok: true },
    { label: 'Feed them false word', hint: `Let them think they got away with it, and send ${nameIn(c.faction)} a lie: a stash that isn't there, in a zone full of Hollows. After that, they can never go back.`, ok: true },
    { label: 'Forgive them', hint: 'Let them stay, for real this time. People will hear you gave them a second chance.', ok: true },
  ];
}

/** 0, 1 or 2, as in spyCaseChoices. */
export function answerSpyCase(s: GameState, choice: number, log: Log): void {
  const c = s.spyCase;
  if (!c) return;
  const v = caseSpy(s);
  s.spyCase = null;
  if (!v) return;
  const d = FACTIONS[c.faction];
  if (c.kind === 'mine') {
    const sp = mySpyAt(s, c.faction)!;
    if (choice === 0) {
      const [r, amount] = ransom(c.faction);
      if (s.res[r] < amount) { s.spyCase = c; return; }
      s.res[r] -= amount;
      s.factions[c.faction].stock[r] += amount;
      comeHome(s, sp, log, `${d.icon} You paid ${amount} ${r}. ${nameIn(c.faction, true)} walked ${v.name} to your gate, bruised, and left without a word.`);
    } else if (choice === 1) {
      const go = rescuers(s);
      if (!go.length) { s.spyCase = c; return; }
      const p = rescueChance(s, c.faction);
      s.res.ammo = Math.max(0, s.res.ammo - SPY.RESCUE_AMMO);
      if (Math.random() < p) {
        comeHome(s, sp, log, `🕵 ${go.map((o) => o.name).join(', ')} went over the wall at ${the(homeZone(c.faction).name)} in the dark and came back with ${v.name}.`);
        moodChange(s, c.faction, -15, log);
        deed(s, `You broke ${v.name} out of ${the(homeZone(c.faction).name)}.`, 1, 6);
      } else {
        const hurt = go.slice(0, 1 + Math.floor(Math.random() * Math.min(2, go.length)));
        for (const o of hurt) o.injury += 4;
        moodChange(s, c.faction, -15, log);
        log(`🕵 The rescue went wrong at ${the(homeZone(c.faction).name)}. ${hurt.map((o) => o.name).join(' and ')} came home hurt, without ${v.name}.`);
        sp.held = undefined;
        sp.left = s.time; // they decide at once
        fateOf(s, sp, log);
      }
    } else {
      sp.left = s.time + SPY.LEAVE_DAYS * 24;
      log(`🕵 You left ${v.name} with ${nameIn(c.faction)}. They'll decide what happens to them.`);
    }
    return;
  }
  // One of theirs
  if (choice === 0) {
    removeSurvivor(s, v);
    s.factions[c.faction].people++;
    (s.traitors ??= []).push({ name: v.name, what: `spied on you for ${FACTIONS[c.faction].name}`, day: Math.floor(s.time / 24) + 1, v, seen: c.faction }); // sheltered at home
    log(`🕵 You threw ${v.name} out. They walked off toward ${the(homeZone(c.faction).name)} without looking back.`);
  } else if (choice === 1) {
    v.turned = true;
    log(`🕵 ${v.name} will send ${nameIn(c.faction)} the word you give them. Tomorrow night, they'll go looking for it.`);
  } else {
    delete v.spy;
    v.morale = Math.min(100, v.morale + 15);
    log(`🕵 You let ${v.name} stay. They cried, and swore it was the last time.`);
    deed(s, `You caught ${v.name} spying for ${nameIn(c.faction)}, and let them stay.`, 3);
  }
}
