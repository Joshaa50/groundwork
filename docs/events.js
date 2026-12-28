// Things that land on the chairman's desk between matches, and the big moments inside them.
import * as D from './data.js';
import { cheer, spirit } from './condition.js';
import { loseBoss, compensation } from './office.js';
import { ASKS, askStands } from './people.js';

const UNIT = [100, 350, 650, 1200, 2450, 5000, 18000];
const u = (s, n) => Math.round(UNIT[s.tier] * n / 10) * 10;
const gbp = n => '£' + n.toLocaleString('en-GB');
const mood = (s, n) => cheer(s, n);
const crowd = (s, pct) => { s.fans = Math.max(80, Math.round(s.fans * (1 + (pct > 0 ? pct * Math.max(0, 1 - s.fans / D.TIERS[s.tier].fanCap) : pct) / 100))); };
/** Freshens the squad up. Only minutes on the pitch ever take fitness away. */
const rest = (s, n) => s.squad.forEach(p => { p.fitness = Math.max(D.FIT_LEAST, Math.min(100, p.fitness + n)); });
const star = s => [...s.squad].sort((a, b) => b.ability - a.ability)[0];
const kid = s => [...s.squad].filter(p => p.age <= 22).sort((a, b) => b.potential - a.potential)[0];
const banned = s => s.squad.find(p => p.id === s.desk?.who) || s.squad.find(p => p.banned) || s.squad[0];
const fine = p => Math.max(5, (p.pay ?? 5) * 2);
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
    { label: () => 'Tell them to focus', go: s => { mood(s, Math.random() < 0.4 ? 3 : -8); return spirit(s) > 50 ? 'They took it on the chin.' : 'Training has been quiet since.'; } }] },
  { id: 'kid', when: s => !!kid(s), ask: s => `${kid(s).name} has been asking for extra coaching after training.`, who: s => kid(s).id, opts: [
    { label: s => `Pay for it, ${gbp(u(s, 1.2))}`, cost: s => u(s, 1.2), go: (s, p) => { if (p) { p.ability = Math.min(95, p.ability + 1.5); p.potential = Math.max(p.potential, p.ability + 1); } return `${p?.name || 'The kid'} is already sharper.`; } },
    { label: () => 'They can wait their turn', go: s => { mood(s, -3); return 'The keenness wears off a little.'; } }] },
  { id: 'veteran', when: s => !!old(s), ask: s => `${old(s).name} offers to run Friday sessions for the younger ones.`, who: s => old(s).id, opts: [
    { label: () => 'Great idea', go: s => { s.squad.filter(q => q.age <= 22).forEach(q => { q.ability = Math.min(q.potential, q.ability + 0.5); }); mood(s, -2); return 'The kids learn plenty. The older ones grumble about the hours.'; } },
    { label: () => 'Save your legs', go: () => 'Fair enough. They go home and put their feet up.' }] },
  { id: 'sponsor', ask: () => 'A dodgy double-glazing firm offers cash to put its name on the terrace.', opts: [
    { label: s => `Take the ${gbp(u(s, 4))}`, go: s => { s.cash += u(s, 4); crowd(s, -3); return 'The money clears. The banner is horrible and the fans say so.'; } },
    { label: () => 'Not on our terrace', go: s => { crowd(s, 1.5); return 'The supporters club buys you a pint.'; } }] },
  { id: 'coach', ask: () => 'The fans want a coach laid on for the next away trip.', opts: [
    { label: s => `Pay for it yourself, ${gbp(u(s, 1))}`, own: s => u(s, 1), go: s => { crowd(s, 3); mood(s, 4); return 'They sang the whole way there and back.'; } },
    { label: () => 'They can drive', go: s => { crowd(s, -1); return 'Some do. Some stop coming.'; } }] },
  { id: 'night', ask: () => 'Half the team were seen in a nightclub two nights before a match.', opts: [
    { label: () => 'Fine them', go: s => { s.cash += u(s, 0.8); mood(s, -7); return 'The money goes in the kitty. Nobody is talking to you.'; } },
    { label: () => 'Join them next time', go: s => { mood(s, 6); s.cash -= u(s, 0.6); return 'Morale is excellent. The bill was yours.'; } }] },
  { id: 'school', ask: () => 'A local school asks for free tickets for the next home match.', opts: [
    { label: () => 'Give them a whole block', go: s => { crowd(s, 4); s.cash -= u(s, 0.6); return 'Two hundred screaming kids. Some will be back for life.'; } },
    { label: () => 'Half price only', go: s => { crowd(s, 1); s.cash += u(s, 0.3); return 'A few come. The till does all right.'; } }] },
  { id: 'council', ask: () => 'The council will fund the pitch if you let the under-11s use it.', opts: [
    { label: () => 'Shake on it', go: s => { s.cash += u(s, 3); mood(s, -3); return 'The grant arrives. So do forty small footballers, all over the training pitch.'; } },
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
    { label: () => 'Hand out brushes', go: s => { mood(s, 3); return 'The whole squad sweeps it clear, laughing all the way.'; } }] },
  { id: 'song', ask: s => 'The fans have a new song about you. It is not entirely polite.', opts: [
    { label: () => 'Sing along', go: s => { crowd(s, 3); return 'The video does numbers.'; } },
    { label: () => 'Write to the supporters club', go: s => { crowd(s, -2); return 'There is now a second verse.'; } }] },
  { id: 'physio', ask: () => 'The physio says the squad needs an ice bath. The only bath is a wheelie bin.', opts: [
    { label: s => `Buy a proper one, ${gbp(u(s, 1.6))}`, cost: s => u(s, 1.6), go: s => { rest(s, 15); return 'Screams all afternoon. Legs like new.'; } },
    { label: () => 'Use the bin', go: s => { rest(s, 6); mood(s, -3); return 'It works a bit. Nobody will ever speak of it.'; } }] },
  { id: 'yoga', ask: s => `${star(s).name} has booked a yoga teacher and wants everyone to try it.`, opts: [
    { label: () => 'Mats out', go: s => { rest(s, 8); mood(s, 3); return 'Two pulled faces, no pulled muscles.'; } },
    { label: () => 'Hill sprints instead', go: s => { mood(s, -6); s.squad.forEach(p => { p.ability = Math.min(p.potential, p.ability + 0.25); }); return 'They hate you, but they are quicker.'; } }] },
  { id: 'keys', ask: () => 'The groundsman has locked himself in the shed again.', opts: [
    { label: () => 'Break the door', go: s => { s.cash -= u(s, 0.5); return 'He is free. The door is not.'; } },
    { label: () => 'Pass him sandwiches', go: s => { mood(s, 4); return 'He has never been happier. The players take turns to visit.'; } }] },
  { id: 'raffle', ask: () => 'The supporters club wants a prize for its raffle.', opts: [
    { label: s => `Give them ${gbp(u(s, 1))} of your own`, own: s => u(s, 1), go: s => { crowd(s, 4); return 'Won by a nan of nine. All nine now come every week.'; } },
    { label: () => 'A signed ball', go: s => { crowd(s, 1.5); return 'Most of the signatures are even real.'; } }] },
  { id: 'agent', when: s => s.squad.length > 15, ask: () => 'An agent in a shiny suit says he can sharpen up your worst player in a week.', opts: [
    { label: s => `Pay him ${gbp(u(s, 1.5))}`, cost: s => u(s, 1.5), go: s => { const p = [...s.squad].sort((a, b) => a.ability - b.ability)[0]; if (Math.random() < 0.55) { p.ability = Math.min(95, p.ability + 3); p.potential = Math.max(p.potential, p.ability); return `It worked. ${p.name} looks a different player.`; } return 'The agent has changed his number.'; } },
    { label: () => 'Show him the door', go: s => { mood(s, 2); return 'He leaves a card. You bin it.'; } }] },
  { id: 'wedding', ask: () => 'A couple want to get married on the centre circle.', opts: [
    { label: s => `Charge them ${gbp(u(s, 2))}`, go: s => { s.cash += u(s, 2); return 'Lovely day. Confetti in the goalmouth until spring.'; } },
    { label: () => 'It is on the house', go: s => { crowd(s, 3.5); mood(s, 2); return 'The photos are everywhere, and so is the club badge.'; } }] },
  { id: 'taxis', when: s => s.biz.taxi >= 2, ask: () => 'One of your taxi drivers picked up a rival scout who talks too much.', opts: [
    { label: () => 'Buy the driver lunch', go: s => { s.wallet += u(s, 1.5); mood(s, 3); return 'You hear all about their line-up, and a tip worth having.'; } },
    { label: () => 'It would not be right', go: s => { crowd(s, 1.5); return 'Word gets out that you run a decent club.'; } }] },
  { id: 'brewday', when: s => s.biz.brewery >= 1, ask: () => 'The brewery wants to make a beer named after the club.', opts: [
    { label: () => 'Strong and dark', go: s => { s.wallet += u(s, 2.5); mood(s, -2); return 'It sells out. Training on Sunday was quiet.'; } },
    { label: () => 'Light and cheap', go: s => { s.cash += u(s, 2); crowd(s, 1); return 'The bar shifts it by the barrel.'; } }] },
  { id: 'keeper', ask: () => 'Your keeper has started bringing a lucky garden gnome to matches.', opts: [
    { label: () => 'Give the gnome a scarf', go: s => { mood(s, 6); return 'He is now the most popular man at the club.'; } },
    { label: () => 'No gnomes', go: s => { mood(s, -5); return 'You will be blamed for the next goal you let in.'; } }] },
  { id: 'gym2', when: s => s.biz.gym >= 1, ask: () => 'Your gym is quiet on weekday mornings.', opts: [
    { label: () => 'Players only until noon', go: s => { rest(s, 12); s.wallet = Math.max(0, s.wallet - u(s, 0.6)); return 'Fresher legs, slightly emptier till.'; } },
    { label: () => 'Pensioners half price', go: s => { s.wallet += u(s, 1.5); crowd(s, 1); return 'Fierce competition on the rowing machine.'; } }] },
  { id: 'fog', ask: () => 'Thick fog. The away side want to call the next match off.', opts: [
    { label: () => 'Agree and rest up', go: s => { rest(s, 18); s.cash -= u(s, 0.8); return 'The lads get their feet up. You refund a few tickets.'; } },
    { label: () => 'It will clear', go: s => { mood(s, 3); return 'It mostly clears.'; } }] },
  { id: 'statueidea', when: s => s.streak >= 3, ask: s => `${s.streak} wins in a row and the town is buzzing. The mayor offers a parade.`, opts: [
    { label: () => 'Open-top bus', go: s => { crowd(s, 6); s.cash -= u(s, 0.6); return 'Half the town turned out. The bus broke down twice, and you paid for both.'; } },
    { label: () => 'Save it for a trophy', go: s => { mood(s, 5); return 'The players like that. They want the real one.'; } }] },
  // Some decisions come back to you. A `sequel` only turns up when an earlier choice asked for it.
  { id: 'trial', ask: () => 'A postman says he was once on the books of a big club. He would like a trial.', opts: [
    { label: () => 'Give him a week', go: s => { later(s, 'trial2', 4); return 'He turns up at six in the morning, as postmen do.'; } },
    { label: () => 'Thanks, but no', go: () => 'He leaves a card saying he missed you.' }] },
  { id: 'trial2', sequel: true, ask: () => 'The postman is still here, and the players have taken to him. He would rather coach than play.', opts: [
    { label: () => 'Let him take the kids', go: s => { s.squad.filter(q => q.age <= 22).forEach(q => { q.ability = Math.min(q.potential, q.ability + 0.7); }); return 'He knows every drill there is. The young ones are visibly better.'; } },
    { label: () => 'Make him kit man', go: s => { mood(s, 9); return 'Shirts arrive folded, sorted and before breakfast. Everyone is happier.'; } }] },
  { id: 'loanshark', ask: s => `A local builder offers ${gbp(u(s, 5))} now, if you pay him ${gbp(u(s, 6))} in a few weeks.`, opts: [
    { label: () => 'Take it', go: s => { s.cash += u(s, 5); later(s, 'loanshark2', 8); return 'The money is in. He says he will be in touch.'; } },
    { label: () => 'No debts', go: s => { mood(s, 2); return 'You sleep well.'; } }] },
  { id: 'loanshark2', sequel: true, ask: () => 'The builder is in reception, sitting on the good chair. He would like his money.', opts: [
    { label: s => `Pay him ${gbp(u(s, 6))}`, cost: s => u(s, 6), go: () => 'He shakes your hand slightly too hard, and goes.' },
    { label: () => 'Offer him a sponsor board instead', go: s => { s.cash -= u(s, 3); crowd(s, -3); return 'He takes half in cash and the board. It is enormous. It blocks a whole row.'; } }] },
  { id: 'timecapsule', ask: () => 'Workmen have found a tin box under the pitch. It says "Do not open until we win something".', opts: [
    { label: () => 'Open it anyway', go: s => { s.wallet += u(s, 1); return 'Two old programmes, a pipe, and a note that says "Impatient, are we?" The programmes are worth a bit.'; } },
    { label: () => 'Put it back', go: s => { mood(s, 5); later(s, 'timecapsule2', 7); return 'The players like that. It is something to aim for.'; } }] },
  { id: 'timecapsule2', sequel: true, ask: () => 'The tin box is back on your desk. The groundsman says it has been humming.', opts: [
    { label: () => 'Open it with the fans watching', go: s => { crowd(s, 6); mood(s, 3); return 'Inside is the first shirt the club ever wore. Grown men cry. It goes on the wall.'; } },
    { label: () => 'Bury it deeper', go: s => { mood(s, 4); return 'Some things are better left. The humming stops.'; } }] },
  { id: 'radio', ask: () => 'Local radio want you for a phone-in. The callers are not known for being gentle.', opts: [
    { label: () => 'Take every call', go: s => { crowd(s, 3.5); return 'You last two hours. Even Barry from Row F says you are all right.'; } },
    { label: () => 'Send the captain', go: s => { mood(s, 4); crowd(s, 1); return 'He is charming, and tells everyone about the showers.'; } }] },
  { id: 'burst', ask: () => 'The last good match ball has gone under a tractor.', opts: [
    { label: s => `Buy a dozen, ${gbp(u(s, 0.8))}`, cost: s => u(s, 0.8), go: s => { mood(s, 5); return 'They argue about who gets to open the bag.'; } },
    { label: () => 'Use the old ones', go: s => { mood(s, -4); return 'One of them is egg-shaped. It does wonders for nobody.'; } }] },
  { id: 'statistician', ask: () => 'A maths teacher has sent you forty pages on why you lose. There are graphs.', opts: [
    { label: () => 'Read it all', go: s => { s.squad.filter(p => p.pos === 'DEF' || p.pos === 'GK').forEach(p => { p.ability = Math.min(p.potential, p.ability + 0.4); }); return 'Page 31 is about marking at corners. Page 31 is right.'; } },
    { label: () => 'Invite him to a match', go: s => { crowd(s, 2); mood(s, 2); return 'He brings his whole class. They do the attendance figure for you.'; } }] },
  { id: 'rivalprank', when: s => !!s.rival, ask: s => `Someone from ${s.rival} has painted your goalposts in their colours.`, opts: [
    { label: () => 'Paint theirs back', go: s => { mood(s, 8); crowd(s, 1.5); s.cash -= u(s, 0.4); return 'You did not hear it from anyone, but the ladder was yours. The players think it is wonderful.'; } },
    { label: () => 'Send them the bill', go: s => { s.cash += u(s, 0.6); return 'To general surprise, they pay it.'; } }] },
  { id: 'interview', when: s => !!kid(s), who: s => kid(s).id, ask: s => `${kid(s).name} has been asked to model underpants.`, opts: [
    { label: () => 'Good for him', go: s => { crowd(s, 4); mood(s, -2); return 'The posters are at every bus stop. The dressing room will not let it go.'; } },
    { label: () => 'Football first', go: (s, p) => { if (p) p.ability = Math.min(p.potential, p.ability + 0.8); return 'He sulks for a day, then trains like a man with a point to prove.'; } }] },
  { id: 'floodpower', when: s => s.parts?.lights >= 1, ask: () => 'The floodlights are keeping half the street awake.', opts: [
    { label: () => 'Free tickets for the street', go: s => { crowd(s, 4); s.cash -= u(s, 0.5); return 'Nobody complains about the lights now. They complain about the full backs.'; } },
    { label: () => 'Turn them off at ten', go: s => { crowd(s, 1); return 'Peace. The moths are lost.'; } }] },
  { id: 'heirloom', when: s => s.season >= 3, ask: () => 'An old supporter has left the club something in her will.', opts: [
    { label: () => 'Put it towards the club', go: s => { s.cash += u(s, 4); return 'She never missed a home match in fifty years. You name the tea hut after her.'; } },
    { label: () => 'Spend it on a day out for the fans', go: s => { crowd(s, 6); mood(s, 3); return 'Three coaches to the seaside, all singing her name.'; } }] },
  { id: 'boots', ask: () => 'A boot maker wants the whole team in bright pink.', opts: [
    { label: s => `Pink it is, for ${gbp(u(s, 2.5))}`, go: s => { s.cash += u(s, 2.5); mood(s, -4); return 'You can see them from the motorway.'; } },
    { label: () => 'Black boots only', go: s => { mood(s, 3); crowd(s, 1); return 'The older fans applaud. Quietly, as is their way.'; } }] },
  { id: 'chant', when: s => s.streak >= 2, ask: () => 'The players want to choose the music they run out to.', opts: [
    { label: () => 'Let them pick', go: s => { mood(s, 7); return 'It is terrible, and it works.'; } },
    { label: () => 'It has been a brass band since 1922', go: s => { crowd(s, 2.5); return 'The tuba player weeps with relief.'; } }] },
  { id: 'slump', when: s => s.form.slice(-3).length === 3 && s.form.slice(-3).every(x => x === 'L'), ask: () => 'Three defeats in a row, and the captain wants a meeting without you.', opts: [
    { label: () => 'Let them have it out', go: s => { mood(s, 14); return 'There is shouting, then laughing. They come out looking like a team.'; } },
    { label: () => 'Go in and tell them straight', go: s => { mood(s, Math.random() < 0.5 ? 16 : -4); return spirit(s) > 45 ? 'You could hear a pin drop. Then someone claps.' : 'You could hear a pin drop. You still can.'; } }] },
  { id: 'mayor', when: s => s.fans > 1500, ask: () => 'The mayor wants to be seen at the next home match, in the best seat.', opts: [
    { label: () => 'Give up your own seat', go: s => { s.cash += u(s, 2); return 'You stand behind the goal and have the best afternoon in years. The council grant comes through too.'; } },
    { label: () => 'There is room on the terrace', go: s => { crowd(s, 3); return 'He is given a pie and a song about his hat. The fans love it.'; } }] },
  // The boardroom. `sentoff` is put on the desk by a red card.
  { id: 'sentoff', sequel: true, who: s => (s.squad.find(p => p.banned) || s.squad[0]).id, ask: s => { const p = banned(s); return `${p.name} was sent off and is banned for ${p.banned === 1 ? 'a match' : `${p.banned} matches`}. What do you do?`; }, opts: [
    { label: s => `Appeal, ${gbp(u(s, 0.8))}`, cost: s => u(s, 0.8), go: (s, p) => { if (!p) return 'The panel cannot find the paperwork.'; if (Math.random() < D.APPEAL) { p.banned = 0; return 'The panel watch it again and tear up the ban.'; } p.banned++; return 'The panel are not amused, and add a match for wasting their time.'; } },
    { label: s => `Fine them ${gbp(fine(banned(s)))}`, go: (s, p) => { if (!p) return 'Nobody owns up.'; s.cash += fine(p); p.morale = Math.max(0, p.morale - 12); p.cards = Math.max(0, p.cards - 1); return `${p.name} pays up and sulks, but promises to calm down.`; } },
    { label: () => 'Stand by them', go: (s, p) => { if (p) p.morale = Math.min(100, p.morale + 10); mood(s, 2); return 'It means a lot, to them and to the rest of the dressing room.'; } }] },
  { id: 'poach', when: s => !!s.boss && s.boss.games >= 10 && s.boss.won / s.boss.games > 0.45, ask: s => `A bigger club wants to talk to your manager, ${s.boss.name}.`, opts: [
    { label: s => `Give them a rise, to ${gbp(Math.ceil(s.boss.pay * 1.25))} a match`, go: s => { s.boss.pay = Math.ceil(s.boss.pay * 1.25); s.boss.years = Math.max(s.boss.years, 2); return `${s.boss.name} is staying, and says so to everyone who will listen.`; } },
    { label: s => `Let them go for ${gbp(compensation(s))}`, go: s => { s.cash += compensation(s); const b = loseBoss(s); mood(s, -5); return `${b.name} shakes every hand on the way out. Your assistant is in charge until you hire someone.`; } },
    { label: () => 'Refuse permission', go: s => { if (Math.random() < 0.65) return `${s.boss.name} shrugs and gets back to work.`; s.boss.skill = Math.max(10, s.boss.skill - 3); return `${s.boss.name} stays, but the spark has gone. The training ground is quiet.`; } }] },
  { id: 'fallout', when: s => !!s.boss && !!star(s), who: s => star(s).id, ask: s => `${s.boss.name} and ${star(s).name} are not speaking. Both have come to you.`, opts: [
    { label: () => 'Back the manager', go: (s, p) => { s.boss.skill = Math.min(96, s.boss.skill + 0.8); if (p) p.morale = Math.max(0, p.morale - 18); return 'The manager walks taller. Your best player walks out of the room.'; } },
    { label: () => 'Back the player', go: (s, p) => { s.boss.skill = Math.max(10, s.boss.skill - 0.8); if (p) p.morale = Math.min(100, p.morale + 15); return 'The player is delighted. The manager says it is fine, in a voice that says it is not.'; } }] },
  { id: 'warchest', when: s => !!s.boss, ask: s => `${s.boss.name} says other clubs at this level have better training kit, and has brought a catalogue.`, opts: [
    { label: s => `Order it all, ${gbp(u(s, 2))}`, cost: s => u(s, 2), go: s => { s.squad.forEach(p => { p.ability = Math.min(p.potential, p.ability + 0.35); }); return 'Cones, poles, a machine that fires footballs. Everyone looks sharper.'; } },
    { label: () => 'Put the catalogue back', go: s => { mood(s, -3); return 'It is left open on your desk, at the page with the football machine.'; } }] },
];
/** Puts something back on the desk a few matches from now. */
const later = (s, id, n) => { s.later = [...(s.later || []).filter(x => x.id !== id), { id, in: n }]; };
/** Something you decided earlier that has now come round, if there is one. */
export function dueEvent(s) {
  const x = s.later.find(x => x.in <= 0); if (!x) return null;
  s.later = s.later.filter(y => y !== x);
  const e = EVENTS.find(e => e.id === x.id); return e && (!e.when || e.when(s)) ? { id: e.id, who: e.who ? e.who(s) : null } : null;
}
export function rollEvent(s, rng) {
  const recent = s.lastEvents || [];
  const pool = EVENTS.filter(e => !e.sequel && !recent.includes(e.id) && (!e.when || e.when(s)));
  if (!pool.length) return null;
  const e = pool[Math.floor(rng() * pool.length)];
  s.lastEvents = [...recent, e.id].slice(-14);
  return { id: e.id, who: e.who ? e.who(s) : null };
}
export const eventOf = s => s.desk ? EVENTS.find(e => e.id === s.desk.id) || (askStands(s) && ASKS.find(e => e.id === s.desk.id)) || null : null;
export function optionBlock(s, o) {
  if (o.cost && s.cash < o.cost(s)) return 'The club can\'t afford it';
  if (o.own && s.wallet < o.own(s)) return 'You can\'t afford it';
  return o.no?.(s) || null;
}
export function decide(s, i) {
  const e = eventOf(s), o = e?.opts[i];
  if (!o || optionBlock(s, o)) return null;
  if (o.cost) s.cash -= o.cost(s);
  if (o.own) s.wallet -= o.own(s);
  const desk = s.desk, who = s.squad.find(p => p.id === desk.who);
  s.desk = null;
  return o.go(s, who, s.squad.find(p => p.id === desk.other));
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
  // Saved matches point into this list by position, so only ever add to the end.
  { side: 0, text: 'Penalty! Their keeper has a bad left shoulder and keeps rubbing it.', opts: ['His left', 'Down the middle', 'His right'], best: 0 },
  { side: 0, text: '{p} rounds the keeper, but the angle is tight and a defender is on the line.', opts: ['Shoot now', 'Cut it back', 'Take a touch'], best: 1 },
  { side: 0, text: '{p} has turned a defender and has all the time in the world.', opts: ['Shoot now', 'Cut it back', 'Take a touch'], best: 2 },
  { side: 0, text: 'The ball drops to {p} on the volley, and the keeper is on the floor.', opts: ['Shoot now', 'Cut it back', 'Take a touch'], best: 0 },
  { side: 0, text: 'Your winger beats their man. Tall defenders are waiting in the box, and nobody is near {p} at the edge.', opts: ['High cross', 'Low to the edge', 'Go alone'], best: 1 },
  { side: 0, text: 'Your winger looks up. {p} is a head taller than the full back marking him.', opts: ['High cross', 'Low to the edge', 'Go alone'], best: 0 },
  { side: 0, text: 'Your winger is one on one, and the defender is already on a booking.', opts: ['High cross', 'Low to the edge', 'Go alone'], best: 2 },
  { side: 0, text: 'Their keeper is 30 yards out, arguing with a defender. {p} has it on halfway.', opts: ['Shoot from there', 'Run at them', 'Keep the ball'], best: 0 },
  { side: 0, text: 'Their back line is slow to turn, and {p} has the ball at his feet.', opts: ['Shoot from there', 'Run at them', 'Keep the ball'], best: 1 },
  { side: 0, text: 'Everybody is back behind the ball, and they are getting tired of chasing it.', opts: ['Shoot from there', 'Run at them', 'Keep the ball'], best: 2 },
  { side: 0, text: 'Corner. They have left the near post empty and put everyone on {p}.', opts: ['Near post', 'Far post', 'Pull it back'], best: 0 },
  { side: 0, text: 'Corner. Their keeper is small and stuck in the crowd, and the far post is free.', opts: ['Near post', 'Far post', 'Pull it back'], best: 1 },
  { side: 0, text: 'A back pass comes up short. {p} is on to it and the keeper is lunging.', opts: ['Poke it past him', 'Go round him', 'Look for help'], best: 0 },
  { side: 0, text: 'A bad clearance falls to {p}. The keeper has gone down early.', opts: ['Poke it past him', 'Go round him', 'Look for help'], best: 1 },
  { side: 0, text: 'Quick throw? Their defenders have switched off, and {p} is pointing down the line.', opts: ['Throw it quickly', 'Wait for the big lads', 'Give it to the keeper'], best: 0 },
  { side: 0, text: 'Long throw, level with the box. Your centre backs are jogging up to join in.', opts: ['Throw it quickly', 'Wait for the big lads', 'Give it to the keeper'], best: 1 },
  { side: 0, when: m => m.sky === 'rain', text: 'The pitch is soaked, and the ball is skidding. {p} sees the keeper at full stretch already.', opts: ['Low and hard', 'Float it', 'Dribble through'], best: 0 },
  { side: 0, when: m => m.sky === 'snow', text: 'Low sun on the snow. The keeper is shading his eyes as {p} looks up.', opts: ['Low and hard', 'Float it', 'Dribble through'], best: 1 },
  { side: 0, when: m => m.min > 75, text: 'Their left back has cramp and is hobbling. {p} is up against him.', opts: ['Shoot early', 'Run at him', 'Pass inside'], best: 1 },
  { side: 0, when: m => m.derby, text: 'Derby day, a loose ball, and their captain has slipped. {p} has a clear sight of goal.', opts: ['Shoot early', 'Run at him', 'Pass inside'], best: 0 },
  { side: 1, text: 'Penalty to {o}. The taker has put his last four in the same corner, his left.', opts: ['Dive to his left', 'Stand still', 'Dive to his right'], best: 0 },
  { side: 1, text: 'Penalty to {o}. The taker loves a cheeky chip down the middle.', opts: ['Dive to his left', 'Stand still', 'Dive to his right'], best: 1 },
  { side: 1, text: 'Penalty to {o}. The taker cannot stop glancing at the bottom right.', opts: ['Dive to his left', 'Stand still', 'Dive to his right'], best: 2 },
  { side: 1, text: '{o} have a corner. Their giant centre back is walking up slowly.', opts: ['Two men on the giant', 'Man on each post', 'Leave three upfield'], best: 0 },
  { side: 1, text: '{o} have a corner and are hitting every one straight at goal.', opts: ['Two men on the giant', 'Man on each post', 'Leave three upfield'], best: 1 },
  { side: 1, text: '{o} have a corner and have sent everybody up, even the full backs.', opts: ['Two men on the giant', 'Man on each post', 'Leave three upfield'], best: 2 },
  { side: 1, text: 'Free kick to {o}, just outside the box. Their specialist always goes over the wall.', opts: ['Wall jumps', 'Wall stays down', 'Man behind the wall'], best: 0 },
  { side: 1, text: 'Free kick to {o}, just outside the box. The taker is telling his mate to watch the gap under the wall.', opts: ['Wall jumps', 'Forget the wall', 'Man lies behind it'], best: 2 },
  { side: 1, text: 'Their playmaker has the ball and has not looked at his left foot all day.', opts: ['Show him left', 'Show him right', 'Dive in'], best: 0 },
  { side: 1, text: 'Their winger is all left foot, and cutting in from the right wing.', opts: ['Show him left', 'Show him right', 'Dive in'], best: 1 },
  { side: 1, text: 'A high ball drops between your keeper and your centre back. The keeper is shouting for it.', opts: ['Leave it to the keeper', 'Head it clear', 'Let it bounce'], best: 0 },
  { side: 1, text: 'A high ball drops in your box. Your keeper is stuck on his line behind two attackers.', opts: ['Leave it to the keeper', 'Head it clear', 'Let it bounce'], best: 1 },
  { side: 1, when: m => m.sky === 'rain', text: 'The ball holds up in a puddle in your box. Everyone is sliding towards it.', opts: ['Hoof it', 'Play out', 'Shepherd it out'], best: 0 },
  { side: 1, when: m => m.min > 75, text: 'They pump it long. The ball is rolling out for a goal kick, with your defender beside it.', opts: ['Hoof it', 'Play out', 'Shepherd it out'], best: 2 },
  { side: 1, text: 'Their press is all on one side. Your keeper has a full back free on the other.', opts: ['Hoof it', 'Play out', 'Shepherd it out'], best: 1 },
  // No right answer: `odds` is the chance of you scoring, then of them scoring, for each choice.
  { kind: 'gamble', side: 0, when: m => m.min >= 85 && m.gf < m.ga, text: 'Last throw of the dice. You have a corner, and your keeper is asking to go up for it.', opts: ['Send him up', 'Load the box', 'Keep it sensible'], odds: [[.3, .3], [.19, .1], [.1, .02]] },
  { kind: 'gamble', side: 0, when: m => m.min >= 80 && m.gf === m.ga, text: 'All square, and the crowd want a winner. How do you see it out?', opts: ['Everyone forward', 'Pick your moment', 'Take the draw'], odds: [[.27, .24], [.14, .1], [.03, .03]] },
  { kind: 'gamble', side: 0, when: m => m.min >= 80 && m.gf === m.ga + 1, text: 'One goal up, and they are throwing everything at you.', opts: ['Hit them on the break', 'Take it to the corner', 'Everyone back'], odds: [[.24, .2], [.03, .07], [.05, .12]] },
  { kind: 'gamble', side: 0, when: m => m.min > 55 && m.gf < m.ga - 1, text: 'Two down and going nowhere. The bench is looking at you.', opts: ['Three up front', 'Long balls', 'Save some pride'], odds: [[.3, .3], [.17, .12], [.05, .04]] },
  { kind: 'gamble', side: 0, text: 'Their defenders are playing a very high line.', opts: ['Balls over the top', 'Through the middle', 'Patience'], odds: [[.24, .15], [.15, .08], [.06, .02]] },
  { kind: 'gamble', side: 0, when: m => m.derby || m.cup, text: 'It is getting tasty. The crowd want a crunching tackle.', opts: ['Get stuck in', 'Win it cleanly', 'Stay on your feet'], odds: [[.2, .2], [.12, .08], [.05, .03]] },
  // These change the rest of the match: attack, then defence, for each choice.
  { kind: 'plan', side: 0, text: 'Their winger is giving your full back a horrible time.', opts: ['Double up on him', 'Swap your full backs', 'Attack that side'], shift: [[-2, 3], [0, 1], [3, -2]], said: ['He goes quiet. So does your own attack.', 'A bit better.', 'Now he has to do some defending.'] },
  { kind: 'plan', side: 0, text: 'You are losing the midfield, and the ball keeps coming back.', opts: ['Go long, skip it', 'Pack the middle', 'Press higher'], shift: [[2, -1], [-1.5, 3], [2.5, -2]], said: ['Not pretty, but it is further from your goal.', 'You stop the bleeding.', 'All or nothing in there now.'] },
  { kind: 'plan', side: 0, text: 'Their centre back has been booked, and he is slow.', opts: ['Run at him', 'Carry on as you are', 'Target the other one'], shift: [[2.5, -1], [0, 0], [-1, 0]], said: ['He is backing off already.', 'Steady as she goes.', 'The other one is rather good.'] },
  { kind: 'plan', side: 0, when: m => m.sky !== 'clear', text: 'The weather is turning, and passing is getting difficult.', opts: ['Keep it simple', 'Get it forward', 'Carry on passing'], shift: [[-0.5, 2], [2, -0.5], [-1, -0.5]], said: ['Nothing fancy, nothing silly.', 'Every bounce is a chance.', 'The ball keeps stopping dead.'] },
  { kind: 'plan', side: 0, when: m => m.gf > m.ga, text: 'You are ahead, and they have gone to three up front.', opts: ['Drop a man back', 'Match them', 'Kill the game off'], shift: [[-2, 3.5], [0.5, 0.5], [3.5, -2.5]], said: ['It is a wall now.', 'Man for man.', 'There is space everywhere, at both ends.'] },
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
