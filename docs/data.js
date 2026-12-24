// All the numbers that shape the game live here, so balancing never means touching logic.

export const MAX_LEVEL = 8;
export const SQUAD_MAX = 24;
export const SQUAD_MIN = 14;
export const MATCHES_PER_MARKET = 3;
export const INCOME_CAP_HOURS = 8;       // takings pile up for this long, then wait to be collected
export const FULL_RECOVERY_HOURS = 4.5;  // 0% to 100% fitness with no training ground
export const SECOND_CREW_COST = 12000;

const MIN = 60e3, HOUR = 60 * MIN;
// Real time to reach each level (index = the level being built).
export const BUILD_TIME = [0, 1 * MIN, 5 * MIN, 30 * MIN, 2 * HOUR, 5 * HOUR, 10 * HOUR, 18 * HOUR, 30 * HOUR];

export const TIERS = [
  { name: 'County League',     short: 'County',   ticket: 5,  sponsor: 110,  prize: 2500,  fanCap: 900,   strength: [21, 37], market: 27 },
  { name: 'Regional Premier',  short: 'Regional', ticket: 8,  sponsor: 350,  prize: 9000, fanCap: 3200,  strength: [36, 52], market: 42 },
  { name: 'National Division', short: 'National', ticket: 9,  sponsor: 1200, prize: 45000, fanCap: 11000, strength: [51, 69], market: 58 },
];

export const BUILDINGS = {
  clubhouse: { name: 'Clubhouse', base: 500, start: 1, blurb: 'The bar earns money while you are away. Everything else can only be built one level above it.',
    hourly: [0, 60, 105, 185, 320, 560, 980, 1700, 3000], spend: [0, 1, 1.4, 1.8, 2.3, 2.9, 3.6, 4.4, 5.4] },
  terrace: { name: 'Terrace', base: 350, start: 1, blurb: 'Cheap standing room behind the goal. More space means more tickets sold.',
    capacity: [0, 180, 320, 550, 900, 1400, 2100, 3000, 4200] },
  stand: { name: 'Main Stand', base: 450, start: 0, blurb: 'Proper seats along the touchline. Seats cost fans a little more than standing.',
    capacity: [0, 120, 260, 500, 900, 1500, 2400, 3600, 5200] },
  pitch: { name: 'Pitch', base: 300, start: 1, blurb: 'A better surface makes you stronger at home and takes less out of tired legs.',
    home: [0, 0, 1, 2, 3, 4, 5, 6, 7] },
  training: { name: 'Training Ground', base: 400, start: 0, blurb: 'Players improve faster and recover fitness sooner.' },
  academy: { name: 'Academy', base: 650, start: 0, blurb: 'Brings through a young player every few matches. Higher levels find better ones.' },
  shop: { name: 'Club Shop', base: 550, start: 0, blurb: 'Sells scarves and shirts around the clock. Fills up like the bar does.',
    hourly: [0, 45, 85, 160, 290, 520, 930, 1650, 2900] },
};
export const COST_GROWTH = 2.5;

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
  ['Castlemere City', 'Northolme United', 'Blackwater Albion', 'Severnside', 'Kingsferry Town', 'Wolverdale', 'Port Ansley', 'Greyminster', 'Royal Ashdown', 'Trentham Forest', 'Easthaven Athletic', 'Holmbridge'],
];

export const FIRST_NAMES = 'Alfie Ben Callum Danny Dev Ellis Femi Finn George Harvey Ibrahim Jack Jamal Jordan Kieran Kofi Lee Lewis Liam Luca Marcus Mason Mo Nathan Ollie Omar Owen Reece Rhys Ryan Sam Shaun Theo Tom Tyrone Will Yusuf Zak'.split(' ');
export const LAST_NAMES = 'Abbott Adeyemi Ahmed Barlow Bell Boateng Briggs Carver Clarke Cole Dawson Doyle Ellison Farrow Fletcher Gill Grant Hale Hobbs Hussain Ingram Jarvis Kane Khan Lowe Marsh Mensah Moss Naylor Okafor Osborne Parry Pike Quinn Ramsay Rowe Shaw Singh Stokes Tate Turner Vance Walsh Webb Yates'.split(' ');

// Shown one at a time as the chairman's next target.
export const GOALS = [
  { text: 'Play your first match', reward: 200, done: s => s.stats.played >= 1 },
  { text: 'Upgrade the Terrace to level 2', reward: 200, done: s => s.buildings.terrace >= 2 },
  { text: 'Win a match', reward: 250, done: s => s.stats.won >= 1 },
  { text: 'Build a Training Ground', reward: 300, done: s => s.buildings.training >= 1 },
  { text: 'Sign a player', reward: 250, done: s => s.stats.signed >= 1 },
  { text: 'Upgrade the Clubhouse to level 2', reward: 400, done: s => s.buildings.clubhouse >= 2 },
  { text: 'Build the Main Stand', reward: 400, done: s => s.buildings.stand >= 1 },
  { text: 'Get 300 fans', reward: 500, done: s => s.fans >= 300 },
  { text: 'Open an Academy', reward: 600, done: s => s.buildings.academy >= 1 },
  { text: 'Win 10 matches', reward: 700, done: s => s.stats.won >= 10 },
  { text: 'Open the Club Shop', reward: 700, done: s => s.buildings.shop >= 1 },
  { text: 'Finish a season in the top half', reward: 1500, done: s => s.stats.bestFinish[0] <= 6 || s.tier > 0 },
  { text: 'Upgrade the Clubhouse to level 4', reward: 2500, done: s => s.buildings.clubhouse >= 4 },
  { text: 'Win promotion to the Regional Premier', reward: 5000, done: s => s.stats.topTier >= 1 },
  { text: 'Fit 1,500 people in the ground', reward: 6000, done: (s, e) => e.capacity(s) >= 1500 },
  { text: 'Win promotion to the National Division', reward: 25000, done: s => s.stats.topTier >= 2 },
  { text: 'Win the National Division', reward: 100000, done: s => s.stats.titles[2] >= 1 },
];
