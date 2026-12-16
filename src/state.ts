// The game's saved state, plus small helpers to ask questions about it.

import type { Split } from './kindled';
import type { KeyPerson } from './leaders';
import type { Gang, GangId } from './gangs';
import type { Wolves } from './wolves';
import type { Bounty, HunterJob } from './bounties';
import type { Camp, CampId } from './camps';
import type { Traveller } from './roads';
import type { Held, Prisoner } from './prisoners';
import type { Outpost } from './outposts';
import type { Creed } from './dark';
import type { Laws } from './laws';

/** Someone who betrayed you and got away (step 21e). */
export interface Traitor { name: string; what: string; day: number; v: Survivor; done?: boolean; seen?: string }
import { guardAtStart } from './guard';
import type { Stranger } from './strangers';
import {
  BUILDINGS, BuildingId, CHOP_HOURS, CLEAR_HOURS, Cost, MAP_SIZE, OLD_MAP_SIZE, ResourceId, SITES, SiteDef, SiteId, SkillId, START_HOUR,
} from './data';
import { Look, randomLook } from './people';
import { ZoneRecord, newRecord, zonesFor } from './city';
import type { CrossingId } from './river';
import { seeded } from './art';
import { FACTION_IDS, FactionEvent, FactionId, FactionRecord, Rumour, fillGuards, fillLife, newFactions, applyNames } from './factions';
import { Director, newDirector } from './director';
import { STREETS_START } from './hollows';
import { Weather, newWeather } from './weather';
import { WOODS_FULL } from './woods';
import { Attack, Gap, makeGaps } from './siege';
import { HORDE_FROM, Horde } from './hordes';
import { TraitId, randomTrait } from './traits';
import { W, healthDefaults } from './wellbeing';
import type { GearId } from './gear';
import type { Grave, Junk, Mark, Mend } from './history';
import type { KinState } from './kin';
import type { Ends } from './endings';
import type { Endless } from './endless';
import type { Heard, Stash } from './talk';
import type { Lead, Rescue } from './leads';
import type { Rep } from './reputation';
import type { FactionSpy, MySpy, SpyCase } from './spies';
import { Draft, Group, defaultGroup, leaderFrom, setLeader } from './group';
import { fogForOldSave, growFog, newFog } from './fog';
import { quarryCrew } from './quarry';
import type { PitRecord } from './pit';
import type { Games } from './games';

export interface Building {
  id: number;
  type: BuildingId;
  x: number; // top-left tile
  y: number;
  built: boolean;
  progress: number; // hours of construction done
  workers: number[]; // survivor ids
  w?: number; // own size, when it differs from the building type's (the HQ: each site's is different)
  h?: number;
  damage?: number; // 0 to 0.9: how badly the undead have wrecked it; slows work until repaired
  repair?: number; // hours of repair work done on the current damage
  spent?: boolean; // a fire trap that went off: needs re-laying
  grown?: number; // a farm: hours since it was built, up to FARM_GROW_HOURS (missing: full crop)
  builtAt?: number; // game time it was finished, for how lived-in it looks (missing: built long ago)
}

export interface Survivor {
  id: number;
  name: string;
  skill: SkillId;
  job: number | null; // building id, or null when idle
  site: string | null; // construction site they are helping (set every tick)
  x: number; // position in tiles (fractional)
  y: number;
  tx: number; // walk target
  ty: number;
  wait: number; // hours to linger before picking a new spot
  look: Look;
  trait: TraitId;
  xp: number; // experience: see RANKS
  injury: number; // health missing from fights; heals with rest, faster in a Clinic
  infected: number; // hours until a bite turns them (0: not bitten)
  cure: number; // Clinic hours spent cleaning the bite
  morale: number; // 0 to 100
  lowHours: number; // hours spent at breaking point
  away?: boolean; // out on a trip: not at the base, can't work
  ate?: boolean; // ate human flesh (dark.ts): slow sickness, bad dreams
  sick?: number; // hours of fever left (sickness.ts, step 22e)
  post?: string; // keeping an outpost at this zone (outposts.ts)
  watch?: boolean; // on night watch: awake all night, so an attack doesn't catch the base asleep
  hired?: 'trip' | 'base'; // one of the Ledger's guards, here for a job (charter.ts)
  tired?: number; // hours left tired after a night on watch: works slower
  sleeping?: boolean; // in bed in their quarters (night, no night job, not on watch)
  hum?: number; // hours since they started hearing the Hum (missing: they don't) (hum.ts)
  humTurn?: number; // the game hour tonight when it takes them
  humCalm?: boolean; // Pip: hears it and the clock never runs (wolves.ts)
  wanted?: FactionId; // a faction wants them back (wolves.ts)
  wantedKnown?: boolean; // and knows they're with you
  humSlow?: boolean; // Mercy Ward's runaway patient: their clock runs at half speed (pasts.ts)
  came?: 'kind' | 'cold' | 'feared'; // came because of what they'd heard of you (reputation.ts)
  from?: FactionId; // the faction they left to join you (step 20b)
  spy?: FactionId; // secretly works for this faction: never shown (spies.ts)
  turned?: boolean; // a caught spy fed false word: they send it tonight (spies.ts)
  age?: 'kid' | 'elder'; // can't fight (kin.ts, step 25)
  years?: number; // a kid's age
  grow?: number; // the day a kid is old enough to fight
  lent?: FactionId; // one of a faction's people, come to the fence after your fire signal (kin.ts)
}

export interface Debris {
  x: number;
  y: number;
  marked: boolean; // ordered to be cleared
  progress: number;
  tree?: boolean; // a tree, not rubble: chopped for wood
}

/** Hours to clear a pile of rubble, or chop a tree. */
export const clearHours = (d: Debris) => (d.tree ? CHOP_HOURS : CLEAR_HOURS);

/** A squad or a scout out in the city. */
export interface Trip {
  kind: 'squad' | 'scout' | 'lure' | 'cut'; // lure: a loud trip to draw the hordes somewhere; cut: the Grid's north feeder
  zone: string; // city zone id
  ids: number[]; // survivors on the trip
  phase: 'out' | 'back';
  hours: number; // left on this leg
  leg: number; // hours one leg takes
  ammoEach: number; // packed for the fight
  materials: number;
  wood?: number; // packed for fires
  carry: Record<ResourceId, number>; // coming home with them
  notes: string[]; // story notes coming home
  gear?: GearId[]; // gear coming home
  via?: CrossingId; // the way they cross the river, if they have to (river.ts)
  fuel?: number; // fuel siphoned on the way out (power.ts)
  ride?: 'foot' | 'cart' | 'truck'; // what they took to carry things home in (travel.ts)
}

/** With this many people, a second team can scout, lure or cut the feeder while the squad is out (step 24d). */
export const SECOND_TEAM = 6;

/** Every team out on the road: the squad's trip, and the second team's. */
export const trips = (s: GameState): Trip[] => [s.trip, s.errand].filter((t): t is Trip => !!t);

/** Where a scout, a lure or the feeder cut would go: the second team, once you have the people, or the one trip (null: nobody free to go). */
export function errandSlot(s: GameState): 'trip' | 'errand' | null {
  if (s.survivors.length >= SECOND_TEAM && !s.errand) return 'errand';
  return s.trip ? null : 'trip';
}

export interface GameState {
  version: 2;
  time: number; // game hours since the start of day 1 (midnight)
  res: Record<ResourceId, number>;
  buildings: Building[];
  survivors: Survivor[];
  debris: Debris[];
  nextId: number;
  hungerHours: number;
  hungryWarned: boolean;
  thirstHours: number; // hours with no water
  thirstWarned: boolean; // told the player water is low or out
  woods: number; // wood left in the woods past the Sawmill, shared by everyone
  fireTonight: boolean | null; // did a fire burn tonight (null by day)
  fireNight: boolean; // did one burn last night: warm, or a cold night
  attack: Attack | null; // Hollows coming for the base tonight
  gaps: Gap[]; // holes in the fence
  radioTimer: number;
  watch: number; // Watchtower: lookout hours toward counting the next zone
  bedWarned: boolean;
  site: SiteId; // where this game started
  ground: string; // one letter per tile, row by row: 'd' soil (dirt), 'c' concrete
  size?: number; // tiles per side of the base (missing: OLD_MAP_SIZE, a save from before step 15a)
  seed: number; // makes this game's zone maps
  city: Record<string, ZoneRecord>;
  trip: Trip | null;
  notes: string[]; // ids of story notes found, oldest first
  broadcasts: number; // radio messages heard so far
  broadcastTimer: number; // radio work-hours toward the next one
  factions: Record<FactionId, FactionRecord>;
  truces: { a: FactionId; b: FactionId; until: number }[]; // peace talks you hosted: no fighting between them till then
  tutorial: number; // which first-days goal is showing; -1 once they're all done or skipped
  tutorialFought: boolean; // has the guide seen a fight yet
  goalsOff?: boolean; // the goals card after the guide is hidden (goals.ts)
  explained?: string[]; // first-time explanations already given (tips.ts)
  event: FactionEvent | null; // a meeting or a demand waiting for your answer
  stranger?: Stranger | null; // someone at the gate with no bed for them, waiting for your answer (strangers.ts)
  rumours: Rumour[]; // signs of others and city news, for the Journal
  director: Director; // what the Hollows have learned about how you fight
  scrap: number; // what's left for the Workshop to salvage round the base (step 12g)
  brass: number; // spent cases picked up after fights, for the Armory to reload
  wild: number; // Hollows wandering the streets between zones (hollows.ts)
  noise: Record<string, number>; // zones where recent gunfire is drawing Hollows in
  calm: number; // the last day the Hollows went quiet everywhere
  hordes: Horde[]; // big groups on the city map (hordes.ts)
  nextHorde: number; // the day the next one walks into town
  errand?: Trip | null; // a second team out at the same time: a scout, a lure or the feeder cut (step 24d)
  quiet: boolean; // the base has gone quiet: no fires, no trips, to keep the hordes away
  wildfire: number; // days the woods have left to burn (0: no fire) (woods.ts)
  weather: Weather; // today's weather (weather.ts)
  gear: GearId[]; // the stash: gear nobody is using
  humSeen?: boolean; // one of yours has heard the Hum (the first time is explained)
  humGiven?: number; // people who hear it you've handed to Mercy Ward
  pasts?: FactionId[]; // strangers with a past who have come to the gate already, by the faction they ran from (pasts.ts)
  alarmTrick?: boolean; // you know the Tollmen's car-alarm trick: safer, louder lures that work on the streets too
  bell?: boolean; // you have the Choir's hand bell: ring it in a fight to pull the Hollows
  bells?: number; // nights left of the Choir ringing bells outside your fence
  engineer?: 'kept' | 'back'; // the Grid's runaway engineer: kept here (the plant goes slower) or handed back (faster)
  // For the look of the base only (history.ts, step 15d):
  wear?: number[]; // how worn each tile is by feet, 0 to 100, row by row
  junk?: Junk[]; // litter lying about
  marks?: Mark[]; // blood, drag marks and scorch, fading
  graves?: Grave[]; // the fallen, buried outside the fence
  mends?: Mend[]; // stretches of fence stood back up, and what with
  // Talk at the base (talk.ts, step 15f):
  said?: string[]; // lines that come once a game and have, and lines already in the Journal
  overheard?: Heard[]; // the best lines heard, for the Journal, oldest first
  stash?: Stash | null; // somewhere a survivor said something good was hidden
  leads?: Lead[]; // notes that say where something was hidden (leads.ts, step 24e)
  rescue?: Rescue | null; // someone trapped, calling on the radio (leads.ts)
  borders?: string[]; // the factions whose land touched yours yesterday (territory.ts)
  spies?: MySpy[]; // yours, living with factions (spies.ts, step 14c)
  fspies?: FactionSpy[]; // the factions' spies inside each other
  spyCase?: SpyCase | null; // a caught spy, waiting for your answer
  rep?: Rep; // your name on the road: what people say about you, and the stories on their way (reputation.ts, step 14b)
  // Your people as a group (group.ts, step 16):
  group?: Group; // your group's name and flag
  leader?: number; // the survivor who leads (missing: nobody, or a save from before step 16)
  leaderName?: string; // their name, to tell when they're gone
  leaderSkill?: SkillId; // their skill, for the factions who valued it
  leaderLost?: string; // the last leader you lost, for the mourning
  pickLeader?: boolean; // waiting for you to pick the next leader
  mourn?: number; // the game hour the mourning ends
  tested?: number; // the game hour the factions stop testing a new leader
  testRaid?: FactionId; // a faction coming to test the new leader tonight
  // The fog on the city map (fog.ts, step 17b):
  fog?: string; // one letter per fog square, row by row: '1' known, '0' not yet (missing: a save from before the fog)
  shown?: FactionId[]; // factions that have shown you their part of town
  scrip?: 'good' | 'shaky' | 'worthless'; // what the Ledger's notes were worth yesterday (market.ts)
  owedWork?: { id: number; until: number }; // someone working a debt off at the Town Hall (loans.ts)
  charter?: { since: number; paid: number }; // under the Ledger's Charter: paid on this day (charter.ts)
  charterLeft?: number; // when you last left it
  firebombs?: boolean; // the Kindled's runaway showed you how they make firebombs (pasts.ts, step 20b)
  northWay?: boolean; // you know where the Guard's north line can be crossed unseen (pasts.ts, step 20c)
  guardCame?: number; // the day the Guard came south (guard.ts)
  fewSince?: number; // the day fewer than four groups were left alive (guard.ts)
  keyPeople?: Record<FactionId, KeyPerson>; // the factions' leaders and heirs (leaders.ts, step 21a)
  tollFight?: { until: number; backed?: 'june' | 'dutch' }; // June and Dutch fighting over the Tollmen
  captive?: FactionId; // a faction's leader, tied up in your HQ
  creed?: Creed; // what your group believes, and the dark things it has done (dark.ts, creed.ts; step 23)
  laws?: Laws; // the rule board (laws.ts, step 23c)
  ritualDay?: number; // the day of the last ritual
  creedTold?: string; // the belief last told as ready (creed.ts)
  eaten?: number[]; // graves (by index) that went to the pot instead
  drugs?: number; // doses cooked and not sold
  dealing?: number; // you sell drugs: addicts and thieves round your fence until this day
  sickTent?: boolean; // the sick are kept apart (sickness.ts)
  outposts?: Record<string, Outpost>; // your people posted out in the city (outposts.ts, step 22d)
  prisoners?: Prisoner[]; // theirs, tied up at your base (prisoners.ts, step 22c)
  heldBy?: Held[]; // yours, in a faction's cell
  freed?: { name: string; from: FactionId; day: number }[]; // let go: may come back as a friend
  travellers?: Traveller[]; // wanderers on the roads (roads.ts, step 22b)
  camps?: Record<CampId, Camp>; // small camps (camps.ts, step 22a)
  bounties?: Bounty[]; // prices on heads (bounties.ts, step 21d)
  revenge?: { who: string; day: number }; // a target you hunted comes back for you
  traitors?: Traitor[]; // people who betrayed you and got away (step 21e)
  judge?: string; // a traitor at your gate in ropes, waiting for your judgement
  hunterOffer?: HunterJob; // a bounty hunter at your gate
  hunterJob?: HunterJob; // someone out after your bounty
  wolves?: Wolves; // lone wolves and unique wanderers (wolves.ts, step 21c)
  gangs?: Record<GangId, Gang>; // gangs and their hideouts (gangs.ts, step 21b)
  split?: Split;
  splitFated?: boolean; // this game, the Choir may split (kindled.ts) // the Choir splitting, or split (kindled.ts, step 20b)
  books?: boolean; // you kept the Ledger's old account books (pasts.ts, step 19a)
  debts?: { res: ResourceId; owed: number; due: number }[]; // what you owe the Ledger (step 19c)
  games?: Games; // fight night at the quarry, once a season (step 18c)
  pit?: PitRecord; // the Pit at the quarry (step 18b)
  quarrySet?: boolean; // the quarry crew have taken up their quarry (step 18a)
  charges?: number; // quarry explosives bought from the Tollmen (step 18a)
  woodsBurnt?: number; // the day the last wildfire burned out: the woods show black on the map (step 17d)
  fuel?: number; // for the Generator (power.ts, step 24a)
  power?: { mode: 'off' | 'night' | 'always'; fence?: boolean; alarm?: boolean; wiring?: { what: 'fence' | 'alarm'; at: number } };
  tanks?: Record<string, number>; // fuel left in the tanks under forecourts, by zone id
  siphoned?: Record<string, number>; // fuel left to siphon at each place, by zone id
  rides?: { cart?: boolean; truck?: boolean }; // to carry things home in (travel.ts, step 24c)
  caches?: Record<string, Partial<Record<ResourceId, number>>>; // what a squad couldn't carry, hidden where they found it
  dam?: { low?: boolean; flood?: number; refill?: number }; // the dam, once you hold it (dam.ts, step 17c): water held low, the flood ends, the lake refilled
  endless?: Endless; // an endless game: its waves, score and challenges (endless.ts, step 27)
  savedAt?: number; // real time of the last save, for 'Welcome back' (comfort.ts)
  recent?: string[]; // the last few messages, for 'Welcome back'
  messages?: { t: number; text: string; urgent?: boolean }[]; // the message history, newest last (ui.ts)
  ends?: Ends; // the endings reached, and the roads to them (endings.ts, step 26)
  kin?: KinState; // people and life at the base: kids and elders, friends, requests, the fallen, pets, signals (kin.ts, step 25)
}

export interface Rect { x: number; y: number; w: number; h: number }

const SAVE_KEY = 'holdfast-save-v1';
/** How many messages the history keeps. */
export const MESSAGES_KEPT = 60;
const ENDLESS_KEY = 'holdfast-endless-v1'; // endless mode keeps its own save (step 27)
const LAST_KEY = 'holdfast-last'; // which of the two you played last
let saveKey = SAVE_KEY;
/** Which save the game reads and writes: the story's, or endless mode's. */
export function useSave(endless: boolean): void {
  saveKey = endless ? ENDLESS_KEY : SAVE_KEY;
  try { localStorage.setItem(LAST_KEY, endless ? 'endless' : 'story'); } catch { /* storage blocked */ }
}
export const playingEndless = () => saveKey === ENDLESS_KEY;
/** Opening the game: the one you played last. */
export function lastSave(): void {
  try {
    if (localStorage.getItem(LAST_KEY) === 'endless' && localStorage.getItem(ENDLESS_KEY)) saveKey = ENDLESS_KEY;
  } catch { /* storage blocked */ }
}

export const NAMES = [
  'Ava', 'Ben', 'Cora', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'June', 'Kai', 'Lena',
  'Milo', 'Nia', 'Oren', 'Pia', 'Quinn', 'Rosa', 'Sami', 'Tess', 'Uma', 'Vic', 'Wren',
  'Xan', 'Yara', 'Zed', 'Abel', 'Bea', 'Cal', 'Dina', 'Ezra', 'Gwen', 'Hugo', 'Iris',
];

const ALL_SKILLS: SkillId[] = ['farmer', 'mechanic', 'scout', 'builder', 'medic', 'shooter'];

export function newId(s: GameState): number {
  return s.nextId++;
}

export function hq(s: GameState): Building {
  return s.buildings.find((b) => b.type === 'hq')!;
}

export function rectOf(b: Building): Rect {
  const d = BUILDINGS[b.type];
  return { x: b.x, y: b.y, w: b.w ?? d.w, h: b.h ?? d.h };
}

export function siteOf(s: GameState): SiteDef {
  return SITES[s.site] ?? SITES.farmstead;
}

/** The name shown for a building: the HQ is named after the site (Barn, Warehouse...). */
export function buildingName(s: GameState, b: Building): string {
  return b.type === 'hq' ? siteOf(s).hq.name : BUILDINGS[b.type].name;
}

export function bedsOf(s: GameState, b: Building): number {
  return b.type === 'hq' ? siteOf(s).hq.beds : BUILDINGS[b.type].beds ?? 0;
}

export function isConcrete(s: GameState, x: number, y: number): boolean {
  return s.ground[y * MAP_SIZE + x] === 'c';
}

/** True when more than half of the rectangle's tiles are concrete. */
export function mostlyConcrete(s: GameState, r: Rect): boolean {
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (isConcrete(s, x, y)) n++;
  return n * 2 > r.w * r.h;
}

export function makeSurvivor(s: GameState, skill?: SkillId): Survivor {
  const used = new Set(s.survivors.map((v) => v.name));
  const free = NAMES.filter((n) => !used.has(n));
  const name = free.length ? free[Math.floor(Math.random() * free.length)] : `Survivor ${s.nextId}`;
  const h = rectOf(hq(s));
  const x = h.x + h.w / 2 + (Math.random() - 0.5);
  const y = h.y + h.h + 0.4;
  return {
    id: newId(s),
    name,
    skill: skill ?? ALL_SKILLS[Math.floor(Math.random() * ALL_SKILLS.length)],
    job: null,
    site: null,
    x, y, tx: x, ty: y,
    wait: 0,
    look: randomLook(),
    trait: randomTrait(),
    xp: 0,
    injury: 0,
    infected: 0,
    cure: 0,
    morale: W.MORALE_START,
    lowHours: 0,
  };
}

/** A new game. draft: the leader and group made on the start screen (missing: someone from the crew leads). */
export function newGame(siteId: SiteId = 'farmstead', draft?: Draft): GameState {
  const site = SITES[siteId];
  const s: GameState = {
    version: 2,
    time: START_HOUR,
    res: { ...site.start },
    scrap: site.scrap,
    brass: 0,
    buildings: [],
    survivors: [],
    debris: [],
    nextId: 1,
    hungerHours: 0,
    hungryWarned: false,
    thirstHours: 0,
    thirstWarned: false,
    woods: WOODS_FULL,
    fireTonight: null,
    fireNight: false,
    attack: null,
    gaps: makeGaps(site.id),
    radioTimer: 0,
    watch: 0,
    bedWarned: false,
    site: siteId,
    ground: '',
    size: MAP_SIZE,
    seed: Math.floor(Math.random() * 2 ** 31),
    city: {},
    trip: null,
    notes: [],
    broadcasts: 0,
    broadcastTimer: 0,
    factions: newFactions(),
    truces: [],
    tutorial: 0,
    tutorialFought: false,
    explained: [], // a new game: everything new gets explained (tips.ts)
    event: null,
    rumours: [],
    director: newDirector(),
    wild: STREETS_START,
    noise: {},
    calm: 0,
    hordes: [],
    nextHorde: HORDE_FROM,
    quiet: false,
    fuel: siteId === 'gasstation' ? 40 : 0, // a few cans in the station's back room
    wildfire: 0,
    weather: newWeather(),
    gear: [],
  };
  fillCity(s);
  quarryCrew(s);
  newFog(s);
  const { w, h } = site.hq;
  const hx = Math.floor((MAP_SIZE - w) / 2);
  const hy = Math.floor((MAP_SIZE - h) / 2);
  s.buildings.push({ id: newId(s), type: 'hq', x: hx, y: hy, w, h, built: true, progress: 0, workers: [] });
  s.ground = makeGround(site, { x: hx, y: hy, w, h });
  placeStartWith(s);

  // Scatter rubble, keeping two tiles around the HQ clear.
  let tries = 0;
  while (s.debris.length < site.rubble && tries++ < 2000) {
    const x = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    const y = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    if (x >= hx - 2 && x < hx + w + 2 && y >= hy - 2 && y < hy + h + 2) continue;
    if (debrisAt(s, x, y)) continue;
    s.debris.push({ x, y, marked: false, progress: 0 });
  }

  placeTrees(s, site.trees);

  for (const skill of site.crew) s.survivors.push(makeSurvivor(s, skill));
  // Your leader: the one you made takes the place of the crew member with their skill (or the last)
  s.group = draft ? { ...draft.group } : defaultGroup(s);
  let lead = s.survivors[s.survivors.length - 1];
  if (draft) {
    lead = s.survivors.find((v) => v.skill === draft.skill) ?? lead;
    leaderFrom(draft, lead);
    const used = new Set(s.survivors.map((v) => v.name));
    for (const v of s.survivors) if (v !== lead && v.name === lead.name) v.name = NAMES.find((n) => !used.has(n)) ?? `${v.name} Jr`;
  }
  setLeader(s, lead, null);
  applyNames(s); // every faction under its first name, in its first home (step 20a)
  guardAtStart(s); // some games the Guard are already at the checkpoint (step 20c)
  return s;
}

/** Trees on soil where there's any, in little clumps, away from the main building. */
function placeTrees(s: GameState, n: number): void {
  const r = rectOf(hq(s));
  let placed = 0;
  for (let tries = 0; placed < n && tries < 3000; tries++) {
    const x = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    const y = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    if (x >= r.x - 2 && x < r.x + r.w + 2 && y >= r.y - 2 && y < r.y + r.h + 2) continue;
    if (debrisAt(s, x, y) || buildingAt(s, x, y)) continue;
    if (isConcrete(s, x, y) && tries < 2000) continue; // soil first
    // Clumps: after the first few, only next to another tree
    if (placed >= 3 && tries < 2500 && !s.debris.some((d) => d.tree && Math.abs(d.x - x) <= 1 && Math.abs(d.y - y) <= 1)) continue;
    s.debris.push({ x, y, marked: false, progress: 0, tree: true });
    placed++;
  }
}

/** What the site already has: an old well by the barn, barrels under the warehouse gutters. */
function placeStartWith(s: GameState): void {
  const r = rectOf(hq(s));
  (siteOf(s).startWith ?? []).forEach((type, i) => {
    const x = type === 'well' ? r.x + r.w + 1 : r.x - 1;
    const y = type === 'well' ? r.y + r.h - 1 : r.y + i;
    if (buildingAt(s, x, y)) return; // something already stands there
    s.debris = s.debris.filter((d) => d.x !== x || d.y !== y);
    s.buildings.push({ id: newId(s), type, x, y, built: true, progress: 0, workers: [] });
  });
}

/** Which tiles are soil and which are concrete, for each kind of site. */
function makeGround(site: SiteDef, hqRect: Rect): string {
  let g = '';
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      let concrete = false;
      if (site.ground === 'yard') concrete = y < MAP_SIZE - 5; // a strip of soil along the south fence
      else if (site.ground === 'forecourt') {
        concrete = x >= hqRect.x - 2 && x < hqRect.x + hqRect.w + 2 && y >= hqRect.y - 2 && y < hqRect.y + hqRect.h + 2;
      }
      g += concrete ? 'c' : 'd';
    }
  }
  return g;
}

export function buildingAt(s: GameState, x: number, y: number): Building | undefined {
  return s.buildings.find((b) => {
    const r = rectOf(b);
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  });
}

export function debrisAt(s: GameState, x: number, y: number): Debris | undefined {
  return s.debris.find((d) => d.x === x && d.y === y);
}

export function canPlace(s: GameState, type: BuildingId, x: number, y: number): boolean {
  const d = BUILDINGS[type];
  if (x < 1 || y < 1 || x + d.w > MAP_SIZE - 1 || y + d.h > MAP_SIZE - 1) return false;
  for (let ty = y; ty < y + d.h; ty++) {
    for (let tx = x; tx < x + d.w; tx++) {
      if (buildingAt(s, tx, ty) || debrisAt(s, tx, ty)) return false;
    }
  }
  return true;
}

/** True when two rectangles share an edge (corners don't count). */
export function touches(a: Rect, b: Rect): boolean {
  const overlapX = a.x < b.x + b.w && b.x < a.x + a.w;
  const overlapY = a.y < b.y + b.h && b.y < a.y + a.h;
  const sideBySide = a.x + a.w === b.x || b.x + b.w === a.x;
  const stacked = a.y + a.h === b.y || b.y + b.h === a.y;
  return (sideBySide && overlapY) || (stacked && overlapX);
}

/**
 * Where someone sleeps: the beds in the HQ first, then each Shelter in the order they went up,
 * filled by everyone in the order they came. Null if there's no bed left for them.
 */
export function quartersOf(s: GameState, v: Survivor): Building | null {
  const n = s.survivors.indexOf(v);
  if (n < 0) return null;
  let seen = 0;
  const halls = s.buildings.filter((b) => b.built && bedsOf(s, b) > 0).sort((a, b) => (a.type === 'hq' ? -1 : b.type === 'hq' ? 1 : a.id - b.id));
  for (const b of halls) {
    seen += bedsOf(s, b);
    if (n < seen) return b;
  }
  return null;
}

/** Bedtime: from 10 pm to 6 am, anyone without a night job is asleep. */
export const BED_FROM = 22;
export const BED_TO = 6;
export const isBedtime = (time: number) => {
  const h = ((time % 24) + 24) % 24;
  return h >= BED_FROM || h < BED_TO;
};
/** Who goes to bed tonight: nobody with a job, on watch, or out of the base. */
export const goesToBed = (s: GameState, v: Survivor) => isBedtime(s.time) && v.job === null && !v.watch && !v.away;

export function totalBeds(s: GameState): number {
  return s.buildings.reduce((n, b) => n + (b.built ? bedsOf(s, b) : 0), 0);
}

export function canAfford(s: GameState, cost: Cost): boolean {
  return Object.entries(cost).every(([k, v]) => s.res[k as ResourceId] >= (v ?? 0));
}

export function pay(s: GameState, cost: Cost): void {
  for (const [k, v] of Object.entries(cost)) s.res[k as ResourceId] -= v ?? 0;
}

export function refund(s: GameState, cost: Cost, frac: number): void {
  for (const [k, v] of Object.entries(cost)) s.res[k as ResourceId] += Math.floor((v ?? 0) * frac);
}

export function costText(cost: Cost, frac = 1): string {
  const parts = Object.entries(cost).map(([k, v]) => `${Math.floor((v ?? 0) * frac)} ${k}`);
  return parts.length ? parts.join(', ') : 'free';
}

export function saveGame(s: GameState): void {
  if (!!s.endless !== playingEndless()) return; // never a story game in endless mode's save, or the other way round
  try {
    s.savedAt = Date.now();
    localStorage.setItem(saveKey, JSON.stringify(s));
  } catch {
    // Storage full or blocked: the game still runs, it just won't be saved.
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(saveKey);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState | (Omit<GameState, 'version'> & { version: 1 });
    if (!Array.isArray(s.buildings) || !s.buildings.some((b) => b.type === 'hq')) return null;
    const game = s.version === 1 ? upgradeFrom1(s) : s.version === 2 ? (s as GameState) : null;
    // Saves from before starting sites existed began at the farmstead, on soil.
    if (game && !game.site) game.site = 'farmstead';
    // Saves from before the bigger base and bigger buildings (step 15a)
    if (game && (game.size ?? OLD_MAP_SIZE) !== MAP_SIZE) growBase(game);
    if (game && game.ground?.length !== MAP_SIZE * MAP_SIZE) game.ground = 'd'.repeat(MAP_SIZE * MAP_SIZE);
    if (game) {
      // Saves from before the city map existed
      game.seed ??= Math.floor(Math.random() * 2 ** 31);
      game.city ??= {};
      game.trip ??= null;
      game.notes ??= [];
      game.broadcasts ??= 0;
      game.broadcastTimer ??= 0;
      game.factions ??= newFactions();
      { // a faction added since the save was made (the Ledger, step 19a)
        const fresh = newFactions();
        for (const id of FACTION_IDS) game.factions[id] ??= fresh[id];
      }
      for (const id of FACTION_IDS) fillLife(game.factions[id], id); // saves from before factions had people and supplies
      fillGuards(game);
      game.truces ??= [];
      game.tutorial ??= -1; // games from before the guide existed don't get it
      game.tutorialFought ??= false;
      game.event ??= null;
      // Saves from before step 16: the group is named after where it holds out, and you pick a leader
      game.group ??= defaultGroup(game);
      if (game.leader === undefined && !game.pickLeader && game.survivors.length) game.pickLeader = true;
      game.rumours ??= [];
      game.director ??= newDirector();
      game.wild ??= STREETS_START;
      game.scrap ??= SITES[game.site].scrap;
      game.brass ??= 0;
      game.noise ??= {};
      game.calm ??= 0;
      game.hordes ??= [];
      game.nextHorde ??= Math.max(HORDE_FROM, Math.floor(game.time / 24) + 3);
      game.quiet ??= false;
      game.wildfire ??= 0;
      game.weather ??= newWeather();
      if (game.res.water === undefined) {
        // Saves from before water: a few days' worth in jugs, and what the site has (the Farmstead's well)
        game.res.water = 40;
        placeStartWith(game);
      }
      if (game.res.wood === undefined) {
        // Saves from before wood: a little firewood, and the site's trees
        game.res.wood = 20;
        placeTrees(game, siteOf(game).trees);
      }
      game.woods ??= WOODS_FULL;
      game.fireTonight ??= null;
      game.fireNight ??= false;
      game.attack ??= null;
      game.gaps ??= makeGaps(game.site);
      game.thirstHours ??= 0;
      game.thirstWarned ??= false;
      game.gear ??= [];
      game.watch ??= 0;
      for (const v of game.survivors) {
        v.look ??= randomLook(seeded(game.seed + v.id * 7919));
        v.trait ??= randomTrait(seeded(game.seed + v.id * 104729));
        v.xp ??= 0;
        healthDefaults(v);
      }
      if (!game.trip && !game.errand) for (const v of game.survivors) v.away = v.id === game.owedWork?.id || !!v.post; // only someone working a debt off stays out
      fillCity(game);
      quarryCrew(game);
  if (!game.fog) fogForOldSave(game); // saves from before the fog (step 17b)
      growFog(game); // and from before the country round town (14.16b)
    }
    if (game) applyNames(game); // groups that fell and started over keep their new names
    return game;
  } catch {
    return null;
  }
}

/**
 * Version 1 saves had a 2x2 HQ. It's 3x3 now (so the barn fits): grow it into the space
 * to its right and below, clearing rubble there. If a building is in the way, start over.
 */
function upgradeFrom1(old: Omit<GameState, 'version'>): GameState | null {
  const s = { ...old, version: 2 } as GameState;
  const h = hq(s);
  const grown = { x: h.x, y: h.y, w: SITES.farmstead.hq.w, h: SITES.farmstead.hq.h };
  const inGrown = (x: number, y: number) => x >= grown.x && x < grown.x + grown.w && y >= grown.y && y < grown.y + grown.h;
  if (grown.x + grown.w > OLD_MAP_SIZE - 1 || grown.y + grown.h > OLD_MAP_SIZE - 1) return null;
  for (const b of s.buildings) {
    if (b === h) continue;
    const r = rectOf(b);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inGrown(x, y)) return null;
  }
  s.debris = s.debris.filter((d) => !inGrown(d.x, d.y));
  h.w = grown.w;
  h.h = grown.h;
  return s;
}

/**
 * Moves a save from the smaller base (step 15a) onto the bigger one: the fence moves out and
 * everything inside moves with it, so the old base sits in the middle with new room all
 * round. Buildings are bigger now, so each one grows where it stands if it can (rubble and
 * trees under it are cleared away). One that can't is moved to the nearest free spot.
 */
export function growBase(s: GameState): void {
  const from = s.size ?? OLD_MAP_SIZE;
  const o = Math.floor((MAP_SIZE - from) / 2);
  // The ring of fence stays the ring: its tiles go to the new ring, everything else moves in by o
  const ring = (v: number) => (v <= 0 ? 0 : v >= from - 1 ? MAP_SIZE - 1 : v + o);
  // The ground: the old tiles in the middle, and the new band round them like the nearest old tile
  const old = s.ground?.length === from * from ? s.ground : null;
  let g = '';
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const ox = Math.min(from - 2, Math.max(1, x - o));
      const oy = Math.min(from - 2, Math.max(1, y - o));
      g += old ? old[oy * from + ox] : 'd';
    }
  }
  s.ground = g;
  for (const b of s.buildings) {
    b.x += o;
    b.y += o;
  }
  for (const d of s.debris) {
    d.x += o;
    d.y += o;
  }
  for (const v of s.survivors) {
    v.x += o;
    v.y += o;
    v.tx += o;
    v.ty += o;
  }
  for (const gp of s.gaps ?? []) {
    gp.x = ring(gp.x);
    gp.y = ring(gp.y);
  }
  s.size = MAP_SIZE;

  // Now let each building take its new size: first the ones that stay the same (the HQ,
  // farms, small things), then the grown ones, oldest first
  const placed: Rect[] = [];
  const grew = (b: Building) => b.type !== 'hq' && b.type !== 'farm' && rectOf(b).w * rectOf(b).h > 1;
  const free = (r: Rect) =>
    r.x >= 1 && r.y >= 1 && r.x + r.w <= MAP_SIZE - 1 && r.y + r.h <= MAP_SIZE - 1 &&
    !placed.some((p) => r.x < p.x + p.w && p.x < r.x + r.w && r.y < p.y + p.h && p.y < r.y + r.h);
  const order = [...s.buildings].sort((a, b) => Number(grew(a)) - Number(grew(b)) || (a.type === 'hq' ? -1 : b.type === 'hq' ? 1 : a.id - b.id));
  for (const b of order) {
    const { w, h } = rectOf(b);
    const was = { x: b.x, y: b.y };
    // Grow from where it stood, in whichever direction has room; else the nearest free spot
    let best: { x: number; y: number; d: number } | null = null;
    for (let y = 1; y < MAP_SIZE - 1; y++) {
      for (let x = 1; x < MAP_SIZE - 1; x++) {
        const covers = x <= was.x && was.x < x + w && y <= was.y && was.y < y + h;
        // Growing right and down from where it stood is best, then any other way, then moving
        const d = covers ? (was.x - x + was.y - y) * 0.1 : Math.hypot(x - was.x, y - was.y) + 1;
        if (best && d >= best.d) continue;
        if (free({ x, y, w, h })) best = { x, y, d };
      }
    }
    if (best && b.type !== 'hq') {
      b.x = best.x;
      b.y = best.y;
    }
    const r = rectOf(b);
    placed.push(r);
    s.debris = s.debris.filter((d) => !(d.x >= r.x && d.x < r.x + r.w && d.y >= r.y && d.y < r.y + r.h));
  }
}

/** Gives every zone on this game's map a record, if it doesn't have one yet. */
export function fillCity(s: GameState): void {
  for (const z of zonesFor(s.site)) s.city[z.id] ??= newRecord(s.seed, z);
}

/** The survivors at the base right now (not out on a trip). */
export const home = (s: GameState) => s.survivors.filter((v) => !v.away);

export function clearSave(): void {
  localStorage.removeItem(saveKey);
}
