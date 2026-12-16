// Strangers with a past (step 14a). Each faction has someone who runs from it, and each carries a
// piece of the story: a secret about how their people deal with the Hollows or the Hum. They come
// because of something that happened to their faction (beaten in a fight, starving, the Hum taking
// their own, the plant nearly running), not at random, and each only once. You keep them (and learn
// what they know, and anger the ones they ran from), hand them back (and be thanked), or send them on.

import { GameState, makeSurvivor } from './state';
import { DEFECTOR, FACTIONS, FactionId, FACTION_IDS, loseOne, moodChange, moodOf, nameIn, raid, relation, resText, takeFrom } from './factions';
import { W, moraleAll } from './wellbeing';
import { aimHordes } from './hordes';
import { HUM_NOTES } from './story';
import { PLANT, plantDone } from './plant';
import type { Stranger } from './strangers';
import { deed, pastMult } from './reputation';
import { radioBuilt, sendSpy } from './spies';

type Log = (msg: string) => void;

export const PAST = {
  FROM_DAY: 6,
  CHANCE: 0.3, // a day, while what drives them out holds
  RECENT: 72, // hours: a fight lost, or one of theirs taken by the Hum, this recently
  ANGER: -15, // keeping someone who ran from them
  THANKS: 20, // handing them back
  TOLL_PAY: 15, // ammo the Tollmen pay for their deserter
  BELL_NIGHTS: 3, // the Choir ring bells outside your fence this many nights
  BELL_DRAW: 0.2, // and each of those nights a night attack is this much likelier
  TELLS_DAYS: 10, // the Choir tell you where the hordes go for this long
  ENGINEER_SLOW: 0.5, // the Grid work this fast on the plant without their engineer
  ENGINEER_FAST: 1.5, // and this fast with them back
  ENGINEER_BOOST: 100, // materials of work the engineer gets done in their first days back
};

/** Who they are, what they say at the gate, and what they know. */
const WHO: Partial<Record<FactionId, { title: string; text: string; keep: string; give: string }>> = { // none yet from the country groups (14.16b)
  tollmen: {
    title: 'A Tollmen deserter',
    text: '{name}, a Tollman, comes to your gate with a rifle held over their head. "I\'m done. You know how they keep the bridge? Car alarms. Set one off on a timer and walk away, and every Hollow for blocks goes to it. They drive the hordes onto whoever they don\'t like. I can show you how."',
    keep: 'Keep them: you learn the trick. Your lures get safer and louder, and work on the Hollows in the streets too, onto a rival if you like. The Tollmen will come for you over it.',
    give: `Hand them back: the Tollmen pay you ${15} ammo and trust you more.`,
  },
  choir: {
    title: 'A Choir runaway with a hand bell',
    text: '{name} slipped away from the Lantern Choir and stands at your gate, a brass hand bell wrapped in a rag so it can\'t ring. "This is how they lead them. Ring it and they turn and come, like sleepers to a voice. I don\'t want to lead them any more."',
    keep: 'Keep them: the bell is yours. Ring it in a fight to pull the Hollows to whoever rings it. The Choir will ring bells outside your fence for it.',
    give: 'Hand them back: the Choir trust you, and tell you where the hordes are heading for the next days.',
  },
  mercy: {
    title: 'A Mercy Ward "patient"',
    text: '{name} is at your gate in a hospital gown, with a cut strap still on one wrist. "I got out of Ward 3. I hear it, the Hum. I\'ve heard it for weeks, and I haven\'t turned. They want to know why. So do I."',
    keep: 'Keep them: they hear what the Hollows hear, and their clock runs at half speed. But it still runs.',
    give: 'Hand them back: Mercy Ward\'s cure research moves on, with a new page of what they find.',
  },
  grid: {
    title: 'A Grid engineer',
    text: '{name} is at your gate in a Grid vest, with a tool bag and a ring binder of wiring plans. "I ran. They\'re going to restart the plant, and I think that\'s what makes the Hum louder. I\'ve seen the meters on the north line. Nobody listens."',
    keep: 'Keep them: without their engineer, the Grid work on the plant at half speed.',
    give: 'Hand them back: the Grid like you for it, and restart the plant sooner.',
  },
  ledger: {
    title: 'A bank clerk with the old books',
    text: '{name}, a clerk from the Savings & Loan, stands at your gate hugging a stack of ledgers to their chest. "Their notes aren\'t worth the paper now. These are the books: who owes the Town Hall, and who paid for what before all this. They\'ll want them back. Badly."',
    keep: 'Keep them: you know who owes the Ledger, and you read the books yourself. The Ledger will send collectors for them.',
    give: 'Hand them back: the Ledger forgive what you owe them, and are grateful.',
  },
  kindled: {
    title: 'A torchbearer who hears it now',
    text: '{name}, in a soot-black robe with the red cord torn off, is at your gate with their hands over their ears. "I burned eleven of them. Eleven. And now I hear it too. They\'ll burn me the way I burned them."',
    keep: 'Keep them: they hear the Hum, and they know how the Kindled make their firebombs. The Kindled will come for them.',
    give: 'Hand them back: the Kindled burn them in the street, and like you for it. Everyone hears what you did.',
  },
  guard: {
    title: 'A deserter who knows the way north',
    text: '{name}, a soldier with no patch on their sleeve, is at your gate, out of breath. "I walked the line every night for a year. I know where it can be crossed. The lieutenant will want me back to stand in front of the others."',
    keep: 'Keep them: they know where the north line can be crossed without the Guard seeing. The Guard will come for their deserter.',
    give: 'Hand them back: the Guard trust you, and share what they know about the first week.',
  },
};

/** What drives someone out of each faction now. */
function driven(s: GameState, id: FactionId): boolean {
  const f = s.factions[id];
  const recent = (t?: number) => t !== undefined && s.time - t <= PAST.RECENT;
  switch (id) {
    case 'tollmen': return f.hungry > 0 || recent(f.beaten);
    case 'choir': return f.hungry > 0 || !!f.cold || recent(f.humLost);
    case 'mercy': return (f.hum?.length ?? 0) > 0; // someone in Ward 3 gets out
    case 'grid': return plantDone(s) >= 0.4 && !f.plantOn; // close enough to scare the one who knows
    case 'ledger': return f.hungry > 0 || f.stock.food < f.people * 10;
    case 'guard': return f.hungry > 0 || (f.hum?.length ?? 0) > 0; // hungry, or the Hum getting into the ranks
    case 'kindled': return (f.hum?.length ?? 0) > 0 || (f.beaten !== undefined && s.time - f.beaten < 72); // one of their own hears it, or they lost a fight // the scrip crashes when the storehouse runs low
    default: return false; // the country groups have no one with a past to bring yet
  }
}

/** Once a day, at midnight: someone with a past may come to your gate. */
export function pastsDay(s: GameState, day: number): void {
  if (day + 1 < PAST.FROM_DAY || s.stranger || s.event) return;
  const done = (s.pasts ??= []);
  const ready = FACTION_IDS.filter((id) => !done.includes(id) && !s.factions[id].gone && s.factions[id].people > 2 && driven(s, id));
  if (!ready.length || Math.random() >= PAST.CHANCE * pastMult(s)) return; // sooner to a place known to take people in
  const id = ready[Math.floor(Math.random() * ready.length)];
  done.push(id);
  const def = DEFECTOR[id];
  const v = makeSurvivor(s, def.skill);
  Object.assign(v.look, def.gear);
  v.morale = 70;
  if (id === 'mercy') {
    v.hum = 24 * 14; // two weeks of it, at half speed: about where anyone else would be after a week
    v.humSlow = true;
  }
  loseOne(s, id); // they left
  s.stranger = { v, how: '', past: id };
}

export const pastTitle = (st: Stranger) => WHO[st.past!]!.title;
export const pastText = (st: Stranger) => WHO[st.past!]!.text.replace('{name}', st.v.name);

/** Can you hand them back? Only to a faction you know how to find, that will talk to you. */
export function canHandBack(s: GameState, id: FactionId): boolean {
  const f = s.factions[id];
  return f.met && !f.gone && moodOf(f.score) !== 'Hostile';
}

/** Who would buy what they know: an enemy of the ones they ran from, that you know and that will talk to you. */
export function buyer(s: GameState, id: FactionId): FactionId | null {
  const ok = FACTION_IDS.filter((o) => o !== id && relation(id, o) < 0 && s.factions[o].met && !s.factions[o].gone && moodOf(s.factions[o].score) !== 'Hostile');
  return ok.sort((a, b) => relation(id, a) - relation(id, b))[0] ?? null; // the bitterest enemy first
}

/** What a buyer pays for what a runaway knows: three days of the gift they'd send a friend. */
const price = (o: FactionId) => Object.fromEntries(Object.entries(FACTIONS[o].friendGift).map(([r, n]) => [r, (n ?? 0) * 3]));

/** The choices, with what each does. */
export function pastChoices(s: GameState, st: Stranger): { label: string; hint: string; ok: boolean }[] {
  const w = WHO[st.past!]!;
  const name = nameIn(st.past!);
  const back = canHandBack(s, st.past!);
  const b = buyer(s, st.past!);
  return [
    { label: 'Keep them', hint: w.keep, ok: true },
    { label: `Hand them back to ${name}`, hint: back ? w.give : `${w.give} (You'd need to know ${name}, and not be at war with them.)`, ok: back },
    { label: 'Send them on', hint: 'Turn them away: they walk on, and take what they know with them.', ok: true },
    { label: 'Send them back as your spy', hint: `They go home as if they'd changed their mind, and call you by radio with what ${name} are doing.${radioBuilt(s) ? '' : ' (You\'d need a Radio Tower to hear them.)'} ${name.charAt(0).toUpperCase() + name.slice(1)} will watch someone who ran once, closely.`, ok: back },
    { label: b ? `Sell what they know to ${nameIn(b)}` : 'Sell what they know', hint: b ? `${nameIn(b, true)} take them in and pay ${resText(price(b))} for what they know. ${name.charAt(0).toUpperCase() + name.slice(1)} will hear who sold it.` : `You'd need to know an enemy of ${name} who will talk to you.`, ok: !!b },
  ];
}

/** 0: keep them, 1: hand them back, 2: send them on, 3: send them back as your spy, 4: sell what they know. */
export function answerPast(s: GameState, choice: number, log: Log): void {
  const st = s.stranger;
  if (!st?.past) return;
  const id = st.past;
  const f = s.factions[id];
  const d = FACTIONS[id];
  const v = st.v;
  if ((choice === 1 || choice === 3) && !canHandBack(s, id)) return;
  const b = buyer(s, id);
  if (choice === 4 && !b) return;
  s.stranger = null;
  if (choice === 3) {
    // Back home "on their own", so no thanks for it, and no anger either
    log(`🕵 ${v.name} walked back to ${nameIn(id)} as if they'd lost their nerve. Now they're yours.`);
    sendSpy(s, v, id, log, true); // they count as one of the faction's people again
    return;
  }
  if (choice === 4 && b) {
    const fb = s.factions[b];
    const paid: Record<string, number> = {};
    for (const [r, n] of Object.entries(price(b))) {
      const got = takeFrom(fb, r as never, n);
      if (got > 0) { paid[r] = got; s.res[r as keyof typeof s.res] += got; }
    }
    fb.people++;
    moodChange(s, b, 12, log);
    moodChange(s, id, -10, log, false);
    if (id === 'grid') s.engineer = 'kept'; // the Grid lost their engineer all the same
    log(`${FACTIONS[b].icon} ${FACTIONS[b].name} took ${v.name} and what they know${Object.keys(paid).length ? `, and paid you ${resText(paid)}` : ', but had nothing to pay with'}.`);
    deed(s, `You sold ${v.name}, who ran from ${nameIn(id)}, to ${nameIn(b)} for what they knew.`, -4);
    return;
  }
  if (choice === 2) {
    log(`🚶 You sent ${v.name} on. They walked off down the road with what they know.`);
    deed(s, `You sent ${v.name}, who ran from ${nameIn(id)}, on down the road.`, -2);
    return;
  }
  if (choice === 1) {
    f.people++;
    moodChange(s, id, PAST.THANKS, log);
    deed(s, `You handed ${v.name} back to ${nameIn(id)}, the people they ran from.`, -10);
    switch (id) {
      case 'tollmen': {
        const got = takeFrom(f, 'ammo', PAST.TOLL_PAY);
        s.res.ammo += got;
        log(`${d.icon} The Tollmen came for ${v.name} and paid you ${Math.floor(got)} ammo. Nobody saw ${v.name} again.`);
        break;
      }
      case 'choir':
        f.tells = s.time + PAST.TELLS_DAYS * 24;
        log(`${d.icon} The Choir walked ${v.name} home, singing. For the next ${PAST.TELLS_DAYS} days they'll tell you where the hordes are heading.`);
        aimHordes(s, log, false); // and what they know now, they tell you now
        break;
      case 'mercy': {
        log(`${d.icon} Mercy Ward took ${v.name} back to Ward 3.`);
        const n = s.humGiven ?? 0;
        s.humGiven = n + 1;
        const note = HUM_NOTES[n];
        if (note && !s.notes.includes(note.id)) {
          s.notes.push(note.id);
          log(`${d.icon} Their cure research moves on. They sent back a page of what they've found: it's in the Journal.`);
        }
        break;
      }
      case 'guard':
        log(`${d.icon} Two soldiers marched ${v.name} back up the north road. The lieutenant sent you a nod, and the orders they never talk about.`);
        if (!s.notes.includes('guard-truth')) s.notes.push('guard-truth');
        break;
      case 'kindled':
        log(`${d.icon} The Kindled took ${v.name} into the street and lit the fire. You could see the smoke from the gate.`);
        moraleAll(s, -6);
        break;
      case 'ledger':
        s.debts = [];
        s.res.food += 20;
        log(`${d.icon} The Ledger took ${v.name} and the books back. Whatever you owed them is struck out, and they sent 20 food with their thanks.`);
        break;
      case 'grid':
        s.engineer = 'back';
        f.plant = Math.min(PLANT.COST - 1, (f.plant ?? 0) + PAST.ENGINEER_BOOST);
        log(`${d.icon} The Grid took ${v.name} back. Work on the plant picks up.`);
        break;
    }
    return;
  }
  // Keep them
  s.survivors.push(v);
  moraleAll(s, W.JOINED);
  log(`🚶 ${v.name} is in.`);
  moodChange(s, id, PAST.ANGER, log, false);
  deed(s, `You kept ${v.name}, who ran from ${nameIn(id)}, and didn't give them up.`, 6);
  switch (id) {
    case 'tollmen':
      s.alarmTrick = true;
      log('🚨 You know the car-alarm trick now: lures are louder and safer, and pull the Hollows from the streets too, onto anyone you like.');
      moodChange(s, 'tollmen', -15, log, false);
      if (f.met) raid(s, 'tollmen', log); // they come for their secret
      break;
    case 'choir':
      s.bell = true;
      s.bells = PAST.BELL_NIGHTS;
      log('🔔 The hand bell is yours. Ring it in a fight to pull the Hollows to whoever rings it.');
      break;
    case 'mercy':
      log('🎧 They hear the Hum, slower than anyone you\'ve seen. They hear what the Hollows hear.');
      break;
    case 'grid':
      s.engineer = 'kept';
      log('⚡ Without their engineer, the Grid will be slow with the plant.');
      break;
    case 'guard':
      s.northWay = true;
      log('🧭 They know where the north line can be crossed without the Guard seeing.');
      if (f.met) raid(s, 'guard', log); // the Guard come for their deserter
      break;
    case 'kindled':
      v.hum = 0; // they hear it: it's only just begun
      s.firebombs = true;
      log('🔥 They show you how the Kindled make firebombs: fires in a fight take less wood and burn hotter.');
      if (f.met) raid(s, 'kindled', log); // the Kindled come for what's theirs to burn
      break;
    case 'ledger':
      s.books = true;
      if (!s.notes.includes('ledger-truth')) s.notes.push('ledger-truth');
      log('📒 You have the Ledger\'s books. Who owes them, and who paid for what before all this: the last page is in the Journal.');
      if (f.met) raid(s, 'ledger', log); // collectors come for the books
      break;
  }
}

/** At dusk, after you kept the Choir's runaway: bells outside your fence, calling the Hollows. */
export function choirBells(s: GameState, log: Log): number {
  if (!s.bells || s.factions.choir.gone) return 0;
  s.bells--;
  s.noise.base = (s.noise.base ?? 0) + 2;
  log('🔔 Bells in the dark outside the fence, slow and patient. The Choir want their bell back, and they\'re calling the Hollows to your gate.');
  return PAST.BELL_DRAW;
}
