# Arcade Grove

Generate seeded oak, elm and fir geometry and cutout textures with your Three.js instance. Install the standalone archive and import `@rb/arcade-grove`, or use `@rb/arcade/grove` in Arcade.

```js
import { branchGeometry, sprayTexture } from '@rb/arcade-grove';
import * as THREE from 'three';

const { bark, foliage } = branchGeometry(THREE, 'fir', 73);
const map = sprayTexture(THREE, true);
```

`@rb/arcade-grove` exports `branchGeometry(THREE, species, seed, detailed)` for oak, elm and fir. Cache its unit-height Y-up bark and foliage buffers. Use vertex colours, double-sided cutouts with `sprayTexture(THREE, species === "fir")` and alpha testing on foliage. Both functions use the caller’s Three.js instance. The caller owns materials and disposal.

Pass false for detailed to reduce foliage for distant trees. `stream(seed)` returns a repeatable pseudo-random number generator. No DOM or renderer is required. Dispose both geometries and the texture after their last use.
