// Classify continuous surfaces once, before animation. Weld duplicated
// positions at UV seams without modifying the original vertex buffers.
function components(geometry, cutoff) {
  const p = geometry.attributes.position;
  const indices = geometry.index?.array;
  if (!(cutoff > 0)) throw new RangeError("Expected a positive leg cutoff");
  const parent = new Int32Array(p.count).fill(-1);
  const weld = new Map();
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) >= cutoff) continue;
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(",");
    parent[i] = weld.get(key) ?? i;
    weld.set(key, i);
  }
  for (let i = 0; i < (indices?.length ?? p.count); i++) {
    const j = i % 3 === 2 ? i - 2 : i + 1;
    const a = indices ? indices[i] : i, b = indices ? indices[j] : j;
    if (parent[a] !== -1 && parent[b] !== -1) parent[root(a)] = root(b);
  }
  const groups = new Map();
  for (let i = 0; i < p.count; i++) {
    if (parent[i] === -1) continue;
    const id = root(i);
    if (!groups.has(id)) groups.set(id, { x: 0, z: 0, min: cutoff, points: [] });
    const g = groups.get(id);
    g.points.push(i);
    g.x += p.getX(i);
    g.z += p.getZ(i);
    g.min = Math.min(g.min, p.getY(i));
  }
  return [...groups.values()];
}

// Two links in the sagittal plane. Positive angles move the ankle forward.
// The stance foot follows the ground, the returning foot clears it at mid-step.
export function solveStride(swing, lift, reach=.2, upper=.42, lower=.42, clearance=.095) {
  if (!(upper>0 && lower>0 && reach>=0 && clearance>=0)) throw new RangeError("Invalid limb dimensions");
  const forward=reach*swing;
  const down=Math.max(.001,Math.sqrt(Math.max(0,(upper+lower)**2-reach**2))-.003-clearance*Math.max(0,lift));
  const cosine=(forward**2+down**2-upper**2-lower**2)/(2*upper*lower);
  const knee=Math.acos(Math.max(-1,Math.min(1,cosine)));
  const hip=Math.atan2(forward,down)+Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
  return {hip,knee,shin:hip-knee};
}

// Keep each connected boot, trouser leg and lace on one side even across X=0.
// The cutoff must be below the crotch. Exclude hands dangling alongside the hips.
export function bipedSides(geometry, cutoff) {
  const p = geometry.attributes.position;
  const sides = new Int8Array(p.count);
  const legs = components(geometry, cutoff).filter(g => g.min < cutoff * .45);
  for (const group of legs) {
    const side = group.x < 0 ? -1 : 1;
    for (const i of group.points) sides[i] = side;
  }
  if (!sides.includes(-1) || !sides.includes(1)) throw new Error("[gait] Missing separate feet");
  return sides;
}

// Advance by travelled distance. Swing feet clear the ground between heel strikes.
export function walkCycle(pose, distance, dt, strideLength) {
  if (!(strideLength > 0)) throw new RangeError("Expected a positive stride");
  pose.phase = ((pose.phase ?? 0) + distance * 2 * Math.PI / strideLength) % (2 * Math.PI);
  const moving = distance > 1e-6;
  pose.amount = (pose.amount ?? 0) + (Number(moving) - (pose.amount ?? 0)) * (1 - Math.exp(-dt * 18));
  const lift = Math.cos(pose.phase);
  pose.swing = Math.sin(pose.phase) * pose.amount;
  pose.lift = lift * Math.abs(lift) * pose.amount;
  return pose;
}

export function legWeights(geometry, cutoff, { bound = false, tail = false } = {}) {
  const p = geometry.attributes.position;
  const legs = components(geometry, cutoff).filter(g => g.min < cutoff * .19);
  for (const g of legs) {
    g.x /= g.points.length;
    g.z /= g.points.length;
  }
  legs.sort((a,b) => a.z - b.z);
  if (tail) legs.shift();
  if (legs.length !== (bound ? 3 : 4)) throw new Error("[gait] Unexpected leg count: " + legs.length);
  const weights = new Float32Array(p.count);
  for (const [end, pair] of [legs.slice(0,-2), legs.slice(-2)].entries()) {
    pair.sort((a,b) => a.x - b.x);
    for (const [side, leg] of pair.entries()) {
      const phase = (end ? 1 : -1) * (bound || side ? 1 : -1);
      for (const i of leg.points) {
        const t = Math.max(0, (p.getY(i) / cutoff - .14) / .86);
        weights[i] = phase * (1 - t*t*(3 - 2*t));
      }
    }
  }
  return weights;
}
