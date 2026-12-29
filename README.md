# Groundwork

A football club builder for iPhone. Plain HTML, CSS and JavaScript with no build step and no dependencies.

- `docs/data.js`: every balance number (prices, build times, divisions, targets)
- `docs/engine.js`: the rules, with no screen code. Goals are a Poisson process driven by attack minus defence
- `docs/condition.js`: form, morale and fitness, and the ways to win them back. Nothing in the game runs on a clock: matches played move everything along
- `docs/office.js`: the manager, contracts and wage talks, the bank, season tickets, play-offs and red cards. Its screens are in `docs/officeui.js`
- `docs/training.js`: what each player works on, the skills that rise and learning a new position. `docs/staff.js`: the assistant, coaches, physio and head scout. Their screens are in `docs/staffui.js`
- `docs/stats.js`: possession, shots, expected goals and a mark out of ten for each player, all counted from what the match did. Its screens are in `docs/statsui.js`
- `docs/people.js`: personalities, what players come and ask for, and promises. `docs/loans.js`: youngsters out on loan and the reports on them. Their screens are in `docs/peopleui.js`
- `docs/takeover.js`: selling your club and buying another, what clubs are worth and buying an old one back. Its screens are in `docs/takeoverui.js`
- There are seven leagues (`TIERS`). Saves from when there were five are moved across once, by `sevenLeagues` in `docs/engine.js`
- `docs/europe.js`: the European Cup, from getting in to the final
- `docs/scene.js`: draws the ground from the building levels
- `docs/ui.js`: screens and taps. `docs/save.js`: saving and backup codes. `docs/sw.js`: the offline copy

Run it with `npm start`, test it with `npm test`, and check the pacing with `npm run balance`.
`node tests/browser.mjs` plays the app at iPhone size and needs Playwright.

After changing any file in `docs/`, bump `VERSION` in `docs/sw.js`, or phones will keep the old copy.
GitHub Pages serves `docs/` from the `main` branch. On an iPhone, open that address in Safari and use Add to Home Screen.
