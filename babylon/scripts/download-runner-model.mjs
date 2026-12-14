import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const modelUrl = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r180/examples/models/gltf/RobotExpressive/RobotExpressive.glb";
const outputDir = fileURLToPath(new URL("../public/models/", import.meta.url));
const outputFile = join(outputDir, "RobotExpressive.glb");

await mkdir(outputDir, { recursive: true });
const response = await fetch(modelUrl);
if (!response.ok) {
  throw new Error(`Unable to download runner model: HTTP ${response.status}`);
}
const model = new Uint8Array(await response.arrayBuffer());
if (model.byteLength < 100_000) {
  throw new Error("Downloaded runner model is unexpectedly small.");
}
await writeFile(outputFile, model);
console.log(`Runner model ready: ${model.byteLength.toLocaleString()} bytes`);
