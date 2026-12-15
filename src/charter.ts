// Hired guards and the Charter (section 14.11, step 19d). The Ledger rent out their guards: real
// people from their count, who go home when the job is done, and who you owe for if they die on
// your trip. Under the Charter you pay a small share of your food each week; their guards come
// when a horde hits your base, and the Tollmen leave Charter bases alone. It's never forced on you.

import type { GameState, Survivor } from './state';
import { makeSurvivor } from './state';
import { type Log, moodChange, moodOf, newsOf } from './factions';
import { factionLook } from './people';
import { dayOf } from './weather';

export const HIRE = {
  FEE: 15, // food, per guard, per trip
  MAX: 2,
  OWED: 40, // food owed to the Ledger for a guard who dies on your trip
  MIN_PEOPLE: 6, // the Ledger keep enough at home
};

export const CHARTER = {
  SHARE: 0.05, // of your food, each week
  MIN_FEE: 8,
  WEEK: 7, // days
  GUARDS: 2, // who come when a horde hits
  LEAVE: -10, // what leaving costs you with them
  BACK_AFTER: 15, // days before they'll have you back
};

/** Guards the Ledger would hire out right now. */
export function guardsForHire(s: GameState): number {
  const f = s.factions.ledger;
  if (!f.met || f.gone) return 0;
  const m = moodOf(f.score);
  if (m === 'Hostile' || m === 'Wary') return 0;
  return Math.max(0, Math.min(HIRE.MAX, f.people - HIRE.MIN_PEOPLE));
}

/** One of their guards, standing in for one of yours. */
function ledgerGuard(s: GameState, kind: 'trip' | 'base'): Survivor {
  const v = makeSurvivor(s, 'shooter');
  v.look = factionLook('suit');
  v.hired = kind;
  v.morale = 60;
  return v;
}

/** Hire guards for a trip: they join the squad as it leaves. Returns their ids. */
export function hireGuards(s: GameState, n: number, log: Log): number[] {
  const f = s.factions.ledger;
  n = Math.min(n, guardsForHire(s), Math.floor(s.res.food / HIRE.FEE));
  const ids: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = ledgerGuard(s, 'trip');
    v.away = true;
    s.survivors.push(v);
    ids.push(v.id);
    f.people--;
    s.res.food -= HIRE.FEE;
    f.stock.food += HIRE.FEE;
  }
  if (n) log(`⚖ ${n === 1 ? 'A Ledger guard goes' : `${n} Ledger guards go`} with the squad, in grey armbands, paid ${n * HIRE.FEE} food up front.`);
  return ids;
}

/** Each hour: hired guards whose job is done go back to the square. */
export function hiredHome(s: GameState, log: Log, kind: 'trip' | 'base'): void {
  const going = s.survivors.filter((v) => v.hired === kind && (kind === 'base' || !s.trip));
  if (!going.length) return;
  const ids = new Set(going.map((v) => v.id));
  s.survivors = s.survivors.filter((v) => !ids.has(v.id));
  for (const b of s.buildings) b.workers = b.workers.filter((w) => !ids.has(w));
  const f = s.factions.ledger;
  if (!f.gone) f.people += going.length;
  log(`⚖ ${going.map((v) => v.name).join(' and ')} ${going.length === 1 ? 'goes' : 'go'} back to the Town Square. Job done.`);
}

/** A hired guard died on your trip: the Ledger want paying for them. */
export function guardLost(s: GameState, v: Survivor, log: Log): void {
  if (v.hired !== 'trip') return;
  s.debts = [...(s.debts ?? []), { res: 'food', owed: HIRE.OWED, due: s.time + 10 * 24 }];
  moodChange(s, 'ledger', -4, null, false);
  log(`⚖ ${v.name}, the Ledger's guard, died on your trip. A clerk adds ${HIRE.OWED} food to your page in the book.`);
}

// ---------- The Charter ----------

export function canJoinCharter(s: GameState): boolean {
  const f = s.factions.ledger;
  if (!f.met || f.gone || s.charter) return false;
  const m = moodOf(f.score);
  return m !== 'Hostile' && m !== 'Wary' && !(s.charterLeft && s.time < s.charterLeft + CHARTER.BACK_AFTER * 24);
}

export const charterFee = (s: GameState) => Math.max(CHARTER.MIN_FEE, Math.round(s.res.food * CHARTER.SHARE));

export function joinCharter(s: GameState, log: Log): void {
  if (!canJoinCharter(s)) return;
  const fee = charterFee(s);
  if (s.res.food < fee) return;
  s.res.food -= fee;
  s.factions.ledger.stock.food += fee;
  s.charter = { since: s.time, paid: dayOf(s) };
  moodChange(s, 'ledger', 6, null, false);
  log(`⚖ You're under the Charter. A clerk nails the Town Hall seal to your gate. Their guards will come when a horde hits, and the Tollmen leave Charter bases alone.`);
}

export function leaveCharter(s: GameState, log: Log, why?: string): void {
  if (!s.charter) return;
  s.charter = undefined;
  s.charterLeft = s.time;
  moodChange(s, 'ledger', CHARTER.LEAVE, null, false);
  log(why ?? '⚖ You took the Town Hall seal off your gate. The Ledger say nothing, and write it in the book.');
}

/** Once a day: the weekly share, and the end of it if the Ledger fall or turn on you. */
export function charterDay(s: GameState, log: Log): void {
  const c = s.charter;
  if (!c) return;
  const f = s.factions.ledger;
  if (f.gone || moodOf(f.score) === 'Hostile') {
    s.charter = undefined;
    log('⚖ The Charter is over. The seal on your gate means nothing now.');
    return;
  }
  if (dayOf(s) - c.paid < CHARTER.WEEK) return;
  const fee = charterFee(s);
  if (s.res.food < fee) {
    leaveCharter(s, log, `⚖ You couldn't pay the Charter's share this week. The clerk takes the seal off your gate.`);
    return;
  }
  s.res.food -= fee;
  f.stock.food += fee;
  c.paid = dayOf(s);
  if (Math.random() < 0.3) newsOf(s, `A Ledger clerk came for the Charter's share: ${fee} food.`, log, 'ledger');
}

/** A horde hits a Charter base: their guards come to the fence. Returns how many. */
export function charterGuards(s: GameState, log: Log): number {
  if (!s.charter) return 0;
  const f = s.factions.ledger;
  const n = Math.min(CHARTER.GUARDS, Math.max(0, f.people - HIRE.MIN_PEOPLE));
  for (let i = 0; i < n; i++) {
    const v = ledgerGuard(s, 'base');
    s.survivors.push(v);
    f.people--;
  }
  if (n) log(`⚖ ${n === 1 ? 'A Ledger guard runs' : `${n} Ledger guards run`} up the road to your fence. The Charter holds.`);
  return n;
}

export function charterHtml(s: GameState): string {
  const f = s.factions.ledger;
  if (!f.met || f.gone) return '';
  const c = s.charter;
  const hire = guardsForHire(s);
  const charter = c
    ? `<div class="row"><span>Under the Charter <small class="hint">(${charterFee(s)} food a week, next in ${Math.max(0, CHARTER.WEEK - (dayOf(s) - c.paid))} days)</small></span><button class="btn" data-action="charter-leave">Leave it</button></div>`
    : `<div class="row"><span>The Charter <small class="hint">(${charterFee(s)} food now and a twentieth of your food each week; their guards come when a horde hits, and the Tollmen leave you alone)</small></span><button class="btn" data-action="charter-join" ${canJoinCharter(s) && s.res.food >= charterFee(s) ? '' : 'disabled'}>Join</button></div>`;
  return `<p><b>Guards</b> <small class="hint">${hire ? `${hire} for hire, ${HIRE.FEE} food each a trip: pick them when your squad sets out` : 'none for hire to you now'}</small></p>${charter}`;
}
