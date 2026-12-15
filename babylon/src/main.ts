import "./style.css";
import "@babylonjs/loaders/glTF";
import {
  Engine, Scene, Vector3, Color3, Color4, HemisphericLight, DirectionalLight,
  FreeCamera, MeshBuilder, StandardMaterial, PBRMaterial, TransformNode, Quaternion, DynamicTexture, Texture,
  ShadowGenerator, Mesh, AbstractMesh, Animation, AnimationGroup, SceneLoader, EasingFunction, CubicEase, PointLight, GlowLayer,
} from "@babylonjs/core";

const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas")!;
const isMobile = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, antialias: !isMobile, adaptToDeviceRatio: false, powerPreference: "high-performance" });
engine.setHardwareScalingLevel(isMobile ? 1.25 : 1.0);
engine.disableUniformBuffers = false;
const scene = new Scene(engine);
scene.clearColor = new Color4(0.035, 0.065, 0.105, 1);
scene.environmentIntensity = 0.8;
scene.fogMode = Scene.FOGMODE_EXP;
scene.fogColor = new Color3(0.035, 0.065, 0.105);
scene.fogDensity = 0.0032;
scene.imageProcessingConfiguration.toneMappingEnabled = true;
scene.imageProcessingConfiguration.exposure = 1.15;
scene.imageProcessingConfiguration.contrast = 1.18;

const camera = new FreeCamera("follow-camera", new Vector3(0, 5.0, 13.5), scene);
camera.setTarget(new Vector3(0, 1.45, -10));
camera.fov = 0.78;
camera.minZ = 0.1;
camera.maxZ = 220;
scene.activeCamera = camera;

const hemi = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
hemi.intensity = 0.72;
hemi.groundColor = new Color3(0.12, 0.16, 0.23);
const sun = new DirectionalLight("station-key", new Vector3(-0.35, -1, 0.5), scene);
sun.position = new Vector3(-12, 22, 12);
sun.intensity = 2.2;
const shadows = new ShadowGenerator(isMobile ? 1024 : 2048, sun);
shadows.useBlurExponentialShadowMap = !isMobile;
shadows.blurKernel = isMobile ? 8 : 16;
shadows.darkness = 0.22;

// Éclairage multi-sources et bloom doux : les surfaces métalliques et les néons
// prennent du volume sans imposer de post-traitement lourd sur mobile.
const glowLayer = new GlowLayer("station-bloom", scene, { blurKernelSize: isMobile ? 16 : 48 });
glowLayer.intensity = isMobile ? 0.38 : 0.58;
const stationLights: PointLight[] = [];
for (let i = 0; i < 7; i++) {
  const light = new PointLight("ceiling-light-" + i, new Vector3(0, 5.55, 8 - i * 17), scene);
  light.diffuse = new Color3(0.64, 0.82, 1);
  light.specular = new Color3(0.8, 0.9, 1);
  light.intensity = isMobile ? 0.42 : 0.62;
  light.range = 25;
  stationLights.push(light);
}

function pbr(name: string, color: Color3, metallic = 0, roughness = 0.7) {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = color; m.metallic = metallic; m.roughness = roughness;
  return m;
}

// Textures procédurales haute résolution : aucun téléchargement ni CDN requis.
// Les cartes de hauteur sont converties en normales pour donner un vrai relief PBR.
type SurfaceStyle = "asphalt" | "concrete" | "steel" | "rubber" | "paint" | "glass";
function applySurface(material: PBRMaterial, name: string, style: SurfaceStyle, repeatU: number, repeatV: number, bumpLevel = 0.28) {
  const size = isMobile ? 1024 : 2048;
  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = heightCanvas.height = size;
  const hctx = heightCanvas.getContext("2d", { willReadFrequently: true })!;
  const heightImage = hctx.createImageData(size, size);
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = colorCanvas.height = size;
  const cctx = colorCanvas.getContext("2d", { willReadFrequently: true })!;
  const colorImage = cctx.createImageData(size, size);
  const hash = (x: number, y: number) => {
    let n = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y ^ 0x85ebca6b, 0xc2b2ae35);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967295;
  };
  const coarse = (x: number, y: number) => hash(x >> 3, y >> 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = hash(x, y), broad = coarse(x, y);
      let grain = (n - 0.5) * 25 + (broad - 0.5) * 22;
      let relief = 105 + (n - 0.5) * 65 + (broad - 0.5) * 48;
      if (style === "asphalt") {
        const speck = n > 0.988 ? 34 : n < 0.018 ? -25 : 0;
        grain += speck; relief += speck * 1.8;
      } else if (style === "concrete") {
        const pores = n > 0.992 ? -42 : n < 0.012 ? 28 : 0;
        grain += pores; relief += pores * 1.4;
      } else if (style === "steel") {
        const brushed = (hash(x, y >> 2) - 0.5) * 24;
        grain += brushed; relief += brushed * 0.7;
      } else if (style === "rubber") {
        const rib = Math.sin(y * 0.22) * 7;
        grain += rib; relief += rib * 1.7;
      } else if (style === "paint") {
        const chip = n > 0.997 ? -55 : 0;
        grain += chip; relief += chip * 1.2;
      } else {
        const streak = Math.sin((x + y * 0.22) * 0.035) * 3;
        grain += streak; relief += streak * 0.4;
      }
      const value = Math.max(0, Math.min(255, 224 + grain));
      colorImage.data[i] = value;
      colorImage.data[i + 1] = value;
      colorImage.data[i + 2] = value;
      colorImage.data[i + 3] = 255;
      const hv = Math.max(0, Math.min(255, relief));
      heightImage.data[i] = hv; heightImage.data[i + 1] = hv;
      heightImage.data[i + 2] = hv; heightImage.data[i + 3] = 255;
    }
  }
  cctx.putImageData(colorImage, 0, 0);
  hctx.putImageData(heightImage, 0, 0);
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = normalCanvas.height = size;
  const nctx = normalCanvas.getContext("2d")!;
  const normalImage = nctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const left = heightImage.data[(y * size + ((x - 1 + size) % size)) * 4];
    const right = heightImage.data[(y * size + ((x + 1) % size)) * 4];
    const up = heightImage.data[((y - 1 + size) % size) * size * 4 + x * 4];
    const down = heightImage.data[((y + 1) % size) * size * 4 + x * 4];
    const nx = (left - right) * 0.018, ny = (up - down) * 0.018, nz = 1;
    const length = Math.hypot(nx, ny, nz);
    normalImage.data[i] = (nx / length * 0.5 + 0.5) * 255;
    normalImage.data[i + 1] = (ny / length * 0.5 + 0.5) * 255;
    normalImage.data[i + 2] = (nz / length * 0.5 + 0.5) * 255;
    normalImage.data[i + 3] = 255;
  }
  nctx.putImageData(normalImage, 0, 0);
  const colorTexture = new DynamicTexture(name + "-albedo", colorCanvas, scene, false, Texture.TRILINEAR_SAMPLINGMODE);
  const normalTexture = new DynamicTexture(name + "-normal", normalCanvas, scene, false, Texture.TRILINEAR_SAMPLINGMODE);
  for (const texture of [colorTexture, normalTexture]) {
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 16;
    texture.uScale = repeatU;
    texture.vScale = repeatV;
    texture.update(false);
  }
  material.albedoTexture = colorTexture;
  material.bumpTexture = normalTexture;
  material.bumpTexture.level = bumpLevel;

}
const mats = {
  floor: pbr("track asphalt", new Color3(0.075,0.105,0.15), 0.12, 0.82),
  concrete: pbr("warm concrete", new Color3(0.34,0.39,0.43), 0.05, 0.9),
  metal: pbr("brushed steel", new Color3(0.48,0.57,0.65), 0.82, 0.28),
  dark: pbr("rail dark", new Color3(0.025,0.04,0.065), 0.3, 0.55),
  yellow: pbr("safety yellow", new Color3(1,0.68,0.08), 0.18, 0.35),
  teal: pbr("station teal", new Color3(0.025,0.32,0.39), 0.25, 0.32),
  orange: pbr("runner jacket", new Color3(1,0.24,0.055), 0.05, 0.42),
  skin: pbr("skin", new Color3(0.76,0.48,0.3), 0, 0.65),
  pants: pbr("navy fabric", new Color3(0.035,0.08,0.16), 0, 0.82),
  white: pbr("porcelain", new Color3(0.82,0.88,0.92), 0.08, 0.28),
  glass: pbr("blue glass", new Color3(0.025,0.28,0.43), 0.55, 0.16),
  red: pbr("signal red", new Color3(0.8,0.045,0.035), 0.12, 0.42),
  gold: pbr("coin gold", new Color3(1,0.62,0.035), 0.82, 0.2),
  green: pbr("green accent", new Color3(0.02,0.65,0.42), 0.25, 0.3),
};

// Matériaux émissifs dédiés aux sources lumineuses et aux détails du métro.
const neonCyan = new StandardMaterial("neon cyan", scene);
neonCyan.emissiveColor = new Color3(0.08, 0.72, 1);
neonCyan.disableLighting = true;
const neonAmber = new StandardMaterial("neon amber", scene);
neonAmber.emissiveColor = new Color3(1, 0.42, 0.06);
neonAmber.disableLighting = true;
const headlampMaterial = new StandardMaterial("train LED headlamps", scene);
headlampMaterial.diffuseColor = new Color3(0.8, 0.95, 1);
headlampMaterial.emissiveColor = new Color3(0.75, 0.9, 1);
headlampMaterial.disableLighting = true;

function createWayfindingTexture() {
  const texture = new DynamicTexture("metro-wayfinding", { width: 512, height: 256 }, scene, false, Texture.TRILINEAR_SAMPLINGMODE);
  const ctx = texture.getContext();
  ctx.fillStyle = "#071a2a"; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#04b8e8"; ctx.fillRect(0, 0, 512, 15);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 38px Arial"; ctx.fillText("METRO  •  LIGNE 04", 28, 82);
  ctx.fillStyle = "#ffc247"; ctx.font = "bold 54px Arial"; ctx.fillText("QUAI  02", 28, 160);
  ctx.fillStyle = "#9bc8dc"; ctx.font = "22px Arial"; ctx.fillText("CENTRE  →  GARE", 30, 211);
  texture.update(false);
  const material = new StandardMaterial("wayfinding illuminated", scene);
  material.diffuseTexture = texture; material.emissiveTexture = texture;
  material.disableLighting = true;
  return material;
}
const wayfindingMaterial = createWayfindingTexture();

// Affectation des cartes de surface aux matériaux principaux de la station.
applySurface(mats.floor, "track-asphalt", "asphalt", 3, 34, 0.42);
applySurface(mats.concrete, "station-concrete", "concrete", 3, 3, 0.34);
applySurface(mats.metal, "brushed-metal", "steel", 2, 8, 0.2);
applySurface(mats.dark, "dark-rubber-metal", "rubber", 2, 12, 0.24);
applySurface(mats.yellow, "safety-paint", "paint", 1, 5, 0.12);
applySurface(mats.teal, "painted-teal", "paint", 2, 3, 0.16);
applySurface(mats.glass, "train-glass", "glass", 1, 1, 0.06);

const shadowCasters: AbstractMesh[] = [];
function box(name:string, pos:Vector3, size:Vector3, mat:PBRMaterial, parent?:TransformNode) {
  const m = MeshBuilder.CreateBox(name,{width:size.x,height:size.y,depth:size.z},scene);
  m.position.copyFrom(pos); m.material=mat; if(parent) m.parent=parent;
  m.receiveShadows = true; shadows.addShadowCaster(m); shadowCasters.push(m); return m;
}
function cyl(name:string,pos:Vector3,diameter:number,height:number,mat:PBRMaterial,parent?:TransformNode) {
  const m=MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:24},scene);
  m.position.copyFrom(pos);m.material=mat;if(parent)m.parent=parent;
  shadows.addShadowCaster(m);shadowCasters.push(m);return m;
}
function sphere(name:string,pos:Vector3,diameter:number,mat:PBRMaterial,parent?:TransformNode) {
  const m=MeshBuilder.CreateSphere(name,{diameter,segments:20},scene);
  m.position.copyFrom(pos);m.material=mat;if(parent)m.parent=parent;
  shadows.addShadowCaster(m);shadowCasters.push(m);return m;
}

// Long station corridor and three track beds.
box("track foundation",new Vector3(0,-0.48,-48),new Vector3(10,0.65,125),mats.floor);
box("left platform",new Vector3(-6.1,-0.12,-48),new Vector3(2.3,0.9,125),mats.concrete);
box("right platform",new Vector3(6.1,-0.12,-48),new Vector3(2.3,0.9,125),mats.concrete);
for (const x of [-4.9,4.9]) box("platform safety strip",new Vector3(x,0.36,-48),new Vector3(0.14,0.07,125),mats.yellow);
const laneX=[-2.25,0,2.25];
for(const x of laneX){
  box("rail bed",new Vector3(x,-0.08,-48),new Vector3(1.95,0.22,125),mats.dark);
  for(const dx of [-0.62,0.62]) box("steel rail",new Vector3(x+dx,0.12,-48),new Vector3(0.14,0.25,125),mats.metal);
  for(let z=-108;z<15;z+=2.25) box("wood sleeper",new Vector3(x,0.035,z),new Vector3(1.58,0.13,0.34),mats.concrete);
}
// Repeating architectural portals, ceiling panels, lights and signage.
for(let z=-100;z<18;z+=15){
  for(const x of [-7.55,7.55]) box("station column",new Vector3(x,3.1,z),new Vector3(0.55,6.2,0.65),mats.concrete);
  box("ceiling beam",new Vector3(0,6.25,z),new Vector3(15.6,0.42,0.75),mats.teal);
  const lamp=box("light panel",new Vector3(0,6.0,z+1.2),new Vector3(3.2,0.07,0.35),mats.white);
  lamp.material=neonCyan;
  box("ceiling neon left",new Vector3(-5.8,5.82,z+1.2),new Vector3(2.4,0.045,0.09),neonCyan);
  box("ceiling neon right",new Vector3(5.8,5.82,z+1.2),new Vector3(2.4,0.045,0.09),neonCyan);
  box("column LED left",new Vector3(-7.22,3.1,z+0.34),new Vector3(0.055,4.8,0.08),neonAmber);
  box("column LED right",new Vector3(7.22,3.1,z+0.34),new Vector3(0.055,4.8,0.08),neonAmber);
  const wayfinding=MeshBuilder.CreatePlane("station-wayfinding",{width:1.35,height:0.68},scene);
  wayfinding.position.set(-5.72,3.58,z+1.92); wayfinding.rotation.y=Math.PI/2; wayfinding.material=wayfindingMaterial;
  const wayfindingRight=wayfinding.clone("station-wayfinding");
  wayfindingRight.position.x=5.72; wayfindingRight.rotation.y=-Math.PI/2;
  box("platform bench",new Vector3(6.0,0.75,z+4),new Vector3(1.5,0.18,0.55),mats.dark);
  box("bench back",new Vector3(6.0,1.18,z+4.2),new Vector3(1.5,0.72,0.16),mats.teal);
  box("route sign",new Vector3(-6.0,3.55,z+2),new Vector3(1.65,0.85,0.16),mats.dark);
  box("route sign display",new Vector3(-6.0,3.58,z+1.9),new Vector3(1.25,0.42,0.05),mats.green);
}
// Decorative side walls with repeated inset panels.
for(const side of [-1,1]){
  box("station wall",new Vector3(side*8.45,2.7,-48),new Vector3(0.35,5.4,125),mats.dark);
  for(let z=-96;z<12;z+=8){
    box("wall inset",new Vector3(side*8.24,2.8,z),new Vector3(0.06,2.25,3.5),mats.teal);
  }
}

// Cache des éléments statiques recyclés : évite de parcourir toute la scène à chaque frame.
const scrollingSleepers = scene.meshes.filter(m => m.name === "wood sleeper");
const scrollingPortals = scene.meshes.filter(m => ["station column","ceiling beam","light panel","ceiling neon left","ceiling neon right","column LED left","column LED right","platform bench","bench back","route sign","route sign display","station-wayfinding"].includes(m.name));
const scrollingWallInsets = scene.meshes.filter(m => m.name === "wall inset");

// Stylized articulated runner.
const player=new TransformNode("runner-root",scene);
player.position.set(0,0,4.2);
const torso=box("jacket",new Vector3(0,1.23,0),new Vector3(0.72,0.92,0.43),mats.orange,player);
sphere("head",new Vector3(0,2.0,0),0.62,mats.skin,player);
sphere("hair",new Vector3(0,2.22,-0.06),0.65,mats.pants,player);
box("backpack",new Vector3(0,1.23,-0.32),new Vector3(0.58,0.68,0.25),mats.teal,player);
const limbs:TransformNode[]=[];
for(const side of [-1,1]){
  const leg=new TransformNode("leg",scene);leg.parent=player;leg.position.set(side*0.2,0.78,0);limbs.push(leg);
  box("trouser",new Vector3(0,-0.32,0),new Vector3(0.23,0.68,0.25),mats.pants,leg);
  box("sneaker",new Vector3(0,-0.68,0.11),new Vector3(0.34,0.18,0.46),mats.white,leg);
  const arm=new TransformNode("arm",scene);arm.parent=player;arm.position.set(side*0.48,1.52,0);limbs.push(arm);
  box("sleeve",new Vector3(0,-0.31,0),new Vector3(0.25,0.65,0.27),mats.orange,arm);
  sphere("hand",new Vector3(0,-0.68,0.02),0.22,mats.skin,arm);
}

 // Animated GLB runner. The procedural figure remains as a fallback if the asset cannot load.
const fallbackRunnerMeshes = player.getChildMeshes();
type RunnerState = "idle" | "run" | "jump" | "slide" | "hit" | "dead";
let runnerState: RunnerState = "idle";
let runnerModelReady = false;
let runnerClips: AnimationGroup[] = [];
let activeRunnerClip: AnimationGroup | null = null;
let runnerVisualRoot: TransformNode | null = null;
let runnerSlideClip: AnimationGroup | null = null;
let runnerSlideBoneCount = 0;
const runnerClipFor: Record<RunnerState, string[]> = {
  idle: ["Idle"], run: ["Running", "Run"], jump: ["Jump"],
  slide: [], hit: ["No", "Punch"], dead: ["Death"],
};
function setRunnerState(next: RunnerState) {
  runnerState = next;
  if (!runnerModelReady) return;
  if (next === "slide") {
    activeRunnerClip?.stop();
    activeRunnerClip = null;
    if (runnerSlideClip) {
      runnerSlideClip.stop();
      runnerSlideClip.reset();
      runnerSlideClip.start(false, 1);
    }
    return;
  }
  runnerSlideClip?.stop();
  const names = runnerClipFor[next].map(v => v.toLowerCase());
  const clip = runnerClips.find(g => names.includes(g.name.toLowerCase()))
    ?? (next === "hit" ? runnerClips.find(g => g.name.toLowerCase().includes("punch")) : null)
    ?? runnerClips.find(g => g.name.toLowerCase() === "running" || g.name.toLowerCase() === "run");
  if (!clip || clip === activeRunnerClip) return;
  activeRunnerClip?.stop();
  clip.reset();
  clip.start(next === "idle" || next === "run", 1);
  activeRunnerClip = clip;
}
async function loadRunnerModel() {
  try {
    const imported = await SceneLoader.ImportMeshAsync(
      "",
      new URL("models/", document.baseURI).href,
      "RobotExpressive.glb",
      scene
    );
    const modelRoot = imported.transformNodes.find(n => n.name === "__root__") ?? imported.meshes.find(m => m.name === "__root__") ?? imported.meshes.find(m => !m.parent) ?? imported.meshes[0];
    if (!modelRoot) throw new Error("Le GLB ne contient aucune racine de modèle.");
    modelRoot.parent = player;
    modelRoot.position.set(0, 0, 0);
    modelRoot.rotation.y = Math.PI;
    modelRoot.scaling.setAll(0.585);
    runnerVisualRoot = modelRoot;
    for (const mesh of imported.meshes) {
      if (mesh !== modelRoot) {
        mesh.receiveShadows = true;
        if (mesh instanceof Mesh) shadows.addShadowCaster(mesh);
      }
    }
    runnerClips = imported.animationGroups;
    // Construire un vrai clip articulé de glissade sur le squelette du robot.
    // Les os sont détectés par convention de nom pour rester tolérant au format GLB.
    const rigNodes = imported.skeletons.flatMap(sk => sk.bones.map(bone => ({
      name: bone.name.toLowerCase().replace(/[^a-z0-9]/g, ""),
      node: bone.getTransformNode(),
    }))).filter(entry => entry.node !== null) as {name:string;node:TransformNode}[];
    const usedNodes = new Set<TransformNode>();
    const slideGroup = new AnimationGroup("RobotExpressive-Slide", scene);
    const addBonePose = (pattern:RegExp, angle:number, role:string) => {
      const entry = rigNodes.find(item => pattern.test(item.name) && !usedNodes.has(item.node));
      if (!entry) return;
      usedNodes.add(entry.node);
      const node = entry.node;
      if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.FromEulerVector(node.rotation);
      const rest = node.rotationQuaternion.clone();
      const target = rest.multiply(Quaternion.RotationAxis(Vector3.Right(), angle));
      const animation = new Animation("slide-"+role, "rotationQuaternion", 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CONSTANT);
      animation.setKeys([
        {frame:0,value:rest},
        {frame:6,value:target},
        {frame:20,value:target},
        {frame:28,value:rest},
      ]);
      slideGroup.addTargetedAnimation(animation,node);
      runnerSlideBoneCount++;
    };
    addBonePose(/^(mixamorig)?hips$|pelvis/, -0.22, "pelvis");
    addBonePose(/spine1$|spine$|chest/, -0.48, "spine");
    addBonePose(/leftupleg$|rightupleg$|leftthigh$|rightthigh$/, 0.92, "thigh");
    addBonePose(/leftleg$|rightleg$|leftcalf$|rightcalf$/, -1.12, "knee");
    addBonePose(/leftarm$|rightarm$/, 0.62, "arm");
    addBonePose(/leftforearm$|rightforearm$/, 0.34, "forearm");
    if (runnerSlideBoneCount > 0) runnerSlideClip = slideGroup;
    else slideGroup.dispose();
    runnerModelReady = true;
    for (const mesh of fallbackRunnerMeshes) mesh.dispose(false, true);
    setRunnerState(runnerState);
    console.info("Runner GLB chargé", runnerClips.map(g => g.name));
  } catch (error) {
    console.warn("Chargement du personnage 3D impossible, conservation du modèle de secours.", error);
  }
}
void loadRunnerModel();
const coins:Mesh[]=[];
type Hazard={mesh:Mesh;kind:"crate"|"barrier"|"cone"|"turnstile"|"train";lane:number};
const hazards:Hazard[]=[];
function coin(lane:number,z:number,height=1.45){
  const c=MeshBuilder.CreateTorus("gold coin",{diameter:0.78,thickness:0.16,tessellation:28},scene);
  c.position.set(laneX[lane],height,z);c.rotation.x=Math.PI/2;c.material=mats.gold;
  const star=MeshBuilder.CreateCylinder("coin center",{diameter:0.28,height:0.06,tessellation:6},scene);
  star.parent=c;star.rotation.x=Math.PI/2;star.material=mats.yellow;
  coins.push(c);
}
function hazard(lane:number,kind:Hazard["kind"],z=-76){
  const x=laneX[lane];let h:Mesh;
  if(kind==="crate"){
    h=box("maintenance crate",new Vector3(x,0.85,z),new Vector3(1.45,1.7,1.35),mats.red);
    box("crate stripe",new Vector3(0,0,0.69),new Vector3(1.05,0.12,0.04),mats.yellow,h as unknown as TransformNode);
  }else if(kind==="barrier"){
    h=box("overhead barrier",new Vector3(x,1.82,z),new Vector3(1.8,0.32,0.85),mats.yellow);
    box("barrier leg",new Vector3(-0.72,-0.78,0),new Vector3(0.13,1.55,0.13),mats.red,h as unknown as TransformNode);
    box("barrier leg",new Vector3(0.72,-0.78,0),new Vector3(0.13,1.55,0.13),mats.red,h as unknown as TransformNode);
  }else if(kind==="cone"){
    h=MeshBuilder.CreateCylinder("warning cone",{diameterTop:0.06,diameterBottom:0.9,height:1.15,tessellation:16},scene);
    h.position.set(x,0.58,z);h.material=mats.orange;h.receiveShadows=true;shadows.addShadowCaster(h);
    const band=box("cone reflective band",new Vector3(0,0.12,0),new Vector3(0.53,0.12,0.53),mats.white,h as unknown as TransformNode);
  }else if(kind==="turnstile"){
    h=box("station turnstile",new Vector3(x,0.78,z),new Vector3(1.5,1.55,0.82),mats.dark);
    box("turnstile top",new Vector3(0,0.82,0),new Vector3(1.62,0.12,0.9),mats.metal,h as unknown as TransformNode);
    cyl("turnstile hub",new Vector3(0,0.12,0.46),0.25,0.28,mats.yellow,h as unknown as TransformNode);
    box("turnstile arm",new Vector3(0,0.1,0.86),new Vector3(1.25,0.1,0.1),mats.white,h as unknown as TransformNode);
  }else{
    h=box("metro train",new Vector3(x,1.95,z),new Vector3(2.05,3.9,10.5),mats.teal);
    box("train windshield",new Vector3(0,0.55,5.28),new Vector3(1.55,1.0,0.08),mats.glass,h as unknown as TransformNode);
    box("train destination",new Vector3(0,1.42,5.3),new Vector3(0.9,0.24,0.06),mats.yellow,h as unknown as TransformNode);
    box("train bumper",new Vector3(0,-1.65,5.28),new Vector3(1.8,0.22,0.12),mats.white,h as unknown as TransformNode);
    for (const side of [-1,1]) {
      for (let wz=-3.5;wz<=2.5;wz+=2) box("train side window",new Vector3(side*1.04,0.75,wz),new Vector3(0.035,0.82,1.15),mats.glass,h as unknown as TransformNode);
      box("train side stripe",new Vector3(side*1.04,-0.35,0),new Vector3(0.04,0.16,9.2),mats.yellow,h as unknown as TransformNode);
    }
    for (const hx of [-0.62,0.62]) {
      sphere("train headlight",new Vector3(hx,-1.25,5.32),0.24,headlampMaterial as unknown as PBRMaterial,h as unknown as TransformNode);
      cyl("train headlight bezel",new Vector3(hx,-1.25,5.27),0.34,0.08,mats.metal,h as unknown as TransformNode);
    }
    box("train roof equipment",new Vector3(0,2.02,-0.1),new Vector3(1.25,0.18,5.8),mats.dark,h as unknown as TransformNode);
    box("train front lower grille",new Vector3(0,-1.18,5.31),new Vector3(0.82,0.34,0.07),mats.dark,h as unknown as TransformNode);
    for (const gx of [-0.28,-0.09,0.09,0.28]) box("train grille slat",new Vector3(gx,-1.18,5.36),new Vector3(0.035,0.24,0.025),mats.metal,h as unknown as TransformNode);
  }
  hazards.push({mesh:h,kind,lane});
}

// Pickups and obstacle sequences are authored as short readable patterns.
// Every pattern leaves at least one viable route through the three lanes.
type Pickup={mesh:Mesh;kind:"magnet"|"board"};
const pickups:Pickup[]=[];
function pickup(lane:number,kind:Pickup["kind"],z=-76){
  const m=MeshBuilder.CreateTorus(kind==="magnet"?"magnet token":"board token",{diameter:0.95,thickness:0.2,tessellation:28},scene);
  m.position.set(laneX[lane],1.45,z);m.rotation.x=Math.PI/2;
  const mat=new StandardMaterial(kind+" glow",scene);
  mat.diffuseColor=kind==="magnet"?new Color3(0.05,0.8,1):new Color3(0.25,1,0.45);
  mat.emissiveColor=mat.diffuseColor.scale(0.45);m.material=mat;
  pickups.push({mesh:m,kind});
}
function coinLine(l:number,z:number,count=8,step=2.15,y=1.45){
  for(let i=0;i<count;i++)coin(l,z-i*step,y);
}
function coinArc(l:number,z:number){
  for(let i=0;i<7;i++)coin(l,z-i*1.9,1.25+Math.sin(i/6*Math.PI)*1.65);
}
function spawnPattern(){
  const z=-82,roll=Math.random();
  const safe=Math.floor(Math.random()*3);
  if(roll<0.18){
    // Long train: move to the open lane and follow its coin trail.
    const blocked=(safe+1+Math.floor(Math.random()*2))%3;
    hazard(blocked,"train",z);coinLine(safe,z-3,9,2.1);
  }else if(roll<0.36){
    // Two simultaneous low obstacles; the open lane is the intended route.
    for(let l=0;l<3;l++)if(l!==safe){
      const kind:Hazard["kind"] = Math.random()<0.34?"crate":Math.random()<0.5?"cone":Math.random()<0.5?"turnstile":"barrier";
      hazard(l,kind,z);
    }
    coinLine(safe,z-2,8);
  }else if(roll<0.54){
    // Jump sequence with a visible elevated coin arc.
    hazard(safe,Math.random()<0.5?"crate":"cone",z);coinArc(safe,z-1);
    coinLine((safe+1)%3,z-7,5);
  }else if(roll<0.7){
    // Slide under a maintenance beam, then change lane.
    hazard(safe,"barrier",z);coinLine((safe+2)%3,z-8,7);
  }else if(roll<0.84){
    // Alternating lane gates: requires two quick lane changes.
    const a=Math.floor(Math.random()*3),b=(a+1+Math.floor(Math.random()*2))%3;
    hazard(a,Math.random()<0.5?"crate":"turnstile",z);hazard(b,"barrier",z-15);
    coinLine((b+1)%3,z-4,6);
  }else{
    // Reward route: a safe coin lane plus a rare power-up.
    coinLine(safe,z,10,2.0);
    if(Math.random()<0.55)pickup((safe+1)%3,Math.random()<0.5?"magnet":"board",z-4);
    else hazard((safe+1)%3,"crate",z);
  }
}

const ui=document.createElement("div");ui.id="game-ui";
ui.innerHTML='<div class="topbar"><div class="stat"><small>DISTANCE</small><strong id="distance">0 m</strong></div><div class="stat"><small>PIÈCES</small><strong id="coins">0</strong></div><div class="stat"><small>RECORD</small><strong id="best">0 m</strong></div><button id="pause-action" class="ui-button" data-action="pause" aria-label="Pause">Ⅱ</button></div><div id="message"><h1>MINI SUBWAY</h1><p>Appuie sur une touche ou utilise les commandes pour commencer</p><button class="primary-button" data-action="start">JOUER</button></div><div id="powerup" hidden></div><div id="hint">← → Changer de voie · ↑ Sauter · ↓ Glisser</div><div id="mobile-controls"><button data-action="left" aria-label="Gauche">←</button><button data-action="jump" aria-label="Sauter">↑</button><button data-action="slide" aria-label="Glisser">↓</button><button data-action="right" aria-label="Droite">→</button></div>';
document.body.appendChild(ui);
const distanceEl=ui.querySelector("#distance")!,coinsEl=ui.querySelector("#coins")!,bestEl=ui.querySelector("#best")!,message=ui.querySelector("#message")!,powerupEl=ui.querySelector("#powerup")!;
let started=false,over=false,paused=false,score=0,coinCount=0,best=Number(localStorage.getItem("mini-subway-babylon-best")||0);
let shieldTime=0,magnetTime=0,combo=0,lastCoinAt=0,shake=0,hitTime=0;
let lane=1,targetX=0,speed=18,elapsed=0,spawn=1,jump=0,jumpVelocity=0,slide=0;
let lastHudMeter=-1;
bestEl.textContent=best+" m";
function updateUI(){distanceEl.textContent=Math.floor(score)+" m";coinsEl.textContent=String(coinCount);bestEl.textContent=best+" m";}
let audioContext: AudioContext | null = null;
let ambientGain: GainNode | null = null;
let coinSoundCooldown = 0;
function audio(){if(!audioContext) audioContext = new AudioContext(); if(audioContext.state==="suspended") void audioContext.resume(); return audioContext;}
function tone(frequency:number,duration=0.12,wave:OscillatorType="sine",volume=0.045,slideTo?:number){
  try { const ctx=audio(),osc=ctx.createOscillator(),gain=ctx.createGain(); osc.type=wave;osc.frequency.setValueAtTime(frequency,ctx.currentTime);if(slideTo)osc.frequency.exponentialRampToValueAtTime(Math.max(1,slideTo),ctx.currentTime+duration);gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration); } catch {}
}
function sfx(kind:"coin"|"jump"|"slide"|"hit"|"power"|"start"|"crash"){
  if(kind==="coin")tone(880,0.09,"sine",0.035,1320);
  else if(kind==="jump")tone(260,0.2,"triangle",0.045,620);
  else if(kind==="slide")tone(180,0.16,"sawtooth",0.018,90);
  else if(kind==="hit")tone(130,0.3,"square",0.055,55);
  else if(kind==="power"){tone(440,0.22,"sine",0.05,880);tone(660,0.28,"triangle",0.035,1320);}
  else if(kind==="start")tone(330,0.28,"triangle",0.04,660);
  else tone(220,0.5,"sawtooth",0.055,45);
}
let ambientSource: AudioBufferSourceNode | null = null;
let musicBuffer: AudioBuffer | null = null;
function buildMusicBuffer(ctx: AudioContext) {
  if (musicBuffer) return musicBuffer;
  const sampleRate = ctx.sampleRate, duration = 8;
  const buffer = ctx.createBuffer(1, sampleRate * duration, sampleRate);
  const data = buffer.getChannelData(0);
  const melody = [659.25,783.99,987.77,783.99,587.33,698.46,880,698.46,523.25,659.25,783.99,659.25,587.33,698.46,783.99,587.33];
  const bass = [110,130.81,98,123.47];
  for (let i=0;i<data.length;i++) {
    const t=i/sampleRate, beat=Math.floor(t/0.5)%16, within=t%0.5;
    const note=melody[beat], env=Math.min(1,within*35)*Math.exp(-within*3.2);
    const lead=(Math.sin(2*Math.PI*note*t)+0.22*Math.sin(4*Math.PI*note*t))*0.105*env;
    const bassIndex=Math.floor(t/2)%4, bassEnv=Math.exp(-(t%2)*2.4);
    const low=Math.sin(2*Math.PI*bass[bassIndex]*t)*0.16*bassEnv;
    const kickPhase=t%0.5, kick=Math.sin(2*Math.PI*(72-35*kickPhase)*kickPhase)*0.12*Math.exp(-kickPhase*19);
    data[i]=(lead+low+kick)*0.72;
  }
  musicBuffer=buffer;
  return buffer;
}
function startAmbience(){
  try {
    const ctx=audio();
    if(ambientSource)return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buildMusicBuffer(ctx);source.loop=true;gain.gain.value=0.34;
    source.connect(gain);gain.connect(ctx.destination);source.start();
    ambientSource=source;ambientGain=gain;
  } catch {}
}
function stopAmbience(){
  if(ambientGain&&audioContext){
    const gain=ambientGain,source=ambientSource;
    gain.gain.setTargetAtTime(0,audioContext.currentTime,0.12);
    if(source){source.stop(audioContext.currentTime+0.55);source.onended=()=>{source.disconnect();gain.disconnect();};}
    ambientGain=null;ambientSource=null;
  }
}
function begin(){if(started||over)return;started=true;message.setAttribute("hidden","");setRunnerState("run");sfx("start");startAmbience();}
function move(dir:number){lane=Math.max(0,Math.min(2,lane+dir));targetX=laneX[lane];}
function jumpNow(){if(jump<=0.02&&slide<=0){jumpVelocity=10.2;setRunnerState("jump");sfx("jump");}}
function slideNow(){if(jump<0.1){slide=0.95;setRunnerState("slide");sfx("slide");}}
function restart(){
  stopAmbience();powerupEl.setAttribute("hidden","");
  for(const c of coins)c.dispose();coins.length=0;
  for(const h of hazards)h.mesh.dispose();hazards.length=0;
  score=0;coinCount=0;speed=18;spawn=1.1;jump=0;jumpVelocity=0;slide=0;shieldTime=0;magnetTime=0;combo=0;lane=1;targetX=0;lastHudMeter=-1;player.position.set(0,0,4.2);
  runnerSlideClip?.stop();runnerVisualRoot?.rotation.set(0,0,0);if(runnerVisualRoot)runnerVisualRoot.position.y=0;setRunnerState("run");
  for(const p of pickups)p.mesh.dispose();pickups.length=0;
  over=false;paused=false;started=true;message.setAttribute("hidden","");sfx("start");startAmbience();updateUI();
}
function finish(){if(shieldTime>0){shieldTime=0;shake=0.35;hitTime=0.7;setRunnerState("hit");sfx("hit");return;}over=true;stopAmbience();sfx("crash");setRunnerState("dead");best=Math.max(best,Math.floor(score));localStorage.setItem("mini-subway-babylon-best",String(best));message.removeAttribute("hidden");message.innerHTML='<h1>COURSE TERMINÉE</h1><p>'+Math.floor(score)+' m · '+coinCount+' pièces</p><button class="primary-button" data-action="restart">REJOUER</button>';updateUI();}
ui.addEventListener("click",e=>{const target=e.target as HTMLElement;const action=target.dataset.action;if(!action)return;if(action==="start"){begin();return;}if(action==="restart"){restart();return;}if(action==="pause"){if(started&&!over){paused=!paused;if(paused){stopAmbience();message.innerHTML='<h1>PAUSE</h1><p>Appuie sur Ⅱ pour reprendre</p>';message.removeAttribute("hidden");}else{message.setAttribute("hidden","");startAmbience();}return;}}if(!started&&!over)begin();if(over||paused)return;if(action==="left")move(-1);if(action==="right")move(1);if(action==="jump")jumpNow();if(action==="slide")slideNow();});
window.addEventListener("keydown",e=>{
  if(e.code==="Enter"&&over){restart();return;}
  if(e.code==="Escape"&&started&&!over){paused=!paused;if(paused){stopAmbience();message.innerHTML='<h1>PAUSE</h1><p>Échap pour reprendre</p>';message.removeAttribute("hidden");}else{message.setAttribute("hidden","");startAmbience();}return;}
  if(!started&&!over)begin();
  if(over||paused)return;
  if(e.code==="ArrowLeft"||e.code==="KeyA")move(-1);
  if(e.code==="ArrowRight"||e.code==="KeyD")move(1);
  if(e.code==="ArrowUp"||e.code==="Space"||e.code==="KeyW")jumpNow();
  if(e.code==="ArrowDown"||e.code==="KeyS")slideNow();
});
let pointerX=0,pointerY=0;
canvas.addEventListener("pointerdown",e=>{pointerX=e.clientX;pointerY=e.clientY;});
canvas.addEventListener("pointerup",e=>{
  const dx=e.clientX-pointerX,dy=e.clientY-pointerY;
  if(over){restart();return;}if(!started){begin();return;}
  if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
  if(Math.abs(dx)>Math.abs(dy))move(dx>0?1:-1);else if(dy<0)jumpNow();else slideNow();
});

type FxParticle={mesh:Mesh;velocity:Vector3;life:number};
const fxParticles:FxParticle[]=[];
function burst(position:Vector3,material:PBRMaterial,count=8){const particleLimit=isMobile?48:90;if(fxParticles.length>=particleLimit)return;for(let i=0;i<Math.min(count,particleLimit-fxParticles.length);i++){const m=MeshBuilder.CreateSphere("fx-particle",{diameter:0.09+Math.random()*0.09,segments:6},scene);m.position.copyFrom(position);m.material=material;fxParticles.push({mesh:m,velocity:new Vector3((Math.random()-0.5)*4,Math.random()*4+0.8,(Math.random()-0.5)*2),life:0.35+Math.random()*0.35});}}
let last=performance.now();
engine.runRenderLoop(()=>{
  const now=performance.now(),dt=Math.min((now-last)/1000,0.04);last=now;
  if(started&&!over&&!paused){
    elapsed+=dt;score+=speed*dt;speed=Math.min(34,18+score*0.00165);coinSoundCooldown=Math.max(0,coinSoundCooldown-dt);
    shieldTime=Math.max(0,shieldTime-dt);magnetTime=Math.max(0,magnetTime-dt);shake=Math.max(0,shake-dt);
    player.position.x+=(targetX-player.position.x)*Math.min(1,dt*13);
    if(jump>0||jumpVelocity>0){jumpVelocity-=24*dt;jump=Math.max(0,jump+jumpVelocity*dt);if(jump===0)jumpVelocity=0;}
    slide=Math.max(0,slide-dt);player.position.y=jump;
    if (!runnerModelReady) {
      player.scaling.y=slide>0?0.55:1;torso.scaling.y=1;torso.position.y=1.23;
      const run=Math.sin(elapsed*15)*(slide>0?0.06:0.66);
      limbs[0].rotation.x=run;limbs[1].rotation.x=-run;limbs[2].rotation.x=-run*0.7;limbs[3].rotation.x=run*0.7;
    } else if (runnerVisualRoot) {
      // Glissade dynamique : le corps entier plonge vers l'avant, sans écraser le modèle.
      const slideAmount = slide > 0 ? 1 : 0;
      const targetPitch = runnerSlideBoneCount > 0 ? -0.12 * slideAmount : -0.92 * slideAmount;
      const targetHeight = runnerSlideBoneCount > 0 ? -0.05 * slideAmount : -0.16 * slideAmount;
      runnerVisualRoot.rotation.x += (targetPitch - runnerVisualRoot.rotation.x) * Math.min(1, dt * 18);
      runnerVisualRoot.position.y += (targetHeight - runnerVisualRoot.position.y) * Math.min(1, dt * 18);
      runnerVisualRoot.scaling.setAll(0.585);
    }
    if (hitTime>0) { hitTime=Math.max(0,hitTime-dt); if(hitTime===0 && !over) setRunnerState("run"); }
    if (runnerState==="jump" && jump===0) setRunnerState("run");
    if (runnerState==="slide" && slide===0) setRunnerState("run");
    camera.position.x+=(player.position.x*0.32-camera.position.x)*dt*2.2;
    camera.setTarget(new Vector3(player.position.x*0.18,1.4,-10));
    spawn-=dt;
    if(spawn<=0){spawnPattern();spawn=Math.max(0.92,1.5-score*0.000018);}
    for(let i=coins.length-1;i>=0;i--){
      const c=coins[i];c.position.z+=speed*dt;c.rotation.y+=dt*3.5;
      if(magnetTime>0&&c.position.z>-12&&c.position.z<8){c.position.x+=(player.position.x-c.position.x)*Math.min(1,dt*5);c.position.y+=(1.45+jump-c.position.y)*Math.min(1,dt*4);}
      if(Math.abs(c.position.z-player.position.z)<1.45&&Math.abs(c.position.x-player.position.x)<1.2&&Math.abs(c.position.y-(1.45+jump))<1.7){
        coinCount++;combo++;burst(c.position.clone(),mats.yellow,5);if(coinSoundCooldown<=0){sfx("coin");coinSoundCooldown=0.07;}c.dispose();coins.splice(i,1);coinsEl.textContent=String(coinCount);
      }else if(c.position.z>13){c.dispose();coins.splice(i,1);}
    }
    for(let i=hazards.length-1;i>=0;i--){
      const h=hazards[i];
      h.mesh.position.z+=speed*dt*(h.kind==="train"?1.16:1);
      if(h.kind==="train"){
        h.mesh.position.x=laneX[h.lane]+Math.sin(elapsed*2.1+h.lane)*0.025;
        h.mesh.rotation.z=Math.sin(elapsed*1.7+h.lane)*0.002;
      }
      const zHit=h.kind==="train"?5.25:0.95;
      if(Math.abs(h.mesh.position.z-player.position.z)<zHit+0.2&&Math.abs(h.mesh.position.x-player.position.x)<1.25){
        const cleared=(h.kind==="crate"&&jump>1.15)||(h.kind==="cone"&&jump>0.78)||(h.kind==="barrier"&&slide>0.12);
        if(!cleared){finish();if(over)return;}
        h.mesh.dispose();hazards.splice(i,1);
      }else if(h.mesh.position.z>15){h.mesh.dispose();hazards.splice(i,1);}
    }
    for(let i=pickups.length-1;i>=0;i--){
      const p=pickups[i];p.mesh.position.z+=speed*dt;p.mesh.rotation.z+=dt*2.4;
      if(Math.abs(p.mesh.position.z-player.position.z)<1.55&&Math.abs(p.mesh.position.x-player.position.x)<1.25){
        if(p.kind==="magnet")magnetTime=10;else shieldTime=8;
        burst(p.mesh.position.clone(),mats.green,14);sfx("power");
        p.mesh.dispose();pickups.splice(i,1);
      }else if(p.mesh.position.z>14){p.mesh.dispose();pickups.splice(i,1);}
    }
    // Magnetic coins are attracted in the pickup loop below.
    // Recycler uniquement les groupes statiques pré-indexés.
    for(const m of scrollingSleepers){m.position.z+=speed*dt;if(m.position.z>12)m.position.z=-108;}
    for(const m of scrollingPortals){m.position.z+=speed*dt;if(m.position.z>15)m.position.z=-100;}
    for(const m of scrollingWallInsets){m.position.z+=speed*dt;if(m.position.z>12)m.position.z=-96;}
    const currentMeter=Math.floor(score);
    if(currentMeter!==lastHudMeter){lastHudMeter=currentMeter;updateUI();}
    if(shieldTime>0){powerupEl.textContent="HOVERBOARD · "+Math.ceil(shieldTime)+" s";powerupEl.removeAttribute("hidden");}
    else if(magnetTime>0){powerupEl.textContent="AIMANT · "+Math.ceil(magnetTime)+" s";powerupEl.removeAttribute("hidden");}
    else powerupEl.setAttribute("hidden","");
  }
  for(let i=fxParticles.length-1;i>=0;i--){const p=fxParticles[i];p.life-=dt;p.mesh.position.addInPlace(p.velocity.scale(dt));p.velocity.y-=8*dt;p.mesh.scaling.scaleInPlace(Math.max(0.01,1-dt*2));if(p.life<=0){p.mesh.dispose();fxParticles.splice(i,1);}}
  if(shake>0){camera.position.x+=(Math.random()-0.5)*shake*0.7;}
  scene.render();
});
window.addEventListener("resize",()=>engine.resize());
