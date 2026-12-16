// The sandbox (sandbox.html): a page for looking at the base without playing. Pick a site, the
// time of day and the weather, and drag round a made-up base with every building on it, or
// round a copy of your own save moved over to the current base. Running the clock runs the game's
// own rules on the copy on this page, so people go about their day (step 15e). Nothing is ever
// saved: sandbox.html blocks every write to storage before this loads.

import { Art, loadArt } from '../art';
import { BUILDINGS, BuildingId, MAP_SIZE, SiteId } from '../data';
import { GameState, loadGame, makeSurvivor, newGame, rectOf } from '../state';
import { removeSurvivor, tick } from '../sim';
import { homecoming, lifeForce } from '../life';
import { talkForce } from '../talk';
import { bury } from '../history';
import { FLAG_COLORS, FLAG_COLOR_NAMES, SYMBOLS, heirs, leaderOf, leaderTick, pickLeader, randomGroupName } from '../group';
import { attackNow } from '../siege';
import { drawWeather, lightning } from '../render-weather';
import { drawPixel } from '../render-pixel';
import { Camera, TILE, View, WORLD } from '../view';
import type { WeatherId } from '../weather';
import { MapArea, cityFit, clampCity, drawCity, homeCity } from '../render-city';
import { clearFog, newFog } from '../fog';
import { zonesFor } from '../city';
import { tripVia, travelHours } from '../river';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const all = (sel: string) => [...document.querySelectorAll<HTMLButtonElement>(sel)];

let art: Art | null = null;
let base: 'test' | 'save' = 'test';
let site: SiteId = 'farmstead';
let time = 16;
let weather: WeatherId = 'clear';
let working = true;
let running = false;
let state: GameState;
let view2: 'base' | 'map' = 'base'; // the base, or the city map (step 17)
const mapCam: Camera = { x: 0, y: 0, zoom: 0 };
const mapArea = (): MapArea => ({ W: window.innerWidth, H: window.innerHeight, top: 0, bottom: 0 });
const jobs = new Map<number, number>(); // the test base's people and the buildings they work in
const cam: Camera = { x: WORLD / 2, y: WORLD / 2, zoom: 2 };
const view: View = { selectedBuilding: null, selectedDebris: null, ghost: null };

/** Every building the base can have, placed round the main building as close as they fit. */
const TEST_BUILDINGS: BuildingId[] = [
  'shelter', 'kitchen', 'workshop', 'clinic', 'commons', 'armory', 'woodshed', 'tower', 'radio', 'training', 'gunsmith',
  'farm', 'barrel', 'firebarrel', 'well', 'bells', 'pit', 'firetrap', 'barrel', 'shelter', 'generator', 'freezer',
];

function testBase(where: SiteId): GameState {
  const s = newGame(where);
  s.tutorial = -1;
  s.res.wood = 50; // so the fire barrel burns at night
  s.fuel = 80; // so the Generator runs and the floodlights come on at night (step 24a)
  const hq = rectOf(s.buildings.find((b) => b.type === 'hq')!);
  const cx = hq.x + hq.w / 2;
  const cy = hq.y + hq.h / 2;
  const taken = (x: number, y: number, w: number, h: number) =>
    x < 2 || y < 2 || x + w > MAP_SIZE - 2 || y + h > MAP_SIZE - 2 ||
    s.buildings.some((b) => {
      const r = rectOf(b);
      return x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y;
    }) ||
    s.debris.some((d) => d.x >= x && d.x < x + w && d.y >= y && d.y < y + h);
  let id = 1000;
  for (const type of TEST_BUILDINGS) {
    const d = BUILDINGS[type];
    let best: { x: number; y: number; score: number } | null = null;
    for (let y = 2; y < MAP_SIZE - 2; y++) {
      for (let x = 2; x < MAP_SIZE - 2; x++) {
        if (taken(x - 1, y - 1, d.w + 2, d.h + 2)) continue; // a path all round each one
        const score = Math.hypot(x + d.w / 2 - cx, y + d.h / 2 - cy);
        if (!best || score < best.score) best = { x, y, score };
      }
    }
    if (best) s.buildings.push({ id: id++, type, x: best.x, y: best.y, built: true, progress: 0, workers: [] });
  }
  // A full base: a dozen people, eight with a job, so paths wear in between beds and work, and
  // four with time on their hands to show the habits (step 15e)
  while (s.survivors.length < 12) s.survivors.push(makeSurvivor(s));
  const work = s.buildings.filter((b) => !['hq', 'barrel', 'well', 'bells', 'pit', 'firetrap', 'firebarrel'].includes(b.type));
  jobs.clear();
  s.survivors.forEach((v, i) => { if (i < Math.min(8, work.length)) jobs.set(v.id, work[i].id); });
  return s;
}

function rebuild(): void {
  const saved = base === 'save' ? loadGame() : null;
  if (base === 'save' && !saved) {
    base = 'test';
    $('#savenote').textContent = 'No save found in this browser. (Saves live in the browser you play in.)';
  }
  state = saved ?? testBase(site);
  if (saved) {
    site = saved.site;
    $('#savenote').textContent = `Your save: day ${Math.floor(saved.time / 24) + 1}, ${saved.survivors.length} people. Only read, never changed.`;
  }
  centre();
  sync();
}

function centre(): void {
  const hq = state.buildings.find((b) => b.type === 'hq');
  const r = hq ? rectOf(hq) : { x: MAP_SIZE / 2, y: MAP_SIZE / 2, w: 0, h: 0 };
  cam.x = (r.x + r.w / 2) * TILE;
  cam.y = (r.y + r.h / 2) * TILE;
}

/** Puts the chosen time, weather and workers onto the state, and lights up the buttons. */
function sync(): void {
  state.time = Math.floor(state.time / 24) * 24 + time;
  state.weather = { ...state.weather, kind: weather };
  if (base === 'test') {
    for (const b of state.buildings) b.workers = [];
    for (const v of state.survivors) {
      const job = working ? jobs.get(v.id) ?? null : null;
      const b = state.buildings.find((o) => o.id === job);
      v.job = b ? b.id : null;
      b?.workers.push(v.id);
    }
  }
  const day = Math.floor(state.time / 24) + 1;
  $('#status').textContent = `Day ${day} · ${state.survivors.length} people · ${state.junk?.length ?? 0} bits of litter · ${state.marks?.length ?? 0} marks · ${state.graves?.length ?? 0} graves`;
  for (const b of all('[data-base]')) b.classList.toggle('on', b.dataset.base === base);
  for (const b of all('[data-site]')) {
    b.classList.toggle('on', b.dataset.site === site);
    b.disabled = base === 'save';
  }
  for (const b of all('[data-weather]')) b.classList.toggle('on', b.dataset.weather === weather);
  for (const b of all('[data-time]')) b.classList.toggle('on', Math.abs(Number(b.dataset.time) - time) < 0.05);
  $<HTMLButtonElement>('#work').classList.toggle('on', working);
  $<HTMLButtonElement>('#work').disabled = base === 'save';
  $<HTMLButtonElement>('#run').classList.toggle('on', running);
  for (const b of all('[data-view]')) b.classList.toggle('on', b.dataset.view === view2);
  $<HTMLButtonElement>('#fog').classList.toggle('on', !!state.fog && state.fog.includes('0'));
  $<HTMLInputElement>('#time').value = String(time);
  const h = Math.floor(time);
  $('#clock').textContent = `${String(h).padStart(2, '0')}:${String(Math.floor((time - h) * 60)).padStart(2, '0')}`;
}

// ---------- Controls ----------

for (const b of all('[data-base]')) b.onclick = () => { base = b.dataset.base as 'test' | 'save'; $('#savenote').textContent = ''; rebuild(); };
for (const b of all('[data-site]')) b.onclick = () => { site = b.dataset.site as SiteId; rebuild(); };
for (const b of all('[data-time]')) b.onclick = () => { time = Number(b.dataset.time); running = false; sync(); };
for (const b of all('[data-weather]')) b.onclick = () => { weather = b.dataset.weather as WeatherId; sync(); };
for (const b of all('[data-zoom]')) b.onclick = () => { cam.zoom = Math.min(5, Math.max(1, cam.zoom + Number(b.dataset.zoom))); };
$<HTMLInputElement>('#time').oninput = (e) => { time = Number((e.target as HTMLInputElement).value); running = false; sync(); };
$<HTMLButtonElement>('#run').onclick = () => { running = !running; sync(); };
$<HTMLButtonElement>('#work').onclick = () => { working = !working; sync(); };
$<HTMLButtonElement>('#centre').onclick = () => (view2 === 'map' ? homeCity(mapCam, mapArea()) : centre());
for (const b of all('[data-view]')) b.onclick = () => { view2 = b.dataset.view as 'base' | 'map'; if (!mapCam.zoom) homeCity(mapCam, mapArea()); sync(); };
// The fog on the map (step 17b): back to what a new game sees, or the whole map known
$<HTMLButtonElement>('#fog').onclick = () => { if (state.fog?.includes('0')) clearFog(state); else newFog(state); sync(); };
// Two people walk to a far place and back, lighting up the map as they go
$<HTMLButtonElement>('#trip').onclick = () => {
  if (state.trip) return;
  const far = zonesFor(state.site).sort(() => Math.random() - 0.5)[0];
  const ids = state.survivors.slice(0, 2).map((v) => v.id);
  for (const v of state.survivors) if (ids.includes(v.id)) v.away = true;
  const leg = travelHours(state, far);
  state.trip = { kind: 'scout', zone: far.id, ids, phase: 'out', hours: leg * 2, leg, ammoEach: 0, materials: 0, carry: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 }, notes: [], via: tripVia(state, far)?.id };
  view2 = 'map';
  if (!mapCam.zoom) homeCity(mapCam, mapArea());
  running = true;
  sync();
};
$<HTMLButtonElement>('#day1').onclick = () => pass(1);
$<HTMLButtonElement>('#day7').onclick = () => pass(7);
$<HTMLButtonElement>('#fight').onclick = () => {
  // Hollows at the fence from two sides, fought out by themselves as the test bot does
  state.attack = { at: state.time, size: 24, sides: ['north', 'east'], warned: false };
  attackNow(state, () => {});
  for (const id of [...jobs.keys()]) if (!state.survivors.some((v) => v.id === id)) jobs.delete(id);
  sync();
};
// Moments (step 15e): each one set off now, with the clock running so you can watch it
const moment = (at: number | null, fn: () => void) => () => {
  if (at !== null) {
    time = at;
    sync();
  }
  fn();
  running = true;
  sync();
};
$<HTMLButtonElement>('#funeral').onclick = moment(10, () => {
  const v = state.survivors.find((o) => !jobs.has(o.id)) ?? state.survivors[0];
  if (!v) return;
  removeSurvivor(state, v);
  jobs.delete(v.id);
  bury(state, v.name);
  lifeForce.funeral(state);
});
$<HTMLButtonElement>('#bday').onclick = moment(17.8, () => lifeForce.birthday(state));
$<HTMLButtonElement>('#brawl').onclick = moment(13, () => lifeForce.brawl(state));
$<HTMLButtonElement>('#squad').onclick = moment(null, () => {
  const ids = state.survivors.filter((v) => !jobs.has(v.id)).slice(0, 2).map((v) => v.id);
  homecoming(state, ids);
});
$<HTMLButtonElement>('#noise').onclick = moment(null, () => lifeForce.noise(state));
$<HTMLButtonElement>('#gather').onclick = moment(18.3, () => {
  state.attack = { at: Math.floor(state.time / 24) * 24 + 23.5, size: 30, sides: ['north', 'west'], warned: true };
});
// Talk (step 15f): someone says something now, two talk, or someone lets slip a stash
$<HTMLButtonElement>('#say').onclick = moment(null, () => talkForce.line(state));
// (a moment after supper starts, once people have sat down together)
$<HTMLButtonElement>('#talk').onclick = moment(18.2, () => setTimeout(() => talkForce.talk(state), 1500));
$<HTMLButtonElement>('#secret').onclick = moment(null, () => talkForce.secret(state, (m) => { $('#status').textContent = m; }));
// Your name on the road (step 14b): set what people say, mark someone as having come for it, and they talk about it
// (at supper, when everyone is out together and can be seen, like Two talk)
const name = (kind: number, fear: number, came: 'kind' | 'cold' | 'feared') => moment(18.2, () => {
  state.rep = { kind, fear, road: [], told: [] };
  for (const o of state.survivors) delete o.came;
  const v = state.survivors[Math.floor(Math.random() * state.survivors.length)];
  if (v) v.came = came;
  setTimeout(() => talkForce.name(state), 1500);
});
$<HTMLButtonElement>('#name-kind').onclick = name(60, 0, 'kind');
$<HTMLButtonElement>('#name-cold').onclick = name(-50, 0, 'cold');
$<HTMLButtonElement>('#name-fear').onclick = name(0, 55, 'feared');
// Your people as a group (step 16): a new flag over the gate, the leader gone (the next one picked
// for you, the most experienced) and people talking about it at supper
$<HTMLButtonElement>('#flag').onclick = () => {
  state.group = { name: randomGroupName(), color: Math.floor(Math.random() * FLAG_COLORS.length), symbol: 1 + Math.floor(Math.random() * (SYMBOLS.length - 1)) };
  $('#status').textContent = `${state.group.name}: ${FLAG_COLOR_NAMES[state.group.color]}, ${SYMBOLS[state.group.symbol].name}`;
};
$<HTMLButtonElement>('#lose-leader').onclick = moment(18.2, () => {
  const v = leaderOf(state);
  if (!v || state.survivors.length < 2) return;
  removeSurvivor(state, v);
  bury(state, v.name);
  leaderTick(state, (m) => { $('#status').textContent = m; });
  pickLeader(state, heirs(state)[0].id, () => {});
  setTimeout(() => talkForce.group(state), 1500);
});
$<HTMLButtonElement>('#group-talk').onclick = moment(18.2, () => setTimeout(() => talkForce.group(state), 1500));
$<HTMLButtonElement>('#fresh').onclick = () => {
  for (const b of state.buildings) if (b.type !== 'hq') b.builtAt = state.time;
  sync();
};

/**
 * Lets days go by with the game's own rules, so paths wear in, litter builds up, marks fade and
 * buildings age. Attacks are fought out by themselves; questions from strangers and factions are
 * left unanswered. Only the copy on this page changes: nothing is saved.
 */
function pass(days: number): void {
  const hour = time;
  for (let i = 0; i < days * 24 * 4; i++) {
    tick(state, 0.25, () => {});
    if (state.attack && state.time >= state.attack.at) attackNow(state, () => {});
    state.event = null;
    state.stranger = null;
    state.spyCase = null;
  }
  time = hour;
  running = false;
  for (const id of [...jobs.keys()]) if (!state.survivors.some((v) => v.id === id)) jobs.delete(id);
  sync();
}
$<HTMLButtonElement>('#hide').onclick = () => {
  document.body.classList.toggle('min');
  $('#hide').textContent = document.body.classList.contains('min') ? 'Show panel' : 'Hide panel';
};

// Drag to move round, scroll to zoom
let drag: { x: number; y: number } | null = null;
canvas.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
canvas.onpointermove = (e) => {
  if (!drag) return;
  if (view2 === 'map') {
    mapCam.x -= (e.clientX - drag.x) / mapCam.zoom;
    mapCam.y -= (e.clientY - drag.y) / mapCam.zoom;
    clampCity(mapCam, mapArea());
    drag = { x: e.clientX, y: e.clientY };
    return;
  }
  const k = Math.max(1, Math.round(cam.zoom * devicePixelRatio)) / devicePixelRatio; // CSS pixels per world pixel
  cam.x -= (e.clientX - drag.x) / k;
  cam.y -= (e.clientY - drag.y) / k;
  drag = { x: e.clientX, y: e.clientY };
};
canvas.onpointerup = () => { drag = null; canvas.style.cursor = 'grab'; };
canvas.onwheel = (e) => {
  e.preventDefault();
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways scrolling doesn't zoom
  if (view2 === 'map') {
    mapCam.zoom *= e.deltaY < 0 ? 1.2 : 1 / 1.2;
    clampCity(mapCam, mapArea());
    return;
  }
  cam.zoom = Math.min(5, Math.max(1, cam.zoom + (e.deltaY < 0 ? 0.5 : -0.5)));
};

// ---------- The frame ----------

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (running) {
    // An hour every two seconds, by the game's own rules, so people go about their day
    tick(state, dt * 0.5, () => {});
    if (state.attack && state.time >= state.attack.at) attackNow(state, () => {});
    state.event = null;
    state.stranger = null;
    state.spyCase = null;
    time = state.time % 24;
    sync();
  }
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dw = Math.round(W * devicePixelRatio);
  const dh = Math.round(H * devicePixelRatio);
  if (canvas.width !== dw || canvas.height !== dh) {
    canvas.width = dw;
    canvas.height = dh;
  }
  if (view2 === 'map') {
    clampCity(mapCam, mapArea());
    drawCity(ctx, W, H, state, cityFit(mapCam, mapArea()), now / 1000, null);
  } else if (art) {
    drawPixel(ctx, W, H, state, cam, view, art, dt);
    if (state.weather.kind === 'storm' && Math.random() < dt / 8) lightning(); // the odd flash, as in the game
    drawWeather(ctx, state.weather.kind, dt, true); // snow, fog, heat and the lightning over the scene
  }
  requestAnimationFrame(frame);
}

(async () => {
  art = await loadArt();
  if (!art) {
    $('#title small').textContent = 'The pixel art is not set up on this computer, so there is nothing to show.';
    return;
  }
  rebuild();
  requestAnimationFrame(frame);
})();

// For looking into from the browser's console: the copy on this page (never saved)
(window as unknown as { sandbox: () => GameState }).sandbox = () => state;
