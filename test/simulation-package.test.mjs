import test from "node:test";
import assert from "node:assert/strict";
import * as core from "@rb/arcade/simulation/core";
import { compareStops } from "../src/simulation/examples/trolley.mjs";

test("Arcade and standalone simulation use identical implementations", async () => {
  const standalone = await import("../src/simulation/index.js");
  const names = [];
  for (const entry of ["simulation", "behavior", "progress", "cycle", "replay"]) {
    const original = await import("@rb/arcade/" + entry);
    for (const [name, value] of Object.entries(original)) {
      names.push(name);
      assert.equal(core[name], value, name);
      assert.equal(standalone[name], value, name);
    }
  }
  assert.deepEqual(Object.keys(core).sort(), names.sort());
});

test("both trials share a prefix and stop independently across camera delays", () => {
  for (let delay = 0; delay <= 10; delay++) {
    const { delayed, predicted } = compareStops(delay);
    assert.equal(delayed.tick, 30 + delay);
    assert.equal(predicted.tick, 30);
    assert.equal(delayed.state.x, 250 + delay * 10);
    assert.equal(predicted.state.x, 250);
    assert.deepEqual(delayed.scores.errorCm, {value:delay * 10, pass:delay === 0});
    assert.deepEqual(predicted.scores.errorCm, {value:0, pass:true});
  }
  for (const value of [-1, 11, 0.5, NaN]) assert.throws(() => compareStops(value), RangeError);
});
