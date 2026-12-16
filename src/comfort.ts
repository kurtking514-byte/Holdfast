// For the phone (step 27, section 14.19): bigger text, colour-blind colours, the main buttons in
// thumb reach on both sides, photo mode, notifications, and what happened while you were away.
// Kept on the phone apart from any save, so they hold for the story and endless alike.

import type { GameState } from './state';
import { BUILDINGS } from './data';
import { netRates } from './sim';

export interface Comfort { big?: boolean; cb?: boolean; thumbs?: boolean; notify?: boolean; stay?: boolean }
const KEY = 'holdfast-comfort';
const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
let c: Comfort = (() => { try { return JSON.parse(store()?.getItem(KEY) ?? '{}') as Comfort; } catch { return {}; } })();

export const comfort = () => c;
/** Colour-blind colours, for the canvas too. */
export const cbOn = () => !!c.cb;

export function applyComfort(): void {
  const b = document.body.classList;
  b.toggle('big-text', !!c.big);
  b.toggle('cb', !!c.cb);
  b.toggle('thumbs', !!c.thumbs);
}

export function toggleComfort(k: keyof Comfort): void {
  c = { ...c, [k]: !c[k] };
  try { store()?.setItem(KEY, JSON.stringify(c)); } catch { /* storage blocked */ }
  applyComfort();
}

// ---------- Notifications ----------

/** The Android app can't show them without a plugin added first (see DESIGN.md 14.19). */
const native = () => typeof window !== 'undefined' && 'Capacitor' in window;
const canNotify = () => typeof window !== 'undefined' && 'Notification' in window && !native();

export async function notifyOn(): Promise<void> {
  if (c.notify) { toggleComfort('notify'); return; }
  if (!canNotify()) return;
  const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (p === 'granted') toggleComfort('notify');
}

let sent = 0;
export const notifyReset = () => { sent = 0; };
/** A note on the phone, while the game is in the background: a few at most each time you're away. */
export function notify(text: string): void {
  if (!c.notify || !canNotify() || Notification.permission !== 'granted' || !document.hidden || sent >= 3) return;
  sent++;
  const opts = { body: text, icon: 'icons/icon-192.png', tag: `holdfast-${sent}` };
  void navigator.serviceWorker?.getRegistration().then((reg) => {
    if (reg) return reg.showNotification('Holdfast', opts);
    try { new Notification('Holdfast', opts); } catch { /* phones need the service worker */ }
  });
}

/** Worth a notification: someone home, something done, something coming, someone needed. */
export const notable = (msg: string) => /is home from|is back from|came back|finished!|🔭|📻 It's coming|at the fence|joined!|♾ Wave/.test(msg);

// ---------- While you were away ----------

const ago = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m < 2 ? 'a moment ago' : m < 90 ? `${m} minutes ago` : m < 36 * 60 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
};

/** Where things stand: who's out, what's being built, what's running low. */
function standing(s: GameState, trips: string[]): string[] {
  const out = [...trips];
  const building = s.buildings.filter((b) => !b.built && BUILDINGS[b.type].buildable);
  if (building.length) out.push(`🔨 Being built: ${building.slice(0, 3).map((b) => BUILDINGS[b.type].name).join(', ')}${building.length > 3 ? ` and ${building.length - 3} more` : ''}.`);
  const net = netRates(s);
  for (const [id, icon, name] of [['food', '🍞', 'Food'], ['water', '💧', 'Water']] as const) {
    if (net[id] < -0.05) {
      const h = s.res[id] / -net[id];
      if (h < 48) out.push(`${icon} ${name} runs out in ${h < 1 ? 'under an hour' : `about ${Math.round(h)} hours`}.`);
    }
  }
  const hurt = s.survivors.filter((v) => v.injury > 0).length;
  if (hurt) out.push(`🩹 ${hurt} hurt.`);
  const coming = s.hordes.filter((h) => h.told === 'base').length;
  if (coming) out.push(`🧟 ${coming === 1 ? 'A horde is' : `${coming} hordes are`} heading your way.`);
  return out;
}

export function awayHtml(s: GameState, lines: string[], hours: number, cold: boolean, trips: string[]): string {
  const st = standing(s, trips);
  const last = s.savedAt ? ago(Date.now() - s.savedAt) : '';
  const head = cold ? 'Welcome back' : 'While you were away';
  const intro = cold
    ? `<p class="hint">${last ? `Last here ${last}. ` : ''}Time only runs while the game is open (and for half a day after you leave it running), so the base waited for you.</p>`
    : `<p class="hint">${Math.round(hours)} hour${Math.round(hours) === 1 ? '' : 's'} went by at the base.</p>`;
  const what = lines.length ? `<p class="journal-head">${cold ? 'Last time' : 'What happened'}</p>${lines.slice(-8).map((l) => `<p class="hint">${l}</p>`).join('')}` : '';
  return `<div class="sheet-head"><b>${head}</b><button class="btn" data-action="close">✕</button></div>${intro}${what}
    ${st.length ? `<p class="journal-head">Where things stand</p>${st.map((l) => `<p class="hint">${l}</p>`).join('')}` : ''}
    <div class="row"><button class="btn primary" data-action="close">Carry on</button></div>`;
}

// ---------- The Menu ----------

const on = (v: boolean | undefined, yes: string, no: string) => (v ? yes : no);
export function comfortHtml(): string {
  const n = native() ? '<p class="hint">Notifications in the Android app need one more piece added to it first.</p>'
    : !canNotify() ? '<p class="hint">This browser can\'t show notifications.</p>'
      : c.notify && Notification.permission !== 'granted' ? '<p class="hint warn">Notifications are blocked in the browser\'s settings.</p>' : '';
  return `<p class="journal-head">For the phone</p>
    <div class="row">
      <button class="btn${c.big ? ' primary' : ''}" data-action="comfort" data-k="big">🔠 Bigger text</button>
      <button class="btn${c.cb ? ' primary' : ''}" data-action="comfort" data-k="cb">🎨 Colour-blind colours</button>
      <button class="btn${c.thumbs ? ' primary' : ''}" data-action="comfort" data-k="thumbs">👍 Buttons in thumb reach</button>
      <button class="btn${c.notify ? ' primary' : ''}" data-action="notify">🔔 ${on(c.notify, 'Notifications on', 'Notifications')}</button>
      <button class="btn${c.stay ? '' : ' primary'}" data-action="comfort" data-k="stay">⏳ ${on(c.stay, 'Stops when you leave', 'Runs on when you leave')}</button>
      <button class="btn" data-action="photo">📷 Photo mode</button>
    </div>${n}`;
}
