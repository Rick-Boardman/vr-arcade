import test from "node:test";
import assert from "node:assert/strict";
import { legWeights } from "../src/gait.js";

test("one leg can straddle both axes and a UV seam without splitting its stride", () => {
  const points = [];
  for (const [x,z] of [[-.8,-1],[.8,-1],[-.8,1],[.02,.02]]) {
    const seam = [x+.03,0,z];
    points.push([x-.05,0,z-.04],seam,[x,.4,z],seam,[x+.06,0,z],[x,1,z]);
  }
  const position = { count: points.length, getX:i=>points[i][0], getY:i=>points[i][1], getZ:i=>points[i][2] };
  const w = legWeights({attributes:{position}}, .8);
  assert.equal(w[18], w[22]);
  assert.equal(w[18], w[0]);
  assert.equal(w[18], -w[6]);
  assert.equal(w[23], 0);
});
