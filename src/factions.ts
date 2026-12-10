// The four factions of Kestrel Falls: who they are, how they feel about you and each other,
// and everything they do: clues before you meet them, the first meeting, requests, trade,
// demands, raids and gifts. All of it works on the saved GameState.

import { ResourceId, SkillId } from './data';
import { CITY, cityZone, the, zonesFor } from './city';
import { GameState, makeSurvivor, totalBeds } from './state';
import { W, moraleAll } from './wellbeing';
import { Look, Outfit, factionLook } from './people';

export type FactionId = 'tollmen' | 'choir' | 'mercy' | 'grid';
export const FACTION_IDS: FactionId[] = ['tollmen', 'choir', 'mercy', 'grid'];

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
    who: 'Raiders who hold the highway bridge and charge anyone who crosses. Their armour is cut from road signs and tyres.',
    likes: 'Strength, paying up, winning fights.',
    hates: 'Weakness, and anyone who refuses their tolls.',
    friendGift: { ammo: 2 },
    trades: [
      { give: { food: 15 }, get: { ammo: 8 } },
      { give: { materials: 15 }, get: { ammo: 6 } },
    ],
    clues: [
      'A zone your people passed through had been picked clean. Every Hollow inside had a neat hole in its head.',
      'Someone has painted on a road sign near the highway: "BRIDGE TOLL: 5 CANS A HEAD".',
      'Engines on the highway last night. Several of them, heading for the bridge.',
    ],
    meet: 'A pickup with road-sign armour bolted to its doors blocks the way {where}. The men call themselves the Tollmen. They hold the highway bridge, and they say the roads are theirs. "Toll is 15 food. Pay, and we\'ll remember your face."',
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
};

/** A faction's name in the middle of a sentence: "the Tollmen", "Mercy Ward". */
export const nameIn = (id: FactionId) => FACTIONS[id].name.replace(/^The /, 'the ');

/** How each pair gets along: -2 bitter enemies, -1 enemies, 0 an uneasy deal, 1 friends. */
const RELATION: Record<string, number> = {
  'tollmen:mercy': -2,
  'tollmen:choir': -1,
  'tollmen:grid': 0,
  'choir:mercy': -1,
  'choir:grid': -2,
  'mercy:grid': 1,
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
}

export interface FactionEvent {
  faction: FactionId;
  kind: 'meet' | 'demand' | 'defector' | 'tip' | 'plea' | 'truce';
  where: string;
  res?: ResourceId;
  amount?: number;
  other?: FactionId; // tip: whose supply run; plea: who attacks; truce: the other side
  zone?: string; // tip, plea, truce: where
  name?: string; // defector: who
}

export interface Rumour { day: number; text: string; faction?: FactionId }

export function newFactions(): Record<FactionId, FactionRecord> {
  const out = {} as Record<FactionId, FactionRecord>;
  for (const id of FACTION_IDS) {
    out[id] = {
      met: false, score: START_SCORE, clues: 0, knowLikes: false, knowRivals: false,
      request: null, nextRequest: 0, nextDemand: 0, tradesToday: 0, truth: 0,
    };
  }
  return out;
}

export type Log = (msg: string) => void;

/** What each faction knows about the Hum, told once they trust you. */
export const TRUTH_NOTES: Record<FactionId, string[]> = {
  tollmen: ['tollmen-truth'],
  choir: ['choir-truth'],
  mercy: ['mercy-truth-1', 'mercy-truth-2'],
  grid: ['grid-truth'],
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
  return FACTION_IDS.find((id) => FACTIONS[id].home === zone) ?? null;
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

function addRumour(s: GameState, text: string, faction?: FactionId): void {
  s.rumours.push({ day: Math.floor(s.time / 24) + 1, text, faction });
  if (s.rumours.length > 40) s.rumours.shift();
}

/** A clue about a faction you haven't met. Two clues, and the next sign is a meeting. */
function clueOrMeet(s: GameState, id: FactionId, where: string, log: Log): void {
  const f = s.factions[id];
  if (f.met || s.event?.faction === id) return;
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
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    f.tradesToday = 0;
    if (!f.met) {
      // Nobody shows up in the first two days: it's just you and the Hollows at first
      if (day >= 2 && !s.event && Math.random() < clueChance(s, id)) clueOrMeet(s, id, 'at your gate', log);
      continue;
    }
    const mood = moodOf(f.score);
    // Gifts from friends
    if (mood === 'Friendly' || mood === 'Allied') {
      const k = mood === 'Allied' ? 2 : 1;
      const gift = FACTIONS[id].friendGift;
      for (const [r, n] of Object.entries(gift)) s.res[r as ResourceId] += (n ?? 0) * k;
      log(`${FACTIONS[id].icon} ${FACTIONS[id].name} sent ${resText(gift, k)}.`);
    }
    // Raids by enemies, every other day
    if (mood === 'Hostile' && day % 2 === 0) raid(s, id, log);
    // The Tollmen want their toll every few days, unless you're friends
    if (id === 'tollmen' && rank(mood) <= rank('Neutral') && mood !== 'Hostile' && s.time >= f.nextDemand && !s.event) {
      const res: ResourceId = s.res.food >= s.res.ammo * 2 ? 'food' : 'ammo';
      const amount = res === 'food' ? Math.max(10, Math.min(25, Math.round(s.res.food * 0.2))) : Math.max(5, Math.min(12, Math.round(s.res.ammo * 0.2)));
      s.event = { faction: id, kind: 'demand', where: 'at your gate', res, amount };
      f.nextDemand = s.time + 72;
    }
    // A new request, a day after the last one
    if (!f.request && s.time >= f.nextRequest && mood !== 'Hostile') f.request = newRequest(s, id);
  }
  s.truces = s.truces.filter((t) => t.until > s.time);
  if (day >= 5 && !s.event && Math.random() < MOMENT_CHANCE) factionMoment(s);
  if (day >= 4 && Math.random() < CITY_WAR_CHANCE) cityWar(s, log);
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
const DEFECTOR: Record<FactionId, { skill: SkillId; gear: Partial<Look>; text: string }> = {
  tollmen: {
    skill: 'shooter', gear: { gun: 'shotgun' },
    text: '{name}, a young Tollman, walks up to your gate with their hands up. "I\'m done taking food off scared people. Let me in and I\'ll work. I brought my own gun."',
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
};

/** Picks one moment that makes sense right now, if any. */
function factionMoment(s: GameState): void {
  const met = FACTION_IDS.filter((id) => s.factions[id].met);
  const options: Record<'defector' | 'tip' | 'truce', (() => void)[]> = { defector: [], tip: [], truce: [] };
  const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const near = (id: FactionId) => zonesFor(s.site).filter((z) => homeDist(id, z.id) < EXPAND_RANGE).map((z) => z.id);
  for (const id of met) {
    if (moodOf(s.factions[id].score) !== 'Allied') {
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
      if (a !== 'mercy' && moodOf(s.factions[a].score) !== 'Hostile' && near(b).length) {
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
const ATTACK_WINS = 0.55;
/** How keen each faction is to attack: the Tollmen live for it, Mercy Ward only in need. */
const AGGRESSION: Record<FactionId, number> = { tollmen: 1, grid: 0.6, choir: 0.35, mercy: 0.15 };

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
    // Move into a free zone near home
    if (heldBy(s, id).length < MAX_HELD) {
      const near = zonesFor(s.site).map((z) => z.id).filter((z) => free(z) && homeDist(id, z) < EXPAND_RANGE)
        .sort((a, b) => homeDist(id, a) - homeDist(id, b));
      if (near.length) {
        const zone = near[0];
        moves.push({ w: 1, go: () => {
          const r = s.city[zone];
          r.holder = id;
          r.undead = 0;
          cancelClears(s, zone);
          news(s, `${who(s, id, true)} cleared the Hollows out of ${the(cityZone(zone)!.name)} and moved in.`, log, s.factions[id].met ? id : undefined);
        } });
      }
    }
    // Attack a zone an enemy holds
    for (const enemy of FACTION_IDS) {
      if (enemy === id || relation(id, enemy) >= 0 || truced(s, id, enemy)) continue;
      for (const zone of heldBy(s, enemy)) {
        if (zone === busy || homeDist(id, zone) > ATTACK_RANGE || heldBy(s, id).length >= MAX_HELD + 1) continue;
        moves.push({ w: AGGRESSION[id], go: () => attackOrPlea(s, id, enemy, zone, log) });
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

/** An attack on a faction that trusts you: they ask you for help first. */
function attackOrPlea(s: GameState, attacker: FactionId, defender: FactionId, zone: string, log: Log): void {
  if (!s.event && s.factions[defender].met && rank(moodOf(s.factions[defender].score)) >= rank('Neutral')) {
    s.event = { faction: defender, kind: 'plea', other: attacker, zone, where: '' };
    return;
  }
  fightOver(s, attacker, defender, zone, log);
}

/** A faction attacks a zone its enemy holds. The noise brings Hollows to the zones around it. */
function fightOver(s: GameState, attacker: FactionId, defender: FactionId, zone: string, log: Log, wins = ATTACK_WINS): void {
  const r = s.city[zone];
  const z = cityZone(zone)!;
  const won = Math.random() < wins;
  if (won) {
    r.holder = attacker;
    cancelClears(s, zone);
  }
  // Gunfire carries: the zones nearby fill up a little
  for (const o of zonesFor(s.site)) {
    const or = s.city[o.id];
    if (o.id === zone || !or || or.claimed || or.holder || Math.hypot(o.x - z.x, o.y - z.y) > 2.2) continue;
    or.undead += 1;
  }
  const a = who(s, attacker, true);
  const d = who(s, defender);
  const known = s.factions[attacker].met || s.factions[defender].met;
  const text = won
    ? `Gunfire at ${the(z.name)} last night. ${a} took it from ${d}.`
    : `Gunfire at ${the(z.name)} last night. ${a} attacked ${d} there and ${s.factions[attacker].met && attacker !== 'mercy' ? 'were' : 'was'} driven off.`;
  news(s, known ? text : `Gunfire at ${the(z.name)} all night. Somebody is fighting somebody.`, log);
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
  const at = factionAt(zone);
  if (at && !s.factions[at].met) {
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
    if (s.factions[id].met) continue;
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
  const d = FACTIONS[e.faction];
  const place = e.zone ? the(cityZone(e.zone)?.name ?? '') : '';
  const other = e.other ? who(s, e.other) : '';
  if (e.kind === 'meet') return d.meet.replace('{where}', e.where);
  if (e.kind === 'defector') return `${DEFECTOR[e.faction].text.replace('{name}', e.name ?? 'Someone')} Taking them in will anger ${nameIn(e.faction)}.`;
  if (e.kind === 'tip') return `Your people spotted a supply run near ${place}: ${FACTIONS[e.other!].name}, two carts, lightly guarded. ${d.name} would pay to know about it. Or you could warn ${nameIn(e.other!)} instead.`;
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
};

/** The player answered an event: 0 is the kind answer, 1 the hard one. */
export function answerEvent(s: GameState, choice: 0 | 1, log: Log): void {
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
      Object.assign(v.look, def.gear);
      v.morale = 72; // grateful
      s.survivors.push(v);
      moraleAll(s, W.JOINED);
      moodChange(s, e.faction, -12, log);
      log(`${d.icon} ${v.name} joins you, and brings what they had. ${d.name} will hear about it.`);
    } else {
      moodChange(s, e.faction, 5, log);
      log(`${d.icon} You sent ${e.name ?? 'them'} back. ${d.name} take note.`);
    }
    return;
  }
  if (e.kind === 'tip') {
    const b = e.other!;
    if (choice === 0) {
      const cut = { food: 12, ammo: 5 };
      s.res.food += cut.food;
      s.res.ammo += cut.ammo;
      moodChange(s, e.faction, 8, log);
      moodChange(s, b, -6, null, false);
      news(s, `${d.name} hit ${who(s, b)}'s supply run near ${the(cityZone(e.zone!)!.name)}. They sent you a cut: ${resText(cut)}.`, log);
      if (Math.random() < 0.4) {
        moodChange(s, b, -12, null, false);
        log(`${FACTIONS[b].icon} ${FACTIONS[b].name} found out who talked.`);
      }
    } else {
      moodChange(s, b, 8, log);
      log(`${FACTIONS[b].icon} You warned ${nameIn(b)}. Their carts took the long way round. They won't forget it.`);
    }
    return;
  }
  if (e.kind === 'plea') {
    const attacker = e.other!;
    if (choice === 0 && s.res.ammo >= PLEA_AMMO) {
      s.res.ammo -= PLEA_AMMO;
      moodChange(s, e.faction, 10, log);
      moodChange(s, attacker, -8, null, false);
      fightOver(s, attacker, e.faction, e.zone!, log, 0.2);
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
      news(s, `${d.name} and ${nameIn(b)} talked at your table, and agreed to hold their fire for ${TRUCE_DAYS} days.`, log);
    } else {
      log(`🕊 You stayed out of it. ${d.name} and ${nameIn(b)} will settle it their own way.`);
    }
    return;
  }
  if (e.kind === 'demand') {
    if (choice === 0 && s.res[e.res!] >= e.amount!) {
      s.res[e.res!] -= e.amount!;
      moodChange(s, 'tollmen', 6, log);
      log('⛓ The Tollmen take their toll and drive off. "Pleasure doing business."');
    } else {
      moodChange(s, 'tollmen', -15, log);
      log('⛓ The Tollmen drive off without their toll. They won\'t forget it.');
    }
    return;
  }
  // The first meeting
  const knew = moodOf(f.score); // what you did before already counts
  f.met = true;
  const cost = MEET_COST[e.faction];
  if (choice === 0 && (!cost || s.res[cost.res] >= cost.amount)) {
    if (cost) s.res[cost.res] -= cost.amount;
    moodChange(s, e.faction, 22, null); // a kind first meeting: Neutral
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
  if (r.kind === 'bring') s.res[r.res!] -= r.amount!;
  for (const [k, v] of Object.entries(r.reward)) s.res[k as ResourceId] += v ?? 0;
  f.request = null;
  f.nextRequest = s.time + 24;
  f.knowLikes = true;
  log(`${FACTIONS[id].icon} ${FACTIONS[id].name}: "We won't forget this." You got ${resText(r.reward)}.`);
  moodChange(s, id, 15, log);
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

export function tradeGet(s: GameState, id: FactionId, i: number): Res {
  const t = FACTIONS[id].trades[i];
  const k = tradeMult(moodOf(s.factions[id].score));
  const out: Res = {};
  for (const [r, n] of Object.entries(t.get)) out[r as ResourceId] = Math.floor((n ?? 0) * k);
  return out;
}

export function canTrade(s: GameState, id: FactionId, i: number): boolean {
  const f = s.factions[id];
  const t = FACTIONS[id].trades[i];
  if (!f.met || moodOf(f.score) === 'Hostile' || f.tradesToday >= TRADES_PER_DAY) return false;
  return Object.entries(t.give).every(([r, n]) => s.res[r as ResourceId] >= (n ?? 0));
}

export function trade(s: GameState, id: FactionId, i: number, log: Log): void {
  if (!canTrade(s, id, i)) return;
  const t = FACTIONS[id].trades[i];
  const get = tradeGet(s, id, i);
  for (const [r, n] of Object.entries(t.give)) s.res[r as ResourceId] -= n ?? 0;
  for (const [r, n] of Object.entries(get)) s.res[r as ResourceId] += n ?? 0;
  const f = s.factions[id];
  f.tradesToday++;
  f.knowLikes = true;
  log(`${FACTIONS[id].icon} Traded ${resText(t.give)} for ${resText(get)}.`);
  moodChange(s, id, 2, log, false);
}

// ---------- Enemies ----------

function raid(s: GameState, id: FactionId, log: Log): void {
  const d = FACTIONS[id];
  if (id === 'tollmen') {
    const food = Math.min(30, Math.floor(s.res.food * 0.25));
    const ammo = Math.min(10, Math.floor(s.res.ammo * 0.25));
    s.res.food -= food;
    s.res.ammo -= ammo;
    log(`${d.icon} The Tollmen raided you in the night and took ${food} food and ${ammo} ammo.`);
  } else if (id === 'choir') {
    const mine = Object.entries(s.city).filter(([, r]) => r.claimed);
    if (mine.length) {
      const [zone, r] = mine[Math.floor(Math.random() * mine.length)];
      r.claimed = false;
      r.undead += 4;
      log(`${d.icon} Bells rang all night around ${the(cityZone(zone)?.name ?? 'your zone')}. By morning it was full of Hollows. It's no longer yours.`);
    } else log(`${d.icon} Bells rang outside your walls all night. Nobody slept.`);
  } else if (id === 'grid') {
    const m = Math.min(25, Math.floor(s.res.materials * 0.25));
    s.res.materials -= m;
    log(`${d.icon} The Grid cut through your fence and took ${m} materials. "For the lines."`);
  }
  // Mercy Ward doesn't raid. They just won't help you.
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

const OUTFIT: Record<FactionId, Outfit> = { tollmen: 'scrap', choir: 'robe', mercy: 'scrubs', grid: 'hivis' };
const GUARD_AMMO: Record<FactionId, number> = { tollmen: 10, grid: 6, mercy: 4, choir: 2 };

/** Who stands guard in a zone a faction holds: more in dangerous places, and the Tollmen bring extra. */
export function guardsFor(s: GameState, id: FactionId, danger: number): { faction: string; name: string; looks: Look[]; ammo: number } {
  const n = 2 + danger + (id === 'tollmen' ? 1 : 0);
  return {
    faction: id,
    name: s.factions[id].met ? nameIn(id) : 'the strangers',
    looks: Array.from({ length: n }, () => factionLook(OUTFIT[id])),
    ammo: GUARD_AMMO[id],
  };
}

/**
 * A fight in a zone a faction holds is over. If they never noticed you, nothing happened.
 * Otherwise it was an attack: they hate you for it (their rivals like it), more for every
 * one of them who fell. If none of them are left, the zone is free.
 */
export function afterAttack(s: GameState, id: FactionId, zone: string, noticed: boolean, killed: number, gone: boolean, log: Log): void {
  const f = s.factions[id];
  const z = cityZone(zone)!;
  if (noticed && !f.met) {
    f.met = true;
    f.nextRequest = s.time + 24;
    addRumour(s, `The people holding ${the(z.name)} were ${nameIn(id)}. ${FACTIONS[id].who}`, id);
    log(`${FACTIONS[id].icon} Now you know who they were: ${nameIn(id)}. Their home, ${the(homeZone(id).name)}, is on the map.`);
  }
  if (noticed) moodChange(s, id, -12 - Math.min(30, killed * 6), log);
  if (gone && s.city[zone]) {
    s.city[zone].holder = null;
    news(s, `You drove ${nameIn(id)} out of ${the(z.name)}.`, log, id);
  }
}

// ---------- Text ----------

const ICON: Record<ResourceId, string> = { food: '🥫', materials: '🪵', ammo: '🎯' };
export function resText(r: Res, k = 1): string {
  return (Object.keys(r) as ResourceId[]).map((x) => `${(r[x] ?? 0) * k} ${ICON[x]}`).join(' + ');
}

/** For the Journal: rumours newest first. */
export const rumoursOf = (s: GameState) => [...s.rumours].reverse();
