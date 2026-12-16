# Game Design Plan (working title: **Holdfast**)

A real-time survival strategy game for phones. You build and run a settlement up close, send
squads out onto a city map to take it back from the undead, and fight with simple dots using
tactics and the environment. The undead are **not** dumb: they hear, smell, swarm, change over
time, and a hidden "director" pushes back against the way you play.

The title is a placeholder. We can rename it anytime.

---

## 1. The core loop

1. **Build:** grow your base to make food, materials, ammo and medicine.
2. **Scout and send:** look at the city map and send squads into zones.
3. **Fight:** squads fight the undead in real time. You give orders and they carry them out.
4. **Claim:** cleared zones become yours and give resources, survivors or new blueprints.
5. **Survive:** the horde grows, changes and comes for your base. Back to step 1, stronger.

Time always flows. You can **pause** at any moment to think and give orders, which matters a
lot on a phone.

---

## 2. Base building (the heart of the game)

The base is a grid inside your walls. **Where** you put things matters, not just **what** you
build.

### Resources
| Resource | Used for | Comes from |
|---|---|---|
| Food | Keeping survivors alive and happy | Farms, kitchens, scavenging |
| Water | Everyone drinks every day (section 14.3) | Rain barrels, a well, the river, bottled water in zones |
| Materials (wood/scrap) | Buildings, walls, barricades | Workshops, salvage yard, zones |
| Ammo | Ranged fighting | Armory (made from materials) |
| Medicine | Healing, curing infection | Clinic, pharmacy zones |
| Fuel | Generators, fire traps, vehicles | Fuel depot zones |
| Power | Lights, alarms, advanced buildings | Generators, later solar |

### Buildings (first set)
- **Shelter:** housing. More survivors need more beds.
- **Farm / Kitchen:** food. Farms grow it; a Kitchen makes it go further (hot meals waste less).
- **Workshop:** materials and repairs.
- **Armory:** turns materials into ammo and weapons.
- **Clinic:** heals injuries and treats bites before they turn.
- **Watchtower:** sees far at night and gives ranged dots a height bonus.
- **Walls and gates:** levels from wood to scrap metal to concrete.
- **Generator:** power for lights and alarms. It is **noisy** and attracts the undead.
- **Radio tower:** finds new zones and survivors, and warns you before hordes arrive.
- **Research bench:** unlocks blueprints found out on the map.

### More buildings (build step 8c)
The base isn't attacked yet, so these four work with what the game already has:

| Building | Cost | Workers | What it does | Looks like |
|---|---|---|---|---|
| **Common Room** | 30 materials, 3 h | none | Everyone's morale heads 8 higher. One is enough. | warm walls, a string of lights along the roof, a bench |
| **Training Hall** | 30 materials, 4 h | 2 | Workers practise instead of making anything, and gain experience 3× as fast as at any other job (0.3 an hour): about 2 days to Seasoned. | a target painted on the wall, a punching bag |
| **Watchtower** | 35 materials, 4 h | 1 (Scouts +50%) | The lookout counts the Hollows in zones within 4 map squares of the base, one zone about every 4 hours, as if you had scouted them. It can't see into zones a faction holds. | a lookout platform on stilts above the roof, with a lantern |
| **Gunsmith** | 45 materials, 5 h | 1 | Makes guns for the stash: a **shotgun** for 40 materials and 12 ammo, a **rifle** for 55 materials and 12 ammo. | a rack of long guns, a crate |

- **Still to come:** the Watchtower's night sight and height bonus wait until the undead
  attack the base.
- **First test (2 days):**
  - The Common Room took morale from 60 to 68.
  - Training gave 14.4 experience, almost Seasoned.
  - The Watchtower counted 4 nearby zones at each starting site.

### What makes building interesting
- **Neighbors matter.** A kitchen next to a farm works faster. A clinic next to the generator
  makes patients unhappy. A workshop next to the walls repairs them faster.
- **Noise and light.** Busy, loud, bright bases attract more undead. You trade speed for stealth.
- **Workers are people.** Every building needs survivors assigned to it, and each survivor has
  skills (see section 8).
- **Damage is real.** Breaches damage buildings, and fires can spread between neighbors.

### Choosing your holdout (where you start)
Every new game starts by picking an abandoned place to hold out in. Each site has its own main
building, ground, starting supplies, strengths and weaknesses, so the first choice is a real
strategy decision and every run feels different.

| | **Farmstead** | **Warehouse** | **Gas Station** |
|---|---|---|---|
| Difficulty | Easy | Medium | Hard |
| Main building | Barn (3×3), 4 beds | Warehouse (4×3), 6 beds | Gas station with its pump island (3×4), 3 beds |
| Ground | Soil everywhere | Concrete yard, one strip of soil along the south fence | Concrete forecourt around the station, soil beyond |
| Starting supplies | 40 food, 50 materials | 20 food, 110 materials | 60 food (store shelves), 40 materials |
| Rubble | Light (24 piles) | Heavy (34 piles of pallets and crates, worth 12 materials each instead of 8) | Medium (28 piles) |
| Strength now | **Rich soil:** farms make 25% more | **Big and well stocked:** most beds, most materials, rubble worth more | **On the main road:** people pass by, so the Radio Tower finds survivors 50% faster |
| Weakness now | Few materials to start | Farms on concrete need raised beds and grow 40% slower | Fewest beds, only 3 survivors (no farmer), and the forecourt's concrete slows farms near the station |
| Later, with the undead | Only a wooden fence, but far from town: small early hordes, less loot nearby | Thick concrete walls with few openings (easy choke points), but close to town: more undead and bigger hordes | Fuel from day one (generators, fire traps, a vehicle), but hordes wander along the road and noise carries |

**Concrete and farming:** a farm counts as being on concrete when more than half of its tiles
are concrete. It then uses raised beds in crates and makes 40% less food. Soil is where you
want your farms, so on the Warehouse map that southern strip becomes valuable land.

**The sites you didn't pick still exist.** On the city map (section 3) they show up as zones
you can clear and claim later as outposts. Your first pick is where you start, not the only
place you'll ever hold.

**More sites later**, unlocked as you play: police station (ammo, cells for a jail), school
(lots of beds, big yard, many windows to defend), hospital (medicine, but the most infected
start), prison (the strongest walls, far from everything).

---

## 3. The city map

The world is a city split into **zones** (blocks): houses, a hospital, a police station, a mall,
a gas station, a school, a factory, and so on.

- Each zone shows how dangerous it is and what it might hold, but you only know for sure after
  you **scout** it.
- **Clearing** a zone means sending a squad in and fighting (section 4).
- **Claiming** a zone gives you ongoing benefits: a farm zone gives food, a police station gives
  ammo, a hospital gives medicine and unlocks a better clinic.
- Claimed zones must be **held**. The undead can wander back in. You can build small
  **outposts** (barricades plus a guard) to protect them.
- **Supply lines:** zones far from your base are worth more but are harder to hold and slower to
  reach.
- **Infestation spreads.** Zones you ignore slowly get worse: more undead, nests, stronger
  types. You can't clear everything, so you choose what to give up.
- **Step 17 (section 14.9):** a map twice as big, with the north past the river and drag and
  pinch to move round it (17a, built), then fog of war.

### The first city map (build step 3)
The first version of the map, kept small so it can be tested. Numbers are first guesses.

- **The map:** a drawing of Kestrel Falls. The river runs across the middle, the farms are on
  the west side, warehouses and the highway on the east, and the radio station's mast is
  visible far to the north (it can't be reached yet). Your holdout is drawn where your site
  is. The **Map** button at the base opens it; **Base** goes back. The base keeps running
  while you look at the map.
- **Zones (10):** Corner Store, Maple Row (houses), Diner, Hardware Store, Motel, School,
  Supermarket, Police Station, plus the two starting sites you didn't pick. Each has a danger
  level (1 to 3 skulls) and a kind of loot.
- **Scouting:** at first you only know what kind of place a zone is, so you can guess what it
  holds. **Scout** sends one idle survivor there and back with no fight (a Scout is twice as
  fast). Then the zone shows how many undead are inside and what it holds for sure.
- **Travel:** every zone is some hours away (1 hour for each step of distance on the map). A
  squad travels there while the base keeps running, the fight starts when they arrive (the
  base waits during the fight, as before), and they walk home afterwards. The loot arrives
  with them. Only one squad or scout can be out at a time for now.
- **Zones remember:** the undead you killed stay dead, and searched crates stay empty. Leave
  halfway and come back later to finish the job.
- **Clearing:** a zone with no undead left is **cleared**.
- **Claiming:** a cleared zone can be **claimed** for 10 materials (a lookout and a few
  boards). A claimed zone sends resources home every day, depending on what it is: houses and
  the diner send food, the hardware store and warehouse send materials, the police station
  sends ammo, the supermarket sends a lot of food, and so on.
- **The undead come back:** a cleared zone you don't claim gets 1 new shambler each day. A
  zone you haven't cleared gets 1 more every two days, up to one and a half times what it
  started with. Claimed zones are safe for now; hordes that attack them come in step 5.
- **Zone maps:** the Corner Store is hand-made. The other zones are put together by the game
  from building pieces that fit the kind of place (rows of shelves in the supermarket,
  lockers in the police station, small rooms at the motel). Each zone always gets the same
  map in the same game.

### More zones (build step 8b)
Four more places on the map, each with its own map pieces, gear and a story note:

| Zone | Danger | Where | The map | Claimed, it sends | Gear found there |
|---|---|---|---|---|---|
| **Pharmacy** | 2 | main street, near the Corner Store | a shop with a row of shelves, a dispensary behind the counter, a doctor's office next door, an ambulance outside | 2 food, 2 materials a day, and **medicine: your Clinic heals and cleans bites twice as fast** | scrubs, hazmat suits, knives, hoods |
| **Outdoor Store** | 2 | the west road, past the school | racks of camping gear, a locked counter at the back, a fenced yard of boats and tents, trees | 3 ammo, 3 materials | rifles, backpacks, machetes, hoods, knives, hoodies |
| **Mall** | 3 | by the highway, east side | five shops along a long hall with kiosks, three doors out, a huge parking lot | 6 food, 6 materials | hoodies, backpacks, bats, bike helmets, knives, overalls, scrubs |
| **Sawmill** | 3 | across the river, up the back road in the woods | the mill shed with its saw line, a fenced log yard, the woods and a small office | 16 materials | overalls, crowbars, machetes, bike helmets, hoods |

- **Old saves:** they get the new zones too, unscouted.
- **The notes:** a pharmacy standing order from Kestrel Mercy, deer by the radio mast, people
  in the mall facing north, and a night shift that went up the mast road.
- **First test:**
  - Every new map was reachable in 60 tries each.
  - Fights in all four ran with no errors.
  - A full search finds about:
    - Outdoor Store: 36 food, 55 materials, 17 ammo.
    - Mall: 18 food, 78 materials, 15 ammo.
    - Sawmill: 131 materials.

### Story notes and the radio (build step 3)
- Searching crates and shelves sometimes turns up a **note**. Each zone hides one or two.
  Notes go into the **Journal** (in the menu) once the squad makes it home. If the squad is
  lost, the note stays where it was.
- A staffed **Radio Tower** picks up the **North Light** broadcast a few hours after it
  starts working, then a new message every couple of days. Each one goes into the Journal.
- Some notes are early **clues** about the factions (section 7.1), such as a toll price
  painted on a bridge, before you know who wrote it.

### Survivor looks (build step 3)
Every survivor gets their own look (section 8.1), drawn by the game: build, skin tone, hair
style and colour, a face detail, an outfit and its colour, trousers, a skill armband, and a
melee weapon in hand. In a fight on Loud, survivors with ammo hold a pistol instead.

---

## 4. Fighting: dots, orders and the environment

When a squad enters a zone, the game zooms into a top-down map of that block. Survivors are
colored dots and the undead are darker dots.

### You give orders, they fight on their own
- **Move / Hold position / Fall back**
- **Focus target:** shoot this one first.
- **Stance:** quiet (melee only, sneaky) or loud (guns, fast but noisy).
- **Use object:** open or close a door, build a barricade, light fuel, throw a noisemaker.

### Things in the environment you can use
- **Doors and windows:** close them to make choke points. The undead can break them over time.
- **Barricades:** cheap walls built on the spot from materials you carried.
- **Fire:** fuel spills and burning cars. Strong, but it spreads and can trap your own dots.
- **Noise:** car alarms, radios, bells, gunshots. Use them to lure a horde away, or get
  surprised when you trigger one by accident.
- **Height:** rooftops and towers give range and safety, but you can get cornered.
- **Light and darkness:** at night you see less. Flashlights help you but also give you away.
- **Water and fences:** slow the undead down.

### The first zone (combat prototype, build step 2)
The first playable fight, before the city map exists. Numbers are starting values to tune.

- **Getting there:** a **Scavenge** button next to Build opens the trip screen. You pick 1 to 4
  survivors (they leave their jobs). Each packs up to **6 rounds** from the base's ammo and the
  squad shares up to **15 materials** for barricades. The base's clock stops while the squad is
  out. (Step 3 turns this into real travel time on the city map.)
- **The zone:** one hand-made block, "Corner Store": a street with wrecked cars, a corner store
  and a house with doors, a back alley, and about **14 shamblers** spread around. The squad
  arrives at the road on one edge, and that edge is also the way out.
- **Loot:** crates and shelves inside the buildings. A survivor stands at one for 3 seconds to
  search it. Finds are food, materials and ammo, carried home only if the squad leaves alive.
- **Orders (all work while paused):**
  - Tap a survivor to select them, or tap their card in the squad bar; **All** selects everyone.
  - Tap the ground: move. Tap a shambler: attack it first.
  - Tap a door: the nearest selected survivor goes to open or close it.
  - Tap a crate: search it. Tap the alarm car: set the alarm off on purpose (a lure).
  - **Barricade** button, then tap a tile: build a barricade there (5 materials, 4 seconds, half
    that for a Builder).
  - **Stance** button: **Quiet** (melee only, small noise) or **Loud** (pistols, uses ammo,
    big noise).
  - **Leave** when every living squad member stands in the exit area.
- **Fighting:** survivors hit any shambler in reach, even while running (a move order never
  stops to fight, which is how you fall back). Standing still in Loud stance, they also shoot
  any they can see within 6 tiles. Survivors shove shamblers aside, so one can't pin them. A survivor has 10 health, a shambler 8. A melee
  hit does 3, a bullet 6. A survivor who drops to 0 is dead for good. Injuries last and bites
  can get infected (section 8.3, 7b).
- **Shamblers:** slow (less than half a survivor's speed) but they never stop.
  - **Hearing:** every noise is a circle: footsteps none, melee 3 tiles, a gunshot 12 tiles,
    a door being bashed 5 tiles, the car alarm 16 tiles. Every shambler in it walks to the
    sound and searches around for a while. Noise the undead make (bashing) only stirs the idle
    ones, so a shambler at a door keeps at it.
  - **Sight:** 5 tiles, blocked by walls and closed doors. A shambler that sees a survivor
    chases them, and the ones close to it follow (the start of flocking).
  - **Doors and barricades:** they block shamblers, which bash them down (door 20 health,
    barricade 30). Each shambler bashing adds damage, so a crowd breaks through much faster.
    Survivors can fight across a barricade, which makes it a real choke point.
- **The result:** a summary of who came back, who didn't, what was found and how many undead
  fell. If everyone dies, the squad and its gear are lost.
- **Not yet:** night, other undead types, the director, infection, fire, and saving in the
  middle of a fight (closing the game mid-fight cancels the trip and the squad walks home
  empty-handed).

### Squad limits that force choices
- Each dot carries a small amount of ammo, materials and medicine. Packing is a decision.
- Dots get **tired** and **scared**. Morale drops when friends fall or a big horde shows up.
  Scared dots may panic and run.
- A dot that gets bitten has a timer. Get it to a clinic, or make a hard decision.

---

## 5. Making the undead a real threat

The undead are slow thinkers but **not** easy. The challenge comes from their senses, their
types, how they move as a group, and a hidden director that reacts to you.

### 5.1 Senses
- **Hearing:** every gunshot, generator or alarm sends out a "sound circle." Every undead inside
  it walks toward the sound. This is their main way to find you.
- **Sight:** short range, worse in the dark, blocked by walls.
- **Smell:** they slowly track fresh blood, which includes your injured dots.
- They **remember** the last place they heard something and search around it before wandering
  off.

### 5.2 Moving as a horde
- The undead **flock**: they follow each other. When one starts walking, the ones nearby join.
- Big hordes **push**: a crowd pressing on a wall or door does far more damage than one undead
  alone.
- **Migrations:** big hordes roam the city map. You see them coming on the radio and must decide
  whether to hide, distract them, or fight.

### 5.3 Undead types (unlocked over time)
| Type | What it does | How you beat it |
|---|---|---|
| **Shambler** | Slow, weak, many of them. | Choke points, melee. |
| **Runner** | Fast and fragile, reaches you first. | Barricades, ranged focus. |
| **Brute** | Big and tough, breaks doors and walls fast. | Fire, focus fire, kiting. |
| **Screamer** | Screams when it spots you and calls the horde. | Kill it quietly, first. |
| **Crawler** | Low and hard to see, ambushes from cover. | Light, scouting. |
| **Bloater** | Bursts into a toxic cloud when killed. | Kill from range, away from your dots. |
| **Climber** | Goes over walls instead of through them. | Towers, inner walls. |
| **Alpha** (rare) | Leads a horde and makes the undead near it smarter and faster. | Find it and kill it, and the horde falls apart. |

### 5.4 The director (the undead adapt to how you play)
A hidden "director" watches your habits and pushes back, so no single trick works forever:
- Always use the same choke point? More **brutes** and **climbers** show up.
- Always loud with guns? More **screamers**, and bigger hordes come to the noise.
- Always sneaking at night? More **crawlers** and night hunters.
- Turtling behind walls? Hordes come **from several sides at once**.
- Doing badly? The director eases off a little, so the game stays tough but fair.

### 5.5 The world gets worse over time
- **Day/night:** days are for scavenging, nights are for defending. The undead are more active
  in the dark.
- **Seasons/weather:** rain hides noise, fog limits sight, winter cuts food.
- **Evolution:** every few days, new types appear and old ones grow stronger. You have to keep
  getting better too.

### 5.6 Other survivors
Not every enemy is undead. See section 7 for the factions.

### 5.7 The undead in the game so far (build step 5)
These are the fight rules in zones today. The base's own night raids are unchanged.

**Kinds:**

| Kind | Health | Speed | Bite | Looks like | What it does |
|---|---|---|---|---|---|
| **Shambler** | 8 | slow | 2 | the usual Hollow | The crowd. |
| **Runner** | 4 | twice as fast | 1 | pale and gaunt, bounding | Reaches you first, dies to one good hit. |
| **Brute** | 26 | slower than a shambler | 4 | the big zombie, a third bigger | Smashes doors and barricades 4× as fast as a shambler. Shoves everyone aside and can't be shoved. |
| **Screamer** | 6 | slow | 1 | bruised purple | When it sees someone, it stands still and shakes for about a second (purple sound lines over its head), then **shrieks**. Every Hollow within 14 tiles comes to that spot. Faction people nearby hear it too. Kill it during the wind-up and it never screams. |

**When they show up:** a zone's undead are mostly shamblers at first.
- Runners appear from day 3, screamers from day 5 and brutes from day 7.
- Their share grows each day, up to about 30% runners, 12% screamers and 14% brutes.
- Dangerous zones get them a day or two sooner.
- The zone panel warns you which kinds may be there by now.

**Moving as a horde:**
- **Flocking:** idle undead drift toward the others near them, so they gather in clumps.
  When one starts walking toward a noise, the idle ones near it follow along.
- **Horde push:** doors and barricades take damage from everyone hitting them at once, and a
  crowd pushes harder. Each extra one adds 30% to every one's damage, so three on one door
  do 1.6 times what each of them would do on their own, added up. A message warns you when 3 or
  more are pushing, or when a brute starts smashing.
- **Sneak attacks:** a melee hit on an undead that isn't chasing you (or a faction guard who
  hasn't noticed you) does double damage. Quiet is the way to deal with screamers.

**Night (20:00 to 06:00):**
- The undead move 20% faster and hear 25% further, but see 1.5 tiles less.
- Faction people see only 4.5 tiles.
- The zone goes dark. You see a pool of torchlight around each survivor, the flash of each
  gunshot, and the way out. The red eyes of anything hunting you show in the dark.
- The squad panel tells you if they'll arrive in the dark, and the fight starts with a
  reminder.

**First test:** in 100 test fights, a squad of four going in loud lost 0.15 survivors per
fight on day 1, 0.20 by day 8, and 0.30 on day 14 at night.

### 5.7b The newer undead (build step 8a)
Four more kinds, from the table in section 5.3:

| Kind | Health | Speed | Bite | Looks like | What it does |
|---|---|---|---|---|---|
| **Crawler** | 5 | lunges fast, lies still otherwise | 2 | dark, flat on the ground | **Hidden** until someone gets within 2.5 tiles and can see it (scouts: 4 tiles). Until then it's a faint shape: you can't tap it, and your people won't fight it. If it bites before it's spotted, the bite does **double** damage. |
| **Bloater** | 10 | slower than a shambler | 1 | swollen, sickly green, a fifth bigger | When it dies it **bursts** into a green cloud (1.6 tiles across) that hangs for 6 seconds. Anyone in it loses about 1 health a second. Your people step out of it on their own unless you've told them to run somewhere. Shoot them from a distance. |
| **Climber** | 6 | a little faster than a shambler | 2 | grey-blue | Goes **over** fences, cars, crates and barricades instead of bashing through or walking round, at less than half speed while climbing. A barricade doesn't stop it. |
| **Alpha** | 30 | a little faster than a shambler | 3 | big and blood red, with a ring showing its reach | One at most, waiting deepest in the zone. Undead within 6 tiles of it move **20% faster** and see **2 tiles further**. When it sees someone, every one it leads comes for them at once. **Kill it and they fall apart:** the ones near it stagger about, lost, for 6 seconds (a grey swirl over their heads). |

**When they show up:**
- Crawlers appear from day 4, climbers from day 6 and bloaters from day 8.
- An alpha can lead a zone from day 10, more often as the days go by (up to half the time).
  It only comes to zones with at least 6 undead.
- Dangerous zones get all of them sooner.
- At most 70% of a zone's undead are special kinds. The rest are plain shamblers.
- The zone panel lists the kinds that may be there, and "maybe an alpha".

**The director uses them too:**
- **Holding doorways:** more climbers as well as brutes.
- **Sneaking:** more crawlers.
- **Fighting at night:** a few more crawlers.
- **Easing off:** fewer of the special kinds.
- **Winning easily:** alphas come more often.

**New gear:** a **☣️ hazmat suit** (body). It makes you safe in the gas, and bites get infected
half as often, but you're 10% slower. It turns up at the police station and the warehouse.

**First test:**
- A climber got over a barricade and bit someone in about 4 seconds. A shambler was still
  bashing at it after 15.
- Bloaters hurt (lots of choking) but don't wipe squads, now that people step out of the gas.
- On day 14, an alpha raised losses from 0.29 to 0.42 survivors per fight.

### 5.8 The director in the game so far (build step 6)
The base itself isn't attacked by the undead yet, so for now the director watches your
fights in zones and pushes back there and on the city map. "Turtling" (section 5.4) waits
until the base can be attacked. Staying home stands in for it.

**What it watches.** After every fight it updates four habits. Each is a running average
from 0 to 1, and one fight moves it about a third of the way toward what you just did:

| Habit | Measured as | Its answer |
|---|---|---|
| **Loud** | shots ÷ (shots + knife blows) | Up to +12% screamers. Gunfire also pulls Hollows in from the street: every 9 shots at first, down to 1 group of 3 every 5 shots. Zones held by factions already do this; loud play makes it worse there too. |
| **Holding doorways** | kills of undead bashing a door or barricade ÷ all kills | Up to +12% brutes. |
| **Night fighting** | share of fights that start at night | Up to +18% runners, in night fights only. |
| **Sneaking** | sneak attacks ÷ kills | The undead see up to 1.5 tiles further, and up to +8% runners. |

- **When it answers:** a habit draws no answer below 0.5 and the full answer at 0.85.
- **It warms up slowly:** nothing on days 1 and 2, then it grows to full strength by day 6.
- **Change your habits and it lets go:** once a habit drops back below 0.42, the answer
  fades and you're told so.

**Tough but fair: heat.** A hidden number from -1 to 1.
- Losing survivors in a fight cools it a lot (more if most of the squad fell).
- A clean win (3+ kills, nobody lost) warms it a little.
- It drifts back toward 0 every night.
- **Easing off:** below 0 (or with only 2-3 survivors left), it eases off: up to half the
  runners, brutes and screamers, and up to a quarter fewer undead in the zone (they wandered
  off), and its own answers above fade too.
- **Pushing:** well above 0, up to 30% more of the special kinds and 20% more undead.

**Staying home.** From day 6, if no squad has gone into a zone for 3 days, two random open
zones gain one undead every night, on top of the usual slow refill.

**Reading it.** The director stays hidden, but the player can learn it:
- When it starts answering a habit (or stops), you get a 🧠 message. The message goes into
  the Journal under "What the Hollows have learned".
- The zone panel adds a line, for example "They've learned how you fight. Expect more
  screamers and Hollows following your gunfire."
- Night-only answers show only if the squad would arrive in the dark.

**First test:** six loud fights pushed Loud from 0.3 to 0.71. Screamers went from 6% to
13%, and gunfire started pulling in Hollows two at a time. Six quiet fights brought it back
down to 0.08, and you're told "Fewer screamers lately." Losing a whole squad of four
triggered the easing off.

---

## 6. The story: "The Hum"

Our own story, told in small pieces while you play. It explains the rules the game already
has, so the story and the play make sense together.

### What happened
- The game takes place in **Kestrel Falls**, a river town with farms on one side, warehouses
  and a highway on the other, and a hospital and a power plant in between.
- Weeks before the outbreak, people started hearing a **low hum at night**. Nobody could find
  where it came from. Some heard it, some didn't.
- The ones who heard it stopped sleeping. Then they stopped talking. Then they stopped being
  people.
- The dead are called **Hollows**. They still chase the Hum, and any loud sound is close
  enough: a gunshot, an alarm, a generator. **That is why noise is so dangerous** (section
  5.1). In the game's own text the undead are called Hollows; this plan keeps saying "undead".

### The mystery
- A radio station keeps broadcasting a calm voice: *"North Light is open. Come north. Bring
  who you can."*
- Nobody knows whether North Light is real, a trap, or something stranger, or whether the
  voice has something to do with the Hum.
- Answering North Light is **one way** the story can end, not the only one (section 9).

### How you learn it
No long cutscenes. Short pieces of story turn up while you play:
- **Notes** found when searching crates and shelves in zones: diaries, hospital memos, work
  orders from the power plant. They are kept in a **journal** you can reread.
- **Radio messages** picked up by the Radio Tower: the North Light voice, faction news, and
  warnings about hordes.
- **Faction leaders** (section 7). Each group knows a different part of the truth, and they
  only tell you when they trust you.

### The story in three parts
1. **Hold on:** survive at your holdout, clear nearby zones, find the first notes about the
   Hum.
2. **Meet the others:** find out you're not alone. Follow the clues, meet the factions one by
   one, pick friends and enemies, and learn what each one knows.
3. **Decide what to fight for:** rebuild the town, end the Hum, answer North Light, or take
   the city by force. How you played so far opens some of these roads and closes others.

---

## 7. Factions (other survivors)

Not every survivor is on your side. Four groups (a fifth, the Ledger, comes in step 19, section
14.11) have their own home zones on the city map,
their own plans, and their own opinion of you. Later (step 20, section 14.12) factions can
split, fall and be replaced, so the list isn't fixed. They also **hate each other**, so the city keeps
changing even when you aren't doing anything.

**At the start you don't know any of them exist.** As far as you know, it's just you and the
Hollows. Each group is something you discover (section 7.1), and the tables below are the
designer's view, not what the player sees.

| Faction | Who they are | Home zone | They like | They hate |
|---|---|---|---|---|
| **The Tollmen** | The quarry crew. They blew the town's bridges to stop the hordes, and charge anyone who crosses the one left (section 14.10). | The bridge | Strength, keeping your word, paying up, winning fights | Weakness, broken deals, refusing their tolls |
| **The Lantern Choir** | A quiet cult. They believe the Hollows are lost souls to be guided, not killed. | The old church | Quiet, sneaking, sparing Hollows | Gunfire near their zones, killing many Hollows |
| **Mercy Ward** | Nurses and doctors holding the hospital. They want a cure. | The hospital | Medicine and supplies, bringing them Hollows to study | Raiders, people who turn their wounded away |
| **The Grid** | Utility workers trying to restart the power plant. | The power plant | Fuel, materials, clearing zones along the power lines | Sabotage, anyone who blocks the lines |

**What each faction gives a friend, and does to an enemy:**

| Faction | As friends | As enemies |
|---|---|---|
| **The Tollmen** | Safe roads (faster supply lines), cheap guns and ammo, and later explosives | They demand tolls, raid your outposts and claimed zones |
| **The Lantern Choir** | They teach noise tricks: bells and lures that pull hordes away | They ring bells outside your walls and bring the horde to you |
| **Mercy Ward** | Medicine, healing for your wounded, and the truth about the Hum | No medicine, and your wounded are turned away |
| **The Grid** | Power: generators, floodlights, powered alarms | They cut the power to your zones |

### 7.1 Finding them
- **Before you meet a faction, it is hidden.** Its home zone looks like any other unscouted
  zone, it has no name, and it doesn't appear in any menu.
- **Clues come first.** Signs that someone else is out there, before you know who:
  - a zone you were about to search has already been picked clean
  - bodies of Hollows killed with neat headshots, or Hollows left alive and tied up
  - smoke from a chimney, lights at night, a strange bell ringing far away
  - notes and painted signs: a toll price painted on a bridge, a hospital poster asking for
    blood donors
  - radio chatter from voices that aren't the North Light broadcast
- **The first meeting** is a small event, different for each group: a Tollmen patrol stops
  your squad on the road and names a price, a Choir member asks you to spare a Hollow, a
  Mercy Ward nurse is found hiding in a zone you clear, a Grid crew is caught fixing a power
  line. Only then does the faction get its name, its home zone shows on the map, and it
  appears in your **contacts** list.
- **Your start decides who you're likely to meet first.** The Gas Station is on the Tollmen's
  road, so they show up early. The Farmstead is near the old church and the Choir. The
  Warehouse is closest to the power plant and the Grid. Mercy Ward is in the middle of town,
  so it is met later by everyone.
- **What you know grows.** At first you only know a faction's name and face. Their home zone,
  what they like and hate, and who their enemies are fill in as you talk, trade and fight.
  Rivalries can be a surprise: helping the Choir may anger a group you haven't even met yet,
  and you find out later.
- **They still act while you don't know them.** They take zones, fight each other and raid
  whoever is weak. Before you meet them, you see only the results (a zone that changed, a
  rumour on the radio).

### 7.2 Mood
- Once met, each faction has a **mood** toward you: **Hostile, Wary, Neutral, Friendly,
  Allied**. Behind it is a hidden score.
- They are **Wary** when you first meet. How the first meeting goes (paying the toll or
  refusing, sparing the Hollow or not) moves the mood right away.
- What you did before meeting them still counts: if you've been shooting lots of Hollows near
  the church, the Choir already knows and starts lower.
- The mood goes up when you finish their requests, trade with them, do what they like, or
  fight their enemies. It goes down when you do what they hate, refuse them, attack them, or
  help their rivals.
- **Hostile** factions raid you. **Allied** factions send help, share their home zone's
  benefits, and tell you their part of the story.

### 7.3 What they do with you
- **Requests:** "Bring us 20 food." "Clear the school." "Kill the Screamer near our church."
  Finishing one raises their mood and gives a reward.
- **Trade:** swap resources at their home zone, at prices that depend on their mood.
- **Demands:** a strong faction may demand payment. Paying keeps the peace for a while;
  refusing makes them angry.
- **Competing for zones:** factions claim zones on the city map too. A zone they hold can't
  be claimed by you unless you take it from them.
- **People switch sides:** an unhappy survivor might leave to join a faction, and a
  faction's survivor might join you if you treat them better.

### 7.4 They hate each other too
| Pair | How they feel | Why |
|---|---|---|
| **Tollmen and Mercy Ward** | Bitter enemies | The Tollmen raid the hospital's supply runs. Mercy Ward refuses to treat their wounded. |
| **Tollmen and Lantern Choir** | Enemies | The Tollmen blast and shoot Hollows by the dozen and count the kills with pride. To the Choir, that's murdering souls. |
| **Tollmen and The Grid** | Uneasy deal | The Grid pays the Tollmen fuel to keep the roads to the power plant open. Both sides hate it. |
| **Lantern Choir and Mercy Ward** | Enemies | Mercy Ward wants Hollows to study and cure. The Choir calls that torture and sometimes "frees" the ones the hospital keeps. |
| **Lantern Choir and The Grid** | Worst enemies | The Grid wants the Choir's zone, and its generators and floodlights are loud and draw Hollows. The Choir cuts the power lines. |
| **Mercy Ward and The Grid** | Friends | The hospital needs power, so the Grid looks after them. The only pair that gets along. |

**How it plays out:**
- **They fight without you.** Now and then a faction attacks a rival's zone on the city map.
  Zones change hands. For factions you've met, you hear about it on the radio ("The Tollmen
  hit the Grid's substation last night..."). For ones you haven't, you only hear that
  something happened.
- **Helping one angers its rivals.** Bring medicine to Mercy Ward and the Tollmen like you
  less. You can't be friends with everyone.
- **Playing them against each other:** tip off the Tollmen about a Choir supply run and pick
  up what's left, or keep peace between two groups for a reward from both.
- **Deals change:** if one faction (or you) gets too strong, the others can team up against
  it.
- **A faction can be wiped out.** Its home zone becomes a zone anyone can take, and its loss
  is felt: if the Grid falls, Mercy Ward goes dark without power.

### 7.5 Fighting people
- In a zone, faction members are dots too. Unlike the Hollows, they **take cover, shoot back
  and retreat** when losing.
- Each faction has its **own look** (section 8.1), so you can tell them apart mid-fight:
  - **Tollmen:** quarry hard hats and dusty hi-vis vests, with scrap armour made from road signs
    and tyres.
  - **Lantern Choir:** grey robes, lanterns and bells.
  - **Mercy Ward:** scrubs and face masks.
  - **The Grid:** orange work vests and hard hats.
- Their gunfire makes noise like yours does, so a fight between people can bring a horde
  down on both sides. You can use that.

### 7.6 Factions in the game so far (build step 4)
**4a: meeting them, mood, requests and trade.**
- **Homes on the map:** the Highway Bridge (Tollmen), the Old Church (Choir), the Hospital
  (Mercy Ward) and the Power Plant (Grid). Until you meet who lives there, each one looks like
  any unscouted place.
- **Signs first:** from day 2, each unmet faction may leave a sign once a day. The closer
  their home is to your base, the likelier. Mercy Ward's chance is lower, so everyone meets
  them later. A trip to a zone near their home can also turn up a sign. Signs go into the
  Journal under "Signs of others".
- **Meeting:** after two signs, the next one is a meeting (a panel you must answer). Scouting
  a faction's home meets them right away. The kind answer costs something (food or
  materials) and makes them Neutral. The hard answer makes them colder, and the Choir takes
  it worst.
- **Mood:** a hidden score from -100 to 100, starting at Wary (-20) for everyone. It moves
  before you meet them too. Helping one faction moves its rivals the other way (bitter
  enemies 40%, enemies 25%) and its friends the same way (25%).
- **What moves it:** finishing requests (+15), trading (+2), the first meeting, paying or
  refusing tolls, and fights:
  - Gunfire angers the Choir, twice as much near their church.
  - Killing many Hollows angers the Choir and impresses the Tollmen.
  - Clearing zones pleases the Tollmen, and the Grid if the zone is on the power lines.
- **Requests:** one at a time from each faction, a day after the last one. They ask you to
  bring resources, clear a zone, or (the Choir) not fire a gun for two days. You hand them
  in from the faction's panel for a reward.
- **Trade:** two offers per faction, at most two trades a day. Prices depend on mood (Wary
  70%, Neutral 100%, Friendly 120%, Allied 140%). Hostile factions won't trade.
- **Tolls:** the Tollmen demand a toll every 3 days unless they're Friendly.
- **Friends send gifts:** Friendly factions send a small daily gift, and Allied ones send
  twice as much.
- **Trust:** once Friendly, a faction tells you its part of the story (a Journal note). Mercy
  Ward tells a second part when Allied. Once Friendly, you also learn what they like and hate
  and who their rivals are (trading or helping them teaches you their likes sooner).
- **Raids:** Hostile factions raid every other day:
  - Tollmen take food and ammo.
  - The Grid takes materials.
  - The Choir lures Hollows into one of your claimed zones, and it's lost.
  - Mercy Ward never raids. They just stop helping.
- **Contacts:** a list on the city map of everyone you've met, with their mood.

**4b: the city war.**
- **When:** from day 4, there is a 40% chance each day that one faction makes a move.
- **Moving in:** a faction clears the Hollows out of a free zone near its home (within 4.5
  map cells) and holds it. Each holds at most 2 zones outside its home. A held zone grows no
  new Hollows, and you can't claim it.
- **Attacking:** a faction attacks a zone held by an enemy within reach and wins 55% of the
  time. How keen they are to attack: Tollmen most, then the Grid, the Choir, and Mercy Ward
  least.
- **Fights draw Hollows:** the gunfire adds a Hollow to each free zone nearby.
- **News:** every move goes into the Journal and pops up as a message (📻 when your Radio
  Tower is staffed).
  - Groups you've met are named.
  - Ones you haven't are "someone".
  - A fight between two unknown groups is just "somebody is fighting somebody".
  - Seeing two groups you know fight teaches you that they are rivals.
- **On the map:** a held zone shows its holder's sign and "Held by ...", or "Someone is here"
  if you haven't met them. Scouting it meets them.
- **Requests:** a request to clear a zone is cancelled if a faction moves into it.

**4c: fighting people.**
- **Attacking a held zone:** the zone panel offers **Attack them**, with a warning.
- **Defenders:** 2 + the zone's danger level, and the Tollmen bring one extra. They wear
  their faction's uniform, with an armband and a small diamond over their heads in the
  faction's colour (grey while they're still on guard).
  - Tollmen carry the most ammo, then the Grid, then Mercy Ward. The Choir has almost none.
- **Guarding:** they stand watch indoors, spread out, away from the way in.
- **Noticing you:** seeing a survivor (7 tiles), hearing a noise or getting hit alerts
  everyone in the group within 8 tiles.
- **Fighting:** they shoot whenever they're ready (a little further than you can), then run
  to the nearest spot behind something solid that still lets them shoot. If they lose sight
  of you, they creep toward you a few steps at a time. With no ammo they close in with
  their weapons.
- **Cover works both ways:** standing next to a wall, car, crate, shelf or barricade on the
  side facing the shooter makes you harder to hit.
  - Their shots: 55% in the open, 30% behind cover.
  - Your shots at people: 70% in the open, 40% behind cover. Hollows don't duck, so 85%.
- **Running away:** a badly hurt defender runs for the far edge of the map. When half the
  group is down, the rest all run. Anyone cornered fights on.
- **Gunfire draws Hollows:** in a held zone, every 5 shots from anyone brings a Hollow in
  from the road, heading for the shooting. Hollows attack people and survivors alike, and
  the defenders shoot them too.
- **Afterwards:**
  - If they never noticed you, nothing changes.
  - If they did, their mood drops by 12, plus 6 for each one who fell (their rivals like
    it).
  - If you didn't know who they were, now you do.
  - If none of them are left, the zone is free to claim.
- **First test:** a squad of four going in loud wins most fights but loses about one
  survivor every two attacks. The Tollmen and anyone holding the Police Station hurt most.

**8d: faction moments.** From day 5, there is a 30% chance each day of one of these. Each
kind is as likely as the others, if it can happen at all. Each is a panel you answer:

| Moment | When | Kind answer | Hard answer |
|---|---|---|---|
| **Someone wants out** | any faction you've met that isn't Allied | **Take them in** (needs a free bed): they join with their faction's skill and gear, and that faction likes you 12 less | **Send them back:** +5 |
| **A supply run** | one faction you've met has a rival you've met (Mercy Ward never raids) | **Tell the rival:** they like you 8 more, hit the run, and send you a cut of 12 food and 5 ammo. The ones robbed like you 6 less, and 12 less again if they find out who talked (40%). | **Warn the ones carrying it:** +8 |
| **A call for help** | a faction attacks one you've met that's at least Neutral, in the city war | **Send 10 ammo:** they hold 80% of the time (instead of 45%). They like you 10 more, the attackers 8 less. | **Stay out of it:** they like you 4 less, and the fight goes as usual |
| **A chance for peace** | two enemies you've met both at least Neutral, with no peace already | **Host the talks (15 food):** both like you 7 more, and they don't attack each other for 4 days | **Stay out of it:** nothing changes |

- **Who walks in:**
  - A young Tollman with a shotgun (Shooter).
  - A Choir runaway in a hood (Scout).
  - A Mercy Ward nurse in scrubs (Medic).
  - A Grid worker in overalls and a bike helmet (Builder).
- **First test:** 6 games of 40 days with every faction met:
  - The four moments came up 17 to 25 times each.
  - Mercy Ward was never offered a tip.
  - No truce was ever broken.
  - Sending ammo held the zone 17 times out of 25.

---

## 8. Survivors

Every dot is a person with:
- A **name**, a **skill** (builder, farmer, medic, shooter, scout, mechanic) and a **trait**
  (brave, clumsy, night owl, quiet, leader...).
- **Experience:** they get better at what they do often.
- **Needs:** food, rest and morale. Unhappy survivors work slower and might leave.
- **Injuries and infection:** they need clinic time, and bites must be treated fast.

Losing a veteran should hurt. That's what makes risky orders feel tense.

### 8.1 Every person looks different
No two survivors look alike, so you recognise your favourite medic at a glance. The idea (not
the art) comes from games like Soul Knight: chunky pixel characters, each with their own look
and a weapon you can see in their hands.

- **Built from parts, like a paper doll.** Picked at random when someone joins:
  - **Body:** build (skinny, average, broad) and skin tone.
  - **Hair:** style (buzz, long, ponytail, bald, mohawk...) and colour, including grey for
    older survivors.
  - **Face details:** beard, glasses, scar, eye patch, bandage, face paint.
- **Gear you can see**, in four slots:
  - **Weapon (in hand):** knife, bat, pipe, machete, pistol, shotgun, rifle. It points at
    whatever they are fighting.
  - **Head:** cap, beanie, bandana, hood, bike helmet, riot helmet, gas mask.
  - **Outfit:** hoodie, work overalls, police vest, riot armour, hazmat suit, scrubs, raincoat.
  - **Back:** a backpack lets them carry more loot home.
- **Skill still shows.** A small colour mark (armband or badge) keeps the skill readable
  at a glance, since the shirt colour no longer does that job.
- **Drawn by our own code.** The parts are drawn by the game itself in the same gritty pixel
  style as the tileset, at the same size. So people always show up, even without the tileset
  art, and the most important sprites don't depend on that art's licence.

### 8.1b How people move (animation)
People must look like they walk on the ground, not glide over it. Every pose is drawn for
three facings (toward you, sideways, away), with the side facing flipped for the other side.

| Pose | When | What you see |
|---|---|---|
| **Walk** (4 frames) | Moving | Legs step one after the other, the arms swing the opposite way, and the body bounces up a pixel between steps. The shadow stays on the ground. |
| **Idle** (2 frames) | Standing still | A slow breath: the head dips a pixel now and then, each person at their own rhythm. |
| **Swing** (2 frames) | A melee hit | The weapon goes up over the shoulder, then comes down and forward. |
| **Shoot** (2 frames) | Firing a gun | Arm out with the pistol, then a kick upward with a muzzle flash. |
| **Work** (2 frames) | Searching, building a barricade, building and clearing rubble at the base | Crouched down, hands going up and down. |

The undead also lurch: their body dips and rises as they shuffle, so they don't glide either.

### 8.2 Gear does something
| Gear | Good | Bad |
|---|---|---|
| **Riot armour** | Fewer bites get through | Slower and louder |
| **Dark hoodie** | Quieter, better for sneaking | No protection |
| **Hazmat suit** | Safe in the Bloater's toxic cloud | Hot: tires faster |
| **Gas mask** | Safe in smoke | Smaller sight range |
| **Backpack** | Carries more loot | A little slower |
| **Guns** | Kill from range | Need ammo, and loud (section 5.1) |
| **Melee weapons** | Quiet, no ammo | You have to get close |

- **Where gear comes from:** found in zones (riot gear at the police station, scrubs and
  masks at the hospital, overalls at the warehouse), made at the workshop, or traded from
  factions (the Tollmen sell guns).
- Gear that's lost with a fallen survivor stays in the zone. Go back for it if you dare.

### 8.3 Survivors in the game so far (build step 7)

**7a: skills, traits and experience.**
- **Six skills** (new survivors get any of them; your starting crew is set by the site):

| Skill | At the base | In fights |
|---|---|---|
| Farmer | +50% in Farms and Kitchens | |
| Mechanic | +50% in Workshops and Armories | |
| Scout | +50% at the Radio Tower | 15% faster, a quarter quieter in melee |
| Builder | Builds and clears rubble twice as fast | Barricades twice as fast |
| **Medic** (new) | (the Clinic comes in 7b) | Patches up the most hurt squad mate within 2.5 tiles: 1 health every 3 seconds, when nothing is close. A small green cross rises. |
| **Shooter** (new) | | +10% to hit, 1.5 tiles more range |

- **One trait each** (ten in all), shown as an icon after their name. About one in four is a flaw:

| Trait | What it does |
|---|---|
| 🪨 Tough | +3 health in fights |
| 👟 Quick | Moves 15% faster |
| 🤫 Quiet | Half the noise in melee |
| 🦁 Brave | Hits 25% harder up close, and never panics (7b) |
| 📣 Leader | Everyone else at the base is happier; squad mates panic half as often (7b) |
| 🦉 Night owl | Works 30% faster from 20:00 to 06:00, and a brighter light in night fights |
| 💪 Hard worker | +20% at any job, building included |
| 🍀 Lucky | Finds about a third more in crates and shelves |
| 🫨 Clumsy (flaw) | 50% more noise in melee, searches 40% slower |
| 🍖 Big eater (flaw) | Eats 50% more food |

- **Experience and ranks:**
  - **How they earn it:**
    - 0.1 an hour at a job that suits their skill (about 2.4 a day).
    - 0.04 an hour at other work, including building.
    - 3 for coming home from a fight, plus 1 for each kill.
  - **Ranks:** Rookie, then ◆ Seasoned at 15, then ★ Veteran at 45.
  - **Each rank:** +1 health in fights and +4% to hit.
  - **Work speed:** Seasoned work 10% faster, Veterans 25% faster.
  - **Losing one:** a fallen veteran is named as one ("one of your veterans has fallen").
- **The survivor card:** tap anyone in the Barn's survivor list (or in a building's job list)
  to see:
  - their portrait, skill and trait, with what each does
  - their rank and progress to the next one
  - their health, any bite and their morale (7b)
  - where they are

**7b: wounds, bites, the Clinic and morale.**
- **Wounds last.** Health lost in a fight comes home with them, and they start the next
  fight with it missing.
  - **Healing:** at the base they heal 1 health every 8 hours (not while out on a trip).
  - **Badly hurt** (4 or more missing): they work at 70%.
  - **Medics:** a medic in the squad still patches people up during the fight.
- **Bites:** each bite has a small chance to get infected: 6% for shamblers and screamers,
  7% for runners, 4% for brutes.
  - **In the fight:** "X was bitten! It's in the blood."
  - **Back home:** they have **36 hours**, with a warning at 12 hours left.
  - **If time runs out, they turn.** Everyone loses 20 morale, and someone at the base is
    hurt stopping them (3 health).
  - **The hard choice:** **Let them go** (on their card). They walk out while they're still
    themselves: everyone loses only 5 morale, and nobody gets hurt.
- **The Clinic** (new building, 35 materials, 1 worker, Medics +50%):
  - **Bites first:** it cleans the most urgent bite. That takes 6 hours, or 4 with a medic
    working there.
  - **Then wounds:** it heals the worst-hurt survivor at 0.5 health an hour (0.75 with a
    medic), on top of rest.
  - **Without one, a bite is a death sentence.**
  - **Looks:** a whitewashed house with a red cross over the door and a stretcher by the
    wall.
- **Morale** (0 to 100, everyone starts at 65) drifts toward a target. The card shows the
  target and why:
  - **The target** starts at 60:
    - +10 with a staffed Kitchen (hot meals)
    - +8 when a **📣 Leader** (a new trait) is at the base
    - −30 with no food
    - −10 badly hurt
    - −15 bitten
  - **Sudden blows and lifts:**
    - Each death in a fight: −15 to everyone, and −10 more to the squad that saw it.
    - Someone turning: −20 to everyone.
    - A newcomer joining: +3 to everyone.
  - **Below 30** they work at 75% and can **panic** in fights. **Above 75** they work at 110%.
  - **Below 15 for a whole day**, they walk out.
- **Panic in fights:** when someone drops to 35% health, or sees a squad mate fall, they test
  their nerve.
  - **The chance** is (55 − morale)%, at most 45%.
  - **Who breaks:** 🦁 Brave never panic. A 📣 Leader in the squad halves everyone else's
    chance.
  - **Panicking:** they run for the nearest way out for 4 seconds, deaf to orders, and their
    status shows **panicking**.
- **Icons** after names in lists: 🦠 bitten, 🩹 hurt, 😟 unhappy. The squad picker shows
  everyone's health.
- **First test:**
  - **Panic:** a squad with good morale never panicked in 16 fights. With low morale they
    panicked 4 times. Low and hurt, 26 times, and they lost 1.25 survivors per fight.
  - **The Clinic:** with a medic, it cleaned a bite in 4 hours.

**7c: gear.**
- **Five slots:** in hand (melee), gun, head, body and back.
  - **Always kept:** everyone has a melee weapon and a pistol, and keeps them.
  - **The stash:** everything else waits there until you put it on someone.
- **What it does:**

| Slot | Gear | What it does |
|---|---|---|
| In hand | 🔪 Knife | 3 damage, 20% quicker, 30% quieter |
| | 🔩 Pipe | 3 damage |
| | 🪝 Crowbar | 3.5 damage |
| | 🏏 Bat | 4 damage, 15% slower, a little louder |
| | 🗡 Machete | 5 damage, a little quieter |
| Gun | 🔫 Pistol | 6 damage (everyone has one) |
| | 💥 Shotgun | 11 damage, +10% to hit, 2 tiles less range, 60% slower, 35% louder |
| | 🔭 Rifle | 9 damage, +5% to hit, 3 tiles more range, 70% slower, 20% louder |
| Head | ⛑ Bike helmet | +1 health |
| | 🪖 Riot helmet | +2 health, 5% slower |
| | 🧣 Dark hood | 15% quieter in melee |
| Body | 🧥 Dark hoodie | 30% quieter in melee, no protection |
| | 👖 Work overalls | searches a quarter faster |
| | 🦺 Police vest | gunshots do 2 less damage |
| | 🛡 Riot armour | every hit does 1 less (never below 1), bites infect 60% less often, 15% slower, 20% louder |
| | 🥼 Scrubs | bites infect half as often; a medic in scrubs patches people up 50% faster |
| Back | 🎒 Backpack | 40% more from crates, 5% slower |

- **You can see it on them:**
  - **Heads:** a red bike helmet with vents, a dark riot helmet with a visor, or a hood
    over the hair.
  - **Bodies:** navy with a light stripe for the police vest, dark plates for riot armour,
    teal for scrubs, a dark hoodie, or blue overalls.
  - **Backs:** a pack seen from behind, a bump from the side, straps from the front.
  - **Guns:** shotguns and rifles are longer, and the rifle has a wooden stock.
- **Where it comes from:**
  - **Crates and shelves in zones:** each has a 5% chance of a piece (about one per fully
    searched zone), and each kind of zone has its own list.
    - Police station: vests, riot gear, shotguns and rifles.
    - Hardware store: overalls, machetes, crowbars.
    - School: backpacks, bats, hoodies.
    - And so on for the other zones.
  - **The Workshop:** a staffed one makes gear for materials, straight into the stash:
    - pipe and dark hood: 6
    - knife: 8
    - bike helmet, hoodie and overalls: 12
    - backpack: 20
    - machete: 30
  - **Not yet:** trading guns with the Tollmen.
- **Putting it on:** open someone's card and tap **Change** on a slot. Pick from the stash
  or take it off. People can only change gear while they're home.
- **The fallen keep it:** when someone falls, what they carried stays in the zone, and so
  does anything a wiped squad had found.
  - **Next time:** a message says it's in one of the crates or shelves. Search the right
    one and it's yours again.
- **First test:**
  - **Plain gear:** squads lost 0.11 survivors per fight.
  - **Riot armour, a riot helmet, a shotgun and a machete:** none in 18 fights.

---

## 9. Winning and losing

- **Lose:** your base falls (no survivors left, or the main building is destroyed). Losing your
  leader isn't the end: you pick the next one (section 14.8).
- **Win (story mode):** there are **several endings**. You don't pick one at the start; the
  way you play leads you toward one. Factions can help or block each road.

| Ending | What you have to do | How it feels |
|---|---|---|
| **Rebuild Kestrel Falls** | Turn the town back into a real home (see below). The biggest and hardest ending. | The best one: people living, not just surviving. |
| **Silence the Hum** | With Mercy Ward's research (and maybe the Grid's power), find where the Hum comes from and shut it off. The Hollows stop gathering and the world can start to heal. | Solving the mystery. |
| **Answer North Light** | Secure the radio station and lead your people north. What you find there may tie into the Hum. | Leaving, with hope (or a twist). |
| **Rule the city** | Crush every faction by force and run Kestrel Falls like a warlord. | A win, but a grim one. The Tollmen would approve. |

- **Rebuilding the town** is tracked on a **town screen** with a few bars, so you can always
  see how close you are:
  - **Land:** you claim and hold most of the city.
  - **Self-sufficient:** enough food, power and medicine without scavenging.
  - **People:** a big, healthy population with good morale.
  - **Peace:** no faction is at war with you. They are allied, have joined you, or are gone.
  - **Safe:** your walls can hold off the biggest hordes.
- **Endings can stack.** Reaching one doesn't have to end the game right away, and the best
  possible finish combines them, for example rebuilding the town *and* silencing the Hum.
- **Endless mode (later):** survive as many days as you can while the director keeps
  escalating.

---

## 9b. Polish (build step 9)

### Sounds and effects (9a)

- **No sound files.** Every sound is made on the fly by the browser (tones and noise). This
  keeps the game small and the sounds a bit raw, to match the art.
- **Phones only allow sound after the first tap,** so the game is silent until then.
- **Menu:** a 🔊 Sound on / 🔇 Sound off button. The game remembers the choice.
- **In fights:**
  - Every sound comes from where it happened: left or right, and quieter when it's off
    screen.
  - **Guns:** pistol, shotgun and rifle each sound different, and leave a puff of smoke.
  - **Melee:** a knife or bat swing, then the hit.
  - **The undead:** a groan when one starts chasing, the screamer's shriek, bites, brutes
    banging on doors, and a wet burst from a bloater.
  - **Your people:** a grunt when hurt, and a low falling tone when someone dies.
  - **Doors and barricades:** creaks, knocks, and a crack with flying splinters when one gives
    way.
  - **Other:** searching a crate, a medic's patch-up, and the alarm.
  - The same sound can't play again right away, so a crowd groans instead of roaring.
- **At the base:** a click on every button, a hammering for "Build here", and a short sound
  for messages:
  - a chime for good news (something finished, the squad home);
  - a ding for someone joining;
  - a rising tune for a new rank;
  - two low notes for bad news (bites, panic, people leaving);
  - a soft blip for radio and faction news.
- **Ambience:** a low wind all the time. At night the **Hum** rises, a deep throbbing tone,
  louder in a fight.
- **Screen shake:** a short shake when someone is hurt, when a shotgun fires, when a bloater
  bursts, when a door gives way, and hardest when someone falls. It's off for phones set to
  reduce motion.
- **Buzz:** phones buzz briefly when someone falls or a door breaks (only with sound on).
- **Opening the game:** a saved game starts paused, so no time passes before you're looking.

### The first-days guide (9c)

- A new game shows **one goal at a time** in a small card near the top, and the button it
  wants glows (also inside the panels: the Farm card, Build here, Add worker, Scout...).
- Each goal checks itself off as soon as it's done, in order:
  1. Build a Farm.
  2. Put a worker on it.
  3. Clear some rubble (a Farmstead has 35 materials after its Farm, and a Radio Tower
     costs 40).
  4. Build a Radio Tower.
  5. Open the Map.
  6. Scout a zone.
  7. Send a squad.
  8. In the first fight: select, move, attack, search, then Leave.
  9. Claim a cleared zone.
- **✕** skips the rest. The Menu has **Show the guide again**.
- Games saved before the guide existed don't get it.

### Balance pass (9d)

A test player (src/preview/bot.ts) plays the base for 30 days on each site, building and
staffing the way a sensible new player would, without trips. Test squads also fought every
danger level on days 2 to 14, charging the nearest undead with knives (a careless player).

| What the tests showed | Change |
|---|---|
| The radio never slowed down: the Farmstead reached 105 people by day 30. | Up to 6 people, someone new still joins about every half day. Past that, each one takes longer: 12 hours × people ÷ 6 (a day at 12 people, two days at 24). The radio panel says why. Day 30 is now about 37 people. |
| Food only ever piled up (3,000+ by day 30). | Food beyond 10 days' worth for everyone spoils: 5% of the extra a day. It shows in the food rate. |
| A claimed zone sent home less than one worker makes in a day. | Every zone's daily income is doubled (the Sawmill now sends 32 materials a day). |
| The easiest zones cost a careless squad almost one person per fight, from the very first fight. | Danger-1 zones start with 70% of their undead (about 9 instead of 13). A careless squad now loses about one person in three or four fights. Danger 2 (about two lost) and danger 3 (guns and tactics needed) stay as they are. |
| The guide asked for a Radio Tower the Farmstead couldn't afford yet. | A rubble step comes first (see 9c). The squad step no longer says they take food. |

- **Still open:** materials and ammo keep piling up at the base, because nothing there uses
  them up yet. Undead attacks on the base (sections 2 and 5) will be the main use. Until those exist,
  the city is where you spend them. *Step 12a's attacks didn't fix it: they stay too small.
  12c's hordes use more (the bot ends at 550 to 3,000 ammo, not 1,700 to 4,500), but a big
  base still never runs short (see "Still to do in step 12"). 12e: people grab only 16 rounds
  each in the night and big crowds cost more of them; the bot ends at 120 to 1,800.*

### An installable phone app (9e)

- The game is now a **web app** a phone can install: an app file (public/manifest.webmanifest)
  with the name, a pixel-art icon (the barn, a lit window, a red moon, one Hollow at the
  fence) and full screen, plus Apple's home-screen tags.
- An **offline helper** (public/sw.js) saves a copy of the game on the phone: the page, code,
  styles, icons and art. After the first visit it opens with no internet. The page itself is
  fetched fresh when there is a connection, so updates still arrive.
- It only runs in the **built** game (`npm run build`), not while developing, where it would
  keep serving old code. `npm run preview`, or the "holdfast-built" preview server, serves
  the built game.
- **First test:** with the server switched off, the built game still opened with all its art.
- **Catch:** phones only install apps and allow the offline helper on a secure (https) web
  address. On the home network over plain http it still plays, but it can't be installed.
  Installing needs the game hosted somewhere with https. The art pack (public/art-local)
  can't be shared, so a public copy would use the simple graphics unless the art is replaced.

### The Android app (9f)

- **Decided:** Holdfast ships as an **Android app**, built on GitHub. The tileset's store page
  allows its art inside a released game, but not sharing the files themselves.
- **Capacitor** wraps the built game in an Android app (the `android/` folder here). It runs
  full screen: the phone's top and bottom bars hide, and a swipe from the edge shows them for
  a moment. The launcher icon and splash screen come from the pixel-art icon
  (`tools/android-icons.py`). The offline helper stays off inside the app, since the app
  carries its own files.
- **Where it's built:** a **private** repository, `kurtking514-byte/holdfast-android`, holds
  the art, a signing key and the build steps. It fetches this public repository's code, puts
  the art in, builds the app, and attaches it to a **release** there. No password or key has
  to pass between the two repositories.
- **Updating the app:** every build gets a higher version number and the same signing key, so
  a new app installs over the old one and the saved game stays.
- **Making a new build:** push anything to the private repository, or use "Run workflow" in
  its Actions tab. If the art changes, copy `public/art-local/zat` there again.
- **Installing:** on the phone, open the newest release (signed in to GitHub), download the
  `.apk`, open it, and allow installing from that source if Android asks.
- The signing key is Android's standard test key, which is fine for installing yourself.
  Publishing on the Play Store would need a real private key, made then.

---

## 10. Phone controls

- **Tap** to select a dot or building, **drag** to box-select a squad.
- **Tap the ground** to move, **tap an object** to use it.
- **Big pause button** that is always visible. Orders can be given while paused.
- **Pinch** to zoom, **two fingers** to pan.
- Buttons must be big enough for thumbs. Nothing important goes in the corners where hands
  cover the screen.
- Plays in **landscape**, the phone on its side (decided in 14.16d).

---

## 11. How we'll build it (tech)

- A **web game** that runs in a phone's browser. Easy to test, with no app store needed.
  *Now also wrapped as an Android app with Capacitor, built on GitHub (section 9b).*
- Plan: **TypeScript** (JavaScript with safety checks) plus a simple 2D game library such as
  **Phaser**, or plain HTML canvas. Dots and simple shapes keep the art cheap.
- Game saves on the phone itself at first.

---

## 12. Build order (small steps, each one playable)

We build in small slices so there's always something you can play and test.

1. **Base prototype:** a grid, placing a few buildings, resources ticking up, survivors assigned
   to jobs, and pause. *(Done, plus pixel art and the three starting sites.)*
2. **Combat prototype:** one zone map, dots that move on command, shamblers that hear and chase
   noise, doors and barricades. *(Done: the Corner Store zone, now one of the zones on the city map.)*
3. **Connect them:** a simple city map where clearing a zone gives resources back home. The
   first story notes turn up in crates, and the Radio Tower picks up the North Light voice.
   Survivors get their own looks: random body, hair and face parts and a visible weapon
   (section 8.1). *(Done: the Map button, 10 zones, scouting, trips, claiming, notes, the
   Journal, North Light on the radio, and every survivor drawn from parts.)*
4. **Factions:** the four groups and their home zones, clues and first meetings, mood,
   requests and trade, their rivalries and fights on the city map, and human dots that take
   cover and shoot back.
   - *4a done: homes, signs, meetings, mood, requests, trade, tolls, raids, gifts and the
     Contacts list (section 7.6).*
   - *4b done: factions move into zones and fight each other on the city map, with news.*
   - *4c done: faction people in zones who take cover, shoot back and run. Step 4 is done.*
5. **Smarter undead:** flocking, horde push, runners, brutes and screamers, and day/night.
   - *Done: runners, brutes, screamers, flocking, horde push, sneak attacks and night in fights
     (section 5.7).*
6. **The director:** adapting spawns to the player's habits.
   - *Done: four habits it answers, heat that eases off or pushes, staying home, and the
     messages and Journal section that let you read it (section 5.8).*
7. **Survivor depth:** skills, traits, morale, injuries and infection, plus gear slots and
   what outfits do (section 8.2).
   - *7a done: Medic and Shooter skills, nine traits, experience and ranks, and the survivor
     card (section 8.3).*
   - *7b done: lasting wounds, infected bites, the Clinic, morale, panic, and the Leader trait.*
   - *7c done: gear in five slots that shows on people and changes how they fight, found in
     crates, made at the Workshop, and left where the fallen dropped it. Step 7 is done.*
8. **More content:** more buildings, zones and undead types, and more faction events.
   - *8a done: crawlers, bloaters, climbers and alphas, and the hazmat suit (section 5.7b).*
   - *8b done: four new zones (Pharmacy, Outdoor Store, Mall, Sawmill), each with a story
     note (section 3, "More zones").*
   - *8c done: the Common Room, Training Hall, Watchtower and Gunsmith (section 2, "More
     buildings").*
   - *8d done: faction moments: defectors, supply-run tips, calls for help and peace talks
     (section 7.6). Step 8 is done.*
9. **Polish:** sounds, effects, tutorial, balance, and the phone app wrapper.
   - *9a done: sounds, gun smoke, splinters, screen shake and the night Hum (section 9b).*
   - *9c done: the first-days guide (section 9b).*
   - *9d done: a balance pass with a test player: a slower radio for big groups, spoiling
     food, double zone income, gentler first zones (section 9b).*
   - *9e done: an installable web app with an icon that works offline (section 9b).*
   - *9f done: the Android app, built on GitHub in a private repository that holds the art
     (section 9b). Step 9 is done.*
10. **Real factions:** real people and supplies, wars with real numbers, Hollows that react to
    everyone (section 14.2). First, because everything after needs it.
   - *10a done: every faction has real people, real food, materials and ammo, and beds. Gifts,
     trades, rewards, tolls and raids move real supplies (section 14.2, "How step 10 was built").*
   - *10b done: the guards in a zone are real members posted from home, with ammo from their
     faction's stores. The ones you kill are gone for good.*
   - *10c done: faction wars are fought with real fighters and real bullets. The dead are gone,
     and a faction with 2 or fewer left gives up and is gone.*
   - *10d done: the streets hold a real number of Hollows, and every undead that turns up
     somewhere comes from them. Noise from anyone draws them for days, faction guards fight
     them off, the director learns from everyone's guns, and some days they all go quiet.
     Step 10 is done.*
11. **Nature, water, wood and fire:** natural resources, water as a need, wood and scrap, fire,
    weather and seasons, for everyone (14.3).
   - *11a done: seasons and daily weather, the same for you, the factions and the Hollows
     (section 14.3, "How step 11 was built").*
   - *11b done: water is a need. Everyone drinks, you and the factions; Rain Barrels and Wells,
     bottled water in the city, and thirst that's worse than hunger.*
   - *11c done: wood. Trees at the base, a Woodcutter's Shed, and the woods past the Sawmill
     that you and the factions all cut from.*
   - *11d done: fire. The dark slows work, a Fire Barrel lights it, warms winter nights and
     cooks for a Kitchen; rain puts it out and sparks catch wooden buildings. The factions burn
     wood too, and freeze without it. Step 11 is done; what's left of 14.3 is listed at the end
     of "How step 11 was built".*
12. **The undead come for the base:** base attacks, hordes on the city map, nests, traps and
    night watch (14.4).
   - *12a done: the Hollows come for the base at night, through the gaps in the fence. The
     fight is on a map made from your base, played or left to play out by the same rules.
     Buildings they claw at need mending. The factions' homes get the same nights.*
   - *12b done: idle hands board up the gaps with wood, and in a fight the boards are
     barricades to break down. Spike Pits. Everyone has a bed in the HQ or a Shelter, and at
     night anyone without a night job sleeps there; if nobody warned you, they're slow to get
     up and out of the door. A Bell Line or a night watch gets them up fast, and the watch is
     tired the next day.*
   - *12c done: hordes walk into town every few days and roam the city map at night, toward
     people, fires and noise. One that reaches your base is a much bigger night attack; they
     hit the factions' homes and zones too. The radio tells you where they are. Go quiet, or
     lure one away with a loud trip.*
   - *12d done: nests grow in zones left full of Hollows and keep adding more until somebody
     burns one; the factions burn the ones near home, and the Choir leaves candles. Squads carry
     wood and set fires in a fight (a nest, a barricade, open ground). The Fire Trap at the
     fence. Wildfires in the woods past the Sawmill in summer.*
   - *12e done: big crowds at the base fight like a horde: alphas lead them, they carry more
     brutes and climbers, gather out in the dark and come on all at once, and lean on the fence
     until it goes down. Shots at Hollows out in the dark mostly miss, and everyone grabs 16
     rounds, filling up again at the Armory or the HQ. Big bases now lose people.*
   - *12f done: the bot no longer stalls at the Gas Station (it was the bot's staffing, not the
     game), and a careless bot shows how often fires take a base's own buildings.*
   - *12g done: nothing comes from nowhere, but nothing runs out for good. The Workshop salvages
     the scrap round the base, then ranges further at half speed; the Armory makes ammo slowly at
     3 materials a round, half that to reload the cases picked up after a fight; a new farm takes
     three days to come into full crop. The factions by the same rules.*
   - *12h done: the rest of the realism pass. Hordes drift along the roads and only turn toward
     what they can hear, see or smell; night attacks are sized by the Hollows really near the
     base; strangers find the base on foot, beds or not; hunger and thirst wear people down over
     days; a Well takes two days to dig; the Kitchen makes food go further instead of making it.
     The factions by the same rules. Step 12 is done.*
13. **The Hum gets closer:** people of every group start hearing it, and the Grid's plant (14.5).
   - *13a done: anyone can start hearing the Hum, yours and the factions' alike. They sleep badly,
     go quiet, and one night it takes them. It grows over the year and is loudest with no moon.
     They hear what the Hollows hear: crawlers in a fight, a horde coming, an attack gathering.
     The Choir keeps theirs, Mercy Ward locks theirs up, the Tollmen throw theirs out (to your
     gate, sometimes), the Grid works theirs. You can hand yours to Mercy Ward (a page of its
     research each time) or the Choir (section 14.5, "How step 13 was built").*
   - *13b done: the Grid put their spare materials into restarting the power plant, and get it
     running around the start of winter. A rumour says it makes the Hum louder; once it runs,
     more people hear the Hum, the clock runs faster and the Hollows are restless, everywhere.
     It's loud and lit, and draws the Hollows to the plant. Send the Grid materials, or cut the
     north feeder at night to set them back. Step 13 is done.*
14. **Strangers, reputation and spies** (14.6).
   - *14a done: a stranger with a past from each faction, who comes when something goes wrong
     for them: a Tollmen deserter with the car-alarm trick, a Choir runaway with a hand bell, a
     Mercy Ward patient who hears the Hum and hasn't turned, a Grid engineer who fears the
     plant. Keep them, hand them back, or send them on (section 14.6, "How step 14 was built").*
   - *14b done: your name on the road. What you do to people becomes a story that reaches the
     roads days later, and changes who comes to you, how they feel, and how often enemies raid.*
   - *14c done: spies both ways. Yours live with a faction and call in by radio; theirs steal and
     slip out at night; double agents send a faction into a trap; the factions spy on each other;
     a runaway can go back as your spy or have what they know sold to a rival. Step 14 is done.*
15. **A base that looks like yours:** bigger buildings with their own looks, a grittier
    style, a fence for each site, worn ground, a base that shows its history, people with
    routines, animals and crows, and talk that reacts to the world, with jokes and secrets (14.7).
   - *Done, all of 15a to 15f (built before the rest of step 14).*
16. **Your people become a faction:** you make your leader at the start, pick the next one if
    they die, and name your group; the factions treat you as a rival (14.8).
   - *Done: the start screen (your leader's name, look and skill, your group's name and flag), the
     leader's lean on the group, mourning and picking the next leader, factions testing a new
     leader, rivals who take your claimed zones, and your flag over the gate.*
17. **A bigger map, found as you go:** twice the size with the north past the river, fog of war,
    drag and pinch, places worth finding, factions that started before you, and life on the
    map: patrols, hordes you can watch, smoke, lights and birds (14.9).
   - *17a done: the map is about twice as big, with the north past the river and outskirts round
     the town, six new places to loot, the river crossings (the highway bridge, the rail bridge
     girders and the weir) for trips and hordes, and drag, pinch and wheel to move round it.*
   - *17b done: fog of war. You start knowing what you see from your fence and the skyline; trips,
     scouts, the Watchtower, sketched maps in notes, newcomers and friendly factions fill it in, and
     what you saw can be out of date.*
   - *17c done: places worth finding in the north (the crashed helicopter, the army checkpoint, the
     dam, the sleep clinic and the radio station), factions that started before you or only just
     formed, and places picked over before you came.*
   - *17d done: life on the map: smoke and lights at the factions' homes and yours, the Choir's
     bells, patrols walking out to the places they hold, birds rising where something moves, smoke
     after a fight, black scars where fires burned, barricades, the seasons and the night on the
     land, and the river high and brown. Step 17 is done.*
   - *18a done: the quarry crew's story (who the Tollmen are, the night they blew the bridges, the
     Pit's rules), the quarry on the map held by the crew, and quarry charges to buy from them.*
   - *18b done: the Pit: send one of yours to fight the crew's champion, climb to their boss,
     settle a toll or a war in the Pit.*
   - *18c done: the Pit Games: fight night once a season, fees, each faction's fighter, rounds, the
     pot, betting, the truce and dirty tricks.*
   - *18d done: stealing the pot: one or two quietly, the moment, how much, a distraction first, or
     an open raid; the blame landing on someone else. Step 18 is done.*
   - *19a done: the Ledger, a fifth faction in every system: the Town Square, people and stores,
     clues and meeting, trade, requests, guards, wars, the Hum, a defector, the clerk with the old
     books, spies, fight night, and their truth note.*
   - *19b done: market days at the Town Square and the Ledger's scrip.*
   - *19c done: loans, debts, collectors, and people taken to work a debt off.*
   - *19d done: hired guards and the Charter. Step 19 is done.*
   - *20a done: factions that fall, their empty homes, survivors scattering, and starting over
     under a new name.*
   - *20b done: the Kindled: the Choir's split, its signs, stepping in, and the Kindled as a faction.*
   - *20c done: the Guard, and the pool that keeps four or five groups alive. Step 20 is done.*
   - *21a done: every faction's leader and heir, succession, and talking, taking or killing them.*
   - *21b done: four gangs with hideouts that move, who rob the factions and you and get hunted.*
   - *21c done: seven wanderers who come to your gate once a game, the Watcher on the water tower, and the Ash Woman's fires.*
   - *21d done: the factions' prices on heads, the board, rival hunters, and the price on your leader.*
   - *21e done: your own bounties, hunters at your gate, and traitors who got away. Step 21 is done.*
   - *22a done: small camps you find, help, recruit, trade with or rob, and that can grow into factions.*
   - *22b done: traders, refugees and lone travellers on the roads, seen when in sight.*
   - *22c done: prisoners, theirs and yours.*
   - *22d done: outposts (lookout, farm, water pump).*
   - *22e done: fever that starts, spreads and travels; step 22 is done.*
18. **The quarry crew and the Pit:** the Tollmen's real story, the Pit, the Pit Games, and
    stealing the pot (14.10).
19. **A fifth faction, the Ledger:** the old town council and bank at the Town Hall, who rule
    by trade and debt: market days, loans, scrip, hired guards (14.11).
20. **Factions rise and fall:** the Kindled split from the Choir, the Guard from the north,
    fallen factions starting over, and new groups filling the gaps (14.12).
21. **Key people, gangs, lone wolves and bounties:** faction leaders with heirs who take over,
    gangs and lone wolves on the map, and bounties, the factions' and your own (14.13).
22. **Life on the roads:** small camps, wanderers, prisoners, outposts and sickness that
    spreads (14.14).
23. **The dark side and your Creed:** evil choices and what they cost, a tree of beliefs
    that makes them normal for your people, laws, rituals, splits, a price on your head, the
    city's name for you, and a Free hand option with no consequences (14.15).
24. **Power, travel and the city:** the Generator and machines, fuel, carts and vehicles, two
    squads, stashes and rescues (14.16).
25. **People and life at the base** (14.17).
26. **Endings** and the town screen (14.18).
27. **Endless mode** (its own save) and phone comfort (14.19).

---

## 13. Open questions (to decide later)

- Setting and tone: realistic and grim, or a bit lighter?
- ~~Portrait or landscape?~~ Landscape (14.16d).
- ~~Does one fight happen while time keeps running at the base, or does the base pause during
  fights?~~ The base pauses: its clock stops while you fight, at the fence or out in town
  (14.17).
- How long is one full game: a few hours, or many days of short sessions?
- ~~What is North Light really? (A real safe zone, a trap, or tied to the Hum.)~~ Tied to the
  Hum: an army quarantine camp round a mast on the north line, taken by the Hum first; its
  people read the broadcasts into the mast, and the Hum carries on it (14.18).
- ~~After an ending, does the game stop, or can you keep playing in the same town?~~ You keep
  playing. Endings stack; going north leaves a few behind to keep the base (14.18).
- How much of the map and the factions is shuffled each game (14.9, 14.12)?
- Final name.

---

## 14. After step 9: a living world (the plan)

### 14.1 The rule behind everything

**You are not special.** The city runs on its own, and you are one group in it, not its
centre (the feeling of games like Kenshi, built our own way). Two rules follow:

1. **The same rules for everyone.** Weather, seasons, the Hum, the Hollows, hunger and
   winter hit the factions exactly as they hit you. A flood can drown the Choir's church
   instead of your base. A faction can starve, split up or be wiped out with no help from you.
2. **No cheating, either way.** Nobody gets anything from nothing. Every faction person,
   bullet, can of food and plank was gathered, grown, made, traded or taken by someone. The
   game never hands a faction extra people or supplies to make things harder for you, and
   never hands you any to make things easier.

**How the game broke these rules before step 10** (all fixed in step 10, see 14.2):
- **Guards out of nowhere:** faction guards were made up fresh for every fight in their zone,
  so killing them cost the faction nothing. *Fixed in 10b.*
- **Dice-roll wars:** when two factions fought over a zone, it was a dice roll, whatever their
  real strength. *Fixed in 10c.*
- **A one-player director:** it watched only your habits, and added undead to your fights
  out of nowhere. *Fixed in 10d.*

You learn what happens elsewhere the way a survivor would: radio chatter, your scouts, your
spies, signs in the zones. Sometimes days late, when you walk into a burned-out zone. Stay
small and quiet and the big events happen elsewhere. Grow loud and strong and you draw
attention, from the factions and the Hollows alike.

### 14.2 Real factions (step 10)

- **People:** every faction has a real headcount, each person with a job: guard, farmer,
  gatherer, raider, scout, and the leader. The guards you meet in a zone are the members
  actually posted there. Kill three Tollmen and the Tollmen have three fewer, for good.
- **Supplies:**
  - each faction has its own food, ammo, materials (later wood and scrap), medicine and fuel;
  - it gets them by growing, gathering, making, trading and stealing, from the zones it holds
    and the people it has working;
  - its people eat every day like yours;
  - every shot uses its own ammo, at you or at anyone else.
- **New people, the slow way:** strangers found on the road, defectors, rescues. The same
  ways you get yours. A faction that loses too many stays weak.
- **Wars with real numbers:** a faction attack sends real fighters with real ammo against the
  real guards. The fallen are gone, and the losers may abandon the zone, or the whole faction
  may scatter.
- **Limits drive what they do:**
  - **Hungry:** higher tolls, more raids, more people deserting (some come to your gate).
  - **Short of ammo:** avoids fights, trades for it, or bluffs.
  - **Rich and many:** bold. Takes zones, demands more.
  - **Few left:** pulls back to its home, begs for help, or gives up.
  - The Contacts card shows what you know of their state ("they look hungry", "low on ammo"),
    better with spies (14.6).
- **Factions can die, and grow:**
  - when one falls, its home zone fills with Hollows and its people scatter (some join others,
    some come to you, some turn);
  - a quiet faction you ignored can farm and recruit its way to being the strongest group in
    the city.
- **The Hollows react to everyone:**
  - gunfire, alarms and generators anywhere draw them, whoever made the noise;
  - the director (5.4) learns from all the groups, not only from you;
  - any extra undead it sends walk in from real Hollows in the city, not out of thin air.
- **Zones change over time:** cleared zones nobody holds slowly fill back up. Places where
  people fight loud a lot draw more Hollows for days (noise has a memory). Some days the
  Hollows go quiet everywhere at once, and nobody knows why.

#### How step 10 was built

**10a: people and supplies.** Each faction now has a headcount, a stock of food, materials and
ammo, and a number of beds. All of it is saved, and old saves get the starting numbers.

| Faction | People | Beds | Food | Materials | Ammo | Their home gives each day |
|---|---|---|---|---|---|---|
| Tollmen | 14 | 22 | 300 | 30 | 90 | 20 food (highway tolls) |
| Lantern Choir | 16 | 24 | 450 | 30 | 6 | 8 food (church gardens) |
| Mercy Ward | 12 | 28 | 280 | 60 | 12 | 6 materials (hospital stores) |
| The Grid | 13 | 24 | 260 | 120 | 25 | 10 materials (plant scrap) |

Once a day, met or not, every faction lives by the same rules as your base:

- **Work:** a few people stay home on watch (3, plus 15% of everyone). The rest work, each
  making 16 a day (two thirds of one of your workers, since they have no proper workshops).
  Each faction splits its work its own way (the Choir mostly farms, the Tollmen make ammo).
  The split follows what they're short of: everyone farms when food runs below 3 days, nobody
  makes ammo past 8 per person, and spare hands rest when the stores are full.
- **Ammo is made from materials**, one for one, like your Armory.
- **Zones they hold** send home the same income a zone you claimed would.
- **Upkeep:** each person uses 1 material a day (fires, repairs, tools). Spare materials build a
  new bed for 40, up to 40 beds.
- **Eating:** 6 food a day each, like yours. Food past 10 days' worth spoils, like yours.
- **Newcomers:** found the way your radio finds them, a bit slower (18 hours each, longer for
  big groups), and only while they have 3 days of food and a free bed.
- **Hunger:** a faction with no food works at half speed, and one person leaves each day. Some
  come to your gate asking for a meal (a new kind of visitor), some go to a friendly group with
  food, some just walk into the city. A faction with nobody left is **gone**: its zones are
  free, and the Contacts card says so.

**Everything you get from them, they lose.** Daily gifts only come from what they can spare
(they keep 3 days of food back), trades need them to have the goods (the card says when they
can't spare it), request rewards are paid from their stock (all they can spare, if short), and
the supply-run tip takes real food and ammo from the other faction. Everything you give them
(meeting gifts, tolls, trades, requests, ammo for a plea) goes into their stores, and Tollmen
and Grid raids carry your things home to them. Hostile factions only raid with 3 people to spare.

The faction card shows what you can tell from outside: about how many they are, how fed and how
armed, and how many zones they hold.

A test with no player (60 days, 3 runs) showed every faction alive. Their food sits around
5 to 8 days' worth, they grow from 12 to 16 people to 22 to 30, and the Grid ends up with by far the
most materials. With nobody home to farm, a faction starves, loses a person a day and steadies
once it's small enough to feed.

**10b: guards are real members.** A faction moving into a zone posts real people there from
home: 2 plus the zone's danger, plus 1 for the Tollmen, or fewer if that's all they can spare.
It needs at least 2 spare people and 3 days of food to move at all.

- **Posted people don't work at home**, so every zone a faction holds costs it farmers.
- **In a fight, the guards you meet are exactly the ones posted**, each carrying up to their
  usual ammo (Tollmen 10, Grid 6, Mercy 4, Choir 2), but only what the faction's stores can
  share. A faction out of ammo fights with knives.
- **After the fight:**
  - the ones who died (to you or to the Hollows) are gone from the faction for good;
  - every bullet they fired and every bullet the fallen carried is gone from its stores;
  - the ones who ran went home;
  - a zone with nobody left is free.
  - A faction that loses everyone is gone.
- **Pulling back:** a faction brings its guards home from its farthest zone when it has gone
  hungry for 2 days, or when too few are left at home to keep watch. The news says so.
- **When starving, everyone farms:** with under 3 days of food all hands farm (no ammo, no
  scavenging), and once they're out of food even the watch goes to the fields. Without this,
  the hungriest groups fell into a spiral they could never climb out of.
- The zone panel says roughly how many keep watch ("three or four of them").
- Old saves get the guards each held zone would have had.

Tests:

- **90 days with no player, 5 runs:** no faction died out, and no zone ever had more guards than
  the faction had people. The Tollmen swing the most (9 to 22 people), since they live off tolls.
- **Fights against 5 Tollmen guards in the Diner, 4 runs:** the Tollmen went from 14 people to
  9 each time, and lost 5 to 15 ammo plus what the dead carried. The zone was free afterwards.

**10c: wars with real numbers.** The 55% dice roll is gone. When a faction attacks a zone:

- **Who attacks:** only a faction with at least 3 spare people, 3 ammo for each of them, and a
  band at least 2 bigger than the guards. They count the guards from outside, so they sometimes
  guess wrong and attack a zone they can't take. Hungry factions are 2.5 times as keen to
  attack (they need what the zone makes); factions of 20 or more are 1.5 times as keen.
- **The band:** up to 8 people, carrying twice their usual guard ammo from their stores. The
  guards carry their usual ammo.
- **The fight:** up to 8 rounds.
  - Each round, everyone with a bullet fires one, and the rest close in with knives.
  - Guards in cover are hit less (10% a shot) than attackers in the open (22%).
  - Guards run home once they're outnumbered three to one and taking losses.
  - Attackers break once half of them are down, and go home if they haven't won after 8 rounds.
- **After the fight:**
  - Of those who went down, 60% die and the rest are carried home wounded. Mercy Ward, being
    doctors, lose only 30% of theirs.
  - The dead's ammo is lost, and the living bring back what they didn't fire.
  - Winners post up to the usual guards there and send the rest home. With fewer than 2 to
    post, they only drive the others out and the zone is left empty.
- **The news gives the cost:** "The Tollmen took it from Mercy Ward. 3 dead (1 of the Tollmen,
  2 of Mercy Ward)."
- **A call for help (plea) is real:**
  - Your 10 ammo goes straight to the fight, and with it they can send up to 3 more of their own
    people from home.
  - In tests, Mercy Ward's 3 guards held the Diner against the Tollmen 1% of the time alone and
    69% with your ammo. The Choir's 4 went from 12% to 83%, and the Grid's 4 against the Choir
    from 47% to 98%.
- **Giving up:** a faction down to 2 people leaves its home. The last of them go to a group
  that isn't their enemy, if one has room. A faction that's gone shows on the map as
  "Empty. Overrun". Walking into a dead faction's home needs a fight map for it, which is left
  for later.

Tests: 16 runs of 90 days with no player (all factions met, every call for help refused):

- 178 fights: the attackers won 76%, and 248 people died across the city.
- Mercy Ward were wiped out in 2 runs; nobody else died out.
- Average people on day 90: Choir 27, Grid 19, Mercy Ward 17, Tollmen 14. The quiet Choir, who
  farm and stay home, end up the biggest, just as section 14.2 hoped.

**10d: the Hollows react to everyone** (new file `src/hollows.ts`).

- **The streets:** besides the Hollows inside zones, the city keeps a count of the ones
  wandering the streets between them. It starts at 60. Each day 5 more drift in down the highway
  from the towns around Kestrel Falls, the one source from outside the map. Of the people who die
  in faction fights or get bitten guarding a zone, half rise again and join the streets.
- **Nothing comes from nowhere any more.** Every one of these now takes Hollows from the streets,
  and stops when the streets are empty:
  - zones nobody holds filling back up (the old daily +1);
  - the director's spread while your squads stay home;
  - the extra Hollows the director adds to a fight;
  - the Choir's raid that fills one of your zones (they lead in the ones they can find);
  - and the Hollows that gunfire draws into a fight from the road.
  When the director eases off and a zone comes out thinner, the missing ones are out in the
  streets.
- **Noise has a memory:** every five shots fired in a zone, by you or in a faction war, draw one
  Hollow there over the next days, half as many each day after. Into a zone nobody holds, they
  pile up (to twice its starting number plus 4, and the rest mill about in the streets). Your
  claimed zones aren't touched yet: that's step 12. The zone panel warns when recent gunfire is
  drawing Hollows in.
- **Faction guards fight Hollows too:**
  - Hollows find faction zones: wanderers (more often when the streets are full), and the
    ones drawn by noise.
  - Guards spend two bullets on each, or use a knife when out.
  - A Hollow bites a guard 3% of the time against bullets, 12% against knives. The bitten are
    lost, and half of them rise.
  - Guards with nobody left mean the zone is **overrun**: the Hollows stay inside, and the news
    says so.
  - Moving into a zone costs a faction too: two bullets for each Hollow inside, and a bite now
    and then.
- **The director learns from everyone:** a faction fight with 10 or more shots teaches the
  Hollows the sound of guns, at a quarter of the pace your own loud fights do. Its message now
  says "yours and everyone else's".
- **Calm days:** from day 6, about 1 day in 20 the Hollows go quiet all over town ("heads
  tilted, as if listening to something"). On a calm day noise draws nothing, zones don't fill
  up, gunfire in a fight draws nothing in, and every Hollow sees 1 tile less. The Hum is
  behind it, though nobody knows that yet (step 13).
- The Journal opens with how busy the streets are, and says so on a calm day.

**Fixes from testing 10d.** At first Mercy Ward died out in a third of the runs. Tracing it
showed they starved, rather than dying in fights:

- **The home watch was too big:** 5 of 7 people for a small group, so it could never feed
  itself. Now the watch is a fifth of the group, and just one person when food is under 3 days.
- **They held zones while starving:** factions now pull their guards home from the farthest
  zone as soon as food drops under 2 days, not once they're already starving.
- **Small groups spread too thin:** a faction only moves into a new zone if it has at least
  10 people and can staff the zone fully.
- **Mercy Ward had no ammo at all:** they now reload a little from scrap (a tenth of their
  work), which fits their trade note about the police lockers.

Tests: 24 runs of 90 days with no player (all factions met, every call for help refused):

- 287 faction fights, 286 guards bitten by Hollows, and 35 zones overrun.
- Nobody died out and nobody starved. On day 90 the factions had 21 to 33 people and 3.5 to
  9 days of food, and held about 8 to 9 zones between them.
- The streets held about 46 Hollows, and 139 were inside zones.
- Fights draw in only what the streets have: none with 0, 2 with 3, and 4 with plenty.
- Without your help, factions are now stable unless something breaks them: you, a war,
  or a zone overrun at the wrong time.

### 14.3 Nature, water, wood and fire (step 11)

**Natural resources,** used by the factions as well as you (strip the woods and they're empty
for everyone):

| What | Gives | Catch |
|---|---|---|
| Trees at the base and in zones | **Wood** (materials split into **wood** from nature and **scrap** from the city, as planned in section 2) | Cut them all and you lose cover |
| The woods (out by the Sawmill) | Wood, hunting (food), herbs | Trips there are risky. Wildfires start here |
| The river | Fishing (food), water (dirty unless boiled) | Floods, and fetching it is a trip |
| Wild plants | Herbs for **medicine**, so the Clinic isn't fed only by pharmacy loot | Seasonal |
| Animals | Deer for food. Crows circling are a sign of Hollows nearby | Hunting is noisy with guns |
| Soil | Farms (already in) | |

**Water is a need** (decided 2026-12-11). Everyone drinks, in every group:
- **How much:** each person needs water every day, more in the heat.
- **Running out is faster than hunger:** a day without water and people slow right down;
  after two, they start leaving, and the weakest may die.
- **Where it comes from:**
  - **rain barrels:** cheap, but only fill when it rains, and freeze in winter;
  - **a well:** takes work to dig, then gives a steady supply, unless a drought lowers it;
  - **the river:** plenty, but someone has to fetch it, and that's a trip;
  - **bottled water** found in zones, which runs out like any loot.
- **Clean or dirty:**
  - river and barrel water can make people sick unless it's **boiled** (one more use for
    fire) or **filtered** (a later build);
  - Hollows in the river, or a flood, make it dirtier.
- **Seasons:** heat raises how much everyone drinks and dries barrels out. Winter freezes
  barrels; melting snow needs fire.
- **The factions too:** a faction cut off from water (a dry well, a river held by a rival)
  gets desperate like a hungry one. Water can be traded, demanded as a toll, or fought over.

**Fire** is the early, cheap light, before any Generator:
- **What:** a campfire, a fire barrel, or torches along the fence. Costs a little wood to
  build, and burns wood every night.
- **Gives:**
  - light: people near it keep working at night, and attacks are seen sooner;
  - morale: gathering round it at night helps against the Hum;
  - cooking: a Kitchen next to a fire feeds more people;
  - boiling: dirty water becomes safe to drink;
  - a weapon: Hollows hesitate at fire, a barricade can be set alight when a horde piles up
    against it, and nests (14.4) can be burned.
- **Catch:**
  - it eats wood;
  - it can spread to wooden buildings nearby;
  - smoke and light are seen from far away;
  - rain puts it out.
- **For this to matter, the dark has to cost something:** at night, with no light, work slows
  to about 60%.

**Weather and seasons** follow the lore (Hollows chase the Hum, and any loud sound is close
enough). They hit every group, and the factions react to them like you do:

| What | The Hollows | Everyone |
|---|---|---|
| **Thunder** | Every Hollow in the city starts moving, like a gunshot everywhere at once | Somebody may be overrun that night. You hear about it in the morning |
| **Rain** | Hear less | Sneaking, raids and supply runs are easier, for the factions too. Fires go out |
| **Fog** | Drift closer before they're seen. Crawlers are deadlier | Ambushes, by anyone |
| **Heat** | Rot faster: bloaters burst sooner, and the gas spreads wider | Food spoils faster. A hospital full of sick people suffers most |
| **Winter** | Slower | Nothing grows. Factions without farms (the Tollmen live off tolls) get desperate. Fire matters |
| **River flood** | Washed downstream into cleared zones | Whoever lives by the river is hit |
| **Wildfire** | Driven out of the woods toward people | Burns whatever is there, whoever holds it |
| **Darkest nights (new moon)** | The Hum is strongest and they're most active | Anyone who hears the Hum gets worse (14.5) |

#### How step 11 was built

Step 11 comes in four parts, each building on the last: weather first (rain barrels need rain),
then water, then wood (fire needs it), then fire.

**11a: weather and seasons** (new files `src/weather.ts` and `src/render-weather.ts`).

- **Seasons:** 15 days each, starting with the first day of spring: spring (days 1 to 15),
  summer, autumn, winter (days 46 to 60), then round again. A message marks each new one.
- **Weather:** rolled every midnight by season, and it tends to last (45% chance it carries on;
  storms blow over faster).

  | Season | Clear | Rain | Storm | Fog | Heat | Snow |
  |---|---|---|---|---|---|---|
  | Spring | 44% | 29% | 9% | 19% | | |
  | Summer | 49% | 9% | 9% | 5% | 29% | |
  | Autumn | 35% | 26% | 6% | 32% | | |
  | Winter | 32% | 6% | | 23% | | 39% |

  (How often each came up in a test of 12 runs of 120 days.)
- **It's the same sky for everyone:**
  - **Winter:** farms give 40%, yours and the factions'. Fewer travellers pay the Tollmen's toll
    (60%). Food keeps half again as long in the cold, for everyone. In autumn the message warns
    you to put food by. Factions do it too: in autumn they farm harder until they have 14 days
    of food.
  - **Heat:** spare food spoils twice as fast, for everyone. In winter it spoils half as fast.
  - **Rain and fog cover raids:** faction attacks are 1.5 times as likely on those days. In
    fog, the guards don't get to fire in the first round of a faction fight.
  - **Thunder (storms):** like a gunshot everywhere. A quarter of the Hollows in every zone
    nobody holds wander out into the streets, and every faction zone gets 2 to 5 of them at
    its walls. The guards fight them off with real ammo, and may be overrun.
- **In a fight:**
  - **Rain:** the Hollows hear 30% less (20% less in a storm): a good day to sneak.
  - **Fog:** everyone sees 2.5 tiles less, the Hollows and faction guards alike.
  - **Snow and storms:** 1 tile less.
  - **Winter:** the Hollows move 15% slower. In a heat wave, 5% faster.
  - **Storms:** thunder cracks every 20 to 45 seconds somewhere on the map, with a flash and a
    rumble, and every idle Hollow that hears it heads that way.
  - A message at the start of the fight says what the weather means.
- **On screen:** the clock shows the season and the weather ("🍂 Autumn · 🌫"). On the base and
  in fights you see rain streaks, falling snow with a frosty tint, fog, a warm heat haze, and
  lightning with thunder over the base in a storm. The flashes are left out for players who turn
  down motion.

Tests:

- **Weather over 12 runs of 120 days:** each season looked like the table above.
- **The factions through two winters, 16 runs:** at first (with winter farms at 25%), Mercy
  Ward fell from 18 to 8 people and died out in 3 runs. With 40% harvests, food that keeps in
  the cold, and stocking up in autumn, nobody went hungry. Winter still cut the Choir's store
  from about 13 days of food to 5.
- **Fights:** in a storm, thunder cracked 4 times in two minutes and set all 8 Hollows in the
  zone wandering.

**11b: water** (a fourth resource, 💧, in the top bar).

- **Everyone drinks** 4 water a day (6 in a heat wave). The base holds 60 without barrels.
- **With no water:** everyone works at 40% (worse than hunger's 50%, and both together stack),
  and someone leaves every 16 hours "to find water somewhere else". A warning comes when less
  than a day is left.
- **Two new buildings,** small 1-tile ones with their own pixel art:

  | Building | Cost | Gives | Catch |
  |---|---|---|---|
  | Rain Barrel | 10 materials, 1 hour | 2 an hour in rain, 3 in a storm; holds 40 more | Dry days give nothing; frozen in winter |
  | Well | 45 materials, 48 hours (12h: it took 14) | 1.5 an hour, always (enough for 9 people) | Half in a heat wave |

  Tapping either shows the store, what's coming in and what everyone drinks.
- **Where you start:** the Farmstead has an old well that still works, the Warehouse's gutters
  feed two rain barrels, and the Gas Station has 90 bottled water on its shelves. Old saves get
  40 water and their site's well or barrels.
- **In the city:** bottled water turns up in crates (food places and small crates most), and the
  Corner Store, Diner and Supermarket give some every day once claimed.
- **The factions drink too, by the same numbers,** from their own source:
  - **Tollmen:** buckets from the river under the bridge.
  - **Choir:** the old well in the churchyard, which drops in a heat wave. They trade water for
    materials.
  - **Mercy Ward:** tanks on the hospital roof. Fine in the rain, thin on dry days, frozen in
    winter.
  - **Grid:** the power plant's cooling pond.
  - Short of water, half their people go and fetch it. Running dry counts like hunger (people
    leave, no newcomers) and makes the news. Their card shows how they're doing for water.
- **Left for later:** barrel water is clean for now. Boiling it, and sickness from dirty water,
  come with fire (11d) or later.

Tests:

- **The base bot, 12 runs of 40 days at all three sites:** it builds a well early, then more
  as the base grows (5 or 6 wells and 4 barrels for about 40 people). Water ran out in about
  half the runs for a while as the base grew faster than the wells, and 2 to 16 people left;
  the others never ran dry. The bot first got stuck at 6 to 9 people because everyone had a job
  and nobody was free to build the barrel; it now frees a builder.
- **The factions over 120 days, 20 runs:** at first Mercy Ward ran dry 29 times (its roof tanks
  give little on dry days) and died out in 2 runs. Once factions short of water send half their
  people to fetch it, nobody ran dry and nobody died out.
- **On screen:** the Warehouse's barrels and a well looked right, and the well's panel showed
  "Water: 30 of 140 stored. Coming in: 1.5 an hour, everyone drinks 0.7".
- **An old save** with no water loaded with 40 water and the Farmstead's well.

**11c: wood** (new file `src/woods.ts`). Materials stay as they were, now shown as scrap (🔩),
and **wood** (🪵) is a fifth resource: what fires will burn in 11d, and part of some buildings.

- **Trees at the base:** the Farmstead starts with 14, the Gas Station 8, the Warehouse 4, in
  little clumps on the soil. Tap one and **🪓 Cut it down**: an idle survivor takes 3 hours and
  gets 10 wood. They block building, but they're cover (that matters when the undead come for
  the base, step 12), and only a few come back: in spring and summer, a quarter of days, a new
  one comes up on bare soil.
- **Woodcutter's Shed:** 20 materials, 2 workers (Builders are best). They go out past the fence
  and bring back 0.8 wood an hour each from the trees outside.
- **Buildings that now need wood:** Shelter (10 materials, 10 wood), Farm (5 and 10), Watchtower
  (20 and 15), Well (35 and 10). Sites start with 20, 40 (the Warehouse's pallets) or 15 wood.
- **The woods past the Sawmill** hold 3,000 wood, shared by everyone. Whoever holds the
  Sawmill (it now gives 30 wood and 8 materials a day) cuts from them, and so do the factions'
  woodcutters. When they're stripped the Sawmill gives no wood, for anyone, until they grow
  back (a hundredth of what's missing a day, at least 6). The Sawmill's panel says how thick
  they are.
- **Wood in the city:** crates sometimes hold planks; Maple Row gives 6 a day once claimed
  (broken-up furniture and fences), the Outdoor Store 4 (camp firewood).
- **The factions** send a few people to cut wood until each has 8 for the winter (more go in
  autumn), and stack no more than half again that. They'll burn it in 11d.
- Old saves get 20 wood and their site's trees.

Tests:

- **The base bot, 9 runs of 40 days:** at first it stalled at 24 to 27 people at the Warehouse
  and Gas Station: it had cut every tree and had no other wood for Shelters. With the
  Woodcutter's Shed it grew to 38 to 44 everywhere, the same as before wood.
- **The factions over 120 days, 12 runs:** at first the Choir stacked 2,700 wood from the zones
  it held and the woods fell to 550. Once they only cut what they can stack, each kept 170 to
  310 and the woods stayed nearly full (2,500 to 2,900). Nobody ran short of anything.
- **On screen:** trees, the shed and the tree panel looked right; the top bar shows 🔩 and 🪵.

**11d: fire** (new file `src/fire.ts`).

- **The dark costs something now:** from 8 pm to 6 am, work (in buildings, building sites and
  rubble) goes at 60% unless a burning fire is within 2 tiles. A building's panel says so at
  night. Night owls still work faster at night.
- **Fire Barrel:** 8 materials and 4 wood, 1 hour to build, 1 tile, no workers. At night it
  burns half a wood an hour from the base's store and lights everything within 2 tiles.
  - **Cooking:** a Kitchen touching a burning barrel cooks for 25% more people.
  - **Morale:** if a fire burned last night, everyone's mood is 5 higher ("sitting round the
    fire"). A winter night with no fire is 15 lower ("a freezing night").
  - **Catches:** rain and storms put it out (it's lit again when they pass). With no wood
    left, every fire goes out, with a message. Sparks can set a wooden building that touches it
    alight (Shelter, Woodcutter's Shed, Watchtower, Common Room): about one night in 60, three
    times as likely in a heat wave, and the building burns to the ground. The placing panel and
    the barrel's panel both warn about it.
  - **On screen:** live flames over the rim, smoke, and a warm pool of light at night.
  - The top bar's wood rate includes what the fires are burning.
- **The factions burn wood too,** by the same idea: a little every day (cooking, a fire at
  night) and much more in winter. They stack 12 wood a person for it. With none left in
  winter they freeze: it makes the news, and a quarter of days someone leaves for somewhere
  warmer.
- **The woods** now grow back a fiftieth of what's missing a day, so they hold up under the
  factions' winters.

Tests:

- **The base bot, 12 runs of 70 days (through a winter):** with a Fire Barrel for every 4 work
  buildings, bases grew to 41 to 60 people. At first the bot set barrels right next to
  Shelters and lost 1 to 4 buildings a run to sparks; keeping a tile clear, it lost none.
  It first starved itself once: at night the slower work made food look short and it moved
  everyone onto the farms. It now judges food by day.
- **Morale on a winter night:** with no fire everyone heads for 45, with one for 65.
- **The factions over 180 days (three winters), 16 runs:** nobody died out. The Tollmen, who
  have no farms or trees, ran out of wood in 6 of 48 winters; nobody else did. The woods stayed
  between 1,750 and 2,250.
- **On screen at night:** the barrel burned with smoke and light, the workshop next to it
  worked at full speed and the far one showed "Dark out here: they work at 60% speed".

**Left for later from 14.3:**

- Dirty water, boiling it over a fire and sickness from it (with the river).
- The river (fishing, water you fetch, floods), hunting, herbs for medicine, crows.
- *Wildfires in the woods: done in 12d. Firelight drawing the Hollows to the base was done in
  12a: every fire burning at night adds to the chance they come, and to how many.*
- *Fire as a weapon (burning barricades, burning nests, the Fire Trap): done in 12d.*

### 14.4 The undead come for the base (step 12)

- **Hordes drift toward the loudest noise,** whoever made it. They hit faction homes as well as
  your base: the radio tells of the Grid holding its gate all night.
- **At your base:** they come at night from several sides, at your fence, walls and doors.
  Your people fight from behind barricades. Buildings can be damaged and need repairs.
  This finally gives your stockpiles a use: walls, traps, ammo.
- **Hordes on the city map:** big groups roam the map. You hear of them on the radio, and
  choose to hide, fight, or lure one into a rival's zone (with bells or noise, 14.6).
- **Nests:** some zones hold a nest that keeps making Hollows until someone burns it. Factions
  burn nests too, or don't.
- **Traps:** spike pits, a fire trap, a bell line that wakes everyone.
- **Night watch:** pick who stays awake. They're tired the next day, but nothing sneaks up.

#### How step 12 was built

Step 12 comes in parts: the attacks themselves (12a), then what you build against them
(12b: barricades, traps, night watch), then the big hordes that roam the city (12c), then nests
and fire as a weapon (12d), then making a big crowd dangerous to a big base (12e), then fixing the bot (12f), a realism
pass on materials, ammo and farms (12g), and the rest of the realism pass (12h).

**12a: the Hollows come for the base** (new file `src/siege.ts`).

- **Will they come tonight?** Rolled at dusk (6 pm), from day 4. Each night the chance is
  6%, plus 0.8% for every person at the base, 3% for every fire that will burn tonight, and
  0.4% for every day you've been there, up to 45%. A storm makes it half again as likely, rain
  and winter less. Calm days, nothing comes.
- **How many:** 2, plus 0.3 a person, 0.08 a day and 0.6 a fire, **taken from the Hollows in
  the streets** (no streets, no attack). 1 side for a small group, another for every 8, and
  one more sometimes if you tend to hold doorways (the director's "hold" habit). They arrive
  between 9 pm and 3 am.
- **Warning:** a staffed Watchtower sees them gather at dusk and says how many and from where.
  Without one, the first you know is the fence.
- **The fence has gaps:** 6 at the Farmstead, 4 at the Gas Station, 3 at the Warehouse, shown
  as broken fence on the base and faintly lit in the dark during a fight. The fence itself only
  stops shamblers; climbers go over it.
- **When they come**, time stops and you choose: **Take command**, or **Let them fight it
  out**, which runs the same fight with nobody giving orders (everyone fights where they
  stand). Either way:
  - the map is your base: its buildings (their own pictures, solid, cover), crops, rubble,
    trees, burning fire barrels that light the dark, and open ground outside the fence;
  - everyone at home fights from where they were, taking up to 24 rounds each from the stores
    (16 since 12e, with more at the Armory or the HQ)
    (guns out from the start) and up to 30 materials for barricades. Nothing leaves the stores
    until it's over, so a save mid-fight is from before it;
  - the Hollows keep catching the scent of the living and come on, through the gaps;
  - any Hollow with nobody to go for claws at the building next to it; a brute four times as
    hard;
  - it ends when the last one is down ("The fence held") or at dawn, about four minutes in,
    when the rest go back to the streets.
- **After:** the fallen, the bitten and the wounded as after any fight; the rounds fired come
  out of the stores; your gunfire teaches the director like anyone's. Holding with nobody lost
  lifts everyone's mood 4. A morning report says what it cost.
- **Damage:** a building clawed at for a minute is wrecked to 90% (never quite gone). It works
  that much slower, shows claw marks, and idle survivors mend it like a building site: 3 hours
  for a fully wrecked one, and a fifth of its cost in materials.
- **The factions' homes** (the bridge, the church, the hospital, the plant) roll the same way at
  dusk, from their own people, their fires (one for every 8 people while they have wood) and
  the day. They fight with their own ammo from behind their walls (half the bites their guards
  in the zones get). Bites cost them people, the bitten rise, and the news tells of it ("Gunfire
  at the Power Plant all night: the Grid holding their gate").
- **On screen:** a crowd's cards shrink to a strip you can scroll; lanterns no longer add up to
  a glare when everyone's out.

Tests:

- **The test bot faces every attack (left to play out), 9 runs of 70 days:** 5 to 14 attacks a
  run, 2 to 24 Hollows each. All but two were held; one person fell in all 9 runs; a few
  buildings were clawed. Bases still grew to 44 to 58 people.
- **That's too easy, and it's the streets:** by midway they hold almost no Hollows, so attacks
  stay small. The threat that grows will come from the hordes that drift into town (12c).
- **The factions over 120 days, 16 runs, with home attacks:** nobody died out; populations
  held (Grid 33, Choir 21, Tollmen 18, Mercy 17). About one home attack in the news every 6
  days.
- **On screen:** the warning, a fight at a bot-built base of 28 people (the base's own
  buildings, fire barrels lit, the gaps glowing), "The fence held", and the morning report
  (14 down, 31 rounds fired).

**12b: the fence, traps and the night watch.**

- **Boarding up the gaps:** idle hands board up each gap in the fence, 2 hours and 6 wood
  a gap, like any building site. The fence looks whole again there. In a fight a boarded gap
  is a barricade that takes 45 damage (half again one put up in a fight): shamblers have to
  stop and break it down, which is where your people can hit them. Afterwards a broken one is
  open again; one bashed below half is boarded up again.
- **Spike Pit** (4 materials, 8 wood, 1×1): open ground to the Hollows. The first time one
  walks over a pit it drops in: 6 damage (most of a shambler) and stuck 5 seconds, unable to
  bite. Each Hollow only falls into the same pit once. Your people know where they are. Best
  dug just inside a gap.
- **Caught asleep:** whoever is in bed when the Hollows come (see Quarters below) needs time
  to get up and out of the door:
  - nobody warned you: 12 to 25 seconds;
  - the Watchtower's lookout warned you at dusk: everyone is already up;
  - someone on **night watch**: they're up, and the ones in bed are out in 2 to 5 seconds;
  - a **Bell Line** (12 materials): the ones in bed are out in 2 to 5 seconds.
  (The first version had everyone asleep out in the open where they stood; Quarters replaced
  that.)
- **Night watch:** a button on anyone's card. At 6 am the watch comes off tired: 30% slower at
  any work for 10 hours (until about 4 pm). Night owls don't tire. The HQ panel shows the
  fence, who's on watch and the pits; the attack warning says how the base woke.
- **The test bot** builds a Bell Line at 8 people and a pit inside each gap at 10.
- **Quarters** (added after the first look, when sleepers turned out to be lying out in the
  open): everyone has a bed. The HQ's beds are filled first, then each Shelter's in the order
  they went up, by everyone in the order they joined. A Shelter's or the HQ's panel says whose
  beds are there and how many are asleep in it now.
  - **Bedtime is 10 pm to 6 am** for anyone with no job: they walk to their quarters and go
    in, and a little "z" rises off the roof. Idle hands stop building and clearing for the
    night. People with jobs keep working (night shifts, slowed by the dark as before).
  - **The night watch** makes the rounds inside the fence instead of building.
  - **In an attack** the ones in bed start inside their quarters, safe but out of the fight,
    with a greyed "in bed" card and a "z" over the roof. When they're up (12 to 25 seconds; 2
    to 5 with bells or a watch) they come out of the door. Hollows clawing at their walls get
    them up at once. The ones on night jobs start awake where they work. The warning says how
    many were in bed.

Tests:

- **The same base (16 people, no ammo), 16 attacks of 12 Hollows each way:** asleep with
  nothing, 79 fallen; with a Bell Line, 42; warned by the lookout, 29; asleep but with boarded
  gaps and pits, 12. (At first sleepers woke when a Hollow came near, and being asleep made no
  difference. Now only a bite wakes them.)
- **With quarters, the same base (15 people: 5 in bed, 10 on night jobs), 16 attacks of 12
  Hollows each way:** asleep with nothing, 33 fallen; bells, 23; lookout, 28; asleep with
  boards and pits, 7. The bot still grows to 44 to 54 people in 70 days with building stopped
  at night.
- **The bot, 9 runs of 70 days:** every base grew to 45 to 55 people; gaps were boarded and
  boarded again after break-ins. **12 runs of 50 days:** two people fell in early attacks at the
  Gas Station, before it had bells.
- **On screen:** the fence and watch lines on the HQ panel, 🌙 and 🥱 on the list, the watch
  button on a card, the "everyone was asleep" warning, sleepers with a "z" in the fight, the
  boards and pits at the fence, and the report ("they broke through 2 of the boarded-up
  gaps"). With quarters: the z over the Shelters at night, nobody lying in the open in the
  fight, the "in bed" cards, and all 9 sleepers coming out of their doors within 17 seconds.

**12c: hordes on the city map** (new file `src/hordes.ts`).

- **Where they come from:** from day 12 (day 8 before 12h), every 5 to 9 days, a horde walks into town from
  outside: down the highway from the north or south, or along the roads from the west. These
  are new Hollows, not taken from the streets, so the threat grows. Size: 16 plus 1.2 a day
  (about 50 by day 30, 90 by day 60), give or take a fifth, and up to a third bigger when the
  director has learned you're loud with guns. At most 3 in town at once.
- **How they move:** only at night, half a map square an hour (about 5 a night: two or three
  nights to cross town). They stand still on the quiet days, like the rest of the Hollows.
- **Where they go:** at dusk each horde picks the strongest pull, weakened with distance (a
  place twice as far pulls about half as hard):
  - your base: 0.1 for each person at home, 0.5 for each fire tonight, and the noise of your
    last fight at the fence;
  - a faction's home: the same, from their people and fires, and the noise of their last
    attack;
  - a zone with fresh noise: gunfire, a faction war, a lure.
  - Below 0.8, nothing pulls it: after 3 dusks with nowhere to go it breaks up into the
    streets. (A camp of a few people with no fires is too small to notice.)
- **When it gets there:**
  - **your base:** it's tonight's attack, from the side it walked in on (two sides for a
    horde of 20 or more), added to any attack already coming. Warned if you knew it was
    coming. Everything from 12a and 12b applies: the boards, the pits, the bells, the watch.
  - **a faction's home:** they fight it like any attack on their home, but like your fence it
    lasts one night: they face up to 4 Hollows each, and the rest drift off into the streets
    at dawn. The news tells of it ("A horde of about 90 hit the Power Plant in the night").
  - **a faction's zone:** their guards against all of it, and it may be overrun.
  - **an empty zone:** it fills up (to twice its start, plus 4), and the rest moves on.
  - Your claimed zones are never a target: hordes pass through them.
- **What you know:** with a staffed Radio Tower you hear of every horde as it comes into
  town, which way it's heading, when it turns, and roughly how many nights away it is. On
  the city map it's a crowd of Hollows with its size and a dashed line to where it's going.
  Without a radio you only see one within 3 map squares of your base. A zone's or a home's
  panel says when a horde is heading there; the Journal lists the ones you know of.
- **Go quiet** (a button on the city map, once you know of a horde): the fires stay out,
  nobody goes on a trip, and the base pulls a horde at 15% of its usual strength. The hordes
  look again at once. The cost: dark, slower work at night, cold winter nights, no trips. It
  stays on until you light the fires again.
- **Lure** (on any zone's or home's panel, once you know of a horde): one person, a Scout if
  you have one (twice as fast), goes to make a racket there: as loud as fifty shots. Every
  horde in town looks again at once. The noise halves each day like any other, and draws a
  few Hollows in from the streets too, the way gunfire does. If a
  horde is within a map square when they do it, each one there has a 35% chance of not
  getting away. Lure one into a rival's zone, or away from your own fence.

Tests:

- **The bot, 9 runs of 70 days (3 on each site):** 35 horde attacks, 23 to 147 Hollows each
  (the usual attacks stayed at up to 25), about 140 rounds fired a horde night. Bases still
  grew to 43 to 57 people, except one Gas Station base that stalled early (see below); 5
  people fell in all the attacks of all 9 runs, 4 of them at that base. Ammo at day 70: 550
  to 3,000 over two sets of runs (1,700 to 4,500 before 12c). No faction died out.
- **The factions over 120 days, 16 runs, with no base of yours to draw any horde away:** at
  first homes fought every Hollow of a horde of 120 in one night, and 2 runs in 12 lost every
  faction. With one night's fighting each (up to 4 Hollows a person), 2 factions in 64 died
  out; the rest ended with 5 to 27 people. With your base in the world (the bot runs),
  none died out and they ended about where they did before 12c.
- **On screen:** two hordes on the city map with their dashed lines, the Hospital's panel ("A
  horde of about 41 is heading here", the Lure button), a lure that turned a horde of 62 from
  the base to the Hospital, going quiet turning a horde away to the Old Church, and a horde of
  62 at the fence ("The horde is here", "you knew the horde was coming") and the fight it
  made.

**12d: nests and fire as a weapon** (new file `src/nests.ts`; the fire is in `src/zone.ts`, the
wildfires in `src/woods.ts`).

- **Nests:**
  - **Where they start:** from day 10, each night a zone nobody holds or has claimed, still
    full of Hollows (at least as many as it started with, and at least 3), has a 3% chance of
    growing one. Not the zone your squad is in. A horde that settles in an empty zone and stays
    (4 or more of it) leaves one 30% of the time. At most 3 in the city at once.
  - **What one does:** every night it draws more Hollows in from the country round the city:
    1 a night the first week, 2 the second, then 3. They fill the zone up to two and a half
    times its start, plus 4; once it's packed, 1 a night spills out into the streets. Nothing
    happens on the calm days, like the rest of the Hollows.
  - **What you know:** with a staffed Radio Tower you hear when one starts. Otherwise you find
    it with a scout, a Watchtower count or a squad in the zone. On the city map a known nest's
    zone says "Nest · N undead" in orange, with a mound and flies. The zone's panel explains it.
  - **You can't claim a zone with a nest in it.** Burn it first.
  - **Burning it yourself:** in the fight there (below). The nest is somewhere deep in the
    map, away from the way in. It takes 3 wood and goes up with a roar that every Hollow in
    the zone hears. When the squad leaves, the sheet says whether it's burned.
  - **The factions burn them too,** with their own people and wood (rule 14.1): a faction with
    6 people to spare and 6 wood, whose home is within 4 map squares, has a 15% chance a day.
    It costs them the wood and some ammo, up to 2 may be bitten, half the Hollows die and the
    rest scatter into the streets. The news tells of the smoke at dawn. A faction that moves
    into a zone with a nest spends 6 wood burning it first.
  - **The Choir doesn't burn them.** They leave candles round one instead (once), and the news
    says so. The candles show in the fight.
- **Fire in fights:**
  - A squad takes 8 wood with it (from the stores; what's left comes home). At the base, the
    people get up to 12 from the stores when the Hollows come.
  - The 🔥 button, then tap a barricade, the nest, a fence, a tree or open ground. The person
    walks there and lights it: 3 wood, about a second. Not in rain.
  - A fire burns 15 seconds on open ground, 25 on a barricade, 30 on the nest, 20 on a fence or
    tree, 40 on a wooden building. Anyone in it loses 3 health a second; brutes burn twice as
    fast, and a Hollow keeps burning 2 seconds after it walks out. Your people step out of it.
    Hollows go round it when they can, but the ones pushing on a burning barricade burn.
  - It spreads: each wooden thing touching it (fence, barricade, tree, a wooden building at
    the base) has a 4% chance a second of catching, about half over a fence's 20 seconds. Half
    as likely in rain, and rain puts fires out twice as fast.
  - What burns is gone: a barricade, a tree or a fence becomes open ground. At the base, after
    the fight, a wooden building that burned (or is still burning at dawn) is lost, a burned
    piece of fence is a new gap, and a burned tree is gone. The night's report lists them.
    Sleepers in a burning building wake up and get out.
  - Auto fights (when you don't take command) never light fires.
- **The Fire Trap** (a base building): 4 materials and 6 wood, 1 square, an hour to build. A
  trench of oil and kindling. When a Hollow steps on it, it and the 8 squares round it catch
  fire. One use: after that it's spent, and idle hands lay it again with 3 wood. It can set
  wooden buildings next to it alight, and the build screen warns you, the same way it warns of
  sparks from a fire barrel. The bot lays one inside each gap once it has 14 people.
- **Wildfires:** the woods past the Sawmill can catch fire on a dry summer day (1.5% a day; 8%
  in a heat wave), from day 4, and only while the woods hold at least half their wood. It burns
  2 to 4 days and eats a quarter of what's left in the woods each day; rain or snow puts it out.
  While it burns, nobody can scout, send a squad to or lure at the Sawmill, and its wood
  income stops. A faction holding the Sawmill leaves it. The Hollows in the woods, 15 to 30 of
  them plus the Sawmill's own, are driven out as a horde. On the city map the Sawmill glows,
  with embers and smoke.

Tests:

- **The bot, 9 runs of 70 days (3 on each site), with the last numbers:** up to 7 nests a run
  that the radio heard of, the factions burned 0 to 3 of them, and 0 to 3 were standing at day 70. 4 wildfires in the 9
  runs. Traps went off 0 to 3 times a run. No building or fence burned at the base (the bot
  keeps traps away from wooden buildings). Bases grew to 42 to 59 people; 2 people fell in all
  the attacks of all 9 runs. No faction died out (they ended with 9 to 28 people).
- **The factions over 120 days, 16 runs, no base of yours:** the first numbers (up to 5 a
  night, a full zone emptying 2 a day into the streets) made 5 factions in 48 die out, with
  about twice as many Hollows in the streets. With the numbers above: 43.6 people a faction on
  average (51 with no nests), the smallest 27, 1 faction gone in 16 runs (the same as with no
  nests), 147 Hollows in the streets (155 with no nests: the burned nests scatter them, but
  the factions kill some on the way); the factions burned about 5 a run and 1 or 2 stood at
  any time.
- **Burning a nest (the Motel, 6 runs):** 4 of 6 lit within 10 to 16 seconds and stirred 12 of
  13 to 17 of 19 Hollows. The other 2 never got there: they were caught fighting, and one
  person died. Every one of the 12 zone maps has a way to its nest.
- **Fire at the base:** a burning barricade burned the 1 or 2 Hollows pushing on it, and once
  caught the fence. A trap next to a Shelter burned the Shelter down every time it went off
  (5 runs), once with 2 pieces of fence (3 gaps became 5). Every trap that went off was spent.
- **On screen:** the High School's panel (the nest, the candles), a squad there with "☣ Nest",
  the 🔥 8 button and its hint, the nest lighting up orange to tap, "Bea sets the nest
  alight!", the flames by day and at night, and the leaving sheet ("🪵 5 wood", "The nest is
  burned"); the nest gone from the map after. A night attack where a trap went up under a
  brute on the east side ("A fire trap goes up under them!", "A brute is burning!"). The
  Sawmill glowing and smoking on the city map, with the horde it drove out.

**12e: a big crowd is a horde, not just more Hollows** (`src/siege.ts`, `src/zone.ts`,
`src/hordes.ts`).

Before this, a horde of 140 against 50 armed people at the fence cost them nobody. Traced
second by second, the Hollows came at the fence a few at a time, so only 4 or 5 people were
shooting at any moment, and every shot hit, even in the dark. A crowd of 70 pouring in at once
was still shot down in 6 seconds, because each person carried 24 rounds and nobody ran dry.
More Hollows wasn't the answer: by day 70 the bot's bases have killed nearly every Hollow in the
streets. So the fight itself changed:

- **A crowd of 25 or more** (a horde, or a big night's gathering) is led by **alphas**: one, and
  one more for every 40, spread through it. It carries **more of the hard kinds**, in place of
  plain shamblers: the bigger the crowd, the more, up to about 90. A crowd that big has about 20
  more brutes in every 100, 16 more climbers and 9 more runners than a small one.
- **It gathers, then comes on all at once.** For 12 seconds it gathers out in the dark in the
  middle of each side it came from, and noise doesn't pull it apart (only seeing someone does).
  Then a howl goes up and every one of them comes on at a run toward one place: whoever they
  smell (a random person at the base). "A big crowd is gathering out in the dark, an alpha among
  them. When they come, they'll come all at once."
- **40 or more lean on the fence.** A stretch of fence takes 40 bashing (a crowd pushes harder
  than the same number one at a time), and a Hollow plans its way in through it as if it were
  8 steps of open ground. A stretch pushed down is a gap after the fight; idle hands stand it
  back up for 6 wood (2 hours), and then it's fence again, not a gap to board.
- **Too many for the ground outside:** one side of the base only has room for about 100.
  Before, the rest were lost. Now they come up out of the dark behind the first, 12 every 4
  seconds as room clears. Any still waiting at dawn go back to the streets.
- **Shooting in the dark:** at night you can only aim at what's in the light, the same light
  the fight map draws: the glow round each of your people (4.5 tiles), a fire barrel or a lit
  window (3.2), anything burning (2.5). A Hollow out past every light is a shape, hit 25% of the
  time (plus the shooter's aim) instead of 85%. This is true of every night fight, in the city
  too.
- **16 rounds each:** at the alarm everyone grabs a magazine and some loose rounds, not 24.
  The rest stays in the stores. Anyone with 2 rounds or fewer who stands next to the Armory or
  the HQ fills up again from them ("Send them to the Armory or the HQ for more"). The auto fight
  doesn't do this (everyone holds where they stand); a player can.
- **On the way in**, a horde headed for a place full of people pulls the Hollows from the streets
  round it along too: 1.5 for each person there (none if you've gone quiet). In practice the
  streets are nearly empty by the time bases are big, so this adds little.
- **The factions' homes:** a crowd of 25 or more bites half as often again at their gate.
- **The morning report** says how many stretches of fence went down.

**How it was tested** (the bot, `runBase`, and single fights replayed many times on copies of
the same 4 bases of 43 to 54 people, two sides, a crowd of 140):

| What changed | People killed by a crowd of 140 (average) |
| --- | --- |
| Before 12e | 0 |
| Alphas, harder kinds, the rush, the fence | 0.1 |
| ...and shots in the dark miss | 0.4 to 0.8 |
| ...and the crowd gathers first | 0.8 to 1.6 (from one side) |
| ...with 16 rounds each instead of 24 | 1.3 (12 rounds: 7.2) |

Firing faster or slower made almost no difference; how many rounds each person had made all the
difference (a base with 10 each lost 14 to 17 every time). Crowds of 40 to 80 still cost a base
of 45 nobody.

- **The bot, 12 runs of 70 days** (4 at each site): crowds of 100 or more against 40 to 55
  people cost nobody 4 times in 5, and 2 to 17 people the other time (one night, 17 of 41).
  Mid-sized bases (28 to 32 people) facing 75 to 127 lost 2 to 8. Deaths at the fence over a
  whole run: 0 to 27 (before: 0 to 5). Ammo at the end: 120 to 1,800 (before: 550 to 3,000).
  Bases still ended at 16 to 55 people; none fell.

**12g: controlled, but never runs out** (`src/data.ts`, `src/sim.ts`, `src/factions.ts`,
`src/siege.ts`, `src/ui.ts`).

A realism pass, asked for after 12f. Three things came from nowhere: the Workshop made materials
out of thin air forever (the bot ended runs with 4,500 to 7,000), the Armory turned one material
into one round, and a farm gave a full harvest the hour it was built. Making them fully realistic
(ammo only from powder and primers found in town) was turned down: it would run dry and the
fights would stop being fun. The rule instead: **resources are controlled, but never run out
for good.** A steady trickle with a real cost, not a hard limit.

- **Scrap round the base.** Each site has a stock of scrap for the Workshop to salvage: 1,200 at
  the Farmstead, 2,000 at the Warehouse (pallets and crates), 1,400 at the Gas Station. Every
  material a Workshop makes takes one from it. Once it's gone ("The scrap round the base is picked
  clean"), the Workshop's hands range further for it, at half speed, for good. Rubble, claimed
  zones and trips still bring materials as before. The Workshop's panel shows what's left.
- **The Armory:** 0.6 rounds an hour a worker (was 1), at **3 materials a round** (was 1).
- **Spent cases:** after a fight at the fence, 60% of the rounds used come back as cases.
  Reloading one costs 1.5 materials instead of 3. The Armory's panel shows the cases on hand.
  Trips don't bring cases back: out in the city nobody stops to pick them up.
- **A new farm** gives 40% at first and comes into full crop over three days ("A new Farm has
  come into full crop"). Farms from older saves are already grown. Seasons work as before.
- **The factions, by the same rules.** Each starts with 1,400 scrap round its home; their
  salvage slows to half once it's gone. Their ammo is made at the Armory's speed and cost, with
  cases for 60% of what they used since yesterday (counted from how far their rounds fell, so
  ammo they trade away counts too: a small error in their favour). Rounds found in the zones they
  hold cost nothing (before, those cost materials too). Their fields have no buildings, so they
  don't have the new-farm wait.
- **The bot** builds another Workshop for every 12 people once the scrap is gone, and a second
  Armory at 25 people, as a player short of materials would.

**How it was tested** (the bot, 3 or 4 runs of 70 days at each site):

| | Before 12g | 12g, first try | 12g as built |
| --- | --- | --- | --- |
| Scrap gone by | (no scrap) | | day 16 to 25 |
| People at day 70 | 37 to 53 | 10 to 48, 2 bases of 12 wiped out | 30 to 51 |
| Deaths at the fence, a whole run | 0 to 27 | 1 to 50 | 0 to 10 |
| Ammo at day 70 | 120 to 1,800 | 0 to 400 | 250 to 1,900 |
| Materials at day 70 | 4,500 to 7,000 | | 0 to 3,200 |

The first try (scrap 500 to 900, a third as fast once it's gone, 0.5 rounds an hour) starved the
Armory: bases ran out of ammo and the fights went badly. The bot's Armory keeps working even
with 1,800 rounds in store and can leave it short of materials for beds; a player would move that
worker. All four factions lived in every run, at 10 to 28 people. Early wipes by the first horde
(1 base in 60 short runs) are no more common than before 12g.

**12h: the rest of the realism pass** (`src/hordes.ts`, `src/siege.ts`, new file
`src/strangers.ts`, `src/sim.ts`, `src/wellbeing.ts`, `src/factions.ts`, `src/data.ts`). Six rules
from the list made after 12f (kept below, under "What 12h fixed"):

- **Hordes don't know where anyone is.** A horde drifts at night from place to place a few blocks
  off (1.5 to 5 map cells), twice as often along the highway and the main roads, which now have
  stops of their own. It only turns toward what it can sense from where it is: gunfire and
  racket 0.7 cells for each point of noise (a loud trip, 10: up to 8 cells, most of the town);
  firelight and smoke 1.6 cells, more with more fires; voices and the smell of the living 0.6
  cells, a little more for a crowd (about 2.5 for 40 people). A quiet base only smells of the
  few. While it drifts it checks every hour, so it can stumble on you. Of what it can sense, it
  picks as before (the strongest pull, weakened with distance). It breaks up after 6 dusks with
  nothing to draw it (was 3, when hordes always knew where to go). The radio and the Journal say
  where a drifting horde is ("drifting through the streets near the Mall").
- **The first horde comes on day 12** (was 8). With drifting hordes, the ones walking in by the
  road found young bases right next to it: in the first test 3 bases in 12 were wiped out on day
  6 or 7 with no ammo yet. From day 12: none in 12.
- **Night attacks are sized by the Hollows really near the base.** "Nearby" is the zones within
  4.5 map cells that nobody holds or keeps down (a zone next door counts nearly whole, one 4 cells
  off a tenth) plus 15% of the street Hollows. On a night they notice you, 20% of those come, 1%
  more for each person and 5% for each fire, up to 70%, give or take 30%; they are taken from
  those zones and the streets. Clear the zones next door and the nights get quieter; the
  Farmstead, far from town, has the fewest nearby (about 17 at the start, against 27 to 29 for
  the others). The chance they notice is 10% a night plus your people and fires as before; the
  0.4% a day for "knowing the way" is gone. The factions' homes by the same rule, round their
  own homes. The Journal says how many lurk round the base.
- **Strangers find the base on foot.** Now and then someone walks up: 0.05 a day at the
  Farmstead, 0.07 at the Warehouse, 0.12 at the Gas Station on the highway, 15% more for each
  fire burning (up to 4: smoke by day, light by night), a third as often when the base has gone
  quiet. With a bed free they stay. With none they wait at the gate ("Someone at the gate"):
  take them in to sleep on the floor, or turn them away. Sleeping on the floor costs that person
  10 morale until a bed is free. The radio is different: whoever is on it only calls people in
  while there's room. The bot takes them in while there's food and fewer than 3 on the floor.
- **Hunger and thirst wear people down over days.** Work slows bit by bit to half speed over 3
  days without food, and to 40% over a day without water (both together multiply). The first
  person leaves after 4 days without food (was 1) or 2 without water (was 16 hours), then one a
  day for food, one every 12 hours for water. Morale falls with it, a third of the blow at first.
  Once there's food and water again, it wears off twice as fast as it came. The factions the
  same: slower bit by bit, and one leaves each day after 4 days without food or 2 without water
  (before: one a day from the first day).
- **A Well takes 48 hours of digging** (was 14): about two days with two people on it.
- **The Kitchen makes no food.** Its cook's hot meals waste less: everyone it cooks for eats a
  quarter less. One cook feeds 8 people (more with the farmer skill, touching a Farm or a
  burning fire). Its panel says how many of everyone it cooks for. Before, one cook next to a
  Farm made 2.25 food an hour out of nothing, enough for 9 people.

**How it was tested** (the bot, 4 runs of 70 days at each site, after the last change):

| | Before 12h | 12h |
| --- | --- | --- |
| People at day 70 | Farmstead 10 to 11, the others 35 to 53 | 29 to 66 (Farmstead 29 to 51) |
| Bases wiped out | 0 in 9 | 0 in 12 |
| Night attacks a run (not hordes) | 7 to 12, about 7 Hollows each | 11 to 25, about 4 to 8 each |
| Hordes at the base a run | 0 to 6 | 0 to 5 (Gas Station 0 to 2) |
| Deaths at the fence, a whole run | 0 to 16 | 0 to 16 |
| Strangers who walked up | | 3 to 9 |
| People who left hungry or thirsty | 0 to 21 | 0 to 11 |

All four factions lived in every run, at 6 to 26 people. The Farmstead bases that stayed at about
10 people before 12h (all 3 baseline runs; the cause wasn't looked into) now grow like the others.

**Still to do in step 12** (what's left open):

- **The Gas Station sees few hordes** (0 to 2 a run, against 3 to 5 at the other sites), though
  it's on the highway and hordes favour the roads. Most hordes come in from the west, or turn
  toward a faction first. If it plays too easy, give the highway more stops, or more hordes in
  from the north and south.
- **Big bases are bigger.** The Gas Station can reach 66 people by day 70 (the radio is 50%
  faster there, and strangers walk up). If it's too easy to grow, slow the walk-ins or the radio.
- **What 12h fixed** (the list from after 12f, kept for the record):
  - **Hordes know where everyone is.** Each night a horde scores every group in the city by its
    people and fires and walks to the best one. They can't know that from across town. Fix:
    hordes drift along the roads more or less at random, and only turn toward what they can
    hear, see or smell nearby (gunfire, firelight, voices). A big base still gets found more,
    by chance. This also fixes the fast-growing base meeting the first horde (below).
  - **Newcomers only come by radio, and only to a free bed.** People would find a base on foot:
    down the road (the Gas Station most of all), by its smoke or firelight, or running from a
    faction. Fix: strangers turn up at the gate now and then on their own; the radio brings
    them faster. With no bed free they still come, and you take them in (crowded, worse sleep
    and morale) or turn them away.
  - **Night attacks grow with your headcount** (`SIZE_PER_PERSON`) and with days at the base
    ("they know the way"), as if Hollows appear because you're there. Fix: the size comes from
    the Hollows really in the streets nearby; your people and fires only make it likelier they
    notice you.
  - Smaller: hunger and thirst bite too fast (half speed the hour food runs out; someone leaves
    after a day without food or 16 hours without water; real people last weeks and about three
    days). A Well takes 14 hours to dig (days, really). The Kitchen still makes food from
    nothing (it could make food go further instead). Strangers who trust you at once wait for
    step 14.

- **What 12c to 12e left open:**
  - **Big bases can lose people now, but none fell in testing.** The worst night took 17 of
    41. If it's still too easy in play, the next things to try: fewer rounds each (12 is much
    harder), or crowds that also come from more sides.
  - **The auto fight never refills at the Armory:** everyone holds where they stand. A player
    who sends people back for rounds will do better than the bot.
  - **Luring with bells** waits for the Choir runaway's hand bell (14.6). For now the lure is
    a loud trip.
  - *Done in 12f:* **the bot stalling at the Gas Station** (2 or 3 bases in 12 stuck at 2 to 6
    people). It was the bot, not the game: with 3 beds and 3 people it gave everyone a job, and
    then either nobody sat at the radio while beds were free (so nobody new ever came), or a
    building site waited forever because nobody was free to build it. Now the bot takes
    someone off a job that can wait (workshop, armory, tower, then wood, and food only if it
    holds up without them) to keep one hand free while there's building to do, and to put
    someone at the radio while there are free beds. 12 runs of 70 days at the Gas Station:
    none stalled, all ended at 42 to 53 people (before: 3 of 12 stuck, one at 2 people all
    game). Every site now has 14 to 17 people by day 10 (before: about 10). The other sites
    end where they did (37 to 52).
  - *Tested in 12f:* **how often fire takes a careless base's buildings.** `runBase(site,
    days, { careless: true })` places Fire Barrels and Fire Traps with no gap from wooden
    buildings. Over 12 runs of 70 days: a careful bot lost 6 buildings to fire, all in fights
    (fires set in the fight spreading); a careless one lost 21, 0 to 4 a run. None fell.
    It's a real cost but not a ruin, which seems right; if it should hurt more, sparks
    (`CATCH_CHANCE` in src/fire.ts) are the knob.
  - *Fixed in 12h (the first horde comes on day 12, and hordes drift):* **A fast-growing base
    can meet the first horde too soon.** The first horde could walk in on
    day 8 (`HORDE_FROM`), about 40 to 50 strong, and it heads for whoever has the most people.
    With the bot growing faster, 1 Warehouse base in 40 (and 1 in 60 short runs across all
    sites) had 13 people and no ammo when one came, and nobody lived (the old bot: 0 in 40).
    The bot never goes quiet or lures it off, and a player gets the radio's warning, so this
    may be fine; if new players get wiped by it, start hordes later or smaller.
  - **Torches** to carry (light in the dark, keeping Hollows back) weren't built: the fire is
    something you set, not something you hold.
- **Keep to the rules in 14.1:** the factions live by the same rules as you, with real
  people and supplies.

**Testing it** (how 12a to 12e were checked):

- Run the dev server and open the game in the browser. In the browser console, the game's
  files can be loaded directly, for example `await import('/src/preview/bot.ts')`.
- Quicker, with no browser (12f): the bot runs in Node through Vite. A small script makes a
  server with `createServer({ server: { middlewareMode: true }, appType: 'custom' })` from
  node_modules/vite and loads the bot with `server.ssrLoadModule('/src/preview/bot.ts')`.
- `runBase(site, days)` in src/preview/bot.ts plays a base without trips and returns its
  state and every attack's report (`attacks`). `attackNow` in src/siege.ts settles an attack
  without the screen.
- The faction side: run `hollowsDay`, `factionsDay`, `directorDay`, `woodsDay`, `rollWeather`
  and `homesAtNight` once a day for 120 days or more.
- To look at a base on screen, write its state to the save (`holdfast-save-v1` in
  localStorage) and reload. Block saving first, or the game saves over it as the page closes.
  `window.game()` and `window.zone()` give the running game and fight.
- To replay one fight many times: play a base with `runBase`, then for each try take a copy of
  its state (`structuredClone`), set `s.attack`, and run `startAttack` and `tickZone` from
  src/siege.ts and src/zone.ts. The numbers in `Z` (src/zones.ts) can be changed from the
  console between tries.

### 14.5 The Hum gets closer (step 13)

The lore (section 6): weeks before the outbreak, some people heard a low hum at night. They
stopped sleeping, then stopped talking, then turned. Some heard it, some didn't.

- **Anyone can start hearing it,** with no bite, in any group:
  - first they sleep badly (slower work);
  - then they go quiet (morale drops);
  - it's a slow clock, and nobody knows why it's them.
- **Upside:** someone who hears it hears what the Hollows hear. They sense crawlers and warn
  of hordes before they arrive.
- **How each group treats them:**
  - **the Choir** calls them chosen;
  - **Mercy Ward** locks them up for its cure research;
  - **the Tollmen** throw them out, and they may turn up at your gate;
  - **you** choose: keep them, hand them to Mercy Ward (the cure research moves on, with a new
    story piece) or to the Choir.
- **The Hum gets stronger as days pass,** and on the darkest nights.
- **The Grid's power plant:** a rumour (never confirmed, the mystery stays open) that
  restarting it makes the Hum louder. If the Grid gets it running, nights get worse for
  everyone in the city.

#### How step 13 was built

Step 13 comes in two parts: people hearing the Hum (13a), then the Grid's power plant (13b).

**13a: people start hearing the Hum** (new file `src/hum.ts`).

- **How strong it is:** nothing until day 6, then 15% strength, growing to full by day 60. The
  moon runs a 12-day cycle and its last two nights have no moon: the darkest nights. The clock
  shows 🌑 instead of 🌙 then, the night Hum sound is louder, and a message says when they start.
- **Who hears it:** at dusk, each person who doesn't hear it yet has a 0.7% chance at full
  strength (2.5 times that with no moon). Anyone, anywhere: at home or out on a trip. Nobody
  knows why it's them. The first time, the message explains what it means.
- **The slow clock** (hours since they started; it runs twice as fast on a moonless night):
  - *sleeping badly* from the start: they work at 80%;
  - *gone quiet* after 4 days: morale heads 20 lower;
  - *far gone* after 9 days: each dusk there's a 20% chance (40% with no moon) that tonight is
    the night, between 1 and 4 am.
- **The night it takes them:** if someone is on night watch, they see them walk out through the
  fence, north, humming, and can't stop them: one more Hollow in the streets, nobody hurt. With
  nobody awake, they turn in their bed and someone is hurt stopping them (like a bite). On a trip,
  they walk off from the others. Everyone's morale drops 20 either way.
- **They hear what the Hollows hear:**
  - at dusk, if the Hollows are gathering to attack, they say so, and which side (like a
    Watchtower lookout: everyone is up and ready);
  - a horde that turns toward the base, or comes within 6 cells, is felt even without a radio
    (they can't count it or say where else it's going);
  - in a fight they hear a crawler 4 tiles further off than anyone else, through walls.
- **Your choice** (on their card, while they're at the base), if you've met them and they aren't
  Hostile:
  - **hand them to Mercy Ward:** they go to Ward 3. Mercy Ward likes you 6 more, and the first
    three times they send back a page of their research (three new Journal notes; the mystery
    stays open);
  - **give them to the Choir:** they join the Choir, who call them chosen (+8);
  - either way everyone at the base takes it a little hard (morale -3);
  - or **keep them**, for what they hear, and post a night watch for the night it takes them.
- **The factions, by the same rules,** counted once a day: each of their people can start hearing
  it with the same chance, the clock runs the same, and the far gone go the same way.
  - **the Choir** keeps them. When it takes one, they walk out north into the streets;
  - **Mercy Ward** locks them up in Ward 3: they don't work, and when it takes one, it's in a
    locked ward (no new Hollow), and their research grows;
  - **the Tollmen** throw them out at once. 40% of the time they walk to your gate: someone who
    already hears the Hum, asking to come in (you choose, beds or not);
  - **the Grid** keeps them working; when it takes one, they walk off north.
  - You hear about it the first time for each faction you've met, and now and then after.
- **Tests:** the bot over 45 days at each site (big bases of 35 to 40 by the end): 1 to 8 of
  yours heard it and 1 to 5 were taken (the bot never hands anyone over); a few dusk warnings
  each game; every faction but the Tollmen had one to four hearing it at a time, and Mercy Ward's
  Ward 3 saw 1 to 4 turn.

**13b: the Grid's power plant** (new file `src/plant.ts`).

- **The repairs:** it takes 700 materials of work. Each day, while the Grid are fed and have 4
  people at home not on guard, they put in up to 20 materials, keeping 10 a person for themselves.
  Their own real stock: nothing comes from nowhere. Left alone, it runs around day 43 to 60, "by
  winter", as their crew said in the warehouse log.
- **What you hear:** news at a quarter, half and four fifths done (from the Grid once you've met
  them, from the sounds and lights if not), and on the day it runs, which everyone sees. At half
  done comes the rumour (in the Journal) that a running plant makes the Hum louder. Nobody
  confirms it, and the mystery stays open.
- **While it runs:**
  - it costs the Grid 8 materials a day; without them it stops, and needs some work to restart;
  - 1.5 times as many people start hearing the Hum, yours and everyone's, and their clock runs
    1.25 times as fast;
  - night attacks are 1.3 times as likely at every base and home;
  - it's loud: noise at the plant every day draws the Hollows and the hordes to the Grid's gate;
  - the night Hum sound is louder, and its floodlights glow over the plant on the city map;
  - if the Grid are gone, it goes dark: nobody is left to run it.
- **What you can do** (on the Grid's card, once you've met them):
  - **send 20 materials** toward the repairs: they like you 4 more;
  - **cut the north feeder:** one person goes (a scout if you have one, twice as fast). Not
    caught, it undoes 120 materials of work (a running plant goes dark until it's mended) and
    stops the work for 3 days; the Grid suspect everyone a little. Caught (40% at night, twice
    that by day, half with a scout, 15% more for every cut before, since they guard the line),
    they come home beaten and the Grid like you 35 less.
  - (Strangers from the Grid who know more about the plant come in step 14.)
- **Tests:** the bot over 60 days at each site, with the Grid left alone: the plant ran on day 43
  at the Farmstead and day 44 at the Gas Station, and was 97% done at the Warehouse on day 60. The
  first runs made the Hum too strong with the plant on (15 of a 45-person base heard it in 60
  days), so its effect was halved to 1.5 times and 1.25 times faster.

### 14.6 Strangers, reputation and spies (step 14)

**Strangers with a past.** Each faction has its own, and each carries a piece of the story.
The choice is never just "hand over or protect": you can trade what they know, or send them
back as your spy.

| Stranger | Their secret | Keep them | Hand them over |
|---|---|---|---|
| **A Tollmen deserter** | How the Tollmen herd Hollows: car alarms set off to drive hordes onto rivals' zones | You learn the trick, and can lure Hollows away in fights or onto a rival. The Tollmen raid you for it | Paid in ammo. The Tollmen trust you more |
| **A Choir runaway with a hand bell** | The Choir steers Hollows with bells | The bell pulls Hollows where you ring it. The Choir rings bells outside your walls in revenge | The Choir trusts you, and tells you where it will lead the next horde |
| **A Mercy Ward "patient"** | Hears the Hum and hasn't turned (14.5) | Senses crawlers and hordes, but may turn one night | Mercy Ward's cure research moves on, with a new story piece |
| **A Grid engineer** | Ran because they believe restarting the plant makes the Hum louder | The Grid is slower to restart the plant, and the Hollows citywide stay calmer | The Grid restarts it sooner. Nights get louder, and the Hollows citywide get restless |

- **Strangers have their own lives:** they come because of something that happened (their
  faction is starving, lost a war, threw them out), not at random.
- **Reputation spreads:** help people and strangers arrive friendlier. Raid factions and
  newcomers arrive suspicious, or as spies.

**Spies,** both ways:
- **Yours:**
  - send someone to live with a faction that's at least neutral to you;
  - they report by radio: the next attack, supply runs (the "supply run" moment), where hordes
    will be steered, what the faction is short of, and pieces of what they know about the Hum;
  - a Scout is best at it;
  - if your spy is caught, the faction gets angry and holds them: pay to get them back, or
    mount a rescue.
- **Theirs:** a newcomer may secretly work for a faction. Signs: supplies go missing, or they
  slip out at night. A night watch or the Watchtower can catch them.
- **Double agents:** a caught spy can be fed false information, like a fake supply run that
  sends a faction into a trap.
- **Factions spy on each other too.** You may only hear about it when one of them falls.

#### How step 14 was built

Step 14 comes in parts: strangers with a past (14a), reputation that spreads (14b), then spies
both ways, double agents, and trading what a stranger knows (14c).

**14a: strangers with a past** (new file `src/pasts.ts`).

- **When they come:** from day 6, once a day there's a 30% chance, but only while something has
  gone wrong for their faction. Each comes once a game, from a faction that isn't gone and has more
  than 2 people. They leave their faction when they set out (one fewer of them).
  - the **Tollmen deserter:** the Tollmen are starving, or lost a fight in the last 3 days;
  - the **Choir runaway:** the Choir are starving or freezing, or the Hum took one of theirs in
    the last 3 days;
  - the **Mercy Ward patient:** someone is locked up in Ward 3 (they got out);
  - the **Grid engineer:** the plant is 40% repaired and not running yet.
- **At the gate** you get three choices. Keeping them angers the ones they ran from (15 less), and
  handing them back makes them like you 20 more (only if you've met them and aren't at war).
  Sending them on does nothing.

| Stranger | Keep them | Hand them back |
|---|---|---|
| **Tollmen deserter** (Shooter) | You learn the car-alarm trick: a lure is half again as loud, and only 8% of lures are caught instead of 35%. You can lure without knowing of a horde, because the noise pulls the Hollows in the streets too, onto whoever is there, a rival included. The Tollmen like you 15 less again and raid you at once | The Tollmen pay 15 ammo from their own stock |
| **Choir runaway** (Scout) | The hand bell: a 🔔 button in every fight. Whoever is selected rings it for 12 seconds, and the Hollows go to them wherever they move. For 3 nights the Choir ring bells outside your fence: night attacks 20% likelier, and noise at your base for the hordes | For 10 days the Choir tell you where every horde is going, like a radio |
| **Mercy Ward patient** (Medic) | Hears the Hum (two weeks in, but their clock runs at half speed): they warn of attacks and hordes and hear crawlers, and one night it still takes them | Mercy Ward's next page of research (the same three notes as handing over someone who hears it) |
| **Grid engineer** (Builder) | The Grid work on the plant at half speed | The Grid get 100 materials of work done at once, and work half again as fast |

- **Tests:** the bot over 60 days at each site, keeping everyone (it never meets the factions):
  2 to 4 of the 4 came, between day 17 and day 43. Keeping the engineer slowed the plant: it ran
  on days 44 to 54, against 43 to 44 before. The Choir's bells rang 3 nights after the runaway
  stayed.

**14b: your name on the road** (new file `src/reputation.ts`).

- **Two things people say about you:** how **kind** you are (-100 to 100: do you take people in,
  or turn them away and hand them over) and how **feared** you are (0 to 100: do you hurt the ones
  who cross you).
- **Word travels like it really would.** Nothing is known the moment you do it. Each deed is a story
  someone carries: the stranger you turned away, the runaway you kept, the faction whose guards you
  shot. It reaches the roads 1 to 3 days later at the Warehouse, 1 to 2 at the Gas Station (on the
  highway) and 2 to 4 at the Farmstead (off in the fields). If you wiped out a faction's guards and
  none ran home, only rumour spreads: half as strong, a day later than the slowest.
- **People forget:** every day both numbers lose 2%, about five weeks to forget half, unless you keep
  doing it. What the roads say only changes once the new thing has held 3 days in a row, so it
  doesn't flip back and forth.

| What you did | Kind | Feared |
|---|---|---|
| Take in a stranger with no bed for them | +4 | |
| Turn a stranger away | -3 | |
| Take in the one the Tollmen threw out for hearing the Hum / turn them away | +6 / -2 | |
| Take in someone who left a faction (starving: feed them) | +5 (+6) | |
| Send them back to their faction / send a starving one away | -6 / -4 | |
| Keep a stranger with a past / hand them back / send them on | +6 / -10 / -2 | |
| Give one of yours who hears the Hum to Mercy Ward / to the Choir | -6 / -3 | |
| Send ammo to a faction under attack | +4 | |
| Host peace talks | +4 | |
| Warn a faction their supply run will be hit / tell their enemy where to hit it | +2 / -3 | 0 / +3 |
| Do what a faction asked | +2 | |
| Pay the Tollmen's toll / refuse it | | -2 / +4 |
| Attack a faction in a zone they hold (they noticed) | -3 | +4, +2 a death (up to +12), +4 if you drove them out |

**What your name changes:**
- **Strangers on foot** find you up to 60% more often with a kind name, and up to 60% less often
  with a cold one. A cold name that's feared too keeps away up to half of the rest. A kind name
  that's feared too brings up to 20% more, because it sounds safe there.
- **Fighters go where the strength is:** for every point of fear, a 1 in 300 chance a walk-in is a
  Shooter.
- **How newcomers feel:** everyone new (on foot or by radio) arrives with morale moved by a fifth of
  your kindness (up to 20 either way). Past kind 25, cold -25 or feared 40, they say why they came
  ("They'd heard you take people in"), and later they talk about it at the base.
- **The radio:** whoever hears it decides by what they've heard of you. Answers come up to 30%
  faster, or slower.
- **Runaways with a past** come up to twice as readily to a kind name, half as readily to a cold one.
- **Enemies think twice:** for each point of fear, a 1 in 200 chance a Hostile faction calls off
  tonight's raid. The Tollmen wait longer for their next toll, up to twice as long.
- **Spies** (14c) will use this: a cold or feared name brings more newcomers who are secretly
  someone else's.

**Seeing it:** the Journal has "What people say about you": one line in plain words, then the last
12 stories that reached the roads. A message comes when what they say changes. At the base,
newcomers say why they came, and people talk about your name when it's very kind, very cold or
feared. The sandbox has buttons to set a kind, cold or feared name and hear someone talk about it.

- **Tests:** the bot over 40 days, 5 games at each site (it takes strangers in while there's food,
  keeps everyone with a past, and never meets the factions). Its name ended between kind 0 and 28,
  never feared, and at kind 15 or more ("decent to strangers") in 6 of 15 games. Newcomers said
  why they came in 1 game, the only one past 25. Two games were lost: one at the Warehouse where no
  story had reached the roads yet (so the name changed nothing), and one at the Farmstead where the
  name only ever moved walk-ins by about a tenth.

**14c: spies** (new file `src/spies.ts`).

**Yours:**
- **Sending one:** on someone's card, "Send to live with ..." for each faction you've met that is at
  least Neutral, has a free bed, and has no spy of yours already. They leave the base and count as
  one of that faction's people (they eat their food).
- **Reports** come by radio: every 3 days, every 2 from a Scout. You need a Radio Tower built (it
  doesn't need to be staffed: they call at a set hour). Each report is one of:
  - a piece of what the faction knows about the Hum (their "truth" notes, without having to be
    friends), half the time while there are any left;
  - their next supply run (35%): the supply-run question, told by your spy, for one of their
    enemies you know (or warn them yourself);
  - otherwise real numbers: how many they are, days of food and water left, rounds each, what
    they're shortest of, and for the Grid how far the plant is.
- **While they're there and you have a radio:** you hear of that faction's attacks on other
  factions before they happen; if they raid you, you're warned and hide half of what they'd take;
  and a spy with the Choir or the Tollmen tells you where every horde is going.
- **Caught:** 2% a day, half that for a Scout, half again more for a runaway sent back, and twice
  as much once the faction stops trusting you (below Neutral). The faction turns on you (25 less)
  and holds them. You choose:
  - **pay** (Tollmen 20 ammo, Choir 30 food, Mercy Ward 25 food, Grid 30 materials): they're walked
    home;
  - **break them out:** up to 4 of your best fighters go in at night with 8 rounds. The chance
    grows with Shooters and experience (5% to 85%), and is lower at the Tollmen's and the Grid's,
    higher at the church and the hospital. It works: they're home, the faction likes you 15 less,
    and people hear of it (feared +6). It fails: one or two come home hurt, and the faction decides
    at once;
  - **leave them:** in 4 days, Mercy Ward let them go (thin, with a needle mark), the Choir keep them
    ("they sing with us now"), and the Tollmen and the Grid leave the body at your gate.
- **Call them home** from the faction's sheet: back by midnight. If the faction falls, they come
  home on their own.

**Theirs:**
- **Who:** any newcomer (on foot or by radio) may secretly work for a faction that isn't your friend
  (Neutral or worse, with more than 3 people): 3%, up to 12% more with a cold name and 8% more with
  a feared one. The Tollmen send most, then the Grid, the Choir, and Mercy Ward least. A defector
  from a faction that's Wary of you or worse is a plant 1 time in 5. Nothing on their card says so.
- **At night** (4 nights in 10) they do something: steal (a little food, ammo or materials: it
  really goes to their faction, and you see it's missing), or slip out to report, after which that
  faction knows what you have for 5 days: their raids take half again as much and the Tollmen's
  toll is 30% higher. A night watch may glimpse them by the fence and lose them.
- **Caught:** 5% on a night they act (someone wakes up), 30% more with someone else on night watch,
  30% more with a manned Watchtower. You choose:
  - **throw them out:** they go back to their faction;
  - **feed them false word** (a double agent): the next night they tell their faction of an unguarded
    stash in the zone with the most Hollows. 2 to 4 of them die there and rise as Hollows, and they
    lose 10 ammo. Half the time they work out who did it (15 less, feared +4 and more per death).
    The spy can never go back, and stays with you for good;
  - **forgive them:** they stay for real, happier for it, and people hear of it (kind +3).

**The factions spy on each other:** each day, a 3% chance that a faction plants someone with an
enemy, and a 4% chance a planted spy is caught (you hear of it 3 times in 10, if you know either
side). A spy inside the defenders surprises them like fog (they can't fire first); a spy inside the
attackers warns the defenders, who bring up to 2 more. When a faction falls, the spies that were
inside it come out in the news.

**Strangers with a past** get two more choices:
- **send them back as your spy:** they go home "on their own" (no thanks, no anger) and report like
  any spy, watched more closely. Only to a faction you could hand them back to;
- **sell what they know** to the bitterest enemy of the ones they ran from (met, and not at war with
  you): they take the runaway in and pay three days of the gift they'd send a friend; they like you 12
  more, the ones the runaway fled 10 less, and people hear you sold someone (kind -4). Sold, the
  Grid's engineer is lost to the Grid all the same: the plant goes at half speed.

- **Tests:** the bot over 40 days, 4 games at each site, with and without the factions spying on
  each other (it never meets the factions, so it sends no spies; it throws out any spy it catches).
  Lost 0 of 24 games. With faction spies, the city saw 75 fights against 64, and the factions had
  735 people at the end against 791: bloodier wars, but none fell in 40 days. About one newcomer a
  game was someone's spy; stores went missing about twice a game. Sending a spy, reports, being
  caught, paying, a spy of theirs caught and fed false word (2 Tollmen lost), and the runaway
  choices were each checked on a test game.

### 14.7 A base that looks like yours (step 15)

Right now a base is fences and plain houses. It works, but it could be anyone's, and it isn't
gritty enough. The base is where the player spends most of the game, so it should look like
**where you started, who you are and what you've been through.**

**What's wrong now** (found in the drawing code):
- **Eleven buildings are the same little house.** The Shelter, Kitchen, Workshop, Armory, Radio,
  Clinic, Common Room, Training Hall, Watchtower, Gunsmith and Woodshed are all one 32-pixel
  house put together from the tileset's pieces, with only the wall colour changed.
- **Everything is one tile.** Every building sits on a single 32 by 32 square, so there's no
  room for detail.
- **One fence for everyone:** the same picket fence all the way round, at every site.
- **The plan's looks never got drawn:** the Watchtower should be a platform on stilts, the
  Training Hall a yard with a target (section 2, "More buildings"). Both are the little house.
- **Too clean:** bright, even colours and tidy edges. The things drawn in our own code (the
  Well, barrels, fire pit, fire traps, bells) already look better than the tileset houses.

**Decided:** all of it gets redone, the buildings get **bigger**, and everything gets
**grittier**.

**How gritty looks** (rules for every new drawing):
- **Muted, dirty colours:** greys, browns, rust and washed-out greens. Bright colour only where
  it means something: fire, a red cross, a warning light, blood.
- **Grime from the ground up:** dirt and damp darken the bottom of every wall, rust streaks run
  down from every nail and bolt, water stains spread under roofs.
- **Nothing matches:** walls patched from different planks and sheets, a door from another
  building, a window boarded with a road sign.
- **Broken and mended:** sagging roofs held up with a post, tarps tied over holes, cracked
  windows taped, wire holding things together.
- **Hard outlines and strong shadows,** so it still reads clearly on a small phone screen.
- **Junk round every building:** crates, buckets, tyres, a broken chair, cans, sacks.

**Bigger buildings.** The rules don't change, only the size and the look. Bigger buildings
touch more neighbours, so where you put them matters more (section 2):

| Building | Size (tiles) | Its own look |
|---|---|---|
| **Shelter** | 2 by 2 | A bunkhouse patched from pallets and sheets, tarps over the holes, washing on a line |
| **Kitchen** | 2 by 2 | An open-sided cook shack: a smoking stovepipe, pots on a fire, a table and stools outside |
| **Workshop** | 2 by 2 | An open shed: workbench, vice, sawhorses, scrap piles, sparks while someone works |
| **Clinic** | 2 by 2 | A stained white army tent with a red cross, a cot and a bloody basin outside |
| **Common Room** | 3 by 2 | A long hall with string lights, a bench and a fire barrel by the door |
| **Training Hall** | 2 by 2 | A fenced yard: a target painted on boards, a punching bag on a frame, a weight bench |
| **Armory** | 2 by 1 | A rusted shipping container behind sandbags, ammo crates, a padlocked door |
| **Gunsmith** | 2 by 1 | A tin awning over a bench and a rack of long guns |
| **Woodshed** | 2 by 1 | An open lean-to stacked with logs, a chopping block and an axe |
| **Radio** | 1 by 1, tall | A tiny shack with a tall wire mast, guy wires and a blinking light |
| **Watchtower** | 1 by 1, tall | A platform on stilts with a ladder, a sheet-metal shield and a lantern |

- Small things (barrels, the Well, fire pits, traps, bells) stay one tile, made a little
  dirtier.
- **The base grows a little** to make room (about 22 to 24 tiles a side instead of 20, to tune).
- **Old saves:** the fence moves out with the bigger base, and any building that no longer fits
  where it was is moved to the nearest free spot.

**The main buildings** (the barn, the warehouse, the gas station) keep their shapes and get the
same grit: grime, rust, boarded windows, patched roofs, junk round them.

**Each site gets its own fence:**
- **Farmstead:** split rails and barbed wire, with old farm gates;
- **Warehouse:** chain-link with razor wire, and concrete blocks;
- **Gas Station:** wrecked cars pushed end to end, with sheet metal between them.
- **Patches show:** every gap mended after an attack shows what filled it (a car door, a
  pallet, a road sign, a mattress), so no two stretches of fence look the same.
- **Wall levels** (wood, scrap, concrete; section 2) change the look as they come.

**The ground:**
- paths worn into the dirt where people walk most, between beds, jobs and the gate;
- mud after rain, frozen ruts in winter, oil stains on concrete, weeds through the cracks;
- litter and junk that builds up, and gets cleared when someone tidies;
- old blood and drag marks where fights happened, fading over days.

**Buildings age.** Nothing new: just built, a building looks rough and bare. Over the days it
stands, it gets lived in: a patch here, a shelf there, junk outside, a name painted on the door.

**The base shows its history:**
- scorch marks after a fire, and patched holes where the fence broke;
- graves outside the wall for the fallen (the memorial, 14.17);
- a tally of nights survived scratched on the gate;
- things brought home: the Choir runaway's bell over the gate (14.6), a Tollmen road sign, a
  trophy from the Pit (14.10).

**Life at the base.** Most of the life comes from things moving that you didn't tell to move.

- **Everyone has a routine,** not just the workers: up at dawn, a meal together at the Kitchen,
  work, and the fire at dusk. Night owls stay up late, and the lookout paces the tower.
- **Small habits when they have no job:** someone smokes by the fence, reads, cleans a gun,
  sweeps, whittles; two people play cards; a dog sleeps by the gate (14.17).
- **Moments that happen on their own:**
  - a **funeral** when someone dies, with people standing at the grave;
  - a birthday, a fist fight between two who don't get along, someone crying alone after a bad
    trip;
  - the squad coming home through the gate, and people walking over to meet them.
- **Animals:** chickens and a goat at the Farmstead, rats round the food store, a stray cat that
  hangs about. **Crows** sit on the fence and all fly up at once when Hollows come near: pretty,
  and a warning.
- **Weather you can see:** washing and tarps flapping in the wind, puddles after rain, leaves
  blowing in autumn, breath steaming in winter, snow piling against the fence, lit windows at
  night.
- **The world past the fence:** a Hollow shambling along the road in the distance, smoke on the
  horizon from a faction's fire, a far gunshot or car alarm that makes your people stop and look.
  Only what's really there: the Hollow on the road is a real one, and the smoke is a real fire.

**Talk.** People say short lines in little speech bubbles, now and then, and the best ones go
into the Journal. Every line is our own writing.

- **They react to the world,** to what's really going on at that moment, for the base and for
  the city:

| What's happening | Someone might say |
|---|---|
| Someone died yesterday | "I keep setting a plate for {name}." |
| Food is short | "I dreamed about bread. Just bread. Plain." |
| A moonless night (14.5) | "No moon tonight. Keep your voice down." |
| Someone here hears the Hum | "{name} hasn't slept in three days. Just sits there, listening." |
| A horde is coming | "The birds left the trees an hour ago. All of them." |
| The plant is running (14.5) | "Lights at the plant. Feels like the old days. Feels wrong." |
| A faction fell (14.12) | "The hospital's gone dark. Who's going to stitch us up now?" |
| Fight night at the quarry (14.10) | "Five cans says the Grid's wrench guy folds in the first round." |
| Deep winter | "Can't feel my toes. Can't feel my opinions either." |
| After a dark act (14.15) | "Nobody talks about it. That's how you know." |

- **Who's talking matters:** their trait and mood change how they say it. The brave one jokes
  about the horde, the clumsy one apologises for the noise, the big eater counts the cans. Your
  Creed (14.15) shows too: believers talk about it as right, and doubters mutter.
- **Two people can talk,** a few lines back and forth, and friends and rivals (14.17) talk
  differently:
  > "You think there's still people on the moon?"
  >
  > "There were never people on the moon."
  >
  > "...Well, that's worse."
- **Funny lines,** dark and dry, the way people really joke when things are bad:
  - "Day forty. Still no working toaster. The real tragedy."
  - "If the Hollows ever learn to climb, I'm moving into the well."
  - "I used to be an accountant. Now I count cans. Same job, honestly."
  - "Who keeps putting the hammer back in the wrong crate? I will find you."
- **Secrets and Easter eggs:** rare lines where someone lets slip something real:
  - **story clues,** tying into the Hum: "My cousin drove a truck of earplugs north the first
    week. Came back on foot. Never said why." / "That summer the sleep clinic had a line round
    the block. Nobody could sleep." / someone humming a tune and not knowing where they heard it;
  - **a real stash:** "My dad hid his good whiskey in a tackle box under the boathouse." The spot
    goes on the map, and something is really there (14.16);
  - **rare oddities** to find, like a line that only one survivor in a hundred ever says.
- **Never the same line too often:** each line waits a while before it can come again, story
  clues and secrets come once a game, and reacting to the world always comes before small talk.

**Later steps add to it:** your banner and colour over the gate (14.8), and signs of your Creed
(14.15).

**All drawn in our own code,** like the Well already is, not cut from the tileset. It's ours,
it's in the repository, and it works on every computer, not only where the tileset is set up.

**Build in parts:**
- **15a:** bigger buildings and a bigger base, with old saves moved safely; each building gets
  its own look.
- **15b:** the grit pass: the main buildings, the small things, colours and shadows.
- **15c:** a fence for each site, with patches that show and wall levels.
- **15d:** the ground, buildings that age, and the base's history.
- **15e:** life at the base: routines, habits, moments, animals and crows, weather, and the world
  past the fence.
- **15f:** talk: lines that react to the world, two-person talks, funny lines, and secrets.
- **Checking:** the type check and the bot for the rules and the bigger base, then up to two
  screenshots. The rest is for you to look at in the game.

#### How step 15 was built

**15a: bigger buildings and a bigger base** (new file `src/art-houses.ts`).

- **Sizes** as in the table above. The base is **24 tiles a side** (was 20): the top of the range,
  since most buildings now take four tiles instead of one.
- **Each building is drawn in our own code** with its own look, following the gritty rules from
  the start: patched boards and tin, rust under the nails, grime from the ground up, junk round
  the walls. They're as wide as their tiles, and roofs, masts and stovepipes stick up above.
- **Little things that move:** sparks fly at the Workshop while someone works; at night the
  Common Room's string lights glow, the Kitchen's cooking fire glows while someone cooks, and the
  lookout's lantern glows on a manned Watchtower. People in the Training yard stay in sight (it
  has no walls).
- **Old saves:** the fence moves out by two tiles each side and everything inside moves with it,
  so the old base sits in the middle with new room all round. Gaps in the fence stay gaps on the
  new fence line. Then each building takes its new size: the ones that didn't grow (the HQ, farms,
  small things) keep their spots first, and each grown one grows right and down from where it
  stood, or any other way that fits, clearing rubble and trees under it. Only if it can't grow
  where it is does it move, to the nearest free spot. A save remembers its size now (`size`).
- **Tests:** the bot, 12 games each at the Warehouse and the Gas Station over 30 days, before and
  after: no worse (lost 0 of 24 games now, 2 of 24 before, both to an early horde at the
  Warehouse; fights held 124 of 156 now, 125 of 153 before). An old base packed tight with
  buildings side by side moved over with nothing overlapping or outside the fence; 6 of its 14
  buildings had to shift, each by a tile or two.

**15b: the grit pass** (new file `src/art-main.ts`).

- **The main buildings are drawn in our own code now,** same shapes and sizes as before, so the
  night glows still land on their doors and windows:
  - **the barn:** a gambrel roof patched with tin and a tarp, boards with the red paint flaking
    off, a boarded window, a hayloft, a double door with one leaf hanging open, hay bales, a
    pitchfork and a stovepipe. The abandoned barn past the fence is the same barn left to rot:
    bare boards, holes in the roof with the rafters showing, the door fallen in the dirt;
  - **the warehouse:** a barrel roof of mismatched sheets, skylights gone green (one smashed), a
    tarp held down with sandbags, a sagging gutter, concrete block walls streaked with rust, an old
    search mark sprayed by the door, the roller door jammed half open, a boarded window, crates,
    pallets and a drum;
  - **the gas station:** a flat tar roof with a puddle and a rusted air conditioner, the sign with
    one letter slipped crooked off its nail ("GAS FOOD") and a panel hanging, a garage bay rusted shut, a taped and half
    boarded shop window, a failing lamp post, and the pumps on their island with a rusted ice
    chest. The station across the road uses the same drawing.
  - The warehouse and the station now have a stovepipe that smokes, like the barn.
- **The small things are dirtier:** slime and a dent on the rain barrel, more holes, soot and
  spilled ash on the fire barrel, a rag snagged in the spike pit, an empty can by the fire trap,
  verdigris and a rag on the bells, and moss, a tin patch and a frayed rope on the Well.
- **Colours:** everything shares one set of muted colours (in `art-houses.ts`), and the base no
  longer needs any picture from the tileset for its buildings.
- **Shadows:** everything that stands up (buildings, trees, fences, wrecks, the scarecrow) casts
  a shadow from its foot. The sun crosses from east to west, so shadows lean left in the morning
  and right in the evening, longest at dawn and dusk, and none at night. Clouds, rain, fog and
  snow soften them. All shadows are laid down together, so where two overlap the ground doesn't
  get darker twice. Flat things (pits and fire traps) cast none.
- **Tests:** the type check, and the bot (the rules didn't change): 3 sites over 30 days, then 6
  more at the Farmstead. One Farmstead game fell to an early horde on day 11, the same rare loss
  seen before 15a; the other 8 lived to day 30.

**15c and 15d, built together: a fence for each site, the ground, aging and history** (new files
`src/art-fence.ts` and `src/history.ts`). All of it is for the look only: no rule changed.

- **A fence for each site,** drawn a tile at a time: split rails and barbed wire with the odd old
  farm gate round the Farmstead; chain-link with razor wire, the odd concrete block and a KEEP
  sign round the Warehouse; wrecked cars on their rims pushed end to end with tin between them
  round the Gas Station. A few kinds of each, mixed, so no two stretches match. Down the sides the
  fence is seen end on.
- **Gaps and mends:** an open gap shows the fence broken (a snapped post and a rail in the dirt,
  mesh trampled flat, two wrecks shoved apart). A boarded gap, or a stretch the Hollows pushed down
  and that was stood back up, shows what it was mended with: planks, a pallet, a car door, a road
  sign, a mattress or a sheet of tin. The base remembers each mend (`mends`).
- **Wall levels** (wood, scrap, concrete) aren't in the game yet, so there's nothing to show; each
  fence is drawn so a stronger level can swap in when they come.
- **A gate** in the south fence below the main building, with a board nailed to it where the
  nights survived are scratched in groups of five (30 on the board, then 15 more along the beam).
  With the Choir's bell (14.6), it hangs from the beam. Graves go outside the fence east of the
  gate (`graves`), fresh dirt for a few days, then grassed over: a cross of sticks, a plank, a
  rifle with a helmet, or a ring of stones. Everyone who falls in a fight, turns, or is caught by
  a horde on a lure gets one; those who walk out don't.
- **The ground:** the base counts where people really walk (`wear`, from their footsteps). Paths
  are drawn as real footpaths: from each door to the main building, and from the main building to
  the gate, each taking the easiest way round buildings and rubble and joining ground already
  walked, so they merge into trunks. Each shows only as worn as the footsteps counted along it
  (a route nobody uses doesn't show): packed pale dirt, a smear of boots on concrete. (A first try
  smudged every walked tile and looked random.) Unwalked ground fades a little each day. In rain they turn to mud with puddles, and in winter or snow to frozen ruts.
  Where nobody walks, a few weeds come up. Oil stains round the Workshop, the Armory, the
  Gunsmith and the pumps.
- **Litter** (`junk`): cans, paper, bottles, rags, boxes, bones. A little is dropped each day
  (one bit for every six people), and idle people pick it up now and then, so a busy base gets
  messy and a quiet one stays tidy. At most 40 bits.
- **Marks** (`marks`): blood where anything fell in a fight at the fence, red at first, drying
  brown, gone in 6 days; drag marks where the bodies were hauled out toward the fence (4 days);
  scorch where something burned (14 days).
- **Buildings age:** each remembers when it was finished (`builtAt`). For 2 days it's bare, with
  no junk round it; then the junk piles up; after 5 days a board with its name painted on it
  leans by the door (BUNKS, EAT, TOOLS, DOC, BAR, GYM, AMMO, GUNS, WOOD, RADIO). Buildings from
  older saves count as long lived in.
- **The sandbox** can now let a day or a week go by with the game's own rules, start a fight, and
  make every building new, to watch all of this happen.
- **Shadows:** the side fence pieces don't cast sun shadows (their picture is mostly ground,
  so the shadow came out as long streaks).
- **Tests:** the type check, and the bot over 30 days at each site: all three lived to day 30.
  In those games paths wore in on 60 to 110 tiles, and litter built up.

**15e: life at the base** (new files `src/life.ts` for where people go, `src/render-life.ts` for
the animals, the weather and the world past the fence). It's for the look: nobody works, eats,
sleeps or fights any differently. It's kept in memory, not in the save: after a reload everyone
just picks again.

- **A day for the people with no job:** up at 6 and loitering by the main building's door; from
  8, habits (below); **supper together at 6 pm**, sat in a ring at the Kitchen's door (the main
  building's if there's no Kitchen); **from 7:30, the fire**: round the burning fire barrel or
  pit nearest the main building, sitting or standing, or by the main building's door when no fire
  is lit; **bed at 10** as before. People with a job or on a building site keep at it, as before.
- **Habits** by day, an hour and a half to three at a time: smoking by the fence (an ember and a
  thread of smoke), reading by a door, cleaning a gun (shooters more often), sweeping round the
  main building (hard workers more often), whittling (builders and mechanics more often), cards
  for two at a crate, or just wandering. Someone with morale under 30 often goes off alone to sit
  by the fence and cry.
- **Moments:**
  - **a funeral** for each new grave: the next morning or afternoon, everyone at home who's up,
    workers too, walks out through the gate and stands round the grave with their heads bowed,
    then comes back. Four hours, there and back. (The work still counts.)
  - **a birthday:** everyone has one day in the 60-day year. At supper there's a can of peaches
    with a candle in the middle of the ring, and a line in the log.
  - **a fist fight:** at 1 pm, when the base is miserable (average morale under 40), hungry or
    thirsty, there's a chance the two unhappiest free people come to blows, with the rest in a
    ring round them, at most every three days. A line in the log says what over. It has no effect
    yet: friends and rivals come in step 25.
  - **the squad (or a scout, a lure or the feeder cut) coming home** walks in through the gate,
    and the free people go and stand inside it to meet them.
  - **a noise from somewhere close:** when gunfire or a racket starts in a zone within 6 map cells
    (a faction's fight, a nest burning, your own squad's fight, a lure), everyone up at the base
    stops and turns that way, and you hear it, faint, from that side. A big one is a car alarm.
- **Going out:** anyone going out past the fence lines up with the gate and walks through it, and
  back, instead of through the fence.
- **The lookout** on a manned Watchtower: a face going back and forth along the slit in the
  shield.
- **Animals:** four hens and a goat at the Farmstead, scratching about by the barn by day; rats
  dashing along the foot of the main building when there's plenty of food (bolder after dark,
  more with litter about); a stray cat from day 3 that naps, walks about, and sits by the fire
  after dark.
- **Crows** sit along the north fence by day, more in autumn and winter. When Hollows come near
  (a crowd gathering for tonight's attack, from a little after dusk, or a horde within 1.5 map
  cells) they all fly up at once and stay away till the next day, and the cat hides. A warning,
  for anyone who's looking, even without a lookout.
- **Weather you can see:** the Shelter's washing and tarp flap in the wind (most in a storm),
  puddles lie in low spots while it rains with rings from the rain, snow piles against the fence
  while it snows (deeper each day it keeps on), breath steams in the cold, and leaves blow through
  in autumn.
- **The world past the fence, only what's really there:**
  - **Hollows on the road** to the west: up to three while the city's streets have wanderers
    (one for every 45 or so), and many more while a horde is passing within 2 map cells;
  - **tonight's attack gathering:** from a little after dusk, the Hollows coming tonight stand in
    the trees off each side they'll come from, more as the hour nears (up to 10 a side);
  - **smoke on the horizon** from each faction's home within 6 map cells while people live there,
    with a glow after dark, and a big dark column from a wildfire in the woods; the plant's cold
    light on the horizon at night while it runs.
- **Not done:** night owls staying up late (it would change who's awake for a night attack, so
  it waits for step 25), the dog by the gate (step 25), lingering puddles after the rain stops
  (the game doesn't remember yesterday's weather).
- **The sandbox:** running the clock now runs the game's own rules on the page's copy, so people
  go about their day; the test base leaves four people free. New buttons set off each moment: a
  funeral, a birthday, a fist fight, the squad home, a far gunshot, and Hollows coming tonight.
- **Tests:** the type check; in the page, a day's plans checked by hand (habits by day, everyone
  at supper and the fire, nobody left with a plan in bed, the funeral walking out through the
  gate, a fight with a ring, people meeting a scout at the gate); and the bot over 30 days at
  each site, twice: all lived to day 30, and the 30 days still run in under a second. (No fist
  fights in bot games: the bot keeps everyone fed and cheerful.)

**15f: talk** (new file `src/talk.ts`). It's for the look, apart from the stashes, which are
real goods.

- **Who talks:** anyone up and about outside (at a habit, supper, the fire, a moment) or on night
  watch. A line goes up in a small bubble over their head, drawn on top so it reads at night, and
  stays long enough to read at normal speed. Someone indoors isn't seen talking.
- **How often:** after each line or talk, a wait of 1.5 to 4 game hours: about 3 to 6 bubbles a day.
- **What comes first:** what's really happening. A death in the last day and a half, the funeral,
  a fist fight, meeting the squad, a birthday, a noise nearby (saying which way it came from),
  short food or water, a moonless night, someone here hearing the Hum (or the one who hears it),
  a horde within 2.5 map cells, the crows going up, the plant's lights at night, a faction you met
  gone, winter, heat, rain, fog, snow, a fight at the fence last night, the squad out, the Choir's
  bells, the wildfire, the base gone quiet, and the speaker being miserable, hurt or bitten.
  Caught up in a funeral, a fight or meeting the squad, people only talk about that.
- **Small talk** when nothing's happening: about what they're doing (smoking, reading, cleaning a
  gun, sweeping, whittling, cards, supper, the fire, crying, night watch), who they are (one or two
  lines for each trait), and dark jokes, some only at one site.
- **Two people talking:** a third of small talk, when two are within 3 tiles (or across the cards):
  a few lines back and forth, one after the other. Some only come when food is short, someone has
  died, someone hears the Hum, at night, or in winter.
- **Never too often:** a line waits 3 days before it can come again, and a topic 12 hours.
- **Rare lines,** once a game each, from day 3: six story clues about the Hum (6% each time
  someone speaks, while any are left), and three oddities that only one survivor in a hundred has
  in them (fixed by the game and the person).
- **Secrets and stashes:** from day 4, with no stash waiting, a 5% chance someone lets slip where
  something was hidden, at a zone on this game's map that no faction holds: whiskey at the Outdoor
  Store (everyone's mood up 8), shells under a swing on Maple Row (20 ammo), a chest of tins at the
  Diner (30 food), the shop teacher's tools at the High School (30 materials), shells in a motel
  toilet tank (15 ammo), and a crawlspace at the Hardware Store (20 materials, 15 wood). A red
  cross marks the zone on the map, its panel and the Journal say what's there, and a squad or a
  scout coming home from that zone brings it. Each secret comes once a game.
- **The Journal** has a new part, "Overheard at the base": the best lines (the jokes marked best,
  the talks, clues, oddities and secrets) the first time they're heard, and each stash found. The
  last 40 are kept.
- **Saved:** lines that came once and lines already in the Journal (`said`), the Journal's lines
  (`overheard`) and the stash waiting (`stash`). The rest is kept in memory only.
- **Not done:** friends and rivals talking differently (step 25), the Creed in how people talk
  (step 23), lines about fight night at the quarry (step 18) and about dark acts (step 23). Talk
  doesn't go in the log, so it never crowds out the news.
- **The sandbox:** buttons to make someone talk, two talk at supper, and someone let slip a secret.
- **Tests:** the type check, and the bot over 30 days at each site: all lived to day 30, and 30
  days still run in about a second. Each game heard 11 to 13 lines worth keeping, and a stash came
  up around day 10. Over 5 days, people said 1 to 6 lines a day.

### 14.8 Your people become a faction (step 16)

The factions are groups with a leader, a name and a reputation. So are you.

**You make your leader at the start.** Before picking where to hold out (section 2), you make
your own character: a name, a look (from the same parts as every survivor, section 8.1) and one
of the six skills. They start with the crew, marked as the leader everywhere.

- **The leader is a real survivor.** They eat, sleep, get hurt, can hear the Hum (14.5) and can
  die. They can work, go on trips and fight.
- **Some things go better with the leader there:** a first meeting or talks with a faction, the
  Pit (14.10), a deal with the Ledger. Leaders trust leaders. That's the risk: where your leader
  is most useful is out there.
- **The leader's skill gives the whole group a small lean** (to tune when built):

| Leader's skill | The group |
|---|---|
| **Builder** | builds and repairs a little faster |
| **Farmer** | makes food go a little further |
| **Medic** | heals faster; Mercy Ward and the Choir like you a little more |
| **Shooter** | is braver in fights; the Tollmen respect you more |
| **Scout** | is safer on trips, and better at sneaking (stealing the pot, 14.10) |
| **Mechanic** | repairs faster; the Grid like you a little more |

**If the leader dies:**
- the whole base takes a big morale hit, bigger than any other death, and it lasts for days;
- **you pick the next leader** from your people, and the group's lean changes with their skill.
  Your best fighter makes the base tougher but worse at talks, and a medic the other way round;
- **others test a new leader:** a faction that was waiting raids you, a toll goes up, a deal is
  asked for again;
- it's only **game over when nobody is left** (section 9).

**Your name and banner.** You name your group and pick its colour at the start. The factions'
news uses it ("The Tollmen raided the Riverside Crew last night"), and it flies over your gate
(14.7).

**The factions treat you as one of them,** by the same rules they use on each other:
- they talk about you on the radio and in rumours like any faction;
- as you grow they see you as a **rival**: a big base is a threat and a prize, and zones you
  claim can be taken back by force;
- you can take theirs too: their claimed zones, and in the end their home (section 7.5);
- their wars pull you in: allies ask for help, and your friends' enemies become yours.

**Built (step 16).** What went in, and the numbers:

- **The start screen.** Before choosing where to hold out you make your leader: a name, a look (9
  parts, each with ◀ ▶, or 🎲 for a random look, drawn as you change it) and one of the six skills.
  Then your group: a name (typed, or 🎲 for another) and a flag, one of 8 colours and one of 9
  symbols (plain, star, skull, crow, sun, tree, cross, eye, heart). Your leader takes the place of
  the crew member with the same skill (or the last one), so the crew is the same size as before.
- **The flag** flies on a pole by the gate, waving with the wind, and shows next to your name at
  the top of Contacts.
- **The leader** has a ★ in every list and a line on their card. They can't be sent as a spy.
  The old trait called Leader is now **Natural leader**, so the two aren't mixed up.
- **The lean**, while they lead:

| Leader's skill | The group |
|---|---|
| Builder | builds and clears 10% faster, mends 10% faster |
| Farmer | eats 8% less |
| Medic | heals 20% faster; Mercy Ward and the Choir +5 |
| Shooter | a third less panic in fights; the Tollmen +5 |
| Scout | ambushes on trips hurt a third less |
| Mechanic | mends 20% faster; the Grid +5 |

  The +5 goes when that leader does: the factions who valued them feel it.
- **Talks:** at a first meeting or peace talks with the leader at the base (not on a trip),
  the goodwill goes half as far again. The panel says who will do the talking.
- **In a fight:** your leader in the squad (still standing) halves anyone else's chance to panic,
  like a Natural leader.
- **When the leader is gone** (dead, walked off to the Hum, left): everyone loses 15 morale at
  once, and mourns for 4 days (-15 on where morale is heading). You pick the next leader from
  everyone left, the most experienced first, each with the lean they'd bring. People at the base
  talk about it ("I keep turning round to ask Marlow what to do.").
- **The factions test a new leader:** for 3 days the Tollmen's toll is half as big again and comes
  early; and half the time the worst-minded faction that's Wary or Hostile (never Mercy Ward)
  raids that night "to see what the new leader is made of".
- **Rivals:** the Tollmen, the Grid and the Choir see you as a rival once you have 80% of their
  people, or 3 claimed zones. A rival they don't like (Neutral or Wary) slowly grows warier of
  you (1 a day, but never past -40: being big alone doesn't make an enemy). Hostile factions, or
  Wary ones who see you as a rival, can walk into a zone you claimed near their home (8% a day
  times how keen they are on fights): your claims have nobody guarding them. Take it back by force.
- **Your name in the news:** raids, zones taken and word on the road use your group's name ("The
  Tollmen raided the Ash Hill Few in the night").
- **Old saves** are named after their site ("the Farmstead Crew", red star) and ask you to pick a
  leader when they load. Nobody tests that first one.
- **Sandbox:** New flag, Lose the leader (the most experienced takes over, and people talk about
  it at supper) and Group talk.

**First test** (the bot, 4 games × 3 sites × 40 days): none lost. The leader died in 4 of 12
games and play went on. The bot never meets factions or claims zones, so those were tested
directly: a first meeting gave +33 goodwill with the leader home, +22 with them away; the leader's
death took morale from 65 to 50 with 4 days of mourning; the Tollmen's test raid took 10 food;
and a Wary rival Tollmen and Grid took 7 of 14 claimed zones over 60 days, the first on day 4.

**Still to come from this section:** zones claimed by force from the factions' homes (section 7.5),
and the Pit and Ledger deals that go better with your leader there (steps 18 and 19).

### 14.9 A bigger map, found as you go (step 17)

The city map today fits on one screen, and you can see every place from day one. The new one is
**about twice as big**, and you find it as you go.

**What's new.** The river already runs across the middle of Kestrel Falls (section 3). The new
map keeps the town and adds **the north**: the land past the river and beyond, with woods, hills,
the quarry, the dam, the radio mast and the road north. Plus outskirts round the town.

**Crossing the river:**
- **only the highway bridge still stands** (the Tollmen blew the others, 14.10). It's the only
  way across for carts and vehicles (14.16), and it's theirs;
- **on foot** there are other ways: the twisted girders of the rail bridge, or the weir when the
  river is low. Slower and riskier, and closed in a flood (14.3).

**Fog of war:**
- at the start you only know what you can see from your fence, plus what stands out on the
  skyline: the plant's chimney, the church steeple, the hospital, the radio mast far to the
  north;
- the rest is dark. It fills in as you go: trips light up the roads they take and the zones
  beside them, scouts see further, the Watchtower sees round the base;
- other ways to learn the map: story notes with sketched maps, strangers who tell you where they
  came from, a faction that trusts you shows you its part of town, and the Ledger sell maps
  (14.11);
- what you've seen stays on the map, but **it can be out of date**: a zone scouted a week ago
  shows what was there a week ago.

**Moving round the map on a phone:** drag with a finger to move, and pinch to zoom, like a phone
map app. Zoomed out you see the big picture, and zoomed in you can tap a place. It has to feel
smooth.

**Places worth finding,** one of each, mostly in the north. Each holds gear, a story clue or a
choice:

| Place | What's there |
|---|---|
| **The quarry** | The Tollmen's old workplace, their explosives store, and the Pit (14.10). |
| **The crashed army helicopter** | Army gear, and a radio log from the first week: orders about the north (the Guard, 14.12). |
| **The army checkpoint** | On the north road. Where the Guard hold the line (14.12). |
| **The dam** | Upriver. Whoever holds it controls the river: open it and flood the low town (zones and homes by the river), or hold the water low so people can cross on foot. |
| **The radio station** | Where the North Light broadcast is sent on from. The way to that ending (section 9). |
| **The sleep clinic** | The Kestrel Mercy Sleep Clinic from the old flyer: patient files from before the Hum, the first people who couldn't sleep. |

**A world already in motion:**
- **the factions don't all start on day one.** Each game, some have been around for months
  (bigger, dug in, with old feuds), some are new and small, and some only form later: a split
  (14.12), survivors starting over (14.12), or a camp that grows (14.14);
- homes with a story stay put (the Choir at the church, Mercy Ward at the hospital, the Tollmen
  at the bridge), but newer groups settle wherever they can hold;
- the lootable zones are shuffled a little each game, so the map is never learned by heart.

**Life on the map.** Only where you've seen (the fog hides the rest), and only what's really
there:
- **Things moving:** faction patrols and supply runs as small figures on the roads, wanderers
  and traders (14.14), and **hordes drifting** like a dark smudge along a road, so you can watch
  one coming.
- **Signs of people:** smoke from faction homes and camps by day, their lights at night, the
  plant's glow (14.5), the church bell, fires burning after a raid.
- **Birds:** flocks rise from zones where something is moving. Hollows or people? You only know
  once you scout.
- **The map remembers what happened:** a zone that burned stays black, a fallen faction's home
  goes dark, barricades go up and come down after wars.
- **Seasons:** a green summer, a brown autumn, a white winter, and the river high and brown in a
  spring flood.

**Build in parts:**
- **17a:** the bigger map, the north and the river crossings, drag and pinch.
- **17b:** fog of war and the ways to learn the map.
- **17c:** places worth finding, and factions that started before you.
- **17d:** life on the map.

**To decide when built:** how much is shuffled each game, and how far the north goes.

**Built (step 17a).** What went in, and the numbers:

- **The map is 16 × 20 cells** (it was 12 × 12): the old town keeps its place, with 7 rows of
  the north added above it, 2 columns of outskirts on each side and 1 row to the south. Old saves
  keep every position as it was.
- **The north:** woods, hills with the radio mast on the highest (far up the mast road, still "too
  far, for now"), the river bending north-west up to the **dam** and its lake, and the **quarry**
  pit on the north bank, with the old railway running to it. The quarry and the dam are drawn
  but can't be visited yet (17c).
- **Six new places,** each with its own fight map, gear and a note:

| Place | Where | Danger | Claimed, it sends |
|---|---|---|---|
| **Lake Cabins** | by the lake above the dam | 2 | 4 food, 6 materials, 8 wood |
| **Truck Stop** | on the highway north | 2 | 10 food, 4 ammo, 4 water |
| **Hollins Farm** | on the north fields | 2 | 26 food |
| **Trailer Park** | west edge of town | 1 | 8 food, 8 materials |
| **Scrapyard** | east of the highway | 2 | 30 materials |
| **Feed Store** | out on the county road | 1 | 10 food, 10 materials |

  The notes tell of the dam keeper walking up to the mast at night, soldiers in masks at the army
  checkpoint, cattle facing the hill, the night the quarry men blew the bridges, which way to
  cross ("better the weir at low water"), and lime delivered to the sleep clinic.
- **Crossing the river:** a trip to the other bank goes round by the best way across that's open,
  and the panel says which. The bridges on the side streets are drawn blown.

| Way across | Who | Open | Costs |
|---|---|---|---|
| **The highway bridge** | everyone, and the Hollows | unless the Tollmen are Hostile to you | nothing extra |
| **The rail bridge girders** | your people only (the Hollows can't climb) | always | 1.5 hours; 12% a trip that someone slips (3 to 6 injury) |
| **The weir** | your people and the Hollows | not when the river is high: the first week of spring, and while it rains or storms | 1 hour |

  Coming home over the girders or the weir, a squad has a 12% chance of losing a bag to the
  river (a third of what it carried most of). With the Tollmen shut, a red bar crosses their
  bridge on the map and the Journal says so; a high river shows on the weir.
- **Hordes** cross only by the bridge or a low weir, and walk round to them, so a horde from the
  north takes a night or more longer to reach the south bank. They walk in from the new map
  edges. The radio's line for a horde bends through the way it will cross.
- **On the map:** drag to move, pinch or the mouse wheel to zoom, from the whole map on screen to
  a few blocks. It opens on the town, about as big as the old map was. Zoomed out, the status
  lines go first, then the names (a tapped place always keeps its own). The girders, weir and
  blown bridges are labelled when zoomed in. A trip's path bends through its crossing.

**First test** (the bot, 2 games × 3 sites × 40 days): none lost, no errors, 0 to 2 horde
attacks a game. Trip times from the Farmstead: the Motel 12 hours by the girders, the Sawmill 9
by the weir, the Truck Stop and Lake Cabins 17. With the Tollmen Hostile and rain falling,
everything over the river goes by the girders (the Sawmill: 13 hours). Hordes sent from the
north at each site always crossed by the bridge or the weir and reached the base in 2 to 5 days.

**Built (step 17b).** The fog of war:

- **What you know at the start:** what you can see from your fence (3.2 cells round the base, 4.6
  with someone up the Watchtower), and the skyline: the church steeple, the hospital, the plant's
  cooling tower and the radio mast always show, as places you haven't scouted. Everything else is
  dark. From the Farmstead that's Maple Row and the Outdoor Store; from the Warehouse the Hardware
  Store and the Mall; from the Gas Station the Mall, the Scrapyard and the Tollmen's bridge.
- **How it fills in:** a trip lights the road as it walks (1.1 cells either side, a scout 1.7) and
  the place it went to; sketched maps on the back of eight of the notes show a far place (the Truck
  Stop, Lake Cabins, Hollins Farm, the Sawmill, the Motel); a newcomer tells you the way they came
  (6 times in 10: one of the nearest places you haven't seen); someone who lets slip a stash tells
  you the way; and a faction that turns Friendly shows you its home and the zones it holds, once.
  Places in the fog aren't on the map and can't be tapped.
- **Out of date:** the map shows each place as you last saw it (who held it, how many Hollows, a
  nest) unless it's in sight of the base or a trip right now, and the panel says how long ago that
  was. Send people to claim a place the Hollows have come back to, or someone has moved into, and
  they come straight back with the boards and the news.
- **Old saves:** the old 12 × 12 town is known, as it was when the save was made; the north and the
  outskirts are in the fog.
- **The sandbox** has a City map view, a Fog button (a new game's fog, or the whole map) and a trip
  out that lights up the map as it goes.

**First test** (the bot, 30 days at the Farmstead): no errors; 9 places came onto the map from
newcomers and a stash, none twice.

**Built (step 17c).** Places worth finding, and a world already in motion:

| Place | Where | Danger | Claimed, it sends | And |
|---|---|---|---|---|
| **Crashed Helicopter** | the woods north of the fields | 3 | 4 ammo, 8 materials | army gear turns up 4 times as often |
| **Army Checkpoint** | across the highway north | 3 | 10 ammo | army gear 3 times as often |
| **The Dam** | above the river bend | 2 | 6 materials, 10 water | you hold the river |
| **Sleep Clinic** | off the north road | 2 | 6 materials, 4 food | medicine: the Clinic works twice as fast |
| **Radio Station** | on the hill, at the foot of the mast | 3 | 8 materials | your Radio Tower finds people 1.5 times as fast |

- **Each has its own fight map** (the wreck in the trees, the guard post and supply tent with
  trucks across the road, the keeper's house and turbine hall, the long clinic, the transmitter
  house and the fenced foot of the mast) and a note: the helicopter's radio log (the ones walking
  north are not to be stopped), the orders at the checkpoint (the soldiers who stayed call
  themselves the Guard), the dam keeper's log, two from the clinic (four hundred files, and the
  lime), and the transmitter room (North Light comes in on a tape over the dead north line, and the
  mast hums one low note between messages). Six notes now sketch the way to one of these places.
- **The dam:** once you hold it, **hold the water low** (the weir can be walked whatever the
  weather) or **open the sluices**: the low town (within a cell of the river) floods for three
  days, 70% of the Hollows there and in any horde on the low ground are swept away, the factions
  living by the river (the Tollmen on their bridge) lose 40% of their food and materials and like
  you 25 less, and the roads hear of it. The lake takes 14 days to fill again. The quarry is left
  for step 18.
- **Factions that started before you:** each game, each faction is old (35%: dug in for months,
  a third more people, half as much again put by, 6 more beds, the scrap round home picked over),
  settled (35%) or new (30%: two thirds the people, a little over half the stores). Their panel
  says which. Old saves keep the factions as they were.
- **Picked over:** each game a quarter of the places (never the Corner Store) were gone through
  before you came: half their crates and shelves are empty, which ones changes each game, and the
  panel says so once it's scouted.

**First test** (the bot, 40 days at each site): no errors, none lost. The five new fight maps,
60 seeds each: every Hollow and crate reachable.

**Built (step 17d).** Life on the map, only where you've seen and only what's really there:

- **Signs of people:** by day, smoke over each faction's home while they have wood, and over your
  base while a Fire Barrel or Kitchen burns (none when you've gone quiet); at night, their lights
  and yours. The Choir ring their bells at dusk and dawn: rings spread from the steeple. Gunfire
  in a place leaves smoke over it while the noise lasts.
- **Things moving:** by day the factions' patrols, two figures in their colour, walk out to each
  place they hold and back. Hordes you know of were already drawn (step 12c).
- **Birds:** now and then a flock rises from a place with Hollows or people in it (not one you
  hold). Which, you only learn by scouting.
- **The map remembers:** a place where a nest was burned stays black for 40 days, fading; after a
  wildfire the woods stay black for 30. Places held by a faction have barricades at the corners,
  as you last saw them. A fallen faction's home goes dark.
- **Seasons and the dark:** a green summer, a brown autumn, a white winter; at night the whole map
  goes dark so the lights show; the river runs high and brown in the spring melt and the rain,
  wider still with the sluices open, with flotsam drifting down.

**Test:** the bot as before; looked at in the sandbox's City map after a week.

### 14.10 The quarry crew and the Pit (step 18)

**Who the Tollmen really are.** Not just raiders: they're the crew from the Kestrel quarry, up
the river on the north bank. Blasters, drillers and truck drivers who worked the rock together
for years.

- **What they did:** in the first week, when the hordes came down from the north, the crew took
  the quarry's explosives and **blew the bridges**. The town lived because of it, and nobody ever
  thanked them.
- **They kept the one bridge left standing,** the highway bridge, and made it their home. The
  toll ("five cans a head", as an old note complains) is how they eat, and how they see it: the
  town owes them.
- **Their code comes from the mine:**
  - the crew sticks together;
  - nobody gets left behind in the dark: they go back for their own, alive or dead;
  - your word is binding, and a deal with the Tollmen is kept by both sides;
  - arguments are settled **in the Pit**, the old blasting pit at the quarry: one on one, and
    whoever wins is right;
  - they despise weakness, but respect anyone who stands up to them, even an enemy.
- **Tough, proud and touchy, but not cruel.** They raid when they're hungry and charge whoever
  crosses, but they don't torture and they don't lie.
- **Explosives:** nobody else has any. Friends can buy charges for traps, for clearing rubble, or
  to blow a wall in a fight.
- **In the game:** their description, first meeting and stranger with a past get the new story,
  and a story note or two tell of the night the bridges went. The five-cans note and "Stay off
  the highway bridge" stay as they are.

**The Pit: challenge their champion.**
- Send one of your people, or your leader (14.8), to the quarry to fight the Tollmen's
  champion, one on one. **No guns in the Pit.**
- **A real fight,** short and dangerous: skill, gear, injuries, morale and experience all count.
  It stops when one can't stand, but a bad beating can still kill. You think twice before
  sending someone you care about.
- **Win:** no toll on the bridge for a while, the Tollmen like you a lot more, and one or two may
  ask to join you.
- **Lose:** your fighter comes home hurt, if they come home, and the Tollmen think less of you.
- **Settle a war in the Pit:** when the Tollmen are about to attack you, or you them, either side
  can call the Pit instead. Each sends a fighter, the winner gets their way (the toll dropped, a
  zone handed over, a debt forgiven), and nobody else dies. The Tollmen always accept: refusing
  would shame them.
- **Climb the ranks:** beat their champion more than once and you're a legend to them. Beat
  their **boss** and the crew may follow you: some join you, or they stay your allies for good.

**The Pit Games.** Once a season the Tollmen send word to everyone: *"Fight night at the
quarry."*
- **Entry fees:** every faction can enter, and you can too. Each fee is set by how the Tollmen
  feel about that group, with some luck in it: friends pay little, enemies a lot, and anyone they
  really hate is turned away. Paid in food, ammo or materials from real stores.
- **Everyone sends their best:** each faction picks its toughest real person (a Grid mechanic
  with a wrench, a Choir zealot, Mercy Ward's biggest orderly) with a few companions. You pick
  yours.
- **Round by round,** the winner goes on, each fight decided like a Pit challenge.
- **The winner takes the pot,** minus a quarter the Tollmen keep for hosting.
- **Betting:** even without a fighter in it, you can bet on a fight.
- **The truce:** nobody fights outside the Pit on fight night. Enemies stand side by side to
  watch, and whoever breaks the truce has everyone there against them.
- **It moves the world:** a faction that wins gets richer and prouder; one whose best fighter is
  killed or badly hurt is weaker for a while. It all happens without you too, and you hear it in
  the news.
- **Dirty tricks:** a fighter can be drugged or bribed to lose, and the factions try it too.
  Catch a cheat and the Tollmen owe you. Get caught cheating and they never forgive it.

**Stealing the pot.** While the fights are on, all the entry fees sit in the Tollmen's store, and
everyone's eyes are on the Pit.
- **Quietly:** send one or two of your people. Whether they're seen depends on:
  - who you send (a Scout is best);
  - when they move (the loudest moment, a big fight or a knockout, covers them best);
  - how much they take (a little might never be missed; all of it almost always is);
  - how many guards the Tollmen left on the store (different every time).
- **Away clean:** nobody knows. The Tollmen may blame another faction and go after the wrong one,
  sometimes starting a war that has nothing to do with you.
- **Caught:** your people are dragged into the Pit, beaten or killed, the Tollmen become your
  enemy, and every faction there saw it: your name falls everywhere at once (14b).
- **A distraction first:** start a fight between two other factions, set a fire, or lure Hollows
  toward the quarry. That last one is risky: everyone's there, your people included.
- **An open raid:** possible, but close to suicide. The best fighters of every faction are there
  with their companions, and for once they'd all turn on you together. Only for a very strong
  group, or one with a faction on its side.
- **Others try it too.** Catch a faction stealing and the Tollmen owe you a big favour.

**Build in parts:**
- **18a:** the quarry crew's story in the game (texts, notes, looks), the quarry on the map, and
  explosives to buy.
- **18b:** the Pit: a one-on-one fight, challenging the champion, and settling a war in the Pit.
- **18c:** the Pit Games: fees, the factions' fighters, rounds, the pot, betting, the truce and
  cheating.
- **18d:** stealing the pot: sneaking, distractions, the raid, and the blame landing on others.

**Built (step 18a).**
- **The story in the game:** the Tollmen's description, first meeting, a new clue (a quarry truck
  of drill rods, a boom up the river) and their defector (a driller who was on the bridges that
  night) all tell who they are. Two notes at the quarry: the **blasting log** (which bridge, how
  much, and that whatever walked down the north road stopped at the water) and the **Pit's rules**
  chalked on the blasting shed door.
- **Kestrel Quarry** is a place on the map (danger 2, 12 materials a day once claimed: the best
  on the map), with its own fight map: the blasting shed, the crew's hut, their trucks and the
  fenced Pit below. The crew hold it from the start with 3 of their people (old saves too), so it
  can be fought over like any held place.
- **Quarry charges:** the Tollmen sell them to friends (Friendly or Allied) for 20 food and 10
  materials each, up to 6 carried. They go with every squad and into fights at your fence: 💥 in
  the fight bar, tap a spot, and one of yours sets it (1.5 s) and lights a 4 s fuse. It hits
  everything within 2.4 tiles (160 at the middle, less further out; your own people too, a little
  less), blows open walls within 1.3 tiles (never at your own base) and is heard far and wide.
  Unused charges come home with whoever is left.

**Built (step 18b).** The Pit, from the Tollmen's panel (🪨 The Pit) once you've met them:
- **Who goes:** anyone at the base who isn't bitten and can stand. What counts: health left
  (injuries come in with them), what's in their hand, body and head armour, build, rank (each
  rank lands and dodges more), morale (low morale lands less), and traits (tough, quick, brave,
  lucky, clumsy). No guns.
- **The bout** is fought blow by blow and told in the panel: rounds of blows and misses, someone
  going down and getting up again (brave ones more often), until one can't stand. A bad last
  blow (far below zero) kills 30% of the time, otherwise 3%. Odds against the champion, from
  tests: a rookie with a pipe 5%, an average fighter 18%, a veteran with a machete and armour
  92%; the same veteran against the boss 66%.
- **Win:** no toll for 14 days, the crew like you 18 more, and 45% of the time one of them asks
  to join (no hard feelings: they follow a winner). Beat the champion twice and you're a legend
  (10 more), and the boss will face you. Beat the boss: the crew are Allied for good and never
  ask a toll again, and one of them joins.
- **Lose:** your fighter comes home badly hurt (or the crew carry them home dead: nobody is left
  in the dark), and the crew like you 8 less. Either way, the crew wait 3 days before the next
  challenge, and the winner gains experience and morale.
- **Settle it in the Pit:** a toll demand has a third answer: fight for it. Win and the toll is
  dropped; lose and you pay it (or can't, and they're angry). When the crew are **Hostile**, the
  Pit is how to end the war: win and they keep their word (Wary, the raids stop). They always
  accept.
- A champion killed in the Pit is buried by the shed, and the crew put up a new one.

**Built (step 18c).** Fight night at the quarry, on day 10 of every season:
- **The word goes out** that morning, in the news. Each faction enters if it can spare the fee
  (food, from its real stores): about 30, less for the crew's friends, more for their enemies,
  with some luck in it; one the crew really hate (Mercy Ward) is turned away more often than not.
  Your fee goes by how the crew feel about you: Allied 10, Friendly 20, Neutral 35, Wary 60;
  Hostile, or ever caught cheating, and you're turned away.
- **The fighters:** the crew's champion; a Choir zealot who keeps getting up; Mercy Ward's biggest
  orderly; a Grid lineman with a wrench and a hard hat; each a little different every time, a
  little better from a big faction. Yours is whoever you pick (as in the Pit).
- **Round by round** (a bye for an odd one out), each bout fought as in the Pit. The winner takes
  the pot less a quarter for the crew. Fighters can die: a faction loses one of its people, the
  crew put up a new champion, and yours is buried at home. Yours comes home with bruises for every
  bout and experience.
- **Betting** 10 or 30 food on who wins the night, at odds from what everyone's saying (300
  imagined nights), less a little for the house. The panel shows each fighter's chance.
- **Dirty tricks:** you can drug one fighter's water (they fight at two thirds); 30% the crew catch
  you: thrown out, the Tollmen Hostile for good and never let in the Pit again. Factions try it
  too (15% a night): half the time the crew catch them, more often if your fighter is there and
  your people spot it (then the crew owe you: 15 more), and the cheats are thrown out.
- **The truce:** on fight night no faction raids you and no faction starts a fight over a place.
- **It happens without you:** the fights start at 9 in the evening whether you go or not (or
  when you tap "Watch the fights"), and the news tells who won, who took the pot and who didn't
  walk out. In the bot's 40 days: three fight nights, won by the Grid, the Tollmen and Mercy Ward.

**Built (step 18d).** On the fight night panel, **the crew's store**:
- **Quietly:** pick one or two (not your fighter), when they move (as the first bout starts, or
  in the roar of a knockout: better) and how much (a little, half, all of it). The panel says
  how many of the crew are on the store (1 to 4, different every night) and whether the chance
  of being seen is small, real, high or very high. Each guard has a 22% chance to see them; a
  scout is best (all scouts ×0.55), two are seen more easily (×1.25), the loud moment ×0.7, a
  little ×0.5 and all ×1.35. Tests: a little at the loud moment is seen about 1 in 6 times; all of
  it as the first bout starts about 3 in 5.
- **A distraction first:** a fire among the trucks (3 wood, ×0.6), a brawl between two factions
  (×0.5), or Hollows lured up the quarry road (×0.35, but fight night ends in chaos after a round
  or two: nobody wins, the factions may each lose someone, your fighter and your thieves are hurt
  and may be pulled down, and 8 Hollows stay in the quarry).
- **Away clean:** they come home with their share of the pot. A little is usually never missed
  (75%); half or all always is, and the crew blame a faction that was there. The next morning
  they go after them: a fight over a place that faction holds, or the crew take a quarter of their
  food "that was owed".
- **Caught:** dragged into the Pit in front of everyone: each has a 40% chance not to come home,
  the rest come back badly hurt; the Tollmen become your enemies and every faction there likes you
  20 less.
- **An open raid** (6 or more fit to go): everyone you can send, against the best fighters of
  every faction and their companions. Rarely more than a 1 in 3 chance, better in the chaos of
  the Hollows; win or lose people die, every faction there likes you 30 less, and the Tollmen are
  enemies.
- **Others try it too** (10% a night): if your people are there, 35% they catch them and the
  Tollmen owe you a big favour (25 more, and 20 ammo); otherwise the crew catch them half the
  time, or part of the pot is simply gone.

### 14.11 A fifth faction: the Ledger (step 19)

The four groups so far are a quarry crew (the Tollmen), a cult (the Choir), doctors (Mercy Ward)
and workers (the Grid). Nobody yet rules by **money**: a rich, organised group that trades, taxes,
lends and keeps people in debt. The Ledger are that group, built our own way and tied into the
story of the Hum.

**Who they are.** Kestrel Falls' old town council, the manager of the Kestrel Savings & Loan,
the shop owners round the square and the guards they hire. They walled off the **Town Square**
(the Town Hall, the bank, and the shops round it, a new home zone north of the middle of town).
They keep the town's books: who owes what, to whom. "Everybody pays in the end."

- **The biggest group, and the richest,** but they farm and scavenge little. They live on trade:
  a cut of every deal made on their market days, interest on their loans, and the debts they
  collect.
- **Scrip:** they pay their workers and guards in paper notes stamped with the Town Hall seal,
  good for a meal at their storehouse. A note is only worth what the storehouse holds. When the
  food runs low, nobody wants their notes: their workers drift off, their guards stop showing
  up, and people defect (to you, too).
- **Their weakness:** they need the roads. Hordes on the roads, a war or a long winter means no
  market, and no market means no money.

**How they fit with the others** (by the same rules: real people and supplies, wars, the Hum, the
Hollows):

| With | How they feel | Why |
|---|---|---|
| **The Tollmen** | Rivals | Both live off the travellers: the Tollmen tax the road, the Ledger tax the market. |
| **The Choir** | Wary | The Choir give food away. That's bad for prices. |
| **Mercy Ward** | Friendly | The bank has paid the hospital's bills for years. They sell Mercy Ward what it needs. |
| **The Grid** | Allies | The Ledger fund the plant restart. A lit town is a busy market, and power can be sold. |

- **Likes:** trading with them, paying debts on time, quiet roads, clearing zones on the market
  roads.
- **Hates:** unpaid debts, raids on traders and caravans, giving things away for free.
- **People who hear the Hum:** the Ledger **sell** them to Mercy Ward for medicine. Business is
  business.

**The story they carry.** The bank's books show who paid for things before the outbreak. Their
truth note (once they trust you) ties two old ones together: the money that paid the hospital
for the list of names (Mercy Ward's second note) and the money that pays the power bill on the
dead north line (the Grid's note) came from **the same account**, a company up north with a
name the player has heard before on the radio. Nobody at the bank ever met anyone from it. The
mystery stays open: real, a trap, or something stranger.

**Meeting them.** Clues first, as with the others:
- a price board painted on a wall: "FOOD 3 NOTES · AMMO 5 NOTES · TOWN SQUARE, MARKET EVERY
  THIRD DAY";
- a paper note in a dead man's pocket, stamped with the Town Hall seal: "GOOD FOR ONE MEAL";
- a handcart of tins going down the road, with two armed guards in grey armbands.

Then a trader comes by with two hired guards: "We're the Ledger. We keep the books at the Town
Hall. Market's every third day. Come and trade, come and borrow." You can **take their notes for
a little food** (they like you, and you're on their books) or **send them off**.

**What they do with you** (each needs a part of its own):
- **Market days**, every third day at the Town Square: the best prices in town, and the other
  factions trade there too, so the Ledger's cut comes from real deals between real stocks. Send
  someone (a short trip) to trade, or trade from Contacts on market days.
- **Loans:** borrow food, ammo or materials now, and pay back a quarter more within 10 days.
  Late, and collectors come to the gate: they take it from your stores, or take a person to work
  it off at the Town Hall for a few days (they come back, tired and unhappy).
- **Hired guards:** pay food or ammo to take one or two of their guards on a trip. They're real
  people from the Ledger's count: if they die, you owe the Ledger for them.
- **The Charter:** pay a small share of your food each week and you're "under the Charter": their
  guards come when a horde hits your base, and the Tollmen leave Charter bases alone. Leaving the
  Charter is allowed, but they remember. They never force it on you, unlike the Tollmen's tolls.
- **As enemies:** no market, debts called in at once, and collectors who come armed.

**For the other systems:**
- a **defector** (a clerk sick of collecting from starving people) and a **stranger with a past**
  (14.6): a bank clerk who ran with the old account books. Keep them and you learn who owes the
  Ledger (leverage) and the truth note early; the Ledger send collectors for the books. Hand
  them back and your debts are forgiven. They come when the scrip crashes.
- **spies** (14.6): the Ledger buy information from anyone, about anyone. They're the easiest
  buyer for what your spies learn, and the likeliest to have a spy at your base.
- **looks:** shop clothes and suits, guards in grey armbands, with the Town Hall seal.

**Build in parts:**
- **19a:** the Ledger as a faction in every system that already exists: the Town Square home
  zone, people and supplies, clues and meeting, mood, requests, trade, gifts, raids, wars, the
  Hum, defectors, the stranger with a past, guards in their zones, and their truth note.
- **19b:** market days and scrip: the factions trading with each other at the square, the
  Ledger's cut, and scrip losing its worth when the storehouse runs low.
- **19c:** loans, debts and collectors, and the people taken to work a debt off.
- **19d:** hired guards and the Charter.

**Built (step 19a).** The Ledger (⚖, grey-blue) are a fifth faction everywhere the others are:
- **Home:** the **Town Square** (6.0, 4.4), between the police station, the supermarket and the
  hospital, south of the river; danger 3. 20 people (the biggest), 30 beds, the richest stores
  (520 food, 70 materials, 60 ammo); they farm and scavenge little, and their home gives 14 food
  and 4 materials a day ("their cut of the market, and the interest on their loans") until the
  market days of 19b. Water from the old cistern under the Town Hall.
- **Getting along:** rivals of the Tollmen (-1), an uneasy deal with the Choir (0), friends of
  Mercy Ward and the Grid (1). Not keen to attack (0.4: they hire their fighting done).
- **Clues and meeting:** the price board, the scrip note in a dead man's pocket, the handcart with
  guards in grey armbands. The trader offers notes: take them (Neutral, and the notes buy 10 food
  at their storehouse) or send them off.
- **Trade:** materials for food, food for ammo, ammo for materials. **Requests:** clear a zone on
  the market roads (police station, supermarket, diner, motel) or bring 20 materials, paid well.
- **Looks:** dark suits and shop jackets with a white shirt, grey armbands.
- **The Hum:** they sell those who hear it to Mercy Ward.
- **Defector:** a Town Hall clerk sick of collecting from starving people (a scout).
- **Stranger with a past:** a bank clerk with the old account books, who comes when the scrip
  crashes (their storehouse under two days' food, or hungry). Keep them: the books are yours, the
  Ledger's truth note with them, and collectors come for the books (a raid). Hand them back: any
  debt to the Ledger is struck out (19c), and 20 food with their thanks.
- **Spies:** the nosiest of all (3.5) for putting someone in your base.
- **Fight night:** a well-fed hired guard (13 health, armour). In the bot's games they won twice.
- **Their truth note:** account 4417, NORTH LIGHT HOLDINGS, paid both the hospital for its list
  of names and the power company for the dead north line, and still pays; a post box past the dam.
- **Old saves** get the Ledger as a faction they haven't met.

**Built (step 19b).**
- **Market day** every third day at the Town Square. No market if a horde is within 2.5 cells
  of the square, the Ledger fought in the last two days, the roads are snowed in, or nobody will
  take their notes; the news says why.
- **The factions trade with each other** from their real stocks: a faction with under 4 days of
  food buys from one with over 8 days (if they're not bitter enemies), up to 40 food a deal,
  paying a material for a food or a bullet for two. The Ledger take a tenth of the food in every
  deal, and two food a stall from everyone who came.
- **You** on market day: better prices with every faction (×1.15) and two more deals with each,
  since everyone is at the square. The Ledger's page says when the next market is.
- **Scrip:** their notes are good while their storehouse holds 20 food a head, shaky under that,
  and worthless under 8: then there's no market, half the days one of their workers drifts off
  (and sometimes turns up at your gate, starving), and the guards at the places they hold stop
  turning up. The news follows the notes up and down. (Their stranger with a past comes when the
  notes crash too: 19a.)

**Built (step 19c).**
- **Loans** on the Ledger's page: borrow 40 food, 30 materials or 20 ammo from their real stores
  (they need twice that on hand), and pay back a quarter more within 10 days. One loan at a time
  when Neutral, two when Friendly, three when Allied; none while one is late. Paying on time
  pleases them a little.
- **Late:** the collectors come to the gate with the book and take what they can from your
  stores. If that's not enough, they walk someone to the Town Hall to work it off: 3 days away,
  clearing 60 of what's owed, and they come back thin, tired and unhappy (a dark mark on your
  name for letting it happen). What's left is due again in 3 days. Every late visit costs you
  with the Ledger.
- **As enemies** they call every debt in at once and the collectors come armed (a raid), and
  there's no market day for you.
- **Leverage:** if you kept the clerk's old books (19a), the collectors take what's in your
  stores but leave your people alone. Hand the clerk back and your debts are struck out.
- If the Ledger are gone, nobody is left to collect.

**Built (step 19d).**
- **Hired guards:** when the Ledger are Neutral or better and have more than 6 people at home,
  pick 0, 1 or 2 of their guards when your squad sets out (15 food each, paid up front; they take
  a place in the squad). They're real people taken from the Ledger's count, in suits and grey
  armbands, fighting as shooters. When the trip is over they walk back to the square. If one
  dies, the Ledger bury their own and write 40 food on your page (a debt, as in 19c), and like
  you a little less.
- **The Charter:** join from the Ledger's page when Neutral or better: a twentieth of your food
  (at least 8) now and every week after. Under it, when a horde hits your base two of their
  guards run up the road to your fence and fight beside you (if they have people to spare), then
  go home; the Tollmen ask no toll of a Charter base, and seldom raid one even at war. Leave
  whenever you like: it costs you with the Ledger (-10), and they won't have you back for 15
  days. Miss a week's share and the clerk takes the seal off your gate the same way. The Charter
  ends by itself if the Ledger fall or turn on you. It is never forced on you.

### 14.12 Factions rise and fall (step 20)

So far the same four factions last the whole game: they grow and shrink, but they're always the
same four. In a real town, groups split, die out and new ones take their place.

**A pool of factions, not a fixed list.** About seven groups exist in the game, but only four or
five are alive at once. Which ones you meet, and when, changes every game (14.9).

| Group | How they come |
|---|---|
| **The Tollmen, the Choir, Mercy Ward, the Grid, the Ledger** | The town's old groups. Most games start with most of them, some already months old. |
| **The Kindled** | Split off from the Choir (below). |
| **The Guard** | Come down from the north (below). |
| **New groups** | Survivors of a fallen faction starting over (below), or a small camp that grows (14.14). |

**The Kindled: the Choir splits.**
- **Who:** the Choir and the Kindled come from the same church. The Choir believe the Hollows are
  lost souls, to be guided home with bells. A group of hardliners, led by a preacher, comes to
  believe the opposite: the Hum is the voice of the damned, and **fire** is the only mercy, for
  the Hollows and for anyone who hears the Hum.
- **To them the Choir are heretics,** because the Choir shelter the people who hear it (14.5).
- **When:** the split brews when the Choir are hurting: many of theirs hearing the Hum or taken
  by it, a hard winter, a lost war. Not every game.
- **The signs, over about 10 days:** rumours of shouting at the church, a preacher saying the
  hearers must burn, a Choir hearer found burned, frightened Choir people at your gate.
- **You can step in while it brews:**

| Choice | What it takes | What happens |
|---|---|---|
| **Back the Choir** | Supplies or guards sent to the church | The hardliners leave quietly, and few. The Kindled are small, and hate you. |
| **Back the hardliners** | Supplies or weapons sent to the preacher | The Kindled leave strong and take many with them. The Choir are weakened and hate you; the Kindled like you. |
| **Talk them down** | Good standing with the Choir, and someone they trust (your leader, or one of your people who was in the Choir) going there | No split this time. It may brew again later. |

- **Too late:** if you don't act before it breaks, it happens on its own, and often badly: a fire
  at the church, people dead on both sides. The world doesn't wait for you.
- **What the Kindled are like:**
  - they burn Hollows, bodies and hearers, with torches, fire traps and firebombs (fuel), and
    their fires can spread like any other (14.3);
  - they hunt people who hear the Hum, yours too, and want them handed over;
  - **like:** fire, killing Hollows, handing over hearers, cruelty to "the damned" (14.15);
  - **hate:** the Choir, Mercy Ward (who keep hearers to study), anyone hiding hearers;
  - **home:** wherever they can hold. The church, if they win it.

**The Guard: the army's last post.**
- **Who:** what's left of an army unit sent in the first week to hold a quarantine line north of
  town. Their orders were "nobody goes north" and "shoot anyone who crosses." The officers are
  gone. The lieutenant left in charge refused the second order but still keeps the first: they
  won't shoot you on sight, but they turn everyone back.
- **Home:** the army checkpoint on the north road (14.9). You meet them when you get that far, or
  when they come south because they're starving, or because the Hum is louder up there.
- **Like:** order and discipline, people who keep the rules, news about the north. **Hate:**
  looters, deserters, anyone trying to go north.
- **What they have:** army gear, rifles, radios and a working truck, and what they know about the
  first week: the helicopter, the orders, why the north was closed.
- **In the way of an ending:** to answer North Light (section 9) you have to get past them, by
  talking, a deal, sneaking or force.
- **Their weakness:** few people, and no way to make ammo. As the Hum grows, they desert.

**Factions can fall.** By the rules that already hit them (hunger, war, the Hum, hordes, a split),
a faction can lose so many people it can't hold on.
- **Its home** is left empty: you can loot it or claim it, or a new group moves in.
- **Its survivors scatter:**
  - some come to your gate as strangers, with their skills and their grudges;
  - some join the faction that treats them best;
  - and if enough are left (4 or more, to tune), they **move and start over**.

**Starting over.** The survivors of a fallen faction:
- pack what they can carry and move to an empty place on the map, as far as they can from
  whoever beat them;
- take a new name and a new leader (the old one is likely dead);
- keep the old grudges and friendships: if you helped bring them down, they remember;
- start small and weak, and can grow back into a real faction, or fall apart for good;
- mostly keep their old ways (what they like and hate, their gear and skills), but a fall can
  change them: a beaten group can turn harder, or softer.

**New groups fill the gaps.** When fewer than four factions are alive, a new one shows up after a
while: one from the pool (the Guard coming south, the Kindled if the Choir split), survivors
starting over, or a camp that has grown (14.14). The city is never empty for long.

**Build in parts:**
- **20a:** factions that fall: the empty home, survivors scattering, and starting over under a
  new name.
- **20b:** the Kindled: the split, the signs, stepping in, and the Kindled as a faction.
- **20c:** the Guard, and the pool that keeps four or five groups alive.

**Built (step 20a).**
- **Falling:** a faction falls when it's down to 2, or down to 7 while starving, out of water or
  beaten in the last three days (a 35% chance each day it's like that). Wiped out in a war or by
  you, it falls at once. Who beat them last is remembered (another faction, or you).
- **The empty home:** the Hollows move in (6 to 11 of them, or more), and it becomes a place
  like any other: send a squad to loot it or claim it. Each home has a fight map of the nearest
  kind: the bridge as open ground, the church as a school, the hospital as a clinic, the plant
  as a warehouse, the Town Square as the mall.
- **The survivors scatter:** one may come to your gate as a stranger (if they weren't your
  enemies); some go to the faction that gets on with them best, never to the one that beat them.
  If 4 or more are left, most stay together.
- **Starting over:** they pack a third of what they had (and at least four days of food) and move
  to the empty livable place farthest from whoever beat them (an empty home counts, and is
  favoured a little). They take a new name (the Choir become the Little Flock, the Tollmen the
  Road Crew, Mercy Ward the Field Hospital, the Grid the Wire Crew, the Ledger the New Exchange;
  the next names if they fall again), clear it and post guards. They keep their ways, gear,
  likes and hates, friendships and grudges, and hate you more if you brought them down. Their new
  place gives them less than their old home did (a third), so they start small. A fall changes
  them: half the time they turn harder (40% more ready to attack), half the time softer.
- If you knew them, they send word where they've gone and it shows on your map; if not, it's
  "a small group has moved into the Sleep Clinic".
- **Not done here:** a group that started over can't yet grow back into a new faction beyond its
  numbers; the pool of seven and new groups filling gaps come in 20c.

**Built (step 20b).**
- **Whether it happens:** half of games can have a split. From day 12, while the Choir have 10 or
  more people and are hurting (two or more hearing the Hum, one lost to it in the last 10 days,
  hungry in winter, or beaten in the last 5 days), there's a 15% chance a day that it starts.
- **The signs** (in the news, days 0, 3, 6 and 8): shouting at the church, the preacher saying
  hearers must burn, a Choir hearer found burned, frightened Choir people on the road. It breaks
  on day 10.
- **Stepping in** (on the Choir's page while it brews): back the Choir (25 food, 10 ammo: only a
  sixth leave, quietly, and the Kindled hate you), back the preacher (15 ammo, 15 wood: nearly
  half leave, the Choir hate you, the Kindled like you, a dark mark on your name), or talk them
  down (the Choir must be Friendly or Allied, and your leader or someone who left the Choir for
  you must be home: no split, and it can't brew again for 30 days).
- **Too late:** left alone, it breaks with a fire at the church (it stays burned on the map), 2 to
  5 dead between them, and a third of the Choir leave.
- **The Kindled** (🔥, soot-black hooded robes with a red cord) take a share of the Choir's
  stores and the nearest empty livable place to the church, and post guards there. They are bitter
  enemies of the Choir and Mercy Ward and cool on the Ledger, so the usual wars follow. If they
  beat the Choir and the Choir fall, they move into the church.
- **What they do:** burn the Hollows' nests near home with the wood they hoard; once a week, if
  you keep people who hear the Hum, they paint a soot cross on your gate and like you less. On
  their page you can hand a hearer over to be burned: they like you a lot more, the Choir and
  Mercy Ward less, everyone at your base is shaken, and the roads hear of it.
- **Everywhere else:** trades (fuel above all), requests for wood, keen to attack (0.9), a
  defector who couldn't burn a nine-year-old, fight-night fighters, and a stranger with a past: a
  torchbearer who hears it now. Keep them and they hear the Hum, they show you firebombs (fires in
  a fight take 2 wood, not 3) and the Kindled come for them; hand them back and they're burned in
  the street.
- People who left a faction to join you now remember which one (used for talking the Choir down).

**Built (step 20c).**
- **The Guard** (🪖, olive jackets and helmets): about 9 soldiers under Lieutenant Reyes, rich in
  rifles and rounds (200), short of food, and unable to make more of either. They like order,
  people who keep the rules and news of the north; they hate looters (the Tollmen most of all),
  deserters and anyone going north. Friends of Mercy Ward, the Grid and the Ledger, cool on the
  Kindled. They trade ammo for food, water or materials and ask for food. Not keen to attack.
- **When they come:** in a quarter of games they're already at the Army Checkpoint when you
  start. Otherwise they come south when your squad reaches the checkpoint (you meet them there),
  by themselves from day 25 when the Hum grows louder up north (if there are five groups or
  fewer in town), or when fewer than four groups have been alive in town for five days: the pool
  filling the gap. They hold the checkpoint, or the nearest place to the north road if someone
  else holds it.
- **Desertion:** as the Hum grows, soldiers walk off in the night; some come to your gate.
- **Their truth note:** the day-2 orders (hold the line, nobody goes north, don't fire on the
  helicopter, don't go near the facility past the dam), and the helicopter that took the officers
  north on day 3 and never came back.
- **Stranger with a past:** a deserter who knows where the north line can be crossed unseen. Keep
  them and you know the way (for the North Light ending, step 26), and the Guard come for them;
  hand them back and the Guard trust you and share the orders.
- **The pool:** seven groups in all now: the five old ones, the Kindled (only if the Choir split)
  and the Guard. Groups that fall can start over under new names (20a).
- **Not done:** a camp that grows into a faction (14.14, step 22); the Guard standing in the way of
  an ending (step 26).

### 14.13 Key people, gangs, lone wolves and bounties (step 21)

So far the factions are numbers and moods: nobody in them has a face. Real towns turn on a few
people. This step gives the factions their key people, puts gangs and lone wolves on the map,
and lets anyone put a price on anyone's head. The names are placeholders, easy to change.

**Key people.** Each faction gets a leader and one or two lieutenants, with a name, a face, a
personality and a goal. They're real people by the same rules as everyone else: they can hear
the Hum, get sick, go on trips and die.

| Faction | Leader | Their story | Heir |
|---|---|---|---|
| **The Tollmen** | **Hollis Crane**, the shift boss | The boss from the Tollmen's note: the first week, he drove a truck of earplugs north to sell, came back on foot and didn't talk for a week. He blew the bridges because of **what he saw up there**, not only the hordes. He has never told anyone what it was. | Fought over: his daughter **June**, the crew's best blaster, fair and steady, against the foreman **Dutch Mahler**. If Dutch wins, the Tollmen turn into real raiders. You can tip it either way. |
| **The Choir** | **Mother Ines Voss** | Her brother's wife heard the Hum and walked out one night. Ines told him to let her go: she was going home. | **Brother Tomas**, gentle, chosen by Ines. |
| **The Kindled** (14.12) | **Deacon Abel Voss**, Ines's brother | He never forgave her. Burning the damned is his grief turned into a faith. The split (14.12) is really a family breaking apart. | **The Ash Woman**, his most fanatical follower, and worse than him. |
| **Mercy Ward** | **Dr. Aurelio Sand**, the director | Says the Hum "means nothing" in public. His notebook (Ward 3) says it's teaching them something. He keeps experimenting on people who hear it. | Head nurse **Ruth Okoye**, who wrote the guilty letter about the list of names. She'd stop the experiments and tell the truth. |
| **The Grid** | **Chief Lyle Banner** | Knows something is drawing power on the dead north line, and thinks a running plant can cut it off. He doesn't know the money for the restart comes from the same company up north (14.11). | **Tess**, his best engineer: the one who ran (the Grid's stranger with a past, 14.6). Keep her, and if Lyle dies she can go back and shut the plant down. |
| **The Ledger** | **Edith Penrose**, the bank manager | Handled the company's account, and the only one who knows its real name. | **The head clerk**, next in line. |
| **The Guard** | **Lieutenant Mara Kell** | Knows why the north was closed. Her sergeant deserted with half the unit and the dogs (Royce's Dogs, below). | **Corporal Ansel Pike**, if he's alive (below), or the next in rank. |

- **Only two family ties, on purpose:** the Cranes (a quarry crew is close, like a family
  business) and the Voss brother and sister (the one tie between factions, which gives the split
  a human reason). Everyone else's heir comes by rank or by choice.
- **Each holds a piece of the mystery, and not by chance:** the company up north used the town's
  own institutions. The hospital made the list of names, the plant saw the power draw, the bank
  moved the money, the army closed the north, and the quarry boss drove up there. Each leader saw
  one corner of it. Win their trust, capture them, or find their notes on their body; put the
  pieces together and the mast with rings in the north starts to make sense (section 6).
- **When a leader dies,** by your hand, in a war, to the Hum or a horde, the heir takes over with
  their own personality, so the faction changes: kinder, harsher or weaker. A fight over who
  leads can split the faction or make it fall (14.12). **Heirs remember** who killed their
  leader.
- **What you can do with them:** talk, make deals, challenge Hollis in the Pit (14.10), kidnap
  one and trade them back, kill one, or recruit one (very hard: Abel after the Kindled fall, Kell
  if the Guard breaks up).
- **They show up everywhere else too:** at the Pit Games, in the news, in people's talk (14.7),
  and with prices on their heads.

**Unique wanderers.** A few special people belong to nobody, each met once a game, each with a
story, a skill or a secret: the doctor from the sleep clinic, the voice from the North Light
radio, a kid who hears the Hum and isn't afraid of it, a famous Pit fighter wandering between
fight nights.

**Gangs.** Smaller than factions: they move between hideouts on the map, grow or get wiped out,
and the factions sometimes hire them. A gang that grows big enough can become a faction (14.12).

| Gang | What they do | Who wants them gone |
|---|---|---|
| **Royce's Dogs** | Army deserters with rifles and attack dogs, led by Kell's old sergeant. They raid wanderers and outposts. | The Guard (Kell wants Royce himself) and the Ledger |
| **The Copper Rats** | Strip copper wire from the power lines and scrap from anywhere, at night. | The Grid |
| **The Chainmen** | Slavers who sell people to whoever pays, and buyers for your dark side (14.15). | The Choir and Mercy Ward |
| **The Starvelings** | Hungry mobs in winter: no leader, no bounty, just desperate. Feed them and some join you. | Nobody. They're just sad. |

**Lone wolves.** Unique people with a bounty and a story. Some can be recruited:
- **Lucky Lou Ferris:** a gambler who rigged the Pit Games and ran with the pot. The Tollmen want
  him. Funny, a great sneak, and recruitable if you dare.
- **The Watcher at the water tower:** a sniper who shoots anyone who comes close, which blocks a
  market road, so the Ledger want him gone. The truth: his daughter turned, and he keeps her
  chained up there. You can talk him down.
- **"Doc" Hale:** a Ward 3 orderly who killed patients who heard the Hum and called it mercy.
  Mercy Ward want him; the Kindled would hide him.
- **The Ash Woman:** a Kindled arsonist burning camps, wanted by the Choir. The Kindled's leader
  if Abel dies.
- **Corporal Pike:** the Guard's deserter, carrying the helicopter's orders (14.9). Kell wants
  him back, but he knows the truth about the north. Turn him in, or hear him out?

**How bounties work.**
- **Who posts them:** the factions, on the Ledger's board at the Town Hall (for a small fee), on
  the radio, and by word of mouth with wanderers and traders (14.14). No internet: word travels
  at the speed of people.
- **Alive pays more than dead.** Dead needs proof, told in text, not shown.
- **Other hunters** go after the same target, so you can lose the race.
- **Targets hear about it:** they hide, move, or come for the hunter first.
- **Recruiting a target instead** is allowed, and angers whoever posted the bounty.
- **The price on your own head** (14.15) works the same way.

**Your own bounties.** You can put a price on anyone too.
- **On whom:**
  - **a traitor** who stole supplies and ran, opened the gate at night, or turned out to be a spy
    (14.6) and got away;
  - someone who killed one of yours: a gang leader, a lone wolf, a faction's fighter;
  - a rival leader, if you're bold. That's close to declaring war.
- **Getting the word out:** the Ledger's board, your Radio Tower, wanderers and traders.
- **Who goes after them:**
  - **bounty hunters** come to your gate to offer their services. Some are good; some take an
    advance and vanish;
  - **friendly factions** may take it on, for the reward or as a favour;
  - **gangs**, if the price is high enough. They don't care who it is;
  - **or your own people:** send a squad and keep the reward.
- **What happens next:**
  - **alive:** the hunter brings them to your gate, and your base laws (14.15) decide: forgive,
    punish or execute. Your people watch and remember;
  - **dead:** the hunter brings proof;
  - **a fake:** a con artist brings the wrong body. Catch them, or get fooled;
  - **the target hears about it:** they run further, hide with a faction, or come back for
    revenge one night;
  - **a faction shelters them:** demand them back, raise the price, or go in yourself.
- **It costs:** the reward is set aside from your stores until it's paid. A price on someone
  innocent or well liked hurts your name. Iron and Faith (14.15) see it as justice; Mercy
  believers wonder.
- **Traitors become characters.** Someone who betrayed you and got away is a lone wolf now, out
  on the map with their own story. You may meet them again months later, in a gang, as a
  faction's guard, or begging at your gate.

**Build in parts:**
- **21a:** key people: the leaders, their heirs and succession, and what you can do with them.
- **21b:** gangs and their hideouts.
- **21c:** lone wolves and unique wanderers.
- **21d:** bounties: the board, hunters, and the factions' bounties.
- **21e:** your own bounties, and traitors who got away.

**Built (step 21a).**
- **Leaders and heirs:** each faction has the leader from the table above, and the heir next in
  line; after them, someone new by rank. Their names show on the faction's page.
- **They die like anyone:** a small chance in every battle their side loses, when the Hum takes
  someone from their faction, when Hollows get into their home, or of a fever. The heir takes
  over, with their own temper: the Choir gentler under Tomas, the Kindled worse under the Ash
  Woman. A few people leave with the old leader gone. If you killed the leader, the heir
  remembers.
- **The Tollmen fight over it:** when Hollis dies, June Crane and Dutch Mahler both want the
  crew for five days. Send 15 ammo to one of them to tip it. June keeps the crew as they were;
  Dutch makes them raiders. The boss you face in the Pit is whoever leads.
- **Ruth Okoye** tells the truth when she takes over Mercy Ward: their notes go in your Journal.
- **What you can do:** talk with a leader when Friendly or Allied (their story, and one truth
  note); send your best scout (or anyone fit) to take them or kill them. Success is likelier
  for a scout, and when they let you in. Either way you get everything they carried (all their
  truth notes). If it fails, your person dies or comes home hurt, the faction hates you and
  may raid. A captive leader sits in your HQ: trade them back for a ransom (a quarter of their
  food and ammo, up to 60 food and 30 ammo), or let them go for goodwill. Hold them over 8 days
  and their people come for them.
- **A fallen faction's leader** (the Kindled's Abel, the Guard's Kell) may be the one who comes to
  your gate when it breaks up.
- **Not done:** challenging Hollis in the Pit by name (the Pit boss fight stands in for it);
  leaders showing up at fight nights and in people's talk; prices on their heads (21d).

**Built (step 21b).**
- **Four gangs:** Royce's Dogs (6 at the start, the strongest), the Copper Rats (5), the
  Chainmen (5), and in winter the Starvelings. Each has a hideout in an empty place nobody holds,
  and moves on every 5 to 9 days. When they move you have to find them again.
- **They live off others:** they rob the nearest faction (the Dogs take ammo, the Rats
  materials, the Chainmen food) and eat what they take. Fed gangs grow, up to 14; hungry ones
  shrink. Guard deserters sometimes go to Royce.
- **Hunted:** the Guard and the Ledger hunt the Dogs, the Grid hunts the Rats, the Choir and Mercy
  Ward hunt the Chainmen. A gang hunted down to nobody is finished.
- **What they do to you:**
  - the Rats cut wire out of your fence at night (materials);
  - the Dogs come out on squads coming home near their hideout: someone bitten, half of what
    they carry gone;
  - the Chainmen take a scout who travels alone near them, and nail a note to your gate: 40
    food, or in 6 days they sell them on;
  - a faction that hates you sometimes pays a gang to hit your base at night: your fit people
    fight them off, or they take a fifth of something and hurt someone.
- **Finding them:** trips that come home near a hideout may spot it. Known gangs show in
  Contacts and on the hideout's zone sheet.
- **What you can do:** hit their hideout with up to five fit people (settled in text, like the
  factions' battles: you may lose someone; win and you take their stash and free anyone they
  hold, and their enemies like you more); pay them 25 food to leave you alone for 10 days; buy
  back someone the Chainmen took.
- **The Starvelings:** once a winter, a crowd of hungry people at your gate. Feed them (2 food
  each) and up to three stay. Leave them two days and they take what they can find.
- **Not done:** gang fights on the fight map; a gang growing into a faction (step 22); hiring a
  gang yourself.

**Built (step 21c).**
- **Wanderers at the gate**, each once a game, one every couple of weeks or so, with their own
  story and choices:
  - **Lucky Lou Ferris** (scout, lucky), wanted by the Tollmen;
  - **"Doc" Hale** (medic), wanted by Mercy Ward; the Kindled would hide him;
  - **Corporal Ansel Pike** (shooter), the Guard's deserter, once the Guard have come. Keep him
    and he tells you the helicopter's orders and the way north; hand him back and the Guard are
    grateful;
  - **Dr. Ilse Marten** from the sleep clinic (medic): the first who heard the Hum were her
    insomniacs, who all slept the night before it began. She slows the Hum in one of your
    hearers;
  - **Wren Adair**, the voice on the North Light radio (from day 30): she read a script that came
    down the wire from the north, and the words started changing on their own;
  - **Pip**, a kid who hears the Hum and isn't afraid: the clock never runs for them. You can
    take Pip to the Choir;
  - **Big Marta Kowal**, the Pit's famous fighter (shooter, tough).
- **Wanted people:** take in someone a faction wants and that faction may find out (a small chance
  each day). They like you a lot less, once. Hand them over for 20 food or ammo and goodwill.
- **The Watcher** (most games): a sniper on the water tower over one of the market roads. Trips
  there get someone shot. While he's up there, only one deal a market day gets through. Talk
  him down (his daughter turned and he keeps her chained up there; he may join you) or shoot him
  off it with a shooter (20 food from the Ledger). Either way the Ledger like you more.
- **The Ash Woman:** while the Kindled are around and she doesn't lead them, she burns the
  Choir's or Mercy Ward's food at night.
- **Not done:** bounties on the lone wolves (21d); Marta at the Pit; meeting them out on the map.

**Built (step 21d).**
- **The factions post prices** (up to six at once, each for 30 days) on people they want: the
  Guard and the Ledger want Sergeant Royce, the Choir and Mercy Ward want Saltash of the
  Chainmen, the Tollmen want Lucky Lou, Mercy Ward want Doc Hale, the Guard want Pike, the
  Ledger want the Watcher, the Choir want the Ash Woman; and now and then a bitter enemy's
  leader (80 food and 20 ammo, and very hard). Alive pays the full price, dead half.
- **Prices on heads** show in Contacts for every faction you've met. Send your best two people
  to bring someone in or kill them: harder for leaders and for anyone who knows they're hunted.
  Miss and someone may die, the target gets harder to find, and they may come back for you one
  night. Someone wanted who lives with you can be handed over: your people watch them go.
- **Other hunters** collect too, now and then: the world moves without you. A gang whose leader is
  taken loses heart and has nobody leading it.
- **The price on your head:** a faction that hates you may put 60 food on your leader. Hunters
  come at night now and then: your people at home may see them first; if not, your leader is
  hurt, and once in a while killed.
- **Not done:** the board as a place at the Town Hall you go to (it shows wherever you are, for
  now); the fee to post; factions sheltering targets.

**Built (step 21e).**
- **Traitors:** someone who breaks and walks out in the night sometimes takes food with them; a
  spy you throw out goes home to the faction they spied for. Both are traitors now, out there.
- **Your own prices** (in Contacts, "Put a price on someone"): on a traitor, a gang leader you've
  found, a wanderer who's out on the roads, or a faction's leader (they'll hate you for it, close
  to war). 30 or 60 food, set aside until it's paid, back if nobody collects in 30 days. Alive
  pays all of it, dead half; the rest comes back.
- **Who goes after them:**
  - **bounty hunters** come to your gate and want a quarter up front. Some vanish with it; some
    bring the wrong body, and a scout at home may spot the fake;
  - **friendly factions** may take it on as a favour;
  - **Royce's Dogs**, for 60 or more;
  - **your own people**: send them and keep the food.
- **Traitors hide:** they may turn up at a faction that doesn't like you. Demand them back (likelier
  if that faction doesn't mind you) or they keep them.
- **Brought in alive:** a traitor waits at your gate in ropes. Forgive them (they come back, and
  people hear of it), send them away, or execute them (your people are shaken; some respect it).
- **Traitors become characters:** nobody caught them, and weeks later someone sees them riding
  with a gang, standing guard for a faction, or they come to your gate thin and ashamed.
- **Not done:** base laws and beliefs deciding the judgement (14.15, step 23).

### 14.14 Life on the roads (step 22)

The bigger map (14.9) is full of people who aren't factions.

**Small camps:** a family hiding in an attic, a hermit at the water tower, five people in a
school gym, a couple living on a boat on the river.
- They're real people with real supplies, spread over the map and found as you explore.
- You can **help** them (food, medicine), **recruit** them (they join if they trust you),
  **trade**, **rob** them, or **leave them alone**.
- The factions find them too: they recruit them, tax them, or raid them.
- **Left alone, a camp can grow:** strangers join, they build a fence, and one day they're a
  faction with a name (14.12).

**Wanderers on the roads:** traders, refugees and lone travellers moving between factions along
the roads.
- You see them pass on the map, when the road is in sight.
- You can trade with them, take them in, let them pass, or rob them.
- The factions do the same: the Tollmen toll them at the bridge, and the Ledger's market lives on
  them.
- They carry news, rumours, and sickness (below) from base to base.

**Prisoners.** Instead of killing every raider, take them alive: a beaten enemy who drops their
weapon, a thief caught at night.
- **Question them:** where their faction keeps its stores, its patrols, its part of the map.
- **Trade them back** to their faction for supplies or goodwill.
- **Put them to work** (14.15).
- **Let them go:** their faction likes you a little more, and they may come back as a friend.
- Prisoners need a bed (or a cell: the Police Station start has some), food and a guard, and they
  try to escape.
- **The factions take prisoners too:** someone lost on a trip may be alive in a faction's cell,
  waiting to be traded or rescued.

**Outposts.** On a bigger map, trips get long. Hold a zone with 2 or 3 people as a stop on the
way:
- a **lookout post** (sees round it, warns of hordes), a **farm**, or a **water pump**;
- trips that pass an outpost rest there: shorter legs, less tiredness;
- outposts get attacked while you're away, by Hollows and by factions (the Tollmen raid them
  already when they're enemies, section 7).

**Sickness that spreads.** Bad water (14.3), a cold winter, or bodies left to rot can start an
illness.
- It spreads between people who live close, and moves from base to base with traders, wanderers,
  strangers and prisoners.
- It hits the factions too: a sick faction can't work or fight well, and may beg for medicine or
  close its gates.
- Medics, the Clinic, medicine and Mercy Ward matter much more.
- **Choices:** keep the sick apart in a sick tent, turn sick strangers away, sell medicine dear.

**Build in parts:**
- **22a:** small camps, and camps that grow into factions.
- **22b:** wanderers on the roads.
- **22c:** prisoners, theirs and yours.
- **22d:** outposts.
- **22e:** sickness that spreads.

**Built (step 22a).**
- **Five camps**, each there in three games out of four: the Ortegas in an attic on Maple Row, the
  gym five at the High School, the Pells on a boat under the Highway Bridge, old Tobias at the
  Sawmill, and the cabin folk at the Lake Cabins. Real people with food that goes up and down.
- **Found by exploring:** a trip to their place, or near it, finds them. Then they show on that
  place's sheet.
- **What you can do:** bring 10 food (they trust you more), ask them to join once they trust you
  (as many as you have beds for), trade 10 materials for 8 food, or rob them (your name suffers,
  and the Choir and Mercy Ward may hear).
- **The factions find them too:** the nearest group takes small camps in, taxes them for
  "protection", or (the hard ones) raids them.
- **Camps grow:** strangers join a camp that eats well; at 7 they put up a fence; at 11 with a
  fence, from day 30, they take the place of a group that fell and become a faction with a name
  (the Lake Folk, the Schoolhouse...). They remember if you helped or robbed them.
- **Not done:** the trip itself to help them (it happens from the sheet for now).

**Built (step 22b).**
- **Travellers:** about one a day sets out: a trader with a handcart (food, materials, ammo),
  refugees (3 to 6 people, kids among them) or someone alone. They walk from a faction's home
  or the edge of the map to another faction, out of town, or (refugees, more if your name is
  kind) to your gate.
- **On the map** only while you can see them: little walking figures, a trader's handcart.
- **Passing close:** they show in Contacts ("On the road") while they're in sight. Buy 10 food
  for 12 materials (or ammo), sell 10 food for 8 ammo or materials, take refugees or a lone
  traveller in, rob them (your name suffers, and whoever they were going to hears of it), or
  let them pass.
- **The factions live on them:** the Tollmen take a share of whatever crosses the Highway
  Bridge; arrivals add to the faction's stores and people; the Ledger take a little from every
  trader's deal.
- **Refugees at your gate** stay if you have beds, and go on if you don't.
- **Not done:** news and sickness carried by travellers (sickness in 22e).

**Built (step 22c).**
- **Taking prisoners:** after a fight with a faction's people where some went down, one of the
  downed may be only wounded (45%) and is tied up at your base, if you have a spare bed. The
  same goes for a won raid on a gang's hideout, gang raiders driven off your fence, and a Copper
  Rat caught cutting wire by a night owl or the watchtower.
- **What you do with them** (Contacts, "Prisoners"):
  - Question them: a faction's prisoner tells you their stores, shows the places they hold on
    your map, and what they like and hate; a gang's tells you where the hideout is.
  - Trade them back for food.
  - Put them to work: 3 materials a day, but a bad name and more chance they run.
  - Let them go: the faction likes you better, and now and then the freed one comes back later
    to join you.
- **Keeping them:** each eats 2 food a day. They try to run, less with three fit people at home
  and more when you're out of food. One who gets away tells their people what they saw.
- **Yours in their cells:** one of yours who falls fighting a faction may be dragged off alive
  (35%). Pay 20 food for them (not while they're Hostile) or send two people to break them out.
  A faction that turns Friendly lets them go; a Hostile one may kill them after a week.
- **The bot** questions its prisoners, then trades them back.

**Built (step 22d).**
- **Building one:** on the sheet of a zone you've claimed, post 2 people there for 20
  materials. You can keep 3 outposts, and need people to spare, with some left at home. A farm
  takes a farmer and a lookout takes a scout first, if you have one to spare. Your leader and
  hired guards never go.
- **Kinds:**
  - **Lookout post:** sees 2.4 cells round it (the map shows it live) and calls in any horde
    that comes close, saying where it's heading.
  - **Farm:** 6 food a day.
  - **Water pump:** 12 water a day.
- **On the way:** a trip whose road passes an outpost rests there; its legs are a fifth shorter.
- **Held:** the factions can't just walk into a zone with an outpost on it.
- **On its own:**
  - Hollows (more when a horde is near, and in dangerous zones), Hostile factions close by (the
    Tollmen most) and the Dogs or the Chainmen nearby come for it at night.
  - Held, someone takes a knock. Lost, one of the two may die, the other runs home, and the
    zone isn't yours any more.
  - Left alone, about one outpost in four falls within 40 days.
- **Bring them home** at any time. The people posted are away: they don't work at the base or
  go on trips.
- **On the map:** a post with a flag (yellow lookout, green farm, blue pump).
- **The bot** doesn't claim zones, so it never builds one; checked by hand.

**Built (step 22e).**
- **How it starts:**
  - Out of water, people drink ditch water (12% a day).
  - A winter with nothing burning at night (5% a day; 1.2% with a fire).
  - More people than beds (4% a day).
- **How it travels:**
  - Refugees and lone travellers on the road, strangers at the gate and prisoners may carry it,
    12% of them while it's winter or a faction is sick.
  - A sick stranger is flushed and coughing on the gate sheet, so you can turn them away.
  - Sick travellers are coughing in Contacts.
  - Sick travellers who reach a faction bring it in.
- **At the base:**
  - A fever lasts 3 to 6 days; the sick work at a third.
  - Each sick person (and a feverish prisoner) gives it to each other person at home 2.2% a
    day, more when crowded.
  - About 1.4% a day of the sick die, much less with care: a staffed Clinic, a medic who isn't
    sick, a claimed Pharmacy and a friendly Mercy Ward each cut it. A Clinic also speeds getting
    better.
  - A **sick tent** (15 materials, Contacts) cuts spreading to a fifth.
  - Tested over 40 outbreaks in a base of 12: about one death in three outbreaks without a
    tent, one in ten with one.
  - The 🤒 mark shows on a person's row.
- **The factions:**
  - Each can fall sick on its own (more in winter, Mercy Ward less) or from travellers.
  - For 10 days half of them can't work, they don't raid, and they lose people.
  - Send 15 food for their sick (Contacts): they and Mercy Ward like you better, it passes
    sooner, and your name is kinder.
- **The bot** puts up a sick tent when someone falls ill.
- **Left for later:** medicine as a thing you can carry and sell dear, and dead bodies left to
  rot as a cause.

### 14.15 The dark side and your Creed (step 23)

You can play this world as a good person, a hard one, or a monster. Nothing stops you: the world
just reacts the way it really would. **Nothing is ever blocked.** What your own people think of
it depends on what your group believes (the Creed, below), and how the rest of the world
reacts depends on what *they* believe. For a game with no reactions at all, there's the Free
hand option (below).

**What you can do:**

| Act | What you get |
|---|---|
| **Eat the dead** (and, worse, not only the dead) | Food when there's none. |
| **Make and sell drugs** (from pharmacy stock or grown herbs) | Lots to trade. Your own people can work and fight through pain, then crash. |
| **Forced labour** | Prisoners (14.14) working in chains at the farm, the Workshop, or digging. |
| **Sell people** | Prisoners and strangers to whoever pays: the Ledger buy workers, hard groups buy hands and fighters. |
| **Raid the weak** | Camps and wanderers (14.14) robbed. |
| **Poison** | A rival's water fouled. |
| **The Hollows as a weapon** | A horde lured onto an enemy's home on purpose (the car-alarm trick, the bell, 14.6). |
| **Betrayal** | A deal broken, an ally attacked, the truce broken, the Pit rigged (14.10). |

**What it costs** (until your Creed makes it normal):
- **Your own people react,** each by their trait: some refuse and leave, some go quiet and
  scared (morale), a few hard ones don't mind, and one act too many can break a good survivor.
  Once your group's Creed holds an act as right, this cost goes away (below).
- **Word spreads** (14b): factions and camps hear about it. Some stop trading, some won't take
  your people in, and some hunt you.
- **Some doors open:** the Kindled respect cruelty to "the damned", hard buyers only deal with
  hard people, and frightened camps pay you to leave them alone. Evil is a different game, not
  just a worse one.
- **Lasting marks:**
  - people who eat human flesh can fall slowly sick, and have bad dreams;
  - a drug trade brings addicts and thieves to your gate, and buyers get hooked: they keep
    buying, and their faction gets weaker;
  - poison in the river flows downstream to everyone below it, you included.
- **The factions do it too.** A starving faction may turn to eating its dead on its own. Each
  faction's code says what it would never do: the Tollmen never break their word, Mercy Ward
  never poison, the Choir never kill a hearer.

**Told, not shown.** Dark acts are short text in the log and the Journal, not pictures: gritty,
not gore. That also keeps the game fine for the phone app stores.

**Your Creed: what your group believes.** People who believe something is right don't feel bad
doing it. Your group takes on beliefs over time, through the leader's choices and what you do,
and each one makes certain acts **normal** for your people. It's a tree: five paths, each with
deeper beliefs unlocked one after another.

| Path | What becomes normal | Beliefs, in order |
|---|---|---|
| **Faith** (zealots) | "Cleansing": the damned (people who hear the Hum, prisoners, outsiders) work off their sins as penance labour, and fire makes things pure | Penance labour → Burning the damned → Holy war |
| **Iron** (strength rules) | Taking what you want. The weak serve the strong | Raiding is honest → Chains for the beaten → The Pit decides all |
| **Coin** (trade above all) | Anything can be sold: drugs, people, debts | Everything has a price → Debt workers → The drug trade |
| **Hunger** (survival first) | Nothing goes to waste, not even the dead | Eat the dead → Hunting people |
| **Mercy** (the good path) | Sharing and healing | Open gates → Shared stores → Healers |

- **How a belief takes hold:** the leader chooses it when the moment comes (the first time food
  runs out, the first prisoner, the first big raid), or it grows from doing the same thing again
  and again. A new leader (14.8) can push the group another way, slowly.
- **Inside the base, the cost goes away:** once your group holds a belief, those acts no longer
  hurt morale. Some people even feel *better* doing them, because to them it's right.
- **The base sorts itself out:** people who disagree slowly leave, and the strangers and camps
  who join are the ones who share the belief. In time the whole base believes it, and there's no
  inner cost left at all.
- **Going deeper makes it stronger:** Holy war has your people fight harder against heretics,
  The Pit decides all lets your leader settle any quarrel by a fight, and The drug trade brings
  buyers to your gate.
- **Paths can mix,** within reason: Iron and Coin sit together easily, while Mercy clashes with
  every dark path. Holding two beliefs that clash brings back the morale cost for the people
  caught in between.
- **The factions have Creeds too,** and it's why they like and hate what they do: the Kindled are
  Faith, the Tollmen are Iron with a code of honour, the Ledger are Coin, the Choir and Mercy Ward
  lean Mercy. **The same beliefs draw groups together:** a Faith group is loved by the Kindled and
  hated by the Choir, and a deep enough path can make you *the* dark power of the city, with
  others joining because of it.
- **The world still reacts outside your walls,** by its own beliefs. That's what keeps everyone
  else real.

**Living with a Creed:**
- **Your group can split too.** A new leader (14.8) who believes something different can push
  too hard: part of your base walks out under someone of their own and forms a faction (14.12),
  taking their share of the stores. It's the same as the Choir and the Kindled, and the old
  quarrel goes with them.
- **Spreading your Creed:**
  - preach to prisoners, strangers and small camps (14.14) to win them over: a won-over prisoner
    may join, and a won-over camp may become your ally;
  - send someone to talk to a faction, and some of its own people may start to doubt. They come
    to your gate, or a split starts there (14.12);
  - the factions preach to your people too, and a believer of theirs may leave you for them.
- **Base laws:** a simple rule board for the base, one rule for each kind of trouble:

| Trouble | What can happen to them |
|---|---|
| **A thief** (stores taken) | Warned, put to labour, sent away, or killed |
| **A deserter** (left on a trip, came back) | Forgiven, put to labour, sent away, or killed |
| **Someone who hears the Hum** (14.5) | Kept and watched, handed to Mercy Ward or the Choir, sent away, or burned |
| **A fight between your people** | Left alone, settled by the leader, or settled in a fight (the Pit, if Iron) |

  - laws your Creed holds as fair cost nothing, and laws that clash with it hurt morale
    (burning a hearer is fair to Faith, monstrous to Mercy);
  - strangers and spies (14.6) hear about your laws: harsh ones scare off thieves and spies,
    and kind ones bring more people to your gate.
- **Rituals,** one for each path, every so often or when the leader calls one. They lift morale
  for the believers and draw the group together:
  - **Faith:** a burning (Hollows, the dead, or the damned), loud and bright;
  - **Iron:** a fight night inside your walls;
  - **Coin:** a market day at your gate, wanderers (14.14) welcome;
  - **Hunger:** a feast after a hard time, of whatever there is;
  - **Mercy:** a shared meal, open to strangers.
  Each costs something (food, fuel, a day's work) and some are loud: the Hollows hear a burning
  too.
- **Your Creed shows on the base** (14.7): a shrine and pyres for Faith, a fighting ring and
  chains for Iron, market stalls for Coin, smoking racks and bones for Hunger (told, not shown
  close up), a healer's tent and a shared kitchen for Mercy. Strangers and traders can tell what
  kind of place it is before anyone says a word.
- **A price on your head:** go dark enough, and the factions you've hurt put a reward out for
  your leader. Bounty hunters come: a stranger at the gate may be one, and a squad on a trip may
  be followed. The price grows with every crime they hear of, and drops if the ones who set it
  fall or forgive you. Bounties work as in 14.13.
- **A name the city gives you:** the factions' news and strangers' talk give your group a name
  from what you've done: "the Butchers of the Mill", "the Healers on the Hill", "the Chain
  Gang", "the Bridge Breakers". It shows in the news, in how strangers greet you, and in how
  scared or glad camps are to see you. It changes slowly as you do.
- **Turning back:** you can leave a dark path, but it's slow. The belief fades over weeks, and
  people who joined for it may leave. The factions remember: the price on your head stays until
  it's paid off or forgiven, and the city's name for you sticks a long time. Old crimes come
  back: a family you raided turns up years later, or a prisoner you sold escapes and talks.

**Free hand: an option for a game with no consequences.** On the new-game screen, next to the
start site:
- **Off (the normal game):** everything above.
- **On:** dark acts cost nothing anywhere. Your people never mind, the factions don't hear about
  them, and nothing comes back to you. The Hollows, hunger and the factions' own plans are still
  there, so the game is still hard, just never because of what you did.
- With it on, there's no price on your head and no old crimes coming back. The city still gives
  you a name, just for fun, and the Creed still shapes rituals, laws and how the base looks.
- It's set once for each game, and the save remembers it.

**Build in parts:**
- **23a:** the dark acts and what they cost. *(done)*
- **23b:** the Creed tree, for you and for the factions. *(done)*
- **23c:** base laws and rituals, and the Creed showing on the base. *(done)*
- **23d:** spreading your Creed, and your own group splitting. *(done)*
- **23e:** the city's name for you, a price on your head, and turning back. *(done)*
- **23f:** the Free hand option. *(done)*

**Built (step 23a).**
- **The acts:**
  - **Eat the dead:** in Contacts, when food is almost gone and your dead from the last 3 days
    aren't buried yet: 12 food each. Everyone at home ate: now and then one falls slowly sick,
    and they dream badly (unless your group holds Hunger).
  - **Hunt people:** on a refugee or a lone traveller in sight, when food is almost gone.
  - **Cook drugs:** with a staffed Clinic or a claimed Pharmacy, 10 food makes 4 doses. Sell
    them from a faction's page ("Darker ways"; not Mercy Ward or the Choir, nor anyone who
    hates you) for food and ammo. A faction that buys works a little worse for 20 days, and
    Copper Rats come round your fence more while you deal.
  - **Chains:** putting a prisoner to work.
  - **Sell people:** a prisoner sold to the Ledger, the Tollmen or the Guard, whoever buys
    first.
  - **Rob the weak:** camps and travellers.
  - **Foul their water:** from the faction page: a few of them die, they go thirsty, and there's
    a 40% chance they know it was you.
- **What it costs:**
  - Every act lowers everyone's morale, by their nature (tough and brave people half as much).
  - Someone may refuse and leave.
  - Word spreads as a deed (your name), and every faction you've met judges it by its Creed
    (same path a little better, Mercy factions much worse).
  - Once your Creed holds the act as right (23b), there's no cost and believers feel a little
    better; holding Mercy as well brings part of the cost back.
- **Each act** counts toward its path, which is how a belief grows (23b).
- **Not done:** using the Hollows as a weapon and betrayal are already in the game (luring
  trips, broken truces) but don't count as dark acts yet. Poison doesn't flow downstream.
  Drugs for your own people.

**Built (step 23b).**
- **Five paths**, beliefs in order: Faith (Penance labour, Burning the damned, Holy war), Iron
  (Raiding is honest, Chains for the beaten, The Pit decides all), Coin (Everything has a price,
  Debt workers, The drug trade), Hunger (Eat the dead, Hunting people), Mercy (Open gates,
  Shared stores, Healers).
- **How a belief grows:** every act along a path counts:
  - dark acts count for their own path (eating and hunting for Hunger, selling and drugs for
    Coin, robbing, chains and poison for Iron);
  - attacking a faction counts for Iron;
  - burning a nest counts for Faith;
  - trading with travellers counts a little for Coin;
  - taking travellers in, helping camps, freeing prisoners and sending food to the sick count
    for Mercy.
- **Taking hold:** at 2, 5 and 9 deeds the log says your people are ready, and Contacts ("What
  you believe") asks the leader: Hold it, or Not us. Turned down, it comes back only after more
  of the same.
- **Once held:**
  - morale lifts a little;
  - every faction that believes the same likes you more;
  - Mercy factions hate a dark belief, and the Choir hate Faith.
- **A clash** (Mercy with any dark path) costs morale when the belief is taken, and brings part
  of the cost of dark acts back.
- **What the beliefs do:**
  - Open gates: 30% more walk-ins.
  - Shared stores: 5% less food eaten.
  - Healers: the sick die much less.
  - Eat the dead: food spoils a fifth slower.
  - Holy war: a third less panic in fights.
  - The drug trade: buyers come to your gate for your doses.
  - The other beliefs make their acts normal.
- **The factions' Creeds:** the Kindled Faith; the Tollmen, the Grid and the Guard Iron; the
  Ledger Coin; the Choir and Mercy Ward Mercy. It shows on their page. Every week, factions
  who share your deepest path like you a little more, and Mercy factions like a deep dark path
  a little less.

**Built (step 23c).**
- **The rule board** (Contacts, "Your laws"):
  - **A thief:** someone low on morale steals food (4% a day while anyone is low). Warned, put
    to labour, sent away, or killed.
  - **Someone who hears the Hum:** applied the moment they start hearing it. Kept and watched,
    handed to Mercy Ward (if they'll take them), sent away, or burned (a dark act, normal for
    Faith).
  - **A fight between two low people** (3.5% a day): left alone, settled by the leader, or
    settled in a fight (someone gets hurt, both feel better).
  - The deserter law from the design is left out: nobody deserts on a trip yet.
- **Fair or not:**
  - A harsh law carried out costs everyone morale, unless your Creed holds it as fair (Iron for
    labour, killing and the ring; Faith for burning).
  - Under Mercy, a harsh law always costs, half as much again.
  - Harsh laws on the board (3 or more steps of harshness) mean 40% fewer spies planted.
  - All-kind laws bring 15% more walk-ins.
- **Rituals**, one for each belief you hold, once a week, lifting everyone:
  - Faith: a burning (10 wood; draws Hollows from the streets).
  - Iron: a fight night (someone gets hurt).
  - Coin: a market day (a trader comes straight past your gate).
  - Hunger: a feast (2 food each).
  - Mercy: a shared meal (1 food each; your name is kinder).
  - Half the lift for a dark ritual while you also hold Mercy.
- **On the map:** beside your base, a mark for your deepest belief: a pyre, a fighting ring,
  market stalls, smoking racks, or a healer's tent with a red cross.
- **Not done:** the marks inside the base view itself; strangers saying what they've heard of
  your laws.

**Built (step 23d).**
- **Preaching** (only once your group holds a belief):
  - **To a prisoner:** once each. 40% (70% if their faction already believes it) they ask to
    stay as one of you, if there's a bed.
  - **To a camp:** every 5 days. Half the time their trust rises by 12 (more for Mercy);
    otherwise it drops a little.
  - **To a faction:** from its page, every 10 days, not while they're Hostile. If they believe
    the same, they like hearing it. If not: 30% one of them starts doubting and comes to your
    gate a few days later (a defector); 20% they run your preacher off and like you less.
- **Their preaching:** each day, each faction you've met that isn't Hostile and believes
  something else may win over one of your unhappy people (0.8%), who leaves to join them.
- **Splitting:**
  - When your group holds Mercy and a dark belief at once, is 10 or more, and its average
    morale is under 40, there's a 2% chance a day it splits.
  - The unhappiest third (at least 3) walk out with their share of the food and ammo.
  - If a fallen faction leaves room in the city, they set up in an empty zone near you as
    "<name>'s people", known to you and cool towards you. If not, they're just gone.
- **Not done:** a new leader pushing a different belief, as a cause of a split.

**Built (step 23e).**
- **The city's name for you:**
  - Looked at once a week, from the act you've done most (twice or more): the Butchers of the
    Farm, the Chain Gang, the Pill Men, the Well Poisoners, the Burners, the Road Wolves.
  - Otherwise from your deepest belief and your name: the Healers at the Warehouse, the Pyre
    Folk, the Traders at the Edge, the Iron of the Gas Station, the Closed Gate.
  - A new name sticks only after two weekly looks agree, so it changes slowly.
  - It shows in Contacts, and strangers at the gate say it.
- **A price on your head:** every dark act the city hears of makes a Hostile faction likelier to
  put a price on your leader (a tenth more per crime). The price starts at 60 food, plus 5 per
  crime, and an open price grows by 5 with each new crime, up to 200.
- **Turning back:** "Let it go" on a belief. Each day it may lose a step (10%), and someone who
  came for it may leave. "Hold on to it" stops it fading.
- **Old crimes come back:** a small chance each day, growing with how many crimes there are:
  - someone you robbed steals food back;
  - someone you sold gets away and talks;
  - an old story makes the rounds and every faction likes you a little less.

**Built (step 23f).**
- **The new-game screen:** under "Your group", a choice between "Consequences" (the default)
  and "Free hand".
- **Free hand:**
  - Dark acts cost your people no morale, nobody leaves over them, and the faction mood and
    city crimes are skipped.
  - The beliefs still grow and work as normal.
  - No price on your leader's head is set over crimes, and old crimes don't come back.
- **Bot check after step 23:** 1 of 16 games wiped before day 32, the same as before.

### 14.16 Power, travel and the city (step 24)

- **Generator:**
  - brighter, wider light than fire, plus power;
  - burns **fuel**, and running out means sudden darkness. The Gas Station start finally gets
    its fuel advantage;
  - loud: it draws bigger attacks, and its lights are seen from far away.
- **Machines that need power:**
  - a **freezer**, so food stops spoiling;
  - a **powered workshop** that makes more;
  - an **electric fence**;
  - **alarms** that wake everyone when something reaches the fence;
  - a **stronger radio**.
- **Carrying home:**
  - squads can only bring so much back;
  - a **cart** carries more, then a **vehicle**: faster trips, more loot, but fuel and noise.
- **Two squads at once,** once you have the people (a scouting team and a supply team).
- **Story notes as treasure maps:** some notes point to hidden stashes ("under the third bench
  in the park").
- **Rescue missions:** a radio call (someone trapped in the Mall) with a day to get there.
  Factions answer these calls too, and may get there first.

**Build in parts:**
- **24a:** fuel and the Generator. *(done)*
- **24b:** machines on power: the Freezer, a powered Workshop and radio, a wired fence and alarms. *(done)*
- **24c:** carrying limits, a cart and a vehicle. *(done)*
- **24d:** two squads at once. *(done)*
- **24e:** notes that lead to hidden stashes, and rescue calls on the radio. *(done)*

**Built (step 24a).**
- **Fuel:** its own stock, shown in the top bar once you have any.
  - The Gas Station starts with 40, and has a tank under the forecourt (400 fuel, 8 a day by
    hand pump).
  - Hold the Truck Stop and its tank is yours too (600, 6 a day).
  - Supply trips siphon fuel from cars and tanks on the way out: most at gas stations, army posts
    and yards full of trucks. Each place holds about three trips' worth, then it's dry.
- **Generator:** 60 materials, 2×1. Off, nights only (the default), or day and night.
  - About 5 fuel a night, or about 9 a day running all day.
  - At night its floodlights light the whole base: everyone works at full speed in the dark.
  - It's loud and bright: to the Hollows it counts as 4 fires, for night attacks and for
    hordes, rain or not. Going quiet shuts it down.
  - When the fuel runs out, the lights go out at once.
- **Bot check:** 0 of 16 games wiped before day 32.

**Built (step 24b).**
- **Freezer:** 45 materials, 1×1. While the Generator is on with fuel (nights only is enough: it
  holds its cold through the day), each one keeps 120 more food from going off.
- **Powered Workshop and radio:** while the Generator runs, the Workshop makes 40% more and the
  radio finds people 50% faster. With nights only, that's only at night.
- **On the Generator's sheet:**
  - **Wire the fence** (40 materials, 4 hours): Hollows climbing it or pushing on it take 4
    damage a second. It's live only while the Generator is on.
  - **Put up alarms** (20 materials, 4 hours): sirens and a tripwire. Everyone is up in a second
    or two, faster than the Bell Line.
- **Fuel:** each machine adds 0.05 fuel an hour while it runs.
- **Night fights at the base:** with the Generator on, floodlights light every corner inside the
  fence, so your people can see what they shoot at.
- **Tests:**
  - A test attack of 70 Hollows on 8 people: 47–59 Hollows were left with a live fence and
    floodlights, against 58–60 without.
  - Bot check: 0 of 16 games wiped before day 32.

**Built (step 24c).**
- **Carrying limit:** each person carries about 25 home (a round of ammo weighs a fifth of a can of
  food). Too much and they take an even share of everything; the rest is hidden there, and the
  next squad to that place picks it up first. Siphoned fuel only fits in the room that's left.
- **At the Workshop** (with a worker):
  - **Handcart** (15 materials, 15 wood): carries 50 more; trips take a fifth longer.
  - **Pickup** (120 materials, a mechanic at the Workshop): carries 160 more and gets there in
    40% of the time. It burns 1.2 fuel for each map square, there and back, paid up front. The
    engine is heard round the place it goes, like 25 shots.
- **On the squad panel:** on foot, the cart or the pickup, with how much they can carry.
- **Wheels and the river:** carts and the pickup only cross by the highway bridge. When the
  Tollmen turn hostile, anything over the river is on foot only.
- **Lost:** if a squad doesn't come back, the cart or pickup they took is lost too.
- **Checked:** tests of the routes, the fuel and the hidden leftovers. The bot doesn't send
  squads, so there was no bot run for this part.

**Built (step 24d).**
- **A second team:** once you have 6 people, a scout, a lure or the cut of the Grid's feeder can
  go out while a squad is away, and a squad can set out while one of those is on the road.
- **One fighting squad at a time:** the second team never fights; it's for scouting and errands,
  as the plan said (a scouting team and a supply team).
- **On the map and in the bottom bar:** both teams show, each walking its own road, and both see
  through the fog round them.
- **Fewer than 6 people:** one trip at a time, as before, and the zone panel says how many people
  a second team needs.
- **Checked:** a test with a squad and a scout out at once: both came home in the same hours,
  and the place was scouted.

**Built (step 24e).**
- **Notes that lead somewhere:** six new notes, each found in one place and pointing to another
  ("under the dock of the last cabin"; "in the crushed blue sedan, row 4"; four drums of diesel
  behind the quarry's crusher).
  - Bring the note home and the place goes on the map with a red cross, even through the fog.
  - The next squad or scout to go there looks; a place you've claimed gives it up on its own.
  - It may be gone: a faction holding the place may dig it up first (you only find out when you
    look), and a place picked over before you came is empty 4 times in 10.
- **Calls for help:** with the radio staffed, from day 4, about 1 day in 7 someone calls from a
  place full of Hollows within 12 hours of the base. They can hold out a day.
  - The place pulses on the map, and the bottom bar counts down the hours.
  - Fight your way in and out with a squad in time, and they walk home with you and join.
  - The nearest faction often hears it too, and sets out; most of the time they get there first
    and take them in. Sometimes the Hollows drive them off and the call goes on.
  - Too late, and the radio goes quiet.
- **Checked:** a test of a note's lead, an emptied stash, 200 calls (about half with a faction
  going), and a rescue; the bot run: 0 of 16 games wiped.

**Built (between steps 24 and 25): territory (territory.ts).**
- **Districts:** the map is cut along its roads, the railway and the river. Each town block, and
  the country within about 2 cells of a place, belongs to the place on it; a block with no place
  of its own goes with the nearest one. Each place's drawing sits inside its own district.
- **On the map:** each district is tinted in the colour of whoever holds its place, with a line
  round each patch of one holder's land: green for you, each faction's own colour (grey for one
  you haven't met). Yours always shows; a faction's only where you know the place.
- **It has to join up:** your districts count as your land only if they link back to your base,
  across a street or over one of the ways across the river.
  - A claimed place that's cut off is hatched on the map, says "cut off", and sends half its
    supplies (the rest is lost on the way through streets that aren't yours).
  - Trips to places inside your joined-up land are never ambushed by gangs.
- **Borders:** when land you've taken (not your base alone) touches a faction's, they say so once,
  and each day it does, a faction that isn't Friendly or Allied trusts you a little less (0.5).
- **Checked:** a test (a place by the base joined up, the Sawmill over the river cut off until the
  places between are claimed, Mercy Ward souring at the border); the bot run: 1 of 16 games wiped.

### 14.16b The country round town (between steps 24 and 25)

Kestrel Falls was the whole map, and seven factions were packed into a few streets. Real groups
would spread out: a farm family stays on its farm, the prisoners stay behind their walls, the
next town over holds its own main street. So the map grows into **the country round town**, about
three times bigger, with the town in the middle and new groups living miles apart out there.

**The land.** The map runs 32 by 32 map cells (it was 16 by 20); the old town keeps its place.
A map cell is about an hour on foot, so the far corners are most of a day's walk: that's what
outposts on the road are for (14.16).
- **West: farm country.** The west road and the county road run on out between fields, hedges
  and barns. The Grange's farms, a dairy, and the grain elevator by the county road, which you
  can see from anywhere.
- **North: the deep woods.** The river comes down out of the hills into the lake above the dam.
  A summer camp in the woods on the west bank; the fire lookout on the high hill past the mast;
  up the highway, the army depot the Guard came from.
- **East: Harlan.** The main street runs on east as the state road to Harlan, the next town: a
  few streets round a main street, a water tower you can see from Kestrel Falls, and its own
  bridge over the river, up to an orchard on the far bank.
- **South: the prison road.** The railway and the highway run on south. Redfield State Prison
  at the end of its own road, a rail yard, a distribution warehouse by the highway, a new
  housing estate half built when it all ended, and a crop-duster's airstrip in the fields.

**New places worth a trip** (each a normal place: scout it, clear it, claim it):

| Place | Kind | What's there |
|---|---|---|
| Cutler Dairy | farm | Milk cows long gone wild; a dairy, a silo, a well: food and water. |
| Grain Elevator | warehouse | The tall concrete silos by the tracks: grain, if the rats left any. |
| Camp Wapiti | cabins | A summer camp on a pond in the woods: bunks, a mess hall, canoes. |
| Fire Lookout | tower | A cabin on stilts on the highest hill. From the top you see for miles: arriving there clears the fog for a long way round. |
| Camp Halder | army | The reserve depot up the highway. Overrun in the first week; the armoury may not be empty. |
| Pell's Orchard | farm | Rows of apple trees across the river from Harlan: food in the autumn. |
| Rail Yard | warehouse | Box cars on the sidings south of town: whatever was in transit. |
| Distribution Center | warehouse | A huge box by the highway with a lorry park: a bit of everything. |
| Oak Hollow | houses | A new estate, half built: show homes, bare frames, stacks of timber. |
| Airstrip | warehouse | A grass strip, a hangar and a fuel tank: materials, and fuel. |

**New factions** (each with its own home out in the country, built after the land):
- **The Grange** (west, the Grange hall and its farms): farm families who held together. They
  grow more food than anyone and want to be left alone; they trade grain for tools, ammo and
  medicine, and they don't forget a trespass.
- **The Yard** (south, Redfield State Prison): inmates and the two guards who stayed, under one
  set of rules now. Their walls are the safest in the county, and they're always short of food.
  Hard people who keep their word, and who hire out their muscle.
- **Harlan** (east, Harlan's main street): the next town over, behind barricades, with a mayor
  and a watch. They hold their bridge, and they think Kestrel Falls folk brought this on
  themselves.

**What changes.**
- Hordes walk in from the new edges of the map: down the highway from the north and up it from
  the south, along the west road, the county road and the state road from the east. They take
  longer to reach town, and they wander the country places on the way.
- The fog covers it all: you find the country the same way you found the north.
- Territory works the same out there: a far place you claim is cut off (and sends half) until
  the land between joins up, so the country is held road by road, or with outposts.
- Old saves keep what they'd seen; the new land starts in the fog.

**Built: the land (first part).**
- The map runs -10..22 by -11..21 map cells. The river comes down out of the hills into the lake and
  runs on east off the map; Harlan has its own road bridge (open to anyone, for now).
- Fields with hedges in the west, the south and round Harlan, woodlots, farms with tracks to the
  road, deep woods and more hills in the north; Harlan's streets, shops, houses and water tower.
- The ten new places, each drawn as itself on its own plot; the grain silos are on the skyline.
  Reaching the Fire Lookout clears the fog 6 cells round.
- Out in the country a place's district reaches 3.6 cells (2.2 in town), so the country places
  chain together along the roads.
- Hordes come in from the new edges, and a fifth way: the state road from the east.
- Old saves: their fog is moved onto the bigger map.
- Checked: the bot run, 1 of 16 games wiped (as before).

**Built: the three new groups (second part).**
- The Grange (farm families at the Grange hall, west), the Yard (prisoners and two guards at Redfield
  Prison, south) and Harlan (the next town, east) are in every faction table: people and supplies,
  trades, clues and a meeting, leaders and heirs, fighters for the pit, uniforms (overalls and a cap,
  prison orange, the Harlan Watch's work jackets), how they treat people who hear the Hum, their creed,
  spies, what they ask of you, and grudges and friendships with the old factions.
- Their homes are drawn: the Grange inside its ditch with the hall, barns, grain bins and a tractor;
  Redfield behind two walls with towers and its own field; Harlan's town hall with the bell tower, and
  school buses across the state road at both ends of town and across the road north.
- Harlan's water tower is on the skyline, so you can see where Harlan is from the start.
- Harlan shut their bridge to you if they turn Hostile (hordes still cross it).
- None of the three has a defector with a past yet (14.x): that can come later.
- Checked: the bot run, 0 of 16 games wiped before day 32.

### 14.16c Small places, and what you make of them (between steps 24 and 25)

Asked for: too few places to capture, and a way to turn a place into something more, like Rebuild 3.

**Small places.** 45 new places, so most town blocks and every few miles of country have something
to take. They're claimed like any place (scout, clear, claim), but they're smaller: danger 1 or 2,
and a few supplies a day. Each takes its own patch of land, so they fill the gaps between the big
places and let your land join up.

| Where | What |
|---|---|
| Kestrel Falls | 7 house streets (Willow, Birch, Pine Court, Rail, Cedar, Elm, Church), Suds Laundromat, Lucky's Tavern, the Car Wash, Kowalski Auto Body, Tire Barn, the School Bus Depot, U-Store-It, the Waterworks |
| North woods and hills | Blackwater Hunting Camp, the Ranger Station, Cutter's Cabin, the Gravel Pit, Signal Hill Trailer, Bear Creek Cabins, Halder Range, the Logging Camp, Hiller's Apiary, Riverbend and Mill Creek Farms, the Section House, the Fishing Camp, the Dam Keeper's House, the Hermit's Place, the Boarding Kennels, Larkin Farm, Ridge Cabin |
| South and west farm country | Fenton, Wheeler, Bramble, Halloran, Weaver, Miller, Kessler and Dobson Farms, Sunny Acres, the Old Schoolhouse, Van Dijk Greenhouses, Odell Hog Farm |

Harlan's own side streets have no small places: they're Harlan's.

They're drawn as what they are (a row of houses, a garage with cars in the yard, a farm, a cabin in a
clearing, a gravel pit, a firing range, log stacks, glasshouses, a red schoolhouse). On the map their
markers are a size smaller, and their names show only when you zoom in close.

**Uses.** Any place you hold (not your base) can be made into something. It costs materials, it
takes a few days, and it sends nothing while your people set it up. After that it sends what the use
makes instead of what it sent before. Going back to scavenging is free.

| Use | Cost | Days | Does | Where |
|---|---|---|---|---|
| 🌾 Fields | 10 | 4 | 8 food a day (12 on farmland); less in winter, but not in the greenhouses | houses, farms, cabins, the school, camps |
| 🔧 Workshop | 15 | 3 | 8 materials a day | shops, garages, warehouses and other buildings |
| 🪓 Woodlot | 5 | 2 | 10 wood a day, from the woods everyone shares | places in the woods |
| 🛢 Rain catch | 10 | 2 | 8 water a day | anywhere with roofs |
| 🛏 Safehouse | 10 | 2 | trips that pass it rest there, like an outpost | anywhere with a building |
| 🧱 Barricade | 20 | 3 | the factions can't just walk in and take it | anywhere |

The marker shows the use's icon. Fields you dug are still there if you lose the place and take it
back. Uses don't need people (outposts do): your people go out to it by day, like any worker.

**Built.**
- Done as above.
- "the" is now left off names like streets, farms and Harlan in sentences ("Fenton Farm", not "the
  Fenton Farm"), and "The Grange" reads "the Grange".

### 14.16d Landscape (between steps 24 and 25)

Asked for: the game is played on a phone, on its side.

- The Android app only turns sideways (either way up); the installed web app asks for landscape too.
  In a phone's browser held upright, the screen says to turn the phone on its side.
- Panels (a place, the build list, a survivor) open down the right side, under the top bar, instead
  of over the bottom half. The pause, speed and menu buttons stay in reach. The map slides left so
  what you picked stays in view beside the panel. Messages, the guide and the bottom buttons move
  over to the left part.
- The big screens (starting out, the menu) take the whole screen under the top bar.
- On a short screen the bars are slimmer, so there's more game between them.
- The bars keep clear of the notch, which is on a side now.
- The fight's squad cards and orders sit side by side.
- Checked on a phone-sized screen on its side (844 by 390): the start screens, the base, the build
  panel and the map with a place's panel.

### 14.17 People and life at the base (step 25)

- **Kids and elders:** they can't fight but do other things (elders teach skills faster, kids
  raise morale). Protecting them matters.
- **Friendships and rivalries:** two survivors work better together, or argue and lower
  morale.
- **Personal requests:** "let me look for my sister at the school". A yes becomes a small story
  trip.
- **The fallen:**
  - a **memorial** with their names and how they died;
  - sometimes a **note** they left, kept in the Journal;
  - **turned survivors:** one of your people who turned out there may be met later as a
    Hollow, still wearing their gear.
- **Pets:** a cat keeps rats out of the food store, a dog smells crawlers and warns of attacks.
- **Upkeep:**
  - **rats and rot** in food storage (a cat, sealed crates, a cool cellar);
  - buildings wear out and need repairs;
  - storms can knock the fence down.
- **Decorations:** flowers, a mural, a bench. Small morale boosts, and a base that looks lived
  in.
- **Fire signals:** a fire on the Watchtower calls a friendly faction for help, or signals
  North Light.

**Built (step 25), in kin.ts.**
- **Kids and elders:** a newcomer from the radio sometimes brings a kid or an elder (about 1 in
  7, if there's a bed). Neither can fight: they stay off squads, scouting, lures and outposts,
  and hide indoors when the Hollows come. If the Hollows wreck the building they hid in, they may
  not make it.
  - A kid works at half speed, is drawn smaller, and lifts everyone (+3 morale each, up to +8);
    losing one hits everyone hard. Kids grow up: at 15 they can fight.
  - An elder has grey hair, works a little slower, and anyone working beside them learns half
    again as fast (twice as fast at the Training Hall). Elders can keep night watch; kids can't.
- **Friends and rivals:** people who work the same job get closer each day and become friends;
  a bad day (hunger, misery, a clumsy or greedy workmate) pushes them apart, and a fistfight
  makes rivals at once. Friends at a job make it go faster and cheer each other; rivals slow it
  and sour each other's mood. Kin (a kid, an elder, a relative found) count as friends. Losing a
  friend or kin hits the one left behind much harder than the rest. Shown on each person's card.
- **Asking to go and look:** from day 5, now and then someone asks to go and look for a sister,
  a son, a wife, at a place within 10 hours. Let them go alone, send a friend with them, or say
  no (they take it badly, and some slip out at night alone).
  - The trip shows in the bottom bar. They may find them alive (they join, sometimes as a kid or
    an elder), find what happened to them (a note for the Journal), come back hurt, come back
    empty-handed, or not come back.
- **The fallen:** every grave now says how they died. A **Memorial** (10 wood) lists them, and
  lifts morale a little once anyone has died. About 1 death in 3 leaves something behind (a
  note in a boot, a letter never sent), kept in the Journal under **Left behind**, with **The
  fallen** below it.
  - Someone who dies out there with nobody to bring them home (a wiped squad, a lure caught by
    the horde, someone who went looking alone) may get up again. A later fight at that place,
    or now and then at your fence, can have them among the Hollows: in their own clothes and
    gear, greyed, their name over them. Put them down and they're at rest.
- **Pets:** a stray **cat** moves in from day 3 if there's food, and keeps most rats out of the
  food; it disappears in a long famine. From day 6 a **dog** may turn up at the gate. Take it in
  (1 food a day) and at dusk it growls at the dark when the Hollows are coming (a warning, like a
  lookout), and in a fight at the base it barks at crawlers before anyone sees them. It follows
  people by day and sleeps by the gate.
- **Upkeep:** rats eat a share of a big food store each day (worse with litter about); a cat,
  **Sealed Crates** and a **Root Cellar** cut that, and the cellar keeps 80 more food from going
  off. Buildings wear (a leak, a rotten beam), more in storms and snow, and idle hands mend them
  with materials as for fight damage. A storm can blow a stretch or two of fence down.
- **Decorations:** a **Flower Bed**, a **Bench** and a **Mural**: small morale (+2, +2, +3, up to
  +8 together), each drawn as itself.
- **Fire signals**, on the Watchtower's panel (10 wood a fire):
  - **Call for help:** the friendliest Friendly or Allied faction sees it and sends 2 to 4 people
    for two nights. If the Hollows come, they're at the fence with you, then go home (pleased if
    you held). If nothing comes they grumble; once every 5 days.
  - **Signal North Light:** a big fire pointed north, one a night. After three nights a new voice
    answers on the radio: "We see your fire in the south, Kestrel Falls. Come north." Nobody told
    them where you are. This opens the road north for the endings (step 26).
- **The base pauses during fights** (already true): the base clock stops while you fight.
- **Checked:** the bot run: 0 of 16 games wiped; across them, kids and elders arrived, friends
  and a few rivals formed, cats and dogs came, people went looking for their own, and every
  grave had its "how".

### 14.18 Endings (step 26)

As planned in section 9:
- find out what the Hum is and silence it;
- answer North Light (real, a trap, or something stranger);
- rebuild the town, with a town screen showing how close you are on each road;
- take the city by force.

A faction can get there before you. If the Grid restarts the plant, or the Choir leads the
Hollows somewhere, the city's story moves on with or without you.

**Built (step 26), in endings.ts.**
- **What North Light really is** (decided, see section 13): an army quarantine camp up past the
  Guard's line, round a relay mast on the dead north line. The Guard drove the ones who heard
  the Hum up there, by the old orders, and the Hum took the camp first. Its people never sleep:
  they keep the mast running and read the script into it, and the Hum's one low note rides under
  every word, which is why the words change and why "it is quieter here" (for them, it is).
  Nobody set a trap. The mast is how the Hum carries; that's what Ward 3's patients keep
  drawing.
- **The town screen** (🏘 Town on the map's bottom bar, and in the Menu) shows all four roads and
  what each still needs. They stack, and the game goes on after each: an ending shows its own
  page once, then "Keep playing" (or start a new game).
- **Rebuild Kestrel Falls:** five bars, all full:
  - **Land:** hold 40% of the places round town;
  - **Self-sufficient:** food and water of your own, a staffed Clinic, and power (a Generator
    with fuel, or the Grid's plant with the Grid on your side);
  - **People:** 24 people at morale 65;
  - **Peace:** every group allied with you or gone (Friendly counts half);
  - **Safe:** no open gaps, a Watchtower, a Bell Line or the alarms, 10 who can fight, 150
    rounds, and a horde held at the fence.
- **Silence the Hum:** know where it comes from (two of Mercy Ward's Ward 3 pages, or Mercy
  Ward on your side once they've learned enough), how to kill it (the Grid on your side, their
  plant in your hands, or the Grid gone), and a way past the Guard's line (someone who knows the
  crossing, the Guard on your side, or the line empty). Then send up to 4 north to the mast, 3
  days there and back, with 40 rounds or more. Someone who hears the Hum follows it straight
  there; a running plant makes it harder. They may fail, or not all come back; each try makes the
  next likelier.
  - Silenced: nobody new hears it, those who did sleep again, the Hollows gather less (fewer
    night attacks and hordes), and everyone's morale lifts. What they found goes in the Journal.
- **Answer North Light:** hold the Radio Station, have North Light answer you (three nights of
  fire from the Watchtower, or the station's transmitter), a way past the Guard's line, and 4
  food each for the road. Then lead them north: most go, a few stay to keep the base (and you
  with them), so the game goes on. What they find depends on whether the Hum is silent.
- **Rule the city:** every group gone, or their home in your hands.
- **The factions get there too:**
  - the **Choir** may walk north with their chosen from day 35, ringing their bells, and the
    Hollows follow them out of town (the streets and the hordes thin out);
  - **Mercy Ward** may try for the mast themselves from day 50: they may silence it before you
    (you get the quiet, not the ending), or lose the team;
  - the **Grid's** running plant feeds the north line: the Hum is louder and the mast harder.
- **Losing** is as before: nobody left. (The main building can be wrecked but not lost.)
- **Checked:** a test (a party to the mast failing, then silencing it; going north, 17 going and
  6 staying); the bot run: 1 of 16 games wiped (none of this happens before day 35).

### 14.19 Endless mode and phone comfort (step 27)

- **Endless mode:**
  - its own button on the start screen, and its **own save**: it never touches your story
    game, and both can run side by side;
  - harder waves every few days, and a score (days survived, people alive, zones held);
  - a personal best to beat;
  - daily challenges.
- **For the phone:**
  - **"While you were away":** a quick summary when you open the app;
  - **notifications** when the app is closed ("Your squad is home");
  - a **one-hand mode,** with the main buttons in thumb reach;
  - a **photo mode,** hiding the panels;
  - **bigger text**, and a **colour-blind** option.

**Built (step 27), in endless.ts and comfort.ts.**
- **Endless mode:** "♾ Endless mode" on the start screen and in the Menu, and "📖 Back to the
  story" to go back. Each keeps its own save (endless mode's is `holdfast-endless-v1`), so your
  story game is never touched, and the game opens on whichever you played last.
  - A new wave every 3 days: night attacks likelier (+15% each wave) and bigger (+20%), hordes
    bigger (+15%). No ending pages; the town screen still works.
  - Score: 10 a day survived, 5 a person alive, 20 a place held, plus challenges. The ♾ button on
    the bottom bar shows it, the wave, and your best; the best is kept on the phone apart from
    any save, and the last screen says if you beat it.
  - Three challenges a day (hold 3 places, store 150 food, a lookout in a Watchtower...), the same
    for everyone that day, new at midnight real time: +50 each.
- **While you were away:**
  - opening the game shows "Welcome back": when you were last here, the last few things that
    happened, and where things stand (who's out and when they're back, what's being built,
    food or water running out, who's hurt, hordes coming);
  - a game left running (not paused) runs on for up to half a day after you leave it (half a
    minute at 1×), and stops the moment anything needs you (an attack, someone at the gate); when
    you come back, a "While you were away" page says what happened. It can be turned off in the
    Menu ("Stops when you leave"). A day is a minute, so time can't run on any longer than that:
    a closed game waits for you.
- **Notifications** (Menu, 🔔): while the game runs on in the background, a note when someone is
  home, something is finished, the lookout sees them coming, or you're needed. A few at most each
  time. Tapping one opens the game. They work in the web app (on Android phones, the installed web
  app). **Left for you:** the Android app can't show them yet: it needs the Local Notifications
  plugin added (`npm install @capacitor/local-notifications`, then `npx cap sync android`, then
  build the app again), which is new native setup, so I left it.
- **Buttons in thumb reach** (Menu, 👍): with the phone on its side, the bottom bar's first button
  sits under your left thumb and the others to the right, and the speed, pause and menu buttons
  move from the top corner down to the bottom right (bottom left when a panel is open).
- **Photo mode** (Menu, 📷): hides everything but the game; the faint 📷 ✕ in the corner brings
  it back.
- **Bigger text** (🔠) makes the panels, bars and messages about a fifth bigger; **colour-blind
  colours** (🎨) swap green and red for blue and orange (in the panels, the bars and fighters'
  health). Both are kept on the phone for the story and endless alike.
- **Checked:** the bot: the story, 16 games of 32 days, none wiped; endless, 8 games: one fell on
  day 8, the other seven reached day 33 (wave 10) with 13 to 39 people and 100 from challenges.
