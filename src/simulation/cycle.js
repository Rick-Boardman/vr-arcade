/**
 * Sample a repeating sequence of game phases and smooth abrupt changes in
 * playback speed or position. Each instance owns one reusable weights array.
 * The caller supplies the clock, phase names, and how to mix the results.
 */
export function createCycleBlend(count, { transition = 0.4, response = 0.5 } = {}) {
  if (!Number.isSafeInteger(count) || count < 2) throw new RangeError("Expected two or more phases");
  if (!(transition > 0 && transition <= 1)) throw new RangeError("Invalid transition fraction");
  if (!Number.isFinite(response) || response < 0) throw new RangeError("Invalid response time");
  const weights = new Float64Array(count);
  let initialized = false;
  return function sample(position, dt) {
    if (!Number.isFinite(position) || !Number.isFinite(dt) || dt < 0) throw new RangeError("Invalid cycle clock");
    const phase = Math.floor(position);
    const current = ((phase % count) + count) % count;
    const before = position - phase < 0.5;
    const next = (current + (before ? count - 1 : 1)) % count;
    const distance = before ? position - phase : 1 - (position - phase);
    const u = Math.max(0, 0.5 - distance / transition);
    const blend = u * u * (3 - 2 * u);
    const step = !initialized || !response ? 1 : -Math.expm1(-dt / response);
    for (let i = 0; i < count; i++) {
      const target = i === current ? 1 - blend : i === next ? blend : 0;
      weights[i] += (target - weights[i]) * step;
    }
    initialized = true;
    return weights;
  };
}
