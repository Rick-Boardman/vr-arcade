import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateGoals, seededLayer } from "../src/progress.js";
import { createChannels } from "../src/audio.js";

test("objectives unlock in order with one reward across saves", () => {
  const steps = [{id:"farm",done:s=>s.food>0},{id:"road",done:s=>s.road}];
  const a = evaluateGoals(steps, {food:0,road:true});
  assert.equal(a.next.id,"farm");
  const b = evaluateGoals(steps, {food:1,road:true}, a.claimed);
  assert.equal(b.awards.length,2);
  assert.equal(evaluateGoals(steps, {}, b.claimed).awards.length,0);
});

test("terrain round trip drops restored changes and rejects corrupt coordinates", () => {
  const generate = (i, seed) => (i + seed) % 4;
  const layer = seededLayer(10, 22, generate);
  layer.cells[3] = 9;
  const {seed,changes} = layer.snapshot();
  const loaded = seededLayer(10, seed, generate, changes);
  assert.deepEqual(loaded.cells,layer.cells);
  loaded.cells[3] = generate(3,seed);
  assert.deepEqual(loaded.snapshot().changes,[]);
  assert.throws(()=>seededLayer(10,seed,generate,[[10,1]]));
});

test("effects and music have independent levels", () => {
  const {music, effects} = createChannels({music:.3,effects:.6}, () => ({}));
  effects.setGain(.1);
  assert.equal(music.state.gain,.3);
  assert.equal(effects.state.gain,.1);
});
