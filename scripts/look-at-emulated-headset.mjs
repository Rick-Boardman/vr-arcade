// Emulated headset: the course example's Enter VR opens an immersive-vr session,
// HUD materials test depth and write none, and a marker in front of the panels
// takes the trigger. Not a physical headset.
import assert from "node:assert/strict";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { installEmulatedHeadset, enterVr, exitVr, aimController, pullTrigger, clearShot } from "@rb/halo/testing/emulated-headset.mjs";
import { frames } from "@rb/halo/testing/hud-pointing.mjs";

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
  await page.goto(`${origin}/examples/course/`);
  await page.waitForFunction(() => globalThis.__arcadeCourse?.hudSystem, null, { timeout: 30000 });
  await frames(page, 8);
  const roadVertices = await page.evaluate(() => globalThis.__arcadeCourse.roadVertices);
  assert.ok(roadVertices > 6, `course ribbon vertices ${roadVertices}`);

  await enterVr(page, runtime);
  const presenting = await page.evaluate(() => {
    const { renderer, hudSystem } = globalThis.__arcadeCourse;
    return { three: renderer.xr.isPresenting, hud: hudSystem.hud.xr.presenting };
  });
  assert.equal(presenting.three && presenting.hud, true, JSON.stringify(presenting));
  await frames(page, 6);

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
  assert.ok(depth.count > 0 && depth.writes === 0 && depth.tests > 0, JSON.stringify(depth));

  await page.evaluate(() => globalThis.__arcadeCourse.placeMarkerInFront());
  await frames(page, 4);
  const point = await page.evaluate(async () => {
    const THREE = await import("three");
    const world = globalThis.__arcadeCourse.marker.getWorldPosition(new THREE.Vector3());
    return { x: world.x, y: world.y, z: world.z };
  });
  const shot = await clearShot(page, runtime, [{ id: "marker", world: [point.x, point.y, point.z] }]);
  assert.equal(shot?.id, "marker", JSON.stringify(shot));
  await aimController(page, runtime, shot.point);
  await pullTrigger(page);
  await frames(page, 4);
  assert.equal(await page.evaluate(() => globalThis.__arcadeCourse.selected), "marker");

  await exitVr(page, runtime);
  assert.equal(await page.evaluate(() => globalThis.__arcadeCourse.renderer.xr.isPresenting), false);
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS emulated headset: session, HUD depth, nearer marker takes the trigger");
} finally {
  await browser.close();
  server.close();
}
