// The game's saved state, plus small helpers to ask questions about it.

import {
  BUILDINGS, BuildingId, Cost, MAP_SIZE, ResourceId, SkillId, START_HOUR, START_RESOURCES,
} from './data';

export interface Building {
  id: number;
  type: BuildingId;
  x: number; // top-left tile
  y: number;
  built: boolean;
  progress: number; // hours of construction done
  workers: number[]; // survivor ids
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
}

export interface Debris {
  x: number;
  y: number;
  marked: boolean; // ordered to be cleared
  progress: number;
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
  radioTimer: number;
  bedWarned: boolean;
}

export interface Rect { x: number; y: number; w: number; h: number }

const SAVE_KEY = 'holdfast-save-v1';

const NAMES = [
  'Ava', 'Ben', 'Cora', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'June', 'Kai', 'Lena',
  'Milo', 'Nia', 'Oren', 'Pia', 'Quinn', 'Rosa', 'Sami', 'Tess', 'Uma', 'Vic', 'Wren',
  'Xan', 'Yara', 'Zed', 'Abel', 'Bea', 'Cal', 'Dina', 'Ezra', 'Gwen', 'Hugo', 'Iris',
];

const ALL_SKILLS: SkillId[] = ['farmer', 'mechanic', 'scout', 'builder'];

export function newId(s: GameState): number {
  return s.nextId++;
}

export function hq(s: GameState): Building {
  return s.buildings.find((b) => b.type === 'hq')!;
}

export function rectOf(b: Building): Rect {
  const d = BUILDINGS[b.type];
  return { x: b.x, y: b.y, w: d.w, h: d.h };
}

export function makeSurvivor(s: GameState, skill?: SkillId): Survivor {
  const used = new Set(s.survivors.map((v) => v.name));
  const free = NAMES.filter((n) => !used.has(n));
  const name = free.length ? free[Math.floor(Math.random() * free.length)] : `Survivor ${s.nextId}`;
  const h = hq(s);
  const d = BUILDINGS.hq;
  const x = h.x + d.w / 2 + (Math.random() - 0.5);
  const y = h.y + d.h + 0.4;
  return {
    id: newId(s),
    name,
    skill: skill ?? ALL_SKILLS[Math.floor(Math.random() * ALL_SKILLS.length)],
    job: null,
    site: null,
    x, y, tx: x, ty: y,
    wait: 0,
  };
}

export function newGame(): GameState {
  const s: GameState = {
    version: 2,
    time: START_HOUR,
    res: { ...START_RESOURCES },
    buildings: [],
    survivors: [],
    debris: [],
    nextId: 1,
    hungerHours: 0,
    hungryWarned: false,
    radioTimer: 0,
    bedWarned: false,
  };
  const mid = Math.floor(MAP_SIZE / 2) - 1;
  s.buildings.push({ id: newId(s), type: 'hq', x: mid, y: mid, built: true, progress: 0, workers: [] });

  // Scatter rubble, keeping the area around the HQ clear.
  let tries = 0;
  while (s.debris.length < 28 && tries++ < 1000) {
    const x = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    const y = 1 + Math.floor(Math.random() * (MAP_SIZE - 2));
    const c = mid + (BUILDINGS.hq.w - 1) / 2; // the HQ's center tile
    if (Math.abs(x - c) < 4 && Math.abs(y - c) < 4) continue;
    if (debrisAt(s, x, y)) continue;
    s.debris.push({ x, y, marked: false, progress: 0 });
  }

  for (const skill of ALL_SKILLS) s.survivors.push(makeSurvivor(s, skill));
  return s;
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

export function totalBeds(s: GameState): number {
  return s.buildings.reduce((n, b) => n + (b.built ? BUILDINGS[b.type].beds ?? 0 : 0), 0);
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
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked: the game still runs, it just won't be saved.
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState | (Omit<GameState, 'version'> & { version: 1 });
    if (!Array.isArray(s.buildings) || !s.buildings.some((b) => b.type === 'hq')) return null;
    if (s.version === 1) return upgradeFrom1(s);
    return s.version === 2 ? s : null;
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
  const grown = { x: h.x, y: h.y, w: BUILDINGS.hq.w, h: BUILDINGS.hq.h };
  const inGrown = (x: number, y: number) => x >= grown.x && x < grown.x + grown.w && y >= grown.y && y < grown.y + grown.h;
  if (grown.x + grown.w > MAP_SIZE - 1 || grown.y + grown.h > MAP_SIZE - 1) return null;
  for (const b of s.buildings) {
    if (b === h) continue;
    const r = rectOf(b);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inGrown(x, y)) return null;
  }
  s.debris = s.debris.filter((d) => !inGrown(d.x, d.y));
  return s;
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}
