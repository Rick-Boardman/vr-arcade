# @rb/arcade

## Capability families

Choose a family and a module, for example `@rb/arcade/expedition/visits`. Each package export resolves to the same implementation as its short path. Existing imports remain valid. For native browser modules map the chosen entry to its file in package.json or retain the existing import map.

| Family | Modules |
| --- | --- |
| expedition | visits, checkpoints, corridor, inspection, recovery, dungeon, exploration, encounters, campaign |
| characters | party, progression, development, abilities, inventory, relations, commerce |
| encounter | combat, effects, interaction, rules |
| systems | simulation, simulation/core, replay, world, behavior, progress, cycle, provisions, frontier |
| motion | current, gait, grove, course, racing |
| experience | audio, presentation, entry |

### Three Banners (v0.63.0)

Load `campaignArt()` once per game. Pass its result and the district to `drawLandmark(ctx,style,size,art,district)` for faction citadels from population three and district emblems. The 3×2 sheet contains Blender renders of the original Meshy fortress (task 01a2a448-44fc-71a9-9376-a772a3bf67c5, private generation). The meadow was generated locally with FLUX.1 Schnell, seed 732910. Use one `fieldFormation()` per board with borders, district and frame time. `marchPose(unit,time)` returns interpolation, lift and combat pulse. Pass null time for reduced motion. Guard styles use a drawn pike, bow or reinforced shield.

Use `campaignScore(refresh)` with game-owned assets/score/{hearth,guild,discovery}.mp3. Call sync with the frontier state and document visibility, and toggle directly on a user gesture. No soundtrack is loaded before opt-in. Learn Drill or Guilds, then Engineering or Civics to hear the two changes.

Pass the frontier state and its visible district to `frontierMap`. It returns sparse road segments, styled city markers and up to six active supply paths. Build a second town three surveyed steps away and interrupt the link with flooding. The wagon route disappears until connectivity returns. `wagonPosition(path, elapsedMs)` samples a continuous round trip. It grants no cargo or income. `drawLandmark(ctx, style, size)` paints a 128-unit transparent map icon including the special wagon style. Respect reduced motion in the host. `commandGroups` organizes the 16 council pages in both games.

Can a builder shorten production? Found a city, use `assign` twice and queue `Granary`. At a level-one Archive it takes two turns instead of four. Use `nextTown` and `resident` to select a city and citizen without moving the crew. Free residents preserve prior output. Growers bank grain (12 maximum), builders speed the first job, scribes earn charts. One district doubles the matching contribution. A new district replaces the previous one on completion. `priority` swaps the two slots and `refundTown` cancels the last job.

Read `district.league.council` for local production, supply and negotiations. Ship grain over connected supply tiles with `sendGrain`, or spend it on growth with `feedTown`. Copper prefers iron unless short of grain. Indigo feeds settlers. Use `partner`, `offeriron` or `offergrain`, then `accept` or `decline` before advancing. Trusted partners may take a substitute for one fewer chart. Accepted deals move goods into the rival treasury, pay charts from its timber and grant three turns of peace. They do not count as convoy deliveries.

At the starting anchorage after launch, issue `commission` for two charts and one iron to enable naval conflict. Shipbuilding consumes one move and one iron per hull. A `frigate` upgrade costs three charts and doubles firepower. A `transport` costs two charts and carries one trained Pike via `embark`. Both sail together. Use `broadside` within two tiles, then `landPike` beside a defeated fort to claim it. A `blockade` stops that rival's investment for two turns. On fleet turns two and four Copper and Indigo settle available coasts. An armed fort adds one point per investment.

Can a trading partner protect its own lane? Every third fleet turn pirates cut the oldest unallied route until defeated, suspending its imports and Maritime victory. Use `alliance` beside a trading port before the raid for two charts. After three connected turns the ally forms a republic and doubles exports. The ocean view exposes fleet status, surveyed flags and port allegiance.

Can a fleet keep delivering when its home city floods? Stand in an active city, research Sailing and issue `launch` for two charts. Use `sailE` four times, advance and issue `route`. Flood and restore the home tile. The ship can move while trade is paused. Supply an integer `board.oceanSeed` at launch for a reproducible separate chart. Pass `district.league.ocean` to `drawSeaChart(ctx,view,left,top,width,height)` from the frontier entry point. The chart exposes only surveyed cells. The rival science and culture races start on launch.

Can a high tax rate stall a wonder? Start a nation, adopt the Crown and set tax to two. Compare the projected mood in `district.league.nation` with the next turn. Zero happiness suspends national benefits and construction. Lower the rate or hold a festival. Existing leagues receive no national effects until a player chooses Lyra, Flint or Delta. The nation orders follow barter. See `test/league.test.mjs` for both wonder victories.

Can a company take a fortified town without a Sapper? Use `district.league.war` for company health, aim and diplomatic status. Fire twice on a visible town in consecutive turns, then march in before it repairs. The new orders follow `improve`. The siege interrupts rival production and prestige. Treaty signatures lift sieges. See the battlefield cases in `test/league.test.mjs` for the order sequence and coalition rules.

Can a fifth step stay supplied? Use `pave` on two surveyed tiles along the route. Each road or host bridge costs half a supply step. Check `district.league.land` for surveyed visible cells, current ownership and projected income. Issue `improve` on supplied friendly land. City influence expands at two and four residents. Equally strong claims suspend work until the border moves. Towns develop resources too, so taking a post can transfer production. The board still owns terrain and visibility.

Can you take a post without moving your surveyors? Leave a crew in a city, research Drill, wait two turns and issue `muster`. Use `marchN`, `marchE`, `marchS` or `marchW` on surveyed land, and `cycle` between companies. Read `district.league.town`, `iron` and `command`. The new orders follow Embassies. Existing Three Banners cities start with one resident and no stored food. Earlier single-rival games retain their rules.

For a new settlement pass both `banners:true` and `rivalEconomy:true` to the frontier board. Existing districts resume unchanged. The optional `district.league` in the order view exposes explored supply tiles, the Indigo council, separate delivery counts and consecutive control turns. The host still owns saves and terrain. Use the order IDs in `test/league.test.mjs`.

Try cutting a surveyed link by flooding it. Disconnected queues wait, posted pikes stop protecting their posts and control progress resets at turn end. Reclaiming dry ground or surveying a detour restores service. A city reaches four cardinal steps, seven with Logistics. The game resolves victories after both nations move.

### Rival towns (v0.52.0)

Enable `board.rivalEconomy` before calling `settleBorders`. Use true for new games and "legacy" when loading a save. The existing realm, if present, always takes precedence. Old campaigns keep their posts, fixed two-chart treaty and delivery goal. New rivals found a town at a crossroads. Look at `frontierOrders(state,board).district.rival` for the public report and explored patrol. Map positions remain subject to the visibility callback.

Can you delay recruitment? A town produces food and wood on top of the post’s terrain yield. Denying a town or flooding land cuts production. Patrols consume food. A second patrol needs four food and three wood in stock and uses three of each on recruitment. A truce prevents recruitment and stockade construction. Compare the two openings in `test/rival.test.mjs`.

### Border campaigns (v0.51.0)

Call `settleBorders(state, board, seed)` from `@rb/arcade/systems/frontier` after starting or loading a frontier. It preserves existing campaigns and results. The district uses at most 11×11 cells, with up to seven reachable posts. The optional board visibility function filters markers. Without this opt-in the original score clock still applies.

Can diplomacy outrun expansion? On the same seed, try claiming four posts, then try spending the two starting charts on an Archive. Queue two caravans as charts arrive. Sign a four-turn treaty before delivery. A hall halves production time, a flooded site pauses work and a waiting caravan blocks the next job. Orders are rechecked at commit. The rival earns prestige for capturing posts and each operating post each turn, and avoids defended targets. Two troops or one troop plus a fort deter an attack. See `test/borders.test.mjs`.

### Frontier survey (v0.50.0)

Can two crews save moves by splitting up? Import the functions in `test/frontier.test.mjs` from `@rb/arcade/systems/frontier`. Start on a flat 3×3 board at (1,1). Move east and switch crews. Jade still has two moves. Link before moving instead and both earn survey experience but both pay movement. Call `advanceFrontier` exactly once per host turn and credit its returned lodge supplies. Save the sparse state with the game. Hosts supply tile names, rough and water flags and optional visibility.

### Forecasting provisions (v0.49.0)

Use `planRations({stock:1, harvest:2, reserve:2, demand:4})` from `@rb/arcade/systems/provisions` to compare turns without mutating a save. Three fresh meals and one reserve feed four residents, leaving one reserve. The game supplies usable quantities and owns weather, spoilage, growth and penalties. See `test/provisions.test.mjs`.

### Revisiting a dungeon (v0.47.0)

What persists when you retreat, take a step and return? Run
`node --test test/visits.test.mjs` to see a wounded group return once,
poison tick only on movement and a stale save rejected.

- `./visits` uses caller-owned active and cleared sets and a guards map per visit.
  Pass connected sites to resumeGroups or clearSites. Use leaveGroups with a
  recovery callback to clear temporary flags. Copies are shallow per group and
  member. Keep spendEncounter quotas across visits, separate from the guards.
- `./effects` periodicEffects accepts events, signed changes and optional
  durations. Store the returned active effects and handle expired ones locally.
- `./checkpoints` commitSlot compares the last observed string (null for absent)
  before writing or deleting. checkpoint tracks auto and manual strings on
  {key,auto,checkpoint}. False signals a conflict. Reload before continuing.
  This check does not lock concurrent writers. Games own validation and consent.
- `./corridor` corridorSvg reads {left,right,front} by distance using open,
  wall, hidden or door. Set depth for sight range and falloff for distance shading.
- `./inspection` gridPick uses local SVG coordinates. filterRecords searches a
  text projection and recordChanges returns structured paths and JSON values.
  Escape any values before inserting into HTML.

## Adventure modules

These optional ES modules run independently of the renderer. Import only
the subpaths needed by a game. See `test/adventure.test.mjs` for examples.

For encounters and effects see `test/encounters.test.mjs`. Supply a zero-based
`draw(size)` returning an integer below size, for example `size => rng.roll(1,size)-1`
with `rng = dice(seed)`. Chances are integer percentages. Keep the returned
opening and discovered identities in the game save so resuming does not reroll them.

| Subpath | Contract |
| --- | --- |
| `/progression` | `capacities` calculates tier budgets from retained skills, active level, delay, interval and cap. Pass level zero for an inactive track. `learnTiers` returns newly learned skills. `rollMaximum` rerolls a pool with guaranteed growth. `careerRecord` appends the outgoing role, level and age before retraining. See `test/progression.test.mjs`. |
| `/commerce` | `appraisal` quotes identification fees and resale values. `trade` returns a new balance and ordered stock counts for a purchase or buyback. Use null for unlimited supply and negative counts for reserves. A sellout releases the next reserve. Commit only successful results. `transferFunds` returns both balances or null for insufficient funds. `chargeParty` deducts a fee in party order or returns null without a partial charge. `poolFunds` consolidates wallets. See `test/commerce.test.mjs`. |
| `/relations` | Restore a resident with `relationship`. Commit the new state returned by `consequence` for trust, hostility and optional once-only events. `standing` adds a percentage of other faction members’ trust. `negotiate` evaluates one explicit offer in whole coins. Only commit the returned balance on acceptance. Hosts choose membership, discount policy and content. See `test/relations.test.mjs`. |
| `/relations` party alignment | `allegiance(actors, neutral)` takes actors with an `align` field. The last non-neutral member sets `side` and is returned as `leader`. Check `mixed` for conflicting sides, `accepts(candidate)` for recruitment and `allows(sides)` for explicit entry restrictions. Recompute after reordering. `reputationRate(base, score, {influence, min, max})` caps the score’s percentage-point effect before applying the final rate bounds. |
| `/dungeon` | `seedSites(size,eligible,count,draw)` selects distinct slots by wrapping forward from random offsets. `floodSites(origins,allowed,neighbors)` expands through permitted connections for population or clearing. See `test/sites.test.mjs`. `switchFlag` returns a proposed flag value or null when conditions fail. `passageEdits` plans reciprocal changes without modifying terrain or connecting void cells. See `test/switches.test.mjs`. `passage` reads the outgoing edge, optional wrapping and matching secret faces without altering cells. `revealDoors(faces,cellAt)` validates discoveries against a mutable floor after switches before opening any face. `reachableCells(x,y,cellAt,{wrap})` lists walkable coordinates including the origin in breadth-first order on a finite grid. Set `openOnly` to exclude doors. `regionMask(seeds,cellAt)` returns a membership predicate for the union of open passages from each `{x,y,left,bottom,width,height}` seed within its own rectangle. Rebuild after changing open edges. `warpTarget(x,y,cellAt,draw,{wrap,allowed})` picks another reachable cell or returns null without drawing. The landing predicate does not restrict travel. `survey` adds connected cells to an exploration trail through open edges up to a walking radius. Supply integer floor and cell coordinates, north as increasing y, and a lookup returning null outside the map. Keep visits separate from visibility when needed. `transfers` validates a chain of floor positions before arrival. A cycle, missing destination or limit returns an error and an empty path. See `test/dungeon.test.mjs`. |
| `/encounters` | `chooseTactic(draw,options)` tests available actions in priority order until one succeeds. `useTier(draw,ceiling,{stepDown,decaySides})` returns the current action tier and the remaining shared ceiling. See `test/tactics.test.mjs` for deterministic examples. `opening` tests party surprise, then ambush if needed, then a friendly override. `disposition` proposes alignment changes. `retreatChance` returns a capped percentage. `recognize` pairs observers with newly spotted groups. `reinforce` appends a living member on success. `summon` returns a temporary ally or null when blocked. |
| `/encounters` group tactics | `planGroups(groups, prepare)` snapshots living members before preparing turns in roster order. The callback receives the actor, group, zero-based position and one-based depth. Return null to skip. `planAttack(draw, targets, front, options)` checks repulsion before specials and again on the melee target after hesitation. `reinforcementSpace` checks live and roster limits. After a successful call, `rallyTier(current, ceiling)` restores half the missing tiers rounded down plus one, capped at the original ceiling. |
| `/effects` | `saved` tests a minimum roll or immunity. `hazard` rolls base plus dice damage only when a zero-based draw plus difficulty exceeds defense. `condition` keeps the higher priority status. `protection` checks carried bit masks. `drainLevels` and `drainAttribute` return changes for the game to commit. `deplete` mutates one pack slot on success. Its callback returns a replacement, null to consume or undefined to retain an unresolved item. |
| `/effects` combat | `resists(draw, {immune, pierce, chance, save})` checks absolute immunity, percentage resistance and an independent percentage save. `damageDice(count, {protectedBy, weak, immune})` adjusts the pool before rolling. `impact(amount, {doubles, halves, ward, immune})` scales a hit before subtracting flat absorption. `contactEffects(draw, effects, {chance, single})` returns triggered IDs in order or picks one enabled entry. Each entry may specify `minimum` and `sides` for a save, then `warded` to block the effect. See `test/encounters.test.mjs`. |
| `/abilities` | Use `area(rows,scope,index)` for the first living member (`single`), one `row` or `all` rows. Keep empty rows in place between preview and resolution. Call `cast(points,cost,targets,{eligible,resists})` on the actor's turn with distinct target objects. Defaults select living targets with no resistance. Commit the returned points and apply effects to affected targets. An empty selection spends nothing. A resisted cast still costs points. See `test/abilities.test.mjs` for a two-point area cast with one survivor resisting. |
| `/development` | Use `careerOptions` and `retrain` with an actor containing role, stats, age, skills and gear. Training resets level, XP and optional base stats, retains bound equipment and adds taught skills. The host supplies the time unit, milestones for `ageBy` and per-stat policy for `grow`. |
| `/interaction` | `challengeStep` tracks attempts, hints and unaided solutions. See `test/challenges.test.mjs` for one-time completion. `topics` and `reply` resolve stage-specific conversation options. `exchangeItem` replaces one unbound, unequipped item and records the offer id. `containerStep` supports a single inspection and one final open, disarm or leave decision. Its check returns a finding for inspection and a boolean for disarm. Keep the returned state. A null result means no transition. |
| `/rules` | Save the unsigned 32-bit `dice(seed).seed` after each action for reproducible rolls. Effects refresh by id and expire when ticked. Supply minimum stats and ascending XP thresholds. |
| `/party` | Recruit and rotate mutate the formation. Guard applies limited damage to the first conscious ally in the specified width and returns the remainder. `ranks(crew, width, occupies)` packs living actors or custom occupants in order. `inReach(actor, allies, opponents, reach)` returns opposing occupants within range. With width 3, a fourth actor needs reach 2 to hit the opposing front rank. Share allocates whole units in order. |
| `/combat` | Encounter rolls groups. Round validates one command per participating actor, then calls the game resolver in descending speed order with live targets. Ties retain input order. Strike deducts damage after armor and fractional resistance. |
| `/inventory` | Barter returns both new stock records or neither. Equipment, identification and consumable operations return new arrays. Item instance ids must be unique. |
| `/inventory` curses and powers | `studyItem(item, draw, {chance, exposure, cursed})` returns an instance after separate identification and curse checks. Supply the catalog curse flag and a zero-based draw. `bindCurse(item)` marks one instance as cursed and bound. After confirmation, `discardCurse(pack, slot, balance, fee)` returns the remaining pack and balance or null. Before depletion, preview a permanent adjustment with `powerChange(actor, key, delta, {min, max})`. A null result keeps the item and the original score. |
| `/exploration` | Trail tracks discovered cells by floor. Traverse follows directed edges supplied by the game and checks permissions before returning the path. |
| `/recovery` | `strand(party, missing, point, eligible)` clears the party and records eligible actors at an integer coordinate tuple. `rescue(party, missing, point, capacity)` returns the next party and missing map, rescued actors and count remaining here. Both preserve roster identity and leave inputs intact. `revival(draw, actor, {stages, healthy, chance, hp, cost, minimum})` returns a status, HP and vitality patch or null for ineligible actors. Failure advances one stage. The last is terminal. Success with insufficient vitality after cost is terminal. Games own treatment fees, eligibility and aging. |
| `/campaign` | Filter dialogue by prerequisite ids. Pass discovered nodes with unique ids to `objectives(nodes, state)` to explain ready, blocked and complete steps. Each result includes the node, status, unmet prerequisite ids in `requires` and stock shortfalls in `missing` with key, count and possible source ids. Sources are direct unclaimed leads and may have requirements of their own. Claim costs and rewards once. Open a trapped container using a disarm percentage and a nested loot table. Restore versioned JSON with a game validator. |
| `/campaign` succession | `successor(parent, {stage, origin, fields})` deep-copies selected portable fields and appends the parent's name, source stage and save origin to lineage. Use increasing positive stage numbers. Supply game-specific starting values separately. `awardParty(ledger, recipients, {limit, xp})` grants XP once per actor reference in an achievement ledger. Duplicate or over-capacity batches return false. Invalid XP throws before mutation. Restore ledger references from the roster when loading a save. |
| `/campaign` rewards | `drawRewards(entries, random, grant)` resolves nested chance gates and calls grant immediately for each selected leaf. `rewardIndex(draw, {base, width, stride, chance, limit})` rolls bounded upgrades, then a range offset. `rewardRecipient(actors, draw, eligible)` searches once around the roster. `distribute(total, balances)` splits whole units in order and reports any unclaimed overflow. Pass `{avoid}` as the fourth argument to `/interaction`’s `containerStep` to allow another attempt after a failed disarm. Pay only on a newly opened result. |

### Connecting encounters and world events

- Query `/dungeon` with `siteEvents(records,x,y,{point,enabled})` to select co-located actions in source order. The default point is `record.world`. Recheck after changes to flags.
- In `/interaction`, `runEvents(start,lookup,execute,{depth,budget})` reads arrays by ID. The handler receives (instruction, block ID). Return `{call:id}` to enter a child, false to exit the current block, or nothing to continue. The result reports steps and issues for missing blocks, cycles and limits. Defaults allow eight nested calls and 4096 steps. Earlier effects persist. Stage changes in the host if rollback is needed.
- In `/encounters`, `roaming(draw,triggers)` returns the first enabled trigger whose checks all match, or null. Checks are [size, zero-based face]. `populationBand(draw,bands,{advance})` selects uniformly by default. Repeated advance matches climb one row each. Alternatively, pass `{portions}` with one percentage for each band except the last. A single roll consumes them in order and the last receives the remainder. Use `/campaign`’s `rewardIndex` for ranges and offsets. `alliedGroups(first,capacity,create,follow)` creates groups until follow returns null or capacity is reached.
- `/dungeon`’s `regionOwners(seeds,cellAt)` takes the same rectangles as `regionMask` and returns a lookup by (x,y). It reports the first seed index to claim each room or undefined outside. Keep an empty room claimed so later seeds cannot repopulate it. Save occupied indexes with a stable seed order.
- In `/combat`, `attackSeries(draw,attacks,minimum,roll,sides=20)` rolls damage only on hits and returns hits and total nonnegative damage. Use `/effects`’ `levelOdds(level,opposition,{base,step,min,max})` for bounded percentage checks. Defaults are 50 plus five per level difference, clamped to 0–100.
- After target selection and resistance, `/abilities`’ `damageArea(targets,amount)` validates damage from a pure callback before applying HP loss once per living target. It returns damage, fallen count and individual losses. See `test/adventure-events.test.mjs` for integration examples.

Games own character generation, AI, action effects, save storage, balance
and all narrative content. Random rolls are for simulation only.

`@rb/arcade` is the shared game library for the VR games. It uses Halo (`@rb/halo`). The owner accepted this package name, the folder `nexus/vr/arcade`, and a public GitHub repository `Rick-Boardman/vr-arcade` on 2026-11-11.

## Grove

`@rb/arcade/gait` exports `legWeights(geometry, cutoff, options)` for grounded Y-up meshes with forward along Z. Set cutoff below the belly where the legs separate. Each connected leg gets a signed swing weight, tapering to zero at the cutoff. Options include `bound` for paired hops and `tail` for a ground-touching tail at the negative Z end.

See [Arcade Grove](src/grove/README.md) for the tree generator and standalone example. Static hosts serve `src/grove.js` and `src/grove/` together.

## Simulation

`@rb/arcade/simulation` supplies `advanceClock(position, delta, period)` with a boundary count, atomic `exchange(stock, inputs, outputs)` recipes for nonnegative integer quantities, `prioritizeNeeds({food: [available, target]})` ranked by relative shortfall, and `splitTimes(interval, limit)`. Create the split sampler once per attempt and pass cumulative meters and elapsed seconds to get interpolated crossing times. Games own all content, rewards and storage.

## Progress and audio channels

`@rb/arcade/progress` exports `evaluateGoals(steps, state, claimed)`. Give each ordered objective a unique id, a done predicate and optional hint or contract reward. Persist returned claimed IDs together with applied awards. The first unfinished step is next. `seededLayer(length, seed, generate, changes)` provides mutable numeric cells and a sparse snapshot. Use a pure generator of index and seed. Version the generator in the game save. `createChannels(levels, makeAdapter)` in `@rb/arcade/audio` returns named audio controllers with normalized gains and independent lifetimes.

## Ownership

Arcade owns reusable game rules and lifecycle: seeded courses, lanes, and map validation (`./course`), progress, laps, gaps, standings, finish and pack separation (`./racing`), audio lifecycle (`./audio`), `./presentation` (in-world name tags, appearance on game meshes, and the lifecycle of remote players' presentation), and `./entry` (prepare, entered, countdown, start and leave over Magna's released handoff). Halo owns the scene rig, frame loop, navigation, input, HUD, selection, WebXR, and the curve/surface primitives a road ribbon is built from. Games own their worlds, themes, buildings, trackside art, assets, licences, cue selection, and motion-to-pitch mapping. Magna owns lobby, matching, and the party client. No module has a backend dependency or creates cloud resources or recurring cost. Character geometry, wardrobe assets and identity policy (name uniqueness, storage, moderation) stay in the game; the lobby and its dresser are Magna's.

The owner approved this foundation on 2026-11-09; it is the library this README describes.

## Cyclic transitions

Version 0.8.0 adds `createCycleBlend(count, options)` from `@rb/arcade/cycle`.
Call the returned sampler with a fractional phase index and elapsed real seconds.
For example, `sample(2.5, dt)` targets the middle of phase 2, while index 0
mixes the last and first phases evenly. The first call initializes immediately.
The sampler reuses its normalized array. Copy it to keep a snapshot.
The transition width defaults to 0.4 phase units centered on each boundary.
The response time defaults to 0.5 seconds and can be zero for exact sampling.
Games own calendar rules, playback speed, colours and effects.

## Use

Pin a release tag in `package.json` as `"@rb/arcade": "github:Rick-Boardman/vr-arcade#vX.Y.Z"` and replace `vX.Y.Z` with that tag. Package version 0.5.0 adds game entry over the racing contract released in v0.4.0. Package version 0.6.0 sets the optional Halo peer to >=0.3.18. Package version 0.7.0 adds pack separation to `./racing`: circles in the course frame, solved at a fixed timestep, with radius, stiffness and max push. Tests install Halo v0.5.0. In a headset that release draws the HUD on its own sphere, always on top of the world: XR HUD materials have depthTest false and write none, and a controller ray that hits a panel belongs to the panel. Halo still accepts `setXrSceneRayTest` and does not consult it. Course, audio, presentation, racing and entry keep their contracts. The tag is cut from the merged pull request. Browser ESM is shipped directly; no consumer bundler is required. Map each subpath to installed source:

```html
<script type="importmap">
{
  "imports": {
    "@rb/arcade/cycle": "./node_modules/@rb/arcade/src/cycle.js",
    "@rb/arcade/audio": "./node_modules/@rb/arcade/src/audio.js",
    "@rb/arcade/presentation": "./node_modules/@rb/arcade/src/presentation.js",
    "@rb/arcade/course": "./node_modules/@rb/arcade/src/course.js",
    "@rb/arcade/racing": "./node_modules/@rb/arcade/src/racing.js",
    "@rb/arcade/entry": "./node_modules/@rb/arcade/src/entry.js"
  }
}
</script>
```

`./course` also needs `@rb/halo` at `>=0.3.18` on that import map (`@rb/halo/curve-surface` pointing at `node_modules`). Halo is an optional peer: audio and presentation install without it. A sibling checkout path is not a dependency. Keep a single Three.js instance, the one Halo peers. Arcade does not declare a Three.js dependency or peer, and no module imports it: presentation takes the game's `THREE` as an argument. The course surface calls Halo, and Halo imports that copy. Tests resolve Three.js through Halo's peer dependency.

## Audio API

See the [Arcade Audio API and examples](src/audio/README.md). The standalone
`@rb/arcade-audio` package and the existing `@rb/arcade/audio` entry expose
the same four functions. Static hosts must serve `src/audio/` alongside
`src/audio.js`.

## Presentation API

`createToolGrip({primary, support, relaxed, profiles})` from `./presentation`
returns a pose function. Give each named profile a primary socket and optionally
a support socket, for example `{primary:{at:[0,0,0]},support:{at:[0,.3,0],end:[0,.34,0]}}`.
Call the function with a profile name and normalized stroke, or null for relaxed
hands. Socket coordinates are metres relative to the tool root. Optional rotation
is XYZ radians with an optional Euler order. Parent the root to the camera or
controller. Games supply the meshes, sockets and action timing.

```js
import * as THREE from 'three'; // the game's copy, through Halo's peer dependency
import { createNameTag, createAppearance, createRemotePresentation } from '@rb/arcade/presentation';
```

Ownership is the contract: the module disposes only what it created (a tag's sprite material and canvas textures, the material clones an appearance makes). Meshes, geometries, materials and characters the game passes in are never disposed by it; remote characters go back to the game's `release` hook.

### Name tags

`createNameTag(THREE, options)` returns `{object, text, disposed, setText, placeAbove, dispose}`. `object` is a camera-facing `THREE.Sprite` whose origin is its bottom centre, so placing it at a crown point hangs the text above the head.

| Option | Default | Meaning |
| --- | --- | --- |
| `createCanvas()` | `document.createElement('canvas')` | Canvas source. Required outside a browser document (it throws otherwise). |
| `format(value)` | `cleanDisplayName` | Turns the game's name into display text: collapses whitespace, trims, caps at `maxLength` (24). |
| `height` | `0.34` | World height of the label; width follows the text. |
| `fontSize`, `fontFamily`, `fontWeight`, `fill`, `stroke`, `name` | `72`, `system-ui, sans-serif`, `700`, `#f6e7b8`, dark outline, `'name-tag'` | Paint style and sprite name. |

- `setText(value)` repaints only when the formatted text changes. A changed ink size binds a new `CanvasTexture` and disposes the previous one (WebGL2 keeps a canvas texture's first upload size). Empty text hides the tag.
- `placeAbove(target, {lift = 0.06, visible = true})` puts the tag at the top centre of `target`'s world bounding box plus `lift`, in world up, expressed in the tag's parent frame, so a tilted body does not tilt the label. The tag must already have a parent. It returns whether the tag is shown (false for empty text, `visible: false`, or empty bounds).
- `dispose()` removes the sprite from its parent and disposes its material and texture, once. Later `setText`/`placeAbove` throw.

`cleanDisplayName(value, {maxLength})`, `nameTagScale(w, h, height)` and `paintNameTag(canvas, text, style)` are exported for games that paint their own labels.

### Appearance on game meshes

`createAppearance({resolve})` applies appearance data `{[part]: {color?, visible?}}` to the objects `resolve(part)` returns (one `Object3D` or an array; nothing throws). Colours are hex numbers.

- `apply(appearance)` sets `visible` on each resolved object and writes `color` to every mesh material under it. The first colour write on a mesh replaces its material with a clone (each element of a material array is cloned), so a material the game shares between meshes or players is never changed. Later writes reuse the clone. Materials must have `clone()` and `color.setHex()`.
- `reset()` puts back the game's original materials and visibility and disposes the clones. `dispose()` is a final `reset()`; later `apply` throws. `ownedMaterials` counts live clones.
- Call `reset()` or `dispose()` before the game disposes or rebuilds those meshes.

Which parts exist, their names, and what a look means (wardrobe tables, dresser choices, defaults, saved looks) stay game data. A look that needs different geometry is a new character from the game's builder, which is what the remote lifecycle below does on a look change. `appearanceKey(look)` is a key-order-independent string for look data.

### Remote players

`createRemotePresentation(options)` keeps one presentation per remote id, rebuilds it when the look key changes, blends poses between network updates, hides players that leave the live set, and can keep a name tag above each one.

| Option | Default | Meaning |
| --- | --- | --- |
| `parent` | required | `Object3D` the characters' roots are added to. |
| `create(id, look)` | required | The game builds a character and returns at least `{root}`. Called again only when the look key changes. |
| `place(presentation, pose, context, id)` | required | The game positions the character for the blended pose (course sampling, animation). |
| `release(presentation, id)` | `presentation.dispose?.()` | The game releases a character the module dropped. The module only removes `root` from its parent first. |
| `lookOf(pose, id)` / `lookKey(look, id)` | `pose.look` / `appearanceKey` | Where the look lives in a pose, and its identity. |
| `lerp(from, to, t)` | snap to `to` | The game's pose blend, `t` in `[0, 1]`. |
| `blendMs` | `50` | Blend window per update. |
| `nameOf(pose, id)` | `pose.displayName` | Name text for the tag. |
| `nameTag` | none | `{THREE, anchor(presentation, id), lift, ...createNameTag options}`; the module owns one tag per remote. |

- `show(id, pose, now, {snap})` records an update at `now` (finite milliseconds). A mid-blend update starts from the pose on screen. On a look change the new character is built first (a throwing `create` leaves the current one in place), keeps the old visibility and name tag, and then the old one is released.
- `retain(liveIds)` hides every remote not listed and forgets its pose; its character stays built for a quick return.
- `place(now, context)` shows and places every remote with a pose, then sets and places its name tag.
- `poses(now)` returns the blended poses with `id`, the same ones `place` draws, for collision checks.
- `remove(id)` and `clear()` release characters to the game and dispose their tags. `clear()` tries every release and throws an `AggregateError` of the failures. `dispose()` clears once; afterwards `show`, `retain`, `place`, `poses` and `remove` throw. `get(id)`, `ids()` and `size` inspect it.

The module installs no listeners and runs no frame loop: the game calls `place` from Halo's frame loop. The party transport, slot assignment and pose schema stay in the game and Magna. No consumer is migrated by this change; garbage-can-race's `name-tag.js`, `looks.js` and `remotes.js` map onto `createNameTag`, its own wardrobe data with `createAppearance`, and `createRemotePresentation` with its rider builder as `create` and its course placement as `place`.

## Course API

```js
import { buildCourse, buildCourseSurface, disposeCourse, sampleCourse } from "@rb/arcade/course";

const course = buildCourse({ seed: 7, kind: "circuit", halfWidth: 7 });
const surface = buildCourseSurface(course);
// Add surface.geometry to a mesh in the game's scene, then:
disposeCourse(course);
```

`buildCourse({ seed, kind, halfWidth, sampleCount })` returns the same samples for the same seed. `kind` is `circuit` (closed), `open`, or `figure-eight` (closed, with an overpass). `halfWidth` is the paved half-width in meters. The call throws if the generated course fails validation.

### Coordinates

Distances are meters. The world is Y-up and right-handed: Y is up, the ground plane is XZ. `course.length` is arc length along the centerline. `sampleCourse(course, s)` reads that distance. On a closed course `s` wraps, and `s === length` is the start. On an open course `s` clamps to `[0, length]`.

Positive lateral is to the right of travel. That is Halo's horizontal normal, `(-forward.z, 0, forward.x)` on the ground. Check: travel `(0, 0, -1)` gives right `(1, 0, 0)`. `laneOffset(course, lane, laneCount)` uses the same sign. Lane 0 is the leftmost strip, so its offset is negative.

A closed course joins the last sample to the first. That closing segment is the seam. Validation rejects a closing gap much longer than the other segments, and a turn at the join that is sharper than the rest of the loop. An open course has no closing segment. Its first step at heading 0 travels along world -Z, which is garbage-can-race's travel direction.

`sampleCourse` returns `forward`, `right`, `up`, `yawGarbageCanRace`, and `yawGravacrest`.

- `yawGarbageCanRace` aims a local **-Z** nose along the horizontal part of travel. Travel `(0, 0, -1)` is yaw 0. Travel `(1, 0, 0)` is yaw `-π/2`. This matches garbage-can-race `headingYaw` in `src/course.js`.
- `yawGravacrest` aims a local **+Z** nose along that same horizontal direction. Travel `(0, 0, 1)` is yaw 0. This matches Gravacrest `runtime/arcade-track.js`, where yaw zero is +Z.

Up tilts with the road and stays above it. Right stays horizontal.

### Surface and disposal

`buildCourseSurface(course)` builds the paved ribbon with Halo's `buildRibbonSurfaceGeometry` and `createHorizontalCurveNormal`, passing the course's open or closed topology. Halo winds each triangle upward. Every cross-section uses the course's sampled travel tangent. Closed endpoints share the same cross-section at the seam; open endpoints keep their final travel tangent. U runs from 0 to 1 by section, and V from left (0) to right (1). `segmentCount` accepts 2 through 2048 (default 64); closed courses use at least three segments to form a loop. Rebuilding replaces and disposes the previous geometry.

Course samples are plain data and hold no GPU resource. The geometry uses the Three.js constructor Halo already imported. `disposeCourse(course)` disposes that geometry and is safe to call twice. Sampling, lanes, and a new surface after disposal throw `arcade/course: disposed`. The game drops its mesh. Games still dispose their own materials.

### Validation

`validateCourse(course, limits)` checks the centerline. A failure `kind` is `cusp`, `accidental-self-intersection`, `width-limit`, `curvature-limit`, `scenery-clearance`, or `loop-seam`. Any XZ contact between two segments that do not share a sample counts, including a sample lying on another segment or within 5 centimeters of it, so resampling a polyline does not change the verdict; on an open path the first and last segments are checked against each other, and only a closed path joins them. An XZ crossing is accepted when the two road heights differ by at least 4 meters, or when `course.crossings` lists that pair of distances. A flat figure-eight without a declared crossing is rejected. `buildCourse` of kind `figure-eight` declares its overpass crossing and keeps the strands 8 meters apart.

Default limits: a bend tighter than the fit half-width (the paved half-width, unless `fitHalfWidth` is set) is a width failure; a bend inside one extra meter is a curvature failure. Scenery closer than half a meter outside the paved edge, and within 3 meters of the road height, fails clearance.

`test/fixtures/gravacrest-sweep.json` records a sweep of Gravacrest `js/course-builders.js` at commit `6df876c9abfb8683b09a599bb24034d92fa90d01`. That generator has no seed argument, so the sweep replaced `Math.random` for each call with Mulberry32. Across 151 layouts it found width and curvature failures. It found no cusp, accidental self-intersection, scenery-clearance, or loop-seam failure, and the fixture file does not invent those. The committed failing layouts fail `validateCourse` again. `scripts/sweep-gravacrest.mjs` repeats the sweep when passed the path to that file. It is not part of the package consumers install.

## Racing API

See [Arcade Racing](src/racing/README.md) for race progress, standings and pack separation. Static hosts serve `src/racing.js` and `src/racing/` together. Use the returned station `s` with `sampleCourse(course, s)` from `@rb/arcade/course` for a world pose.

## Game entry

```js
import { createGameEntry } from '@rb/arcade/entry';
import { createHudChatPanel } from '@rb/halo/ui/chat-panel.js';

// handoff is the object Magna's lobby passes to onStart. Do not copy PlayClient.
const entry = createGameEntry(handoff, {
  hooks: {
    prepare(view) {},
    entered(view) {},
    countdown({ startsAt, startsAtMs, late, cancelled }) {},
    start({ startsAt, startsAtMs }) {},
    leave({ reason }) {},
    failure(error) {},
  },
});
// hudSystem and renderer belong to the game's Halo runtime.
const panel = createHudChatPanel({ hudSystem, renderer, transport: entry.transport });
await entry.enter(); // after the game has loaded and the player has entered VR
```

This integrates against Magna Play lobby release `61275e8c5542` (repository `websites-www.magnacms.com` commit `2bb5142`, the merge of pull request 24). Static games load that pin at `/mfes/mfe-play/61275e8c5542/play-lobby.js`. The contract is Magna `docs/15-third-party-feature-contract.md` section 9. `onStart` receives `{identity, table, seat, chat, arrive, read}`. `table` carries `code`, `slots`, `seed`, `phase` and the shared `startsAt`. `chat` carries `roomId`, `code`, `messages()`, `say(body)` and `watch({event, snapshot, status, refused})`. That `watch` is the WebSocket. It does not expose a topic or a credential.

`createGameEntry` takes that handoff as its adapter. It does not construct a client, choose an endpoint, read a credential, or decide arrival timeout or room retention. Those stay in Play. `prepare` runs synchronously from the constructor. `enter` subscribes `chat.watch` once and then calls `arrive` once. A thrown or rejected `arrive` or `watch` is passed to `failure` and rejected to the caller; it is not called again. `entered` runs after a table comes back.

Countdown and cancellation arrive as socket events (`countdown` carries `startsAt`; `countdown-cancelled` clears it). An `instance` event carries the room. A socket `snapshot` calls `read()` once for the current table and `messages()` once for the transcript. A rejected read is reported and is not repeated until Play delivers another snapshot. Nothing in this module polls. Every entered player arms `start` for that same `startsAt`. A duplicate event does not arm it again. A late event, one that arrives after `startsAt`, counts down with `late: true` and starts immediately. A different `startsAt` after `start` does not move the instant. A racing or counting table with no `startsAt` is a failure and does not invent a clock. A loading read that still has an empty `startsAt` does not erase a countdown the socket already delivered. `countdown-cancelled`, or a table whose phase is `waiting`, does.

Arrival/watch failure is terminal: the watch and timer are released, pending callbacks are ignored, and no start can follow unsuccessful entry. HTTP table responses are applied only if no newer request or socket table event has intervened, so an older arrival/read cannot undo cancellation or a new countdown. Transcript snapshots merge by message id with live lines and sort by creation time, then id; delayed or overlapping snapshots cannot remove received messages.

`leave()` and `dispose()` unsubscribe once and call `leave` with `leave` or `disposed`. A `closed` event, this player `left` or `dropped`, a missing seat, or a refused socket also leave, with that reason. `dispose` is safe to call twice. Later `enter` rejects.

`entry.transport` is the transport Halo's HUD chat panel already accepts (`src/ui/chat-panel.js`: `subscribe`, `send`, optional `nameFor`). `subscribe` yields `{messages, status, watching, hasMore}`, where `watching` is the number of seated players at the table (the panel shows it as "2 here") and is republished when the roster changes. Messages use the panel's `{id, authorUserId, body, createdAt}` shape, which Play's room lines already have. Duplicate ids are ignored. `nameFor` uses the seat's `displayName`. The panel draws the game's private room (`chat.roomId` / `chat.code`); the lobby's 2D room list stays in Play. Arcade does not import Halo, and the panel does not open its own socket: both share the one `watch`. `send` returns `say`'s promise, including its rejection.

The optional `now`, `schedule` and `cancel` arguments exist so a game can share its clock. The defaults are `Date.now` and one `setTimeout` aimed at `startsAt`, cleared if that instant changes or the player leaves. That timer is not a poll.

## Validation and device coverage

Use Node 24: `npm ci`, then `npm run build`. The build syntax-checks source/tests and runs Node's test runner; `npm pack --dry-run` verifies the installable source artifact. CI runs both. There is no transpilation output.

`npm run test:browser` is separate from the build. It needs `npx playwright install chromium` and the `iwer` devDependency. The script serves `examples/course/`, which builds one circuit ribbon with `./course` and a marker in the world. Meta's Immersive Web Emulator, through `@rb/halo/testing/emulated-headset.mjs`, opens the HUD's own Enter VR control. The check confirms the session. A world mesh nearer than a panel leaves that panel's pixel in place, and HUD materials have depthTest false. A ray that hits the panel takes the trigger while that mesh is nearer. It is not a physical headset. Arcade does not own a game's HUD.

Presentation tests use Three.js and canvas doubles to cover texture rebinding, tag placement, clone-only colouring, rebuilds on a look change, hiding, release, and that only module-owned sprites, materials and textures are disposed; no browser has rendered a tag yet. Audio tests exercise lifecycle and injected browser API doubles, including refused gesture unlock, suspended contexts, media play rejection, pending starts, loop shutdown, end cleanup and owned/borrowed context disposal. No real phone (iOS/Safari or Android/Chrome) or Quest headset has been checked for audio output, gesture permission, XR input, background/resume interruption, hardware mute, or codec support. Those checks remain for release/adoption testing and must not be inferred from mocks or a desktop browser.

## Layout

`src/audio.js` (with `src/audio/`), `src/presentation.js`, `src/course.js` (with `src/course/`), `src/racing.js` and `src/entry.js` are the browser ESM modules. Corresponding files in `test/` hold the Node tests, including racing seam/reverse travel, course sampling integration, finish order, configurable deterministic ties, pack separation at a fixed 1/60 step, and entry's shared `startsAt`, late and duplicate notices, leave, disposal and reported failures. `.github/workflows/build.yml` checks pull requests and branch pushes.

## Constraints

Do not pin Three.js in this repository. Halo's peer dependency is the shared copy, so a game keeps one Three.js instance. The release order is in `AGENTS.md`: library pull request with the build green, merge, tag, then consumers move their pin.

The gait module also provides `bipedSides(geometry, cutoff)` for foot-aligned human meshes. Pick a cutoff below the crotch. The returned signed array keeps connected boot surfaces together. `walkCycle(pose, distance, seconds, strideLength)` updates swing and signed foot lift on a reusable pose object.

`@rb/arcade/current` exports `currentGLSL`. Include it before the fragment shader main function and call `arcadeCurrent(distanceDownstream, signedBankFraction, elapsedDistance)` to get crest intensity. Banks are at ±1. Use elapsed seconds multiplied by flow speed in channel units per second.

## Run a simulation without Halo

Use the standalone [Arcade Simulation](src/simulation/README.md) archive
for a worker, agent or Node host. Full Arcade applications can import
`@rb/arcade/simulation/core` (browser map target `src/simulation/index.js`).
The existing simulation, behavior, cycle, progress and replay paths remain
available. The course example loads the combined entry.

Run `npm run pack:deliverable` to create all three tarballs and their SHA-256
manifests under dist. Version the standalone package when its contents change.
Open the generated `dist/last-stop-cordova.html` directly in a browser to
compare two simulated trolley stops with an adjustable camera delay. The
download works offline and requires no installation.

## Review a simulation

Open Review training lap in examples/course. Move the slider, branch with
Finish at half speed, then choose Original to compare. The example also shows
the import map entries for /world and /simulation/core. Map /behavior to src/behavior.js.

```js
import { createRun, restoreRun } from "@rb/arcade/replay";
const simulation = {
  scene: "trial-7", version: "1", initial: { distance: 0 }, hz: 60, every: 120,
  rules: { progress: { kind: "move", field: "meters", min: 10 } },
  step(state, throttle, { dt, emit }) {
    const meters = throttle * dt;
    emit("move", { meters });
    return { distance: state.distance + meters };
  }
};
const run = createRun(simulation);
run.advance(4);
const saved = run.save();
const verified = restoreRun(saved, simulation);
const alternate = verified.branch(0);
alternate.advance(2);
```

Use one advance per fixed tick. Put inputs and instructor commands in its
JSON argument. State must include the random generator state and all memory.
The step must be pure and synchronous. Increment version for rule or simulation
changes. Only load trusted, bounded recordings. Inputs, events, scoring rules,
periodic states and final state stay in memory until the host releases the run.
Restore replays the inputs and compares events, checkpoints and final state.
Branch rebuilds the prefix. Both cost time proportional to recording length.

seek(tick) reconstructs state from the preceding checkpoint. review(tick)
adds events and scores. scoreEvents(events, rules) counts events or sums a
numeric data field, checking optional inclusive min and max. Pass
{present(state,tick), start, speed} to run.playback. Call update(seconds),
pause(), resume() or jump(tick) on the returned player. The host controls
cameras and persistence. For Halo diagnostics expose a small provider returning
the tick and current view, omitting sensitive fields.

## World and behavior helpers

- /world courseMap(course, {width,height,padding,heading}) projects XZ to
  canvas pixels. Heading is radians from -Z toward +X. draw(ctx, markers)
  takes {distance,lateral,color,radius} entries for competitors or checkpoints.
- plantCommunity({seed,bounds,count,terrain,preset,spacing}) accepts
  {minX,maxX,minZ,maxZ}, forest, meadow or verge, and terrain(x,z) returning
  {y,slope,road,water,building}. Slope is rise/run and clearances are distances.
  A bounded search may fit fewer trees. plantBatches(plants, viewer,
  {detail,range}) groups visible transforms by species and detail for instancing.
- waterSurface({level,amplitude,wavelength,speed,current,capacity}) exposes
  height(x,z,seconds), disturb(x,z,seconds,strength) for wakes, deform(positions,
  seconds) for a world-aligned Y-up position attribute and buoyancy({x,y,z,vy},
  seconds,stiffness,damping) for upward force per probe. Update mesh normals
  and bounds as needed. Integration and hull response stay game-owned.
- /behavior decide({sight,avoid,reach,patrol,goals,follow}, observations)
  returns unit XZ intent or rest, activity, change flag, visible IDs and memory.
  Pass {self,nearby,needs,interrupt,memory} each tick. Supply XZ waypoints,
  goals by need, [level,target] needs, a follow ID and nearby {id,x,z,obstacle}.
  Avoidance takes precedence over interruption, needs, following and patrol.
- vehicleGuard({maxSpin,maxGain,limit}) returns a check for {speed,spin,
  previousSpeed,strikes}. Carry strikes forward. The game applies accept,
  reject or recover and owns its last safe pose.
- At maxVoices, audio replaces the oldest lowest-priority voice or rejects
  an incoming sound below that priority. The default remains unlimited.
`Last Stop Cordova` remains a standalone offline HTML deliverable. On its exact top-level NetCiv HTTPS route only, the vendored Halo 0.3.49 clock records anonymous opens and starts active time on deliberate slider input. No input values are sent.
