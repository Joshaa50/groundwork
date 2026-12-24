// Things that land on the chairman's desk between matches, and the big moments inside them.
import * as D from './data.js';

const UNIT = [100, 350, 1200, 5000, 18000];
const u = (s, n) => Math.round(UNIT[s.tier] * n / 10) * 10;
const gbp = n => '£' + n.toLocaleString('en-GB');
const mood = (s, n) => { s.morale = Math.max(0, Math.min(100, s.morale + n)); };
const crowd = (s, pct) => { s.fans = Math.max(80, Math.round(s.fans * (1 + (pct > 0 ? pct * Math.max(0, 1 - s.fans / D.TIERS[s.tier].fanCap) : pct) / 100))); };
const star = s => [...s.squad].sort((a, b) => b.ability - a.ability)[0];
const kid = s => [...s.squad].filter(p => p.age <= 22).sort((a, b) => b.potential - a.potential)[0];
const old = s => s.squad.filter(p => p.age >= 31)[0];

// Each option returns what the player is told happened. `cost` comes out of club cash, `own` out of your pocket.
export const EVENTS = [
  { id: 'boiler', ask: s => 'The changing room boiler has died. The lads are showering in cold water.', opts: [
    { label: s => `Fix it, ${gbp(u(s, 1.5))}`, cost: s => u(s, 1.5), go: s => { mood(s, 8); return 'Hot water by Tuesday. Spirits are up.'; } },
    { label: () => 'Cold showers build character', go: s => { mood(s, -9); return 'It turns out they mostly build resentment.'; } }] },
  { id: 'paper', ask: s => `The local paper wants a quote about the ${s.form.at(-1) === 'L' ? 'defeat' : 'last result'}.`, opts: [
    { label: () => 'Back the players', go: s => { mood(s, 6); return 'It gets pinned up in the dressing room.'; } },
    { label: () => 'Promise the fans more', go: s => { crowd(s, 3); mood(s, -4); return 'Good for ticket sales. The players feel the heat.'; } }] },
  { id: 'dog', ask: () => 'A stray dog keeps getting onto the pitch. The crowd loves him.', opts: [
    { label: () => 'Adopt him', go: s => { crowd(s, 2.5); mood(s, 4); return 'He has a scarf now. New fans are turning up for the dog.'; } },
    { label: () => 'Fix the fence', go: s => { mood(s, -2); return 'The fence is fixed. Everyone is a bit sad about it.'; } }] },
  { id: 'star', when: s => !!star(s), ask: s => `${star(s).name} says a bigger club has been in touch and wants to feel valued.`, who: s => star(s).id, opts: [
    { label: s => `Pay a loyalty bonus, ${gbp(u(s, 2.5))}`, cost: s => u(s, 2.5), go: s => { mood(s, 7); return 'Handshakes all round. The rest of the squad noticed too.'; } },
    { label: () => 'Tell them to focus', go: s => { mood(s, Math.random() < 0.4 ? 3 : -8); return s.morale > 50 ? 'They took it on the chin.' : 'Training has been quiet since.'; } }] },
  { id: 'kid', when: s => !!kid(s), ask: s => `${kid(s).name} has been asking for extra coaching after training.`, who: s => kid(s).id, opts: [
    { label: s => `Pay for it, ${gbp(u(s, 1.2))}`, cost: s => u(s, 1.2), go: (s, p) => { if (p) { p.ability = Math.min(95, p.ability + 1.5); p.potential = Math.max(p.potential, p.ability + 1); } return `${p?.name || 'The kid'} is already sharper.`; } },
    { label: () => 'They can wait their turn', go: s => { mood(s, -3); return 'The keenness wears off a little.'; } }] },
  { id: 'veteran', when: s => !!old(s), ask: s => `${old(s).name} offers to run Friday sessions for the younger ones.`, who: s => old(s).id, opts: [
    { label: () => 'Great idea', go: (s, p) => { s.squad.filter(q => q.age <= 22).forEach(q => { q.ability = Math.min(q.potential, q.ability + 0.5); }); if (p) p.fitness = Math.max(5, p.fitness - 15); return 'The kids learn plenty. The old legs are a bit stiff.'; } },
    { label: () => 'Save your legs', go: () => 'Fair enough. They go home and put their feet up.' }] },
  { id: 'sponsor', ask: () => 'A dodgy double-glazing firm offers cash to put its name on the terrace.', opts: [
    { label: s => `Take the ${gbp(u(s, 4))}`, go: s => { s.cash += u(s, 4); crowd(s, -3); return 'The money clears. The banner is horrible and the fans say so.'; } },
    { label: () => 'Not on our terrace', go: s => { crowd(s, 1.5); return 'The supporters club buys you a pint.'; } }] },
  { id: 'coach', ask: () => 'The fans want a coach laid on for the next away trip.', opts: [
    { label: s => `Pay for it yourself, ${gbp(u(s, 1))}`, own: s => u(s, 1), go: s => { crowd(s, 3); mood(s, 4); return 'They sang the whole way there and back.'; } },
    { label: () => 'They can drive', go: s => { crowd(s, -1); return 'Some do. Some stop coming.'; } }] },
  { id: 'night', ask: () => 'Half the team were seen in a nightclub two nights before a match.', opts: [
    { label: () => 'Fine them', go: s => { s.cash += u(s, 0.8); mood(s, -7); return 'The money goes in the kitty. Nobody is talking to you.'; } },
    { label: () => 'Join them next time', go: s => { mood(s, 6); s.squad.slice(0, 6).forEach(p => { p.fitness = Math.max(5, p.fitness - 12); }); return 'Morale is excellent. Fitness less so.'; } }] },
  { id: 'school', ask: () => 'A local school asks for free tickets for the next home match.', opts: [
    { label: () => 'Give them a whole block', go: s => { crowd(s, 4); s.cash -= u(s, 0.6); return 'Two hundred screaming kids. Some will be back for life.'; } },
    { label: () => 'Half price only', go: s => { crowd(s, 1); s.cash += u(s, 0.3); return 'A few come. The till does all right.'; } }] },
  { id: 'council', ask: () => 'The council will fund the pitch if you let the under-11s use it.', opts: [
    { label: () => 'Shake on it', go: s => { s.cash += u(s, 3); s.squad.forEach(p => { p.fitness = Math.max(5, p.fitness - 5); }); return 'The grant arrives. So do forty small footballers.'; } },
    { label: () => 'Keep the pitch to yourselves', go: s => { mood(s, 2); return 'The groundsman could kiss you.'; } }] },
  { id: 'bet', ask: s => `Your rivals' chairman bets you ${gbp(u(s, 2))} of your own money on who finishes higher.`, when: s => s.round < 16 && !s.bet, opts: [
    { label: () => 'You are on', go: s => { s.bet = u(s, 2); return 'It is written on a beer mat. That makes it legal.'; } },
    { label: () => 'I never gamble', go: () => 'He clucks like a chicken all the way to the car park.' }] },
  { id: 'kit', ask: () => 'The kit has shrunk in the wash and looks ridiculous.', opts: [
    { label: s => `Buy a new set, ${gbp(u(s, 1))}`, cost: s => u(s, 1), go: s => { mood(s, 5); return 'They look like a proper team again.'; } },
    { label: () => 'Tight is in fashion', go: s => { crowd(s, 2); mood(s, -5); return 'The photo goes round the internet. New fans, unhappy players.'; } }] },
  { id: 'chef', ask: () => "The tea lady's pies have won a county award.", opts: [
    { label: () => 'Sell them all week', go: s => { s.wallet += u(s, 1.5); return `You make ${gbp(u(s, 1.5))} on the side.`; } },
    { label: () => 'Free pies for season ticket holders', go: s => { crowd(s, 3.5); return 'Word gets round fast when pies are involved.'; } }] },
  { id: 'tv', when: s => s.tier >= 1, ask: () => 'A film crew wants to make a documentary about the club.', opts: [
    { label: () => 'Let them in everywhere', go: s => { crowd(s, 6); mood(s, -6); s.cash += u(s, 2); return 'Great telly. Less great for the players shown crying.'; } },
    { label: () => 'Boardroom only', go: s => { crowd(s, 2); return 'A lot of footage of you looking at spreadsheets.'; } }] },
  { id: 'tycoon', when: s => s.biz.van >= 3, ask: () => 'A food blogger is queuing at your burger van.', opts: [
    { label: () => 'On the house', go: s => { s.wallet += u(s, 3); return `A rave review. You take an extra ${gbp(u(s, 3))} this week.`; } },
    { label: () => 'Same price as everyone', go: s => { s.wallet += u(s, 1); return 'Three stars. "Honest onions."'; } }] },
  { id: 'flood', ask: () => 'Heavy rain has flooded one end of the pitch.', opts: [
    { label: s => `Hire pumps, ${gbp(u(s, 1.3))}`, cost: s => u(s, 1.3), go: s => { mood(s, 3); return 'Dry by Saturday.'; } },
    { label: () => 'Hand out brushes', go: s => { s.squad.forEach(p => { p.fitness = Math.max(5, p.fitness - 8); }); mood(s, 5); return 'The whole squad sweeps it clear. Tired, but laughing.'; } }] },
  { id: 'song', ask: s => 'The fans have a new song about you. It is not entirely polite.', opts: [
    { label: () => 'Sing along', go: s => { crowd(s, 3); return 'The video does numbers.'; } },
    { label: () => 'Write to the supporters club', go: s => { crowd(s, -2); return 'There is now a second verse.'; } }] },
];
export function rollEvent(s, rng) {
  const recent = s.lastEvents || [];
  const pool = EVENTS.filter(e => !recent.includes(e.id) && (!e.when || e.when(s)));
  if (!pool.length) return null;
  const e = pool[Math.floor(rng() * pool.length)];
  s.lastEvents = [...recent, e.id].slice(-9);
  return { id: e.id, who: e.who ? e.who(s) : null };
}
export const eventOf = s => s.desk ? EVENTS.find(e => e.id === s.desk.id) || null : null;
export function optionBlock(s, o) {
  if (o.cost && s.cash < o.cost(s)) return 'The club can\'t afford it';
  if (o.own && s.wallet < o.own(s)) return 'You can\'t afford it';
  return null;
}
export function decide(s, i) {
  const e = eventOf(s), o = e?.opts[i];
  if (!o || optionBlock(s, o)) return null;
  if (o.cost) s.cash -= o.cost(s);
  if (o.own) s.wallet -= o.own(s);
  const who = s.squad.find(p => p.id === s.desk.who);
  s.desk = null;
  return o.go(s, who);
}

// Big moments. The text holds the clue: `best` is the option it points to.
export const MOMENTS = [
  { side: 0, text: 'Penalty! {p} puts the ball down. The keeper is edging towards the left post.', opts: ['Left', 'Down the middle', 'Right'], best: 2 },
  { side: 0, text: 'Penalty! {p} steps up. The keeper is edging towards the right post.', opts: ['Left', 'Down the middle', 'Right'], best: 0 },
  { side: 0, text: 'Penalty! {p} steps up. The keeper is bouncing on his toes, ready to dive early.', opts: ['Left', 'Down the middle', 'Right'], best: 1 },
  { side: 0, text: '{p} is clean through and the keeper is racing off his line.', opts: ['Smash it', 'Chip it', 'Square it'], best: 1 },
  { side: 0, text: '{p} is clean through. The keeper stays home and the near post is wide open.', opts: ['Smash it', 'Chip it', 'Square it'], best: 0 },
  { side: 0, text: '{p} is through, but two defenders are closing and a team-mate is free in the middle.', opts: ['Smash it', 'Chip it', 'Square it'], best: 2 },
  { side: 0, text: 'Free kick on the edge of the box. The wall is short and badly lined up.', opts: ['Curl it over', 'Drill it low', 'Cross it in'], best: 0 },
  { side: 0, text: 'Free kick on the edge of the box. The whole wall looks ready to jump.', opts: ['Curl it over', 'Drill it low', 'Cross it in'], best: 1 },
  { side: 0, text: 'Free kick out wide. Your big lads have lost their markers at the back post.', opts: ['Curl it over', 'Drill it low', 'Cross it in'], best: 2 },
  { side: 0, text: 'Corner. Everyone is crowded round the keeper and the edge of the box is empty.', opts: ['Near post', 'Far post', 'Pull it back'], best: 2 },
  { side: 1, text: 'Their striker is through on goal and has taken a heavy touch.', opts: ['Send the keeper out', 'Stay on the line', 'Bring him down'], best: 0 },
  { side: 1, text: 'Their striker is through with the ball under control and your defender is catching up.', opts: ['Send the keeper out', 'Stay on the line', 'Bring him down'], best: 1 },
  { side: 1, text: 'They break three on two. Their winger has nobody to pass to but keeps looking up.', opts: ['Press the winger', 'Drop back', 'Play offside'], best: 0 },
  { side: 1, text: 'They break three on two and the runner in the middle has gone too early.', opts: ['Press the winger', 'Drop back', 'Play offside'], best: 2 },
  { side: 1, text: 'They break at pace, but your midfield is sprinting back to help.', opts: ['Press the winger', 'Drop back', 'Play offside'], best: 1 },
];

/** Half time. What the dressing room needs is in the text. */
const SAY = ['Calm them down', 'Lift them', 'Demand more'];
export const TALKS = [
  { text: 'Two of them are shouting at each other over a missed tackle.', opts: SAY, best: 0, yes: 'They sit down, breathe, and go out as a team.', no: 'That only made it louder.' },
  { text: 'Heads are down. Nobody is saying a word.', opts: SAY, best: 1, yes: 'Chins up. They jog back out.', no: 'It lands badly. They trudge back out.' },
  { text: 'They are laughing and talking about tonight.', opts: SAY, best: 2, yes: 'The laughing stops. They look ready.', no: 'They carry on joking down the tunnel.' },
  { text: 'Your captain is furious with the referee and it is spreading.', opts: SAY, best: 0, yes: 'The referee is forgotten.', no: 'Now everyone is furious.' },
  { text: 'A young lad thinks he has let everyone down.', opts: SAY, best: 1, yes: 'He grins. The others slap him on the back.', no: 'He looks at the floor.' },
  { text: 'Socks down, feet up. They think the job is done.', opts: SAY, best: 2, yes: 'Socks up. Back to work.', no: 'They stroll back out.' },
];
