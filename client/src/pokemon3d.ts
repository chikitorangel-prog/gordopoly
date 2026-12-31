// Cargador optimizado de modelos 3D reales (.glb con compresión Draco + WebP)
// para los 1,025 Pokémon + fichas clásicas 3D de Gordopoly (sombrero, auto, corona, estrella, barco, gema).
// Correcciones clave:
// - Normalización por volumen visual (evita que Pokémon esféricos como Rowlet se vean enormes frente a otros).
// - Reconstrucción PBR de shaders de fuego/stencil (FireCoreA / FireStenA en Rapidash, Ponyta, etc.).
// - Solo 2 acabados limpios: "plastic" (Plástico 3D vivo) y "metal" (Metalizado coleccionable).
// - Animación universal: AnimationMixer (clips reales) + ProceduralRig (esqueleto real) + animación orgánica.
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { getCustomModelUrl } from "./pokemonImages";
import type { TokenFinishPref } from "./boardTheme";

export type ResolvedFigurineFinish = "plastic" | "metal";

const REMOTE_GLB_BASE =
  "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular";

let sharedLoader: GLTFLoader | null = null;
function getLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const draco = new DRACOLoader();
  draco.setDecoderPath("./draco/");
  draco.preload();
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  sharedLoader = loader;
  return loader;
}

interface CachedGltf {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

const gltfCache = new Map<string, Promise<CachedGltf | null>>();

const MAX_CONCURRENT = 4;
let activeLoads = 0;
const loadQueue: (() => void)[] = [];

function runQueued<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeLoads += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeLoads -= 1;
          const next = loadQueue.shift();
          if (next) next();
        });
    };
    if (activeLoads < MAX_CONCURRENT) start();
    else loadQueue.push(start);
  });
}

export function resolveGlbUrl(dex: number, explicitUrl?: string): string {
  if (explicitUrl) return explicitUrl;
  const custom = getCustomModelUrl(dex);
  if (custom) return custom;
  return `${REMOTE_GLB_BASE}/${dex}.glb`;
}

export function loadPokemonGltf(
  dex: number,
  opts?: { maxBytes?: number; priority?: boolean; explicitUrl?: string },
): Promise<CachedGltf | null> {
  // IDs negativos son fichas clásicas 3D procedurales de Gordopoly (no descargan GLB remoto)
  if (dex < 0 && !opts?.explicitUrl && !getCustomModelUrl(dex)) {
    return Promise.resolve(null);
  }
  const url = resolveGlbUrl(dex, opts?.explicitUrl);
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const isLocal = url.startsWith("blob:") || url.startsWith("./");
  const maxBytes = opts?.maxBytes ?? 15_000_000;

  const execute = async (): Promise<CachedGltf | null> => {
    try {
      if (!isLocal && maxBytes < 8_000_000) {
        const head = await fetch(url, { method: "HEAD" });
        if (!head.ok) return null;
        const len = Number(head.headers.get("content-length") || 0);
        if (len > maxBytes) return null;
      }
      const gltf: GLTF = await new Promise((resolve, reject) => {
        getLoader().load(url, resolve, undefined, reject);
      });
      return {
        scene: gltf.scene,
        animations: gltf.animations ?? [],
      };
    } catch {
      return null;
    }
  };

  const promise = opts?.priority ? execute() : runQueued(execute);
  gltfCache.set(url, promise);
  return promise;
}

// ---------- Fichas clásicas 3D procedurales para Gordopoly Clásico (dex -1 a -6) ----------
export function buildClassicToken3D(
  tokenId: number,
  finish: ResolvedFigurineFinish,
  targetHeight = 0.72,
): { root: THREE.Group; dispose: () => void } {
  const g = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const makeMat = (hex: number, rough = 0.25) =>
    track(
      finish === "metal"
        ? new THREE.MeshPhysicalMaterial({
            color: 0xb6c0cc,
            metalness: 0.94,
            roughness: 0.24,
            clearcoat: 0.45,
            envMapIntensity: 1.4,
          })
        : new THREE.MeshPhysicalMaterial({
            color: hex,
            roughness: rough,
            metalness: 0.08,
            clearcoat: 0.8,
            clearcoatRoughness: 0.14,
          }),
    );

  const goldMat = makeMat(0xffcb05, 0.2);
  const redMat = makeMat(0xe3350d, 0.22);
  const blueMat = makeMat(0x2563eb, 0.22);
  const darkMat = makeMat(0x1e293b, 0.28);
  const whiteMat = makeMat(0xf8fafc, 0.25);

  if (tokenId === -1) {
    // Sombrero de copa clásico
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 24)), darkMat);
    brim.position.y = 0.025;
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.19, 0.38, 24)), darkMat);
    crown.position.y = 0.24;
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.205, 0.198, 0.08, 24)), redMat);
    band.position.y = 0.1;
    g.add(brim, crown, band);
  } else if (tokenId === -2) {
    // Auto deportivo clásico
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.16, 0.56)), redMat);
    body.position.y = 0.15;
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.14, 0.28)), whiteMat);
    cabin.position.set(0, 0.28, -0.02);
    const wheelGeo = track(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 16));
    for (const [wx, wz] of [[-0.17, 0.17], [0.17, 0.17], [-0.17, -0.17], [0.17, -0.17]] as const) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.085, wz);
      g.add(w);
    }
    g.add(body, cabin);
  } else if (tokenId === -3) {
    // Corona dorada
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.2, 0.18, 16)), goldMat);
    base.position.y = 0.09;
    const spikeGeo = track(new THREE.ConeGeometry(0.065, 0.2, 8));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, goldMat);
      sp.position.set(Math.cos(a) * 0.19, 0.24, Math.sin(a) * 0.19);
      g.add(sp);
    }
    const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.11, 0)), redMat);
    gem.position.y = 0.22;
    g.add(base, gem);
  } else if (tokenId === -4) {
    // Barco velero
    const hull = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.45, 6)), blueMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(0.85, 1, 0.55);
    hull.position.y = 0.11;
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8)), goldMat);
    mast.position.y = 0.3;
    const sail = new THREE.Mesh(track(new THREE.ConeGeometry(0.19, 0.34, 3)), whiteMat);
    sail.position.set(0, 0.34, 0.04);
    g.add(hull, mast, sail);
  } else if (tokenId === -5) {
    // Estrella / Trofeo
    const ped = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 16)), darkMat);
    ped.position.y = 0.05;
    const star = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.22, 0)), goldMat);
    star.position.y = 0.3;
    g.add(ped, star);
  } else {
    // Diamante / Gema Gordopoly
    const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 1)), blueMat);
    gem.scale.set(0.9, 1.25, 0.9);
    gem.position.y = 0.3;
    g.add(gem);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const box = new THREE.Box3().setFromObject(g);
  const sz = new THREE.Vector3();
  box.getSize(sz);
  const sc = targetHeight / Math.max(sz.x, sz.y, sz.z, 0.01);
  g.scale.setScalar(sc);
  const root = new THREE.Group();
  root.add(g);
  return { root, dispose: () => { for (const d of disposables) d.dispose(); } };
}

// ---------- Animador procedimental de esqueleto real (.glb sin clips) ----------
interface BoneRest {
  node: THREE.Object3D;
  rot: THREE.Euler;
}

export interface ProceduralRig {
  update: (t: number, walking: boolean, excited: boolean, phase: number) => void;
}

function buildProceduralRig(root: THREE.Object3D): ProceduralRig | null {
  const hips: BoneRest[] = [];
  const spines: BoneRest[] = [];
  const heads: BoneRest[] = [];
  const lLegs: BoneRest[] = [];
  const rLegs: BoneRest[] = [];
  const lArms: BoneRest[] = [];
  const rArms: BoneRest[] = [];
  const lEars: BoneRest[] = [];
  const rEars: BoneRest[] = [];
  const tails: BoneRest[] = [];

  const capture = (arr: BoneRest[], node: THREE.Object3D) => {
    arr.push({ node, rot: node.rotation.clone() });
  };

  root.traverse((node) => {
    const n = node.name || "";
    if (!n) return;
    if (/^(hips|pelvis|waist|body_root|origin)(_|\d|$)/i.test(n)) capture(hips, node);
    else if (/^(spine|chest|torso|body\d)/i.test(n)) capture(spines, node);
    else if (/^(head|neck)(_|\d|$)/i.test(n)) capture(heads, node);
    else if (/^(l|left)[_\s]?(thigh|hip|leg|upleg|foot)|^(thigh|leg|foot)[_\s]?(l|left)/i.test(n)) capture(lLegs, node);
    else if (/^(r|right)[_\s]?(thigh|hip|leg|upleg|foot)|^(thigh|leg|foot)[_\s]?(r|right)/i.test(n)) capture(rLegs, node);
    else if (/^(l|left)[_\s]?(shoulder|arm|uparm|wing)|^(arm|shoulder|wing)[_\s]?(l|left)/i.test(n)) capture(lArms, node);
    else if (/^(r|right)[_\s]?(shoulder|arm|uparm|wing)|^(arm|shoulder|wing)[_\s]?(r|right)/i.test(n)) capture(rArms, node);
    else if (/^(l|left)[_\s]?ear|^ear[_\s]?(l|left)/i.test(n)) capture(lEars, node);
    else if (/^(r|right)[_\s]?ear|^ear[_\s]?(r|right)/i.test(n)) capture(rEars, node);
    else if (/(tail|feeler|hair|wing|ribbon|mane)/i.test(n)) capture(tails, node);
  });

  const total =
    hips.length + spines.length + heads.length +
    lLegs.length + rLegs.length + lArms.length + rArms.length +
    lEars.length + rEars.length + tails.length;
  if (total === 0) return null;

  return {
    update(t: number, walking: boolean, excited: boolean, phase: number) {
      const speed = walking ? 12.5 : excited ? 4.4 : 2.7;
      const w = t * speed + phase;
      const s = Math.sin(w);
      const c = Math.cos(w);

      for (const b of hips) {
        if (walking) {
          b.node.rotation.z = b.rot.z + s * 0.09;
          b.node.rotation.y = b.rot.y + c * 0.1;
          b.node.rotation.x = b.rot.x + 0.08 + Math.abs(s) * 0.05;
        } else {
          b.node.rotation.z = b.rot.z + Math.sin(w * 0.65) * 0.035;
          b.node.rotation.y = b.rot.y + Math.sin(w * 0.5) * 0.05;
          b.node.rotation.x = b.rot.x + s * (excited ? 0.05 : 0.025);
        }
      }
      for (const b of spines) {
        b.node.rotation.x = b.rot.x + (walking ? 0.1 + Math.abs(s) * 0.06 : s * (excited ? 0.065 : 0.04));
        b.node.rotation.y = b.rot.y + (walking ? -s * 0.08 : Math.sin(w * 0.6) * 0.04);
      }
      for (const b of heads) {
        b.node.rotation.x = b.rot.x + (walking ? -0.06 + c * 0.06 : Math.sin(w * 0.9) * 0.06);
        b.node.rotation.y = b.rot.y + (walking ? s * 0.07 : Math.sin(t * 1.15 + phase) * 0.16);
        b.node.rotation.z = b.rot.z + Math.sin(t * 1.5 + phase) * 0.05;
      }
      for (const b of lLegs) {
        b.node.rotation.x = b.rot.x + (walking ? s * 0.52 : excited ? Math.max(0, s) * 0.1 : 0);
      }
      for (const b of rLegs) {
        b.node.rotation.x = b.rot.x + (walking ? -s * 0.52 : excited ? Math.max(0, -s) * 0.1 : 0);
      }
      for (const b of lArms) {
        b.node.rotation.x = b.rot.x + (walking ? -s * 0.48 : Math.sin(w * 0.85) * (excited ? 0.16 : 0.08));
        b.node.rotation.z = b.rot.z + (walking ? 0.08 : Math.sin(w * 0.9) * 0.06);
      }
      for (const b of rArms) {
        b.node.rotation.x = b.rot.x + (walking ? s * 0.48 : -Math.sin(w * 0.85) * (excited ? 0.16 : 0.08));
        b.node.rotation.z = b.rot.z - (walking ? 0.08 : Math.sin(w * 0.9) * 0.06);
      }
      for (const b of lEars) b.node.rotation.z = b.rot.z + Math.sin(t * 3.1 + phase) * 0.08;
      for (const b of rEars) b.node.rotation.z = b.rot.z - Math.sin(t * 3.1 + phase + 0.5) * 0.08;
      for (let i = 0; i < tails.length; i++) {
        const b = tails[i]!;
        const wave = Math.sin(t * (walking ? 9.5 : 3.2) + phase + i * 0.55);
        b.node.rotation.y = b.rot.y + wave * (walking ? 0.22 : 0.12);
        b.node.rotation.x = b.rot.x + Math.cos(t * (walking ? 8 : 2.6) + phase + i * 0.4) * 0.07;
      }
    },
  };
}

export function instantiatePokemon3D(
  cached: CachedGltf,
  opts: {
    targetHeight: number;
    finish: ResolvedFigurineFinish;
    castShadow?: boolean;
    animate?: boolean;
    uniformVolume?: boolean;
  },
): {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  rig: ProceduralRig | null;
  clips: THREE.AnimationClip[];
  dispose: () => void;
} {
  const clone = SkeletonUtils.clone(cached.scene) as THREE.Group;
  const createdMats: THREE.Material[] = [];

  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry && !obj.geometry.attributes.normal) {
      obj.geometry.computeVertexNormals();
    }
    obj.castShadow = opts.castShadow ?? true;
    obj.receiveShadow = true;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = srcMats.map((rawMat) => {
      const std = rawMat as THREE.MeshStandardMaterial & { vertexColors?: boolean };
      const matName = (std?.name || obj.name || "").toLowerCase();
      const hasVertexColors = Boolean(std?.vertexColors && obj.geometry?.attributes?.color);

      // Acabado Metalizado coleccionable (como las fichas reales de Johto 2016 / Kanto 2014)
      if (opts.finish === "metal") {
        // Ocultar capas stencil externas de fuego en modo metalizado
        if (/firesten|sten/i.test(matName)) {
          const hidden = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
          createdMats.push(hidden);
          return hidden;
        }
        const m = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0xb4becb),
          normalMap: std?.normalMap ?? null,
          bumpMap: std?.bumpMap ?? null,
          aoMap: std?.aoMap ?? null,
          metalness: 0.94,
          roughness: 0.25,
          clearcoat: 0.44,
          clearcoatRoughness: 0.2,
          envMapIntensity: 1.45,
        });
        createdMats.push(m);
        return m;
      }

      // Corrección de materiales de fuego/stencil de 3DS (ej. Rapidash FireCoreA / FireStenA)
      if (/firesten|flamesten/i.test(matName)) {
        const m = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0xff6b1a),
          emissive: new THREE.Color(0xff4d00),
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.58,
          roughness: 0.25,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        createdMats.push(m);
        return m;
      }
      if (/firecore|flamecore/i.test(matName)) {
        const m = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0xffd23f),
          emissive: new THREE.Color(0xff9214),
          emissiveIntensity: 1.1,
          roughness: 0.2,
          clearcoat: 0.5,
          side: THREE.DoubleSide,
        });
        createdMats.push(m);
        return m;
      }

      // Acabado Plástico 3D pintado brillante
      const baseColor = std?.color ? std.color.clone() : new THREE.Color(0xffffff);
      if (std?.map && baseColor.r < 0.05 && baseColor.g < 0.05 && baseColor.b < 0.05) {
        baseColor.set(0xffffff);
      }
      const m = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        map: std?.map ?? null,
        normalMap: std?.normalMap ?? null,
        bumpMap: std?.bumpMap ?? null,
        aoMap: std?.aoMap ?? null,
        vertexColors: hasVertexColors,
        emissive: std?.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: std?.emissiveMap ?? null,
        emissiveIntensity: std?.emissiveIntensity ?? 0,
        alphaMap: std?.alphaMap ?? null,
        transparent: std?.transparent ?? false,
        alphaTest: std?.alphaTest ?? (std?.transparent ? 0.14 : 0),
        side: std?.side ?? THREE.FrontSide,
        roughness: 0.27,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        sheen: 0.15,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0xfff6e0),
        envMapIntensity: 1.12,
      });
      createdMats.push(m);
      return m;
    });

    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0]!;
  });

  // Normalización por volumen visual para que Pokémon redondos (Rowlet, Voltorb)
  // y estilizados (Rapidash, Kingdra, Zeraora) tengan proporciones armónicas y uniformes.
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  let scale: number;
  if (opts.uniformVolume) {
    const geoMean = Math.cbrt(Math.max(0.0001, size.x * size.y * size.z));
    // Combina tamaño máximo y volumen cúbico para que las esferas no dominen la casilla
    const visualRef = maxDim * 0.48 + geoMean * 0.72;
    scale = opts.targetHeight / Math.max(visualRef, 0.001);
    // Límites duros para que ninguno se desborde ni de alto ni de ancho
    const maxAllowedH = opts.targetHeight * 1.12;
    const maxAllowedFoot = opts.targetHeight * 0.96;
    if (size.y * scale > maxAllowedH) scale = maxAllowedH / Math.max(size.y, 0.001);
    if (Math.max(size.x, size.z) * scale > maxAllowedFoot) {
      scale = maxAllowedFoot / Math.max(size.x, size.z, 0.001);
    }
  } else {
    scale = opts.targetHeight / maxDim;
  }
  clone.scale.setScalar(scale);

  clone.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  const originInside =
    scaledBox.min.x <= 0.06 && scaledBox.max.x >= -0.06 &&
    scaledBox.min.z <= 0.06 && scaledBox.max.z >= -0.06;
  const offX = originInside ? -center.x * 0.2 : -center.x;
  const offZ = originInside ? -center.z * 0.2 : -center.z;
  clone.position.set(offX, -scaledBox.min.y, offZ);

  const root = new THREE.Group();
  root.add(clone);

  let mixer: THREE.AnimationMixer | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let walkAction: THREE.AnimationAction | null = null;
  let rig: ProceduralRig | null = null;

  if (opts.animate !== false) {
    if (cached.animations.length > 0) {
      const idleClip =
        cached.animations.find((a) => /defaultwait|wait01|idle|stand/i.test(a.name)) ??
        cached.animations.find((a) => !/attack|damage|down|sleep|eat|die|turn|ko|dizzy/i.test(a.name));
      const walkClip = cached.animations.find((a) => /walk01|walk|run01|run/i.test(a.name));
      if (idleClip || walkClip) {
        mixer = new THREE.AnimationMixer(clone);
        if (idleClip) {
          idleAction = mixer.clipAction(idleClip);
          idleAction.setEffectiveTimeScale(0.92);
          idleAction.play();
        }
        if (walkClip) {
          walkAction = mixer.clipAction(walkClip);
          walkAction.setEffectiveTimeScale(1.25);
        }
      }
    }
    if (!idleAction || !walkAction) {
      rig = buildProceduralRig(clone);
    }
  }

  return {
    root,
    mixer,
    idleAction,
    walkAction,
    rig,
    clips: cached.animations,
    dispose: () => {
      mixer?.stopAllAction();
      for (const m of createdMats) m.dispose();
    },
  };
}

export function resolveFigurineFinish(pref: TokenFinishPref): ResolvedFigurineFinish {
  return pref === "metal" ? "metal" : "plastic";
}

export function buildLoadingPokeball(radius = 0.16): { group: THREE.Group; dispose: () => void } {
  const g = new THREE.Group();
  const topGeo = new THREE.SphereGeometry(radius, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const botGeo = new THREE.SphereGeometry(radius, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const bandGeo = new THREE.CylinderGeometry(radius * 1.03, radius * 1.03, radius * 0.2, 16);
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xe3350d, roughness: 0.22, clearcoat: 0.85 });
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.4 });
  const top = new THREE.Mesh(topGeo, redMat);
  const bot = new THREE.Mesh(botGeo, whiteMat);
  const band = new THREE.Mesh(bandGeo, darkMat);
  const ball = new THREE.Group();
  ball.position.y = radius + 0.04;
  ball.add(top, bot, band);
  g.add(ball);
  return {
    group: g,
    dispose: () => {
      topGeo.dispose();
      botGeo.dispose();
      bandGeo.dispose();
      redMat.dispose();
      whiteMat.dispose();
      darkMat.dispose();
    },
  };
}
