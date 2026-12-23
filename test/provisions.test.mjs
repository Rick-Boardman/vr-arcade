import test from "node:test";
import assert from "node:assert/strict";
import { planRations } from "@rb/arcade/systems/provisions";
import { planRations as shortPath } from "@rb/arcade/provisions";

test("harvest feeds residents before reserves and plans never spend stock", () => {
  assert.equal(shortPath, planRations);
  const state = Object.freeze({stock: 1, reserve: 2, demand: 4});
  assert.deepEqual(planRations(state), {eaten:1, drawn:2, remaining:0, reserveLeft:0, shortfall:1});
  assert.deepEqual(planRations({...state, harvest:4}), {eaten:4, drawn:0, remaining:1, reserveLeft:2, shortfall:0});
  assert.equal(planRations({...state, harvest:2}).drawn, 1);
  for (const stock of [-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => planRations({...state, stock}), RangeError);
  }
});
