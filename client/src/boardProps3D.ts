// Arquitectura y escenario 3D de alta definición (geometría compartida sin fugas GPU):
// - Poké Marts detallados (techo azul curvo, marquesina "MART" con Poké Ball, ventanales reflectivos, puerta doble).
// - Centros Pokémon detallados (domo rojo curvo icónico, emblema Poké Ball frontal, entrada panorámica cálida).
// - Montañas esculpidas con crestas rocosas y degradado por altura (bosque → granito → nieve alpina).
// - Pinos multicapa con rocas/arbustos y balizas de gimnasio con cristal flotante.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { BoardTheme } from "./boardTheme";

function makeMartSignTexture(roofHex: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  const col = `#${roofHex.toString(16).padStart(6, "0")}`;
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 86);
  // Mini Poké Ball izquierda
  ctx.beginPath();
  ctx.arc(46, 48, 22, Math.PI, 0);
  ctx.fillStyle = "#e3350d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(46, 48, 22, 0, Math.PI);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(24, 44, 44, 8);
  ctx.beginPath();
  ctx.arc(46, 48, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#1b2a4a";
  ctx.stroke();
  // Texto MART
  ctx.fillStyle = "#ffffff";
  ctx.font = '800 50px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("MART", 82, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCenterEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 192, 192);
  // Halo blanco brillante + Poké Ball estilizada de Centro Pokémon
  ctx.beginPath();
  ctx.arc(96, 96, 86, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#c82311";
  ctx.stroke();
  // Banda y botón central rojo/blanco clásico de techo de Centro Pokémon
  ctx.fillStyle = "#c82311";
  ctx.fillRect(14, 86, 164, 20);
  ctx.beginPath();
  ctx.arc(96, 96, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#c82311";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(96, 96, 13, 0, Math.PI * 2);
  ctx.fillStyle = "#e3350d";
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface DetailedBuildingFactory {
  createMart: (scale?: number) => THREE.Group;
  createCenter: (scale?: number) => THREE.Group;
  stripGeo: THREE.BufferGeometry;
  veilGeo: THREE.BufferGeometry;
  veilMat: THREE.MeshBasicMaterial;
  highlightGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export function createDetailedBuildingFactory(theme: BoardTheme): DetailedBuildingFactory {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // Materiales arquitectónicos PBR compartidos
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 }));
  const martWallMat = track(
    new THREE.MeshPhysicalMaterial({
      color: theme.houseColor,
      roughness: 0.32,
      clearcoat: 0.35,
      transparent: theme.houseTranslucent,
      opacity: theme.houseTranslucent ? 0.85 : 1,
    }),
  );
  const martRoofMat = track(
    new THREE.MeshPhysicalMaterial({
      color: theme.houseRoof,
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.72,
    }),
  );
  const centerWallMat = track(
    new THREE.MeshPhysicalMaterial({
      color: theme.hotelColor,
      roughness: 0.28,
      clearcoat: 0.4,
    }),
  );
  const centerDomeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: theme.hotelRoof,
      roughness: 0.22,
      metalness: 0.1,
      clearcoat: 0.82,
      clearcoatRoughness: 0.16,
    }),
  );
  const whiteTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 }));
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1,
    }),
  );
  const warmGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      emissive: 0xffd166,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      clearcoat: 0.9,
    }),
  );
  const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 }));
  const acMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.3 }));

  const martSignTex = track(makeMartSignTexture(theme.houseRoof));
  const martSignMat = track(
    new THREE.MeshStandardMaterial({
      map: martSignTex,
      emissive: new THREE.Color(theme.houseRoof),
      emissiveIntensity: 0.2,
      roughness: 0.35,
    }),
  );
  const centerEmblemTex = track(makeCenterEmblemTexture());
  const centerEmblemMat = track(
    new THREE.MeshStandardMaterial({
      map: centerEmblemTex,
      transparent: true,
      alphaTest: 0.2,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      roughness: 0.25,
    }),
  );

  // Geometrías compartidas de Poké Mart
  const martPlinthGeo = track(new RoundedBoxGeometry(0.22, 0.028, 0.2, 2, 0.008));
  const martBodyGeo = track(new RoundedBoxGeometry(0.195, 0.135, 0.175, 3, 0.02));
  const martRoofBaseGeo = track(new RoundedBoxGeometry(0.215, 0.036, 0.195, 2, 0.012));
  const martVaultGeo = track(
    new THREE.CylinderGeometry(0.088, 0.095, 0.198, 16, 1, false, 0, Math.PI),
  );
  const martSignGeo = track(new THREE.BoxGeometry(0.16, 0.056, 0.016));
  const martDoorGeo = track(new THREE.PlaneGeometry(0.068, 0.082));
  const martWinGeo = track(new THREE.PlaneGeometry(0.044, 0.058));
  const martAcGeo = track(new THREE.BoxGeometry(0.045, 0.032, 0.038));

  // Geometrías compartidas de Centro Pokémon
  const ctrPlinthGeo = track(new RoundedBoxGeometry(0.48, 0.032, 0.36, 3, 0.01));
  const ctrCarpetGeo = track(new THREE.BoxGeometry(0.12, 0.006, 0.09));
  const ctrBodyGeo = track(new RoundedBoxGeometry(0.43, 0.21, 0.31, 4, 0.045));
  const ctrCollarGeo = track(new RoundedBoxGeometry(0.455, 0.038, 0.335, 3, 0.015));
  const ctrDomeGeo = track(new THREE.SphereGeometry(0.225, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const ctrEmblemGeo = track(new THREE.CircleGeometry(0.095, 24));
  const ctrCanopyGeo = track(new RoundedBoxGeometry(0.22, 0.024, 0.075, 2, 0.008));
  const ctrDoorGeo = track(new THREE.PlaneGeometry(0.12, 0.135));
  const ctrSideWinGeo = track(new THREE.PlaneGeometry(0.095, 0.095));
  const ctrPillarGeo = track(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 10));

  const stripGeo = track(new THREE.BoxGeometry(0.97, 0.055, 0.13));
  const veilGeo = track(new THREE.PlaneGeometry(0.97, 0.97));
  const veilMat = track(new THREE.MeshBasicMaterial({ color: 0x1b2a4a, transparent: true, opacity: 0.55 }));
  const highlightGeo = track(new THREE.RingGeometry(0.5, 0.64, 4));

  const createMart = (scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(martPlinthGeo, concreteMat);
    plinth.position.y = 0.014;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(martBodyGeo, martWallMat);
    body.position.y = 0.094;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const eaves = new THREE.Mesh(martRoofBaseGeo, whiteTrimMat);
    eaves.position.y = 0.172;
    eaves.castShadow = true;
    g.add(eaves);

    // Techo azul curvo icónico del Poké Mart
    const vault = new THREE.Mesh(martVaultGeo, martRoofMat);
    vault.rotation.z = Math.PI / 2;
    vault.rotation.y = Math.PI / 2;
    vault.scale.set(0.86, 1, 0.62);
    vault.position.y = 0.184;
    vault.castShadow = true;
    g.add(vault);

    // Letrero frontal "MART"
    const sign = new THREE.Mesh(martSignGeo, martSignMat);
    sign.position.set(0, 0.195, 0.098);
    g.add(sign);

    // Puerta automática central y ventanales con luz cálida
    const door = new THREE.Mesh(martDoorGeo, glassMat);
    door.position.set(0, 0.072, 0.089);
    g.add(door);

    const winL = new THREE.Mesh(martWinGeo, warmGlassMat);
    winL.position.set(-0.064, 0.082, 0.089);
    const winR = new THREE.Mesh(martWinGeo, warmGlassMat);
    winR.position.set(0.064, 0.082, 0.089);
    g.add(winL, winR);

    // Unidad de aire en la parte trasera del techo
    const ac = new THREE.Mesh(martAcGeo, acMat);
    ac.position.set(-0.045, 0.21, -0.05);
    g.add(ac);

    if (scale !== 1) g.scale.setScalar(scale);
    return g;
  };

  const createCenter = (scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(ctrPlinthGeo, concreteMat);
    plinth.position.y = 0.016;
    plinth.receiveShadow = true;
    g.add(plinth);

    const carpet = new THREE.Mesh(ctrCarpetGeo, centerDomeMat);
    carpet.position.set(0, 0.034, 0.14);
    g.add(carpet);

    const body = new THREE.Mesh(ctrBodyGeo, centerWallMat);
    body.position.y = 0.132;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pilares rojos laterales de la fachada
    const pilL = new THREE.Mesh(ctrPillarGeo, centerDomeMat);
    pilL.position.set(-0.185, 0.132, 0.145);
    const pilR = new THREE.Mesh(ctrPillarGeo, centerDomeMat);
    pilR.position.set(0.185, 0.132, 0.145);
    g.add(pilL, pilR);

    // Cornisa blanca y domo rojo icónico del Centro Pokémon
    const collar = new THREE.Mesh(ctrCollarGeo, whiteTrimMat);
    collar.position.y = 0.242;
    collar.castShadow = true;
    g.add(collar);

    const dome = new THREE.Mesh(ctrDomeGeo, centerDomeMat);
    dome.scale.set(1.02, 0.82, 0.78);
    dome.position.y = 0.252;
    dome.castShadow = true;
    g.add(dome);

    // Gran emblema Poké Ball en la frente del domo
    const emblem = new THREE.Mesh(ctrEmblemGeo, centerEmblemMat);
    emblem.position.set(0, 0.345, 0.142);
    emblem.rotation.x = -0.46;
    g.add(emblem);

    // Marquesina de entrada y puertas corredizas con interior luminoso
    const canopy = new THREE.Mesh(ctrCanopyGeo, frameMat);
    canopy.position.set(0, 0.18, 0.172);
    g.add(canopy);

    const door = new THREE.Mesh(ctrDoorGeo, warmGlassMat);
    door.position.set(0, 0.1, 0.157);
    g.add(door);

    const winL = new THREE.Mesh(ctrSideWinGeo, glassMat);
    winL.position.set(-0.125, 0.125, 0.157);
    const winR = new THREE.Mesh(ctrSideWinGeo, glassMat);
    winR.position.set(0.125, 0.125, 0.157);
    g.add(winL, winR);

    if (scale !== 1) g.scale.setScalar(scale);
    return g;
  };

  return {
    createMart,
    createCenter,
    stripGeo,
    veilGeo,
    veilMat,
    highlightGeo,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// ---------- Montañas 3D esculpidas con crestas rocosas y degradado por altitud ----------
export function buildDetailedMountain(
  radius: number,
  height: number,
  seed: number,
  region: "kanto" | "johto" | "paldea",
): THREE.Group {
  const group = new THREE.Group();

  const makePeak = (r: number, h: number, s: number): THREE.Mesh => {
    const geo = new THREE.ConeGeometry(r, h, 24, 10, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const baseCol = new THREE.Color(region === "paldea" ? 0x6f8f47 : 0x4b7d42);
    const rockCol = new THREE.Color(region === "johto" ? 0x6d645b : region === "paldea" ? 0x8e6b4f : 0x605e5c);
    const darkRock = new THREE.Color(0x3f3d3c);
    const snowCol = new THREE.Color(0xf4f8ff);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      const ny = (y + h / 2) / h; // 0 en base, 1 en cima
      const ang = Math.atan2(z, x);

      // Crestas naturales sin deformar el centro de la base ni el vértice exacto
      const ridge =
        Math.sin(ang * 5 + s) * 0.16 +
        Math.cos(ang * 3 - s * 1.7 + ny * 3.2) * 0.12 +
        Math.sin(ang * 9 + ny * 6 + s * 0.6) * 0.06;
      const radialFactor = 1 + ridge * Math.sin(ny * Math.PI);
      x *= radialFactor;
      z *= radialFactor;
      pos.setXYZ(i, x, y, z);

      // Degradado natural: bosque -> roca -> cima nevada irregular
      const snowLine = 0.66 + Math.sin(ang * 4 + s) * 0.07 + Math.cos(ang * 7 - s) * 0.04;
      if (ny > snowLine) {
        const k = Math.min(1, (ny - snowLine) / 0.12);
        tmpCol.copy(rockCol).lerp(snowCol, k);
      } else if (ny < 0.24) {
        const k = ny / 0.24;
        tmpCol.copy(baseCol).lerp(rockCol, k);
      } else {
        const shade = 0.5 + Math.sin(ang * 5 + s) * 0.5;
        tmpCol.copy(darkRock).lerp(rockCol, 0.45 + shade * 0.55);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Pico principal + ladera secundaria para silueta orgánica
  group.add(makePeak(radius, height, seed));
  const sub = makePeak(radius * 0.62, height * 0.58, seed + 4.2);
  sub.position.set(radius * 0.42, height * 0.29, radius * 0.22);
  group.add(sub);

  return group;
}

// ---------- Pinos 3D multicapa con tronco cónico y arbustos ----------
export function buildDetailedTree(scale = 1, seed = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.16, 8), trunkMat);
  trunk.position.y = 0.08;
  trunk.castShadow = true;
  g.add(trunk);

  const tiers: [number, number, number, number][] = [
    [0.18, 0.18, 0.18, 0x1e5c35],
    [0.145, 0.17, 0.28, 0x267240],
    [0.105, 0.15, 0.38, 0x318c4e],
  ];
  tiers.forEach(([r, h, y, col], idx) => {
    const geo = new THREE.ConeGeometry(r, h, 10, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      if (py < 0) {
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        const ruff = 1 + Math.sin(ang * 5 + seed + idx) * 0.12;
        pos.setX(i, pos.getX(i) * ruff);
        pos.setZ(i, pos.getZ(i) * ruff);
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, flatShading: true });
    const cone = new THREE.Mesh(geo, m);
    cone.position.y = y;
    cone.rotation.y = idx * 0.6;
    cone.castShadow = true;
    g.add(cone);
  });

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

// ---------- Baliza de Gimnasio 3D con pedestal y cristal flotante ----------
export function buildGymBeacon(scale = 1): { group: THREE.Group; gem: THREE.Mesh } {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.15 * scale, 0.08 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 }),
  );
  base.position.y = 0.04 * scale;
  base.castShadow = true;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.12 * scale, 0.015 * scale, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xffcb05, metalness: 0.85, roughness: 0.22 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08 * scale;
  group.add(ring);

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11 * scale, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xffd43b,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.75,
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1,
    }),
  );
  gem.position.y = 0.3 * scale;
  group.add(gem);
  return { group, gem };
}

// ---------- Pieza central 3D esculpida del tablero (placa GORDOPOLY, nubes y emblema) ----------
export function buildCenterShowpiece3D(
  title: string,
  subtitle: string,
  isPokemonBoard: boolean,
  scaleC: number,
): {
  group: THREE.Group;
  clouds: THREE.Group[];
  crest: THREE.Group;
  deckIcons: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const clouds: THREE.Group[] = [];
  const deckIcons: THREE.Mesh[] = [];

  // 1) Placa diagonal 3D en relieve (marco dorado + franja roja elevada con título nítido)
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0, 0.065, -0.35 * scaleC);
  plaqueGroup.rotation.y = 0.56;

  const goldFrame = new THREE.Mesh(
    new RoundedBoxGeometry(5.15 * scaleC, 0.08, 1.15 * scaleC, 3, 0.03),
    new THREE.MeshPhysicalMaterial({
      color: 0xffcb05,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 0.6,
    }),
  );
  goldFrame.castShadow = true;
  goldFrame.receiveShadow = true;
  plaqueGroup.add(goldFrame);

  const plaqueCanvas = document.createElement("canvas");
  plaqueCanvas.width = 1024;
  plaqueCanvas.height = 224;
  const pctx = plaqueCanvas.getContext("2d")!;
  const bgGrad = pctx.createLinearGradient(0, 0, 1024, 224);
  bgGrad.addColorStop(0, "#e3350d");
  bgGrad.addColorStop(0.5, "#c82311");
  bgGrad.addColorStop(1, "#9b1708");
  pctx.fillStyle = bgGrad;
  pctx.fillRect(0, 0, 1024, 224);
  pctx.strokeStyle = "#ffffff";
  pctx.lineWidth = 10;
  pctx.strokeRect(12, 12, 1000, 200);
  pctx.fillStyle = "#ffffff";
  pctx.textAlign = "center";
  pctx.font = '800 126px "Baloo 2", system-ui, sans-serif';
  pctx.shadowColor = "rgba(0,0,0,0.45)";
  pctx.shadowBlur = 12;
  pctx.shadowOffsetY = 6;
  pctx.fillText(title.toUpperCase().slice(0, 16), 512, 134);
  pctx.shadowColor = "transparent";
  pctx.fillStyle = "#ffea8a";
  pctx.font = '800 40px "Baloo 2", system-ui, sans-serif';
  pctx.fillText(subtitle.slice(0, 34), 512, 192);

  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 8;

  const plaqueTop = new THREE.Mesh(
    new THREE.PlaneGeometry(4.92 * scaleC, 0.96 * scaleC),
    new THREE.MeshPhysicalMaterial({
      map: plaqueTex,
      roughness: 0.3,
      clearcoat: 0.55,
    }),
  );
  plaqueTop.rotation.x = -Math.PI / 2;
  plaqueTop.position.y = 0.044;
  plaqueGroup.add(plaqueTop);
  group.add(plaqueGroup);

  // 2) Emblema 3D flotante sutil (Poké Ball 3D dorada/roja o Corona Gordopoly en la esquina superior de la placa)
  const crest = new THREE.Group();
  crest.position.set(1.95 * scaleC, 0.32, -1.65 * scaleC);
  if (isPokemonBoard) {
    const r = 0.24 * scaleC;
    const top = new THREE.Mesh(
      new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xe3350d, roughness: 0.2, clearcoat: 0.9 }),
    );
    const bot = new THREE.Mesh(
      new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.9 }),
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.03, r * 1.03, r * 0.2, 20),
      new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.4 }),
    );
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.16, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xffcb05, emissive: 0xffa600, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.2 }),
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.z = r * 0.95;
    crest.add(top, bot, band, btn);
  } else {
    const crown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24 * scaleC, 0),
      new THREE.MeshPhysicalMaterial({ color: 0xffcb05, metalness: 0.85, roughness: 0.18, clearcoat: 0.8 }),
    );
    crest.add(crown);
  }
  const crestRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32 * scaleC, 0.02 * scaleC, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xffcb05, metalness: 0.85, roughness: 0.2 }),
  );
  crestRing.rotation.x = Math.PI / 2;
  crest.add(crestRing);
  group.add(crest);

  // 3) Nubes 3D estilizadas flotando suavemente sobre la región (dan profundidad real al girar la cámara)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    transparent: true,
    opacity: 0.72,
  });
  const puffGeo = new THREE.SphereGeometry(0.26 * scaleC, 12, 10);
  const cloudCoords: [number, number, number][] = [
    [-2.8, 1.85, -2.5],
    [2.6, 2.05, -2.2],
    [-2.4, 1.95, 2.4],
  ];
  for (const [cx, cy, cz] of cloudCoords) {
    const cg = new THREE.Group();
    const p1 = new THREE.Mesh(puffGeo, cloudMat);
    const p2 = new THREE.Mesh(puffGeo, cloudMat);
    p2.scale.set(0.78, 0.72, 0.78);
    p2.position.set(0.24 * scaleC, -0.04, 0.05);
    const p3 = new THREE.Mesh(puffGeo, cloudMat);
    p3.scale.set(0.72, 0.68, 0.72);
    p3.position.set(-0.22 * scaleC, -0.05, -0.04);
    cg.add(p1, p2, p3);
    cg.position.set(cx * scaleC, cy, cz * scaleC);
    group.add(cg);
    clouds.push(cg);
  }

  // 4) Iconos cristalinos flotando sobre los 2 mazos de cartas
  const iconGeo = new THREE.OctahedronGeometry(0.14 * scaleC, 0);
  const deckPositions: [number, number, number][] = [
    [-3.15 * scaleC, 0.52, 0.55 * scaleC],
    [3.15 * scaleC, 0.52, 0.55 * scaleC],
  ];
  const iconColors = [0x38bdf8, 0xf97316];
  deckPositions.forEach(([dx, dy, dz], i) => {
    const m = new THREE.Mesh(
      iconGeo,
      new THREE.MeshPhysicalMaterial({
        color: iconColors[i],
        emissive: iconColors[i],
        emissiveIntensity: 0.65,
        roughness: 0.15,
        clearcoat: 1,
      }),
    );
    m.position.set(dx, dy, dz);
    group.add(m);
    deckIcons.push(m);
  });

  return { group, clouds, crest, deckIcons };
}
