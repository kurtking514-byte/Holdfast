// The story of Kestrel Falls, told in small pieces: notes found in zones and messages the
// Radio Tower picks up. All of it ends up in the Journal.

import type { LeadDef } from './leads';

export interface Note {
  id: string;
  title: string;
  text: string;
  zone: string; // the city zone it is hidden in
  lead?: LeadDef; // it says where something else was hidden (leads.ts, step 24e)
}

export const NOTES: Note[] = [
  // Notes that lead somewhere else (step 24e)
  {
    id: 'lead-napkin', zone: 'trailer-park', title: 'A map on a napkin',
    text: 'The lake, three cabins, and an X under the dock of the last one. "Spare everything. Tins, shells. If I\'m not there, take it and go. R."',
    lead: { zone: 'lake-cabins', where: 'under the dock of the last cabin', res: { food: 25, ammo: 10 }, found: 'a tin trunk lashed under the dock: tins, and a box of shells.' },
  },
  {
    id: 'lead-evidence', zone: 'police', title: 'An evidence log',
    text: 'SEIZED: 2 cases 12-gauge, unlicensed. Stored in the crushed blue sedan, row 4, Dale\'s yard. Paperwork pending. (It never came.)',
    lead: { zone: 'scrapyard', where: 'in the crushed blue sedan, row 4', res: { ammo: 30 }, found: 'two cases of shotgun shells in the boot of a flattened blue sedan.' },
  },
  {
    id: 'lead-kids', zone: 'school', title: 'A treasure map, in crayon',
    text: 'TRESURE. Behind the sawmill, under the big blue tarp, 20 steps from the saw. DO NOT TELL TYLER. A skull and crossbones, coloured in very carefully.',
    lead: { zone: 'sawmill', where: 'under the big blue tarp behind the saw', res: { food: 12, wood: 15 }, morale: 3, found: 'a kids\' den under a tarp: comics, candy bars, soup tins and a stack of good boards. Everyone laughs when they hear.' },
  },
  {
    id: 'lead-room4', zone: 'pharmacy', title: 'A note in a prescription bag',
    text: 'Lena: Room 4 at the motel, under the mattress. Water, food, the good stuff. If I don\'t come back, it\'s yours. Love you. M.',
    lead: { zone: 'motel', where: 'under the mattress in Room 4', res: { water: 30, food: 15 }, found: 'Room 4: jugs of water and a sack of food under the bed. Nobody came back for it.' },
  },
  {
    id: 'lead-dispatch', zone: 'truck-stop', title: 'A dispatch sheet',
    text: 'Fuel drop for the quarry crew: 4 drums diesel, behind the crusher, under the green sheeting. Signed off, never picked up.',
    lead: { zone: 'quarry', where: 'behind the crusher, under the green sheeting', fuel: 60, found: 'four drums of diesel behind the crusher. Most of it is still good.' },
  },
  {
    id: 'lead-order', zone: 'hardware', title: 'An order slip',
    text: 'PAID IN FULL: 12 sacks seed corn, 6 rolls fence wire, 2 boxes nails. HELD IN THE BACK LOFT AT THE FEED STORE FOR PICKUP.',
    lead: { zone: 'feed-store', where: 'in the back loft', res: { food: 20, materials: 25 }, found: 'the loft at the feed store: sacks of corn, fence wire and nails, all paid for.' },
  },
  {
    id: 'corner-flyer', zone: 'corner-store', title: 'A shopping list',
    text: 'Batteries. Earplugs (ALL of them). Sleeping pills. It is written on the back of a flyer: "Can\'t sleep? Hearing things? Kestrel Mercy Sleep Clinic. Walk-ins welcome."',
  },
  {
    id: 'maple-diary', zone: 'maple-row', title: 'A diary, kitchen drawer',
    text: 'Third night of the hum. Dan says it\'s the power plant. I asked at the plant gate and they said the turbines have been off since spring. Then what are we hearing?',
  },
  {
    id: 'maple-kid', zone: 'maple-row', title: 'A child\'s drawing',
    text: 'Crayon. A house, a family of four, and a black scribble over the town with wavy lines coming out of it. Underneath: "THE SOUND". Two of the family are colored grey.',
  },
  {
    id: 'diner-pad', zone: 'diner', title: 'An order pad',
    text: 'Table 3 didn\'t eat. Didn\'t talk. Just sat facing north with their eyes open until close. Left a tip, though.',
  },
  {
    id: 'motel-log', zone: 'motel', title: 'The front desk log',
    text: 'Room 4 asked to move again. Says the hum is louder on the north side. Room 4 hasn\'t slept in a week. Neither have I. Moved them to Room 9.',
  },
  {
    id: 'school-notice', zone: 'school', title: 'A notice from the principal',
    text: 'Students who report hearing a humming sound at night must be sent to the nurse\'s office. Do not discuss it in class. Parents will be called. Kestrel Mercy has asked for names.',
  },
  {
    id: 'police-report', zone: 'police', title: 'An incident report',
    text: 'Call 1142: neighbor "standing in the yard since Tuesday, won\'t answer". On arrival, subject unresponsive, eyes open, humming. Subject bit an officer. Kestrel Mercy asks that all cases go to Ward 3. Alive, not to the morgue.',
  },
  {
    id: 'police-memo', zone: 'police', title: 'A memo on the board',
    text: 'THEY COME TO SIRENS. Do NOT run sirens anywhere in town. Lights only. Shots only when there is no other choice. Every shot is a dinner bell.',
  },
  {
    id: 'market-note', zone: 'supermarket', title: 'A note on the storeroom door',
    text: 'Took what we could carry and crossed the river. The men on the bridge wanted five cans each to let us over. FIVE CANS A HEAD. Who made them the law?',
  },
  {
    id: 'hardware-receipt', zone: 'hardware', title: 'The last receipt',
    text: '40 brass bells. 12 oil lanterns. 200 ft of chain. Paid in cash. The customer said, "They\'re not dead, they\'re lost. Somebody has to show them the way."',
  },
  {
    id: 'warehouse-log', zone: 'warehouse', title: 'A shift log',
    text: 'A crew in orange vests came by for copper wire and diesel. Said they\'ll have the plant running by winter and light up the whole town. I told them generators are loud. They didn\'t care.',
  },
  {
    id: 'farm-note', zone: 'farmstead', title: 'A note in the barn',
    text: 'The cows hear it too. They stand at the fence facing north all night and won\'t come in. The dog stopped barking on Sunday. I don\'t know where the dog is.',
  },
  {
    id: 'gas-sign', zone: 'gasstation', title: 'A sign taped to a pump',
    text: 'NORTH LIGHT IS REAL. We heard it on the radio. Gone north, by the back roads. Don\'t wait for us.',
  },
  {
    id: 'pharmacy-pad', zone: 'pharmacy', title: 'A prescription pad',
    text: "Standing order from Kestrel Mercy: anyone who reports the hum gets sleeping pills and a referral to Ward 3. No refills without the Ward's stamp. Scribbled under it: The pills don't stop the hum. They just stop you minding it.",
  },
  {
    id: 'outdoor-tag', zone: 'outdoor', title: 'A note on the gun counter',
    text: "Hunters quit going up north. They say the deer stand in the clearings by the radio mast, all facing the same way, and don't run when you walk right up to them. Sold my last box of earplugs today. Kept a pair for me.",
  },
  {
    id: 'mall-guard', zone: 'mall', title: "A security guard's notebook",
    text: 'Night 9. Counted fourteen people in the food court at 3 a.m. No idea how they got in. They just sat there, facing north, humming. Called Kestrel Mercy. They said keep them calm and a van will come for them. No van came.',
  },
  {
    id: 'sawmill-chalk', zone: 'sawmill', title: 'Chalk on the shed door',
    text: "The hum is quieter on this side of the river, but closer. Like it comes down off the hill. The foreman took the night shift up the mast road on Friday to see. Only he came back. He won't talk about it. He just smiles.",
  },
  // The north and the outskirts (step 17a)
  {
    id: 'cabins-book', zone: 'lake-cabins', title: 'The guest book',
    text: "Cabin 3. Came up to the lake to get away from the hum. It's quieter by the water at first. Then it isn't. The dam keeper says it's louder on the far shore, toward the mast. He walks up there at night to check on it. He says he's checking.",
  },
  {
    id: 'truck-log', zone: 'truck-stop', title: "A trucker's logbook",
    text: 'Northbound load turned back at the army checkpoint. Soldiers in masks. Nobody goes north, orders. Then one of them leaned in the cab window and asked me, quiet, if I could hear it too.',
  },
  {
    id: 'hollins-door', zone: 'hollins-farm', title: 'A note on the barn door',
    text: "Gone south to town. The cows stopped giving milk the week the hum started. Then they all stood in the top field facing the hill, day and night, till they dropped. Don't follow the cattle. R. Hollins",
  },
  {
    id: 'trailer-letter', zone: 'trailer-park', title: 'A letter never sent',
    text: "Mom, the bridges are gone. The men from the quarry blew them in the night, you could hear it all over town. They said it was to stop what was coming down from the north. Now the only way over is the highway bridge, and they want paying.",
  },
  {
    id: 'scrap-chalk', zone: 'scrapyard', title: 'Chalk on the crusher',
    text: "RAIL BRIDGE STILL GOES IF YOU DON'T LOOK DOWN. LOST 2 OFF IT. BETTER THE WEIR AT LOW WATER. NOT IN SPRING.",
  },
  {
    id: 'feed-slip', zone: 'feed-store', title: 'An order slip',
    text: 'Kestrel Mercy Sleep Clinic: 40 bags of lime, standing order. Deliver to the back gate on the north road. Driver to stay in the cab. Somebody has written under it: "What does a sleep clinic want with lime?"',
  },
  // Places worth finding (step 17c)
  {
    id: 'blast-log', zone: 'quarry', title: 'The blasting log',
    text: "Night of the 4th. Mill Street bridge: 40 kg, cut at 23:10. Rail bridge: deck only, girders stood. River Road: 60 kg, gone. Kept the highway, boss's call, somebody has to be able to cross. Whatever was walking down the north road stopped at the water and stood there till morning. Nobody in town came out to see.",
  },
  {
    id: 'pit-rules', zone: 'quarry', title: 'Chalked on the blasting shed door',
    text: "THE PIT. One on one. No guns. Stops when one can't stand. Winner is right. Nobody holds a grudge after. Nobody gets left in the dark, ever.",
  },
  {
    id: 'heli-log', zone: 'helicopter', title: "The helicopter's radio log",
    text: "Day 3: ordered north of the river to secure the relay at the mast. Day 4: compass won't settle near the hill, it swings to the mast. Day 5: told to hold the north road at the checkpoint, nobody through. Sgt asked about the ones walking north. Answer: they are not to be stopped.",
  },
  {
    id: 'checkpoint-orders', zone: 'checkpoint', title: 'Orders pinned in the guard post',
    text: 'NO CIVILIAN TRAFFIC NORTH. Personnel reporting a hum are to be relieved and sent up the road to the relay, not to the medics. Under it, in pen: Half the platoon has gone up the road. The rest of us call ourselves the Guard now. We hold the line. Nobody told us which side of it to stand on.',
  },
  {
    id: 'dam-log', zone: 'dam', title: "The dam keeper's log",
    text: "Let the water down another foot, slowly, so the weir stays low enough to walk. If they blow the highway bridge too, people need a way across. Open the sluices all the way and the low town floods to the church steps. I could. I won't. Different pen, last line: Going up the mast road tonight to check on it.",
  },
  {
    id: 'clinic-file', zone: 'sleep-clinic', title: 'A patient file',
    text: "Patient 0114. Ringing ears, can't sleep. Referred by Kestrel Mercy. Overnight study: sleeps with the headset on, listening to the 'calming tone'. Week 3: says the tone goes on with the headset off. Week 5: says nothing at all. Discharged north. There are four hundred files like it.",
  },
  {
    id: 'clinic-lime', zone: 'sleep-clinic', title: 'A note in the file room',
    text: "The lime is for the ones who didn't take to the tone. The ones who did went north on the bus, smiling. I was told it's a sleep study. I don't sleep at all now. I can hear it from here, through the walls, like the building is humming along.",
  },
  {
    id: 'mast-tape', zone: 'radio-station', title: 'The transmitter room',
    text: "The North Light broadcast doesn't start here. It comes in on the dead north line, a tape on a loop, and goes out from the mast. Between messages the transmitter never goes quiet: the meter shows a carrier, one low note, all night. The log says the source is further north.",
  },
];

/** What the factions tell you once they trust you (never found in crates). */
export const FACTION_NOTES: Note[] = [
  {
    id: 'tollmen-truth', zone: '', title: "What the Tollmen saw",
    text: "The first week of the hum, the boss drove a truck of earplugs north to sell. Past the river the hum gets louder, not quieter. He came back on foot, without the truck, and didn't talk for a week. We shoot the Hollows because the ones we don't shoot walk north.",
  },
  {
    id: 'choir-truth', zone: '', title: "A page from the Choir's hymn book",
    text: "They are not dead. Ring a bell and they turn toward it, the way a sleeper turns toward a voice. Something is calling them. We only want to call them somewhere gentler.",
  },
  {
    id: 'mercy-truth-1', zone: '', title: "Ward 3 case notes",
    text: "Every patient who heard the hum shows the same thing: the hearing part of the brain is lit up like a switchboard, even in a silent room. They are listening to something we can't hear.",
  },
  {
    id: 'mercy-truth-2', zone: '', title: "A letter from the head nurse",
    text: "The sleep clinic referrals were ours. Months before the hum, a company paid the hospital for names: everyone who complained of ringing ears. We sent the list north. We never asked why.",
  },
  {
    id: 'grid-truth', zone: '', title: "A Grid work order",
    text: "Line check, north feeder. Something past the river is drawing power on a dead line, steady, day and night, like a transmitter. The plant has been off since spring. Who is paying for that electricity?",
  },
  {
    id: 'guard-truth', zone: '', title: 'The checkpoint orders',
    text: "ORDERS, DAY 2. Hold the line at the north road. Nobody goes north. Civilians who cross are to be stopped by any means. Do not open fire on the helicopter. Do not approach the facility past the dam. Signed for the Regional Command, by a name nobody in the unit had heard of. The helicopter came on day 3 and took the officers north. It never came back.",
  },
  {
    id: 'ledger-truth', zone: '', title: 'A page from the Savings & Loan books',
    text: "Account 4417, NORTH LIGHT HOLDINGS. Standing order to Kestrel Mercy Hospital, 'patient referral services', monthly. Standing order to Kestrel Falls Power, 'north feeder, line rental', monthly, still paying. Nobody at the bank ever met anyone from it. The address is a post box past the dam.",
  },
];

/** What Mercy Ward sends back, a page at a time, for each person who hears the Hum you hand to Ward 3. */
export const HUM_NOTES: Note[] = [
  {
    id: 'ward3-intake', zone: '', title: 'Ward 3: an intake form',
    text: 'Hears it louder with the eyes closed. Asked to draw it, the patient drew a tall mast with rings around it, the same as the last eleven patients. Asked where it is, they pointed north without looking up.',
  },
  {
    id: 'ward3-sleep', zone: '', title: 'Ward 3: a sleep study',
    text: 'Six patients in a sealed, silent room. At 3:12 a.m. all six sat up together, turned the same way and hummed the same low note. The Grid measured the same note on the dead north line last month. The director says it means nothing.',
  },
  {
    id: 'ward3-director', zone: '', title: "Ward 3: the director's notebook",
    text: "The ones who hear it longest go quiet, but their brains don't. They are busier than ours. It isn't killing them. It's teaching them something, or calling them somewhere. I've stopped writing this where the staff can see.",
  },
];

/** What the Radio Tower picks up, in order. The last one keeps repeating. */
export const BROADCASTS: string[] = [
  '"...this is North Light. If you can hear this, you are not alone. Come north. Bring who you can. Travel by day, and travel quiet."',
  '"North Light. We have walls, water and beds. The road north is open past the river. Stay off the highway bridge."',
  '"North Light. Six groups reached us this month. Keep your radios low. They listen too."',
  '"North Light. If you hear the hum, cover your ears and keep moving. It is quieter here. It is quieter here."',
  '"...this is North Light. If you can hear this, you are not alone. Come north." (The same words as the first message. Exactly the same, like a recording.)',
];

export const FIRST_BROADCAST_HOURS = 4; // radio work-hours before the first message
export const BROADCAST_EVERY = 48; // game hours between messages after that

export const noteById = (id: string) => NOTES.find((n) => n.id === id) ?? FACTION_NOTES.find((n) => n.id === id) ?? HUM_NOTES.find((n) => n.id === id);
