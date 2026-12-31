// Mesa Real Three.js 3D para Dominó Doble-6:
// - Cielo 360° dinámico + mesa octogonal de madera y oro + fieltro Estadio Pokémon / Casino Clásico
// - Los 4 jugadores sentados con su figura 3D animada (Pokémon .glb o Ficha Clásica) y atril de fichas 3D
// - Cadena viva de fichas 3D extruidas con remache de latón, puntos clásicos o arte real de Pokémon
// - Pozo 3D lateral + aros luminosos en ambos extremos libres + cámara orbital 360° arrastrable
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { DominoState } from "./dominoEngine";
import type { DominoSkinDef } from "../packs";
import type { SceneBg } from "../boardTheme";
import {
  buildLuxuryTableBase,
  createArenaRenderer,
  createArenaSkyboxTex,
  createSeatedPlayer3D,
  drawArenaPokeball,
  loadArtImage,
  type SeatedPlayer3D,
} from "./arena3dUtils";

const SEAT_COLORS = ["#e3350d", "#2563eb", "#16a34a", "#eab308"];

function makeDominoFeltTexture(skin: DominoSkinDef): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const isPokemon = skin.id.includes("pokemon");

  const grad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.52);
  grad.addColorStop(0, skin.feltColor);
  grad.addColorStop(1, skin.feltAccent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Anillos dorados de mesa de lujo
  ctx.strokeStyle = "rgba(250,204,21,0.38)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isPokemon) {
    // Estadio Pokémon de Dominó: gran Poké Ball central + 4 Ultra/Super Balls en los bordes
    drawArenaPokeball(ctx, S / 2, S / 2, S * 0.22, "poke", 0.24);
    drawArenaPokeball(ctx, S * 0.22, S * 0.22, S * 0.065, "great", 0.26);
    drawArenaPokeball(ctx, S * 0.78, S * 0.22, S * 0.065, "ultra", 0.26);
    drawArenaPokeball(ctx, S * 0.22, S * 0.78, S * 0.065, "master", 0.26);
    drawArenaPokeball(ctx, S * 0.78, S * 0.78, S * 0.065, "poke", 0.26);
  } else {
    // Medallón clásico dorado
    ctx.strokeStyle = "rgba(250,204,21,0.22)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.font = '900 44px "Baloo 2", system-ui';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DOMINÓ 3D", S / 2, S / 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PIP_COORDS: Record<number, [number, number][]> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [[0.26, 0.26], [0.74, 0.74]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.26, 0.26], [0.74, 0.26], [0.26, 0.74], [0.74, 0.74]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.25, 0.22], [0.75, 0.22], [0.25, 0.5], [0.75, 0.5], [0.25, 0.78], [0.75, 0.78]],
};

function makeDominoFaceTexture(
  a: number,
  b: number,
  skin: DominoSkinDef,
  artMap: Map<number, HTMLImageElement | null>,
): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // Base marfil / temática con brillo biselado
  ctx.fillStyle = skin.tileBg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = skin.tileBorder;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  // Línea divisoria central
  ctx.fillStyle = skin.dividerColor;
  ctx.fillRect(22, H / 2 - 5, W - 44, 10);

  const drawHalf = (val: number, yOff: number) => {
    const pip = skin.pips[val] ?? { value: val, label: String(val), color: "#0f172a", emoji: String(val) };
    const img = artMap.get(val);
    if (skin.style === "themed_badges" && val > 0) {
      // Fondo tintado suave del tipo
      ctx.save();
      ctx.fillStyle = `${pip.color}22`;
      ctx.beginPath();
      ctx.roundRect(24, yOff + 22, W - 48, H / 2 - 44, 22);
      ctx.fill();
      ctx.strokeStyle = pip.color;
      ctx.lineWidth = 5;
      ctx.stroke();

      if (img) {
        ctx.drawImage(img, 42, yOff + 30, W - 84, H / 2 - 74);
      } else {
        ctx.font = "900 105px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pip.emoji ?? String(val), W / 2, yOff + H / 4 - 8);
      }

      // Cápsula numérica nítida en la esquina
      ctx.fillStyle = pip.color;
      ctx.beginPath();
      ctx.roundRect(30, yOff + 28, 48, 40, 10);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = '900 28px "Baloo 2", system-ui';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(val), 54, yOff + 49);
      ctx.restore();
    } else if (val === 0 && skin.style === "themed_badges") {
      ctx.fillStyle = "rgba(100,116,139,0.22)";
      ctx.beginPath();
      ctx.arc(W / 2, yOff + H / 4, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.font = '900 44px "Baloo 2", system-ui';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("0", W / 2, yOff + H / 4);
    } else {
      // Puntos clásicos 3D hundidos
      const coords = PIP_COORDS[val] ?? [];
      for (const [nx, ny] of coords) {
        const px = 30 + nx * (W - 60);
        const py = yOff + 30 + ny * (H / 2 - 60);
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fillStyle = pip.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 5, py - 5, 5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.fill();
      }
    }
  };

  drawHalf(a, 0);
  drawHalf(b, H / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function BoardDomino3D({
  state,
  skin,
  sceneBg,
  playerTokens,
  highlightEnds,
  className = "",
}: {
  state: DominoState;
  skin: DominoSkinDef;
  sceneBg: SceneBg;
  playerTokens: number[]; // tokenDex por cada jugador en state.players
  highlightEnds?: ("left" | "right")[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skyMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const seatsRef = useRef<SeatedPlayer3D[]>([]);
  const chainGroupRef = useRef<THREE.Group | null>(null);
  const racksGroupRef = useRef<THREE.Group | null>(null);
  const boneyardGroupRef = useRef<THREE.Group | null>(null);
  const endsGroupRef = useRef<THREE.Group | null>(null);
  const artMapRef = useRef<Map<number, HTMLImageElement | null>>(new Map());
  const stateRef = useRef(state);
  stateRef.current = state;

  // Escena base (recrea solo cuando cambia skin o jugadores)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;

    const { renderer, scene, pmrem, envRT, skyMat, particles } = createArenaRenderer(container);
    skyMatRef.current = skyMat;
    const initSky = createArenaSkyboxTex(sceneBg);
    skyMat.map = initSky;
    skyMat.needsUpdate = true;

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);
    camera.position.set(0, 9.8, 8.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.3, 0);
    controls.minDistance = 5.5;
    controls.maxDistance = 17.5;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.25;

    // Mesa octogonal de lujo
    const feltTex = makeDominoFeltTexture(skin);
    const table = buildLuxuryTableBase({
      radiusX: 5.3,
      radiusZ: 4.4,
      feltTexture: feltTex,
      segments: 8,
    });
    scene.add(table);

    // Jugadores sentados alrededor de los 4 lados con su figura 3D real
    const seatCoords = [
      new THREE.Vector3(0, 0.02, 3.85),   // Sur (Jugador humano)
      new THREE.Vector3(-4.65, 0.02, 0),  // Oeste (Bot 1)
      new THREE.Vector3(0, 0.02, -3.85),  // Norte (Bot 2)
      new THREE.Vector3(4.65, 0.02, 0),   // Este (Bot 3)
    ];
    const seats: SeatedPlayer3D[] = state.players.map((_p, idx) => {
      const pos = seatCoords[idx % seatCoords.length]!;
      const seat = createSeatedPlayer3D({
        tokenDex: playerTokens[idx] ?? -(idx + 1),
        colorHex: SEAT_COLORS[idx % SEAT_COLORS.length]!,
        pos,
        lookAt: new THREE.Vector3(0, 0, 0),
        targetHeight: 1.15,
        phase: idx * 1.4,
        isDisposed: () => disposed,
      });
      scene.add(seat.group);
      return seat;
    });
    seatsRef.current = seats;

    const chainGroup = new THREE.Group();
    const racksGroup = new THREE.Group();
    const boneyardGroup = new THREE.Group();
    const endsGroup = new THREE.Group();
    scene.add(chainGroup, racksGroup, boneyardGroup, endsGroup);
    chainGroupRef.current = chainGroup;
    racksGroupRef.current = racksGroup;
    boneyardGroupRef.current = boneyardGroup;
    endsGroupRef.current = endsGroup;

    // Precargar arte Pokémon de pips (0..6) para las fichas 3D
    void Promise.all(
      skin.pips.map(async (p) => {
        const img = await loadArtImage(p.imageUrl);
        artMapRef.current.set(p.value, img);
      }),
    ).then(() => {
      if (!disposed) rebuildDynamicMeshes(stateRef.current, skin, []);
    });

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
      particles.rotation.y = t * 0.035;

      const curTurn = stateRef.current.turnIdx;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i]!;
        const isTurn = stateRef.current.status === "playing" && curTurn === i;
        s.setActive(isTurn);
        if (s.beacon.visible) {
          s.beacon.rotation.y = t * 2.2;
          s.beacon.position.y = 1.65 + Math.sin(t * 4) * 0.08;
        }
        if (s.mixer) s.mixer.update(dt * (isTurn ? 1.15 : 0.7));
        if (s.rig && !s.mixer) s.rig.update(t, false, isTurn, s.phase);
        if (s.isLoadingBall) s.modelSlot.rotation.y += dt * 3.5;
      }

      // Pulso en aros de extremos libres
      for (const ch of endsGroup.children) {
        ch.scale.setScalar(1 + Math.sin(t * 5) * 0.1);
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
      for (const s of seats) s.dispose();
      clearGroup(chainGroup);
      clearGroup(racksGroup);
      clearGroup(boneyardGroup);
      clearGroup(endsGroup);
      feltTex.dispose();
      initSky.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skin.id, state.players.length, playerTokens.join(",")]);

  // Actualizar cielo 360° sin reconstruir escena
  useEffect(() => {
    const mat = skyMatRef.current;
    if (!mat) return;
    const prev = mat.map;
    mat.map = createArenaSkyboxTex(sceneBg);
    mat.needsUpdate = true;
    prev?.dispose();
  }, [sceneBg]);

  const clearGroup = (g: THREE.Group) => {
    while (g.children.length > 0) {
      const ch = g.children[0]!;
      g.remove(ch);
      ch.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) {
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            m.dispose();
          }
        }
      });
    }
  };

  const rebuildDynamicMeshes = (st: DominoState, sk: DominoSkinDef, hlEnds: ("left" | "right")[]) => {
    const chainGroup = chainGroupRef.current;
    const racksGroup = racksGroupRef.current;
    const boneyardGroup = boneyardGroupRef.current;
    const endsGroup = endsGroupRef.current;
    if (!chainGroup || !racksGroup || !boneyardGroup || !endsGroup) return;

    clearGroup(chainGroup);
    clearGroup(racksGroup);
    clearGroup(boneyardGroup);
    clearGroup(endsGroup);

    const sideMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(sk.tileBg),
      roughness: 0.25,
      clearcoat: 0.75,
    });
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.9, roughness: 0.2 });

    // 1. Cadena 3D serpenteante sobre el centro del fieltro
    const tiles = st.chain;
    const W = 0.56;
    const L = 1.06;
    const H = 0.16;
    const perRow = 7;
    let firstPos: THREE.Vector3 | null = null;
    let lastPos: THREE.Vector3 | null = null;

    const totalRows = Math.max(1, Math.ceil(tiles.length / perRow));
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i]!;
      const row = Math.floor(i / perRow);
      const colInRow = i % perRow;
      const rev = row % 2 === 1;
      const col = rev ? perRow - 1 - colInRow : colInRow;
      const rowCount = Math.min(perRow, tiles.length - row * perRow);
      const xOffset = row === totalRows - 1 && totalRows === 1 ? (rowCount - 1) * 0.5 : (perRow - 1) * 0.5;
      const x = (col - xOffset) * (L + 0.08);
      const z = (row - (totalRows - 1) * 0.5) * 1.15;

      const isDouble = tile.a === tile.b;
      const faceTex = makeDominoFaceTexture(rev ? tile.b : tile.a, rev ? tile.a : tile.b, sk, artMapRef.current);
      const topMat = new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.24,
        clearcoat: 0.8,
        clearcoatRoughness: 0.15,
      });

      const geo = new THREE.BoxGeometry(W, H, L);
      const mesh = new THREE.Mesh(geo, [sideMat.clone(), sideMat.clone(), topMat, sideMat.clone(), sideMat.clone(), sideMat.clone()]);
      mesh.position.set(x, H / 2 + 0.025, z);
      // En dominó real, las mulas (dobles) van perpendiculares y las normales acostadas en dirección de la fila
      mesh.rotation.y = isDouble ? 0 : Math.PI / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      chainGroup.add(mesh);

      // Remache metálico de latón al centro de cada ficha 3D
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), pinMat.clone());
      pin.position.set(x, H + 0.032, z);
      chainGroup.add(pin);

      if (i === 0) firstPos = new THREE.Vector3(x, 0.05, z);
      if (i === tiles.length - 1) lastPos = new THREE.Vector3(x, 0.05, z);
    }

    // 2. Aros luminosos en los extremos libres (especialmente cuando el jugador selecciona una ficha jugable)
    if (firstPos && lastPos) {
      const addHalo = (pos: THREE.Vector3, dirX: number, active: boolean, col: number) => {
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(active ? 0.42 : 0.3, 0.04, 10, 24),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: active ? 1.1 : 0.45,
          }),
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.set(pos.x + dirX, 0.05, pos.z);
        endsGroup.add(halo);
      };
      addHalo(firstPos, -0.78, hlEnds.includes("left"), 0x38bdf8);
      addHalo(lastPos, 0.78, hlEnds.includes("right"), 0xfacc15);
    }

    // 3. Atriles 3D con fichas paradas frente a cada jugador (cantidad real de fichas en mano)
    const rackTransforms = [
      { pos: new THREE.Vector3(0, 0.03, 2.75), rotY: 0 },
      { pos: new THREE.Vector3(-3.55, 0.03, 0), rotY: Math.PI / 2 },
      { pos: new THREE.Vector3(0, 0.03, -2.75), rotY: Math.PI },
      { pos: new THREE.Vector3(3.55, 0.03, 0), rotY: -Math.PI / 2 },
    ];
    st.players.forEach((p, idx) => {
      const tf = rackTransforms[idx % rackTransforms.length]!;
      const holder = new THREE.Group();
      holder.position.copy(tf.pos);
      holder.rotation.y = tf.rotY;
      const count = Math.min(p.hand.length, 9);
      for (let k = 0; k < count; k++) {
        const standTile = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.52, 0.11),
          new THREE.MeshPhysicalMaterial({
            color: idx === 0 ? new THREE.Color(sk.tileBg) : 0x1e293b,
            roughness: 0.28,
            clearcoat: 0.65,
          }),
        );
        standTile.position.set((k - (count - 1) / 2) * 0.34, 0.26, 0);
        standTile.castShadow = true;
        holder.add(standTile);
      }
      racksGroup.add(holder);
    });

    // 4. Pozo 3D lateral con las fichas restantes boca abajo
    const boneCount = Math.min(st.boneyard.length, 14);
    for (let i = 0; i < boneCount; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bTile = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.12, 0.72),
        new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.35, clearcoat: 0.5 }),
      );
      bTile.position.set(3.2 + col * 0.5, 0.08 + Math.floor(row / 4) * 0.13, -2.2 + (row % 4) * 0.8);
      bTile.castShadow = true;
      boneyardGroup.add(bTile);
    }
  };

  // Re-sincronizar fichas 3D cada vez que cambia el estado del juego
  useEffect(() => {
    rebuildDynamicMeshes(state, skin, highlightEnds ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.chain.length, state.boneyard.length, state.turnIdx, state.round, skin.id, (highlightEnds ?? []).join(",")]);

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 border-[#ffcb05]/50 bg-[#0b1326] shadow-2xl ${className}`}
      style={{ minHeight: "340px" }}
    >
      <div ref={containerRef} className="h-full w-full" style={{ minHeight: "340px" }} />
      <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
        Arrastra para girar mesa 3D 🔄
      </div>
      {state.chain.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="rounded-full border border-[#ffcb05]/50 bg-black/65 px-4 py-1 text-xs font-extrabold text-[#ffcb05] backdrop-blur-sm">
            🁣 Mesa 3D lista · Coloca la primera ficha
          </span>
        </div>
      )}
    </div>
  );
}
