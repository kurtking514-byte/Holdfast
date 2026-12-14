// The Grid's power plant (step 13b). The Grid put their spare materials and hands into restarting
// it, a little every day, while they're fed and have hands to spare. A rumour says a running plant
// makes the Hum louder; nobody can prove it, but once it's running the nights get worse for
// everyone: more people start hearing the Hum, the ones who do go faster, and the Hollows are
// restless. It's loud and lit, so it draws the Hollows to the plant itself, too. You can help the
// Grid with materials, or send someone at night to cut the north feeder and set them back.

import { GameState } from './state';
import { FACTIONS, addRumour, moodChange, newsOf, spare } from './factions';

type Log = (msg: string) => void;

export const PLANT = {
  COST: 700, // materials of repairs to get it running
  DAY: 20, // the most they put in a day
  KEEP: 10, // materials a person they hold back for themselves first
  HANDS: 4, // they need this many at home, not on guard, to work on it
  UPKEEP: 8, // materials a day to keep it running; without them it stops
  NOISE: 3, // a day: a running plant is loud, and its lights are seen
  HUM: 1.5, // with it running: this many times as many start hearing the Hum...
  HUM_FAST: 1.25, // ...and the clock runs this much faster
  RESTLESS: 1.3, // night attacks this much likelier, everywhere
  GIVE: 20, // what you send when you help
  CUT_BACK: 120, // a cut feeder: this much of their work undone (wire stolen, a transformer burned)
  CUT_DAYS: 3, // and no work on it for this long while they find and mend it
  CUT_CAUGHT: 0.4, // the chance whoever cuts it is caught (a scout half that)...
  CUT_WATCH: 0.15, // ...more each time: they guard the line after a cut
};

/** Is the plant running? */
export const plantOn = (s: GameState) => !!s.factions.grid.plantOn && !s.factions.grid.gone;

/** How far along the repairs are, 0 to 1. */
export const plantDone = (s: GameState) => Math.min(1, (s.factions.grid.plant ?? 0) / PLANT.COST);

/** Once a day, at midnight: the Grid works on the plant, or keeps it running. */
export function plantDay(s: GameState, log: Log): void {
  const f = s.factions.grid;
  f.plant ??= 0;
  if (f.gone) {
    if (f.plantOn) {
      f.plantOn = false;
      newsOf(s, 'The lights at the power plant have gone out. With the Grid gone, nobody is left to run it.', log);
    }
    return;
  }
  if (f.plantOn) {
    // Running: it eats materials, and it's loud
    if (f.stock.materials < PLANT.UPKEEP) {
      f.plantOn = false;
      f.plant = PLANT.COST * 0.85;
      newsOf(s, 'The power plant has gone dark again. Word is the Grid ran out of parts to keep it going.', log, 'grid');
      return;
    }
    f.stock.materials -= PLANT.UPKEEP;
    s.noise[FACTIONS.grid.home] = Math.max(s.noise[FACTIONS.grid.home] ?? 0, PLANT.NOISE);
    return;
  }
  if ((f.cut ?? 0) > 0) {
    f.cut!--;
    return;
  }
  if (f.hungry > 0 || spare(s, 'grid') < PLANT.HANDS) return; // everyone's needed elsewhere
  // Without their engineer (you kept them) they're slow; with them back, quicker (pasts.ts)
  const pace = s.engineer === 'kept' ? 0.5 : s.engineer === 'back' ? 1.5 : 1;
  const put = Math.min(PLANT.DAY * pace, Math.max(0, f.stock.materials - f.people * PLANT.KEEP));
  if (put <= 0) return;
  const before = plantDone(s);
  f.stock.materials -= put;
  f.plant += put;
  milestone(s, before, plantDone(s), log);
  if (f.plant >= PLANT.COST) start(s, log);
}

/** News as the work goes on: from the Grid themselves once you know them, from the sounds if not. */
function milestone(s: GameState, before: number, now: number, log: Log): void {
  const met = s.factions.grid.met;
  const past = (k: number) => before < k && now >= k;
  if (past(0.25)) newsOf(s, met ? 'The Grid say the plant\'s boilers are patched. "Half the town will have lights by winter."' : 'A deep rumble from the power plant in the night, then nothing. Someone is working on it.', log, met ? 'grid' : undefined);
  if (past(0.5)) {
    newsOf(s, met ? 'The Grid ran a turbine for a few minutes last night. Floodlights came on over the plant, then went out.' : 'Floodlights came on over the power plant last night, for a few minutes. Somebody is trying to restart it.', log, met ? 'grid' : undefined);
    addRumour(s, 'People say restarting the power plant will make the Hum louder. Nobody knows where that started. The Grid laugh at it.');
    log('👁 People say a running plant would make the Hum louder. (In the Journal.)');
  }
  if (past(0.8)) newsOf(s, met ? 'The Grid are close. "A few more days and the plant runs."' : 'The power plant ran half the night. The lights could be seen across the river.', log, met ? 'grid' : undefined);
}

function start(s: GameState, log: Log): void {
  const f = s.factions.grid;
  f.plant = PLANT.COST;
  f.plantOn = true;
  // Everyone in town sees it: the first lights since spring
  newsOf(s, 'The power plant is running. Lights across the river for the first time since spring, and a low roar that carries all over town.', log, 'grid');
  log('⚡ The power plant is running. That night the Hum seems louder to everyone, and the Hollows are restless. Is it the plant, or does it just feel that way?');
}

// ---------- What you can do ----------

/** Send them materials for the plant: they like you for it. */
export function helpPlant(s: GameState, log: Log): void {
  const f = s.factions.grid;
  if (!f.met || f.gone || f.plantOn || s.res.materials < PLANT.GIVE) return;
  s.res.materials -= PLANT.GIVE;
  const before = plantDone(s);
  f.plant = (f.plant ?? 0) + PLANT.GIVE;
  log(`${FACTIONS.grid.icon} You sent the Grid ${PLANT.GIVE} materials for the plant.`);
  moodChange(s, 'grid', 4, log);
  milestone(s, before, plantDone(s), log);
  if (f.plant >= PLANT.COST) start(s, log);
}

/** The chance whoever goes to cut the feeder is caught. */
export function cutCaught(s: GameState, scout: boolean, night: boolean): number {
  const k = (PLANT.CUT_CAUGHT + PLANT.CUT_WATCH * (s.factions.grid.cuts ?? 0)) * (night ? 1 : 2); // by day, they're seen
  return Math.min(0.9, scout ? k / 2 : k);
}

/**
 * They got to the plant in the dark. Caught: the Grid beat them and throw them out, and turn on
 * you. Not caught: the work is set back, or a running plant goes dark until they mend it.
 * Returns true if they were caught.
 */
export function cutArrive(s: GameState, name: string, scout: boolean, night: boolean, log: Log): boolean {
  const f = s.factions.grid;
  const caught = Math.random() < cutCaught(s, scout, night);
  f.cuts = (f.cuts ?? 0) + 1;
  if (caught) {
    log(`⚡ The Grid caught ${name} at the north feeder with the cutters in their hand. They beat them and sent them home.`);
    moodChange(s, 'grid', -35, log);
    return true;
  }
  if (f.plantOn) {
    f.plantOn = false;
    f.plant = PLANT.COST - PLANT.CUT_BACK;
    newsOf(s, 'The power plant went dark in the night. Word is the north feeder was cut, and the Grid are furious.', log, 'grid');
  } else {
    f.plant = Math.max(0, (f.plant ?? 0) - PLANT.CUT_BACK);
    log(`⚡ ${name} cut the north feeder and got away unseen. The Grid's work on the plant is set back.`);
  }
  f.cut = PLANT.CUT_DAYS;
  moodChange(s, 'grid', -4, null, false); // they suspect everyone a little
  return false;
}
