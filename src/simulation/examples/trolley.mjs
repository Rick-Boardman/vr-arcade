// Illustrative model in centimetres and seconds, with a fixed camera delay.
// Compare the same approach twice. No hardware or browser is involved.
import { createRun } from "../index.js";

const platform = 250;
const deceleration = 100;

export function compareStops(delay = 3) {
  if (!Number.isInteger(delay) || delay < 0 || delay > 10) {
    throw new RangeError("Camera delay must be 0 to 10 ticks");
  }
  const approach = createRun({
    scene: "trolley-" + delay, version: "1", hz: 10, every: 10,
    initial: { x: 0, speed: 100, braking: false, samples: [] },
    rules: { errorCm: { kind: "stop", field: "error", max: 5 } },
    step(state, compensate, { dt, emit }) {
      const { x, speed, samples } = state;
      samples.push(x);
      const reading = samples.length > delay ? samples.shift() : null;
      // Before braking, speed is constant over the delayed observation.
      const estimate = reading === null ? null : reading + (compensate ? speed * delay * dt : 0);
      const braking = state.braking ||
        (estimate !== null && estimate + speed ** 2 / (2 * deceleration) >= platform);
      const nextSpeed = braking ? Math.max(0, speed - deceleration * dt) : speed;
      const nextX = x + (speed + nextSpeed) * dt / 2;
      if (speed && !nextSpeed) emit("stop", { error: Math.abs(nextX - platform) });
      return { x: nextX, speed: nextSpeed, braking, samples };
    }
  });
  for (let i = 0; i < 10; i++) approach.advance(false);
  const predicted = approach.branch(approach.tick);
  function finish(run, compensate) {
    for (let i = 0; i < 40; i++) {
      if (run.advance(compensate).speed === 0) return run.review();
    }
    throw new Error("Trolley did not stop within the trial");
  }
  return { delayed: finish(approach, false), predicted: finish(predicted, true) };
}
