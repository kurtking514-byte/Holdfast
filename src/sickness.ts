// Sickness that spreads (section 14.14, step 22e). A fever starts from going without water, a
// cold winter with no fire, or a base packed tighter than its beds. It spreads between people who
// live close, and it moves between places with travellers, strangers and prisoners. It hits the
// factions too. Medics, the Clinic, a claimed Pharmacy and a friendly Mercy Ward matter much more.
// Your choices: put up a sick tent to keep the sick apart, turn sick strangers away, help a
// faction that's sick, or not.

import type { GameState, Survivor } from './state';
import { totalBeds } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, moodChange, moodOf, nameIn, newsOf } from './factions';
import { dayOf, seasonOf } from './weather';
import { bury } from './history';
import { W, moraleAll } from './wellbeing';
import { deed } from './reputation';
import { healers } from './creed';
import { walk } from './dark';

export const SICK = {
  DAYS_MIN: 3,
  DAYS_MAX: 6,
  THIRST: 0.12, // a day, someone falls ill when the water's out (they drink anything)
  COLD: 0.05, // a day in winter with no fire burning
  WINTER: 0.012, // a day in winter anyway
  CROWD: 0.04, // a day, more people than beds
  SPREAD: 0.022, // a day: each sick person, to each other person at the base
  TENT: 0.2, // spread with a sick tent up
  TENT_COST: 15, // materials
  DIE: 0.014, // a day, each sick person
  CARRIED: 0.12, // a traveller, stranger or prisoner who's sick, when sickness is about
  FACTION: 0.006, // a day: a faction falls sick on its own (more in winter)
  FACTION_DAYS: 10,
  FACTION_LOSS: 0.12, // a day, a sick faction loses one of its people
  HELP: 15, // food sent to a sick faction
};

export const isSick = (v: Survivor) => (v.sick ?? 0) > 0;
const about = (s: GameState) => seasonOf(s) === 'winter' || FACTION_IDS.some((id) => (s.factions[id].sick ?? 0) > dayOf(s));

/** Someone falls ill. */
export function fallIll(s: GameState, v: Survivor, why: string, log: Log | null): void {
  if (isSick(v)) return;
  v.sick = (SICK.DAYS_MIN + Math.floor(Math.random() * (SICK.DAYS_MAX - SICK.DAYS_MIN + 1))) * 24;
  log?.(`🤒 ${v.name} is down with a fever${why}. They can barely work.${s.sickTent ? '' : ' It may spread.'}`);
}

/** Someone coming in from outside may carry it (travellers, strangers, prisoners). */
export function maybeCarrying(s: GameState): boolean {
  return about(s) && Math.random() < SICK.CARRIED;
}

/** The Clinic and a claimed Pharmacy: how much better the sick do. */
function care(s: GameState): number {
  const clinic = s.buildings.some((b) => b.built && b.type === 'clinic' && b.workers.length);
  const medic = s.survivors.some((v) => !v.away && v.skill === 'medic' && !isSick(v));
  const meds = s.city.pharmacy?.claimed || s.city['sleep-clinic']?.claimed;
  const mercy = !s.factions.mercy.gone && ['Friendly', 'Allied'].includes(moodOf(s.factions.mercy.score));
  return (clinic ? 0.35 : 1) * (medic ? 0.6 : 1) * (meds ? 0.6 : 1) * (mercy ? 0.6 : 1) * healers(s);
}

/** Every hour: the fever runs its course (faster with care). */
export function sicknessTick(s: GameState, dt: number): void {
  const fast = care(s) < 0.5 ? 1.5 : 1;
  for (const v of s.survivors) if (isSick(v)) v.sick = Math.max(0, (v.sick ?? 0) - dt * fast);
}

/** Once a day: who falls ill, who catches it, who doesn't make it; and the factions. */
export function sicknessDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  const home = s.survivors.filter((v) => !v.away);
  const well = home.filter((v) => !isSick(v));
  const pick = () => well[Math.floor(Math.random() * well.length)];
  // How it starts
  if (well.length) {
    const fire = s.buildings.some((b) => b.built && (b.type === 'firebarrel' || b.type === 'kitchen')) && s.res.wood > 0;
    if (s.res.water <= 0 && Math.random() < SICK.THIRST) fallIll(s, pick(), ', from the ditch water they drank', log);
    else if (seasonOf(s) === 'winter' && Math.random() < (fire ? SICK.WINTER : SICK.COLD)) fallIll(s, pick(), fire ? ', a winter cough gone to the chest' : ', from the cold: nothing has been burning at night', log);
    else if (s.survivors.length > totalBeds(s) && Math.random() < SICK.CROWD) fallIll(s, pick(), ', from sleeping packed on the floor', log);
  }
  // It spreads
  const sick = home.filter(isSick);
  const cells = (s.prisoners ?? []).filter((p) => (p.sick ?? 0) > day).length; // a feverish prisoner
  if (sick.length + cells) {
    const p = SICK.SPREAD * (sick.length + cells) * (s.sickTent ? SICK.TENT : 1) * (s.survivors.length > totalBeds(s) ? 1.5 : 1);
    const caught = home.filter((v) => !isSick(v) && Math.random() < p);
    for (const v of caught) fallIll(s, v, '', null);
    if (caught.length) log(`🤒 The fever spread: ${caught.map((v) => v.name).join(', ')} ${caught.length === 1 ? 'has' : 'have'} it now.${s.sickTent ? '' : ' A sick tent would keep the sick apart.'}`);
  }
  // Some don't make it
  for (const v of s.survivors.filter(isSick)) {
    if (Math.random() >= SICK.DIE * care(s) * (v.trait === 'tough' ? 0.5 : 1)) continue;
    s.survivors = s.survivors.filter((x) => x !== v);
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
    bury(s, v.name, 'died of the fever');
    moraleAll(s, W.FRIEND_FELL);
    log(`🤒 ${v.name} died of the fever in the night.`);
  }
  // Better
  for (const v of s.survivors) if (v.sick !== undefined && v.sick <= 0) {
    v.sick = undefined;
    log(`🤒 ${v.name}'s fever broke. They're on their feet again.`);
  }
  // The factions
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone) continue;
    if ((f.sick ?? 0) > day) {
      if (f.people > 2 && Math.random() < SICK.FACTION_LOSS * (id === 'mercy' ? 0.4 : 1)) f.people--;
      continue;
    }
    if (f.sick && f.sick === day) {
      f.sick = 0;
      if (f.met) newsOf(s, `The fever at ${nameIn(id)}'s has passed.`, log, id);
      continue;
    }
    if (Math.random() < SICK.FACTION * (seasonOf(s) === 'winter' ? 2.5 : 1) * (id === 'mercy' ? 0.5 : 1)) factionFalls(s, id, log);
  }
}

/** A faction falls sick: they can't work or fight well, and may close their gates or beg. */
export function factionFalls(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  if (f.gone || (f.sick ?? 0) > dayOf(s)) return;
  f.sick = dayOf(s) + SICK.FACTION_DAYS;
  if (!f.met) return;
  newsOf(s, id === 'mercy' ? 'Mercy Ward have shut the hospital doors: their own are sick now.' : `A fever is going through ${nameIn(id)}. They've closed their gates, and say they need food for the sick.`, log, id);
}

export const factionSick = (s: GameState, id: FactionId) => (s.factions[id].sick ?? 0) > dayOf(s);

/** Sickness work: a sick person works at a third. */
export const sickWork = (v: Survivor) => (isSick(v) ? 0.35 : 1);

// ---------- Choices ----------

export function sickTent(s: GameState, log: Log): void {
  if (s.sickTent) {
    s.sickTent = false;
    log('🤒 You took the sick tent down.');
    return;
  }
  if (s.res.materials < SICK.TENT_COST) return;
  s.res.materials -= SICK.TENT_COST;
  s.sickTent = true;
  log('🤒 A sick tent stands at the edge of the yard. The sick eat and sleep there, apart from everyone else.');
}

export function helpSick(s: GameState, id: FactionId, log: Log): void {
  if (!factionSick(s, id) || s.res.food < SICK.HELP) return;
  s.res.food -= SICK.HELP;
  s.factions[id].stock.food += SICK.HELP;
  s.factions[id].sick = Math.max(dayOf(s) + 1, (s.factions[id].sick ?? 0) - 4); // fed, they get over it sooner
  moodChange(s, id, 10, null, false);
  moodChange(s, 'mercy', 4, null, false);
  deed(s, `You sent food to ${nameIn(id)} while they were sick.`, 3);
  walk(s, 'mercy');
  log(`🤒 You sent ${SICK.HELP} food to ${nameIn(id)} for their sick. They'll remember who came.`);
}

/** Contacts: who's sick, the tent. */
export function sicknessHtml(s: GameState): string {
  const sick = s.survivors.filter(isSick);
  const theirs = FACTION_IDS.filter((id) => s.factions[id].met && factionSick(s, id));
  if (!sick.length && !theirs.length && !s.sickTent) return '';
  const c = care(s);
  return `<h3>Fever</h3>
    ${sick.length ? `<p class="warn">🤒 Sick: ${sick.map((v) => v.name).join(', ')}. ${c < 0.3 ? 'They are well looked after.' : c < 0.7 ? 'They have some care.' : 'Without a Clinic or a medic, some may not make it.'}</p>` : ''}
    <div class="row"><button class="btn" data-action="sick-tent" ${s.sickTent || s.res.materials >= SICK.TENT_COST ? '' : 'disabled'}>${s.sickTent ? 'Take the sick tent down' : `⛺ Put up a sick tent (${SICK.TENT_COST} 🔩)`}</button></div>
    ${theirs.map((id) => `<p>${FACTIONS[id].icon} ${nameIn(id, true)} are down with fever.</p><div class="row"><button class="btn" data-action="sick-help" data-faction="${id}" ${s.res.food >= SICK.HELP ? '' : 'disabled'}>Send food for their sick (${SICK.HELP} 🥫)</button></div>`).join('')}`;
}
