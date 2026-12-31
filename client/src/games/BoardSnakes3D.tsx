// Tablero 3D Real (Three.js PBR) para Serpientes y Escaleras 3D:
// Comparte el mismo motor gráfico, iluminación RoomEnvironment, mesa de madera,
// remaches dorados y fichas 3D esculpidas que Monopoly 3D, con escaleras de madera 3D
// y serpientes 3D curvas con ojos y rayas construidas en tiempo real.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { tileGridCoord, type SnakesState } from "./snakesEngine";
import type { SnakesSkinDef } from "../packs";
import { buildClassicToken3D } from "../pokemon3d";
import type { TokenFinishPref } from "../boardTheme";

function tileWorldPos(tile: number, gridSize: number, tileSize: number): THREE.Vector3 {
  const { row, col } = tileGridCoord(tile, gridSize);
  const half = ((gridSize - 1) * tileSize) / 2;
  const x = col * tileSize - half;
  const z = half - row * tileSize;
  return new THREE.Vector3(x, 0.06, z);
}

function makeSnakesBoardTexture(state: SnakesState, skin: SnakesSkinDef): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const n = state.gridSize;
  const cell = size / n;

  for (let t = 1; t <= state.maxTile; t++) {
    const { row, col } = tileGridCoord(t, n);
    const x = col * cell;
    const y = (n - 1 - row) * cell;
    const isAlt = (row + col) % 2 === 0;
    const isStart = t === 1;
    const isEnd = t === state.maxTile;

    ctx.fillStyle = isEnd ? skin.tileAccent : isStart ? "#22c55e" : isAlt ? skin.tileA : skin.tileB;
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = "rgba(15,23,42,0.28)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, cell, cell);

    // Número de casilla
    const darkBg = skin.tileA.startsWith("#1") || skin.tileA.startsWith("#0");
    ctx.fillStyle = isEnd || isStart ? "#0f172a" : darkBg ? "#f8fafc" : "#1e293b";
    ctx.font = `800 ${Math.round(cell * 0.34)}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(String(t), x + cell * 0.1, y + cell * 0.08);

    if (isStart) {
      ctx.font = `800 ${Math.round(cell * 0.24)}px system-ui`;
      ctx.fillText("INICIO", x + cell * 0.1, y + cell * 0.62);
    } else if (isEnd) {
      ctx.font = `800 ${Math.round(cell * 0.34)}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillText("👑", x + cell * 0.5, y + cell * 0.48);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildLadder3D(from: THREE.Vector3, to: THREE.Vector3, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.16);

  const woodMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.35,
  });

  const railGeo = new THREE.CylinderGeometry(0.042, 0.042, len, 10);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

  for (const sign of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, woodMat);
    rail.position.copy(mid).addScaledVector(perp, sign);
    rail.position.y = 0.14;
    rail.quaternion.copy(quat);
    rail.castShadow = true;
    group.add(rail);
  }

  const rungs = Math.max(3, Math.floor(len / 0.42));
  const rungGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8);
  const rungQuat = new THREE.Quaternion().setFromUnitVectors(up, perp.clone().normalize());
  for (let i = 1; i < rungs; i++) {
    const t = i / rungs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    const rung = new THREE.Mesh(rungGeo, woodMat);
    rung.position.set(p.x, 0.14, p.z);
    rung.quaternion.copy(rungQuat);
    rung.castShadow = true;
    group.add(rung);
  }
  return group;
}

function buildSnake3D(
  from: THREE.Vector3,
  to: THREE.Vector3,
  primaryHex: string,
  stripeHex: string,
  seed: number,
): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

  const pts: THREE.Vector3[] = [];
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    const wave = Math.sin(t * Math.PI * 2.5 + seed) * 0.34 * Math.sin(t * Math.PI);
    p.addScaledVector(perp, wave);
    p.y = 0.13 + Math.sin(t * Math.PI) * 0.08;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.085, 10, false);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    roughness: 0.32,
    clearcoat: 0.6,
  });
  const body = new THREE.Mesh(tubeGeo, bodyMat);
  body.castShadow = true;
  group.add(body);

  // Anillos decorativos de color a lo largo de la serpiente
  const stripeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(stripeHex), roughness: 0.4 });
  const ringGeo = new THREE.TorusGeometry(0.088, 0.022, 8, 14);
  for (let i = 1; i <= 5; i++) {
    const u = i / 6;
    const pos = curve.getPoint(u);
    const tan = curve.getTangent(u);
    const ring = new THREE.Mesh(ringGeo, stripeMat);
    ring.position.copy(pos);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    group.add(ring);
  }

  // Cabeza esculpida en el origen (from) con ojos brillantes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), bodyMat);
  head.position.copy(from).setY(0.18);
  head.scale.set(1.1, 0.85, 1.3);
  head.castShadow = true;
  group.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(from.x + s * 0.075, 0.24, from.z + 0.07);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), pupilMat);
    pup.position.set(from.x + s * 0.078, 0.25, from.z + 0.095);
    group.add(eye, pup);
  }

  return group;
}

interface TokenVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  dispose: () => void;
}

export function BoardSnakes3D({
  state,
  skin,
  tokenFinish = "plastic",
  className = "",
}: {
  state: SnakesState;
  skin: SnakesSkinDef;
  tokenFinish?: TokenFinishPref;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tokensRef = useRef<Map<string, TokenVisual>>(new Map());
  const stateRef = useRef(state);
  stateRef.current = state;

  const boardWorldSize = 9.2;
  const tileSize = boardWorldSize / state.gridSize;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(skin.feltBg);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.45;

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 9.8, 9.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0.2);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 20;
    controls.maxPolarAngle = 1.25;

    scene.add(new THREE.HemisphereLight(0xdff2ff, 0x3b2a1a, 1.0));
    const sun = new THREE.DirectionalLight(0xfff5e4, 2.2);
    sun.position.set(7, 14, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    scene.add(sun);

    // Mesa + marco de lujo 3D igual que Monopoly 3D
    const base = new THREE.Mesh(
      new RoundedBoxGeometry(boardWorldSize + 0.7, 0.42, boardWorldSize + 0.7, 3, 0.1),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.frameColor), roughness: 0.38, metalness: 0.25 }),
    );
    base.position.y = -0.17;
    base.receiveShadow = true;
    base.castShadow = true;
    scene.add(base);

    const goldRim = new THREE.Mesh(
      new RoundedBoxGeometry(boardWorldSize + 0.78, 0.07, boardWorldSize + 0.78, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.85, roughness: 0.25 }),
    );
    goldRim.position.y = -0.22;
    scene.add(goldRim);

    const boardTex = makeSnakesBoardTexture(stateRef.current, skin);
    const boardPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(boardWorldSize, boardWorldSize),
      new THREE.MeshPhysicalMaterial({ map: boardTex, roughness: 0.55, clearcoat: 0.25 }),
    );
    boardPlane.rotation.x = -Math.PI / 2;
    boardPlane.position.y = 0.05;
    boardPlane.receiveShadow = true;
    scene.add(boardPlane);

    // Construir escaleras y serpientes 3D reales
    stateRef.current.links.forEach((link, idx) => {
      const pFrom = tileWorldPos(link.from, stateRef.current.gridSize, tileSize);
      const pTo = tileWorldPos(link.to, stateRef.current.gridSize, tileSize);
      if (link.kind === "ladder") {
        scene.add(buildLadder3D(pFrom, pTo, skin.ladderColor));
      } else {
        scene.add(buildSnake3D(pFrom, pTo, skin.snakePrimary, skin.snakeStripe, idx * 1.7));
      }
    });

    // Fichas 3D de los jugadores
    const tokenMap = new Map<string, TokenVisual>();
    stateRef.current.players.forEach((p, idx) => {
      const group = new THREE.Group();
      const classic = buildClassicToken3D(p.tokenDex, tokenFinish, 0.62);
      group.add(classic.root);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.31, 24),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(p.color),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      group.add(ring);

      const startP = tileWorldPos(p.pos, stateRef.current.gridSize, tileSize);
      const offX = ((idx % 2) - 0.5) * 0.26;
      const offZ = (Math.floor(idx / 2) - 0.5) * 0.26;
      startP.x += offX;
      startP.z += offZ;
      group.position.copy(startP);
      scene.add(group);
      tokenMap.set(p.id, {
        group,
        ring,
        currentPos: startP.clone(),
        targetPos: startP.clone(),
        dispose: classic.dispose,
      });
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
      raf = requestAnimationFrame(animate);
      if (document.hidden) {
        clock.getDelta();
        return;
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const st = stateRef.current;
      const curPlayer = st.players[st.turnIdx];

      for (const [id, tv] of tokenMap) {
        const dist = tv.currentPos.distanceTo(tv.targetPos);
        if (dist > 0.01) {
          tv.currentPos.lerp(tv.targetPos, Math.min(1, dt * 6.5));
          const hop = Math.sin(Math.min(1, dist) * Math.PI) * 0.45;
          tv.group.position.set(tv.currentPos.x, 0.06 + hop, tv.currentPos.z);
        } else {
          const isTurn = curPlayer?.id === id && !st.winnerId;
          const bob = isTurn ? Math.abs(Math.sin(t * 4.5)) * 0.14 : 0;
          tv.group.position.set(tv.targetPos.x, 0.06 + bob, tv.targetPos.z);
          tv.ring.scale.setScalar(isTurn ? 1.15 + Math.sin(t * 5) * 0.1 : 1);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      for (const tv of tokenMap.values()) tv.dispose();
      tokenMap.clear();
      boardTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [state.mode, skin.id, tokenFinish, tileSize]);

  // Actualizar posiciones destino de las fichas 3D sin reconstruir la escena
  useEffect(() => {
    state.players.forEach((p, idx) => {
      const tv = tokensRef.current.get(p.id);
      if (!tv) return;
      const dest = tileWorldPos(p.pos, state.gridSize, tileSize);
      dest.x += ((idx % 2) - 0.5) * 0.26;
      dest.z += (Math.floor(idx / 2) - 0.5) * 0.26;
      tv.targetPos.copy(dest);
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
