// The simulation: everything that happens as game time passes.

import { GAMES, gamesDay, resolveGames } from './games';
import { marketMorning, scripDay } from './market';
import { debtsDay } from './loans';
import { charterDay, hiredHome } from './charter';
import { kindledDay, splitDay } from './kindled';
import { guardDay } from './guard';
import { leadersDay } from './leaders';
import { gangTrip, gangsDay } from './gangs';
import { watcherShoots, wolvesDay } from './wolves';
import { bountiesDay, revengeDay, traitorsDay } from './bounties';
import { campTrip, campsDay } from './camps';
import { roadsTick } from './roads';
import { prisonersDay } from './prisoners';
import { outpostsDay, outpostsTick } from './outposts';
import { cutsWoods, incomeOf, usesDay } from './uses';
import { sickWork, sicknessDay, sicknessTick } from './sickness';
import { darkDay } from './dark';
import { creedDay, noWaste, sharing } from './creed';
import { lawsDay } from './laws';
import { spreadDay } from './spread';
import { infamyDay } from './infamy';
import { freezerKeeps, powerDay, powerTick, radioPower, workshopPower } from './power';
import { leadFrom, leadsDay, leadsHome, rescueTick } from './leads';
import { supplyShare, territoryDay } from './territory';
import { MAST_RADIO } from './dam';
import { fogTick, friendsShow, sketchFrom, toldTheWay } from './fog';
import {
  BUILDINGS, BuildingDef, CONCRETE_FARM_MULT, FOOD_PER_SURVIVOR_HOUR, HUNGER_LEAVE_HOURS,
  HUNGRY_MULT, THIRSTY_MULT, THIRST_LEAVE_HOURS, HUNGER_WEAK_HOURS, HUNGER_LEAVE_EVERY, THIRST_WEAK_HOURS, THIRST_LEAVE_EVERY, NEED_RECOVER, WATER_PER_SURVIVOR_HOUR, WATER_STORE, STORM_RAIN, MAP_SIZE, RADIO_HOURS, RADIO_EASY_UP_TO, FOOD_KEEP_DAYS, FOOD_SPOIL_PER_DAY, ResourceId, SITE_BUILDERS, SKILLS, SKILL_BONUS, WALK_SPEED, WATCH_HOURS, WATCH_RANGE,
} from './data';
import {
  Building, GameState, clearHours, Rect, Survivor, hq, makeSurvivor, mostlyConcrete, rectOf, siteOf, totalBeds, touches,
  goesToBed, isBedtime, quartersOf,
} from './state';
import { crossingMishap } from './river';
import {
  CityZone, SITE_POS, cityZone, the, zonesFor,
} from './city';
import { BROADCASTS, BROADCAST_EVERY, FIRST_BROADCAST_HOURS, noteById } from './story';
import { factionsDay, factionsTrip } from './factions';
import { directorDay } from './director';
import { hollowsDay } from './hollows';
import { aimHordes, hordesDay, hordesTick, lureArrive } from './hordes';
import { TREE_WOOD, burningWoods, cutWoods, wildfireDay, woodsDay } from './woods';
import { nestsDay, seeNest } from './nests';
import { strangersTick } from './strangers';
import { humDusk, humFactionsDay, humTick, humWork } from './hum';
import { cutArrive, plantDay } from './plant';
import { pastsDay } from './pasts';
import { newcomer, radioMult, repDay } from './reputation';
import { endsDay, endsTick } from './endings';
import { endlessTick } from './endless';
import { ageWork, bondMult, cellarKeeps, dogDusk, family, kinDay, kinTick, rise, teachMult } from './kin';
import { maybePlant, spiesDay } from './spies';
import { AMMO_COST, AMMO_COST_BRASS, FARM_GROW_HOURS, FARM_START, KITCHEN_SAVE, SCRAP_TRICKLE } from './data';
import { FIRE_BURN, burnDown, burning, cookMult, darkMult, fireTick } from './fire';
import { PATCH_HOURS, PATCH_HP, PATCH_WOOD, REPAIR_HOURS, TRAP_HOURS, TRAP_WOOD, damageMult, duskRoll, homesAtNight, needsPatch, repairCost } from './siege';

const DUSK_HOUR = 18; // when the Hollows outside start gathering, if they're coming
const DAWN_HOUR = 6; // the night watch comes off
const TIRED_HOURS = 10; // after a night on watch
const TIRED_WORK = 0.7; // and how fast they work meanwhile
import { SEASON_DAYS, SEASON_TEXT, WEATHER_TEXT, farmMult, isWet, rollWeather, seasonOf, seasonOn, spoilMult } from './weather';

const SEASON_NEWS = {
  spring: 'Spring is here. Things grow again.',
  summer: 'Summer. Long hot days, and heat waves to come.',
  autumn: 'Autumn. The days shorten, and fog rolls in off the river. Put food by: farms give little in winter.',
  winter: 'Winter has come. Farms grow little until spring, for everyone in the city.',
};

/** At midnight: a new season, and tomorrow's weather. */
function skyDay(s: GameState, day: number, log: Log): void {
  const today = day + 1; // the day that is starting now
  if ((today - 1) % SEASON_DAYS === 0) {
    const season = seasonOn(today);
    log(`${SEASON_TEXT[season].icon} ${SEASON_NEWS[season]}`);
  }
  if (rollWeather(s, today)) log(`${WEATHER_TEXT[s.weather.kind].icon} ${WEATHER_TEXT[s.weather.kind].news}`);
}
import { GEAR } from './gear';
import { isNight } from './zones';
import { RANKS, TRAITS, XP, eatMult, rankOf, workMult } from './traits';
import { W, hurtWork, moraleAll, moraleWork, wellbeingTick } from './wellbeing';
import { bury, mend, newDay, tidy, wear } from './history';
import { homecoming, lifeCrowds, lifeStep, lifeTick } from './life';
import { stashHome, talkTick } from './talk';
import { groupDay, lean, leaderTick } from './group';

export type Log = (msg: string) => void;

/** Hours of radio work to find the next survivor: slower the more of you there are,
 * because fewer people are left out there to answer. */
export function radioHours(s: GameState): number {
  return RADIO_HOURS * Math.max(1, s.survivors.length / RADIO_EASY_UP_TO);
}

/** Food beyond this goes bad slowly. */
export function foodKeeps(s: GameState): number {
  // Food keeps half again as long in the cold
  return s.survivors.length * FOOD_PER_SURVIVOR_HOUR * 24 * FOOD_KEEP_DAYS * (seasonOf(s) === 'winter' ? 1.5 : 1) + freezerKeeps(s) + cellarKeeps(s); // the Freezers (power.ts), a root cellar (kin.ts)
}

export function isHungry(s: GameState): boolean {
  return s.res.food <= 0.001;
}

export function isThirsty(s: GameState): boolean {
  return s.res.water <= 0.001;
}

/** How far hunger (0 to 1) and thirst have set in: they build up over days, not all at once. */
export const hungerLevel = (s: GameState) => Math.min(1, s.hungerHours / HUNGER_WEAK_HOURS);
export const thirstLevel = (s: GameState) => Math.min(1, s.thirstHours / THIRST_WEAK_HOURS);

/** How fast everyone works with what they're short of: down to half speed hungry, 40% with no water. */
export function needMult(s: GameState): number {
  return (1 - (1 - HUNGRY_MULT) * hungerLevel(s)) * (1 - (1 - THIRSTY_MULT) * thirstLevel(s));
}

/** How much water the base can hold: jugs and a tank, and 40 more for every barrel. */
export function waterCap(s: GameState): number {
  return WATER_STORE + s.buildings.reduce((n, b) => n + (b.built ? BUILDINGS[b.type].water?.holds ?? 0 : 0), 0);
}

/** Water drunk per hour: more in a heat wave. */
export function thirst(s: GameState): number {
  return s.survivors.length * WATER_PER_SURVIVOR_HOUR * (s.weather.kind === 'heat' ? 1.5 : 1);
}

/** Water coming in per hour from barrels (rain only, frozen in winter) and wells (steady, half in a heat wave). */
export function waterIn(s: GameState): number {
  const wet = isWet(s) && seasonOf(s) !== 'winter';
  let n = 0;
  for (const b of s.buildings) {
    const w = b.built ? BUILDINGS[b.type].water : undefined;
    if (!w) continue;
    if (w.rain && wet) n += w.rain * (s.weather.kind === 'storm' ? STORM_RAIN : 1);
    if (w.steady) n += w.steady * (s.weather.kind === 'heat' ? 0.5 : 1);
  }
  return n;
}

export function workerPower(v: Survivor, d: BuildingDef, night = false): number {
  return (1 + (d.skill === v.skill ? SKILL_BONUS : 0)) * workMult(v, night) * moraleWork(v.morale) * hurtWork(v) * sickWork(v) * (v.tired ? TIRED_WORK : 1) * humWork(v) * ageWork(v); // kids and elders (kin.ts)
}

/** Experience: log it when someone moves up a rank. */
export function gainXp(v: Survivor, amount: number, log: Log): void {
  const was = rankOf(v.xp);
  v.xp += amount;
  const now = rankOf(v.xp);
  if (now > was) log(`${RANKS[now].icon} ${v.name} is now ${RANKS[now].name.toLowerCase()}: better at their work, and tougher in a fight.`);
}

/** Zones the Watchtower can see and hasn't counted yet, nearest first (not ones a faction holds). */
export function watchable(s: GameState): CityZone[] {
  const me = SITE_POS[s.site];
  const d = (z: CityZone) => Math.hypot(z.x - me.x, z.y - me.y);
  return zonesFor(s.site)
    .filter((z) => d(z) <= WATCH_RANGE && s.city[z.id] && !s.city[z.id].scouted && !s.city[z.id].holder)
    .sort((a, b) => d(a) - d(b));
}

export function hasBonus(s: GameState, b: Building): boolean {
  const bonus = BUILDINGS[b.type].bonus;
  if (!bonus) return false;
  const r = rectOf(b);
  return s.buildings.some((o) => o.built && o.type === bonus.near && touches(r, rectOf(o)));
}

/** How the ground changes a farm's output: rich soil (Farmstead) and raised beds on concrete. */
export function groundMult(s: GameState, b: Building): number {
  if (b.type !== 'farm') return 1;
  return siteOf(s).farmMult * (mostlyConcrete(s, rectOf(b)) ? CONCRETE_FARM_MULT : 1);
}

export interface Rates { out: number; inp: number; bonus: boolean }

/** How much a building makes (and uses) per game hour right now. */
export function buildingRates(s: GameState, b: Building): Rates {
  const d = BUILDINGS[b.type];
  const bonus = hasBonus(s, b);
  if (!b.built || !d.produces) return { out: 0, inp: 0, bonus };
  let power = 0;
  for (const id of b.workers) {
    const v = s.survivors.find((x) => x.id === id);
    if (v) power += workerPower(v, d, isNight(s.time));
  }
  const mult = (bonus ? d.bonus!.mult : 1) * needMult(s) * darkMult(s, rectOf(b)) * cookMult(s, b) * damageMult(b.damage) * groundMult(s, b)
    * (b.type === 'farm' ? farmMult(s) * farmGrowth(b) : 1)
    * (b.type === 'workshop' && s.scrap <= 0 ? SCRAP_TRICKLE : 1)
    * (b.type === 'workshop' ? workshopPower(s) : 1) // power tools, with the Generator running
    * bondMult(s, b); // friends work better together, rivals worse (kin.ts)
  const out = power * d.produces.perWorker * mult;
  return {
    out,
    // The Armory: each round costs materials, less when there's a spent case to reload
    inp: b.type === 'armory' ? out * ammoCost(s) : d.consumes ? power * d.consumes.perWorker * mult : 0,
    bonus,
  };
}

/** How many people the Kitchens cook for (12h): it makes no food, but hot meals waste less. */
export function cookedFor(s: GameState): number {
  let n = 0;
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    if (!b.built || !d.cooks || !b.workers.length) continue;
    let power = 0;
    for (const id of b.workers) {
      const v = s.survivors.find((x) => x.id === id);
      if (v) power += workerPower(v, d, isNight(s.time));
    }
    n += power * d.cooks * (hasBonus(s, b) ? d.bonus!.mult : 1) * cookMult(s, b) * darkMult(s, rectOf(b)) * damageMult(b.damage) * needMult(s);
  }
  return n;
}

/** What share of the usual food everyone eats: less, for those the Kitchen cooks for. */
export function eatShare(s: GameState): number {
  const people = s.survivors.length;
  return people ? 1 - KITCHEN_SAVE * Math.min(1, cookedFor(s) / people) : 1;
}

/** Materials for one round at the Armory: a new one, or a spent case reloaded. */
export const ammoCost = (s: GameState) => (s.brass >= 1 ? AMMO_COST_BRASS : AMMO_COST);

/** A new farm starts small and comes into full crop over a few days. */
export function farmGrowth(b: Building): number {
  return b.grown === undefined ? 1 : FARM_START + (1 - FARM_START) * Math.min(1, b.grown / FARM_GROW_HOURS);
}

/** Net change per game hour for each resource, for the top bar. */
export function netRates(s: GameState): Record<ResourceId, number> {
  const net: Record<ResourceId, number> = { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 };
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    if (!d.produces) continue;
    const r = buildingRates(s, b);
    net[d.produces.res] += r.out;
    if (d.consumes) net[d.consumes.res] -= r.inp;
  }
  for (const z of zonesFor(s.site)) {
    if (!s.city[z.id]?.claimed || burningWoods(s, z.id)) continue;
    const share = supplyShare(s, z.id); // cut off from your land: half is lost on the way (territory.ts)
    for (const [k, v] of Object.entries(incomeOf(s, z))) net[k as ResourceId] += ((k === 'wood' && cutsWoods(s, z) && s.woods <= 0 ? 0 : v ?? 0) * share) / 24; // by what it's used for (uses.ts)
  }
  net.food -= s.survivors.length * FOOD_PER_SURVIVOR_HOUR * eatShare(s) * lean(s).eat * sharing(s);
  net.water += (s.res.water < waterCap(s) ? waterIn(s) : 0) - thirst(s);
  net.wood -= s.buildings.filter((b) => burning(s, b)).length * FIRE_BURN;
  // Spoiling shows in the rate, so a big pile that stops growing makes sense
  net.food -= Math.max(0, s.res.food - foodKeeps(s)) * (FOOD_SPOIL_PER_DAY / 24) * spoilMult(s) * noWaste(s);
  return net;
}

export function siteKeyBuilding(b: Building): string {
  return `b${b.id}`;
}
export function siteKeyDebris(x: number, y: number): string {
  return `d${x},${y}`;
}

/** Advance the game by dt game hours. */
export function tick(s: GameState, dt: number, log: Log): void {
  if (dt <= 0) return;
  const dayBefore = Math.floor(s.time / 24);
  const duskBefore = Math.floor((s.time - DUSK_HOUR) / 24);
  const dawnBefore = Math.floor((s.time - DAWN_HOUR) / 24);
  s.time += dt;
  for (const v of s.survivors) if (v.tired) v.tired = Math.max(0, v.tired - dt);
  if (!s.trip) hiredHome(s, log, 'trip'); // the Ledger's guards go home when the trip is over (charter.ts)
  if (Math.floor((s.time - DAWN_HOUR) / 24) !== dawnBefore) {
    // The night watch comes off: they'll be dragging their feet all day (night owls don't mind)
    const watched = s.survivors.filter((v) => v.watch && !v.away && v.trait !== 'nightowl');
    for (const v of watched) v.tired = TIRED_HOURS;
    newDay(s);
  }
  if (Math.floor((s.time - DUSK_HOUR) / 24) !== duskBefore) {
    humDusk(s, log); // the Hum: someone new may hear it tonight, someone far gone may go
    duskRoll(s, log); // do the Hollows come for you tonight? (someone who hears the Hum may warn you)
    dogDusk(s, log); // the dog knows first (kin.ts)
    homesAtNight(s, log); // and for the factions' homes: the same rules
    aimHordes(s, log); // the hordes in town pick where to go tonight
  }
  if (Math.floor(s.time / 24) !== dayBefore) {
    skyDay(s, Math.floor(s.time / 24), log);
    hollowsDay(s, Math.floor(s.time / 24), log);
    hordesDay(s, Math.floor(s.time / 24), log);
    nestsDay(s, Math.floor(s.time / 24), log);
    woodsDay(s);
    wildfireDay(s, Math.floor(s.time / 24), log);
    repDay(s, log); // what the roads say about you first: the factions and strangers act on it
    gamesDay(s, log); // fight night at the quarry: the word goes out before anyone moves
    factionsDay(s, Math.floor(s.time / 24), log);
    marketMorning(s, log); // market day at the Town Square (market.ts)
    scripDay(s, log);
    debtsDay(s, log); // the Ledger's collectors (loans.ts)
    charterDay(s, log);
    splitDay(s, log); // the Choir may split, and the Kindled walk out (kindled.ts)
    kindledDay(s, log);
    guardDay(s, log); // the Guard come south, and desert (guard.ts)
    leadersDay(s, log); // the factions' leaders (leaders.ts)
    gangsDay(s, log); // gangs and their hideouts (gangs.ts)
    wolvesDay(s, log); // lone wolves and wanderers (wolves.ts)
    bountiesDay(s, log); // prices on heads (bounties.ts)
    revengeDay(s, log);
    traitorsDay(s, log);
    campsDay(s, log); // small camps (camps.ts)
    prisonersDay(s, log);
    outpostsDay(s, log);
    usesDay(s, log); // fields, workshops and the rest come ready (uses.ts)
    sicknessDay(s, log);
    darkDay(s, log);
    creedDay(s, log);
    lawsDay(s, log);
    spreadDay(s, log);
    infamyDay(s, log); // the city's name for you, beliefs fading, old crimes (infamy.ts) // beliefs spreading both ways, and your group splitting (spread.ts) // trouble inside the walls, and your laws (laws.ts) // beliefs taking hold, and what they bring (creed.ts) // the marks dark acts leave (dark.ts) // fever: how it starts, spreads and ends (sickness.ts) // outposts send home what they make, and get attacked (outposts.ts) // prisoners, theirs and yours (prisoners.ts)
    spiesDay(s, log);
    groupDay(s, log); // a new leader tested, and the factions sizing you up as a rival
    humFactionsDay(s, Math.floor(s.time / 24), log);
    plantDay(s, log);
    powerDay(s, log); // the hand pumps on the fuel tanks (power.ts)
    leadsDay(s, log); // calls for help on the radio, and stashes found by others (leads.ts)
    territoryDay(s, log); // factions that don't trust you, uneasy where your land touches theirs (territory.ts)
    pastsDay(s, Math.floor(s.time / 24));
    directorDay(s, log);
    endsDay(s, log); // the roads to the endings, and the factions on them (endings.ts, step 26)
    kinDay(s, log); // kids, friends, requests, pets, rats, wear and storms (kin.ts, step 25)
    friendsShow(s, log); // factions that trust you show you their part of town
  }
  travel(s, 'trip', dt, log);
  travel(s, 'errand', dt, log); // the second team, out at the same time (step 24d)
  if (s.games?.open && s.games.day === Math.floor(s.time / 24) + 1 && s.time % 24 >= GAMES.HOUR) resolveGames(s, log); // the fights, with or without you
  if (Math.floor(s.time) !== Math.floor(s.time - dt)) outpostsTick(s, log); // the lookout keeps watch
  if (Math.floor(s.time) !== Math.floor(s.time - dt)) roadsTick(s, log); // wanderers on the roads (roads.ts)
  if (Math.floor(s.time) !== Math.floor(s.time - dt)) fogTick(s); // the base looks out, the road is seen (fog.ts)
  endlessTick(s, log); // endless mode: waves and today's challenges (endless.ts, step 27)
  endsTick(s, dt, log); // a party gone north to the mast (endings.ts)
  kinTick(s, dt, log); // people out looking for their own, and friends lost (kin.ts)
  hordesTick(s, dt, log);

  // Claimed zones send their share home, a little every hour
  for (const z of zonesFor(s.site)) {
    if (!s.city[z.id]?.claimed || burningWoods(s, z.id)) continue; // a wildfire round the Sawmill: nothing comes
    const share = supplyShare(s, z.id); // cut off from your land: half is lost on the way (territory.ts)
    for (const [k, v] of Object.entries(incomeOf(s, z))) { // by what it's used for (uses.ts)
      const n = ((v ?? 0) / 24) * dt * share;
      s.res[k as ResourceId] += k === 'wood' && cutsWoods(s, z) ? cutWoods(s, n) : n; // the Sawmill and the woodlots cut from the woods everyone shares
    }
  }
  const hungerMult = needMult(s);

  // 1. Production
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    if (!d.produces) continue;
    // A new farm grows into its crop, worked or not
    if (b.type === 'farm' && b.built && b.grown !== undefined && b.grown < FARM_GROW_HOURS) {
      b.grown = Math.min(FARM_GROW_HOURS, b.grown + dt);
      if (b.grown >= FARM_GROW_HOURS) log('🌱 A new Farm has come into full crop.');
    }
    const r = buildingRates(s, b);
    if (r.out <= 0) continue;
    let frac = 1;
    if (d.consumes && r.inp > 0) {
      const need = r.inp * dt;
      frac = Math.min(1, s.res[d.consumes.res] / need);
      s.res[d.consumes.res] -= need * frac;
    }
    const made = r.out * dt * frac;
    s.res[d.produces.res] += made;
    // The Workshop picks the scrap round the base clean; the Armory uses up the spent cases
    if (b.type === 'workshop' && s.scrap > 0) {
      s.scrap = Math.max(0, s.scrap - made);
      if (s.scrap <= 0) log('🔧 The scrap round the base is picked clean. The Workshop\'s hands have to range further for it now: half as fast. Trips into town bring more.');
    }
    if (b.type === 'armory') s.brass = Math.max(0, s.brass - made);
  }

  // 1b. Experience from work
  for (const b of s.buildings) {
    if (!b.built || !b.workers.length) continue;
    const d = BUILDINGS[b.type];
    for (const id of b.workers) {
      const v = s.survivors.find((x) => x.id === id);
      if (v) gainXp(v, dt * (d.trains ? XP.TRAIN : d.skill === v.skill ? XP.JOB_MATCHED : XP.JOB_OTHER) * teachMult(s, b, v), log); // faster beside an elder (kin.ts)
    }
  }

  // 1c. The Watchtower: the lookout counts the Hollows in zones near the base
  const tower = s.buildings.find((b) => b.built && BUILDINGS[b.type].watches && b.workers.length);
  const near = tower ? watchable(s) : [];
  if (tower && near.length) {
    const d = BUILDINGS[tower.type];
    s.watch += dt * tower.workers.reduce((n, id) => {
      const v = s.survivors.find((x) => x.id === id);
      return n + (v ? workerPower(v, d, isNight(s.time)) : 0);
    }, 0) * needMult(s) * darkMult(s, rectOf(tower));
    if (s.watch >= WATCH_HOURS) {
      s.watch = 0;
      const z = near[0];
      s.city[z.id].scouted = true;
      seeNest(s, z.id);
      const who = s.survivors.find((x) => x.id === tower.workers[0]);
      log(`🔭 From the Watchtower, ${who?.name ?? 'the lookout'} counted ${s.city[z.id].undead} Hollows at ${the(z.name)}.`);
    }
  }

  // 2. Eating, and food going off when there's far more than anyone can eat
  const extra = s.res.food - foodKeeps(s);
  if (extra > 0) s.res.food -= extra * (FOOD_SPOIL_PER_DAY / 24) * spoilMult(s) * noWaste(s) * dt; // Hunger: nothing goes to waste
  const eat = s.survivors.reduce((n, v) => n + eatMult(v), 0) * FOOD_PER_SURVIVOR_HOUR * eatShare(s) * lean(s).eat * sharing(s) * dt; // Mercy: shared stores
  if (s.res.food >= eat) {
    s.res.food -= eat;
    s.hungerHours = Math.max(0, s.hungerHours - NEED_RECOVER * dt);
    if (s.res.food > 1) s.hungryWarned = false;
  } else {
    s.res.food = 0;
    s.hungerHours += dt;
    if (!s.hungryWarned) {
      s.hungryWarned = true;
      log('Food has run out! Hunger will slow everyone down over the next days, and after four days people start leaving. Build or staff a Farm.');
    }
    if (s.hungerHours >= HUNGER_LEAVE_HOURS && s.survivors.length > 0) {
      s.hungerHours = HUNGER_LEAVE_HOURS - HUNGER_LEAVE_EVERY;
      const leaver = s.survivors.find((v) => v.job === null && !v.away) ?? s.survivors[s.survivors.length - 1];
      removeSurvivor(s, leaver);
      log(`${leaver.name} left to find food somewhere else.`);
    }
  }

  // 2a. Water: barrels and wells fill the store, everyone drinks, and nobody lasts long without it
  s.res.water = Math.min(waterCap(s), s.res.water + waterIn(s) * dt);
  const drink = thirst(s) * dt;
  if (s.res.water >= drink) {
    s.res.water -= drink;
    s.thirstHours = Math.max(0, s.thirstHours - NEED_RECOVER * dt);
    if (s.res.water > thirst(s) * 24) s.thirstWarned = false;
    else if (!s.thirstWarned && s.survivors.length) {
      s.thirstWarned = true;
      log('💧 Water is running low: less than a day left. Build a Well, or Rain Barrels for when it rains.');
    }
  } else {
    if (s.thirstHours === 0 && s.survivors.length) log('💧 The water has run out! Thirst will slow everyone down within a day, and after two days people start leaving.');
    s.res.water = 0;
    s.thirstHours += dt;
    if (s.thirstHours >= THIRST_LEAVE_HOURS && s.survivors.length > 0) {
      s.thirstHours = THIRST_LEAVE_HOURS - THIRST_LEAVE_EVERY;
      const leaver = s.survivors.find((v) => v.job === null && !v.away) ?? s.survivors[s.survivors.length - 1];
      removeSurvivor(s, leaver);
      log(`${leaver.name} left to find water somewhere else.`);
    }
  }

  // 2a. Fires: they burn wood at night, and sparks may catch a wooden building
  fireTick(s, dt, log, (b) => burnDown(s, b));
  powerTick(s, dt, log); // the Generator burns fuel (power.ts)
  rescueTick(s, log); // someone else gets to them, or the call runs out (leads.ts)

  // 2b. Wounds, bites and morale
  wellbeingTick(s, dt, log, (v) => removeSurvivor(s, v));
  sicknessTick(s, dt);
  humTick(s, dt, log, (v) => removeSurvivor(s, v));
  leaderTick(s, log); // the leader gone (dead, walked off, turned): you pick the next

  // 3. Construction and rubble clearing, done by idle survivors
  const anchors = new Map<number, Rect>();
  // Builders go first: they work twice as fast.
  const idle = s.survivors
    .filter((v) => v.job === null && !v.away && !goesToBed(s, v) && !(v.watch && isBedtime(s.time)))
    .sort((a, b) => (b.skill === 'builder' ? 1 : 0) - (a.skill === 'builder' ? 1 : 0));
  for (const v of s.survivors) v.site = null;
  let next = 0;
  const sites: { key: string; rect: Rect; work: (amount: number) => void; mend?: boolean }[] = [];
  const lead = lean(s); // the leader's skill: a Builder builds faster, a Mechanic mends faster
  for (const b of s.buildings) {
    if (b.built) continue;
    sites.push({
      key: siteKeyBuilding(b),
      rect: rectOf(b),
      work: (amount) => {
        b.progress += amount;
        const d = BUILDINGS[b.type];
        if (b.progress >= d.buildHours) {
          b.built = true;
          b.builtAt = s.time;
          b.progress = d.buildHours;
          if (b.type === 'farm') b.grown = 0; // a new farm: the crop takes a few days to come in
          log(`${d.name} finished!`);
        }
      },
    });
  }
  // Buildings the undead wrecked: idle hands mend them, for a few materials
  for (const b of s.buildings) {
    if (!b.built || !(b.damage ?? 0)) continue;
    const cost = repairCost(b.type, b.damage!);
    if (s.res.materials < cost) continue;
    sites.push({
      mend: true,
      key: siteKeyBuilding(b),
      rect: rectOf(b),
      work: (amount) => {
        b.repair = (b.repair ?? 0) + amount;
        if (b.repair >= REPAIR_HOURS * b.damage!) {
          s.res.materials -= repairCost(b.type, b.damage!);
          b.damage = 0;
          b.repair = 0;
          log(`🔨 The ${BUILDINGS[b.type].name} is mended.`);
        }
      },
    });
  }
  // Fire traps that went off: idle hands re-lay them with wood
  for (const b of s.buildings) {
    if (b.type !== 'firetrap' || !b.spent || s.res.wood < TRAP_WOOD) continue;
    sites.push({
      mend: true,
      key: `t${b.id}`,
      rect: rectOf(b),
      work: (amount) => {
        b.repair = (b.repair ?? 0) + amount;
        if (b.repair < TRAP_HOURS) return;
        s.res.wood -= TRAP_WOOD;
        b.spent = false;
        b.repair = 0;
        log('🪵 A fire trap is laid again.');
      },
    });
  }
  // Gaps in the fence: idle hands board them up with wood
  for (const g of s.gaps) {
    if (!needsPatch(g) || s.res.wood < PATCH_WOOD) continue;
    sites.push({
      mend: true,
      key: `g${g.x},${g.y}`,
      rect: { x: g.x, y: g.y, w: 1, h: 1 },
      work: (amount) => {
        g.work = (g.work ?? 0) + amount;
        if (g.work < PATCH_HOURS) return;
        s.res.wood -= PATCH_WOOD;
        g.work = 0;
        if (g.down) {
          // A stretch they pushed down: stood back up and wired, it's fence again
          s.gaps = s.gaps.filter((o) => o !== g);
          mend(s, g.x, g.y);
          log(`🪵 A stretch of fence the Hollows pushed down is standing again. ${s.gaps.filter(needsPatch).length || 'No'} gaps left open.`);
          return;
        }
        g.patch = PATCH_HP;
        log(`🪵 A gap in the fence is boarded up. ${s.gaps.filter(needsPatch).length || 'No'} left open.`);
      },
    });
  }
  for (const deb of s.debris) {
    if (!deb.marked) continue;
    sites.push({
      key: siteKeyDebris(deb.x, deb.y),
      rect: { x: deb.x, y: deb.y, w: 1, h: 1 },
      work: (amount) => {
        deb.progress += amount;
        if (deb.progress >= clearHours(deb)) {
          s.debris = s.debris.filter((o) => o !== deb);
          if (deb.tree) s.res.wood += TREE_WOOD;
          else s.res.materials += siteOf(s).clearReward;
        }
      },
    });
  }
  for (const site of sites) {
    let power = 0;
    for (let i = 0; i < SITE_BUILDERS && next < idle.length; i++) {
      const v = idle[next++];
      v.site = site.key;
      anchors.set(v.id, site.rect);
      power += (v.skill === 'builder' ? 2 : 1) * workMult(v, isNight(s.time)) * moraleWork(v.morale) * hurtWork(v) * sickWork(v) * (v.tired ? TIRED_WORK : 1) * humWork(v) * ageWork(v);
      gainXp(v, dt * (v.skill === 'builder' ? XP.JOB_MATCHED : XP.JOB_OTHER), log);
    }
    if (power > 0) site.work(power * hungerMult * darkMult(s, site.rect) * (site.mend ? lead.repair : lead.build) * dt);
  }

  // 4. Radio tower brings new survivors
  const radio = s.buildings.find((b) => b.built && BUILDINGS[b.type].recruit && b.workers.length > 0);
  if (radio) {
    const d = BUILDINGS[radio.type];
    const power = radio.workers.reduce((n, id) => {
      const v = s.survivors.find((x) => x.id === id);
      return n + (v ? workerPower(v, d, isNight(s.time)) : 0);
    }, 0);
    if (totalBeds(s) > s.survivors.length) {
      s.bedWarned = false;
      s.radioTimer += power * hungerMult * darkMult(s, rectOf(radio)) * siteOf(s).radioMult * radioMult(s) * radioPower(s) * (s.city['radio-station']?.claimed ? MAST_RADIO : 1) * dt;
      if (s.radioTimer >= radioHours(s)) {
        s.radioTimer = 0;
        const v = makeSurvivor(s);
        const why = newcomer(s, v);
        maybePlant(s, v); // secretly someone's? Nobody can tell
        moraleAll(s, W.JOINED);
        s.survivors.push(v);
        log(`${v.name} (${SKILLS[v.skill].name}, ${TRAITS[v.trait].name.toLowerCase()}) heard your radio and joined!${why}`);
        toldTheWay(s, v.name, log);
        if (totalBeds(s) > s.survivors.length) family(s, v, log); // now and then they bring a kid or an elder (kin.ts)
      }
    } else if (!s.bedWarned) {
      s.bedWarned = true;
      log('Someone answered the radio, but there are no free beds. Build a Shelter.');
    }
  }

  // 4a. Strangers find the base on foot now and then, beds or not
  strangersTick(s, dt, log);

  // 4b. The radio picks up North Light now and then
  if (radio) {
    s.broadcastTimer += dt;
    const need = s.broadcasts === 0 ? FIRST_BROADCAST_HOURS : BROADCAST_EVERY;
    if (s.broadcastTimer >= need) {
      s.broadcastTimer = 0;
      s.broadcasts++;
      log(s.broadcasts === 1
        ? "📻 The Radio Tower picked up a voice calling itself North Light. It's in the Journal."
        : `📻 North Light is on the radio again. Message ${Math.min(s.broadcasts, BROADCASTS.length)} is in the Journal.`);
    }
  }

  // 5. Walking: everyone drifts around the place they belong
  const h = hq(s);
  const hr = rectOf(h);
  const home: Rect = {
    x: Math.max(1, hr.x - 1), y: Math.max(1, hr.y - 1),
    w: Math.min(MAP_SIZE - 2, hr.x + hr.w) - Math.max(1, hr.x - 1) + 1,
    h: Math.min(MAP_SIZE - 2, hr.y + hr.h) - Math.max(1, hr.y - 1) + 1,
  };
  // Life at the base (life.ts, step 15e): habits, supper, the fire, and moments like a funeral
  lifeTick(s, dt, log);
  const busyOf = (v: Survivor): 'idle' | 'work' | 'bed' | 'watch' =>
    anchors.has(v.id) || v.job !== null ? 'work' : goesToBed(s, v) ? 'bed' : v.watch && isBedtime(s.time) ? 'watch' : 'idle';
  const crowds = lifeCrowds(s, busyOf);
  for (const v of s.survivors) {
    v.sleeping = false;
    if (v.away) continue;
    let anchor = anchors.get(v.id);
    if (!anchor && v.job !== null) {
      const b = s.buildings.find((x) => x.id === v.job);
      if (b) anchor = rectOf(b);
    }
    const busy = busyOf(v);
    const was = v.x + v.y;
    if (lifeStep(s, v, busy, dt, crowds)) {
      if (v.x + v.y !== was) wear(s, v, dt);
      continue;
    }
    if (!anchor && goesToBed(s, v)) {
      // Bedtime: off to their bed in the Barn or a Shelter (no bed: a blanket by the HQ)
      const q = quartersOf(s, v);
      if (q) {
        const r = rectOf(q);
        anchor = { x: r.x + 0.3, y: r.y + 0.4, w: Math.max(0.4, r.w - 0.6), h: Math.max(0.4, r.h - 0.7) };
      }
      v.sleeping = !q || inside(rectOf(q), v.x, v.y);
    }
    // The night watch makes the rounds inside the fence
    if (!anchor && v.watch && isBedtime(s.time)) anchor = { x: 1.5, y: 1.5, w: MAP_SIZE - 4, h: MAP_SIZE - 4 };
    walk(v, anchor ?? home, dt);
    if (v.x + v.y !== was) wear(s, v, dt); // a path wears in where people walk
  }
  tidy(s, idle.length, dt);
  // Now and then someone says something (talk.ts, step 15f)
  talkTick(s, log);
}

function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function walk(v: Survivor, r: Rect, dt: number): void {
  const pick = () => {
    v.tx = r.x + 0.2 + Math.random() * (r.w - 0.4);
    v.ty = r.y + 0.2 + Math.random() * (r.h - 0.4);
  };
  if (!inside(r, v.tx, v.ty)) pick();
  const dx = v.tx - v.x;
  const dy = v.ty - v.y;
  const dist = Math.hypot(dx, dy);
  const step = WALK_SPEED * dt;
  if (dist > step) {
    v.x += (dx / dist) * step;
    v.y += (dy / dist) * step;
  } else {
    v.x = v.tx;
    v.y = v.ty;
    v.wait -= dt;
    if (v.wait <= 0) {
      v.wait = 1 + Math.random() * 2;
      pick();
    }
  }
}

/** Trips on the road. A squad that reaches its zone waits there (hours 0) for main.ts to start the fight. */
function travel(s: GameState, slot: 'trip' | 'errand', dt: number, log: Log): void {
  const t = s[slot];
  if (!t || t.hours <= 0) return;
  t.hours = Math.max(0, t.hours - dt);
  if (t.hours > 0) return;
  const z = cityZone(t.zone);
  const name = z?.name ?? 'zone';
  const people = s.survivors.filter((v) => t.ids.includes(v.id));
  if (t.kind === 'lure' && t.phase === 'out') {
    // They make a racket there: pots, a car horn, a flare. Then they run for it.
    log(`📢 ${people.map((p) => p.name).join(' and ')} made a racket at ${the(name)}. Any horde in town will have heard.`);
    const caught = lureArrive(s, t.zone, t.ids, log);
    for (const v of people.filter((p) => caught.includes(p.id))) {
      removeSurvivor(s, v);
      bury(s, v.name, `caught by a horde at ${the(name)}, making noise to draw it off`);
      rise(s, v, t.zone); // nobody could bring them home (kin.ts)
      moraleAll(s, W.FRIEND_FELL);
      log(`💀 The horde was right there at ${the(name)}. ${v.name} didn't get away.`);
    }
    t.ids = t.ids.filter((id) => !caught.includes(id));
    if (!t.ids.length) {
      s[slot] = null;
      return;
    }
    t.phase = 'back';
    t.hours = t.leg;
  } else if (t.kind === 'cut' && t.phase === 'out') {
    // At the north feeder, in the dark, with a pair of cutters
    const v = people[0];
    if (v && cutArrive(s, v.name, v.skill === 'scout', isNight(s.time), log)) v.injury += 4;
    t.phase = 'back';
    t.hours = t.leg;
  } else if (t.kind === 'lure' || t.kind === 'cut') {
    crossingMishap(t.via, people, null, log);
    for (const v of people) v.away = false;
    homecoming(s, t.ids);
    s[slot] = null;
    log(`${people.map((p) => p.name).join(' and ')} ${people.length === 1 ? 'is' : 'are'} back from ${the(name)}.`);
  } else if (t.kind === 'scout') {
    const r = s.city[t.zone];
    if (r) r.scouted = true;
    seeNest(s, t.zone);
    stashHome(s, t.zone, people.map((p) => p.name), log);
    leadsHome(s, t.zone, people.map((p) => p.name), log); // what a note said was hidden here
    crossingMishap(t.via, people, null, log);
    for (const v of people) v.away = false;
    gangTrip(s, t, people, log); // gangs on the way home (gangs.ts)
    watcherShoots(s, t.zone, people, log);
    campTrip(s, t.zone, log);
    homecoming(s, t.ids);
    s[slot] = null;
    log(`${people[0]?.name ?? 'The scout'} is back from ${the(name)}${r ? `: ${r.undead} undead inside.${r.nest ? ' The Hollows have made a nest there.' : ''} Tap it on the map.` : '.'}`);
    factionsTrip(s, t.zone, log);
  } else if (t.phase === 'back') {
    crossingMishap(t.via, people, t.carry, log);
    for (const v of people) v.away = false;
    gangTrip(s, t, people, log); // gangs on the way home (gangs.ts)
    watcherShoots(s, t.zone, people, log);
    campTrip(s, t.zone, log);
    homecoming(s, t.ids);
    for (const k of Object.keys(t.carry) as ResourceId[]) s.res[k] += t.carry[k];
    if (t.fuel) s.fuel = (s.fuel ?? 0) + t.fuel; // siphoned on the way out
    for (const id of t.notes) if (!s.notes.includes(id)) {
      s.notes.push(id);
      sketchFrom(s, id, log); // a sketched map on the back
      leadFrom(s, id, log); // or where something else was hidden (leads.ts)
    }
    stashHome(s, t.zone, people.map((p) => p.name), log);
    leadsHome(s, t.zone, people.map((p) => p.name), log);
    if (t.gear?.length) {
      s.gear.push(...t.gear);
      log(`New gear in the stash: ${t.gear.map((g) => `${GEAR[g].icon} ${GEAR[g].name}`).join(', ')}. Tap someone in the Barn to put it on.`);
    }
    s[slot] = null;
    const got = [...(Object.keys(t.carry) as ResourceId[]).filter((k) => t.carry[k] > 0).map((k) => `${Math.floor(t.carry[k])} ${k}`), ...(t.fuel ? [`${t.fuel} fuel`] : [])].join(', ');
    log(`The squad is home from ${the(name)}${got ? ` with ${got}` : ''}.`);
    if (t.notes.length) log(`New in the Journal: ${t.notes.map((id) => `"${noteById(id)?.title}"`).join(', ')}.`);
    factionsTrip(s, t.zone, log);
  }
}

export function removeSurvivor(s: GameState, v: Survivor): void {
  for (const b of s.buildings) b.workers = b.workers.filter((id) => id !== v.id);
  s.survivors = s.survivors.filter((x) => x !== v);
}
