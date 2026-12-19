import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

if (!process.env.npm_execpath) throw new Error("Run npm run pack:deliverable");
await mkdir("dist", { recursive: true });
for (const source of [".", "./src/simulation", "./src/audio", "./src/grove", "./src/racing"]) {
  const [packed] = JSON.parse(execFileSync(process.execPath, [
    process.env.npm_execpath, "pack", source, "--ignore-scripts", "--pack-destination", "dist", "--json"
  ], { encoding: "utf8" }));
  const file = "dist/" + packed.filename;
  const sha256 = createHash("sha256").update(await readFile(file)).digest("hex");
  const manifest = { name: packed.name, version: packed.version, sha256, files: packed.files.map(f => f.path) };
  await writeFile(file + ".json", JSON.stringify(manifest, null, 2) + "\n");
  console.log(file, packed.size, "bytes");
}

// Fold the example and its one runtime dependency into the same ES module.
// Refuse a changed import graph so a broken offline page cannot ship silently.
const source = "src/simulation/";
const replay = await readFile(source + "replay.js", "utf8");
const trial = await readFile(source + "examples/trolley.mjs", "utf8");
const html = await readFile(source + "examples/trolley.html", "utf8");
const entry = 'import { compareStops } from "./trolley.mjs";';
const dependency = 'import { createRun } from "../index.js";';
if (!html.includes(entry) || !trial.includes(dependency)) {
  throw new Error("arcade/pack: update the offline trolley entry points");
}
const script = trial.replace(dependency, () => replay);
if (/^\s*(?:import\b|export\s+(?:\*|\{[^}]*\})\s+from\b)|<\/script/im.test(script)) {
  throw new Error("arcade/pack: unexpected dependency in offline trolley");
}
await writeFile("dist/last-stop-cordova.html", html.replace(entry, () => script), "utf8");
