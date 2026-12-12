import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceClock, exchange, prioritizeNeeds, splitTimes } from "../src/simulation.js";
test("recipes consume stock atomically", () => {
  const bag = Object.freeze({ wheat: 2 });
  assert.equal(exchange(bag, { wheat: 2, water: 1 }).stock, bag);
  assert.deepEqual(exchange(bag, { wheat: 1 }, { flour: 1 }).stock, { wheat: 1, flour: 1 });
  assert.throws(() => exchange(bag, { wheat: -1 }));
});
test("long intervals and needs", () => {
  assert.deepEqual(advanceClock(23, 50, 24), { position: 1, cycles: 3 });
  assert.equal(prioritizeNeeds({ bread: [4, 5], water: [1, 4] })[0].id, "water");
});
test("split times interpolate missed gates and never award reverse crossings", () => {
  const sample = splitTimes(10, 3);
  assert.deepEqual(sample(25, 5), [2, 4]);
  sample(20, 6);
  assert.deepEqual(sample(40, 10), [2, 4, 8]);
});
