// The story of Kestrel Falls, told in small pieces: notes found in zones and messages the
// Radio Tower picks up. All of it ends up in the Journal.

export interface Note {
  id: string;
  title: string;
  text: string;
  zone: string; // the city zone it is hidden in
}

export const NOTES: Note[] = [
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

export const noteById = (id: string) => NOTES.find((n) => n.id === id);
