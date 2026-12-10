import test from "node:test";
import assert from "node:assert/strict";
import { buildCourse, sampleCourse, disposeCourse } from "../src/course.js";
import { raceProgress, courseGap, createRace, createPackSeparation } from "@rb/arcade/racing";

const loop = { length: 100, closed: true };
const hill = { length: 100, closed: false };

test("loop progress handles exact seams, multiple laps and reverse travel", () => {
  for (const [distance, laps, remainder] of [[0, 0, 0], [100, 1, 0], [350, 3, 50], [-1, -1, 99], [-200, -2, 0]]) {
    const state = raceProgress(loop, distance, { laps: 4 });
    assert.equal(state.completedLaps, laps);
    assert.equal(state.lapDistance, remainder);
    assert.equal(state.s, remainder);
  }
  const race = createRace({ course: loop, laps: 4 });
  race.add("car", { distance: 99 });
  assert.equal(race.advance("car", { delta: 2, time: 1 }).completedLaps, 1);
  assert.equal(race.advance("car", { delta: -2, time: 2 }).completedLaps, 0);
  assert.equal(race.advance("car", { delta: -300, time: 3 }).completedLaps, -3);
  assert.equal(race.advance("car", { delta: 600, time: 4 }).completedLaps, 3);
});

test("race direction and displaced start map race meters to the released course API", () => {
  for (const kind of ["circuit", "open"]) {
    const course = buildCourse({ seed: 7, kind });
    const state = raceProgress(course, 12, { direction: -1 });
    assert.ok(Math.abs(state.s - (course.length - 12)) < 1e-9);
    assert.equal(sampleCourse(course, state.s).s, state.s);
    const ledger = createRace({ course });
    ledger.add("a");
    disposeCourse(course);
    assert.equal(ledger.advance("a", { delta: 3, time: 1 }).distance, 3);
    assert.throws(() => raceProgress(course, 1), /disposed/);
  }
  assert.equal(raceProgress(loop, 30, { start: 20, direction: -1 }).s, 90);
  assert.equal(raceProgress(loop, 100, { start: 20 }).s, 20);
  assert.equal(raceProgress(hill, 25, { start: 40, direction: -1 }).s, 15);
  assert.equal(raceProgress(hill, 40, { start: 40, direction: -1 }).finished, true);
});

test("open courses clamp display stations and finish at their endpoint in either direction", () => {
  assert.equal(raceProgress(hill, -20).s, 0);
  assert.equal(raceProgress(hill, 120).s, 100);
  assert.equal(raceProgress(hill, 120).completedLaps, 1);
  assert.equal(raceProgress(hill, 99).finished, false);
  assert.equal(raceProgress(hill, 100).finished, true);
  assert.equal(raceProgress(hill, 120, { direction: -1 }).s, 0);
  assert.equal(raceProgress(hill, -20, { direction: -1 }).s, 100);
});

test("physical seam gap differs from race gap and standings include whole laps", () => {
  assert.equal(courseGap(loop, 99, 1), 2);
  assert.equal(courseGap(loop, -201, 301), 2);
  assert.equal(courseGap(hill, 99, 1), 98);
  assert.equal(courseGap(hill, -20, 120), 100);
  const race = createRace({ course: loop, laps: 4 });
  race.add("behind", { distance: 99 });
  race.add("ahead", { distance: 201 });
  assert.equal(race.gap("ahead", "behind"), 102);
  assert.deepEqual(race.standings().map(r => [r.id, r.rank, r.gapToLeader]), [["ahead", 1, 0], ["behind", 2, 102]]);
});

test("finish ordering uses interpolated crossing times, independent of update arrival order", () => {
  for (const course of [hill, loop]) {
    const race = createRace({ course, laps: course.closed ? 2 : 1 });
    const target = course.closed ? 200 : 100;
    race.add("late", { distance: target - 20, time: 10 });
    race.add("early", { distance: target - 10, time: 10 });
    race.add("running", { distance: target - 1, time: 10 });
    assert.equal(race.update("late", { distance: target + 20, time: 20 }).finishTime, 15);
    assert.equal(race.update("early", { distance: target + 30, time: 20 }).finishTime, 12.5);
    assert.deepEqual(race.standings().map(r => r.id), ["early", "late", "running"]);
    const finished = race.get("early");
    assert.deepEqual(race.update("early", { distance: -10, time: 25 }), finished);
    assert.equal(finished.distance, target);
  }
});

test("exact and same-time finishes, configurable ties and ID fallback are deterministic", () => {
  for (const order of [["z", "a", "m"], ["m", "z", "a"]]) {
    const race = createRace({ course: hill });
    for (const id of order) race.add(id);
    assert.deepEqual(race.standings().map(r => r.id), ["a", "m", "z"]);
    for (const id of order) race.update(id, { distance: 100, time: 10 });
    assert.deepEqual(race.standings().map(r => [r.id, r.finishTime]), [["a", 10], ["m", 10], ["z", 10]]);
  }
  const race = createRace({ course: hill, tieBreak: (a, b) => b.id < a.id ? -1 : b.id > a.id ? 1 : 0 });
  race.add("a"); race.add("z");
  assert.deepEqual(race.standings().map(r => r.id), ["z", "a"]);
  race.update("a", { distance: 100, time: 0 });
  race.update("z", { distance: 100, time: 0 });
  assert.deepEqual(race.standings().map(r => r.id), ["z", "a"]);
});

test("snapshots are isolated, reset frees entries, and invalid updates are atomic", () => {
  const race = createRace({ course: loop });
  race.add("a", { time: 3 });
  const before = race.get("a");
  race.get("a").distance = 90;
  race.standings()[0].distance = 90;
  for (const sample of [{ distance: NaN, time: 4 }, { distance: 10, time: 2 }, { distance: 10, time: Infinity }]) {
    assert.throws(() => race.update("a", sample), /arcade\/racing:/);
    assert.deepEqual(race.get("a"), before);
  }
  assert.throws(() => race.advance("a", { delta: Infinity, time: 4 }), /finite/);
  assert.throws(() => race.add("a"), /duplicate/);
  assert.throws(() => race.add("b", { distance: 100 }), /before the finish/);
  assert.throws(() => race.get("unknown"), /unknown racer/);
  assert.throws(() => race.add(""), /nonempty/);
  race.reset();
  assert.deepEqual(race.standings(), []);
  race.add("a");
  assert.equal(race.get("a").distance, 0);
});

test("invalid geometry, race rules and tie rules fail loudly", () => {
  for (const course of [null, { length: 0, closed: true }, { length: Infinity, closed: true }, { length: 100 }, { ...loop, disposed: true }]) {
    assert.throws(() => raceProgress(course, 0), /arcade\/racing:/);
  }
  for (const options of [{ laps: 0 }, { laps: 1.5 }, { direction: 0 }, { start: -1 }, { start: 101 }]) {
    assert.throws(() => raceProgress(loop, 0, options), /arcade\/racing:/);
  }
  assert.throws(() => raceProgress(hill, 0, { laps: 2 }), /open courses/);
  assert.throws(() => raceProgress(hill, 0, { start: 100 }), /beyond start/);
  assert.throws(() => courseGap(loop, NaN, 0), /finite/);
  assert.throws(() => createRace({ course: loop, tieBreak: false }), /function/);
  const race = createRace({ course: loop, tieBreak: () => NaN });
  race.add("a"); race.add("b");
  assert.throws(() => race.standings(), /tieBreak result/);
});

test("custom tie rules cannot override progress or finish time and cannot mutate stored snapshots", () => {
  const race = createRace({ course: hill, tieBreak: (a, b) => {
    a.distance = -100;
    b.distance = -100;
    return a.id === "preferred" ? -1 : 1;
  } });
  race.add("preferred"); race.add("other");
  assert.equal(race.standings()[0].id, "preferred");
  assert.equal(race.get("preferred").distance, 0);
  race.update("other", { distance: 10, time: 1 });
  assert.equal(race.standings()[0].id, "other");
  race.update("other", { distance: 100, time: 10 });
  race.update("preferred", { distance: 100, time: 20 });
  assert.equal(race.standings()[0].id, "other");
});

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);
}

test("a fixed step separates overlapping racers along the contact and cancels closing speed", () => {
  const pack = createPackSeparation({ radius: 0.5, timestep: 1 / 60 });
  const racers = [
    { s: 0, offset: 0, speed: 10, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
  ];
  assert.equal(pack.separate(racers), racers);
  near(racers[0].s, -0.5);
  near(racers[1].s, 0.5);
  assert.equal(racers[0].offset, 0);
  assert.equal(racers[1].offset, 0);
  near(racers[0].speed, 5);
  near(racers[1].speed, 5);
  const again = racers.map(racer => ({ ...racer }));
  pack.separate(racers);
  assert.deepEqual(racers, again);
});

test("an immovable racer stays put and the other takes the whole push", () => {
  const pack = createPackSeparation({ radius: 0.575, timestep: 1 / 60 });
  const chase = { s: 0, offset: 0, speed: 24, latVel: 0, owner: "chase" };
  const lead = { s: 1.2, offset: 0, speed: 0, latVel: 0, movable: false, owner: "lead" };
  for (let step = 0; step < 8; step++) {
    chase.s += Math.max(0, chase.speed) * 0.02;
    pack.separate([chase, lead]);
  }
  assert.equal(lead.s, 1.2);
  assert.ok(lead.s - chase.s >= 1.15 - 1e-6);
  assert.ok(chase.speed <= 1e-6);
  const side = createPackSeparation();
  const me = { s: 20, offset: 0, speed: 6, latVel: 4 };
  const them = { s: 20, offset: 0.25, speed: 6, latVel: 0, movable: false };
  side.separate([me, them]);
  near(me.offset, -0.75);
  assert.equal(them.offset, 0.25);
  near(me.latVel, 0);
  assert.equal(them.latVel, 0);
});

test("matching groups do not collide and per-racer radii add", () => {
  const pack = createPackSeparation({ radius: 0.5 });
  const rider = { s: 5, offset: 0, speed: 0, latVel: 0, owner: "ada" };
  const can = { s: 5, offset: 0, speed: 4, latVel: 0, owner: "ada" };
  pack.separate([rider, can]);
  assert.equal(rider.s, 5);
  assert.equal(can.s, 5);
  assert.equal(can.speed, 4);
  const foot = { s: 10.3, offset: 0, speed: 0, latVel: 0, radius: 0.45, movable: false };
  const body = { s: 10.1, offset: 0, speed: 8, latVel: 0, radius: 0.575 };
  pack.separate([body, foot]);
  assert.equal(foot.s, 10.3);
  near(foot.s - body.s, 0.45 + 0.575);
  near(body.speed, 0);
});

test("stiffness and max push limit one pass, and two timesteps match two calls", () => {
  const soft = createPackSeparation({ radius: 0.5, stiffness: 0.5, timestep: 1 / 60, passes: 1 });
  const once = [
    { s: 0, offset: 0, speed: 10, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
  ];
  soft.separate(once);
  near(once[0].s, -0.25);
  near(once[1].s, 0.25);
  near(once[0].speed, 7.5);
  near(once[1].speed, 2.5);
  const twice = [
    { s: 0, offset: 0, speed: 10, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
  ];
  const doubled = structuredClone(twice);
  soft.separate(twice);
  soft.separate(twice);
  soft.separate(doubled, 2 / 60);
  assert.deepEqual(doubled, twice);
  near(twice[0].s, -0.375);
  near(twice[1].s, 0.375);

  const capped = createPackSeparation({ radius: 0.5, maxPush: 0.1, timestep: 1 / 60, passes: 1 });
  const held = [
    { s: 0, offset: 0, speed: 10, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
  ];
  capped.separate(held);
  near(held[0].s, -0.1);
  near(held[1].s, 0.1);
  near(held[0].speed, 9);
  near(held[1].speed, 1);
});

test("36 steps of 1/60 are deterministic and extra passes finish a stacked pack", () => {
  const pack = createPackSeparation({ radius: 0.575, stiffness: 0.35, maxPush: 0.08, timestep: 1 / 60 });
  const run = () => {
    const racers = [
      { s: 0, offset: 0, speed: 12, latVel: 0.4, owner: "a" },
      { s: 0.4, offset: 0.2, speed: 4, latVel: -0.1, owner: "b" },
      { s: 0.2, offset: -0.3, speed: 9, latVel: 0, movable: false, owner: "post" },
    ];
    const step = 1 / 60;
    for (let index = 0; index < 36; index++) {
      for (const racer of racers) {
        if (racer.movable === false) continue;
        racer.s += racer.speed * step;
        racer.offset += racer.latVel * step;
      }
      pack.separate(racers, step);
    }
    return racers;
  };
  assert.deepEqual(run(), run());

  const pile = () => [
    { s: 0, offset: 0, speed: 0, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
  ];
  const shallow = createPackSeparation({ radius: 0.5, passes: 1 });
  const deep = createPackSeparation({ radius: 0.5, passes: 4 });
  const once = pile();
  const full = pile();
  shallow.separate(once);
  deep.separate(full);
  const gap = racers => {
    let nearest = Infinity;
    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) nearest = Math.min(nearest, Math.hypot(racers[j].s - racers[i].s, racers[j].offset - racers[i].offset));
    }
    return nearest;
  };
  assert.ok(gap(once) < gap(full));
  assert.ok(gap(full) < 1);
  for (let extra = 0; extra < 8; extra++) deep.separate(full);
  assert.ok(gap(full) >= 1 - 1e-6);
});

test("pack separation writes the supplied racers and does not copy the list", () => {
  const seen = [];
  const racers = [
    { s: 0, offset: 0, speed: 1, latVel: 0 },
    { s: 0.1, offset: 0, speed: 0, latVel: 0 },
  ];
  const pack = createPackSeparation({
    radius: 0.5,
    onContact(racer) { seen.push(racer); },
  });
  const guarded = new Proxy(racers, {
    get(target, prop, receiver) {
      if (prop === "map" || prop === "slice" || prop === "concat" || prop === "filter" || prop === "flatMap" || prop === "toSorted" || prop === "sort" || prop === "push") {
        throw new Error(`allocated via ${String(prop)}`);
      }
      return Reflect.get(target, prop, receiver);
    },
  });
  pack.separate(guarded);
  assert.equal(seen.length, 2);
  assert.equal(seen[0], racers[0]);
  assert.equal(seen[1], racers[1]);
  const named = createPackSeparation({
    radius: 1,
    axis: "x",
    lateral: "y",
    speed: "vx",
    lateralSpeed: "vy",
    groupKey: "team",
  });
  const row = [{ x: 0, y: 0, vx: 0, vy: 0, team: 1 }, { x: 0, y: 0, vx: 0, vy: 0, team: 2 }];
  named.separate(row);
  near(row[1].x - row[0].x, 2);
});

test("invalid pack rules and samples fail before any racer moves", () => {
  for (const options of [
    { radius: 0 },
    { radius: -1 },
    { stiffness: 0 },
    { stiffness: Infinity },
    { maxPush: 0 },
    { timestep: 0 },
    { passes: 0 },
    { passes: 1.5 },
    { axis: "s", lateral: "s" },
    { onContact: false },
  ]) {
    assert.throws(() => createPackSeparation(options), /arcade\/racing:/);
  }
  const pack = createPackSeparation();
  const racers = [
    { s: 0, offset: 0, speed: 1, latVel: 0 },
    { s: 0, offset: 0, speed: 0, latVel: 0 },
    { s: NaN, offset: 0, speed: 0, latVel: 0 },
  ];
  assert.throws(() => pack.separate(racers), /finite/);
  assert.equal(racers[0].s, 0);
  assert.equal(racers[1].s, 0);
  assert.throws(() => pack.separate(racers, 1 / 60 * 0.2), /fixed steps/);
  assert.throws(() => pack.separate(racers, 5), /fixed steps/);
  assert.throws(() => pack.separate(null), /array/);
  assert.deepEqual(pack.config, {
    radius: 0.5,
    stiffness: 1,
    maxPush: Infinity,
    timestep: 1 / 60,
    passes: 4,
    axis: "s",
    lateral: "offset",
    speed: "speed",
    lateralSpeed: "latVel",
    radiusKey: "radius",
    movableKey: "movable",
    groupKey: "owner",
  });
});

test("overflowing arithmetic is rejected before a finish corrupts the ledger", () => {
  const race = createRace({ course: { length: 1e308, closed: false } });
  race.add("a", { distance: -1e308 });
  const before = race.get("a");
  assert.throws(() => race.update("a", { distance: 1e308, time: 1 }), /finite/);
  assert.deepEqual(race.get("a"), before);
  assert.throws(() => raceProgress({ length: Number.MIN_VALUE, closed: true }, 100), /finite/);
});
