// A circuit ribbon plus one marker, so the emulated-headset check can enter VR
// and confirm a nearer world mesh leaves the HUD panel on top and leaves the trigger with the panel.
import * as THREE from "three";
import {
  createSceneHudBootstrap,
  renderHudFrame,
  startAnimationLoop,
  wireSceneSelection,
} from "@rb/halo";
import { buildCourse, buildCourseSurface } from "@rb/arcade/course";
import { courseMap } from "@rb/arcade/world";
import { createRun } from "@rb/arcade/simulation/core";

const canvas = document.getElementById("c");
const course = buildCourse({ seed: 7, kind: "circuit", halfWidth: 7 });
const surface = buildCourseSurface(course, { segmentCount: 48 });

const { renderer, scene, camera, hudSystem, navigation, controllers, getWorldControlsEnabled } = createSceneHudBootstrap({
  profile: "spatial",
  THREE,
  canvas,
  configureScene: (worldScene) => {
    worldScene.background = new THREE.Color(0x10140c);
  },
  rigOptions: {
    desktopStartPos: new THREE.Vector3(0, 1.7, 8),
    pitchMode: "wrap",
  },
  buildWorld: ({ scene: worldScene }) => {
    worldScene.add(new THREE.HemisphereLight(0xdde8c8, 0x1c2414, 1));
    const road = new THREE.Mesh(
      surface.geometry,
      new THREE.MeshStandardMaterial({ color: 0x4a5340, roughness: 1 }),
    );
    road.name = "course-ribbon";
    worldScene.add(road);
    return [road];
  },
  hudOptions: {
    uiPreset: "minimal",
    visibleWindowKeys: ["xr", "help", "hotbar"],
  },
  isTyping: () => false,
});

const marker = new THREE.Mesh(
  new THREE.BoxGeometry(0.45, 0.45, 0.45),
  new THREE.MeshStandardMaterial({ color: 0xe2b84a }),
);
marker.name = "marker";
marker.userData.id = "marker";
marker.position.set(0, 1.5, 2);
scene.add(marker);

const raycaster = new THREE.Raycaster();
function pickHitFromRay(origin, direction) {
  raycaster.set(origin, direction);
  const hit = raycaster.intersectObject(marker, false)[0];
  if (!hit) return null;
  return { id: "marker", distance: hit.distance, point: hit.point };
}

const page = {
  renderer,
  hudSystem,
  scene,
  camera,
  marker,
  selected: null,
  roadVertices: surface.geometry.getAttribute("position").count,
};
globalThis.__arcadeCourse = page;

wireSceneSelection({
  THREE,
  renderer,
  camera,
  hudSystem,
  getWorldControlsEnabled,
  controllerRays: [controllers?.ray0, controllers?.ray1].filter(Boolean),
  pickFromClientPoint: () => null,
  pickHitFromRay,
  onSelect: (id) => {
    page.selected = id;
  },
});

const review = document.getElementById("review");
const time = document.getElementById("time");
const play = document.getElementById("play");
const score = document.getElementById("score");
const map = courseMap(course, {width:224, height:160});
const pen = document.getElementById("map").getContext("2d");
const original = createRun({
  scene:"course-7", version:"1", initial:0, hz:10, every:10,
  rules:{finish:{kind:"finish",min:1}},
  step(position, speed, {emit}) {
    const next = position + speed;
    if (next >= 200 && position < 200) emit("finish");
    return next;
  }
});
for (let i=0; i<100; i++) original.advance(2);
let run, player, running;
function pause() {
  running = false;
  play.textContent = "Play";
}
function load(runToShow, start) {
  pause();
  run = runToShow;
  time.max = run.tick;
  player = run.playback({start, present(position, tick) {
    time.value = tick;
    pen.clearRect(0,0,224,160);
    pen.strokeStyle = "#bed5ed";
    map.draw(pen, [{distance:0, color:"white", radius:6},
      {distance:course.length*position/200, color:"#fbab24", radius:4}]);
    const finished = run.review(tick).scores.finish.pass;
    score.textContent = (tick/10).toFixed(1)+" s · "+position/2+"%"+(finished ? " · Finished" : "");
    if (tick===run.tick) pause();
  }});
}
load(original,0);
time.oninput = () => { pause(); player.jump(time.valueAsNumber); };
play.onclick = () => {
  if (running) return pause();
  if (time.valueAsNumber===run.tick) player.jump(0);
  player.resume();
  running = true;
  play.textContent = "Pause";
};
document.getElementById("branch").onclick = () => {
  const tick = time.valueAsNumber;
  const fork = run.branch(tick);
  for (let remaining=200-fork.seek(tick); remaining>0; remaining--) fork.advance(1);
  load(fork,tick);
};
document.getElementById("original").onclick = () => load(original,0);
review.ontoggle = () => { if (!review.open) pause(); };

startAnimationLoop({
  renderer,
  THREE,
  maxDelta: 0.05,
  onFrame: ({ dt }) => {
    if (running) player.update(dt);
    renderHudFrame({ renderer, scene, camera, dt, hudSystem, navigation });
  },
});
