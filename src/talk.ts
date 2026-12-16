// Talk at the base (step 15f): now and then someone says a short line, shown in a little speech
// bubble over their head. What's really going on comes first (a death, short food, a dark night,
// the Hum, a horde about, the plant's lights, winter), then small talk: what they're doing, who
// they are, dark jokes, and two people talking back and forth at supper or the fire. Rarely,
// someone lets slip a story clue, or where something good was hidden: that stash goes on the map,
// and it's really there. The best lines go into the Journal. Every line here is our own writing.
//
// Talk changes nothing about the rules, except a stash, which is real goods. Who said what
// lately is kept in memory; what must last (lines that come once a game, the Journal's lines,
// the stash) is in the save.

import { TOLD_SEE, reveal } from './fog';
import type { ResourceId } from './data';
import { GameState, Survivor, home, isBedtime } from './state';
import { birthdayWho, heardFrom, hollowsNear, lifeOf } from './life';
import { darkest, hears } from './hum';
import { plantOn } from './plant';
import { seasonOf } from './weather';
import { isNight } from './zones';
import { SITE_POS, cityZone, the, zonesFor } from './city';
import type { FactionId } from './factions';
import { moraleAll } from './wellbeing';
import { HOUR_SECONDS, MAP_SIZE } from './data';

type Log = (msg: string) => void;

/** A line someone is saying now (or soon, in a talk between two). */
export interface Bubble { id: number; text: string; from: number; until: number }
/** A line kept in the Journal. */
export interface Heard { day: number; text: string }
/** Somewhere a survivor said something good was hidden. */
export interface Stash { id: string; zone: string; who: string }

const KEEP_HEARD = 40; // lines kept in the Journal
const LINE_WAIT = 72; // game hours before the same line can come again
const TOPIC_WAIT = 12; // ...and before anyone brings up the same thing again
const GAP: [number, number] = [1.4, 3.8]; // game hours between one line (or talk) and the next
const ONCE_CHANCE = 0.06; // each time someone speaks: a story clue or an oddity, while any are left
const SECRET_CHANCE = 0.05; // ...or a stash, with none waiting to be found
const TALK_CHANCE = 0.35; // small talk between two, when two are together

// ---------- The lines ----------

interface Ctx {
  s: GameState;
  day: number; // from 1
  h: number;
  dead: string | null; // fell in the last day and a half
  hum: Survivor | null; // someone here who hears the Hum
}

interface Line {
  id: string;
  say: string | string[]; // one line, or a talk: the first speaker, the second, the first...
  topic: string;
  react?: boolean; // about what's happening now: comes before small talk
  when?: (c: Ctx) => boolean;
  who?: (v: Survivor, c: Ctx) => boolean;
  once?: boolean; // story clues, secrets and oddities: once a game
  best?: boolean; // into the Journal, the first time it's heard
  stash?: string; // a secret: where the stash is (see STASHES)
}

const doing = (d: string) => (v: Survivor) => lifeOf(v)?.doing === d;
const trait = (t: Survivor['trait']) => (v: Survivor) => v.trait === t;
const night = (c: Ctx) => isNight(c.s.time);
const foodShort = (c: Ctx) => c.s.hungerHours > 0 || c.s.res.food < home(c.s).length * 6;
const waterShort = (c: Ctx) => c.s.thirstHours > 0 || c.s.res.water < home(c.s).length * 4;
const hordeNear = (c: Ctx) => {
  const me = SITE_POS[c.s.site];
  return c.s.hordes.some((h) => Math.hypot(h.x - me.x, h.y - me.y) < 2.5);
};
const foughtLastNight = (c: Ctx) => !!c.s.marks?.some((m) => m.k === 'blood' && m.day === c.day - 1) && c.h < 16;
const gone = (id: FactionId) => (c: Ctx) => c.s.factions[id].gone && c.s.factions[id].met;

const LINES: Line[] = [
  // ----- Reacting to the world -----
  { id: 'dead-plate', topic: 'dead', react: true, when: (c) => !!c.dead, say: 'I keep setting a plate for {dead}.' },
  { id: 'dead-smoke', topic: 'dead', react: true, when: (c) => !!c.dead, say: '{dead} still owes me a smoke. Guess that\'s that.' },
  { id: 'dead-say', topic: 'dead', react: true, when: (c) => !!c.dead, say: 'Somebody should say something about {dead}. I can\'t.' },
  { id: 'dead-brave', topic: 'dead', react: true, when: (c) => !!c.dead, who: trait('brave'), say: '{dead} went down swinging. There are worse ways.' },
  { id: 'dead-glutton', topic: 'dead', react: true, when: (c) => !!c.dead, who: trait('glutton'), say: '{dead} always gave me the heel of the bread. Who\'s going to do that now?' },
  // The leader gone (group.ts, step 16)
  { id: 'mourn-1', topic: 'mourn', react: true, when: (c) => (c.s.mourn ?? 0) > c.s.time, say: 'I keep turning round to ask {lost} what to do.' },
  { id: 'mourn-2', topic: 'mourn', react: true, when: (c) => (c.s.mourn ?? 0) > c.s.time, say: '{lost} held this place together with spit and stubbornness. Now what?' },
  { id: 'mourn-3', topic: 'mourn', react: true, when: (c) => (c.s.mourn ?? 0) > c.s.time && c.s.leader !== undefined, say: '{chief} in charge. Huh. Give it time, I suppose.' },
  { id: 'mourn-4', topic: 'mourn', react: true, when: (c) => (c.s.mourn ?? 0) > c.s.time, who: trait('brave'), say: 'Grieve later. The Hollows don\'t care who leads.' },
  { id: 'funeral-1', topic: 'funeral', react: true, who: doing('funeral'), say: 'Rest easy, {grave}. We\'ll keep the fire going.' },
  { id: 'funeral-2', topic: 'funeral', react: true, who: doing('funeral'), say: '{grave} would have hated this. All of us standing round, staring.' },
  { id: 'funeral-3', topic: 'funeral', react: true, who: doing('funeral'), say: 'Ground\'s too hard for digging. Too hard for all of it.' },
  { id: 'ring-1', topic: 'ring', react: true, who: doing('ring'), say: 'Break it up! ...All right, one more swing.' },
  { id: 'ring-2', topic: 'ring', react: true, who: doing('ring'), say: 'Save it for the Hollows, you idiots!' },
  { id: 'greet-1', topic: 'greet', react: true, who: doing('greet'), say: 'You\'re back! Anyone hurt?' },
  { id: 'greet-2', topic: 'greet', react: true, who: doing('greet'), say: 'Look who didn\'t get eaten!' },
  { id: 'bday-1', topic: 'bday', react: true, when: (c) => !!birthdayWho(c.s) && c.h >= 18, who: (v, c) => v.id !== birthdayWho(c.s)!.id, say: 'Happy birthday, {bday}. Don\'t make a wish. Look where the last ones got us.' },
  { id: 'bday-2', topic: 'bday', react: true, when: (c) => !!birthdayWho(c.s) && c.h >= 18, who: (v, c) => v.id === birthdayWho(c.s)!.id, say: 'Peaches and a candle. Best birthday in years. Don\'t tell anyone I said that.' },
  { id: 'noise-1', topic: 'noise', react: true, when: (c) => !!heardFrom(c.s), say: 'That came from the {dir}. Somebody\'s having a bad day.' },
  { id: 'noise-2', topic: 'noise', react: true, when: (c) => !!heardFrom(c.s), say: 'Shots. Over {dir}. Everyone stay off the fence.' },
  { id: 'food-bread', topic: 'food', react: true, when: foodShort, say: 'I dreamed about bread. Just bread. Plain.' },
  { id: 'food-count', topic: 'food', react: true, when: foodShort, say: 'If you\'re counting the cans, stop. It doesn\'t help.' },
  { id: 'food-belt', topic: 'food', react: true, when: foodShort, say: 'Ran out of holes in my belt. Made a new hole.' },
  { id: 'food-glutton', topic: 'food', react: true, when: foodShort, who: trait('glutton'), say: 'I counted the cans twice. Then I counted them again, slower.' },
  { id: 'water-1', topic: 'water', react: true, when: waterShort, say: 'Tongue feels like an old boot.' },
  { id: 'water-2', topic: 'water', react: true, when: waterShort, say: 'One good rain. That\'s all. One.' },
  { id: 'moon-1', topic: 'moon', react: true, when: (c) => darkest(c.s), say: 'No moon tonight. Keep your voice down.' },
  { id: 'moon-2', topic: 'moon', react: true, when: (c) => darkest(c.s), say: 'Can\'t see my own hand. Don\'t like it.' },
  { id: 'moon-quiet', topic: 'moon', react: true, when: (c) => darkest(c.s), who: trait('quiet'), say: 'A night like this, you can hear them breathing out there.' },
  { id: 'hum-other', topic: 'hum', react: true, when: (c) => !!c.hum, who: (v, c) => v !== c.hum, say: '{hum} hasn\'t slept in three days. Just sits there, listening.' },
  { id: 'hum-tune', topic: 'hum', react: true, when: (c) => !!c.hum, who: (v, c) => v !== c.hum, say: 'Caught {hum} humming at the fence. Same three notes, over and over.' },
  { id: 'hum-self', topic: 'hum', react: true, who: (v) => hears(v), say: 'Do you hear that? ...No. Nothing. Forget I said it.' },
  { id: 'horde-birds', topic: 'horde', react: true, when: hordeNear, say: 'The birds left the trees an hour ago. All of them.' },
  { id: 'horde-ground', topic: 'horde', react: true, when: hordeNear, say: 'Too quiet out there. Something big is on the move.' },
  { id: 'horde-brave', topic: 'horde', react: true, when: hordeNear, who: trait('brave'), say: 'A horde\'s just a lot of them in a row. We\'ve got a fence.' },
  { id: 'crows-1', topic: 'crows', react: true, when: (c) => hollowsNear(c.s) && !hordeNear(c), say: 'The crows just went. All at once.' },
  { id: 'crows-2', topic: 'crows', react: true, when: (c) => hollowsNear(c.s) && !hordeNear(c), say: 'Something\'s in the trees. I can feel it looking.' },
  { id: 'plant-1', topic: 'plant', react: true, when: (c) => plantOn(c.s) && night(c), say: 'Lights at the plant. Feels like the old days. Feels wrong.' },
  { id: 'plant-2', topic: 'plant', react: true, when: (c) => plantOn(c.s) && night(c), say: 'Whole town dark but that one glow. Like a porch light left on for someone.' },
  { id: 'gone-mercy', topic: 'gone', react: true, when: gone('mercy'), say: 'The hospital\'s gone dark. Who\'s going to stitch us up now?' },
  { id: 'gone-tollmen', topic: 'gone', react: true, when: gone('tollmen'), say: 'Nobody on the bridge anymore. Free crossing. Doesn\'t feel free.' },
  { id: 'gone-choir', topic: 'gone', react: true, when: gone('choir'), say: 'No more bells from the church. I used to hate those bells.' },
  { id: 'gone-grid', topic: 'gone', react: true, when: gone('grid'), say: 'The Grid\'s gone. Nobody\'s turning the lights back on now.' },
  { id: 'winter-toes', topic: 'cold', react: true, when: (c) => seasonOf(c.s) === 'winter', say: 'Can\'t feel my toes. Can\'t feel my opinions either.' },
  { id: 'winter-hot', topic: 'cold', react: true, when: (c) => seasonOf(c.s) === 'winter', say: 'Remember being too hot? Me neither.' },
  { id: 'winter-fire', topic: 'cold', react: true, when: (c) => seasonOf(c.s) === 'winter' && night(c), say: 'Scoot over. Your side of the fire is warmer.' },
  { id: 'heat-1', topic: 'sky', react: true, when: (c) => c.s.weather.kind === 'heat', say: 'This heat. The Hollows don\'t sweat. That\'s what gets me.' },
  { id: 'rain-1', topic: 'sky', react: true, when: (c) => c.s.weather.kind === 'rain' || c.s.weather.kind === 'storm', say: 'Rain\'s good. Slows them down. Slows me down too.' },
  { id: 'fog-1', topic: 'sky', react: true, when: (c) => c.s.weather.kind === 'fog', say: 'Fog like this, the fence could be gone and we\'d never know.' },
  { id: 'snow-1', topic: 'sky', react: true, when: (c) => c.s.weather.kind === 'snow', say: 'Snow\'s pretty. For about a minute.' },
  { id: 'fought-1', topic: 'fought', react: true, when: foughtLastNight, say: 'My hands still won\'t stop shaking.' },
  { id: 'fought-2', topic: 'fought', react: true, when: foughtLastNight, say: 'Somebody hose the fence down. I can\'t look at it.' },
  { id: 'fought-brave', topic: 'fought', react: true, when: foughtLastNight, who: trait('brave'), say: 'Good night\'s work, that. Same again tonight?' },
  { id: 'trip-1', topic: 'trip', react: true, when: (c) => c.s.trip?.kind === 'squad', say: 'They should be back by now. ...Shouldn\'t they?' },
  { id: 'bells-1', topic: 'bells', react: true, when: (c) => (c.s.bells ?? 0) > 0 && night(c), say: 'Those bells again. Like they\'re calling something in.' },
  { id: 'fire-1', topic: 'wildfire', react: true, when: (c) => c.s.wildfire > 0, say: 'Smoke\'s thick today. The woods are still going.' },
  { id: 'quiet-1', topic: 'quiet', react: true, when: (c) => c.s.quiet, say: 'No fire, no noise. Living like mice.' },
  { id: 'low-1', topic: 'mood', react: true, who: (v) => v.morale < 30, say: 'What are we even doing here.' },
  { id: 'low-2', topic: 'mood', react: true, who: (v) => v.morale < 30, say: 'Some days I think the Hollows have the right idea.' },
  { id: 'hurt-1', topic: 'hurt', react: true, who: (v) => v.injury >= 4, say: 'Don\'t make me laugh. Ribs.' },
  { id: 'bit-1', topic: 'bit', react: true, who: (v) => v.infected > 0, say: 'It\'s just a scratch. It\'s just a scratch.' },

  // ----- What they're doing -----
  { id: 'do-smoke', topic: 'smoke', who: doing('smoke'), say: 'These\'ll kill me one day. They\'ll have to get in line.' },
  { id: 'do-smoke2', topic: 'smoke', who: doing('smoke'), say: 'Last pack in the county, probably. Making it count.' },
  { id: 'do-read', topic: 'read', who: doing('read'), say: 'Third time through this book. The butler did it. Still a shock.' },
  { id: 'do-read2', topic: 'read', who: doing('read'), say: 'Somebody tore out the last page. Who does that?' },
  { id: 'do-gun', topic: 'gun', who: doing('gun'), say: 'Clean gun, clear head.' },
  { id: 'do-sweep', topic: 'sweep', who: doing('sweep'), say: 'Nobody sweeps the end of the world. Except me, apparently.' },
  { id: 'do-whittle', topic: 'whittle', who: doing('whittle'), say: 'It\'s a bird. Or a fish. It hasn\'t decided yet.' },
  { id: 'do-cards', topic: 'cards', who: doing('cards'), say: 'You\'re cheating. ...I can tell. Your ears go red.' },
  { id: 'do-meal', topic: 'meal', who: doing('meal'), say: 'Beans again. My favourite. My only.' },
  { id: 'do-meal2', topic: 'meal', who: doing('meal'), say: 'Whoever cooked this: I forgive you.' },
  { id: 'do-fire', topic: 'fire', who: doing('fire'), say: 'Best part of the day, this. Fire and nobody screaming.' },
  { id: 'do-cry', topic: 'cry', who: doing('cry'), say: '...I\'m fine. Go away. I\'m fine.' },
  { id: 'do-watch', topic: 'watch', who: (v, c) => !!v.watch && isBedtime(c.s.time), say: 'Quiet out there. I hate it when it\'s quiet.' },
  { id: 'do-watch2', topic: 'watch', who: (v, c) => !!v.watch && isBedtime(c.s.time), say: 'Counting fence posts to stay awake. Two hundred and twelve. Same as last night.' },

  // ----- Who they are -----
  { id: 'me-clumsy', topic: 'me', who: trait('clumsy'), say: 'Sorry. That noise was me. Sorry.' },
  { id: 'me-leader', topic: 'me', who: trait('leader'), say: 'We\'re doing all right, you know. Better than all right.' },
  { id: 'me-lucky', topic: 'me', who: trait('lucky'), say: 'Found a coin heads-up this morning. Today\'s ours.' },
  { id: 'me-owl', topic: 'me', who: trait('nightowl'), when: night, say: 'Everyone\'s asleep. My favourite time.' },
  { id: 'me-tough', topic: 'me', who: trait('tough'), say: 'Hurt? Nah. That was on purpose.' },
  { id: 'me-hard', topic: 'me', who: trait('hardworker'), say: 'Sitting still makes my hands itch.' },
  { id: 'me-quick', topic: 'me', who: trait('quick'), say: 'Rule one: be faster than the slowest one. Nothing personal.' },
  { id: 'me-glutton', topic: 'me', who: trait('glutton'), when: (c) => !foodShort(c), say: 'Is anyone finishing that? Asking for me.' },
  { id: 'me-quiet', topic: 'me', who: trait('quiet'), say: '...' },
  { id: 'me-brave', topic: 'me', who: trait('brave'), say: 'Scared? Course I\'m scared. I just do it scared.' },

  // ----- Your name on the road (reputation.ts): why they came, and what people say -----
  { id: 'came-kind', topic: 'came', who: (v) => v.came === 'kind', say: 'Everyone on the road said you\'d take anybody. I didn\'t believe it till the gate opened.' },
  { id: 'came-kind2', topic: 'came', who: (v) => v.came === 'kind', say: 'I walked three days on a story about this place. Turned out true. That never happens.' },
  { id: 'came-cold', topic: 'came', who: (v) => v.came === 'cold', say: 'They said don\'t bother with this place. I had nowhere else to try.' },
  { id: 'came-cold2', topic: 'came', who: (v) => v.came === 'cold', say: 'I keep waiting for you lot to throw me out. Like they said you would.' },
  { id: 'came-feared', topic: 'came', who: (v) => v.came === 'feared', say: 'I heard nobody pushes you around. I\'m tired of being pushed.' },
  { id: 'group-1', topic: 'group', when: (c) => c.day > 3 && c.s.leader !== undefined, say: '{chief} hasn\'t slept proper in a week. Someone make them.' },
  { id: 'group-2', topic: 'group', when: (c) => c.day > 6, say: 'The {group}. Sounds like a real outfit, said out loud.' },
  { id: 'group-3', topic: 'group', when: (c) => c.day > 10 && Object.values(c.s.factions).some((f) => f.rival && !f.gone), say: 'The big crews talk about us now. Not sure that\'s good.' },
  { id: 'name-kind', topic: 'name', when: (c) => (c.s.rep?.kind ?? 0) >= 50, say: 'Folk on the road call this place the open gate. Don\'t let it go to your head.' },
  { id: 'name-cold', topic: 'name', when: (c) => (c.s.rep?.kind ?? 0) <= -40, say: 'People out there say we\'re no better than the Tollmen. Maybe they\'re right.' },
  { id: 'name-fear', topic: 'name', when: (c) => (c.s.rep?.fear ?? 0) >= 45, say: 'Trucks slow down when they pass us now. Did you notice that?' },
  { id: 't-name', topic: 'talk', when: (c) => (c.s.rep?.kind ?? 0) <= -25, say: ['That one at the gate yesterday. Where do you think they went?', 'Down the road.', 'And then?', 'Don\'t.'] },

  // ----- Dark jokes and small talk -----
  { id: 'j-toaster', topic: 'joke', best: true, say: 'Day {day}. Still no working toaster. The real tragedy.' },
  { id: 'j-well', topic: 'joke', best: true, say: 'If the Hollows ever learn to climb, I\'m moving into the well.' },
  { id: 'j-accountant', topic: 'joke', best: true, say: 'I used to be an accountant. Now I count cans. Same job, honestly.' },
  { id: 'j-hammer', topic: 'joke', best: true, say: 'Who keeps putting the hammer back in the wrong crate? I will find you.' },
  { id: 'j-coffee', topic: 'joke', say: 'I miss coffee more than I miss most people.' },
  { id: 'j-toothbrush', topic: 'joke', say: 'Found a toothbrush today. Felt like Christmas.' },
  { id: 'j-snore', topic: 'joke', say: 'Somebody snores like a chainsaw. Not naming names. {other}.' },
  { id: 'j-feet', topic: 'joke', say: 'My feet have opinions about this place. Strong ones.' },
  { id: 'j-weekend', topic: 'joke', say: 'Remember weekends? What were they even for?' },
  { id: 'j-shower', topic: 'joke', best: true, say: 'I\'d kill for a hot shower. Well. I\'d think about it.' },
  { id: 'j-stretch', topic: 'joke', say: 'Every night I say tomorrow I\'ll start stretching.' },
  { id: 'j-bored', topic: 'joke', best: true, say: 'If I die, tell them it was boredom. Get there first, boredom.' },
  { id: 'j-dentist', topic: 'joke', say: 'One good thing about the end of the world: no more dentist.' },
  { id: 'j-cat', topic: 'joke', when: (c) => c.day >= 4, say: 'That cat is the only one here who sleeps well.' },
  { id: 'j-hens', topic: 'joke', best: true, when: (c) => c.s.site === 'farmstead', say: 'Rule one: don\'t name the hens. ...That one\'s Doris.' },
  { id: 'j-goat', topic: 'joke', when: (c) => c.s.site === 'farmstead', say: 'The goat looked at me funny again. I think it knows something.' },
  { id: 'j-pumps', topic: 'joke', when: (c) => c.s.site === 'gasstation', say: 'Checked the pumps again. Still empty. Hope\'s a habit, like smoking.' },
  { id: 'j-echo', topic: 'joke', when: (c) => c.s.site === 'warehouse', say: 'Everything echoes in here. Every cough sounds like one of them.' },
  { id: 'j-radio', topic: 'joke', when: (c) => c.s.broadcasts > 0, say: 'North Light. Sounds like a cereal. "Part of a balanced breakfast."' },

  // ----- Two people talking -----
  { id: 't-moon', topic: 'talk', best: true, say: ['You think there\'s still people on the moon?', 'There were never people on the moon.', '...Well, that\'s worse.'] },
  { id: 't-eat', topic: 'talk', best: true, say: ['First thing you\'ll eat when it\'s over?', 'Who says it\'ll be over?', 'Fine. First thing you\'ll eat tomorrow?', 'Beans.', 'Living the dream.'] },
  { id: 't-remember', topic: 'talk', best: true, say: ['Do you think they remember anything? The Hollows.', 'I hope not.', '...Yeah. Me too.'] },
  { id: 't-boots', topic: 'talk', best: true, say: ['If you turn, I\'m keeping your boots.', 'If I turn, I\'m coming back for my boots.'] },
  { id: 't-show', topic: 'talk', best: true, say: ['Did you ever finish that show? The one with the lawyers.', 'Power went out two episodes from the end.', 'So you\'ll never know.', 'I\'ll never know.'] },
  { id: 't-watch', topic: 'talk', say: ['Your turn on watch.', 'I did it yesterday.', 'You did it the day before yesterday.', '...That\'s not how days work.'] },
  { id: 't-before', topic: 'talk', best: true, say: ['What did you do, before?', 'Sold insurance.', 'Huh. How\'s that going?', 'Nobody\'s covered.'] },
  { id: 't-stars', topic: 'talk', when: night, say: ['Never saw this many stars before the power went.', 'Silver linings.', 'Don\'t. Don\'t ruin it.'] },
  { id: 't-hum', topic: 'talk', best: true, when: (c) => !!c.hum, say: ['Do you hear something? Like a fridge, far off.', 'There aren\'t any fridges anymore.', 'Yeah. That\'s what bothers me.'] },
  { id: 't-cans', topic: 'talk', react: true, when: foodShort, say: ['How many cans left?', 'Enough.', 'That\'s not a number.', 'It\'s the only one I\'ve got.'] },
  { id: 't-dead', topic: 'talk', react: true, best: true, when: (c) => !!c.dead, say: ['Did {dead} have family?', 'A sister. Up north, somewhere.', 'Someone should tell her.', 'Someone should.'] },
  { id: 't-cold', topic: 'talk', when: (c) => seasonOf(c.s) === 'winter', say: ['Sleep closer to the fire tonight.', 'I\'d sleep in the fire if it was warm.', 'It is warm. That\'s the problem.'] },

  // ----- Story clues: once a game, about the Hum -----
  { id: 'clue-earplugs', topic: 'clue', once: true, best: true, say: 'My cousin drove a truck of earplugs north the first week. Came back on foot. Never said why.' },
  { id: 'clue-clinic', topic: 'clue', once: true, best: true, say: 'That summer the sleep clinic had a line round the block. Nobody in town could sleep.' },
  { id: 'clue-tune', topic: 'clue', once: true, best: true, say: '♪ Hm, hm-hmm... ♪ What? I don\'t know where it\'s from. It\'s just stuck in my head.' },
  { id: 'clue-ward3', topic: 'clue', once: true, best: true, say: 'My aunt nursed nights at Mercy. Ward 3. She\'d come home and scrub her hands for an hour.' },
  { id: 'clue-dogs', topic: 'clue', once: true, best: true, say: 'Every dog on our street ran off the same night. South. All of them.' },
  { id: 'clue-river', topic: 'clue', once: true, best: true, say: 'Before the TV went, they kept saying "stay south of the river". Never said what was north.' },

  // ----- Oddities: one survivor in a hundred ever says these -----
  { id: 'odd-deja', topic: 'odd', once: true, best: true, say: 'I\'ve been here before. This exact day. The crows sat in the same places.' },
  { id: 'odd-magic', topic: 'odd', once: true, best: true, say: 'I was a magician, before. Watch me make this can of beans disappear. ...That was the trick. I was hungry.' },
  { id: 'odd-letters', topic: 'odd', once: true, best: true, when: (c) => c.s.broadcasts > 0, say: 'I write a letter to the radio voice every night. I don\'t send them. Where would I send them?' },
];

// ---------- Stashes ----------

interface StashDef {
  zone: string;
  where: string; // for the map
  found: string; // what they found
  res?: Partial<Record<ResourceId, number>>;
  morale?: number; // for everyone at home
}

/** Where the secrets point. Each is real: whoever goes there brings it home. */
export const STASHES: Record<string, StashDef> = {
  'stash-whiskey': {
    zone: 'outdoor', where: 'a tackle box under the boat shed', morale: 8,
    found: 'a tackle box with two bottles of good whiskey in it. Everyone gets a mouthful tonight.',
  },
  'stash-shells': { zone: 'maple-row', where: 'a box buried under the swing at number 14', res: { ammo: 20 }, found: 'a box of shells, wrapped in a bin bag, under the swing.' },
  'stash-tins': { zone: 'diner', where: 'a chest of tins behind the walk-in', res: { food: 30 }, found: 'the cook\'s chest of tins: peaches, beans and coffee.' },
  'stash-tools': { zone: 'school', where: 'the shop teacher\'s cabinet behind the kiln', res: { materials: 30 }, found: 'the shop teacher\'s good tools, oiled and wrapped.' },
  'stash-tank': { zone: 'motel', where: 'the toilet tank in Room 9', res: { ammo: 15 }, found: 'a bag of rifle shells in the toilet tank of Room 9. Dry, somehow.' },
  'stash-dock': { zone: 'hardware', where: 'a crawlspace under the loading dock', res: { materials: 20, wood: 15 }, found: 'Old Pete\'s crawlspace: nails, rope, tarps and a stack of dry boards.' },
};

LINES.push(
  { id: 'stash-whiskey', topic: 'secret', once: true, best: true, stash: 'stash-whiskey', say: 'My dad hid his good whiskey in a tackle box under the boat shed, behind the Outdoor Store. Never told my mother.' },
  { id: 'stash-shells', topic: 'secret', once: true, best: true, stash: 'stash-shells', say: 'We buried a box of shells under the swing at number 14, Maple Row. Dad said "just in case". It was a case.' },
  { id: 'stash-tins', topic: 'secret', once: true, best: true, stash: 'stash-tins', say: 'The diner\'s cook kept a chest of tins behind the walk-in. Said the end was coming. He was right, and dead, but right.' },
  { id: 'stash-tools', topic: 'secret', once: true, best: true, stash: 'stash-tools', say: 'Mr. Hale, the shop teacher, locked his good tools behind the kiln at the high school. I know where he kept the key.' },
  { id: 'stash-tank', topic: 'secret', once: true, best: true, stash: 'stash-tank', say: 'My uncle lived in Room 9 at the motel. Kept his rifle shells in the toilet tank. Said nobody robs a toilet.' },
  { id: 'stash-dock', topic: 'secret', once: true, best: true, stash: 'stash-dock', say: 'There\'s a crawlspace under the hardware store\'s loading dock. Old Pete stocked it like a bunker.' },
);

// ---------- Who's saying what ----------

const bubbles: Bubble[] = [];
const lastSaid = new Map<string, number>(); // line id: game time
const topicSaid = new Map<string, number>();
let nextAt = 0;
let gameSeen = -1;

/** For the base screen: the lines being said right now. */
export const bubblesNow = (s: GameState): Bubble[] => bubbles.filter((b) => s.time >= b.from && s.time < b.until);

/** The game's speed (1×, 2×, 3×): bubbles are timed in real seconds, so a faster game doesn't rush them. */
let talkSpeed = 1;
export const setTalkSpeed = (n: number): void => {
  talkSpeed = Math.max(1, n);
};

/** How long a line stays up, in game hours: about 3 to 7 real seconds, whatever the speed. */
const lasts = (text: string) => ((3.2 + text.length * 0.07) * talkSpeed) / HOUR_SECONDS;
const between = (a: number, b: number) => a + Math.random() * (b - a);
const any = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Who can talk now: up and about outside (habits, meals, the fire, a moment), or on night watch. */
function talkers(s: GameState): Survivor[] {
  return s.survivors.filter((v) => !v.away && !v.sleeping && (lifeOf(v) || (v.watch && isBedtime(s.time))));
}

function ctxOf(s: GameState): Ctx {
  const now = s.time;
  const g = s.graves?.length ? s.graves[s.graves.length - 1] : null;
  const fell = g && (g.at ?? (g.day - 1) * 24 + 12);
  return {
    s,
    day: Math.floor(now / 24) + 1,
    h: ((now % 24) + 24) % 24,
    dead: g && fell !== null && now - fell! < 36 ? g.name : null,
    hum: home(s).find(hears) ?? null,
  };
}

/** Which way a noise came from, in words. */
function dirOf(s: GameState): string {
  const h = heardFrom(s);
  if (!h) return 'east';
  const dx = h.x - MAP_SIZE / 2;
  const dy = h.y - MAP_SIZE / 2;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
}

function fill(text: string, s: GameState, c: Ctx, me: Survivor, other: Survivor | null): string {
  const grave = s.graves?.length ? s.graves[s.graves.length - 1].name : 'them';
  return text
    .replace(/\{name\}/g, me.name)
    .replace(/\{other\}/g, other?.name ?? 'You know who')
    .replace(/\{dead\}/g, c.dead ?? grave)
    .replace(/\{grave\}/g, grave)
    .replace(/\{hum\}/g, c.hum?.name ?? 'Someone')
    .replace(/\{bday\}/g, birthdayWho(s)?.name ?? 'you')
    .replace(/\{day\}/g, String(c.day))
    .replace(/\{dir\}/g, dirOf(s))
    .replace(/\{lost\}/g, s.leaderLost ?? 'the boss')
    .replace(/\{chief\}/g, s.survivors.find((v) => v.id === s.leader)?.name ?? 'whoever\'s in charge')
    .replace(/\{group\}/g, (s.group?.name ?? 'us').replace(/^the /i, ''));
}

/** Can this line be said now (by someone in the list)? Returns who could say it. */
function sayers(l: Line, c: Ctx, people: Survivor[]): Survivor[] {
  const s = c.s;
  const now = s.time;
  if (l.once && s.said?.includes(l.id)) return [];
  if (!l.once && now - (lastSaid.get(l.id) ?? -999) < LINE_WAIT) return [];
  if (now - (topicSaid.get(l.topic) ?? -999) < TOPIC_WAIT) return [];
  if (l.when && !l.when(c)) return [];
  if (l.stash) {
    const d = STASHES[l.stash];
    const z = d && cityZone(d.zone);
    if (!z || s.stash || !zonesFor(s.site).includes(z) || s.city[z.id]?.holder) return [];
  }
  let who = people.filter((v) => !l.who || l.who(v, c));
  // The funeral, a fight and meeting the squad take everyone's mind: only those lines then
  const caught = (v: Survivor) => ['funeral', 'ring', 'brawl', 'greet'].includes(lifeOf(v)?.doing ?? '');
  if (!['funeral', 'ring', 'greet'].includes(l.topic)) who = who.filter((v) => !caught(v));
  if (l.topic === 'odd') who = who.filter((v) => oddOne(s, v, l.id));
  return who;
}

/** One survivor in a hundred has each oddity in them. */
const oddOne = (s: GameState, v: Survivor, id: string) => {
  let x = 2166136261 ^ s.seed;
  for (const ch of `${id}${v.id}`) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
  return (x >>> 0) % 100 === 0;
};

/** The one nearest to them, close enough to talk to (the one across the cards first). */
function partner(v: Survivor, people: Survivor[]): Survivor | null {
  const w = lifeOf(v)?.with;
  const across = w !== undefined ? people.find((o) => o.id === w) : undefined;
  if (across) return across;
  let best: Survivor | null = null;
  let bd = 3;
  for (const o of people) {
    if (o === v) continue;
    const d = Math.hypot(o.x - v.x, o.y - v.y);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}

/** Says a line (or a talk) now. Returns when it'll be over. */
function say(s: GameState, l: Line, me: Survivor, c: Ctx, people: Survivor[], log: Log): number {
  const now = s.time;
  const parts = Array.isArray(l.say) ? l.say : [l.say];
  const other = Array.isArray(l.say) ? partner(me, people) : any(home(s).filter((o) => o !== me)) ?? null;
  let t = now;
  const said: string[] = [];
  parts.forEach((p, i) => {
    const who = i % 2 === 0 || !other ? me : other;
    const text = fill(p, s, c, who, i % 2 === 0 ? other : me);
    const until = t + lasts(text);
    bubbles.push({ id: who.id, text, from: t, until });
    said.push(`${who.name}: "${text}"`);
    t = until + (0.4 * talkSpeed) / HOUR_SECONDS; // a breath before the reply
  });
  lastSaid.set(l.id, now);
  topicSaid.set(l.topic, now);
  if (l.once || l.best) {
    if (!s.said?.includes(l.id)) {
      (s.said ??= []).push(l.id);
      if (l.best) {
        (s.overheard ??= []).push({ day: c.day, text: said.join('\n') });
        if (s.overheard.length > KEEP_HEARD) s.overheard.shift();
      }
    }
  }
  if (l.stash) {
    const d = STASHES[l.stash];
    s.stash = { id: l.stash, zone: d.zone, who: me.name };
    const sz = cityZone(d.zone);
    if (sz) reveal(s, sz, TOLD_SEE); // they tell you the way
    log(`🗺 ${me.name} let slip where something good was hidden: ${d.where}, at ${the(cityZone(d.zone)!.name)}. It's on the map.`);
  }
  return t;
}

/** Picks a line: what's happening first, then now and then a rare one, then small talk. */
function pickLine(c: Ctx, people: Survivor[]): { l: Line; who: Survivor } | null {
  const options = (filter: (l: Line) => boolean, pair = false) => {
    const out: { l: Line; who: Survivor }[] = [];
    for (const l of LINES) {
      if (!filter(l) || Array.isArray(l.say) !== pair) continue;
      const who = sayers(l, c, people).filter((v) => !pair || partner(v, people));
      if (who.length) out.push({ l, who: any(who) });
    }
    return out;
  };
  // Story clues and oddities, and stashes, come rarely
  if (c.day >= 3 && Math.random() < ONCE_CHANCE) {
    const rare = options((l) => !!l.once && !l.stash);
    if (rare.length) return any(rare);
  }
  if (c.day >= 4 && !c.s.stash && Math.random() < SECRET_CHANCE) {
    const secret = options((l) => !!l.stash);
    if (secret.length) return any(secret);
  }
  // What's happening right now comes before small talk
  const react = [...options((l) => !!l.react), ...options((l) => !!l.react, true)];
  if (react.length) return any(react);
  if (Math.random() < TALK_CHANCE) {
    const talks = options((l) => !l.react && !l.once, true);
    if (talks.length) return any(talks);
  }
  const small = options((l) => !l.react && !l.once);
  return small.length ? any(small) : null;
}

/** Every tick at the base: now and then, somebody says something. */
export function talkTick(s: GameState, log: Log): void {
  if (s.seed !== gameSeen) {
    gameSeen = s.seed;
    bubbles.length = 0;
    lastSaid.clear();
    topicSaid.clear();
    nextAt = s.time + between(0.5, 2);
  }
  while (bubbles.length && bubbles[0].until <= s.time) bubbles.shift();
  if (s.time < nextAt) return;
  const people = talkers(s);
  if (!people.length) {
    nextAt = s.time + 0.5;
    return;
  }
  const c = ctxOf(s);
  const p = pickLine(c, people);
  if (!p) {
    nextAt = s.time + 0.5;
    return;
  }
  const end = say(s, p.l, p.who, c, people, log);
  nextAt = end + between(GAP[0], GAP[1]);
}

// ---------- Stashes found ----------

/** Someone came home from a zone: if a stash was there, they bring it. */
export function stashHome(s: GameState, zone: string, names: string[], log: Log): void {
  const st = s.stash;
  if (!st || st.zone !== zone) return;
  const d = STASHES[st.id];
  s.stash = null;
  if (!d) return;
  for (const [k, n] of Object.entries(d.res ?? {})) s.res[k as ResourceId] += n ?? 0;
  if (d.morale) moraleAll(s, d.morale);
  const who = names.length ? names.join(' and ') : 'They';
  log(`🗺 ${who} looked where ${st.who} said, and it was there: ${d.found}`);
  (s.overheard ??= []).push({ day: Math.floor(s.time / 24) + 1, text: `Found where ${st.who} said: ${d.found}` });
  if (s.overheard.length > KEEP_HEARD) s.overheard.shift();
}

/** For the map and a zone's panel: a stash waiting here, and who told of it. */
export function stashAt(s: GameState, zone: string): { where: string; who: string } | null {
  const st = s.stash;
  if (!st || st.zone !== zone) return null;
  return { where: STASHES[st.id]?.where ?? 'something hidden', who: st.who };
}

// ---------- For the sandbox ----------

/** In the sandbox, a button can come before anyone has picked what to do: then anyone awake will do. */
const anyone = (s: GameState) => {
  const p = talkers(s);
  return p.length >= 2 ? p : s.survivors.filter((v) => !v.away && !v.sleeping);
};

export const talkForce = {
  /** Someone says something now. */
  line(s: GameState): void {
    const people = anyone(s);
    const p = pickLine(ctxOf(s), people);
    if (p) nextAt = say(s, p.l, p.who, ctxOf(s), people, () => {}) + 1;
  },
  /** Two people talk now. */
  talk(s: GameState): void {
    const people = anyone(s);
    const c = ctxOf(s);
    const pairs = LINES.filter((l) => Array.isArray(l.say) && !l.react && (!l.when || l.when(c)));
    const me = people.find((v) => partner(v, people));
    if (!me || !pairs.length) return;
    nextAt = say(s, any(pairs), me, c, people, () => {}) + 1;
  },
  /** Someone says a line about your name on the road, or why they came (step 14b). */
  name(s: GameState): void {
    const people = anyone(s);
    const c = ctxOf(s);
    const ls = LINES.filter((o) => (o.topic === 'came' || o.topic === 'name') && sayers(o, c, people).length);
    if (!ls.length) return;
    const l = any(ls);
    nextAt = say(s, l, any(sayers(l, c, people)), c, people, () => {}) + 1;
  },
  /** Someone says a line about the group or its leader, or mourns the last one (step 16). */
  group(s: GameState): void {
    const people = anyone(s);
    const c = ctxOf(s);
    const ls = LINES.filter((o) => (o.topic === 'mourn' || o.topic === 'group') && sayers(o, c, people).length);
    const mourn = ls.filter((o) => o.topic === 'mourn');
    if (!ls.length) return;
    const l = any(mourn.length ? mourn : ls);
    nextAt = say(s, l, any(sayers(l, c, people)), c, people, () => {}) + 1;
  },
  /** Someone lets slip where a stash is. */
  secret(s: GameState, log: Log): void {
    const people = anyone(s);
    const c = ctxOf(s);
    const l = LINES.find((o) => o.stash && sayers(o, c, people).length);
    if (!l) return;
    nextAt = say(s, l, sayers(l, c, people)[0], c, people, log) + 1;
  },
};
