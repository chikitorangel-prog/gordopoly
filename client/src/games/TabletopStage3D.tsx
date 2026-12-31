// Escena 3D Real (Three.js PBR) compartida para los lobbies de Cartas, Dominó, Ocho Loco y Lotería.
// Garantiza que los 6 juegos de Gordopoly compartan EXACTAMENTE el mismo motor gráfico,
// iluminación RoomEnvironment, cielo 360°, mesa de lujo en madera/tapete y la figura 3D real
// (.glb de Pokémon o ficha clásica 3D) del jugador girando sobre la mesa.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { applyResponsiveFov } from "./arena3dUtils";
import {
  buildClassicToken3D,
  buildLoadingPokeball,
  instantiatePokemon3D,
  loadPokemonGltf,
  type ProceduralRig,
} from "../pokemon3d";
import type { SceneBg, TokenFinishPref } from "../boardTheme";

export type TabletopKind = "cards" | "domino" | "ocho" | "loteria";

function makeCardCanvasTex(
  topLabel: string,
  centerSymbol: string,
  bg: string,
  fg: string,
  border: string,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 360;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 360);
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 340);
  ctx.strokeStyle = "rgba(0,0,0,0.16)";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 208, 312);

  ctx.fillStyle = fg;
  ctx.font = '800 54px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(topLabel, 34, 78);
  ctx.textAlign = "right";
  ctx.fillText(topLabel, 222, 326);

  ctx.textAlign = "center";
  ctx.font = '800 124px system-ui, sans-serif';
  ctx.fillText(centerSymbol, 128, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDominoFaceTex(a: number, b: number, tileBg: string, pipColor: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = tileBg;
  ctx.fillRect(0, 0, 384, 192);
  ctx.strokeStyle = "rgba(15,23,42,0.45)";
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 372, 180);
  ctx.fillStyle = "#334155";
  ctx.fillRect(189, 18, 6, 156);

  const layouts: Record<number, [number, number][]> = {
    0: [],
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
  };
  const drawHalf = (val: number, ox: number) => {
    ctx.fillStyle = pipColor;
    for (const [r, col] of layouts[val] ?? []) {
      ctx.beginPath();
      ctx.arc(ox + 44 + col * 52, 44 + r * 52, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawHalf(a, 0);
  drawHalf(b, 192);

  // Remache dorado central
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(192, 96, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTex(bg: SceneBg): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (bg === "stadium") {
    grad.addColorStop(0, "#103a7d");
    grad.addColorStop(0.55, "#3483d4");
    grad.addColorStop(1, "#0d1629");
  } else if (bg === "sunset") {
    grad.addColorStop(0, "#24194d");
    grad.addColorStop(0.45, "#a4385f");
    grad.addColorStop(0.65, "#f59e0b");
    grad.addColorStop(1, "#18101c");
  } else if (bg === "lounge") {
    grad.addColorStop(0, "#2a2018");
    grad.addColorStop(0.55, "#5c422e");
    grad.addColorStop(1, "#160f0a");
  } else {
    grad.addColorStop(0, "#05091a");
    grad.addColorStop(0.55, "#152554");
    grad.addColorStop(1, "#060b1c");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function TabletopStage3D({
  kind,
  feltColor = "#0e4d34",
  accentColor = "#ffcb05",
  tokenDex = -1,
  tokenFinish = "plastic",
  sceneBg = "stadium",
  title = "",
  className = "",
}: {
  kind: TabletopKind;
  feltColor?: string;
  accentColor?: string;
  tokenDex?: number;
  tokenFinish?: TokenFinishPref;
  sceneBg?: SceneBg;
  title?: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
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
    scene.environmentIntensity = 0.52;

    const skyTex = makeSkyTex(sceneBg);
    scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(40, 20, 14),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
      ),
    );

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
    camera.position.set(0, 4.4, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.55, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
    controls.minDistance = 4.2;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = 1.25;

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x3b2818, 1.05));
    const sun = new THREE.DirectionalLight(0xfff5e4, 2.2);
    sun.position.set(5, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Mesa octagonal de casino/salón en madera PBR + tapete afelpado + borde dorado
    const woodMat = new THREE.MeshPhysicalMaterial({
      color: 0x5c361c,
      roughness: 0.42,
      clearcoat: 0.5,
    });
    const tableOuter = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.7, 0.45, 10), woodMat);
    tableOuter.position.y = -0.22;
    tableOuter.receiveShadow = true;
    scene.add(tableOuter);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.32, 0.06, 12, 48),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(accentColor), metalness: 0.88, roughness: 0.2 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.03;
    scene.add(goldRing);

    const felt = new THREE.Mesh(
      new THREE.CylinderGeometry(3.26, 3.26, 0.08, 40),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(feltColor), roughness: 0.88 }),
    );
    felt.position.y = -0.01;
    felt.receiveShadow = true;
    scene.add(felt);

    // Partículas doradas ambientales
    const pPos = new Float32Array(48 * 3);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 * 3;
      const r = 1.6 + (i % 7) * 0.45;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = 0.4 + (i % 5) * 0.65;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: 0xffe58f,
        size: 0.1,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(particles);

    // Props 3D específicos de cada juego
    const floatingProps: THREE.Object3D[] = [];
    const disposableTextures: THREE.Texture[] = [skyTex];

    if (kind === "cards" || kind === "ocho" || kind === "loteria") {
      const cardGeo = new RoundedBoxGeometry(0.95, 1.38, 0.04, 2, 0.015);
      const specs: [string, string, string, string, string][] =
        kind === "cards"
          ? [
              ["A", "♠", "#fffdf7", "#0f172a", "#ffcb05"],
              ["K", "♥", "#fffdf7", "#dc2626", "#ffcb05"],
              ["Q", "♦", "#fffdf7", "#ea580c", "#ffcb05"],
              ["12", "🏆", "#fefce8", "#b45309", "#f59e0b"],
              ["1", "⚔️", "#fefce8", "#1d4ed8", "#f59e0b"],
            ]
          : kind === "ocho"
            ? [
                ["+4", "🌈", "#1e1b4b", "#ffcb05", "#ffffff"],
                ["+2", "🔥", "#ef4444", "#ffffff", "#ffffff"],
                ["⇄", "💧", "#2563eb", "#ffffff", "#ffffff"],
                ["⊘", "🌿", "#16a34a", "#ffffff", "#ffffff"],
                ["8", "⚡", "#eab308", "#1b2a4a", "#ffffff"],
              ]
            : [
                ["#1", "🐓", "#fffdf5", "#dc2626", "#dc2626"],
                ["#6", "🧜‍♀️", "#fffdf5", "#0284c7", "#0284c7"],
                ["#23", "🌙", "#fffdf5", "#4f46e5", "#4f46e5"],
                ["#31", "☀️", "#fffdf5", "#f59e0b", "#f59e0b"],
                ["#32", "👑", "#fffdf5", "#eab308", "#eab308"],
              ];

      specs.forEach(([lbl, sym, bg, fg, bd], idx) => {
        const tex = makeCardCanvasTex(lbl, sym, bg, fg, bd);
        disposableTextures.push(tex);
        const sideMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
        const faceMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.25, clearcoat: 0.65 });
        const mesh = new THREE.Mesh(cardGeo, [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat]);
        const angle = (idx / specs.length) * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 1.95, 0.95 + (idx % 2) * 0.16, Math.sin(angle) * 1.95);
        mesh.rotation.y = -angle + Math.PI / 2;
        mesh.rotation.x = -0.18;
        mesh.castShadow = true;
        scene.add(mesh);
        floatingProps.push(mesh);
      });

      // Pilas de fichas de casino / frijolitos 3D sobre la mesa
      const chipColors = kind === "loteria" ? [0x78350f, 0xdc2626, 0xeab308] : [0xdc2626, 0x2563eb, 0xeab308, 0x16a34a];
      const chipGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 20);
      chipColors.forEach((col, ci) => {
        const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 0.6 });
        for (let h = 0; h < 4 + (ci % 3); h++) {
          const chip = new THREE.Mesh(chipGeo, mat);
          const a = ci * 1.45 + 0.4;
          chip.position.set(Math.cos(a) * 1.28, 0.07 + h * 0.072, Math.sin(a) * 1.28);
          chip.castShadow = true;
          scene.add(chip);
        }
      });
    } else if (kind === "domino") {
      // Cadena real de fichas de Dominó 3D extruidas sobre el tapete
      const domGeo = new RoundedBoxGeometry(1.12, 0.2, 0.58, 3, 0.04);
      const pairs: [number, number][] = [
        [6, 6],
        [6, 4],
        [4, 2],
        [2, 5],
        [5, 3],
        [3, 1],
      ];
      pairs.forEach(([a, b], idx) => {
        const tex = makeDominoFaceTex(a, b, "#fffdf5", "#1b2a4a");
        disposableTextures.push(tex);
        const sideMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.25, clearcoat: 0.6 });
        const topMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.22, clearcoat: 0.7 });
        const mesh = new THREE.Mesh(domGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
        const angle = (idx / pairs.length) * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 1.85, 0.14, Math.sin(angle) * 1.85);
        mesh.rotation.y = -angle + Math.PI / 2;
        mesh.castShadow = true;
        scene.add(mesh);
        floatingProps.push(mesh);
      });
    }

    // Figura 3D REAL del jugador en el centro de la mesa (Pokémon .glb animado o ficha clásica 3D)
    const heroSlot = new THREE.Group();
    heroSlot.position.y = 0.05;
    scene.add(heroSlot);

    const heroRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.8, 36),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(accentColor),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      }),
    );
    heroRing.rotation.x = -Math.PI / 2;
    heroRing.position.y = 0.045;
    scene.add(heroRing);

    let heroMixer: THREE.AnimationMixer | null = null;
    let heroRig: ProceduralRig | null = null;
    let heroDispose = () => {};
    let isBall = false;

    if (tokenDex < 0) {
      const cl = buildClassicToken3D(tokenDex, tokenFinish, 1.35);
      heroSlot.add(cl.root);
      heroDispose = cl.dispose;
    } else {
      const ball = buildLoadingPokeball(0.32);
      heroSlot.add(ball.group);
      isBall = true;
      heroDispose = ball.dispose;

      void loadPokemonGltf(tokenDex, { priority: true, maxBytes: 15_000_000 }).then((cached) => {
        if (disposed || !cached) return;
        const inst = instantiatePokemon3D(cached, {
          targetHeight: 1.55,
          finish: tokenFinish,
          castShadow: true,
          animate: true,
          uniformVolume: true,
        });
        if (disposed) {
          inst.dispose();
          return;
        }
        heroDispose();
        while (heroSlot.children.length > 0) heroSlot.remove(heroSlot.children[0]!);
        heroSlot.add(inst.root);
        heroMixer = inst.mixer;
        heroRig = inst.rig;
        isBall = false;
        heroDispose = inst.dispose;
      });
    }

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h, false);
      applyResponsiveFov(camera, w, h, 42, 1.32);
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

      particles.rotation.y = t * 0.08;
      if (kind !== "domino") {
        floatingProps.forEach((p, idx) => {
          p.position.y = 0.95 + Math.sin(t * 2.0 + idx * 1.2) * 0.14;
        });
      }
      if (heroMixer) heroMixer.update(dt);
      if (heroRig && !heroMixer) heroRig.update(t, false, true, 0);
      if (isBall) heroSlot.rotation.y += dt * 3;
      else if (!heroRig && !heroMixer) heroSlot.position.y = 0.05 + Math.abs(Math.sin(t * 2.6)) * 0.08;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      heroDispose();
      disposableTextures.forEach((t) => t.dispose());
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [kind, feltColor, accentColor, tokenDex, tokenFinish, sceneBg]);

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-3xl border-4 border-[#1b2a4a] bg-[#0a1326] shadow-2xl ${className}`}
    >
      <div ref={containerRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#081022]/85 to-transparent p-3 pt-8">
        <p className="font-display text-lg font-extrabold text-white drop-shadow">{title}</p>
        <p className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-bold text-white">
          Arrastra para girar 3D 🔄
        </p>
      </div>
    </div>
  );
}
