import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {branchGeometry,sprayTexture} from "../src/grove.js";

test("trees have a flared base, branches and non-planar foliage at both distances",()=>{
  for(const species of ["oak","elm","fir"]){
    const detailed=branchGeometry(T,species,73);
    const far=branchGeometry(T,species,73,false);
    for(const tree of [detailed,far]){
      for(const g of Object.values(tree)){
        g.computeBoundingBox();
        assert.ok(g.attributes.normal.array.every(Number.isFinite));
        assert.equal(g.attributes.uv.count,g.attributes.position.count);
      }
      const bounds=tree.foliage.boundingBox;
      assert.ok(bounds.max.y>.94 && bounds.min.x<-.13 && bounds.max.z>.13);
      assert.ok(tree.bark.boundingBox.min.y<0);
    }
    assert.ok(far.foliage.attributes.position.count<detailed.foliage.attributes.position.count);
    assert.deepEqual(branchGeometry(T,species,73).bark.attributes.position.array,detailed.bark.attributes.position.array);
  }
  for(const fir of [true,false]){
    const map=sprayTexture(T,fir);
    const alpha=map.image.data.filter((_,i)=>i%4===3);
    assert.ok(alpha.includes(255)&&alpha.includes(0));
  }
});
