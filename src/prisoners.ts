// Prisoners, theirs and yours (section 14.14, step 22c). Instead of killing every raider, take
// them alive: a beaten fighter who drops their weapon, a thief caught at night. Question them,
// trade them back, put them to work or let them go. They need a bed and food, and they try to
// escape. The factions take prisoners too: someone who fell in a fight with them may be alive
// in their cell, waiting to be traded or broken out.

import type { GameState, Survivor } from './state';
import { totalBeds } from './state';
import { FACTIONS, type FactionId, type Log, heldBy, moodChange, moodOf, nameIn, newsOf } from './factions';
import { cityZone, the } from './city';
import { reveal } from './fog';
import { dayOf } from './weather';
import { deed } from './reputation';
import { W, moraleAll } from './wellbeing';
import { bury } from './history';
import { GANGS, type GangId, gangs } from './gangs';
import { maybeCarrying } from './sickness';
import { preachPrisonerButton } from './spread';
import { DARK, buyer, darkAct, walk } from './dark';

export interface Prisoner {
  name: string;
  from: FactionId | GangId;
  since: number; // day
  asked?: boolean; // questioned
  working?: boolean;
  preached?: boolean; // you've told them what you believe (spread.ts)
  sick?: number; // feverish until this day: it can spread from them (sickness.ts)
}

export interface Held { v: Survivor; by: FactionId; since: number }

export const PRISON = {
  TAKE: 0.45, // after a fight with their people: one of the downed is only wounded
  THIEF: 0.35, // a gang raid driven off: one caught
  CAUGHT: 0.35, // one of yours who falls fighting a faction is taken alive instead
  EAT: 2, // food a day each
  ESCAPE: 0.05, // a day
  GUARDED: 0.025, // less, with three fit people at home
  WORK_ESCAPE: 0.04, // more, when they're out working
  WORK: 3, // materials a day
  TRADE: 15, // food their side pays to get them back
  RANSOM: 20, // food you pay for one of yours
  RESCUE: 0.45,
  FRIEND_BACK: 0.3, // let go: they may come back as a friend
  HARM: 0.04, // a day, held by a faction that hates you: they don't make it
};

const NAMES = ['Rudd', 'Tamsin', 'Kofi', 'Brannigan', 'Lio', 'Petra', 'Sully', 'Marek', 'Yusuf', 'Gwen', 'Dov', 'Ines'];
const nameOf = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const isGang = (from: string): from is GangId => !!GANGS[from as GangId];
const whoOf = (from: FactionId | GangId, capital = false) => (isGang(from) ? GANGS[from].name : FACTIONS[from].name).replace(/^The /, capital ? 'The ' : 'the ');

export const prisoners = (s: GameState) => (s.prisoners ??= []);
const roomFor = (s: GameState) => totalBeds(s) > s.survivors.length + prisoners(s).length;

/** One of theirs, alive and disarmed, in your keeping. */
export function takePrisoner(s: GameState, from: FactionId | GangId, chance: number, log: Log): void {
  if (Math.random() >= chance || !roomFor(s)) return;
  const p: Prisoner = { name: nameOf(), from, since: dayOf(s), sick: maybeCarrying(s) ? dayOf(s) + 5 : undefined };
  prisoners(s).push(p);
  log(`⛓ One of ${whoOf(from)}, ${p.name}, dropped their weapon and put their hands up. They're tied up at your base now. (Contacts)`);
}

/** One of yours who fell fighting a faction: sometimes alive, in their cell. */
export function maybeCaught(s: GameState, v: Survivor, by: FactionId, log: Log): boolean {
  if (Math.random() >= PRISON.CAUGHT || s.factions[by].gone) return false;
  (s.heldBy ??= []).push({ v, by, since: dayOf(s) });
  v.injury = Math.max(v.injury, 6);
  v.away = true;
  log(`⛓ ${v.name} went down, but ${FACTIONS[by].name} dragged them off alive. They're in their cell. (Contacts)`);
  return true;
}

/** Once a day: prisoners eat and try to escape; yours in their cells wait. */
export function prisonersDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  const guards = s.survivors.filter((v) => !v.away && v.injury < 3).length >= 3;
  for (const p of [...prisoners(s)]) {
    s.res.food = Math.max(0, s.res.food - PRISON.EAT);
    if (p.working) s.res.materials += PRISON.WORK;
    const esc = (guards ? PRISON.GUARDED : PRISON.ESCAPE) + (p.working ? PRISON.WORK_ESCAPE : 0) + (s.res.food <= 0 ? 0.05 : 0);
    if (Math.random() < esc) {
      s.prisoners = prisoners(s).filter((x) => x !== p);
      const took = Math.min(6, Math.floor(s.res.food * 0.05));
      s.res.food -= took;
      if (!isGang(p.from)) s.factions[p.from].knows = s.time + 72; // they tell what they saw
      log(`⛓ ${p.name} slipped their ropes in the night and got away${took ? ` with ${took} food` : ''}. ${whoOf(p.from, true)} will know everything they saw here.`);
    }
  }
  // Freed prisoners who come back as friends
  for (const f of [...(s.freed ?? [])]) {
    if (day < f.day || s.event || s.factions[f.from]?.gone) continue;
    s.freed = (s.freed ?? []).filter((x) => x !== f);
    s.event = { faction: f.from, kind: 'defector', where: 'at your gate', name: f.name };
  }
  // Yours in their cells
  for (const h of [...(s.heldBy ?? [])]) {
    const f = s.factions[h.by];
    const m = moodOf(f.score);
    if (f.gone || m === 'Friendly' || m === 'Allied') {
      release(s, h);
      log(`⛓ ${nameIn(h.by, true)} let ${h.v.name} go${f.gone ? ': there was nobody left to keep them' : ', as a sign of goodwill'}. They're home.`);
    } else if (m === 'Hostile' && day - h.since > 6 && Math.random() < PRISON.HARM) {
      s.heldBy = (s.heldBy ?? []).filter((x) => x !== h);
      bury(s, h.v.name, 'died in a faction\'s cell');
      moraleAll(s, W.FRIEND_FELL);
      newsOf(s, `${h.v.name}, held by ${nameIn(h.by)}, is dead. Nobody will say how.`, log, h.by);
    }
  }
}

function release(s: GameState, h: Held): void {
  s.heldBy = (s.heldBy ?? []).filter((x) => x !== h);
  h.v.away = false;
  s.survivors.push(h.v);
  moraleAll(s, W.JOINED);
}

// ---------- What you can do ----------

export function prisonerAction(s: GameState, i: number, what: 'ask' | 'trade' | 'work' | 'free' | 'sell', log: Log): void {
  const p = prisoners(s)[i];
  if (!p) return;
  const from = p.from;
  if (what === 'sell') {
    const b = buyer(s);
    if (!b) return;
    s.prisoners = prisoners(s).filter((x) => x !== p);
    const bf = s.factions[b];
    const food = Math.min(DARK.SELL_FOOD, Math.floor(bf.stock.food * 0.3));
    const ammo = Math.min(DARK.SELL_AMMO, Math.floor(bf.stock.ammo * 0.3));
    bf.stock.food -= food;
    bf.stock.ammo -= ammo;
    bf.people++;
    s.res.food += food;
    s.res.ammo += ammo;
    log(`⛓ ${nameIn(b, true)} paid ${food} food and ${ammo} ammo for ${p.name}, and led them away on a rope.`);
    if (!isGang(from) && from !== b && !s.factions[from].gone) moodChange(s, from, -12, null, false);
    darkAct(s, 'sell', log, `They sold ${p.name} to ${nameIn(b)}`);
    return;
  }
  if (what === 'ask') {
    if (p.asked) return;
    p.asked = true;
    if (isGang(from)) {
      const g = gangs(s)[from];
      if (g.at && !g.gone) {
        g.known = true;
        log(`⛓ ${p.name} talked: ${whoOf(from, true)} hide out at ${the(cityZone(g.at)!.name)}, about ${g.people} of them.`);
      } else log(`⛓ ${p.name} doesn't know where the rest of them went.`);
      return;
    }
    const f = s.factions[from];
    f.knowLikes = true;
    f.knowRivals = true;
    const home = cityZone(FACTIONS[from].home);
    if (home) reveal(s, home, 1.6);
    for (const z of heldBy(s, from)) { const c = cityZone(z); if (c) reveal(s, c, 1); }
    log(`⛓ ${p.name} talked, after a while: ${nameIn(from, true)} have about ${Math.round(f.stock.food / 10) * 10} food and ${Math.round(f.stock.ammo / 5) * 5} rounds, and the places they hold are on your map now. What they like and hate is in their page.`);
  } else if (what === 'trade') {
    s.prisoners = prisoners(s).filter((x) => x !== p);
    if (isGang(from)) {
      const g = gangs(s)[from];
      const pay = Math.min(10, Math.floor(g.stash));
      g.stash -= pay;
      g.people++;
      s.res.food += pay;
      log(`⛓ ${whoOf(from, true)} left ${pay} food at the crossroads, and ${p.name} walked to it.`);
    } else {
      const f = s.factions[from];
      const pay = Math.min(PRISON.TRADE, Math.floor(f.stock.food * 0.2));
      f.stock.food -= pay;
      f.people++;
      s.res.food += pay;
      moodChange(s, from, 5, null, false);
      log(`⛓ ${nameIn(from, true)} paid ${pay} food and took ${p.name} home.`);
    }
  } else if (what === 'work') {
    p.working = !p.working;
    if (p.working) {
      darkAct(s, 'chains', log, `They work a prisoner, ${p.name}, in chains`);
      log(`⛓ ${p.name} hauls scrap in the yard now, roped at the ankle. More chance they run.`);
    }
  } else {
    s.prisoners = prisoners(s).filter((x) => x !== p);
    if (isGang(from)) {
      gangs(s)[from].people++;
      log(`⛓ You cut ${p.name} loose. They looked at you a long time, then went.`);
      return;
    }
    s.factions[from].people++;
    moodChange(s, from, 8, null, false);
    deed(s, `You let ${p.name} of ${nameIn(from)} go home.`, 3);
    walk(s, 'mercy');
    if (Math.random() < PRISON.FRIEND_BACK) (s.freed ??= []).push({ name: p.name, from, day: dayOf(s) + 5 + Math.floor(Math.random() * 10) });
    log(`⛓ You let ${p.name} go home to ${nameIn(from)}. They said they won't forget it.`);
  }
}

export function heldAction(s: GameState, i: number, what: 'pay' | 'rescue', log: Log): void {
  const h = (s.heldBy ?? [])[i];
  if (!h) return;
  if (what === 'pay') {
    if (s.res.food < PRISON.RANSOM || moodOf(s.factions[h.by].score) === 'Hostile') return;
    s.res.food -= PRISON.RANSOM;
    s.factions[h.by].stock.food += PRISON.RANSOM;
    release(s, h);
    log(`⛓ You paid ${PRISON.RANSOM} food. ${nameIn(h.by, true)} walked ${h.v.name} to your gate.`);
    return;
  }
  const team = s.survivors.filter((v) => !v.away && v.injury < 3 && !v.hired).slice(0, 2);
  if (team.length < 2 || s.trip) return;
  if (Math.random() < PRISON.RESCUE + (team.some((v) => v.skill === 'scout') ? 0.1 : 0)) {
    release(s, h);
    moodChange(s, h.by, -15, null, false);
    deed(s, `Your people broke ${h.v.name} out of ${nameIn(h.by)}'s cell.`, 1, 5);
    log(`⛓ ${team.map((v) => v.name).join(' and ')} went in at night and came back with ${h.v.name}.`);
  } else {
    for (const v of team) v.injury += 3;
    moodChange(s, h.by, -10, null, false);
    log(`⛓ The break-out went wrong. ${team.map((v) => v.name).join(' and ')} came home hurt, without ${h.v.name}.`);
  }
}

/** Prisoners in Contacts. */
export function prisonersHtml(s: GameState): string {
  const mine = prisoners(s);
  const held = s.heldBy ?? [];
  if (!mine.length && !held.length) return '';
  const rows = mine.map((p, i) => `<p>⛓ <b>${p.name}</b> <small class="hint">of ${whoOf(p.from)}, held ${dayOf(s) - p.since} days${p.working ? ', working' : ''}${(p.sick ?? 0) > dayOf(s) ? ', feverish' : ''}. Eats ${PRISON.EAT} food a day; may try to run.</small></p>
    <div class="row wrap">
      <button class="btn" data-action="prisoner" data-i="${i}" data-what="ask" ${p.asked ? 'disabled' : ''}>Question them</button>
      <button class="btn" data-action="prisoner" data-i="${i}" data-what="trade">Trade them back</button>
      <button class="btn" data-action="prisoner" data-i="${i}" data-what="work">${p.working ? 'Stop the work' : 'Put them to work'}</button>
      <button class="btn" data-action="prisoner" data-i="${i}" data-what="free">Let them go</button>
      ${preachPrisonerButton(s, i)}
      ${buyer(s) ? `<button class="btn" data-action="prisoner" data-i="${i}" data-what="sell">Sell them to ${nameIn(buyer(s)!)}</button>` : ''}
    </div>`);
  const theirs = held.map((h, i) => `<p class="warn">⛓ <b>${h.v.name}</b> <small>is held by ${nameIn(h.by)}, ${dayOf(s) - h.since} days now.</small></p>
    <div class="row"><button class="btn" data-action="held" data-i="${i}" data-what="pay" ${s.res.food >= PRISON.RANSOM && moodOf(s.factions[h.by].score) !== 'Hostile' ? '' : 'disabled'}>Pay for them (${PRISON.RANSOM} 🥫)</button><button class="btn" data-action="held" data-i="${i}" data-what="rescue" ${!s.trip ? '' : 'disabled'}>Break them out</button></div>`);
  return `<h3>Prisoners</h3>${rows.join('')}${theirs.join('')}`;
}
