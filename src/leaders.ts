// Key people (section 14.13, step 21a). Every faction has a leader and an heir with a name and a
// story. Leaders are real people: they can be lost to the Hum, a war, a horde, or you. When one
// dies the heir takes over with their own temper, and heirs remember who killed their leader.
// Each leader holds a piece of the mystery: win their trust, capture them, or search their body.

import type { GameState, Survivor } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, TRUTH_NOTES, moodChange, moodOf, newsOf, raid } from './factions';
import { deed } from './reputation';
import { dayOf } from './weather';
import { bury } from './history';
import { W, moraleAll } from './wellbeing';

export interface KeyPerson {
  name: string; // who leads now
  heir: string | null; // who would lead next
  first: boolean; // the leader the game started with is still in charge
  talked?: boolean; // they told you their story
  held?: number; // your captive since this game hour
  grudge?: boolean; // they lead because you killed the last one
}

interface LeaderDef { name: string; story: string; heir: string; heirStory: string; temper: number }

export const LEADERS: Record<FactionId, LeaderDef> = {
  tollmen: {
    name: 'Hollis Crane', heir: 'June Crane', temper: 0.8,
    story: 'The first week, Hollis drove a truck of earplugs north to sell. He came back on foot and didn\'t talk for a week. He blew the bridges because of what he saw up there, not only the hordes. He has never told anyone what it was.',
    heirStory: 'June Crane, his daughter and the crew\'s best blaster: fair and steady. The foreman Dutch Mahler wants it too.',
  },
  choir: {
    name: 'Mother Ines Voss', heir: 'Brother Tomas', temper: 0.6,
    story: 'Her brother\'s wife heard the Hum and walked out one night. Ines told him to let her go: she was going home. He never forgave her.',
    heirStory: 'Brother Tomas, gentle, chosen by Ines herself.',
  },
  kindled: {
    name: 'Deacon Abel Voss', heir: 'the Ash Woman', temper: 1.6,
    story: 'Ines Voss\'s brother. His wife heard the Hum and walked out, and his sister told him to let her go. Burning the damned is his grief turned into a faith. The split was a family breaking apart.',
    heirStory: 'The Ash Woman, his most fanatical follower, and worse than him.',
  },
  mercy: {
    name: 'Dr. Aurelio Sand', heir: 'Ruth Okoye', temper: 0.7,
    story: 'In public he says the Hum "means nothing". His notebook in Ward 3 says it\'s teaching them something. He keeps experimenting on the people who hear it.',
    heirStory: 'Ruth Okoye, the head nurse who wrote the letter about the list of names. She\'d stop the experiments and tell the truth.',
  },
  grid: {
    name: 'Chief Lyle Banner', heir: 'Foreman Dale Ruiz', temper: 1,
    story: 'He knows something is drawing power on the dead north line, and thinks a running plant can cut it off. He doesn\'t know the money for the restart comes from the same company up north.',
    heirStory: 'Foreman Dale Ruiz, who does what the chief did, slower.',
  },
  ledger: {
    name: 'Edith Penrose', heir: 'Mr. Haskell', temper: 1.1,
    story: 'The bank manager. She handled the company\'s account for years, and she\'s the only one in town who knows its real name.',
    heirStory: 'Mr. Haskell, the head clerk, next in line: careful, and greedier than she is.',
  },
  guard: {
    name: 'Lieutenant Mara Kell', heir: 'Corporal Ansel Pike', temper: 0.9,
    story: 'She knows why the north was closed. Her sergeant, Royce, deserted with half the unit and the dogs, and she has not slept well since.',
    heirStory: 'Corporal Ansel Pike, if he\'s alive, or the next in rank.',
  },
  grange: {
    name: 'Ruth Ambler', heir: 'Caleb Ambler', temper: 0.8,
    story: 'She buried her husband in the first month and was back in the fields the next morning. Twenty years ago she saved her own farm by selling the bank her neighbours\' debts. Nobody at the Grange knows.',
    heirStory: 'Caleb Ambler, her son: a good farmer and a hothead.',
  },
  yard: {
    name: 'Marcus "Deacon" Bell', heir: 'Officer Ray Grady', temper: 1.2,
    story: 'Nineteen years into a life sentence for a killing he says he didn\'t do. When the guards left he took the keys and stopped the killing inside. He was in the prison chapel the night the north road closed, and heard soldiers turn the buses back.',
    heirStory: 'Ray Grady, one of the two guards who stayed. Half the Yard would follow him; the other half would kill him.',
  },
  harlan: {
    name: 'Mayor Ellen Dunn', heir: 'Pastor Joel Whitlock', temper: 0.9,
    story: 'Mayor for eleven years, never once opposed. In the first week she shut the road from Kestrel Falls and turned back a bus of children at the bridge. She tells herself it was the only way.',
    heirStory: 'Pastor Joel Whitlock, who rings the bell every hour and thinks Harlan should open its gates.',
  },
};

export const KP = {
  OLD_AGE: 0.0004, // a day: sickness, a fall, a bad tooth
  WAR: 0.05, // the losing side's leader falls in a battle
  KILL: 0.35, // sending someone to kill a leader
  KIDNAP: 0.22,
  SCOUT: 0.15, // a scout is better at getting in and out
  FRIENDLY: 0.1, // easier to get close to people who let you in
  RANSOM: 0.25, // of their food and ammo, to get their leader back
  RANSOM_MAX: 60, // food; half as much ammo
  HOLD_DAYS: 8, // they come for their leader after this long
};

const FIRST = ['Sam', 'Rosa', 'Owen', 'Greta', 'Milo', 'Hana', 'Cyrus', 'Lena', 'Abe', 'Wren', 'Tobias', 'Nell'];
const LAST = ['Baird', 'Quill', 'Moss', 'Ferro', 'Lund', 'Achebe', 'Price', 'Sorensen', 'Holt', 'Ibarra'];
const RANK: Partial<Record<FactionId, string>> = { guard: 'Sergeant ', choir: 'Sister ', grid: 'Foreman ', mercy: 'Dr. ', harlan: 'Councillor ' };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Whoever is next in line after the named heirs: by rank or by choice. */
function nextInLine(id: FactionId): string {
  return `${RANK[id] ?? ''}${pickOne(FIRST)} ${pickOne(LAST)}`;
}

export function keyPeople(s: GameState): Record<FactionId, KeyPerson> {
  if (!s.keyPeople) {
    s.keyPeople = {} as Record<FactionId, KeyPerson>;
    for (const id of FACTION_IDS) s.keyPeople[id] = { name: LEADERS[id].name, heir: LEADERS[id].heir, first: true };
  }
  for (const id of FACTION_IDS) s.keyPeople[id] ??= { name: LEADERS[id].name, heir: LEADERS[id].heir, first: true };
  return s.keyPeople;
}
export const leaderOf = (s: GameState, id: FactionId) => keyPeople(s)[id].name;

/** A leader dies: the heir takes over, and the faction changes with them. */
export function leaderDies(s: GameState, id: FactionId, how: 'you' | 'war' | 'hum' | 'horde' | 'age' | 'taken' | 'hunted', log: Log): void {
  const kp = keyPeople(s)[id];
  const f = s.factions[id];
  if (f.gone) return;
  const was = kp.name;
  const first = kp.first;
  const why = how === 'taken' ? 'taken by your people for the price on their head' : how === 'hunted' ? 'taken by a bounty hunter' : how === 'you' ? 'killed by your people' : how === 'war' ? 'killed in the fighting' : how === 'hum' ? 'walked off after the Hum in the night' : how === 'horde' ? 'killed when the Hollows got in' : 'dead of a fever';
  if (!kp.heir) {
    newsOf(s, `${was}, who led ${FACTIONS[id].name}, is dead, ${why}. Nobody is left to lead them.`, log, id);
    f.people = Math.max(0, Math.floor(f.people * 0.7)); // with nobody in charge, people drift off
    kp.name = 'nobody in particular';
    return;
  }
  // The Tollmen fight over it: June against Dutch, and you can tip it
  if (id === 'tollmen' && first) {
    s.tollFight = { until: dayOf(s) + 5 };
    kp.name = 'nobody yet: June Crane and Dutch Mahler are fighting over it';
    kp.heir = null;
  } else {
    kp.name = kp.heir;
    kp.heir = f.people > 3 ? nextInLine(id) : null;
  }
  kp.first = false;
  kp.grudge = how === 'you' || how === 'taken';
  // A new leader, a different faction
  if (first && id !== 'tollmen') f.temper = LEADERS[id].temper;
  if (Math.random() < 0.3) f.people = Math.max(1, Math.floor(f.people * 0.85)); // not everyone stays for the new one
  if (how === 'you' || how === 'taken') moodChange(s, id, -40, null, false); // heirs remember
  if (id === 'mercy' && first) {
    // Ruth stops the experiments and tells the truth
    for (const n of TRUTH_NOTES.mercy) if (!s.notes.includes(n) && f.met) s.notes.push(n);
  }
  newsOf(s, `${was}, who led ${FACTIONS[id].name}, is dead, ${why}. ${id === 'tollmen' && first ? 'June Crane and the foreman Dutch Mahler both want the crew.' : `${kp.name} leads them now.`}${how === 'you' || how === 'taken' ? ' They know who did it.' : ''}`, log, id);
  if (s.pit && id === 'tollmen') s.pit.boss = kp.name.startsWith('nobody') ? 'Dutch Mahler' : kp.name;
}

/** The Tollmen's succession: June or Dutch, tipped by who you backed. */
function tollFightDay(s: GameState, log: Log): void {
  const t = s.tollFight;
  if (!t || dayOf(s) < t.until) return;
  s.tollFight = undefined;
  const june = t.backed === 'june' ? 0.8 : t.backed === 'dutch' ? 0.2 : 0.5;
  const kp = keyPeople(s).tollmen;
  const f = s.factions.tollmen;
  if (Math.random() < june) {
    kp.name = 'June Crane';
    f.temper = 0.8;
    newsOf(s, 'June Crane leads the quarry crew now. Dutch Mahler took a truck and a few of his friends and left.', log, 'tollmen');
    if (t.backed === 'june') moodChange(s, 'tollmen', 15, null, false);
  } else {
    kp.name = 'Dutch Mahler';
    f.temper = 1.6; // real raiders now
    newsOf(s, 'Dutch Mahler leads the Tollmen now. June Crane is gone, nobody says where. The crew are raiders now, and they don\'t ask nicely.', log, 'tollmen');
    if (t.backed === 'dutch') moodChange(s, 'tollmen', 15, null, false);
    else moodChange(s, 'tollmen', -10, null, false);
  }
  f.people = Math.max(1, f.people - 2);
  if (s.pit) s.pit.boss = kp.name;
}

/** Once a day: leaders get sick and die like anyone; a leader held at your base is missed. */
export function leadersDay(s: GameState, log: Log): void {
  const kps = keyPeople(s);
  if (s.pit && kps.tollmen.first) s.pit.boss = kps.tollmen.name; // the boss in the Pit is Hollis himself
  tollFightDay(s, log);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const kp = s.keyPeople![id];
    if (f.gone) continue;
    if (kp.held !== undefined) {
      if (s.time - kp.held > KP.HOLD_DAYS * 24 && Math.random() < 0.3 && f.people > 4) raid(s, id, log); // they come for their leader
      continue;
    }
    if (Math.random() < KP.OLD_AGE) leaderDies(s, id, 'age', log);
  }
}

/** Battles: the loser's leader may fall. */
export function battleLoss(s: GameState, id: FactionId, log: Log): void {
  if (Math.random() < KP.WAR && keyPeople(s)[id].held === undefined) leaderDies(s, id, 'war', log);
}

// ---------- What you can do with them ----------

/** Who you'd send to get close to a leader: your best scout, or anyone fit, at home. */
function agent(s: GameState): Survivor | null {
  const home = s.survivors.filter((v) => !v.away && !v.hired && v.id !== s.leader && v.injury < 3 && !(v.infected > 0));
  return home.find((v) => v.skill === 'scout') ?? home.find((v) => v.skill === 'shooter') ?? home[0] ?? null;
}

const odds = (s: GameState, id: FactionId, base: number, v: Survivor) => {
  const m = moodOf(s.factions[id].score);
  return base + (v.skill === 'scout' ? KP.SCOUT : 0) + (m === 'Friendly' || m === 'Allied' ? KP.FRIENDLY : 0);
};

export function talkTo(s: GameState, id: FactionId, log: Log): void {
  const kp = keyPeople(s)[id];
  const m = moodOf(s.factions[id].score);
  if (kp.talked || !kp.first || (m !== 'Friendly' && m !== 'Allied')) return;
  kp.talked = true;
  s.rumours.push({ day: dayOf(s), text: `${kp.name}: ${LEADERS[id].story}`, faction: id });
  for (const n of TRUTH_NOTES[id]) if (!s.notes.includes(n)) { s.notes.push(n); break; }
  log(`${FACTIONS[id].icon} ${kp.name} talks with you late into the night. What they told you is in the Journal.`);
}

export function strike(s: GameState, id: FactionId, what: 'kill' | 'kidnap', log: Log): void {
  const kp = keyPeople(s)[id];
  const f = s.factions[id];
  const v = agent(s);
  if (!v || f.gone || kp.held !== undefined || kp.name.startsWith('nobody') || s.captive) return;
  const ok = Math.random() < odds(s, id, what === 'kill' ? KP.KILL : KP.KIDNAP, v);
  if (!ok) {
    moodChange(s, id, -30, null, false);
    if (Math.random() < 0.6) {
      s.survivors = s.survivors.filter((x) => x !== v);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
      bury(s, v.name, 'killed by a faction whose leader they had crossed');
      moraleAll(s, W.FRIEND_FELL);
      log(`🗡 ${v.name} went for ${kp.name} and never came back. ${FACTIONS[id].name} know who sent them.`);
    } else {
      v.injury += 6;
      log(`🗡 ${v.name} got close to ${kp.name}, was seen, and ran for it, hurt. ${FACTIONS[id].name} know who sent them.`);
    }
    if (f.people > 4) raid(s, id, log);
    return;
  }
  for (const n of TRUTH_NOTES[id]) if (!s.notes.includes(n)) s.notes.push(n); // what they carried
  if (what === 'kill') {
    deed(s, `Your people killed ${kp.name}, who led ${FACTIONS[id].name}.`, -10, 12);
    log(`🗡 ${v.name} came back in the grey before dawn. ${kp.name} is dead. What they carried is in the Journal.`);
    leaderDies(s, id, 'you', log);
  } else {
    kp.held = s.time;
    s.captive = id;
    moodChange(s, id, -35, null, false);
    deed(s, `You took ${kp.name}, who leads ${FACTIONS[id].name}, and hold them at your base.`, -6, 10);
    log(`🗡 ${v.name} brought ${kp.name} back with a sack over their head. They sit tied up in your HQ. What they know is in the Journal.`);
  }
}

/** Trade a captive leader back, for a ransom, or let them go. */
export function freeCaptive(s: GameState, ransom: boolean, log: Log): void {
  const id = s.captive;
  if (!id) return;
  const kp = keyPeople(s)[id];
  const f = s.factions[id];
  s.captive = undefined;
  kp.held = undefined;
  if (ransom && !f.gone) {
    const food = Math.min(KP.RANSOM_MAX, Math.floor(f.stock.food * KP.RANSOM));
    const ammo = Math.min(KP.RANSOM_MAX / 2, Math.floor(f.stock.ammo * KP.RANSOM));
    f.stock.food -= food;
    f.stock.ammo -= ammo;
    s.res.food += food;
    s.res.ammo += ammo;
    moodChange(s, id, 10, null, false);
    log(`🤝 ${FACTIONS[id].name} paid ${food} food and ${ammo} ammo, and ${kp.name} walked home. They won't forget it.`);
  } else {
    moodChange(s, id, 25, null, false);
    deed(s, `You let ${kp.name} go home with nothing asked.`, 4);
    log(`🤝 You cut ${kp.name}'s ropes and walked them to the road. They looked back once.`);
  }
}

export function backHeir(s: GameState, who: 'june' | 'dutch', log: Log): void {
  if (!s.tollFight || s.tollFight.backed || s.res.ammo < 15) return;
  s.res.ammo -= 15;
  s.factions.tollmen.stock.ammo += 15;
  s.tollFight.backed = who;
  log(`⛓ Your crate of rounds reaches ${who === 'june' ? 'June Crane' : 'Dutch Mahler'}'s people at the quarry.`);
}

/** The key people part of a faction's page. */
export function leaderHtml(s: GameState, id: FactionId): string {
  const f = s.factions[id];
  if (!f.met || f.gone) return '';
  const kp = keyPeople(s)[id];
  const m = moodOf(f.score);
  const v = agent(s);
  const busy = !!s.captive || kp.name.startsWith('nobody');
  const fight = id === 'tollmen' && s.tollFight
    ? `<p class="hint">⛓ June Crane and Dutch Mahler are fighting over the crew.${s.tollFight.backed ? ` You backed ${s.tollFight.backed === 'june' ? 'June' : 'Dutch'}.` : ''}</p>${s.tollFight.backed ? '' : `<div class="row"><button class="btn" data-action="kp-back" data-who="june" ${s.res.ammo >= 15 ? '' : 'disabled'}>Back June (15 ammo)</button><button class="btn" data-action="kp-back" data-who="dutch" ${s.res.ammo >= 15 ? '' : 'disabled'}>Back Dutch (15 ammo)</button></div>`}`
    : '';
  if (kp.held !== undefined) {
    return `<p><b>Led by ${kp.name}</b>: your captive, tied up in your HQ.</p>
      <div class="row"><button class="btn" data-action="kp-free" data-ransom="1">Trade them back for a ransom</button><button class="btn" data-action="kp-free" data-ransom="0">Let them go</button></div>`;
  }
  return `<p><b>Led by ${kp.name}</b>${kp.heir ? ` <small class="hint">(next in line: ${kp.heir})</small>` : ''}${kp.grudge ? ' <small class="bad">They lead because you killed the last one.</small>' : ''}</p>
    ${kp.first && kp.talked ? `<p class="hint">${LEADERS[id].story}</p>` : ''}${fight}
    <div class="row wrap">
      ${kp.first && !kp.talked ? `<button class="btn" data-action="kp-talk" data-faction="${id}" ${m === 'Friendly' || m === 'Allied' ? '' : 'disabled'}>Talk with them</button>` : ''}
      <button class="btn" data-action="kp-kidnap" data-faction="${id}" ${v && !busy ? '' : 'disabled'}>🗡 Take them</button>
      <button class="btn" data-action="kp-kill" data-faction="${id}" ${v && !busy ? '' : 'disabled'}>🗡 Kill them</button>
    </div>
    ${v ? `<p class="hint">${v.name} would go. It's dangerous, and they'll know who sent them if it goes wrong.</p>` : ''}`;
}
