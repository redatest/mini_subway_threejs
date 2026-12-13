import fs from 'node:fs';
import path from 'node:path';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const root = process.cwd();
const project = readJson(path.join(root, 'package.json'));
const settings = readJson(path.join(root, 'settings/v2/packages/project.json'));
const scenePath = path.join(root, 'assets/scenes/Main.scene');
const sceneMeta = readJson(path.join(root, 'assets/scenes/Main.scene.meta'));
const scriptPath = path.join(root, 'assets/scripts/GameBootstrap.ts');
const scriptMeta = readJson(path.join(root, 'assets/scripts/GameBootstrap.ts.meta'));
const scene = readJson(scenePath);
const source = fs.readFileSync(scriptPath, 'utf8');

function compressUuid(uuid) {
  const raw = uuid.replaceAll('-', '').toLowerCase();
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  if (raw.length !== 32) throw new Error('Invalid script UUID');
  let output = raw.slice(0, 5);
  for (let i = 5; i < 32; i += 3) {
    const a = Number.parseInt(raw[i], 16);
    const b = Number.parseInt(raw[i + 1], 16);
    const c = Number.parseInt(raw[i + 2], 16);
    output += alphabet[(a << 2) | (b >> 2)];
    output += alphabet[((b & 3) << 4) | c];
  }
  return output;
}

function checkReferences(value, count, location = 'scene') {
  if (!value || typeof value !== 'object') return;
  if (Object.hasOwn(value, '__id__')) {
    const id = value.__id__;
    if (!Number.isInteger(id) || id < 0 || id >= count) {
      throw new Error(`Invalid scene reference at ${location}: ${id}`);
    }
  }
  for (const [key, child] of Object.entries(value)) {
    checkReferences(child, count, `${location}.${key}`);
  }
}

if (project.creator?.version !== '3.8.6' || project.type !== '3d') {
  throw new Error('Project must target Cocos Creator 3.8.6 / 3D');
}
if (!Array.isArray(scene) || scene[0]?.__type__ !== 'cc.SceneAsset' || scene[1]?.__type__ !== 'cc.Scene') {
  throw new Error('Main.scene is not a valid serialized scene skeleton');
}
if (sceneMeta.uuid !== settings.general?.startScene || settings.general?.startScene !== settings.general?.defaultScene) {
  throw new Error('Main.scene is not configured as the project start scene');
}
if (sceneMeta.importer !== 'scene' || scriptMeta.importer !== 'typescript') {
  throw new Error('Cocos asset metadata is missing or invalid');
}
const componentType = compressUuid(scriptMeta.uuid);
if (!scene.some((item) => item?.__type__ === componentType)) {
  throw new Error('Main.scene does not reference GameBootstrap.ts component UUID');
}
if (!source.includes("@ccclass('GameBootstrap')") || !source.includes('canvas.cameraComponent = uiCamera')) {
  throw new Error('GameBootstrap component or HUD camera setup is missing');
}
checkReferences(scene, scene.length);

console.log('Cocos project validation passed');
console.log(`Creator: ${project.creator.version} | Scene objects: ${scene.length} | Script UUID: ${scriptMeta.uuid}`);
