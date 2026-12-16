// Starts the game, runs the main loop, and handles taps on the map and buttons.

import { answerStranger } from './strangers';
import { darkest, giveHearer, humLevel } from './hum';
import { helpPlant, plantOn } from './plant';
import { answerPast } from './pasts';
import { answerSpyCase, callHome, sendSpy } from './spies';
import './style.css';
import { BUILDINGS, BuildingId, HOUR_SECONDS, SITES, SiteId, SkillId, START_HOUR, type ResourceId } from './data';
import {
  GameState, buildingAt, canAfford, canPlace, clearSave, costText, debrisAt, hq, loadGame, mostlyConcrete, newGame,
  newId, pay, rectOf, refund, saveGame, lastSave, playingEndless, useSave,
  errandSlot, trips,
  MESSAGES_KEPT,
} from './state';
import { gainXp, removeSurvivor, tick } from './sim';
import { setTalkSpeed } from './talk';
import { pixelize } from './icons';
import { sparkRisk, trapRisk } from './fire';
import { XP } from './traits';
import { GEAR, GearId, GearSlot, equip, unequip } from './gear';
import { W as WB, letGo, moraleAll } from './wellbeing';
import { drawSimple } from './render';
import { drawPixel } from './render-pixel';
import { Art, loadArt } from './art';
import { advanceTutorial, tutorialGoal, tutorialHtml, TUTORIAL_DONE } from './tutorial';
import { goalCardHtml, goals, goalsHtml, goalsShown } from './goals';
import { tipHtml, tipNow } from './tips';
import { Sfx, play, setAmbience, setSound, soundOn, unlockSound } from './sound';
import { Camera, TILE, View, WORLD, screenToWorld } from './view';
import { Pan, setupInput, snappedPan } from './input';
import {
  attackHtml, attackReportHtml, attackResultHtml, bottomBarHtml, buildMenuHtml, buildingHtml, debrisHtml, fightBarHtml, fightTopHtml, journalHtml, messagesHtml, menuHtml, placeHtml, survivorHtml, gearPickHtml,
  fallenHtml, resultHtml, siteHtml, squadHtml, topBarHtml, zoneHtml, homeHtml, factionHtml, contactsHtml, eventHtml, startHtml,
  tripText,
} from './ui';
import { Draft, lean, newDraft, pickLeader, randomGroupName } from './group';
import { LOOK_PARTS, randomLook, stepLook } from './people';
import { FactionId, FACTIONS, afterAttack, answerEvent, completeRequest, factionAt, factionsAfterFight, guardsFor, trade } from './factions';
import { ZoneState, canLeave, fallBack, makeZone, ringBell, tapZone, tickZone } from './zone';
import { Z, isNight, undeadMix } from './zones';
import { afterFightDirector, planFight } from './director';
import { makeNoise } from './hollows';
import { aimHordes } from './hordes';
import { nestBurned, seeNest } from './nests';
import { burningWoods } from './woods';
import { AttackReport, attackDue, autoFight, endAttack, listSides, startAttack } from './siege';
import { drawWeather, lightning } from './render-weather';
import { fightWeather, seasonOf } from './weather';
import { drawZone, resetZoneArt } from './render-zone';
import { CLAIM_COST, cityZone, the, zoneDef } from './city';
import { travelHours, tripVia } from './river';
import { NOTES } from './story';
import { rescueFound, rescueLine } from './leads';
import { cutOff } from './territory';
import { snap } from './fog';
import { buyCharge } from './quarry';
import { borrow, repay } from './loans';
import { handOver, stepIn } from './kindled';
import { backHeir, freeCaptive, strike, talkTo } from './leaders';
import { answerWolf, dealWithWatcher } from './wolves';
import { roadAction } from './roads';
import { type OutpostKind, bringHome, buildOutpost } from './outposts';
import { type UseId, setUse } from './uses';
import { helpSick, sickTent } from './sickness';
import { GenMode, setGenerator, siphon, wire } from './power';
import { Ride, makeRide, packUp, rideBlocked, rideLost, rideOut, rideVia, roomLeft, tripHours } from './travel';
import { type Path, cookDrugs, eatTheDead, poison, sellDrugs, walk } from './dark';
import { decide, holyWar } from './creed';
import { letGo as fadeBelief } from './infamy';
import { type Trouble, ritual, setLaw } from './laws';
import { preachCamp, preachFaction, preachPrisoner } from './spread';
import { PRISON, heldAction, maybeCaught, prisonerAction, takePrisoner } from './prisoners';
import { type CampId, helpCamp, recruitCamp, robCamp, tradeCamp } from './camps';
import { type TargetKind, demandBack, hireHunter, hunt, judge, postYours } from './bounties';
import { type GangId, buyBack, feedStarvelings, hitHideout, payGang } from './gangs';
import { guardLost, hireGuards, joinCharter, leaveCharter } from './charter';
import { stealPick } from './steal';
import { type Entrant, drugFighter, enterGames, gamesHtml, placeBet, resolveGames } from './games';
import { type PitBout, type PitStakes, fightPit, pitHtml } from './pit';
import { heldLow, openSluices, setLow } from './dam';
import { CityFit, MapArea, cityFit, cityToWorld, cityZoneAt, clampCity, drawCity, homeCity } from './render-city';
import { bury } from './history';
import { newEndless, endlessHtml, noteBest, switchHtml } from './endless';
import { applyComfort, awayHtml, comfort, comfortHtml, notable, notify, notifyOn, notifyReset, toggleComfort, type Comfort } from './comfort';
import { type EndId, callNorth, endSeen, endingDue, endingHtml, goNorth, partyLine, silenceGo, townHtml } from './endings';
import { answerAsk, canFight, rise, risenAfter, risenFight, seekLine, signal } from './kin';

type Mode =
  | { kind: 'none' }
  | { kind: 'build' }
  | { kind: 'place'; type: BuildingId; x: number | null; y: number | null }
  | { kind: 'building'; id: number }
  | { kind: 'debris'; x: number; y: number }
  | { kind: 'menu' }
  | { kind: 'zone'; id: string } // a zone's panel on the city map
  | { kind: 'squad'; zone: string; picked: number[]; hire?: number; ride?: Ride } // choosing who goes out, and Ledger guards to hire
  | { kind: 'journal' }
  | { kind: 'goals' } // what matters most right now (goals.ts)
  | { kind: 'messages' } // every message lately, newest first (ui.ts)
  | { kind: 'survivor'; id: number; back: Mode } // one person's card; closing goes back to where you were
  | { kind: 'gear'; id: number; slot: GearSlot; back: Mode } // choosing gear for one slot
  | { kind: 'fallen' } // nobody is left: the game is lost
  | { kind: 'town'; ask: EndId | null } // the roads to the endings (endings.ts, step 26)
  | { kind: 'ending'; id: EndId } // an ending reached: its epilogue
  | { kind: 'endless' } // endless mode: wave, score, today's challenges (endless.ts, step 27)
  | { kind: 'away'; lines: string[]; hours: number; cold: boolean } // while you were away (comfort.ts)
  | { kind: 'faction'; id: FactionId }
  | { kind: 'contacts' }
  | { kind: 'event' } // a meeting or demand that must be answered (s.event)
  | { kind: 'games'; picked: number | null } // fight night at the quarry (step 18c)
  | { kind: 'pit'; picked: number | null; result: PitBout | null; toll?: { res: ResourceId; amount: number } } // the Pit at the quarry (step 18b)
  | { kind: 'attack' } // Hollows at the fence: take command, or let them fight
  | { kind: 'attack-report'; report: AttackReport } // the morning after
  | { kind: 'site'; first: boolean } // choosing where to start: first = no game yet, can't back out
  | { kind: 'make'; first: boolean }; // making your leader and group, before choosing where (step 16)

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
const statusEl = $('status');
const sheetEl = $('sheet');
const bottomEl = $('bottombar');
const toastsEl = $('toasts');
const pausedEl = $('paused');
const pauseBtn = $('pauseBtn');
const speedBtn = $('speedBtn');
const guideEl = $('guide');

lastSave(); // the story or endless mode, whichever you played last (step 27)
const saved = loadGame();
// With no saved game, a farmstead sits behind the site picker until the player chooses.
let s: GameState = saved ?? newGame();
if (saved && !saved.explained) tipNow(saved); // a save from before the tips: what's already happened needs no telling
// Welcome back (step 27), but not for a game that has barely started: nothing to tell yet.
const welcome = !!saved && (saved.time > START_HOUR + 2 || !!saved.recent?.length);
let mode: Mode = !saved ? { kind: 'make', first: true } : welcome ? { kind: 'away', lines: saved.recent ?? [], hours: 0, cold: true } : { kind: 'none' };
let draft: Draft = newDraft(); // the leader and group being made on the start screen
/** On the start screen: making your people, or choosing where they hold out. */
const starting = () => mode.kind === 'site' || mode.kind === 'make';
let paused = !!saved; // opening the game never lets time run before you're looking
let speed = 1;
let W = 0;
let H = 0;
const cam: Camera = { x: 0, y: 0, zoom: 1 };
let art: Art | null = null;
let siteThumbs: Partial<Record<SiteId, string>> = {};
let onMap = false; // looking at the city map instead of the base
let mapCam: Camera | null = null; // the base camera, kept while the map is open
let fit: CityFit = { x: 0, y: 0, k: 1 };
let mapBottom = 90; // screen pixels kept free under the map
let mapTop = 60; // and over it
const cityCam: Camera = { x: 0, y: 0, zoom: 0 }; // where you're looking on the city map (zoom 0: not yet)
let mapRight = 0; // and to the right of it, while a panel is open down the side (landscape)
const mapArea = (): MapArea => ({ W, H, top: mapTop, bottom: mapBottom, right: mapRight });
let clock = 0; // real seconds, for blinking things

/** A squad fighting in a zone. The base waits (its clock stops) until the fight ends. */
interface Fight {
  z: ZoneState;
  zone: string; // city zone id
  barricade: boolean; // the next tap places a barricade
  fire: boolean; // the next tap sets a fire
  charge?: boolean; // the next tap sets a quarry charge (step 18a)
  baseCam: Camera;
  base?: boolean; // the fight is at your own fence
}
let fight: Fight | null = null;

// ---------- Screen size and camera ----------

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  W = r.width;
  H = r.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  clampCamera();
}

function clampCamera(): void {
  const w = fight ? fight.z.w * TILE : WORLD;
  const h = fight ? fight.z.h * TILE : WORLD;
  cam.x = Math.max(0, Math.min(w, cam.x));
  cam.y = Math.max(0, Math.min(h, cam.y));
}

function centerOnHq(): void {
  const h = rectOf(hq(s));
  cam.x = (h.x + h.w / 2) * TILE;
  cam.y = (h.y + h.h / 2) * TILE;
  // About 9 tiles across the short side of the screen
  cam.zoom = Math.max(0.6, Math.min(3, Math.min(W, H) / (9 * TILE)));
  clampCamera();
}

// ---------- Messages ----------

/** Which sound goes with a message, judging by what it says. */
function toastSound(msg: string): Sfx | null {
  if (/^🦠|bitten|turned|panics|left to find food|leave|starving|out of ammo|gave way|broke a door|lunges/i.test(msg)) return 'warn';
  if (/^[◆★]/.test(msg)) return 'rank';
  if (/joined!|joins you/.test(msg)) return 'join';
  if (/^🧠/.test(msg)) return 'omen';
  if (/^📻|^👁|^🔭|New in the Journal|New gear/.test(msg)) return 'news';
  if (/finished!|is home from|is back from|cleaned .* bite/.test(msg)) return 'done';
  return null;
}

/** Messages that need you: they stay on screen until tapped, with a red edge. */
const URGENT = /^🦠|bitten|\bturned\b(?! away| back| down| up| out| off| in through)|\b(is|are) starving|has run out|running low|out of ammo|gave way|broke a door|coming (this|your) way|alight|fire took/i;

function toast(msg: string): void {
  (s.recent ??= []).push(msg); // for 'Welcome back' (step 27)
  if (s.recent.length > 8) s.recent.shift();
  const urgent = URGENT.test(msg);
  (s.messages ??= []).push({ t: s.time, text: msg, ...(urgent ? { urgent } : {}) }); // the message history
  if (s.messages.length > MESSAGES_KEPT) s.messages.splice(0, s.messages.length - MESSAGES_KEPT);
  const snd = toastSound(msg);
  if (snd) play(snd);
  const el = document.createElement('div');
  el.className = urgent ? 'toast urgent' : 'toast';
  el.innerHTML = pixelize(msg.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  el.dataset.action = 'toast';
  toastsEl.appendChild(el);
  // At most 3 of each kind on screen: the oldest goes first
  const kind = [...toastsEl.children].filter((c) => c.classList.contains('urgent') === urgent);
  for (const c of kind.slice(0, Math.max(0, kind.length - 3))) c.remove();
  if (urgent && !fight) return; // stays until tapped (in a fight you see it happen, so it fades)
  setTimeout(() => el.classList.add('fade'), 3800);
  setTimeout(() => el.remove(), 4300);
}

// ---------- Taps on the map ----------

function onTap(sx: number, sy: number): void {
  if (onMap && !fight) {
    if (mode.kind === 'event') return;
    const id = cityZoneAt(s, fit, sx, sy);
    let who = id ? factionAt(id) : null;
    if (who && id && FACTIONS[who].home !== id && s.city[id]) who = null; // an old home they left behind: a place like any other
    if (who && s.factions[who].gone && id && s.city[id]) who = null;
    mode = who && s.factions[who].met ? { kind: 'faction', id: who } : id ? { kind: 'zone', id } : { kind: 'none' };
    renderUI();
    return;
  }
  const w = screenToWorld(cam, W, H, sx, sy);
  if (fight) {
    if (fight.z.result || mode.kind === 'menu') return;
    const msg = tapZone(fight.z, w.x / TILE, w.y / TILE, fight.barricade, fight.fire, fight.charge);
    if (!msg) fight.barricade = fight.fire = fight.charge = false;
    if (msg) toast(msg);
    renderUI();
    return;
  }
  if (mode.kind === 'place') {
    const d = BUILDINGS[mode.type];
    mode.x = Math.round(w.x / TILE - d.w / 2);
    mode.y = Math.round(w.y / TILE - d.h / 2);
    renderUI();
    return;
  }
  const tx = Math.floor(w.x / TILE);
  const ty = Math.floor(w.y / TILE);
  const b = buildingAt(s, tx, ty);
  if (b) mode = { kind: 'building', id: b.id };
  else if (debrisAt(s, tx, ty)) mode = { kind: 'debris', x: tx, y: ty };
  else mode = { kind: 'none' };
  renderUI();
}

// ---------- Buttons ----------

const actions: Record<string, (el: HTMLElement) => void> = {
  close: () => {
    if ((mode.kind === 'site' || mode.kind === 'make') && mode.first) return; // a site must be picked to start
    if (mode.kind === 'event') return; // it must be answered
    if (mode.kind === 'pit' && mode.toll && !mode.result) {
      mode = { kind: 'event' }; // back to the toll
      return;
    }
    mode = { kind: 'none' };
  },

  // ----- The city map -----
  'open-map': () => {
    onMap = true;
    mapCam = { ...cam };
    mode = { kind: 'none' };
  },
  'open-base': () => leaveMap(),
  'zoom-in': () => zoomStep(true),
  'zoom-out': () => zoomStep(false),
  journal: () => { mode = { kind: 'journal' }; },
  messages: () => { mode = { kind: 'messages' }; },
  goals: () => { mode = { kind: 'goals' }; },
  'goals-off': () => { s.goalsOff = true; toast('Goals hidden. The Menu brings them back.'); },
  'goals-on': () => { s.goalsOff = false; },
  'tip-ok': (el) => { (s.explained ??= []).push(el.dataset.tip!); },
  // Tapping a message clears it and opens the history (in a fight it only clears it)
  toast: (el) => {
    el.remove();
    if (!fight) mode = { kind: 'messages' };
  },
  town: () => { mode = { kind: 'town', ask: null }; },
  'silence-go': () => {
    silenceGo(s, toast);
    saveNow();
  },
  'call-north': () => {
    callNorth(s, toast);
    saveNow();
  },
  'end-go': (el) => { mode = { kind: 'town', ask: el.dataset.end as EndId }; },
  'end-confirm': (el) => {
    if (el.dataset.end === 'north') goNorth(s, toast);
    mode = { kind: 'none' };
    saveNow();
  },
  endless: () => { mode = { kind: 'endless' }; },
  'switch-mode': () => {
    // Story and endless keep their own saves: this one is saved, the other opened (step 27)
    if (!starting()) saveNow();
    fight = null;
    if (onMap) leaveMap();
    useSave(!playingEndless());
    const g = loadGame();
    if (g) {
      s = g;
      if (!s.explained) tipNow(s); // a save from before the tips
      mode = { kind: 'none' };
      paused = true;
      centerOnHq();
    } else {
      s = newGame();
      draft = newDraft();
      mode = { kind: 'make', first: true };
    }
  },
  comfort: (el) => { toggleComfort(el.dataset.k as keyof Comfort); },
  notify: () => { void notifyOn().then(() => { lastSheet = null; renderUI(); }); },
  photo: () => {
    mode = { kind: 'none' };
    document.body.classList.add('photo');
  },
  'photo-off': () => { document.body.classList.remove('photo'); },
  'end-seen': (el) => {
    endSeen(s, el.dataset.end as EndId);
    mode = { kind: 'none' };
    saveNow();
  },
  survivor: (el) => {
    const id = Number(el.dataset.id);
    if (s.survivors.some((v) => v.id === id)) mode = { kind: 'survivor', id, back: mode.kind === 'survivor' ? mode.back : mode };
  },
  'let-go': (el) => {
    const v = s.survivors.find((x) => x.id === Number(el.dataset.id));
    if (!v || !(v.infected > 0)) return;
    letGo(s, v, toast, (x) => removeSurvivor(s, x));
    mode = { kind: 'none' };
    saveNow();
  },
  'spy-send': (el) => {
    const v = s.survivors.find((x) => x.id === Number(el.dataset.id));
    if (!v) return;
    sendSpy(s, v, el.dataset.faction as FactionId, toast);
    mode = { kind: 'none' };
    saveNow();
  },
  'spy-home': (el) => {
    callHome(s, el.dataset.faction as FactionId, toast);
    saveNow();
  },
  'hum-give': (el) => {
    const v = s.survivors.find((x) => x.id === Number(el.dataset.id));
    if (!v) return;
    giveHearer(s, v, el.dataset.to as FactionId, toast, (x) => removeSurvivor(s, x));
    mode = { kind: 'none' };
    saveNow();
  },
  watch: () => {
    if (mode.kind !== 'survivor') return;
    const id = mode.id;
    const v = s.survivors.find((x) => x.id === id);
    if (!v) return;
    if (v.age === 'kid' && !v.watch) {
      toast(`${v.name} is a kid. Kids sleep at night.`);
      return;
    }
    v.watch = !v.watch;
    toast(v.watch ? `${v.name} will keep watch at night.` : `${v.name} will sleep at night.`);
    saveNow();
  },
  'survivor-back': () => {
    if (mode.kind === 'survivor') mode = mode.back;
  },
  'gear-slot': (el) => {
    if (mode.kind !== 'survivor') return;
    mode = { kind: 'gear', id: mode.id, slot: el.dataset.slot as GearSlot, back: mode.back };
  },
  equip: (el) => {
    if (mode.kind !== 'gear') return;
    const id = mode.id;
    const v = s.survivors.find((x) => x.id === id);
    const item = el.dataset.gear as GearId;
    const at = s.gear.indexOf(item);
    if (!v || v.away || at < 0) return;
    s.gear.splice(at, 1);
    const old = equip(v.look, item);
    if (old) s.gear.push(old);
    mode = { kind: 'survivor', id, back: mode.back };
    saveNow();
  },
  unequip: () => {
    if (mode.kind !== 'gear') return;
    const id = mode.id;
    const v = s.survivors.find((x) => x.id === id);
    if (!v || v.away) return;
    const old = unequip(v.look, mode.slot);
    if (old) s.gear.push(old);
    mode = { kind: 'survivor', id, back: mode.back };
    saveNow();
  },
  'gear-back': () => {
    if (mode.kind === 'gear') mode = { kind: 'survivor', id: mode.id, back: mode.back };
  },
  'make-gear': (el) => {
    const item = el.dataset.gear as GearId;
    const g = GEAR[item];
    if (!g) return;
    const where = g.forge ? 'gunsmith' : 'workshop';
    const cost = g.forge ?? (g.make ? { materials: g.make, ammo: 0 } : null);
    const shop = s.buildings.some((b) => b.built && b.type === where && b.workers.length);
    if (!cost || !shop || s.res.materials < cost.materials || s.res.ammo < cost.ammo) return;
    s.res.materials -= cost.materials;
    s.res.ammo -= cost.ammo;
    s.gear.push(item);
    toast(`The ${where === 'gunsmith' ? 'Gunsmith' : 'Workshop'} made a ${g.name.toLowerCase()}. It's in the stash.`);
    saveNow();
  },
  contacts: () => { mode = { kind: 'contacts' }; },
  'open-faction': (el) => {
    const id = el.dataset.faction as FactionId;
    if (FACTIONS[id] && s.factions[id].met) mode = { kind: 'faction', id };
  },
  answer: (el) => {
    if (s.kin?.ask) {
      answerAsk(s, Number(el.dataset.choice), toast);
      mode = { kind: 'none' };
      saveNow();
      return;
    }
    if (s.spyCase) {
      answerSpyCase(s, Number(el.dataset.choice), toast);
      mode = { kind: 'none' };
      saveNow();
      return;
    }
    if (s.stranger?.wolf) {
      answerWolf(s, Number(el.dataset.choice), toast);
      mode = { kind: 'none' };
      saveNow();
      return;
    }
    if (s.stranger?.past) {
      answerPast(s, Number(el.dataset.choice), toast);
      mode = { kind: 'none' };
      saveNow();
      return;
    }
    if (s.stranger) {
      answerStranger(s, el.dataset.choice !== '1', toast);
      mode = { kind: 'none' };
      saveNow();
      return;
    }
    if (!s.event) return;
    const who = s.event.faction;
    const meeting = s.event.kind === 'meet';
    answerEvent(s, el.dataset.choice === '1' ? 1 : 0, toast);
    // After a first meeting, show who they are
    mode = meeting && s.factions[who].met ? { kind: 'faction', id: who } : { kind: 'none' };
    saveNow();
  },
  trade: (el) => {
    const id = el.dataset.faction as FactionId;
    if (FACTIONS[id]) trade(s, id, Number(el.dataset.i), toast);
    saveNow();
  },
  games: () => {
    mode = { kind: 'games', picked: null };
  },
  'games-pick': (el) => {
    if (mode.kind === 'games') mode.picked = Number(el.dataset.id);
  },
  'games-enter': () => {
    if (mode.kind !== 'games' || mode.picked === null) return;
    const msg = enterGames(s, mode.picked);
    if (msg) toast(msg);
    saveNow();
  },
  'games-bet': (el) => {
    const msg = placeBet(s, el.dataset.on as Entrant, Number(el.dataset.amount));
    if (msg) toast(msg);
    saveNow();
  },
  'games-drug': (el) => {
    drugFighter(s, el.dataset.on as Entrant, toast);
    saveNow();
  },
  'steal-who': (el) => stealAct('steal-who', el),
  'steal-when': (el) => stealAct('steal-when', el),
  'steal-take': (el) => stealAct('steal-take', el),
  'steal-distract': (el) => stealAct('steal-distract', el),
  'steal-raid': (el) => stealAct('steal-raid', el),
  'games-run': () => {
    resolveGames(s, toast);
    saveNow();
  },
  pit: () => {
    mode = { kind: 'pit', picked: null, result: null };
  },
  'pit-toll': () => {
    const e = s.event;
    if (!e || e.kind !== 'demand') return;
    mode = { kind: 'pit', picked: null, result: null, toll: { res: e.res!, amount: e.amount! } };
  },
  'pit-pick': (el) => {
    if (mode.kind === 'pit') mode.picked = Number(el.dataset.id);
  },
  'pit-go': (el) => {
    if (mode.kind !== 'pit' || mode.picked === null) return;
    const stakes = el.dataset.stakes as PitStakes;
    if (mode.toll) s.event = null; // the toll is settled in the Pit, one way or the other
    mode.result = fightPit(s, mode.picked, stakes, toast, mode.toll);
    saveNow();
  },
  'buy-charge': () => {
    buyCharge(s, toast);
    saveNow();
  },
  borrow: (el) => {
    borrow(s, el.dataset.res as ResourceId, toast);
    saveNow();
  },
  split: (el) => {
    stepIn(s, el.dataset.how as 'choir' | 'preacher' | 'talk', toast);
    saveNow();
  },
  'hand-over': (el) => {
    handOver(s, Number(el.dataset.id), toast);
    saveNow();
  },
  preach: (el) => {
    if (el.dataset.to === 'prisoner') preachPrisoner(s, Number(el.dataset.i), toast);
    else if (el.dataset.to === 'camp') preachCamp(s, el.dataset.camp as CampId, toast);
    else preachFaction(s, el.dataset.faction as FactionId, toast);
    saveNow();
  },
  law: (el) => {
    setLaw(s, el.dataset.trouble as Trouble, Number(el.dataset.rule));
    saveNow();
  },
  ritual: (el) => {
    ritual(s, el.dataset.path as Path, toast);
    saveNow();
  },
  'creed-fade': (el) => {
    fadeBelief(s, el.dataset.path as Path, toast);
    saveNow();
  },
  creed: (el) => {
    decide(s, el.dataset.path as Path, el.dataset.yes === '1', toast);
    saveNow();
  },
  dark: (el) => {
    const id = el.dataset.faction as FactionId;
    const what = el.dataset.what;
    if (what === 'eat') eatTheDead(s, toast);
    else if (what === 'cook') cookDrugs(s, toast);
    else if (what === 'sell-drugs') sellDrugs(s, id, toast);
    else if (what === 'poison') poison(s, id, toast);
    saveNow();
  },
  generator: (el) => {
    setGenerator(s, el.dataset.what as GenMode, toast);
    saveNow();
  },
  wire: (el) => {
    wire(s, el.dataset.what as 'fence' | 'alarm', toast);
    saveNow();
  },
  'sick-tent': () => {
    sickTent(s, toast);
    saveNow();
  },
  'sick-help': (el) => {
    helpSick(s, el.dataset.faction as FactionId, toast);
    saveNow();
  },
  outpost: (el) => {
    const zone = el.dataset.zone!;
    if (el.dataset.what === 'home') bringHome(s, zone, toast);
    else buildOutpost(s, zone, el.dataset.what as OutpostKind, toast);
    saveNow();
  },
  use: (el) => {
    setUse(s, el.dataset.zone!, el.dataset.what === 'none' ? null : (el.dataset.what as UseId), toast);
    saveNow();
  },
  prisoner: (el) => {
    prisonerAction(s, Number(el.dataset.i), el.dataset.what as 'ask' | 'trade' | 'work' | 'free' | 'sell', toast);
    saveNow();
  },
  held: (el) => {
    heldAction(s, Number(el.dataset.i), el.dataset.what as 'pay' | 'rescue', toast);
    saveNow();
  },
  road: (el) => {
    roadAction(s, Number(el.dataset.id), el.dataset.what as 'buy' | 'sell' | 'take' | 'rob' | 'hunt', toast);
    saveNow();
  },
  camp: (el) => {
    const id = el.dataset.camp as CampId;
    const how = el.dataset.how;
    if (how === 'help') helpCamp(s, id, toast);
    else if (how === 'recruit') recruitCamp(s, id, toast);
    else if (how === 'trade') tradeCamp(s, id, toast);
    else robCamp(s, id, toast);
    saveNow();
  },
  'post-bounty': (el) => {
    postYours(s, el.dataset.kind as TargetKind, el.dataset.ref!, Number(el.dataset.food), toast);
    saveNow();
  },
  hunter: (el) => {
    hireHunter(s, el.dataset.yes === '1', toast);
    saveNow();
  },
  'demand-back': (el) => {
    demandBack(s, el.dataset.who!, toast);
    saveNow();
  },
  judge: (el) => {
    judge(s, el.dataset.how as 'forgive' | 'exile' | 'execute', toast);
    saveNow();
  },
  bounty: (el) => {
    hunt(s, Number(el.dataset.id), el.dataset.alive === '1', toast);
    saveNow();
  },
  watcher: (el) => {
    dealWithWatcher(s, el.dataset.how as 'talk' | 'shoot', toast);
    saveNow();
  },
  'gang-hit': (el) => {
    hitHideout(s, el.dataset.gang as GangId, toast);
    saveNow();
  },
  'gang-pay': (el) => {
    payGang(s, el.dataset.gang as GangId, toast);
    saveNow();
  },
  'gang-buy': () => {
    buyBack(s, toast);
    saveNow();
  },
  'gang-feed': () => {
    feedStarvelings(s, toast);
    saveNow();
  },
  'kp-talk': (el) => {
    talkTo(s, el.dataset.faction as FactionId, toast);
    saveNow();
  },
  'kp-kill': (el) => {
    strike(s, el.dataset.faction as FactionId, 'kill', toast);
    saveNow();
  },
  'kp-kidnap': (el) => {
    strike(s, el.dataset.faction as FactionId, 'kidnap', toast);
    saveNow();
  },
  'kp-free': (el) => {
    freeCaptive(s, el.dataset.ransom === '1', toast);
    saveNow();
  },
  'kp-back': (el) => {
    backHeir(s, el.dataset.who as 'june' | 'dutch', toast);
    saveNow();
  },
  'charter-join': () => {
    joinCharter(s, toast);
    saveNow();
  },
  'charter-leave': () => {
    leaveCharter(s, toast);
    saveNow();
  },
  repay: (el) => {
    repay(s, Number(el.dataset.i), toast);
    saveNow();
  },
  'hand-in': (el) => {
    const id = el.dataset.faction as FactionId;
    if (FACTIONS[id]) completeRequest(s, id, toast);
    saveNow();
  },
  quiet: () => {
    s.quiet = !s.quiet;
    toast(s.quiet
      ? '🤫 The base goes quiet: fires out, nobody goes out, voices low. It draws the hordes far less, but the nights are dark and cold.'
      : '🔥 The fires are lit again, and trips can go out.');
    aimHordes(s, toast, false); // the hordes notice tonight, not tomorrow
    saveNow();
  },
  'plant-help': () => {
    helpPlant(s, toast);
    saveNow();
  },
  'plant-cut': () => {
    const z = cityZone(FACTIONS.grid.home);
    const slot = errandSlot(s); // the second team goes, once you have the people (step 24d)
    if (!z || !slot || s.quiet || !s.factions.grid.met || s.factions.grid.gone) return;
    // One person, quiet and quick: a scout if there is one
    const here = s.survivors.filter((v) => !v.away && canFight(v)); // never a kid or an elder (kin.ts)
    const score = (v: (typeof here)[number]) => (v.skill === 'scout' ? 2 : 0) + (v.job === null ? 1 : 0);
    const v = here.sort((a, b) => score(b) - score(a))[0];
    if (!v) return;
    takeOffJob(v.id);
    v.away = true;
    const leg = Math.max(1, Math.round(travelHours(s, z) / (v.skill === 'scout' ? 2 : 1)));
    s[slot] = { kind: 'cut', zone: z.id, ids: [v.id], phase: 'out', hours: leg, leg, ammoEach: 0, materials: 0, carry: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 }, notes: [], via: tripVia(s, z)?.id };
    mode = { kind: 'none' };
    toast(`${v.name} slips out with a pair of cutters, for the Grid's north feeder. There in about ${leg} hour${leg > 1 ? 's' : ''}.`);
    saveNow();
  },
  lure: (el) => {
    const z = cityZone(el.dataset.zone ?? '');
    const slot = errandSlot(s);
    if (!z || !slot || s.quiet || burningWoods(s, z.id)) return;
    // One person, fast on their feet: a scout if there is one
    const here = s.survivors.filter((v) => !v.away && canFight(v)); // never a kid or an elder (kin.ts)
    const score = (v: (typeof here)[number]) => (v.skill === 'scout' ? 2 : 0) + (v.job === null ? 1 : 0);
    const v = here.sort((a, b) => score(b) - score(a))[0];
    if (!v) return;
    takeOffJob(v.id);
    v.away = true;
    const leg = Math.max(1, Math.round(travelHours(s, z) / (v.skill === 'scout' ? 2 : 1)));
    s[slot] = { kind: 'lure', zone: z.id, ids: [v.id], phase: 'out', hours: leg, leg, ammoEach: 0, materials: 0, carry: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 }, notes: [], via: tripVia(s, z)?.id };
    mode = { kind: 'none' };
    toast(`${v.name} heads out to make a racket at ${the(z.name)}. There in about ${leg} hour${leg > 1 ? 's' : ''}.`);
    saveNow();
  },
  scout: (el) => {
    const z = cityZone(el.dataset.zone ?? '');
    const slot = errandSlot(s);
    if (!z || !slot || s.quiet || burningWoods(s, z.id)) return;
    // An idle scout first, then anyone idle, then a scout at work
    const here = s.survivors.filter((v) => !v.away && canFight(v)); // never a kid or an elder (kin.ts)
    const score = (v: (typeof here)[number]) => (v.job === null ? 2 : 0) + (v.skill === 'scout' ? 1 : 0);
    const v = here.sort((a, b) => score(b) - score(a))[0];
    if (!v) return;
    takeOffJob(v.id);
    v.away = true;
    const leg = travelHours(s, z);
    const hours = v.skill === 'scout' ? leg : leg * 2; // there and back; a Scout moves twice as fast
    s[slot] = { kind: 'scout', zone: z.id, ids: [v.id], phase: 'out', hours, leg: hours / 2, ammoEach: 0, materials: 0, carry: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 }, notes: [], via: tripVia(s, z)?.id };
    mode = { kind: 'none' };
    toast(`${v.name} heads out to scout ${the(z.name)}. Back in about ${hours} hours.`);
  },
  'send-squad': (el) => {
    const id = el.dataset.zone ?? '';
    if (!cityZone(id) || s.trip || s.quiet || burningWoods(s, id)) return;
    // Idle people first: they're the easiest to spare
    const idle = s.survivors.filter((v) => v.job === null && !v.away && canFight(v)).slice(0, Z.MAX_SQUAD).map((v) => v.id);
    mode = { kind: 'squad', zone: id, picked: idle };
  },
  'dam-low': () => {
    setLow(s, !heldLow(s), toast);
    saveNow();
  },
  'dam-open': () => {
    openSluices(s, toast);
    saveNow();
  },
  claim: (el) => {
    const z = cityZone(el.dataset.zone ?? '');
    const r = z && s.city[z.id];
    if (!z || !r || r.claimed || s.res.materials < CLAIM_COST) return;
    if (r.undead > 0 || r.nest || r.holder) {
      // What the map showed was out of date: the people sent to put up the barricades find out
      snap(s, z.id);
      toast(r.holder ? `Your people got to ${the(z.name)} with the boards, but someone holds it now. They came straight back.` : `Your people got to ${the(z.name)} with the boards, but the Hollows are back in there: ${r.undead} of them. They came straight back.`);
      saveNow();
      return;
    }
    s.res.materials -= CLAIM_COST;
    r.claimed = true;
    toast(cutOff(s, z.id)
      ? `${the(z.name, true)} is yours, but it's cut off from the rest of your land: half of what it sends will be lost on the way. Claim the places between to join it up.`
      : `${the(z.name, true)} is yours. Supplies from it will arrive every day.`);
    saveNow();
  },
  'squad-toggle': (el) => {
    if (mode.kind !== 'squad') return;
    const id = Number(el.dataset.id);
    const i = mode.picked.indexOf(id);
    if (i >= 0) mode.picked.splice(i, 1);
    else if (mode.picked.length + (mode.hire ?? 0) < Z.MAX_SQUAD) mode.picked.push(id);
  },
  'squad-ride': (el) => {
    if (mode.kind !== 'squad') return;
    mode.ride = el.dataset.what as Ride;
  },
  'make-ride': (el) => {
    const b = selectedBuilding();
    if (!b || b.type !== 'workshop' || !b.workers.length) return;
    const mechanic = b.workers.some((id) => s.survivors.find((v) => v.id === id)?.skill === 'mechanic');
    makeRide(s, el.dataset.what as 'cart' | 'truck', mechanic, toast);
    saveNow();
  },
  'squad-hire': (el) => {
    if (mode.kind !== 'squad') return;
    mode.hire = Math.min(Number(el.dataset.n), Z.MAX_SQUAD - mode.picked.length);
  },
  'set-out': () => {
    if (mode.kind !== 'squad' || !mode.picked.length || s.trip || s.quiet) return;
    const z = cityZone(mode.zone);
    if (!z) return;
    const ride = mode.ride ?? 'foot';
    if (rideBlocked(s, z, ride)) return;
    const hired = hireGuards(s, mode.hire ?? 0, toast); // the Ledger's guards, paid up front (charter.ts)
    const ids = [...mode.picked, ...hired];
    const team = s.survivors.filter((v) => ids.includes(v.id) && (!v.away || hired.includes(v.id)) && canFight(v));
    if (!team.length) return;
    const ammoEach = Math.min(Z.AMMO_PACK, Math.floor(s.res.ammo / team.length));
    const materials = Math.min(Z.MATERIALS_PACK, Math.floor(s.res.materials));
    const wood = Math.min(Z.WOOD_PACK, Math.floor(s.res.wood));
    s.res.ammo -= ammoEach * team.length;
    s.res.materials -= materials;
    s.res.wood -= wood;
    for (const v of team) {
      takeOffJob(v.id);
      v.away = true;
    }
    const leg = tripHours(s, z, ride);
    rideOut(s, z, ride); // the pickup's fuel, and its engine (travel.ts)
    s.trip = { kind: 'squad', zone: z.id, ids: team.map((v) => v.id), phase: 'out', hours: leg, leg, ammoEach, materials, wood, carry: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 }, notes: [], via: rideVia(s, z, ride)?.id, ride };
    mode = { kind: 'none' };
    toast(`The squad sets out for ${the(z.name)}${ride === 'truck' ? ' in the pickup' : ride === 'cart' ? ', pushing the cart' : ''}. About ${leg} hour${leg > 1 ? 's' : ''} on the road.`);
    saveNow();
  },
  sel: (el) => {
    if (!fight) return;
    const id = Number(el.dataset.id);
    fight.z.selected = new Set([id]);
    const f = fight.z.squad.find((x) => x.id === id);
    if (f) {
      cam.x = f.x * TILE;
      cam.y = f.y * TILE;
      clampCamera();
    }
  },
  'sel-all': () => {
    if (fight) fight.z.selected = new Set(fight.z.squad.map((f) => f.id));
  },
  stance: () => {
    if (!fight) return;
    const z = fight.z;
    z.stance = z.stance === 'quiet' ? 'loud' : 'quiet';
    const rounds = z.squad.reduce((n, f) => n + f.ammo, 0);
    if (z.stance === 'loud') toast(rounds ? 'Guns out. Every shot will be heard far away.' : 'Nobody has any ammo left.');
  },
  torch: () => {
    if (!fight) return;
    fight.fire = !fight.fire;
    fight.barricade = fight.charge = false;
  },
  charge: () => {
    if (!fight) return;
    fight.charge = !fight.charge;
    fight.barricade = fight.fire = false;
  },
  barricade: () => {
    if (fight) fight.fire = fight.charge = false;
    if (fight) fight.barricade = !fight.barricade;
  },
  ring: () => {
    if (fight) ringBell(fight.z);
  },
  'fall-back': () => {
    if (fight) fallBack(fight.z);
  },
  leave: () => {
    if (fight && canLeave(fight.z)) fight.z.result = 'left';
  },
  'fight-done': () => endFight(),
  defend: () => startBaseFight(),
  'auto-defend': () => {
    const z = startAttack(s, toast);
    autoFight(z);
    mode = { kind: 'attack-report', report: endAttack(s, z, toast) };
    saveNow();
  },
  signal: (el) => {
    signal(s, el.dataset.what === 'north' ? 'north' : 'help', toast); // a fire on the Watchtower (kin.ts)
    saveNow();
  },
  'attack-done': () => {
    mode = { kind: 'none' };
  },
  'open-build': () => { mode = { kind: 'build' }; },
  menu: () => { mode = mode.kind === 'menu' ? { kind: 'none' } : { kind: 'menu' }; },
  pause: () => { paused = !paused; },
  speed: () => {
    speed = speed >= 3 ? 1 : speed + 1;
    setTalkSpeed(speed);
  },

  pick: (el) => {
    mode = { kind: 'place', type: el.dataset.type as BuildingId, x: null, y: null };
  },

  'place-ok': () => {
    if (mode.kind !== 'place' || mode.x === null || mode.y === null) return;
    const d = BUILDINGS[mode.type];
    if (!canPlace(s, mode.type, mode.x, mode.y)) return;
    if (!canAfford(s, d.cost)) {
      toast(`Not enough materials for a ${d.name} (${costText(d.cost)}).`);
      return;
    }
    pay(s, d.cost);
    const b = { id: newId(s), type: mode.type, x: mode.x, y: mode.y, built: false, progress: 0, workers: [] };
    s.buildings.push(b);
    mode = { kind: 'none' };
    if (!s.survivors.some((v) => v.job === null && !v.away)) {
      toast(`${d.name} placed, but nobody is idle to build it. Remove a worker somewhere.`);
    }
  },

  'add-worker': () => {
    const b = selectedBuilding();
    if (!b || !b.built) return;
    const d = BUILDINGS[b.type];
    if (b.workers.length >= d.workers) return;
    const idle = s.survivors.filter((v) => v.job === null && !v.away);
    if (!idle.length) return;
    // Prefer someone with the right skill, and not a builder (they're best kept building).
    const score = (skill: string) => (skill === d.skill ? 2 : 0) + (skill === 'builder' ? -1 : 0);
    idle.sort((a, c) => score(c.skill) - score(a.skill));
    const v = idle[0];
    v.job = b.id;
    v.site = null;
    b.workers.push(v.id);
  },

  'remove-worker': () => {
    const b = selectedBuilding();
    if (!b || !b.workers.length) return;
    const id = b.workers.pop()!;
    const v = s.survivors.find((x) => x.id === id);
    if (v) v.job = null;
  },

  demolish: () => {
    const b = selectedBuilding();
    if (!b || b.type === 'hq') return;
    const d = BUILDINGS[b.type];
    const frac = b.built ? 0.5 : 1;
    const question = b.built
      ? `Tear down the ${d.name}? You get back ${costText(d.cost, frac)}.`
      : `Cancel the ${d.name}? You get back ${costText(d.cost, frac)}.`;
    if (!confirm(question)) return;
    for (const id of b.workers) {
      const v = s.survivors.find((x) => x.id === id);
      if (v) v.job = null;
    }
    refund(s, d.cost, frac);
    s.buildings = s.buildings.filter((x) => x !== b);
    mode = { kind: 'none' };
  },

  clear: () => {
    if (mode.kind !== 'debris') return;
    const deb = debrisAt(s, mode.x, mode.y);
    if (deb) deb.marked = true;
    if (!s.survivors.some((v) => v.job === null && !v.away)) toast('Nobody is idle to clear it. Remove a worker somewhere.');
  },

  unclear: () => {
    if (mode.kind !== 'debris') return;
    const deb = debrisAt(s, mode.x, mode.y);
    if (deb) {
      deb.marked = false;
      deb.progress = 0;
    }
  },

  'replay-tutorial': () => {
    s.tutorial = 0;
    mode = { kind: 'none' };
  },
  'skip-tutorial': () => {
    s.tutorial = TUTORIAL_DONE;
    toast('Guide off. The Menu has a short how-to if you need it.');
  },
  sound: () => {
    setSound(!soundOn());
    lastSheet = null;
  },
  'new-game': () => {
    if (!confirm('Start over? Your current base will be lost.')) return;
    fight = null; // a squad out in the field is abandoned with the old base
    if (onMap) leaveMap();
    draft = newDraft();
    mode = { kind: 'make', first: false };
  },

  'start-over': () => {
    fight = null;
    if (onMap) leaveMap();
    draft = newDraft();
    mode = { kind: 'make', first: true };
  },

  // The start screen: your leader and your group (step 16)
  look: (el) => {
    stepLook(draft.look, el.dataset.part as (typeof LOOK_PARTS)[number]['key'], Number(el.dataset.dir));
  },
  'look-random': () => {
    draft.look = randomLook();
  },
  'lead-skill': (el) => {
    draft.skill = el.dataset.skill as SkillId;
  },
  'group-random': () => {
    draft.group.name = randomGroupName();
  },
  'flag-color': (el) => {
    draft.group.color = Number(el.dataset.i);
  },
  'flag-symbol': (el) => {
    draft.group.symbol = Number(el.dataset.i);
  },
  'free-hand': (el) => {
    draft.group.freeHand = el.dataset.on === '1' || undefined;
  },
  'make-done': () => {
    if (!draft.name.trim()) draft.name = newDraft().name;
    if (!draft.group.name.trim()) draft.group.name = randomGroupName();
    mode = { kind: 'site', first: mode.kind === 'make' && mode.first };
  },
  'make-back': () => {
    mode = { kind: 'make', first: mode.kind === 'site' && mode.first };
  },
  'pick-leader': (el) => {
    pickLeader(s, Number(el.dataset.id), toast);
    mode = { kind: 'none' };
    saveNow();
  },

  'pick-site': (el) => {
    const id = el.dataset.site as SiteId;
    if (!SITES[id]) return;
    clearSave();
    fight = null;
    s = newGame(id, draft);
    if (playingEndless()) s.endless = newEndless(); // its own save, and no story to push it along (step 27)
    saveGame(s);
    mode = { kind: 'none' };
    paused = false;
    centerOnHq();
    toast(`${draft.name} and ${draft.group.name} settle in at the ${SITES[id].name}.`);
  },
};

// Typing a name on the start screen: kept as you type, without redrawing the panel under your fingers
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'leadName') draft.name = el.value;
  else if (el.id === 'groupName') draft.group.name = el.value;
  else return;
  if (mode.kind === 'make') lastSheet = makeSheet(mode.first);
});

/** The start screen, with the way across to endless mode or back to the story (step 27). */
const makeSheet = (first: boolean) => `${startHtml(draft, !first)}${first ? `<div class="row">${switchHtml(playingEndless())}</div>` : ''}`;

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const fn = actions[el.dataset.action!];
  if (!fn) return;
  play(el.dataset.action === 'place-ok' ? 'build' : 'tap');
  fn(el);
  renderUI();
});

function takeOffJob(id: number): void {
  for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== id);
  const v = s.survivors.find((x) => x.id === id);
  if (v) {
    v.job = null;
    v.site = null;
  }
}

function leaveMap(): void {
  onMap = false;
  if (mapCam) Object.assign(cam, mapCam);
  mapCam = null;
  mode = { kind: 'none' };
  clampCamera();
}

/** The Hollows are at the fence and you take command: the fight is on a map of the base. */
function startBaseFight(): void {
  const a = s.attack;
  if (!a) return;
  const z = startAttack(s, toast);
  if (onMap) leaveMap();
  fight = { z, zone: 'base', barricade: false, fire: false, baseCam: { ...cam }, base: true };
  mode = { kind: 'none' };
  paused = false;
  resetZoneArt();
  cam.zoom = Math.max(0.45, Math.min(3, Math.min(W, H) / (23 * TILE))); // the whole fence in view
  cam.x = (z.w / 2) * TILE;
  cam.y = (z.h / 2) * TILE;
  clampCamera();
  toast(`They're coming from the ${listSides(a.sides)}. Tap someone, then the ground, to move them. They fight whatever comes close.`);
  if (!z.squad.length) toast('Nobody is home to hold the fence.');
  else if (!z.squad.some((f) => f.ammo > 0)) toast('No ammo in the stores: it will be knives and fists tonight.');
  toast('Hold out until dawn, and keep them off the buildings.');
}

/** The squad has reached its zone: the fight begins, set up from what the zone remembers. */
function startFight(): void {
  const t = s.trip;
  const cz = t && cityZone(t.zone);
  const r = t && s.city[t.zone];
  if (!t || !cz || !r) return;
  const team = s.survivors.filter((v) => t.ids.includes(v.id));
  if (!team.length) {
    s.trip = null;
    return;
  }
  const notes = NOTES.filter((n) => n.zone === cz.id && !r.found.includes(n.id) && !s.notes.includes(n.id)).map((n) => n.id);
  const members = team.map((v) => ({ sid: v.id, name: v.name, skill: v.skill, look: v.look, ammo: t.ammoEach, trait: v.trait, xp: v.xp, injury: v.injury, morale: v.morale, hears: v.hum !== undefined }));
  const holder = (r.holder ?? null) as FactionId | null;
  const people = holder ? guardsFor(s, holder, cz.id) : undefined;
  const night = isNight(s.time);
  const plan = planFight(s, r.undead, undeadMix(Math.floor(s.time / 24) + 1, cz.danger), !!holder, cz.danger);
  s.wild -= plan.undead - r.undead; // extra ones came in from the streets (or, easing off, a few wandered out)
  const z = makeZone(zoneDef(s.seed, cz), members, t.materials, {
    undead: plan.undead, searched: r.searched, notes, people, night, mix: plan.mix, sightBonus: plan.sightBonus, horde: plan.horde, alpha: plan.alpha,
    gearKind: cz.kind, dropped: (r.dropped ?? []) as GearId[], street: Math.floor(s.wild), weather: fightWeather(s),
    nest: !!r.nest, candles: !!r.nest?.candles, wood: t.wood ?? 0,
  });
  z.bell = !!s.bell; // the Choir's hand bell goes with the squad
  risenFight(s, z, cz.id, toast); // one of yours who fell here, still in their gear (kin.ts)
  z.charges = s.charges ?? 0; // quarry charges go with the squad (step 18a)
  if (s.firebombs) z.fireCost = 2;
  s.charges = 0;
  z.chief = s.leader; // your leader, if they went
  z.nerve = lean(s).nerve * holyWar(s); // Faith's Holy war: they hold their nerve
  z.ambush = lean(s).ambush;
  if (onMap) leaveMap();
  fight = { z, zone: cz.id, barricade: false, fire: false, baseCam: { ...cam } };
  s.tutorialFought = true;
  mode = { kind: 'none' };
  paused = false;
  resetZoneArt();
  const f = z.squad[0];
  // About 11 tiles across the short side, the squad left of center, a little room for the bar below
  cam.zoom = Math.max(0.6, Math.min(3, Math.min(W, H) / (11 * TILE)));
  cam.x = f.x * TILE + (W / cam.zoom) * 0.3;
  cam.y = f.y * TILE + 1.5 * TILE;
  clampCamera();
  const left = z.zombies.length;
  if (night) toast("It's night. The Hollows see less in the dark, but they hear more and move faster.");
  const sky = z.weather.kind;
  if (sky === 'rain' || sky === 'storm') toast(sky === 'storm' ? 'A storm. The rain covers your footsteps, but every crack of thunder sets the Hollows moving.' : 'Rain. The Hollows hear less in it: a good day to sneak.');
  else if (sky === 'fog') toast("Fog. Nobody sees far in here, not you, not them. Watch the corners.");
  else if (seasonOf(s) === 'winter') toast('The cold makes the Hollows slow.');
  if (r.dropped?.length) toast('What your fallen carried is still in here somewhere, in one of the crates or shelves.');
  if (r.nest) toast(r.nest.known ? 'The nest is in here somewhere, deep in. Set it alight with 🔥, and be ready: every Hollow in the place will come.' : 'Something has been building a mound of rags and bodies in here: a nest. Burn it with 🔥 and no more will gather here.');
  if (people) toast(`The squad reaches ${the(cz.name)}. ${z.people.length} armed people hold it. Keep to cover, and keep quiet until you're close.`);
  else toast(left ? `The squad reaches ${the(cz.name)}. ${left} undead in there. Tap the ground to move.` : `The squad reaches ${the(cz.name)}. It's quiet.`);
}

/** The fight is over: the zone remembers what happened, and the survivors head home with the loot. */
function endFight(): void {
  if (!fight) return;
  const z = fight.z;
  if (fight.base) {
    const report = endAttack(s, z, toast);
    Object.assign(cam, fight.baseCam);
    fight = null;
    mode = { kind: 'attack-report', report };
    clampCamera();
    saveNow();
    return;
  }
  const t = s.trip;
  const r = s.city[fight.zone];
  if (r) {
    r.undead = z.zombies.length;
    s.wild = Math.max(0, s.wild - z.drawn); // the ones your gunfire drew in from the streets
    makeNoise(s, fight.zone, z.shots); // and more will come over the next days
    r.scouted = true;
    seeNest(s, fight.zone);
    if (z.nestBurned) {
      nestBurned(s, fight.zone, toast);
      walk(s, 'faith'); // fire makes things pure
    }
    r.searched = [...z.loot.entries()].filter(([, v]) => v === null).map(([i]) => i);
    // Gear stays where it fell; a wiped squad leaves what it found too
    r.dropped = [...z.leftover, ...z.dropped, ...(z.result === 'wiped' ? z.foundGear : [])];
    if (z.result === 'left') r.found.push(...z.notesFound);
    if (z.faction) afterAttack(s, z.faction as FactionId, fight.zone, { noticed: z.peopleAlerted || z.peopleKilled > 0, killed: z.peopleKilled, fled: z.peopleFled, gone: z.peopleGone, shots: z.peopleShots, lost: z.peopleAmmoLost }, toast);
    factionsAfterFight(s, fight.zone, z.shots, z.kills, r.undead === 0 && !r.holder, toast);
    if (z.faction && z.peopleKilled > 0 && z.squad.length) takePrisoner(s, z.faction as FactionId, PRISON.TAKE, toast); // one of the downed was only wounded
  }
  // Those who made it learn from it, and carry their wounds home
  for (const f of z.squad) {
    const v = s.survivors.find((x) => x.id === f.sid);
    if (!v) continue;
    gainXp(v, f.kills * XP.KILL + XP.FIGHT, toast);
    v.injury = Math.max(0, f.maxHp - f.hp);
    if (f.bitten && !(v.infected > 0)) {
      v.infected = WB.INFECTION_HOURS;
      v.cure = 0;
      const clinic = s.buildings.some((b) => b.built && b.type === 'clinic');
      toast(`🦠 ${v.name} was bitten. They have ${WB.INFECTION_HOURS} hours. ${clinic ? 'Get them to the Clinic.' : 'Without a Clinic, they will turn.'}`);
    }
  }
  if (z.squad.length) s.charges = (s.charges ?? 0) + z.charges; // charges nobody used come home
  const lost = new Set(z.fallen.map((f) => f.sid));
  for (const f of z.fallen) {
    const v = s.survivors.find((x) => x.id === f.sid);
    if (v?.hired) guardLost(s, v, toast); // the Ledger bury their own, and send you the bill
    else if (v && z.faction && maybeCaught(s, v, z.faction as FactionId, toast)) continue; // alive, in their cell
    else {
      const where = cityZone(fight.zone);
      bury(s, f.name, `fell fighting at ${where ? the(where.name) : 'a place in town'}${z.result === 'wiped' ? ', and nobody came home to tell it' : ''}`);
      // Nobody could carry them home: they may get up again
      const lostOne = s.survivors.find((x) => x.id === f.sid);
      if (lostOne && (z.result === 'wiped' || Math.random() < 0.5)) rise(s, lostOne, fight.zone);
    }
  }
  // Losing people hurts everyone, and those who saw it most
  if (lost.size) {
    moraleAll(s, WB.FRIEND_FELL * lost.size);
    for (const f of z.squad) {
      const v = s.survivors.find((x) => x.id === f.sid);
      if (v) v.morale = Math.max(0, v.morale + WB.WAS_THERE);
    }
  }
  s.survivors = s.survivors.filter((v) => !lost.has(v.id));
  for (const b of s.buildings) b.workers = b.workers.filter((w) => !lost.has(w));
  afterFightDirector(s, z, toast);
  risenAfter(s, z, toast);
  if (z.result === 'left' && t) {
    t.ids = t.ids.filter((id) => !lost.has(id));
    t.phase = 'back';
    t.hours = t.leg;
    // What they found, and what was hidden there last time, as much as they can carry (travel.ts)
    const got = packUp(s, t, { ...z.found }, toast);
    t.carry = {
      food: got.food,
      materials: got.materials + z.materials,
      ammo: got.ammo + z.squad.reduce((n, f) => n + f.ammo, 0),
      water: got.water,
      wood: got.wood + z.wood,
    };
    t.notes = [...z.notesFound];
    t.gear = [...z.foundGear];
    rescueFound(s, t, toast); // someone trapped here, calling on the radio (leads.ts)
    const zd = cityZone(t.zone);
    t.fuel = zd ? siphon(s, zd, roomLeft(t)) : 0; // cars and tanks, siphoned on the way out, if there's room (power.ts)
  } else {
    if (t) rideLost(s, t, toast); // the cart or the pickup stays out there
    s.trip = null;
  }
  Object.assign(cam, fight.baseCam);
  fight = null;
  mode = { kind: 'none' };
  clampCamera();
  saveNow();
}

/** Fight night: a button for the plan to rob the crew's store (steal.ts). */
function stealAct(action: string, el: HTMLElement): void {
  if (!s.games?.open) return;
  stealPick(s, s.games, action, el.dataset.v, el.dataset.id !== undefined ? Number(el.dataset.id) : undefined);
}

/** Saves the game. Mid-fight, the save is from just before the fight began. */
function saveNow(): void {
  noteBest(s); // endless mode's best score, kept apart from the save
  saveGame(s);
}

function selectedBuilding() {
  if (mode.kind !== 'building') return undefined;
  const id = mode.id;
  return s.buildings.find((b) => b.id === id);
}

// ---------- Panels ----------

let lastStatus: string | null = null; // null: not drawn yet, so the first draw always replaces the page's starting HTML
let lastSheet: string | null = null;
let lastBottom: string | null = null;
let lastGuide: string | null = null;

function renderUI(): void {
  document.documentElement.style.setProperty('--topbar', `${$('topbar').offsetHeight}px`); // side panels open under the top bar (landscape)
  // Drop a selection whose thing no longer exists (built over, cleared, torn down).
  if (mode.kind === 'building' && !selectedBuilding()) mode = { kind: 'none' };
  if (mode.kind === 'debris' && !debrisAt(s, mode.x, mode.y)) mode = { kind: 'none' };

  if (mode.kind === 'squad' && s.trip) mode = { kind: 'none' };
  // Nobody left (at home or out on a trip): the base has fallen
  if (!fight && s.survivors.length === 0 && !starting()) mode = { kind: 'fallen' };
  // The Hollows are at the fence
  else if (!fight && attackDue(s) && !starting() && mode.kind !== 'attack-report') {
    if (mode.kind !== 'attack' && onMap) leaveMap();
    mode = { kind: 'attack' };
  }
  // A meeting or a demand waits for an answer
  else if (!fight && (s.event || s.stranger || s.spyCase || s.pickLeader || s.kin?.ask) && !starting() && mode.kind !== 'fallen') mode = { kind: 'event' };
  else if (mode.kind === 'event' && !s.event && !s.stranger && !s.spyCase && !s.pickLeader && !s.kin?.ask) mode = { kind: 'none' };
  // An ending reached: its epilogue, once (endings.ts)
  else if (!fight && !starting() && mode.kind !== 'fallen' && mode.kind !== 'ending' && mode.kind !== 'attack-report' && endingDue(s)) mode = { kind: 'ending', id: endingDue(s)! };
  const status = fight ? fightTopHtml(fight.z) : topBarHtml(s);
  if (status !== lastStatus) statusEl.innerHTML = pixelize((lastStatus = status));

  let sheet = '';
  if (fight) {
    if (fight.z.result) sheet = fight.base ? attackResultHtml(fight.z) : resultHtml(fight.z);
    else if (mode.kind === 'menu') sheet = menuHtml(soundOn(), s.tutorial === TUTORIAL_DONE, '', comfortHtml(), !!s.goalsOff);
  } else if (mode.kind === 'build') sheet = buildMenuHtml(s);
  else if (mode.kind === 'place') {
    const chosen = mode.x !== null && mode.y !== null;
    const d = BUILDINGS[mode.type];
    const concrete = chosen && mostlyConcrete(s, { x: mode.x!, y: mode.y!, w: d.w, h: d.h });
    const sparks = chosen && (sparkRisk(s, mode.type, { x: mode.x!, y: mode.y!, w: d.w, h: d.h }) || trapRisk(s, mode.type, { x: mode.x!, y: mode.y!, w: d.w, h: d.h }));
    sheet = placeHtml(mode.type, chosen, chosen && canPlace(s, mode.type, mode.x!, mode.y!), concrete, sparks);
  } else if (mode.kind === 'building') sheet = buildingHtml(s, selectedBuilding()!);
  else if (mode.kind === 'debris') sheet = debrisHtml(s, debrisAt(s, mode.x, mode.y)!);
  else if (mode.kind === 'menu') sheet = menuHtml(soundOn(), s.tutorial === TUTORIAL_DONE, switchHtml(!!s.endless), comfortHtml(), !!s.goalsOff);
  else if (mode.kind === 'site') sheet = siteHtml(siteThumbs, !mode.first);
  else if (mode.kind === 'make') sheet = makeSheet(mode.first);
  else if (mode.kind === 'zone') {
    const cz = cityZone(mode.id)!;
    const owner = cz.home ? factionAt(cz.id) : null;
    sheet = !cz.home || (s.city[cz.id] && !(owner && !s.factions[owner].gone && FACTIONS[owner].home === cz.id)) ? zoneHtml(s, cz) : homeHtml(s, cz); // an empty home is a place like any other
  } else if (mode.kind === 'faction') sheet = factionHtml(s, mode.id);
  else if (mode.kind === 'games') sheet = gamesHtml(s, mode.picked);
  else if (mode.kind === 'pit') sheet = pitHtml(s, mode.picked, mode.result, mode.toll);
  else if (mode.kind === 'contacts') sheet = contactsHtml(s);
  else if (mode.kind === 'event') sheet = eventHtml(s);
  else if (mode.kind === 'attack') sheet = attackHtml(s);
  else if (mode.kind === 'attack-report') sheet = attackReportHtml(mode.report);
  else if (mode.kind === 'squad') sheet = squadHtml(s, cityZone(mode.zone)!, mode.picked, mode.hire ?? 0, mode.ride ?? 'foot');
  else if (mode.kind === 'journal') sheet = journalHtml(s);
  else if (mode.kind === 'messages') sheet = messagesHtml(s);
  else if (mode.kind === 'goals') sheet = goalsHtml(s);
  else if (mode.kind === 'town') sheet = townHtml(s, mode.ask);
  else if (mode.kind === 'ending') sheet = endingHtml(s, mode.id);
  else if (mode.kind === 'endless') sheet = endlessHtml(s);
  else if (mode.kind === 'away') sheet = awayHtml(s, mode.lines, mode.hours, mode.cold, [tripText(s), rescueLine(s), seekLine(s), partyLine(s)].filter(Boolean));
  else if (mode.kind === 'survivor' || mode.kind === 'gear') {
    const id = mode.id;
    const v = s.survivors.find((x) => x.id === id);
    sheet = !v ? '' : mode.kind === 'gear' ? gearPickHtml(s, v, mode.slot) : survivorHtml(s, v);
  }
  else if (mode.kind === 'fallen') sheet = fallenHtml(s);
  if (sheet !== lastSheet) {
    sheetEl.innerHTML = pixelize((lastSheet = sheet));
    sheetEl.hidden = !sheet;
    sheetEl.classList.toggle('tall', mode.kind === 'site' || mode.kind === 'make');
  }
  const bottom = sheet
    ? ''
    : fight
      ? fightBarHtml(fight.z, fight.barricade, fight.fire, !!fight.charge)
      : bottomBarHtml(s, onMap);
  if (bottom !== lastBottom) {
    bottomEl.innerHTML = pixelize((lastBottom = bottom));
    bottomEl.hidden = !bottom;
    bottomEl.classList.toggle('in-fight', !!fight);
    bottomEl.classList.toggle('has-trip', !fight && trips(s).length > 0);
    document.body.classList.toggle('fighting', !!fight);
  }

  // The first-days guide: one goal at a time, and the button it wants glows
  const tv = { onMap, fighting: !!fight };
  if (!starting() && mode.kind !== 'fallen') advanceTutorial(s, tv, toast);
  const goal = starting() || mode.kind === 'fallen' || mode.kind === 'event' || fight?.z.result ? null : tutorialGoal(s, tv);
  // After the guide: the goals card, with what matters most right now (goals.ts)
  const quiet = starting() || mode.kind === 'fallen' || mode.kind === 'event' || mode.kind === 'goals' || !!fight;
  // Something new for the first time comes before the goals (tips.ts)
  const tip = !goal && !quiet && s.tutorial === TUTORIAL_DONE ? tipNow(s) : null;
  const next = !goal && !tip && !quiet && goalsShown(s) ? goals(s) : [];
  const guide = goal ? tutorialHtml(goal, s.tutorial) : tip ? tipHtml(tip) : next.length ? goalCardHtml(next[0], next.length - 1) : '';
  if (guide !== lastGuide) {
    guideEl.innerHTML = pixelize((lastGuide = guide));
    guideEl.hidden = !guide;
    guideEl.classList.toggle('goal', !goal && !tip && !!guide);
  }
  const want = new Set<Element>(goal?.nudge?.flatMap((sel) => [...document.querySelectorAll(sel)]) ?? []);
  document.querySelectorAll('.nudge').forEach((el) => { if (!want.has(el)) el.classList.remove('nudge'); });
  want.forEach((el) => el.classList.add('nudge'));

  pausedEl.classList.toggle('show', paused);
  pauseBtn.textContent = paused ? '▶' : '⏸';
  pauseBtn.classList.toggle('on', paused);
  speedBtn.textContent = `${speed}×`;
}

function viewState(): View {
  return {
    selectedBuilding: mode.kind === 'building' ? mode.id : null,
    selectedDebris: mode.kind === 'debris' ? { x: mode.x, y: mode.y } : null,
    ghost:
      mode.kind === 'place' && mode.x !== null && mode.y !== null
        ? { type: mode.type, x: mode.x, y: mode.y, ok: canPlace(s, mode.type, mode.x, mode.y) }
        : null,
  };
}

// ---------- Main loop ----------

let last = performance.now();
let uiTimer = 0;
let saveTimer = 0;

function frame(now: number): void {
  // Real seconds since the last frame. Capped at 1s so a long freeze doesn't
  // jump the game ahead, and simulated in small steps so slow phones keep correct time.
  const dt = Math.min(1, (now - last) / 1000);
  last = now;
  clock += dt;
  // A squad that has reached its zone starts fighting (also after loading a save mid-fight)
  if (!fight && s.trip?.kind === 'squad' && s.trip.phase === 'out' && s.trip.hours <= 0 && !starting()) startFight();
  if (fight) {
    // In a fight the base's clock stops; the fight runs in seconds
    const z = fight.z;
    if (!paused && !z.result && mode.kind !== 'menu') {
      for (let left = dt * speed; left > 0; left -= 0.05) tickZone(z, Math.min(0.05, left));
    }
    while (z.log.length) toast(z.log.shift()!);
    // Sounds from the fight: panned toward where they happened, quieter off screen
    const half = W / 2 / cam.zoom;
    for (const e of z.sfx) {
      const dx = ((e.x + 0.5) * TILE - cam.x) / half;
      const dy = ((e.y + 0.5) * TILE - cam.y) / (H / 2 / cam.zoom);
      const far = Math.hypot(dx, dy);
      play(e.name, dx * 0.7, far <= 1 ? 1 : Math.max(0.2, 1.6 - far * 0.6));
      if (e.name === 'thunder') lightning();
      // A short buzz on phones for the worst moments
      if (soundOn() && (e.name === 'fall' || e.name === 'break')) navigator.vibrate?.(e.name === 'fall' ? [80, 60, 120] : 60);
    }
    z.sfx.length = 0;
    drawZone(ctx, W, H, z, cam, art, dt, { barricadeMode: fight.barricade || fight.fire || !!fight.charge });
    drawWeather(ctx, z.weather.kind, dt);
  } else {
    // Time stands still while the player is choosing a starting site.
    if (!paused && !starting() && mode.kind !== 'fallen' && mode.kind !== 'event' && mode.kind !== 'attack' && mode.kind !== 'attack-report') {
      for (let left = dt; left > 0; left -= 0.1) tick(s, (Math.min(0.1, left) * speed) / HOUR_SECONDS, toast);
    }
    if (onMap) {
      // Room for the bars; a panel that opens covers the bottom of the map instead of shrinking it
      if (!bottomEl.hidden) mapBottom = H - bottomEl.getBoundingClientRect().top + 6;
      mapTop = statusEl.getBoundingClientRect().bottom + 6;
      mapRight = !sheetEl.hidden && !sheetEl.classList.contains('tall') && W > H ? sheetEl.getBoundingClientRect().width : 0; // the map slides left of the panel
      if (!cityCam.zoom) homeCity(cityCam, mapArea());
      clampCity(cityCam, mapArea());
      fit = cityFit(cityCam, mapArea());
      drawCity(ctx, W, H, s, fit, clock, mode.kind === 'zone' ? mode.id : mode.kind === 'squad' ? mode.zone : mode.kind === 'faction' ? FACTIONS[mode.id].home : null);
    } else {
      if (art) drawPixel(ctx, W, H, s, cam, viewState(), art, dt);
      else drawSimple(ctx, W, H, s, cam, viewState());
      // Thunder over the base now and then in a storm
      if (s.weather.kind === 'storm' && !paused && Math.random() < dt / 15) {
        lightning();
        play('thunder', Math.random() * 1.4 - 0.7, 0.8);
      }
      drawWeather(ctx, s.weather.kind, dt, true); // the rain is drawn in the scene; this adds the lightning
    }
  }
  uiTimer += dt;
  if (uiTimer > 0.2) {
    uiTimer = 0;
    // Wind always, the Hum at night
    const night = fight ? fight.z.night : isNight(s.time);
    // Louder as the Hum grows through the year, and on nights with no moon
    const loud = (0.6 + 0.4 * humLevel(Math.floor(s.time / 24) + 1)) * (darkest(s) ? 1.4 : 1) * (plantOn(s) ? 1.3 : 1);
    setAmbience(fight ? 0.6 : onMap ? 0.4 : 1, night ? (fight ? 0.8 : onMap ? 0.3 : 0.5) * loud : 0);
    renderUI();
  }
  saveTimer += dt;
  if (saveTimer > 10) {
    saveTimer = 0;
    saveNow();
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
// Phones only allow sound after a tap
window.addEventListener('pointerdown', unlockSound);
// In the built game, keep a copy on the phone so it opens offline (not while developing,
// where it would serve stale code, and not in the Android app, which carries its own files)
if (import.meta.env.PROD && 'serviceWorker' in navigator && !('Capacitor' in window)) {
  // The browser's list of loaded files stops at 250 by default, and the art alone is over 300
  performance.setResourceTimingBufferSize?.(2000);
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js');
    // Files loaded before the helper was running: hand it the list once it's ready, and again
    // after the art has loaded
    const keep = () => navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ keep: performance.getEntriesByType('resource').map((r) => r.name) }));
    void keep();
    setTimeout(() => void keep(), 8000);
  });
}
// While you were away (step 27): a game left running runs on for up to half a day in the background
// (a day is a minute, so that's half a minute at 1×), stopping the moment anything needs you, with
// a notification for what's worth one. A paused game, or one with the setting off, waits.
const AWAY_HOURS = 12;
let away: { timer: number; at: number; hours: number; lines: string[] } | null = null;
const needsYou = () => !!s.attack || !!s.event || !!s.stranger || !!s.spyCase || !!s.pickLeader || !!s.kin?.ask || !s.survivors.length || !!endingDue(s);
function awayStep(): void {
  if (!away) return;
  const now = performance.now();
  let hours = Math.min(AWAY_HOURS - away.hours, (Math.min(10, (now - away.at) / 1000) * speed) / HOUR_SECONDS);
  away.at = now;
  const log = (msg: string) => {
    away!.lines.push(msg);
    (s.recent ??= []).push(msg);
    if (s.recent.length > 8) s.recent.shift();
    if (notable(msg)) notify(msg);
  };
  while (hours > 0 && !needsYou()) {
    const step = Math.min(0.04, hours);
    tick(s, step, log);
    away.hours += step;
    hours -= step;
  }
  if (needsYou() || away.hours >= AWAY_HOURS - 1e-6) {
    if (needsYou()) notify(s.attack ? 'The Hollows are coming. You\'re needed at the base.' : 'Someone at the base needs an answer.');
    clearInterval(away.timer);
    away.timer = 0;
    saveNow();
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveNow();
    const running = !paused && !fight && !starting() && (mode.kind === 'none' || mode.kind === 'building' || mode.kind === 'build' || mode.kind === 'zone' || mode.kind === 'survivor');
    if (running && !comfort().stay && !needsYou()) {
      notifyReset();
      away = { timer: 0, at: performance.now(), hours: 0, lines: [] };
      away.timer = window.setInterval(awayStep, 1000);
    }
  } else if (away) {
    awayStep(); // the last of it
    if (away.timer) clearInterval(away.timer);
    if (away.hours >= 1 && away.lines.length) mode = { kind: 'away', lines: away.lines, hours: away.hours, cold: false };
    away = null;
    renderUI();
  }
});
window.addEventListener('pagehide', () => saveNow());

applyComfort(); // bigger text, colour-blind colours, thumb reach (comfort.ts)
resize();
centerOnHq();
const basePan = snappedPan(cam, () => ({ W, H }), clampCamera);
const cityPan: Pan = {
  cam: cityCam,
  scale: () => cityCam.zoom,
  toWorld: (sx, sy) => cityToWorld(cityFit(cityCam, mapArea()), sx, sy),
  clamp: () => clampCity(cityCam, mapArea()),
  wheel: (up) => (up ? 1.2 : 1 / 1.2),
};
const zoomStep = setupInput(canvas, () => (onMap && !fight ? cityPan : basePan), onTap);
renderUI();
requestAnimationFrame(frame);
loadArt().then((a) => {
  art = a;
  if (a) {
    for (const id of Object.keys(SITES) as SiteId[]) siteThumbs[id] = a.hqs[id].toDataURL();
    renderUI();
  }
  if (!a) console.info('Holdfast: pixel art not set up on this computer, using simple graphics. See ART_PLAN.md.');
});

// Handy for testing from the browser console.
(window as unknown as { game: () => GameState; zone: () => ZoneState | undefined }).game = () => s;
(window as unknown as { zone: () => ZoneState | undefined }).zone = () => fight?.z;
