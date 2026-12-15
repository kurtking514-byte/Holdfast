// Spreading your Creed, and your own group splitting (section 14.15, step 23d). Preach to a
// prisoner, a camp, or send someone to a faction, and some come round to what you believe. The
// factions preach to your people too. And a group that holds two beliefs that pull against each
// other, unhappy enough, can split: part of it walks out under someone of their own, takes its
// share of the stores, and starts a faction of its own, with the old quarrel going with them.

import type { GameState, Survivor } from './state';
import { makeSurvivor, totalBeds } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, applyNames, moodChange, moodOf, nameIn } from './factions';
import { CITY, SITE_POS, newRecord, the } from './city';
import { dayOf } from './weather';
import { W, moraleAll } from './wellbeing';
import { PATH_IDS, FACTION_CREED, holds } from './dark';
import { PATHS, mainPath } from './creed';
import { CAMPS, type CampId, camps } from './camps';
import { prisoners } from './prisoners';

export const SPREAD = {
  PRISONER: 0.4, // a prisoner won over
  PRISONER_SAME: 0.3, // more if their faction already believes it
  CAMP: 0.5, // a camp listens: trust up
  CAMP_TRUST: 12,
  FACTION: 0.3, // someone at the faction starts to doubt, and comes to you
  FACTION_ANGRY: 0.2, // they don't like being preached at
  FACTION_DAYS: 10, // between visits to one faction
  THEIRS: 0.008, // a day, each faction: one of your low people is won over by a faction and leaves for them
  SPLIT: 0.02, // a day, with a clash and low morale
  SPLIT_MORALE: 40,
  SPLIT_MIN: 10, // people, before a split can happen
};

const held = (s: GameState) => PATH_IDS.some((p) => holds(s, p));

// ---------- Preaching ----------

export function preachPrisoner(s: GameState, i: number, log: Log): void {
  const p = prisoners(s)[i];
  const main = mainPath(s);
  if (!p || p.preached || !main) return;
  p.preached = true;
  const same = !!FACTIONS[p.from as FactionId] && FACTION_CREED[p.from as FactionId] === main;
  if (Math.random() < SPREAD.PRISONER + (same ? SPREAD.PRISONER_SAME : 0) && totalBeds(s) > s.survivors.length) {
    s.prisoners = prisoners(s).filter((x) => x !== p);
    const v = joinAs(s, p.name);
    log(`📜 ${p.name} listened, night after night. In the end they asked to stay, as one of you. ${v.name} sleeps in a bunk now, not in ropes.`);
  } else log(`📜 ${p.name} listened, and said nothing. Maybe later.`);
}

/** A newcomer won over by what you believe. */
function joinAs(s: GameState, name: string): Survivor {
  const nv = makeSurvivor(s);
  nv.name = name;
  s.survivors.push(nv);
  moraleAll(s, W.JOINED);
  return nv;
}

export function preachCamp(s: GameState, id: CampId, log: Log): void {
  const c = camps(s)[id];
  const main = mainPath(s);
  if (c.gone || !main || (c.preached ?? -99) > dayOf(s) - 5) return;
  c.preached = dayOf(s);
  if (Math.random() < SPREAD.CAMP * (main === 'mercy' ? 1.3 : 1)) {
    c.trust = Math.min(100, c.trust + SPREAD.CAMP_TRUST);
    log(`📜 ${CAMPS[id].name.replace(/^the /, 'The ')} listened to what you believe, and nodded along. They trust you more.`);
  } else {
    c.trust = Math.max(0, c.trust - 4);
    log(`📜 ${CAMPS[id].name.replace(/^the /, 'The ')} heard you out, then asked you to go.`);
  }
}

export const canPreachTo = (s: GameState, id: FactionId) => held(s) && s.factions[id].met && !s.factions[id].gone && moodOf(s.factions[id].score) !== 'Hostile' && (s.factions[id].preached ?? -99) <= dayOf(s) - SPREAD.FACTION_DAYS;

export function preachFaction(s: GameState, id: FactionId, log: Log): void {
  if (!canPreachTo(s, id)) return;
  const f = s.factions[id];
  const main = mainPath(s)!;
  f.preached = dayOf(s);
  if (FACTION_CREED[id] === main) {
    moodChange(s, id, 4, null, false);
    log(`📜 Your people talked with ${nameIn(id)} about what you both believe. They liked hearing it.`);
    return;
  }
  const roll = Math.random();
  if (roll < SPREAD.FACTION) {
    (s.freed ??= []).push({ name: makeSurvivor(s).name, from: id, day: dayOf(s) + 2 + Math.floor(Math.random() * 5) });
    log(`📜 Your people talked about ${PATHS[main].name} at ${nameIn(id)}'s gate. Most laughed. One of them didn't, and kept asking questions.`);
  } else if (roll < SPREAD.FACTION + SPREAD.FACTION_ANGRY) {
    moodChange(s, id, -6, null, false);
    log(`📜 ${nameIn(id, true)} ran your preacher off with stones. "We know what we believe."`);
  } else log(`📜 ${nameIn(id, true)} heard your people out, politely, and nothing came of it.`);
}

// ---------- Their preaching, and your group splitting ----------

export function spreadDay(s: GameState, log: Log): void {
  const main = mainPath(s);
  // The factions preach to your people: one who's unhappy may be won over
  const low = s.survivors.filter((v) => !v.away && v.id !== s.leader && !v.hired && v.morale < W.LOW);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (!low.length || f.gone || !f.met || FACTION_CREED[id] === main || moodOf(f.score) === 'Hostile') continue;
    if (Math.random() >= SPREAD.THEIRS) continue;
    const v = low.splice(Math.floor(Math.random() * low.length), 1)[0];
    s.survivors = s.survivors.filter((x) => x !== v);
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
    f.people++;
    log(`📜 ${v.name} had been going to ${nameIn(id)}'s meetings. Last night they went for good: "They believe in something there."`);
  }
  // A split: two beliefs pulling apart, and people unhappy enough to go
  const clash = holds(s, 'mercy') && PATH_IDS.some((p) => p !== 'mercy' && holds(s, p));
  if (!clash || s.survivors.length < SPREAD.SPLIT_MIN || s.trip) return;
  const avg = s.survivors.reduce((n, v) => n + v.morale, 0) / s.survivors.length;
  if (avg >= SPREAD.SPLIT_MORALE || Math.random() >= SPREAD.SPLIT) return;
  split(s, log);
}

/** Part of your base walks out under someone of their own. */
export function split(s: GameState, log: Log): void {
  const leavers = s.survivors.filter((v) => !v.away && v.id !== s.leader && !v.hired).sort((a, b) => a.morale - b.morale).slice(0, Math.floor(s.survivors.length / 3));
  if (leavers.length < 3) return;
  const head = leavers[0];
  const share = leavers.length / s.survivors.length;
  const food = Math.floor(s.res.food * share);
  const ammo = Math.floor(s.res.ammo * share);
  s.res.food -= food;
  s.res.ammo -= ammo;
  const ids = new Set(leavers.map((v) => v.id));
  s.survivors = s.survivors.filter((v) => !ids.has(v.id));
  for (const b of s.buildings) b.workers = b.workers.filter((w) => !ids.has(w));
  moraleAll(s, W.FRIEND_FELL);
  const dark = PATH_IDS.find((p) => p !== 'mercy' && holds(s, p));
  const side = `Mercy and ${dark ? PATHS[dark].name : 'the hard way'} under one roof`;
  // They make a faction of their own, if there's room in the city for one more
  const slot = FACTION_IDS.find((f) => s.factions[f].gone && s.factions[f].fell !== undefined);
  const b = SITE_POS[s.site];
  const home = CITY.filter((z) => !z.home && z.site !== s.site && !s.city[z.id]?.claimed && !s.city[z.id]?.holder && !s.outposts?.[z.id])
    .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[2];
  const name = `${head.name}'s people`;
  if (slot && home) {
    const f = s.factions[slot];
    f.reborn = { name, home: home.id, was: 'part of your own group', times: (f.reborn?.times ?? 0) + 1, split: true };
    f.gone = false;
    f.people = leavers.length;
    f.beds = leavers.length + 4;
    f.hungry = 0;
    f.thirsty = 0;
    f.request = null;
    f.stock.food = food;
    f.stock.ammo = ammo;
    f.stock.materials = 10;
    f.temper = 1.1;
    f.score = -20; // the old quarrel goes with them
    f.met = true;
    const r = (s.city[home.id] ??= newRecord(s.seed, home));
    r.holder = slot;
    r.guards = 2;
    r.undead = 0;
    applyNames(s);
    log(`📜 It came to a head: ${leavers.length} of your people, with ${head.name} in front, walked out with ${food} food and ${ammo} ammo, their share. They couldn't live with ${side} any more. They've moved into ${the(home.name)} and call themselves ${name}.`);
  } else {
    log(`📜 It came to a head: ${leavers.length} of your people, with ${head.name} in front, walked out with ${food} food and ${ammo} ammo, their share. They couldn't live with ${side} any more. Nobody knows where they went.`);
  }
}

// ---------- On the sheets ----------

export const preachPrisonerButton = (s: GameState, i: number) => {
  const p = prisoners(s)[i];
  return mainPath(s) && p && !p.preached ? `<button class="btn" data-action="preach" data-to="prisoner" data-i="${i}">📜 Preach to them</button>` : '';
};
export const preachCampButton = (s: GameState, id: CampId) => (mainPath(s) && !camps(s)[id].gone ? `<button class="btn" data-action="preach" data-to="camp" data-camp="${id}" ${(camps(s)[id].preached ?? -99) > dayOf(s) - 5 ? 'disabled' : ''}>📜 Tell them what you believe</button>` : '');
export const preachFactionButton = (s: GameState, id: FactionId) => (held(s) && s.factions[id].met && !s.factions[id].gone
  ? `<div class="row"><button class="btn" data-action="preach" data-to="faction" data-faction="${id}" ${canPreachTo(s, id) ? '' : 'disabled'}>📜 Send someone to preach</button></div>` : '');
