// Loans, debts and collectors (section 14.11, step 19c). Borrow from the Ledger now and pay back
// a quarter more within ten days. Late, and the collectors come to the gate: they take it from
// your stores, or take someone to work it off at the Town Hall for a few days. "Everybody pays
// in the end."

import type { GameState } from './state';
import type { ResourceId } from './data';
import { FACTIONS, type Log, moodChange, moodOf, raid, takeFrom } from './factions';
import { deed } from './reputation';

export const LOAN = {
  INTEREST: 0.25,
  DAYS: 10,
  SIZE: { food: 40, materials: 30, ammo: 20 } as Partial<Record<ResourceId, number>>,
  MAX: { Neutral: 1, Friendly: 2, Allied: 3 } as Record<string, number>, // loans at once, by mood
  WORK_DAYS: 3, // someone taken to work a debt off
  WORK_PAYS: 20, // owed, a day of their work clears
  ON_TIME: 4, // they like you this much more for paying on time
  LATE: -10,
};

export interface Debt { res: ResourceId; owed: number; due: number }

/** How many loans they'd give you now. */
export function loansAllowed(s: GameState): number {
  const f = s.factions.ledger;
  if (!f.met || f.gone) return 0;
  return LOAN.MAX[moodOf(f.score)] ?? 0;
}

export function canBorrow(s: GameState, res: ResourceId): boolean {
  const f = s.factions.ledger;
  const n = LOAN.SIZE[res] ?? 0;
  return (s.debts?.length ?? 0) < loansAllowed(s) && f.stock[res] >= n * 2 && !(s.debts ?? []).some((d) => d.due < s.time);
}

export function borrow(s: GameState, res: ResourceId, log: Log): void {
  if (!canBorrow(s, res)) return;
  const n = LOAN.SIZE[res]!;
  const got = takeFrom(s.factions.ledger, res, n);
  s.res[res] += got;
  s.debts = [...(s.debts ?? []), { res, owed: Math.ceil(got * (1 + LOAN.INTEREST)), due: s.time + LOAN.DAYS * 24 }];
  log(`⚖ The Ledger lend you ${Math.floor(got)} ${res}. A clerk writes it in the book: ${Math.ceil(got * (1 + LOAN.INTEREST))} ${res} owed in ${LOAN.DAYS} days.`);
}

export function repay(s: GameState, i: number, log: Log): void {
  const d = s.debts?.[i];
  if (!d || s.res[d.res] < d.owed) return;
  s.res[d.res] -= d.owed;
  s.factions.ledger.stock[d.res] += d.owed;
  const late = s.time > d.due;
  s.debts!.splice(i, 1);
  if (!late) moodChange(s, 'ledger', LOAN.ON_TIME, null, false);
  log(`⚖ You pay the Ledger ${d.owed} ${d.res}. The clerk strikes it out of the book${late ? ', late' : ''}.`);
}

/** Once a day: late debts bring the collectors. Enemies call every debt in at once, and come armed. */
export function debtsDay(s: GameState, log: Log): void {
  // Someone working a debt off comes home
  const w = s.owedWork;
  if (w && s.time >= w.until) {
    const v = s.survivors.find((x) => x.id === w.id);
    s.owedWork = undefined;
    if (v) {
      v.away = false;
      v.morale = Math.max(0, v.morale - 20);
      v.tired = 12;
      log(`⚖ ${v.name} is back from the Town Hall, thin and tired. "They had me carrying sacks from dark to dark."`);
    }
  }
  const debts = s.debts ?? [];
  if (!debts.length) return;
  const f = s.factions.ledger;
  if (f.gone) {
    s.debts = [];
    log('⚖ With the Ledger gone, nobody is left to collect what you owed.');
    return;
  }
  const hostile = moodOf(f.score) === 'Hostile';
  const due = debts.filter((d) => d.due < s.time || hostile);
  if (!due.length) return;
  if (hostile && f.met && f.people > 4) {
    raid(s, 'ledger', log); // the collectors come armed
  }
  for (const d of due) {
    // They take it from your stores
    const take = Math.min(d.owed, Math.floor(s.res[d.res]));
    s.res[d.res] -= take;
    f.stock[d.res] += take;
    d.owed -= take;
    if (take > 0) log(`⚖ The Ledger's collectors are at the gate with the book. They take ${take} ${d.res} from your stores.`);
    if (d.owed > 0 && !s.owedWork && !s.books) {
      // Not enough: someone goes to work it off
      const v = s.survivors.filter((x) => !x.away && x.id !== s.leader && !(x.infected > 0)).sort((a, b) => b.morale - a.morale)[0];
      if (v) {
        v.away = true;
        v.job = null;
        for (const b of s.buildings) b.workers = b.workers.filter((x) => x !== v.id);
        s.owedWork = { id: v.id, until: s.time + LOAN.WORK_DAYS * 24 };
        log(`⚖ What you can't pay, ${v.name} will work off. The collectors walk them to the Town Hall for ${LOAN.WORK_DAYS} days.`);
        d.owed = Math.max(0, d.owed - LOAN.WORK_PAYS * LOAN.WORK_DAYS);
        deed(s, `You let the Ledger take ${v.name} to work off a debt.`, -2);
      }
    } else if (d.owed > 0 && s.books) {
      log('⚖ The collectors want more, but you have their books. They leave, for now.');
    }
    moodChange(s, 'ledger', LOAN.LATE, null, false);
  }
  s.debts = debts.filter((d) => d.owed > 0);
  for (const d of s.debts) d.due = Math.max(d.due, s.time + 3 * 24); // they'll be back in three days
}

/** The loans part of the Ledger's page. */
export function loansHtml(s: GameState): string {
  const f = s.factions.ledger;
  if (!f.met || f.gone) return '';
  const debts = s.debts ?? [];
  const owed = debts.map((d, i) => {
    const days = Math.ceil((d.due - s.time) / 24);
    return `<div class="row"><span>${d.owed} ${d.res} <small class="${days <= 2 ? 'bad' : 'hint'}">${days > 0 ? `due in ${days} day${days > 1 ? 's' : ''}` : 'late'}</small></span><button class="btn" data-action="repay" data-i="${i}" ${s.res[d.res] >= d.owed ? '' : 'disabled'}>Pay it back</button></div>`;
  }).join('');
  const allowed = loansAllowed(s);
  const can = (Object.keys(LOAN.SIZE) as ResourceId[]).map((r) => `<button class="btn" data-action="borrow" data-res="${r}" ${canBorrow(s, r) ? '' : 'disabled'}>Borrow ${LOAN.SIZE[r]} ${r}</button>`).join('');
  return `<p><b>Loans</b> <small class="hint">(pay back a quarter more within ${LOAN.DAYS} days; late, and collectors come to the gate)</small></p>
    ${owed}
    ${allowed ? `<div class="row wrap">${can}</div>` : `<p class="hint">${FACTIONS.ledger.name} only lend to people they trust.</p>`}`;
}
