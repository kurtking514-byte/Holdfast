// The Guard, and the pool of groups (section 14.12, step 20c). What's left of the army unit that
// held the quarantine line north of town. They come south to the old checkpoint when you get that
// far, when they're starving, or when the Hum grows louder up there; and when fewer than four
// groups are left alive in town, they're the ones who fill the gap. They have rifles and rounds and
// no way to make more, and as the Hum grows, they desert.

import type { GameState } from './state';
import { FACTION_IDS, type Log, applyNames, findHome, moodOf, newsOf } from './factions';
import { cityZone, newRecord, the } from './city';
import { humLevel } from './hum';
import { dayOf } from './weather';

export const GUARD = {
  START: 0.25, // games where they're already at the checkpoint when you arrive
  FROM_DAY: 25, // the earliest they come south by themselves
  HUM_CHANCE: 0.03, // a day, times how loud the Hum is: louder up north
  FEW: 4, // fewer than this many groups alive, and the town fills the gap
  FEW_DAYS: 5, // after this long
  CROWD: 5, // more groups than this in town, and they stay up north unless you go to them
  PEOPLE: 9,
  DESERT: 0.08, // a day, times the Hum: one walks off
};

const NORTH = { x: 11, y: -7 };

/** The Guard come south: to the checkpoint, or the nearest place to the north road they can hold. */
export function guardArrives(s: GameState, log: Log, met: boolean, quiet = false): void {
  const g = s.factions.guard;
  if (!g || !g.gone || s.guardCame) return;
  const cp = cityZone('checkpoint');
  const held = s.city.checkpoint?.holder && s.factions[s.city.checkpoint.holder as keyof typeof s.factions] && !s.factions[s.city.checkpoint.holder as keyof typeof s.factions].gone;
  const home = cp && !held && !s.city.checkpoint?.claimed ? 'checkpoint' : findHome(s, 'guard', NORTH, false);
  if (!home) return;
  s.guardCame = dayOf(s);
  const n = GUARD.PEOPLE + Math.floor(Math.random() * 3) - 1;
  Object.assign(g, { gone: false, people: n, beds: n + 5, hungry: 0, homeAt: home, age: 'new', met: g.met || met, clues: met ? 2 : g.clues });
  const r = (s.city[home] ??= newRecord(s.seed, cityZone(home)!));
  r.holder = 'guard';
  r.guards = 3;
  r.undead = 0;
  applyNames(s);
  if (!quiet) newsOf(s, `Army trucks came down the north road in the night. Soldiers have set up at ${the(cityZone(home)!.name)}, and the road north is closed again.`, log, met ? 'guard' : undefined);
}

/** Once a day: the Guard come south when it's time, and desert as the Hum grows. */
export function guardDay(s: GameState, log: Log): void {
  const g = s.factions.guard;
  if (!g) return;
  const day = dayOf(s);
  const hum = humLevel(day);
  // How many groups are still alive in town
  const alive = FACTION_IDS.filter((id) => !s.factions[id].gone).length;
  if (alive < GUARD.FEW) s.fewSince ??= day;
  else s.fewSince = undefined;
  if (g.gone && !s.guardCame) {
    const gap = s.fewSince !== undefined && day - s.fewSince >= GUARD.FEW_DAYS; // the town fills the gap
    if (gap || (alive <= GUARD.CROWD && day >= GUARD.FROM_DAY && Math.random() < GUARD.HUM_CHANCE * (1 + hum * 3))) guardArrives(s, log, false);
    return;
  }
  if (g.gone) return;
  // The Hum gets into the ranks: someone walks off in the night, sometimes to your gate
  if (g.people > 3 && Math.random() < GUARD.DESERT * hum) {
    if (g.met && !s.event && moodOf(g.score) !== 'Hostile' && Math.random() < 0.4) {
      s.event = { faction: 'guard', kind: 'defector', where: 'at your gate', name: undefined }; // they leave if you take them in
      return;
    }
    g.people--;
    if (s.gangs && !s.gangs.dogs.gone && Math.random() < 0.5) s.gangs.dogs.people++; // to Royce
    if (g.met && Math.random() < 0.5) newsOf(s, 'Another soldier walked off from the Guard in the night. Their lieutenant has stopped sending anyone after them.', log, 'guard');
  }
}

/** Some games, the Guard are already at the checkpoint when you arrive. */
export function guardAtStart(s: GameState): void {
  if (Math.random() < GUARD.START) guardArrives(s, () => {}, false, true);
}

/** Your squad gets as far as the checkpoint: there they are. */
export function reachNorth(s: GameState, zone: string, log: Log): boolean {
  if (zone !== 'checkpoint' || !s.factions.guard?.gone || s.guardCame) return false;
  guardArrives(s, log, false, true);
  s.event = { faction: 'guard', kind: 'meet', where: `at ${the(cityZone(zone)!.name)}` };
  return true;
}
