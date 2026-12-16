// Pixel icons (improvements list, visual 2; ART_PLAN step 5). The game's text is full of emoji,
// which look different on every phone (and one showed as a box). Rather than change hundreds of
// strings, everything that goes on screen passes through pixelize(), which swaps each emoji that
// has a picture here for that picture. Emoji without one yet are left as they are.
//
// Each icon is 12 by 12, one letter per pixel from the palette below ('.' is see-through), drawn in
// the game's gritty colours with a dark outline so it reads on the dark panels.

const PAL: Record<string, string> = {
  k: '#120e0b', // outline
  w: '#ece4d0', g: '#a8a296', G: '#6a655c', d: '#3e3a34',
  r: '#c4442e', R: '#82281a', o: '#e08a34', y: '#ecc452', Y: '#a88430',
  b: '#5e9ed4', B: '#33608e', c: '#a6d6ea',
  n: '#8e5c34', N: '#5c3a20', l: '#c49a64',
  v: '#84aa4e', V: '#4e7030',
  f: '#dcae8c', F: '#a87656', h: '#c8c08a', // skin, skin in shadow, sickly skin
  z: '#94a878', Z: '#5e7048', // the dead
  m: '#c4848e', M: '#8e5660', // pink (a brain)
};

type Rows = string[];
const E = '............';

/** Lays pictures over each other: later ones on top, each moved dx, dy, see-through stays see-through. */
function compose(...layers: [Rows, number, number][]): Rows {
  const out = Array.from({ length: 12 }, () => [...E]);
  for (const [rows, dx, dy] of layers) {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const X = x + dx;
      const Y = y + dy;
      if (ch !== '.' && X >= 0 && Y >= 0 && X < 12 && Y < 12) out[Y][X] = ch;
    }));
  }
  return out.map((r) => r.join(''));
}
const recolor = (rows: Rows, map: Record<string, string>): Rows => rows.map((r) => [...r].map((ch) => map[ch] ?? ch).join(''));
/** A red stroke across, for 'off' (a silenced bell). */
const struck = (rows: Rows): Rows => rows.map((r, y) => [...r].map((ch, x) => (x === y || x === y + 1 ? 'r' : ch)).join(''));

const CLOUD = ['.....kkk....', '..kkkwwwk...', '.kwwwwwwwkk.', 'kwwwwwwwwwwk', 'kgwwwwwwwwgk', '.kkkkkkkkkk.'];
const DARK_CLOUD = recolor(CLOUD, { w: 'g', g: 'G' });
const SUN = [E, '.....y......', '.y.......y..', '..y.kkk.y...', '...kyyyk....', '..kyyyyyk...', 'yykyyyyykyy.', '..kyyyyyk...', '...kyyyk....', '..y.kkk.y...', '.y.......y..', '.....y......'];
const BELL = ['.....kk.....', '....kYYk....', '...kyyYYk...', '..kyyyyYYk..', '..kyyyyYYk..', '..kyyyyYYk..', '.kyyyyyYYYk.', '.kyyyyyYYYk.', 'kyyyyyyYYYYk', 'kkkkkkkkkkkk', '.....kk.....', E];
const SKULL = ['...kkkkkk...', '..kwwwwwwk..', '.kwwwwwwwwk.', '.kwwwwwwwgk.', '.kwkkwwkkgk.', '.kwkkwwkkgk.', '.kwwwkkwwgk.', '..kwwwwwgk..', '..kkwkwkkk..', '...kwkwkk...', '....kkkk....', E];
const BOOK = ['..kkkkkkkk..', '.kBBBBBBBBk.', '.kBwwwwwwBk.', '.kBwwwwwwBk.', '.kBBBBBBBBk.', '.kBbbbbbbBk.', '.kBbbbbbbBk.', '.kBbbbbbbBk.', '.kBBBBBBBBk.', '.kwwwwwwwwk.', '..kkkkkkkk..', E];
const FACE = ['...kkkkkk...', '..kffffffk..', '.kffffffffk.', '.kffffffffk.', '.kffffffffk.', '.kffffffffk.', '.kffffffffk.', '.kffffffffk.', '.kffffffffk.', '..kffffffk..', '...kkkkkk...', E];
/** A face with its features laid over it ('.' leaves the face as it is). */
const face = (features: Rows, skin = 'f'): Rows => compose([recolor(FACE, { f: skin }), 0, 0], [features, 0, 0]);
const THUMB = [E, '.....kk.....', '....kffk....', '....kffk....', '...kfffk....', 'kkkkffffkkk.', 'kbbkfffffffk', 'kbbkfffffffk', 'kbbkfffffFk.', 'kbbkffffFFk.', 'kkkkkkkkkkk.', E];
const TENT = [E, E, E, '.....kk.....', '....kvVk....', '...kvvVVk...', '..kvvkkVVk..', '..kvkddkVk..', '.kvvkddkVVk.', '.kvkddddkVk.', 'kvvkddddkVVk', 'kkkkkkkkkkkk'];
const RING = ['....kkkk....', '..kkrrrrkk..', '.krrkkkkrrk.', '.krk....krk.', 'krk......krk', 'krk......krk', 'krk......krk', 'krk......krk', '.krk....krk.', '.krrkkkkrrk.', '..kkrrrrkk..', '....kkkk....'];
const HOUSES = [E, E, '..kk........', '.kRRk..kk...', 'kRRRRkkRRk..', 'kkkkkkRRRRk.', 'kgggkkkkkkkk', 'kgkgkgggggGk', 'kgggkgkkggGk', 'kgkgkgknggGk', 'kgggkgknggGk', 'kkkkkkkkkkkk'];

const ICONS: Record<string, Rows> = {
  // The top bar: what you have
  '🥫': [E, '...kkkkkk...', '..kggggggk..', '..kGGGGGGk..', '..krrrrrrk..', '..krwwrrrk..', '..krrwwrrk..', '..krrrrrrk..', '..kGGGGGGk..', '..kggggggk..', '...kkkkkk...', E],
  '🔩': [E, '....kkkk....', '...kgwggk...', '..kgwgggGk..', '..kggkkgGk..', '..kgk..kGk..', '..kgk..kGk..', '..kggkkgGk..', '..kGgggGGk..', '...kGGGGk...', '....kkkk....', E],
  '🪵': [E, E, '.kkkkkkkkkk.', 'knnnnnnklllk', 'kNnnNnnklYlk', 'knnnnNnkYlYk', 'kNNnnnnklYlk', 'kNNNNNNklllk', '.kkkkkkkkkk.', E, E, E],
  '🎯': ['....kkkk....', '..kkrrrrkk..', '.krrwwwwrrk.', '.krwrrrrwrk.', 'krwrrwwrrwrk', 'krwrwkkwrwrk', 'krwrwkkwrwrk', 'krwrrwwrrwrk', '.krwrrrrwrk.', '.krrwwwwrrk.', '..kkrrrrkk..', '....kkkk....'],
  '💧': ['.....kk.....', '....kbbk....', '....kbbk....', '...kbbbbk...', '...kcbbbk...', '..kcbbbbbk..', '..kcbbbbbk..', '.kcbbbbbbBk.', '.kbbbbbbbBk.', '.kBbbbbbBBk.', '..kBBBBBBk..', '...kkkkkk...'],
  '⛽': [E, '.kkkkkkk....', '.krrrrrkk...', '.krwwwrkGk..', '.krwwwrk.Gk.', '.krrrrrk.Gk.', '.krrrrrk.Gk.', '.kRrrrrkkGk.', '.kRrrrrk.k..', '.kRRrrrk....', 'kkkkkkkkk...', 'kGGGGGGGk...'],
  '👥': [E, '.......kkk..', '..kkk.kgggk.', '.kfffkkgggk.', '.kfffk.kkk..', '..kkk.kGGGk.', '.kllllkGGGGk', 'kllllllkGGGk', 'kllllllkGGGk', 'kllllllkGGGk', 'kkkkkkkkkkkk', E],
  // The sky
  '☀': SUN,
  '🌙': ['...kkkkk....', '.kkyyyk.....', '.kyyyk......', 'kyyyk.......', 'kyyyk.......', 'kyyyk.......', 'kyyyk.......', 'kyyyyk......', '.kyyyykk..k.', '.kkyyyyykkk.', '...kkkkkk...', E],
  '🌑': ['....kkkk....', '..kkGGGGkk..', '.kGGddddGGk.', 'kGddddddddGk', 'kGddddddddGk', 'kdddddddddGk', 'kdddddddddGk', 'kdddddddddGk', 'kddddddddGGk', '.kddddddGGk.', '..kkddddkk..', '....kkkk....'],
  '🌤': compose([SUN, -2, -3], [CLOUD, 0, 5]),
  '🌧': compose([DARK_CLOUD, 0, 1], [['..b..b..b...', '.b..b..b....', '..b..b..b...', '.b..b..b....'], 0, 7]),
  '🌨': compose([CLOUD, 0, 1], [['..w...w..w..', '.....w......', '.w..w...w...', '......w...w.'], 0, 7]),
  '⛈': compose([DARK_CLOUD, 0, 1], [['.b..ky...b..', '...kyy......', '.b..kyy..b..', '......y.....'], 0, 7]),
  '🌩': compose([DARK_CLOUD, 0, 1], [['.....yk.....', '....kyy.....', '.....kyy....', '......y.....'], 0, 7]),
  '🌫': [E, E, '.ggggggggg..', E, '...gggggggg.', E, '.gggggggg...', E, '..ggggggggg.', E, '.ggggggg....', E],
  '🥵': ['.....kk.....', '....kwwk....', '....kwwk....', '....kwrk....', '....kwrk....', '....kwrk....', '....kwrk....', '...krrrrk...', '..krrwrrrk..', '..krrrrrrk..', '...krrrrk...', '....kkkk....'],
  '🌱': [E, E, '..kkk.kkk...', '.kvvvkvvvk..', '.kvVVkVVvk..', '..kkkvkkk...', '....kvk.....', '....kvk.....', '..kkkkkkk...', '.kNnnnnnNk..', '.kNNNNNNNk..', E],
  '🌻': ['...kkkkk....', '..kyyyyyk...', '.kyyNNNyyk..', '.kyNnNnNyk..', '.kyNNnNNyk..', '.kyyNNNyyk..', '..kyyyyyk...', '...kkvkk....', '..kvkvk.....', '...kkvk.....', '....kvk.....', '....kkk.....'],
  '🍂': [E, '........kkk.', '......kkook.', '.....kooook.', '....koooYok.', '...koooYook.', '..kooYoooRk.', '..koYooRRk..', '.kkYoRRRk...', '.kYkkkkk....', 'kYk.........', 'kk..........'],
  '❄': [E, '.....c......', '..c..w..c...', '...w.w.w....', '....www.....', '.cwwwwwwwc..', '....www.....', '...w.w.w....', '..c..w..c...', '.....c......', E, E],
  // Building and work
  '🔨': [E, '..kkkkkk....', '.kGgggggk...', '.kGGGGGGkk..', '..kkknkkk...', '....knk.....', '....knk.....', '....knk.....', '....knk.....', '....kNk.....', '....kNk.....', '....kkk.....'],
  '🪓': [E, '..kkkk.kk...', '.kgggGknk...', 'kggggGknk...', 'kggggGknk...', '.kgggGknk...', '..kkkkknk...', '......knk...', '......knk...', '......knk...', '......kNk...', '......kkk...'],
  '🪨': [E, E, E, '....kkkk....', '..kkgggGkk..', '.kggwggGGGk.', '.kgggGGGGGk.', 'kgggGGGGdGGk', 'kgGGGGGdddGk', 'kGGGGdddddGk', '.kkkkkkkkkk.', E],
  '🚧': [E, E, 'kkkkkkkkkkkk', 'kyykkyykkyyk', 'kykkyykkyykk', 'kkkkkkkkkkkk', '.kGk....kGk.', '.kGk....kGk.', '.kGk....kGk.', 'kkGkk..kkGkk', 'kGGGk..kGGGk', 'kkkkk..kkkkk'],
  '🏚': [E, '....kkk.....', '...kRRRk....', '..kRRRRRk.k.', '.kRRRRRRkRk.', 'kkkkkkkkkkkk', '.kgggggggGk.', '.kgkkkgggGk.', '.kgknkgkkGk.', '.kgkkkgknGk.', '.kgggggknGk.', '.kkkkkkkkkk.'],
  '🏘': HOUSES,
  '🏠': HOUSES,
  '🛏': [E, E, E, 'kk..........', 'kGk.........', 'kGkkkkkkkkkk', 'kGkwwkbbbbbk', 'kGkwwkbBbbbk', 'kGkkkkkkkkkk', 'kGnnnnnnnnnk', 'kNk......kNk', 'kkk......kkk'],
  '🗼': ['...kkkkkk...', '..kRRRRRRk..', '.kkkkkkkkkk.', '..knkkkknk..', '..knnnnnnk..', '...kn..nk...', '...knkknk...', '...kknnkk...', '...knkknk...', '..kn....nk..', '..kn....nk..', '..kk....kk..'],
  '🔔': BELL,
  '🔕': struck(BELL),
  '⚡': ['......kkkk..', '.....kyyk...', '....kyyk....', '...kyyk.....', '..kyyykkkk..', '..kkkyyyyk..', '.....kyyk...', '....kyyk....', '...kyyk.....', '...kyk......', '...kk.......', E],
  '🔥': ['.....kk.....', '....krok....', '....kook....', '...krooyk...', '..kroyyook..', '..kroyyyok..', '.kroyywyyok.', '.kroyywwyok.', '.kRroyyorRk.', '..kRroorRk..', '...kkkkkk...', E],
  '🕯': ['.....k......', '....kyk.....', '....kok.....', '.....k......', '....kkk.....', '...kwwwk....', '...kwwgk....', '...kwwgk....', '...kwwgk....', '...kwwgk....', '.kkkkkkkkk..', '.kYYYYYYYk..'],
  '🔦': [E, E, E, '......kkkk..', 'kkkkkkkgggk.', 'kGGrGGkgwwky', 'kGGGGGkgwwky', 'kkkkkkkgggk.', '......kkkk..', E, E, E],
  // Food, health
  '🍞': [E, E, E, E, '...kkkkkk...', '..kllllllk..', '.klnlllnllk.', 'kllllllllllk', 'klllllllllnk', 'knnnnnnnnnnk', '.kkkkkkkkkk.', E],
  '🥣': [E, E, '....k..k....', '.....k..k...', '....k..k....', E, 'knnlnnnlnnnk', 'kggggggggggk', '.kgggggggGk.', '..kgggggGk..', '...kkkkkk...', E],
  '🌾': ['.....k......', '....kyk.....', '...kykyk....', '...kyYyk....', '...kykyk....', '...kyYyk....', '....kYk.....', '....kYk.....', '....kYk.....', '....kYk.....', '....kYk.....', '....kkk.....'],
  '💊': [E, E, E, E, '..kkkkkkkk..', '.krrrrkwwwk.', 'krrRrrkwwwgk', 'kRRRRRkgggGk', '.kkkkkkkkkk.', E, E, E],
  '🩹': [E, E, E, E, '.kkkkkkkkkk.', 'kllllggllllk', 'klllgwwglllk', 'kllllggllllk', '.kkkkkkkkkk.', E, E, E],
  '❤': [E, E, '..kk....kk..', '.krrk..krrk.', 'krwrrkkrrrrk', 'krrrrrrrrrrk', 'krrrrrrrrrRk', '.krrrrrrrRk.', '..krrrrrRk..', '...krrrRk...', '....krRk....', '.....kk.....'],
  '🤒': ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.khkkhhkkhk.', '.khhhhhhhhk.', '.khrhhhhhrk.', '.khhhhhhhhk.', '.khhhkkkkkkk', '.khhhkwwwwrk', '..khhkkkkkkk', '...kkkkkk...', E],
  '🦠': ['..k..kk..k..', '...k.kk.k...', '....kkkk....', 'kk.kvvvvk.kk', '..kvVvvvvk..', 'kkkvvvvVvkkk', 'kkkvvVvvvkkk', '..kvvvvVvk..', 'kk.kvvvvk.kk', '....kkkk....', '...k.kk.k...', '..k..kk..k..'],
  '😴': [E, '......wwww..', '........w...', '.......w....', '......wwww..', E, '.wwwwww.....', '.....w......', '....w.......', '...w........', '.wwwwww.....', E],
  // Danger
  '🧟': [E, '...kkkkkk...', '..kzzZzzzk..', '.kzzzzzZzzk.', '.kzkkzzkkzk.', '.kzkrzzkrzk.', '.kzzzZzzzzk.', '.kZzkkkkzZk.', '..kzkwkwkk..', '..kZkkkkZk..', '...kkZZkk...', '....kkkk....'],
  '💀': SKULL,
  '☠': SKULL,
  '⚔': ['kk........kk', 'kgk......kgk', '.kgk....kgk.', '..kgk..kgk..', '...kgkkgk...', '....kggk....', '....kggk....', '...kgkkgk...', '..kYYkkYYk..', '.kNk....kNk.', 'kNk......kNk', 'kk........kk'],
  '🗡': ['..........kk', '.........kgk', '........kgk.', '.......kgk..', '......kgk...', '.....kgk....', '..k.kgk.....', '..kYkk......', '...kYk......', '..kNkYk.....', '.kNk.kk.....', 'kNk.........'],
  '👊': [E, E, '..kkkkkkkk..', '.kffkffkffk.', '.kffkffkffk.', '.kfffffffFk.', '.kFkkkkkfFk.', '.kfffffffFk.', '..kffffffk..', '...kbbbbk...', '...kbbbbk...', '...kkkkkk...'],
  '💥': ['k....kk....k', '.k..kook..k.', '..kkoyyokk..', '..koyyyyok..', '.koyywwyyok.', 'kooywwwwyook', 'kooywwwwyook', '.koyywwyyok.', '..koyyyyok..', '..kkoyyokk..', '.k..kook..k.', 'k....kk....k'],
  '⚠': ['.....kk.....', '....kyyk....', '....kyyk....', '...kyyyyk...', '...kykkyk...', '..kyykkyyk..', '..kyykkyyk..', '.kyyykkyyyk.', '.kyyyyyyyyk.', 'kyyyykkyyyyk', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk'],
  '🚨': [E, '..k..kk..k..', '...k....k...', '.....kk.....', '....krrk....', '...krwrrk...', '...krwrrk...', '...krrrrk...', '..kkkkkkkk..', '..kGGGGGGk..', '..kkkkkkkk..', E],
  '🪖': [E, E, E, '....kkkk....', '..kkVVVVkk..', '.kVVvVVVVVk.', '.kVvVVVVVVk.', 'kVVVVVVVVVVk', 'kVVVVVVVVVVk', 'kkkkkkkkkkkk', E, E],
  '⛓': ['...kkkkk....', '..kggggGk...', '..kgk.kGk...', '..kgkkkGk...', '...kkgkk....', '....kgk.....', '....kgk.....', '...kkgkk....', '..kgkkkGk...', '..kgk.kGk...', '..kggggGk...', '...kkkkk....'],
  '🦴': [E, E, E, '.kk......kk.', 'kwwk....kwwk', 'kwwwkkkkwwwk', '.kwwwwwwwwk.', 'kwwwkkkkwwwk', 'kwwk....kwwk', '.kk......kk.', E, E],
  '🐀': [E, E, E, E, '.........kk.', '....kkkkkGk.', '..kkGGGGGGkk', '.kGGGGGGGGrk', 'kkGGGGGGGGk.', 'k.kkkkkkkk..', 'kk.k..k.....', E],
  '🐕': [E, E, E, '........kkk.', 'kk.....knknk', '.nk....knnnk', '..kkkkkknNNk', '.knnnnnnnnk.', '.knnnnnnnnk.', '.knkkkkknk..', '.knk...knk..', '.kk....kk...'],
  // People and talk
  '🚶': ['.....kkk....', '....kfffk...', '....kfffk...', '.....kkk....', '....kBBBk...', '...kBBBBBk..', '...kBBBBBk..', '....kBBBk...', '....kNNNk...', '...kNk.kNk..', '..kNk...kNk.', '..kk.....kk.'],
  '🕵': [E, '....kkkk....', '...kGGGGk...', '...kGGGGk...', '.kkkkkkkkkk.', '...kfFFfk...', '...kFffFk...', '..kNNkkNNk..', '.kNnnNNnnNk.', '.kNnnNNnnNk.', '.kNnnNNnnNk.', '.kkkkkkkkkk.'],
  '🤝': [E, E, E, 'kkk.kkkk.kkk', 'kbbkffffknnk', 'kbbkfFfFfknk', 'kbbkffFfFknk', 'kbbkfffffknk', 'kkk.kkkkk.kk', E, E, E],
  '🤫': ['...kkkkkk...', '..kffffffk..', '.kffffffffk.', '.kfkkffkkfk.', '.kffffffffk.', '.kfffkFkffk.', '.kffkkFkkfk.', '..kffkFkfk..', '...kkkFkk...', '.....kFk....', '....kFFk....', '....kkkk....'],
  '👁': [E, E, E, '....kkkk....', '..kkwwwwkk..', '.kwwkbbkwwk.', 'kwwkbkkbkwwk', '.kwwkbbkwwk.', '..kkwwwwkk..', '....kkkk....', E, E],
  '📢': [E, E, '.......kkk..', '.....kkrrk..', 'kkkkkrrrrk..', 'kgggkrrrrk.k', 'kgggkrrrrk.k', 'kkkkkrrrrk..', '..k..kkrrk..', '..k....kkk..', '..kk........', E],
  '📻': ['..........k.', '.........k..', '........k...', '.kkkkkkkkkk.', 'knnnnnnnnnnk', 'kngGgGnkwwnk', 'knGgGgnkyknk', 'kngGgGnkwwnk', 'knGgGgnnnnnk', 'knnnnnnnkknk', 'kkkkkkkkkkkk', '.k........k.'],
  '🎧': [E, '...kkkkkk...', '..kGGGGGGk..', '.kGk....kGk.', '.kGk....kGk.', '.kGk....kGk.', 'kkkk....kkkk', 'kGGk....kGGk', 'kGgk....kgGk', 'kGGk....kGGk', 'kkkk....kkkk', E],
  // Papers, places, ways
  '📜': [E, '.kkkkkkkkkk.', 'klllllllllnk', '..kwwwwwwk..', '..kwggggwk..', '..kwwwwwwk..', '..kwgggwwk..', '..kwwwwwwk..', '..kwggggwk..', '.kkwwwwwwkk.', 'klllllllllnk', '.kkkkkkkkkk.'],
  '📓': BOOK,
  '📖': BOOK,
  '📒': recolor(BOOK, { B: 'Y', b: 'y' }),
  '🗺': [E, E, 'kkkkkkkkkkkk', 'klllkwwwkllk', 'kvvlkwbbklvk', 'kvllkbbwkllk', 'klrlkwwrkrlk', 'kllrkrrwklvk', 'kvllkwwwkvvk', 'kkkkkkkkkkkk', E, E],
  '🧭': ['....kkkk....', '..kkYYYYkk..', '.kYwwwwwwYk.', 'kYwwwwwrrwYk', 'kYwwwwrrrwYk', 'kYwwwkrrwwYk', 'kYwwgGkwwwYk', 'kYwgggwwwwYk', 'kYwggwwwwwYk', '.kYwwwwwwYk.', '..kkYYYYkk..', '....kkkk....'],
  '🔭': ['........kkkk', '.......kbbbk', '......kbbBk.', '.....kbbBk..', '....kkkkk...', '...kbbBk....', '..kbbBk.....', '.kkkkk......', '...kNk......', '..kNkNk.....', '.kNk.kNk....', '.kk...kk....'],
  '⚖': ['....kkkk....', 'kkkkkyykkkkk', 'kYYYYYYYYYYk', '.k..kyyk..k.', '.k..kyyk..k.', 'kkk.kyyk.kkk', 'kYYkkyykkYYk', '.kk.kyyk.kk.', '....kyyk....', '...kkyykk...', '..kYYYYYYk..', '..kkkkkkkk..'],
  '🎒': ['....kkkk....', '...kk..kk...', '..kkkkkkkk..', '.kVVVVVVVVk.', '.kVvvvvvvVk.', '.kVkkkkkkVk.', '.kVvYvvvvVk.', '.kVvvvvvvVk.', '.kVkkkkkkVk.', '.kVvvvvvvVk.', '.kVVVVVVVVk.', '..kkkkkkkk..'],
  '🛻': [E, E, E, '...kkkkk....', '..kccRRk....', '.kcccRRkkkkk', 'kRRRRRRRRRRk', 'kRRkkRRRkkRk', 'kkkgGkkkkgGk', '...kk....kk.', E, E],
  '🛒': [E, E, 'kk..........', '.kkkkkkkkkkk', '..kgGgGgGgk.', '..kGgGgGgGk.', '...kgGgGgk..', '...kkkkkkk..', '....k...k...', '...kGk.kGk..', '....k...k...', E],
  // The Menu
  '🔊': [E, E, '....kk..w...', '...kGk...w..', 'kkkgGk.w..w.', 'kgggGk..w.w.', 'kgggGk..w.w.', 'kkkgGk.w..w.', '...kGk...w..', '....kk..w...', E, E],
  '🔇': [E, E, '....kk......', '...kGk......', 'kkkgGk.r..r.', 'kgggGk..rr..', 'kgggGk..rr..', 'kkkgGk.r..r.', '...kGk......', '....kk......', E, E],
  '♾': [E, E, E, '..kk....kk..', '.kwwk..kwwk.', 'kw..wkkw..wk', 'kw...ww...wk', 'kw..wkkw..wk', '.kwwk..kwwk.', '..kk....kk..', E, E],
  '🔠': [E, E, '...ww.......', '..w..w......', '.w....w.....', '.w....w.ww..', '.wwwwww...w.', '.w....w.www.', '.w....ww..w.', '.w....w.ww.w', E, E],
  '🎨': [E, '...kkkkk....', '.kklllllkk..', 'kllrrlbbllk.', 'kllrrlbblllk', 'kllllllllkk.', 'kvvllllkk...', 'kvvlllk.....', 'klllyylk....', '.kllyyllk...', '..kkkkkkk...', E],
  '⏳': ['kkkkkkkkkkkk', '.kNNNNNNNNk.', '..kwwwwwwk..', '..kyyyyyyk..', '...kyyyyk...', '....kyyk....', '....kwyk....', '...kwwywk...', '..kwwyyywk..', '..kyyyyyyk..', '.kNNNNNNNNk.', 'kkkkkkkkkkkk'],
  '📷': [E, E, '....kkkk....', '.kkkGGGGkkk.', 'kGGGGGGGGGGk', 'kGgggkkgggGk', 'kGggkbbkggGk', 'kGggkbckggGk', 'kGgggkkgggGk', 'kGGGGGGGGGGk', 'kkkkkkkkkkkk', E],
  // Second batch: gear
  '🔪': ['..........kk', '.........kwk', '........kwgk', '.......kwgk.', '......kwgk..', '.....kwgk...', '....kkgk....', '...kNkk.....', '..kNk.......', '.kNk........', 'kNk.........', 'kk..........'],
  '🪝': ['...kkkk.....', '..krrrrk....', '..krkkrk....', '..kk.krk....', '.....krk....', '.....krk....', '.....krk....', '.....krk....', '.....krk....', '.....krkk...', '.....krrrk..', '......kkkk..'],
  '🏏': ['........kkk.', '.......klllk', '......klllnk', '.....klllnk.', '....klllnk..', '...kllnnk...', '...klnk.....', '..klnk......', '.klnk.......', '.kNk........', 'kNk.........', 'kk..........'],
  '🔫': [E, E, E, '.kkkkkkkkkkk', '.kGGGGGGGGGk', '.kGgggggggGk', '.kGGGkkkkkkk', '.kNNkGk.....', '.kNNkkk.....', 'kNNk........', 'kNNk........', 'kkkk........'],
  '⛏': [E, '..kkkkkkkk..', '.kggggggggk.', 'kgkkknkkkkgk', 'kk..knk...kk', '....knk.....', '....knk.....', '....knk.....', '....knk.....', '....kNk.....', '....kNk.....', '....kkk.....'],
  '⛑': [E, E, E, '....kkkk....', '..kkwwwwkk..', '.kwwwrwwwwk.', '.kwwrrrwwwk.', 'kwwwwrwwwwwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', E, E],
  '🧣': [E, '...kkkkk....', '..kGGGGGk...', '.kGGGGGGGk..', '.kGGkkkGGk..', '.kGkfffkGk..', '.kGkfFfkGk..', '.kGGkkkGGk..', '.kGGGGGGGk..', 'kGGGGGGGGGk.', 'kGGGGGGGGGk.', 'kkkkkkkkkkk.'],
  '🧥': [E, '...kkkkkk...', '..kBBkkBBk..', '.kBBBkkBBBk.', 'kBBBBBBBBBBk', 'kBBkBBBBkBBk', 'kBBkBBBBkBBk', 'kkkkBbbBkkkk', '...kBBBBk...', '...kBBBBk...', '...kkkkkk...', E],
  '👖': [E, '..kkkkkkkk..', '..kBBBBBBk..', '..kBbBBbBk..', '..kBBBBBBk..', '..kBBkkBBk..', '..kBBkkBBk..', '..kBBkkBBk..', '..kBBkkBBk..', '..kBBkkBBk..', '..kBBkkBBk..', '..kkkkkkkk..'],
  '🦺': [E, '..kk....kk..', '.kook..kook.', '.koookkoook.', 'kooooooooook', 'kwwwwkkwwwwk', 'kooookkooook', 'kooookkooook', 'kwwwwkkwwwwk', 'kooookkooook', 'kkkkkkkkkkkk', E],
  '🛡': ['kkkkkkkkkkkk', 'kgggggGGGGGk', 'kgwgggGGGGGk', 'kgggggGGGGGk', 'kgggggGGGGGk', 'kgggggGGGGGk', '.kggggGGGGk.', '.kggggGGGGk.', '..kgggGGGk..', '...kggGGk...', '....kgGk....', '.....kk.....'],
  '🥼': [E, '...kk..kk...', '..kcckkcck..', '.kccckkccck.', 'kcccckkcccck', 'kckcckkcckck', 'kckcckkcckck', 'kkkcckkcckkk', '..kcckkcck..', '..kcckkcck..', '..kkkkkkkk..', E],
  '☣': ['....kkkk....', '..kkyyyykk..', '.kyyykkyyyk.', '.kyykyykyyk.', 'kyyyykkyyyyk', 'kyyyyyyyyyyk', 'kykkyyyykkyk', 'kykyykkyykyk', '.kkyykkyykk.', '.kyyyyyyyyk.', '..kkyyyykk..', '....kkkk....'],
  '💉': [E, E, E, E, 'kk..kkkkkk..', 'kgkkwwrrrrk.', 'kgggwwrrrrgg', 'kgkkwwrrrrk.', 'kk..kkkkkk..', E, E, E],
  '🔧': ['........k.k.', '.......kgkgk', '.......kgggk', '......kgggk.', '.....kggkk..', '....kggk....', '...kggk.....', '..kggk......', '.kggk.......', 'kggk........', 'kgk.........', 'kk..........'],
  // Things and places
  '🔒': ['....kkkk....', '...kggggk...', '..kgk..kgk..', '..kgk..kgk..', '..kgk..kgk..', '.kkkkkkkkkk.', '.kyyyyyyyYk.', '.kyyykkyyYk.', '.kyyykkyyYk.', '.kyyyyyyyYk.', '.kYYYYYYYYk.', '.kkkkkkkkkk.'],
  '🚪': ['..kkkkkkkk..', '..knnnnnnk..', '..knNNNNnk..', '..knNnnNnk..', '..knNNNNnk..', '..knnnnnnk..', '..knnnnyNk..', '..knNNNNnk..', '..knNnnNnk..', '..knNNNNnk..', '..knnnnnnk..', '..kkkkkkkk..'],
  '📰': ['.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwGGGGGGwk.', '.kwwwwwwwwk.', '.kwGGwgggwk.', '.kwGGwwwwwk.', '.kwGGwgggwk.', '.kwwwwwwwwk.', '.kwggggggwk.', '.kwwwwwwwwk.', '.kwggggwwwk.', '.kkkkkkkkkk.'],
  '✉': [E, E, 'kkkkkkkkkkkk', 'kwkwwwwwwkwk', 'kwwkwwwwkwwk', 'kwwwkwwkwwwk', 'kwwwwkkwwwwk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', E, E],
  '📦': [E, 'kkkkkkkkkkkk', 'kllllnnllllk', 'kllllnnllllk', 'kkkkkkkkkkkk', 'klllllllllnk', 'klllllllllnk', 'kllwwwwlllnk', 'klllllllllnk', 'knnnnnnnnnnk', 'kkkkkkkkkkkk', E],
  '🧱': [E, E, E, 'kkkkkkkkkkkk', 'krrRkrrrRkrk', 'kkkkkkkkkkkk', 'krkrrrRkrrRk', 'kkkkkkkkkkkk', 'krrRkrrrRkrk', 'kkkkkkkkkkkk', E, E],
  '🛢': [E, '..kkkkkkkk..', '.kbbbbbbbBk.', '.kkkkkkkkkk.', '.kbcbbbbbBk.', '.kbcbbbbbBk.', '.kkkkkkkkkk.', '.kbcbbbbbBk.', '.kbcbbbbbBk.', '.kkkkkkkkkk.', '.kbbbbbbbBk.', '..kkkkkkkk..'],
  '⛺': TENT,
  '🕳': [E, E, E, E, E, '...kkkkkk...', '.kkNddddNkk.', 'kNddddddddNk', 'kNddddddddNk', '.kkNddddNkk.', '...kkkkkk...', E],
  '🌲': ['.....kk.....', '....kvVk....', '...kvvVVk...', '..kvvvVVVk..', '...kvvVVk...', '..kvvvVVVk..', '.kvvvvVVVVk.', '..kvvvVVVk..', '.kvvvvVVVVk.', 'kvvvvvVVVVVk', 'kkkkknNkkkkk', '....knNk....'],
  '🌊': [E, E, E, '.kkk...kkk..', 'kccbk.kccbk.', 'kbbbbkbbbbbk', 'kbbBbbbbBbbk', 'kBbbbBbbbbBk', 'kbbBbbbBbbbk', 'kBBBBBBBBBBk', 'kkkkkkkkkkkk', E],
  '🕰': ['....kkkk....', '..kkYYYYkk..', '.kYwwwwwwYk.', 'kYwwwkwwwwYk', 'kYwwwkwwwwYk', 'kYwwwkwwwwYk', 'kYwwwkkkkwYk', 'kYwwwwwwwwYk', 'kYwwwwwwwwYk', '.kYwwwwwwYk.', '..kkYYYYkk..', '....kkkk....'],
  '🎁': [E, '...kk..kk...', '..kyykkyyk..', 'kkkkkyykkkkk', 'krrrryyrrrrk', 'kkkkkyykkkkk', '.krrryyrrrk.', '.krrryyrrrk.', '.krrryyrrrk.', '.kRRRyyRRRk.', '.kkkkkkkkkk.', E],
  '🎂': [E, '.....y......', '.....w......', '.....w......', '..kkkkkkkk..', '.kwwwwwwwwk.', '.kwrwwrwwrk.', '.klllllllnk.', '.krrrrrrrrk.', '.klllllllnk.', '.kkkkkkkkkk.', E],
  '🍖': [E, '........kk..', '.......kwwk.', '..kkkkkkwk..', '.knnnnnNkk..', 'knnlnnnnNk..', 'knnnnnnnNk..', 'knnnnnnNNk..', '.kNnnNNNk...', '..kkkkkk....', E, E],
  '🎲': [E, '.kkkkkkkkkk.', 'kwwwwwwwwwgk', 'kwkkwwwwwwgk', 'kwkkwwwwwwgk', 'kwwwwkkwwwgk', 'kwwwwkkwwwgk', 'kwwwwwwkkwgk', 'kwwwwwwkkwgk', 'kggggggggggk', '.kkkkkkkkkk.', E],
  '🍀': [E, '...kk..kk...', '..kvvkkvvk..', '..kvvvvvvk..', '...kvvvvk...', '..kvvvvvvk..', '..kvvkkvvk..', '...kk.kvk...', '......kvk...', '.......kvk..', '........kk..', E],
  '💬': [E, E, '.kkkkkkkkkk.', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', 'kwwGwwGwwGwk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', '.kkwwkkkkkk.', '...kwk......', '...kk.......', E],
  '❔': [E, '...kkkkk....', '..kwwwwwk...', '.kwwkkkwwk..', '..kk...kwwk.', '......kwwk..', '.....kwwk...', '.....kwwk...', '.....kkkk...', '.....kwwk...', '.....kkkk...', E],
  '🚫': struck(RING),
  '➕': [E, E, '....kkkk....', '....kcck....', '....kcck....', 'kkkkkcckkkkk', 'kcccccccccck', 'kcccccccccck', 'kkkkkcckkkkk', '....kcck....', '....kcck....', '....kkkk....'],
  '⬜': ['kkkkkkkkkkkk', 'kGGGGGGGGGGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGddddddddGk', 'kGGGGGGGGGGk', 'kkkkkkkkkkkk'],
  '🧠': [E, E, '...kkkkkk...', '.kkmmMmmmkk.', 'kmmMmmmMmmmk', 'kmMmmkmmMmmk', 'kmmmMkmMmmMk', 'kMmmmkmmmMmk', 'kmmMmkMmmmmk', '.kmmmkmmMmk.', '..kkkkkkkk..', E],
  // Animals
  '🐈': [E, '.k...k......', '.kk.kk......', 'klllllk.....', 'klylylk.....', 'klllllk.....', '.klllk...k..', '.kllllk...k.', 'kllllllk..k.', 'klllllllk.k.', 'klllllllkk..', 'kkkkkkkkk...'],
  '🦁': ['..kkkkkkkk..', '.kYYYYYYYYk.', 'kYYkkkkkkYYk', 'kYkllllllkYk', 'kYklkllklkYk', 'kYkllllllkYk', 'kYkllNNllkYk', 'kYYkllllkYYk', '.kYYkkkkYYk.', '..kYYYYYYk..', '...kkkkkk...', E],
  '🦉': ['.kk......kk.', '.knk....knk.', '.knnkkkknnk.', '.knwwnnwwnk.', '.kwkwnnwkwk.', '.knwwyywwnk.', '.knnnyynnnk.', '.knllllllnk.', '.knlnllnlnk.', '.knllllllnk.', '..kknnnnkk..', '...kYkkYk...'],
  '🕊': [E, '..kk........', '.kwwk.......', '.kwwwk......', '..kwwwk..kk.', '...kwwwkkwyk', '..kkwwwwwwk.', '.kwwwwwwwk..', 'kwwwwgwwk...', '.kkkwwgk....', '....kkk.....', E],
  // People and moods
  '🙂': face([E, E, E, '...k....k...', '...k....k...', E, '...k....k...', '....kkkk....']),
  '😟': face([E, E, E, '....k..k....', '...k....k...', E, E, '....kkkk....', '...k....k...']),
  '🥱': face([E, E, E, E, '..kk....kk..', E, '....kkkk....', '....kRRk....', '....kkkk....']),
  '😠': face([E, E, '..kk....kk..', '....k..k....', '...k....k...', E, E, '....kkkk....'], 'o'),
  '🫨': face([E, E, 'w..........w', E, '...k....k...', 'w..........w', E, '...k.kk.k...', '....k..k....']),
  '🧒': face([E, '..knnnnnnk..', '.knnnnnnnnk.', '.knffffffnk.', E, '...k....k...', E, E, '....kkkk....']),
  '🧓': face([E, '..kggggggk..', '.kgffffffgk.', '.kgffffffgk.', '..kk....kk..', '...k....k...', E, E, '....kkkk....']),
  '🗣': [E, '..kkkkk.....', '.kGGGGGk...w', 'kGGGGGGGk.w.', 'kGGGGGGGGk..', 'kGGGGGGGGkww', '.kGGGGGGk...', '..kGGGGk..w.', '..kGGGGk...w', '..kGGGGk....', '.kkkkkkkk...', E],
  '👪': [E, '.kkk....kkk.', 'kfffk..kfffk', '.kkk.kk.kkk.', 'kbbbkffkrrrk', 'kbbbkkkkrrrk', 'kbbkvvvvkrrk', 'kbbkvvvvkrrk', 'kbbkvvvvkrrk', 'kbbkkkkkkrrk', 'kkkk....kkkk', E],
  '🫂': [E, '..kkk..kkk..', '.kfffkkfffk.', '.kfffkkfffk.', '..kkkkkkkk..', '.kbbffffrrk.', 'kbbbbkkrrrrk', 'kbbbbkkrrrrk', 'kbbbbkkrrrrk', 'kkkkkkkkkkkk', E, E],
  '🙏': ['.....kk.....', '....kffk....', '....kffk....', '...kfFffk...', '...kfFffk...', '..kffFfffk..', '..kffFfffk..', '.kfffFffffk.', '.kbbbkkbbbk.', '.kbbbkkbbbk.', '.kkkk..kkkk.', E],
  '🤲': [E, '....rr.rr...', '....rrrrr...', '.....rrr....', 'kk........kk', 'kfk......kfk', 'kffk....kffk', 'kfffk..kfffk', 'kffffkkffffk', '.kfffffffFk.', '..kkkkkkkk..', E],
  '💪': [E, E, '...kkk......', '..kfffk.....', '..kfffk.kkk.', '..kfFk.kfffk', '..kfk.kffffk', '.kffkkfffFk.', '.kfffffffFk.', '.kfffffFFk..', '..kkkkkkk...', E],
  '👟': [E, E, E, '...kkk......', '..kbbbk.....', '..kbwbbkk...', '..kbbbbbbkk.', '.kbbbbbbbbbk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', E, E],
  '👍': THUMB,
  '👎': [...THUMB].reverse(),
  '✅': ['kkkkkkkkkkkk', 'kvvvvvvvvvvk', 'kvvvvvvvvwvk', 'kvvvvvvvwwvk', 'kvvvvvvwwvvk', 'kvwvvvwwvvvk', 'kvwwvwwvvvvk', 'kvvwwwvvvvvk', 'kvvvwvvvvvvk', 'kvvvvvvvvvvk', 'kVVVVVVVVVVk', 'kkkkkkkkkkkk'],
};

/** Emoji drawn the same as another. */
const SAME: Record<string, string> = { '📣': '📢', '🏕': '⛺' };

const KEYS = Object.keys(ICONS);
const INDEX = new Map(KEYS.map((k, i) => [k, i]));

/** Checks every picture is 12 by 12 with known colours (run by the bot check). */
export function iconProblems(): string[] {
  const out: string[] = [];
  for (const [k, rows] of Object.entries(ICONS)) {
    if (rows.length !== 12) out.push(`${k}: ${rows.length} rows`);
    rows.forEach((r, y) => {
      if ([...r].length !== 12) out.push(`${k} row ${y}: ${[...r].length} wide`);
      for (const ch of r) if (ch !== '.' && !PAL[ch]) out.push(`${k} row ${y}: colour '${ch}'`);
    });
  }
  return out;
}

/** Draws one icon on a canvas, centred on x, y, about size pixels across (whole pixels, so it stays sharp).
 *  Gives false when there is no icon for it, so the caller can write it as text instead. */
export function drawIcon(ctx: CanvasRenderingContext2D, emoji: string, x: number, y: number, size: number): boolean {
  const bare = emoji.replace('\uFE0F', '');
  const rows = ICONS[SAME[bare] ?? bare];
  if (!rows) return false;
  let pic = PICS.get(rows);
  if (!pic) {
    // Drawn once into its own little canvas, then reused every frame
    pic = document.createElement('canvas');
    pic.width = pic.height = 12;
    const g = pic.getContext('2d')!;
    rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.' || !PAL[ch]) return;
      g.fillStyle = PAL[ch];
      g.fillRect(rx, ry, 1, 1);
    }));
    PICS.set(rows, pic);
  }
  const px = Math.max(1, Math.round(size / 12));
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pic, Math.round(x - 6 * px), Math.round(y - 6 * px), 12 * px, 12 * px);
  ctx.imageSmoothingEnabled = smooth;
  return true;
}
const PICS = new Map<Rows, HTMLCanvasElement>();

let ready = false;
/** Draws every icon once into one strip and adds the styles that cut it up. */
function setUp(): void {
  ready = true;
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.width = KEYS.length * 12;
  c.height = 12;
  const g = c.getContext('2d')!;
  KEYS.forEach((k, i) => ICONS[k].forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || !PAL[ch]) return;
    g.fillStyle = PAL[ch];
    g.fillRect(i * 12 + x, y, 1, 1);
  })));
  const n = KEYS.length;
  const css = [
    `.pi{display:inline-block;width:1.25em;height:1.25em;vertical-align:-0.25em;background:url(${c.toDataURL()}) no-repeat;background-size:${n * 100}% 100%;image-rendering:crisp-edges;image-rendering:pixelated;font-style:normal}`,
    ...KEYS.map((_, i) => `.pi-${i}{background-position:${n > 1 ? ((i / (n - 1)) * 100).toFixed(4) : 0}% 0}`),
  ].join('\n');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
}

const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Each one with or without the invisible mark that asks for the colour emoji
const FIND = new RegExp(`(?:${[...Object.keys(SAME), ...KEYS].sort((a, b) => b.length - a.length).map(escapeRe).join('|')})\uFE0F?`, 'gu');

/** The same HTML with every emoji that has a pixel icon swapped for it (only in the text, never inside a tag). */
export function pixelize(html: string): string {
  if (!ready) setUp();
  return html
    .split(/(<[^>]*>)/)
    .map((part) => (part.startsWith('<') ? part : part.replace(FIND, (e) => {
      const bare = e.replace('\uFE0F', '');
      const i = INDEX.get(SAME[bare] ?? bare);
      // The picture stands in for the emoji: screen readers still get the emoji
      return i === undefined ? e : `<i class="pi pi-${i}" role="img" aria-label="${e}"></i>`;
    })))
    .join('');
}
