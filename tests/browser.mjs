// Plays the real app at iPhone size, then kills the server and checks it still opens with its save.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(process.env.PW || '/opt/node-tools/node_modules/')('playwright');
const root = new URL('../docs/', import.meta.url).pathname, out = process.env.SHOTS || '/tmp/shots'; fs.mkdirSync(out, { recursive: true });
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
// Served from a sub-folder, as GitHub Pages does.
const serve = () => http.createServer((q, r) => { let f = q.url.split('?')[0].replace(/^\/game\//, ''); f = path.join(root, f || 'index.html'); fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': T[f.split('.').pop()] }).end(d)); });
let srv = serve(); await new Promise(r => srv.listen(0, r)); const port = srv.address().port, url = `http://localhost:${port}/game/`;
const b = await chromium.launch(), ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ua });
ctx.setDefaultTimeout(6000); const errs = []; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); return p; };
let p = watch(await ctx.newPage()); const shot = n => p.screenshot({ path: `${out}/${n}.png` }), act = (a, v) => p.locator(`[data-act=${a}]${v ? `[data-v="${v}"]` : ''}`).last().tap();
// A big moment can be waiting for an answer, which hides the skip button.
const skip = async () => { if (await p.locator('[data-act=choose]').count()) await act('choose', '0'); await act('skip'); };
const go = async () => { if (await p.locator('.next [data-act=desk]').count()) { await act('desk'); await clear(); } await act('prematch'); await act('kickoff'); };
const clear = async () => { for (let i = 0; i < 6 && await p.locator('.sheet').count(); i++) { if (await p.locator('.sheet [data-act=review], .sheet [data-act=newseason]').count()) return; const d = p.locator('.sheet [data-act=decide]:not([disabled]), .sheet [data-act=desk], .sheet .btn[data-act=close]').first(); (await d.count()) ? await d.tap() : await p.locator('.sheet .x').first().tap(); await p.waitForTimeout(60); } };
await p.goto(url); await p.waitForTimeout(500); ok(await p.getByText('Add to Home Screen').count(), 'Safari visitors are told to install first'); await shot('0-install');
await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); await p.reload(); await p.waitForTimeout(500);
await shot('1-start'); await p.fill('#nm', 'Josh & <b>Sons</b>'); await act('kit', 'royal'); ok(await p.inputValue('#nm') === 'Josh & <b>Sons</b>', 'typed name survives picking colours'); await act('begin'); await shot('17-welcome'); await clear();
ok(await p.locator('.top h1').innerText() === 'Josh & <b>Sons</b>', 'club name is escaped'); await p.waitForTimeout(3200); await shot('2-ground');
await act('building', 'terrace'); await p.waitForTimeout(300); await shot('3-building'); await act('upgrade', 'terrace'); await p.waitForTimeout(400);
await act('prematch'); await p.waitForTimeout(300); await shot('4-prematch'); await act('kickoff'); await act('speed'); await p.waitForTimeout(2600); await shot('5-match');
const mid = await p.locator('#mn').innerText(); await p.reload(); await p.waitForTimeout(200); ok(await p.locator('.match').count(), `match resumes after a reload (was ${mid}, now ${await p.locator('#mn').innerText()})`);
await skip(); await p.waitForTimeout(300); await shot('6-result'); await clear();
await act('goal'); await p.waitForTimeout(200); for (const t of ['squad', 'league', 'transfers']) { await act('tab', t); await p.waitForTimeout(200); await shot('7-' + t); }
await act('target'); await p.waitForTimeout(300); await shot('8-target'); await act('close'); await act('club'); await p.waitForTimeout(300); await shot('9-club');
ok((await p.locator('.sheet').innerText()).match(/no signal\s+Yes/), 'app reports it is saved for offline'); await act('close');
const read = () => p.evaluate(() => JSON.parse(localStorage['groundwork.save'])); const before = await read();
await p.close(); srv.closeAllConnections(); await new Promise(r => srv.close(r));
p = watch(await ctx.newPage()); await p.goto(url); await p.waitForTimeout(700); const after = await read();
ok(await p.locator('.scene').count() === 1, 'opens with the server gone'); ok(after.stats.played === 1 && after.name === before.name && after.squad.length === before.squad.length, 'save is intact offline');
ok(await p.evaluate(() => document.fonts.check('800 20px "Barlow Condensed"')), 'fonts load offline');
await p.evaluate(() => { const s = JSON.parse(localStorage['groundwork.save']); s.t -= 9 * 36e5; s.building.forEach(b => { b.end -= 9 * 36e5; b.start -= 9 * 36e5; }); window.__s = JSON.stringify(s); });
// pagehide saves over edits, so seed the edited save before the app starts instead.
const seeded = async s => { await p.close();  p = watch(await ctx.newPage()); await p.addInitScript(s => { if (!sessionStorage.x) { localStorage['groundwork.save'] = s; sessionStorage.x = 1; } }, s); await p.goto(url); await p.waitForTimeout(500); };
await seeded(await p.evaluate(() => window.__s)); ok((await p.locator('.sheet').innerText()).includes('Level 2 finished'), 'building finishes while the app is closed'); await shot('10-away'); await act('close'); await p.waitForTimeout(200); await shot('11-till');
await p.locator('.till').last().tap({ force: true }); // it bobs, so never counts as still
 ok((await read()).cash > after.cash, 'takings can be collected');
const rich = await read(); Object.assign(rich, { tier: 2, cash: 1234567, fans: 8200, goal: 14, buildings: { clubhouse: 8, terrace: 8, stand: 8, pitch: 8, training: 7, academy: 7, shop: 8 } });
rich.building = [{ k: 'academy', start: Date.now(), end: Date.now() + 9e6 }]; await seeded(JSON.stringify(rich)); await shot('12-late');
Object.assign(rich, { tier: 0, cash: 9000, fans: 420, goal: 7, buildings: { clubhouse: 3, terrace: 4, stand: 3, pitch: 3, training: 3, academy: 2, shop: 1 } }); await seeded(JSON.stringify(rich)); await shot('13-mid');
for (let i = 0; i < 45 && !(await read()).seasonEnd; i++) { await go(); await skip(); await clear(); }
ok((await read()).seasonEnd, 'a whole season can be played through the screens'); await act('review'); await p.waitForTimeout(300); await shot('14-review'); await act('newseason'); await p.waitForTimeout(100); await shot('16-deal'); await act('deal', 'winner'); await clear(); ok((await read()).season === 2, 'next season starts');
// Transfers: watch, haggle, list, lend, read a scout report, take an offer.
{ const m = await read(); m.cash = 60000; m.scouts = 1; m.desk = null; m.sinceMarket = 0; const [x, y] = m.market.filter(p => !p.loan && !p.free); x.wanted = 'Pottersby Town'; delete y.wanted; y.know = 0;
  const kid = m.squad.find(p => !p.borrowed); Object.assign(kid, { age: 18, injured: 0 }); while (m.squad.length < 18) m.squad.push({ ...m.squad[5], id: m.nextId++, borrowed: undefined });
  m.offers = [{ id: m.nextId++, pid: m.squad[3].id, club: 'Ravensea', fee: 1800, max: 2200, left: 3, asked: false, pushed: false }];
  m.report = { k: 'abroad', players: m.market.filter(p => !p.loan && !p.free).slice(3, 6).map((p, i) => ({ ...p, id: m.nextId++, price: undefined, club: undefined, know: 1, age: 18, gem: i === 0 })) };
  await seeded(JSON.stringify(m)); await clear(); await act('tab', 'transfers'); await p.waitForTimeout(250); await shot('40-buy'); await act('target', y.id); await p.waitForTimeout(300); await shot('41-target');
  await act('watch', y.id); ok((await read()).market.find(p => p.id === y.id).watch, 'a player can be watched'); const lo = +await p.locator('.bidslide').getAttribute('min');
  await p.locator('.bidslide').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, lo + 10); await act('bid', y.id); await p.waitForTimeout(300); await shot('42-low-offer'); if (await p.locator('.sheet').count()) await act('close');
  await act('target', x.id); await act('buy', x.id); ok((await read()).squad.some(p => p.id === x.id), 'a player can be bought');
  await act('mpart', 'scout'); await p.waitForTimeout(200); await shot('43-scouting'); await act('report'); await p.waitForTimeout(300); await shot('44-report'); await act('takefind', m.report.players[0].id); await p.waitForTimeout(400); await shot('45-gem'); await act('close');
  await act('hirescouts'); ok((await read()).scouts === 2, 'better scouts can be hired');
  await act('mpart', 'sell'); await p.waitForTimeout(200); await shot('46-sell'); await act('offer', m.offers[0].id); await p.waitForTimeout(300); await shot('47-offer'); await act('acceptoffer', m.offers[0].id); ok(!(await read()).squad.some(p => p.id === m.squad[3].id), 'an offer can be accepted');
  await p.locator(`[data-act=player][data-v="${kid.id}"]`).first().tap(); await p.waitForTimeout(300); await shot('48-player'); await act('list', kid.id); await act('lend', kid.id); ok((await read()).squad.find(p => p.id === kid.id).away, 'a youngster can go on loan'); await p.waitForTimeout(200); await shot('49-sell-after');
  await act('mpart', 'buy'); await act('deals'); await p.waitForTimeout(300); await shot('50-deals'); await act('close'); await act('tab', 'squad'); await p.waitForTimeout(200); await shot('51-squad'); await act('tab', 'ground'); }
// The town, starting from a club saved by the first version of the game.
await seeded(fs.readFileSync(new URL('./save-v1.json', import.meta.url), 'utf8')); ok(await p.locator('.match').count(), 'a first-version save resumes its match'); await skip(); await p.waitForTimeout(200); await clear();
await act('tab', 'town'); await p.waitForTimeout(300); await shot('20-town-new'); await act('biz', 'van'); await p.waitForTimeout(250); await shot('21-van'); await act('growbiz', 'van'); await p.waitForTimeout(200); ok((await read()).biz.van === 1, 'the burger van can be bought'); await act('close');
const t2 = await read(); Object.assign(t2, { wallet: 3e6, cash: 9e5, tier: 2, home: 3, car: 3, fans: 5200, desk: null, seasonEnd: null, live: null, biz: { van: 7, taxi: 5, gym: 5, brewery: 4, builder: 3, hotel: 2 }, bizTill: { van: 900, taxi: 800, gym: 0, brewery: 4000, builder: 0, hotel: 0 }, staff: { van: false, taxi: false, gym: true, brewery: false, builder: true, hotel: true }, extras: { flags: true, mascot: true, board: true, gates: true }, buildings: { clubhouse: 5, terrace: 5, stand: 5, pitch: 5, training: 4, academy: 4, shop: 4 } });
t2.stats.titles = [2, 1, 0, 0, 0]; t2.stats.cups = 1; await seeded(JSON.stringify(t2)); await clear(); await shot('22-ground-extras'); await act('tab', 'town'); await p.waitForTimeout(300); await shot('23-town-rich');
// The stadium: a price drag, a part, then a move. topTier lets a second-division club move up.
const g1 = await read(); Object.assign(g1, { works: null, tier: 2, cash: 9e5, desk: null }); g1.stats.topTier = 2; await seeded(JSON.stringify(g1)); await clear(); await act('tab', 'ground'); await act('stadium'); await p.waitForTimeout(300);
const fair = (await read()).price; await p.evaluate(() => { const i = document.querySelector('#price'); i.value = i.max; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }); await shot('24-price');
ok((await read()).price > fair && await p.locator('#forecast').innerText().then(t => t.includes('rip-off')), 'the ticket price can be dragged and the forecast follows');
await act('part', 'food'); await act('startpart', 'food'); ok((await read()).works?.part === 'food', 'work starts on a part of the stadium');
const g2 = await read(); g2.works.end = Date.now() - 1; g2.t -= 36e5; await seeded(JSON.stringify(g2)); ok((await p.locator('.sheet').innerText()).includes('Food Stalls'), 'a stadium part can finish while the app is closed'); await clear(); ok((await read()).parts.food === 1, 'the part is finished');
await act('stadium'); await act('move'); await p.locator('#site-name').fill('<b>New Lane</b>'); await act('style', 'tight'); await shot('24-move'); await act('startmove'); const g3 = await read(); ok(g3.works?.move && g3.works.name === '<b>New Lane</b>' && g3.works.style === 'tight', 'a new stadium can be started');
g3.works.end = Date.now() - 1; await seeded(JSON.stringify(g3)); await clear(); await act('stadium'); ok((await read()).site === 1 && !(await p.locator('.sheet h2 b').count()), 'the club moves in and the name is escaped'); await clear(); await act('tab', 'town');
for (const a of ['living', 'extras', 'invest']) { await p.locator(`.next [data-act=${a}]`).tap(); await p.waitForTimeout(250); await shot('24-' + a); await clear(); }
await act('tab', 'transfers'); await act('mpart', 'scout'); await p.waitForTimeout(200); await shot('25-scout'); await act('trip', 'coast'); ok((await read()).trip?.k === 'coast', 'the scout sets off'); await act('tab', 'league'); await p.waitForTimeout(200); await shot('26-league'); await act('lpart', 'season'); await p.waitForTimeout(200); await shot('27-season'); await act('lpart', 'past'); await act('trophies'); await p.waitForTimeout(300); await shot('27-trophies'); await clear();
const t3 = await read(); t3.desk = { id: 'dog' }; await seeded(JSON.stringify(t3)); await clear(); await act('tab', 'ground'); await act('desk'); await p.waitForTimeout(250); await shot('28-desk'); await act('decide', '0'); await p.waitForTimeout(200); await shot('29-decided'); await clear();
if (await p.locator('.next [data-act=desk]').count()) { await act('desk'); await clear(); } await act('prematch'); await p.waitForTimeout(250); await shot('30-prematch'); await act('kickoff'); await p.waitForTimeout(3500); await shot('31-match'); if (await p.locator('[data-act=choose]').count()) await act('choose', '0'); ok(!await p.locator('[data-act=subs]').count(), 'nobody is asked to make a substitution');
const t4 = await read(); t4.live.moment = { i: 0, who: t4.live.xi[10].id }; await seeded(JSON.stringify(t4)); await p.waitForTimeout(500); await shot('32-moment'); await act('choose', '2'); await p.waitForTimeout(350); await shot('33-after'); ok(!(await read()).live.moment, 'a big moment is settled by a tap'); await skip(); await p.waitForTimeout(200); await clear(); await act('tab', 'ground');
{ const good = await read(), bad = { ...good, fixtures: null }, n = errs.length; await seeded(JSON.stringify(bad)); ok(await p.locator('[data-act=lastsave]').count(), 'a save that will not open offers a way back'); await shot('36-rescue'); errs.length = n; await seeded(JSON.stringify(good)); await clear(); }
await p.setViewportSize({ width: 375, height: 667 }); await p.waitForTimeout(300); await shot('15-small');
const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); ok(!wide, 'nothing spills off a small iPhone');
ok(!errs.length, 'no script errors ' + errs.slice(0, 4).join(' | ')); await b.close();
