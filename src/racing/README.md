# Arcade Racing

Track laps, gaps and standings and separate racers on open or closed courses. Install the standalone archive and import `@rb/arcade-racing`, or use `@rb/arcade/racing` in Arcade.

## Usage

```js
import { createRace, createPackSeparation, raceProgress, courseGap } from '@rb/arcade-racing';


const course = { length: 100, closed: true };
const race = createRace({ course, laps: 3, direction: 1 });
race.add('car-a', { time: 0 });
race.add('car-b', { time: 0 });
// The game supplies signed displacement from its own simulation, in meters.
const state = race.advance('car-a', { delta: 12, time: 1 });
const rows = race.standings();
const leadMeters = race.gap('car-a', 'car-b');
const nearbyMeters = courseGap(course, state.s, race.get('car-b').s);
```

`raceProgress(course, distance, {laps = 1, direction = 1, start})` is pure. `course.length` is positive finite meters and `course.closed` is boolean, as released by `@rb/arcade/course`. `distance` is signed, **unwrapped race meters from the start**, increasing toward the finish. It is not a wrapped station or a world position. Motion integration, projection onto the course, teleport/checkpoint validation and network authority stay with the game. Overlapping racers are separated by `createPackSeparation`. A wrapped station alone cannot distinguish reverse travel from a forward lap or a multi-lap jump; supply the actual signed displacement to `advance` or accumulated race distance to `update`.

The result has `distance`, course station `s` (pass to `sampleCourse`), signed `completedLaps`, `lapDistance`, clamped race `fraction`, `finished` and `total` meters. Closed courses wrap at exact equality, including multiple loops per update; backward travel undoes laps, so -1 meter on a 100-meter loop is lap -1 at station 99. `lapDistance` is the remainder within that lap. `direction: -1` races toward decreasing course stations while race distance still increases toward the finish; backing up has a negative delta in either direction. Direction changes the station, not the course's sampled tangent; reverse-facing meshes remain the game's responsibility.

`start` is a course station in `[0, length]`, defaulting to 0 on loops and forward open runs, or `length` on reverse open runs. A loop's total is `length * laps` regardless of start. An open run finishes at its directional endpoint, uses exactly one lap, clamps display `s` to its endpoints, and must have positive distance from start to finish. Open `completedLaps` is 0 until finish and 1 thereafter; `lapDistance` is clamped race distance. The pure helper leaves `distance` unbounded and reports current finish status; it does not latch a finish.

`courseGap(course, firstS, secondS)` returns the absolute physical along-course gap in meters, taking the shortest arc on a loop and clamping stations on an open course. It ignores laps, lateral/vertical separation and race direction. `race.gap(firstId, secondId)` instead returns signed race-distance separation including whole laps: positive means the first racer is ahead.

`createRace({course, laps, direction, start, tieBreak})` snapshots these rules and returns:

| Method | Contract |
| --- | --- |
| `add(id, {distance = 0, time = 0})` | Registers a unique nonempty string ID before the finish. Negative starting distances are allowed. Returns a snapshot. |
| `update(id, {distance, time})` | Accepts absolute unwrapped race meters and a nonnegative sample time. Time cannot decrease for that racer. Returns a snapshot. |
| `advance(id, {delta, time})` | Adds signed race meters, then applies `update`. |
| `get(id)` | Returns a snapshot with progress fields, ID, sample `time` and nullable `finishTime`. |
| `gap(firstId, secondId)` | Signed race meters; finished racers are held at `total`. |
| `standings()` | Fresh snapshots with unique one-based `rank` and `gapToLeader` in meters. Finished racers come first by ascending finish time; running racers follow by descending race distance. |
| `reset()` | Clears all racers and finish history so the ledger can be reused. |

Use one monotonic time origin and unit for every racer (for example elapsed seconds). On the first sample reaching/passing `total`, the ledger linearly interpolates `finishTime` between the preceding sample and the crossing sample, then holds that racer at the finish permanently, even if later movement reverses. This assumes linear movement between samples; checkpoint qualification and other finish adjudication stay with the game, which decides which samples to submit. Equal sample times are allowed and yield that same finish time. Ledger snapshots of finishers use the crossing time for `time` too. Start a new race with `reset`.

Equal race distances or finish times use `tieBreak(a, b)`, an optional standard sort comparator returning a finite number (negative puts `a` first). It receives isolated snapshots. Supply a pure, consistent comparator, for example one using a game-owned grid-slot table; an equal result falls back to ascending ID by JavaScript code-unit order, independent of insertion/arrival order or locale. Ties are exact; quantization, shared-place awards and points policy remain in the game. All finished racers have zero meter gap to each other; finish time determines their order.

Invalid numbers, rules, IDs, unknown racers and decreasing timestamps throw with `arcade/racing:`. Invalid updates leave the ledger unchanged. The module imports no renderer, transport or clock and holds no listeners, timers, or GPU resources: no disposal is needed. `reset` releases its racer entries; dropping the ledger releases all remaining state. Its course geometry snapshot survives the game's later `disposeCourse`; pure helpers reject a disposed course.

### Pack separation

```js
const pack = createPackSeparation({
  radius: 0.575,
  stiffness: 1,
  maxPush: Infinity,
  timestep: 1 / 60,
  onContact(racer) { /* Game-owned contact, such as a bump. */ },
});
// Once per fixed step, after the game has integrated s/offset from speed/latVel:
pack.separate(racers, 1 / 60);
```

`createPackSeparation` returns `{config, separate}`. `config` is frozen. Create the solver once and reuse it. `separate(racers, dt = timestep)` writes the same array in place and returns it. `dt` must be a positive finite multiple of `timestep` that rounds to between 1 and 240 steps (`Math.round(dt / timestep)`). The default timestep is `1/60`. Two calls with the same racers and the same `dt` make the same writes. A `dt` of two timesteps matches calling `separate` twice with one timestep.

Each step runs `passes` pair sweeps (default 4) in index order. A racer is `{s, offset, speed, latVel}` in meters and meters per second, on the course frame: `s` along the centerline, `offset` lateral. Those field names are the defaults (`axis`, `lateral`, `speed`, `lateralSpeed`, `radiusKey`, `movableKey`, `groupKey`) and can be renamed; the seven names must be distinct nonempty strings. A missing `radius` uses the configured radius (default `0.5`). A missing speed reads as 0. `movable: false` keeps that racer still and gives the whole correction to the other. The same `owner`, when both values are not null, skips the pair, so a rider and a body they dropped can share a group.

Overlap is `radiusA + radiusB - distance`. `stiffness` (default 1) is the fraction of that overlap removed per pair per pass. Values above 1 still remove at most the overlap. `maxPush` (default `Infinity`) is the most either racer moves, in meters, for one pair in one pass. The push is along the line between the circles. A coincident pair separates along `+s`. Closing speed along that line is removed in the same fraction as the overlap. The hit is inelastic: the solver does not add a bounce. `onContact(racer)` runs after each write that moves a racer, so one step can call it more than once for the same racer. It must not throw; a throw leaves that step partial.

`separate` checks the array and every racer before the first write. A bad sample leaves the pack untouched. The pair sweep then uses only locals and in-place field writes: no pair objects, no copied arrays, no new racers. Garbage-can-race's `separatePack` is this hard solve (`stiffness` 1, unlimited `maxPush`, four passes) with radius `0.575` and a contact callback for its bump. Motion between steps, hazards and network authority stay in the game.
