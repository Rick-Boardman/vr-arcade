// Game-authored steps double as contextual hints. Store only the claimed IDs.
export function evaluateGoals(steps, state, claimed = []) {
  const earned = new Set(claimed);
  const awards = [];
  let next = null;
  for (const step of steps) {
    if (earned.has(step.id)) continue;
    if (!step.done(state)) {
      next = step;
      break;
    }
    earned.add(step.id);
    awards.push(step);
  }
  return { claimed: [...earned], awards, next };
}

// Rebuild numeric world layers from a stable seed plus sparse overrides.
// The consumer versions its generator and owns serialization and migrations.
export function seededLayer(length, seed, generate, changes = []) {
  if (!Number.isSafeInteger(length) || length < 0 || !Number.isSafeInteger(seed)) {
    throw new RangeError("Invalid layer dimensions or seed");
  }
  const base = Array.from({ length }, (_, i) => generate(i, seed));
  const cells = base.slice();
  for (const [i, value] of changes) {
    if (!Number.isInteger(i) || i < 0 || i >= length || !Number.isFinite(value)) {
      throw new RangeError("Invalid layer override");
    }
    cells[i] = value;
  }
  return {
    cells,
    snapshot() {
      const changes = [];
      for (let i = 0; i < length; i++) {
        if (cells[i] !== base[i]) changes.push([i, cells[i]]);
      }
      return { seed, changes };
    },
  };
}
