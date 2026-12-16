// The city map of Kestrel Falls: where the zones are, what they hold, how far away they are,
// and what each one sends home once it's claimed.

import { Cost, ResourceId, SiteId } from './data';
import { ZoneKind, generateZone } from './zonegen';
import { CORNER_STORE, LootBias, ZoneDef } from './zones';
import type { Nest } from './nests';
import type { Sighting } from './fog';
import type { Look, UseId } from './uses';

export interface CityZone {
  id: string;
  name: string;
  kind: ZoneKind | 'corner' | 'home'; // home: a faction lives here (no fights there yet)
  x: number; // position on the city map, in map cells (the map runs MAP_X0..MAP_X1, MAP_Y0..MAP_Y1: see geo.ts)
  y: number;
  danger: 1 | 2 | 3;
  desc: string;
  guess: string; // what it might hold, judging by what kind of place it is
  loot: LootBias;
  income: Cost; // per day, once claimed
  site?: SiteId; // a starting site: not on the map when it's your base
  home?: boolean; // a faction's home (see factions.ts)
  perk?: string; // what claiming it does besides sending things home
  woods?: boolean; // its wood is cut from the woods everyone shares, so it dries up when they're stripped
  small?: boolean; // a small place (14.16c): a street, a farm, a garage; named on the map only close up
  look?: Look; // how a small place is drawn
}

/** Where each starting site sits on the map. */
export const SITE_POS: Record<SiteId, { x: number; y: number }> = {
  farmstead: { x: 1.6, y: 8.6 },
  warehouse: { x: 10.1, y: 9.8 },
  gasstation: { x: 10.4, y: 6.2 },
};

/** The radio station's mast, far up the mast road in the north hills. */
export const RADIO_STATION = { x: 6.9, y: -5.9 };

/** Places drawn on the map that can't be reached yet (section 14.9: places worth finding, 17c). */
export const QUARRY = { x: 1.9, y: -2.2 };

export const CITY: CityZone[] = [
  {
    id: 'corner-store', name: 'Corner Store', kind: 'corner', x: 5.2, y: 8.2, danger: 1,
    desc: CORNER_STORE.desc, guess: 'A shop: food on the shelves, maybe odds and ends in the back.',
    loot: 'mixed', income: { food: 8, materials: 6, water: 4 },
  },
  {
    id: 'maple-row', name: 'Maple Row', kind: 'houses', x: 3.2, y: 6.2, danger: 1,
    desc: 'A street of family houses with fenced yards.', guess: 'Houses: food in the kitchens, materials in the garages.',
    loot: 'mixed', income: { food: 12, wood: 6 }, // broken-up furniture and fences
  },
  {
    id: 'diner', name: 'Diner', kind: 'diner', x: 7.4, y: 6.6, danger: 1,
    desc: 'A roadside diner with a parking lot.', guess: 'A diner: food in the kitchen.',
    loot: 'food', income: { food: 12, water: 6 },
  },
  {
    id: 'hardware', name: 'Hardware Store', kind: 'hardware', x: 7.8, y: 9.6, danger: 2,
    desc: 'A hardware store with a fenced lumber yard behind it.', guess: 'Tools and building supplies: materials.',
    loot: 'materials', income: { materials: 24 },
  },
  {
    id: 'school', name: 'High School', kind: 'school', x: 4.4, y: 10.6, danger: 2,
    desc: 'Kestrel Falls High: classrooms, lockers and a playground.', guess: 'Lockers and classrooms: a bit of everything.',
    loot: 'mixed', income: { materials: 12, food: 6 },
  },
  {
    id: 'police', name: 'Police Station', kind: 'police', x: 4.2, y: 4.6, danger: 3,
    desc: 'The police station. The gun lockers might still be full.', guess: 'Gun lockers: ammo, if nobody emptied them.',
    loot: 'ammo', income: { ammo: 12 },
  },
  {
    id: 'supermarket', name: 'Supermarket', kind: 'supermarket', x: 7.6, y: 4.6, danger: 3,
    desc: 'The big supermarket by the river, with a huge parking lot.', guess: 'Aisles and aisles of food.',
    loot: 'food', income: { food: 28, water: 14 },
  },
  {
    id: 'motel', name: 'Motel', kind: 'motel', x: 9.4, y: 2.1, danger: 2,
    desc: 'A cheap motel on the highway, across the river.', guess: 'Rooms and an office: a bit of everything.',
    loot: 'mixed', income: { materials: 8, food: 6 },
  },
  {
    id: 'pharmacy', name: 'Pharmacy', kind: 'pharmacy', x: 6.5, y: 8.7, danger: 2,
    desc: "A pharmacy on the main street, with a doctor's office next door.", guess: 'Medicine, maybe. Everyone went there first, at the end.',
    loot: 'mixed', income: { food: 4, materials: 4 },
    perk: 'Medicine: your Clinic heals and cleans bites twice as fast.',
  },
  {
    id: 'outdoor', name: 'Outdoor Store', kind: 'outdoor', x: 2.2, y: 10.9, danger: 2,
    desc: 'A camping and hunting store on the west road, with a yard full of boats and tents.', guess: 'Camping gear. Maybe a hunting rifle behind the counter.',
    loot: 'mixed', income: { ammo: 6, materials: 6, wood: 4 }, // bundles of camp firewood
  },
  {
    id: 'mall', name: 'Mall', kind: 'mall', x: 9.7, y: 8.0, danger: 3,
    desc: 'The mall by the highway: a long hall of shops and a huge parking lot.', guess: 'Shops of every kind: a bit of everything, and lots of it.',
    loot: 'mixed', income: { food: 12, materials: 12 },
  },
  {
    id: 'sawmill', name: 'Sawmill', kind: 'sawmill', x: 3.8, y: 2.0, danger: 3,
    desc: 'The old sawmill in the woods north of the river.', guess: 'A lumber yard: stacks of boards and beams.',
    loot: 'materials', income: { materials: 8, wood: 30 }, woods: true,
  },
  // The north, past the river, and the outskirts round the town (step 17a)
  {
    id: 'lake-cabins', name: 'Lake Cabins', kind: 'motel', x: 1.4, y: -5.4, danger: 2,
    desc: 'Holiday cabins on the shore of the reservoir, above the dam.', guess: 'Cabins: canned food in the cupboards, firewood by the doors.',
    loot: 'mixed', income: { food: 4, materials: 6, wood: 8 },
  },
  {
    id: 'truck-stop', name: 'Truck Stop', kind: 'gasstation', x: 11.9, y: -3.4, danger: 2,
    desc: 'A truck stop on the highway north, where the big rigs used to park overnight.', guess: 'A shop and a diner counter: food, and maybe a trucker\'s gun.',
    loot: 'food', income: { food: 10, ammo: 4, water: 4 },
  },
  {
    id: 'hollins-farm', name: 'Hollins Farm', kind: 'farmstead', x: 8.4, y: -1.2, danger: 2,
    desc: 'A big farm on the north fields, a long way from anyone.', guess: 'A barn and a farmhouse: food, if nobody got there first.',
    loot: 'food', income: { food: 26 },
  },
  {
    id: 'trailer-park', name: 'Trailer Park', kind: 'houses', x: -1.1, y: 9.6, danger: 1,
    desc: 'Rows of trailers on the west edge of town, off the county road.', guess: 'Trailers: a bit of food, a bit of junk.',
    loot: 'mixed', income: { food: 8, materials: 8 },
  },
  {
    id: 'scrapyard', name: 'Scrapyard', kind: 'warehouse', x: 13.1, y: 6.4, danger: 2,
    desc: 'A scrapyard east of the highway: stacked cars, a crusher and a shed.', guess: 'Scrap metal and parts: materials, lots of them.',
    loot: 'materials', income: { materials: 30 },
  },
  {
    id: 'feed-store', name: 'Feed Store', kind: 'hardware', x: 12.9, y: 12.2, danger: 1,
    desc: 'A farm supply store out on the county road, past the plant.', guess: 'Feed, seed and tools: food and materials.',
    loot: 'mixed', income: { food: 10, materials: 10 },
  },
  // Places worth finding, up in the north (step 17c)
  {
    id: 'quarry', name: 'Kestrel Quarry', kind: 'quarry', x: 1.9, y: -2.2, danger: 2,
    desc: "The quarry up the river: terraces cut in grey rock, the crew's trucks, the blasting shed and the old blasting pit at the bottom. The Tollmen's other home.", guess: 'Trucks, tools, and whatever the crew keep in the shed.',
    loot: 'materials', income: { materials: 12 },
    perk: 'Stone and scrap: the best materials on the map.',
  },
  {
    id: 'helicopter', name: 'Crashed Helicopter', kind: 'crash', x: 9.3, y: -3.9, danger: 3,
    desc: 'An army helicopter came down in the woods north of the fields in the first week. Nobody came for it.', guess: 'Army cases thrown clear of the wreck: ammo, and gear.',
    loot: 'ammo', income: { ammo: 4, materials: 8 }, // stripping the wreck, bit by bit
  },
  {
    id: 'checkpoint', name: 'Army Checkpoint', kind: 'checkpoint', x: 11.0, y: -6.3, danger: 3,
    desc: 'Concrete blocks and army trucks across the highway north, where the soldiers turned everyone back.', guess: 'A guard post and a supply tent: ammo, if the soldiers left any.',
    loot: 'ammo', income: { ammo: 10 },
  },
  {
    id: 'dam', name: 'The Dam', kind: 'dam', x: -0.1, y: -4.3, danger: 2,
    desc: "The dam above town, with the keeper's house and the turbine hall on the wall. Whoever holds it holds the river.", guess: "The keeper's house and the turbine hall: tools and odds and ends.",
    loot: 'materials', income: { materials: 6, water: 10 },
    perk: 'The river: hold the water low so the weir is always open, or open the sluices and flood the low town.',
  },
  {
    id: 'sleep-clinic', name: 'Sleep Clinic', kind: 'clinic', x: 12.9, y: -5.0, danger: 2,
    desc: 'The Kestrel Mercy Sleep Clinic, out on the north road: bedrooms, offices and a locked file room.', guess: 'A clinic: files, beds, maybe medicine.',
    loot: 'mixed', income: { materials: 6, food: 4 },
    perk: 'Medicine: your Clinic heals and cleans bites twice as fast.',
  },
  {
    id: 'radio-station', name: 'Radio Station', kind: 'mast', x: 6.9, y: -5.3, danger: 3,
    desc: 'The radio station on top of the hill, at the foot of the mast. Its red light still blinks every night.', guess: 'A transmitter house: spare parts, and whatever the staff left.',
    loot: 'mixed', income: { materials: 8 },
    perk: 'The mast: your Radio Tower reaches much further, and people find you faster.',
  },
  // The country round town (14.16b): far out, most of a day on foot, and nobody's land
  {
    id: 'dairy', name: 'Cutler Dairy', kind: 'farmstead', x: -6.6, y: 4.6, danger: 1,
    desc: 'A dairy farm out on the west road: a milking shed, two silos and a well. The cows went wild.', guess: 'A farm: food, and a well.',
    loot: 'food', income: { food: 14, water: 8 },
  },
  {
    id: 'grain-elevator', name: 'Grain Elevator', kind: 'warehouse', x: -3.0, y: 12.4, danger: 1,
    desc: "The grain co-op's concrete silos by the county road, the tallest thing for miles.", guess: 'Grain silos: food, if the rats left any.',
    loot: 'food', income: { food: 18 },
  },
  {
    id: 'summer-camp', name: 'Camp Wapiti', kind: 'motel', x: -5.6, y: -3.0, danger: 1,
    desc: 'A summer camp on a pond deep in the west woods: bunk cabins, a mess hall, canoes on the jetty.', guess: 'Cabins and a mess hall: a bit of everything.',
    loot: 'mixed', income: { food: 4, wood: 10, water: 4 }, woods: true,
  },
  {
    id: 'lookout', name: 'Fire Lookout', kind: 'mast', x: 2.8, y: -9.4, danger: 1,
    desc: 'A cabin on stilts on the highest hill in the county, built to watch for forest fires. From the top you can see for miles: getting there clears the fog for a long way round.', guess: 'A lookout tower: not much to take, but quite a view.',
    loot: 'mixed', income: { materials: 3 },
  },
  {
    id: 'depot', name: 'Camp Halder', kind: 'checkpoint', x: 15.6, y: -8.6, danger: 3,
    desc: 'The army reserve depot up the highway: barracks, a motor pool and an armoury behind two fences. The Guard came from here. It fell in the first week.', guess: 'An army depot: ammo, if anyone left any.',
    loot: 'ammo', income: { ammo: 10, materials: 6 },
  },
  {
    id: 'orchard', name: "Pell's Orchard", kind: 'farmstead', x: 19.4, y: -0.8, danger: 1,
    desc: "Rows of apple trees across the river from Harlan, a cider barn and the pickers' bunkhouse.", guess: 'An orchard: food.',
    loot: 'food', income: { food: 14 },
  },
  {
    id: 'rail-yard', name: 'Rail Yard', kind: 'warehouse', x: 8.9, y: 15.0, danger: 2,
    desc: 'Sidings south of town, full of box cars that never left.', guess: 'Box cars: whatever was on its way somewhere.',
    loot: 'materials', income: { materials: 16, food: 4 },
  },
  {
    id: 'distribution', name: 'Distribution Center', kind: 'warehouse', x: 14.6, y: 15.8, danger: 3,
    desc: 'A huge grey box by the highway with a lorry park round it: the warehouse that stocked every shop in the county.', guess: 'A big warehouse: a bit of everything, and plenty of it.',
    loot: 'mixed', income: { food: 12, materials: 12 },
  },
  {
    id: 'oak-hollow', name: 'Oak Hollow', kind: 'houses', x: 0.8, y: 15.2, danger: 1,
    desc: 'A new estate south of town, half built when it all ended: show homes, bare frames and stacks of timber.', guess: 'New houses: timber and building supplies.',
    loot: 'materials', income: { materials: 10, wood: 8 },
  },
  {
    id: 'airstrip', name: 'Airstrip', kind: 'warehouse', x: -5.6, y: 17.2, danger: 1,
    desc: "A crop-duster's grass strip out in the fields: a hangar, a fuel tank and a windsock.", guess: 'A hangar: tools and spare parts.',
    loot: 'materials', income: { materials: 10 },
  },
  // The factions' homes. They look like any unscouted place until you meet who lives there.
  {
    id: 'bridge', name: 'Highway Bridge', kind: 'home', home: true, x: 11.1, y: 3.9, danger: 3,
    desc: 'The highway bridge over the river: the only one left standing.', guess: 'A bridge. Cars parked across it, like a wall.',
    loot: 'mixed', income: {},
  },
  {
    id: 'church', name: 'Old Church', kind: 'home', home: true, x: 1.0, y: 5.5, danger: 2,
    desc: 'A stone church at the edge of the fields.', guess: 'A church. Somebody keeps the candles lit.',
    loot: 'mixed', income: {},
  },
  {
    id: 'hospital', name: 'Hospital', kind: 'home', home: true, x: 5.8, y: 5.9, danger: 3,
    desc: 'Kestrel Mercy Hospital, in the middle of town.', guess: 'The hospital. A few windows are boarded from the inside.',
    loot: 'mixed', income: {},
  },
  {
    id: 'plant', name: 'Power Plant', kind: 'home', home: true, x: 8.6, y: 11.2, danger: 3,
    desc: 'The town power plant, with its cooling tower and substation.', guess: 'The power plant. Off since spring, they said.',
    loot: 'mixed', income: {},
  },
  {
    id: 'town-square', name: 'Town Square', kind: 'home', home: true, x: 6.0, y: 4.4, danger: 3,
    desc: 'The Town Hall, the Kestrel Savings & Loan and the shops round the square, walled in with buses and shop shutters.', guess: 'The square. The gaps between the buildings have been walled up.',
    loot: 'mixed', income: {},
  },
  // Out in the country (14.16b)
  {
    id: 'grange', name: 'The Grange', kind: 'home', home: true, x: -6.5, y: 9.3, danger: 2,
    desc: 'The Grange hall out on the west road, with its barns and silos, and fields all round behind fresh-dug ditches.', guess: 'A farm hall. The fields round it are planted, in rows.',
    loot: 'mixed', income: {},
  },
  {
    id: 'prison', name: 'Redfield Prison', kind: 'home', home: true, x: 5.6, y: 18.0, danger: 3,
    desc: 'Redfield State Prison, at the end of its own road: cell blocks, a yard, two walls and the towers.', guess: 'The prison. Someone walks the wall at night with a torch.',
    loot: 'mixed', income: {},
  },
  {
    id: 'harlan-main', name: 'Harlan', kind: 'home', home: true, x: 18.6, y: 8.4, danger: 3,
    desc: 'Harlan, the next town east: its main street walled off with buses at both ends, the town hall in the middle.', guess: 'A small town. Its main street is barricaded, and a bell rings every hour.',
    loot: 'mixed', income: {},
  },
  {
    id: 'farmstead', name: 'Farmstead', kind: 'farmstead', site: 'farmstead', ...SITE_POS.farmstead, danger: 1,
    desc: 'An old farm past the edge of town, with a barn and fields.', guess: 'A barn and a farmhouse: food.',
    loot: 'food', income: { food: 24 },
  },
  {
    id: 'warehouse', name: 'Warehouse', kind: 'warehouse', site: 'warehouse', ...SITE_POS.warehouse, danger: 2,
    desc: 'A loading yard on the industrial side of town.', guess: 'Crates and pallets: materials.',
    loot: 'materials', income: { materials: 28 },
  },
  {
    id: 'gasstation', name: 'Gas Station', kind: 'gasstation', site: 'gasstation', ...SITE_POS.gasstation, danger: 2,
    desc: 'A roadside gas station on the main highway.', guess: 'A little shop: snacks and canned food.',
    loot: 'food', income: { food: 8, ammo: 6 },
  },
];

/** The small places (14.16c): a street of houses, a garage, a farm, a cabin in the woods. Each takes
 *  a block of town or a stretch of country, so there's land to take everywhere, not only round the
 *  big places. [id, name, look, fight map, x, y, danger, a day once claimed, what it is, what it might hold, in the woods] */
type Small = [string, string, Look, ZoneKind, number, number, 1 | 2 | 3, Cost, string, string, boolean?];
const SMALL: Small[] = [
  // Kestrel Falls: the streets with no big place on them
  ['willow-street', 'Willow Street', 'row', 'houses', 5.55, 12.8, 1, { food: 3, wood: 2 }, 'A short street of small houses at the south end of town, most of their doors kicked in.', 'Houses: kitchens, garages, sheds.'],
  ['birch-street', 'Birch Street', 'row', 'houses', 3.55, 12.55, 1, { food: 3, wood: 2 }, 'Bungalows with carports. One still has a fishing boat on a trailer in the drive.', 'Houses: kitchens, garages, sheds.'],
  ['pine-court', 'Pine Court', 'row', 'houses', 1.8, 12.8, 1, { food: 3, wood: 2 }, 'A cul-de-sac of newer houses on the edge of town, the lawns gone to hay.', 'Houses: kitchens, garages, sheds.'],
  ['rail-street', 'Rail Street', 'row', 'houses', 8.05, 12.8, 1, { food: 2, materials: 2 }, 'Railroad houses in a row along the tracks, narrow and close together.', 'Houses: kitchens, garages, sheds.'],
  ['cedar-lane', 'Cedar Lane', 'row', 'houses', 10.55, 12.8, 1, { food: 3, wood: 2 }, 'Houses backing onto the highway behind a sound wall. You can hear the wind in the wires.', 'Houses: kitchens, garages, sheds.'],
  ['elm-street', 'Elm Street', 'row', 'houses', 3.55, 8.55, 1, { food: 3, wood: 2 }, 'Old two-storey houses with porches, between the police station and the school.', 'Houses: kitchens, attics, garages.'],
  ['church-street', 'Church Street', 'row', 'houses', 1.8, 6.8, 1, { food: 4, wood: 1 }, 'The houses by the church. Older folk lived here, with vegetable gardens out back.', 'Houses: pantries and garden sheds.'],
  ['laundromat', 'Suds Laundromat', 'shop', 'diner', 9.8, 4.8, 1, { materials: 3, water: 3 }, 'A laundromat and a nail salon under one long flat roof, by the supermarket lot.', 'A shop: soap, bleach, coins in the machines.'],
  ['tavern', "Lucky's Tavern", 'shop', 'diner', 14.3, 4.3, 1, { food: 2, water: 3 }, 'A roadhouse bar by the bridge, neon beer signs in the windows and a gravel lot.', 'A bar: bottled water, snacks, whatever is under the counter.'],
  ['car-wash', 'Car Wash', 'garage', 'gasstation', 12.55, 4.8, 1, { water: 5 }, 'A drive-through car wash. Its tanks hold rainwater, and the vacuum stalls make good cover.', 'Tanks and a pump room: water, some tools.'],
  ['auto-body', 'Kowalski Auto Body', 'garage', 'gasstation', 14.3, 9.3, 2, { materials: 6 }, 'A body shop with three bays and a yard of half-fixed cars.', 'A garage: tools, parts, scrap.'],
  ['tire-barn', 'Tire Barn', 'garage', 'warehouse', 12.05, 8.55, 1, { materials: 5 }, 'A tyre place on the highway. Stacks of tyres, and an air compressor you can work by hand.', 'A garage: tools, parts, scrap.'],
  ['bus-depot', 'School Bus Depot', 'garage', 'warehouse', 11.8, 10.55, 2, { materials: 6 }, "The county's yellow buses in rows. Some still have school bags on the seats from the last day.", 'A depot: fuel, tools, parts.'],
  ['storage', 'U-Store-It', 'garage', 'warehouse', 13.3, 10.55, 2, { materials: 4, food: 2 }, "Rows of storage units, each one somebody's whole life behind a padlock.", 'Storage units: anything at all.'],
  ['waterworks', 'Waterworks', 'tank', 'warehouse', 14.3, 12.8, 2, { water: 8 }, 'The town pumping station and its round tank. The pumps are dead, but the tank still fills when it rains.', 'A pump house: water, pipe, tools.'],
  // The woods and hills north of the river
  ['hunting-camp', 'Blackwater Hunting Camp', 'cabin', 'houses', -8.7, -9.7, 2, { wood: 3, ammo: 1 }, 'A hunters\' camp at the end of a logging road: bunk cabins, a skinning shed, a gun safe.', 'A hunting camp: ammo, maybe, and dried meat.', true],
  ['ranger-station', 'Ranger Station', 'cabin', 'checkpoint', -3.7, -8.7, 1, { wood: 2, materials: 2 }, 'The state forest ranger post: an office, a fire truck shed and a radio aerial.', 'An office and sheds: tools, maps, first aid.', true],
  ['cutters-cabin', "Cutter's Cabin", 'cabin', 'houses', -0.45, -9.7, 1, { wood: 4 }, 'A log cabin high in the hills, with a woodpile as long as the house.', 'A cabin: wood, and a root cellar.', true],
  ['gravel-pit', 'Gravel Pit', 'pit', 'quarry', 8.55, -9.7, 2, { materials: 5 }, 'A gravel pit cut into the hill, a crusher and two dump trucks down at the bottom.', 'Machines and a site office: materials.'],
  ['signal-hill', 'Signal Hill Trailer', 'cabin', 'houses', 12.3, -9.7, 1, { wood: 2, food: 1 }, 'A trailer on the ridge with a satellite dish and a fenced vegetable patch. Someone lived out here on purpose.', 'A trailer: tins, and a well-kept shed.', true],
  ['bear-creek', 'Bear Creek Cabins', 'cabin', 'motel', 19.3, -9.7, 1, { wood: 3, food: 1 }, 'Holiday cabins by a creek, with a carved wooden bear by every door.', 'Cabins: a bit of everything.', true],
  ['range', 'Halder Range', 'range', 'checkpoint', 20.55, -6.2, 3, { ammo: 3 }, "The army's firing range past Camp Halder: earth banks, target frames and a locked ammo bunker.", 'An ammo bunker, if the soldiers left anything.'],
  ['logging-camp', 'Logging Camp', 'logs', 'sawmill', 16.8, -3.95, 2, { wood: 7 }, "A logging crew's camp: stacks of logs, a skidder and a trailer office.", 'Logs and machines: wood, fuel, tools.', true],
  ['apiary', "Hiller's Apiary", 'farm', 'farmstead', 15.05, -0.2, 1, { food: 4 }, 'A farmhouse with rows of beehives behind it. The bees are still at it, with nobody to take the honey.', 'A farm: honey, jars, a pantry.'],
  ['riverbend-farm', 'Riverbend Farm', 'farm', 'farmstead', 17.3, 2.05, 1, { food: 5 }, 'A dairy farm on a bend of the river, the milking shed open and the herd long gone.', 'A farm: a pantry and a barn.'],
  ['mill-creek', 'Mill Creek Farm', 'farm', 'farmstead', 20.55, 2.55, 1, { food: 5 }, 'A farm by an old stone mill on the creek. The wheel still turns.', 'A farm: a pantry and a barn.'],
  ['section-house', 'Section House', 'cabin', 'houses', 5.3, -1.7, 1, { materials: 2, wood: 2 }, 'The old railroad section house by the tracks, where the track crew lived. Tools in the shed.', 'A house and a tool shed.'],
  ['fishing-camp', 'Fishing Camp', 'cabin', 'houses', -2.45, 1.3, 1, { food: 3, wood: 1 }, 'Shacks and a dock on the north bank, nets drying on poles.', 'Shacks: nets, tackle, tins.'],
  ['keepers-house', "Dam Keeper's House", 'row', 'houses', -2.45, -1.95, 1, { materials: 2, food: 2 }, 'The house that came with the job of keeping the dam, below it on the north bank.', 'A house and a workshop.'],
  ['hermit', "The Hermit's Place", 'cabin', 'houses', -3.7, -5.45, 1, { wood: 3 }, 'A shack in the woods with tin cans strung round it on fishing line. Somebody didn\'t want visitors.', 'A shack: whatever he hoarded.', true],
  ['kennels', 'Boarding Kennels', 'farm', 'farmstead', -5.45, 0.3, 1, { food: 2, materials: 2 }, 'Dog kennels on a back road. The runs are empty and the gates hang open.', 'Kennels: dog food, wire, sheds.'],
  ['larkin-farm', 'Larkin Farm', 'farm', 'farmstead', -8.7, 0.55, 1, { food: 5 }, 'A hill farm at the edge of the woods, with sheep pens and a stone wall round the yard.', 'A farm: a pantry and a barn.'],
  ['ridge-cabin', 'Ridge Cabin', 'cabin', 'houses', -8.7, -5.7, 1, { wood: 3 }, 'A cabin on the ridge with a view of the whole valley, and the whole valley a view of it.', 'A cabin: wood, tins.', true],
  // The farm country south and west
  ['fenton-farm', 'Fenton Farm', 'farm', 'farmstead', -2.95, 6.05, 1, { food: 5 }, 'A family farm on the west road, with a fruit stand at the gate still painted "SWEET CORN".', 'A farm: a pantry and a barn.'],
  ['wheeler-farm', 'Wheeler Farm', 'farm', 'farmstead', -8.7, 13.55, 1, { food: 5 }, 'A big farm out west, its fields of winter wheat gone to seed.', 'A farm: a pantry and a barn.'],
  ['bramble-farm', 'Bramble Farm', 'farm', 'farmstead', -8.7, 19.55, 1, { food: 5 }, 'A run-down farm in the far corner of the county, the yard full of old machines.', 'A farm: a barn full of junk.'],
  ['sunny-acres', 'Sunny Acres', 'farm', 'farmstead', -2.45, 16.05, 1, { food: 5 }, 'A hobby farm with goats, a pond and a painted sign. The goats are still here.', 'A farm: a pantry and a barn.'],
  ['schoolhouse', 'Old Schoolhouse', 'schoolhouse', 'school', -1.2, 19.55, 1, { materials: 3, food: 1 }, 'A one-room schoolhouse from the old days, kept as a museum, with a bell in its little tower.', 'Desks, books and a wood stove.'],
  ['halloran-farm', 'Halloran Farm', 'farm', 'farmstead', 2.3, 19.3, 1, { food: 5 }, 'A farm across the fields from the prison. Its people left the first week, and the prison is why.', 'A farm: a pantry and a barn.'],
  ['weaver-farm', 'Weaver Farm', 'farm', 'farmstead', 10.05, 19.55, 1, { food: 5 }, 'A farm by the railway, with a siding where the grain cars used to load.', 'A farm: a pantry and a barn.'],
  ['greenhouses', 'Van Dijk Greenhouses', 'greenhouse', 'farmstead', 13.05, 18.55, 1, { food: 6 }, 'Long glasshouses of tomatoes and flowers, half the panes broken. What grew on inside has gone wild.', 'Glasshouses: food, if it\'s the season.'],
  ['miller-farm', 'Miller Farm', 'farm', 'farmstead', 16.3, 19.55, 1, { food: 5 }, 'A farm on the county line, with a windmill pumping water into a trough for nobody.', 'A farm: a pantry and a barn.'],
  ['odell-hogs', 'Odell Hog Farm', 'farm', 'farmstead', 18.3, 16.55, 1, { food: 6 }, 'A hog farm south of Harlan. The pigs got out and went wild, and you can hear them in the woods.', 'A farm: feed, a smokehouse.'],
  ['kessler-farm', 'Kessler Farm', 'farm', 'farmstead', 20.55, 13.8, 1, { food: 5 }, 'A Harlan family\'s farm, left when they moved inside the barricades.', 'A farm: a pantry and a barn.'],
  ['dobson-farm', 'Dobson Farm', 'farm', 'farmstead', 20.55, 19.55, 1, { food: 5 }, 'A lonely farm at the end of a long track, curtains still drawn.', 'A farm: a pantry and a barn.'],
];

for (const [id, name, look, kind, x, y, danger, income, desc, guess, woods] of SMALL) {
  const loot: LootBias = income.ammo ? 'ammo' : (income.food ?? 0) > (income.materials ?? 0) ? 'food' : (income.materials ?? 0) > 0 ? 'materials' : 'mixed';
  CITY.push({ id, name, kind, x, y, danger, desc, guess, loot, income, look, small: true, ...(woods ? { woods: true } : {}) });
}

export const CLAIM_COST = 10; // materials
export const REGROW_CLEARED_DAYS = 1; // a cleared, unclaimed zone gets a shambler this often
export const REGROW_UNCLEARED_DAYS = 2;
export const REGROW_CAP = 1.5; // times the starting number

/** What the game remembers about each zone. */
export interface ZoneRecord {
  scouted: boolean;
  undead: number; // shamblers in it now
  start: number; // how many it started with
  searched: number[]; // tile indexes of crates and shelves already searched
  claimed: boolean;
  found: string[]; // ids of notes already taken from here
  holder?: string | null; // a faction that has moved in (a FactionId)
  guards?: number; // how many of the holder's people are posted here (real members)
  dropped?: string[]; // gear the fallen left here (GearIds)
  nest?: Nest; // the Hollows have made a nest here (nests.ts)
  burned?: number; // the day a fire burned here (a nest, a fight): the map stays black (step 17d)
  picked?: boolean; // picked over before you came: half the crates are empty (step 17c)
  seen?: Sighting; // what you saw the last time you looked (fog.ts): the map shows this when it's out of sight
  use?: UseId; // what you made it into (uses.ts)
  useAt?: number; // the game hour it's ready
}

export const cityZone = (id: string) => CITY.find((z) => z.id === id);

/** The zones on this game's map: every zone except the site you started at. */
export function zonesFor(site: SiteId): CityZone[] {
  return CITY.filter((z) => z.site !== site && !z.home);
}

/** The factions' home zones. */
export const HOMES = CITY.filter((z) => z.home);

const ICON: Record<ResourceId, string> = { food: '🥫', materials: '🔩', wood: '🪵', ammo: '🎯', water: '💧' };
export const incomeText = (c: Cost) =>
  (Object.keys(c) as ResourceId[]).map((k) => `${ICON[k]} ${c[k]}`).join(' ') + ' a day';

export const LOOT_TEXT: Record<LootBias, string> = {
  food: 'Mostly food.',
  materials: 'Mostly materials.',
  ammo: 'Ammo in the lockers, some food.',
  mixed: 'A bit of everything.',
};

/** A number from a string, mixed with the game's seed: each zone's map seed. */
function hash(seed: number, text: string): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 2654435761) >>> 0;
  return h;
}

const defs = new Map<string, ZoneDef>();
/** The fight map of a faction's home once it stands empty: the nearest kind of place. */
const RUIN_KIND: Record<string, ZoneKind> = { bridge: 'outdoor', church: 'school', hospital: 'clinic', plant: 'warehouse', 'town-square': 'mall' };

/** The fight map of a zone (made once per game and kept). */
export function zoneDef(seed: number, z: CityZone): ZoneDef {
  const key = `${seed}:${z.id}`;
  const hit = defs.get(key);
  if (hit) return hit;
  const kind = z.kind === 'home' ? RUIN_KIND[z.id] : z.kind; // an empty home, after its people fell (step 20a)
  if (!kind) throw new Error(`No fight map for ${z.id}`);
  const def: ZoneDef =
    z.kind === 'corner'
      ? { ...CORNER_STORE, loot: z.loot }
      : {
          id: z.id, name: z.name, desc: z.desc, loot: z.loot,
          danger: '', holds: LOOT_TEXT[z.loot],
          map: generateZone(kind as ZoneKind, hash(seed, z.id), z.danger),
        };
  defs.set(key, def);
  return def;
}

/** How many shamblers a zone's map starts with. */
export function startingUndead(def: ZoneDef): number {
  let n = 0;
  for (const row of def.map) for (const ch of row) if (ch === 'z' || ch === 'Z') n++;
  return n;
}

/** The easiest zones start a little emptier, so your first fights are a fair lesson. */
export const EASY_ZONE_SHARE = 0.7;

/** Each game a few places were picked over before you came (step 17c), so the map is never learned by heart. */
export const PICKED_SHARE = 0.25;

export function newRecord(seed: number, z: CityZone): ZoneRecord {
  const def = zoneDef(seed, z);
  const n = Math.round(startingUndead(def) * (z.danger === 1 ? EASY_ZONE_SHARE : 1));
  const rec: ZoneRecord = { scouted: false, undead: n, start: n, searched: [], claimed: false, found: [] };
  const h = hash(seed ^ 0x9e37, z.id);
  if ((h % 1000) / 1000 < PICKED_SHARE && z.kind !== 'corner') {
    // Half the crates and shelves are already empty, which ones depends on the game
    const w = def.map[0].length;
    def.map.forEach((row, y) => [...row].forEach((ch, x) => {
      if ((ch === 'L' || ch === 'S') && hash(h, `${x},${y}`) % 2 === 0) rec.searched.push(y * w + x);
    }));
    rec.picked = true;
  }
  return rec;
}

/** Names that read without "the": streets, farms, and places named for their people. */
const NO_THE = /(Street|Court|Lane|Farm|Acres)$|'s |^(Kowalski|U-Store-It|Bear Creek|Signal Hill|Van Dijk|Harlan$)/;

/** "the Diner", but "Maple Row": how a zone's name reads in a sentence. */
export function the(name: string, capital = false): string {
  if (name === 'Maple Row' || NO_THE.test(name)) return name;
  if (name.startsWith('The ')) return capital ? name : `the ${name.slice(4)}`;
  return `${capital ? 'The' : 'the'} ${name}`;
}
