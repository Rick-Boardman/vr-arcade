// A circuit ribbon plus one marker, so the emulated-headset check can enter VR
// and confirm a nearer scene object takes the controller trigger.
import * as THREE from "three";
import {
  createSceneHudBootstrap,
  renderHudFrame,
  startAnimationLoop,
  wireSceneSelection,
} from "@rb/halo";
import { buildCourse, buildCourseSurface } from "@rb/arcade/course";

const canvas = document.getElementById("c");
const course = buildCourse({ seed: 7, kind: "circuit", halfWidth: 7 });
const surface = buildCourseSurface(course, { segmentCount: 48 });

const { renderer, scene, camera, hudSystem, navigation, controllers, getWorldControlsEnabled } = createSceneHudBootstrap({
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

// Distance decides the trigger. Without this, the HUD behind the marker takes it.
hudSystem.setXrSceneRayTest((origin, direction) => {
  const distance = Number(pickHitFromRay(origin, direction)?.distance);
  return Number.isFinite(distance) && distance >= 0 ? distance : null;
});

const page = {
  renderer,
  hudSystem,
  scene,
  camera,
  marker,
  selected: null,
  roadVertices: surface.geometry.getAttribute("position").count,
  placeMarkerInFront() {
    const origin = new THREE.Vector3();
    camera.getWorldPosition(origin);
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    const distance = Math.min(hudSystem.getXrFocusDistance({ from: origin }), 2.5);
    marker.position.copy(origin).addScaledVector(direction, distance);
    marker.position.y = origin.y;
  },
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

startAnimationLoop({
  renderer,
  THREE,
  maxDelta: 0.05,
  onFrame: ({ dt }) => {
    renderHudFrame({ renderer, scene, camera, dt, hudSystem, navigation });
  },
});
