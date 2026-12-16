// The four factions of Kestrel Falls: who they are, how they feel about you and each other,
// and everything they do: clues before you meet them, the first meeting, requests, trade,
// demands, raids and gifts. All of it works on the saved GameState.

import { fightNight } from './games';
import { MARKET, marketDay } from './market';
import { reachNorth } from './guard';
import { battleLoss } from './leaders';
import { AMMO_COST, AMMO_COST_BRASS, BRASS_BACK, BUILDINGS, SCRAP_TRICKLE, WATER_PER_SURVIVOR_HOUR, FOOD_KEEP_DAYS, FOOD_PER_SURVIVOR_HOUR, FOOD_SPOIL_PER_DAY, RADIO_EASY_UP_TO, RADIO_HOURS, ResourceId, SkillId } from './data';
import { CITY, cityZone, newRecord, the, zonesFor } from './city';
import { reveal } from './fog';
import { GameState, makeSurvivor, totalBeds } from './state';
import { W, moraleAll } from './wellbeing';
import { Look, Outfit, factionLook } from './people';
import { isBarricaded } from './uses';
import { fromStreets, makeNoise, theDeadRise } from './hollows';
import { hearGuns } from './director';
import { dayOf, farmMult, isWet, seasonOf, spoilMult } from './weather';
import { walk } from './dark';
import { cutWoods } from './woods';
import { BURN_WOOD } from './nests';
import { deed, raidGoes, tollWait } from './reputation';
import { SPY, hasSpyIn, listening, mySpyAt, spiesFall } from './spies';
import { G as GROUP, groupName, leaderHere, leaderOf, tollTest } from './group';

export type FactionId = 'tollmen' | 'choir' | 'mercy' | 'grid' | 'ledger' | 'kindled' | 'guard' | 'grange' | 'yard' | 'harlan';
export const FACTION_IDS: FactionId[] = ['tollmen', 'choir', 'mercy', 'grid', 'ledger', 'kindled', 'guard', 'grange', 'yard', 'harlan'];

type Res = Partial<Record<ResourceId, number>>;

export interface FactionDef {
  id: FactionId;
  name: string;
  icon: string;
  color: string;
  home: string; // city zone id of their home
  who: string; // shown once met
  likes: string;
  hates: string;
  friendGift: Res; // sent every day when Friendly (twice as much when Allied)
  trades: { give: Res; get: Res; note?: string }[];
  clues: string[]; // signs of them before you meet, in order
  meet: string; // the first meeting; {where} is filled in
  meetChoices: [string, string]; // [the kind answer, the hard answer]
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  tollmen: {
    id: 'tollmen', name: 'The Tollmen', icon: '⛓', color: '#d0703a', home: 'bridge',
    who: 'The crew from the Kestrel quarry: blasters, drillers and truck drivers. In the first week they blew the bridges to stop what came down from the north, and kept the one left standing. They charge anyone who crosses. Their armour is cut from road signs and tyres.',
    likes: 'Strength, a kept word, anyone who stands up to them. Arguments are settled in the Pit at the quarry, one on one.',
    hates: 'Weakness, liars, and anyone who refuses their tolls. They go back for their own, alive or dead.',
    friendGift: { ammo: 2 },
    trades: [
      { give: { food: 15 }, get: { ammo: 8 } },
      { give: { materials: 15 }, get: { ammo: 6 } },
    ],
    clues: [
      'A zone your people passed through had been picked clean. Every Hollow inside had a neat hole in its head.',
      'Someone has painted on a road sign near the highway: "BRIDGE TOLL: 5 CANS A HEAD".',
      'Engines on the highway last night. Several of them, heading for the bridge.',
      'A quarry truck on the north road, its bed full of drill rods. A boom like distant thunder from up the river, and dust over the trees.',
    ],
    meet: 'A pickup with road-sign armour bolted to its doors blocks the way {where}. Dust-grey overalls, ear defenders round their necks: the Tollmen, the quarry crew who blew the bridges. "We kept this town alive and nobody said thanks. The roads are ours now. Toll is 15 food. Pay, and we\'ll remember your face."',
    meetChoices: ['Pay 15 food', 'Refuse'],
  },
  choir: {
    id: 'choir', name: 'The Lantern Choir', icon: '🔔', color: '#b0a8d8', home: 'church',
    who: 'A quiet cult in grey robes, with lanterns and bells. They believe the Hollows are lost souls to be guided, not killed.',
    likes: 'Quiet, sneaking past, sparing Hollows.',
    hates: 'Gunfire near their home, and killing many Hollows.',
    friendGift: { food: 3 },
    trades: [
      { give: { materials: 10 }, get: { food: 12 } },
      { give: { ammo: 10 }, get: { food: 10 }, note: 'They bury the bullets.' },
      { give: { materials: 8 }, get: { water: 20 }, note: 'From the old well in the churchyard.' },
    ],
    clues: [
      'A small brass bell ringing far off in the night. It goes on for an hour, then stops.',
      'Your people found Hollows tied to a fence with soft rope, calm and swaying. Someone had wrapped their bites in clean cloth.',
      'Lights moving in a line through the fields at night, like a slow procession.',
    ],
    meet: 'A woman in a grey robe steps out {where}, a lantern in one hand and a bell in the other. A Hollow follows her on a soft rope, calm as a sleepwalker. "We are the Lantern Choir. Please. Don\'t hurt this one. It\'s only lost."',
    meetChoices: ['Let them pass', 'Put the Hollow down'],
  },
  mercy: {
    id: 'mercy', name: 'Mercy Ward', icon: '✚', color: '#7ac8c0', home: 'hospital',
    who: 'Nurses and doctors holding Kestrel Mercy Hospital, in scrubs and face masks. They want a cure.',
    likes: 'Food and supplies for the sick, and people who help the wounded.',
    hates: 'Raiders, and anyone who turns the wounded away.',
    friendGift: { food: 2, materials: 2 },
    trades: [
      { give: { food: 15 }, get: { materials: 10 } },
      { give: { materials: 15 }, get: { ammo: 5 }, note: 'From the police lockers they emptied for safety.' },
    ],
    clues: [
      'A poster taped to a lamp post, still fresh: "KESTREL MERCY NEEDS BLOOD DONORS. COME TO THE SIDE DOOR. KNOCK THREE TIMES."',
      'A voice on the radio, not North Light: "...Mercy to runner two, we need saline, any saline. Over."',
      'A Hollow in a hospital gown with a numbered tag on its wrist, and stitches no Hollow could have done itself.',
    ],
    meet: 'Your people find a nurse hiding {where}, still in her scrubs and mask, with a bag of bandages. She is from Mercy Ward, the people holding the hospital. "We\'re trying to stop this. We need food. Anything you can spare."',
    meetChoices: ['Share 10 food', 'Send her away'],
  },
  grid: {
    id: 'grid', name: 'The Grid', icon: '⚡', color: '#e0c040', home: 'plant',
    who: 'Utility workers in orange vests and hard hats, trying to restart the power plant.',
    likes: 'Fuel and materials, and zones cleared along the power lines.',
    hates: 'Sabotage, and anyone who blocks the lines.',
    friendGift: { materials: 3 },
    trades: [
      { give: { food: 15 }, get: { materials: 12 } },
      { give: { ammo: 10 }, get: { materials: 15 } },
    ],
    clues: [
      'Fresh copper wire strung between two poles where the old line was cut. Someone is fixing the power lines.',
      'A diesel generator coughing somewhere to the south, then a floodlight snapping on for a minute.',
      'A note pinned to a substation door: "CREW 3: line to the hardware store is clear. Don\'t touch the north feeder."',
    ],
    meet: 'Your people catch a crew in orange vests up a power pole {where}. They call themselves the Grid: workers trying to restart the power plant. "Stay off our lines and we\'ll get along. Got any materials to spare for the repairs?"',
    meetChoices: ['Give 10 materials', 'Leave them to it'],
  },
  ledger: {
    id: 'ledger', name: 'The Ledger', icon: '⚖', color: '#9ab0c8', home: 'town-square',
    who: 'The old town council, the manager of the Kestrel Savings & Loan and the shop owners round the square, with the guards they hire. They walled off the Town Square and keep the town\'s books: who owes what, to whom. They pay in paper notes stamped with the Town Hall seal.',
    likes: 'Trade, debts paid on time, quiet roads, and the market roads cleared.',
    hates: 'Unpaid debts, raids on traders, and giving things away for free.',
    friendGift: { food: 2, ammo: 1 },
    trades: [
      { give: { materials: 12 }, get: { food: 14 } },
      { give: { food: 15 }, get: { ammo: 7 } },
      { give: { ammo: 8 }, get: { materials: 14 }, note: 'Everything has a price at the Town Hall. Their cut is in it.' },
    ],
    clues: [
      'A price board painted on a wall: "FOOD 3 NOTES · AMMO 5 NOTES · TOWN SQUARE, MARKET EVERY THIRD DAY".',
      'A paper note in a dead man\'s pocket, stamped with the Town Hall seal: "GOOD FOR ONE MEAL".',
      'A handcart of tins going down the road toward the square, with two armed guards in grey armbands.',
    ],
    meet: 'A trader with a handcart and two hired guards in grey armbands stops {where}. "We\'re the Ledger. We keep the books at the Town Hall. Market\'s every third day. Come and trade, come and borrow." He holds out a fold of paper notes. "A little something to start your account."',
    meetChoices: ['Take their notes', 'Send them off'],
  },
  kindled: {
    id: 'kindled', name: 'The Kindled', icon: '🔥', color: '#e0602a', home: 'church',
    who: 'Hardliners who split from the Lantern Choir behind a preacher. To them the Hum is the voice of the damned, and fire is the only mercy: for the Hollows, the bodies, and anyone who hears it. They call the Choir heretics for sheltering hearers.',
    likes: 'Fire, killing Hollows, burning nests, and hearers handed over to them.',
    hates: 'The Choir, Mercy Ward (who keep hearers to study), and anyone hiding hearers.',
    friendGift: { wood: 4, ammo: 1 },
    trades: [
      { give: { food: 12 }, get: { wood: 14 } },
      { give: { materials: 10 }, get: { ammo: 6 } },
      { give: { wood: 12 }, get: { food: 10 }, note: 'They want fuel more than anything. They don\'t say what for.' },
    ],
    clues: [
      'A burned body tied to a lamp post, and a hand-painted sign: "IT SPOKE TO HER".',
      'Soot crosses painted on the doors of a street, one door after another.',
    ],
    meet: 'Three people in soot-black robes with red cords stop {where}, torches unlit in their hands. "We are the Kindled. We burn what the Hum has touched. Do any of yours hear it?" The oldest one looks at each of your people in turn.',
    meetChoices: ['Give them 10 wood', 'Send them off'],
  },
  guard: {
    id: 'guard', name: 'The Guard', icon: '🪖', color: '#8a9a60', home: 'checkpoint',
    who: 'What\'s left of the army unit sent in the first week to hold a quarantine line north of town. Their orders were "nobody goes north" and "shoot anyone who crosses". The officers are gone; the lieutenant left in charge refused the second order, but still keeps the first.',
    likes: 'Order and discipline, people who keep the rules, and news about the north.',
    hates: 'Looters, deserters, and anyone trying to go north.',
    friendGift: { ammo: 3 },
    trades: [
      { give: { food: 15 }, get: { ammo: 9 } },
      { give: { water: 15 }, get: { ammo: 5 } },
      { give: { materials: 12 }, get: { ammo: 6 }, note: 'They have rifles and rounds, and nothing to eat. They can\'t make more of either.' },
    ],
    clues: [
      'Fresh tyre tracks from a big army truck on the north road, the first in months.',
      'A voice on the radio, calm and tired: "This is checkpoint Kilo. The road north is closed. Turn back."',
    ],
    meet: 'Soldiers in a line across the road {where}, rifles up but not aimed. A tired woman with a lieutenant\'s bar steps forward. "Lieutenant Kell. This road is closed by order. I won\'t shoot you. I won\'t let you through either. Have you got food?"',
    meetChoices: ['Give them 15 food', 'Send them off'],
  },
  // ---------- Out in the country (14.16b) ----------
  grange: {
    id: 'grange', name: 'The Grange', icon: '🌾', color: '#d8b070', home: 'grange',
    who: 'Farm families from out on the west road, who met at the Grange hall every month before it all began and never stopped. They dug ditches round their fields, put the old men up on the silos with deer rifles, and kept farming. They grow more food than anyone, and they want to be left alone to do it.',
    likes: 'Hard work, a fair trade, tools and medicine, and people who keep off their fields.',
    hates: 'Trespassers, thieves, raiders on the roads, and town folk who think food grows in shops.',
    friendGift: { food: 5 },
    trades: [
      { give: { materials: 12 }, get: { food: 18 } },
      { give: { ammo: 6 }, get: { food: 16 } },
      { give: { materials: 10 }, get: { wood: 12 }, note: 'Grain, eggs, smoked pork: they have food to spare, and they know exactly what it\'s worth.' },
    ],
    clues: [
      'Fresh ditches along the west road, and a sign on a farm gate: "FIELDS ARE PLANTED. KEEP OUT. WE MEAN IT."',
      'A man on a tractor far out in the fields to the west, a rifle across his knees. He watches your people until they\'re out of sight.',
      'Smoke from a smokehouse on the west wind, and somewhere out there, a rooster.',
    ],
    meet: 'A farm truck pulls across the road {where}, two men with deer rifles in the back. An old woman in a quilted vest climbs down. "Ruth Ambler, for the Grange. We farm out west. We\'ve got food. You\'ve got hands, maybe. Keep off our fields and don\'t take what you don\'t pay for." She sets a sack of potatoes in the road. "That\'s neighbourly. Don\'t make it the last time."',
    meetChoices: ['Take the potatoes, and thank her', 'Send them off'],
  },
  yard: {
    id: 'yard', name: 'The Yard', icon: '🔒', color: '#5a78e0', home: 'prison',
    who: 'Redfield State Prison held four hundred men. When the guards stopped coming, the ones still alive inside took the keys, and two guards who stayed take turns with them on the walls. They run it by the rules they had inside: keep your word, pay what you owe, and never snitch. Their walls are the safest in the county. Their kitchen is always empty.',
    likes: 'A kept word, respect, food, and people who don\'t ask what they were in for.',
    hates: 'Snitches, people who look down on them, anyone who breaks a deal, and soldiers: the Guard shot at them when they first came out.',
    friendGift: { materials: 3, ammo: 1 },
    trades: [
      { give: { food: 15 }, get: { materials: 16 } },
      { give: { food: 12 }, get: { ammo: 6 } },
      { give: { water: 12 }, get: { materials: 10 }, note: 'The prison workshops still have tools and steel. What they need is food, always food.' },
    ],
    clues: [
      'A wall by the prison road, sprayed in letters a foot high: "WE DID OUR TIME. KEEP OUT."',
      'Men in orange working a field by the prison road, a man with a shotgun watching them. Nobody is watching him.',
      'A body hanging from the prison gate, with a sign round its neck: "SNITCH".',
    ],
    meet: 'Five men in prison orange with work boots and baseball bats stop {where}. The one in front wears a guard\'s jacket over his jumpsuit. "Easy. We\'re from Redfield. The Yard, we call it now." He looks at your packs. "We\'ve got walls and we\'ve got hands. What we haven\'t got is food. You want to deal, we deal straight. You want trouble, we\'ve all done harder time than this."',
    meetChoices: ['Give them 10 food', 'Send them off'],
  },
  harlan: {
    id: 'harlan', name: 'Harlan', icon: '🏘', color: '#d07890', home: 'harlan-main',
    who: 'The next town over, eight miles east on the state road. They barricaded their main street in the first week, kept their mayor, and put every grown-up on a watch rota. They hold their own bridge over the river. They don\'t much like Kestrel Falls folk: the trouble started there, they say, and came down the road to them.',
    likes: 'Neighbours who keep the road safe, trade, and the old ways: town meetings, church on Sunday, a handshake.',
    hates: 'Raiders, people who bring trouble down the road, and anyone who says Harlan is finished.',
    friendGift: { food: 2, water: 3 },
    trades: [
      { give: { ammo: 8 }, get: { food: 14 } },
      { give: { food: 12 }, get: { materials: 12 } },
      { give: { materials: 10 }, get: { water: 16 }, note: 'Harlan\'s water tower still holds. They sell it by the barrel, at the bridge.' },
    ],
    clues: [
      'A road sign on the state road, shot full of holes: "HARLAN 8". Under it someone has painted "WE ARE STILL HERE".',
      'A church bell to the east, ringing the hours, every hour, all day long.',
      'Two people on bicycles on the state road, rifles slung, armbands that say "HARLAN WATCH". They turn round when they see you.',
    ],
    meet: 'Two people on bicycles stop {where}, rifles slung, armbands that say "HARLAN WATCH". "Afternoon. You\'re from Kestrel Falls." It isn\'t a question. "Mayor Dunn says we\'re to be neighbourly. So: Harlan trades at the bridge. You bring trouble down our road, you don\'t come back." One of them holds out a jar of honey.',
    meetChoices: ['Take the honey', 'Send them off'],
  },
};

/** A faction's name in the middle of a sentence: "the Tollmen", "Mercy Ward". */
export const nameIn = (id: FactionId, capital = false) => (capital ? FACTIONS[id].name : FACTIONS[id].name.replace(/^The /, 'the '));

/** How each pair gets along: -2 bitter enemies, -1 enemies, 0 an uneasy deal, 1 friends. */
const RELATION: Record<string, number> = {
  'tollmen:mercy': -2,
  'tollmen:choir': -1,
  'tollmen:grid': 0,
  'choir:mercy': -1,
  'choir:grid': -2,
  'mercy:grid': 1,
  'ledger:tollmen': -1, // both live off the travellers
  'ledger:choir': 0, // the Choir give food away: bad for prices
  'ledger:mercy': 1, // the bank has paid the hospital's bills for years
  'ledger:grid': 1, // they fund the plant restart
  'kindled:choir': -2, // heretics, for sheltering hearers
  'kindled:mercy': -2, // they keep hearers to study
  'kindled:tollmen': 0,
  'kindled:grid': 0,
  'kindled:ledger': -1, // fires are bad for business
  'guard:tollmen': -2, // looters and highwaymen
  'guard:choir': 0,
  'guard:mercy': 1, // they guarded the hospital in the first week
  'guard:grid': 1,
  'guard:ledger': 1, // the old council kept order
  'guard:kindled': -1, // burning people is not in any order they had
  // Out in the country (14.16b)
  'grange:choir': 1, // farm people too: the Choir trade them seed
  'grange:tollmen': -1, // the Tollmen toll their trucks on the highway
  'grange:ledger': -1, // the bank took farms for debt, before; nobody out west forgot
  'grange:yard': -2, // the prisoners raided their fields the first winter
  'grange:harlan': 1, // they sold their crops in Harlan for forty years
  'yard:guard': -2, // the soldiers shot at them when they came out
  'yard:tollmen': 1, // hard men who respect each other; the Tollmen hire their muscle
  'yard:ledger': -1, // the Ledger won't lend to convicts
  'yard:mercy': 1, // Mercy Ward treat anyone, and the prison doctor went to them
  'yard:harlan': -1, // Harlan won't let them on the state road
  'harlan:tollmen': -1, // the Tollmen toll the state road traffic too
  'harlan:ledger': 1, // trade partners, the two old councils
  'harlan:guard': 1, // they fed the soldiers in the first weeks
  'harlan:kindled': -1, // a fire in Harlan is everyone's fire
};
export function relation(a: FactionId, b: FactionId): number {
  return RELATION[`${a}:${b}`] ?? RELATION[`${b}:${a}`] ?? 0;
}
export const RELATION_TEXT: Record<number, string> = { [-2]: 'Bitter enemies', [-1]: 'Enemies', 0: 'An uneasy deal', 1: 'Friends' };

// ---------- Mood ----------

export type Mood = 'Hostile' | 'Wary' | 'Neutral' | 'Friendly' | 'Allied';
export const MOOD_COLOR: Record<Mood, string> = {
  Hostile: '#e0503a', Wary: '#e0903a', Neutral: '#c8c0a0', Friendly: '#a8d890', Allied: '#7ac25a',
};
const START_SCORE = -20; // Wary

export function moodOf(score: number): Mood {
  if (score <= -50) return 'Hostile';
  if (score < 0) return 'Wary';
  if (score < 25) return 'Neutral';
  if (score < 60) return 'Friendly';
  return 'Allied';
}

/** What a faction has asked of you. */
export interface Request {
  kind: 'bring' | 'clear' | 'quiet';
  res?: ResourceId;
  amount?: number;
  zone?: string;
  since: number; // game hour it was asked
  until?: number; // quiet: the game hour it's done
  reward: Res;
}

export interface FactionRecord {
  met: boolean;
  score: number; // behind the mood, -100..100. Moves even before you meet them.
  clues: number; // clues seen before meeting
  knowLikes: boolean; // learned what they like and hate
  knowRivals: boolean; // learned who they're at odds with
  request: Request | null;
  nextRequest: number; // game hour a new request comes
  nextDemand: number; // game hour of the Tollmen's next toll
  tradesToday: number;
  truth: number; // story notes they've told you
  // Their own life (section 14.2): real people and real supplies, by the same rules as yours
  people: number; // everyone alive, at home and posted in zones
  stock: Record<ResourceId, number>; // what they have: nothing comes from nowhere
  hungry: number; // days in a row with no food (or water)
  thirsty?: number; // days in a row with no water
  cold?: boolean; // out of wood in winter
  recruit: number; // hours spent looking for newcomers toward the next one
  beds: number; // how many their home holds; they build more with spare materials
  gone: boolean; // scattered: nothing is left of them
  scrap: number; // what's left to salvage round their home before their hands range further (step 12g)
  brass: number; // spent cases to reload
  lastAmmo?: number; // their rounds at the end of yesterday, to tell how many they've used since
  hum?: number[]; // days each of their people has heard the Hum (hum.ts); the Tollmen keep none
  humNews?: boolean; // you've heard that some of them hear it
  research?: number; // Mercy Ward: Ward 3 patients who turned, and what they learned from it
  // The Grid's power plant (plant.ts)
  plant?: number; // materials of repairs put in so far
  plantOn?: boolean; // running
  cut?: number; // days left mending a cut feeder: no work on it meanwhile
  cuts?: number; // times someone cut it: they guard the line better
  rival?: boolean; // they see your group as a rival: big enough to be a threat, and a prize (group.ts)
  beaten?: number; // game hour they last lost a fight with another faction
  humLost?: number; // game hour one of theirs last walked off to the Hum
  tells?: number; // the Choir: they tell you where the hordes go, until this game hour
  preached?: number; // the day you last sent someone to preach here (spread.ts)
  hooked?: number; // on drugs you sold them until this day: weaker (dark.ts)
  sick?: number; // a fever is going through them until this day (sickness.ts)
  knows?: number; // their spy at your base told them what you have, good until this game hour (spies.ts)
  age?: FactionAge; // how long they've been going (missing: a save from before step 17c)
  beatenBy?: FactionId | 'you'; // who beat them last (step 20a)
  fell?: number; // the day they last fell (step 20a)
  homeAt?: string; // a home somewhere other than where they started: the Kindled after the split, the Guard (step 20b)
  reborn?: Reborn; // they fell and started over under a new name, somewhere else (step 20a)
  temper?: number; // a fall can make them harder (more than 1) or softer: how ready they are to attack
}

/** A fallen faction's survivors, starting over. */
export interface Reborn { name: string; home: string; was: string; times: number; camp?: boolean; split?: boolean } // split: part of your own group (spread.ts)

export interface FactionEvent {
  faction: FactionId;
  kind: 'meet' | 'demand' | 'defector' | 'tip' | 'plea' | 'truce';
  where: string;
  res?: ResourceId;
  amount?: number;
  other?: FactionId; // tip: whose supply run; plea: who attacks; truce: the other side
  zone?: string; // tip, plea, truce: where
  name?: string; // defector: who
  spy?: string; // tip: your spy who told you of it (spies.ts)
  starving?: boolean; // defector: left because their people have no food
  pit?: boolean; // defector: a Tollman who wants to follow whoever beat their champion (pit.ts)
}

export interface Rumour { day: number; text: string; faction?: FactionId }

/** Groups that don't exist when the game starts: they come later, or never. */
export const LATER: FactionId[] = ['kindled', 'guard'];

export function newFactions(): Record<FactionId, FactionRecord> {
  const out = {} as Record<FactionId, FactionRecord>;
  for (const id of FACTION_IDS) {
    // A world already in motion (step 17c): some have been here for months, some only just came together
    const r = Math.random();
    const age: FactionAge = r < AGE_OLD ? 'old' : r < AGE_OLD + AGE_NEW ? 'new' : 'settled';
    const k = AGE_SIZE[age];
    const stock = { ...LIFE[id].stock };
    for (const res of Object.keys(stock) as ResourceId[]) stock[res] = Math.round(stock[res] * k.stock);
    out[id] = {
      met: false, score: START_SCORE, clues: 0, knowLikes: false, knowRivals: false,
      request: null, nextRequest: 0, nextDemand: 0, tradesToday: 0, truth: 0,
      people: Math.max(4, Math.round(LIFE[id].people * k.people)), stock, hungry: 0, recruit: 0,
      beds: Math.max(6, LIFE[id].beds + k.beds), gone: false,
      scrap: Math.round(FACTION_SCRAP * k.scrap), brass: 0, age,
    };
  }
  // Not every group exists from the start: the Kindled only if the Choir split (kindled.ts)
  for (const id of LATER) Object.assign(out[id], { gone: true, people: 0, age: 'new' });
  return out;
}

/** How long a faction has been going (step 17c): dug in for months, settled, or only just formed. */
export type FactionAge = 'old' | 'settled' | 'new';
const AGE_OLD = 0.35;
const AGE_NEW = 0.3;
const AGE_SIZE: Record<FactionAge, { people: number; stock: number; beds: number; scrap: number }> = {
  old: { people: 1.35, stock: 1.5, beds: 6, scrap: 0.6 }, // more of them, more put by, the scrap round home picked over
  settled: { people: 1, stock: 1, beds: 0, scrap: 1 },
  new: { people: 0.65, stock: 0.6, beds: -4, scrap: 1 },
};
export const AGE_TEXT: Record<FactionAge, string> = {
  old: "They've been here since the first weeks: dug in, with more people and more put by than most.",
  settled: 'They came together a while after it all began, and have held their place since.',
  new: 'They only came together lately: few of them, and not much put by yet.',
};

// ---------- Their own life: people and supplies ----------

interface LifeDef {
  people: number; // how many they start with
  beds: number; // how many their home can hold
  stock: Record<ResourceId, number>; // what they start with
  work: Record<ResourceId, number>; // how their workers split their time
  home: Partial<Record<ResourceId, number>>; // what their home gives each day, like a claimed zone
  homeText: string;
  water: { daily: number; wet?: number; well?: boolean; text: string }; // where they get water: a day's worth, more in the rain; a well drops in a heat wave
}

/** Who each faction is in numbers. Their home gives what a claimed zone would. */
export const LIFE: Record<FactionId, LifeDef> = {
  tollmen: {
    people: 14, beds: 22, stock: { food: 300, materials: 30, ammo: 90, water: 120, wood: 30 },
    work: { food: 0.4, materials: 0.2, ammo: 0.4, water: 0, wood: 0 }, home: { food: 20 },
    homeText: 'tolls from travellers on the highway',
    water: { daily: 150, text: 'buckets hauled up from the river under the bridge' },
  },
  choir: {
    people: 16, beds: 24, stock: { food: 450, materials: 30, ammo: 6, water: 140, wood: 60 },
    work: { food: 0.8, materials: 0.2, ammo: 0, water: 0, wood: 0 }, home: { food: 8 },
    homeText: 'the church gardens',
    water: { daily: 120, well: true, text: 'the old well in the churchyard' },
  },
  mercy: {
    people: 12, beds: 28, stock: { food: 280, materials: 60, ammo: 12, water: 100, wood: 30 },
    work: { food: 0.5, materials: 0.4, ammo: 0.1, water: 0, wood: 0 }, home: { materials: 6 }, // a little ammo, reloaded from scrap
    homeText: 'the hospital stores',
    water: { daily: 40, wet: 120, text: 'tanks on the hospital roof, filled by the rain' },
  },
  grid: {
    people: 13, beds: 24, stock: { food: 260, materials: 120, ammo: 25, water: 120, wood: 40 },
    work: { food: 0.35, materials: 0.5, ammo: 0.15, water: 0, wood: 0 }, home: { materials: 10 },
    homeText: 'scrap from the power plant',
    water: { daily: 140, text: 'the power plant\'s cooling pond' },
  },
  ledger: {
    people: 20, beds: 30, stock: { food: 520, materials: 70, ammo: 60, water: 150, wood: 40 },
    work: { food: 0.3, materials: 0.4, ammo: 0.3, water: 0, wood: 0 }, home: { food: 14, materials: 4 }, // they farm and scavenge little: they live on trade
    homeText: 'their cut of the market, and the interest on their loans',
    water: { daily: 130, text: 'the old cistern under the Town Hall' },
  },
  kindled: {
    people: 0, beds: 14, stock: { food: 60, materials: 20, ammo: 20, water: 40, wood: 40 },
    work: { food: 0.3, materials: 0.1, ammo: 0.1, water: 0.2, wood: 0.3 }, home: { food: 3, wood: 2 },
    homeText: 'what they take, and the wood they gather',
    water: { daily: 50, text: 'rain barrels' },
  },
  grange: {
    people: 18, beds: 26, stock: { food: 700, materials: 40, ammo: 30, water: 150, wood: 80 },
    work: { food: 0.75, materials: 0.15, ammo: 0.05, water: 0, wood: 0.05 }, home: { food: 24 },
    homeText: 'their fields and smokehouses',
    water: { daily: 160, well: true, text: 'the farm wells' },
  },
  yard: {
    people: 17, beds: 40, stock: { food: 120, materials: 90, ammo: 30, water: 120, wood: 30 },
    work: { food: 0.45, materials: 0.35, ammo: 0.2, water: 0, wood: 0 }, home: { materials: 8 }, // the prison workshops; they farm the field outside the walls
    homeText: 'the prison workshops',
    water: { daily: 140, text: 'the prison\'s own water tank' },
  },
  harlan: {
    people: 20, beds: 30, stock: { food: 420, materials: 60, ammo: 50, water: 220, wood: 50 },
    work: { food: 0.5, materials: 0.3, ammo: 0.2, water: 0, wood: 0 }, home: { food: 10, materials: 4 },
    homeText: 'gardens behind the barricades, and the market at the bridge',
    water: { daily: 170, text: 'Harlan\'s water tower' },
  },
  guard: {
    people: 9, beds: 14, stock: { food: 40, materials: 30, ammo: 200, water: 60, wood: 20 },
    work: { food: 0.4, materials: 0.2, ammo: 0, water: 0.3, wood: 0.1 }, home: { food: 2 }, // soldiers, not farmers: and nobody makes rounds for them now
    homeText: 'what\'s left of their rations',
    water: { daily: 40, text: 'a water truck and a stream' },
  },
};

const EAT_PER_DAY = FOOD_PER_SURVIVOR_HOUR * 24; // the same as your people
const DRINK_PER_DAY = WATER_PER_SURVIVOR_HOUR * 24; // and the same water
const WATER_KEEP_DAYS = 4; // what they can store: barrels, tanks, bottles
const WOOD_KEEP = 12; // firewood a person: what they cut and stack for the winter
const BURN_PER_DAY = 0.15; // wood a person a day for cooking and a fire at night, like yours
const BURN_WINTER = 0.6; // and this much more in winter, to keep from freezing
const COLD_LEAVE = 0.25; // a day, with no wood in winter: someone goes off to somewhere warmer
const WORK_PER_DAY = 16; // what one worker makes in a day: two thirds of yours, with no proper workshops
const SEARCH_MULT = 1.5; // they look for newcomers on foot, a bit slower than a staffed Radio Tower
const UPKEEP = 1; // materials a day for each person: fires, repairs, tools
const BED_COST = 40; // materials, like your Shelter's beds
const FACTION_SCRAP = 1400; // what's lying round each home to salvage, like round your base
const MAX_BEDS = 40; // what their home can be made to hold
const FED_DAYS = 3;
const WINTER_STORE = 14; // days of food they try to have by the end of autumn // they only take people in with this many days of food put by

/** Starting numbers for a faction, and for saves from before factions had them. */
export function fillLife(f: FactionRecord, id: FactionId): void {
  if (f.people === undefined || f.stock === undefined) {
    f.people = LIFE[id].people;
    f.stock = { ...LIFE[id].stock };
  }
  f.hungry ??= 0;
  f.stock.water ??= LIFE[id].stock.water;
  f.stock.wood ??= LIFE[id].stock.wood;
  f.recruit ??= 0;
  f.beds ??= LIFE[id].beds;
  f.gone ??= false;
  f.scrap ??= FACTION_SCRAP;
  f.brass ??= 0;
}

/** How many of a faction's people are posted in zones (the rest are at home). */
export function posted(s: GameState, id: FactionId): number {
  let n = 0;
  for (const r of Object.values(s.city)) if (r.holder === id) n += r.guards ?? 0;
  return n;
}

/** People at home who aren't keeping watch: the ones free to work, or to send out. */
export function spare(s: GameState, id: FactionId): number {
  const f = s.factions[id];
  const home = f.people - posted(s, id);
  // Short of food, even the watch goes out to the fields
  return Math.max(0, home - (f.hungry > 0 || foodDays(f) < FED_DAYS ? 1 : homeWatch(f.people)));
}
const homeWatch = (people: number) => Math.min(people, Math.ceil(people * 0.2));

/** How many a faction wants guarding a zone: more in dangerous places, and the Tollmen post extra. */
export const guardsWanted = (id: FactionId, zone: string) => 2 + (cityZone(zone)?.danger ?? 1) + (id === 'tollmen' ? 1 : 0);

/** A faction moves into a zone with real people from home. False if it can't spare at least two. */
function post(s: GameState, id: FactionId, zone: string): boolean {
  const n = Math.min(guardsWanted(id, zone), spare(s, id));
  if (n < 2) return false;
  const r = s.city[zone];
  const f = s.factions[id];
  // A nest has to be burned before anyone can live there: that takes wood
  if (r.nest) {
    if (f.stock.wood < BURN_WOOD) return false;
    f.stock.wood -= BURN_WOOD;
    delete r.nest;
    r.burned = Math.floor(s.time / 24) + 1; // the map remembers (step 17d)
  }
  // Clearing the Hollows out costs them: two bullets a Hollow if they have them, and a bite now and then
  const shots = Math.min(Math.floor(f.stock.ammo), r.undead * 2);
  f.stock.ammo -= shots;
  makeNoise(s, zone, shots);
  const bitten = Math.min(n - 1, hits(r.undead, shots >= r.undead * 2 ? 0.02 : 0.06));
  f.people -= bitten;
  theDeadRise(s, bitten);
  r.holder = id;
  r.guards = n - bitten;
  r.undead = 0;
  cancelClears(s, zone);
  return true;
}

/** A faction gives up a zone: whoever was posted there walks home. */
export function abandonZone(s: GameState, zone: string): void {
  abandon(s, zone);
}
function abandon(s: GameState, zone: string): void {
  const r = s.city[zone];
  r.holder = null;
  r.guards = 0;
}

/** Saves from before guards were real people: every held zone gets the guards it would have had. */
export function fillGuards(s: GameState): void {
  for (const [zone, r] of Object.entries(s.city)) {
    if (r.holder && r.guards === undefined) r.guards = guardsWanted(r.holder as FactionId, zone);
  }
}

/** Water a faction's source gives today: a well drops in a heat wave, roof tanks fill in the rain, and freeze in winter. */
function waterSource(s: GameState, id: FactionId): number {
  const w = LIFE[id].water;
  const wet = isWet(s) && seasonOf(s) !== 'winter' ? w.wet ?? 0 : 0;
  return (w.daily + wet) * (w.well && s.weather.kind === 'heat' ? 0.5 : 1);
}

/** Days of water a faction has left. */
export const waterDays = (f: FactionRecord) => (f.people > 0 ? f.stock.water / (f.people * DRINK_PER_DAY) : 99);

/** Days of food a faction has left. */
export const foodDays = (f: FactionRecord) => (f.people > 0 ? f.stock.food / (f.people * EAT_PER_DAY) : 99);

/** What a faction can give away without going short (three days of food, a little ammo, kept back). */
export function canSpare(f: FactionRecord, r: ResourceId): number {
  const keep = r === 'food' ? f.people * EAT_PER_DAY * FED_DAYS : r === 'water' ? f.people * DRINK_PER_DAY * 2 : r === 'ammo' ? f.people * 2 : 10;
  return Math.max(0, Math.floor(f.stock[r] - keep));
}

/** Takes up to `want` from a faction's stock; returns what it got. */
export function takeFrom(f: FactionRecord, r: ResourceId, want: number): number {
  const got = Math.max(0, Math.min(want, Math.floor(f.stock[r])));
  f.stock[r] -= got;
  return got;
}

/**
 * One day of a faction's life, met or not: workers make things, everyone eats, food spoils past
 * ten days, newcomers are found while they're fed and have beds, and hunger drives people away.
 * The same rules as your base, so nobody gets anything from nowhere.
 */
function lifeDay(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  if (f.gone) return;
  const L = LIFE[id];
  // Hunger slows them bit by bit over three days, thirst over one, like yours
  const k = (1 - 0.5 * Math.min(1, f.hungry / 3)) * (1 - 0.6 * Math.min(1, f.thirsty ?? 0)) * ((f.sick ?? 0) > dayOf(s) ? 0.5 : 1) * ((f.hooked ?? 0) > dayOf(s) ? 0.85 : 1); // a fever: half of them can't work; hooked on your drugs
  const workers = Math.max(0, spare(s, id) - (id === 'mercy' ? f.hum?.length ?? 0 : 0)); // Mercy Ward's Ward 3 patients don't work
  const split = workSplit(f, id, s);
  // Winter: their fields give little, like yours, and fewer travellers pay the Tollmen's toll
  const cold = farmMult(s);
  const fresh = f.reborn ? REBORN.HOME : 1; // starting over somewhere new: their old home's fields and trade are behind them
  const homeFood = (L.home.food ?? 0) * (id === 'tollmen' ? (cold < 1 ? 0.6 : 1) : cold) * fresh;
  const worked = (r: ResourceId) => workers * WORK_PER_DAY * split[r] * k * (r === 'food' ? cold : 1);
  const found = (r: ResourceId) => (r === 'food' ? homeFood : (L.home[r] ?? 0) * fresh) + held(s, id, r);
  const make = (r: ResourceId) => worked(r) + found(r);
  f.stock.food += make('food');
  // Salvage: quick while there's scrap round their home, half as fast once it's picked clean
  const salvaged = worked('materials') * (f.scrap > 0 ? 1 : SCRAP_TRICKLE);
  f.scrap = Math.max(0, f.scrap - salvaged);
  f.stock.materials += salvaged + found('materials');
  // Water from their own source, and bottles from the zones they hold. They drink like you do.
  // Wood from the woods everyone shares, by their own hands or from a Sawmill they hold
  // They stack what they can use and leave the rest standing: no more than half again their winter store
  const room = () => Math.max(0, f.people * WOOD_KEEP * 1.5 - f.stock.wood);
  f.stock.wood += cutWoods(s, Math.min(room(), make('wood')));
  for (const z of heldBy(s, id)) {
    const def = cityZone(z);
    const v = Math.min(room(), def?.income.wood ?? 0);
    f.stock.wood += def?.woods ? cutWoods(s, v) : v; // the Sawmill's wood comes out of the woods
  }
  f.stock.water = Math.min(f.people * DRINK_PER_DAY * WATER_KEEP_DAYS + 40, f.stock.water + waterSource(s, id) + held(s, id, 'water') + make('water'));
  f.stock.water -= f.people * DRINK_PER_DAY * (s.weather.kind === 'heat' ? 1.5 : 1);
  const dry = f.stock.water < 0;
  if (dry) f.stock.water = 0;
  // Ammo, by your Armory's rules: slow, 3 materials a round, half that to reload a spent case.
  // The cases come from what they shot since yesterday (counted from how far their rounds fell).
  if (f.lastAmmo !== undefined && f.stock.ammo < f.lastAmmo) f.brass += (f.lastAmmo - f.stock.ammo) * BRASS_BACK;
  const want = worked('ammo') * BUILDINGS.armory.produces!.perWorker;
  const cased = Math.min(want, f.brass);
  const cost = cased * AMMO_COST_BRASS + (want - cased) * AMMO_COST;
  const frac = cost > 0 ? Math.min(1, f.stock.materials / cost) : 0;
  f.stock.ammo += want * frac + found('ammo'); // rounds found in the zones they hold cost nothing
  f.stock.materials -= cost * frac;
  f.brass -= cased * frac;
  f.lastAmmo = f.stock.ammo;
  // Spare materials go into their home: walls, fires, tools, and a new bed now and then
  f.stock.materials = Math.max(0, f.stock.materials - f.people * UPKEEP);
  if (f.stock.materials > f.people * 15 + BED_COST && f.beds < MAX_BEDS) {
    f.stock.materials -= BED_COST;
    f.beds++;
  }
  // Everyone eats, and food beyond ten days' worth spoils
  f.stock.food -= f.people * EAT_PER_DAY;
  const keeps = f.people * EAT_PER_DAY * FOOD_KEEP_DAYS * (seasonOf(s) === 'winter' ? 1.5 : 1); // food keeps in the cold
  if (f.stock.food > keeps) f.stock.food -= (f.stock.food - keeps) * FOOD_SPOIL_PER_DAY * spoilMult(s);
  const wasHungry = f.hungry > 0;
  const starving = f.stock.food < 0;
  if (starving) f.stock.food = 0;
  if (starving || dry) f.hungry++; // no water is as bad as no food, and faster
  else f.hungry = 0;
  f.thirsty = dry ? (f.thirsty ?? 0) + 1 : 0;
  if (f.met && f.hungry === 1 && !wasHungry) news(s, `Word is ${nameIn(id)} have run out of ${dry && !starving ? 'water' : 'food'}.`, log, id);
  // After four days with no food, or two with no water, one gives up each day, like at your base
  if ((f.hungry >= 4 || f.thirsty >= 2) && f.people > 0) leaves(s, id, log);
  // Fires: a little wood every day, much more in winter. With none in winter, they freeze.
  const winter = seasonOf(s) === 'winter';
  f.stock.wood -= f.people * (BURN_PER_DAY + (winter ? BURN_WINTER : 0));
  const freezing = winter && f.stock.wood < 0;
  if (f.stock.wood < 0) f.stock.wood = 0;
  if (freezing && !f.cold && f.met) news(s, `Word is ${nameIn(id)} have burned the last of their wood. They're freezing.`, log, id);
  f.cold = freezing;
  if (freezing && f.people > 0 && Math.random() < COLD_LEAVE) leaves(s, id, log);
  pullBack(s, id, log);
  // Newcomers: the same search as your radio, a bit slower, only while fed and with room
  if (!f.hungry && foodDays(f) >= FED_DAYS && waterDays(f) >= 2 && f.people < f.beds) {
    f.recruit += 24;
    const need = RADIO_HOURS * SEARCH_MULT * Math.max(1, f.people / RADIO_EASY_UP_TO);
    if (f.recruit >= need) {
      f.recruit = 0;
      f.people++;
    }
  }
  if (falls(s, id)) scatter(s, id, log);
}
const GIVE_UP = 2; // this few left, and they give up on the place
/** Too few to hold their home: starving, thirsty or just beaten, and down to a handful. */
const FALL = { AT: 7, BEATEN_HOURS: 72 };
function falls(s: GameState, id: FactionId): boolean {
  const f = s.factions[id];
  if (f.gone) return false;
  if (f.people <= GIVE_UP) return true;
  const hurting = f.hungry >= 2 || (f.thirsty ?? 0) >= 2 || (f.beaten !== undefined && s.time - f.beaten < FALL.BEATEN_HOURS);
  return f.people <= FALL.AT && hurting && Math.random() < 0.35;
}

/**
 * How a faction's workers split their day, by what they're short of: everyone farms when food
 * runs low, nobody makes ammo when there's plenty, and less scavenging when the stores are full.
 */
function workSplit(f: FactionRecord, id: FactionId, s: GameState): Record<ResourceId, number> {
  const split = workSplitDry(f, id, s);
  // Short of water: half of them carry it up from the river, whatever else needs doing
  if (waterDays(f) < 2) return { food: split.food * 0.5, materials: split.materials * 0.5, ammo: split.ammo * 0.5, wood: split.wood * 0.5, water: 0.5 };
  return split;
}
function workSplitDry(f: FactionRecord, id: FactionId, s: GameState): Record<ResourceId, number> {
  const w = LIFE[id].work;
  const d = foodDays(f);
  // In autumn they put food by for the winter, like anyone with sense
  const lay = seasonOf(s) === 'autumn' && d < WINTER_STORE;
  // Short of food, everything else waits
  if (d < 3) return { food: 1, materials: 0, ammo: 0, water: 0, wood: 0 };
  const raw = {
    food: w.food * (lay ? 2.5 : d < 6 ? 1.5 : d > 9 ? 0.3 : 1),
    materials: w.materials * (f.stock.materials > f.people * 10 ? 0.25 : 1),
    ammo: w.ammo * (f.stock.ammo > f.people * 8 ? 0 : 1),
    // Firewood for the winter, cut in the woods: more of them go out in autumn
    wood: f.stock.wood < f.people * WOOD_KEEP ? (seasonOf(s) === 'autumn' ? 0.3 : 0.15) : 0,
  };
  // When nothing is short, the spare hands rest: the shares can add up to less than everyone
  const sum = Math.max(1, raw.food + raw.materials + raw.ammo + raw.wood);
  return { food: raw.food / sum, materials: raw.materials / sum, ammo: raw.ammo / sum, wood: raw.wood / sum, water: 0 };
}

/**
 * A faction stretched too thin brings its guards home: when it's starving (everyone is needed in
 * the fields), or when too few are left at home to keep watch. The farthest zone goes first.
 */
function pullBack(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  const held = heldBy(s, id).sort((a, b) => homeDist(id, b) - homeDist(id, a));
  if (!held.length) return;
  const thin = f.people - posted(s, id) < homeWatch(f.people);
  const short = foodDays(f) < 2; // guards can't farm: bring some home before the food runs out
  if (!(short || thin)) return;
  const zone = held[0];
  abandon(s, zone);
  news(s, `${who(s, id, true)} pulled out of ${the(cityZone(zone)!.name)}. ${short ? 'They need the hands at home for food, people say.' : 'Too few of them left to hold it.'}`, log, f.met ? id : undefined);
}

/** What the zones a faction holds send home each day: the same as a zone you claimed. */
function held(s: GameState, id: FactionId, r: ResourceId): number {
  let n = 0;
  for (const z of heldBy(s, id)) n += cityZone(z)?.income[r] ?? 0;
  return n;
}

/** One fewer of them, taken off a post if nobody is left at home. */
export function loseOne(s: GameState, id: FactionId): void {
  const f = s.factions[id];
  f.people = Math.max(0, f.people - 1);
  if (f.people < posted(s, id)) {
    const zone = heldBy(s, id).find((z) => (s.city[z].guards ?? 0) > 0);
    if (zone) s.city[zone].guards!--;
  }
}

/** A whole faction walks away (the Choir going north, endings.ts): gone, nobody scattered. */
export function walkAway(s: GameState, id: FactionId, log: Log): void {
  s.factions[id].people = 0;
  scatter(s, id, log);
}

/** Someone gives up on a starving faction: to your gate, to a group with food, or into the city. */
function leaves(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  loseOne(s, id);
  if (f.met && !s.event && Math.random() < 0.35) {
    s.event = { faction: id, kind: 'defector', where: 'at your gate', name: makeSurvivor(s).name, starving: true };
    return;
  }
  const others = FACTION_IDS.filter((o) => o !== id && !s.factions[o].gone && relation(id, o) >= 0 && foodDays(s.factions[o]) > FED_DAYS && s.factions[o].people < s.factions[o].beds);
  if (others.length) {
    const o = others[Math.floor(Math.random() * others.length)];
    s.factions[o].people++;
    if (f.met && s.factions[o].met) news(s, `Someone from ${nameIn(id)} went over to ${nameIn(o)} for a meal.`, log);
  } else if (f.met) news(s, `Someone walked out of ${the(homeZone(id).name)}, hungry, and didn't come back.`, log, id);
}

/**
 * A faction that can't hold on falls (step 20a). Its home is left empty, the Hollows move in on
 * what's left, and its survivors scatter: one or two to your gate, some to whoever treats them
 * best, and if enough are left they pack up and start over somewhere else, under a new name.
 */
function scatter(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  const oldName = nameIn(id);
  const oldHome = homeZone(id);
  const by = f.beaten !== undefined && s.time - f.beaten < 72 ? f.beatenBy : undefined;
  let left = f.people;
  // One may come to your gate, with their skills and their grudges
  let toYou = false;
  if (left > 0 && f.met && !s.event && moodOf(f.score) !== 'Hostile' && Math.random() < 0.6) {
    // The Kindled's preacher or the Guard's lieutenant, if they lived through it, may be the one at your gate
    const lead = (id === 'kindled' || id === 'guard') && s.keyPeople?.[id]?.first && s.keyPeople[id].held === undefined ? s.keyPeople[id].name : null;
    s.event = { faction: id, kind: 'defector', where: 'at your gate', name: lead ?? makeSurvivor(s).name, starving: true };
    left--;
    toYou = true;
  }
  // Some go where there's food and room, to the ones who treat them best
  let joined = 0;
  // If there are enough of them to start over, most stay together
  const going = left >= REBORN.MIN ? Math.min(Math.round(left * 0.3), left - REBORN.MIN) : left;
  for (let i = 0; i < going; i++) {
    const to = FACTION_IDS.filter((o) => o !== id && !s.factions[o].gone && relation(id, o) >= 0 && o !== by && s.factions[o].people < s.factions[o].beds)
      .sort((a, b) => relation(id, b) - relation(id, a));
    if (!to.length) break;
    s.factions[to[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * to.length)]].people++;
    joined++;
  }
  left -= joined;
  const carried = { ...f.stock };
  f.gone = true;
  f.people = 0;
  f.fell = Math.floor(s.time / 24) + 1;
  spiesFall(s, id, log);
  f.request = null;
  for (const z of heldBy(s, id)) abandon(s, z);
  s.truces = s.truces.filter((t) => t.a !== id && t.b !== id);
  if ((s.event?.faction === id && !toYou) || s.event?.other === id) s.event = null;
  emptyHome(s, oldHome.id);
  const winner = by && by !== 'you' ? s.factions[by] : null;
  if (by === 'kindled' && winner && !winner.gone) {
    // The Kindled take the church they were driven out of
    winner.homeAt = oldHome.id;
    s.city[oldHome.id].undead = 0;
    applyNames(s);
    news(s, `The Kindled have taken ${the(oldHome.name)}. Smoke goes up from it all night.`, log, 'kindled');
  }
  news(s, f.met
    ? `${FACTIONS[id].name} have fallen. ${the(oldHome.name, true)} stands empty, and the Hollows are moving in.${joined ? ` ${joined === 1 ? 'One of them' : `${joined} of them`} went to live with others.` : ''}${toYou ? ' One came to your gate.' : ''}`
    : `Nobody is left at ${the(oldHome.name)}. Whoever lived there is gone.`, log, f.met ? id : undefined);
  if (left >= REBORN.MIN) startOver(s, id, left, carried, by, oldName, log);
}

export const REBORN = {
  MIN: 4, // this many left, and they start over somewhere else
  CARRY: 0.35, // of what they had, what they can carry
  HOME: 0.3, // what their new place gives them, against their old home
  UNDEAD_IN: 6, // Hollows that move into an empty home
};

/** The Hollows move into an empty home: anyone can loot it now, or claim it, or move in. */
function emptyHome(s: GameState, zone: string): void {
  const z = cityZone(zone);
  if (!z) return;
  const r = (s.city[zone] ??= newRecord(s.seed, z));
  r.holder = null;
  r.guards = 0;
  r.claimed = false;
  r.undead = Math.max(r.undead, REBORN.UNDEAD_IN + Math.floor(Math.random() * 6));
}

/** New names for a group starting over: they keep their ways, not their name. */
const NEW_NAMES: Record<FactionId, string[]> = {
  tollmen: ['the Road Crew', 'the Ditch Kings', 'the Toll Road Boys'],
  choir: ['the Little Flock', 'the Candle House', 'the Last Hymn'],
  mercy: ['the Field Hospital', 'the Orderlies', 'the Night Shift'],
  grid: ['the Wire Crew', 'the Linemen', 'the Fuse Box'],
  ledger: ['the New Exchange', 'the Square Traders', 'the Strongbox'],
  kindled: ['the Embers', 'the Ash Walkers', 'the Last Fire'],
  guard: ['the Holdouts', 'the Last Post', 'Kilo Company'],
  grange: ['the Furrow', 'the Last Harvest', 'the Seed Folk'],
  yard: ['the Outside Men', 'the Lifers', 'Cell Block D'],
  harlan: ['New Harlan', 'the Bridge Folk', 'the Harlan Watch'],
};

/** Where the survivors go: an empty place on the map, as far as they can get from whoever beat them. */
function newHome(s: GameState, id: FactionId, by: FactionId | 'you' | undefined): string | null {
  return findHome(s, id, by === 'you' ? SITE_XY(s) : by ? homeZone(by) : homeZone(id), true);
}

/** An empty livable place for a group: the farthest from a point, or the nearest to it. */
export function findHome(s: GameState, id: FactionId, from: { x: number; y: number }, far: boolean): string | null {
  const taken = new Set(FACTION_IDS.filter((o) => !s.factions[o].gone).map((o) => FACTIONS[o].home));
  const spots = CITY.filter((z) => {
    if (taken.has(z.id) || z.id === BASE[id].home || z.id === FACTIONS[id].home) return false;
    if (z.site === s.site || !LIVABLE.includes(z.kind)) return false;
    const r = s.city[z.id];
    if (z.home) return !!r && !factionLiving(s, z.id); // an empty home: walls already up
    return !!r && !r.claimed && !r.holder && !r.nest && z.id !== s.trip?.zone;
  }).map((z) => ({ z, d: (Math.hypot(z.x - from.x, z.y - from.y) + (z.home ? 1.5 : 0) + Math.random()) * (far ? 1 : -1) }))
    .sort((a, b) => b.d - a.d);
  return spots[0]?.z.id ?? null;
}

/** Places a group can live in: walls and roofs, not a dam, a mast or a crash site. */
const LIVABLE: string[] = ['home', 'houses', 'diner', 'hardware', 'motel', 'school', 'supermarket', 'police', 'farmstead', 'warehouse', 'pharmacy', 'outdoor', 'mall', 'sawmill', 'clinic', 'gasstation'];
const factionLiving = (s: GameState, zone: string) => FACTION_IDS.some((o) => !s.factions[o].gone && FACTIONS[o].home === zone);

function startOver(s: GameState, id: FactionId, n: number, had: Record<ResourceId, number>, by: FactionId | 'you' | undefined, oldName: string, log: Log): void {
  const home = newHome(s, id, by);
  if (!home) return;
  const f = s.factions[id];
  const used = f.reborn?.times ?? 0;
  const names = NEW_NAMES[id];
  const name = names[used % names.length];
  f.reborn = { name, home, was: BASE[id].name, times: used + 1 };
  f.gone = false;
  f.people = n;
  f.beds = n + 4;
  f.hungry = 0;
  f.thirsty = 0;
  f.request = null;
  for (const r of Object.keys(f.stock) as ResourceId[]) f.stock[r] = Math.floor((had[r] ?? 0) * REBORN.CARRY);
  f.stock.food = Math.max(f.stock.food, n * 6 * 4); // they don't set out with nothing
  // A fall can change them: beaten groups turn harder, or softer
  f.temper = Math.random() < 0.5 ? 1.4 : 0.7;
  if (by === 'you') moodChange(s, id, -25, null, false); // they remember who brought them down
  const r = s.city[home] ?? (s.city[home] = newRecord(s.seed, cityZone(home)!));
  r.holder = id;
  r.guards = Math.min(2, n);
  r.undead = 0;
  applyNames(s);
  const z = cityZone(home)!;
  if (f.met) reveal(s, z, 0.6); // they send word where they've gone
  news(s, f.met
    ? `What was left of ${oldName} packed up and moved to ${the(z.name)}. They call themselves ${name} now${f.temper > 1 ? ', and they say they won\'t be beaten again' : ', and they keep their heads down'}.`
    : `A small group has moved into ${the(z.name)} and cleared it out. Nobody knows who they are yet.`, log, f.met ? id : undefined);
}

/** The factions as they were at the start of every game: names, homes and who they are. */
const BASE: Record<FactionId, { name: string; home: string; who: string }> = Object.fromEntries(
  FACTION_IDS.map((id) => [id, { name: FACTIONS[id].name, home: FACTIONS[id].home, who: FACTIONS[id].who }]),
) as Record<FactionId, { name: string; home: string; who: string }>;
let liveFactions: GameState['factions'] | null = null;

/** Names and homes follow the game: a group that started over has a new name and a new place. */
export function applyNames(s: GameState): void {
  liveFactions = s.factions;
  for (const id of FACTION_IDS) {
    const r = s.factions[id]?.reborn;
    const b = BASE[id];
    FACTIONS[id].name = r ? r.name.replace(/^the /, 'The ') : b.name;
    FACTIONS[id].home = r ? r.home : s.factions[id]?.homeAt ?? b.home;
    FACTIONS[id].who = r?.split ? 'Some of your own people, who walked out when they couldn\'t live with what the rest believed. They took their share, and the quarrel.' : r?.camp ? `A camp that grew: it started as ${r.was}, a few people hiding out, and now they have a fence and a name.` : r ? `What's left of ${r.was}, starting over after they fell. ${b.who}` : b.who;
  }
}

/** What you can tell about a faction from outside, in words. */
export function lifeText(f: FactionRecord): { people: string; food: string; ammo: string; water: string } {
  const n = f.people;
  const people = n <= 0 ? 'nobody left' : n < 6 ? 'only a handful left' : n < 10 ? 'fewer than ten people'
    : n < 16 ? 'about a dozen people' : n < 26 ? 'about twenty people' : n < 36 ? 'about thirty people' : 'forty or more people';
  const d = foodDays(f);
  const food = f.hungry > 0 ? 'starving' : d < 2 ? 'running low on food' : d < 6 ? 'getting by' : 'well fed';
  const a = n > 0 ? f.stock.ammo / n : 0;
  const ammo = a <= 0.2 ? 'out of ammo' : a < 2 ? 'low on ammo' : a < 6 ? 'some ammo' : 'well armed';
  const wd = waterDays(f);
  const water = wd < 0.5 ? 'out of water' : wd < 1.5 ? 'short of water' : 'water enough';
  return { people, food, ammo, water };
}

export type Log = (msg: string) => void;

/** What each faction knows about the Hum, told once they trust you. */
export const TRUTH_NOTES: Record<FactionId, string[]> = {
  tollmen: ['tollmen-truth'],
  choir: ['choir-truth'],
  mercy: ['mercy-truth-1', 'mercy-truth-2'],
  grid: ['grid-truth'],
  ledger: ['ledger-truth'],
  kindled: [],
  guard: ['guard-truth'],
  grange: [],
  yard: [],
  harlan: [],
};

const clamp = (n: number) => Math.max(-100, Math.min(100, n));

/**
 * Changes how a faction feels about you. Its rivals feel the opposite (helping the Choir
 * angers the Grid), its friends feel the same, a little. This happens whether or not you've
 * met them: you find out later.
 */
export function moodChange(s: GameState, id: FactionId, delta: number, log: Log | null, spread = true): void {
  const f = s.factions[id];
  const before = moodOf(f.score);
  f.score = clamp(f.score + delta);
  if (spread) {
    for (const o of FACTION_IDS) {
      if (o === id) continue;
      const rel = relation(id, o);
      const k = rel === -2 ? -0.4 : rel === -1 ? -0.25 : rel === 1 ? 0.25 : 0;
      if (k) s.factions[o].score = clamp(s.factions[o].score + delta * k);
    }
  }
  const after = moodOf(f.score);
  if (log && f.met && before !== after) log(`${FACTIONS[id].icon} ${FACTIONS[id].name} ${rank(after) > rank(before) ? 'warm to you' : 'turn against you'}: now ${after}.`);
  if (f.met) tellTruth(s, id, log);
}

const rank = (m: Mood) => ['Hostile', 'Wary', 'Neutral', 'Friendly', 'Allied'].indexOf(m);

/** Friendly factions tell you what they know about the Hum (Mercy Ward has a second part for allies). */
function tellTruth(s: GameState, id: FactionId, log: Log | null): void {
  const f = s.factions[id];
  const m = rank(moodOf(f.score));
  const owed = m >= rank('Allied') ? 2 : m >= rank('Friendly') ? 1 : 0;
  const notes = TRUTH_NOTES[id];
  while (f.truth < Math.min(owed, notes.length)) {
    const note = notes[f.truth++];
    if (!s.notes.includes(note)) s.notes.push(note);
    f.knowLikes = true;
    f.knowRivals = true;
    log?.(`${FACTIONS[id].icon} ${FACTIONS[id].name} trust you enough to tell you what they know. It's in the Journal.`);
  }
}

// ---------- Clues and meetings ----------

/** Where a faction's home is, as a city zone. */
export const homeZone = (id: FactionId) => cityZone(FACTIONS[id].home)!;

/** The faction whose home this zone is, if any. */
export function factionAt(zone: string): FactionId | null {
  return FACTION_IDS.find((id) => FACTIONS[id].home === zone && !liveFactions?.[id]?.gone)
    ?? FACTION_IDS.find((id) => FACTIONS[id].home === zone)
    ?? FACTION_IDS.find((id) => BASE[id].home === zone) // an old home whose people started over elsewhere
    ?? null;
}

const SITE_XY = (s: GameState) => {
  const z = CITY.find((c) => c.site === s.site)!;
  return { x: z.x, y: z.y };
};

/** Chance per day of a sign of this faction: the closer their home is to you, the likelier. */
function clueChance(s: GameState, id: FactionId): number {
  const b = SITE_XY(s);
  const h = homeZone(id);
  const p = Math.max(0.1, Math.min(0.5, 0.58 - Math.hypot(h.x - b.x, h.y - b.y) * 0.06));
  return id === 'mercy' ? p * 0.6 : p; // the hospital is in the middle of town: everyone meets them later
}

export function addRumour(s: GameState, text: string, faction?: FactionId): void {
  s.rumours.push({ day: Math.floor(s.time / 24) + 1, text, faction });
  if (s.rumours.length > 40) s.rumours.shift();
}

/** A clue about a faction you haven't met. Two clues, and the next sign is a meeting. */
function clueOrMeet(s: GameState, id: FactionId, where: string, log: Log): void {
  const f = s.factions[id];
  if (f.met || f.gone || s.event?.faction === id) return;
  if (f.clues >= 2) {
    s.event = { faction: id, kind: 'meet', where };
    return;
  }
  const text = FACTIONS[id].clues[f.clues++];
  addRumour(s, text);
  log(`👁 ${text} (In the Journal.)`);
}

/** Once a day: clues, requests, gifts, demands and raids. Called by sim.ts at midnight. */
export function factionsDay(s: GameState, day: number, log: Log): void {
  for (const id of FACTION_IDS) lifeDay(s, id, log);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    f.tradesToday = 0;
    if (f.gone) continue;
    if (!f.met) {
      // Nobody shows up in the first two days: it's just you and the Hollows at first
      if (day >= 2 && !s.event && Math.random() < clueChance(s, id)) clueOrMeet(s, id, 'at your gate', log);
      continue;
    }
    const mood = moodOf(f.score);
    // Gifts from friends
    if (mood === 'Friendly' || mood === 'Allied') {
      const k = mood === 'Allied' ? 2 : 1;
      const sent: Res = {};
      for (const [r, n] of Object.entries(FACTIONS[id].friendGift)) {
        const got = takeFrom(f, r as ResourceId, Math.min((n ?? 0) * k, canSpare(f, r as ResourceId)));
        if (got > 0) {
          sent[r as ResourceId] = got;
          s.res[r as ResourceId] += got;
        }
      }
      if (Object.keys(sent).length) log(`${FACTIONS[id].icon} ${FACTIONS[id].name} sent ${resText(sent)}.`);
    }
    // Raids by enemies, every other day
    if (mood === 'Hostile' && day % 2 === 0 && !((f.sick ?? 0) > day) && spare(s, id) >= 3 && raidGoes(s) && !fightNight(s) && !(id === 'tollmen' && s.charter && Math.random() < 0.7)) raid(s, id, log); // a feared base makes them think twice
    // The Tollmen want their toll every few days, unless you're friends
    if (id === 'tollmen' && rank(mood) <= rank('Neutral') && mood !== 'Hostile' && s.time >= f.nextDemand && !s.event && !(s.pit?.tollFree && s.time < s.pit.tollFree) && !s.charter) { // the Tollmen leave Charter bases alone
      const res: ResourceId = s.res.food >= s.res.ammo * 2 ? 'food' : 'ammo';
      const knows = (f.knows ?? 0) > s.time ? 1.3 : 1; // their spy told them what you have
      const testing = tollTest(s); // a new leader: they see what they can get away with
      const amount = Math.round((res === 'food' ? Math.max(10, Math.min(25, Math.round(s.res.food * 0.2))) : Math.max(5, Math.min(12, Math.round(s.res.ammo * 0.2)))) * knows * testing);
      s.event = { faction: id, kind: 'demand', where: 'at your gate', res, amount };
      f.nextDemand = s.time + tollWait(s); // longer when you're feared
    }
    // A new request, a day after the last one
    if (!f.request && s.time >= f.nextRequest && mood !== 'Hostile') f.request = newRequest(s, id);
  }
  s.truces = s.truces.filter((t) => t.until > s.time);
  if (day >= 5 && !s.event && Math.random() < MOMENT_CHANCE) factionMoment(s);
  // Rain and fog cover a raid: more of them on wet and foggy days
  const cover = isWet(s) || s.weather.kind === 'fog' ? 1.5 : 1;
  if (day >= 4 && Math.random() < CITY_WAR_CHANCE * cover && !fightNight(s)) cityWar(s, log); // the truce of fight night
}

// ---------- Moments: people switching sides, supply runs, peace talks ----------

const MOMENT_CHANCE = 0.3; // per day, from day 5
const TRUCE_DAYS = 4;
const TRUCE_COST = 15; // food, to host the talks
const PLEA_AMMO = 10;

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const truced = (s: GameState, a: FactionId, b: FactionId) =>
  s.truces.some((t) => ((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.until > s.time);

/** Someone who leaves each faction, what they bring, and what they say at your gate. */
export const DEFECTOR: Record<FactionId, { skill: SkillId; gear: Partial<Look>; text: string }> = {
  tollmen: {
    skill: 'shooter', gear: { gun: 'shotgun' },
    text: '{name}, a young driller from the quarry crew, walks up to your gate with their hands up. "I was on the bridges that night. We saved this town, and now we take food off scared people for it. I\'m done. Let me in and I\'ll work. I brought my own gun."',
  },
  choir: {
    skill: 'scout', gear: { head: 'hood' },
    text: '{name} slipped away from the Lantern Choir in the night and waits at your gate, lantern out. "I can\'t keep ringing bells for the dead. I want to live."',
  },
  mercy: {
    skill: 'medic', gear: { body: 'scrubs' },
    text: '{name}, a Mercy Ward nurse, stands at your gate in torn scrubs. "I\'ve seen what they keep in Ward 3. I\'m not going back. I can patch your people up."',
  },
  grid: {
    skill: 'builder', gear: { body: 'overalls', head: 'bikehelmet' },
    text: '{name} is at your gate in work overalls with a Grid patch, a tool bag on one shoulder. "They\'ll light up the plant whatever it brings down on us. I\'d rather fix things here."',
  },
  ledger: {
    skill: 'scout', gear: { body: 'hoodie' },
    text: '{name}, a clerk from the Town Hall with ink on their fingers, waits at your gate. "I\'m sick of collecting from people who are starving. I know every street in town from the rounds. Let me in."',
  },
  kindled: {
    skill: 'shooter', gear: { body: 'hoodie' },
    text: '{name} is at your gate with the soot scrubbed off their face, a red cord in their fist. "They wanted me to burn a girl who heard it. She was nine. I couldn\'t. I can\'t go back."',
  },
  guard: {
    skill: 'shooter', gear: { body: 'policevest' }, // army body armour
    text: '{name}, a private with the unit patch cut off their sleeve, stands at your gate with their rifle slung. "Nobody\'s coming for us. The lieutenant won\'t say it. I will."',
  },
  grange: {
    skill: 'farmer', gear: { body: 'overalls' },
    text: '{name}, a farmhand from the Grange in muddy overalls, waits at your gate with a sack of seed. "They\'d shoot a hungry kid for stealing a turnip. I watched them do it. I know how to make things grow, if you\'ll have me."',
  },
  yard: {
    skill: 'builder', gear: { body: 'hoodie' },
    text: '{name} is at your gate in a prison-orange shirt under a hoodie, hands open. "Did my time before any of this. Did more of it at the Yard. I\'m done with walls. I can weld, I can build. Let me in."',
  },
  harlan: {
    skill: 'scout', gear: { body: 'hoodie' },
    text: '{name}, from the Harlan Watch, has torn the armband off and waits at your gate. "They voted to turn a family away at the bridge. Kids. I was the one who had to tell them. I know the roads out east better than anyone."',
  },
};

/**
 * Your spy with b knows when their carts go out: one of b's enemies you know would pay to hear of
 * it (or you can warn b). Returns false if there's no run worth telling, or nobody to tell.
 */
export function spyTip(s: GameState, b: FactionId): boolean {
  const near = zonesFor(s.site).filter((z) => homeDist(b, z.id) < EXPAND_RANGE).map((z) => z.id);
  const buyers = FACTION_IDS.filter((a) => a !== b && a !== 'mercy' && s.factions[a].met && !s.factions[a].gone && relation(a, b) < 0 && moodOf(s.factions[a].score) !== 'Hostile' && spare(s, a) >= 2);
  if (!near.length || !buyers.length || s.factions[b].stock.food < 20) return false;
  s.event = { faction: buyers[Math.floor(Math.random() * buyers.length)], kind: 'tip', other: b, zone: near[Math.floor(Math.random() * near.length)], where: '', spy: mySpyAt(s, b)?.v.name };
  return true;
}

/** Picks one moment that makes sense right now, if any. */
function factionMoment(s: GameState): void {
  const met = FACTION_IDS.filter((id) => s.factions[id].met && !s.factions[id].gone);
  const options: Record<'defector' | 'tip' | 'truce', (() => void)[]> = { defector: [], tip: [], truce: [] };
  const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const near = (id: FactionId) => zonesFor(s.site).filter((z) => homeDist(id, z.id) < EXPAND_RANGE).map((z) => z.id);
  for (const id of met) {
    if (moodOf(s.factions[id].score) !== 'Allied' && s.factions[id].people > 3) {
      options.defector.push(() => {
        const name = makeSurvivor(s).name;
        s.event = { faction: id, kind: 'defector', where: 'at your gate', name };
      });
    }
  }
  for (const a of met) {
    for (const b of met) {
      if (a === b || relation(a, b) >= 0) continue;
      // b's supply run: tell a about it, or warn b (Mercy Ward doesn't raid anyone)
      if (a !== 'mercy' && moodOf(s.factions[a].score) !== 'Hostile' && near(b).length && s.factions[b].stock.food >= 20 && spare(s, a) >= 2) {
        options.tip.push(() => { s.event = { faction: a, kind: 'tip', other: b, zone: pick(near(b)), where: '' }; });
      }
      // Talks between two enemies who both trust you
      const ok = (f: FactionId) => rank(moodOf(s.factions[f].score)) >= rank('Neutral');
      if (a < b && ok(a) && ok(b) && !truced(s, a, b)) {
        const contested = [...heldBy(s, a), ...heldBy(s, b), ...near(a).filter((z) => near(b).includes(z))];
        const zone = contested.length ? pick(contested) : homeZone(b).id;
        options.truce.push(() => { s.event = { faction: a, kind: 'truce', other: b, zone, where: '' }; });
      }
    }
  }
  // Each kind of moment as likely as the others, whatever the number of ways it could happen
  const kinds = Object.values(options).filter((list) => list.length);
  if (kinds.length) pick(pick(kinds))();
}

// ---------- The city war: factions take zones and fight each other ----------

const CITY_WAR_CHANCE = 0.4; // per day, that some faction makes a move
const MAX_HELD = 2; // zones each faction holds outside its home
const EXPAND_RANGE = 4.5; // map cells from their home
const ATTACK_RANGE = 5.5;
const BAND_MAX = 8; // the most a faction sends to take a zone
const WAR_CARRY = 2; // they carry twice their usual guard ammo to a fight they started
const HIT_OPEN = 0.22; // the chance a shot at someone in the open drops them
const HIT_COVER = 0.1; // defenders shoot from cover
const HELP_PEOPLE = 3; // the extra people a faction you sent ammo to can send to the fight
const ROUNDS = 8; // a night's fighting; attackers who haven't won by then go home
/** Of those who go down in a fight, the share who die: the rest are wounded and carried home. Mercy Ward saves most of theirs. */
const DIES: Record<FactionId, number> = { tollmen: 0.6, choir: 0.6, grid: 0.6, mercy: 0.3, ledger: 0.6, kindled: 0.6, guard: 0.5, grange: 0.6, yard: 0.6, harlan: 0.55 };
/** How keen each faction is to attack: the Tollmen live for it, Mercy Ward only in need. */
export const AGGRESSION: Record<FactionId, number> = { tollmen: 1, grid: 0.6, choir: 0.35, mercy: 0.15, ledger: 0.4, kindled: 0.9, guard: 0.3, grange: 0.25, yard: 0.8, harlan: 0.3 }; // the Ledger hire their fighting done; the Kindled want a fight; the Grange only defend

/** The zones a faction holds. */
export const heldBy = (s: GameState, id: FactionId) => Object.keys(s.city).filter((z) => s.city[z].holder === id);

const homeDist = (id: FactionId, zone: string) => {
  const h = homeZone(id);
  const z = cityZone(zone)!;
  return Math.hypot(h.x - z.x, h.y - z.y);
};

/** "the Grid" if you know them, "someone" if you don't. */
const who = (s: GameState, id: FactionId, capital = false) =>
  s.factions[id].met ? (capital ? FACTIONS[id].name : nameIn(id)) : capital ? 'Someone' : 'someone';

/** News of the city war: a rumour in the Journal, and on the radio if yours is staffed. */
export function newsOf(s: GameState, text: string, log: Log, faction?: FactionId): void {
  news(s, text, log, faction);
}
function news(s: GameState, text: string, log: Log, faction?: FactionId): void {
  addRumour(s, text, faction);
  const radio = s.buildings.some((b) => b.built && b.type === 'radio' && b.workers.length > 0);
  log(`${radio ? '📻' : '👁'} ${text}`);
}

/** One move in the city war: a faction moves into a free zone, or takes one from an enemy. */
function cityWar(s: GameState, log: Log): void {
  const busy = s.trip?.zone;
  const free = (z: string) => {
    const r = s.city[z];
    return r && !r.claimed && !r.holder && z !== busy;
  };
  const moves: { w: number; go: () => void }[] = [];
  for (const id of FACTION_IDS) {
    if (s.factions[id].gone) continue;
    // Move into a free zone near home
    // Only with people enough to staff it fully, and enough left at home: a small group stays close
    if (heldBy(s, id).length < MAX_HELD && s.factions[id].people >= 10 && foodDays(s.factions[id]) >= FED_DAYS) {
      const near = zonesFor(s.site).map((z) => z.id).filter((z) => free(z) && homeDist(id, z) < EXPAND_RANGE && spare(s, id) >= guardsWanted(id, z))
        .sort((a, b) => homeDist(id, a) - homeDist(id, b));
      if (near.length) {
        const zone = near[0];
        moves.push({ w: 1, go: () => {
          if (!post(s, id, zone)) return;
          news(s, `${who(s, id, true)} cleared the Hollows out of ${the(cityZone(zone)!.name)} and moved in.`, log, s.factions[id].met ? id : undefined);
        } });
      }
    }
    // Attack a zone an enemy holds, if they have the people and the bullets for it
    const f = s.factions[id];
    const band = Math.min(BAND_MAX, spare(s, id));
    const mood = f.hungry > 0 || foodDays(f) < 2 ? 2.5 : f.people >= 20 ? 1.5 : 1; // hunger makes them desperate, numbers make them bold
    for (const enemy of FACTION_IDS) {
      if (enemy === id || s.factions[enemy].gone || relation(id, enemy) >= 0 || truced(s, id, enemy)) continue;
      for (const zone of heldBy(s, enemy)) {
        if (zone === busy || homeDist(id, zone) > ATTACK_RANGE || heldBy(s, id).length >= MAX_HELD + 1) continue;
        // They only pick fights they think they can win: clearly more people than the guards (as
        // best they can count them from outside, so they sometimes guess wrong), and ammo to spare
        const guess = Math.max(1, (s.city[zone].guards ?? 0) - 1 + Math.floor(Math.random() * 3));
        if (band < 3 || band < guess + 2 || f.stock.ammo < band * 3) continue;
        moves.push({ w: AGGRESSION[id] * (s.factions[id].temper ?? 1) * mood, go: () => attackOrPlea(s, id, enemy, zone, log) });
      }
    }
  }
  // Pick one move, the keener factions more often
  let roll = Math.random() * moves.reduce((n, m) => n + m.w, 0);
  for (const m of moves) {
    roll -= m.w;
    if (roll <= 0) {
      m.go();
      return;
    }
  }
}

/**
 * A faction moves into a zone you claimed near their home: your claims have nobody guarding them,
 * so they just walk in. Take it back by force if you want it (a fight with their guards).
 */
export function takeYourZone(s: GameState, id: FactionId, chance: number, log: Log): void {
  if (Math.random() >= chance * AGGRESSION[id] * (s.factions[id].temper ?? 1) || heldBy(s, id).length >= MAX_HELD + 1) return;
  const mine = Object.keys(s.city).filter((z) => s.city[z].claimed && !s.outposts?.[z] && !isBarricaded(s, z) && z !== s.trip?.zone && !cityZone(z)?.home && homeDist(id, z) < ATTACK_RANGE && cityZone(z)?.site !== s.site);
  const zone = mine.sort((a, b) => homeDist(id, a) - homeDist(id, b))[0];
  if (!zone || spare(s, id) < guardsWanted(id, zone)) return;
  s.city[zone].claimed = false;
  if (!post(s, id, zone)) {
    s.city[zone].claimed = true;
    return;
  }
  const name = the(cityZone(zone)!.name);
  news(s, `${who(s, id, true)} moved into ${name}, which ${groupName(s)} had claimed.`, log, s.factions[id].met ? id : undefined);
  log(`⚑ ${cap(name)} isn't yours any more: ${s.city[zone].guards} of ${who(s, id)} hold it now. Take it back by force if you want it.`);
}

/** An attack on a faction that trusts you: they ask you for help first. */
function attackOrPlea(s: GameState, attacker: FactionId, defender: FactionId, zone: string, log: Log): void {
  if (listening(s, attacker)) log(`🕵 Your spy with ${nameIn(attacker)} called in: they're moving on ${who(s, defender)} at ${the(cityZone(zone)!.name)} tonight.`);
  if (!s.event && s.factions[defender].met && rank(moodOf(s.factions[defender].score)) >= rank('Neutral')) {
    s.event = { faction: defender, kind: 'plea', other: attacker, zone, where: '' };
    return;
  }
  fightOver(s, attacker, defender, zone, log);
}

/** A count of successes in n tries. */
function hits(n: number, p: number): number {
  let k = 0;
  for (let i = 0; i < n; i++) if (Math.random() < p) k++;
  return k;
}

/** The result of a night's fighting between two factions. */
export interface Battle { won: boolean; sent: number; guards: number; deadA: number; deadD: number; shots: number }

/**
 * A night's fighting over a zone, with real people and real bullets. The attackers send a band
 * from home with ammo from their stores; the guards fight from cover with theirs. Every shot is
 * spent, the dead are gone for good, and a side that loses half its people breaks and runs.
 */
export function battle(s: GameState, attacker: FactionId, defender: FactionId, zone: string, help = 0): Battle {
  const fa = s.factions[attacker];
  const fd = s.factions[defender];
  const r = s.city[zone];
  const sent = Math.max(1, Math.min(BAND_MAX, spare(s, attacker)));
  // With your ammo in hand, the defenders can send more of their own from home to hold the line
  if (help) r.guards = (r.guards ?? 0) + Math.min(HELP_PEOPLE, spare(s, defender));
  // A spy inside the attackers warned the defenders: more of them came out to hold it
  if (hasSpyIn(s, defender, attacker)) r.guards = (r.guards ?? 0) + Math.min(2, spare(s, defender));
  const guards = r.guards ?? 0;
  let ammoA = Math.min(Math.floor(fa.stock.ammo), sent * GUARD_AMMO[attacker] * WAR_CARRY);
  let ammoD = Math.min(Math.floor(fd.stock.ammo), Math.max(1, guards) * GUARD_AMMO[defender] + help);
  fa.stock.ammo -= ammoA;
  fd.stock.ammo -= ammoD;
  let a = sent;
  let d = guards;
  let shots = 0;
  let won = d <= 0;
  // In fog, or with a spy inside who told them when the guard changes, the attackers are on top of the guards before they see them
  const fog = s.weather.kind === 'fog' || hasSpyIn(s, attacker, defender);
  for (let round = 0; round < ROUNDS && !won && a > 0; round++) {
    // Whoever has a bullet fires one; the rest close in with knives, or hold the door.
    // In fog the attackers are on top of the guards before the guards see them.
    const shotA = Math.min(a, ammoA);
    const shotD = fog && round === 0 ? 0 : Math.min(d, ammoD);
    ammoA -= shotA;
    ammoD -= shotD;
    shots += shotA + shotD;
    const downD = Math.min(d, hits(shotA, HIT_COVER) + hits(a - shotA, 0.05));
    const downA = Math.min(a, hits(shotD, HIT_OPEN) + hits(d - shotD, 0.08));
    d -= downD;
    a -= downA;
    if (d <= 0 || (downD > 0 && a >= d * 3)) won = true; // outnumbered three to one and bleeding: the guards run home
    else if (sent - a >= Math.ceil(sent / 2)) break; // the attackers break
  }
  won = won && a > 0;
  const deadA = hits(sent - a, DIES[attacker]);
  const deadD = hits(guards - d, DIES[defender]);
  fa.people = Math.max(0, fa.people - deadA);
  fd.people = Math.max(0, fd.people - deadD);
  // What the living didn't fire goes back to their stores; what the dead carried is lost
  fa.stock.ammo += Math.floor(ammoA * ((sent - deadA) / sent));
  fd.stock.ammo += Math.floor(ammoD * (guards ? (guards - deadD) / guards : 1));
  if (won) {
    abandon(s, zone); // the guards still standing walk home
    const stay = Math.min(a, guardsWanted(attacker, zone));
    if (stay >= 2) {
      r.holder = attacker;
      r.guards = stay;
      cancelClears(s, zone);
    }
  } else r.guards = d;
  if (!r.guards && r.holder === defender) abandon(s, zone);
  return { won, sent, guards, deadA, deadD, shots };
}

const dead = (n: number) => (n === 0 ? 'nobody died' : n === 1 ? 'one dead' : `${n} dead`);

/** One faction goes after another over a grudge (the stolen pot, step 18d): a place the other holds, or their home's stores. */
export function grudgeAttack(s: GameState, attacker: FactionId, defender: FactionId, log: Log): void {
  const held = heldBy(s, defender);
  if (held.length && spare(s, attacker) >= 3) {
    fightOver(s, attacker, defender, held[Math.floor(Math.random() * held.length)], log);
    return;
  }
  const took = Math.round(s.factions[defender].stock.food * 0.25);
  s.factions[defender].stock.food -= took;
  s.factions[attacker].stock.food += took;
  news(s, `${nameIn(attacker, true)} turned up at ${nameIn(defender)}'s door and took ${took} food. They say it was owed.`, log);
}

/** A faction attacks a zone its enemy holds. The noise brings Hollows to the zones around it. */
function fightOver(s: GameState, attacker: FactionId, defender: FactionId, zone: string, log: Log, help = 0): void {
  const z = cityZone(zone)!;
  const b = battle(s, attacker, defender, zone, help);
  const won = b.won;
  s.factions[won ? defender : attacker].beaten = s.time; // a beaten faction: some of them lose heart (pasts.ts)
  s.factions[won ? defender : attacker].beatenBy = won ? attacker : defender;
  // Gunfire carries: Hollows head for it over the next days, and they learn the sound of guns
  makeNoise(s, zone, b.shots);
  theDeadRise(s, b.deadA + b.deadD);
  hearGuns(s, b.shots);
  const a = who(s, attacker, true);
  const d = who(s, defender);
  const known = s.factions[attacker].met || s.factions[defender].met;
  const toll = ` ${cap(dead(b.deadA + b.deadD))}${b.deadA + b.deadD && s.factions[attacker].met && s.factions[defender].met ? ` (${b.deadA} of ${nameIn(attacker)}, ${b.deadD} of ${nameIn(defender)})` : ''}.`;
  const text = won
    ? `Gunfire at ${the(z.name)} last night. ${a} took it from ${d}.${toll}`
    : `Gunfire at ${the(z.name)} last night. ${a} attacked ${d} there and ${s.factions[attacker].met && attacker !== 'mercy' ? 'were' : 'was'} driven off.${toll}`;
  news(s, known ? text : `Gunfire at ${the(z.name)} all night. Somebody is fighting somebody.${b.deadA + b.deadD ? ' People died.' : ''}`, log);
  battleLoss(s, won ? defender : attacker, log); // their leader may fall (leaders.ts)
  for (const id of [attacker, defender]) if (s.factions[id].people <= 0 && !s.factions[id].gone) scatter(s, id, log);
  // What you know grows: now you know these two don't get along
  if (s.factions[attacker].met && s.factions[defender].met) {
    s.factions[attacker].knowRivals = true;
    s.factions[defender].knowRivals = true;
  }
}

/** Nobody can be asked to clear a zone that a faction has moved into. */
function cancelClears(s: GameState, zone: string): void {
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.request?.kind === 'clear' && f.request.zone === zone) {
      f.request = null;
      f.nextRequest = s.time + 12;
    }
  }
}

/** A trip came home from a zone: a sign of a faction that lives near it, or a meeting. */
export function factionsTrip(s: GameState, zone: string, log: Log): void {
  const z = cityZone(zone);
  if (!z) return;
  if (reachNorth(s, zone, log)) return; // the Guard, at the checkpoint (guard.ts)
  const at = factionAt(zone);
  if (at && !s.factions[at].met && !s.factions[at].gone) {
    // Scouting their home finds them, clues or not
    s.event = { faction: at, kind: 'meet', where: `at ${the(z.name)}` };
    return;
  }
  // Someone holds this zone: your people saw them
  const holder = s.city[zone]?.holder as FactionId | null | undefined;
  if (holder && !s.factions[holder].met) {
    if (!s.event) clueOrMeet(s, holder, `at ${the(z.name)}`, log);
    return;
  }
  // The nearest unmet faction within reach
  let best: FactionId | null = null;
  let bestD = 3.4;
  for (const id of FACTION_IDS) {
    if (s.factions[id].met || s.factions[id].gone) continue;
    const h = homeZone(id);
    const d = Math.hypot(h.x - z.x, h.y - z.y);
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  if (best && !s.event && Math.random() < 0.6) clueOrMeet(s, best, `near ${the(z.name)}`, log);
}

/** The text of an event panel. */
export function eventText(s: GameState, e: FactionEvent): string {
  const text = eventTextOf(s, e);
  if (e.kind !== 'meet' && e.kind !== 'truce') return text;
  const v = leaderOf(s);
  return `${text} ${v && !v.away ? `<br><small class="hint">★ ${v.name}, your leader, will do the talking. Leaders trust leaders: it goes further.</small>` : `<br><small class="hint">★ ${v ? `${v.name}, your leader, is away` : 'You have no leader right now'}: someone else will have to talk to them.</small>`}`;
}

function eventTextOf(s: GameState, e: FactionEvent): string {
  const d = FACTIONS[e.faction];
  const place = e.zone ? the(cityZone(e.zone)?.name ?? '') : '';
  const other = e.other ? who(s, e.other) : '';
  if (e.kind === 'meet') return d.meet.replace('{where}', e.where);
  if (e.kind === 'defector' && e.pit) return `${e.name ?? 'One of the crew'}, a Tollman, walks up to your gate with a kit bag. "I saw the Pit. I want to stand with people who fight like that." The crew don't hold it against anyone who follows a winner.`;
  if (e.kind === 'defector' && e.starving) return `${e.name ?? 'Someone'} from ${nameIn(e.faction)} is at your gate, thin and shaking. "There's nothing left to eat over there. Please. I'll work for a bowl of anything." ${nameIn(e.faction, true)} won't take it well if you keep one of theirs.`;
  if (e.kind === 'defector') return `${DEFECTOR[e.faction].text.replace('{name}', e.name ?? 'Someone')} Taking them in will anger ${nameIn(e.faction)}.`;
  if (e.kind === 'tip') return `${e.spy ? `${e.spy}, your spy, says there's` : 'Your people spotted'} a supply run near ${place}: ${FACTIONS[e.other!].name}, two carts, lightly guarded. ${d.name} would pay to know about it. Or you could warn ${nameIn(e.other!)} instead.`;
  if (e.kind === 'plea') return `A runner from ${nameIn(e.faction)} reaches your gate out of breath. "${cap(other)} ${s.factions[e.other!].met ? 'are' : 'is'} hitting us at ${place}. Send ammo and we'll hold." Sending ${PLEA_AMMO} ammo makes it very likely they hold${s.factions[e.other!].met ? `, and ${nameIn(e.other!)} won't like it` : ''}.`;
  if (e.kind === 'truce') return `${d.name} and ${nameIn(e.other!)} are about to go to war over ${place}. Both trust you enough to sit at your table. Hosting the talks costs ${TRUCE_COST} food, wins you friends on both sides, and keeps the peace between them for ${TRUCE_DAYS} days.`;
  return `A Tollmen truck pulls up ${e.where}. "Toll's due. ${e.amount} ${e.res}, and the roads stay friendly."`;
}

export function eventChoices(s: GameState, e: FactionEvent): { label: string; ok: boolean }[] {
  if (e.kind === 'defector') return [
    { label: totalBeds(s) > s.survivors.length ? 'Take them in' : 'Take them in (no free bed)', ok: totalBeds(s) > s.survivors.length },
    { label: 'Send them back', ok: true },
  ];
  if (e.kind === 'tip') return [
    { label: `Tell ${nameIn(e.faction)}`, ok: true },
    { label: `Warn ${nameIn(e.other!)}`, ok: true },
  ];
  if (e.kind === 'plea') return [
    { label: `Send ${PLEA_AMMO} ammo`, ok: s.res.ammo >= PLEA_AMMO },
    { label: 'Stay out of it', ok: true },
  ];
  if (e.kind === 'truce') return [
    { label: `Host the talks (${TRUCE_COST} food)`, ok: s.res.food >= TRUCE_COST },
    { label: 'Stay out of it', ok: true },
  ];
  if (e.kind === 'demand') return [
    { label: `Pay ${e.amount} ${e.res}`, ok: s.res[e.res!] >= e.amount! },
    { label: 'Refuse', ok: true },
  ];
  const [kind, hard] = FACTIONS[e.faction].meetChoices;
  const cost = MEET_COST[e.faction];
  return [
    { label: kind, ok: !cost || s.res[cost.res] >= cost.amount },
    { label: hard, ok: true },
  ];
}

const MEET_COST: Partial<Record<FactionId, { res: ResourceId; amount: number }>> = {
  tollmen: { res: 'food', amount: 15 },
  mercy: { res: 'food', amount: 10 },
  grid: { res: 'materials', amount: 10 },
  yard: { res: 'food', amount: 10 },
};

/** The player answered an event: 0 is the kind answer, 1 the hard one. */
export function answerEvent(s: GameState, choice: 0 | 1, log: Log): void {
  const e = s.event;
  const talks = !!e && (e.kind === 'meet' || e.kind === 'truce') && leaderHere(s);
  const sides = e ? [e.faction, ...(e.kind === 'truce' && e.other ? [e.other] : [])] : [];
  const before = sides.map((id) => s.factions[id].score);
  answerEventOf(s, choice, log);
  // Your leader did the talking: the goodwill goes further
  if (!talks) return;
  sides.forEach((id, i) => {
    const gain = s.factions[id].score - before[i];
    if (gain > 0) moodChange(s, id, Math.ceil(gain * GROUP.TALKS), log, false);
  });
  if (sides.some((id, i) => s.factions[id].score > before[i])) log(`★ ${leaderOf(s)!.name} did the talking for ${groupName(s)}. It went well.`);
}

function answerEventOf(s: GameState, choice: 0 | 1, log: Log): void {
  const e = s.event;
  if (!e) return;
  s.event = null;
  const d = FACTIONS[e.faction];
  const f = s.factions[e.faction];
  if (e.kind === 'defector') {
    if (choice === 0 && totalBeds(s) > s.survivors.length) {
      const def = DEFECTOR[e.faction];
      const v = makeSurvivor(s, def.skill);
      if (e.name) v.name = e.name;
      if (!e.starving) Object.assign(v.look, def.gear);
      v.from = e.faction;
      v.morale = 72; // grateful
      // Sent, not run: a faction that doesn't trust you may send someone to "defect" (spies.ts)
      if (!e.starving && rank(moodOf(f.score)) <= rank('Wary') && Math.random() < SPY.PLANT_DEFECTOR) v.spy = e.faction;
      s.survivors.push(v);
      moraleAll(s, W.JOINED);
      if (!e.starving) f.people = Math.max(0, f.people - 1); // a starving one had already left
      if (e.pit) {
        log(`${d.icon} ${v.name} joins you. The crew raise a can to them as they go.`);
        return;
      }
      moodChange(s, e.faction, e.starving ? -4 : -12, log);
      deed(s, e.starving ? `You fed ${v.name}, starving and run from ${nameIn(e.faction)}, and took them in.` : `You took in ${v.name}, who left ${nameIn(e.faction)}.`, e.starving ? 6 : 5);
      log(`${d.icon} ${v.name} joins you${e.starving ? '' : ', and brings what they had'}. ${d.name} will hear about it.`);
    } else if (e.starving) {
      log(`${d.icon} You sent ${e.name ?? 'them'} away. They walked off toward the city.`);
      deed(s, `You sent ${e.name ?? 'someone'}, starving, away from your gate.`, -4);
    } else {
      moodChange(s, e.faction, 5, log);
      deed(s, `You sent ${e.name ?? 'someone'} back to ${nameIn(e.faction)}, the people they'd left.`, -6);
      log(`${d.icon} You sent ${e.name ?? 'them'} back. ${d.name} take note.`);
    }
    return;
  }
  if (e.kind === 'tip') {
    const b = e.other!;
    if (choice === 0) {
      // The run's carts: a quarter of what they had, taken for real
      const fb = s.factions[b];
      const loot = { food: takeFrom(fb, 'food', Math.min(40, fb.stock.food * 0.25)), ammo: takeFrom(fb, 'ammo', Math.min(15, fb.stock.ammo * 0.25)) };
      const cut = { food: Math.min(12, loot.food), ammo: Math.min(5, loot.ammo) };
      f.stock.food += loot.food - cut.food;
      f.stock.ammo += loot.ammo - cut.ammo;
      s.res.food += cut.food;
      s.res.ammo += cut.ammo;
      moodChange(s, e.faction, 8, log);
      moodChange(s, b, -6, null, false);
      deed(s, `You told ${nameIn(e.faction)} where to hit ${who(s, b)}'s supply run.`, -3, 3);
      news(s, `${d.name} hit ${who(s, b)}'s supply run near ${the(cityZone(e.zone!)!.name)}${loot.food + loot.ammo > 0 ? `. They sent you a cut: ${resText(cut)}` : ', but the carts were nearly empty'}.`, log);
      if (Math.random() < 0.4) {
        moodChange(s, b, -12, null, false);
        log(`${FACTIONS[b].icon} ${FACTIONS[b].name} found out who talked.`);
      }
    } else {
      moodChange(s, b, 8, log);
      deed(s, `You warned ${who(s, b)} that their supply run was going to be hit.`, 2);
      log(`${FACTIONS[b].icon} You warned ${nameIn(b)}. Their carts took the long way round. They won't forget it.`);
    }
    return;
  }
  if (e.kind === 'plea') {
    const attacker = e.other!;
    if (choice === 0 && s.res.ammo >= PLEA_AMMO) {
      s.res.ammo -= PLEA_AMMO;
      f.stock.ammo += PLEA_AMMO;
      moodChange(s, e.faction, 10, log);
      moodChange(s, attacker, -8, null, false);
      deed(s, `You sent ammo to ${nameIn(e.faction)} when they were attacked.`, 4);
      fightOver(s, attacker, e.faction, e.zone!, log, PLEA_AMMO); // your ammo goes straight to the fight
    } else {
      moodChange(s, e.faction, -4, log);
      fightOver(s, attacker, e.faction, e.zone!, log);
    }
    return;
  }
  if (e.kind === 'truce') {
    const b = e.other!;
    if (choice === 0 && s.res.food >= TRUCE_COST) {
      s.res.food -= TRUCE_COST;
      // Both sides like you for it, and neither side's friends mind
      moodChange(s, e.faction, 7, null, false);
      moodChange(s, b, 7, null, false);
      s.truces.push({ a: e.faction, b, until: s.time + TRUCE_DAYS * 24 });
      deed(s, `You fed ${nameIn(e.faction)} and ${nameIn(b)} at your table, and stopped a war.`, 4);
      news(s, `${d.name} and ${nameIn(b)} talked at your table, and agreed to hold their fire for ${TRUCE_DAYS} days.`, log);
    } else {
      log(`🕊 You stayed out of it. ${d.name} and ${nameIn(b)} will settle it their own way.`);
    }
    return;
  }
  if (e.kind === 'demand') {
    if (choice === 0 && s.res[e.res!] >= e.amount!) {
      s.res[e.res!] -= e.amount!;
      f.stock[e.res!] += e.amount!;
      moodChange(s, 'tollmen', 6, log);
      deed(s, 'You paid the Tollmen their toll.', 0, -2);
      log('⛓ The Tollmen take their toll and drive off. "Pleasure doing business."');
    } else {
      moodChange(s, 'tollmen', -15, log);
      deed(s, 'You sent the Tollmen off without their toll.', 0, 4);
      log('⛓ The Tollmen drive off without their toll. They won\'t forget it.');
    }
    return;
  }
  // The first meeting
  const knew = moodOf(f.score); // what you did before already counts
  f.met = true;
  const cost = MEET_COST[e.faction];
  if (choice === 0 && (!cost || s.res[cost.res] >= cost.amount)) {
    if (cost) {
      s.res[cost.res] -= cost.amount;
      f.stock[cost.res] += cost.amount;
    }
    moodChange(s, e.faction, 22, null); // a kind first meeting: Neutral
    if (e.faction === 'ledger') {
      // Their notes are good for a meal at their storehouse: you're on their books now
      const got = takeFrom(f, 'food', 10);
      s.res.food += got;
      log(`${d.icon} The notes buy ${Math.floor(got)} food at the Ledger's storehouse. Your name is in their books now.`);
    }
    if (e.faction === 'grange' || e.faction === 'harlan') {
      const got = takeFrom(f, 'food', e.faction === 'grange' ? 10 : 4); // the potatoes; the honey
      s.res.food += got;
    }
  } else {
    moodChange(s, e.faction, e.faction === 'choir' ? -22 : e.faction === 'grid' ? -3 : -12, null);
  }
  f.nextRequest = s.time + 12;
  f.nextDemand = s.time + 72;
  addRumour(s, `You met ${nameIn(e.faction)}. ${d.who}`, e.faction);
  const mood = moodOf(f.score);
  const before = knew === 'Hostile' || (e.faction === 'choir' && f.score < -30)
    ? ' They had already heard about you, and not good things.'
    : '';
  log(`${d.icon} You met ${nameIn(e.faction)}. Their home, ${the(homeZone(e.faction).name)}, is on the map now. They are ${mood}.${before}`);
  tellTruth(s, e.faction, log);
}

// ---------- Requests ----------

/** Zones along the Grid's power lines: clearing them pleases the Grid. */
export const GRID_LINES = ['hardware', 'school', 'corner-store', 'warehouse', 'diner'];
/** Zones on the roads into the Town Square: clearing them pleases the Ledger. */
export const MARKET_ROADS = ['police', 'supermarket', 'diner', 'motel'];

function newRequest(s: GameState, id: FactionId): Request {
  const now = s.time;
  const open = Object.entries(s.city).filter(([, r]) => r.undead > 0 && !r.claimed && !r.holder).map(([z]) => z);
  const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const bring = (res: ResourceId, amount: number, reward: Res): Request => ({ kind: 'bring', res, amount, reward, since: now });
  const clear = (zones: string[], reward: Res): Request | null => (zones.length ? { kind: 'clear', zone: pick(zones), reward, since: now } : null);
  const roll = Math.random() < 0.5;
  switch (id) {
    case 'tollmen':
      return (roll && clear(open, { ammo: 10 })) || bring('food', 20, { ammo: 10 });
    case 'choir':
      return roll ? { kind: 'quiet', since: now, until: now + 48, reward: { food: 20 } } : bring('food', 15, { materials: 15 });
    case 'mercy':
      return roll ? bring('food', 20, { materials: 15 }) : bring('materials', 20, { ammo: 8 });
    case 'grid':
      return (roll && clear(open.filter((z) => GRID_LINES.includes(z)), { materials: 20 })) || bring('food', 15, { materials: 20 });
    case 'kindled':
      return bring('wood', 15, { ammo: 8 });
    case 'guard':
      return bring('food', 20, { ammo: 14 });
    case 'ledger':
      return (roll && clear(open.filter((z) => MARKET_ROADS.includes(z)), { food: 25, ammo: 5 })) || bring('materials', 20, { food: 25 });
    case 'grange':
      return roll ? bring('ammo', 10, { food: 30 }) : bring('materials', 15, { food: 25 });
    case 'yard':
      return bring('food', 25, roll ? { materials: 25 } : { ammo: 10 });
    case 'harlan':
      return (roll && clear(open.filter((z) => z === 'orchard' || z === 'scrapyard' || z === 'feed-store' || z === 'distribution'), { food: 15, water: 15 })) || bring('ammo', 10, { food: 20, water: 10 });
  }
}

export function requestText(r: Request): string {
  if (r.kind === 'bring') return `Bring them ${r.amount} ${r.res}.`;
  if (r.kind === 'clear') return `Clear ${the(cityZone(r.zone!)?.name ?? 'a zone')} of Hollows.`;
  return 'Don\'t fire a single gun for two days. Let the Hollows rest.';
}

/** Is the request ready to hand in? */
export function requestReady(s: GameState, r: Request): boolean {
  if (r.kind === 'bring') return s.res[r.res!] >= r.amount!;
  if (r.kind === 'clear') return (s.city[r.zone!]?.undead ?? 1) === 0 && !s.city[r.zone!]?.holder;
  return s.time >= r.until!;
}

/** How far along a quiet request is, in hours left. */
export const quietLeft = (s: GameState, r: Request) => Math.max(0, Math.ceil((r.until ?? 0) - s.time));

export function completeRequest(s: GameState, id: FactionId, log: Log): void {
  const f = s.factions[id];
  const r = f.request;
  if (!r || !requestReady(s, r)) return;
  if (r.kind === 'bring') {
    s.res[r.res!] -= r.amount!;
    f.stock[r.res!] += r.amount!;
  }
  // They pay from what they have, and say so when it's not everything
  const paid: Res = {};
  let short = false;
  for (const [k, v] of Object.entries(r.reward)) {
    const got = takeFrom(f, k as ResourceId, v ?? 0);
    if (got < (v ?? 0)) short = true;
    if (got > 0) {
      paid[k as ResourceId] = got;
      s.res[k as ResourceId] += got;
    }
  }
  f.request = null;
  f.nextRequest = s.time + 24;
  f.knowLikes = true;
  log(`${FACTIONS[id].icon} ${FACTIONS[id].name}: "We won't forget this." ${Object.keys(paid).length ? `You got ${resText(paid)}` : 'They had nothing to give'}${short ? ', all they could spare' : ''}.`);
  moodChange(s, id, 15, log);
  deed(s, `You did what ${nameIn(id)} asked of you.`, 2);
}

/** Guns were fired: the Choir's quiet request fails. */
export function gunsFired(s: GameState, shots: number, log: Log): void {
  const f = s.factions.choir;
  if (shots > 0 && f.request?.kind === 'quiet') {
    f.request = null;
    f.nextRequest = s.time + 24;
    if (f.met) log('🔔 The Lantern Choir heard your guns. They ask nothing more of you, for now.');
    moodChange(s, 'choir', -5, log, false);
  }
}

// ---------- Trade ----------

/** How good their prices are, by mood. Hostile factions won't trade. */
export function tradeMult(m: Mood): number {
  return m === 'Hostile' ? 0 : m === 'Wary' ? 0.7 : m === 'Neutral' ? 1 : m === 'Friendly' ? 1.2 : 1.4;
}
export const TRADES_PER_DAY = 2;
/** Deals with each faction today: more on market day, when everyone's at the square (market.ts). */
export const tradesPerDay = (s: GameState) => TRADES_PER_DAY + (marketDay(s) ? MARKET.EXTRA_TRADES : 0);

export function tradeGet(s: GameState, id: FactionId, i: number): Res {
  const t = FACTIONS[id].trades[i];
  const k = tradeMult(moodOf(s.factions[id].score)) * (marketDay(s) ? MARKET.PRICE : 1);
  const out: Res = {};
  for (const [r, n] of Object.entries(t.get)) out[r as ResourceId] = Math.floor((n ?? 0) * k);
  return out;
}

export function canTrade(s: GameState, id: FactionId, i: number): boolean {
  const f = s.factions[id];
  const t = FACTIONS[id].trades[i];
  if (!f.met || f.gone || moodOf(f.score) === 'Hostile' || f.tradesToday >= tradesPerDay(s)) return false;
  if (!theyHave(s, id, i)) return false;
  return Object.entries(t.give).every(([r, n]) => s.res[r as ResourceId] >= (n ?? 0));
}

/** Does the faction have what this trade gives you (without going short)? */
export function theyHave(s: GameState, id: FactionId, i: number): boolean {
  const f = s.factions[id];
  return Object.entries(tradeGet(s, id, i)).every(([r, n]) => canSpare(f, r as ResourceId) >= (n ?? 0));
}

export function trade(s: GameState, id: FactionId, i: number, log: Log): void {
  if (!canTrade(s, id, i)) return;
  const t = FACTIONS[id].trades[i];
  const get = tradeGet(s, id, i);
  const f = s.factions[id];
  for (const [r, n] of Object.entries(t.give)) {
    s.res[r as ResourceId] -= n ?? 0;
    f.stock[r as ResourceId] += n ?? 0;
  }
  for (const [r, n] of Object.entries(get)) {
    s.res[r as ResourceId] += n ?? 0;
    f.stock[r as ResourceId] -= n ?? 0;
  }
  f.tradesToday++;
  f.knowLikes = true;
  log(`${FACTIONS[id].icon} Traded ${resText(t.give)} for ${resText(get)}.`);
  moodChange(s, id, 2, log, false);
}

// ---------- Enemies ----------

export function raid(s: GameState, id: FactionId, log: Log): void {
  const d = FACTIONS[id];
  // Their spy told them what you have and where (more taken); yours warned you (half of it hidden)
  const k = ((s.factions[id].knows ?? 0) > s.time ? SPY.KNOWS_RAID : 1) * (listening(s, id) ? 0.5 : 1);
  if (listening(s, id)) log(`🕵 Your spy with ${nameIn(id)} warned you they were coming tonight. You hid what you could.`);
  if (id === 'tollmen') {
    const food = Math.min(30 * k, Math.floor(s.res.food * 0.25 * k));
    const ammo = Math.min(10 * k, Math.floor(s.res.ammo * 0.25 * k));
    s.res.food -= food;
    s.res.ammo -= ammo;
    s.factions.tollmen.stock.food += food;
    s.factions.tollmen.stock.ammo += ammo;
    log(`${d.icon} The Tollmen raided you in the night and took ${food} food and ${ammo} ammo.`);
  } else if (id === 'choir') {
    const mine = Object.entries(s.city).filter(([, r]) => r.claimed);
    if (mine.length) {
      const [zone, r] = mine[Math.floor(Math.random() * mine.length)];
      r.claimed = false;
      r.undead += fromStreets(s, 4); // they lead them in on ropes: only the ones they can find
      log(`${d.icon} Bells rang all night around ${the(cityZone(zone)?.name ?? 'your zone')}. By morning it was full of Hollows. It's no longer yours.`);
    } else log(`${d.icon} Bells rang outside your walls all night. Nobody slept.`);
  } else if (id === 'grid') {
    const m = Math.min(25 * k, Math.floor(s.res.materials * 0.25 * k));
    s.res.materials -= m;
    s.factions.grid.stock.materials += m;
    log(`${d.icon} The Grid cut through your fence and took ${m} materials. "For the lines."`);
  }
  // Mercy Ward doesn't raid. They just won't help you.
  if (id !== 'mercy') addRumour(s, `${d.name} raided ${groupName(s)} in the night.`, id);
}

// ---------- After a fight ----------

/** What the factions think of how a fight went (they hear about it, met or not). */
export function factionsAfterFight(s: GameState, zone: string, shots: number, kills: number, cleared: boolean, log: Log): void {
  if (shots > 0) {
    // Gunfire carries. The Choir hates it, more so near their church.
    const near = Math.hypot(homeZone('choir').x - (cityZone(zone)?.x ?? 99), homeZone('choir').y - (cityZone(zone)?.y ?? 99)) < 4;
    moodChange(s, 'choir', -Math.min(10, Math.ceil(shots / 2) * (near ? 2 : 1)), log, false);
    gunsFired(s, shots, log);
  }
  if (kills >= 6) moodChange(s, 'choir', -3, log, false);
  if (kills > 0) moodChange(s, 'tollmen', Math.min(6, Math.floor(kills / 3)), log, false); // they respect strength
  if (cleared) {
    if (GRID_LINES.includes(zone)) moodChange(s, 'grid', 5, log, false);
    moodChange(s, 'tollmen', 2, log, false);
  }
}

// ---------- Fighting them in a zone they hold ----------

export const OUTFIT: Record<FactionId, Outfit> = { tollmen: 'scrap', choir: 'robe', mercy: 'scrubs', grid: 'hivis', ledger: 'suit', kindled: 'ash', guard: 'army', grange: 'farm', yard: 'prison', harlan: 'watch' };
export const GUARD_AMMO: Record<FactionId, number> = { tollmen: 10, grid: 6, mercy: 4, choir: 2, ledger: 8, kindled: 5, guard: 14, grange: 6, yard: 3, harlan: 7 };

/** Who stands guard in a zone a faction holds: the people really posted there, with what ammo they can share. */
export function guardsFor(s: GameState, id: FactionId, zone: string): { faction: string; name: string; looks: Look[]; ammo: number } {
  const n = Math.max(1, s.city[zone]?.guards ?? guardsWanted(id, zone));
  return {
    faction: id,
    name: s.factions[id].met ? nameIn(id) : 'the strangers',
    looks: Array.from({ length: n }, () => factionLook(OUTFIT[id])),
    ammo: Math.max(0, Math.min(GUARD_AMMO[id], Math.floor(s.factions[id].stock.ammo / n))),
  };
}

/** What happened to a faction's guards in a fight in their zone. */
export interface GuardsResult { noticed: boolean; killed: number; fled: number; gone: boolean; shots: number; lost: number }

/**
 * A fight in a zone a faction holds is over. If they never noticed you, nothing happened.
 * Otherwise it was an attack: they hate you for it (their rivals like it), more for every
 * one of them who fell. If none of them are left, the zone is free.
 */
export function afterAttack(s: GameState, id: FactionId, zone: string, res: GuardsResult, log: Log): void {
  const { noticed, killed, gone } = res;
  const f = s.factions[id];
  const z = cityZone(zone)!;
  // The dead are gone for good, and every bullet they fired is spent
  f.people = Math.max(0, f.people - killed);
  if (noticed && killed) {
    f.beaten = s.time;
    f.beatenBy = 'you';
  }
  f.stock.ammo = Math.max(0, f.stock.ammo - res.shots - res.lost);
  const r = s.city[zone];
  if (r) r.guards = Math.max(0, (r.guards ?? 0) - killed - res.fled); // the ones who ran went home
  if (noticed && !f.met) {
    f.met = true;
    f.nextRequest = s.time + 24;
    addRumour(s, `The people holding ${the(z.name)} were ${nameIn(id)}. ${FACTIONS[id].who}`, id);
    log(`${FACTIONS[id].icon} Now you know who they were: ${nameIn(id)}. Their home, ${the(homeZone(id).name)}, is on the map.`);
  }
  if (noticed) moodChange(s, id, -12 - Math.min(30, killed * 6), log);
  if (noticed) walk(s, 'iron'); // taking what you want
  const out = (gone || (r && !r.guards)) && r?.holder === id;
  if (noticed) {
    // The ones who ran home tell it; if none did, it's only rumour and people who never came back
    const what = `You attacked ${nameIn(id)} at ${the(z.name)}${killed ? `, and ${killed} of them died` : ''}${out ? ', and drove them out' : ''}.`;
    deed(s, what, -3, 4 + Math.min(12, killed * 2) + (out ? 4 : 0), !!out && killed > 0 && res.fled === 0);
  }
  if (out) {
    abandon(s, zone);
    news(s, `You drove ${nameIn(id)} out of ${the(z.name)}.${killed ? ` ${killed} of them won't be going home.` : ''}`, log, id);
  }
  if (f.people <= 0 && !f.gone) scatter(s, id, log);
}

// ---------- Text ----------

const ICON: Record<ResourceId, string> = { food: '🥫', materials: '🔩', wood: '🪵', ammo: '🎯', water: '💧' };
export function resText(r: Res, k = 1): string {
  return (Object.keys(r) as ResourceId[]).map((x) => `${(r[x] ?? 0) * k} ${ICON[x]}`).join(' + ');
}

/** For the Journal: rumours newest first. */
export const rumoursOf = (s: GameState) => [...s.rumours].reverse();
