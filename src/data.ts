// All the fixed numbers and definitions of the game live here,
// so balancing the game means editing this one file.

export type ResourceId = 'food' | 'materials' | 'wood' | 'ammo' | 'water';
export type SkillId = 'farmer' | 'mechanic' | 'scout' | 'builder' | 'medic' | 'shooter';
export type BuildingId = 'hq' | 'shelter' | 'farm' | 'kitchen' | 'workshop' | 'armory' | 'radio' | 'clinic' | 'commons' | 'training' | 'tower' | 'gunsmith' | 'barrel' | 'well' | 'woodshed' | 'firebarrel' | 'pit' | 'bells' | 'firetrap' | 'generator' | 'freezer' | 'memorial' | 'flowers' | 'bench' | 'mural' | 'crates' | 'cellar';
export type Cost = Partial<Record<ResourceId, number>>;

export const RESOURCES: { id: ResourceId; name: string; icon: string }[] = [
  { id: 'food', name: 'Food', icon: '🥫' },
  { id: 'materials', name: 'Materials', icon: '🔩' },
  { id: 'wood', name: 'Wood', icon: '🪵' },
  { id: 'ammo', name: 'Ammo', icon: '🎯' },
  { id: 'water', name: 'Water', icon: '💧' },
];

export const SKILLS: Record<SkillId, { name: string; color: string; desc: string }> = {
  farmer: { name: 'Farmer', color: '#9be36a', desc: '+50% in Farms and Kitchens' },
  mechanic: { name: 'Mechanic', color: '#f0b54a', desc: '+50% in Workshops and Armories' },
  scout: { name: 'Scout', color: '#6ad1e3', desc: '+50% at the Radio Tower and Watchtower. In fights: 15% faster, and quieter in melee' },
  builder: { name: 'Builder', color: '#e3836a', desc: 'Builds and clears rubble twice as fast. In fights: barricades twice as fast' },
  medic: { name: 'Medic', color: '#eeeeee', desc: 'In fights: patches up hurt squad mates close by' },
  shooter: { name: 'Shooter', color: '#b07ae0', desc: 'In fights: hits more often, from further away' },
};

export interface BuildingDef {
  id: BuildingId;
  name: string;
  label: string; // short text drawn on the map
  desc: string;
  w: number;
  h: number;
  cost: Cost;
  buildHours: number;
  workers: number; // job slots
  beds?: number;
  produces?: { res: ResourceId; perWorker: number }; // per game hour
  consumes?: { res: ResourceId; perWorker: number };
  skill?: SkillId; // this skill works 50% better here
  bonus?: { near: BuildingId; mult: number; text: string };
  recruit?: boolean; // radio tower: brings new survivors
  cooks?: number; // kitchen: how many people one cook's meals feed
  heals?: boolean; // clinic: treats wounds and bites
  trains?: boolean; // training hall: workers gain experience fast, and make nothing
  watches?: boolean; // watchtower: a lookout counts the undead in zones nearby
  fire?: boolean; // a fire: burns wood at night for light and warmth
  water?: { rain?: number; steady?: number; holds?: number }; // per game hour: in the rain, or always; and how much it stores
  color: string;
  buildable: boolean;
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  hq: {
    id: 'hq', name: 'Command Post', label: 'HQ',
    desc: 'The heart of your base. Holds 4 beds. If it falls, the game is over.',
    w: 3, h: 3, cost: {}, buildHours: 0, workers: 0, beds: 4,
    color: '#8a7550', buildable: false,
  },
  shelter: {
    id: 'shelter', name: 'Shelter', label: 'BEDS',
    desc: 'Adds 3 beds. The radio only calls people in while a bed is free, and anyone without one sleeps on the floor.',
    w: 2, h: 2, cost: { materials: 10, wood: 10 }, buildHours: 3, workers: 0, beds: 3,
    color: '#5f7598', buildable: true,
  },
  farm: {
    id: 'farm', name: 'Farm', label: 'FARM',
    desc: 'Grows food. Needs workers. A new farm starts small: it takes about three days to come into full crop.',
    w: 2, h: 2, cost: { materials: 5, wood: 10 }, buildHours: 4, workers: 2,
    produces: { res: 'food', perWorker: 1 }, skill: 'farmer',
    color: '#5d8a3e', buildable: true,
  },
  kitchen: {
    id: 'kitchen', name: 'Kitchen', label: 'KITCH',
    desc: 'Hot meals waste less: everyone the cook feeds eats a quarter less food. Makes no food itself. One cook feeds about 8, more touching a Farm or a burning fire.',
    w: 2, h: 2, cost: { materials: 30 }, buildHours: 3, workers: 1,
    cooks: 8, skill: 'farmer',
    bonus: { near: 'farm', mult: 1.5, text: 'Touching a Farm: feeds 50% more' },
    color: '#b0663a', buildable: true,
  },
  workshop: {
    id: 'workshop', name: 'Workshop', label: 'WORK',
    desc: 'Salvages and shapes materials for building, from the scrap lying round the base. Once that is picked clean, its workers have to range further for it: half as fast.',
    w: 2, h: 2, cost: { materials: 20 }, buildHours: 3, workers: 2,
    produces: { res: 'materials', perWorker: 1 }, skill: 'mechanic',
    color: '#7d6a5a', buildable: true,
  },
  armory: {
    id: 'armory', name: 'Armory', label: 'ARMS',
    desc: 'Makes ammo from scrap, slowly: 3 materials a round, or half that when it reloads a spent case picked up after a fight at the fence.',
    w: 2, h: 1, cost: { materials: 40 }, buildHours: 5, workers: 1,
    produces: { res: 'ammo', perWorker: 0.6 }, consumes: { res: 'materials', perWorker: 1.5 }, // the cost a round is set in sim.ts: AMMO_COST, or AMMO_COST_BRASS with a case
    skill: 'mechanic',
    bonus: { near: 'workshop', mult: 1.5, text: 'Touching a Workshop: +50%' },
    color: '#8a4a4a', buildable: true,
  },
  radio: {
    id: 'radio', name: 'Radio Tower', label: 'RADIO',
    desc: 'Calls out to other survivors. With an operator, someone new arrives about every half day if a bed is free.',
    w: 1, h: 1, cost: { materials: 40 }, buildHours: 6, workers: 1, skill: 'scout', recruit: true,
    color: '#4a6f80', buildable: true,
  },
  clinic: {
    id: 'clinic', name: 'Clinic', label: 'CLINIC',
    desc: 'Treats bites first, then the worst wound. Needs a worker. Without a Clinic, a bite is a death sentence.',
    w: 2, h: 2, cost: { materials: 35 }, buildHours: 4, workers: 1, skill: 'medic', heals: true,
    color: '#c8c6bc', buildable: true,
  },
  commons: {
    id: 'commons', name: 'Common Room', label: 'COMMON',
    desc: "Somewhere to sit together at night: cards, a radio, a string of lights. Everyone's morale heads 8 higher. One is enough.",
    w: 3, h: 2, cost: { materials: 30 }, buildHours: 3, workers: 0,
    color: '#b89a6e', buildable: true,
  },
  training: {
    id: 'training', name: 'Training Hall', label: 'TRAIN',
    desc: 'Workers practise fighting all day instead of making anything. They gain experience 3 times as fast as at any other job.',
    w: 2, h: 2, cost: { materials: 30 }, buildHours: 4, workers: 2, trains: true,
    color: '#8a9a80', buildable: true,
  },
  tower: {
    id: 'tower', name: 'Watchtower', label: 'TOWER',
    desc: 'A lookout counts the Hollows in zones close to your base, so you know what is there without sending a scout.',
    w: 1, h: 1, cost: { materials: 20, wood: 15 }, buildHours: 4, workers: 1, skill: 'scout', watches: true,
    color: '#8c7e66', buildable: true,
  },
  barrel: {
    id: 'barrel', name: 'Rain Barrel', label: 'BARREL',
    desc: 'Catches rain: 2 water an hour while it rains, 3 in a storm. Holds 40. Cheap, but it only fills when it rains, and freezes solid in winter.',
    w: 1, h: 1, cost: { materials: 10 }, buildHours: 1, workers: 0, water: { rain: 2, holds: 40 },
    color: '#4a6a8a', buildable: true,
  },
  well: {
    id: 'well', name: 'Well', label: 'WELL',
    desc: 'Days of hard digging, then a steady 1.5 water an hour, enough for 9 people. A heat wave drops the water table: half as much.',
    w: 1, h: 1, cost: { materials: 35, wood: 10 }, buildHours: 48, workers: 0, water: { steady: 1.5 },
    color: '#7a7a80', buildable: true,
  },
  firebarrel: {
    id: 'firebarrel', name: 'Fire Barrel', label: 'FIRE',
    desc: 'An oil drum with holes punched in it. Burns half a wood an hour at night: everyone within 2 tiles keeps working at full speed, a Kitchen next to it cooks 25% more, and a fire at night keeps spirits up and the winter cold off. Rain puts it out. Sparks can set a wooden building next to it alight.',
    w: 1, h: 1, cost: { materials: 8, wood: 4 }, buildHours: 1, workers: 0, fire: true,
    color: '#c0602a', buildable: true,
  },
  pit: {
    id: 'pit', name: 'Spike Pit', label: 'PIT',
    desc: 'A hole full of sharpened stakes, covered over with branches. A Hollow that walks over it at night drops in: badly hurt, and stuck for a few seconds while your people finish it. Dig them just inside the gaps in the fence. Your own people know where they are.',
    w: 1, h: 1, cost: { materials: 4, wood: 8 }, buildHours: 3, workers: 0,
    color: '#5a4a30', buildable: true,
  },
  firetrap: {
    id: 'firetrap', name: 'Fire Trap', label: 'TRAP',
    desc: 'Brush and split wood soaked in lamp oil, buried in a shallow trench. The first Hollow to step on it at night sets it off: everything within a tile burns for a while, and brutes burn fastest. One use, then idle hands re-lay it with 3 wood. Fire spreads: keep it away from wooden buildings and the fence.',
    w: 1, h: 1, cost: { materials: 4, wood: 6 }, buildHours: 1, workers: 0,
    color: '#7a3a1a', buildable: true,
  },
  bells: {
    id: 'bells', name: 'Bell Line', label: 'BELLS',
    desc: 'Cans and old bells strung on a wire round the fence. When the Hollows come with no warning, it rattles as they reach the fence and gets everyone up in seconds, not half a minute. One is enough.',
    w: 1, h: 1, cost: { materials: 12 }, buildHours: 2, workers: 0,
    color: '#8a8070', buildable: true,
  },
  woodshed: {
    id: 'woodshed', name: 'Woodcutter\'s Shed', label: 'WOOD',
    desc: 'Axes, saws and a log pile. Its workers go out past the fence and bring back firewood from the trees outside.',
    w: 2, h: 1, cost: { materials: 20 }, buildHours: 3, workers: 2,
    produces: { res: 'wood', perWorker: 0.8 }, skill: 'builder',
    color: '#8a6a48', buildable: true,
  },
  generator: {
    id: 'generator', name: 'Generator', label: 'GEN',
    desc: 'A diesel generator on a pallet, wired to floodlights on poles round the base. At night it lights the whole place: everyone works at full speed in the dark. It burns fuel, and it is loud: the Hollows hear it and see the lights from far off. When the fuel runs out, everything goes black at once.',
    w: 2, h: 1, cost: { materials: 60 }, buildHours: 8, workers: 0,
    color: '#5a6a4a', buildable: true,
  },
  freezer: {
    id: 'freezer', name: 'Freezer', label: 'COLD',
    desc: 'A walk-in cooler pulled out of a diner and wired to the Generator. While the Generator is on with fuel, it keeps 120 more food from going off. Without power it is just a box.',
    w: 1, h: 1, cost: { materials: 45 }, buildHours: 4, workers: 0,
    color: '#7a8a96', buildable: true,
  },
  crates: {
    id: 'crates', name: 'Sealed Crates', label: 'CRATE',
    desc: 'Ammo crates and drums with the lids nailed down and the seams tarred. Rats get at half as much of the food. A cat and a root cellar help too.',
    w: 1, h: 1, cost: { materials: 15, wood: 5 }, buildHours: 2, workers: 0,
    color: '#5a6844', buildable: true,
  },
  cellar: {
    id: 'cellar', name: 'Root Cellar', label: 'CELLAR',
    desc: 'A room dug into a bank of earth, turf on top: cool in summer, never freezes. 80 more food keeps from going off, and fewer rats get at it. Hard digging.',
    w: 1, h: 1, cost: { materials: 20, wood: 20 }, buildHours: 24, workers: 0,
    color: '#4e3c28', buildable: true,
  },
  memorial: {
    id: 'memorial', name: 'Memorial', label: 'NAMES',
    desc: 'A board by the gate with the names of everyone you\'ve lost, and how. People stop at it on the way past: once anyone has died, everyone\'s morale is a little higher with it there. Tap it to read the names.',
    w: 1, h: 1, cost: { wood: 10 }, buildHours: 2, workers: 0,
    color: '#7a7264', buildable: true,
  },
  flowers: {
    id: 'flowers', name: 'Flower Bed', label: 'FLOWER',
    desc: 'Flowers in an old tyre. Small things make a place feel lived in: a little more morale for everyone (flowers, a bench and a mural together, up to +8).',
    w: 1, h: 1, cost: { materials: 4 }, buildHours: 1, workers: 0,
    color: '#a83a3a', buildable: true,
  },
  bench: {
    id: 'bench', name: 'Bench', label: 'BENCH',
    desc: 'A pallet on two cinder blocks, somewhere to sit at the end of the day. A little more morale for everyone.',
    w: 1, h: 1, cost: { wood: 6 }, buildHours: 1, workers: 0,
    color: '#6b5440', buildable: true,
  },
  mural: {
    id: 'mural', name: 'Mural', label: 'MURAL',
    desc: 'A sheet of plywood painted with a sun over the hills, everyone\'s hand prints round the edge. More morale for everyone than flowers or a bench.',
    w: 1, h: 1, cost: { materials: 10, wood: 6 }, buildHours: 4, workers: 0,
    color: '#4a6a7a', buildable: true,
  },
  gunsmith: {
    id: 'gunsmith', name: 'Gunsmith', label: 'GUNS',
    desc: 'With a worker, makes shotguns and rifles from materials and ammo.',
    w: 2, h: 1, cost: { materials: 45 }, buildHours: 5, workers: 1,
    color: '#6e7a84', buildable: true,
  },
};

// The Watchtower
export const WATCH_RANGE = 4; // map cells from your base
export const WATCH_HOURS = 4; // lookout hours (per point of worker power) to count one zone

// World and timing
export const MAP_SIZE = 24; // tiles per side, including the wall ring (20 before step 15a: old saves are moved out, state.ts)
export const OLD_MAP_SIZE = 20;
export const HOUR_SECONDS = 2.5; // real seconds per game hour at 1x speed (a day = 1 minute)
export const START_HOUR = 8;

// Survival
export const FOOD_PER_SURVIVOR_HOUR = 0.25; // 6 food per survivor per day
// Real people last weeks without food and about three days without water (12h): it wears them
// down over days, and after a while people give up and go looking elsewhere.
export const HUNGRY_MULT = 0.5; // work speed once hunger has really set in...
export const HUNGER_WEAK_HOURS = 72; // ...after this long with no food (it slows them bit by bit until then)
export const HUNGER_LEAVE_HOURS = 96; // the first leaves after this long with no food...
export const HUNGER_LEAVE_EVERY = 24; // ...then another every day

// Water: everyone drinks, every day
export const WATER_PER_SURVIVOR_HOUR = 1 / 6; // 4 water per survivor per day, half again in a heat wave
export const THIRSTY_MULT = 0.4; // work speed once thirst has set in: worse than hunger...
export const THIRST_WEAK_HOURS = 24; // ...after a day with no water
export const THIRST_LEAVE_HOURS = 48; // the first leaves after two days with no water...
export const THIRST_LEAVE_EVERY = 12; // ...then another every half a day
export const KITCHEN_SAVE = 0.25; // the share of food saved for everyone the Kitchen cooks for
export const NEED_RECOVER = 2; // hunger and thirst wear off twice as fast as they set in, once there's food and water
export const WATER_STORE = 60; // what the base holds without barrels: jugs and an old tank
export const STORM_RAIN = 1.5; // barrels fill this much faster in a storm

// Work
export const SKILL_BONUS = 0.5;
export const SITE_BUILDERS = 2; // idle survivors per construction site
export const RADIO_HOURS = 12;
export const RADIO_EASY_UP_TO = 6; // past this many people, each new one takes the radio longer to find
export const FOOD_KEEP_DAYS = 10; // food beyond this many days' worth for everyone starts to spoil
export const FOOD_SPOIL_PER_DAY = 0.05; // the share of that extra food lost each day
export const CLEAR_HOURS = 2;
// Materials, ammo and food (step 12g): they cost something and come slower, but never run out
export const SCRAP_TRICKLE = 0.5; // a Workshop's speed once the scrap round the base is picked clean
export const AMMO_COST = 3; // materials a round, made new
export const AMMO_COST_BRASS = 1.5; // reloading a spent case: powder, a primer and a bullet
export const BRASS_BACK = 0.6; // the share of the cases picked up after a fight (at your fence, or a faction's)
export const FARM_GROW_HOURS = 72; // a new farm comes into full crop over three days
export const FARM_START = 0.4; // what a new farm gives at first
export const CHOP_HOURS = 3; // cutting down a tree and sawing it up
export const WALK_SPEED = 4; // tiles per game hour
export const CONCRETE_FARM_MULT = 0.6; // farms on concrete use raised beds: 40% less food

// ---------- Starting sites ----------

export type SiteId = 'farmstead' | 'warehouse' | 'gasstation';

export interface SiteDef {
  id: SiteId;
  name: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagline: string;
  pros: string[]; // what it does now
  cons: string[];
  later: string[]; // what it will mean once the undead attack
  hq: { name: string; desc: string; w: number; h: number; beds: number };
  start: Record<ResourceId, number>;
  startWith?: BuildingId[]; // already standing when you arrive
  rubble: number; // rubble piles on the map at the start
  trees: number; // trees on the map at the start: wood, and cover
  clearReward: number; // materials from clearing one pile
  scrap: number; // what the Workshop can salvage round the base before its hands have to range further
  farmMult: number; // every farm's output
  radioMult: number; // how fast the radio tower finds survivors
  ground: 'soil' | 'yard' | 'forecourt'; // soil everywhere / concrete yard with a soil strip / concrete around the HQ
  crew: SkillId[]; // the survivors you start with, one per skill listed
}

export const SITES: Record<SiteId, SiteDef> = {
  farmstead: {
    id: 'farmstead', name: 'Farmstead', difficulty: 'Easy',
    tagline: 'An old farm out past the edge of town. Quiet, with good soil.',
    pros: ['Rich soil: farms make 25% more food', 'Soil everywhere: farm anywhere', 'An old well still works', 'Light rubble'],
    cons: ['Few materials to start'],
    later: ['Only a wooden fence', 'Far from town: small early hordes, less loot nearby'],
    hq: { name: 'Barn', desc: 'Your home and command post: a big old barn with 4 beds. If it falls, the game is over.', w: 3, h: 3, beds: 4 },
    start: { food: 40, materials: 50, wood: 20, ammo: 0, water: 30 }, startWith: ['well'],
    rubble: 24, trees: 14, clearReward: 8, scrap: 1200, farmMult: 1.25, radioMult: 1, ground: 'soil',
    crew: ['farmer', 'mechanic', 'scout', 'builder'],
  },
  warehouse: {
    id: 'warehouse', name: 'Warehouse', difficulty: 'Medium',
    tagline: 'A loading yard on the industrial side of town. Big, solid, all concrete.',
    pros: ['6 beds: the most room', '110 materials to start', 'Rubble is pallets and crates: 12 materials each', 'Gutters feed two rain barrels'],
    cons: ['Concrete yard: farms grow 40% slower', 'Only one strip of soil, along the south fence', 'Little food to start'],
    later: ['Thick walls, few openings: easy choke points', 'Close to town: more undead, bigger hordes'],
    hq: { name: 'Warehouse', desc: 'Your home and command post: a concrete warehouse with 6 beds. If it falls, the game is over.', w: 4, h: 3, beds: 6 },
    start: { food: 20, materials: 110, wood: 40, ammo: 0, water: 30 }, startWith: ['barrel', 'barrel'],
    rubble: 34, trees: 4, clearReward: 12, scrap: 2000, farmMult: 1, radioMult: 1, ground: 'yard',
    crew: ['farmer', 'mechanic', 'scout', 'builder'],
  },
  gasstation: {
    id: 'gasstation', name: 'Gas Station', difficulty: 'Hard',
    tagline: 'A roadside station on the main highway. Food on the shelves, people passing by.',
    pros: ['60 canned food and 90 bottled water from the store shelves', 'On the main road: the radio finds survivors 50% faster'],
    cons: ['Only 3 beds, and 3 survivors (no farmer)', 'Concrete forecourt slows farms near the station', 'Few materials'],
    later: ['Fuel from day one: generators, fire traps, a vehicle', 'Hordes wander along the road, and noise carries'],
    hq: { name: 'Gas Station', desc: 'Your home and command post: a roadside station and its pumps, with 3 beds. If it falls, the game is over.', w: 3, h: 4, beds: 3 },
    start: { food: 60, materials: 40, wood: 15, ammo: 0, water: 90 },
    rubble: 28, trees: 8, clearReward: 8, scrap: 1400, farmMult: 1, radioMult: 1.5, ground: 'forecourt',
    crew: ['mechanic', 'scout', 'builder'],
  },
};
