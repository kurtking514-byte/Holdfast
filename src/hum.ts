// The Hum gets closer (step 13a). Anyone can start hearing it, in any group, with no bite: first
// they sleep badly, then they go quiet, and in the end, one night, they stop being people. It's
// a slow clock and nobody knows why it's them. It grows as the days pass, and is loudest on the
// darkest nights, with no moon. The upside: someone who hears it hears what the Hollows hear.
// The Choir keeps theirs (chosen), Mercy Ward locks theirs up for its research, the Tollmen throw
// theirs out, and the Grid works theirs until they walk off. You choose for yours.

import { lawOnHearer } from './laws';
import { leaderDies } from './leaders';
import { GameState, Survivor, home, makeSurvivor } from './state';
import { FACTIONS, FactionId, FACTION_IDS, homeZone, loseOne, moodChange, moodOf, nameIn, newsOf } from './factions';
import { W, moraleAll } from './wellbeing';
import { isNight } from './zones';
import { the } from './city';
import { HUM_NOTES } from './story';
import { PLANT, plantOn } from './plant';
import { deed } from './reputation';

type Log = (msg: string) => void;

export const HUM = {
  FROM_DAY: 6, // nobody new hears it in the first days
  FULL_DAY: 60, // it grows until then (a year of four 15-day seasons)
  CATCH: 0.007, // the chance a night, per person, once it's at full strength...
  DARK: 2.5, // ...this much more on the darkest nights
  QUIET_H: 96, // after 4 days of bad sleep they go quiet
  FAR_H: 216, // after 9, they're far gone...
  TURN: 0.2, // ...and each night may be the one (twice as likely with no moon)
  WORK: 0.8, // how fast they work, sleeping badly
  SENSE: 6, // city-map cells: how far off they feel a horde
  MOON_DAYS: 12, // the moon's cycle; the last two nights of it are dark
  OUTCAST: 0.4, // the chance someone the Tollmen throw out comes to your gate
  GIVE_MOOD: -3, // everyone, when you hand a friend over
};

const dayOf = (time: number) => Math.floor(time / 24) + 1;
/** The night belongs to the day it fell on: 2 am on day 6 is still day 5's night. */
const nightOf = (time: number) => Math.floor((time - 12) / 24) + 1;

/** No moon: the last two nights of every cycle. */
export const moonless = (day: number) => (day - 1) % HUM.MOON_DAYS >= HUM.MOON_DAYS - 2;

/** Is it a moonless night right now? */
export const darkest = (s: GameState) => isNight(s.time) && moonless(nightOf(s.time));

/** How strong the Hum is, 0 to 1: nothing in the first days, then growing all year. */
export function humLevel(day: number): number {
  if (day < HUM.FROM_DAY) return 0;
  return Math.min(1, 0.15 + (0.85 * (day - HUM.FROM_DAY)) / (HUM.FULL_DAY - HUM.FROM_DAY));
}

/** The chance someone starts hearing it tonight. */
export const catchChance = (s: GameState, day: number) => (s.ends?.silenced !== undefined ? 0 : 1) * HUM.CATCH * humLevel(day) * (moonless(day) ? HUM.DARK : 1) * (plantOn(s) ? PLANT.HUM : 1);

/** How fast the clock runs tonight: twice as fast with no moon, faster again with the plant running. */
const clockRate = (s: GameState, dark: boolean) => (dark ? 2 : 1) * (plantOn(s) ? PLANT.HUM_FAST : 1);

export const hears = (v: Survivor) => v.hum !== undefined;
export const humWork = (v: Survivor) => (hears(v) ? HUM.WORK : 1);

export type HumStage = 'sleepless' | 'quiet' | 'far';
export function humStage(v: Survivor): HumStage | null {
  if (v.hum === undefined) return null;
  return v.hum >= HUM.FAR_H ? 'far' : v.hum >= HUM.QUIET_H ? 'quiet' : 'sleepless';
}

export const STAGE_TEXT: Record<HumStage, string> = {
  sleepless: "They've started hearing the Hum at night, and sleep badly: they work slower.",
  quiet: "They've gone quiet. They hardly talk, and their morale is sinking.",
  far: "They're far gone. They sit facing north at night, humming. Any night now could be the one.",
};

/** Someone at the base who hears it (they hear what the Hollows hear), if anyone. */
export const hearerHome = (s: GameState) => home(s).find(hears) ?? null;

// ---------- Your people ----------

/** At dusk: the Hum may find someone new tonight, and someone far gone may go. */
export function humDusk(s: GameState, log: Log): void {
  const day = dayOf(s.time);
  if (humLevel(day) <= 0 || s.ends?.silenced !== undefined) return; // silenced (endings.ts)
  if (moonless(day) && !moonless(day - 1)) {
    log(s.survivors.some(hears)
      ? '🌑 No moon tonight, or tomorrow. The darkest nights: the Hum is loudest, and those who hear it are worse.'
      : '🌑 No moon tonight, or tomorrow. The darkest nights of the month.');
  }
  for (const v of s.survivors) {
    if (!hears(v)) {
      if (Math.random() < catchChance(s, day)) {
        v.hum = 0;
        const first = !s.humSeen;
        s.humSeen = true;
        log(`🎧 ${v.name} says they can hear a low hum at night. Nobody else can.${first ? ' It\'s how it started, before: first they stop sleeping, then they stop talking, then they stop being people. Nobody knows why it\'s them. They\'ll hear what the Hollows hear, too.' : ''}`);
        lawOnHearer(s, v, log); // your law on hearers (laws.ts)
      }
      continue;
    }
    if (v.humTurn === undefined && (v.hum ?? 0) >= HUM.FAR_H && Math.random() < HUM.TURN * (moonless(day) ? 2 : 1)) {
      v.humTurn = Math.floor(s.time / 24) * 24 + 25 + Math.random() * 3; // between 1 and 4 am
    }
  }
}

/** Every tick: the clock runs (twice as fast on a moonless night), and tonight's one goes. */
export function humTick(s: GameState, dt: number, log: Log, remove: (v: Survivor) => void): void {
  const dark = darkest(s);
  for (const v of [...s.survivors]) {
    if (v.hum === undefined) continue;
    const was = humStage(v);
    v.hum += dt * clockRate(s, dark) * (v.humSlow ? 0.5 : 1) * (v.humCalm ? 0 : 1);
    const now = humStage(v);
    if (now !== was && now === 'quiet') log(`🎧 ${v.name} has gone quiet. They sit apart and barely answer when spoken to.`);
    if (now !== was && now === 'far') log(`🎧 ${v.name} sat up all night facing north, humming along. They're far gone: any night now. Mercy Ward or the Choir would take them.`);
    if (v.humTurn !== undefined && s.time >= v.humTurn) goes(s, v, log, remove);
  }
}

/** The night it takes them. A watch sees them walk out; with nobody awake, they turn in their bed. */
function goes(s: GameState, v: Survivor, log: Log, remove: (v: Survivor) => void): void {
  remove(v);
  moraleAll(s, W.TURNED);
  if (v.away) {
    log(`🎧 ${v.name} got up in the night and walked off from the others, north, humming. They didn't look back.`);
    s.wild += 1;
    return;
  }
  const watch = home(s).find((o) => o.watch);
  if (watch) {
    s.wild += 1;
    log(`🎧 In the small hours ${watch.name} saw ${v.name} walk out through the fence, north, humming, and couldn't stop them. They aren't ${v.name} any more. They're out there with the Hollows now.`);
    return;
  }
  const near = home(s);
  const unlucky = near[Math.floor(Math.random() * near.length)];
  if (unlucky) unlucky.injury += 3;
  log(`🎧 ${v.name} turned in the night, in their bed.${unlucky ? ` ${unlucky.name} was hurt stopping them.` : ''} Everyone is shaken. A night watch would have seen it coming.`);
}

/** Who will take someone who hears it: Mercy Ward and the Choir, if you know them and they'll talk to you. */
export function takers(s: GameState): FactionId[] {
  return (['mercy', 'choir'] as FactionId[]).filter((id) => s.factions[id].met && !s.factions[id].gone && moodOf(s.factions[id].score) !== 'Hostile');
}

/** Hand someone who hears it over: to Mercy Ward's Ward 3, or to the Choir, who call them chosen. */
export function giveHearer(s: GameState, v: Survivor, to: FactionId, log: Log, remove: (v: Survivor) => void): void {
  if (!hears(v) || v.away || !takers(s).includes(to)) return;
  const f = s.factions[to];
  remove(v);
  moraleAll(s, HUM.GIVE_MOOD);
  (f.hum ??= []).push(v.hum! / 24);
  if (to === 'mercy') {
    log(`${FACTIONS.mercy.icon} Two nurses came for ${v.name} with a wheelchair and a blanket. They're in Ward 3 now.`);
    moodChange(s, 'mercy', 6, log);
    deed(s, `You gave ${v.name}, one of your own, to Mercy Ward's Ward 3.`, -6);
    const n = s.humGiven ?? 0;
    s.humGiven = n + 1;
    const note = HUM_NOTES[n];
    if (note && !s.notes.includes(note.id)) {
      s.notes.push(note.id);
      log(`${FACTIONS.mercy.icon} Their cure research moves on. They sent back a page of what they've found: it's in the Journal.`);
    }
  } else {
    f.people++;
    log(`${FACTIONS.choir.icon} The Choir came with lanterns and a bell and walked ${v.name} to the church, singing. To them, ${v.name} is chosen.`);
    moodChange(s, 'choir', 8, log);
    deed(s, `You gave ${v.name}, one of your own, to the Choir.`, -3);
  }
}

// ---------- A stranger the Tollmen threw out ----------

function outcast(s: GameState): void {
  const v = makeSurvivor(s);
  v.hum = Math.random() * 48;
  s.stranger = { v, how: 'was thrown out of the Tollmen\'s camp on the bridge', hum: true };
}

// ---------- The factions, by the same rules ----------

const HOW: Record<FactionId, string> = {
  choir: 'The Choir call them chosen, and keep them close.',
  mercy: 'Mercy Ward locks them up in Ward 3 for its cure research.',
  tollmen: 'The Tollmen throw them out.',
  grid: 'The Grid keeps them working, and doesn\'t talk about it.',
  ledger: 'The Ledger sell them to Mercy Ward for medicine. Business is business.',
  kindled: 'The Kindled burn them. They call it mercy.',
  guard: 'The Guard lock them in a truck and drive them north, by the old orders. Nobody drives back.',
  grange: 'The Grange keep them on the farm, and lock their doors from the outside at night.',
  yard: 'The Yard put them in the old solitary cells and slide their food under the door.',
  harlan: 'Harlan vote on it at a town meeting. Mostly they vote them out of town.',
};

/** Once a day, at midnight: last night's Hum in every faction's home. */
export function humFactionsDay(s: GameState, day: number, log: Log): void {
  const level = humLevel(day);
  if (level <= 0 || s.ends?.silenced !== undefined) return;
  const chance = catchChance(s, day);
  const dark = moonless(day);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone) continue;
    const list = (f.hum ??= []);
    // Last night's clock, twice as fast with no moon (counted in days)
    for (let i = 0; i < list.length; i++) list[i] += clockRate(s, dark);
    // Someone far gone may go
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] < HUM.FAR_H / 24 || Math.random() >= HUM.TURN * (dark ? 2 : 1)) continue;
      list.splice(i, 1);
      loseOne(s, id);
      f.humLost = s.time;
      if (Math.random() < 0.3 / Math.max(4, f.people + 1)) leaderDies(s, id, 'hum', log); // leaders hear it too
      if (id === 'mercy') f.research = (f.research ?? 0) + 1; // what they learn from it
      else s.wild += 1; // they walk out north, into the streets
      if (f.met && Math.random() < 0.5) {
        newsOf(s, id === 'mercy'
          ? 'Word is another of Mercy Ward\'s Ward 3 patients turned in the night. They had them strapped down.'
          : id === 'choir'
            ? 'The Choir sang one of their chosen out of the church at night. They walked north, humming, and didn\'t come back.'
            : `One of ${nameIn(id)} walked out of ${the(homeZone(id).name)} in the night, north, humming.`, log, id);
      }
    }
    // Last night it found someone new
    let caught = 0;
    for (let i = list.length; i < f.people; i++) if (Math.random() < chance) caught++;
    for (let k = 0; k < caught; k++) {
      if (f.met && !f.humNews) {
        f.humNews = true;
        newsOf(s, `Word is some of ${nameIn(id)} have started hearing the Hum. ${HOW[id]}`, log, id);
      }
      if (id === 'tollmen') {
        loseOne(s, id);
        if (!s.stranger && Math.random() < HUM.OUTCAST) outcast(s);
        else if (f.met) newsOf(s, 'The Tollmen threw another one out who hears the Hum. Nobody knows where they went.', log, id);
      } else list.push(0);
    }
  }
}
