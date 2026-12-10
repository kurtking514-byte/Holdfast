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
| Materials (wood/scrap) | Buildings, walls, barricades | Workshops, salvage yard, zones |
| Ammo | Ranged fighting | Armory (made from materials) |
| Medicine | Healing, curing infection | Clinic, pharmacy zones |
| Fuel | Generators, fire traps, vehicles | Fuel depot zones |
| Power | Lights, alarms, advanced buildings | Generators, later solar |

### Buildings (first set)
- **Shelter:** housing. More survivors need more beds.
- **Farm / Kitchen:** food. Kitchens turn raw food into more meals.
- **Workshop:** materials and repairs.
- **Armory:** turns materials into ammo and weapons.
- **Clinic:** heals injuries and treats bites before they turn.
- **Watchtower:** sees far at night and gives ranged dots a height bonus.
- **Walls and gates:** levels from wood to scrap metal to concrete.
- **Generator:** power for lights and alarms. It is **noisy** and attracts the undead.
- **Radio tower:** finds new zones and survivors, and warns you before hordes arrive.
- **Research bench:** unlocks blueprints found out on the map.

### What makes building interesting
- **Neighbors matter.** A kitchen next to a farm works faster. A clinic next to the generator
  makes patients unhappy. A workshop next to the walls repairs them faster.
- **Noise and light.** Busy, loud, bright bases attract more undead. You trade speed for stealth.
- **Workers are people.** Every building needs survivors assigned to it, and each survivor has
  skills (see section 6).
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
  hit does 3, a bullet 6. A survivor who drops to 0 is dead for good. Injuries heal on the way
  home for now (bites and infection come in step 6).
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

### 5.6 Other survivors (later)
Not every enemy is undead. Human groups like raiders or traders have real plans: they trade,
demand payment, steal from your zones, or lead a horde into you on purpose. They make the map
feel alive.

---

## 6. Survivors

Every dot is a person with:
- A **name**, a **skill** (builder, farmer, medic, shooter, scout, mechanic) and a **trait**
  (brave, clumsy, night owl, quiet, leader...).
- **Experience:** they get better at what they do often.
- **Needs:** food, rest and morale. Unhappy survivors work slower and might leave.
- **Injuries and infection:** they need clinic time, and bites must be treated fast.

Losing a veteran should hurt. That's what makes risky orders feel tense.

---

## 7. Winning and losing

- **Lose:** your base falls (no survivors left, or the main building is destroyed).
- **Win (story mode):** reach and secure a final goal, for example claim the radio station and
  call for rescue, or reach a safe zone with enough survivors.
- **Endless mode (later):** survive as many days as you can while the director keeps
  escalating.

---

## 8. Phone controls

- **Tap** to select a dot or building, **drag** to box-select a squad.
- **Tap the ground** to move, **tap an object** to use it.
- **Big pause button** that is always visible. Orders can be given while paused.
- **Pinch** to zoom, **two fingers** to pan.
- Buttons must be big enough for thumbs. Nothing important goes in the corners where hands
  cover the screen.
- Plays in **portrait** (one hand) or **landscape**. We pick one first. Landscape probably works
  better for fights.

---

## 9. How we'll build it (tech)

- A **web game** that runs in a phone's browser. Easy to test, with no app store needed. It can
  be wrapped as a real phone app later.
- Plan: **TypeScript** (JavaScript with safety checks) plus a simple 2D game library such as
  **Phaser**, or plain HTML canvas. Dots and simple shapes keep the art cheap.
- Game saves on the phone itself at first.

---

## 10. Build order (small steps, each one playable)

We build in small slices so there's always something you can play and test.

1. **Base prototype:** a grid, placing a few buildings, resources ticking up, survivors assigned
   to jobs, and pause. *(Done, plus pixel art and the three starting sites.)*
2. **Combat prototype:** one zone map, dots that move on command, shamblers that hear and chase
   noise, doors and barricades. *(Done: the Corner Store zone, reached with the Scavenge button.)*
3. **Connect them:** a simple city map where clearing a zone gives resources back home.
4. **Smarter undead:** flocking, horde push, runners, brutes and screamers, and day/night.
5. **The director:** adapting spawns to the player's habits.
6. **Survivor depth:** skills, traits, morale, injuries and infection.
7. **More content:** more buildings, zones and undead types, plus raiders.
8. **Polish:** sounds, effects, tutorial, balance, and the phone app wrapper.

---

## 11. Open questions (to decide later)

- Setting and tone: realistic and grim, or a bit lighter?
- Portrait or landscape?
- Does one fight happen while time keeps running at the base, or does the base pause during
  fights?
- How long is one full game: a few hours, or many days of short sessions?
- Final name.
