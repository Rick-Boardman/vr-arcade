// Emulated headset: the course example's Enter VR opens an immersive-vr session.
// A world mesh nearer than a HUD panel leaves the panel's pixel in place, HUD
// materials have depthTest false, and a ray that hits the panel takes the trigger.
// Not a physical headset.
import assert from "node:assert/strict";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { installEmulatedHeadset, enterVr, exitVr, hudWindowPoint, aimController, pullTrigger, headsetColorAt } from "@rb/halo/testing/emulated-headset.mjs";
import { frames, hudRowPoint } from "@rb/halo/testing/hud-pointing.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
};
const runtime = "globalThis.__arcadeCourse";

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  let filePath = path.join(root, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(root)) {
    response.writeHead(403).end("outside the repo");
    return;
  }
  try {
    if ((await stat(filePath)).isDirectory()) filePath = path.join(filePath, "index.html");
  } catch {
    response.writeHead(404).end("not found");
    return;
  }
  response.writeHead(200, { "content-type": TYPES[path.extname(filePath)] ?? "application/octet-stream" });
  createReadStream(filePath).pipe(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await installEmulatedHeadset(context, { from: root });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if ((message.type() === "error" || message.type() === "warning") && !/GL Driver Message/.test(message.text())) {
    errors.push(`${message.type()}: ${message.text()}`);
  }
});

try {
  assert.match((await fetch(origin + "/scripts/look-at-emulated-headset.mjs")).headers.get("content-type"), /javascript/);
  await page.goto(`${origin}/src/simulation/examples/trolley.html`);
  assert.equal(await page.textContent("#raw"), "30 cm past stop");
  await page.locator("#delay").press("Home");
  assert.equal(await page.textContent("#raw"), "On target");
  await page.locator("#delay").press("End");
  assert.equal(await page.textContent("#raw"), "100 cm past stop");
  assert.equal(await page.textContent("#adjusted"), "On target");
  console.log("PASS trolley: branch comparison and keyboard delay adjustment");
  await page.goto(`${origin}/examples/course/`);
  await page.waitForFunction(() => globalThis.__arcadeCourse?.hudSystem, null, { timeout: 30000 });
  await frames(page, 8);
  const roadVertices = await page.evaluate(() => globalThis.__arcadeCourse.roadVertices);
  assert.ok(roadVertices > 6, `course ribbon vertices ${roadVertices}`);
  await page.click("#review summary");
  await page.fill("#time", "40");
  await page.click("#branch");
  assert.equal(await page.getAttribute("#time","max"), "160");
  await page.fill("#time","160");
  assert.match(await page.textContent("#score"), /Finished/);
  await page.click("#original");
  assert.equal(await page.getAttribute("#time","max"), "100");
  await page.click("#review summary");

  // A pressable panel, so a trigger on it is visible even when a world mesh is nearer.
  await page.evaluate(() => {
    const { hudSystem } = globalThis.__arcadeCourse;
    globalThis.__pressedRows = [];
    hudSystem.createWindow("panel", { title: "Panel", x: 486, y: 16, w: 310, h: 220, scrollable: false });
    hudSystem.setWindowLines("panel", [1, 2, 3].map((n) => ({
      text: `Row ${n}`,
      onClick: () => globalThis.__pressedRows.push(n),
    })));
  });
  await frames(page, 6);

  await enterVr(page, runtime);
  const presenting = await page.evaluate(() => {
    const { renderer, hudSystem } = globalThis.__arcadeCourse;
    return { three: renderer.xr.isPresenting, hud: hudSystem.hud.xr.presenting };
  });
  assert.equal(presenting.three && presenting.hud, true, JSON.stringify(presenting));
  await frames(page, 6);

  const row = await hudRowPoint(page, runtime, "panel", /^Row 2$/);
  assert.equal(row.found, true, JSON.stringify(row.rows));
  const at = await hudWindowPoint(page, runtime, "panel", { u: row.u, v: row.v });
  assert.equal(at.onWindow, true, JSON.stringify(at));
  await aimController(page, runtime, at, { from: { x: 0.2, y: 1.45, z: -0.1 } });

  const between = await page.evaluate(async (point) => {
    const THREE = await import("three");
    const { renderer, hudSystem, marker, scene } = globalThis.__arcadeCourse;
    const P = new THREE.Vector3(point.x, point.y, point.z);
    const cam = renderer.xr.getCamera();
    const eye = cam.isArrayCamera ? cam.cameras[0] : cam;
    const H = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld);
    const controller = renderer.xr.getController(1);
    const C = controller.getWorldPosition(new THREE.Vector3());
    marker.geometry.dispose();
    marker.geometry = new THREE.PlaneGeometry(1.8, 1.8);
    marker.material.dispose();
    marker.material = new THREE.MeshBasicMaterial({
      color: 0xff00ff,
      toneMapped: false,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: true,
    });
    marker.frustumCulled = false;
    const place = (origin) => {
      const dir = P.clone().sub(origin);
      const dist = dir.length();
      dir.multiplyScalar(1 / dist);
      marker.position.copy(origin).addScaledVector(dir, Math.min(0.65, dist * 0.3));
      marker.lookAt(origin);
      marker.updateMatrixWorld(true);
    };
    place(H);
    scene.add(marker);
    const raycaster = new THREE.Raycaster();
    const along = (origin) => {
      const direction = P.clone().sub(origin).normalize();
      raycaster.set(origin, direction);
      const hit = raycaster.intersectObject(marker, false)[0];
      return { hit: hit?.distance ?? null, panel: origin.distanceTo(P) };
    };
    let eyeRay = along(H);
    let hand = along(C);
    if (!(hand.hit != null && hand.hit + 0.02 < hand.panel)) {
      marker.scale.set(2.2, 2.2, 1);
      place(C);
      eyeRay = along(H);
      hand = along(C);
    }
    // Accepted, and ignored: a reported nearer hit does not take the panel's ray.
    hudSystem.setXrSceneRayTest((origin, direction) => {
      raycaster.set(origin, direction);
      const hit = raycaster.intersectObject(marker, false)[0];
      return hit ? hit.distance : null;
    });
    const blocks = (ray) => ray.hit != null && ray.hit + 0.02 < ray.panel;
    return {
      blocksEye: blocks(eyeRay),
      blocksController: blocks(hand),
      eyeHit: eyeRay.hit,
      eyePanel: eyeRay.panel,
      handHit: hand.hit,
      handPanel: hand.panel,
    };
  }, at);
  assert.equal(between.blocksEye && between.blocksController, true, JSON.stringify(between));

  const covered = await headsetColorAt(page, runtime, at);
  const magenta = (c) => c.r > 200 && c.b > 200 && c.g < 80;
  await page.evaluate(() => { globalThis.__arcadeCourse.marker.visible = false; });
  const uncovered = await headsetColorAt(page, runtime, at);
  await page.evaluate(() => { globalThis.__arcadeCourse.marker.visible = true; });
  const close = (a, b) => Math.abs(a.r - b.r) < 16 && Math.abs(a.g - b.g) < 16 && Math.abs(a.b - b.b) < 16;
  assert.equal(!magenta(covered) && close(covered, uncovered), true, `covered ${JSON.stringify(covered)} uncovered ${JSON.stringify(uncovered)}`);

  const depth = await page.evaluate(() => {
    let count = 0;
    let writes = 0;
    let tests = 0;
    globalThis.__arcadeCourse.hudSystem.hud.root.traverse((object) => {
      const materials = Array.isArray(object.material) ? object.material : (object.material ? [object.material] : []);
      for (const material of materials) {
        count += 1;
        if (material.depthWrite) writes += 1;
        if (material.depthTest) tests += 1;
      }
    });
    return { count, writes, tests };
  });
  assert.ok(depth.count > 0 && depth.writes === 0 && depth.tests === 0, JSON.stringify(depth));

  await pullTrigger(page);
  await frames(page, 4);
  const pressed = await page.evaluate(() => globalThis.__pressedRows);
  assert.deepEqual(pressed, [2], JSON.stringify(pressed));
  assert.equal(await page.evaluate(() => globalThis.__arcadeCourse.selected), null);

  await exitVr(page, runtime);
  assert.equal(await page.evaluate(() => globalThis.__arcadeCourse.renderer.xr.isPresenting), false);
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS emulated headset: session, panel stays in front, panel takes the trigger");
} finally {
  await browser.close();
  server.close();
}
