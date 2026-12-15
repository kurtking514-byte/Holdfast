// The quarry crew (section 14.10, step 18). The Tollmen are the men from the Kestrel quarry, who
// blew the bridges in the first week. The quarry is their other home, where the Pit is, and the
// only explosives in town are theirs.

import type { GameState } from './state';
import { FACTIONS, moodOf, type Log } from './factions';

export const QUARRY = 'quarry';
export const CHARGE_PRICE = { food: 20, materials: 10 }; // one charge, from friends
export const CHARGE_MAX = 6; // you can carry so many; they won't sell more than that
export const QUARRY_GUARDS = 3;

/** The crew hold their quarry from the start (old saves too), unless they're gone. */
export function quarryCrew(s: GameState): void {
  const r = s.city[QUARRY];
  if (!r || s.quarrySet) return;
  s.quarrySet = true;
  const f = s.factions.tollmen;
  if (f.gone || r.claimed) return;
  r.holder = 'tollmen';
  r.guards = Math.min(QUARRY_GUARDS, Math.max(2, f.people - 6));
  f.people -= r.guards;
  r.undead = 0;
  r.picked = false;
}

/** The Tollmen sell charges to friends: true if you can buy one now. */
export function canBuyCharge(s: GameState): boolean {
  const f = s.factions.tollmen;
  const m = moodOf(f.score);
  return f.met && !f.gone && (m === 'Friendly' || m === 'Allied') && (s.charges ?? 0) < CHARGE_MAX
    && s.res.food >= CHARGE_PRICE.food && s.res.materials >= CHARGE_PRICE.materials;
}

export function buyCharge(s: GameState, log: Log): void {
  if (!canBuyCharge(s)) return;
  s.res.food -= CHARGE_PRICE.food;
  s.res.materials -= CHARGE_PRICE.materials;
  s.factions.tollmen.stock.food += CHARGE_PRICE.food;
  s.factions.tollmen.stock.materials += CHARGE_PRICE.materials;
  s.charges = (s.charges ?? 0) + 1;
  log(`💥 ${FACTIONS.tollmen.name} hand over a quarry charge wrapped in oilcloth: "Short fuse. Set it and run." You have ${s.charges}.`);
}

/** The panel's line about charges, for the Tollmen's page. */
export function chargeHtml(s: GameState): string {
  const f = s.factions.tollmen;
  if (!f.met || f.gone) return '';
  const m = moodOf(f.score);
  const have = s.charges ?? 0;
  const friends = m === 'Friendly' || m === 'Allied';
  return `<p><b>Explosives</b> <small class="hint">(you have ${have}; nobody else has any)</small></p>
    ${friends
      ? `<div class="row"><button class="btn" data-action="buy-charge" ${canBuyCharge(s) ? '' : 'disabled'}>Buy a charge: ${CHARGE_PRICE.food} 🥫 ${CHARGE_PRICE.materials} 🔩</button></div>
         <p class="hint">Take them on trips and into fights at the fence: 💥 sets one. It tears apart whatever is close and blows walls open, and every Hollow for streets around hears it.</p>`
      : '<p class="hint">They only sell quarry charges to friends.</p>'}`;
}
