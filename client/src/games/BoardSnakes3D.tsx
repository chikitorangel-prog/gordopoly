// Tablero 3D Real (Three.js PBR) para Serpientes y Escaleras 3D — Misma calidad consola que Monopoly 3D:
// - Skybox 360° dinámico (Estadio, Atardecer, Sala, Noche) + partículas doradas flotantes
// - Mesa de madera PBR con moldura dorada, remaches y diorama 3D (montañas nevadas, pinos multicapa, nubes 3D y cristales)
// - Escaleras de madera 3D detalladas con tapetes luminosos y serpientes 3D esculpidas con ojos, lengua bífida y anillos
// - Modelos 3D REALES (.glb Draco) de TODOS los 1,025 Pokémon animados (AnimationMixer + ProceduralRig) o fichas clásicas 3D
// - Dado 3D físico girando sobre la mesa con onda expansiva al aterrizar
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { tileGridCoord, type SnakesState } from "./snakesEngine";
import type { SnakesSkinDef } from "../packs";
import {
  buildClassicToken3D,
  buildLoadingPokeball,
  instantiatePokemon3D,
  loadPokemonGltf,
  type ProceduralRig,
} from "../pokemon3d";
import { buildDetailedMountain, buildDetailedTree, buildGymBeacon } from "../boardProps3D";
import type { SceneBg, TokenFinishPref } from "../boardTheme";

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function tileWorldPos(tile: number, gridSize: number, tileSize: number): THREE.Vector3 {
  const { row, col } = tileGridCoord(tile, gridSize);
  const half = ((gridSize - 1) * tileSize) / 2;
  const x = col * tileSize - half;
  const z = half - row * tileSize;
  return new THREE.Vector3(x, 0.06, z);
}

function makeWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, "#5c3920");
  grad.addColorStop(0.5, "#74492b");
  grad.addColorStop(1, "#4d2f1a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 95; i++) {
    ctx.strokeStyle = i % 2 ? "rgba(35,18,6,0.22)" : "rgba(255,214,158,0.09)";
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(0, i * 5.6);
    ctx.bezierCurveTo(170, i * 5.6 + Math.sin(i) * 14, 340, i * 5.6 - Math.cos(i) * 14, 512, i * 5.6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeSkyboxTexture(bg: SceneBg): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const rand = seededRandom(bg.length * 919 + 17);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (bg === "stadium") {
    grad.addColorStop(0, "#0f3a7a");
    grad.addColorStop(0.45, "#3483d4");
    grad.addColorStop(0.6, "#93c9f5");
    grad.addColorStop(0.68, "#1e3252");
    grad.addColorStop(1, "#0b1426");
  } else if (bg === "sunset") {
    grad.addColorStop(0, "#24194d");
    grad.addColorStop(0.34, "#872f5f");
    grad.addColorStop(0.54, "#f07c43");
    grad.addColorStop(0.64, "#ffd175");
    grad.addColorStop(1, "#18101c");
  } else if (bg === "lounge") {
    grad.addColorStop(0, "#2a2018");
    grad.addColorStop(0.5, "#59412d");
    grad.addColorStop(1, "#1c140e");
  } else {
    grad.addColorStop(0, "#05091a");
    grad.addColorStop(0.5, "#11204b");
    grad.addColorStop(1, "#060b1c");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (bg === "night") {
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 270, 0.8 + rand() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = bg === "sunset" ? "rgba(255,215,165,0.2)" : "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.ellipse(rand() * 1024, 70 + rand() * 160, 50 + rand() * 110, 16 + rand() * 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDieTexture(value: number): THREE.CanvasTexture {
  const S = 192;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, S, S);
  const pips: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
  };
  ctx.fillStyle = value === 1 ? "#e3350d" : "#1b2a4a";
  for (const [r, col] of pips[value] ?? []) {
    ctx.beginPath();
    ctx.arc(42 + col * 54, 42 + r * 54, value === 1 ? 26 : 20, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dieQuaternion(value: number): THREE.Quaternion {
  const e = new THREE.Euler();
  switch (value) {
    case 1: e.set(0, 0, 0); break;
    case 6: e.set(Math.PI, 0, 0); break;
    case 2: e.set(-Math.PI / 2, 0, 0); break;
    case 5: e.set(Math.PI / 2, 0, 0); break;
    case 3: e.set(0, 0, Math.PI / 2); break;
    default: e.set(0, 0, -Math.PI / 2); break;
  }
  return new THREE.Quaternion().setFromEuler(e);
}

function drawStylizedPokeball(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  variant: "poke" | "great" | "ultra" | "master",
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Mitad superior
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle =
    variant === "master" ? "#7e22ce"
      : variant === "ultra" ? "#1e293b"
        : variant === "great" ? "#1d4ed8"
          : "#e3350d";
  ctx.fill();

  // Detalles distintivos por tipo de Poké Ball
  if (variant === "great") {
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.68, cy - r * 0.56);
    ctx.lineTo(cx - r * 0.28, cy - r * 0.22);
    ctx.moveTo(cx + r * 0.68, cy - r * 0.56);
    ctx.lineTo(cx + r * 0.28, cy - r * 0.22);
    ctx.stroke();
  } else if (variant === "ultra") {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else if (variant === "master") {
    ctx.fillStyle = "#ec4899";
    ctx.beginPath();
    ctx.arc(cx - r * 0.44, cy - r * 0.44, r * 0.22, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.44, cy - r * 0.44, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mitad inferior blanca
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Borde exterior + franja central oscura
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(cx - r, cy - r * 0.12, r * 2, r * 0.24);

  // Botón central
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

function makeSnakesBoardTexture(state: SnakesState, skin: SnakesSkinDef): THREE.CanvasTexture {
  const size = 1280;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const n = state.gridSize;
  const cell = size / n;
  const isPokemonTheme = skin.id.includes("pokemon");
  const linkFromMap = new Map(state.links.map((l) => [l.from, l]));
  const linkToMap = new Map(state.links.map((l) => [l.to, l]));

  // Biomas vibrantes para Ruta Kanto (Bosque Verde -> Ruta Cerúlea -> Cueva Celeste -> Liga Dorada)
  const POKEMON_BIOMES: [string, string, "poke" | "great" | "ultra" | "master"][] = [
    ["#16a34a", "#15803d", "poke"],
    ["#0284c7", "#0369a1", "great"],
    ["#7c3aed", "#5b21b6", "ultra"],
    ["#dc2626", "#b91c1c", "master"],
  ];

  // Paso 1: Base de casillas con biomas vibrantes, biseles y Pokébolas
  for (let t = 1; t <= state.maxTile; t++) {
    const { row, col } = tileGridCoord(t, n);
    const x = col * cell;
    const y = (n - 1 - row) * cell;
    const isAlt = (row + col) % 2 === 0;
    const isStart = t === 1;
    const isEnd = t === state.maxTile;
    const zoneIdx = Math.min(3, Math.floor((row / n) * 4));
    const biome = POKEMON_BIOMES[zoneIdx]!;

    const tileGrad = ctx.createLinearGradient(x, y, x + cell, y + cell);
    if (isEnd) {
      tileGrad.addColorStop(0, "#fde047");
      tileGrad.addColorStop(0.55, "#f59e0b");
      tileGrad.addColorStop(1, "#b45309");
    } else if (isStart) {
      tileGrad.addColorStop(0, "#4ade80");
      tileGrad.addColorStop(1, "#15803d");
    } else if (isPokemonTheme) {
      tileGrad.addColorStop(0, isAlt ? biome[0] : biome[1]);
      tileGrad.addColorStop(1, isAlt ? biome[1] : "#0f172a");
    } else {
      const base = isAlt ? skin.tileA : skin.tileB;
      tileGrad.addColorStop(0, base);
      tileGrad.addColorStop(1, base);
    }
    ctx.fillStyle = tileGrad;
    ctx.fillRect(x, y, cell, cell);

    // Suavizar el degradado para mantener colores ricos pero luminosos en tema Pokémon
    if (isPokemonTheme && !isStart && !isEnd) {
      ctx.fillStyle = isAlt ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.06)";
      ctx.fillRect(x, y, cell, cell);
    }

    // Brillo superior y marco interior estilo tablero de lujo
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(x + 4, y + 4, cell - 8, cell * 0.22);
    ctx.strokeStyle = isPokemonTheme ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.34)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);

    // Poké Balls / Super / Ultra / Master Balls claramente visibles en casillas alternas
    if (isPokemonTheme && !isEnd && !isStart && (row + col) % 2 === 1) {
      drawStylizedPokeball(ctx, x + cell * 0.56, y + cell * 0.58, cell * 0.27, biome[2], 0.36);
    } else if (!isPokemonTheme && !isEnd && !isStart && (row + col) % 2 === 1) {
      // Estrella ornamental sutil para temas clásicos
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = skin.tileAccent;
      ctx.beginPath();
      ctx.arc(x + cell * 0.56, y + cell * 0.58, cell * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Indicadores planos en bases de escalera y cabezas/colas de serpiente
    const outLink = linkFromMap.get(t);
    const inLink = linkToMap.get(t);
    if (outLink) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + cell * 0.5, y + cell * 0.56, cell * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = outLink.kind === "ladder" ? "rgba(74,222,128,0.38)" : "rgba(239,68,68,0.38)";
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = outLink.kind === "ladder" ? "#fde047" : "#f87171";
      ctx.stroke();
      ctx.restore();
    } else if (inLink) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + cell * 0.5, y + cell * 0.56, cell * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = inLink.kind === "ladder" ? "rgba(250,204,21,0.35)" : "rgba(192,132,252,0.34)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = inLink.kind === "ladder" ? "#fef08a" : "#e9d5ff";
      ctx.stroke();
      ctx.restore();
    }
  }

  // Paso 2: Gran emblema central de Estadio Pokémon (o Brújula Dorada en temas clásicos)
  if (isPokemonTheme) {
    ctx.save();
    // Líneas blancas del campo de Estadio Pokémon
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, size - 52, size - 52);
    ctx.beginPath();
    ctx.moveTo(26, size / 2);
    ctx.lineTo(size - 26, size / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Gran Poké Ball translúcida en el centro del Estadio
    drawStylizedPokeball(ctx, size / 2, size / 2, size * 0.24, "poke", 0.24);
  } else {
    // Emblema dorado central en temas clásicos
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = skin.tileAccent;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Paso 3: Números en cápsulas de alto contraste, flechas de recorrido y etiquetas SALIDA/META
  for (let t = 1; t <= state.maxTile; t++) {
    const { row, col } = tileGridCoord(t, n);
    const x = col * cell;
    const y = (n - 1 - row) * cell;
    const isStart = t === 1;
    const isEnd = t === state.maxTile;

    if (t < state.maxTile) {
      const nxt = tileGridCoord(t + 1, n);
      const arrow = nxt.row > row ? "▲" : nxt.col > col ? "▸" : "◂";
      ctx.fillStyle = isPokemonTheme ? "rgba(255,255,255,0.45)" : "rgba(15,23,42,0.28)";
      ctx.font = `900 ${Math.round(cell * 0.18)}px system-ui`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(arrow, x + cell - cell * 0.08, y + cell - cell * 0.06);
    }

    // Cápsula de número siempre 100% legible sobre cualquier bioma
    const pillW = cell * (t >= 100 ? 0.56 : t >= 10 ? 0.44 : 0.34);
    const pillH = cell * 0.3;
    const px = x + cell * 0.07;
    const py = y + cell * 0.07;
    ctx.save();
    ctx.fillStyle = isEnd ? "#78350f" : isPokemonTheme ? "rgba(15,23,42,0.78)" : "rgba(15,23,42,0.72)";
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 10);
    ctx.fill();
    ctx.strokeStyle = isEnd ? "#fde047" : "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isEnd ? "#fef08a" : "#ffffff";
    ctx.font = `900 ${Math.round(cell * 0.22)}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(t), px + pillW / 2, py + pillH / 2 + 1);
    ctx.restore();

    if (isStart) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${Math.round(cell * 0.2)}px "Baloo 2", system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("SALIDA", x + cell * 0.5, y + cell * 0.9);
    } else if (isEnd) {
      ctx.font = `900 ${Math.round(cell * 0.36)}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("👑", x + cell * 0.5, y + cell * 0.58);
      ctx.fillStyle = "#fef08a";
      ctx.font = `900 ${Math.round(cell * 0.16)}px "Baloo 2", system-ui`;
      ctx.fillText(isPokemonTheme ? "LIGA" : "META", x + cell * 0.5, y + cell * 0.87);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildLadder3D(from: THREE.Vector3, to: THREE.Vector3, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.18);

  const woodMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.85, roughness: 0.24 });

  const railGeo = new THREE.CylinderGeometry(0.052, 0.052, len, 12);
  const capGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

  for (const sign of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, woodMat);
    rail.position.copy(mid).addScaledVector(perp, sign);
    rail.position.y = 0.16;
    rail.quaternion.copy(quat);
    rail.castShadow = true;
    group.add(rail);

    for (const endPt of [from, to]) {
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.copy(endPt).addScaledVector(perp, sign);
      cap.position.y = 0.16;
      group.add(cap);
    }
  }

  const rungs = Math.max(4, Math.floor(len / 0.38));
  const rungGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.38, 10);
  const rungQuat = new THREE.Quaternion().setFromUnitVectors(up, perp.clone().normalize());
  for (let i = 1; i < rungs; i++) {
    const t = i / rungs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    const rung = new THREE.Mesh(rungGeo, woodMat);
    rung.position.set(p.x, 0.16, p.z);
    rung.quaternion.copy(rungQuat);
    rung.castShadow = true;
    group.add(rung);
  }
  return group;
}

// Los 4 serpentinos icónicos garantizados en tablero 7×7 (Arbok, Milotic, Gyarados, Rayquaza) + 4 extra en 10×10
const POKEMON_SNAKE_DEXES = [24, 350, 130, 384, 208, 336, 148, 23];

function buildSnake3D(
  from: THREE.Vector3,
  to: THREE.Vector3,
  primaryHex: string,
  stripeHex: string,
  seed: number,
  isPokemonTheme: boolean,
  snakeIndex: number,
  registerAnimatedProp: (entry: { mixer: THREE.AnimationMixer | null; rig: ProceduralRig | null; slot: THREE.Group; phase: number }) => void,
  registerDispose: (fn: () => void) => void,
  isDisposed: () => boolean,
): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.5, dir.length());
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

  if (isPokemonTheme) {
    // SIN tripa morada: el Pokémon 3D real (Arbok, Milotic, Gyarados, Rayquaza...)
    // va ACOSTADO directamente sobre el tablero cubriendo el tramo desde la cabeza (from) hasta la cola (to).
    const headHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.032, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xef4444,
        emissiveIntensity: 0.65,
        metalness: 0.7,
        roughness: 0.2,
      }),
    );
    headHalo.rotation.x = Math.PI / 2;
    headHalo.position.set(from.x, 0.045, from.z);
    group.add(headHalo);

    const tailHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.024, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xe9d5ff,
        emissive: new THREE.Color(primaryHex),
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.3,
      }),
    );
    tailHalo.rotation.x = Math.PI / 2;
    tailHalo.position.set(to.x, 0.042, to.z);
    group.add(tailHalo);

    const dex = POKEMON_SNAKE_DEXES[snakeIndex % POKEMON_SNAKE_DEXES.length]!;
    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const slot = new THREE.Group();
    slot.position.set(mid.x, 0.06, mid.z);
    group.add(slot);

    let cancelled = false;
    let innerDispose = () => {};
    registerDispose(() => {
      cancelled = true;
      innerDispose();
    });

    void loadPokemonGltf(dex, { priority: true, maxBytes: 12_000_000 }).then((cached) => {
      if (cancelled || isDisposed() || !cached) return;
      const inst = instantiatePokemon3D(cached, {
        targetHeight: 1.0,
        finish: "plastic",
        castShadow: true,
        animate: true,
        uniformVolume: false,
      });
      if (cancelled || isDisposed()) {
        inst.dispose();
        return;
      }

      // Avanzar 1 frame la animación antes de medir la caja para que modelos flotantes
      // (como Milotic o Rayquaza) queden pegados al ras del tablero en vez de flotar arriba
      if (inst.mixer) inst.mixer.update(0.016);
      inst.root.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(inst.root);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);

      const poseGroup = new THREE.Group();
      poseGroup.add(inst.root);

      const isUpright = rawSize.y > rawSize.z * 1.1;
      if (isUpright) {
        // Modelos erguidos (Arbok, Milotic, Gyarados): reclinar ~83° para que su cuerpo
        // quede pegado al tablero a lo largo del tramo y su rostro/capucha mire hacia arriba.
        poseGroup.rotation.x = -Math.PI * 0.46;
        // Tras rotar -X, la cabeza (+Y) apunta hacia -Z y la cola hacia +Z -> alinear -Z hacia `from`
        slot.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      } else {
        // Modelos naturalmente horizontales (Rayquaza, Seviper, Ekans): panza al tablero,
        // cabeza (+Z) en `from` y cola (-Z) estirada hasta `to`.
        slot.rotation.y = Math.atan2(from.x - to.x, from.z - to.z);
      }

      poseGroup.updateMatrixWorld(true);
      const posedBox = new THREE.Box3().setFromObject(poseGroup);
      const pSize = new THREE.Vector3();
      posedBox.getSize(pSize);

      // Escalar proporcionalmente para cubrir ~92% de la distancia real entre cabeza y cola al ras del tablero
      const targetSpan = Math.min(len * 0.94, Math.max(len * 0.84, 2.6));
      const sSpan = targetSpan / Math.max(pSize.z, 0.001);
      const maxH = 1.05 / Math.max(pSize.y, 0.001);
      const maxW = 1.55 / Math.max(pSize.x, 0.001);
      const sXY = Math.min(sSpan, maxH, maxW);
      const sZ = Math.min(sSpan, sXY * 1.48);

      const scaleHolder = new THREE.Group();
      scaleHolder.add(poseGroup);
      scaleHolder.scale.set(sXY, sXY, sZ);

      // Re-centrar exactamente entre `from` y `to` y apoyar su base al ras del tablero
      scaleHolder.updateMatrixWorld(true);
      const finalBox = new THREE.Box3().setFromObject(scaleHolder);
      const finalCenter = new THREE.Vector3();
      finalBox.getCenter(finalCenter);
      scaleHolder.position.set(-finalCenter.x, -finalBox.min.y, -finalCenter.z);

      slot.add(scaleHolder);
      innerDispose = inst.dispose;
      registerAnimatedProp({ mixer: inst.mixer, rig: inst.rig, slot, phase: seed });
    });

    return group;
  }

  const pts: THREE.Vector3[] = [];
  const segs = 9;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    const wave = Math.sin(t * Math.PI * 3.0 + seed) * 0.34 * Math.sin(t * Math.PI);
    p.addScaledVector(perp, wave);
    p.y = 0.14 + Math.sin(t * Math.PI) * 0.1;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  // Tema clásico: Cobra Real 3D esculpida con capucha desplegada, colmillos, ojos y lengua bífida
  const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.095, 12, false);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    roughness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const body = new THREE.Mesh(tubeGeo, bodyMat);
  body.castShadow = true;
  group.add(body);

  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(stripeHex),
    roughness: 0.3,
    metalness: 0.2,
    clearcoat: 0.5,
  });
  const ringGeo = new THREE.TorusGeometry(0.1, 0.024, 8, 16);
  for (let i = 1; i <= 7; i++) {
    const u = i / 8;
    const pos = curve.getPoint(u);
    const tan = curve.getTangent(u);
    const ring = new THREE.Mesh(ringGeo, stripeMat);
    ring.position.copy(pos);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    group.add(ring);
  }

  const headGroup = new THREE.Group();
  headGroup.position.copy(from).setY(0.24);
  const startTan = curve.getTangent(0);
  headGroup.rotation.y = Math.atan2(-startTan.x, -startTan.z);

  // Capucha de cobra desplegada
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), bodyMat);
  hood.scale.set(1.25, 1.1, 0.35);
  hood.position.set(0, -0.02, -0.06);
  hood.castShadow = true;
  headGroup.add(hood);

  const hoodMark = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 18), stripeMat);
  hoodMark.position.set(0, -0.02, 0.025);
  headGroup.add(hoodMark);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), bodyMat);
  cranium.scale.set(1.08, 0.78, 1.38);
  cranium.position.set(0, 0.05, 0.06);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), eyeMat);
    eye.position.set(s * 0.088, 0.1, 0.15);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), pupilMat);
    pup.position.set(s * 0.092, 0.105, 0.185);
    headGroup.add(eye, pup);
  }

  const tongueMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tongueStem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.15), tongueMat);
  tongueStem.position.set(0, 0.02, 0.3);
  headGroup.add(tongueStem);

  group.add(headGroup);
  return group;
}

function buildFloatingCloud(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.88 });
  for (const [x, y, z, r] of [
    [0, 0, 0, 0.34],
    [-0.28, -0.04, 0.04, 0.24],
    [0.28, -0.03, -0.03, 0.25],
    [0.08, 0.12, 0.06, 0.22],
  ] as const) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 10, 8), mat);
    puff.position.set(x * scale, y * scale, z * scale);
    g.add(puff);
  }
  return g;
}

interface TokenVisual {
  group: THREE.Group;
  modelSlot: THREE.Group;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  currentPos: THREE.Vector3;
  queue: THREE.Vector3[];
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  rig: ProceduralRig | null;
  isWalkingClip: boolean;
  isLoadingBall: boolean;
  idlePhase: number;
  baseY: number;
  dispose: () => void;
}

export function BoardSnakes3D({
  state,
  skin,
  sceneBg = "stadium",
  tokenFinish = "plastic",
  preview = false,
  className = "",
}: {
  state: SnakesState;
  skin: SnakesSkinDef;
  sceneBg?: SceneBg;
  tokenFinish?: TokenFinishPref;
  preview?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tokensRef = useRef<Map<string, TokenVisual>>(new Map());
  const dieRef = useRef<{
    group: THREE.Group;
    ripple: THREE.Mesh;
    anim: { start: number; from: THREE.Quaternion; to: THREE.Quaternion } | null;
    rippleStart: number;
    lastSeq: number;
  } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const boardWorldSize = 9.4;
  const tileSize = boardWorldSize / state.gridSize;
  const playersKey = state.players.map((p) => `${p.id}:${p.tokenDex}`).join("|");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.48;

    // Skybox 360° dinámico
    const skyTex = makeSkyboxTexture(sceneBg);
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(68, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
    );
    scene.add(skyMesh);

    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 150);
    camera.position.set(0, 10.6, 10.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0.1);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.autoRotate = preview;
    controls.autoRotateSpeed = 0.85;
    controls.minDistance = 6.2;
    controls.maxDistance = 22;
    controls.maxPolarAngle = 1.25;

    // Iluminación estudio 3 puntos igual que Monopoly 3D
    const hemi = new THREE.HemisphereLight(
      sceneBg === "night" ? 0x8bb6ff : sceneBg === "sunset" ? 0xffcaa0 : 0xe3f4ff,
      0x403122,
      sceneBg === "night" ? 0.72 : 1.05,
    );
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(sceneBg === "sunset" ? 0xffba78 : 0xfff6e5, 2.25);
    sun.position.set(8, 15, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x7cc4ff, 0.72);
    fill.position.set(-8, 7, -6);
    scene.add(fill);

    // Partículas ambientales doradas flotantes
    const pRand = seededRandom(5512);
    const pCount = 72;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (pRand() - 0.5) * 16;
      pPos[i * 3 + 1] = 0.7 + pRand() * 5.8;
      pPos[i * 3 + 2] = (pRand() - 0.5) * 16;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: 0xffe58f,
        size: 0.14,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(particles);

    // Mesa de madera de lujo + marco biselado con moldura dorada y remaches
    const woodTex = makeWoodTexture();
    const table = new THREE.Mesh(
      new RoundedBoxGeometry(boardWorldSize + 4.4, 0.6, boardWorldSize + 4.4, 4, 0.18),
      new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.5, clearcoat: 0.35 }),
    );
    table.position.y = -0.44;
    table.receiveShadow = true;
    scene.add(table);

    const base = new THREE.Mesh(
      new RoundedBoxGeometry(boardWorldSize + 0.64, 0.34, boardWorldSize + 0.64, 3, 0.08),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.frameColor), roughness: 0.35, metalness: 0.25 }),
    );
    base.position.y = -0.14;
    base.receiveShadow = true;
    base.castShadow = true;
    scene.add(base);

    const goldRim = new THREE.Mesh(
      new RoundedBoxGeometry(boardWorldSize + 0.74, 0.07, boardWorldSize + 0.74, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.86, roughness: 0.22 }),
    );
    goldRim.position.y = -0.19;
    scene.add(goldRim);

    const studGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const studMat = new THREE.MeshStandardMaterial({ color: 0xffcb05, metalness: 0.88, roughness: 0.2 });
    const halfE = boardWorldSize / 2 + 0.24;
    for (const [sx, sz] of [[-halfE, -halfE], [halfE, -halfE], [-halfE, halfE], [halfE, halfE]] as const) {
      const stud = new THREE.Mesh(studGeo, studMat);
      stud.position.set(sx, 0.05, sz);
      scene.add(stud);
    }

    // Diorama 3D alrededor del tablero (montañas nevadas, pinos, balizas y nubes flotantes)
    const isNeon = skin.id.includes("neon");
    const mtnRegion = isNeon ? "paldea" : "kanto";
    const beacons: THREE.Mesh[] = [];
    for (const [mx, mz, mh, seed] of [
      [-5.9, -4.6, 1.35, 1.1],
      [-5.5, -3.1, 0.95, 2.4],
      [5.9, -4.5, 1.4, 3.7],
      [5.6, -2.9, 0.9, 4.9],
    ] as const) {
      const mtn = buildDetailedMountain(mh * 0.78, mh, seed, mtnRegion);
      mtn.position.set(mx, -0.14, mz);
      scene.add(mtn);
    }
    for (const [tx, tz, sc, seed] of [
      [-5.9, -1.2, 1.25, 1.2],
      [-5.7, 0.4, 1.1, 2.1],
      [-6.0, 2.1, 1.3, 3.3],
      [-5.8, 3.8, 1.15, 4.2],
      [5.9, -1.1, 1.25, 5.1],
      [6.0, 0.8, 1.15, 6.2],
      [5.8, 2.5, 1.25, 7.3],
    ] as const) {
      const tree = buildDetailedTree(sc, seed);
      tree.position.set(tx, -0.14, tz);
      scene.add(tree);
    }
    for (const [bx, bz, col] of [
      [-5.7, 5.1, 0x22c55e],
      [5.7, -5.4, 0xfacc15],
    ] as const) {
      const b = buildGymBeacon(col);
      b.group.position.set(bx, -0.14, bz);
      scene.add(b.group);
      beacons.push(b.gem);
    }
    const clouds: THREE.Group[] = [];
    for (const [cx, cy, cz, sc] of [
      [-3.8, 3.2, -4.8, 1.15],
      [3.6, 3.5, -4.2, 1.05],
      [0.4, 3.8, -5.3, 1.25],
    ] as const) {
      const cl = buildFloatingCloud(sc);
      cl.position.set(cx, cy, cz);
      scene.add(cl);
      clouds.push(cl);
    }

    // Tablero ilustrado de alta resolución
    const boardTex = makeSnakesBoardTexture(stateRef.current, skin);
    const boardPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(boardWorldSize, boardWorldSize),
      new THREE.MeshPhysicalMaterial({ map: boardTex, roughness: 0.52, clearcoat: 0.25 }),
    );
    boardPlane.rotation.x = -Math.PI / 2;
    boardPlane.position.y = 0.04;
    boardPlane.receiveShadow = true;
    scene.add(boardPlane);

    // Escaleras y serpientes 3D esculpidas (con modelos 3D .glb reales de Arbok/Ekans/Gyarados/Rayquaza en modo Pokémon)
    const isPokemonTheme = skin.id.includes("pokemon");
    const animatedProps: { mixer: THREE.AnimationMixer | null; rig: ProceduralRig | null; slot: THREE.Group; phase: number }[] = [];
    const extraDisposables: (() => void)[] = [];
    let snakeCounter = 0;
    stateRef.current.links.forEach((link, idx) => {
      const pFrom = tileWorldPos(link.from, stateRef.current.gridSize, tileSize);
      const pTo = tileWorldPos(link.to, stateRef.current.gridSize, tileSize);
      if (link.kind === "ladder") {
        scene.add(buildLadder3D(pFrom, pTo, skin.ladderColor));
      } else {
        scene.add(
          buildSnake3D(
            pFrom,
            pTo,
            skin.snakePrimary,
            skin.snakeStripe,
            idx * 1.9,
            isPokemonTheme,
            snakeCounter++,
            (entry) => animatedProps.push(entry),
            (fn) => extraDisposables.push(fn),
            () => disposed,
          ),
        );
      }
    });

    // Dado 3D físico en la charola lateral derecha + onda expansiva al aterrizar
    const dieFaceValues = [3, 4, 1, 6, 2, 5];
    const dieMaterials = dieFaceValues.map(
      (v) => new THREE.MeshPhysicalMaterial({ map: makeDieTexture(v), roughness: 0.22, clearcoat: 0.65 }),
    );
    const dieMesh = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.86, 3, 0.12), dieMaterials);
    dieMesh.castShadow = true;
    const dieGroup = new THREE.Group();
    dieGroup.add(dieMesh);
    dieGroup.position.set(5.9, 0.34, 4.1);
    scene.add(dieGroup);

    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffcb05,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      }),
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(5.9, -0.1, 4.1);
    scene.add(ripple);

    dieRef.current = {
      group: dieGroup,
      ripple,
      anim: null,
      rippleStart: 0,
      lastSeq: stateRef.current.rollSeq,
    };

    // Fichas 3D REALES (Pokémon .glb animados O fichas clásicas 3D)
    const tokenMap = new Map<string, TokenVisual>();
    stateRef.current.players.forEach((p, idx) => {
      const group = new THREE.Group();

      // Pedestal metálico delgado solo en acabado Metalizado
      const showMetalBase = tokenFinish === "metal";
      if (showMetalBase) {
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.27, 0.07, 24),
          new THREE.MeshPhysicalMaterial({ color: 0xb4becb, metalness: 0.94, roughness: 0.24, clearcoat: 0.5 }),
        );
        ped.position.y = 0.035;
        ped.castShadow = true;
        group.add(ped);
      }

      const shadowDisk = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 24),
        new THREE.MeshBasicMaterial({ color: 0x0b1222, transparent: true, opacity: 0.3, depthWrite: false }),
      );
      shadowDisk.rotation.x = -Math.PI / 2;
      shadowDisk.position.y = 0.008;
      group.add(shadowDisk);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.27, 0.33, 28),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(p.color),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      group.add(ring);

      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 1.3, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(p.color),
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      beacon.position.y = 0.66;
      beacon.visible = false;
      group.add(beacon);

      const modelSlot = new THREE.Group();
      const baseY = showMetalBase ? 0.075 : 0.006;
      modelSlot.position.y = baseY;
      group.add(modelSlot);

      const startP = tileWorldPos(p.pos, stateRef.current.gridSize, tileSize);
      startP.x += ((idx % 2) - 0.5) * 0.28;
      startP.z += (Math.floor(idx / 2) - 0.5) * 0.28;
      group.position.copy(startP);
      scene.add(group);

      let cancelled = false;
      let innerDispose = () => {};
      const tv: TokenVisual = {
        group,
        modelSlot,
        ring,
        beacon,
        currentPos: startP.clone(),
        queue: [],
        mixer: null,
        idleAction: null,
        walkAction: null,
        rig: null,
        isWalkingClip: false,
        isLoadingBall: false,
        idlePhase: idx * 1.3,
        baseY,
        dispose: () => {
          cancelled = true;
          innerDispose();
        },
      };

      if (p.tokenDex < 0) {
        const cl = buildClassicToken3D(p.tokenDex, tokenFinish, 0.72);
        modelSlot.add(cl.root);
        innerDispose = cl.dispose;
      } else {
        const ball = buildLoadingPokeball(0.18);
        modelSlot.add(ball.group);
        tv.isLoadingBall = true;
        innerDispose = ball.dispose;

        void loadPokemonGltf(p.tokenDex, { priority: true, maxBytes: 15_000_000 }).then((cached) => {
          if (cancelled || disposed) return;
          if (cached) {
            const inst = instantiatePokemon3D(cached, {
              targetHeight: 0.88,
              finish: tokenFinish,
              castShadow: true,
              animate: true,
              uniformVolume: true,
            });
            if (cancelled || disposed) {
              inst.dispose();
              return;
            }
            innerDispose();
            while (modelSlot.children.length > 0) modelSlot.remove(modelSlot.children[0]!);
            modelSlot.add(inst.root);
            tv.mixer = inst.mixer;
            tv.idleAction = inst.idleAction;
            tv.walkAction = inst.walkAction;
            tv.rig = inst.rig;
            tv.isLoadingBall = false;
            innerDispose = inst.dispose;
          }
        });
      }

      tokenMap.set(p.id, tv);
    });
    tokensRef.current = tokenMap;

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      if (document.hidden) {
        clock.getDelta();
        return;
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const st = stateRef.current;
      const curPlayer = st.players[st.turnIdx];

      particles.rotation.y = t * 0.04;
      for (let i = 0; i < beacons.length; i++) {
        beacons[i]!.rotation.y = t * 1.4 + i;
        beacons[i]!.position.y = 0.34 + Math.sin(t * 2.2 + i) * 0.06;
      }
      for (let i = 0; i < clouds.length; i++) {
        clouds[i]!.position.x += Math.sin(t * 0.3 + i * 2) * dt * 0.08;
      }
      for (const ap of animatedProps) {
        if (ap.mixer) ap.mixer.update(dt * 0.9);
        if (ap.rig && !ap.mixer) ap.rig.update(t, false, true, ap.phase);
        else if (!ap.mixer && !ap.rig) {
          ap.slot.scale.y = 1 + Math.sin(t * 2.5 + ap.phase) * 0.04;
        }
      }

      // Animación del dado 3D
      const dObj = dieRef.current;
      if (dObj?.anim) {
        const k = Math.min(1, (performance.now() - dObj.anim.start) / 680);
        const ease = 1 - Math.pow(1 - k, 3);
        const spin = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0.5, 0.7).normalize(),
          (1 - ease) * Math.PI * 4,
        );
        dObj.group.quaternion.copy(spin.multiply(dObj.anim.from.clone().slerp(dObj.anim.to, ease)));
        dObj.group.position.y = 0.34 + Math.sin(k * Math.PI) * 1.1;
        if (k >= 1) {
          dObj.group.position.y = 0.34;
          dObj.anim = null;
          dObj.rippleStart = performance.now();
        }
      }
      if (dObj && dObj.rippleStart > 0) {
        const el = (performance.now() - dObj.rippleStart) / 750;
        const rMat = dObj.ripple.material as THREE.MeshBasicMaterial;
        if (el >= 1) {
          rMat.opacity = 0;
          dObj.rippleStart = 0;
        } else {
          dObj.ripple.scale.setScalar(1 + el * 3.8);
          rMat.opacity = (1 - el) * 0.78;
        }
      }

      // Animación viva de cada figura 3D (caminata paso a paso + escaleras/serpientes + idle)
      for (const [id, tv] of tokenMap) {
        const isTurn = curPlayer?.id === id && !st.winnerId;
        const nextPt = tv.queue[0];
        const wantWalk = nextPt != null;

        if (tv.mixer) {
          if (tv.walkAction && wantWalk !== tv.isWalkingClip) {
            tv.isWalkingClip = wantWalk;
            if (wantWalk) {
              tv.idleAction?.fadeOut(0.14);
              tv.walkAction.reset().fadeIn(0.14).play();
            } else {
              tv.walkAction.fadeOut(0.18);
              tv.idleAction?.reset().fadeIn(0.18).play();
            }
          }
          tv.mixer.update(dt * (wantWalk ? 1.35 : isTurn ? 1.05 : 0.75));
        }
        if (tv.rig && (!tv.mixer || (wantWalk && !tv.walkAction))) {
          tv.rig.update(t, wantWalk, isTurn, tv.idlePhase);
        }
        if (tv.isLoadingBall) tv.modelSlot.rotation.y += dt * 3.5;

        if (nextPt) {
          const dx = nextPt.x - tv.currentPos.x;
          const dz = nextPt.z - tv.currentPos.z;
          const dist = Math.hypot(dx, dz);
          const step = dt * 4.4;
          if (dist <= step || dist < 0.01) {
            tv.currentPos.copy(nextPt);
            tv.queue.shift();
          } else {
            tv.currentPos.x += (dx / dist) * step;
            tv.currentPos.z += (dz / dist) * step;
            if (!tv.isLoadingBall) {
              tv.modelSlot.rotation.y = Math.atan2(dx, dz);
            }
          }
          const hop = Math.sin(Math.min(1, dist) * Math.PI) * 0.34;
          tv.group.position.set(tv.currentPos.x, 0.04 + hop, tv.currentPos.z);
          tv.modelSlot.position.y = tv.baseY;
        } else {
          tv.group.position.set(tv.currentPos.x, 0.04, tv.currentPos.z);
          const hasSkel = Boolean(tv.rig || tv.idleAction);
          const bob = isTurn
            ? Math.abs(Math.sin(t * 4.4)) * (hasSkel ? 0.06 : 0.14)
            : hasSkel
              ? 0
              : Math.abs(Math.sin(t * 2.2 + tv.idlePhase)) * 0.04;
          tv.modelSlot.position.y = tv.baseY + bob;
        }

        tv.beacon.visible = isTurn;
        tv.ring.scale.setScalar(isTurn ? 1.16 + Math.sin(t * 5) * 0.08 : 1);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      for (const tv of tokenMap.values()) tv.dispose();
      tokenMap.clear();
      for (const fn of extraDisposables) fn();
      boardTex.dispose();
      woodTex.dispose();
      skyTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [state.mode, skin.id, sceneBg, tokenFinish, tileSize, playersKey]);

  // Encolar recorrido paso a paso + activar giro del dado 3D
  useEffect(() => {
    if (dieRef.current && state.lastDie && state.rollSeq !== dieRef.current.lastSeq) {
      dieRef.current.lastSeq = state.rollSeq;
      dieRef.current.anim = {
        start: performance.now(),
        from: dieRef.current.group.quaternion.clone(),
        to: dieQuaternion(state.lastDie),
      };
    }

    state.players.forEach((p, idx) => {
      const tv = tokensRef.current.get(p.id);
      if (!tv) return;
      const offX = ((idx % 2) - 0.5) * 0.28;
      const offZ = (Math.floor(idx / 2) - 0.5) * 0.28;
      if (state.lastMove && state.lastMove.playerId === p.id && state.lastMove.path.length > 0) {
        tv.queue = state.lastMove.path.map((tile) => {
          const pt = tileWorldPos(tile, state.gridSize, tileSize);
          pt.x += offX;
          pt.z += offZ;
          return pt;
        });
      } else {
        const dest = tileWorldPos(p.pos, state.gridSize, tileSize);
        dest.x += offX;
        dest.z += offZ;
        if (tv.queue.length === 0 && tv.currentPos.distanceTo(dest) > 0.05) {
          tv.queue = [dest];
        }
      }
    });
  }, [state, tileSize]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full select-none overflow-hidden rounded-3xl border-4 border-[#1b2a4a] bg-[#0a1426] shadow-2xl ${className}`}
      role="img"
      aria-label="Tablero 3D de Serpientes y Escaleras. Arrastra para rotar la cámara."
    />
  );
}
