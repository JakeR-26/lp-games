# How this site is put together

Ad-free puzzle games on one page: **Shelf Sort** (`goods/`, plays like the goods-sorting apps),
**Join the Dots** (`flow/`, plays like the line-joining apps), **Name the Country** (`outline/`), **Flag Match** (`flags/`, work out a hidden flag) and an **Arcade** of coin pushers (`pusher/`). Static files, no build step, no libraries, no
network calls beyond our own files. Hosted on GitHub Pages at `/lp-games/`, so **every URL is relative**.
Use our own names and artwork; never the original apps' names, logos, art or sounds.

## Who it is for
Someone who loves these games and hates their ads. Mostly played on a phone, saved to the home screen like an
app, also on iPad (both ways up) and desktop with a mouse. No ads, purchases, lives, energy, streak pressure or nags.
Every booster and hint is free. UK English in all wording, short and plain.

## Rules for every file
- **Efficient.** Plain ES modules and CSS. Animate only `transform` and `opacity`. No timers or animation frames
  running while nothing moves. Build DOM once and update it; no full re-render per move. Pointer handlers do
  no layout reads beyond a cached rect. Aim for well under 25 KB per module; load level data only when needed.
- Sizes to support: 320x568, 375x667, 390x844, 430x932, 820x1180, 1180x820, 1440x900. No page scroll while
  playing; the board is as large as fits. Respect safe areas. Touch targets 44px where possible.
- Pointer Events, `touch-action: none` on boards only. No hover-only features. No text selection or long-press menus on boards.
- Leaving the page (`visibilitychange`) pauses clocks. Use `reducedMotion()`.
- `shared/` and both `engine.js` files belong to the lead. If you find a bug there, report it, do not edit.
- Style: `h()` from `shared/ui.js` for DOM, `load/save/update/settings/buzz` from `shared/store.js` for data.
  Short comments that say why. Every module is a named export, no globals. A `destroy()` removes every listener.
- Edit only the files you own. Do not run git. Do not install packages into the repo.

## Shelf Sort (`goods/`)
Rules and level format: header of `goods/js/engine.js`. Levels are numbered from 1.

| File | Exports |
|---|---|
| `levels/index.json` | `{ "count": N, "chunk": 100 }` |
| `levels/1.json`, `2.json`, ... | arrays of 100 levels each: levels 1-100, 101-200, ... |
| `js/levels.js` | `levelCount(): Promise<number>`, `getLevel(n): Promise<level>`, `usesOf(level): string[]` (owner: levels) |
| `js/themes.js` | `THEMES: [{ name, art, goods }]`, 50 levels an aisle and 16 goods each, `themeOf(level)`. Levels refer to goods by place, so make the levels again after changing a list |
| `js/items/*.js` | `export default { id: '<svg ...>' }`, 64x80, standing on y=78. `a.js` and `b.js` always load, the rest per aisle and are drawn with `kit.js` |
| `js/items.js` | `loadArt(level)` first, then `itemURL(id)` (cached data: URL), `itemName(id)` (lead) |
| `js/view.js` + `css/board.css` | `createView(host, level, g) -> view` |
| `js/stay.js` | `blockSwipes() -> off`: no swipe-back while a level is on screen. `main.js` also sends any other way back forward again, so only the arrow and the dialogs leave a level |
| `js/layout.js` | `arrange(level, W, H, last) -> places`: picks the shape that keeps goods big on this screen. Levels hold no positions |
| `js/input.js` | `attachInput(view, { canTake(pos), canMove(from,to), onMove(from,to), onLift(pos) }) -> { setEnabled(bool), destroy() }` |
| `js/game.js` + `css/game.css` | `startLevel(root, n, { onExit(), onNext(n) }) -> { destroy() }` |
| `js/main.js`, `index.html` | routes `#/` map and `#/level/12` |
| `js/map.js` + `css/map.css` | `showMap(root, { onPlay(n) }) -> { destroy() }` |
| `js/progress.js` | `getProgress() -> { top, stars: { [n]: 1..3 } }`, `recordWin(n, stars)`, `skipLevel(n)`, `isOpen(n)` (owner: map) |
| `js/boosters.js` + `css/boosters.css` | `createBoosters(host, ctx) -> { refresh(), destroy() }`, `findHint(g) -> {from,to}[] or null` |
| `js/sound.js` | `play(name)` for `lift drop match reveal unlock win lose tick booster nope`, `unlockAudio()` |
| `js/tutorial.js` + `css/tutorial.css` | `maybeTutorial(n, { host, view, g }) -> { onEvents(events), destroy() } or null` |

`view`: `el`, `hitTest(clientX, clientY) -> {shelf,slot}|null` (forgiving: nearest slot of the shelf under the point,
preferring a free one when an item is lifted), `itemEl(pos)`, `slotEl(pos)`, `lift(pos)`, `dragTo(clientX, clientY)`,
`drop(accepted)` (flies back when not accepted), `select(pos|null)`, `hint(from, to)`, `clearHint()`,
`apply(events, g): Promise` (animates engine events; play stays responsive, never blocks input),
`sync(g)` (jump to state, for undo/shuffle), `resize()`, `destroy()`.

Boosters `ctx`: `{ getGame(), run(fn), freeze(seconds), addTime(seconds), view, getN() }`. `run(fn)` calls `fn(g)`, which returns
engine events or `true`, then updates the view, clock and win/lose state. Boosters: Undo (unlimited), Hint, Remove a set,
Shuffle, Freeze 30 s. Each except Undo has 3 uses per attempt, free, refilled on every attempt.

Twists, each first seen on its own and then mixed so that neighbouring levels differ and about one in five has none:
dispensers (level 12), a moving row (15), locks (20), parcels (25), key shelves (32), a moving column (40), timed doors (50),
dark shelves (60), two moving rows (75). `FIRST` and `TWISTS` in `tools/goods/generate.js` decide this. Moving rows and doors
live in `view.js` alone. A moving row is an unbroken strip of one-item shelves, full or empty, that goods only come off
(`spot` in a level), so every level starts with at least two free places on shelves that stay put: `view.reachable(pos)` says whether a place can be used right now, `view.setRunning(bool)` pauses them.

Clock: `settings.timer` on = countdown from `level.t`, starting on the first move; off = relaxed, no clock.
Stars: with a clock, 3 when at least 40% of the time is left, 2 at 15%, else 1. Relaxed always gives 3.
Out of time: "+60 seconds" (free, any number of times), "Try again", "Skip level". Stuck: offers Undo, Shuffle, Try again.

## Join the Dots (`flow/`)
Rules and level format: header of `flow/js/engine.js`.

| File | Exports |
|---|---|
| `levels/packs-a.json`, `packs-b.json`, `packs-c.json` | `[{ id, name, group, size, count }]` in play order (a: square boards, b: bridges and shapes, c: cubes and boxes) |
| `levels/<pack id>.json` | array of levels |
| `levels/daily.json` | `{ start: "2026-12-26", levels: [...] }` at least 370, sizes mixed 6 to 9, repeating after the end |
| `js/levels.js` | `getPacks(): Promise<pack[]>` (merges the lists), `getPack(id): Promise<level[]>` (lead) |
| `js/palette.js` | `COLOURS: [{ hex, name, letter }]`, at least 18, first 8 as far apart as possible (owner: sound) |
| `js/shape.js` | `shapeOf(level)`: where each cell sits on screen, flat or as a box; `sizeOf(level)`: its size in words |
| `js/view.js` + `css/board.css` | `createView(host, level, g) -> view` |
| `js/input.js` | `attachInput(view, { onBegin(cell) -> bool, onDrag(cell), onEnd() }) -> { setEnabled(bool), destroy() }` |
| `js/game.js` + `css/game.css` | `createBoard(host, level, { onWin(result), onChange(g) }) -> { g, view, undo(), restart(), hint(), setEnabled(bool), destroy() }` and `startLevel(root, { pack, index, level, title, onExit(), onNext(), onPrev(), onWin(result) }) -> { destroy() }` where `result = { moves, best: pairs }` |
| `js/main.js`, `index.html` | routes `#/`, `#/pack/<id>`, `#/pack/<id>/<n>`, `#/trial`, `#/daily`, `#/daily/2026-12-26` |
| `js/packs.js` + `css/packs.css` | `showHome(root, nav)`, `showPack(root, id, nav)`, both `-> { destroy() }`; `nav(hash)` |
| `js/progress.js` | `getBest(packId, index)`, `recordWin(packId, index, result)`, `packDone(packId) -> { done, perfect }`, `nextUnsolved(packId, count)` (owner: packs) |
| `js/trial.js` + `css/trial.css` | `showTrial(root, nav) -> { destroy() }` |
| `js/daily.js` + `css/daily.css` | `showDaily(root, nav)`, `playDaily(root, date, nav)`, both `-> { destroy() }` |
| `js/sound.js` | `play(name)` for `begin step connect cut win nope tick`, `unlockAudio()` |
| `js/tutorial.js` + `css/tutorial.css` | `maybeTutorial({ host, view, g, level }) -> { onChange(g), destroy() } or null` |

`view`: `el`, `cellAt(clientX, clientY) -> cell|null` (clamps to the nearest cell while dragging), `render(g)`
(cheap: touch only lines that changed), `pulse(colour)`, `celebrate()`, `finger(clientX, clientY)|finger(null)` (soft glow
under the finger while drawing), `resize()`, `destroy()`. With `settings.labels` on, dots show their letter.
Every level in every pack is open from the start. A "perfect" solve uses exactly as many moves as there are colours.

## Name the Country (`outline/`)
One country is picked out on a map or globe; type its name. All 197 countries are in all three difficulties. Easy shows the whole
region with its borders and has a hint button (levels: continent, then first letter; streak: the flag). Medium is the same view with
no hints. Hard is the outline alone, zoomed in, no hints. Neighbours are never named. `DIFFICULTIES` in `js/levels.js` decides this.
In levels, guesses are unlimited; each wrong guess or hint costs a star, down to one. The map is an ordinary flat world map
(Mercator) with north always up, for every country; only the globe is curved.

| File | Exports |
|---|---|
| `world.json` | the map, made by `tools/outline/` (see its README) |
| `js/levels.js` | `DIFFICULTIES`, `difficulty(id)`, `orderOf(id): country code[]`, best known first |
| `js/map.js` | `openWorld(json)`, `drawCountry(world, id, look, w, h, top)`, `thumbnail(world, id, size)`: path data, no DOM |
| `js/progress.js` | levels: `solvedIn(difficulty) -> { [country]: 1..3 }`, `recordWin`, `nextUnsolved(difficulty, after)`, `starsFor(wrong, hints)`; streaks: `streakOf(difficulty) -> { best, run, left }`, `streakCountry`, `streakRight`, `streakWrong`; start page: `choices()`, `choose(change)` |
| `js/flat.js`, `js/globe.js` | `createFlat` / `createGlobe(host, { world, id, look, top }) -> { el, resize(w, h), show(look), zoom(factor), settle(), destroy() }`: SVG map, canvas globe turned by dragging |
| `js/pinch.js` | `attachPinch(el, { onZoom(factor), onEnd() }) -> stop()`: fingers, trackpad or wheel. Zoom is centred on the country and never goes out past the difficulty's own view. `shared/no-pinch.js`, loaded by every page, stops the page itself being pinched |
| `js/sphere.js` | the globe's sums, no DOM |
| `js/modes.js` | `levelMode(level, n)`, `streakMode(level)`: which country, and what follows a right or wrong answer |
| `js/start.js`, `js/list.js`, `js/game.js`, `js/main.js` | start page (map or globe, difficulty, levels or streak), every level, one country, routes `#/`, `#/easy`, `#/easy/12`, `#/easy/streak` |

A streak deals all 197 countries in random order, then deals again. One wrong guess ends it. The run is saved as it goes and the longest is kept per difficulty.

Shared with other geography games: `shared/countries.js` (names, other spellings, search) and `shared/country-picker.js` + `.css`
(the answer box). The picker has its own letter keys on touch screens, so the phone's keyboard never covers the map.

## Flag Match (`flags/`)
A hidden flag and a type-to-search country box (`shared/country-picker.js`). Each guess uncovers the parts of the hidden flag that have
the same family of colour in the same place. Any two reds match; light blue and dark blue do not.
Every pack asks for all 197 countries, best known first. Guessing a country with the same design (Indonesia and Monaco, Romania and Chad) is free.

| File | What it does |
|---|---|
| `data/flags.json`, `data/levels.json`, `js/places.js` | made by `tools/flags/build.cjs`: flag drawings, packs (`levels: [[answer, ...clues]]`), and where countries are |
| `js/match.js` | `families(rgba)`, `matchMask(guess, answer)`, `share(mask, answer)`: no DOM |
| `js/round.js` | `createRound({ answer, limit, clues, isTwin, guesses })`, `between(from, to) -> { km, angle, way }`: no DOM |
| `js/data.js` | `getPacks()`, `loadFlags()`, `flagURL(id)`, `getFlag(id)` |
| `js/board.js` | `createBoard(host, img) -> { show(masks), only(mask), reveal(name), destroy() }` |
| `js/game.js` | `startRound(root, rules, on) -> { destroy() }`. Knows nothing about packs: a daily flag only needs a new route that passes it an answer |
| `js/progress.js` | `record(pack, n, guesses)`, `results(pack, count)`, `unfinished(pack, n)`, `keepUnfinished(pack, n, guesses)` |
| `js/menu.js`, `js/main.js` | screens and routes `#/`, `#/tour`, `#/tour/12` |

## Arcade (`pusher/`)
Coin pushers, with a character to dress up using the tickets they give. `index.html` is the menu; `piggies.html` is the machine its Play button
opens. `machine.html` is Tuppenny Falls, the plain first machine: kept working, but on no menu. They draw with WebGL 2 and move all the time,
so the "nothing running while nothing moves" rule becomes: the motor rests after 90 seconds untouched and whenever the page is hidden.
Every file here is kept offline, so run `npm run build:offline` after a change, as for the other games.

| File | What it does |
|---|---|
| `machine.html` | The game's page. Its Menu button goes to `./` |
| `physics.c` | Rigid coins at real 2p proportions, about 500 at once, and a few wider prizes. Compiled to `js/physics.wasm` by `node tools/pusher-build.js` (needs clang); commit both |
| `js/physics.js` | `M` holds every size of the machine, for the physics and the picture; `createWorld` wraps the compiled part |
| `js/view.js`, `js/art.js` | The picture: machine, coins, shadows, and the drawn coin faces and signs |
| `js/main.js` | The pot, aiming and dropping, saving, the 90 second rest |
| `js/sound.js` | Clinks from how hard coins hit |
| `piggies.html`, `js/piggies.js` | PIGGIES: three slots, seven letters to light, tickets, a jackpot that grows, and prizes in the pile. Rules and prizes are at the top of `js/piggies.js` |
| `js/piggies-cabinet.js`, `js/piggies-art.js` | Its look: the cabinet's shapes and lights, handed to `createView`, and every picture on it. `BADGES` are saved on phones by their place in the list: only add to the end |
| `js/printer.js` | The strip of paper tickets that prints out and is torn off |
| `js/fireworks.js` | Fireworks for a jackpot. `piggies.html?celebrate` sets off the whole celebration with the first coin, winning nothing |
| `js/piggies-machine.js` | Its shape, for the physics, the picture and the rules: `PIG`, the `LANES`, and `launch(slot)`, the throw from a slot onto the clear tray |
| `snakes.html`, `js/snakes.js` | Snakes and Ladders: enough 2ps off the front in one push (`PUSH`) throw the dice and move the lit square. 2ps in the drop tray are still coins in the physics, marked in `world.down`, until the player collects them; `state.tray` is how many there are, and is saved. The button that takes the taps lies unseen over the tray, the collect button and the amount. `snakes.html?celebrate` shows the jackpot party, winning nothing |
| `js/snakes-rules.js` | Its boards (`BOARDS`; `state.board` says which it is on): snakes, ladders, what is on each square, all kept in `js/snakes-boards.js`. After a jackpot the player picks one of two (`twoBoards`). They must pay alike: `node tools/arcade/boards.js` compares them and works out new ones. Also the starting jackpot, how big a push throws the dice (`PUSH`), and how the dice leans towards the last snakes (`WEIGHT`). `takeTurn(game, roll)` does one turn, with no drawing |
| `js/snakes-machine.js` | Its shape: `SNAKES`, with the clear cover over the shelf (`screen`) and the metal that funnels into the drop tray (`slide`, `trayZ`; `physics.c` knows all three), the panels beside the tray (`PANEL`, `TILL`), the slots, and the channels. Coins in a channel roll along a set path outside the physics, so they cannot jam, and wait there while the pile blocks their window; `leave` hands them over, and after that nothing steers or slows them (`settle` is only the padding on the backboard) |
| `js/snakes-movers.js` | The snakes that move about on some boards (`places` and `chaser` in `js/snakes-boards.js`), drawn over the board. Where they are is saved in `state.trip`. |
| `js/snakes-cabinet.js`, `js/snakes-art.js` | Its look, and the dice, display and lit squares (`setup`, which `view.js` calls for a cabinet that draws its own moving parts) |
| `temple.html`, `js/temple.js` | Temple of Tickets. The coins, slots and drop tray are those of Snakes and Ladders, and so are its starting piles; the dice moves a light round a trail of 28 squares, four skulls open the temple wheel, and three goblets on that win the jackpot |
| `js/temple-rules.js` | The trail, the wheel, what the jackpot starts at and how fast it climbs. `takeTurn(game, roll)` settles a whole turn at once, the wheel included, with no drawing |
| `js/temple-machine.js`, `js/temple-cabinet.js`, `js/temple-art.js` | Its shape, which is `SNAKES` with another backboard, and its look. The cabinet's shapes come from `js/snakes-cabinet.js` in other colours (`machine(M, paint)`) |
| `js/kit.js`, `js/pens.js` | Shapes and drawing tools shared by the cabinets, with the ticket bundles |
| `shared/match.js` | Loads the page again when the phone's saved copy of the site is older than the page |
| `js/snakes-start.js` | Its starting piles: `node tools/pusher-start.js 420 snakes`, then raise `BED` in `js/snakes.js` |
| `js/purse.js` | `visitChange(have, add)`: opens the change machine from a balance. Every balance of 2ps is a button that does this |
| `change/` | The change machine: a £1 coin gives 50 2ps, free. Up to three, then no more until the balance is under £1 (`allowed`, saved as `left` in `change`). The only way to get more 2ps besides winning them. `change.js` runs the screen, `machine.js` is its picture. The machine behind it stops while it is open, and the 2ps are saved as soon as the £1 goes in |
| `js/start.js` | Starting piles, made by `node tools/pusher-start.js`. Make them again after changing `M` or `physics.c`, and raise `BED` in `js/main.js` so old saved piles are swapped |

`pusher/machine.html?debug` (or `piggies.html?debug`) puts the parts on `window.tf`.

`pusher/index.html` is the menu, and `pusher/machine.html` is the game itself, so the menu never loads the machine. They share only saved data:
the menu reads `pot` from `pusher`; the character is `look` in `arcade`, `tickets` the balance and `owned` what has been unlocked. Games give tickets with `addTickets(n)`.
PIGGIES does, and shares the pot.

| File (`pusher/arcade/`) | What it does |
|---|---|
| `wardrobe.js` | `SLOTS` (every choice), `TABS` (how the creator groups them), prices (`tickets` on an item), `isOpen(slot, id)`, `unlock(slot, id)`, `getLook()`, `saveLook(look)`, `randomLook()`. Ids are saved on phones: never rename one |
| `person.js`, `hair.js`, `gear.js`, `pals.js`, `toys.js`, `ink.js` | `person(look, box) -> SVG text`, no DOM. `box` crops it to one of `BOX`. `person.js` draws the body, face and clothes; `gear.js` hats, shoes and whatever is carried; `pals.js` what stands at the side; `toys.js` the stuffed toys BP and LP. An item with `needs: [ids]` in `wardrobe.js` is not sold: it opens when all of those are owned, as BP and LP together does; `ink.js` holds the pens. Use it wherever the character appears |
| `moves.js` | `hop(el)`, `wave(el)`, `blinking(el) -> stop()` |
| `prizes.js`, `shop.js` | the ticket shop. `PRIZES` is every prize, `prizeArt(prize)` its picture. Prizes only for the shelf are in `SHELF` in `wardrobe.js`; anything in the `hold`, `back` and `pal` slots is a prize too, owned once for both the shop and the creator |
| `menu.js`, `creator.js`, `main.js` | the other screens and the routes `#/`, `#/character` and `#/shop`. `MODES` in `menu.js` lists the ways to play |

Tickets and prices are balanced by playing, not by guesswork: `tools/arcade/play.js` runs a machine's real page script in Node as different sorts of
player, and `tools/arcade/economy.js` says how long the prizes last them. Run both after changing what a machine pays or what things cost.

## Tests
`npm test` runs `tests/*.test.js` with Node's own runner, no packages. Browser checks are throwaway scripts kept in `/tmp`,
using Playwright: `NODE_PATH=/opt/node22/lib/node_modules`, `require('playwright')` in a `.cjs` file, `chromium.launch()`.
