// Fiesta 3D Real Three.js para Lotería Mexicana 3D:
// - Cielo 360° dinámico + mesa octogonal festiva + banderines de papel picado 3D (o Estadio Pokémon)
// - Carta Cantada 3D GIGANTE flotando y girando suavemente en foco central con arte real (Pokémon o Clásica)
// - Baraja 3D del Cantor reduciéndose carta a carta
// - Figuras 3D animadas de todos los jugadores sentados + mini Tablas 4×4 en 3D con frijolitos / Poké-fichas 3D
//   que caen físicamente sobre cada casilla marcada en tiempo real.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { LoteriaState } from "./loteriaEngine";
import type { LoteriaCardDef, LoteriaDeckDef } from "../packs";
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
const FIESTA_FLAGS = [0xef4444, 0xfacc15, 0x22c55e, 0x0ea5e9, 0xec4899, 0xf97316, 0x8b5cf6];

function makeLoteriaFeltTexture(deck: LoteriaDeckDef): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  const isPokemon = deck.id.includes("pokemon");

  const grad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.52);
  grad.addColorStop(0, deck.feltColor);
  grad.addColorStop(1, deck.feltAccent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Bordado dorado festivo
  ctx.strokeStyle = "rgba(250,204,21,0.48)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  if (isPokemon) {
    drawArenaPokeball(ctx, S / 2, S / 2, S * 0.22, "poke", 0.26);
    drawArenaPokeball(ctx, S * 0.22, S * 0.22, S * 0.065, "great", 0.28);
    drawArenaPokeball(ctx, S * 0.78, S * 0.22, S * 0.065, "ultra", 0.28);
    drawArenaPokeball(ctx, S * 0.22, S * 0.78, S * 0.065, "master", 0.28);
    drawArenaPokeball(ctx, S * 0.78, S * 0.78, S * 0.065, "poke", 0.28);
  } else {
    // Sol mexicano estilizado al centro de la mesa
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.fillStyle = "rgba(250,204,21,0.16)";
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, -140);
      ctx.lineTo(18, -220);
      ctx.lineTo(-18, -220);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.font = '900 40px "Baloo 2", system-ui';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(isPokemon ? "LOTERÍA POKÉMON 3D" : "¡LOTERÍA MEXICANA!", S / 2, S * 0.76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCalledCardTexture(card: LoteriaCardDef | null, artImg: HTMLImageElement | null): THREE.CanvasTexture {
  const W = 320;
  const H = 460;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#fffbeb";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = card?.color ?? "#f59e0b";
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, W - 18, H - 18);

  if (!card) {
    ctx.fillStyle = "#1e293b";
    ctx.font = '900 40px "Baloo 2", system-ui';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("¡CORRE Y SE VA", W / 2, H / 2 - 24);
    ctx.fillText("CORRIENDO!", W / 2, H / 2 + 28);
  } else {
    // Número de carta arriba izquierda
    ctx.fillStyle = card.color;
    ctx.beginPath();
    ctx.roundRect(26, 24, 64, 46, 12);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 30px "Baloo 2", system-ui';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(card.id), 58, 48);

    // Halo de color detrás de la ilustración
    ctx.fillStyle = `${card.color}24`;
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.44, 108, 0, Math.PI * 2);
    ctx.fill();

    if (artImg) {
      ctx.drawImage(artImg, W / 2 - 102, H * 0.44 - 102, 204, 204);
    } else {
      ctx.font = "900 138px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(card.emoji, W / 2, H * 0.45);
    }

    // Banda inferior con el nombre de la carta
    ctx.fillStyle = card.color;
    ctx.fillRect(18, H - 98, W - 36, 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 34px "Baloo 2", system-ui';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(card.name.toUpperCase().slice(0, 16), W / 2, H - 59);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMiniTablaTexture(tablaIds: number[], deck: LoteriaDeckDef): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fffbeb";
  ctx.fillRect(0, 0, S, S);
  const cell = S / 4;
  const cardById = new Map(deck.cards.map((x) => [x.id, x]));
  for (let i = 0; i < 16; i++) {
    const r = Math.floor(i / 4);
    const col = i % 4;
    const card = cardById.get(tablaIds[i]!);
    ctx.fillStyle = card ? `${card.color}30` : "#e2e8f0";
    ctx.fillRect(col * cell + 2, r * cell + 2, cell - 4, cell - 4);
    ctx.strokeStyle = "#1b2a4a";
    ctx.lineWidth = 2;
    ctx.strokeRect(col * cell + 2, r * cell + 2, cell - 4, cell - 4);
    if (card) {
      ctx.font = "900 28px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(card.emoji, col * cell + cell / 2, r * cell + cell / 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function BoardLoteria3D({
  state,
  deck,
  currentCard,
  sceneBg,
  playerTokens,
  className = "",
}: {
  state: LoteriaState;
  deck: LoteriaDeckDef;
  currentCard: LoteriaCardDef | null;
  sceneBg: SceneBg;
  playerTokens: number[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skyMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const heroCardRef = useRef<THREE.Mesh | null>(null);
  const dynGroupRef = useRef<THREE.Group | null>(null);
  const flagsRef = useRef<THREE.Mesh[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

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

  const rebuildDynamic = (st: LoteriaState, dk: LoteriaDeckDef) => {
    const dyn = dynGroupRef.current;
    if (!dyn) return;
    clearGroup(dyn);

    // 1. Baraja del Cantor 3D al lado izquierdo del centro
    const deckLayers = Math.max(1, Math.min(12, Math.ceil(st.queue.length / 3)));
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.055 * deckLayers, 1.28),
      new THREE.MeshPhysicalMaterial({ color: 0xe3350d, roughness: 0.35, clearcoat: 0.6 }),
    );
    stack.position.set(-1.35, 0.03 + 0.0275 * deckLayers, -0.15);
    stack.castShadow = true;
    dyn.add(stack);

    // 2. Mini Tablas 3D 4×4 frente a cada jugador + Frijolitos / Poké-fichas 3D sobre cada casilla marcada
    const tablaPos = [
      { pos: new THREE.Vector3(0, 0.035, 2.3), rotY: 0 },
      { pos: new THREE.Vector3(-3.1, 0.035, 0), rotY: Math.PI / 2 },
      { pos: new THREE.Vector3(0, 0.035, -2.3), rotY: Math.PI },
      { pos: new THREE.Vector3(3.1, 0.035, 0), rotY: -Math.PI / 2 },
    ];
    const isPokemon = dk.id.includes("pokemon");
    const beanColor = new THREE.Color(dk.beanColor || "#dc2626");

    st.players.forEach((pl, idx) => {
      const tf = tablaPos[idx % 4]!;
      const holder = new THREE.Group();
      holder.position.copy(tf.pos);
      holder.rotation.y = tf.rotY;

      const tablaTex = makeMiniTablaTexture(pl.tabla, dk);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });
      const topMat = new THREE.MeshStandardMaterial({ map: tablaTex, roughness: 0.4 });
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.05, 1.72),
        [sideMat, sideMat, topMat, sideMat, sideMat, sideMat],
      );
      board.castShadow = true;
      board.receiveShadow = true;
      holder.add(board);

      // Frijolitos 3D (o Poké-fichas rojas brillantes) sobre cada casilla marcada
      const markedSet = new Set(pl.marked);
      const cell = 1.72 / 4;
      for (let i = 0; i < 16; i++) {
        if (!markedSet.has(pl.tabla[i]!)) continue;
        const r = Math.floor(i / 4);
        const c = i % 4;
        const bx = (c - 1.5) * cell;
        const bz = (r - 1.5) * cell;
        const token = new THREE.Mesh(
          isPokemon ? new THREE.SphereGeometry(0.13, 14, 10) : new THREE.CylinderGeometry(0.13, 0.14, 0.09, 14),
          new THREE.MeshPhysicalMaterial({
            color: beanColor,
            emissive: beanColor,
            emissiveIntensity: 0.25,
            roughness: 0.22,
            clearcoat: 0.85,
          }),
        );
        if (isPokemon) token.scale.set(1, 0.65, 1);
        token.position.set(bx, 0.08, bz);
        token.castShadow = true;
        holder.add(token);
      }

      dyn.add(holder);
    });
  };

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
    camera.position.set(0, 8.6, 8.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.65, 0);
    controls.minDistance = 5.2;
    controls.maxDistance = 16.5;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.25;

    const feltTex = makeLoteriaFeltTexture(deck);
    const table = buildLuxuryTableBase({
      radiusX: 5.0,
      radiusZ: 4.5,
      feltTexture: feltTex,
      segments: 8,
    });
    scene.add(table);

    // Banderines festivos de papel picado 3D alrededor de la mesa
    const flags: THREE.Mesh[] = [];
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.8, roughness: 0.25 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 5.2;
      const pz = Math.sin(a) * 4.7;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 8), postMat);
      post.position.set(px, 1.15, pz);
      scene.add(post);

      const nextA = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      const nx = Math.cos(nextA) * 5.2;
      const nz = Math.sin(nextA) * 4.7;
      for (let f = 1; f <= 3; f++) {
        const u = f / 4;
        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.46),
          new THREE.MeshStandardMaterial({
            color: FIESTA_FLAGS[(i * 3 + f) % FIESTA_FLAGS.length]!,
            side: THREE.DoubleSide,
            roughness: 0.5,
          }),
        );
        flag.position.set(
          px + (nx - px) * u,
          2.05 - Math.sin(u * Math.PI) * 0.22,
          pz + (nz - pz) * u,
        );
        flag.lookAt(0, 2.0, 0);
        scene.add(flag);
        flags.push(flag);
      }
    }
    flagsRef.current = flags;

    // Carta Cantada 3D GIGANTE flotando en el centro de la fiesta
    const initCardTex = makeCalledCardTexture(currentCard, null);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.75, roughness: 0.25 });
    const faceMat = new THREE.MeshPhysicalMaterial({ map: initCardTex, roughness: 0.2, clearcoat: 0.85 });
    const heroCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.22, 0.08),
      [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat],
    );
    heroCard.position.set(0.35, 1.55, -0.15);
    heroCard.castShadow = true;
    scene.add(heroCard);
    heroCardRef.current = heroCard;

    // Pedestal luminoso bajo la Carta Cantada
    const spotHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
      }),
    );
    spotHalo.rotation.x = Math.PI / 2;
    spotHalo.position.set(0.35, 0.04, -0.15);
    scene.add(spotHalo);

    // Jugadores sentados alrededor con sus figuras 3D reales
    const seatCoords = [
      new THREE.Vector3(0, 0.02, 3.85),
      new THREE.Vector3(-4.5, 0.02, 0),
      new THREE.Vector3(0, 0.02, -3.85),
      new THREE.Vector3(4.5, 0.02, 0),
    ];
    const seats: SeatedPlayer3D[] = state.players.map((_p, idx) => {
      const seat = createSeatedPlayer3D({
        tokenDex: playerTokens[idx] ?? -(idx + 1),
        colorHex: SEAT_COLORS[idx % SEAT_COLORS.length]!,
        pos: seatCoords[idx % 4]!,
        lookAt: new THREE.Vector3(0, 0, 0),
        targetHeight: 1.15,
        phase: idx * 1.4,
        isDisposed: () => disposed,
      });
      scene.add(seat.group);
      return seat;
    });

    const dyn = new THREE.Group();
    scene.add(dyn);
    dynGroupRef.current = dyn;
    rebuildDynamic(state, deck);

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
      particles.rotation.y = t * 0.04;

      // Carta Cantada flotando y balanceándose con brillo de fiesta
      heroCard.position.y = 1.55 + Math.sin(t * 2.2) * 0.12;
      heroCard.rotation.y = Math.sin(t * 1.1) * 0.35;

      // Banderines ondeando suavemente
      for (let i = 0; i < flags.length; i++) {
        flags[i]!.rotation.x = Math.sin(t * 2.8 + i * 0.6) * 0.16;
      }

      const winnerId = stateRef.current.winnerId;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i]!;
        const isWin = winnerId === stateRef.current.players[i]?.id;
        s.setActive(isWin || i === 0);
        if (s.beacon.visible) {
          s.beacon.rotation.y = t * 2.2;
          s.beacon.position.y = 1.65 + Math.sin(t * 4) * 0.08;
        }
        if (s.mixer) s.mixer.update(dt * (isWin ? 1.4 : 0.85));
        if (s.rig && !s.mixer) s.rig.update(t, false, isWin, s.phase);
        if (s.isLoadingBall) s.modelSlot.rotation.y += dt * 3.5;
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
      clearGroup(dyn);
      feltTex.dispose();
      initCardTex.dispose();
      initSky.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, state.players.length, playerTokens.join(",")]);

  // Actualizar textura de la Carta Cantada 3D gigante (cargando arte real si tiene imageUrl)
  useEffect(() => {
    let cancelled = false;
    const applyTex = (img: HTMLImageElement | null) => {
      if (cancelled) return;
      const mesh = heroCardRef.current;
      if (!mesh) return;
      const nextTex = makeCalledCardTexture(currentCard, img);
      const mats = mesh.material as THREE.MeshStandardMaterial[];
      const prevMap = mats[4]?.map;
      if (mats[4]) {
        mats[4].map = nextTex;
        mats[4].needsUpdate = true;
      }
      if (mats[5]) {
        mats[5].map = nextTex;
        mats[5].needsUpdate = true;
      }
      prevMap?.dispose();
    };
    applyTex(null);
    if (currentCard?.imageUrl) {
      void loadArtImage(currentCard.imageUrl).then((img) => {
        if (img) applyTex(img);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [currentCard?.id, currentCard?.imageUrl]);

  useEffect(() => {
    const mat = skyMatRef.current;
    if (!mat) return;
    const prev = mat.map;
    mat.map = createArenaSkyboxTex(sceneBg);
    mat.needsUpdate = true;
    prev?.dispose();
  }, [sceneBg]);

  const markedSig = `${state.queue.length}-${state.players.map((p) => p.marked.length).join(",")}`;
  useEffect(() => {
    rebuildDynamic(state, deck);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markedSig, deck.id]);

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 border-[#ffcb05]/50 bg-[#0b1326] shadow-2xl ${className}`}
      style={{ minHeight: "340px" }}
    >
      <div ref={containerRef} className="h-full w-full" style={{ minHeight: "340px" }} />
      <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
        Arrastra para girar fiesta 3D 🔄
      </div>
    </div>
  );
}
