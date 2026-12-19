// Race meters increase toward the finish, independently of course travel direction.
// Pack separation resolves circles in that frame. Projection, motion integration,
// clocks, network authority and scoring stay with the game.
function finite(value, name) {
  if (!Number.isFinite(value)) throw new TypeError(`arcade/racing: ${name} must be finite`);
  return value;
}

function geometry(course) {
  if (!course || course.disposed) throw new Error("arcade/racing: course missing or disposed");
  if (!(finite(course.length, "course.length") > 0) || typeof course.closed !== "boolean") {
    throw new RangeError("arcade/racing: course needs positive length and boolean closed");
  }
  return { length: course.length, closed: course.closed };
}

function modulo(value, length) {
  const remainder = value % length;
  return remainder < 0 ? remainder + length : remainder === 0 ? 0 : remainder;
}

function rules(course, { laps = 1, direction = 1, start } = {}) {
  const { length, closed } = geometry(course);
  if (direction !== 1 && direction !== -1) throw new RangeError("arcade/racing: direction must be 1 or -1");
  if (!Number.isSafeInteger(laps) || laps < 1 || (!closed && laps !== 1)) {
    throw new RangeError("arcade/racing: laps must be a positive safe integer; open courses use 1");
  }
  start ??= closed || direction === 1 ? 0 : length;
  finite(start, "start");
  if (start < 0 || start > length) throw new RangeError("arcade/racing: start outside course");
  const total = closed ? length * laps : direction === 1 ? length - start : start;
  if (!(finite(total, "total distance") > 0)) throw new RangeError("arcade/racing: finish must be beyond start");
  return { length, closed, laps, direction, start, total };
}

function progress(config, distance) {
  finite(distance, "distance");
  const { length, closed, direction, start, total } = config;
  const station = finite(start + direction * distance, "station");
  const completedLaps = finite(closed ? Math.floor(distance / length) : distance >= total ? 1 : 0, "completed laps");
  return {
    distance,
    s: closed ? modulo(station, length) : Math.max(0, Math.min(length, station)),
    completedLaps,
    lapDistance: closed ? modulo(distance, length) : Math.max(0, Math.min(total, distance)),
    fraction: Math.max(0, Math.min(1, distance / total)),
    finished: distance >= total,
    total,
  };
}

/** Pure progress from signed, unwrapped race meters. Negative meters undo laps. */
export function raceProgress(course, distance, options) {
  return progress(rules(course, options), distance);
}

/** Physical along-course separation, ignoring laps; useful independently of race rank. */
export function courseGap(course, firstS, secondS) {
  const { length, closed } = geometry(course);
  finite(firstS, "firstS");
  finite(secondS, "secondS");
  const normalize = closed ? value => modulo(value, length) : value => Math.max(0, Math.min(length, value));
  const gap = Math.abs(normalize(firstS) - normalize(secondS));
  return closed ? Math.min(gap, length - gap) : gap;
}

function identifier(id) {
  if (typeof id !== "string" || !id.length) throw new TypeError("arcade/racing: id must be a nonempty string");
}

function timestamp(time) {
  if (finite(time, "time") < 0) throw new RangeError("arcade/racing: time must be nonnegative");
}

/** Game-driven race ledger. All times share the game's monotonic clock and units. */
export function createRace({ course, tieBreak = () => 0, ...options } = {}) {
  // Snapshot geometry: the race does not own or retain a course's render resources.
  const config = rules(course, options);
  if (typeof tieBreak !== "function") throw new TypeError("arcade/racing: tieBreak must be a function");
  const racers = new Map();

  function lookup(id) {
    identifier(id);
    const racer = racers.get(id);
    if (!racer) throw new Error(`arcade/racing: unknown racer ${id}`);
    return racer;
  }

  function snapshot(racer) {
    return { id: racer.id, ...progress(config, racer.distance), time: racer.time, finishTime: racer.finishTime };
  }

  function compare(a, b) {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    const primary = a.finished ? a.finishTime - b.finishTime : b.distance - a.distance;
    if (primary !== 0) return primary;
    const tie = finite(tieBreak({ ...a }, { ...b }), "tieBreak result");
    return tie || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  function update(id, { distance, time }) {
    const racer = lookup(id);
    finite(distance, "distance");
    timestamp(time);
    if (time < racer.time) throw new RangeError("arcade/racing: time moved backwards");
    // Validate the whole sample before changing any ledger state.
    progress(config, distance);
    if (racer.finishTime !== null) return snapshot(racer);
    if (distance >= config.total) {
      const remaining = finite(config.total - racer.distance, "remaining distance");
      const movement = finite(distance - racer.distance, "sample movement");
      const ratio = remaining / movement;
      racer.finishTime = racer.time + (time - racer.time) * ratio;
      racer.distance = config.total;
      racer.time = racer.finishTime;
    } else {
      racer.distance = distance;
      racer.time = time;
    }
    return snapshot(racer);
  }

  return {
    add(id, { distance = 0, time = 0 } = {}) {
      identifier(id);
      if (racers.has(id)) throw new Error(`arcade/racing: duplicate racer ${id}`);
      timestamp(time);
      progress(config, distance);
      if (distance >= config.total) throw new RangeError("arcade/racing: add racers before the finish");
      const racer = { id, distance, time, finishTime: null };
      racers.set(id, racer);
      return snapshot(racer);
    },
    update,
    advance(id, { delta, time }) {
      const racer = lookup(id);
      return update(id, { distance: racer.distance + finite(delta, "delta"), time });
    },
    get(id) { return snapshot(lookup(id)); },
    // Positive means first is ahead. Unlike courseGap, this includes whole laps.
    gap(firstId, secondId) { return lookup(firstId).distance - lookup(secondId).distance; },
    standings() {
      const ordered = [...racers.values()].map(snapshot).sort(compare);
      const leader = ordered[0]?.distance ?? 0;
      return ordered.map((racer, index) => ({ ...racer, rank: index + 1, gapToLeader: leader - racer.distance }));
    },
    reset() { racers.clear(); },
  };
}

const MAX_PACK_STEPS = 240;
const MAX_PACK_PASSES = 32;
const CONTACT_EPSILON = 1e-6;

function fieldKey(value, name) {
  if (typeof value !== "string" || !value.length) throw new TypeError(`arcade/racing: ${name} must be a nonempty string`);
  return value;
}

function component(body, key) {
  const value = body[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`arcade/racing: ${key} must be a finite number`);
  }
  return value;
}

function rate(body, key) {
  const value = body[key];
  if (value == null) return 0;
  return component(body, key);
}

/**
 * Circle separation in the course frame. Create once and call separate() from
 * the game's fixed step: the pair sweep allocates nothing and writes in place.
 */
export function createPackSeparation({
  radius = 0.5,
  stiffness = 1,
  maxPush = Infinity,
  timestep = 1 / 60,
  passes = 4,
  axis = "s",
  lateral = "offset",
  speed: speedKey = "speed",
  lateralSpeed: lateralSpeedKey = "latVel",
  radiusKey = "radius",
  movableKey = "movable",
  groupKey = "owner",
  onContact = null,
} = {}) {
  if (!Number.isFinite(radius) || !(radius > 0)) throw new RangeError("arcade/racing: radius must be positive");
  if (!Number.isFinite(stiffness) || !(stiffness > 0)) throw new RangeError("arcade/racing: stiffness must be positive");
  if (maxPush !== Infinity && (!Number.isFinite(maxPush) || !(maxPush > 0))) {
    throw new RangeError("arcade/racing: maxPush must be positive");
  }
  if (!Number.isFinite(timestep) || !(timestep > 0)) throw new RangeError("arcade/racing: timestep must be positive");
  if (!Number.isSafeInteger(passes) || passes < 1 || passes > MAX_PACK_PASSES) {
    throw new RangeError("arcade/racing: passes must be an integer from 1 to 32");
  }
  axis = fieldKey(axis, "axis");
  lateral = fieldKey(lateral, "lateral");
  speedKey = fieldKey(speedKey, "speed");
  lateralSpeedKey = fieldKey(lateralSpeedKey, "lateralSpeed");
  radiusKey = fieldKey(radiusKey, "radiusKey");
  movableKey = fieldKey(movableKey, "movableKey");
  groupKey = fieldKey(groupKey, "groupKey");
  const keys = [axis, lateral, speedKey, lateralSpeedKey, radiusKey, movableKey, groupKey];
  if (new Set(keys).size !== keys.length) throw new RangeError("arcade/racing: pack fields must be distinct");
  if (onContact != null && typeof onContact !== "function") throw new TypeError("arcade/racing: onContact must be a function");

  const hard = stiffness >= 1;

  function bodyRadius(body) {
    const value = body[radiusKey];
    if (value == null) return radius;
    if (typeof value !== "number" || !Number.isFinite(value) || !(value > 0)) {
      throw new RangeError("arcade/racing: radius must be positive");
    }
    return value;
  }

  function validateBody(body) {
    if (body == null || typeof body !== "object") throw new TypeError("arcade/racing: racer must be an object");
    component(body, axis);
    component(body, lateral);
    rate(body, speedKey);
    rate(body, lateralSpeedKey);
    bodyRadius(body);
  }

  function addVelocity(body, along, across) {
    body[speedKey] = rate(body, speedKey) + along;
    body[lateralSpeedKey] = rate(body, lateralSpeedKey) + across;
  }

  function stopClosing(left, right, alongS, alongL, fraction) {
    const leftMoves = left[movableKey] !== false;
    const rightMoves = right[movableKey] !== false;
    if ((!leftMoves && !rightMoves) || !(fraction > 0)) return;
    const closing = (rate(right, speedKey) - rate(left, speedKey)) * alongS
      + (rate(right, lateralSpeedKey) - rate(left, lateralSpeedKey)) * alongL;
    if (closing >= 0) return;
    if (leftMoves && rightMoves) {
      const half = -closing * fraction / 2;
      addVelocity(left, -alongS * half, -alongL * half);
      addVelocity(right, alongS * half, alongL * half);
      return;
    }
    const cancel = closing * fraction;
    if (leftMoves) addVelocity(left, alongS * cancel, alongL * cancel);
    else addVelocity(right, -alongS * cancel, -alongL * cancel);
  }

  // Locals and in-place field writes only. Do not allocate here.
  function relax(bodies, count) {
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < count; i++) {
        const left = bodies[i];
        for (let j = i + 1; j < count; j++) {
          const right = bodies[j];
          const leftGroup = left[groupKey];
          if (leftGroup != null && leftGroup === right[groupKey]) continue;
          const leftS = left[axis];
          const leftL = left[lateral];
          const ds = right[axis] - leftS;
          const dl = right[lateral] - leftL;
          const dist = Math.hypot(ds, dl);
          const reach = bodyRadius(left) + bodyRadius(right);
          if (dist >= reach) continue;
          const full = reach - dist;
          const alongS = dist < CONTACT_EPSILON ? 1 : ds / dist;
          const alongL = dist < CONTACT_EPSILON ? 0 : dl / dist;
          const leftMoves = left[movableKey] !== false;
          const rightMoves = right[movableKey] !== false;
          const shareLeft = leftMoves && rightMoves ? 0.5 : leftMoves ? 1 : 0;
          const shareRight = leftMoves && rightMoves ? 0.5 : rightMoves ? 1 : 0;
          if (shareLeft === 0 && shareRight === 0) continue;
          const correction = hard ? full : stiffness * full;
          let moveLeft = correction * shareLeft;
          let moveRight = correction * shareRight;
          if (moveLeft > maxPush) moveLeft = maxPush;
          if (moveRight > maxPush) moveRight = maxPush;
          if (moveLeft > 0) {
            left[axis] = leftS - alongS * moveLeft;
            left[lateral] = leftL - alongL * moveLeft;
            if (onContact !== null) onContact(left);
          }
          if (moveRight > 0) {
            right[axis] = right[axis] + alongS * moveRight;
            right[lateral] = right[lateral] + alongL * moveRight;
            if (onContact !== null) onContact(right);
          }
          let fraction = (moveLeft + moveRight) / full;
          if (fraction > 1) fraction = 1;
          stopClosing(left, right, alongS, alongL, fraction);
        }
      }
    }
  }

  function separate(bodies, dt = timestep) {
    if (!Array.isArray(bodies)) throw new TypeError("arcade/racing: racers must be an array");
    if (!Number.isFinite(dt) || !(dt > 0)) throw new RangeError("arcade/racing: dt must be positive");
    const steps = Math.round(dt / timestep);
    if (!Number.isSafeInteger(steps) || steps < 1 || steps > MAX_PACK_STEPS) {
      throw new RangeError("arcade/racing: dt must cover 1 to 240 fixed steps");
    }
    const count = bodies.length;
    for (let index = 0; index < count; index++) validateBody(bodies[index]);
    for (let step = 0; step < steps; step++) relax(bodies, count);
    return bodies;
  }

  return {
    config: Object.freeze({
      radius, stiffness, maxPush, timestep, passes,
      axis, lateral, speed: speedKey, lateralSpeed: lateralSpeedKey,
      radiusKey, movableKey, groupKey,
    }),
    separate,
  };
}
