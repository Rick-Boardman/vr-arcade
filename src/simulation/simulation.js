// Pure simulation primitives. Games own the rule definitions, units and persistence.
const quantity = value => {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Invalid quantity");
  return value;
};

/** Return a new stock record on fulfillment. Missing inputs never consume partial stock. */
export function exchange(stock, inputs, outputs = {}) {
  const next = { ...stock }, missing = {};
  for (const [key, cost] of Object.entries(inputs)) {
    const have = quantity(Object.hasOwn(stock, key) ? stock[key] : 0);
    if (quantity(cost) > have) Object.defineProperty(missing, key, { value: cost - have, enumerable: true });
    else Object.defineProperty(next, key, { value: have - cost, enumerable: true, configurable: true });
  }
  if (Object.keys(missing).length) return { ok: false, stock, missing };
  for (const [key, amount] of Object.entries(outputs)) {
    const value = quantity(quantity(Object.hasOwn(next, key) ? next[key] : 0) + quantity(amount));
    Object.defineProperty(next, key, { value, enumerable: true, configurable: true, writable: true });
  }
  return { ok: true, stock: { ...next }, missing };
}

/** Advance a periodic clock without dropping boundaries during fast forward. */
export function advanceClock(position, delta, period) {
  if (![position, delta, period].every(Number.isFinite) || period <= 0 || position < 0 || position >= period || delta < 0) {
    throw new RangeError("Invalid clock");
  }
  const total = position + delta;
  const cycles = quantity(Math.floor(total / period + 1e-12));
  return { cycles, position: Math.max(0, total - cycles * period) };
}

/** Rank shortages relative to target. Equal urgency preserves caller order. */
export function prioritizeNeeds(needs) {
  return Object.entries(needs).map(([id, [level, target]]) => {
    if (!Number.isFinite(level) || !Number.isFinite(target) || target <= 0) throw new RangeError("Invalid need");
    return { id, shortage: Math.max(0, target - level), urgency: 1 - level / target };
  }).filter(n => n.shortage > 0).sort((a, b) => b.urgency - a.urgency);
}

/** Time a repeatable route by distance. A jump can cross several gates in one frame. */
export function splitTimes(interval, limit = 1000) {
  if (!Number.isFinite(interval) || interval <= 0 || !quantity(limit)) throw new RangeError("Invalid gate spacing");
  const times = [];
  let distance = 0, time = 0;
  return (meters, seconds) => {
    if (!Number.isFinite(meters) || !Number.isFinite(seconds) || seconds < time) throw new RangeError("Invalid sample");
    while (times.length < limit && meters >= (times.length + 1) * interval) {
      const fraction = ((times.length + 1) * interval - distance) / (meters - distance);
      times.push(time + fraction * (seconds - time));
    }
    distance = meters; time = seconds;
    return times.slice();
  };
}
