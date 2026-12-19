# Arcade Simulation

Install the rb-arcade-simulation release tarball in an ES module host.
The root and /simulation, /replay, /behavior, /progress and /cycle entries
need no Halo, Three.js, browser or network. For browser import maps, point
the package name to the installed index.js and serve its sibling modules.

```js
import { createRun } from "@rb/arcade-simulation";

const run = createRun({
  scene: "travel", version: "1", hz: 10, initial: { x: 0 },
  step(state, speed, { dt }) { return { x: state.x + speed * dt }; }
});
run.advance(10);
const faster = run.branch(1);
run.advance(10);
faster.advance(20);
console.log(run.review().state.x, faster.review().state.x); // 2, 3
```

Use a synchronous deterministic step. Include all memory and random state
in JSON data. Advance once per tick. Store recordings with save(), inspect
with seek(tick) or review(tick), and use restoreRun(recording, spec) with
matching scene, version and step. Only load trusted, bounded recordings.
Restore and branch replay the prefix. The host owns persistence and timing.

## Camera delay experiment

Serve the package and open examples/trolley.html to vary the camera delay.
For a headless trial, import compareStops from examples/trolley.mjs.
Pass 0 to 10 ticks of delay. At the default of three ticks the experiment branches
after ten ticks of shared travel. Both trials approach the same platform at
100 cm/s with the same braking rate and a three-frame delay at 10 Hz.
The first uses the last camera reading directly. The second projects the
reading forward before deciding when to brake. Compare the errorCm scores
and the tick at which each emits its stop event. This idealized model
assumes constant speed before braking and exact observations.

## Other tools

- /simulation provides stock exchange, periodic clocks, need ranking and split timing.
- /behavior selects steering intentions and evaluates vehicle observations.
- /progress evaluates ordered goals and restores seeded layers with sparse edits.
- /cycle blends repeating phase weights. Its reusable buffer belongs to the caller's instance.
- /replay records inputs, events and checkpoints, scores rules and controls playback.
