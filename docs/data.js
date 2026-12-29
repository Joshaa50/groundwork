// All the numbers that shape the game live here, so balancing never means touching logic.

export const MAX_LEVEL = 10;
export const SQUAD_MAX = 24;
export const SQUAD_MIN = 14;
export const MATCHES_PER_MARKET = 5;
// Nothing in the game waits for the clock. Playing matches is what moves everything along.
export const TILL_MATCHES = 5;           // matches' worth of takings a till holds before it has to be collected
export const PASSIVE_MONEY = 0.6;        // scales what the bar, the shop and your businesses bring in per match
export const MOD = 3;                    // form, morale and fitness each move a player's ability by up to this much
export const FIT_NORMAL = 70, FIT_LEAST = 25;   // the fitness that changes nothing, and the lowest anyone can fall to
export const MATCH_TIRE = 12;            // fitness 90 minutes takes out of a player
export const REST_BETWEEN = 3;           // and what everyone gets back before the next match
export const REST_BENCH = 9;            // on top of that, for anyone who did not play
export const PHYSIO_FIT = 25;
// One of these between matches. `fit` is fitness for everyone, `cost` is in wage bills.
export const SESSIONS = {
  dayoff:  { name: 'A day off', fit: 8, cost: 0, idle: true, text: 'Free, but no training, so nobody improves in the next match.' },
  massage: { name: 'Ice baths and massage', fit: 14, cost: 0.8, text: 'Cold, unpleasant and it works.' },
  meal:    { name: 'Team meal', fit: 5, mood: 7, cost: 0.6, text: 'Pasta and bad jokes. Good for legs and better for morale.' },
  camp:    { name: 'Weekend at a spa hotel', fit: 30, mood: 7, cost: 3, text: 'Everyone comes back smiling. The bill is less funny.' },
};
export const MATCH_MONEY = 0.26;         // scales everything a match earns or costs
export const GROWTH = 0.019;             // ability gained per match before age and coaching
export const FAN_PACE = 0.45;            // how far a result moves the fan base
export const UP_FANS = 1.2;               // the fan base after a promotion, against before
export const DESK_CHANCE = 0.18;         // matches that leave something on your desk
export const ACADEMY_EVERY = 18;         // matches between prospects, less one for each academy level
export const SECOND_CREW_COST = 12000;

// Matches played until each level is ready (index = the level being built).
export const BUILD_MATCHES = [0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5];

// Lowest first. `land` is how built-up the scenery is, from 0 to 4, and `tag` the name where there is little room.
export const TIERS = [
  { name: 'County League', short: 'County', tag: 'County', ticket: 5, sponsor: 230, prize: 1500, fanCap: 900, keep: 1, strength: [24, 41], market: 26, land: 0 },
  { name: 'Regional Premier', short: 'Regional', tag: 'Region', ticket: 6.5, sponsor: 420, prize: 5500, fanCap: 3200, keep: 0.9, strength: [42, 56], market: 38, land: 1 },
  { name: 'Alliance League', short: 'Alliance', tag: 'Alliance', ticket: 6.5, sponsor: 580, prize: 10000, fanCap: 5500, keep: 0.8, strength: [54, 67], market: 47, land: 1.5 },
  { name: 'National Division', short: 'National', tag: 'National', ticket: 6.5, sponsor: 950, prize: 27000, fanCap: 11000, keep: 0.7, strength: [64, 77], market: 54, land: 2 },
  { name: 'First Division', short: 'First', tag: 'First', ticket: 7, sponsor: 1300, prize: 45000, fanCap: 13000, keep: 0.62, strength: [74, 85], market: 61, land: 2.5 },
  { name: 'Championship Division', short: 'Championship', tag: 'Champ', ticket: 7.5, sponsor: 2200, prize: 95000, fanCap: 17000, keep: 0.55, strength: [81, 90], market: 67, land: 3 },
  { name: 'Elite League', short: 'Elite', tag: 'Elite', ticket: 9.5, sponsor: 5500, prize: 350000, fanCap: 25000, keep: 0.48, strength: [87, 95], market: 78, land: 4 },
];
// Clubs saved when there were five leagues: where each of those five is now. Every club stays in the league it knows.
export const FROM_FIVE = [0, 1, 3, 5, 6];

export const BUILDINGS = {
  clubhouse: { name: 'Clubhouse', base: 500, start: 1, blurb: 'The bar takes money every match, home or away. Everything else can only be built one level above it.',
    pays: [0, 50, 95, 190, 420, 1050, 2600, 5600, 11000, 19000, 32000], spend: [0, 1, 1.4, 1.8, 2.3, 2.9, 3.6, 4.4, 5.4, 6.5, 8] },
  terrace: { name: 'Terrace', base: 350, start: 1, blurb: 'Cheap standing room behind the goal. More space means more tickets sold.',
    capacity: [0, 180, 320, 550, 900, 1400, 2100, 3000, 4200, 6000, 8500] },
  stand: { name: 'Main Stand', base: 450, start: 0, blurb: 'Proper seats along the touchline. Seats cost fans a little more than standing.',
    capacity: [0, 120, 260, 500, 900, 1500, 2400, 3600, 5200, 8200, 13000] },
  pitch: { name: 'Pitch', base: 300, start: 1, blurb: 'A better surface makes you stronger at home and takes less out of tired legs.',
    home: [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  training: { name: 'Training Ground', base: 400, start: 0, blurb: 'Players improve faster and get more fitness back between matches.' },
  academy: { name: 'Academy', base: 650, start: 0, blurb: 'Brings through a young player every few matches. Higher levels find better ones.' },
  shop: { name: 'Club Shop', base: 550, start: 0, blurb: 'Sells scarves and shirts all week. Fills up like the bar does.',
    pays: [0, 40, 80, 170, 390, 1000, 2500, 5400, 10500, 18500, 31000] },
};
export const COST_GROWTH = 2.6;

// Smaller parts of the ground. They have their own staff, so they never hold up the main buildings.
export const PARTS = {
  away:   { name: 'Away End', base: 140, blurb: 'Standing room behind the near goal, for visitors and anyone else who will pay.', capacity: [0, 100, 240, 480, 950, 1700, 2800, 4200, 6000, 8500] },
  roof:   { name: 'Roofs', base: 150, blurb: 'Dry fans will pay more for a ticket, and a roof keeps the noise in.', worth: 0.025, noise: 0.25 },
  lights: { name: 'Floodlights', base: 130, blurb: 'Evening kick-offs suit people with jobs, so more of your fans turn up.', pull: 0.025 },
  food:   { name: 'Food Stalls', base: 110, blurb: 'Pies, chips and shorter queues. Everyone who comes spends more.', spend: 0.1 },
  boxes:  { name: 'Executive Boxes', base: 200, blurb: 'Local firms pay to watch from behind glass, whatever the score.', rent: [0, 0.15, 0.35, 0.65, 1, 1.5, 2.2, 3.2, 4.5, 6] },
};
export const PART_MAX = 9;
export const PART_GROWTH = 3.3;
// `size` scales the stands you already have, `worth` the fair ticket price, `parts` is the highest level of the parts above.
export const SITES = [
  { name: 'Your first ground', cost: 0, matches: 0, tier: 0, size: 1, worth: 1, fans: 1, parts: 3 },
  { name: 'A town stadium', cost: 45000, matches: 3, tier: 1, size: 1.15, worth: 1.06, fans: 1.05, parts: 5 },
  { name: 'A city stadium', cost: 650000, matches: 5, tier: 3, size: 1.35, worth: 1.13, fans: 1.12, parts: 7 },
  { name: 'A grand arena', cost: 8000000, matches: 8, tier: 6, size: 1.6, worth: 1.25, fans: 1.2, parts: 9 },
];
export const STYLES = {
  bowl:  { name: 'Big bowl', text: 'Stands that hold 10% more people' },
  tight: { name: 'Tight and loud', text: '1.5 extra strength at home' },
};
export const NEW_GROUND_MATCHES = 10;   // home matches that draw a bigger crowd just to see the place

export const FORMATIONS = {
  '4-4-2': { DEF: 4, MID: 4, FWD: 2, att: 0, def: 0 },
  '4-3-3': { DEF: 4, MID: 3, FWD: 3, att: 2, def: -2 },
  '5-3-2': { DEF: 5, MID: 3, FWD: 2, att: -2, def: 2 },
};
export const APPROACHES = {
  defend:   { name: 'Sit back',  att: -5, def: 5, tire: 0.9 },
  balanced: { name: 'Balanced',  att: 0,  def: 0, tire: 1 },
  attack:   { name: 'Go for it', att: 5,  def: -5, tire: 1.15 },
};

// How other clubs play. The numbers are team strength you gain or lose by meeting it with each approach and formation.
export const PLAYS = {
  press: { name: 'High press', text: 'They chase everything and leave space behind.', approach: { defend: 1.5, balanced: 0, attack: -1.5 }, formation: { '4-4-2': 0, '4-3-3': -1, '5-3-2': 1 } },
  wall:  { name: 'Eleven behind the ball', text: 'They sit deep and dare you to break them down.', approach: { defend: -1.5, balanced: 0, attack: 1.5 }, formation: { '4-4-2': 0, '4-3-3': 1, '5-3-2': -1 } },
  long:  { name: 'Long balls', text: 'They launch it early. Sit back and it keeps coming.', approach: { defend: -1.5, balanced: 0.5, attack: 1 }, formation: { '4-4-2': 0, '4-3-3': -1, '5-3-2': 1 } },
  pass:  { name: 'Patient passing', text: 'They keep the ball and wait for you to lose your shape.', approach: { defend: 0, balanced: 1, attack: -1 }, formation: { '4-4-2': 1, '4-3-3': 0, '5-3-2': -1 } },
  open:  { name: 'All-out attack', text: 'They pour forward and forget to come back.', approach: { defend: 1.5, balanced: -0.5, attack: -1 }, formation: { '4-4-2': -0.5, '4-3-3': 1, '5-3-2': -0.5 } },
};
// Most seasons bring a change that everyone has to live with. `id` is saved. Clubs are picked when the season starts.
export const TWISTS = {
  rich:   { icon: 'coin', text: c => `${c} have a rich new owner and have bought half a team.` },
  crisis: { icon: 'cross', text: c => `${c} are broke and have sold their best players.` },
  tv:     { icon: 'eye', text: () => 'A new television deal means sponsors pay 15% more this season.' },
  wet:    { icon: 'bolt', text: () => 'Forecasters say this will be the wettest season on record.' },
  kids:   { icon: 'up', text: () => 'New youth coaches in the county. Players of 21 and under improve 30% faster this season.' },
  mad:    { icon: 'people', text: () => 'The town has gone football mad. Wins bring in a quarter more new fans this season.' },
};
export const STAR_SHARE = 0.42;        // share of another club's goals that go to its best striker
export const AIM_PAY = 0.1;            // what each of the board's three aims pays, as a share of the division's prize
export const NICKNAMES = {
  GK: ['The Cat', 'Big Hands', 'The Shutter', 'Safe Pair', 'The Bus'], DEF: ['The Wall', 'Rocky', 'The Bailiff', 'Iron Boots', 'The Gate'],
  MID: ['The Engine', 'Magic', 'The Professor', 'Twinkle Toes', 'The Clock'], FWD: ['The Hammer', 'Goals', 'The Fox', 'Rocket', 'The Postman'],
};

export const COLOURS = [
  { id: 'claret', name: 'Claret', main: '#8c1c3a', ink: '#ffffff', trim: '#f3c94b' },
  { id: 'royal',  name: 'Royal blue', main: '#1f4fb5', ink: '#ffffff', trim: '#ffffff' },
  { id: 'red',    name: 'Red', main: '#c22a22', ink: '#ffffff', trim: '#ffffff' },
  { id: 'amber',  name: 'Amber', main: '#f0a51c', ink: '#1a1a1a', trim: '#1a1a1a' },
  { id: 'green',  name: 'Green', main: '#0f6b46', ink: '#ffffff', trim: '#ffffff' },
  { id: 'black',  name: 'Black', main: '#23262b', ink: '#ffffff', trim: '#ffffff' },
];

export const TEAM_NAMES = [
  ['Marlow Fen Rovers', 'Pottersby Town', 'Eastwick Colliery', 'Dunmere Athletic', 'Saltby Harbour', 'Little Orton', 'Brackley Moor', 'Hexley Works', 'Coldbrook United', 'Tanner Street', 'Wickham Heath FC'],
  ['Thorncastle Town', 'Aldermoor City', 'Penhallow Athletic', 'Stoneferry Rangers', 'Ravensea', 'Kirkhollow United', 'Millgate Victoria', 'Fordingham Town', 'Oxley Park', 'Westering Albion', 'Harrowdale', 'Denborough'],
  ['Ashcombe Vale', 'Tollbridge Town', 'Merrow Hill', 'Cinderford Lane', 'Langstrand', 'Pennard United', 'Weaverham Park', 'Hallowfield', 'Oakhampton Rovers', 'Bramling Athletic', 'Stourmouth', 'Redcliffe Borough'],
  ['Castlemere City', 'Northolme United', 'Blackwater Albion', 'Severnside', 'Kingsferry Town', 'Wolverdale', 'Port Ansley', 'Greyminster', 'Royal Ashdown', 'Trentham Forest', 'Easthaven Athletic', 'Holmbridge'],
  ['Highminster', 'Calderwick Town', 'Bellhaven', 'Riverside Athletic', 'Norchester City', 'Fernley United', 'Granite Bay', 'Sheldmoor', 'Abbotsgate', 'Wyvern Park', 'Lancaster Row', 'Eastmarch Rovers'],
  ['Silverdock', 'Whitcombe Hall', 'Stanmere United', 'Ironbridge Vale', 'Cathedral Town', 'Lynwater', 'North Quay', 'Marchgate City', 'Fairhaven Rovers', 'Queensbarrow', 'Amberley Park', 'Thornwick'],
  ['Capital Athletic', 'Imperial Docks', 'Great Westerby', 'Regent City', 'Mersham United', 'Tynehead', 'Solway Royals', 'Kingsminster', 'Old Harbour FC', 'Crownfield', 'Monarch Park', 'Westmoor Albion'],
];

export const FIRST_NAMES = 'Alfie Ben Callum Danny Dev Ellis Femi Finn George Harvey Ibrahim Jack Jamal Jordan Kieran Kofi Lee Lewis Liam Luca Marcus Mason Mo Nathan Ollie Omar Owen Reece Rhys Ryan Sam Shaun Theo Tom Tyrone Will Yusuf Zak'.split(' ');
export const LAST_NAMES = 'Abbott Adeyemi Ahmed Barlow Bell Boateng Briggs Carver Clarke Cole Dawson Doyle Ellison Farrow Fletcher Gill Grant Hale Hobbs Hussain Ingram Jarvis Kane Khan Lowe Marsh Mensah Moss Naylor Okafor Osborne Parry Pike Quinn Ramsay Rowe Shaw Singh Stokes Tate Turner Vance Walsh Webb Yates'.split(' ');

/* ---------- your own money: businesses, home, cars and extras for the ground ---------- */

export const START_WALLET = 400;
export const BIZ_MAX = 10;
export const BIZ_COST_GROWTH = 1.6, BIZ_INCOME_GROWTH = 1.34;
// Every business pays you after every match and also gives the club a lift, so what you own matters on the pitch.
export const BUSINESSES = {
  van:     { name: 'Burger Van',    buy: 250,    pays: 70,   perk: 6, link: 'matchday bar and food sales', blurb: 'Onions, steam and a queue. Fans spend more on match days.' },
  taxi:    { name: 'Taxi Firm',     buy: 1500,   pays: 260,   perk: 1.5, link: 'home crowds', blurb: 'Gets people to the ground who would have stayed in.' },
  gym:     { name: 'Gym',           buy: 7000,   pays: 1000,  perk: 4, link: 'fitness recovery', blurb: 'Your players train here for free and get their legs back sooner.' },
  brewery: { name: 'Brewery',       buy: 32000,  pays: 3200,  perk: 7, link: 'clubhouse takings', blurb: 'Your own beer behind your own bar.' },
  builder: { name: 'Building Firm', buy: 130000, pays: 10000, perk: -2, link: 'building costs at the ground', blurb: 'Mates\' rates on bricks, cement and tea.' },
  hotel:   { name: 'Hotel',         buy: 650000, pays: 30000, perk: 5, link: 'sponsor money', blurb: 'Where sponsors stay, eat and sign things.' },
};
export const MANAGER_COST = 6;          // times the price of the business
export const INVEST_LIMIT = [2500, 12000, 27000, 60000, 135000, 300000, 1500000]; // what the league lets you put in per season
export const HOMES = [
  { name: 'Bedsit above the chippy', cost: 0 }, { name: 'Terraced house', cost: 5000 }, { name: 'Semi with a drive', cost: 45000 },
  { name: 'Farmhouse', cost: 320000 }, { name: 'Manor house', cost: 2500000 }, { name: 'Country estate', cost: 16000000 },
];
export const CARS = [
  { name: 'Rusty hatchback', cost: 0, c: '#9a6b45' }, { name: 'Family estate', cost: 2200, c: '#5d7f99' }, { name: 'Company saloon', cost: 19000, c: '#2c3138' },
  { name: 'Classic convertible', cost: 130000, c: '#b8232f' }, { name: 'Supercar', cost: 950000, c: '#f2b705' }, { name: 'Helicopter', cost: 7000000, c: '#1f4fb5' },
];
export const EXTRAS = {
  flags:     { name: 'Flags round the pitch', cost: 700, perk: 'Players start each match in better spirits' },
  mascot:    { name: 'Club mascot', cost: 3500, perk: 'Wins bring in 10% more new fans' },
  board:     { name: 'Electronic scoreboard', cost: 16000, perk: 'Fans spend 10% more on match days' },
  gates:     { name: 'Iron gates', cost: 60000, perk: 'Home crowds up 4%' },
  statue:    { name: 'Statue outside', cost: 250000, perk: 'Sponsors pay 10% more', need: s => s.stats.titles.some(Boolean) ? null : 'Win a title first' },
  museum:    { name: 'Club museum', cost: 6000000, perk: 'Sponsors pay another 15% more', need: s => s.stats.titles.reduce((a, b) => a + b, 0) >= 3 ? null : 'Win three titles first' },
  station:   { name: 'Railway halt', cost: 20000000, perk: 'Home crowds up 12%', need: s => s.stats.topTier >= 5 ? null : 'Reach the Championship Division first' },
  lab:       { name: 'Sports science centre', cost: 45000000, perk: 'The whole team plays above itself in every match', need: s => s.stats.topTier >= 6 ? null : 'Reach the Elite League first' },
  fireworks: { name: 'Goal fireworks', cost: 900000, perk: 'Wins bring in another 10% more fans' },
};

/* ---------- players, scouting and the cup ---------- */

export const TRAITS = {
  engine:   { name: 'Engine', text: 'Barely tires' },
  clinical: { name: 'Clinical', text: 'Scores more of the chances they get' },
  leader:   { name: 'Leader', text: 'Lifts the whole team when they start' },
  hero:     { name: 'Local hero', text: 'Brings extra fans through the gate' },
  glass:    { name: 'Injury prone', text: 'Gets hurt twice as often' },
  prodigy:  { name: 'Hard worker', text: 'Improves half as fast again' },
  hothead:  { name: 'Hothead', text: 'Gets booked far more often' },
  loyal:    { name: 'Loyal', text: 'Asks for less in wage talks' },
};
export const TRIPS = {
  park:   { name: 'Sunday league pitches', matches: 1, cost: 0.25, gem: 0.05, miss: 0.15, text: 'Cheap and quick. Just don\'t expect miracles.' },
  coast:  { name: 'Around the country', matches: 2, cost: 0.9, gem: 0.1, miss: 0.1, text: 'A decent chance of someone who can play now.' },
  abroad: { name: 'Overseas', matches: 4, cost: 2.4, gem: 0.24, miss: 0.05, text: 'Young talent, and the best chance of a gem.' },
};
export const CUP_AFTER = [2, 6, 10, 15, 20];   // league matches played before each cup round
// The cup draw is open: any club from any league, in any round. The bigger the club, the more a tie is worth.
export const CUP_VISITORS = [20, 150, 300, 600, 950, 1500, 2500];  // travelling fans a club from each league brings to your ground
export const CUP_SHARE = { home: 0.4, away: 0.8 };       // television money at home, or your cut of their gate away, in units of their usual sponsor cheque
export const CUP_ROUNDS = ['First round', 'Second round', 'Quarter-final', 'Semi-final', 'Final'];
export const CUP_PRIZE = [0.12, 0.25, 0.5, 1, 2.5];  // share of the division's prize money

// The European Cup: win the cup or finish in the top four of the top league to play in it next season.
export const EURO_PLACES = 4;
export const EURO_AFTER = [4, 8, 12, 16, 18, 21];         // league matches played before each match: three in the group, then the knockout rounds
export const EURO_STAGES = ['Group', 'Quarter-final', 'Semi-final', 'Final'];
export const EURO_POTS = [[98, 105], [92, 98], [81, 90]]; // how strong the clubs in each pot are
export const EURO_SHARE = { home: 0.7, away: 1.2 };       // television money, in units of a top league sponsor cheque
export const EURO_PRIZE = [0.12, 0.4, 0.8, 3];            // for a win at each stage, as a share of the division's prize money
export const EURO_VISITORS = 2500;                        // travelling fans at a home match
// All made up. `pot` 0 holds the giants.
export const EURO_CLUBS = [
  ['Real Almenada', 'Spain', 0], ['Sporting Valdoro', 'Italy', 0], ['Bergstadt 09', 'Germany', 0], ['Olympique Rivemont', 'France', 0], ['Porto Clarim', 'Portugal', 0], ['Atletico Monterrubia', 'Spain', 0],
  ['Royal Vandermeer', 'Belgium', 1], ['Oosterhaven', 'Netherlands', 1], ['Sankt Albrecht', 'Austria', 1], ['Glen Morrach', 'Scotland', 1], ['Altinkale', 'Turkey', 1], ['Kastellara', 'Greece', 1],
  ['Nordfjellet', 'Norway', 2], ['Skagholm', 'Denmark', 2], ['Zelenhrad', 'Czech Republic', 2], ['Rothenbach', 'Switzerland', 2], ['Wislanova', 'Poland', 2], ['Koivuranta', 'Finland', 2],
].map(([name, country, pot]) => ({ name, country, pot }));
export const EURO_NAMES = ['Marquez', 'Lindqvist', 'Moretti', 'Bauer', 'Dubois', 'Carvalho', 'Janssens', 'Novak', 'Papadakis', 'Yildiz', 'Eriksen', 'Kowalczyk', 'Virtanen', 'Keller', 'Santoro', 'de Wit'];

// Shown one at a time as the chairman's next target. `id` is saved, so never change one.
export const GOALS = [
  { id: 'play', text: 'Play your first match', reward: 200, done: s => s.stats.played >= 1 },
  { id: 'van', text: 'Buy the Burger Van in Town', reward: 200, done: s => s.biz.van >= 1 },
  { id: 'terrace2', text: 'Upgrade the Terrace to level 2', reward: 200, done: s => s.buildings.terrace >= 2 },
  { id: 'win', text: 'Win a match', reward: 250, done: s => s.stats.won >= 1 },
  { id: 'training', text: 'Build a Training Ground', reward: 300, done: s => s.buildings.training >= 1 },
  { id: 'drill', text: 'Pick what a player works on in training', reward: 250, done: s => s.stats.drills >= 1 },
  { id: 'trip', text: 'Send your scout on a trip', reward: 250, done: s => s.stats.trips >= 1 },
  { id: 'sign', text: 'Sign a player', reward: 250, done: s => s.stats.signed >= 1 },
  { id: 'boss', text: 'Hire a manager of your own', reward: 300, done: s => s.stats.hired >= 1 },
  { id: 'club2', text: 'Upgrade the Clubhouse to level 2', reward: 400, done: s => s.buildings.clubhouse >= 2 },
  { id: 'stand', text: 'Build the Main Stand', reward: 400, done: s => s.buildings.stand >= 1 },
  { id: 'backroom', text: 'Hire someone for the backroom', reward: 500, done: s => s.stats.backroom >= 1 },
  { id: 'taxi', text: 'Buy the Taxi Firm', reward: 500, done: s => s.biz.taxi >= 1 },
  { id: 'fans300', text: 'Get 300 fans', reward: 500, done: s => s.fans >= 300 },
  { id: 'academy', text: 'Open an Academy', reward: 600, done: s => s.buildings.academy >= 1 },
  { id: 'cup', text: 'Win a cup tie', reward: 700, done: s => s.stats.cupWins >= 1 },
  { id: 'price', text: 'Set your own ticket price', reward: 300, done: s => s.priceSet },
  { id: 'part1', text: 'Improve a part of the stadium', reward: 500, done: s => Object.values(s.parts).some(Boolean) },
  { id: 'renew', text: 'Agree a new contract with a player', reward: 400, done: s => s.stats.renewed >= 1 },
  { id: 'win10', text: 'Win 10 matches', reward: 700, done: s => s.stats.won >= 10 },
  { id: 'shop', text: 'Open the Club Shop', reward: 700, done: s => s.buildings.shop >= 1 },
  { id: 'half', text: 'Finish a season in the top half', reward: 1500, done: s => s.stats.bestFinish[0] <= 6 || s.tier > 0 },
  { id: 'club4', text: 'Upgrade the Clubhouse to level 4', reward: 2500, done: s => s.buildings.clubhouse >= 4 },
  { id: 'up1', text: 'Win promotion to the Regional Premier', reward: 5000, done: s => s.stats.topTier >= 1 },
  { id: 'home1', text: 'Move out of the bedsit', reward: 3000, done: s => s.home >= 1 },
  { id: 'cap1500', text: 'Fit 1,500 people in the ground', reward: 6000, done: (s, e) => e.capacity(s) >= 1500 },
  { id: 'site1', text: 'Move to a town stadium', reward: 8000, done: s => s.site >= 1 },
  { id: 'biz4', text: 'Own four businesses', reward: 12000, done: s => Object.values(s.biz).filter(Boolean).length >= 4 },
  { id: 'upalliance', text: 'Win promotion to the Alliance League', reward: 12000, done: s => s.stats.topTier >= 2 },
  { id: 'up2', text: 'Win promotion to the National Division', reward: 25000, done: s => s.stats.topTier >= 3 },
  { id: 'upfirst', text: 'Win promotion to the First Division', reward: 50000, done: s => s.stats.topTier >= 4 },
  { id: 'title3', text: 'Win promotion to the Championship Division', reward: 100000, done: s => s.stats.topTier >= 5 },
  { id: 'site2', text: 'Move to a city stadium', reward: 60000, done: s => s.site >= 2 },
  { id: 'biz6', text: 'Own every business in town', reward: 150000, done: s => Object.values(s.biz).every(Boolean) },
  { id: 'up4', text: 'Win promotion to the Elite League', reward: 500000, done: s => s.stats.topTier >= 6 },
  { id: 'site3', text: 'Move to a grand arena', reward: 400000, done: s => s.site >= 3 },
  { id: 'cupwin', text: 'Win the cup', reward: 500000, done: s => s.stats.cups >= 1 },
  { id: 'elite', text: 'Be champions of the Elite League', reward: 2000000, done: s => s.stats.titles[6] >= 1 },
  { id: 'euro', text: 'Play in the European Cup', reward: 500000, done: s => s.stats.europe >= 1 },
  { id: 'eurowin', text: 'Win the European Cup', reward: 5000000, done: s => s.stats.euros >= 1 },
];
export const LEGEND_GAMES = 60;       // matches for the club that earn a place on the wall
// Three at a time. `count` only ever goes up, so progress is the change since they were set. `can` says whether it is still possible.
export const JOBS = [
  { text: 'Play six matches', of: 6, count: s => s.stats.played }, { text: 'Win three matches', of: 3, count: s => s.stats.won },
  { text: 'Collect takings four times', of: 4, count: s => s.stats.collects }, { text: 'Start work on a building', of: 1, count: s => s.stats.works, can: s => Object.values(s.buildings).some(v => v < MAX_LEVEL) },
  { text: 'Send your scout out', of: 1, count: s => s.stats.trips }, { text: 'Buy or expand a business', of: 1, count: s => s.stats.grown, can: s => Object.values(s.biz).some(v => v < BIZ_MAX) },
];
export const DAY_PAY = [120, 600, 1350, 3000, 6700, 15000, 70000];
export const OLD_GOALS = ['play', 'terrace2', 'win', 'training', 'sign', 'club2', 'stand', 'fans300', 'academy', 'win10', 'shop', 'half', 'club4', 'up1', 'cap1500', 'up2', 'title3'];

// Badges pay into your own pocket.
export const BADGES = [
  { id: 'first', name: 'Off the mark', text: 'Win a match', pay: 50, done: s => s.stats.won >= 1 },
  { id: 'five', near: s => (s.records.win?.by || 0) / 5, name: 'Hammering', text: 'Win by five goals', pay: 300, done: s => (s.records.win?.by || 0) >= 5 },
  { id: 'streak', near: s => s.streak / 5, name: 'On a roll', text: 'Win five in a row', pay: 500, done: s => s.records.streak >= 5 },
  { id: 'giant', name: 'Giant killers', text: 'Knock out a side from a higher division', pay: 1000, done: s => s.stats.giants >= 1 },
  { id: 'gem', name: 'Diamond in the rough', text: 'Sign a gem your scout found', pay: 1000, done: s => s.stats.gems >= 1 },
  { id: 'flip', name: 'Wheeler dealer', text: 'Sell a player for twice what you paid', pay: 2000, done: s => s.stats.flips >= 1 },
  { id: 'full', name: 'Full house', text: 'Sell out the ground', pay: 300, done: s => s.stats.sellouts >= 1 },
  { id: 'thousand', near: s => s.records.crowd / 1000, name: 'Four figures', text: 'Draw a crowd of 1,000', pay: 1500, done: s => s.records.crowd >= 1000 },
  { id: 'fifteen', near: s => Math.max(...s.squad.map(p => p.goals)) / 15, name: 'Goal machine', text: 'Have a player score 15 in a season', pay: 1500, done: s => (s.records.scorer?.goals || 0) >= 15 },
  { id: 'own', name: 'One of our own', text: 'Have an academy player reach 50 matches', pay: 3000, done: s => s.squad.some(p => p.home && (p.total || 0) >= 50) },
  { id: 'title', name: 'Champions', text: 'Win any division', pay: 5000, done: s => s.stats.titles.some(Boolean) },
  { id: 'playoff', name: 'The long way up', text: 'Win promotion through the play-offs', pay: 5000, done: s => s.stats.playoffs >= 1 },
  { id: 'faith', near: s => (s.boss?.games || 0) / 66, name: 'Keeping the faith', text: 'Keep the same manager for 66 matches', pay: 4000, done: s => s.boss?.games >= 66 || s.bosses.some(b => b.games >= 66) },
  { id: 'boss', name: 'Hands off', text: 'Put a manager in charge of a business', pay: 1000, done: s => Object.values(s.staff).some(Boolean) },
  { id: 'hundred', near: s => s.stats.won / 100, name: 'Centurions', text: 'Win 100 matches', pay: 20000, done: s => s.stats.won >= 100 },
  { id: 'car', name: 'Midlife crisis', text: 'Buy the classic convertible', pay: 10000, done: s => s.car >= 3 },
  { id: 'ten', near: s => s.records.crowd / 10000, name: 'Ten thousand strong', text: 'Draw a crowd of 10,000', pay: 100000, done: s => s.records.crowd >= 10000 },
  { id: 'cupb', name: 'Silverware', text: 'Win the cup', pay: 200000, done: s => s.stats.cups >= 1 },
  { id: 'eurob', name: 'Champions of Europe', text: 'Win the European Cup', pay: 1000000, done: s => s.stats.euros >= 1 },
  { id: 'legend', near: s => Math.max(...s.squad.map(p => p.total || 0)) / 60, name: 'On the wall', text: 'See a player off after 60 matches', pay: 5000, done: s => s.legends.length >= 1 },
  { id: 'week', near: s => s.stats.days / 7, name: 'Good habits', text: 'Finish seven sets of jobs', pay: 2000, done: s => s.stats.days >= 7 },
  { id: 'aims', near: s => (s.stats.perfect || 0), name: 'Teacher\'s pet', text: 'Meet all three of the board\'s aims in a season', pay: 4000, done: s => s.stats.perfect >= 1 },
  { id: 'aims25', near: s => (s.stats.aims || 0) / 25, name: 'Man with a plan', text: 'Meet 25 board aims', pay: 60000, done: s => s.stats.aims >= 25 },
  { id: 'drilled', near: s => Math.max(0, ...s.squad.flatMap(p => Object.values(p.learned || {}))) / LEARN_MOST, name: 'Practice makes perfect', text: 'Take a skill as far as training can', pay: 6000, done: s => s.squad.some(p => Object.values(p.learned || {}).some(v => v >= LEARN_MOST)) },
  { id: 'room', near: s => Object.keys(s.room).length / 6, name: 'Safe hands', text: 'Fill every job in the backroom', pay: 3000, done: s => Object.keys(ROLES).every(r => s.room[r]) },
  { id: 'word', near: s => s.stats.kept / 5, name: 'As good as your word', text: 'Keep five promises to players', pay: 4000, done: s => s.stats.kept >= 5 },
  { id: 'loanee', near: s => Math.max(0, ...s.squad.map(p => (p.loans || []).reduce((t, l) => t + l.up, 0))) / 3, name: 'Finishing school', text: 'Have a player gain three ability points out on loan', pay: 4000, done: s => s.squad.some(p => (p.loans || []).reduce((t, l) => t + l.up, 0) >= 3) },
  { id: 'mogul', name: 'New broom', text: 'Sell your club and buy another', pay: 3000, done: s => s.stats.takeovers >= 1 },
  { id: 'prodigal', name: 'You again', text: 'Buy back a club you used to own', pay: 10000, done: s => s.stats.returns >= 1 },
  { id: 'estate', name: 'Lord of the manor', text: 'Buy the country estate', pay: 500000, done: s => s.home >= 5 },
];

export const SUBS = 3;
export const CAPTAIN = 0.6;            // strength the armband adds while they are on the pitch
export const MARKS = { games: [50, 100, 150, 200, 300], goals: [10, 25, 50, 100, 200] };
// One sponsor deal a season. `base` scales the usual cheque; `match` adds to it, in units of that cheque.
export const DEALS = {
  steady: { name: 'Hartley Insurance', text: 'The same good cheque every match, win or lose.', base: 1.2, match: () => 0 },
  winner: { name: 'Volt Energy Drinks', text: 'A small cheque, but a big one every time you win.', base: 0.5, match: (m, r, lift) => r === 'W' ? 1.9 * lift : 0 },
  goals:  { name: 'Boomer Fireworks', text: 'Pays for every goal you score.', base: 0.6, match: (m, r, lift) => m.gf * 0.5 * lift },
  crowd:  { name: 'The Pie Company', text: 'Very little away from home. Doubles up when the ground is nearly full.', base: 0.4, match: (m, r, lift) => m.gate ? (m.gate.crowd >= m.gate.cap * 0.9 ? 2.4 : 1) * lift : 0 },
};

/** A season runs from summer to spring, so the view changes as the matches go by. */
export const timeOfYear = round => round < 6 ? 'summer' : round < 11 ? 'autumn' : round < 17 ? 'winter' : 'spring';
export const skyOf = (round, season) => timeOfYear(round) === 'winter' ? (round % 2 ? 'snow' : 'clear') : (round * 7 + season) % 5 < 2 ? 'rain' : 'clear';

/* ---------- the transfer market ---------- */

// Scouting a player fills in a report, one part after each match. Index = parts done so far.
export const FOG = [6, 4, 2, 1, 0];              // how far either side of the truth their ability can be
export const SKILL_FOG = [null, 9, 5, 2, 0];     // the same for each skill. null means nothing is known
export const POT_FOG = [8, 7, 5, 3, 2];          // and for how good they could get
export const FULL_REPORT = 4;
export const SHORTLIST = 12;                     // players you can keep on the list
// Weights say how much each skill counts towards ability in that position. Shooting decides who scores, stamina who tires.
export const SKILLS = {
  GK:  { Reflexes: 4, Handling: 3, Positioning: 3, Kicking: 1, Stamina: 1 },
  DEF: { Tackling: 4, Heading: 3, Pace: 2, Passing: 2, Shooting: 0.5, Stamina: 1.5 },
  MID: { Passing: 4, Vision: 3, Tackling: 2, Pace: 2, Shooting: 1.5, Stamina: 2 },
  FWD: { Shooting: 4, Pace: 3, Heading: 2, Passing: 1.5, Tackling: 0.5, Stamina: 1.5 },
};
// Names on the market at once. A refresh swaps about half of those you are not scouting.
export const MARKET = { GK: 4, DEF: 9, MID: 9, FWD: 6, free: 6, loans: 5 };
export const PATIENCE = 3;             // offers a club will listen to
export const SELL_ON = 0.2;            // share of a future sale promised to the club you bought from
export const SELL_ON_WORTH = 1.12;     // how much better that promise makes your offer look
export const QUICK_SALE = 0.65;        // share of their value you get for selling on the spot
export const FREE_FEE = 0.3;           // signing-on fee for someone without a club, as a share of their value
export const LOAN_FEE = 0.22, LOANS_MAX = 2;       // borrowing: share of their value for a full season
export const DEADLINE_ROUND = 11, DEADLINE_CUT = 0.85;
// `slots`: players scouted at once. `finds`: names in a report. `parts`: report parts finished by each match. `eye`: chance of already knowing something about a player for sale.
export const SCOUTS = [
  { name: 'A mate with a notebook', cost: 0, slots: 3, finds: 2, parts: 1, eye: 0 },
  { name: 'Part-time scout', cost: 2000, slots: 4, finds: 3, parts: 1, eye: 0.2 },
  { name: 'Full-time scout', cost: 14000, slots: 5, finds: 3, parts: 1, eye: 0.4 },
  { name: 'Chief scout', cost: 90000, slots: 6, finds: 4, parts: 2, eye: 0.6 },
  { name: 'Video analysts', cost: 500000, slots: 7, finds: 4, parts: 2, eye: 0.8 },
  { name: 'Worldwide network', cost: 2500000, slots: 8, finds: 5, parts: 4, eye: 1 },
];

/* ---------- the boardroom: managers, contracts, the bank, season tickets, play-offs and discipline ---------- */

// `lean` is the approach a manager likes. The formation they like is theirs alone. `id`s are saved.
export const NATURES = {
  calm:   { name: 'Calm', text: 'Defeats hurt morale half as much.' },
  fiery:  { name: 'Fiery', text: 'Wins lift morale by half as much again, but the team gets more cards.' },
  teacher: { name: 'Teacher', text: 'Players of 21 and under improve 25% faster.' },
  strict: { name: 'Strict', text: 'The team gets about half as many cards.' },
  loved:  { name: 'Charming', text: 'Players ask for 8% less in wage talks.' },
  tactic: { name: 'Tactician', text: 'Worth a bit more when picking the plan.' },
};
export const BOSS_STEP = 8, BOSS_MOST = 1.8;   // skill points above the division's usual that are worth 1 strength, and the most it can be worth
export const BOSS_NONE = 2;                  // strength lost with nobody in charge
export const BOSS_OWN = 0.5;                 // strength added when the team plays in the formation its manager likes
export const BOSS_WAGE = 2.4;                // times what a player of the same number earns
export const CANDIDATES = 6, CANDIDATES_EVERY = 6;   // managers looking for work, and matches until the list changes
export const TALKS_PATIENCE = 3;             // offers someone will listen to
export const COLD = 5;                       // matches before a player who walked out will talk again
export const YEARS_MOST = 4;
export const LAST_YEAR = 0.7;                // what a player in the last year of a contract is worth, against 1
// The bank. Limits by division.
export const OVERDRAFT = [600, 3500, 8000, 18000, 40000, 90000, 400000];
export const LOAN_MOST = [2500, 14000, 31000, 70000, 155000, 350000, 1600000];
export const LOAN_MATCHES = 22, LOAN_COST = 0.12, OVERDRAFT_COST = 0.01, BANK_PATIENCE = 4;
// Season tickets: the discount, and the share of fans who buy at a fair price.
export const PASSES = [
  { off: 0, take: 0, name: 'No season tickets', text: 'Everyone pays on the day.' },
  { off: 0.1, take: 0.25, name: '10% off', text: 'The diehards buy. You keep most of your gate money.' },
  { off: 0.2, take: 0.42, name: '20% off', text: 'A good lump of money now, and a decent crowd whatever happens.' },
  { off: 0.35, take: 0.62, name: '35% off', text: 'A full bank account and a full ground, but not much on the gate.' },
];
export const HOME_GAMES = 11;
export const PLAYOFF_PLACES = [3, 6];
export const BOOKING = 0.09, RED = 0.0028;    // chance per outfield player per match
export const BOOKED_BAN = 4;                  // yellow cards in a season that bring a one-match ban
export const SHORT_MAN = 3.5;                 // strength lost with a man sent off
export const APPEAL = 0.4;                    // chance an appeal is upheld

/* ---------- training and the backroom ---------- */

// `id`s and skill names are saved. `by` is the coach who takes the drill, `helps` where the points gained show in a match.
export const ROLES = {
  assistant: { name: 'Assistant manager', short: 'Assistant', text: 'Makes the whole team a little stronger, judges how good your players could get, and can set everyone\'s training.' },
  attack:    { name: 'Attacking coach', short: 'Attacking', coach: true, text: 'Takes shooting, passing and vision.' },
  defence:   { name: 'Defensive coach', short: 'Defensive', coach: true, text: 'Takes tackling, heading and everything the goalkeepers do.' },
  fitness:   { name: 'Fitness coach', short: 'Fitness', coach: true, text: 'Takes pace, stamina and new positions, and gets legs back sooner between matches.' },
  physio:    { name: 'Physio', short: 'Physio', text: 'Treatment does more, a good one can see an extra player, and injuries heal sooner.' },
  scout:     { name: 'Head scout', short: 'Scout', text: 'Reports often come in a part early, and trips are likelier to find a gem.' },
};
export const DRILLS = {
  Shooting: { by: 'attack', helps: 'att' }, Passing: { by: 'attack', helps: 'att' }, Vision: { by: 'attack', helps: 'att' },
  Tackling: { by: 'defence', helps: 'def' }, Heading: { by: 'defence', helps: 'def' }, Reflexes: { by: 'defence', helps: 'def' }, Handling: { by: 'defence', helps: 'def' }, Positioning: { by: 'defence', helps: 'def' }, Kicking: { by: 'defence', helps: 'att' },
  Pace: { by: 'fitness', helps: 'att' }, Stamina: { by: 'fitness', helps: 'legs' },
};
export const DRILL = 0.085;                   // skill points a match from working on one thing, before coaching
export const LEARN_MOST = 12;                 // the most training can add to one skill
export const LEARN_COUNTS = 15, LEARN_WORTH = 0.01;   // points per player that count in a match, and team strength for each
export const NEW_POS = 34;                    // matches to learn a new position, before coaching
export const ALL_ROUND = 1.1;                 // ability grows this much faster for anyone working on a bit of everything
export const HANDS = 3;                       // people looking for each job
export const HAND_WAGE = 0.85, HAND_FEE = 10, HAND_PAYOFF = 5;   // pay against a player of the same number, then matches of pay to hire and to let go
export const HAND_RETIRES = 66;
// What the best person for the division does in each job.
export const ASSIST_MOST = 0.6;               // team strength
export const COACH_DRILL = 0.8, COACH_BEST = 1.25, COACH_GROWTH = 0.2;   // on the drills they take, on their speciality, and on everyone's ability with all three
export const FIT_COACH = 2;                   // extra fitness back between matches
export const PHYSIO_LIFT = 0.4, HEAL = 0.3;   // treatment, and the chance each match that an injury clears a match sooner
export const SCOUT_EXTRA = 0.5, SCOUT_GEM = 0.5;      // chance of an extra report part each match, and more gems

/* ---------- personalities, promises and youngsters out on loan ---------- */

// What a player is like off the pitch. `id`s are saved. `often` is how common each one is, `waits` how many matches they sit out before they come and see you.
export const PERSONAS = {
  steady:    { name: 'Down to earth', often: 34, waits: 6, text: 'Takes things as they come.' },
  rock:      { name: 'Role model', often: 8, waits: 7, tone: 'good', text: 'Lifts everyone\'s morale a little after every match, and young players learn faster around them.' },
  joker:     { name: 'Joker', often: 8, waits: 6, tone: 'good', text: 'Keeps spirits up after a defeat.' },
  quiet:     { name: 'Quiet', often: 14, waits: 10, text: 'Rarely asks for anything.' },
  ambitious: { name: 'Ambitious', often: 15, waits: 5, text: 'Improves 10% faster, but wants a better deal sooner and a bigger stage.' },
  proud:     { name: 'Proud', often: 13, waits: 4, text: 'Hates the bench, and never forgets a broken promise.' },
  trouble:   { name: 'Troublemaker', often: 8, waits: 5, tone: 'bad', text: 'Drags the others down when unhappy, and starts rows.' },
};
export const ROCK_LIFT = 0.18, JOKER_LIFT = 1, TROUBLE_DRAG = 0.35;   // morale for everyone else after a match
export const SULKING = 42;                     // morale below this counts as unhappy
export const ROCK_TEACH = 1.06, DRIVE = 1.1;   // growth of anyone of 21 or under with a role model about, and of ambitious players
export const FRIENDS = 13, FRIENDS_MOST = 3;   // chance in 100 that any two players are friends, and the most who count
export const ASK_GAP = 4, ASK_CHANCE = 0.45, ASK_AGAIN = 16;   // matches between visits to your office, the chance of one after that, and matches before the same player is back
export const GAMES_NEED = 3, GAMES_IN = 8, DEAL_IN = 6;        // a promise of games, and matches you have to sort out a new contract
export const KEPT = { them: 12, friends: 3 }, BROKEN = { them: -25, friends: -10, rest: -2 };   // morale when you keep your word, and when you don't
export const GRUDGE = 22, GRUDGE_WAGE = 0.2;   // matches a player holds a broken promise against you, and what it adds to their wage demands

export const LOAN_AGE = 21;
export const LOAN_TERMS = [6, 12];             // matches away, besides the rest of the season. Everyone comes home in the summer anyway
export const LOAN_LEAST = 3;                   // matches before you can call someone back
export const LOAN_PLAYED = 1.5, LOAN_SAT = 0.3;   // growth in a match they play and one they don't, against 1 for playing here
export const REPORT_EVERY = 4;                 // matches between reports from the other club
// Small clubs below the lowest division who are glad of a youngster. Strength against the County League's 24 to 41.
export const FEEDERS = [['Duck Pond Rangers', 10], ['Lower Mudford', 13], ['Bakery Lane', 16], ['Station Hotel FC', 19], ['Gasworks Athletic', 22], ['Hilltop Reserves', 25]];

/* ---------- buying and selling clubs ---------- */

export const TAKEOVER_AFTER = 11;             // matches before anyone will sell you a club
export const TAKEOVER_CLOSES = 16;            // league matches after which clubs can't change hands
export const TAKEOVER_CUT = 0.08;             // what agents take from each side of a deal
export const GROUND_WORTH = 0.3, FAN_WORTH = 2, LEAGUE_WORTH = 0.6, PRICE_LEAST = 0.15;   // share of building costs, each fan in ticket prices, the league's prize, and the least a club goes for
export const DEBT_MATCHES = 44;               // matches a club's old debts are spread over
export const SOLD_MOST = 6;                   // clubs you have sold that the game remembers in full
/* The kinds of club that come up. `place` is where in the league's order of strength to look, best first. `level` and `site` are how far the ground is ahead of the league,
   `fans` a share of the league's ceiling, `debt` in units of the most a bank would lend, `cash` the same, or a share of the overdraft limit when it is below zero. */
export const SALES = {
  giant:  { name: 'Fallen giant', icon: 'cup', text: 'A big ground, a big crowd and a big pile of bills. The players are old and paid too much.', place: [0.4, 1], level: 1.4, site: 1, academy: 0, fans: 0.75, ages: [26, 33], squad: 18, wages: 1.25, debt: 1.3, cash: -0.4 },
  broke:  { name: 'Going bust', icon: 'cross', text: 'Cheap for a reason. The manager has walked out, the squad is thin and the bank is ringing.', place: [0.5, 1], level: -0.6, site: 0, academy: -1, fans: 0.36, ages: [19, 32], squad: 15, wages: 0.85, debt: 0.7, cash: -0.8 },
  kids:   { name: 'Full of youngsters', icon: 'up', text: 'Hardly anyone over 22, and a good academy behind them. Give them time.', place: [0.3, 0.9], level: 0, site: 0, academy: 2, fans: 0.3, ages: [17, 22], squad: 17, wages: 1, youth: 2, cash: 0.1, boss: true, staff: 0.4 },
  steady: { name: 'Well run', icon: 'tick', text: 'Bills paid, seats full enough, no surprises. The owner wants to retire.', place: [0.2, 0.8], level: 0.2, site: 0, academy: 0, fans: 0.42, ages: [19, 31], squad: 18, wages: 1, cash: 0.3, boss: true, staff: 0.5 },
  rich:   { name: 'Bored owner', icon: 'star', text: 'The best players money could buy, in a ground nobody spent a penny on.', place: [0, 0.35], level: -1, site: 0, academy: -1, fans: 0.36, ages: [23, 30], squad: 18, wages: 1.15, cash: 0.2, boss: true, staff: 0.6 },
  old:    { name: 'Your old club', icon: 'home', text: 'The ground is as you left it. Not everyone else is.', level: 0, site: 0, academy: 0, fans: 0.4, ages: [19, 31], squad: 18, wages: 1, cash: 0.15, boss: true, staff: 0.3 },
};
export const GROUND_NAMES = ['Station Road', 'The Old Brickworks', 'Canal Street', 'Priory Lane', 'The Tannery', 'Victoria Meadow', 'Gasworks Lane', 'Mill Bank', 'The Paddock', 'Foundry Park', 'Abbey Field', 'Quarry Road'];
// What goes with you from club to club, and what a club keeps for the day you come back. All of these are names of saved fields.
export const YOURS = ['wallet', 'home', 'car', 'biz', 'staff', 'bizTill', 'legacy', 'legacyFrom', 'badges', 'legends', 'scrapbook', 'sound', 'fast', 'stats', 'goalsDone', 'day', 'history', 'clubs', 'sold', 'joined', 'boughtIn', 'leave', 'lastMoments', 'lastHeads', 'lastEvents', 'lastTwist'];
export const KEPT_BY_CLUB = ['buildings', 'parts', 'site', 'style', 'extras', 'crews', 'scouts', 'records', 'bosses', 'met'];
export const KEPT_BY_PLAYER = ['id', 'name', 'pos', 'age', 'ability', 'potential', 'guess', 'trait', 'nature', 'total', 'scored', 'stars', 'home', 'nick', 'story', 'alt', 'learned', 'loans'];
