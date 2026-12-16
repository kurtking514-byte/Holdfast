// Bounties (section 14.13, steps 21d and 21e). Anyone can put a price on anyone's head. The
// factions post theirs on the Ledger's board at the Town Hall, on the radio and by word of
// mouth; word travels at the speed of people. Alive pays more than dead. Other hunters go after
// the same target, and targets hear about it: they hide, move, or come for the hunter first.

import { freeHand } from './dark';
import type { GameState, Survivor } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, moodChange, moodOf, newsOf, relation } from './factions';
import { dayOf } from './weather';
import { deed } from './reputation';
import { W, moraleAll } from './wellbeing';
import { bury } from './history';
import { GANGS, type GangId, gangs } from './gangs';
import { WOLVES, type WolfId, wolves } from './wolves';
import { keyPeople, leaderDies } from './leaders';

export type TargetKind = 'gang' | 'wolf' | 'leader' | 'traitor' | 'you';

export interface Bounty {
  id: number;
  who: string; // the target's name
  kind: TargetKind;
  ref: string; // a GangId, WolfId, FactionId, or a traitor's name
  by: FactionId | 'you';
  food: number; // alive; dead pays half
  ammo: number;
  posted: number; // day
  until: number; // day
  hard: number; // 0 to 1: how hard they are to find and take
}

export const BOUNTY = {
  POST: 0.05, // a day: a faction posts a price on someone they want
  MAX: 6, // on the board at once
  DAYS: 30, // a price stands this long
  RIVAL: 0.25, // a day: someone else collects it, times the price over 100
  HEAR: 0.04, // a day: the target hears of it and gets harder to find
  ALIVE: 0.45, // your odds of bringing them in alive, less how hard they are
  DEAD: 0.6,
  SCOUT: 0.1,
  HARD_UP: 0.15, // after you try and miss
  REVENGE: 0.3, // they come for the hunter after a miss
  HEAD: 0.03, // a day, each faction that hates you: they put a price on your leader
  HEAD_TRY: 0.04, // a day: someone comes to collect the price on your leader
};

let nextId = 1;
const list = (s: GameState) => (s.bounties ??= []);
const has = (s: GameState, kind: TargetKind, ref: string) => list(s).some((b) => b.kind === kind && b.ref === ref);

function post(s: GameState, b: Omit<Bounty, 'id' | 'posted' | 'until'>, log: Log): void {
  if (list(s).length >= BOUNTY.MAX || has(s, b.kind, b.ref)) return;
  nextId = Math.max(nextId, ...list(s).map((x) => x.id + 1));
  const day = dayOf(s);
  list(s).push({ ...b, id: nextId++, posted: day, until: day + BOUNTY.DAYS });
  if (b.by === 'you') return;
  const f = s.factions[b.by];
  if (b.kind === 'you') newsOf(s, `${FACTIONS[b.by].name} have put a price on ${b.who}'s head: ${b.food} food. Watch the road.`, log, b.by);
  else if (f.met) newsOf(s, `A new price on the board at the Town Hall: ${FACTIONS[b.by].name} want ${b.who}, ${b.food} food alive${b.ammo ? ` and ${b.ammo} ammo` : ''}, half that dead.`, log, b.by);
}

/** Who a faction might want brought in. */
function wants(s: GameState, id: FactionId): Omit<Bounty, 'id' | 'posted' | 'until'>[] {
  const out: Omit<Bounty, 'id' | 'posted' | 'until'>[] = [];
  const g = gangs(s);
  const w = wolves(s);
  for (const gid of ['dogs', 'chainmen'] as GangId[]) {
    if (!g[gid].gone && !g[gid].headless && GANGS[gid].foes.includes(id)) out.push({ who: GANGS[gid].leader.replace(/^a man called /, ''), kind: 'gang', ref: gid, by: id, food: 50, ammo: 15, hard: 0.35 });
  }
  const wolf = (wid: WolfId, by: FactionId, food: number, hard: number) => {
    if (id === by && !w.taken?.includes(wid)) out.push({ who: WOLVES[wid].name, kind: 'wolf', ref: wid, by, food, ammo: 0, hard });
  };
  wolf('lou', 'tollmen', 40, 0.4);
  wolf('hale', 'mercy', 35, 0.2);
  if (s.guardCame) wolf('pike', 'guard', 30, 0.25);
  if (id === 'ledger' && w.watcher && !w.watcher.gone) out.push({ who: 'the Watcher', kind: 'wolf', ref: 'watcher', by: 'ledger', food: 30, ammo: 10, hard: 0.3 });
  if (id === 'choir' && s.factions.kindled && !s.factions.kindled.gone && !w.ash) out.push({ who: 'the Ash Woman', kind: 'wolf', ref: 'ash', by: 'choir', food: 40, ammo: 0, hard: 0.4 });
  // An enemy's leader: close to open war
  for (const o of FACTION_IDS) {
    if (o === id || s.factions[o].gone || relation(id, o) > -2 || Math.random() > 0.12) continue;
    const kp = keyPeople(s)[o];
    if (kp.name.startsWith('nobody') || kp.held !== undefined) continue;
    out.push({ who: kp.name, kind: 'leader', ref: o, by: id, food: 80, ammo: 20, hard: 0.75 });
  }
  return out;
}

/** The leader of your base, if there is one. */
const yourLeader = (s: GameState): Survivor | undefined => s.survivors.find((v) => v.id === s.leader) ?? s.survivors[0];

/** Once a day: new prices, other hunters, targets who hear, and those who come for your leader. */
export function bountiesDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  // The factions post
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || f.people < 4 || Math.random() >= BOUNTY.POST) continue;
    const can = wants(s, id).filter((b) => !has(s, b.kind, b.ref));
    if (can.length && f.stock.food > 60) post(s, can[Math.floor(Math.random() * can.length)], log);
    // A price on your leader's head
    const me = yourLeader(s);
    const crimes = s.creed?.crimes ?? 0; // every crime they've heard of makes it likelier, and dearer (step 23e)
    if (me && !freeHand(s) && moodOf(f.score) === 'Hostile' && Math.random() < (BOUNTY.HEAD * (1 + crimes / 10)) / BOUNTY.POST && !has(s, 'you', String(me.id))) {
      post(s, { who: me.name, kind: 'you', ref: String(me.id), by: id, food: Math.min(200, 60 + crimes * 5), ammo: 10, hard: 0.5 }, log);
    }
  }
  for (const b of [...list(s)]) {
    if (b.by === 'you') { yourBountyDay(s, b, log); continue; } // your own: step 21e
    const closed = closedTarget(s, b);
    if (closed || day > b.until) { drop(s, b); continue; }
    // Someone else collects it
    if (b.kind !== 'you' && Math.random() < BOUNTY.RIVAL * ((b.food + b.ammo * 2) / 100) * (1 - b.hard) * (b.kind === 'leader' ? 0.05 : 0.2)) {
      collected(s, b, Math.random() < 0.6, null, log);
      continue;
    }
    if (Math.random() < BOUNTY.HEAR) b.hard = Math.min(0.9, b.hard + 0.1);
    // Someone comes for the price on your leader
    if (b.kind === 'you' && Math.random() < BOUNTY.HEAD_TRY) headHunter(s, b, log);
  }
}

/** The target is out of reach already: dead, caught, or gone. */
function closedTarget(s: GameState, b: Bounty): boolean {
  if (b.kind === 'gang') return gangs(s)[b.ref as GangId].gone;
  if (b.kind === 'leader') return s.factions[b.ref as FactionId].gone || keyPeople(s)[b.ref as FactionId].name !== b.who;
  if (b.kind === 'wolf') {
    const w = wolves(s);
    if (b.ref === 'watcher') return !w.watcher || !!w.watcher.gone;
    if (b.ref === 'ash') return !!w.ash || !s.factions.kindled || s.factions.kindled.gone;
    return !!w.taken?.includes(b.ref as WolfId);
  }
  if (b.kind === 'you') return !s.survivors.some((v) => String(v.id) === b.ref) || moodOf(s.factions[b.by as FactionId].score) !== 'Hostile';
  if (b.kind === 'traitor') return !(s.traitors ?? []).some((t) => t.name === b.ref && !t.done);
  return false;
}

const drop = (s: GameState, b: Bounty) => (s.bounties = list(s).filter((x) => x !== b));

/** Somebody caught or killed the target: what that does to the world. */
function collected(s: GameState, b: Bounty, alive: boolean, you: Survivor | null, log: Log): void {
  drop(s, b);
  const by = b.by === 'you' ? null : b.by;
  if (b.kind === 'gang') {
    const g = gangs(s)[b.ref as GangId];
    g.people = Math.floor(g.people * 0.6);
    g.headless = true;
    if (g.people < 3) { g.gone = true; g.people = 0; }
  } else if (b.kind === 'wolf') {
    const w = wolves(s);
    if (b.ref === 'watcher' && w.watcher) w.watcher.gone = true;
    else if (b.ref === 'ash') w.ash = true;
    else {
      (w.taken ??= []).push(b.ref as WolfId);
      if (!w.met.includes(b.ref as WolfId)) w.met.push(b.ref as WolfId);
    }
  } else if (b.kind === 'leader') {
    leaderDies(s, b.ref as FactionId, you ? (alive ? 'taken' : 'you') : 'hunted', log);
  }
  if (!you) {
    newsOf(s, `Someone collected the price on ${b.who}: ${alive ? 'brought in alive to' : 'proof of death brought to'} ${by ? FACTIONS[by].name : 'whoever posted it'}.`, log, by ?? undefined);
    return;
  }
  const food = alive ? b.food : Math.floor(b.food / 2);
  const ammo = alive ? b.ammo : Math.floor(b.ammo / 2);
  s.res.food += food;
  s.res.ammo += ammo;
  if (by) {
    s.factions[by].stock.food = Math.max(0, s.factions[by].stock.food - food);
    moodChange(s, by, 10, null, false);
  }
  deed(s, `Your people ${alive ? 'brought in' : 'killed'} ${b.who} for the price on their head.`, b.kind === 'leader' ? -6 : 0, 6);
  log(`🎯 ${you.name} ${alive ? `brought ${b.who} in alive` : `came back with proof that ${b.who} is dead`}. ${by ? `${FACTIONS[by].name} paid` : 'Paid'} ${food} food${ammo ? ` and ${ammo} ammo` : ''}.`);
}

/** Hunters come for the price on your leader. */
function headHunter(s: GameState, b: Bounty, log: Log): void {
  const me = s.survivors.find((v) => String(v.id) === b.ref);
  if (!me) return;
  const guards = s.survivors.filter((v) => !v.away && v !== me && v.injury < 3).length;
  if (Math.random() < Math.min(0.8, 0.3 + guards * 0.08)) {
    log(`🎯 Someone was in the dark by the gate last night with a rifle, waiting for ${me.name}. Your people saw them first and they ran. There's a price on ${me.name}'s head.`);
    return;
  }
  if (Math.random() < 0.15) {
    s.survivors = s.survivors.filter((x) => x !== me);
    for (const bl of s.buildings) bl.workers = bl.workers.filter((w) => w !== me.id);
    bury(s, me.name, 'killed for the price on their head');
    moraleAll(s, W.FRIEND_FELL * 2);
    drop(s, b);
    newsOf(s, `${me.name} was shot from the dark by a bounty hunter. ${FACTIONS[b.by as FactionId].name} paid the price on their head.`, log, b.by as FactionId);
  } else {
    me.injury += 7;
    log(`🎯 A shot from the dark at the gate: ${me.name} is hurt. A bounty hunter, after the price ${FACTIONS[b.by as FactionId].name} put on them.`);
  }
}

// ---------- Going after them yourself ----------

/** Who you'd send: your best two fit people at home. */
function party(s: GameState): Survivor[] {
  const home = s.survivors.filter((v) => !v.away && !v.hired && !v.age && v.injury < 3 && !(v.infected > 0) && v.id !== s.leader);
  const best = [...home].sort((a, b) => score(b) - score(a));
  return best.slice(0, 2);
}
const score = (v: Survivor) => (v.skill === 'shooter' ? 2 : v.skill === 'scout' ? 1.8 : 1) - v.injury * 0.1;

/** Someone wanted who lives at your base. */
export function wantedHere(s: GameState, b: Bounty): Survivor | undefined {
  if (b.kind !== 'wolf') return undefined;
  return s.survivors.find((v) => v.name === WOLVES[b.ref as WolfId]?.name);
}

export function hunt(s: GameState, id: number, alive: boolean, log: Log): void {
  const b = list(s).find((x) => x.id === id);
  if (!b || b.kind === 'you') return;
  const here = wantedHere(s, b);
  if (here) {
    // Hand over one of your own
    s.survivors = s.survivors.filter((x) => x !== here);
    for (const bl of s.buildings) bl.workers = bl.workers.filter((w) => w !== here.id);
    moraleAll(s, W.FRIEND_FELL);
    deed(s, `You handed ${here.name}, one of your own, over for the price on their head.`, -6);
    collected(s, b, true, here, () => {});
    log(`🎯 You walked ${here.name} to ${b.by === 'you' ? 'the gate' : FACTIONS[b.by].name} and took the price. Your people watched them go.`);
    return;
  }
  const team = party(s);
  if (!team.length || s.trip) return;
  if (b.by === 'you' && s.hunterJob?.bounty === b.id) return;
  const p = (alive ? BOUNTY.ALIVE : BOUNTY.DEAD) - b.hard * 0.35 + (team.some((v) => v.skill === 'scout') ? BOUNTY.SCOUT : 0) + (team.length > 1 ? 0.05 : -0.1);
  if (Math.random() < p) {
    if (b.by === 'you') settle(s, b, alive, team.map((x) => x.name).join(' and '), true, log);
    else collected(s, b, alive, team[0], log);
    return;
  }
  b.hard = Math.min(0.9, b.hard + BOUNTY.HARD_UP);
  const v = team[Math.floor(Math.random() * team.length)];
  if (Math.random() < 0.2 + b.hard * 0.2) {
    s.survivors = s.survivors.filter((x) => x !== v);
    for (const bl of s.buildings) bl.workers = bl.workers.filter((w) => w !== v.id);
    bury(s, v.name, 'killed going after a bounty');
    moraleAll(s, W.FRIEND_FELL);
    log(`🎯 ${team.map((x) => x.name).join(' and ')} went after ${b.who}. ${v.name} didn't come back. ${b.who} knows someone is hunting them now.`);
  } else {
    v.injury += 4;
    log(`🎯 ${team.map((x) => x.name).join(' and ')} went after ${b.who} and lost the trail.${v ? ` ${v.name} came back hurt.` : ''} ${b.who} knows someone is hunting them now.`);
  }
  if (b.kind === 'leader') moodChange(s, b.ref as FactionId, -25, null, false);
  if (Math.random() < BOUNTY.REVENGE) s.revenge = { who: b.who, day: dayOf(s) + 2 + Math.floor(Math.random() * 5) };
}

/** A target who heard you hunting them comes back one night. */
export function revengeDay(s: GameState, log: Log): void {
  const r = s.revenge;
  if (!r || dayOf(s) < r.day) return;
  s.revenge = undefined;
  const v = s.survivors.filter((x) => !x.away)[Math.floor(Math.random() * s.survivors.length)];
  if (!v) return;
  v.injury += 5;
  log(`🎯 ${r.who} came back for the ones hunting them: a shot through the window in the small hours. ${v.name} is hurt.`);
}

/** The board: every price you've heard of. */
export function boardHtml(s: GameState): string {
  const shown = list(s).filter((b) => b.by === 'you' || s.factions[b.by].met);
  if (!shown.length) return yoursHtml(s);
  const team = party(s);
  const rows = shown.map((b) => {
    if (b.by === 'you') return `<p>🎯 <b>${b.who}</b> <small class="hint">your price: ${b.food} 🥫 set aside, half if dead. ${b.until - dayOf(s)} days left.</small></p>${s.hunterJob?.bounty === b.id ? '' : `<div class="row"><button class="btn" data-action="bounty" data-id="${b.id}" data-alive="1" ${team.length && !s.trip ? '' : 'disabled'}>Send your own people</button></div>`}`;
    const left = b.until - dayOf(s);
    const by = FACTIONS[b.by].name;
    const pay = `${b.food} 🥫${b.ammo ? ` ${b.ammo} 🎯` : ''} alive, half dead`;
    const here = wantedHere(s, b);
    const btns = b.kind === 'you' ? ''
      : here ? `<button class="btn" data-action="bounty" data-id="${b.id}" data-alive="1">Hand over ${here.name}</button>`
      : `<button class="btn" data-action="bounty" data-id="${b.id}" data-alive="1" ${team.length && !s.trip ? '' : 'disabled'}>Bring them in</button><button class="btn" data-action="bounty" data-id="${b.id}" data-alive="0" ${team.length && !s.trip ? '' : 'disabled'}>Kill them</button>`;
    return `<p>${b.kind === 'you' ? '<span class="bad">' : ''}🎯 <b>${b.who}</b>${b.kind === 'you' ? '</span>' : ''} <small class="hint">wanted by ${by}: ${pay}. ${left} days left.${b.hard > 0.5 ? ' They know they\'re hunted.' : ''}</small></p>${btns ? `<div class="row wrap">${btns}</div>` : ''}`;
  });
  return `<h3>Prices on heads</h3>${yoursHtml(s)}${rows.join('')}${team.length ? `<p class="hint">${team.map((v) => v.name).join(' and ')} would go. Alive pays more and is harder.</p>` : ''}`;
}

// ---------- Your own bounties, and traitors who got away (step 21e) ----------

export const YOURS = {
  PRICES: [30, 60], // food, set aside until it's paid
  HUNTER: 0.08, // a day: a bounty hunter comes to your gate offering to take it
  ADVANCE: 0.25, // of the price, up front
  CON: 0.25, // takes the advance and vanishes
  FAKE: 0.12, // brings the wrong body
  SPOT: 0.5, // a scout at home spots the fake
  FRIEND: 0.03, // a day: a friendly faction takes it on as a favour
  GANG: 0.03, // a day, for 60 or more: a gang takes it
  SHELTER: 0.03, // a day: the target goes to a faction that doesn't like you
  RETURN: 0.02, // a day, after 15: a traitor turns up again
};

export interface HunterJob { bounty: number; name: string; con: boolean; fake: boolean; due?: number; by?: FactionId | GangId }

/** Who you could put a price on. */
export function targets(s: GameState): { kind: TargetKind; ref: string; who: string; note: string }[] {
  const out: { kind: TargetKind; ref: string; who: string; note: string }[] = [];
  for (const t of s.traitors ?? []) if (!t.done) out.push({ kind: 'traitor', ref: t.name, who: t.name, note: `${t.what}${t.seen ? `; ${FACTIONS[t.seen as FactionId]?.name ?? t.seen} have them` : ''}` });
  const g = gangs(s);
  for (const id of ['dogs', 'chainmen'] as GangId[]) if (!g[id].gone && !g[id].headless && g[id].known) out.push({ kind: 'gang', ref: id, who: GANGS[id].leader.replace(/^a man called /, ''), note: `leads ${GANGS[id].name}` });
  const w = wolves(s);
  for (const id of w.met) if (!w.taken?.includes(id) && !s.survivors.some((v) => v.name === WOLVES[id].name)) out.push({ kind: 'wolf', ref: id, who: WOLVES[id].name, note: 'out on the roads' });
  for (const id of FACTION_IDS) {
    const kp = keyPeople(s)[id];
    if (s.factions[id].met && !s.factions[id].gone && !kp.name.startsWith('nobody') && kp.held === undefined) out.push({ kind: 'leader', ref: id, who: kp.name, note: `leads ${FACTIONS[id].name}: close to declaring war` });
  }
  return out.filter((x) => !has(s, x.kind, x.ref));
}

export function postYours(s: GameState, kind: TargetKind, ref: string, food: number, log: Log): void {
  const t = targets(s).find((x) => x.kind === kind && x.ref === ref);
  if (!t || s.res.food < food) return;
  s.res.food -= food; // set aside until it's paid
  const before = list(s).length;
  post(s, { who: t.who, kind, ref, by: 'you', food, ammo: 0, hard: kind === 'leader' ? 0.75 : kind === 'traitor' ? 0.25 : 0.4 }, log);
  if (list(s).length === before) { s.res.food += food; return; }
  if (kind === 'leader') {
    moodChange(s, ref as FactionId, -30, null, false);
    if (moodOf(s.factions[ref as FactionId].score) === 'Friendly') deed(s, `You put a price on ${t.who}, who leads people who trusted you.`, -5);
  }
  if (kind === 'traitor') deed(s, `You put a price on ${t.who}, who betrayed you.`, 0, 3);
  const radio = s.buildings.some((b) => b.built && b.type === 'radio' && b.workers.length > 0);
  log(`🎯 Word goes out${radio ? ' on the radio' : ' with the traders'}: ${food} food for ${t.who}, alive, half that dead. The food is set aside until it's paid.`);
}

const traitorOf = (s: GameState, name: string) => (s.traitors ?? []).find((t) => t.name === name && !t.done);

/** Paid out: from what you set aside. Brought in alive, a traitor waits for your judgement. */
function settle(s: GameState, b: Bounty, alive: boolean, who: string, keep: boolean, log: Log): void {
  drop(s, b);
  const pay = alive ? b.food : Math.floor(b.food / 2);
  s.res.food += b.food - pay; // the rest comes back
  if (keep) s.res.food += pay; // your own people did it: you keep it
  if (b.kind === 'traitor') {
    const t = traitorOf(s, b.ref);
    if (t) {
      t.done = true;
      if (alive) s.judge = t.name;
    }
    log(alive ? `🎯 ${who} brought ${b.who} to your gate in ropes. Your people gather to see what you'll do.` : `🎯 ${who} brought proof: ${b.who} is dead.`);
    return;
  }
  log(`🎯 ${who} ${alive ? `brought ${b.who} in alive` : `came back with proof that ${b.who} is dead`}.`);
  if (b.kind === 'gang') {
    const g = gangs(s)[b.ref as GangId];
    g.headless = true;
    g.people = Math.floor(g.people * 0.6);
  } else if (b.kind === 'wolf') (wolves(s).taken ??= []).push(b.ref as WolfId);
  else if (b.kind === 'leader') leaderDies(s, b.ref as FactionId, 'you', log);
}

/** One of your bounties, once a day. */
function yourBountyDay(s: GameState, b: Bounty, log: Log): void {
  const day = dayOf(s);
  if (closedTarget(s, b) || day > b.until) {
    s.res.food += b.food;
    drop(s, b);
    if (day > b.until) log(`🎯 Nobody collected the price on ${b.who}. The ${b.food} food comes back to your stores.`);
    return;
  }
  const job = s.hunterJob?.bounty === b.id ? s.hunterJob : undefined;
  if (job?.due !== undefined && day >= job.due) {
    s.hunterJob = undefined;
    const by = job.by ? (FACTIONS[job.by as FactionId]?.name ?? GANGS[job.by as GangId].name) : job.name;
    if (job.con) { log(`🎯 ${job.name} took your advance and was never seen again. The price on ${b.who} still stands.`); return; }
    if (job.fake) {
      const scout = s.survivors.some((v) => !v.away && v.skill === 'scout');
      if (scout && Math.random() < YOURS.SPOT) { log(`🎯 ${job.name} brought a body, but your scout looked twice: it isn't ${b.who}. You ran them off. The price still stands.`); return; }
      drop(s, b);
      s.res.food += b.food - Math.floor(b.food / 2);
      const t = b.kind === 'traitor' ? traitorOf(s, b.ref) : undefined;
      if (t) t.seen = 'alive'; // still out there
      log(`🎯 ${job.name} brought proof that ${b.who} is dead, and took the price.`);
      return;
    }
    settle(s, b, Math.random() < 0.55, by, false, log);
    return;
  }
  if (job) return;
  // Someone offers to take it
  if (!s.hunterOffer && Math.random() < YOURS.HUNTER) {
    const names = ['Cass Blackwood', 'Hector Vale', 'Ma Tilley', 'the Okafor brothers', 'Silent Jo', 'Rook'];
    s.hunterOffer = { bounty: b.id, name: names[Math.floor(Math.random() * names.length)], con: Math.random() < YOURS.CON, fake: Math.random() < YOURS.FAKE };
    log(`🎯 A bounty hunter at your gate, ${s.hunterOffer.name}, has heard of the price on ${b.who}. They'll take it for an advance. (Contacts)`);
    return;
  }
  // A friendly faction takes it as a favour, or a gang for the food
  const friend = FACTION_IDS.find((id) => !s.factions[id].gone && ['Friendly', 'Allied'].includes(moodOf(s.factions[id].score)) && !(b.kind === 'leader' && b.ref === id));
  if (friend && Math.random() < YOURS.FRIEND) {
    s.hunterJob = { bounty: b.id, name: FACTIONS[friend].name, con: false, fake: false, due: day + 3, by: friend };
    log(`🎯 ${FACTIONS[friend].name} send word: they'll go after ${b.who} for you.`);
    return;
  }
  const g = gangs(s).dogs;
  if (b.food >= 60 && !g.gone && Math.random() < YOURS.GANG && b.ref !== 'dogs') {
    s.hunterJob = { bounty: b.id, name: "Royce's Dogs", con: false, fake: Math.random() < 0.2, due: day + 4, by: 'dogs' };
    log(`🐕 Royce's Dogs have taken an interest in the price on ${b.who}. They don't care who it is.`);
    return;
  }
  // The target hears, and hides with someone who doesn't like you
  if (b.kind === 'traitor' && Math.random() < YOURS.SHELTER) {
    const t = traitorOf(s, b.ref);
    const host = FACTION_IDS.find((id) => !s.factions[id].gone && ['Hostile', 'Wary'].includes(moodOf(s.factions[id].score)));
    if (t && host && !t.seen) {
      t.seen = host;
      b.hard = Math.min(0.9, b.hard + 0.2);
      newsOf(s, `${b.who} has turned up at ${FACTIONS[host].name}'s, and they're keeping them.`, log, host);
    }
  }
}

export function hireHunter(s: GameState, yes: boolean, log: Log): void {
  const o = s.hunterOffer;
  s.hunterOffer = undefined;
  if (!o) return;
  const b = list(s).find((x) => x.id === o.bounty);
  if (!b || !yes) { if (o) log(`🎯 ${o.name} shrugs and walks off.`); return; }
  const adv = Math.round(b.food * YOURS.ADVANCE);
  b.food -= adv; // paid out of what you set aside
  s.hunterJob = { ...o, due: dayOf(s) + 3 + Math.floor(Math.random() * 4) };
  log(`🎯 You paid ${o.name} ${adv} food up front. They'll be back in a few days, or they won't.`);
}

/** Ask the faction sheltering a traitor to hand them over. */
export function demandBack(s: GameState, name: string, log: Log): void {
  const t = traitorOf(s, name);
  const f = t?.seen as FactionId | undefined;
  if (!t || !f || !FACTIONS[f]) return;
  const m = moodOf(s.factions[f].score);
  if (m !== 'Hostile' && Math.random() < (m === 'Wary' ? 0.3 : 0.6)) {
    t.done = true;
    s.judge = t.name;
    const b = list(s).find((x) => x.kind === 'traitor' && x.ref === name);
    if (b) { s.res.food += b.food; drop(s, b); }
    log(`${FACTIONS[f].icon} ${FACTIONS[f].name} walked ${t.name} to your gate. They want nothing more to do with it.`);
  } else {
    moodChange(s, f, -10, null, false);
    log(`${FACTIONS[f].icon} ${FACTIONS[f].name} say ${t.name} stays with them, and don't like being asked.`);
  }
}

/** A traitor at your gate in ropes: forgive, send away, or execute. Your people watch. */
export function judge(s: GameState, how: 'forgive' | 'exile' | 'execute', log: Log): void {
  const t = (s.traitors ?? []).find((x) => x.name === s.judge);
  s.judge = undefined;
  if (!t) return;
  const v = t.v;
  if (how === 'forgive') {
    v.morale = 40;
    v.away = false;
    v.injury = Math.max(v.injury, 2);
    delete v.spy;
    s.survivors.push(v);
    deed(s, `You forgave ${v.name}, who ${t.what}, and took them back.`, 5);
    log(`🤝 You cut ${v.name}'s ropes and gave them a bowl of soup. Some of your people look away; some nod.`);
  } else if (how === 'exile') {
    deed(s, `You sent ${v.name} away for good.`, 1, 2);
    log(`🚪 You sent ${v.name} away with the clothes on their back. Nobody follows them to the road.`);
  } else {
    moraleAll(s, -6);
    deed(s, `You had ${v.name}, who ${t.what}, executed at your gate.`, -4, 8);
    log(`⚖ It was over quickly. Your people went back to work without talking.`);
  }
}

/** Traitors nobody caught turn up again: in a gang, with a faction, or begging at your gate. */
export function traitorsDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  for (const t of s.traitors ?? []) {
    if (t.done || day - t.day < 15 || has(s, 'traitor', t.name) || Math.random() >= YOURS.RETURN) continue;
    const roll = Math.random();
    const g = gangs(s).dogs.gone ? gangs(s).chainmen : gangs(s).dogs;
    if (roll < 0.35 && !g.gone) {
      g.people++;
      t.seen = 'a gang';
      log(`👁 Someone saw ${t.name}, who ${t.what}, riding with ${g === gangs(s).dogs ? "Royce's Dogs" : 'the Chainmen'} now.`);
    } else if (roll < 0.65) {
      const f = FACTION_IDS.find((id) => !s.factions[id].gone && s.factions[id].met);
      if (f) { t.seen = f; log(`👁 ${t.name}, who ${t.what}, stands guard for ${FACTIONS[f].name} now. They looked away when your people passed.`); }
    } else if (!s.stranger && !s.event) {
      t.done = true;
      t.v.morale = 30;
      delete t.v.spy;
      s.stranger = { v: t.v, how: `came back, thin and ashamed (they ${t.what})` };
    }
  }
}

/** Your side of the board: hunters at the gate, traitors to judge, people to put a price on. */
export function yoursHtml(s: GameState): string {
  const parts: string[] = [];
  const j = (s.traitors ?? []).find((x) => x.name === s.judge);
  if (j) parts.push(`<p class="warn">⚖ <b>${j.name}</b>, who ${j.what}, is at your gate in ropes. Your people are watching.</p>
    <div class="row wrap"><button class="btn" data-action="judge" data-how="forgive">Forgive them</button><button class="btn" data-action="judge" data-how="exile">Send them away</button><button class="btn" data-action="judge" data-how="execute">Execute them</button></div>`);
  const o = s.hunterOffer;
  const ob = o && list(s).find((x) => x.id === o.bounty);
  if (o && ob) parts.push(`<p>🎯 <b>${o.name}</b>, a bounty hunter, will go after ${ob.who} for ${Math.round(ob.food * YOURS.ADVANCE)} food up front, out of the price. Some are good. Some take the advance and vanish.</p>
    <div class="row"><button class="btn" data-action="hunter" data-yes="1">Hire them</button><button class="btn" data-action="hunter" data-yes="0">Send them off</button></div>`);
  if (s.hunterJob?.due !== undefined) parts.push(`<p class="hint">🎯 ${s.hunterJob.name} ${s.hunterJob.by && FACTIONS[s.hunterJob.by as FactionId] ? 'are' : 'is'} out after ${list(s).find((x) => x.id === s.hunterJob!.bounty)?.who ?? 'someone'}.</p>`);
  for (const b of list(s).filter((x) => x.by === 'you')) {
    const t = b.kind === 'traitor' ? traitorOf(s, b.ref) : undefined;
    const host = t?.seen && FACTIONS[t.seen as FactionId] ? (t.seen as FactionId) : null;
    if (host) parts.push(`<p class="hint">${FACTIONS[host].icon} ${FACTIONS[host].name} are keeping ${b.who}.</p><div class="row"><button class="btn" data-action="demand-back" data-who="${b.who}">Demand them back</button></div>`);
  }
  const can = targets(s);
  if (can.length) parts.push(`<details><summary>🎯 Put a price on someone</summary>${can.map((x) => `<p>${x.who} <small class="hint">(${x.note})</small></p>
    <div class="row">${YOURS.PRICES.map((p) => `<button class="btn" data-action="post-bounty" data-kind="${x.kind}" data-ref="${x.ref}" data-food="${p}" ${s.res.food >= p ? '' : 'disabled'}>${p} 🥫</button>`).join('')}</div>`).join('')}</details>`);
  return parts.join('');
}
