// Your people as a group (step 16, section 14.8): the leader you make at the start, the next one
// you pick when they're gone, the group's name and flag, and how the factions see you as one of
// them: a rival as you grow, and a new leader worth testing.

import { SKILLS, SkillId } from './data';
import { FACTIONS, FactionId, moodChange, moodOf, raid, takeYourZone } from './factions';
import { canvasOf } from './art';
import { Look, randomLook } from './people';
import { W, moraleAll } from './wellbeing';
import type { GameState, Survivor } from './state';
import { siteOf } from './state';

type Log = (msg: string) => void;

/** Your group's name and flag. color and symbol index FLAG_COLORS and SYMBOLS. */
export interface Group { name: string; color: number; symbol: number; freeHand?: boolean } // freeHand: dark acts cost nothing (step 23f)

/** What the start screen makes: your leader and your group. */
export interface Draft { name: string; look: Look; skill: SkillId; group: Group }

export const G = {
  MOURN_DAYS: 4, // the base mourns its leader this long
  MOURN: -15, // morale target while it does
  LOSS: -15, // the blow when the leader is gone, on top of any death
  LIKE: 5, // how much more a faction likes a leader with the skill they value
  TALKS: 0.5, // a first meeting or peace talks with your leader there: half as much goodwill again
  TEST_HOURS: 72, // the factions test a new leader for three days
  TEST_RAID: 0.5, // the chance a faction that was waiting raids the new leader
  TEST_TOLL: 1.5, // the Tollmen's toll in those days
  RIVAL_SHARE: 0.8, // you look like a rival with this many people for each of theirs
  RIVAL_ZONES: 3, // or this many claimed zones
  RIVAL_DRIFT: 1, // a day off their mood while you're a rival they don't like
  RIVAL_FLOOR: -40, // ...down to here: still Wary. Being big alone doesn't make an enemy
  TAKE_CHANCE: 0.08, // a day, times how keen they are, that they move into a zone you claimed
};

// ---------- The flag ----------

export const FLAG_COLORS = ['#8a2a22', '#2e4a7a', '#3e6a32', '#b8902a', '#1e1c1a', '#d4cdb8', '#a85a26', '#5a3a6a'];
export const FLAG_COLOR_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Orange', 'Purple'];

/** Symbols on the flag, 5 by 5 pixels. The first is a plain flag. */
export const SYMBOLS: { name: string; px: string[] }[] = [
  { name: 'Plain', px: [] },
  { name: 'Star', px: ['..#..', '#####', '.###.', '.#.#.', '#...#'] },
  { name: 'Skull', px: ['.###.', '#.#.#', '#####', '.###.', '.#.#.'] },
  { name: 'Crow', px: ['#...#', '##.##', '.###.', '..#..', '.....'] },
  { name: 'Sun', px: ['#.#.#', '.###.', '#####', '.###.', '#.#.#'] },
  { name: 'Tree', px: ['..#..', '.###.', '#####', '..#..', '..#..'] },
  { name: 'Cross', px: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  { name: 'Eye', px: ['.....', '.###.', '##.##', '.###.', '.....'] },
  { name: 'Heart', px: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
];

/** The flag's own pixels: 11 by 8, the symbol in the middle, a darker hem down the pole side. */
export function flagPixels(g: Group): (string | null)[][] {
  const base = FLAG_COLORS[g.color % FLAG_COLORS.length];
  const mark = g.color === 5 ? '#2a2622' : '#e4dcc4';
  const hem = shade(base, 0.7);
  const out: (string | null)[][] = [];
  for (let y = 0; y < 8; y++) {
    const row: (string | null)[] = [];
    for (let x = 0; x < 11; x++) row.push(x === 0 ? hem : base);
    out.push(row);
  }
  const px = SYMBOLS[g.symbol % SYMBOLS.length].px;
  for (let y = 0; y < px.length; y++) for (let x = 0; x < 5; x++) if (px[y][x] === '#') out[y + 1][x + 4] = mark;
  return out;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const flags = new Map<string, string>();
/** A picture of the flag for the panels, scaled up with hard pixels. */
export function flagUrl(g: Group, scale = 4): string {
  const key = `${g.color}.${g.symbol}.${scale}`;
  const hit = flags.get(key);
  if (hit) return hit;
  const px = flagPixels(g);
  const [c, x] = canvasOf(11 * scale + 2, 8 * scale + 2);
  x.fillStyle = '#0e0d0b';
  x.fillRect(0, 0, c.width, c.height);
  px.forEach((row, y) => row.forEach((col, i) => {
    if (!col) return;
    x.fillStyle = col;
    x.fillRect(1 + i * scale, 1 + y * scale, scale, scale);
  }));
  const url = c.toDataURL();
  flags.set(key, url);
  return url;
}

// ---------- Names ----------

const FIRST = ['Riverside', 'Kestrel', 'North Road', 'Last Light', 'Ironwood', 'Mill Lane', 'Fallow', 'Rust Belt', 'Low Town', 'Ash Hill', 'Gravel Pit', 'Cold Water'];
const SECOND = ['Crew', 'Holdouts', 'Company', 'Folk', 'Band', 'Few', 'Lot', 'Survivors'];

export function randomGroupName(): string {
  const p = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  return `the ${p(FIRST)} ${p(SECOND)}`;
}

const LEADER_NAMES = ['Mara', 'Jonah', 'Ruth', 'Silas', 'Edie', 'Cole', 'Nell', 'Abe', 'Wynn', 'Ida', 'Reuben', 'Dot', 'Hollis', 'Marlow'];

export function newDraft(): Draft {
  const p = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  return {
    name: p(LEADER_NAMES),
    look: randomLook(),
    skill: 'builder',
    group: { name: randomGroupName(), color: Math.floor(Math.random() * FLAG_COLORS.length), symbol: 1 + Math.floor(Math.random() * (SYMBOLS.length - 1)) },
  };
}

/** A group with no name yet (a save from before step 16): named after where it holds out. */
export function defaultGroup(s: GameState): Group {
  return { name: `the ${siteOf(s).name.replace(/^The /, '')} Crew`, color: 0, symbol: 1 };
}

/** The group's name in a sentence: "the Riverside Crew", or capitalised to start one. */
export function groupName(s: GameState, capital = false): string {
  const n = (s.group ?? defaultGroup(s)).name.trim() || 'your people';
  return capital ? n.charAt(0).toUpperCase() + n.slice(1) : n.replace(/^The /, 'the ');
}

// ---------- The leader ----------

export const leaderOf = (s: GameState): Survivor | undefined => (s.leader === undefined ? undefined : s.survivors.find((v) => v.id === s.leader));
export const isLeader = (s: GameState, v: Survivor) => s.leader === v.id;
/** The leader is at the base: not out on a trip. */
export const leaderHere = (s: GameState) => {
  const v = leaderOf(s);
  return !!v && !v.away;
};

/** The small lean the leader's skill gives the whole group. 1 is no change. */
export interface Lean {
  text: string;
  build: number; // building and clearing
  repair: number; // mending buildings and fence
  eat: number; // food eaten
  heal: number; // wounds healing
  nerve: number; // the chance of panicking in a fight
  ambush: number; // what a crawler's ambush does on a trip
  likes: Partial<Record<FactionId, number>>;
}

const NONE: Lean = { text: '', build: 1, repair: 1, eat: 1, heal: 1, nerve: 1, ambush: 1, likes: {} };

export const LEAN: Record<SkillId, Lean> = {
  builder: { ...NONE, text: 'builds and clears 10% faster, and mends 10% faster', build: 1.1, repair: 1.1 },
  farmer: { ...NONE, text: 'eats 8% less: the food goes further', eat: 0.92 },
  medic: { ...NONE, text: 'heals 20% faster; Mercy Ward and the Choir like you a little more', heal: 1.2, likes: { mercy: G.LIKE, choir: G.LIKE } },
  shooter: { ...NONE, text: 'is braver in fights (a third less panic); the Tollmen respect you more', nerve: 0.67, likes: { tollmen: G.LIKE } },
  scout: { ...NONE, text: 'is safer on trips: ambushes hurt a third less', ambush: 0.67 },
  mechanic: { ...NONE, text: 'mends 20% faster; the Grid like you a little more', repair: 1.2, likes: { grid: G.LIKE } },
};

/** The lean the group has now: none with no leader. */
export function lean(s: GameState): Lean {
  const v = leaderOf(s);
  return v ? LEAN[v.skill] : NONE;
}

/** Make someone the leader. The factions who valued the old one's skill like you that much less. */
export function setLeader(s: GameState, v: Survivor, log: Log | null): void {
  const old = s.leaderSkill ? LEAN[s.leaderSkill].likes : {};
  for (const [id, n] of Object.entries(old)) moodChange(s, id as FactionId, -(n ?? 0), null, false);
  s.leader = v.id;
  s.leaderName = v.name;
  s.leaderSkill = v.skill;
  for (const [id, n] of Object.entries(LEAN[v.skill].likes)) moodChange(s, id as FactionId, n ?? 0, null, false);
  if (log) log(`★ ${v.name} leads ${groupName(s)} now. The group ${LEAN[v.skill].text}.`);
}

/** Every hour: is the leader still with you? If not, the base mourns and you pick the next one. */
export function leaderTick(s: GameState, log: Log): void {
  if (s.leader === undefined || leaderOf(s) || s.pickLeader) return;
  const name = s.leaderName ?? 'Your leader';
  const died = (s.graves ?? []).some((g) => g.name === name && (g.at ?? 0) > s.time - 48);
  // The factions who valued them feel it too
  for (const [id, n] of Object.entries(s.leaderSkill ? LEAN[s.leaderSkill].likes : {})) moodChange(s, id as FactionId, -(n ?? 0), null, false);
  s.leader = undefined;
  s.leaderSkill = undefined;
  if (!s.survivors.length) return; // nobody left: the base has fallen
  moraleAll(s, G.LOSS);
  s.mourn = s.time + G.MOURN_DAYS * 24;
  s.leaderLost = name;
  s.pickLeader = true;
  log(`★ ${name}, who led ${groupName(s)}, ${died ? 'is dead' : 'is gone'}. Nobody knows quite what to do. Someone has to lead now.`);
}

/** Who could lead next, best first: the most experienced, then the happiest. */
export function heirs(s: GameState): Survivor[] {
  return [...s.survivors].sort((a, b) => b.xp - a.xp || b.morale - a.morale);
}

/** You pick the next leader. The factions who were waiting for a weak moment test them. */
export function pickLeader(s: GameState, id: number, log: Log): void {
  const v = s.survivors.find((x) => x.id === id);
  if (!v || !s.pickLeader) return;
  s.pickLeader = false;
  setLeader(s, v, log);
  if (!s.leaderLost) return; // the first leader of an old save: nobody was waiting for this
  s.tested = s.time + G.TEST_HOURS;
  // A faction that was waiting for a weak moment comes to see what the new leader is made of
  const waiting = (Object.keys(s.factions) as FactionId[])
    .filter((f) => s.factions[f].met && !s.factions[f].gone && f !== 'mercy' && ['Hostile', 'Wary'].includes(moodOf(s.factions[f].score)))
    .sort((a, b) => s.factions[a].score - s.factions[b].score);
  if (waiting.length && Math.random() < G.TEST_RAID) s.testRaid = waiting[0];
  if (s.factions.tollmen.met && !s.factions.tollmen.gone && ['Wary', 'Neutral'].includes(moodOf(s.factions.tollmen.score))) {
    s.factions.tollmen.nextDemand = Math.min(s.factions.tollmen.nextDemand, s.time + 12); // they come for their toll early
  }
}

/** The toll in the days a new leader is tested. */
export const tollTest = (s: GameState) => ((s.tested ?? 0) > s.time ? G.TEST_TOLL : 1);

/** At midnight: a raid to test a new leader, and the factions sizing you up as a rival. */
export function groupDay(s: GameState, log: Log): void {
  if (s.testRaid) {
    const id = s.testRaid;
    s.testRaid = undefined;
    if (!s.factions[id].gone) {
      log(`${FACTIONS[id].icon} ${FACTIONS[id].name} came to see what ${groupName(s)}'s new leader is made of.`);
      raid(s, id, log);
    }
  }
  const people = s.survivors.length;
  const claims = Object.values(s.city).filter((r) => r.claimed).length;
  for (const id of ['tollmen', 'grid', 'choir'] as FactionId[]) {
    const f = s.factions[id];
    if (f.gone) continue;
    const rival = people >= f.people * G.RIVAL_SHARE || claims >= G.RIVAL_ZONES;
    if (rival && !f.rival) {
      f.rival = true;
      if (f.met) log(`📻 ${FACTIONS[id].name} have started talking about ${groupName(s)} the way they talk about their rivals.`);
    } else if (!rival && f.rival) f.rival = false;
    const mood = moodOf(f.score);
    // A rival they don't like: they grow warier of you, slowly (Mercy Ward never sizes you up)
    if (f.rival && (mood === 'Neutral' || mood === 'Wary') && f.score > G.RIVAL_FLOOR && id !== 'choir') moodChange(s, id, -G.RIVAL_DRIFT, log, false);
    // And an enemy, or a wary rival, takes back zones you claimed near their home
    if (mood === 'Hostile' || (mood === 'Wary' && f.rival)) takeYourZone(s, id, G.TAKE_CHANCE, log);
  }
}

/** The morale line while the base mourns. */
export function mourning(s: GameState): { n: number; text: string } | null {
  return (s.mourn ?? 0) > s.time ? { n: G.MOURN, text: `mourning ${s.leaderLost ?? 'their leader'}` } : null;
}

/** A new survivor made from the start screen's leader. */
export function leaderFrom(d: Draft, v: Survivor): void {
  v.name = d.name.trim().slice(0, 18) || v.name;
  v.look = { ...d.look };
  v.skill = d.skill;
  v.morale = W.MORALE_START + 5;
}

/** A line about what a skill would do for the group, for the start screen and the pick. */
export const leanLine = (skill: SkillId) => `${SKILLS[skill].name}: the group ${LEAN[skill].text}.`;

