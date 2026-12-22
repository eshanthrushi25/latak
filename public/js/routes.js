// Prepared city, used when the network or the AI is not available.
export const FALLBACK = {
  title: 'Ameerpet to Gachibowli', destination: '9 AM lab', excuse: 'Alarm rang. I negotiated.', km: 14, cabFare: 412, seed: 90210,
  stops: [
    { name: 'Ameerpet', sky: 'morning', skyline: 'metro' }, { name: 'Panjagutta', sky: 'haze', skyline: 'market' }, { name: 'Banjara Hills', sky: 'noon', skyline: 'colony' },
    { name: 'Hitec City', sky: 'rain', skyline: 'itpark' }, { name: 'Gachibowli', sky: 'sunset', skyline: 'highway' },
  ],
  traffic: { auto: 5, bus: 2, tank: 2, metro: 2, horse: 1, heli: 1 }, road: { cab: 4, sauto: 2, truck: 1, cow: 1 }, chaos: { pigeon: 4, laundry: 3, kite: 2, flex: 3, chai: 5, fruit: 3, pots: 2, crackers: 2 }, stalls: ['LATE CHAI', 'RAJU CHAI', 'PROXY CHAI', 'BABU CHAI'],
  billboards: ['LUCKY COACHING: LATE HERE TOO', 'WALLET EMPTY? SAME. - RAJU LOANS', 'ALARM CLOCKS HALF PRICE. TOO LATE', 'HELMETS SOLD HERE. JUST SAYING', 'NEXT LEFT: EXCUSES', 'SRI BALAJI TYRES: GRIP YOU LACK', 'YOUR MOTHER CALLED THIS HOARDING'],
  shouts: ['BHAI, MY ROOF!', 'OYE!', 'THAT IS EXTRA!', 'GET DOWN!', 'NOT A BUS STOP!', 'ARRE!'],
  roasts: ['Class started. Attendance: a crater.', 'The road has more grip than you.', 'Even the auto driver said "no, not him".', 'You paid zero rupees and got exactly that.', 'Your bag made it further than you did.', 'That pothole has your name now. Officially.', 'The map has marked you as a hazard.', 'Next time try the bus. Inside it.', 'The cow watched. The cow learned nothing.', 'You were late before you left the house.'],
  win: 'You arrived. Nobody believes how.',
};
export const TRIPS = ['Kukatpally to JNTU, 9 AM exam, overslept', 'Dilsukhnagar to Hitec City, first day at work'];
