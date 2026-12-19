import test from "node:test";
import assert from "node:assert/strict";
import * as grove from "@rb/arcade/grove";
import * as trees from "../src/grove/index.js";
import * as racing from "@rb/arcade/racing";
import * as races from "../src/racing/index.js";

for (const [entry, standalone, names] of [
  [grove, trees, ["branchGeometry", "sprayTexture", "stream"]],
  [racing, races, ["courseGap", "createPackSeparation", "createRace", "raceProgress"]]
]) {
  test("Arcade shares standalone exports including " + names[0], () => {
    assert.deepEqual(Object.keys(standalone).sort(), names);
    assert.deepEqual(Object.keys(entry).sort(), names);
    for (const name of names) assert.equal(entry[name], standalone[name]);
  });
}
