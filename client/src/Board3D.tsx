// Tablero 3D (three.js / WebGL):
// - Escenarios/fondos 360° seleccionables (Estadio Pokémon, Atardecer Johto, Sala Entrenador, Noche Liga).
// - Relieve 3D sobre el tablero (montañas/monumentos de la región, mesa biselada con moldura metálica,
//   partículas ambientales, brillo de agua, onda expansiva al tirar dados y haz luminoso del turno activo).
// - Figuras 3D esculpidas en relieve volumétrico PBR (estilo Escarlata/Púrpura) para TODOS los 1,025 Pokémon
//   + soporte real de GLTFLoader (.glb/.gltf locales o subidos desde la UI).
// - Billetes 3D detallados en charola del banco y pool reutilizable de geometrías/materiales (0 fugas GPU).
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { BoardDef, GameState, SpaceDef } from "../../server/src/boards";
import {
  getCustomModelUrl,
  pokemonImage,
  subscribeCustomModels,
} from "./pokemonImages";
import {
  buildClassicToken3D,
  buildLoadingPokeball,
  instantiatePokemon3D,
  loadPokemonGltf,
  resolveFigurineFinish,
  type ProceduralRig,
  type ResolvedFigurineFinish,
} from "./pokemon3d";
import {
  buildCenterShowpiece3D,
  buildDetailedMountain,
  buildDetailedTree,
  buildGymBeacon,
  createDetailedBuildingFactory,
  type DetailedBuildingFactory,
} from "./boardProps3D";
import { BILL_DEFS } from "./physical";
import {
  boardTheme,
  type CameraMode,
  type QualityMode,
  type SceneBg,
  type TokenFinishPref,
} from "./boardTheme";
export {
  BOARD_THEMES,
  SCENE_BG_OPTIONS,
  boardTheme,
  type BoardTheme,
  type CameraMode,
  type QualityMode,
  type SceneBg,
  type TokenFinishPref,
} from "./boardTheme";

interface Board3DProps {
  board: BoardDef;
  state: GameState | null;
  onTile: (space: SpaceDef) => void;
  highlightSpaces?: Set<number>;
  cameraMode?: CameraMode;
  sceneBg?: SceneBg;
  quality?: QualityMode;
  tokenFinish?: TokenFinishPref;
  showTileFigures?: boolean;
  cinematicCam?: boolean;
  preview?: boolean;
  className?: string;
  overlay?: ReactNode;
  onFallback?: () => void;
}

// ---------- imágenes (arte oficial) con caché CORS-safe ----------
const imageCache = new Map<string, HTMLImageElement>();
const imageWaiters = new Map<string, (() => void)[]>();

function loadArtwork(url: string, onReady: () => void): HTMLImageElement | null {
  const cached = imageCache.get(url);
  if (cached?.complete && cached.naturalWidth > 0) return cached;
  const waiters = imageWaiters.get(url) ?? [];
  waiters.push(onReady);
  imageWaiters.set(url, waiters);
  if (!cached) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      for (const cb of imageWaiters.get(url) ?? []) cb();
      imageWaiters.delete(url);
    };
    img.onerror = () => {
      imageWaiters.delete(url);
    };
    img.src = url;
    imageCache.set(url, img);
  }
  return null;
}

function groupColor(board: BoardDef, space: SpaceDef): string | undefined {
  if (!space.group) return undefined;
  return board.groups.find((g) => g.id === space.group)?.color;
}

function wrapName(ctx: CanvasRenderingContext2D, name: string, maxWidth: number): string[] {
  const words = name.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function drawPokeball(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = "#e3350d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(cx - r, cy - r * 0.09, r * 2, r * 0.18);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = "#1b2a4a";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = r * 0.06;
  ctx.stroke();
  ctx.restore();
}

// ---------- tema fiel a cada edición física (importado desde ./boardTheme) ----------

// Variantes de Poké Ball de los ferrocarriles originales.
function ballVariant(name: string): { top: string; band: string; mark?: string } {
  if (name.includes("Super")) return { top: "#2a75bb", band: "#1b2a4a", mark: "red" };
  if (name.includes("Ultra")) return { top: "#2b2b2b", band: "#1b2a4a", mark: "yellow" };
  if (name.includes("Master")) return { top: "#7b4bb7", band: "#1b2a4a", mark: "pink" };
  return { top: "#e3350d", band: "#1b2a4a" };
}

function drawBallVariant(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, name: string) {
  const v = ballVariant(name);
  ctx.save();
  ctx.shadowColor = "rgba(27,42,74,0.35)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = v.top;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  if (v.mark === "red") {
    ctx.fillStyle = "#e3350d";
    ctx.beginPath(); ctx.arc(cx - r * 0.48, cy - r * 0.52, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.48, cy - r * 0.52, r * 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (v.mark === "yellow") {
    ctx.fillStyle = "#ffcb05";
    ctx.fillRect(cx - r * 0.72, cy - r * 0.78, r * 0.34, r * 0.55);
    ctx.fillRect(cx + r * 0.38, cy - r * 0.78, r * 0.34, r * 0.55);
  } else if (v.mark === "pink") {
    ctx.fillStyle = "#f2a7c3";
    ctx.beginPath(); ctx.arc(cx - r * 0.5, cy - r * 0.55, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.5, cy - r * 0.55, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${r * 0.42}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("M", cx, cy - r * 0.38);
  }
  ctx.fillStyle = v.band;
  ctx.fillRect(cx - r, cy - r * 0.09, r * 2, r * 0.18);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = "#1b2a4a";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = r * 0.055;
  ctx.stroke();
  ctx.restore();
}

// Textura de casilla optimizada (320px móvil / 384px escritorio) sin círculos blancos lavados.
function makeTileTexture(board: BoardDef, space: SpaceDef, maxAniso: number, size: number): THREE.CanvasTexture {
  const theme = boardTheme(board);
  const S = size;
  const k = S / 448;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;

  const draw = () => {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const W = 448;
    const grad = ctx.createLinearGradient(0, 0, 0, W);
    grad.addColorStop(0, theme.tileBg);
    grad.addColorStop(1, theme.tileBg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, W);

    const color = groupColor(board, space);
    const isProp = space.kind === "property" || space.kind === "location";
    const bandH = 62;
    const bandY = theme.bandOuter ? W - bandH : 0;
    if (color && isProp) {
      ctx.fillStyle = color;
      ctx.fillRect(0, bandY, W, bandH);
      const shine = ctx.createLinearGradient(0, bandY, W, bandY + bandH);
      shine.addColorStop(0, "rgba(255,255,255,0.42)");
      shine.addColorStop(0.5, "rgba(255,255,255,0)");
      shine.addColorStop(1, "rgba(0,0,0,0.16)");
      ctx.fillStyle = shine;
      ctx.fillRect(0, bandY, W, bandH);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, theme.bandOuter ? bandY : bandY + bandH - 4, W, 4);
    }

    const contentTop = !theme.bandOuter && color && isProp ? bandH + 8 : 14;
    const contentBottom = theme.bandOuter && color && isProp ? W - bandH - 8 : W - 12;
    ctx.textAlign = "center";

    if (space.kind === "go") {
      ctx.fillStyle = "#e3350d";
      ctx.font = `800 114px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText("SALIDA", W / 2, 190);
      ctx.beginPath();
      ctx.moveTo(W / 2 - 130, 300);
      ctx.lineTo(W / 2 + 60, 300);
      ctx.lineTo(W / 2 + 60, 262);
      ctx.lineTo(W / 2 + 150, 322);
      ctx.lineTo(W / 2 + 60, 382);
      ctx.lineTo(W / 2 + 60, 344);
      ctx.lineTo(W / 2 - 130, 344);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1b2a4a";
      ctx.font = `700 30px "Baloo 2", system-ui, sans-serif`;
      const curSym = board.currencySymbol ?? "₽";
      ctx.fillText(board.mode === "catch" ? "Cobra 2 Poké Balls" : `Cobra ${curSym}${board.goMoney} al pasar`, W / 2, 86);
    } else if (space.kind === "jail") {
      ctx.fillStyle = "#f7922c";
      ctx.fillRect(96, 70, 256, 256);
      ctx.strokeStyle = "#1b2a4a";
      ctx.lineWidth = 8;
      ctx.strokeRect(96, 70, 256, 256);
      ctx.fillStyle = "#1b2a4a";
      for (let i = 0; i < 5; i++) ctx.fillRect(128 + i * 48, 70, 13, 256);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(W / 2, 168, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1b2a4a";
      ctx.beginPath(); ctx.arc(W / 2 - 15, 158, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W / 2 + 15, 158, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#1b2a4a";
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(W / 2, 196, 18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = "#1b2a4a";
      ctx.font = `800 62px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText("CÁRCEL", W / 2, 398);
      ctx.font = `700 28px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText("Solo de visita", W / 2, 52);
    } else if (space.kind === "gotojail") {
      // Silueta estilizada de Oficial Jenny / placa en lugar de emoji plano
      ctx.fillStyle = "#1d4ed8";
      ctx.beginPath();
      ctx.arc(W / 2, 156, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffcb05";
      ctx.lineWidth = 10;
      ctx.stroke();
      drawPokeball(ctx, W / 2, 156, 52);
      ctx.fillStyle = "#1b2a4a";
      ctx.font = `800 54px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText("VE A LA", W / 2, 326);
      ctx.fillText("CÁRCEL", W / 2, 392);
    } else if (space.kind === "free") {
      ctx.fillStyle = "#e3350d";
      ctx.beginPath();
      ctx.roundRect(74, 196, 300, 84, 26);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(140, 126, 168, 84, 30);
      ctx.fill();
      ctx.fillStyle = "#bfe3f7";
      ctx.beginPath(); ctx.roundRect(158, 142, 60, 52, 12); ctx.fill();
      ctx.beginPath(); ctx.roundRect(232, 142, 60, 52, 12); ctx.fill();
      ctx.fillStyle = "#1b2a4a";
      ctx.beginPath(); ctx.arc(140, 286, 34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(308, 286, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(140, 286, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(308, 286, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1b2a4a";
      ctx.font = `800 44px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText("ESTACIONAMIENTO", W / 2, 84);
      ctx.fillText("LIBRE", W / 2, 392);
    } else if (space.kind === "chance" || space.kind === "adventure") {
      const g = ctx.createLinearGradient(0, 0, W, W);
      g.addColorStop(0, space.kind === "chance" ? "#2183a8" : "#6c3fb0");
      g.addColorStop(1, space.kind === "chance" ? "#164e78" : "#442278");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);
      drawPokeball(ctx, W / 2, 200, 92, 0.22);
      ctx.fillStyle = "#ffcb05";
      ctx.font = `800 175px "Baloo 2", system-ui, sans-serif`;
      ctx.lineWidth = 14;
      ctx.strokeStyle = "#1b2a4a";
      ctx.strokeText("?", W / 2, 250);
      ctx.fillText("?", W / 2, 250);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 38px "Baloo 2", system-ui, sans-serif`;
      const lines = wrapName(ctx, space.name, W - 30);
      lines.forEach((line, i) => ctx.fillText(line, W / 2, 376 + i * 42));
    } else if (space.kind === "community" || space.kind === "challenge") {
      const g = ctx.createLinearGradient(0, 0, W, W);
      g.addColorStop(0, space.kind === "community" ? "#e3350d" : "#f7922c");
      g.addColorStop(1, space.kind === "community" ? "#9b1c0a" : "#b85c08");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);
      drawPokeball(ctx, W / 2, 195, 96, 0.92);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 38px "Baloo 2", system-ui, sans-serif`;
      const lines = wrapName(ctx, space.name, W - 30);
      lines.forEach((line, i) => ctx.fillText(line, W / 2, 376 + i * 42));
    } else if (space.kind === "tax") {
      const g = ctx.createLinearGradient(0, 0, 0, W);
      g.addColorStop(0, "#243b63");
      g.addColorStop(1, "#14223c");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);
      ctx.fillStyle = "#ffcb05";
      ctx.font = `800 164px "Baloo 2", system-ui, sans-serif`;
      ctx.fillText(board.currencySymbol ?? "₽", W / 2, 224);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 38px "Baloo 2", system-ui, sans-serif`;
      const lines = wrapName(ctx, space.name, W - 30);
      lines.forEach((line, i) => ctx.fillText(line, W / 2, 324 + i * 42));
      if (space.sub) {
        ctx.font = `700 30px "Baloo 2", system-ui, sans-serif`;
        ctx.fillStyle = "#ffcb05";
        ctx.fillText(space.sub, W / 2, 324 + lines.length * 42 + 8);
      }
    } else {
      const nameY = contentTop + 36;
      if (space.sub && (isProp || space.kind === "lapras")) {
        ctx.fillStyle = "#35507a";
        ctx.font = `700 26px "Baloo 2", system-ui, sans-serif`;
        ctx.fillText(space.sub, W / 2, nameY);
      }
      const title = theme.dexNumber && space.dex && isProp ? `#${space.dex} ${space.name}` : space.name;
      let fontSize = 42;
      let lines: string[] = [];
      while (fontSize >= 26) {
        ctx.font = `800 ${fontSize}px "Baloo 2", system-ui, sans-serif`;
        lines = wrapName(ctx, title, W - 28);
        if (lines.every((l) => ctx.measureText(l).width <= W - 28)) break;
        fontSize -= 3;
      }
      ctx.fillStyle = "#1b2a4a";
      const titleY = nameY + (space.sub && (isProp || space.kind === "lapras") ? 42 : 6);
      lines.forEach((line, i) => ctx.fillText(line, W / 2, titleY + i * (fontSize + 2)));

      const artTop = titleY + lines.length * (fontSize + 2) + 4;
      const artBottom = contentBottom - 50;
      const artSize = Math.max(96, Math.min(242, artBottom - artTop));
      const artCx = W / 2;
      const artCy = artTop + (artBottom - artTop) / 2;

      // Halo sutil con el color del grupo en lugar de óvalo blanco duro
      if (theme.ovalArt && (isProp || space.kind === "railroad" || space.kind === "utility")) {
        ctx.save();
        const halo = ctx.createRadialGradient(artCx, artCy, artSize * 0.08, artCx, artCy, artSize * 0.54);
        halo.addColorStop(0, color ? `${color}30` : "rgba(42,117,187,0.18)");
        halo.addColorStop(0.7, color ? `${color}14` : "rgba(42,117,187,0.06)");
        halo.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(artCx, artCy, artSize * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (space.kind === "railroad" && !space.dex) {
        drawBallVariant(ctx, artCx, artCy, artSize * 0.44, space.name);
      } else {
        const url = pokemonImage(space.dex);
        const img = url ? loadArtwork(url, draw) : null;
        if (img) {
          ctx.save();
          ctx.shadowColor = "rgba(27,42,74,0.34)";
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 7;
          ctx.drawImage(img, artCx - artSize / 2, artCy - artSize / 2, artSize, artSize);
          ctx.restore();
        } else if (!space.dex) {
          ctx.fillStyle = "#ffcb05";
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const r = i % 2 === 0 ? artSize * 0.42 : artSize * 0.3;
            const px = artCx + Math.cos(a) * r;
            const py = artCy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = "#b8860b";
          ctx.stroke();
          ctx.fillStyle = "#2a75bb";
          ctx.beginPath();
          ctx.arc(artCx, artCy, artSize * 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (space.price != null && (isProp || space.kind === "railroad" || space.kind === "utility")) {
        ctx.fillStyle = "#1b2a4a";
        ctx.font = `800 36px "Baloo 2", system-ui, sans-serif`;
        if (board.mode === "catch") {
          const label = `×${space.price}`;
          const w = ctx.measureText(label).width;
          drawPokeball(ctx, W / 2 - w / 2 - 24, contentBottom - 18, 17);
          ctx.textAlign = "left";
          ctx.fillText(label, W / 2 - w / 2 + 2, contentBottom - 6);
          ctx.textAlign = "center";
        } else {
          const curSym = board.currencySymbol ?? "₽";
          ctx.font = `700 24px "Baloo 2", system-ui, sans-serif`;
          ctx.fillStyle = "#5b6b87";
          ctx.fillText("PRECIO", W / 2 - 58, contentBottom - 8);
          ctx.font = `800 38px "Baloo 2", system-ui, sans-serif`;
          ctx.fillStyle = "#1b2a4a";
          ctx.textAlign = "left";
          ctx.fillText(`${curSym}${space.price}`, W / 2 - 6, contentBottom - 6);
          ctx.textAlign = "center";
        }
      }
    }

    ctx.strokeStyle = "rgba(15,24,46,0.82)";
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, W - 7, W - 7);
    ctx.restore();
    texture.needsUpdate = true;
  };
  draw();
  if (document.fonts?.ready) void document.fonts.ready.then(draw);
  return texture;
}

// Siluetas aproximadas de las regiones para el mapa central.
const REGION_SHAPES: Record<string, [number, number][][]> = {
  kanto: [
    [[0.02,0.34],[0.08,0.16],[0.2,0.06],[0.38,0.03],[0.55,0.07],[0.7,0.03],[0.88,0.1],[0.97,0.26],[0.93,0.44],[0.84,0.52],[0.88,0.68],[0.8,0.84],[0.66,0.92],[0.54,0.8],[0.5,0.64],[0.4,0.7],[0.34,0.56],[0.2,0.58],[0.1,0.5],[0.03,0.44]],
    [[0.14,0.84],[0.26,0.78],[0.34,0.86],[0.28,0.96],[0.16,0.94]],
    [[0.44,0.86],[0.52,0.82],[0.56,0.9],[0.48,0.95]],
  ],
  johto: [
    [[0.02,0.46],[0.07,0.24],[0.2,0.1],[0.38,0.04],[0.56,0.09],[0.72,0.03],[0.9,0.12],[0.97,0.32],[0.9,0.5],[0.94,0.7],[0.84,0.88],[0.66,0.94],[0.54,0.82],[0.46,0.66],[0.34,0.76],[0.2,0.68],[0.08,0.6]],
    [[0.6,0.28],[0.7,0.24],[0.74,0.34],[0.64,0.4]],
  ],
  paldea: [
    [[0.04,0.38],[0.14,0.16],[0.34,0.05],[0.58,0.03],[0.8,0.12],[0.95,0.3],[0.96,0.56],[0.84,0.8],[0.62,0.94],[0.36,0.92],[0.14,0.74],[0.05,0.56]],
  ],
  classic: [
    [[0.05,0.05],[0.95,0.05],[0.95,0.95],[0.05,0.95]],
  ],
};

const REGION_TOWNS: Record<string, { name: string; x: number; y: number }[]> = {
  kanto: [
    { name: "Pueblo Paleta", x: 0.2, y: 0.52 },
    { name: "Ciudad Verde", x: 0.24, y: 0.36 },
    { name: "Ciudad Plateada", x: 0.3, y: 0.18 },
    { name: "Ciudad Celeste", x: 0.56, y: 0.16 },
    { name: "Ciudad Azafrán", x: 0.62, y: 0.36 },
    { name: "Ciudad Azulona", x: 0.48, y: 0.4 },
    { name: "Pueblo Lavanda", x: 0.82, y: 0.34 },
    { name: "Ciudad Carmín", x: 0.64, y: 0.56 },
    { name: "Ciudad Fucsia", x: 0.62, y: 0.78 },
    { name: "Isla Canela", x: 0.24, y: 0.87 },
  ],
  johto: [
    { name: "Pueblo Primavera", x: 0.82, y: 0.56 },
    { name: "Ciudad Cerezo", x: 0.7, y: 0.48 },
    { name: "Ciudad Malva", x: 0.58, y: 0.34 },
    { name: "Pueblo Azalea", x: 0.42, y: 0.72 },
    { name: "Ciudad Trigal", x: 0.34, y: 0.5 },
    { name: "Ciudad Iris", x: 0.24, y: 0.36 },
    { name: "Ciudad Olivo", x: 0.16, y: 0.58 },
    { name: "Ciudad Orquídea", x: 0.3, y: 0.84 },
    { name: "Pueblo Caoba", x: 0.68, y: 0.2 },
    { name: "Ciudad Endrino", x: 0.86, y: 0.3 },
  ],
  paldea: [
    { name: "Meseta", x: 0.5, y: 0.3 },
    { name: "Pueblo", x: 0.3, y: 0.62 },
    { name: "Ciudad", x: 0.7, y: 0.58 },
  ],
  classic: [
    { name: "Plaza Central", x: 0.5, y: 0.2 },
    { name: "Distrito Norte", x: 0.24, y: 0.38 },
    { name: "Avenida Dorada", x: 0.78, y: 0.36 },
    { name: "Parque Sur", x: 0.28, y: 0.78 },
    { name: "Torre Gordo", x: 0.74, y: 0.78 },
  ],
};

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Centro del tablero: mapa de la región + banner MONOPOLY diagonal + logo Pokémon
function makeCenterCanvas(board: BoardDef, size = 1280, onRedraw?: () => void): HTMLCanvasElement {
  const theme = boardTheme(board);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const k = size / 1536;

  const draw = () => {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const S = 1536;
    const rand = seededRandom(board.id.length * 7919 + 13);

    // Agua vibrante con profundidad
    const water = ctx.createRadialGradient(S * 0.5, S * 0.5, 120, S * 0.5, S * 0.5, S * 0.85);
    if (theme.mapStyle === "anime") {
      water.addColorStop(0, "#4ca1f0");
      water.addColorStop(1, "#184799");
    } else if (theme.mapStyle === "satellite") {
      water.addColorStop(0, "#85c1e8");
      water.addColorStop(1, "#3973a8");
    } else {
      water.addColorStop(0, "#97dafb");
      water.addColorStop(1, "#3e94d4");
    }
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 64; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.beginPath();
      ctx.arc(x, y, 14 + rand() * 24, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    const shapes = REGION_SHAPES[theme.region] ?? REGION_SHAPES.kanto!;
    for (const shape of shapes) {
      ctx.beginPath();
      shape.forEach(([px, py], i) => {
        const x = px * S;
        const y = py * S;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath();
      // Halo costero de agua clara
      ctx.save();
      ctx.strokeStyle = "rgba(200,245,255,0.45)";
      ctx.lineWidth = 28;
      ctx.stroke();
      ctx.restore();

      const land = ctx.createLinearGradient(0, 0, 0, S);
      if (theme.mapStyle === "anime") {
        land.addColorStop(0, "#b0e47f");
        land.addColorStop(0.55, "#7ac44c");
        land.addColorStop(1, "#559e35");
      } else if (theme.mapStyle === "satellite") {
        land.addColorStop(0, "#a8c78f");
        land.addColorStop(0.55, "#7da362");
        land.addColorStop(1, "#aea468");
      } else {
        land.addColorStop(0, "#b9eb8f");
        land.addColorStop(1, "#72c240");
      }
      ctx.fillStyle = land;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = theme.mapStyle === "anime" ? "#296330" : "rgba(62,84,44,0.75)";
      ctx.stroke();

      ctx.save();
      ctx.clip();
      for (let i = 0; i < 650; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 10 + rand() * 44;
        ctx.fillStyle =
          theme.mapStyle === "satellite"
            ? `rgba(${90 + rand() * 70},${115 + rand() * 60},${50 + rand() * 40},0.32)`
            : `rgba(${60 + rand() * 60},${145 + rand() * 60},60,0.28)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 110; i++) {
        const x = rand() * S;
        const y = rand() * S;
        ctx.fillStyle = theme.mapStyle === "anime" ? "#2a7842" : "#44743f";
        ctx.beginPath();
        ctx.moveTo(x, y - 20);
        ctx.lineTo(x + 14, y + 12);
        ctx.lineTo(x - 14, y + 12);
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 24; i++) {
        const x = S * (0.55 + rand() * 0.4);
        const y = S * (0.08 + rand() * 0.36);
        const w = 46 + rand() * 60;
        ctx.fillStyle = theme.mapStyle === "anime" ? "#8a7a5c" : "#9a8a72";
        ctx.beginPath();
        ctx.moveTo(x, y - w * 0.62);
        ctx.lineTo(x + w / 2, y + w * 0.3);
        ctx.lineTo(x - w / 2, y + w * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(x, y - w * 0.62);
        ctx.lineTo(x + w * 0.16, y - w * 0.34);
        ctx.lineTo(x - w * 0.16, y - w * 0.34);
        ctx.closePath();
        ctx.fill();
      }
      const townDefs = REGION_TOWNS[theme.region] ?? [];
      const towns: [number, number][] = townDefs.map((t) => [t.x * S, t.y * S]);
      ctx.strokeStyle = "rgba(255,244,185,0.92)";
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 13]);
      ctx.beginPath();
      towns.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
      townDefs.forEach((town, i) => {
        const [x, y] = towns[i]!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 15, y - 11, 30, 22);
        ctx.strokeStyle = "rgba(27,42,74,0.6)";
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 15, y - 11, 30, 22);
        ctx.fillStyle = "#e3350d";
        ctx.beginPath();
        ctx.moveTo(x - 20, y - 11);
        ctx.lineTo(x, y - 30);
        ctx.lineTo(x + 20, y - 11);
        ctx.closePath();
        ctx.fill();
        ctx.font = '800 30px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.strokeText(town.name, x, y + 44);
        ctx.fillStyle = "#1b2a4a";
        ctx.fillText(town.name, x, y + 44);
      });
      ctx.restore();
    }

    ctx.strokeStyle = "rgba(90,165,235,0.78)";
    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    const rivers: [number, number, number, number, number, number][] =
      theme.region === "kanto"
        ? [[0.34, 0.1, 0.44, 0.3, 0.5, 0.52], [0.72, 0.12, 0.8, 0.3, 0.84, 0.48], [0.24, 0.3, 0.2, 0.46, 0.26, 0.6]]
        : theme.region === "johto"
          ? [[0.62, 0.16, 0.56, 0.34, 0.48, 0.52], [0.3, 0.22, 0.32, 0.42, 0.26, 0.62], [0.82, 0.36, 0.78, 0.52, 0.7, 0.68]]
          : [[0.5, 0.14, 0.46, 0.36, 0.52, 0.6]];
    for (const [x1, y1, cx, cy, x2, y2] of rivers) {
      ctx.beginPath();
      ctx.moveTo(x1 * S, y1 * S);
      ctx.quadraticCurveTo(cx * S, cy * S, x2 * S, y2 * S);
      ctx.stroke();
    }

    // Rosa de los vientos
    {
      const cx = S * 0.1;
      const cy = S * 0.12;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.88)" : "#e3350d";
        ctx.beginPath();
        ctx.moveTo(0, i % 2 ? -34 : -52);
        ctx.lineTo(9, 0);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#1b2a4a";
      ctx.font = '800 40px "Baloo 2", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("N", 0, -64);
      ctx.restore();
    }

    ctx.font = '800 54px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "rgba(255,255,255,0.88)";
    const regionName =
      theme.region === "kanto"
        ? "KANTO"
        : theme.region === "johto"
          ? "JOHTO"
          : theme.region === "classic"
            ? "GORDOPOLY"
            : "PALDEA";
    ctx.strokeText(regionName, S * 0.045, S * 0.965);
    ctx.fillStyle = "#1b2a4a";
    ctx.fillText(regionName, S * 0.045, S * 0.965);

    const bannerTitle = theme.centerTitle ?? (theme.region === "classic" ? "GORDOPOLY" : "MONOPOLY");
    const bannerSub = theme.centerSubtitle ?? (theme.region === "classic" ? "Edición Clásica" : "Pokémon");

    // Banner diagonal + subtítulo (la placa 3D esculpida va encima en relieve)
    ctx.save();
    ctx.translate(S / 2, S * 0.42);
    ctx.rotate(-0.56);
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#e3350d";
    ctx.fillRect(-560, -108, 1120, 196);
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeRect(-560, -108, 1120, 196);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `800 138px "Baloo 2", system-ui, sans-serif`;
    ctx.fillText(bannerTitle.slice(0, 14), 0, 52);
    ctx.font = `600 34px "Baloo 2", system-ui, sans-serif`;
    ctx.fillText(
      theme.region === "classic" ? "Motor Modular de Escenarios 3D" : "Fast-Dealing Property Trading Game",
      0,
      150,
    );
    ctx.restore();

    ctx.save();
    ctx.translate(S / 2, S * 0.63);
    ctx.rotate(-0.56);
    ctx.textAlign = "center";
    const subText = bannerSub.slice(0, 22);
    const subSize = subText.length > 13 ? 132 : 176;
    ctx.font = `800 ${subSize}px "Baloo 2", system-ui, sans-serif`;
    ctx.lineWidth = subText.length > 13 ? 18 : 24;
    ctx.strokeStyle = "#2a75bb";
    ctx.strokeText(subText, 0, 40);
    ctx.fillStyle = "#ffcb05";
    ctx.fillText(subText, 0, 40);
    ctx.font = `800 70px "Baloo 2", system-ui, sans-serif`;
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#ffffff";
    const tagline =
      theme.region === "classic"
        ? "¡Crea y juega tus propios mundos!"
        : board.mode === "catch"
          ? "¡Atrápalos ya!"
          : "Gotta catch 'em all!";
    ctx.strokeText(tagline, 0, 138);
    ctx.fillStyle = "#2a75bb";
    ctx.fillText(tagline, 0, 138);
    ctx.font = `800 56px "Baloo 2", system-ui, sans-serif`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(27,42,74,0.85)";
    ctx.strokeText(theme.editionLabel, 0, 222);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(theme.editionLabel, 0, 222);
    ctx.restore();

    if (theme.mapStyle === "anime") {
      drawPokeball(ctx, S * 0.72, S * 0.74, 150, 0.92);
    }
    if (board.mode === "catch") {
      const starters = [25, 906, 909, 912];
      starters.forEach((dex, i) => {
        const url = pokemonImage(dex);
        const img = url ? loadArtwork(url, draw) : null;
        if (img) {
          const x = S * (0.2 + i * 0.2) - 105;
          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,0.35)";
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 10;
          ctx.drawImage(img, x, S * 0.8, 210, 210);
          ctx.restore();
        }
      });
    }
    ctx.restore();
    onRedraw?.();
  };
  draw();
  if (document.fonts?.ready) void document.fonts.ready.then(draw);
  return canvas;
}

function makeCenterTexture(board: BoardDef, maxAniso: number, size: number): THREE.CanvasTexture {
  let texture: THREE.CanvasTexture | null = null;
  const canvas = makeCenterCanvas(board, size, () => {
    if (texture) texture.needsUpdate = true;
  });
  texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  return texture;
}

const centerArtworkCache = new Map<string, string>();
export function centerArtworkDataUrl(board: BoardDef): string {
  const cached = centerArtworkCache.get(board.id);
  if (cached) return cached;
  const url = makeCenterCanvas(board, 1024).toDataURL("image/png");
  centerArtworkCache.set(board.id, url);
  return url;
}

// ---------- Skybox 360° procedural (Estadio, Atardecer, Sala, Noche) ----------
function makeSkyboxTexture(bg: SceneBg): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const rand = seededRandom(bg.length * 1337 + 9);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (bg === "stadium") {
    grad.addColorStop(0, "#103a7d");
    grad.addColorStop(0.42, "#3483d4");
    grad.addColorStop(0.58, "#93c9f5");
    grad.addColorStop(0.66, "#1f3252");
    grad.addColorStop(1, "#0f192d");
  } else if (bg === "sunset") {
    grad.addColorStop(0, "#24194d");
    grad.addColorStop(0.32, "#872f5f");
    grad.addColorStop(0.52, "#f07c43");
    grad.addColorStop(0.62, "#ffd175");
    grad.addColorStop(0.7, "#3a2434");
    grad.addColorStop(1, "#18101c");
  } else if (bg === "lounge") {
    grad.addColorStop(0, "#2a2018");
    grad.addColorStop(0.45, "#4b3828");
    grad.addColorStop(0.62, "#6c523c");
    grad.addColorStop(1, "#1e1610");
  } else {
    grad.addColorStop(0, "#05091a");
    grad.addColorStop(0.45, "#0f1b3f");
    grad.addColorStop(0.62, "#1c2d63");
    grad.addColorStop(1, "#060b1c");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (bg === "stadium" || bg === "sunset") {
    // Nubes suaves
    for (let i = 0; i < 24; i++) {
      const cx = rand() * 1024;
      const cy = 70 + rand() * 180;
      const rw = 55 + rand() * 110;
      const rh = 16 + rand() * 24;
      ctx.fillStyle = bg === "sunset" ? "rgba(255,215,165,0.22)" : "rgba(255,255,255,0.25)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (bg === "stadium") {
      // Reflectores suaves de estadio en el horizonte
      for (let i = 0; i < 6; i++) {
        const sx = 90 + i * 170;
        const beam = ctx.createRadialGradient(sx, 280, 6, sx, 280, 95);
        beam.addColorStop(0, "rgba(255,252,225,0.65)");
        beam.addColorStop(0.35, "rgba(180,225,255,0.22)");
        beam.addColorStop(1, "rgba(180,225,255,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(sx, 280, 95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (bg === "night") {
    // Estrellas + aurora suave
    for (let i = 0; i < 220; i++) {
      const x = rand() * 1024;
      const y = rand() * 270;
      const r = 0.7 + rand() * 1.8;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const aurora = ctx.createLinearGradient(0, 120, 1024, 240);
    aurora.addColorStop(0, "rgba(56,189,248,0.14)");
    aurora.addColorStop(0.5, "rgba(168,85,247,0.18)");
    aurora.addColorStop(1, "rgba(52,211,153,0.14)");
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 120, 1024, 110);
  } else {
    // Luces cálidas de sala de juegos
    for (let i = 0; i < 5; i++) {
      const lx = 110 + i * 200;
      const glow = ctx.createRadialGradient(lx, 175, 10, lx, 175, 130);
      glow.addColorStop(0, "rgba(255,224,165,0.34)");
      glow.addColorStop(1, "rgba(255,224,165,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, 175, 130, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Textura detallada de billete 3D ----------
function makeDetailedBillTexture(bill: (typeof BILL_DEFS)[number]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 160;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 320, 160);
  grad.addColorStop(0, bill.bg);
  grad.addColorStop(1, bill.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 160);

  // Marco doble guilloché
  ctx.strokeStyle = bill.ink;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 306, 146);
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 292, 132);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Banda metálica vertical
  const foil = ctx.createLinearGradient(0, 10, 0, 150);
  foil.addColorStop(0, "rgba(255,255,255,0)");
  foil.addColorStop(0.5, bill.foil);
  foil.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = foil;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(222, 10, 12, 140);
  ctx.globalAlpha = 1;

  // Emblema Poké Ball + escudo central
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.beginPath();
  ctx.arc(160, 80, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = bill.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawPokeball(ctx, 160, 80, 29);

  // Denominación y sello
  ctx.fillStyle = bill.ink;
  ctx.textAlign = "left";
  ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(`₽${bill.value}`, 22, 42);
  ctx.font = '700 13px "Baloo 2", system-ui, sans-serif';
  ctx.fillText("BANCO", 22, 106);
  ctx.fillText("POKÉMON", 22, 124);

  ctx.textAlign = "right";
  ctx.font = '800 38px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(`₽${bill.value}`, 296, 94);
  ctx.font = '700 12px monospace';
  ctx.globalAlpha = 0.7;
  ctx.fillText(bill.serial, 296, 134);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDieTexture(value: number, bg = "#ffffff", pip = "#1b2a4a"): THREE.CanvasTexture {
  const S = 192;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  const pips: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
  };
  ctx.fillStyle = value === 1 && bg === "#ffffff" ? "#e3350d" : pip;
  for (const [r, c] of pips[value] ?? []) {
    ctx.beginPath();
    ctx.arc(42 + c * 54, 42 + r * 54, value === 1 ? 26 : 20, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeCatchDieTexture(): THREE.CanvasTexture {
  const S = 192;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, S, S);
  drawPokeball(ctx, S / 2, S / 2, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function dieQuaternion(value: number, spinY: number): THREE.Quaternion {
  const e = new THREE.Euler();
  switch (value) {
    case 1: e.set(0, 0, 0); break;
    case 6: e.set(Math.PI, 0, 0); break;
    case 2: e.set(-Math.PI / 2, 0, 0); break;
    case 5: e.set(Math.PI / 2, 0, 0); break;
    case 3: e.set(0, 0, Math.PI / 2); break;
    case 4: e.set(0, 0, -Math.PI / 2); break;
    default: e.set(0, 0, 0);
  }
  const q = new THREE.Quaternion().setFromEuler(e);
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spinY);
  return yaw.multiply(q);
}

// Fallback limpio de una sola cara (sin capas múltiples) solo si un .glb no está disponible offline
function buildCleanStandeeFallback(
  img: HTMLImageElement,
  size: number,
  finish: ResolvedFigurineFinish,
): { group: THREE.Group; dispose: () => void } {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.filter =
    finish === "metal"
      ? "grayscale(1) contrast(1.22) brightness(0.95)"
      : "saturate(1.15) contrast(1.05)";
  ctx.drawImage(img, 0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: finish === "metal" ? 0.25 : 0.32,
    metalness: finish === "metal" ? 0.85 : 0.05,
    clearcoat: 0.5,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = size * 0.48;
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

function lerpAngle(from: number, to: number, alpha: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * alpha;
}

// Mini Poké Ball 3D coleccionable con pedestal para las casillas de ferrocarril
function buildMiniPokeball3D(
  spaceName: string,
  baseMat: THREE.MeshStandardMaterial,
  shared: {
    baseGeo: THREE.BufferGeometry;
    ringGeo: THREE.BufferGeometry;
    ringMat: THREE.MeshStandardMaterial;
    ballTopGeo: THREE.BufferGeometry;
    ballBotGeo: THREE.BufferGeometry;
    ballBandGeo: THREE.BufferGeometry;
    ballBtnGeo: THREE.BufferGeometry;
    whiteMat: THREE.MeshPhysicalMaterial;
    blackMat: THREE.MeshStandardMaterial;
  },
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(shared.baseGeo, baseMat);
  base.position.y = 0.025;
  base.castShadow = true;
  g.add(base);
  const ring = new THREE.Mesh(shared.ringGeo, shared.ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  const v = ballVariant(spaceName);
  const topMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(v.top),
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const ballGroup = new THREE.Group();
  ballGroup.position.y = 0.21;

  const top = new THREE.Mesh(shared.ballTopGeo, topMat);
  top.castShadow = true;
  const bot = new THREE.Mesh(shared.ballBotGeo, shared.whiteMat);
  bot.castShadow = true;
  const band = new THREE.Mesh(shared.ballBandGeo, shared.blackMat);
  const btn = new THREE.Mesh(shared.ballBtnGeo, shared.whiteMat);
  btn.rotation.x = Math.PI / 2;
  btn.position.z = 0.145;
  ballGroup.add(top, bot, band, btn);
  g.add(ballGroup);
  return g;
}

// ---------- Tipos de estado de escena 3D ----------
interface TileFigureObj {
  group: THREE.Group;
  figGroup: THREE.Group;
  baseMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  born: number;
  life: number;
}

interface TokenObj {
  group: THREE.Group;
  modelSlot: THREE.Group;
  pedestalGroup: THREE.Group;
  baseMat: THREE.MeshPhysicalMaterial;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  tile: number;
  queue: number[];
  offset: THREE.Vector3;
  seatId: string;
  seatColor: string;
  tokenDex: number;
  finishKey: string;
  customModelKey: string;
  walkPhase: number;
  idlePhase: number;
  stepOrigin: THREE.Vector3;
  stepDist: number;
  celebrateUntil: number;
  prevOwnedCount: number;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  rig: ProceduralRig | null;
  isWalkingClip: boolean;
  isLoadingBall: boolean;
  baseHeight: number;
  disposeModel: () => void;
}

interface SceneRefs {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  skyMesh: THREE.Mesh;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  particles: THREE.Points;
  ripple: THREE.Mesh;
  rippleStart: number;
  beacons: THREE.Mesh[];
  clouds: THREE.Group[];
  crest: THREE.Group;
  deckIcons: THREE.Mesh[];
  tileFiguresGroup: THREE.Group;
  tileFigures: Map<number, TileFigureObj>;
  dustPuffs: DustPuff[];
  dustNext: number;
  pool: DetailedBuildingFactory;
  dynamic: THREE.Group;
  dynamicDisposables: { dispose: () => void }[];
  tokens: Map<string, TokenObj>;
  dice: THREE.Group[];
  diceAnim: { start: number; from: THREE.Quaternion[]; to: THREE.Quaternion[] } | null;
  lastRollKey: string;
  highlightMats: THREE.MeshBasicMaterial[];
  camAnim: { start: number; from: THREE.Vector3; to: THREE.Vector3 } | null;
  grid: number;
  side: number;
  raf: number;
  disposed: boolean;
}

const TILE_TOP = 0.14;

function makeWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const rand = seededRandom(4242);
  ctx.fillStyle = "#6c4223";
  ctx.fillRect(0, 0, 512, 512);
  for (let plank = 0; plank < 4; plank++) {
    const y = plank * 128;
    ctx.fillStyle = ["#7a4c28", "#653c1f", "#734725", "#694022"][plank]!;
    ctx.fillRect(0, y, 512, 128);
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = `rgba(35,18,6,${0.1 + rand() * 0.18})`;
      ctx.lineWidth = 1 + rand() * 2.2;
      ctx.beginPath();
      const gy = y + rand() * 128;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(150, gy + (rand() - 0.5) * 14, 360, gy + (rand() - 0.5) * 14, 512, gy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(25,12,4,0.6)";
    ctx.fillRect(0, y, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function tileCenter(grid: number, side: number, index: number): { x: number; z: number; angle: number } {
  const n = side;
  let row = 0;
  let col = 0;
  let angle = 0;
  if (index < n) { row = n; col = n - index; angle = 0; }
  else if (index < 2 * n) { row = n - (index - n); col = 0; angle = -Math.PI / 2; }
  else if (index < 3 * n) { row = 0; col = index - 2 * n; angle = Math.PI; }
  else { row = index - 3 * n; col = n; angle = Math.PI / 2; }
  return { x: col - grid / 2 + 0.5, z: row - grid / 2 + 0.5, angle };
}

function applySceneBgTheme(refs: SceneRefs, bg: SceneBg) {
  const skyMat = refs.skyMesh.material as THREE.MeshBasicMaterial;
  skyMat.map?.dispose();
  skyMat.map = makeSkyboxTexture(bg);
  skyMat.needsUpdate = true;

  if (bg === "stadium") {
    refs.scene.fog = new THREE.Fog(0x285691, 36, 92);
    refs.hemiLight.color.set(0xdff2ff);
    refs.hemiLight.groundColor.set(0x52463a);
    refs.hemiLight.intensity = 1.0;
    refs.sunLight.color.set(0xfff5e4);
    refs.sunLight.intensity = 2.15;
    refs.fillLight.color.set(0x7cc4ff);
    refs.fillLight.intensity = 0.72;
  } else if (bg === "sunset") {
    refs.scene.fog = new THREE.Fog(0x5e3446, 36, 92);
    refs.hemiLight.color.set(0xffd2a6);
    refs.hemiLight.groundColor.set(0x4a2e38);
    refs.hemiLight.intensity = 0.95;
    refs.sunLight.color.set(0xffb570);
    refs.sunLight.intensity = 2.25;
    refs.fillLight.color.set(0xc084fc);
    refs.fillLight.intensity = 0.65;
  } else if (bg === "lounge") {
    refs.scene.fog = new THREE.Fog(0x3b2c20, 34, 88);
    refs.hemiLight.color.set(0xffe9c7);
    refs.hemiLight.groundColor.set(0x473322);
    refs.hemiLight.intensity = 0.92;
    refs.sunLight.color.set(0xffe2b3);
    refs.sunLight.intensity = 2.0;
    refs.fillLight.color.set(0xffcb80);
    refs.fillLight.intensity = 0.55;
  } else {
    refs.scene.fog = new THREE.Fog(0x0c1430, 36, 92);
    refs.hemiLight.color.set(0x88b4ff);
    refs.hemiLight.groundColor.set(0x1b2442);
    refs.hemiLight.intensity = 0.85;
    refs.sunLight.color.set(0xdbeafe);
    refs.sunLight.intensity = 2.05;
    refs.fillLight.color.set(0xa78bfa);
    refs.fillLight.intensity = 0.85;
  }
}

export function Board3D({
  board,
  state,
  onTile,
  highlightSpaces,
  cameraMode = "orbit",
  sceneBg = "stadium",
  quality = "auto",
  tokenFinish = "plastic",
  showTileFigures,
  cinematicCam = true,
  preview = false,
  className = "",
  overlay,
  onFallback,
}: Board3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const refsRef = useRef<SceneRefs | null>(null);
  const propsRef = useRef({ board, state, onTile, highlightSpaces, preview, tokenFinish, cinematicCam, cameraMode });
  propsRef.current = { board, state, onTile, highlightSpaces, preview, tokenFinish, cinematicCam, cameraMode };
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;

  const isMobileQuality =
    quality === "mobile" ||
    (quality === "auto" &&
      typeof window !== "undefined" &&
      (window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 4) <= 2));

  // ---------- construcción de la escena (por tablero / calidad) ----------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const total = board.spaces.length;
    const side = total / 4;
    const grid = side + 1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tileTexSize = isMobileQuality ? 320 : 384;
    const centerTexSize = isMobileQuality ? 1024 : 1280;
    const shadowRes = isMobileQuality ? 1024 : 2048;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobileQuality,
        powerPreference: isMobileQuality ? "default" : "high-performance",
      });
    } catch {
      fallbackRef.current?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileQuality ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobileQuality ? 4 : 8);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose(); // Corrección de fuga de memoria
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;

    // Skybox 360°
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(72, 24, 16),
      new THREE.MeshBasicMaterial({ map: makeSkyboxTexture(sceneBg), side: THREE.BackSide, fog: false }),
    );
    scene.add(skyMesh);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
    const fitDistance = () => {
      const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
      return (grid * 1.46) / Math.min(1.12, Math.max(0.72, aspect));
    };
    const homePosition = () => {
      const d = fitDistance();
      return new THREE.Vector3(0, d * 0.78, d * 0.72);
    };
    camera.position.copy(homePosition());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, grid * 0.03);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = grid * 0.52;
    controls.maxDistance = grid * 2.55;
    controls.minPolarAngle = 0.1;
    controls.maxPolarAngle = 1.28;
    controls.autoRotateSpeed = 0.85;

    // Luces
    const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x52463a, 1.0);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.15);
    sunLight.position.set(9, 16, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.left = -grid * 0.85;
    sunLight.shadow.camera.right = grid * 0.85;
    sunLight.shadow.camera.top = grid * 0.85;
    sunLight.shadow.camera.bottom = -grid * 0.85;
    sunLight.shadow.camera.far = 45;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);
    const fillLight = new THREE.DirectionalLight(0x7cc4ff, 0.72);
    fillLight.position.set(-9, 8, -7);
    scene.add(fillLight);

    // Partículas ambientales flotantes (motas doradas / energía Pokémon)
    const pCount = isMobileQuality ? 42 : 84;
    const pPos = new Float32Array(pCount * 3);
    const pRand = seededRandom(8844);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (pRand() - 0.5) * (grid + 8);
      pPos[i * 3 + 1] = 0.6 + pRand() * 6.5;
      pPos[i * 3 + 2] = (pRand() - 0.5) * (grid + 8);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xffe58f,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Mesa de madera de lujo + marco biselado con moldura dorada/roja
    const table = new THREE.Mesh(
      new RoundedBoxGeometry(grid + 3.8, 0.6, grid + 3.8, 4, 0.18),
      new THREE.MeshPhysicalMaterial({
        map: makeWoodTexture(),
        roughness: 0.52,
        clearcoat: 0.35,
        clearcoatRoughness: 0.32,
      }),
    );
    table.position.y = -0.38;
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);

    const base = new THREE.Mesh(
      new RoundedBoxGeometry(grid + 0.5, 0.28, grid + 0.5, 3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x16233d, roughness: 0.35, metalness: 0.25 }),
    );
    base.position.y = -0.115;
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);

    const goldTrim = new THREE.Mesh(
      new RoundedBoxGeometry(grid + 0.58, 0.06, grid + 0.58, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.28, metalness: 0.82 }),
    );
    goldTrim.position.y = -0.17;
    scene.add(goldTrim);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(grid + 0.54, 0.06, grid + 0.54),
      new THREE.MeshStandardMaterial({ color: 0xe3350d, roughness: 0.36 }),
    );
    stripe.position.y = -0.22;
    scene.add(stripe);

    // Remaches metálicos dorados en las 4 esquinas del tablero
    const studGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const studMat = new THREE.MeshStandardMaterial({ color: 0xffcb05, metalness: 0.85, roughness: 0.22 });
    const halfEdge = grid / 2 + 0.22;
    for (const [sx, sz] of [[-halfEdge, -halfEdge], [halfEdge, -halfEdge], [-halfEdge, halfEdge], [halfEdge, halfEdge]] as const) {
      const stud = new THREE.Mesh(studGeo, studMat);
      stud.position.set(sx, 0.05, sz);
      scene.add(stud);
    }

    // Centro del tablero con brillo satinado
    const centerSize = grid - 2;
    const center = new THREE.Mesh(
      new THREE.PlaneGeometry(centerSize, centerSize),
      new THREE.MeshPhysicalMaterial({
        map: makeCenterTexture(board, maxAniso, centerTexSize),
        roughness: 0.62,
        clearcoat: 0.22,
        clearcoatRoughness: 0.4,
      }),
    );
    center.rotation.x = -Math.PI / 2;
    center.position.y = 0.04;
    center.receiveShadow = true;
    scene.add(center);

    // Pliegues sutiles del tablero físico
    const seamMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.14 });
    const seamX = new THREE.Mesh(new THREE.PlaneGeometry(centerSize, 0.03), seamMat);
    seamX.rotation.x = -Math.PI / 2;
    seamX.position.y = 0.045;
    scene.add(seamX);
    const seamZ = new THREE.Mesh(new THREE.PlaneGeometry(0.03, centerSize), seamMat);
    seamZ.rotation.x = -Math.PI / 2;
    seamZ.position.y = 0.045;
    scene.add(seamZ);

    // Fábrica compartida de Poké Marts y Centros Pokémon 3D de alta definición
    const theme0 = boardTheme(board);
    const pool = createDetailedBuildingFactory(theme0);

    // Relieve 3D de alta resolución sobre el mapa central (montañas esculpidas, pinos multicapa y balizas)
    const scaleC = grid / 11;
    const beacons: THREE.Mesh[] = [];
    {
      const mountainCoords: [number, number, number][] =
        theme0.region === "kanto"
          ? [[-2.6, -3.2, 0.68], [-1.75, -3.35, 0.88], [2.45, -2.95, 0.78]]
          : theme0.region === "johto"
            ? [[2.25, -3.15, 0.9], [-2.35, -3.0, 0.74]]
            : [[-2.35, -3.1, 0.74], [0.25, -3.3, 0.84], [2.5, -3.0, 0.72]];

      mountainCoords.forEach(([mx, mz, mh], i) => {
        const mtnRegion = theme0.region === "classic" ? "paldea" : theme0.region;
        const mtn = buildDetailedMountain(mh * 0.76, mh, i * 2.7 + 1.3, mtnRegion);
        mtn.position.set(mx * scaleC, 0.04, mz * scaleC);
        scene.add(mtn);
      });

      const treeCoords: [number, number, number][] = [
        [-3.25, -2.15, 1.05], [-2.85, -1.75, 0.88], [-3.4, -1.5, 0.95],
        [3.15, -1.6, 1.02], [3.35, -1.15, 0.85], [-3.1, 2.5, 0.95], [3.0, 2.45, 0.92],
      ];
      treeCoords.forEach(([tx, tz, sc], i) => {
        const tree = buildDetailedTree(sc * scaleC, i * 1.9 + 0.7);
        tree.position.set(tx * scaleC, 0.04, tz * scaleC);
        scene.add(tree);
      });

      for (const [bx, bz] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]] as const) {
        const { group: bGroup, gem } = buildGymBeacon(scaleC);
        bGroup.position.set(bx * scaleC, 0.04, bz * scaleC);
        scene.add(bGroup);
        beacons.push(gem);
      }
    }

    // Pieza central 3D esculpida (placa GORDOPOLY elevada + emblema + nubes + iconos sobre mazos)
    const isPokemonBoard = board.id !== "gordopolyClassic" && theme0.region !== "classic";
    const showpiece = buildCenterShowpiece3D(
      theme0.centerTitle || "GORDOPOLY",
      theme0.centerSubtitle || board.short,
      isPokemonBoard,
      scaleC,
    );
    scene.add(showpiece.group);

    // Onda expansiva al tirar dados
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffcb05,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      }),
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(0, 0.06, 1.95 * scaleC);
    scene.add(ripple);

    // Banco con charola y fajos de billetes detallados + reservas de casas/hoteles
    {
      const edge = grid / 2 + 1.02;
      // Charola del banco
      const tray = new THREE.Mesh(
        new RoundedBoxGeometry(1.18, 0.08, grid - 0.8, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.4, metalness: 0.2 }),
      );
      tray.position.set(-edge + 0.08, -0.05, 0);
      tray.receiveShadow = true;
      scene.add(tray);

      BILL_DEFS.forEach((billDef, i) => {
        const stack = new THREE.Group();
        const layers = 6;
        const sideMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(billDef.bg2), roughness: 0.82 });
        const billGeo = new THREE.BoxGeometry(0.92, 0.02, 0.46);
        for (let l = 0; l < layers; l++) {
          const billMesh = new THREE.Mesh(billGeo, sideMat);
          billMesh.position.y = l * 0.022;
          billMesh.rotation.y = ((l % 3) - 1) * 0.03;
          billMesh.castShadow = true;
          stack.add(billMesh);
        }
        const labelTex = makeDetailedBillTexture(billDef);
        labelTex.anisotropy = maxAniso;
        const label = new THREE.Mesh(
          new THREE.PlaneGeometry(0.9, 0.45),
          new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.65 }),
        );
        label.rotation.x = -Math.PI / 2;
        label.position.y = layers * 0.022 + 0.012;
        stack.add(label);
        stack.position.set(-edge + 0.08, -0.01, -grid / 2 + 1.0 + i * 0.84);
        stack.rotation.y = 0.04 * (i % 2 ? 1 : -1);
        scene.add(stack);
      });

      // Reserva lateral con Poké Marts y Centros Pokémon 3D de alta definición
      for (let i = 0; i < 12; i++) {
        const mart = pool.createMart(1.42);
        mart.position.set(edge - 0.32 + (i % 3) * 0.44, -0.07, -grid / 2 + 0.9 + Math.floor(i / 3) * 0.48);
        mart.rotation.y = -Math.PI / 2 + (i % 3 - 1) * 0.14;
        scene.add(mart);
      }
      for (let i = 0; i < 6; i++) {
        const ctr = pool.createCenter(1.12);
        ctr.position.set(edge - 0.24 + (i % 2) * 0.66, -0.07, grid / 2 - 2.25 + Math.floor(i / 2) * 0.62);
        ctr.rotation.y = -Math.PI / 2 + (i % 2 ? 0.12 : -0.12);
        scene.add(ctr);
      }
    }

    // Casillas elevadas (geometría compartida para mejor rendimiento GPU)
    const tileSideMat = new THREE.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.72 });
    const sharedTileBoxGeo = new RoundedBoxGeometry(0.97, TILE_TOP, 0.97, 2, 0.03);
    const sharedTileFaceGeo = new THREE.PlaneGeometry(0.97, 0.97);
    const tileMeshes: THREE.Mesh[] = [];
    for (const space of board.spaces) {
      const { x, z, angle } = tileCenter(grid, side, space.index);
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.rotation.y = angle;
      const box = new THREE.Mesh(sharedTileBoxGeo, tileSideMat);
      box.position.y = TILE_TOP / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      box.userData.spaceIndex = space.index;
      group.add(box);
      const face = new THREE.Mesh(
        sharedTileFaceGeo,
        new THREE.MeshPhysicalMaterial({
          map: makeTileTexture(board, space, maxAniso, tileTexSize),
          roughness: 0.55,
          clearcoat: 0.16,
          clearcoatRoughness: 0.45,
        }),
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = TILE_TOP + 0.002;
      face.receiveShadow = true;
      face.userData.spaceIndex = space.index;
      group.add(face);
      scene.add(group);
      tileMeshes.push(box, face);
    }

    // Mini-figuritas estáticas con base sobre cada casilla (Poké Balls 3D y mini Pokémon en plastilina)
    const tileFiguresGroup = new THREE.Group();
    const tileFigures = new Map<number, TileFigureObj>();
    const effectiveShowTileFigs = showTileFigures ?? !isMobileQuality;
    tileFiguresGroup.visible = effectiveShowTileFigs;
    scene.add(tileFiguresGroup);
    {
      const miniShared = {
        baseGeo: new THREE.CylinderGeometry(0.115, 0.14, 0.05, 16),
        ringGeo: new THREE.TorusGeometry(0.12, 0.012, 8, 20),
        ringMat: new THREE.MeshStandardMaterial({ color: 0xe6c15c, metalness: 0.78, roughness: 0.25 }),
        ballTopGeo: new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        ballBotGeo: new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        ballBandGeo: new THREE.CylinderGeometry(0.143, 0.143, 0.028, 16),
        ballBtnGeo: new THREE.CylinderGeometry(0.036, 0.036, 0.022, 12),
        whiteMat: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.85 }),
        blackMat: new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.45 }),
      };

      for (const space of board.spaces) {
        const isRail = space.kind === "railroad" && !space.dex;
        const isPokeTile =
          (space.kind === "property" ||
            space.kind === "utility" ||
            space.kind === "location" ||
            space.kind === "railroad" ||
            space.kind === "lapras") &&
          space.dex != null;
        if (!isRail && !isPokeTile) continue;

        const { x, z, angle } = tileCenter(grid, side, space.index);
        const anchor = new THREE.Group();
        anchor.position.set(x, TILE_TOP, z);
        anchor.rotation.y = angle;

        const figGroup = new THREE.Group();
        // Posicionada en esquina interior-derecha para no estorbar ni a casas ni a fichas
        figGroup.position.set(0.27, 0, -0.2);
        anchor.add(figGroup);

        const baseMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.35,
          metalness: 0.25,
        });

        let disposeInner = () => {};
        let cancelledMini = false;
        if (isRail) {
          const ballFig = buildMiniPokeball3D(space.name, baseMat, miniShared);
          figGroup.add(ballFig);
        } else if (space.dex != null) {
          const baseMesh = new THREE.Mesh(miniShared.baseGeo, baseMat);
          baseMesh.position.y = 0.025;
          baseMesh.castShadow = true;
          const ringMesh = new THREE.Mesh(miniShared.ringGeo, miniShared.ringMat);
          ringMesh.rotation.x = Math.PI / 2;
          ringMesh.position.y = 0.05;
          figGroup.add(baseMesh, ringMesh);

          const modelMount = new THREE.Group();
          modelMount.position.y = 0.05;
          figGroup.add(modelMount);

          // Cargar modelo 3D real (.glb) en miniatura sobre el pedestal de la casilla
          const dexId = space.dex;
          void loadPokemonGltf(dexId, { maxBytes: isMobileQuality ? 1_200_000 : 6_000_000 }).then((cached) => {
            if (cancelledMini || refsRef.current?.disposed) return;
            if (cached) {
              const inst = instantiatePokemon3D(cached, {
                targetHeight: 0.36,
                finish: "plastic",
                castShadow: !isMobileQuality,
                animate: false,
                uniformVolume: true,
              });
              inst.root.rotation.y = Math.PI;
              modelMount.add(inst.root);
              disposeInner = inst.dispose;
            } else {
              // Fallback limpio de 1 sola capa si no hay red o excede límite móvil
              const url = pokemonImage(dexId);
              if (!url) return;
              const mountClean = () => {
                if (cancelledMini || refsRef.current?.disposed) return;
                const img = imageCache.get(url);
                if (!img?.complete || img.naturalWidth <= 0) return;
                const fb = buildCleanStandeeFallback(img, 0.36, "plastic");
                modelMount.add(fb.group);
                disposeInner = fb.dispose;
              };
              if (loadArtwork(url, mountClean)) mountClean();
            }
          });
        }

        tileFiguresGroup.add(anchor);
        tileFigures.set(space.index, {
          group: anchor,
          figGroup,
          baseMat,
          dispose: () => {
            cancelledMini = true;
            disposeInner();
            baseMat.dispose();
          },
        });
      }
    }

    // Pool de nubecitas de polvo al caminar (0 allocs en runtime)
    const dustPuffs: DustPuff[] = [];
    {
      const puffGeo = new THREE.SphereGeometry(0.065, 8, 6);
      for (let i = 0; i < 14; i++) {
        const puffMat = new THREE.MeshBasicMaterial({
          color: 0xfff8e7,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(puffGeo, puffMat);
        mesh.visible = false;
        scene.add(mesh);
        dustPuffs.push({ mesh, vel: new THREE.Vector3(), born: 0, life: 420 });
      }
    }

    // Mazos en el centro
    const deckGeo = new RoundedBoxGeometry(1.15 * scaleC, 0.16, 1.6 * scaleC, 2, 0.04);
    const edgeCardGeo = new THREE.BoxGeometry(1.1 * scaleC, 0.016, 1.55 * scaleC);
    const edgeCardMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e2, roughness: 0.9 });
    theme0.deckColors.forEach((color, i) => {
      const deck = new THREE.Mesh(
        deckGeo,
        new THREE.MeshStandardMaterial({ color, roughness: 0.46 }),
      );
      deck.position.set((i === 0 ? -3.15 : 3.15) * scaleC, 0.12, 0.55 * scaleC);
      deck.rotation.y = i === 0 ? 0.32 : -0.32;
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      for (let l = 0; l < 4; l++) {
        const edgeCard = new THREE.Mesh(edgeCardGeo, edgeCardMat);
        edgeCard.position.copy(deck.position);
        edgeCard.position.y = 0.045 + l * 0.02;
        edgeCard.position.x += (l % 2 ? 0.012 : -0.012) * scaleC;
        edgeCard.rotation.y = deck.rotation.y + (l - 1.5) * 0.012;
        scene.add(edgeCard);
      }
      const deckCanvas = document.createElement("canvas");
      deckCanvas.width = 256;
      deckCanvas.height = 384;
      const dctx = deckCanvas.getContext("2d")!;
      dctx.fillStyle = i === 0 ? "#2a75bb" : "#e3350d";
      if (board.mode === "catch") dctx.fillStyle = i === 0 ? "#7b4bb7" : "#f7922c";
      dctx.fillRect(0, 0, 256, 384);
      dctx.strokeStyle = "#ffffff";
      dctx.lineWidth = 10;
      dctx.strokeRect(14, 14, 228, 356);
      drawPokeball(dctx, 128, 140, 74);
      dctx.fillStyle = "#ffffff";
      dctx.textAlign = "center";
      dctx.font = '800 40px "Baloo 2", system-ui, sans-serif';
      const deckName = i === 0 ? board.chanceName : board.communityName;
      wrapName(dctx, deckName.toUpperCase(), 220).forEach((line, li) =>
        dctx.fillText(line, 128, 292 + li * 46),
      );
      const deckTexture = new THREE.CanvasTexture(deckCanvas);
      deckTexture.colorSpace = THREE.SRGBColorSpace;
      deckTexture.anisotropy = maxAniso;
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92 * scaleC, 1.36 * scaleC),
        new THREE.MeshStandardMaterial({ map: deckTexture, roughness: 0.62 }),
      );
      top.rotation.x = -Math.PI / 2;
      top.rotation.z = i === 0 ? -0.32 : 0.32;
      top.position.copy(deck.position);
      top.position.y = 0.205;
      scene.add(top);
    });

    // Dados 3D PBR
    const dieFaceValues = [3, 4, 1, 6, 2, 5];
    const dice: THREE.Group[] = [];
    const dieGeo = new RoundedBoxGeometry(0.62, 0.62, 0.62, 3, 0.09);
    for (let d = 0; d < 2; d++) {
      const materials =
        board.mode === "catch" && d === 1
          ? dieFaceValues.map(
              () => new THREE.MeshPhysicalMaterial({ map: makeCatchDieTexture(), roughness: 0.24, clearcoat: 0.6 }),
            )
          : dieFaceValues.map(
              (v) =>
                new THREE.MeshPhysicalMaterial({
                  map: makeDieTexture(v, theme0.diceBg[d], theme0.dicePips[d]),
                  roughness: 0.24,
                  clearcoat: 0.6,
                }),
            );
      const die = new THREE.Mesh(dieGeo, materials);
      die.castShadow = true;
      const group = new THREE.Group();
      group.add(die);
      group.position.set((d === 0 ? -0.58 : 0.58) * scaleC, 0.36, 1.95 * scaleC);
      group.visible = false;
      scene.add(group);
      dice.push(group);
    }

    const dynamic = new THREE.Group();
    scene.add(dynamic);

    const refs: SceneRefs = {
      renderer,
      scene,
      camera,
      controls,
      skyMesh,
      hemiLight,
      sunLight,
      fillLight,
      particles,
      ripple,
      rippleStart: 0,
      beacons,
      clouds: showpiece.clouds,
      crest: showpiece.crest,
      deckIcons: showpiece.deckIcons,
      tileFiguresGroup,
      tileFigures,
      dustPuffs,
      dustNext: 0,
      pool,
      dynamic,
      dynamicDisposables: [],
      tokens: new Map(),
      dice,
      diceAnim: null,
      lastRollKey: "",
      highlightMats: [],
      camAnim: null,
      grid,
      side,
      raf: 0,
      disposed: false,
    };
    applySceneBgTheme(refs, sceneBg);
    refsRef.current = refs;

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h, false);
      const aspect = Math.max(w / h, 0.45);
      camera.aspect = aspect;
      if (aspect < 1.25) {
        const halfRad = THREE.MathUtils.degToRad(40 / 2);
        const expanded = Math.atan(Math.tan(halfRad) * (1.25 / aspect));
        camera.fov = Math.min(68, THREE.MathUtils.radToDeg(2 * expanded));
      } else {
        camera.fov = 40;
      }
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      const hit = hits[0];
      if (hit) {
        const space = propsRef.current.board.spaces[hit.object.userData.spaceIndex as number];
        if (space) propsRef.current.onTile(space);
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // Pausar render cuando la pestaña está oculta (ahorra batería y GPU)
    const clock = new THREE.Clock();
    const tmpV = new THREE.Vector3();
    const animate = () => {
      if (refs.disposed) return;
      refs.raf = requestAnimationFrame(animate);
      if (document.hidden) {
        clock.getDelta();
        return;
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const { state: st, preview: isPreview } = propsRef.current;

      controls.autoRotate = isPreview && !reducedMotion;
      if (refs.camAnim) {
        const k = Math.min(1, (performance.now() - refs.camAnim.start) / 750);
        const ease = 1 - Math.pow(1 - k, 3);
        camera.position.lerpVectors(refs.camAnim.from, refs.camAnim.to, ease);
        if (k >= 1) refs.camAnim = null;
      }
      controls.update();

      // Animar partículas flotantes, balizas, emblema central, nubes 3D e iconos de mazos
      if (!reducedMotion) {
        refs.particles.rotation.y = t * 0.04;
        refs.particles.position.y = Math.sin(t * 0.7) * 0.25;
        for (let i = 0; i < refs.beacons.length; i++) {
          const b = refs.beacons[i]!;
          b.rotation.y = t * 1.4 + i;
          b.position.y = 0.32 + Math.sin(t * 2.2 + i) * 0.06;
        }
        refs.crest.rotation.y = t * 0.9;
        refs.crest.position.y = 0.32 + Math.sin(t * 2.0) * 0.05;
        for (let i = 0; i < refs.clouds.length; i++) {
          const cl = refs.clouds[i]!;
          cl.position.x += Math.sin(t * 0.25 + i * 2) * dt * 0.06;
          cl.position.y += Math.cos(t * 0.5 + i) * dt * 0.02;
        }
        for (let i = 0; i < refs.deckIcons.length; i++) {
          const di = refs.deckIcons[i]!;
          di.rotation.y = t * 1.6 + i;
          di.position.y = 0.52 + Math.sin(t * 2.4 + i * 1.5) * 0.06;
        }
      }

      // Onda expansiva al aterrizar dados
      if (refs.rippleStart > 0) {
        const elapsed = (performance.now() - refs.rippleStart) / 850;
        const rMat = refs.ripple.material as THREE.MeshBasicMaterial;
        if (elapsed >= 1) {
          rMat.opacity = 0;
          refs.rippleStart = 0;
        } else {
          refs.ripple.scale.setScalar(1 + elapsed * 4.5);
          rMat.opacity = (1 - elapsed) * 0.75;
        }
      }

      // Actualizar nubecitas de polvo al caminar
      const nowMs = performance.now();
      for (const puff of refs.dustPuffs) {
        if (!puff.mesh.visible) continue;
        const age = (nowMs - puff.born) / puff.life;
        if (age >= 1) {
          puff.mesh.visible = false;
        } else {
          puff.mesh.position.addScaledVector(puff.vel, dt);
          puff.mesh.scale.setScalar(0.65 + age * 1.35);
          (puff.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.65;
        }
      }

      const spawnDust = (x: number, z: number) => {
        if (reducedMotion) return;
        for (let k = 0; k < 2; k++) {
          const p = refs.dustPuffs[refs.dustNext % refs.dustPuffs.length]!;
          refs.dustNext += 1;
          p.born = nowMs;
          p.life = 380 + k * 90;
          const a = Math.random() * Math.PI * 2;
          p.mesh.position.set(x + Math.cos(a) * 0.08, TILE_TOP + 0.06, z + Math.sin(a) * 0.08);
          p.vel.set(Math.cos(a) * 0.45, 0.32 + Math.random() * 0.18, Math.sin(a) * 0.45);
          p.mesh.scale.setScalar(0.65);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
          p.mesh.visible = true;
        }
      };

      // Fichas 3D reales (.glb + AnimationMixer): caminata natural, giro suave, polvo y celebración
      const currentSeatId = st && st.phase === "playing" ? st.seats[st.current]?.id : undefined;
      for (const token of refs.tokens.values()) {
        const nextTile = token.queue[0];
        const isCurrent = token.seatId === currentSeatId;
        const celebrating = nowMs < token.celebrateUntil && !reducedMotion;

        // Actualizar animación esquelética real del modelo 3D .glb:
        // usa clips nativos (idle/walk) y, donde falten, anima los huesos reales del esqueleto
        const wantWalk = nextTile != null;
        if (!reducedMotion) {
          if (token.mixer) {
            if (token.walkAction && wantWalk !== token.isWalkingClip) {
              token.isWalkingClip = wantWalk;
              if (wantWalk) {
                token.idleAction?.fadeOut(0.15);
                token.walkAction.reset().fadeIn(0.15).play();
              } else {
                token.walkAction.fadeOut(0.2);
                token.idleAction?.reset().fadeIn(0.2).play();
              }
            }
            const animSpeed = wantWalk ? 1.35 : celebrating ? 1.6 : isCurrent ? 1.05 : 0.75;
            token.mixer.update(dt * animSpeed);
          }
          if (token.rig && (!token.mixer || (wantWalk && !token.walkAction))) {
            token.rig.update(t, wantWalk, isCurrent || celebrating, token.idlePhase);
          }
        }

        if (token.isLoadingBall && !reducedMotion) {
          token.modelSlot.rotation.y += dt * 3.5;
        }

        const baseY = token.baseHeight;
        if (nextTile != null) {
          const c = tileCenter(grid, side, nextTile);
          tmpV.set(c.x + token.offset.x, TILE_TOP, c.z + token.offset.z);
          if (token.stepDist <= 0) {
            token.stepOrigin.copy(token.group.position);
            token.stepDist = Math.max(
              0.001,
              Math.hypot(tmpV.x - token.stepOrigin.x, tmpV.z - token.stepOrigin.z),
            );
          }
          const dist = Math.hypot(tmpV.x - token.group.position.x, tmpV.z - token.group.position.z);
          const step = dt * 3.6;
          token.walkPhase += dt * 15;

          if (dist <= step || dist < 0.001) {
            token.group.position.x = tmpV.x;
            token.group.position.z = tmpV.z;
            token.tile = nextTile;
            token.queue.shift();
            token.stepDist = 0;
            token.group.position.y = TILE_TOP;
            token.modelSlot.scale.set(1.07, 0.92, 1.07);
            spawnDust(tmpV.x, tmpV.z);
          } else {
            const dx = tmpV.x - token.group.position.x;
            const dz = tmpV.z - token.group.position.z;
            token.group.position.x += (dx / dist) * step;
            token.group.position.z += (dz / dist) * step;
            const progress = Math.min(1, Math.max(0, 1 - dist / token.stepDist));
            const hop = Math.sin(progress * Math.PI);
            // Zancada natural cercana al suelo (no salto exagerado de ficha)
            token.group.position.y = TILE_TOP + hop * 0.22;
            if (!token.isLoadingBall) {
              token.modelSlot.rotation.y = lerpAngle(token.modelSlot.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 14));
            }
            token.modelSlot.rotation.z = Math.sin(token.walkPhase) * 0.08;
            token.modelSlot.rotation.x = 0.09;
            const stretch = hop * 0.06 - (1 - hop) * 0.03;
            token.modelSlot.scale.set(1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4);
          }
          token.modelSlot.position.y = baseY;
        } else {
          token.stepDist = 0;
          const c = tileCenter(grid, side, token.tile);
          token.group.position.x += (c.x + token.offset.x - token.group.position.x) * Math.min(1, dt * 7);
          token.group.position.z += (c.z + token.offset.z - token.group.position.z) * Math.min(1, dt * 7);
          token.group.position.y = TILE_TOP;

          const centerYaw = Math.atan2(-token.group.position.x, -token.group.position.z);
          if (celebrating) {
            const ck = 1 - (token.celebrateUntil - nowMs) / 1100;
            token.modelSlot.rotation.y = centerYaw + ck * Math.PI * 2;
            token.modelSlot.rotation.z = Math.sin(ck * Math.PI * 4) * 0.08;
            token.modelSlot.rotation.x = 0;
            const jump = Math.abs(Math.sin(ck * Math.PI * 2)) * 0.32;
            token.modelSlot.position.y = baseY + jump;
            token.modelSlot.scale.set(1 - jump * 0.1, 1 + jump * 0.18, 1 - jump * 0.1);
          } else {
            const breath = reducedMotion ? 0 : Math.sin(t * 2.8 + token.idlePhase);
            const hasSkeletalLife = Boolean(token.rig || token.idleAction);
            // Todos los Pokémon (incluso modelos sin huesos como Rowlet/Sprigatito/Quaxly)
            // tienen vida y movimiento natural constante en el tablero.
            const liveHop =
              reducedMotion
                ? 0
                : isCurrent
                  ? Math.abs(Math.sin(t * 4.4)) * (hasSkeletalLife ? 0.06 : 0.14)
                  : hasSkeletalLife
                    ? 0
                    : Math.abs(Math.sin(t * 2.4 + token.idlePhase)) * 0.045;
            const liveSway =
              reducedMotion
                ? 0
                : hasSkeletalLife
                  ? 0
                  : Math.sin(t * 2.1 + token.idlePhase) * 0.06;
            const liveLook =
              reducedMotion || hasSkeletalLife || token.isLoadingBall
                ? 0
                : Math.sin(t * 1.2 + token.idlePhase) * 0.22;
            if (!token.isLoadingBall) {
              token.modelSlot.rotation.y = lerpAngle(token.modelSlot.rotation.y, centerYaw + liveLook, Math.min(1, dt * 5));
            }
            token.modelSlot.rotation.z = liveSway;
            token.modelSlot.rotation.x = 0;
            token.modelSlot.position.y = baseY + liveHop;
            const sx = 1 - breath * (hasSkeletalLife ? 0.015 : 0.032) - liveHop * 0.12;
            const sy = 1 + breath * (hasSkeletalLife ? 0.028 : 0.055) + liveHop * 0.18;
            token.modelSlot.scale.lerp(new THREE.Vector3(sx, sy, sx), Math.min(1, dt * 10));
          }
        }

        const ringMat = token.ring.material as THREE.MeshBasicMaterial;
        ringMat.opacity = isCurrent ? 0.72 + Math.sin(t * 5) * 0.25 : 0.32;
        token.ring.scale.setScalar(isCurrent ? 1.15 + Math.sin(t * 5) * 0.08 : 1);
        token.beacon.visible = isCurrent;
        if (isCurrent) {
          const bMat = token.beacon.material as THREE.MeshBasicMaterial;
          bMat.opacity = 0.16 + Math.sin(t * 4.5) * 0.08;
        }
      }

      // Dados 3D
      if (refs.diceAnim) {
        const k = Math.min(1, (performance.now() - refs.diceAnim.start) / 780);
        const ease = 1 - Math.pow(1 - k, 3);
        refs.dice.forEach((die, i) => {
          const from = refs.diceAnim!.from[i];
          const to = refs.diceAnim!.to[i];
          if (!from || !to) return;
          const spin = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(1, 0.4, 0.7).normalize(),
            (1 - ease) * Math.PI * 4,
          );
          die.quaternion.copy(spin.multiply(from.clone().slerp(to, ease)));
          die.position.y = 0.36 + Math.sin(k * Math.PI) * 0.9;
        });
        if (k >= 1) {
          refs.dice.forEach((die) => (die.position.y = 0.36));
          refs.diceAnim = null;
          refs.rippleStart = performance.now();
          if (propsRef.current.cinematicCam && propsRef.current.cameraMode === "orbit" && !reducedMotion) {
            const cur = camera.position.clone();
            const towardCenter = cur.clone().multiplyScalar(0.86);
            towardCenter.y = Math.max(5.5, cur.y * 0.88);
            refs.camAnim = { start: performance.now(), from: cur, to: towardCenter };
          }
        }
      }

      for (const mat of refs.highlightMats) {
        mat.opacity = 0.55 + Math.sin(t * 6) * 0.35;
      }

      renderer.render(scene, camera);
    };
    animate();
    syncDynamic(
      refs,
      board,
      propsRef.current.state,
      propsRef.current.highlightSpaces,
      propsRef.current.tokenFinish,
    );

    const unsubModels = subscribeCustomModels(() => {
      if (!refs.disposed) {
        syncDynamic(
          refs,
          propsRef.current.board,
          propsRef.current.state,
          propsRef.current.highlightSpaces,
          propsRef.current.tokenFinish,
        );
      }
    });

    return () => {
      refs.disposed = true;
      unsubModels();
      cancelAnimationFrame(refs.raf);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();

      // Liberar todos los recursos dinámicos, mini-figuritas, fichas y pool sin fugas
      for (const d of refs.dynamicDisposables) d.dispose();
      refs.dynamicDisposables = [];
      for (const tf of refs.tileFigures.values()) tf.dispose();
      refs.tileFigures.clear();
      for (const token of refs.tokens.values()) token.disposeModel();
      refs.tokens.clear();
      refs.pool.dispose();

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat || disposedMats.has(mat)) continue;
            disposedMats.add(mat);
            const m = mat as THREE.MeshStandardMaterial;
            m.map?.dispose();
            m.dispose();
          }
        }
      });
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (refsRef.current === refs) refsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.id, isMobileQuality]);

  // ---------- actualizar fondo/iluminación sin reconstruir el tablero ----------
  useEffect(() => {
    const refs = refsRef.current;
    if (refs) applySceneBgTheme(refs, sceneBg);
  }, [sceneBg]);

  // ---------- mostrar/ocultar mini-figuritas de casillas al vuelo ----------
  useEffect(() => {
    const refs = refsRef.current;
    if (refs) refs.tileFiguresGroup.visible = showTileFigures ?? !isMobileQuality;
  }, [showTileFigures, isMobileQuality]);

  // ---------- sincronizar estado dinámico ----------
  useEffect(() => {
    const refs = refsRef.current;
    if (refs) syncDynamic(refs, board, state, highlightSpaces, tokenFinish);
  }, [board, state, highlightSpaces, tokenFinish]);

  // ---------- la cámara acompaña el lado del jugador en turno ----------
  const lastSideRef = useRef<number>(-1);
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs || preview || cameraMode !== "orbit") return;
    if (!state || state.phase !== "playing") return;
    const seat = state.seats[state.current];
    if (!seat || seat.bankrupt) return;
    const sideIdx = Math.floor(seat.pos / refs.side) % 4;
    if (sideIdx === lastSideRef.current) return;
    lastSideRef.current = sideIdx;
    const { camera, controls } = refs;
    const offset = camera.position.clone().sub(controls.target);
    const radius = Math.hypot(offset.x, offset.z);
    const azimuths = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
    const az = azimuths[sideIdx]!;
    const to = new THREE.Vector3(
      controls.target.x + Math.sin(az) * radius,
      camera.position.y,
      controls.target.z + Math.cos(az) * radius,
    );
    refs.camAnim = { start: performance.now(), from: camera.position.clone(), to };
  }, [state, preview, cameraMode]);

  // ---------- presets de cámara ----------
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;
    const { grid, camera } = refs;
    const aspect = Math.max(camera.aspect, 0.4);
    const d = (grid * 1.46) / Math.min(1.12, Math.max(0.72, aspect));
    const to =
      cameraMode === "top"
        ? new THREE.Vector3(0, grid * 1.42, grid * 0.34)
        : new THREE.Vector3(0, d * 0.78, d * 0.72);
    refs.camAnim = { start: performance.now(), from: camera.position.clone(), to };
  }, [cameraMode, board.id]);

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-3xl border-4 border-[#1b2a4a] bg-[#0f192d] shadow-2xl ${className}`}
      role="img"
      aria-label={`Tablero 3D ${board.title}. Arrastra para girar la cámara y toca una casilla para ver su detalle.`}
    >
      <div ref={containerRef} className="absolute inset-0" />
      {overlay}
    </div>
  );
}

function attachTokenVisual(
  refs: SceneRefs,
  token: TokenObj,
  finish: ResolvedFigurineFinish,
) {
  token.disposeModel();
  token.mixer = null;
  token.idleAction = null;
  token.walkAction = null;
  token.rig = null;
  while (token.modelSlot.children.length > 0) {
    token.modelSlot.remove(token.modelSlot.children[0]!);
  }

  // En modo vivo (Plástico 3D), el Pokémon pisa DIRECTO el tablero (sin disco de ficha);
  // el pedestal metálico delgado solo aparece en el acabado Metalizado.
  const showMetalPedestal = finish === "metal";
  token.pedestalGroup.visible = showMetalPedestal;
  token.baseHeight = showMetalPedestal ? 0.08 : 0.006;
  token.modelSlot.position.y = token.baseHeight;

  if (finish === "metal") {
    token.baseMat.color.set(0xb4becb);
    token.baseMat.metalness = 0.94;
    token.baseMat.roughness = 0.24;
  }

  let cancelled = false;
  let currentDispose = () => {};
  token.disposeModel = () => {
    cancelled = true;
    token.mixer = null;
    token.idleAction = null;
    token.walkAction = null;
    token.rig = null;
    currentDispose();
    currentDispose = () => {};
  };

  // Fichas clásicas 3D de Gordopoly (IDs negativos -1 a -6)
  if (token.tokenDex < 0 && !getCustomModelUrl(token.tokenDex)) {
    const classic = buildClassicToken3D(token.tokenDex, finish, 0.72);
    token.modelSlot.add(classic.root);
    token.isLoadingBall = false;
    currentDispose = classic.dispose;
    return;
  }

  // Mostrar Poké Ball 3D giratoria mientras carga el modelo .glb real del Pokémon
  const loaderBall = buildLoadingPokeball(0.18);
  token.modelSlot.add(loaderBall.group);
  token.isLoadingBall = true;
  currentDispose = loaderBall.dispose;

  void loadPokemonGltf(token.tokenDex, { priority: true, maxBytes: 15_000_000 }).then((cached) => {
    if (cancelled || refs.disposed) return;
    if (cached) {
      const inst = instantiatePokemon3D(cached, {
        targetHeight: 0.86,
        finish,
        castShadow: true,
        animate: true,
        uniformVolume: true,
      });
      if (cancelled || refs.disposed) {
        inst.dispose();
        return;
      }
      currentDispose();
      while (token.modelSlot.children.length > 0) {
        token.modelSlot.remove(token.modelSlot.children[0]!);
      }
      token.modelSlot.add(inst.root);
      token.mixer = inst.mixer;
      token.idleAction = inst.idleAction;
      token.walkAction = inst.walkAction;
      token.rig = inst.rig;
      token.isWalkingClip = false;
      token.isLoadingBall = false;
      currentDispose = inst.dispose;
    } else {
      const url = pokemonImage(token.tokenDex);
      if (!url) return;
      const mountClean = () => {
        if (cancelled || refs.disposed) return;
        const img = imageCache.get(url);
        if (!img?.complete || img.naturalWidth <= 0) return;
        const fb = buildCleanStandeeFallback(img, 0.78, finish);
        currentDispose();
        while (token.modelSlot.children.length > 0) {
          token.modelSlot.remove(token.modelSlot.children[0]!);
        }
        token.modelSlot.add(fb.group);
        token.isLoadingBall = false;
        currentDispose = fb.dispose;
      };
      if (loadArtwork(url, mountClean)) mountClean();
    }
  });
}

// Dueños, edificios, hipotecas, resaltados, fichas 3D y dados usando pool sin fugas.
function syncDynamic(
  refs: SceneRefs,
  board: BoardDef,
  state: GameState | null,
  highlightSpaces?: Set<number>,
  tokenFinish: TokenFinishPref = "plastic",
) {
  const { grid, side, dynamic, pool } = refs;

  // Limpiar solo instancias dinámicas (sin destruir geometrías/materiales del pool)
  while (dynamic.children.length > 0) {
    dynamic.remove(dynamic.children[0]!);
  }
  for (const d of refs.dynamicDisposables) d.dispose();
  refs.dynamicDisposables = [];
  refs.highlightMats = [];

  if (!state) {
    for (const tf of refs.tileFigures.values()) {
      tf.baseMat.color.set(0xe2e8f0);
      tf.figGroup.position.set(0.27, 0, -0.2);
      tf.figGroup.rotation.x = 0;
    }
    for (const token of refs.tokens.values()) token.group.visible = false;
    refs.dice.forEach((d) => (d.visible = false));
    return;
  }

  for (const space of board.spaces) {
    const ownerId = state.owners[String(space.index)];
    const owner = ownerId ? state.seats.find((s) => s.id === ownerId) : undefined;
    const level = state.buildings[String(space.index)] ?? 0;
    const mortgaged = state.mortgaged[String(space.index)];
    const highlighted = highlightSpaces?.has(space.index);

    // Actualizar la mini-figurita de la casilla (base con color del dueño, posición si hay casas e inclinación si hipotecada)
    const tf = refs.tileFigures.get(space.index);
    if (tf) {
      if (mortgaged) {
        tf.baseMat.color.set(0x475569);
        tf.figGroup.rotation.x = -0.25;
      } else if (owner) {
        tf.baseMat.color.set(owner.color);
        tf.figGroup.rotation.x = 0;
      } else {
        tf.baseMat.color.set(0xe2e8f0);
        tf.figGroup.rotation.x = 0;
      }
      tf.figGroup.position.set(level > 0 ? 0.3 : 0.27, 0, level > 0 ? 0.2 : -0.2);
    }

    if (!owner && level === 0 && !mortgaged && !highlighted) continue;

    const { x, z, angle } = tileCenter(grid, side, space.index);
    const group = new THREE.Group();
    group.position.set(x, TILE_TOP, z);
    group.rotation.y = angle;

    if (owner) {
      const stripMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(owner.color),
        roughness: 0.32,
        metalness: 0.15,
      });
      refs.dynamicDisposables.push(stripMat);
      const strip = new THREE.Mesh(pool.stripGeo, stripMat);
      strip.position.set(0, 0.028, 0.42);
      strip.castShadow = true;
      group.add(strip);
    }

    if (level > 0 && level < 5) {
      for (let i = 0; i < level; i++) {
        const mart = pool.createMart(1);
        mart.position.set(-0.3 + i * 0.2, 0, -0.34);
        group.add(mart);
      }
    } else if (level === 5) {
      const ctr = pool.createCenter(1);
      ctr.position.set(0, 0, -0.3);
      group.add(ctr);
    }

    if (mortgaged) {
      const veil = new THREE.Mesh(pool.veilGeo, pool.veilMat);
      veil.rotation.x = -Math.PI / 2;
      veil.position.y = 0.012;
      group.add(veil);
    }

    if (highlighted) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffcb05,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
      });
      refs.dynamicDisposables.push(mat);
      const frame = new THREE.Mesh(pool.highlightGeo, mat);
      frame.rotation.x = -Math.PI / 2;
      frame.rotation.z = Math.PI / 4;
      frame.position.y = 0.03;
      group.add(frame);
      refs.highlightMats.push(mat);
    }

    dynamic.add(group);
  }

  // Fichas 3D
  const total = board.spaces.length;
  const occupants = new Map<number, number>();
  for (const seat of state.seats) {
    if (!seat.bankrupt) occupants.set(seat.pos, (occupants.get(seat.pos) ?? 0) + 1);
  }
  const seenAt = new Map<number, number>();
  const aliveIds = new Set<string>();

  for (const seat of state.seats) {
    if (seat.bankrupt) continue;
    aliveIds.add(seat.id);
    const order = seenAt.get(seat.pos) ?? 0;
    seenAt.set(seat.pos, order + 1);
    const count = occupants.get(seat.pos) ?? 1;
    const offset =
      count <= 1
        ? new THREE.Vector3(0, 0, 0.05)
        : new THREE.Vector3(
            ((order % 3) - 1) * 0.27,
            0,
            (Math.floor(order / 3) - (count > 3 ? 0.5 : 0)) * 0.3 + 0.05,
          );

    const finish = resolveFigurineFinish(tokenFinish);
    const customModelKey = getCustomModelUrl(seat.tokenDex) ?? "";
    let token = refs.tokens.get(seat.id);

    if (!token) {
      const group = new THREE.Group();
      // Pedestal metálico delgado (visible solo en acabado Metalizado)
      const pedestalGroup = new THREE.Group();
      const baseMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xb4becb),
        roughness: 0.24,
        metalness: 0.94,
        clearcoat: 0.5,
      });
      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.25, 0.07, 28),
        baseMat,
      );
      baseMesh.position.y = 0.035;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      pedestalGroup.add(baseMesh);
      const baseRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.014, 10, 32),
        new THREE.MeshStandardMaterial({
          color: 0xe6edf5,
          metalness: 0.9,
          roughness: 0.2,
        }),
      );
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.072;
      pedestalGroup.add(baseRing);
      pedestalGroup.visible = finish === "metal";
      group.add(pedestalGroup);

      // Sombra de contacto suave bajo las patas del Pokémon vivo
      const shadowDisk = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 24),
        new THREE.MeshBasicMaterial({
          color: 0x0b1222,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        }),
      );
      shadowDisk.rotation.x = -Math.PI / 2;
      shadowDisk.position.y = 0.008;
      group.add(shadowDisk);

      // Aro plano de color del jugador sobre la casilla (identifica al dueño sin tapar los pies)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.27, 0.33, 32),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(seat.color),
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      group.add(ring);

      // Haz de luz suave para el jugador en turno
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 1.3, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(seat.color),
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
      const baseHeight = finish === "metal" ? 0.08 : 0.006;
      modelSlot.position.y = baseHeight;
      group.add(modelSlot);

      const c = tileCenter(grid, side, seat.pos);
      group.position.set(c.x + offset.x, TILE_TOP, c.z + offset.z);
      refs.scene.add(group);

      const ownedNow = Object.values(state.owners).filter((oid) => oid === seat.id).length;
      token = {
        group,
        modelSlot,
        pedestalGroup,
        baseMat,
        ring,
        beacon,
        tile: seat.pos,
        queue: [],
        offset,
        seatId: seat.id,
        seatColor: seat.color,
        tokenDex: seat.tokenDex,
        finishKey: finish,
        customModelKey,
        walkPhase: 0,
        idlePhase: (seat.tokenDex % 17) * 0.65,
        stepOrigin: new THREE.Vector3(c.x + offset.x, TILE_TOP, c.z + offset.z),
        stepDist: 0,
        celebrateUntil: 0,
        prevOwnedCount: ownedNow,
        mixer: null,
        idleAction: null,
        walkAction: null,
        rig: null,
        isWalkingClip: false,
        isLoadingBall: true,
        baseHeight,
        disposeModel: () => {},
      };
      refs.tokens.set(seat.id, token);
      attachTokenVisual(refs, token, finish);
    } else {
      const ownedNow = Object.values(state.owners).filter((oid) => oid === seat.id).length;
      if (ownedNow > token.prevOwnedCount && state.phase === "playing") {
        token.celebrateUntil = performance.now() + 1100;
      }
      token.prevOwnedCount = ownedNow;
      if (
        token.tokenDex !== seat.tokenDex ||
        token.finishKey !== finish ||
        token.customModelKey !== customModelKey
      ) {
        token.tokenDex = seat.tokenDex;
        token.finishKey = finish;
        token.customModelKey = customModelKey;
        attachTokenVisual(refs, token, finish);
      }
    }

    token.group.visible = true;
    token.offset.copy(offset);
    const currentTarget = token.queue[token.queue.length - 1] ?? token.tile;
    if (currentTarget !== seat.pos) {
      const steps = (seat.pos - currentTarget + total) % total;
      if (steps > 0 && steps <= 14 && state.phase === "playing") {
        const path: number[] = [];
        for (let i = 1; i <= steps; i++) path.push((currentTarget + i) % total);
        token.queue = path;
      } else {
        token.queue = [seat.pos];
      }
    }
  }

  for (const [id, token] of refs.tokens) {
    if (!aliveIds.has(id)) token.group.visible = false;
  }

  // Dados 3D
  if (state.lastDice) {
    const [d1, d2] = state.lastDice;
    refs.dice[0]!.visible = true;
    refs.dice[1]!.visible = d2 > 0 || board.mode === "catch";
    const rollLog = [...state.log].reverse().find((l) => l.text.includes("🎲"));
    const rollKey = `${rollLog?.id ?? 0}-${d1}-${d2}`;
    if (rollKey !== refs.lastRollKey) {
      const first = refs.lastRollKey === "";
      refs.lastRollKey = rollKey;
      const targets = [dieQuaternion(d1, 0.4), dieQuaternion(Math.max(d2, 1), -0.35)];
      if (first) {
        refs.dice.forEach((die, i) => die.quaternion.copy(targets[i]!));
      } else {
        refs.diceAnim = {
          start: performance.now(),
          from: refs.dice.map((die) => die.quaternion.clone()),
          to: targets,
        };
      }
    }
  } else {
    refs.dice.forEach((d) => (d.visible = false));
    refs.lastRollKey = "";
  }
}
