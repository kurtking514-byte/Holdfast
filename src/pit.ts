// The Pit (section 14.10, step 18b): the old blasting pit at the quarry, where the Tollmen settle
// things one on one. No guns. It stops when one can't stand, but a bad beating can still kill.
// Skill, gear, injuries, morale and experience all count.

import type { GameState, Survivor } from './state';
import type { ResourceId } from './data';
import { home } from './state';
import { FACTIONS, moodChange, moodOf, type Log } from './factions';
import { GEAR } from './gear';
import { rankOf } from './traits';
import { bury } from './history';
import { moraleAll } from './wellbeing';
import { deed } from './reputation';

export type PitStakes = 'champion' | 'boss' | 'peace' | 'toll';

export interface PitRecord {
  champ: string; // the crew's champion
  boss: string; // the boss
  beaten: number; // times you've beaten their champion
  bossDown?: boolean; // you beat the boss: the crew follow you
  next: number; // game hour: they won't take another challenge before this
  tollFree?: number; // game hour: no toll until then
  fights: number; // bouts you've fought
  banned?: boolean; // caught cheating at fight night: never again (games.ts)
}

export interface PitFighter {
  name: string;
  hp: number;
  max: number;
  dmg: number;
  armour: number;
  hit: number; // chance to land a blow
  dodge: number; // taken off their chance
  nerve: number; // how long they keep getting up
}

export interface PitBout {
  you: string;
  them: string;
  lines: string[];
  won: boolean;
  died: boolean; // your fighter
  killed: boolean; // theirs
  stakes: PitStakes;
  after: string; // what it means
}

export const PIT = {
  WAIT_DAYS: 3, // between challenges
  TOLL_FREE_DAYS: 14,
  WIN_MOOD: 18,
  LOSE_MOOD: -8,
  LEGEND: 2, // beat the champion this many times to face the boss
  JOIN_CHANCE: 0.45,
  DEATH_DEEP: 0.3, // chance a fighter dies if the last blow left them far below zero
  DEATH: 0.03, // chance otherwise, for the loser
};

const CREW = ['Big Dell', 'Rook', 'Harlan', 'Sledge', 'Ma Kettle', 'Boone', 'Dutch', 'Iron Pat', 'Gravel', 'Tess Mahoney'];
const BOSS = ['Vic Kestrel', 'Old Ambrose', 'Hank Dorsey', 'Joan Mulvey'];

/** The crew's champion died: they put up a new one. */
export function newChamp(s: GameState): void {
  const p = pitRecord(s);
  p.champ = pick(CREW.filter((n) => n !== p.champ));
}

export function pitRecord(s: GameState): PitRecord {
  s.pit ??= {
    champ: CREW[Math.floor(Math.random() * CREW.length)],
    boss: BOSS[Math.floor(Math.random() * BOSS.length)],
    beaten: 0, next: 0, fights: 0,
  };
  return s.pit;
}

/** One of your people as they'd stand in the Pit. */
export function yourFighter(v: Survivor): PitFighter {
  const rank = rankOf(v.xp);
  const w = GEAR[v.look.weapon];
  const head = v.look.head ? GEAR[v.look.head] : undefined;
  const body = v.look.body ? GEAR[v.look.body] : undefined;
  const max = 10 + (v.trait === 'tough' ? 3 : 0) + (body?.hp ?? 0) + (head?.hp ?? 0);
  const build = [0.85, 1, 1.15][v.look.build] ?? 1;
  const low = v.morale < 30 ? -0.06 : v.morale > 70 ? 0.03 : 0;
  return {
    name: v.name,
    hp: Math.max(2, max - v.injury),
    max,
    dmg: (w.dmg ?? 3) * build * (v.skill === 'shooter' ? 1.05 : 1),
    armour: (body?.armour ?? 0) + (head?.armour ?? 0),
    hit: 0.5 + rank * 0.07 + low + (v.trait === 'clumsy' ? -0.06 : 0) + (v.trait === 'lucky' ? 0.03 : 0),
    dodge: rank * 0.04 + (v.trait === 'quick' ? 0.07 : 0) + (v.look.build === 0 ? 0.03 : 0),
    nerve: v.trait === 'brave' ? 2 : v.morale < 30 ? 0 : 1,
  };
}

/** The crew's champion, or their boss. */
function crewFighter(s: GameState, boss: boolean): PitFighter {
  const p = pitRecord(s);
  return boss
    ? { name: p.boss, hp: 15, max: 15, dmg: 4.2, armour: 1, hit: 0.64, dodge: 0.1, nerve: 2 }
    : { name: p.champ, hp: 13, max: 13, dmg: 3.7, armour: 0.5, hit: 0.6, dodge: 0.06, nerve: 1 };
}

const BLOWS = ['a fist to the ribs', 'an elbow to the jaw', 'a knee in the gut', 'a swing that splits a brow', 'a shoulder that slams them into the rock', 'a blow to the back of the head'];
const MISSES = ['swings wide', 'is shoved off', 'ducks under it', 'slips on the gravel', 'takes it on the arm'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** A fight to the last one standing. */
export function bout(a: PitFighter, b: PitFighter): { lines: string[]; aWon: boolean; aDied: boolean; bDied: boolean } {
  const lines: string[] = [];
  const hp = [a.hp, b.hp];
  const f = [a, b];
  for (let round = 1; round <= 30; round++) {
    const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
    for (const i of order) {
      const me = f[i];
      const them = f[1 - i];
      if (hp[0] <= 0 || hp[1] <= 0) break;
      if (Math.random() < Math.max(0.15, me.hit - them.dodge)) {
        const dmg = Math.max(1, me.dmg * (0.4 + Math.random() * 1.2) - them.armour);
        hp[1 - i] -= dmg;
        if (dmg > me.dmg * 1.1 || hp[1 - i] <= 0 || Math.random() < 0.35) lines.push(`${me.name} lands ${pick(BLOWS)}.`);
      } else if (Math.random() < 0.25) lines.push(`${me.name} ${pick(MISSES)}.`);
      // Getting up again: nerve gives one more chance to stay on their feet
      if (hp[1 - i] <= 0 && them.nerve > 0 && hp[1 - i] > -2 && Math.random() < 0.4 * them.nerve) {
        hp[1 - i] = 1;
        lines.push(`${them.name} goes down... and gets up again. The crowd roars.`);
      }
    }
    if (hp[0] <= 0 || hp[1] <= 0) break;
    if (round === 3 || round === 7) lines.push(hp[0] > hp[1] ? `${a.name} is on top. ${b.name} spits blood.` : `${b.name} has ${a.name} against the rock.`);
  }
  // Nobody down after thirty exchanges: the one who's taken less is right
  const aWon = hp[1] <= 0 ? true : hp[0] <= 0 ? false : hp[0] / a.max >= hp[1] / b.max;
  const loser = aWon ? 1 : 0;
  const deep = hp[loser] < -4;
  const died = Math.random() < (deep ? PIT.DEATH_DEEP : PIT.DEATH);
  lines.push(died ? `${f[loser].name} doesn't get up. They don't get up at all.` : `${f[loser].name} can't stand. It's over: ${f[1 - loser].name} wins.`);
  return { lines: lines.slice(-12), aWon, aDied: died && loser === 0, bDied: died && loser === 1 };
}

/** Who can go: at the base, not bitten, able to stand. */
export function pitReady(s: GameState): Survivor[] {
  return home(s).filter((v) => !(v.infected > 0) && v.injury < 6);
}

/** What the Pit can be about right now, or why not. */
export function pitOpen(s: GameState, toll = false): { ok: boolean; why?: string; stakes: PitStakes[] } {
  const f = s.factions.tollmen;
  if (!f.met || f.gone) return { ok: false, why: 'You don\'t know the Tollmen.', stakes: [] };
  if (pitRecord(s).banned) return { ok: false, why: 'You were caught cheating at the quarry. The crew will never let you in the Pit again.', stakes: [] };
  const p = pitRecord(s);
  if (s.time < p.next && !toll) return { ok: false, why: `The crew are still talking about the last fight. Come back in ${Math.ceil((p.next - s.time) / 24)} day(s).`, stakes: [] };
  if (!pitReady(s).length) return { ok: false, why: 'Nobody at the base is fit to fight.', stakes: [] };
  if (toll) return { ok: true, stakes: ['toll'] };
  const m = moodOf(f.score);
  const stakes: PitStakes[] = m === 'Hostile' ? ['peace'] : ['champion'];
  if (m !== 'Hostile' && p.beaten >= PIT.LEGEND && !p.bossDown) stakes.push('boss');
  return { ok: true, stakes };
}

/** Send one of yours into the Pit. Returns what happened, for the panel. */
export function fightPit(s: GameState, vid: number, stakes: PitStakes, log: Log, toll?: { res: ResourceId; amount: number }): PitBout | null {
  const v = s.survivors.find((x) => x.id === vid);
  if (!v || !pitReady(s).includes(v)) return null;
  const p = pitRecord(s);
  const t = s.factions.tollmen;
  const me = yourFighter(v);
  const them = crewFighter(s, stakes === 'boss');
  const r = bout(me, them);
  p.next = s.time + PIT.WAIT_DAYS * 24;
  p.fights++;
  // Wounds come home
  v.injury = Math.min(me.max - 1, v.injury + Math.round(me.max * (r.aWon ? 0.3 + Math.random() * 0.3 : 0.6 + Math.random() * 0.3)));
  let after = '';
  if (r.aWon) {
    v.xp += 8;
    v.morale = Math.min(100, v.morale + 15);
    moraleAll(s, 3);
    if (stakes === 'peace') {
      t.score = Math.max(t.score, -30);
      after = `The crew keep their word: the war is over. They're Wary of you now, no more.`;
      deed(s, `${v.name} beat the Tollmen's champion in the Pit and ended a war with no one else dying.`, 3, 4);
    } else if (stakes === 'toll') {
      t.nextDemand = s.time + 72;
      moodChange(s, 'tollmen', 4, null, false);
      after = 'The toll is dropped, and the crew drive off grinning anyway: a good fight is worth more than cans.';
    } else if (stakes === 'boss') {
      p.bossDown = true;
      t.score = Math.max(t.score, 75);
      p.tollFree = Infinity;
      after = `${p.boss}, the boss, is beaten. The crew stand with you now, for good: no toll, ever.`;
      deed(s, `${v.name} beat the boss of the quarry crew in the Pit.`, 2, 10);
    } else {
      p.beaten++;
      moodChange(s, 'tollmen', PIT.WIN_MOOD + (p.beaten >= PIT.LEGEND ? 10 : 0), null, false);
      p.tollFree = Math.max(p.tollFree ?? 0, s.time + PIT.TOLL_FREE_DAYS * 24);
      after = p.beaten >= PIT.LEGEND
        ? `You're a legend to the crew now. No toll for ${PIT.TOLL_FREE_DAYS} days, and ${p.boss}, their boss, says they'll face your fighter next.`
        : `No toll for ${PIT.TOLL_FREE_DAYS} days, and the crew like you a lot more.`;
      deed(s, `${v.name} beat the Tollmen's champion in the Pit.`, 1, 5);
    }
    if (r.bDied) {
      after += ` ${them.name} died of it. The crew carry them out and bury them by the shed; nobody blames you, but nobody smiles either.`;
      if (stakes === 'champion') p.champ = pick(CREW.filter((n) => n !== p.champ));
      t.people = Math.max(0, t.people - 1);
    }
    if ((stakes === 'champion' || stakes === 'boss') && !s.event && Math.random() < (stakes === 'boss' ? 1 : PIT.JOIN_CHANCE)) {
      s.event = { faction: 'tollmen', kind: 'defector', where: 'at your gate', name: `${pick(['Jody', 'Cal', 'Rena', 'Mick', 'Lou', 'Sully', 'Bea', 'Fitz'])} ${pick(['Doyle', 'Hatch', 'Kerr', 'Pruitt', 'Vance', 'Oakes'])}`, pit: true };
    }
  } else {
    v.morale = Math.max(0, v.morale - 10);
    if (stakes === 'champion' || stakes === 'boss') moodChange(s, 'tollmen', PIT.LOSE_MOOD, null, false);
    after = stakes === 'peace' ? 'The war goes on.' : stakes === 'toll' ? 'The toll stands.' : `The crew think a little less of you.`;
    if (stakes === 'toll' && toll) {
      t.nextDemand = s.time + 72;
      if (s.res[toll.res] >= toll.amount) {
        s.res[toll.res] -= toll.amount;
        t.stock[toll.res] += toll.amount;
        after = `You pay the ${toll.amount} ${toll.res}, as agreed.`;
      } else {
        moodChange(s, 'tollmen', -15, null, false);
        after = `You can't pay the ${toll.amount} ${toll.res} you agreed to. They won't forget it.`;
      }
    }
    if (r.aDied) {
      after = `${v.name} died in the Pit. The crew carry them home to you themselves, as their code says: nobody is left in the dark. ${after}`;
      bury(s, v.name, 'died in the Pit at the quarry');
      s.survivors = s.survivors.filter((x) => x.id !== v.id);
      for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
      moraleAll(s, -8);
    } else after = `${v.name} limps home, badly hurt. ${after}`;
  }
  log(`${FACTIONS.tollmen.icon} The Pit: ${v.name} against ${them.name}. ${r.aWon ? `${v.name} won.` : `${v.name} lost.`}`);
  return { you: v.name, them: them.name, lines: r.lines, won: r.aWon, died: r.aDied, killed: r.bDied, stakes, after };
}

const STAKE_TEXT: Record<PitStakes, string> = {
  champion: 'Challenge their champion',
  boss: 'Challenge the boss',
  peace: 'Settle the war in the Pit',
  toll: 'Fight over the toll',
};

/** The Pit's panel: choose a fighter, or read how it went. */
export function pitHtml(s: GameState, picked: number | null, result: PitBout | null, toll?: { res: ResourceId; amount: number }): string {
  const p = pitRecord(s);
  const head = `<div class="sheet-head"><b>🪨 The Pit</b><button class="x" data-action="close">✕</button></div>`;
  if (result) {
    return `${head}
      <p><b>${result.you}</b> against <b>${result.them}</b>${result.stakes === 'boss' ? ', the boss' : ''}. No guns.</p>
      <div class="pit-log">${result.lines.map((l) => `<p>${l}</p>`).join('')}</div>
      <p><b class="${result.won ? 'good' : 'bad'}">${result.won ? 'You won.' : 'You lost.'}</b> ${result.after}</p>
      <div class="row"><button class="btn primary" data-action="close">Done</button></div>`;
  }
  const open = pitOpen(s, !!toll);
  const record = `<p class="hint">The old blasting pit at the quarry. One on one, no guns, until one can't stand. A bad beating can still kill. Their champion is <b>${p.champ}</b>${p.beaten ? `; you've beaten them ${p.beaten} time${p.beaten > 1 ? 's' : ''}` : ''}. Their boss is <b>${p.boss}</b>${p.bossDown ? ', and you beat them' : ''}.</p>`;
  if (!open.ok) return `${head}${record}<p>${open.why}</p>${toll ? '<div class="row"><button class="btn" data-action="close">Back</button></div>' : ''}`;
  const people = pitReady(s).map((v) => {
    const f = yourFighter(v);
    const on = picked === v.id;
    return `<button class="btn${on ? ' primary' : ''}" data-action="pit-pick" data-id="${v.id}">${v.name} <small>❤${Math.round(f.hp)}/${f.max} · ${GEAR[v.look.weapon].icon}${v.injury ? ' · hurt' : ''}</small></button>`;
  }).join('');
  const go = open.stakes.map((st) => `<button class="btn${st === 'boss' ? '' : ' primary'}" data-action="pit-go" data-stakes="${st}" ${picked !== null ? '' : 'disabled'}>${STAKE_TEXT[st]}</button>`).join('');
  const what = toll
    ? `<p class="hint">Win, and the toll is dropped. Lose, and you pay the ${toll.amount} ${toll.res}.</p>`
    : open.stakes.includes('peace')
    ? '<p class="hint">You\'re at war with them. Win, and the crew keep their word: the war ends and nobody else dies. They always accept: refusing would shame them.</p>'
    : `<p class="hint">Win: no toll for ${PIT.TOLL_FREE_DAYS} days, the crew like you a lot more, and one may ask to join you. Lose: your fighter comes home hurt, if they come home, and they think less of you.</p>`;
  return `${head}${record}${what}<p><b>Who goes?</b></p><div class="row wrap">${people}</div><div class="row">${go}</div>`;
}
