// Fixed-step input journal. Only JSON data crosses the recording boundary.
function copy(value) {
  return JSON.parse(JSON.stringify(value, (_, item) => {
    if ((typeof item === "number" && !Number.isFinite(item)) ||
        ["function","undefined","symbol"].includes(typeof item) ||
        (item && typeof item === "object" && !Array.isArray(item) &&
          Object.getPrototypeOf(item) !== Object.prototype))
      throw new TypeError("arcade/replay: expected JSON data");
    return item;
  }));
}

function check(condition, message) {
  if (!condition) throw new Error("arcade/replay: " + message);
}

export function scoreEvents(events, rules) {
  return Object.fromEntries(Object.entries(rules).map(([name, {kind, field, min, max}]) => {
    check(typeof kind === "string" && kind && (min === undefined || Number.isFinite(min)) &&
      (max === undefined || Number.isFinite(max)) && !(min > max), "invalid rule " + name);
    let value = 0;
    for (const event of events) {
      if (event.kind !== kind) continue;
      const n = field === undefined ? 1 : event.data[field];
      check(Number.isFinite(n) && Number.isFinite(value + n), "invalid metric " + name);
      value += n;
    }
    return [name, {value, pass: !(value < min || value > max)}];
  }));
}

export function createRun({ scene, version, initial, step, hz = 60, every = 120, rules = {} }) {
  check(typeof scene === "string" && scene && typeof version === "string" && version &&
    typeof step === "function" && Number.isSafeInteger(hz) && hz > 0 &&
    Number.isSafeInteger(every) && every > 0, "invalid configuration");
  const config = copy({scene,version,initial,hz,every,rules});
  scoreEvents([],config.rules);
  const records = [], journal = [], checkpoints = [config.initial];
  let current = config.initial;

  function simulate(state, input, tick) {
    const events = [];
    const emit = (kind, data = {}) => {
      check(typeof kind === "string" && kind && data && typeof data === "object", "invalid event");
      events.push({tick,kind,data:copy(data)});
    };
    const next = copy(step(copy(state), copy(input), {tick, dt:1/hz, emit}));
    scoreEvents(events, config.rules);
    return {next, events};
  }

  function advance(input) {
    const tick = records.length + 1;
    const command = copy(input);
    const {next, events} = simulate(current, command, tick);
    records.push({input:command, events});
    for (const event of events) journal.push(event);
    current = next;
    if (tick % every === 0) checkpoints.push(current);
    return copy(current);
  }

  function seek(tick) {
    check(Number.isSafeInteger(tick) && tick >= 0 && tick <= records.length, "invalid tick");
    const start = Math.floor(tick / every);
    let state = checkpoints[start];
    for (let i = start * every; i < tick; i++) {
      const {next,events} = simulate(state, records[i].input, i+1);
      check(JSON.stringify(events) === JSON.stringify(records[i].events), "event divergence at " + (i+1));
      state = next;
    }
    return copy(state);
  }

  function review(tick = records.length) {
    const state = seek(tick);
    const events = journal.filter(e => e.tick <= tick);
    return {tick, state, events:copy(events), scores:scoreEvents(events,config.rules)};
  }

  function save() {
    return copy({format:1,config,records,checkpoints,final:current});
  }

  function branch(tick) {
    const state = seek(tick);
    return restoreRun(copy({format:1,config,records:records.slice(0,tick),
      checkpoints:checkpoints.slice(0,Math.floor(tick/every)+1), final:state}), {scene,version,step});
  }

  // Drive with the host's animation delta. The camera remains under viewer control.
  function playback({start = 0, speed = 1, present}) {
    check(Number.isFinite(speed) && speed > 0 && typeof present === "function", "invalid playback");
    let position = start, playing = true;
    const show = () => present(seek(Math.floor(position)), Math.floor(position));
    function jump(tick) {
      const state = seek(tick);
      position = tick;
      present(state,tick);
    }
    jump(start);
    return {
      jump,
      pause() { playing = false; },
      resume() { playing = true; },
      update(seconds) {
        check(Number.isFinite(seconds) && seconds >= 0, "invalid elapsed seconds");
        if (playing) {
          position = Math.min(records.length, position + seconds * speed * hz);
          show();
          if (position === records.length) playing = false;
        }
        return Math.floor(position);
      }
    };
  }
  return {advance,seek,review,save,branch,playback,get tick(){return records.length;}};
}

export function restoreRun(recording, {scene,version,step}) {
  const {format,config,records,checkpoints,final} = recording;
  check(format === 1 && config.scene === scene && config.version === version &&
    Array.isArray(records), "incompatible recording");
  const run = createRun({...config,step});
  for (const record of records) run.advance(record.input);
  const rebuilt = run.save();
  for (const [i,record] of records.entries()) {
    check(JSON.stringify(record.events) === JSON.stringify(rebuilt.records[i].events),
      "event divergence at " + (i+1));
  }
  check(JSON.stringify(checkpoints) === JSON.stringify(rebuilt.checkpoints) &&
    JSON.stringify(final) === JSON.stringify(rebuilt.final), "state divergence");
  return run;
}
