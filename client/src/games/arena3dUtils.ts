// Utilidades Three.js PBR compartidas para las Arenas 3D jugables en vivo
// (Dominó 3D, Salón de Cartas 3D Póker/Conquián/Ocho Loco, Fiesta Lotería 3D).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { SceneBg, TokenFinishPref } from "../boardTheme";
import {
  buildClassicToken3D,
  buildLoadingPokeball,
  instantiatePokemon3D,
  loadPokemonGltf,
  type ProceduralRig,
} from "../pokemon3d";

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();

/**
 * Ajusta el FOV vertical automáticamente cuando la pantalla es vertical o angosta
 * (celulares en portrait) para mantener el campo visual horizontal y que el tablero/mesa
 * 3D quepa completo de borde a borde sin cortarse a los lados.
 */
export function applyResponsiveFov(
  camera: THREE.PerspectiveCamera,
  w: number,
  h: number,
  baseFov = 42,
  refAspect = 1.32,
) {
  const aspect = Math.max(w / Math.max(h, 1), 0.45);
  camera.aspect = aspect;
  if (aspect < refAspect) {
    const halfRad = THREE.MathUtils.degToRad(baseFov / 2);
    const expanded = Math.atan(Math.tan(halfRad) * (refAspect / aspect));
    camera.fov = Math.min(74, THREE.MathUtils.radToDeg(2 * expanded));
  } else {
    camera.fov = baseFov;
  }
  camera.updateProjectionMatrix();
}

export function loadArtImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const existing = imgCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  imgCache.set(url, p);
  return p;
}

export function drawArenaPokeball(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  variant: "poke" | "great" | "ultra" | "master" = "poke",
  alpha = 0.25,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle =
    variant === "master" ? "#7e22ce"
      : variant === "ultra" ? "#1e293b"
        : variant === "great" ? "#1d4ed8"
          : "#e3350d";
  ctx.fill();

  if (variant === "ultra") {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = r * 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else if (variant === "master") {
    ctx.fillStyle = "#ec4899";
    ctx.beginPath();
    ctx.arc(cx - r * 0.42, cy - r * 0.42, r * 0.2, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.42, cy - r * 0.42, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(cx - r, cy - r * 0.12, r * 2, r * 0.24);

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.19, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
}

export function createArenaSkyboxTex(bg: SceneBg): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (bg === "stadium") {
    g.addColorStop(0, "#1d63c5");
    g.addColorStop(0.45, "#59a7f7");
    g.addColorStop(0.75, "#bae6fd");
    g.addColorStop(1, "#0f172a");
  } else if (bg === "sunset") {
    g.addColorStop(0, "#31104a");
    g.addColorStop(0.4, "#c2410c");
    g.addColorStop(0.72, "#fbbf24");
    g.addColorStop(1, "#1e1b4b");
  } else if (bg === "lounge") {
    g.addColorStop(0, "#1f120a");
    g.addColorStop(0.55, "#452310");
    g.addColorStop(1, "#120905");
  } else {
    g.addColorStop(0, "#020617");
    g.addColorStop(0.5, "#0f172a");
    g.addColorStop(1, "#1e1b4b");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  if (bg === "night" || bg === "sunset") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 80; i++) {
      ctx.beginPath();
      ctx.arc((i * 73) % 512, (i * 29) % 130, (i % 3) * 0.65 + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaRenderer(container: HTMLElement): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
  skyMat: THREE.MeshBasicMaterial;
  particles: THREE.Points;
} {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(55, 24, 16), skyMat);
  scene.add(sky);

  // Iluminación estudio 3 puntos cálida y nítida
  scene.add(new THREE.HemisphereLight(0xfef9e7, 0x1e293b, 0.95));
  const key = new THREE.DirectionalLight(0xfff7e6, 1.45);
  key.position.set(7, 14, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 36;
  const sc = 9.5;
  key.shadow.camera.left = -sc;
  key.shadow.camera.right = sc;
  key.shadow.camera.top = sc;
  key.shadow.camera.bottom = -sc;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x60a5fa, 0.55);
  rim.position.set(-9, 8, -7);
  scene.add(rim);

  // Partículas doradas flotantes
  const pCount = 64;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * 8.5;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.6 + Math.random() * 5.2;
    pPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xfef08a, size: 0.11, transparent: true, opacity: 0.65 }),
  );
  scene.add(particles);

  return { renderer, scene, pmrem, envRT, skyMat, particles };
}

export function buildLuxuryTableBase(opts: {
  radiusX: number;
  radiusZ: number;
  feltTexture: THREE.Texture;
  woodColor?: number;
  trimColor?: number;
  segments?: number;
}): THREE.Group {
  const group = new THREE.Group();
  const segs = opts.segments ?? 48;
  const scaleZ = opts.radiusZ / opts.radiusX;

  const woodMat = new THREE.MeshPhysicalMaterial({
    color: opts.woodColor ?? 0x4c2411,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.6,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(opts.radiusX + 0.45, opts.radiusX + 0.68, 0.56, segs), woodMat);
  base.position.y = -0.29;
  base.scale.z = scaleZ;
  base.receiveShadow = true;
  group.add(base);

  const goldMat = new THREE.MeshStandardMaterial({
    color: opts.trimColor ?? 0xf5c542,
    metalness: 0.88,
    roughness: 0.2,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(opts.radiusX + 0.16, 0.14, 14, segs), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.y = scaleZ;
  rim.position.y = 0.03;
  group.add(rim);

  const feltMat = new THREE.MeshStandardMaterial({
    map: opts.feltTexture,
    roughness: 0.85,
    metalness: 0.04,
  });
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(opts.radiusX + 0.08, opts.radiusX + 0.08, 0.06, segs), feltMat);
  felt.position.y = -0.01;
  felt.scale.z = scaleZ;
  felt.receiveShadow = true;
  group.add(felt);

  return group;
}

export interface SeatedPlayer3D {
  group: THREE.Group;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  modelSlot: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  rig: ProceduralRig | null;
  isLoadingBall: boolean;
  phase: number;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

export function createSeatedPlayer3D(opts: {
  tokenDex: number;
  colorHex: string;
  finish?: TokenFinishPref;
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  targetHeight?: number;
  phase?: number;
  isDisposed: () => boolean;
}): SeatedPlayer3D {
  const group = new THREE.Group();
  group.position.copy(opts.pos);
  const dx = opts.lookAt.x - opts.pos.x;
  const dz = opts.lookAt.z - opts.pos.z;
  group.rotation.y = Math.atan2(dx, dz);

  const col = new THREE.Color(opts.colorHex);
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.54, 0.12, 24),
    new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.25,
      metalness: 0.3,
      clearcoat: 0.7,
    }),
  );
  pedestal.position.y = 0.06;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: col,
    emissiveIntensity: 0.35,
    metalness: 0.8,
    roughness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 28), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  const beaconMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.8,
    roughness: 0.15,
    metalness: 0.4,
  });
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beaconMat);
  beacon.position.y = 1.65;
  beacon.visible = false;
  group.add(beacon);

  const modelSlot = new THREE.Group();
  modelSlot.position.y = 0.12;
  group.add(modelSlot);

  let cancelled = false;
  let innerDispose = () => {};
  const seat: SeatedPlayer3D = {
    group,
    ring,
    beacon,
    modelSlot,
    mixer: null,
    rig: null,
    isLoadingBall: false,
    phase: opts.phase ?? 0,
    setActive(active: boolean) {
      beacon.visible = active;
      ringMat.emissiveIntensity = active ? 1.1 : 0.25;
      ring.scale.setScalar(active ? 1.12 : 1.0);
    },
    dispose() {
      cancelled = true;
      innerDispose();
    },
  };

  const finish = opts.finish ?? "plastic";
  const targetH = opts.targetHeight ?? 1.12;
  if (opts.tokenDex < 0) {
    const cl = buildClassicToken3D(opts.tokenDex, finish, targetH * 0.84);
    modelSlot.add(cl.root);
    innerDispose = cl.dispose;
  } else {
    const ball = buildLoadingPokeball(0.22);
    modelSlot.add(ball.group);
    seat.isLoadingBall = true;
    innerDispose = ball.dispose;
    void loadPokemonGltf(opts.tokenDex, { priority: true, maxBytes: 14_000_000 }).then((cached) => {
      if (cancelled || opts.isDisposed() || !cached) return;
      const inst = instantiatePokemon3D(cached, {
        targetHeight: targetH,
        finish,
        castShadow: true,
        animate: true,
        uniformVolume: true,
      });
      if (cancelled || opts.isDisposed()) {
        inst.dispose();
        return;
      }
      innerDispose();
      while (modelSlot.children.length > 0) modelSlot.remove(modelSlot.children[0]!);
      modelSlot.add(inst.root);
      seat.mixer = inst.mixer;
      seat.rig = inst.rig;
      seat.isLoadingBall = false;
      innerDispose = inst.dispose;
    });
  }

  return seat;
}
