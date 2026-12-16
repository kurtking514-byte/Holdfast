// Builds the HTML for the panels on top of the map. These functions only
// produce text; main.ts puts it on the page and handles the button taps.

import { hollowsNear } from './siege';
import { KITCHEN_SAVE } from './data';
import { strangerText } from './strangers';
import { AMMO_COST_BRASS, BUILDINGS, BuildingId, CHOP_HOURS, CLEAR_HOURS, CONCRETE_FARM_MULT, SCRAP_TRICKLE, RADIO_EASY_UP_TO, RESOURCES, ResourceId, SITES, SKILLS, SiteId, WATCH_HOURS, WATCH_RANGE } from './data';
import {
  Building, Debris, GameState, bedsOf, buildingName, canAfford, costText, mostlyConcrete, rectOf, siteOf, totalBeds,
} from './state';
import { cookedFor, needMult, ammoCost, farmGrowth, buildingRates, isHungry, isThirsty, netRates, thirst, waterCap, waterIn, radioHours, siteKeyBuilding, siteKeyDebris, watchable } from './sim';
import { Z, isNight, newKindsText } from './zones';
import { chargeHtml } from './quarry';
import { marketHtml } from './market';
import { loansHtml } from './loans';
import { kindledHtml, splitHtml } from './kindled';
import { leaderHtml } from './leaders';
import { gangZoneText, gangsHtml } from './gangs';
import { WOLVES, watcherText, wolfChoices } from './wolves';
import { boardHtml } from './bounties';
import { campHtml } from './camps';
import { roadHtml } from './roads';
import { prisonersHtml } from './prisoners';
import { outpostHtml } from './outposts';
import { incomeOf, useHtml } from './uses';
import { sicknessHtml } from './sickness';
import { Ride, rideHtml, ridesHtml, tripHours } from './travel';
import { alarmed, freezerHtml, fuel, fuelBurn, generatorHtml, hasGenerator, shocking } from './power';
import { darkFactionHtml, darkHtml } from './dark';
import { creedHtml, factionCreedText } from './creed';
import { lawsHtml } from './laws';
import { preachFactionButton } from './spread';
import { cityName } from './infamy';
import { HIRE, charterHtml, guardsForHire } from './charter';
import { pitReady } from './pit';
const pitBusy = (s: GameState) => !pitReady(s).length;
import { expectText } from './director';
import { RANKS, TRAITS, XP, fightStats, rankOf } from './traits';
import { W as WB, moodName, moraleTarget } from './wellbeing';
import { FORGEABLE, GEAR, GearId, GearSlot, MAKEABLE, SLOTS, SLOT_NAME, slotItem } from './gear';
import { ZoneState, canLeave } from './zone';
import { AttackReport, PATCH_WOOD, REPAIR_HOURS, TRAP_WOOD, listSides, needsPatch, repairCost, waking } from './siege';
import { CLAIM_COST, CityZone, SITE_POS, LOOT_TEXT, cityZone, incomeText, the } from './city';
import { riverText, routeText, travelHours } from './river';
import { BROADCASTS, noteById } from './story';
import {
  FACTIONS, FACTION_IDS, FactionId, MOOD_COLOR, RELATION_TEXT, tradesPerDay, canTrade, eventChoices, eventText, theyHave,
  heldBy, homeZone, lifeText, moodOf, nameIn, quietLeft, relation, requestReady, requestText, resText, rumoursOf, tradeGet,
  AGE_TEXT,
} from './factions';
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
import { LOOK_PARTS, fullUrl, partColor, partText, portraitUrl } from './people';
import { Draft, FLAG_COLORS, FLAG_COLOR_NAMES, LEAN, SYMBOLS, flagUrl, groupName, heirs, isLeader, lean, leanLine, leaderOf } from './group';
import { noiseText, streetsText } from './hollows';
import { anyHordeKnown, hordeHereText, hordesText } from './hordes';
import { skyText } from './weather';
import { BED_FROM, BED_TO, SECOND_TEAM, Survivor, Trip, clearHours, errandSlot, quartersOf, touches, trips } from './state';
import { STAGE_TEXT, humStage, moonless, takers } from './hum';
import { PLANT, cutCaught, plantDone } from './plant';
import { pastChoices, pastText, pastTitle } from './pasts';
import { DARK_MULT, FIRE_BURN, FIRE_REACH, WOODEN, litAt, rainedOut } from './fire';
import { TREE_WOOD, burningWoods, woodsText } from './woods';
import { nestText, nestsText } from './nests';
import { stashAt } from './talk';
import { leadAt, leadsText, rescueAt, rescueLine } from './leads';
import { partyLine } from './endings';
import { endlessFallenHtml, scoreOf } from './endless';
import { askChoices, askText, askTitle, fallenList, lettersHtml, seekLine, signalHtml, tiesHtml } from './kin';
import { cutOff } from './territory';
import { nameText } from './reputation';
import { SPY, caughtChance, mySpyAt, radioBuilt, spyCaseChoices, spyCaseText, spyCaseTitle, spyTargets } from './spies';
import { seenAgo, shown } from './fog';
import { canFlood, damText, heldLow } from './dam';

const pct = (mult: number) => `${Math.round(Math.abs(mult - 1) * 100)}%`;

const rate = (r: number) => `${r >= 0 ? '+' : ''}${r.toFixed(1)}/h`;
const dot = (color: string) => `<span class="dot" style="background:${color}"></span>`;
const head = (title: string) =>
  `<div class="sheet-head"><b>${title}</b><button class="x" data-action="close" aria-label="Close">✕</button></div>`;

export function clockText(s: GameState): string {
  const day = Math.floor(s.time / 24) + 1;
  const h = Math.floor(s.time % 24);
  const m = Math.floor(((s.time % 1) * 60) / 10) * 10;
  const night = h >= 19 || h < 6;
  // No moon on the darkest nights, when the Hum is loudest
  return `${night ? (moonless(Math.floor((s.time - 12) / 24) + 1) ? '🌑' : '🌙') : '☀️'} Day ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function topBarHtml(s: GameState): string {
  const net = netRates(s);
  const res = RESOURCES.map((r) => {
    const n = net[r.id];
    const cls = n < -0.05 ? 'neg' : n > 0.05 ? 'pos' : '';
    const warn = (r.id === 'food' && isHungry(s)) || (r.id === 'water' && isThirsty(s)) ? ' warn' : '';
    return `<span class="res${warn}" title="${r.name}">${r.icon} ${Math.floor(s.res[r.id])}<small class="${cls}">${rate(n)}</small></span>`;
  }).join('');
  const idle = s.survivors.filter((v) => v.job === null && !v.away).length;
  const burn = fuelBurn(s);
  const fuelTag = fuel(s) > 0 || hasGenerator(s) ? `<span class="res${hasGenerator(s) && fuel(s) <= 0 ? ' warn' : ''}" title="Fuel">⛽ ${Math.floor(fuel(s))}<small class="${burn > 0 ? 'neg' : ''}">${burn > 0 ? rate(-burn) : ''}</small></span>` : '';
  const people = `<span class="res" title="Survivors / beds">👥 ${s.survivors.length}/${totalBeds(s)}<small>${idle} idle</small></span>`;
  return `<div class="clock">${clockText(s)} <small class="sky">${skyText(s)}</small></div><div class="res-row">${res}${fuelTag}${people}</div>`;
}

export function buildMenuHtml(s: GameState): string {
  const cards = Object.values(BUILDINGS)
    .filter((d) => d.buildable)
    .map((d) => {
      const ok = canAfford(s, d.cost);
      return `<button class="card" data-action="pick" data-type="${d.id}" ${ok ? '' : 'disabled'}>
        <span class="swatch" style="background:${d.color}">${d.label}</span>
        <span class="card-body">
          <b>${d.name}</b> <small>${d.w}×${d.h}</small>
          <span class="cost">${costText(d.cost)}</span>
          <span class="desc">${d.desc}</span>
        </span>
      </button>`;
    })
    .join('');
  return `${head('Build')}<div class="cards">${cards}</div>`;
}

/** onConcrete: for a farm at the chosen spot, whether it would sit mostly on concrete. */
export function placeHtml(type: BuildingId, chosen: boolean, ok: boolean, onConcrete = false, sparks = false): string {
  const d = BUILDINGS[type];
  const msg = !chosen
    ? 'Tap the map where you want it.'
    : ok
      ? 'Looks good. Tap elsewhere to move it.'
      : 'Can\'t build there: something is in the way.';
  const ground = chosen && ok && type === 'farm'
    ? onConcrete
      ? `<p class="bad">On concrete: raised beds, ${pct(CONCRETE_FARM_MULT)} less food. Soil is better.</p>`
      : '<p class="good">✓ On soil.</p>'
    : '';
  return `${head(`Place ${d.name} (${d.w}×${d.h})`)}
    <p class="hint">${msg}</p>${ground}${chosen && ok && sparks ? `<p class="bad">⚠ Right next to ${BUILDINGS[type].fire || type === 'firetrap' ? 'a wooden building' : 'a Fire Barrel or a fire trap'}: ${type === 'firetrap' ? 'when the trap goes off, the fire could catch it' : BUILDINGS[type].fire ? 'sparks could set it alight' : 'it could catch fire'}. Leave a tile between them.</p>` : ''}
    <div class="row">
      <button class="btn primary" data-action="place-ok" ${chosen && ok ? '' : 'disabled'}>✓ Build here</button>
      <button class="btn" data-action="close">Cancel</button>
    </div>`;
}

export function buildingHtml(s: GameState, b: Building): string {
  const d = BUILDINGS[b.type];
  let html = head(buildingName(s, b));

  if (!b.built) {
    const builders = s.survivors.filter((v) => v.site === siteKeyBuilding(b)).length;
    const pct = Math.floor((b.progress / d.buildHours) * 100);
    html += `<p>Under construction: <b>${pct}%</b></p>
      <p class="hint">${builders ? `${builders} idle survivor${builders > 1 ? 's are' : ' is'} building it.` : 'Waiting for an idle survivor to come and build it.'}</p>
      <div class="row"><button class="btn danger" data-action="demolish">Cancel (full refund)</button></div>`;
    return html;
  }

  html += `<p class="hint">${b.type === 'hq' ? siteOf(s).hq.desc : d.desc}</p>`;
  if (b.damage) {
    const cost = repairCost(b.type, b.damage);
    html += `<p class="warn">🏚 Damaged ${Math.round(b.damage * 100)}%: works at ${Math.round((1 - b.damage) * 100)}% speed. ${s.res.materials >= cost ? `Idle survivors are mending it (${cost} materials): ${Math.floor(((b.repair ?? 0) / (REPAIR_HOURS * b.damage)) * 100)}% done.` : `Mending it needs ${cost} materials.`}</p>`;
  }
  if (bedsOf(s, b)) {
    const who = s.survivors.filter((v) => quartersOf(s, v) === b);
    const asleep = who.filter((v) => v.sleeping).length;
    html += `<p>🛏 Beds: <b>${who.length}/${bedsOf(s, b)}</b>${who.length ? `: ${who.map((v) => v.name).join(', ')}` : ''}</p>`;
    html += `<p class="hint">Anyone without a night job sleeps in their bed from ${BED_FROM}:00 to ${BED_TO}:00.${asleep ? ` 😴 ${asleep} asleep in here now.` : ''}</p>`;
  }
  if (d.water) {
    const now = waterIn(s);
    html += `<p>💧 Water: <b>${Math.floor(s.res.water)}</b> of ${waterCap(s)} stored. Coming in: <b>${now.toFixed(1)}</b> an hour, everyone drinks <b>${thirst(s).toFixed(1)}</b>.</p>`;
    if (d.water.rain && !now) html += '<p class="hint">Dry today. It fills when it rains (not in winter, when it freezes).</p>';
  }

  if (d.fire) {
    const state = !isNight(s.time) ? 'Cold for now: it\'s lit at dusk (8 pm) and burns until dawn.'
      : rainedOut(s) ? 'Out: the rain put it out.'
      : s.res.wood <= 0 ? 'Out: no wood to burn.'
      : 'Burning.';
    html += `<p>🔥 ${state}</p><p class="hint">🪵 ${Math.floor(s.res.wood)} wood left. Each burning barrel uses ${FIRE_BURN} an hour at night.</p>`;
    const r = rectOf(b);
    const risky = s.buildings.filter((o) => o.built && WOODEN.includes(o.type) && touches(r, rectOf(o)));
    if (risky.length) html += `<p class="hint warn">⚠ Right next to the ${risky.map((o) => BUILDINGS[o.type].name).join(' and ')}: sparks could set ${risky.length > 1 ? 'them' : 'it'} alight. Keep a tile between them.</p>`;
  }
  if (b.type === 'firetrap' && b.built) {
    html += b.spent
      ? `<p class="warn">🔥 Burnt out: it went off in the last attack. Idle hands re-lay it with ${TRAP_WOOD} wood${s.res.wood < TRAP_WOOD ? ': <b>no wood to spare</b>' : ''}.</p>`
      : '<p class="good">🔥 Laid and ready. The first Hollow to step on it sets it off.</p>';
    const r = rectOf(b);
    const risky = s.buildings.filter((o) => o.built && WOODEN.includes(o.type) && touches(r, rectOf(o)));
    if (risky.length) html += `<p class="hint warn">⚠ Right next to the ${risky.map((o) => BUILDINGS[o.type].name).join(' and ')}: when it goes off, the fire could catch ${risky.length > 1 ? 'them' : 'it'}.</p>`;
  }
  if (d.workers > 0 && b.type !== 'hq' && isNight(s.time) && !litAt(s, rectOf(b))) {
    html += `<p class="hint">🌙 Dark out here: they work at ${Math.round(DARK_MULT * 100)}% speed at night. A burning Fire Barrel within ${FIRE_REACH} tiles keeps them going, or a running Generator.</p>`;
  }
  if (d.workers > 0) {
    const slots: string[] = [];
    for (let i = 0; i < d.workers; i++) {
      const v = s.survivors.find((x) => x.id === b.workers[i]);
      if (v) {
        const match = d.skill === v.skill ? ' <span class="good">★ +50%</span>' : '';
        slots.push(`<li class="tap" data-action="survivor" data-id="${v.id}">${dot(SKILLS[v.skill].color)}${v.name}${tags(v, s)} <small>${SKILLS[v.skill].name}</small>${match}</li>`);
      } else {
        slots.push('<li class="empty">Empty job</li>');
      }
    }
    const idle = s.survivors.some((v) => v.job === null && !v.away);
    const full = b.workers.length >= d.workers;
    html += `<ul class="slots">${slots.join('')}</ul>
      <div class="row">
        <button class="btn primary" data-action="add-worker" ${full || !idle ? 'disabled' : ''}>＋ Add worker</button>
        <button class="btn" data-action="remove-worker" ${b.workers.length ? '' : 'disabled'}>− Remove</button>
      </div>`;
    if (!idle && !full) html += '<p class="hint">No idle survivors. Free someone up, or find more with a Radio Tower.</p>';
    if (d.skill) html += `<p class="hint">Best worker: ${dot(SKILLS[d.skill].color)}${SKILLS[d.skill].name} (+50%)</p>`;
  }

  if (d.cooks && b.built) {
    const fed = Math.min(s.survivors.length, Math.round(cookedFor(s)));
    html += `<p>Cooking for <b>${fed} of ${s.survivors.length}</b> people${b.workers.length ? '' : ' (no cook)'}: they eat ${Math.round(KITCHEN_SAVE * 100)}% less.</p>`;
  }
  if (d.produces) {
    const r = buildingRates(s, b);
    const out = RESOURCES.find((x) => x.id === d.produces!.res)!;
    let line = `Making <b>${r.out.toFixed(1)} ${out.name.toLowerCase()}</b>/hour`;
    if (d.consumes) {
      const inp = RESOURCES.find((x) => x.id === d.consumes!.res)!;
      line += `, using ${r.inp.toFixed(1)} ${inp.name.toLowerCase()}/hour`;
    }
    html += `<p>${line}</p>`;
    if (isHungry(s) || isThirsty(s)) html += `<p class="bad">No ${isHungry(s) ? (isThirsty(s) ? 'food or water' : 'food') : 'water'}: working at ${Math.round(needMult(s) * 100)}% speed, and slowing.</p>`;
  }

  if (d.bonus) {
    html += hasBonusLine(buildingRates(s, b).bonus, d.bonus.text);
  }

  if (b.type === 'workshop' && b.built) {
    html += s.scrap > 0
      ? `<p>Scrap round the base: <b>${Math.ceil(s.scrap)}</b> left to salvage.</p>`
      : `<p class="bad">The scrap round the base is picked clean: ranging further for it, ${pct(SCRAP_TRICKLE)} slower. Trips into town bring more.</p>`;
  }
  if (b.type === 'armory' && b.built) {
    const brass = Math.floor(s.brass);
    html += `<p>${ammoCost(s)} materials a round. Spent cases to reload: <b>${brass}</b>${brass ? ` (${AMMO_COST_BRASS} materials each)` : '. They\'re picked up after a fight at the fence.'}</p>`;
  }
  if (b.type === 'farm') {
    if (b.built && farmGrowth(b) < 1) html += `<p class="hint">🌱 A new farm: the crop is coming in, ${Math.round(farmGrowth(b) * 100)}% of a full harvest so far.</p>`;
    if (siteOf(s).farmMult > 1) html += `<p class="good">✓ Rich soil: +${pct(siteOf(s).farmMult)}</p>`;
    if (mostlyConcrete(s, rectOf(b))) html += `<p class="bad">On concrete (raised beds): −${pct(CONCRETE_FARM_MULT)}</p>`;
  }

  if (d.recruit) {
    const free = totalBeds(s) > s.survivors.length;
    let status: string;
    if (!b.workers.length) status = 'Needs an operator to call for survivors.';
    else if (!free) status = '<span class="bad">No free beds. Build a Shelter.</span>';
    else status = `Next survivor: <b>${Math.floor((s.radioTimer / radioHours(s)) * 100)}%</b>${s.survivors.length > RADIO_EASY_UP_TO ? ' <span class="hint">(fewer people answer now: the more of you there are, the longer it takes)</span>' : ''}`;
    html += `<p>${status}</p>`;
  }

  if (b.type === 'workshop' && b.built) html += makeHtml(s, b) + ridesHtml(s, b.workers.length > 0, b.workers.some((id) => s.survivors.find((v) => v.id === id)?.skill === 'mechanic'));
  if (b.type === 'gunsmith' && b.built) html += forgeHtml(s, b);
  if (b.type === 'generator' && b.built) html += generatorHtml(s);
  if (b.type === 'freezer' && b.built) html += freezerHtml(s);
  if (d.trains) html += `<p>${b.workers.length ? `Training: <b>${b.workers.length}</b> ${b.workers.length > 1 ? 'people' : 'person'}, gaining experience 3× as fast.` : 'Nobody is training.'}</p>`;
  if (d.watches) {
    const left = watchable(s);
    const status = !b.workers.length ? 'Needs a lookout.'
      : left.length ? `Counting the Hollows at ${the(left[0].name)}: <b>${Math.floor((s.watch / WATCH_HOURS) * 100)}%</b>`
      : 'Every zone in sight has been counted. Their numbers stay up to date.';
    html += `<p>🔭 ${status}</p><p class="hint">Sees zones within ${WATCH_RANGE} map squares of your base. Zones a faction holds can't be seen into.</p>`;
  }

  if (b.type === 'hq') {
    const list = s.survivors
      .map((v) => {
        const job = v.job !== null ? BUILDINGS[s.buildings.find((x) => x.id === v.job)!.type].name : v.site ? 'Building' : 'Idle';
        const where = v.away ? 'Out on a trip' : job;
        return `<li class="tap" data-action="survivor" data-id="${v.id}">${dot(SKILLS[v.skill].color)}${v.name}${tags(v, s)} <small>${SKILLS[v.skill].name}</small><span class="job">${where}</span></li>`;
      })
      .join('');
    html += fenceHtml(s);
    html += `<p><b>Survivors</b> <small class="hint">(tap someone to see who they are)</small></p><ul class="slots">${list}</ul>`;
  } else {
    html += signalHtml(s, b); // fire signals from the Watchtower (kin.ts)
    if (b.type === 'memorial') html += `<p class="hint">${s.graves?.length ? 'People stop here on the way past. Everyone\'s morale is a little higher for it.' : 'No names on it yet.'}</p>${fallenList(s)}`;
    html += `<div class="row"><button class="btn danger" data-action="demolish">Tear down (get back 50%)</button></div>`;
  }
  return html;
}

/** The fence, the gaps in it, and who's keeping watch: what stands between the base and the night. */
function fenceHtml(s: GameState): string {
  const open = s.gaps.filter(needsPatch).length;
  const boarded = s.gaps.length - open;
  const w = waking(s);
  const pits = s.buildings.filter((b) => b.built && b.type === 'pit').length;
  const traps = s.buildings.filter((b) => b.built && b.type === 'firetrap');
  const spent = traps.filter((b) => b.spent).length;
  const fence = open
    ? `<p class="warn">🚧 The fence has <b>${open}</b> gap${open === 1 ? '' : 's'}${boarded ? ` (${boarded} boarded up)` : ''}. Idle hands board them up, ${PATCH_WOOD} wood each${s.res.wood < PATCH_WOOD ? ': <b>no wood to spare</b>' : ''}.</p>`
    : `<p class="good">🚧 Every gap in the fence is boarded up. The boards will hold a while, then give.</p>`;
  const wake = w.watch.length ? `🌙 On night watch: ${w.watch.join(', ')}.`
    : alarmed(s) ? '🚨 Nobody on watch, but the alarms will have everyone up in a second or two.'
    : s.buildings.some((b) => b.built && b.type === 'bells') ? '🔔 Nobody on watch, but the Bell Line will wake everyone fast.'
    : '😴 Nobody on watch and no Bell Line: an attack in the night catches everyone in bed asleep. Tap someone to put them on watch.';
  const trapText = traps.length ? ` ${traps.length} fire trap${traps.length === 1 ? '' : 's'}${spent ? ` (${spent} burnt out)` : ''}.` : '';
  const live = shocking(s) ? ' ⚡ The fence is live.' : '';
  return `${fence}<p class="hint">${wake}${live}${pits ? ` ${pits} spike pit${pits === 1 ? '' : 's'} dug.` : ''}${trapText}</p>`;
}

function hasBonusLine(active: boolean, text: string): string {
  return active ? `<p class="good">✓ ${text}</p>` : `<p class="hint">Tip: ${text}</p>`;
}

export function debrisHtml(s: GameState, deb: Debris): string {
  let html = head(deb.tree ? 'Tree' : 'Rubble');
  html += deb.tree
    ? `<p class="hint">An idle survivor can cut it down in about ${CHOP_HOURS} hours for ${TREE_WOOD} 🪵 wood. Trees block building, but they're cover too, and only a few come back each spring and summer.</p>`
    : `<p class="hint">Blocks building. Idle survivors can clear it in about ${CLEAR_HOURS} hours, and you get ${siteOf(s).clearReward} materials back.</p>`;
  if (deb.marked) {
    const working = s.survivors.some((v) => v.site === siteKeyDebris(deb.x, deb.y));
    html += `<p>${deb.tree ? 'Chopping' : 'Clearing'}: <b>${Math.floor((deb.progress / clearHours(deb)) * 100)}%</b> ${working ? '' : '<span class="hint">(waiting for an idle survivor)</span>'}</p>
      <div class="row"><button class="btn" data-action="unclear">Stop ${deb.tree ? 'chopping' : 'clearing'}</button></div>`;
  } else {
    html += `<div class="row"><button class="btn primary" data-action="clear">${deb.tree ? '🪓 Cut it down' : '⛏ Clear rubble'}</button></div>`;
  }
  return html;
}

/** The starting-site picker. thumbs: pictures of each site's main building, when the art is loaded. */
export function siteHtml(thumbs: Partial<Record<SiteId, string>>, canClose: boolean): string {
  const list = (cls: string, items: string[]) => (items.length ? `<ul class="${cls}">${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');
  const cards = Object.values(SITES)
    .map((site) => {
      const pic = thumbs[site.id] ? `<img class="site-thumb" src="${thumbs[site.id]}" alt="">` : '<span class="site-thumb"></span>';
      return `<button class="site-card" data-action="pick-site" data-site="${site.id}">
        ${pic}
        <span class="site-body">
          <span class="site-title"><b>${site.name}</b><span class="tag ${site.difficulty.toLowerCase()}">${site.difficulty}</span></span>
          <span class="desc">${site.tagline}</span>
          ${list('pros', site.pros)}${list('cons', site.cons)}
          <span class="later-head">When the undead come</span>${list('later', site.later)}
        </span>
      </button>`;
    })
    .join('');
  const title = canClose ? head('Choose a new holdout') : '<div class="sheet-head"><b>Choose your holdout</b></div>';
  return `${title}<p class="hint">The world has ended. Where will your survivors make their stand? Each place plays differently.</p>
    <div class="row"><button class="btn" data-action="make-back">← Your leader and group</button></div>
    <div class="sites">${cards}</div>`;
}

/** Shown when nobody is left at the base: the game is lost. */
export function fallenHtml(s: GameState): string {
  const days = Math.floor(s.time / 24) + 1;
  return `<div class="sheet-head"><b>Your base has fallen</b></div>
    <p class="hint">Nobody is left. Your survivors held out for ${days} day${days === 1 ? '' : 's'} before the last of them was gone.</p>
    ${endlessFallenHtml(s)}
    <div class="row"><button class="btn primary" data-action="start-over">Start again</button></div>`;
}

export function menuHtml(sound = true, guideOff = false, more = '', after = '', goalsOff = false): string {
  return `${head('Menu')}
    <div class="help">
      <p><b>How to play</b></p>
      <ul>
        <li>Tap <b>Build</b>, pick a building, tap the map, then <b>Build here</b>.</li>
        <li><b>Idle</b> survivors build new buildings and clear rubble on their own.</li>
        <li>Tap a finished building and <b>Add worker</b> to make it produce.</li>
        <li>Each survivor eats 6 food a day. With no food, everyone slows down, and people leave.</li>
        <li>Matching skills work 50% better. Some buildings get a bonus next to others.</li>
        <li><b>Map</b> shows the town. Tap a zone to <b>scout</b> it (one survivor, no fight) or <b>send a squad</b> of up to 4. They travel while the base keeps working.</li>
        <li>Zones remember: the undead you kill stay dead and searched crates stay empty. Clear a zone, then <b>claim</b> it to get supplies from it every day.</li>
        <li>In a fight: tap a survivor (or <b>All</b>), then tap the ground to move, a shambler to attack, a door to open or close it, a crate or shelf to search it.</li>
        <li>Shamblers follow noise. <b>Quiet</b> means knives only; <b>Loud</b> means guns, which every shambler nearby hears.</li>
        <li>Drag to move the map, pinch to zoom. ⏸ pauses the game, and you can give orders while paused.</li>
      </ul>
    </div>
    <div class="row">
      <button class="btn" data-action="journal">📓 Journal</button>
      <button class="btn" data-action="messages">📜 Messages</button>
      <button class="btn" data-action="town">🏘 The town</button>
      ${guideOff ? '<button class="btn" data-action="replay-tutorial">🧭 Show the guide again</button>' : ''}
      ${guideOff ? `<button class="btn" data-action="goals">🎯 What now</button>${goalsOff ? '<button class="btn" data-action="goals-on">🎯 Show the goals card</button>' : ''}` : ''}
      <button class="btn" data-action="sound">${sound ? '🔊 Sound on' : '🔇 Sound off'}</button>
      <button class="btn danger" data-action="new-game">Start a new game</button>
      ${more}
      <button class="btn" data-action="close">Back</button>
    </div>${after}`;
}

// ---------- The city map ----------

const face = (v: { look: Survivor['look']; skill: Survivor['skill'] }) => `<img class="face" src="${portraitUrl(v.look, v.skill)}" alt="">`;

/** A survivor's rank mark and trait icon, to put after their name. */
function tags(v: Survivor, s: GameState): string {
  const r = RANKS[rankOf(v.xp)];
  const chief = isLeader(s, v) ? ` <span class="chief" title="Leads ${groupName(s)}">★</span>` : '';
  const worry = `${v.infected > 0 ? ' <span title="Bitten">🦠</span>' : ''}${v.injury >= 1 ? ' <span title="Hurt">🩹</span>' : ''}${(v.sick ?? 0) > 0 ? ' <span title="Fever">🤒</span>' : ''}${v.morale < WB.LOW ? ' <span title="Unhappy">😟</span>' : ''}${v.watch ? ' <span title="On night watch">🌙</span>' : ''}${v.tired ? ' <span title="Tired">🥱</span>' : ''}${v.hum !== undefined ? ' <span title="Hears the Hum">🎧</span>' : ''}`;
  return `${chief}${r.icon ? ` <span class="rank" title="${r.name}">${r.icon}</span>` : ''} <span class="trait" title="${TRAITS[v.trait].name}">${TRAITS[v.trait].icon}</span>${worry}`;
}

/** Health, any bite, and morale with its reasons, for the survivor card. */
function healthHtml(s: GameState, v: Survivor, maxHp: number): string {
  const hp = Math.max(1, Math.round(maxHp - v.injury));
  const clinic = s.buildings.some((b) => b.built && b.type === 'clinic' && b.workers.length);
  let html = `<p>❤ Health in a fight: <b>${hp}/${maxHp}</b>${v.injury >= 1 ? ` <small class="hint">(hurt: heals with rest${clinic ? ', faster at the Clinic' : '; a Clinic heals faster'})</small>` : ''}</p>`;
  if (v.infected > 0) {
    const h = Math.ceil(v.infected);
    const cure = v.cure > 0 ? ` The Clinic is cleaning it: ${Math.floor((v.cure / WB.CURE_HOURS) * 100)}%.` : '';
    html += `<p class="bad">🦠 <b>Bitten.</b> ${h} hour${h > 1 ? 's' : ''} until they turn.${cure}${clinic ? '' : ' Only a staffed Clinic can save them.'}</p>
      <div class="row"><button class="btn danger" data-action="let-go" data-id="${v.id}">Let them go</button></div>
      <p class="hint">Letting them walk out now spares everyone from watching them turn. It still hurts morale, but much less.</p>`;
  }
  const stage = humStage(v);
  if (stage) {
    const days = Math.floor(v.hum! / 24);
    const to = takers(s);
    html += `<p class="${stage === 'far' ? 'bad' : 'warn'}">🎧 <b>Hears the Hum</b>${days ? ` (${days} day${days > 1 ? 's' : ''})` : ''}. ${STAGE_TEXT[stage]}</p>
      <p class="hint">They hear what the Hollows hear: crawlers in a fight, a horde coming, the Hollows gathering at dusk. Nothing is known to stop it, and it's worse on nights with no moon. When it takes them, a night watch sees them go; with nobody awake, they turn in their bed.</p>
      ${to.length && !v.away ? `<div class="row">${to.map((id) => `<button class="btn" data-action="hum-give" data-id="${v.id}" data-to="${id}">${id === 'mercy' ? 'Hand to Mercy Ward' : 'Give to the Choir'}</button>`).join('')}</div>
      <p class="hint">${to.includes('mercy') ? 'Mercy Ward locks them in Ward 3 for its cure research, and tells you what it learns. ' : ''}${to.includes('choir') ? 'The Choir calls them chosen and keeps them. ' : ''}Either way they'd like you more, and everyone here feels it.</p>` : `<p class="hint">${v.away ? '' : 'Mercy Ward or the Choir would take them, once you know them.'}</p>`}`;
  }
  const spyTo = spyTargets(s, v);
  if (spyTo.length) {
    html += `<div class="row">${spyTo.map((id) => `<button class="btn" data-action="spy-send" data-id="${v.id}" data-faction="${id}">🕵 Send to live with ${nameIn(id)}</button>`).join('')}</div>
      <p class="hint">As your spy: they'd live there as one of them and call in by radio every ${v.skill === 'scout' ? SPY.REPORT_SCOUT : SPY.REPORT_DAYS} days${radioBuilt(s) ? '' : ' (you need a Radio Tower to hear them)'}. ${v.skill === 'scout' ? 'A Scout is hard to catch.' : 'A Scout would be harder to catch.'}</p>`;
  }
  const { target, why } = moraleTarget(s, v);
  const m = Math.round(v.morale);
  const trend = target > m + 2 ? ' ↑' : target < m - 2 ? ' ↓' : '';
  html += `<p>🙂 Morale: <b>${moodName(v.morale)}</b> (${m}${trend})</p>
    <div class="xpbar mood"><i style="width:${m}%"></i></div>
    <p class="hint">${why.length ? `Heading for ${Math.round(target)}: ${why.join(', ')}.` : `Heading for ${Math.round(target)}.`} Below ${WB.LOW} they work slower and may panic in a fight; below ${WB.BREAKING} for a day, they leave. Above ${WB.HIGH}, they work a little faster.</p>`;
  return html;
}

/** One survivor's card: who they are, what they're good at, and how far along they are. */
export function survivorHtml(s: GameState, v: Survivor): string {
  const sk = SKILLS[v.skill];
  const tr = TRAITS[v.trait];
  const r = rankOf(v.xp);
  const next = RANKS[r + 1];
  const bar = next
    ? `<div class="xpbar"><i style="width:${Math.round(((v.xp - RANKS[r].at) / (next.at - RANKS[r].at)) * 100)}%"></i></div>
       <p class="hint">${Math.floor(v.xp)} / ${next.at} experience to ${next.icon} ${next.name}. They learn from working a job that suits them (about ${Math.round(XP.JOB_MATCHED * 24 * 10) / 10} a day), from other work more slowly, and most from fights: ${XP.FIGHT} for coming home, plus ${XP.KILL} for each kill.</p>`
    : '<p class="hint">As good as they get.</p>';
  const job = v.away ? 'Out on a trip' : v.job !== null ? `Works at the ${buildingName(s, s.buildings.find((b) => b.id === v.job)!)}` : v.site ? 'Building' : 'Idle';
  const st = fightStats(v.skill, v.trait, v.xp, v.look);
  const rankLine = r ? `<p>${RANKS[r].icon} <b>${RANKS[r].name}</b>: works ${r === 2 ? '25' : '10'}% faster, +${r} health in fights, and shoots ${r * 4}% straighter.</p>` : '<p><b>Rookie</b></p>';
  return `${head(v.name)}
    <div class="who"><img class="portrait" src="${portraitUrl(v.look, v.skill)}" alt="">
      <div><p>${dot(sk.color)}<b>${sk.name}</b><br><small class="hint">${sk.desc}</small></p>
      <p>${tr.icon} <b>${tr.name}</b>${tr.flaw ? ' <small class="bad">(a flaw)</small>' : ''}<br><small class="hint">${tr.desc}</small></p></div></div>
    ${isLeader(s, v) ? `<p class="good">★ <b>Leads ${groupName(s)}.</b> <small class="hint">The group ${lean(s).text}. Everyone here takes it hard if they die, and you'd pick who leads next.</small></p>` : ''}
    ${tiesHtml(s, v)}
    ${rankLine}${bar}
    ${healthHtml(s, v, st.maxHp)}
    ${gearHtml(s, v)}
    <p class="hint">${job}</p>
    ${watchHtml(v)}
    <div class="row"><button class="btn" data-action="survivor-back">Back</button></div>`;
}

/** Night watch: on or off, and what it costs. */
function watchHtml(v: Survivor): string {
  const owl = v.trait === 'nightowl';
  const cost = owl ? 'A night owl: it doesn\'t tire them.' : `Tired the next day: works ${Math.round((1 - 0.7) * 100)}% slower until about 4 pm.`;
  const now = v.tired ? `<p class="warn">🥱 Tired after the night on watch: ${Math.ceil(v.tired)} hours to go.</p>` : '';
  return `${now}<p>🌙 <b>Night watch</b>: ${v.watch ? 'on. Awake all night, so the Hollows can\'t catch the base asleep.' : 'off.'} <small class="hint">${cost}</small></p>
    <div class="row"><button class="btn${v.watch ? '' : ' primary'}" data-action="watch">${v.watch ? 'Take them off watch' : 'Put them on night watch'}</button></div>`;
}

/** The gear section of a survivor's card: one row per slot. */
function gearHtml(s: GameState, v: Survivor): string {
  const rows = SLOTS.map((slot) => {
    const g = slotItem(v.look, slot);
    const spare = s.gear.some((x) => GEAR[x].slot === slot);
    const can = !v.away && (spare || (g && slot !== 'melee' && g !== 'pistol'));
    const what = g ? `${GEAR[g].icon} <b>${GEAR[g].name}</b> <small class="hint">${GEAR[g].desc}</small>` : '<small class="hint">nothing</small>';
    return `<li><span class="slot-name">${SLOT_NAME[slot]}</span><span class="slot-what">${what}</span>
      ${can ? `<button class="btn small" data-action="gear-slot" data-slot="${slot}">Change</button>` : ''}</li>`;
  }).join('');
  return `<p><b>Gear</b>${v.away ? ' <small class="hint">(they can change gear once home)</small>' : ''}</p><ul class="slots gear">${rows}</ul>`;
}

/** Choosing what goes in one slot, from the stash. */
export function gearPickHtml(s: GameState, v: Survivor, slot: GearSlot): string {
  const now = slotItem(v.look, slot);
  const counts = new Map<GearId, number>();
  for (const g of s.gear) if (GEAR[g].slot === slot) counts.set(g, (counts.get(g) ?? 0) + 1);
  const rows = [...counts.entries()].map(([g, n]) => `<li><span class="slot-what">${GEAR[g].icon} <b>${GEAR[g].name}</b>${n > 1 ? ` ×${n}` : ''} <small class="hint">${GEAR[g].desc}</small></span>
      <button class="btn small primary" data-action="equip" data-gear="${g}">Put on</button></li>`).join('');
  const off = now && slot !== 'melee' && now !== 'pistol'
    ? `<div class="row"><button class="btn" data-action="unequip">Take off the ${GEAR[now].name.toLowerCase()}</button></div>` : '';
  return `${head(`${v.name}: ${SLOT_NAME[slot].toLowerCase()}`)}
    <p>Now: ${now ? `${GEAR[now].icon} <b>${GEAR[now].name}</b>` : 'nothing'}</p>
    ${rows ? `<ul class="slots gear">${rows}</ul>` : '<p class="hint">Nothing for this slot in the stash. Search crates in zones, or make something at a staffed Workshop.</p>'}
    ${off}
    <div class="row"><button class="btn" data-action="gear-back">Back</button></div>`;
}

/** The Workshop's list of gear it can make. */
function makeHtml(s: GameState, b: Building): string {
  const staffed = b.workers.length > 0;
  const rows = MAKEABLE.map((g) => `<li><span class="slot-what">${GEAR[g].icon} <b>${GEAR[g].name}</b> <small class="hint">${GEAR[g].desc}</small></span>
      <button class="btn small" data-action="make-gear" data-gear="${g}" ${staffed && s.res.materials >= GEAR[g].make! ? '' : 'disabled'}>🔩 ${GEAR[g].make}</button></li>`).join('');
  const stash = s.gear.length ? s.gear.map((g) => GEAR[g].icon).join(' ') : 'empty';
  return `<p><b>Make gear</b> <small class="hint">${staffed ? '(goes to the stash)' : '(needs a worker)'}</small></p><ul class="slots gear">${rows}</ul>
    <p class="hint">Stash: ${stash}. Tap someone in the Barn to put gear on them.</p>`;
}

/** The Gunsmith's list of guns it can make. */
function forgeHtml(s: GameState, b: Building): string {
  const staffed = b.workers.length > 0;
  const rows = FORGEABLE.map((g) => {
    const c = GEAR[g].forge!;
    const ok = staffed && s.res.materials >= c.materials && s.res.ammo >= c.ammo;
    return `<li><span class="slot-what">${GEAR[g].icon} <b>${GEAR[g].name}</b> <small class="hint">${GEAR[g].desc}</small></span>
      <button class="btn small" data-action="make-gear" data-gear="${g}" ${ok ? '' : 'disabled'}>🔩 ${c.materials} 🎯 ${c.ammo}</button></li>`;
  }).join('');
  return `<p><b>Make guns</b> <small class="hint">${staffed ? '(goes to the stash)' : '(needs a worker)'}</small></p><ul class="slots gear">${rows}</ul>
    <p class="hint">Tap someone in the Barn to give them a gun from the stash.</p>`;
}

/** Where the trip is, in a few words, or '' when nobody is out. */
export function tripText(s: GameState): string {
  return trips(s).map((t) => tripLine(t)).join(' · ');
}

function tripLine(t: Trip): string {
  const z = cityZone(t.zone);
  const h = Math.ceil(t.hours);
  if (t.kind === 'scout') return `🧭 Scouting ${the(z?.name ?? '')}: back in ${h}h`;
  if (t.kind === 'cut') return t.phase === 'out' ? `⚡ On the way to cut the Grid's north feeder: ${h}h` : `⚡ Coming home from the power plant: ${h}h`;
  if (t.kind === 'lure') return t.phase === 'out' ? `📢 On the way to make a racket at ${the(z?.name ?? '')}: ${h}h` : `📢 Running home from ${the(z?.name ?? '')}: ${h}h`;
  if (t.phase === 'out') return h > 0 ? `🧭 Squad on the way to ${the(z?.name ?? '')}: ${h}h` : `⚔ Squad at ${the(z?.name ?? '')}`;
  return `🧭 Squad coming home from ${the(z?.name ?? '')}: ${h}h`;
}

/** The bottom bar at the base and on the map. */
export function bottomBarHtml(s: GameState, onMap: boolean): string {
  const trip = [tripText(s), rescueLine(s), seekLine(s), partyLine(s)].filter(Boolean).join(' · ') || (s.quiet ? '🤫 Keeping quiet: fires out, no trips' : '');
  const status = trip ? `<div class="trip">${trip}</div>` : '';
  const met = FACTION_IDS.some((id) => s.factions[id].met);
  const endless = s.endless ? `<button class="btn big" data-action="endless">♾ ${scoreOf(s).total}</button>` : '';
  const quiet = s.quiet || anyHordeKnown(s) ? `<button class="btn big" data-action="quiet">${s.quiet ? '🔥 Light the fires' : '🤫 Go quiet'}</button>` : '';
  return onMap
    ? `${status}<button class="btn primary big" data-action="open-base">🏠 Base</button><button class="btn zoom" data-action="zoom-out" title="Zoom out (−)">−</button><button class="btn zoom" data-action="zoom-in" title="Zoom in (+)">+</button>${quiet}${met ? '<button class="btn big" data-action="contacts">👥 Contacts</button>' : ''}<button class="btn big" data-action="journal">📓 Journal</button>${s.endless ? endless : '<button class="btn big" data-action="town">🏘 Town</button>'}`
    : `${status}<button class="btn primary big" data-action="open-build">🔨 Build</button><button class="btn big" data-action="open-map">🗺 Map</button>${endless}`;
}

const skulls = (n: number) => '☠'.repeat(n);

/** A zone's panel on the map. */
export function zoneHtml(s: GameState, z: CityZone): string {
  const r = s.city[z.id];
  const hours = travelHours(s, z);
  const busy = !!s.trip; // the squad is out
  const errandBusy = !errandSlot(s); // and nobody free to scout or lure (a second team once you have the people: step 24d)
  const homeIdle = s.survivors.filter((v) => !v.away);
  const there = trips(s).some((t) => t.zone === z.id);
  let state: string;
  const ago = seenAgo(s, z);
  const v = shown(s, z); // what you last saw there: it may be out of date (fog.ts)
  const holder = v.holder as FactionId | null | undefined;
  const knownHolder = holder && s.factions[holder].met;
  if (holder) state = knownHolder
    ? `<p>${FACTIONS[holder].icon} <b>Held by ${nameIn(holder)}</b> (${moodBadge(s.factions[holder].score)}). They cleared out the Hollows and moved in${r.guards ? `: ${r.guards < 3 ? 'only a couple of them' : r.guards < 5 ? 'three or four of them' : 'five or more of them'} keep watch` : ''}. You can't claim it while they hold it.</p>`
    : '<p>⚑ <b>Someone is here.</b> The Hollows are gone, and somebody has barricaded the doors. Scout it to see who.</p>';
  else if (r.claimed) state = `<p class="good">⚑ Claimed. ${Object.keys(incomeOf(s, z)).length ? `Sends home ${incomeText(incomeOf(s, z))}` : 'Sends nothing home'}.${z.perk ? ` ${z.perk}` : ''}</p>${cutOff(s, z.id) ? '<p class="warn">Cut off from the rest of your land: half of what it sends is lost on the way. Claim the places between to join it up.</p>' : ''}`;
  else if (v.undead === 0) state = `<p class="good">✓ Cleared. No undead left, for now.</p>`;
  else if (r.scouted) state = `<p>⚠ Danger ${skulls(z.danger)} · <b>${v.undead}</b> undead inside<br>🎒 ${LOOT_TEXT[z.loot]}</p>`;
  else state = `<p>⚠ Danger: ? <small class="hint">(not scouted)</small><br>🎒 Might hold: ${z.guess}</p>`;
  const searched = r.picked && r.scouted && !r.claimed ? `<p class="hint">🕳 Someone has been through here before you: about half the crates and shelves are already empty.</p>`
    : r.searched.length && !r.picked ? `<p class="hint">${r.searched.length} crates and shelves already searched.</p>` : '';
  const kinds = v.undead > 0 ? newKindsText(Math.floor(s.time / 24) + 1, z.danger) : '';
  const learned = v.undead > 0 && !holder ? expectText(s, isNight(s.time + hours)) : '';
  const noisy = noiseText(s, z.id);
  const coming = hordeHereText(s, z.id);
  const nest = nestText(s, z.id);
  const hidden = stashAt(s, z.id);
  const lead = leadAt(s, z.id); // a note said something was hidden here (leads.ts)
  const trapped = rescueAt(s, z.id);
  const fire = (hidden ? `<p class="good">🗺 ${hidden.who} said there's something hidden here: ${hidden.where}. A squad or a scout who comes here brings it home.</p>` : '')
    + (lead ? `<p class="good">🗺 ${lead.who} says something was hidden here: ${lead.where}. A squad or a scout who comes here looks for it.</p>` : '')
    + (trapped ? `<p class="warn">${trapped}</p>` : '') + (burningWoods(s, z.id) ? '<p class="bad">🔥 A wildfire is burning all round it. Nobody can get in or out until it burns out.</p>' : '');
  const watch = fire + (nest ? `<p class="bad">☣ ${nest}</p>` : '') + (coming ? `<p class="bad">🧟 ${coming}</p>` : '') + (kinds ? `<p class="hint">👁 By now, ${kinds} may be among them.</p>` : '') + (learned ? `<p class="hint warn">🧠 They've learned how you fight. ${learned}</p>` : '')
    + (noisy && !r.claimed ? `<p class="hint warn">🔊 ${noisy}</p>` : '')
    + (z.woods && (r.scouted || r.claimed) ? `<p class="hint">🌲 ${woodsText(s)} Everyone cuts here, the factions too.</p>` : '')
    + (z.id === 'dam' && r.claimed ? `<p>🌊 ${damText(s)}</p><div class="row"><button class="btn" data-action="dam-low">${heldLow(s) ? '🌊 Let the river run' : '🌊 Hold the water low'}</button><button class="btn" data-action="dam-open" ${canFlood(s) ? '' : 'disabled'}>💥 Open the sluices</button></div><p class="hint">Opening the sluices floods the low town for three days: most of the Hollows by the river are swept away, but so are the stores of anyone living there, and they'll know it was you.</p>` : '');
  const claimRow = !r.claimed && !holder && v.undead === 0 && (v.nest || r.nest)
    ? '<p class="hint">The nest is still here. Burn it before you can claim the place, or the Hollows will be back by morning.</p>'
    : !r.claimed && !holder && v.undead === 0
    ? `<p class="hint">Claim it to get ${incomeText(z.income)}.${z.perk ? ` ${z.perk}` : ''} Unclaimed zones fill up with undead again.</p>
       <div class="row"><button class="btn primary" data-action="claim" data-zone="${z.id}" ${s.res.materials >= CLAIM_COST ? '' : 'disabled'}>⚑ Claim (${CLAIM_COST} 🔩)</button></div>`
    : '';
  const why = busy || errandBusy ? `<p class="hint">${there ? 'Your people are on this trip now.' : errandBusy ? (s.survivors.length >= SECOND_TEAM ? 'Both teams are out.' : `Someone is already out. With ${SECOND_TEAM} people, a second team could scout while a squad is out.`) : 'The squad is out, but a second team can still scout or lure.'}</p>`
    : s.quiet ? '<p class="hint">🤫 The base is keeping quiet: nobody goes out. Light the fires again to send a trip.</p>'
    : holder ? `<p class="hint">⚔ They will fight back from cover, and their gunfire draws Hollows. If they see you, ${knownHolder ? nameIn(holder) : 'whoever they are'} will hate you for it. Drive them all out or down, and the zone is free to claim.</p>` : '';
  const canScout = holder ? !knownHolder : !r.scouted && v.undead > 0;
  const cut = burningWoods(s, z.id);
  const scoutOk = !errandBusy && !s.quiet && !cut && canScout && homeIdle.length > 0;
  const squadOk = !busy && !s.quiet && !cut && homeIdle.length > 0 && (!r.claimed || v.undead > 0 || !!holder || !!(v.nest || r.nest));
  return `${head(z.name)}
    <p class="hint">${z.desc}</p>
    ${state}${gangZoneText(s, z.id)}${watcherText(s, z.id)}${campHtml(s, z.id)}${useHtml(s, z)}${outpostHtml(s, z.id)}${searched}${watch}
    ${ago ? `<p class="hint">👁 What you know of it was ${ago}. It may have changed since.</p>` : ''}
    <p class="hint">🚶 ${hours} hour${hours > 1 ? 's' : ''} away, each way.${routeText(s, z)}</p>
    ${claimRow}${why}${r.claimed ? '' : lureHint(s)}
    <div class="row">
      ${!canScout ? '' : `<button class="btn" data-action="scout" data-zone="${z.id}" ${scoutOk ? '' : 'disabled'}>🔭 Scout</button>`}
      ${r.claimed ? '' : `<button class="btn${r.undead > 0 || holder || r.nest ? ' primary' : ''}" data-action="send-squad" data-zone="${z.id}" ${squadOk ? '' : 'disabled'}>⚔ ${holder ? 'Attack them' : 'Send a squad'}</button>`}
      ${r.claimed ? '' : lureButton(s, z.id)}
      <button class="btn" data-action="close">Close</button>
    </div>`;
}

/** How many Hollows are round the base: the nights are sized by them (12h). */
function nearText(s: GameState): string {
  const n = hollowsNear(s, SITE_POS[s.site]);
  return n < 4 ? 'Hardly any are left round your base.' : n < 12 ? 'A few lurk in the zones round your base.' : n < 25 ? 'Plenty lurk in the zones round your base: clearing them makes the nights quieter.' : 'The zones round your base are full of them: clearing them makes the nights quieter.';
}

/** The lure: a loud trip that turns the hordes toward a place. Only once you know of a horde. */
function lureHint(s: GameState): string {
  if (s.alarmTrick) return '<p class="hint">📢 Lure: send someone to rig a car alarm here on a timer, the Tollmen\'s way. Any horde in town turns toward it, and the Hollows in the streets come to it over the next days, onto whoever is there. They\'re long gone when it goes off, nearly always.</p>';
  return anyHordeKnown(s) ? '<p class="hint">📢 Lure: send someone fast to make a racket here. Any horde in town will turn toward it. If one is right there when they do it, they may not get away.</p>' : '';
}
function lureButton(s: GameState, zone: string): string {
  if (!anyHordeKnown(s) && !s.alarmTrick) return '';
  const ok = !!errandSlot(s) && !s.quiet && s.survivors.some((v) => !v.away);
  return `<button class="btn" data-action="lure" data-zone="${zone}" ${ok ? '' : 'disabled'}>📢 Lure</button>`;
}

/** Choosing who goes on a trip to a zone. */
export function squadHtml(s: GameState, z: CityZone, picked: number[], hire = 0, ride: Ride = 'foot'): string {
  const rows = s.survivors
    .filter((v) => !v.away && !v.age) // kids and elders stay home (kin.ts)
    .map((v) => {
      const on = picked.includes(v.id);
      const job = v.job !== null ? s.buildings.find((b) => b.id === v.job) : undefined;
      const doing = job ? `works at the ${buildingName(s, job)}` : 'idle';
      const full = !on && picked.length + hire >= Z.MAX_SQUAD;
      return `<li><button class="pick-row${on ? ' on' : ''}" data-action="squad-toggle" data-id="${v.id}" ${full ? 'disabled' : ''}>
        <span class="check">${on ? '✓' : ''}</span>${face(v)}<b>${v.name}${tags(v, s)}</b><small>${SKILLS[v.skill].name} · ❤${Math.max(1, Math.round(fightStats(v.skill, v.trait, v.xp, v.look).maxHp - v.injury))}</small>
        <span class="job">${doing}</span></button></li>`;
    })
    .join('');
  const ammoEach = Math.min(Z.AMMO_PACK, Math.floor(s.res.ammo / Math.max(1, picked.length + hire)));
  const forHire = guardsForHire(s);
  const hireRow = forHire ? `<div class="row wrap"><span>⚖ Ledger guards <small class="hint">(${HIRE.FEE} food each; if one dies, you owe the Ledger ${HIRE.OWED})</small></span>${Array.from({ length: forHire + 1 }, (_, n) => `<button class="btn${hire === n ? ' primary' : ''}" data-action="squad-hire" data-n="${n}" ${n * HIRE.FEE > s.res.food || picked.length + n > Z.MAX_SQUAD ? 'disabled' : ''}>${n}</button>`).join('')}</div>` : '';
  const mats = Math.min(Z.MATERIALS_PACK, Math.floor(s.res.materials));
  const wood = Math.min(Z.WOOD_PACK, Math.floor(s.res.wood));
  const hours = tripHours(s, z, ride);
  const attack = !!s.city[z.id]?.holder;
  return `${head(`${attack ? 'Attack on' : 'Squad to'} ${the(z.name)}`)}
    <p><b>Who goes?</b> <small class="hint">(up to ${Z.MAX_SQUAD}; they leave their jobs)</small></p>
    <ul class="slots picks">${rows}</ul>
    ${hireRow}
    ${rideHtml(s, z, picked.length + hire, ride)}
    ${arrival(s, hours)}
    <p class="hint">They pack ${ammoEach} rounds each, ${mats} materials for barricades and ${wood} wood for fires${s.city[z.id]?.nest?.known ? ' (the nest needs 3)' : ''}. ${hours} hour${hours > 1 ? 's' : ''} there and ${hours} back; the base keeps working meanwhile, and waits while they fight.${routeText(s, z)}</p>
    <div class="row">
      <button class="btn primary" data-action="set-out" ${picked.length ? '' : 'disabled'}>Set out (${picked.length})</button>
      <button class="btn" data-action="close">Cancel</button>
    </div>`;
}

/** When a squad leaving now would get there, and whether it's dark then. */
function arrival(s: GameState, hours: number): string {
  const at = s.time + hours;
  const h = Math.floor(at % 24);
  const clock = `${String(h).padStart(2, '0')}:00`;
  return isNight(at)
    ? `<p>🌙 They'd get there around <b>${clock}, in the dark</b>: the Hollows hear more and move faster at night, and you'll only see what's near your people.</p>`
    : `<p class="hint">☀️ They'd get there around ${clock}, in daylight.</p>`;
}

/** Notes found and radio messages heard. */
export function journalHtml(s: GameState): string {
  const notes = s.notes
    .map((id) => noteById(id))
    .filter(Boolean)
    .reverse()
    .map((n) => `<div class="note"><b>${n!.title}</b><p>${n!.text}</p></div>`)
    .join('');
  const heard = Math.min(s.broadcasts, BROADCASTS.length);
  const radio = BROADCASTS.slice(0, heard)
    .map((m, i) => `<div class="note radio"><b>📻 Radio, message ${i + 1}${i === BROADCASTS.length - 1 && s.broadcasts > heard ? ' (still repeating)' : ''}</b><p>${m}</p></div>`)
    .reverse()
    .join('');
  const signs = rumoursOf(s)
    .map((r) => `<div class="note sign"><b>${r.faction ? `${FACTIONS[r.faction].icon} ` : '👁 '}Day ${r.day}</b><p>${r.text}</p></div>`)
    .join('');
  const hollows = s.director.log
    .slice()
    .reverse()
    .map((e) => `<div class="note hollow"><b>🧠 Day ${e.day}</b><p>${e.text}</p></div>`)
    .join('');
  const said = (s.overheard ?? [])
    .slice()
    .reverse()
    .map((e) => `<div class="note heard"><b>💬 Day ${e.day}</b><p>${e.text.split('\n').join('<br>')}</p></div>`)
    .join('');
  const name = nameText(s);
  const told = name
    ? `<p class="journal-head">What people say about you</p><p class="hint">🗣 ${name.line}</p>${name.stories
      .map((st) => `<div class="note told"><b>🗣 Day ${st.day}</b><p>${st.text}</p></div>`)
      .join('')}`
    : '';
  const stash = s.stash ? stashAt(s, s.stash.zone) : null;
  const stashZone = s.stash ? cityZone(s.stash.zone) : null;
  const stashText = (stash && stashZone ? `<p class="hint warn">🗺 ${stash.who} said there's something hidden at ${the(stashZone.name)}: ${stash.where}. Send a squad or a scout to bring it home.</p>` : '') + leadsText(s);
  const empty = !notes && !radio && !signs && !hollows && !said && !told
    ? '<p class="hint">Nothing yet. Search crates and shelves in zones for notes, and staff a Radio Tower to listen.</p>'
    : '';
  return `${head('Journal')}<div class="row"><button class="btn" data-action="messages">📜 Messages</button></div><p class="hint">🧟 ${streetsText(s)} ${nearText(s)}</p>${hordesText(s).map((t) => `<p class="hint warn">🧟 ${t}</p>`).join('')}${nestsText(s).map((t) => `<p class="hint warn">☣ ${t}</p>`).join('')}${s.wildfire ? '<p class="hint warn">🔥 The woods north of the river are burning.</p>' : ''}${riverText(s) ? `<p class="hint">🌊 ${riverText(s)}</p>` : ''}${stashText}${empty}${told}${hollows ? `<p class="journal-head">What the Hollows have learned</p>${hollows}` : ''}${signs ? `<p class="journal-head">Signs of others</p>${signs}` : ''}${radio || notes ? '<p class="journal-head">Notes and radio</p>' : ''}${radio}${notes}${said ? `<p class="journal-head">Overheard at the base</p>${said}` : ''}${lettersHtml(s) ? `<p class="journal-head">Left behind</p>${lettersHtml(s)}` : ''}${fallenList(s) ? `<p class="journal-head">The fallen</p>${fallenList(s)}` : ''}
    <div class="row"><button class="btn" data-action="close">Close</button></div>`;
}

/** Every message lately, newest first, under the day it came. */
export function messagesHtml(s: GameState): string {
  const list = (s.messages ?? []).slice().reverse();
  let day = 0;
  const rows = list.map((m) => {
    const d = Math.floor(m.t / 24) + 1;
    const top = d !== day ? `<p class="journal-head">Day ${d}</p>` : '';
    day = d;
    const hh = String(Math.floor(m.t % 24)).padStart(2, '0');
    return `${top}<p class="hint msg${m.urgent ? ' urgent' : ''}"><span class="when">${hh}:00</span> ${escapeHtml(m.text)}</p>`;
  }).join('');
  return `${head('Messages')}${rows || '<p class="hint">No messages yet.</p>'}
    <div class="row"><button class="btn" data-action="journal">📓 Journal</button><button class="btn" data-action="close">Close</button></div>`;
}

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ICON: Record<ResourceId, string> = { food: '🥫', materials: '🔩', wood: '🪵', ammo: '🎯', water: '💧' };
const lootText = (r: Record<ResourceId, number>) =>
  (Object.keys(r) as ResourceId[]).filter((k) => r[k]).map((k) => `${ICON[k]} ${r[k]}`).join('  ') || 'nothing yet';

/** The top bar during a fight. */
export function fightTopHtml(z: ZoneState): string {
  if (z.base) {
    const m = Math.max(0, Math.floor(z.dawnIn / 60));
    const sec = String(Math.max(0, Math.floor(z.dawnIn % 60))).padStart(2, '0');
    return `<div class="clock">🌙 Your base · ${z.zombies.length} undead · dawn in ${m}:${sec}</div>
    <div class="res-row"><span class="res">💀 ${z.kills}</span>${z.clawed.size ? '<span class="res warn">🏚 Clawing at the buildings</span>' : ''}</div>`;
  }
  const alarm = z.alarm ? ' <span class="res warn">🚨 Alarm</span>' : '';
  const armed = z.peopleStart ? ` · ${z.people.length} armed` : '';
  const nest = z.nest >= 0 ? (z.nestBurned ? ' <span class="res">🔥 Nest burning</span>' : ' <span class="res warn">☣ Nest</span>') : '';
  return `<div class="clock">${z.night ? '🌙 ' : ''}${z.def.name} · ${z.zombies.length} undead${armed}</div>
    <div class="res-row"><span class="res">🎒 ${lootText(z.found)}</span><span class="res">💀 ${z.kills}</span>${alarm}${nest}</div>`;
}

/** The squad cards and order buttons at the bottom during a fight. */
export function fightBarHtml(z: ZoneState, barricadeMode: boolean, fireMode = false, chargeMode = false): string {
  const cards = z.squad
    .map((f) => {
      const on = z.selected.has(f.id);
      const hp = Math.max(0, f.hp / f.maxHp);
      const doing = f.panic > 0 ? '<b class="bad">panicking</b>' : f.order ? ORDER_WORD[f.order.kind] : '';
      return `<button class="unit${on ? ' on' : ''}" data-action="sel" data-id="${f.id}">
        <span class="unit-name">${face(f)}${f.name}</span>
        <span class="hp"><span style="width:${Math.round(hp * 100)}%;background:${hp > 0.4 ? '#8fd16a' : '#e6463c'}"></span></span>
        <small>🎯${f.ammo}${doing ? ` · ${doing}` : ''}</small>
      </button>`;
    })
    .join('') + z.sleepers
    .map((sl) => `<button class="unit asleep" disabled>
        <span class="unit-name">${face(sl.f)}${sl.f.name}</span>
        <small>😴 in bed</small>
      </button>`)
    .join('');
  const quiet = z.stance === 'quiet';
  const leave = canLeave(z);
  const tip = barricadeMode ? `<div class="fight-tip">Tap a doorway or open ground to barricade it (${Z.BARRICADE_COST} 🔩).</div>`
    : chargeMode ? `<div class="fight-tip">Tap open ground, by a wall or among the Hollows, to set a charge. It goes off ${Z.CHARGE_FUSE} seconds after it's lit: get clear.</div>`
    : fireMode ? `<div class="fight-tip">Tap a barricade, ${z.nest >= 0 && !z.nestBurned ? 'the nest, ' : ''}a fence, a tree or open ground to set it alight (${Z.FIRE_COST} 🪵).</div>` : '';
  const wet = z.weather.kind === 'rain' || z.weather.kind === 'storm';
  const torch = z.wood > 0 || fireMode ? `<button class="btn${fireMode ? ' primary' : ''}" data-action="torch" ${(z.wood >= Z.FIRE_COST && !wet) || fireMode ? '' : 'disabled'}>🔥 ${z.wood}</button>` : '';
  return `${tip}<div class="fight">
    <div class="units${z.squad.length > 8 ? ' many' : ''}">${cards}</div>
    <div class="orders">
      <button class="btn" data-action="sel-all">All</button>
      <button class="btn${quiet ? '' : ' loud'}" data-action="stance">${quiet ? '🔪 Quiet' : '🔫 Loud'}</button>
      <button class="btn${barricadeMode ? ' primary' : ''}" data-action="barricade" ${z.materials >= Z.BARRICADE_COST || barricadeMode ? '' : 'disabled'}>🧱 ${z.materials}</button>
      ${torch}
      ${z.charges > 0 || chargeMode ? `<button class="btn${chargeMode ? ' primary' : ''}" data-action="charge">💥 ${z.charges}</button>` : ''}
      ${z.bell ? `<button class="btn${z.ring ? ' primary' : ''}" data-action="ring" ${z.ring ? 'disabled' : ''}>🔔</button>` : ''}
      ${z.base ? '' : `<button class="btn" data-action="fall-back">↩ Fall back</button>
      <button class="btn${leave ? ' primary' : ''}" data-action="leave" ${leave ? '' : 'disabled'}>Leave</button>`}
    </div>
  </div>`;
}

const ORDER_WORD: Record<string, string> = {
  move: 'moving', attack: 'attacking', door: 'to the door', search: 'searching', alarm: 'to the car', barricade: 'building', fire: 'lighting a fire', charge: 'setting a charge',
};

/** What happened, shown when the fight ends. */
export function resultHtml(z: ZoneState): string {
  const wiped = z.result === 'wiped';
  const back = z.squad.map((f) => f.name).join(', ');
  const lost = z.fallen.map((f) => f.name).join(', ');
  const ammo = z.squad.reduce((n, f) => n + f.ammo, 0);
  return `<div class="sheet-head"><b>${wiped ? "The squad is lost" : "Leaving " + the(z.def.name)}</b></div>
    ${wiped ? '<p class="bad">Nobody made it out. Everything they carried is gone.</p>' : `<p class="good">Made it out: ${back}</p>`}
    ${lost ? `<p class="bad">Fallen: ${lost}</p>` : ''}
    ${wiped ? '' : `<p>Found: ${lootText(z.found)}</p><p class="hint">Also carrying home: 🎯 ${ammo} unused rounds, 🔩 ${z.materials} materials${z.wood ? `, 🪵 ${z.wood} wood` : ''}.</p>`}${z.nestBurned && !wiped ? '<p class="good">🔥 The nest is burned. No more Hollows will gather here.</p>' : z.nest >= 0 && !wiped ? '<p class="warn">☣ The nest is still here. More of them will gather every night.</p>' : ''}
    <p>💀 Undead put down: ${z.kills}</p>
    ${z.peopleStart ? `<p>⚔ ${z.factionName.charAt(0).toUpperCase() + z.factionName.slice(1)}: ${z.peopleKilled} down, ${z.peopleFled} ran off${z.people.length ? `, ${z.people.length} still there` : ''}.${z.peopleGone ? ' <b class="good">The zone is free.</b>' : ''}</p>` : ''}
    ${!wiped && z.foundGear.length ? `<p>Gear: ${z.foundGear.map((g) => `${GEAR[g].icon} ${GEAR[g].name}`).join(', ')}</p>` : ''}
    ${z.dropped.length ? `<p class="hint">What the fallen carried stays here: ${z.dropped.map((g) => GEAR[g].icon).join(' ')}. Come back for it if you dare.</p>` : ''}
    ${!wiped && z.notesFound.length ? `<p>📓 Notes: ${z.notesFound.map((id) => `"${noteById(id)?.title}"`).join(', ')}</p>` : ''}
    ${!wiped ? '<p class="hint">They head home now. The loot arrives when they do.</p>' : ''}
    ${z.zombies.length === 0 ? `<p class="good">✓ ${the(z.def.name, true)} is cleared. Claim it from the map.</p>` : `<p class="hint">${z.zombies.length} undead are still in there. They'll still be there next time.</p>`}
    <div class="row"><button class="btn primary" data-action="fight-done">Continue</button></div>`;
}

// ---------- Factions ----------

const moodBadge = (score: number) => {
  const m = moodOf(score);
  return `<b class="mood" style="color:${MOOD_COLOR[m]}">${m}</b>`;
};

/** A bar from Hostile to Allied, with a marker at the faction's score. */
const moodBar = (score: number) =>
  `<span class="moodbar"><i style="left:${Math.round(((score + 100) / 200) * 100)}%"></i></span>`;

/** A faction's home before you've met them: just a place on the map. */
export function homeHtml(s: GameState, z: CityZone): string {
  const hours = travelHours(s, z);
  const busy = !errandSlot(s);
  const there = trips(s).some((t) => t.zone === z.id);
  const someone = s.survivors.some((v) => !v.away);
  const why = busy ? `<p class="hint">${there ? 'Your people are on this trip now.' : `Someone is already out.${s.survivors.length >= SECOND_TEAM ? '' : ` With ${SECOND_TEAM} people, a second team could go at the same time.`}`}</p>` : '';
  const coming = hordeHereText(s, z.id);
  return `${head(z.name)}
    <p class="hint">${z.desc}</p>
    <p>❔ ${z.guess}</p>${coming ? `<p class="bad">🧟 ${coming}</p>` : ''}
    <p class="hint">🚶 ${hours} hour${hours > 1 ? 's' : ''} away, each way.${routeText(s, z)}</p>
    ${why}${lureHint(s)}
    <div class="row">
      <button class="btn primary" data-action="scout" data-zone="${z.id}" ${!busy && !s.quiet && someone ? '' : 'disabled'}>🔭 Scout</button>
      ${lureButton(s, z.id)}
      <button class="btn" data-action="close">Close</button>
    </div>`;
}

/** Everything about a faction you've met. */
export function factionHtml(s: GameState, id: FactionId): string {
  const d = FACTIONS[id];
  const f = s.factions[id];
  const m = moodOf(f.score);
  const home = homeZone(id);
  const hours = travelHours(s, home);
  const likes = f.knowLikes
    ? `<p>👍 <b>Likes:</b> ${d.likes}<br>👎 <b>Hates:</b> ${d.hates}</p>`
    : '<p class="hint">👍 What they like and hate: ? Trade with them or help them to find out.</p>';
  const rivals = f.knowRivals
    ? `<p>🤝 ${FACTION_IDS.filter((o) => o !== id)
        .map((o) => `${RELATION_TEXT[relation(id, o)]} with ${s.factions[o].met ? nameIn(o) : 'a group you haven\'t met'}`)
        .join('<br>🤝 ')}</p>`
    : '<p class="hint">🤝 Who they get along with: ? They\'ll tell you when they trust you.</p>';
  if (f.gone) return `${head(`${d.icon} ${d.name}`)}
    <p class="bad">They are gone. Nobody is left at ${the(home.name)}.</p>
    <p class="hint">${d.who}</p>
    <div class="row"><button class="btn" data-action="close">Close</button></div>`;
  const life = lifeText(f);
  const ageRow = f.age ? `<p class="hint">🕰 ${AGE_TEXT[f.age]}</p>` : '';
  const lifeRow = ageRow + `<p>👥 ${cap(life.people)} · 🥫 ${life.food} · 💧 ${life.water} · 🎯 ${life.ammo}${heldBy(s, id).length ? ` · ⚑ hold ${heldBy(s, id).length} zone${heldBy(s, id).length > 1 ? 's' : ''}` : ''}</p>`;
  let standing = '';
  if (m === 'Friendly' || m === 'Allied') standing = `<p class="good">🎁 They send you ${resText(d.friendGift, m === 'Allied' ? 2 : 1)} every day.</p>`;
  if (m === 'Hostile') standing = `<p class="bad">${id === 'mercy' ? '🚫 They won\'t trade or help you.' : '⚠ They raid you every other day, and won\'t trade.'}</p>`;
  if (id === 'tollmen' && (m === 'Wary' || m === 'Neutral')) standing += '<p class="hint">⛓ They come for a toll every few days. Friends ride free.</p>';

  let req = '<p class="hint">📜 No requests right now.</p>';
  if (f.request) {
    const r = f.request;
    const ready = requestReady(s, r);
    const progress = r.kind === 'quiet' ? (ready ? 'Two quiet days are over.' : `${quietLeft(s, r)} hours of quiet to go.`)
      : r.kind === 'clear' ? (ready ? 'Cleared.' : `${s.city[r.zone!]?.undead ?? '?'} undead left there.`)
      : `You have ${Math.floor(s.res[r.res!])}.`;
    req = `<p>📜 <b>They ask:</b> ${requestText(r)}<br><small class="hint">${progress} Reward: ${resText(r.reward)}.</small></p>
      <div class="row"><button class="btn primary" data-action="hand-in" data-faction="${id}" ${ready ? '' : 'disabled'}>${r.kind === 'bring' ? 'Hand it over' : 'Tell them it\'s done'}</button></div>`;
  }
  const left = tradesPerDay(s) - f.tradesToday;
  const trades = m === 'Hostile' ? '' : `<p><b>Trade</b> <small class="hint">(${left > 0 ? `${left} more today` : 'come back tomorrow'}; better prices when they like you)</small></p>
    <div class="row trades">${d.trades.map((t, i) => `<button class="btn" data-action="trade" data-faction="${id}" data-i="${i}" ${canTrade(s, id, i) ? '' : 'disabled'}>${resText(t.give)} → ${resText(tradeGet(s, id, i))}</button>`).join('')}</div>
    ${d.trades.map((t) => (t.note ? `<p class="hint">${t.note}</p>` : '')).join('')}
    ${d.trades.some((_, i) => !theyHave(s, id, i)) ? '<p class="hint">They can\'t spare everything right now. What they have comes from their own people.</p>' : ''}`;
  return `${head(`${d.icon} ${d.name}`)}
    <p>Mood: ${moodBadge(f.score)} ${moodBar(f.score)}</p>
    <p class="hint">${d.who}</p>
    <p>🏠 Home: ${the(home.name)} · 🚶 ${hours} hour${hours > 1 ? 's' : ''} away</p>
    ${lifeRow}${leaderHtml(s, id)}${f.met ? factionCreedText(s, id) + preachFactionButton(s, id) : ''}${darkFactionHtml(s, id)}${likes}${rivals}${standing}${spyHtml(s, id)}${id === 'grid' ? plantHtml(s) : ''}${req}${trades}${id === 'ledger' ? marketHtml(s) + loansHtml(s) + charterHtml(s) : ''}${id === 'choir' ? splitHtml(s) : ''}${id === 'kindled' ? kindledHtml(s) : ''}${id === 'tollmen' ? `${chargeHtml(s)}${f.met && !f.gone ? `<div class="row"><button class="btn" data-action="pit">🪨 The Pit</button>${s.games && s.games.day === Math.floor(s.time / 24) + 1 ? `<button class="btn${s.games.open ? ' primary' : ''}" data-action="games">🪨 Fight night${s.games.open ? '' : ': how it went'}</button>` : ''}</div>` : ''}` : ''}
    <div class="row"><button class="btn" data-action="close">Close</button></div>`;
}

/** Your spy with this faction, if you have one. */
function spyHtml(s: GameState, id: FactionId): string {
  const sp = mySpyAt(s, id);
  if (!sp) return '';
  const days = Math.max(1, Math.round((s.time - sp.since) / 24));
  if (sp.held !== undefined && sp.left !== undefined) return `<p class="bad">🕵 They're holding ${sp.v.name}. You left them to it.</p>`;
  if (sp.held !== undefined) return `<p class="bad">🕵 They're holding ${sp.v.name}.</p>`;
  if (sp.home) return `<p>🕵 ${sp.v.name} is on their way home.</p>`;
  const risk = Math.round(caughtChance(s, sp) * 100 * 10) / 10;
  return `<p>🕵 Your spy: <b>${sp.v.name}</b>, living with them ${days} day${days > 1 ? 's' : ''}. ${radioBuilt(s) ? 'They call in by radio.' : '<span class="warn">No Radio Tower: you can\'t hear them.</span>'} <small class="hint">About ${risk}% a day they're found out.</small></p>
    <div class="row"><button class="btn" data-action="spy-home" data-faction="${id}">Call them home</button></div>`;
}

/** The Grid's power plant: how far along it is, and what you can do about it. */
function plantHtml(s: GameState): string {
  const f = s.factions.grid;
  const heard = s.rumours.some((r) => r.text.includes('make the Hum louder'));
  const rumour = heard ? ' People say a running plant makes the Hum louder.' : '';
  const busy = !errandSlot(s) || s.quiet || !s.survivors.some((v) => !v.away);
  const scout = s.survivors.some((v) => !v.away && v.skill === 'scout');
  const risk = Math.round(cutCaught(s, scout, true) * 50); // at night: half the daytime chance
  const cut = `<button class="btn danger" data-action="plant-cut" ${busy ? 'disabled' : ''}>Cut the north feeder</button>`;
  const cutHint = `<p class="hint">Send someone to cut the line in the dark: the work is set back${f.plantOn ? ', and the plant goes dark until they mend it' : ''}. About ${risk}% they're caught at night (twice that by day)${scout ? ', with a scout' : ''}; caught, they come home beaten and the Grid turn against you. Every cut makes them guard the line better.</p>`;
  if (f.plantOn) return `<p class="warn">⚡ <b>The plant is running.</b> The nights are worse: more people hear the Hum, and the Hollows are restless.${rumour}</p>
    <div class="row">${cut}</div>${cutHint}`;
  const pct = Math.floor(plantDone(s) * 100);
  return `<p>⚡ <b>The plant:</b> about ${pct}% of the repairs done${(f.cut ?? 0) > 0 ? ', but stopped while they mend the cut feeder' : ''}.${rumour}</p>
    <div class="row"><button class="btn" data-action="plant-help" ${s.res.materials >= PLANT.GIVE ? '' : 'disabled'}>Send ${PLANT.GIVE} materials</button>${cut}</div>
    <p class="hint">Help them and they'll like you for it.</p>${cutHint}`;
}

/** Everyone you've met, and a hint about the ones you haven't. */
export function contactsHtml(s: GameState): string {
  const met = FACTION_IDS.filter((id) => s.factions[id].met);
  const rows = met.map((id) => `<li><button class="pick-row" data-action="open-faction" data-faction="${id}">
      <span class="ficon" style="color:${FACTIONS[id].color}">${FACTIONS[id].icon}</span><b>${FACTIONS[id].name}</b>
      <span class="job">${s.factions[id].gone ? '<span class="bad">Gone</span>' : `${moodBadge(s.factions[id].score)}${s.factions[id].request ? ' · 📜' : ''}`}</span></button></li>`).join('');
  const unmet = FACTION_IDS.length - met.length;
  const v = leaderOf(s);
  const g = s.group;
  const mine = g ? `<div class="mine"><img class="flag" src="${flagUrl(g, 3)}" alt=""><div><b>${groupName(s, true)}</b> <small class="hint">(you)</small><br>
      <small class="hint">${s.survivors.length} people · ${v ? `★ led by ${v.name}, ${SKILLS[v.skill].name.toLowerCase()}` : 'nobody leads right now'}</small></div></div>` : '';
  const rivals = FACTION_IDS.filter((id) => s.factions[id].met && !s.factions[id].gone && s.factions[id].rival);
  return `${head('Contacts')}${mine}
    ${rivals.length ? `<p class="hint warn">${rivals.map((id) => FACTIONS[id].name).join(' and ')} see you as a rival now: a threat, and a prize. Zones you claim near them aren't safe if they turn against you.</p>` : ''}
    <ul class="slots picks">${rows}</ul>
    ${unmet ? '<p class="hint">You have a feeling you haven\'t met everyone yet.</p>' : ''}
    ${creedHtml(s)}${lawsHtml(s)}${darkHtml(s)}${sicknessHtml(s)}${prisonersHtml(s)}${roadHtml(s)}${boardHtml(s)}${gangsHtml(s)}
    <div class="row"><button class="btn" data-action="close">Close</button></div>`;
}

// ---------- The undead at the fence ----------

/** They're here: take command, or let your people fight it out on their own (by the same rules). */
export function attackHtml(s: GameState): string {
  const a = s.attack!;
  const home = s.survivors.filter((v) => !v.away).length;
  const ammo = Math.floor(s.res.ammo);
  return `${head('🧟 Hollows at the fence!')}
    <p>${a.horde ? (a.warned ? 'The horde is here:' : 'A horde, out of the dark:') : a.warned ? 'Just as the lookout said:' : 'Out of the dark, with no warning:'} about <b>${a.size}</b> of them, from the <b>${listSides(a.sides)}</b>.</p>
    <p class="hint">${home} at home to hold them off, 🎯 ${ammo} rounds in the stores. ${gapsLine(s)} Hold out until dawn, and keep them off the buildings.</p>
    <p>${wakeLine(s)}</p>
    <div class="row">
      <button class="btn primary" data-action="defend">⚔ Take command</button>
      <button class="btn" data-action="auto-defend">Let them fight it out</button>
    </div>
    <p class="hint">Letting them fight it out plays the same fight without you: everyone holds where they stand.</p>`;
}

function gapsLine(s: GameState): string {
  const open = s.gaps.filter((g) => !g.patch).length;
  const boarded = s.gaps.length - open;
  if (!open) return `Every gap in the fence is boarded up: they'll have to break through${boarded ? ` one of ${boarded}` : ''}.`;
  return `They'll come through the ${open} gap${open === 1 ? '' : 's'} in the fence${boarded ? ` (${boarded} more are boarded up)` : ''}.`;
}

function wakeLine(s: GameState): string {
  const w = waking(s);
  const abed = s.survivors.filter((v) => v.sleeping && !v.away).length;
  if (w.how === 'lookout') return s.attack?.horde ? '✅ Everyone is up and waiting: you knew the horde was coming.' : '✅ Everyone is up and waiting: the lookout warned you at dusk.';
  if (!abed) return '✅ Nobody was in bed: everyone is up.';
  const them = `${abed} ${abed === 1 ? 'was' : 'were'} asleep in their quarters`;
  if (w.how === 'watch') return `🌙 ${w.watch.join(', ')} on watch raised the alarm. ${cap(them)}: they'll be out of the door in a few seconds.`;
  if (w.how === 'bells') return `🔔 The Bell Line rattles. ${cap(them)}: they'll be out of the door in a few seconds.`;
  return `<span class="bad">😴 ${cap(them)}, and nobody woke them.</span> It will take them up to half a minute to get up and out of the door. The ones on night jobs are up.`;
}

/** The end of a fight at the base, before the morning report. */
export function attackResultHtml(z: ZoneState): string {
  const msg = z.result === 'held' ? '<p class="good">The last of them is down. The fence held.</p>'
    : z.result === 'wiped' ? '<p class="bad">Nobody is left standing.</p>'
    : `<p>The sky greys, and the last ${z.zombies.length + (z.more?.n ?? 0)} drift off into the streets.</p>`;
  return `${head(z.result === 'wiped' ? 'The base has fallen' : z.result === 'held' ? 'The fence held' : 'Dawn')}${msg}
    <div class="row"><button class="btn primary" data-action="fight-done">Continue</button></div>`;
}

/** The morning after: what it cost. */
export function attackReportHtml(r: AttackReport): string {
  const parts = [`<p>💀 Hollows put down: <b>${r.killed}</b>${r.left ? `. ${r.left} went back into the streets.` : '.'}</p>`];
  if (r.ammoUsed) parts.push(`<p>🎯 Rounds fired: ${r.ammoUsed}</p>`);
  if (r.fallen.length) parts.push(`<p class="bad">Fallen: ${r.fallen.join(', ')}</p>`);
  if (r.bitten.length) parts.push(`<p class="bad">🦠 Bitten: ${r.bitten.join(', ')}. Get them to the Clinic.</p>`);
  if (r.broken) parts.push(`<p class="warn">🚧 They broke through ${r.broken} of the boarded-up gaps. Idle hands will board them up again, for wood.</p>`);
  else if (r.bashed) parts.push(`<p>🚧 The boards over ${r.bashed} gap${r.bashed === 1 ? '' : 's'} took a beating, but held.</p>`);
  if (r.traps) parts.push(`<p>🔥 ${r.traps === 1 ? 'A fire trap' : `${r.traps} fire traps`} went off. Idle hands will lay ${r.traps === 1 ? 'it' : 'them'} again, for wood.</p>`);
  if (r.burned.length) parts.push(`<p class="bad">🔥 Burned to the ground: ${r.burned.join(', ')}.</p>`);
  if (r.fenceBurned) parts.push(`<p class="warn">🔥 ${r.fenceBurned} stretch${r.fenceBurned === 1 ? '' : 'es'} of fence burned: new gap${r.fenceBurned === 1 ? '' : 's'} to board up.</p>`);
  if (r.fenceDown) parts.push(`<p class="warn">🚧 The crowd pushed down ${r.fenceDown} stretch${r.fenceDown === 1 ? '' : 'es'} of fence. Idle hands will stand ${r.fenceDown === 1 ? 'it' : 'them'} back up, ${PATCH_WOOD} wood each.</p>`);
  if (r.wrecked.length) parts.push(`<p class="warn">🏚 Damaged: ${r.wrecked.map((w) => `${w.name} (${Math.round(w.damage * 100)}%)`).join(', ')}. They work slower until idle hands mend them, for a few materials.</p>`);
  if (!r.fallen.length && !r.bitten.length && !r.wrecked.length && !r.broken && !r.burned.length && !r.fenceBurned && !r.fenceDown) parts.push('<p class="good">Nobody hurt, nothing broken.</p>');
  return `${head(r.held ? 'The fence held' : 'The night is over')}${parts.join('')}
    <div class="row"><button class="btn primary" data-action="attack-done">Continue</button></div>`;
}

/** A meeting or a demand: you have to answer before time goes on. */
export function eventHtml(s: GameState): string {
  if (s.pickLeader) return pickLeaderHtml(s);
  if (s.kin?.ask) {
    const choices = askChoices(s);
    return `<div class="sheet-head"><b>${askTitle(s)}</b></div>
    <p>${askText(s)}</p>
    ${choices.map((c) => `<p class="hint"><b>${c.label}:</b> ${c.hint}</p>`).join('')}
    <div class="row wrap">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-action="answer" data-choice="${i}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('')}</div>`;
  }
  if (s.spyCase) {
    const choices = spyCaseChoices(s);
    return `<div class="sheet-head"><b>${spyCaseTitle(s)}</b></div>
    <p>${spyCaseText(s)}</p>
    ${choices.map((c) => `<p class="hint"><b>${c.label}:</b> ${c.hint}</p>`).join('')}
    <div class="row">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-action="answer" data-choice="${i}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('')}</div>`;
  }
  if (s.stranger?.wolf) {
    const choices = wolfChoices(s, s.stranger.wolf);
    return `<div class="sheet-head"><b>${WOLVES[s.stranger.wolf].title}</b></div>
    <p>${WOLVES[s.stranger.wolf].text}</p>
    ${choices.map((c) => `<p class="hint"><b>${c.label}:</b> ${c.hint}</p>`).join('')}
    <div class="row wrap">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-action="answer" data-choice="${i}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('')}</div>`;
  }
  if (s.stranger?.past) {
    const choices = pastChoices(s, s.stranger);
    return `<div class="sheet-head"><b>🚶 ${pastTitle(s.stranger)}</b></div>
    <p>${pastText(s.stranger)}</p>
    ${choices.map((c) => `<p class="hint">${c.hint}</p>`).join('')}
    <div class="row">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-action="answer" data-choice="${i}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('')}</div>`;
  }
  if (s.stranger) {
    return `<div class="sheet-head"><b>🚶 Someone at the gate</b></div>
    <p>${strangerText(s)}${cityName(s) ? ` "So this is ${cityName(s)}."` : ''}${s.stranger.sick ? ' <span class="warn">They\'re flushed and coughing: a fever, and it may spread.</span>' : ''}</p>
    <div class="row"><button class="btn primary" data-action="answer" data-choice="0">Take them in${totalBeds(s) > s.survivors.length ? '' : ' (no bed)'}</button><button class="btn" data-action="answer" data-choice="1">Turn them away</button></div>`;
  }
  const e = s.event!;
  const icon = FACTIONS[e.faction].icon;
  const title = { meet: "You're not alone", demand: `${icon} Toll's due`, defector: `${icon} Someone wants out`, tip: '👁 A supply run', plea: `${icon} A call for help`, truce: '🕊 A chance for peace' }[e.kind];
  const choices = eventChoices(s, e);
  return `<div class="sheet-head"><b>${title}</b></div>
    <p>${eventText(s, e)}</p>
    <div class="row">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-action="answer" data-choice="${i}" ${c.ok ? '' : 'disabled'}>${c.label}</button>`).join('')}</div>
    ${e.kind === 'demand' && !pitBusy(s) ? '<div class="row"><button class="btn" data-action="pit-toll">🪨 Settle it in the Pit</button></div>' : ''}
    ${choices[0].ok ? '' : `<p class="hint">${e.kind === 'defector' ? 'You have no free bed. Build a Shelter to take people in.' : "You don't have enough for that."}</p>`}`;
}


// ---------- Your people as a group (step 16) ----------

/** Who leads now? Everyone left, the most experienced first, with what each would do for the group. */
export function pickLeaderHtml(s: GameState): string {
  const rows = heirs(s).map((v) => `<li><button class="pick-row" data-action="pick-leader" data-id="${v.id}">
      <img class="face" src="${portraitUrl(v.look, v.skill)}" alt=""><span><b>${v.name}</b>${tags(v, s)} <small>${SKILLS[v.skill].name}${v.away ? ' · away' : ''}</small><br>
      <small class="hint">The group ${LEAN[v.skill].text}.</small></span></button></li>`).join('');
  return `<div class="sheet-head"><b>★ Who leads now?</b></div>
    <p>${s.leaderLost ? `${s.leaderLost} is gone. ${groupName(s, true)} need someone to look to, and the factions will be watching how they do.` : `Your survivors have muddled along with nobody in charge. It's time someone led ${groupName(s)}.`}</p>
    <ul class="slots picks">${rows}</ul>
    <p class="hint">The leader's skill leans the whole group a little. A fighter makes you tougher, a medic better at talks.</p>`;
}

/** The start screen: make your leader, then name your group and pick its flag. */
export function startHtml(d: Draft, canClose: boolean): string {
  const parts = LOOK_PARTS.map((p) => {
    const col = partColor(d.look, p.key);
    return `<div class="part"><span class="part-name">${p.name}</span>
      <button class="btn tiny" data-action="look" data-part="${p.key}" data-dir="-1">◀</button>
      <span class="part-what">${col ? `<i class="swatch" style="background:${col}"></i>` : partText(d.look, p.key)}</span>
      <button class="btn tiny" data-action="look" data-part="${p.key}" data-dir="1">▶</button></div>`;
  }).join('');
  const skills = (Object.keys(SKILLS) as (keyof typeof SKILLS)[]).map((k) => `<button class="btn skill-pick${d.skill === k ? ' primary' : ''}" data-action="lead-skill" data-skill="${k}">${dot(SKILLS[k].color)}${SKILLS[k].name}</button>`).join('');
  const colors = FLAG_COLORS.map((c, i) => `<button class="flag-swatch${d.group.color === i ? ' on' : ''}" data-action="flag-color" data-i="${i}" title="${FLAG_COLOR_NAMES[i]}" style="background:${c}"></button>`).join('');
  const symbols = SYMBOLS.map((sy, i) => `<button class="flag-symbol${d.group.symbol === i ? ' on' : ''}" data-action="flag-symbol" data-i="${i}" title="${sy.name}"><img src="${flagUrl({ ...d.group, symbol: i }, 2)}" alt="${sy.name}"></button>`).join('');
  const title = canClose ? head('A new start') : '<div class="sheet-head"><b>Your people</b></div>';
  return `${title}<p class="hint">Before anything else: who leads your survivors, and what do they call themselves?</p>
    <h4>Your leader</h4>
    <div class="maker">
      <img class="body" src="${fullUrl(d.look, d.skill)}" alt="">
      <div class="parts">
        <label class="field">Name <input id="leadName" maxlength="18" value="${esc(d.name)}" autocomplete="off"></label>
        ${parts}
        <div class="row"><button class="btn" data-action="look-random">🎲 Random look</button></div>
      </div>
    </div>
    <p>Their skill:</p>
    <div class="row wrap">${skills}</div>
    <p class="hint">${SKILLS[d.skill].desc}. As leader: ${leanLine(d.skill).replace(/^[^:]+: /, '')}</p>
    <p class="hint">Your leader is a real survivor: they eat, sleep, get hurt and can die. First meetings and peace talks go better with them there. If they die, the whole base takes it hard and you pick who leads next.</p>
    <h4>Your group</h4>
    <label class="field">Name <input id="groupName" maxlength="28" value="${esc(d.group.name)}" autocomplete="off"></label>
    <div class="row"><button class="btn" data-action="group-random">🎲 Another name</button></div>
    <div class="flag-maker"><img class="flag big" src="${flagUrl(d.group, 6)}" alt="Your flag">
      <div><p>Colour</p><div class="swatches">${colors}</div><p>Symbol</p><div class="swatches">${symbols}</div></div></div>
    <p class="hint">It flies over your gate, and the factions use your name when they talk about you.</p>
    <h4>How the world takes what you do</h4>
    <div class="row"><button class="btn ${d.group.freeHand ? '' : 'primary'}" data-action="free-hand" data-on="0">Consequences</button><button class="btn ${d.group.freeHand ? 'primary' : ''}" data-action="free-hand" data-on="1">Free hand</button></div>
    <p class="hint">${d.group.freeHand ? 'Free hand: dark acts cost your people nothing and the city doesn\'t hold them against you. For playing it any way you like.' : 'Consequences: eating the dead, selling people or poisoning water hurts your people, and the city remembers.'}</p>
    <div class="row"><button class="btn primary" data-action="make-done">Choose where to hold out →</button></div>`;
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
