// All the fixed numbers and definitions of the game live here,
// so balancing the game means editing this one file.

export type ResourceId = 'food' | 'materials' | 'ammo';
export type SkillId = 'farmer' | 'mechanic' | 'scout' | 'builder';
export type BuildingId = 'hq' | 'shelter' | 'farm' | 'kitchen' | 'workshop' | 'armory' | 'radio';
export type Cost = Partial<Record<ResourceId, number>>;

export const RESOURCES: { id: ResourceId; name: string; icon: string }[] = [
  { id: 'food', name: 'Food', icon: '🥫' },
  { id: 'materials', name: 'Materials', icon: '🪵' },
  { id: 'ammo', name: 'Ammo', icon: '🎯' },
];

export const SKILLS: Record<SkillId, { name: string; color: string; desc: string }> = {
  farmer: { name: 'Farmer', color: '#9be36a', desc: '+50% in Farms and Kitchens' },
  mechanic: { name: 'Mechanic', color: '#f0b54a', desc: '+50% in Workshops and Armories' },
  scout: { name: 'Scout', color: '#6ad1e3', desc: '+50% at the Radio Tower' },
  builder: { name: 'Builder', color: '#e3836a', desc: 'Builds and clears rubble twice as fast' },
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
    desc: 'Adds 3 beds. New survivors only join if there is a free bed.',
    w: 1, h: 1, cost: { materials: 20 }, buildHours: 3, workers: 0, beds: 3,
    color: '#5f7598', buildable: true,
  },
  farm: {
    id: 'farm', name: 'Farm', label: 'FARM',
    desc: 'Grows food. Needs workers.',
    w: 2, h: 2, cost: { materials: 15 }, buildHours: 4, workers: 2,
    produces: { res: 'food', perWorker: 1 }, skill: 'farmer',
    color: '#5d8a3e', buildable: true,
  },
  kitchen: {
    id: 'kitchen', name: 'Kitchen', label: 'KITCH',
    desc: 'Cooks meals that go further than raw food.',
    w: 1, h: 1, cost: { materials: 30 }, buildHours: 3, workers: 1,
    produces: { res: 'food', perWorker: 1.5 }, skill: 'farmer',
    bonus: { near: 'farm', mult: 1.5, text: 'Touching a Farm: +50%' },
    color: '#b0663a', buildable: true,
  },
  workshop: {
    id: 'workshop', name: 'Workshop', label: 'WORK',
    desc: 'Salvages and shapes materials for building.',
    w: 1, h: 1, cost: { materials: 20 }, buildHours: 3, workers: 2,
    produces: { res: 'materials', perWorker: 1 }, skill: 'mechanic',
    color: '#7d6a5a', buildable: true,
  },
  armory: {
    id: 'armory', name: 'Armory', label: 'ARMS',
    desc: 'Turns materials into ammo for the fights to come.',
    w: 1, h: 1, cost: { materials: 40 }, buildHours: 5, workers: 1,
    produces: { res: 'ammo', perWorker: 1 }, consumes: { res: 'materials', perWorker: 1 },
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
};

// World and timing
export const MAP_SIZE = 20; // tiles per side, including the wall ring
export const HOUR_SECONDS = 2.5; // real seconds per game hour at 1x speed (a day = 1 minute)
export const START_HOUR = 8;

// Survival
export const FOOD_PER_SURVIVOR_HOUR = 0.25; // 6 food per survivor per day
export const HUNGRY_MULT = 0.5; // work speed when food has run out
export const HUNGER_LEAVE_HOURS = 24; // a survivor leaves after this long with no food

// Work
export const SKILL_BONUS = 0.5;
export const SITE_BUILDERS = 2; // idle survivors per construction site
export const RADIO_HOURS = 12;
export const CLEAR_HOURS = 2;
export const CLEAR_REWARD = 8; // materials from clearing one rubble tile
export const WALK_SPEED = 4; // tiles per game hour

export const START_RESOURCES: Record<ResourceId, number> = { food: 30, materials: 60, ammo: 0 };
