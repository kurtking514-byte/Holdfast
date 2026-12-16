// The Pit Games (section 14.10, step 18c). Once a season the Tollmen send word to everyone:
// "Fight night at the quarry." Every faction may enter its best fighter for a fee set by how the
// crew feel about them, round by round, the winner takes the pot less a quarter for the house.
// You can enter, bet, or cheat. Nobody fights outside the Pit on fight night.

import type { GameState } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, moodChange, moodOf, nameIn, newsOf, relation, type Log } from './factions';
import { SEASON_DAYS, dayOf } from './weather';
import { type PitFighter, bout, newChamp, pitReady, pitRecord, yourFighter } from './pit';
import { bury } from './history';
import { type StealPlan, blameLands, stealDuringFights, stealHtml } from './steal';
import { moraleAll } from './wellbeing';
import { deed } from './reputation';

export type Entrant = FactionId | 'you';

export interface GamesRound { a: Entrant; b: Entrant; won: Entrant; died?: Entrant; line: string }
export interface Games {
  day: number;
  open: boolean; // the night hasn't happened yet
  fees: Partial<Record<Entrant, number>>; // in food
  entrants: FactionId[];
  away: FactionId[]; // turned away at the gate
  names: Partial<Record<Entrant, string>>; // who fights for each
  you?: number; // your fighter's survivor id, once entered and paid
  bet?: { on: Entrant; amount: number; pays: number };
  drugged?: Entrant; // a fighter slipped something before their bout
  cheat?: { by: Entrant; on: Entrant; caught: boolean };
  rounds?: GamesRound[];
  winner?: Entrant;
  pot?: number;
  lines?: string[]; // what happened, for the panel
  guards?: number; // crew left on the store (step 18d)
  steal?: StealPlan; // your people's plan for the store
  blamed?: FactionId; // who the crew blame for a missing pot
}

export const GAMES = {
  DAY: 10, // of each season
  HOUR: 21, // the fights start
  HOUSE: 0.25, // what the Tollmen keep for hosting
  BASE_FEE: 30,
  STAKES: [10, 30],
  CHEAT: 0.15, // chance a faction tries to drug a rival
  CAUGHT: 0.5, // a faction's cheat caught by the crew
  YOU_CAUGHT: 0.3, // yours
  YOU_SPOT: 0.4, // your people spot someone else's cheat
};

const NAMES: Record<FactionId, string[]> = {
  tollmen: [], // their champion
  choir: ['Brother Amos', 'Sister Ruth', 'Deacon Hale', 'Brother Tobias'],
  mercy: ['Orderly Kask', 'Big Martha', 'Orderly Dunne', 'Nurse Bram'],
  grid: ['Wrench Molloy', 'Sparks Ortega', 'Big Lineman', 'Hattie Volk'],
  ledger: ['Guard Pruitt', 'Mr. Haskell\'s man', 'Doorman Oakes', 'Collector Brandt'],
  kindled: ['Brother Ash', 'Sister Cinder', 'The Torchbearer', 'Deacon Vane'],
  guard: ['Corporal Duke', 'Private Lam', 'Sergeant Okafor', 'Specialist Haas'],
  grange: ['Big Earl Ambler', 'Hank the hired man', 'Della Ambler', 'Young Pete'],
  yard: ['Tank', 'Little Moe', 'Officer Grady', 'Ortiz from D Block'],
  harlan: ['Deputy Fitch', 'Coach Barlow', 'The Kessler boy', 'Big Sue Odell'],
};

/** Each faction sends its toughest: a Grid mechanic with a wrench, a Choir zealot who won't stay down, Mercy's biggest orderly. */
function factionFighter(s: GameState, id: FactionId, name: string): PitFighter {
  const r = () => 0.9 + Math.random() * 0.2;
  const base = { name, hp: 12, max: 12, dmg: 3.4, armour: 0.5, hit: 0.57, dodge: 0.05, nerve: 1 };
  if (id === 'tollmen') Object.assign(base, { hp: 13, max: 13, dmg: 3.7, hit: 0.6, dodge: 0.06 });
  if (id === 'choir') Object.assign(base, { dmg: 3.1, nerve: 3 });
  if (id === 'mercy') Object.assign(base, { hp: 15, max: 15, dmg: 3.5, dodge: 0.02 });
  if (id === 'grid') Object.assign(base, { dmg: 3.9, armour: 1 });
  if (id === 'ledger') Object.assign(base, { hp: 13, max: 13, armour: 1, hit: 0.6 }); // a hired guard, well fed
  const big = s.factions[id].people > 14 ? 1.05 : 1; // a big faction has more to pick from
  return { ...base, dmg: base.dmg * r() * big, hit: base.hit * r(), hp: Math.round(base.hp * r()), max: base.max };
}

export const fightNight = (s: GameState) => !!s.games?.open && s.games.day === dayOf(s);

/** Your fee, or null if they'd turn you away. */
export function yourFee(s: GameState): number | null {
  const m = moodOf(s.factions.tollmen.score);
  if (m === 'Hostile' || pitRecord(s).banned) return null;
  return { Allied: 10, Friendly: 20, Neutral: 35, Wary: 60 }[m];
}

/** The morning of fight night: the word goes out, the factions decide, the fees are set. */
export function gamesDay(s: GameState, log: Log): void {
  const day = dayOf(s);
  if (s.games?.open && s.games.day < day) resolveGames(s, log); // a night that never got run (an old save)
  if (s.games?.blamed) blameLands(s, s.games, log); // the crew go after whoever they blame for the pot
  if (day % SEASON_DAYS !== GAMES.DAY || s.factions.tollmen.gone) return;
  const g: Games = { day, open: true, fees: {}, entrants: [], away: [], names: {}, guards: 1 + Math.floor(Math.random() * 4) };
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || f.people < 4) continue;
    const rel = id === 'tollmen' ? 1 : relation('tollmen', id);
    if (rel <= -2 && Math.random() < 0.6) {
      g.away.push(id);
      continue;
    }
    const fee = id === 'tollmen' ? 0 : Math.round(GAMES.BASE_FEE * (rel < 0 ? 1.6 : rel > 0 ? 0.6 : 1) * (0.8 + Math.random() * 0.4));
    if (f.stock.food < fee * 3) continue; // can't spare it
    g.fees[id] = fee;
    g.entrants.push(id);
    g.names[id] = id === 'tollmen' ? pitRecord(s).champ : NAMES[id][Math.floor(Math.random() * NAMES[id].length)];
  }
  if (g.entrants.length < 2) return;
  s.games = g;
  const fee = yourFee(s);
  newsOf(s, `The Tollmen have sent word to everyone: fight night at the quarry tonight. ${g.entrants.filter((e) => e !== 'tollmen').map((e, i) => nameIn(e, i === 0)).join(', ')} are sending fighters${g.away.length ? `; ${g.away.map((e) => nameIn(e)).join(' and ')} were turned away` : ''}. Nobody fights outside the Pit tonight.`, log);
  if (s.factions.tollmen.met) log(fee === null ? '🪨 Fight night at the quarry tonight. The Tollmen would turn you away at the gate.' : `🪨 Fight night at the quarry tonight. Your fee to enter a fighter: ${fee} food. Open the Tollmen's page to go.`);
}

/** Every pairing, round by round, until one is left. */
function runBracket(fighters: Map<Entrant, PitFighter>, quiet: boolean): { rounds: GamesRound[]; winner: Entrant } {
  let left = [...fighters.keys()].sort(() => Math.random() - 0.5);
  const rounds: GamesRound[] = [];
  while (left.length > 1) {
    const next: Entrant[] = [];
    if (left.length % 2) next.push(left.pop()!); // a bye
    for (let i = 0; i < left.length; i += 2) {
      const a = left[i], b = left[i + 1];
      const fa = { ...fighters.get(a)! }, fb = { ...fighters.get(b)! };
      const r = bout(fa, fb);
      const won = r.aWon ? a : b;
      const died = r.aDied ? a : r.bDied ? b : undefined;
      rounds.push({ a, b, won, died, line: quiet ? '' : r.lines[r.lines.length - 1] });
      next.push(won);
    }
    left = next;
  }
  return { rounds, winner: left[0] };
}

function fightersOf(s: GameState, g: Games): Map<Entrant, PitFighter> {
  const m = new Map<Entrant, PitFighter>();
  for (const id of g.entrants) m.set(id, factionFighter(s, id, g.names[id]!));
  const v = g.you !== undefined ? s.survivors.find((x) => x.id === g.you) : undefined;
  if (v) m.set('you', yourFighter(v));
  if (g.drugged && m.has(g.drugged)) {
    const f = m.get(g.drugged)!;
    m.set(g.drugged, { ...f, hit: f.hit * 0.65, dodge: 0, dmg: f.dmg * 0.75 });
  }
  return m;
}

/** What each entrant's chance looks like tonight, from many imagined nights. */
export function odds(s: GameState, g: Games): Partial<Record<Entrant, number>> {
  const out: Partial<Record<Entrant, number>> = {};
  const n = 300;
  const fighters = fightersOf(s, { ...g, drugged: undefined });
  for (let i = 0; i < n; i++) {
    const w = runBracket(fighters, true).winner;
    out[w] = (out[w] ?? 0) + 1 / n;
  }
  return out;
}

export const entrantName = (_s: GameState, e: Entrant) => (e === 'you' ? 'your people' : nameIn(e));
const fighterName = (s: GameState, g: Games, e: Entrant) =>
  e === 'you' ? s.survivors.find((x) => x.id === g.you)?.name ?? 'your fighter' : `${g.names[e]} (${nameIn(e)})`;

/** Enter one of yours, paying the fee from your stores. */
export function enterGames(s: GameState, vid: number): string | null {
  if (s.games?.steal?.ids.includes(vid)) return 'They\'re going to the store.';
  const g = s.games;
  const fee = yourFee(s);
  if (!g?.open || fee === null) return 'They won\'t have you.';
  if (g.you !== undefined) return null;
  if (s.res.food < fee) return `The fee is ${fee} food.`;
  if (!pitReady(s).some((v) => v.id === vid)) return 'They can\'t fight.';
  s.res.food -= fee;
  g.fees.you = fee;
  g.you = vid;
  return null;
}

export function placeBet(s: GameState, on: Entrant, amount: number): string | null {
  const g = s.games;
  if (!g?.open || g.bet) return null;
  if (s.res.food < amount) return `You don't have ${amount} food.`;
  const p = odds(s, g)[on] ?? 0.02;
  s.res.food -= amount;
  g.bet = { on, amount, pays: Math.max(amount + 1, Math.round((amount * 0.85) / Math.max(0.04, p))) };
  return null;
}

/** Slip something into a rival fighter's water. If the crew catch you, they never forgive it. */
export function drugFighter(s: GameState, on: Entrant, log: Log): void {
  const g = s.games;
  if (!g?.open || g.drugged || g.cheat) return;
  const caught = Math.random() < GAMES.YOU_CAUGHT;
  g.cheat = { by: 'you', on, caught };
  if (caught) {
    const p = pitRecord(s);
    p.banned = true;
    s.factions.tollmen.score = -100;
    deed(s, 'You were caught drugging a fighter at the Tollmen\'s fight night.', -6, 3);
    log(`🪨 The crew catch your people with the bottle by ${fighterName(s, g, on)}'s water. You're thrown out of the quarry, and the Tollmen will never forgive it.`);
    if (g.you !== undefined) g.you = undefined;
    return;
  }
  g.drugged = on;
  log(`🪨 Nobody saw. ${fighterName(s, g, on)} drinks deep before their bout.`);
}

/** The fights: round by round, the pot, the bets, and what it does to the world. */
export function resolveGames(s: GameState, log: Log): void {
  const g = s.games;
  if (!g?.open) return;
  g.open = false;
  const lines: string[] = [];
  // The factions' own dirty tricks
  if (!g.cheat && g.entrants.length > 2 && Math.random() < GAMES.CHEAT) {
    const by = g.entrants.filter((e) => e !== 'tollmen')[Math.floor(Math.random() * (g.entrants.length - 1))];
    const rivals = [...g.entrants, ...(g.you !== undefined ? ['you' as const] : [])].filter((e) => e !== by);
    const on = rivals[Math.floor(Math.random() * rivals.length)];
    const spotted = g.you !== undefined && Math.random() < GAMES.YOU_SPOT;
    const caught = spotted || Math.random() < GAMES.CAUGHT;
    g.cheat = { by, on, caught };
    if (caught) {
      g.entrants = g.entrants.filter((e) => e !== by);
      lines.push(`${spotted ? 'Your people saw' : 'The crew caught'} ${nameIn(by)} slipping something into ${fighterName(s, g, on)}'s water. ${nameIn(by, true)} are thrown out, fee and all.`);
      if (spotted) {
        moodChange(s, 'tollmen', 15, null, false);
        lines.push('The Tollmen owe you for that, and they say so.');
      }
    } else g.drugged = on;
  }
  const fighters = fightersOf(s, g);
  if (fighters.size < 2) {
    lines.push('Not enough fighters were left. The crew send everyone home.');
    g.lines = lines;
    return;
  }
  const pot = Object.entries(g.fees).reduce((n, [e, v]) => (e === 'you' || g.entrants.includes(e as FactionId) ? n + (v ?? 0) : n), 0);
  // The fees come out of real stores
  for (const id of g.entrants) s.factions[id].stock.food = Math.max(0, s.factions[id].stock.food - (g.fees[id] ?? 0));
  // While every eye is on the Pit: the store (steal.ts)
  const st = stealDuringFights(s, g, pot);
  s.res.food += st.taken;
  const left = Math.max(0, pot - st.taken - st.missing);
  const all = runBracket(fighters, false);
  const rounds = st.endNight ? all.rounds.slice(0, 2) : all.rounds;
  const winner = all.winner;
  g.rounds = rounds;
  const prize = st.endNight ? 0 : Math.round(left * (1 - GAMES.HOUSE));
  g.pot = pot;
  s.factions.tollmen.stock.food += left - prize;
  for (const r of rounds) {
    lines.push(`${fighterName(s, g, r.a)} against ${fighterName(s, g, r.b)}: ${r.line}`);
    if (r.died === 'you') {
      const v = s.survivors.find((x) => x.id === g.you);
      if (v) {
        bury(s, v.name, 'died in the ring on fight night at the quarry');
        s.survivors = s.survivors.filter((x) => x.id !== v.id);
        for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
        moraleAll(s, -8);
      }
    } else if (r.died) {
      s.factions[r.died].people = Math.max(0, s.factions[r.died].people - 1);
      if (r.died === 'tollmen') newChamp(s);
    }
  }
  // Your fighter comes home with what they took
  const v = g.you !== undefined ? s.survivors.find((x) => x.id === g.you) : undefined;
  if (v) {
    const fights = rounds.filter((r) => r.a === 'you' || r.b === 'you').length;
    v.injury = Math.min(9, v.injury + 2 * fights + (winner === 'you' ? 0 : 3));
    v.xp += 4 * fights;
  }
  if (st.endNight) {
    lines.push(...st.lines);
    lines.push('Nobody wins fight night. The crew keep what\'s left in the store.');
    if (g.bet) lines.push(`Your bet on ${entrantName(s, g.bet.on)} goes with it.`);
    g.lines = lines;
    newsOf(s, 'Fight night at the quarry ended in chaos, and nobody won.', log);
    return;
  }
  g.winner = winner;
  lines.push(...st.lines);
  if (winner === 'you') {
    s.res.food += prize;
    moodChange(s, 'tollmen', 12, null, false);
    moraleAll(s, 6);
    deed(s, `${v?.name ?? 'Your fighter'} won fight night at the quarry.`, 1, 6);
    lines.push(`${v?.name ?? 'Your fighter'} is the last one standing! You take the pot: ${prize} food.`);
  } else {
    s.factions[winner].stock.food += prize;
    lines.push(`${fighterName(s, g, winner)} is the last one standing. ${nameIn(winner, true)} take the pot: ${prize} food.`);
  }
  if (g.bet) {
    if (g.bet.on === winner) {
      s.res.food += g.bet.pays;
      lines.push(`Your bet on ${entrantName(s, g.bet.on)} comes in: ${g.bet.pays} food.`);
    } else lines.push(`Your bet on ${entrantName(s, g.bet.on)} is lost.`);
  }
  g.lines = lines;
  const dead = rounds.filter((r) => r.died && r.died !== 'you').map((r) => fighterName(s, g, r.died!));
  newsOf(s, `Fight night at the quarry: ${winner === 'you' ? 'your fighter' : fighterName(s, g, winner)} won, and ${winner === 'you' ? 'you' : nameIn(winner)} took ${prize} food.${dead.length ? ` ${dead.join(' and ')} didn't walk out of the Pit.` : ''}${g.cheat?.caught && g.cheat.by !== 'you' ? ` ${nameIn(g.cheat.by, true)} were caught cheating.` : ''}`, log);
}

/** The panel for fight night. */
export function gamesHtml(s: GameState, picked: number | null): string {
  const g = s.games;
  const head = `<div class="sheet-head"><b>🪨 Fight night at the quarry</b><button class="x" data-action="close">✕</button></div>`;
  if (!g) return `${head}<p class="hint">No fight night now. The Tollmen hold one each season, on day ${GAMES.DAY}.</p>`;
  if (!g.open) {
    return `${head}<div class="pit-log">${(g.lines ?? []).map((l) => `<p>${l}</p>`).join('')}</div>
      <div class="row"><button class="btn primary" data-action="close">Done</button></div>`;
  }
  const fee = yourFee(s);
  const o = odds(s, g);
  const field = [...g.entrants, ...(g.you !== undefined ? ['you' as const] : [])];
  const list = field.map((e) => `<li>${e === 'you' ? '★ ' : `${FACTIONS[e].icon} `}<b>${fighterName(s, g, e)}</b> <small class="hint">${Math.round((o[e] ?? 0) * 100)}% to win, by the talk</small></li>`).join('');
  const enter = fee === null ? '<p class="hint">The crew would turn your fighter away at the gate.</p>'
    : g.you !== undefined ? `<p>${fighterName(s, g, 'you')} is in. Fee paid: ${g.fees.you} food.</p>`
      : `<p><b>Enter a fighter</b> <small class="hint">(fee ${fee} 🥫; the winner takes the pot less a quarter)</small></p>
        <div class="row wrap">${pitReady(s).map((v) => `<button class="btn${picked === v.id ? ' primary' : ''}" data-action="games-pick" data-id="${v.id}">${v.name}</button>`).join('')}</div>
        <div class="row"><button class="btn" data-action="games-enter" ${picked !== null && s.res.food >= fee ? '' : 'disabled'}>Pay ${fee} 🥫 and enter</button></div>`;
  const bet = g.bet ? `<p>You bet ${g.bet.amount} food on ${entrantName(s, g.bet.on)}: it pays ${g.bet.pays}.</p>`
    : `<p><b>Bet</b> <small class="hint">(on who wins the night)</small></p><div class="row wrap">${field.map((e) => GAMES.STAKES.map((a) => `<button class="btn" data-action="games-bet" data-on="${e}" data-amount="${a}" ${s.res.food >= a ? '' : 'disabled'}>${a} 🥫 on ${e === 'you' ? 'yours' : nameIn(e)}</button>`).join('')).join('')}</div>`;
  const rivals = field.filter((e) => e !== 'you');
  const cheat = g.cheat || g.drugged || fee === null ? ''
    : `<p><b>Dirty tricks</b> <small class="hint">(caught, and the crew never forgive it)</small></p><div class="row wrap">${rivals.map((e) => `<button class="btn" data-action="games-drug" data-on="${e}">Drug ${g.names[e]}'s water</button>`).join('')}</div>`;
  return `${head}<p class="hint">Everyone's here: enemies stand side by side to watch. Nobody fights outside the Pit tonight.</p>
    <ul>${list}</ul>${enter}${bet}${cheat}${stealHtml(s, g)}
    <div class="row"><button class="btn primary" data-action="games-run">Watch the fights</button></div>`;
}
