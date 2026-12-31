// Salón 3D Real Three.js para los 3 juegos de cartas de Gordopoly Arcade:
//  - Póker Texas Hold'em (5 cartas comunitarias 3D + fichas de pozo 3D + botón Dealer + 2 cartas propias)
//  - Conquián Mexicano (mazo 3D + carta revelada/descarte en foco + tercias/corridas 3D frente a cada jugador)
//  - Ocho Loco / GordoUno (mazo 3D + carta superior 3D con aura de color activo + aro de sentido horario/reversa)
// Todos con cielo 360°, mesa ovalada de madera y oro, fieltro Estadio Pokémon/Casino y figuras 3D .glb sentadas.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { ConquianState, PlayingCardData, PokerState } from "./cardsEngine";
import type { OchoCard, OchoState } from "./ochoEngine";
import type { CardSkinDef, OchoSkinDef } from "../packs";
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

function makeCardTableFelt(
  feltColor: string,
  feltAccent: string,
  isPokemon: boolean,
  bannerText: string,
  ringHex?: string,
): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.52);
  grad.addColorStop(0, feltColor);
  grad.addColorStop(1, feltAccent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Línea dorada ovalada de casino
  ctx.strokeStyle = ringHex ?? "rgba(250,204,21,0.42)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isPokemon) {
    drawArenaPokeball(ctx, S / 2, S / 2, S * 0.22, "poke", 0.24);
    drawArenaPokeball(ctx, S * 0.21, S * 0.25, S * 0.06, "great", 0.28);
    drawArenaPokeball(ctx, S * 0.79, S * 0.25, S * 0.06, "ultra", 0.28);
    drawArenaPokeball(ctx, S * 0.21, S * 0.75, S * 0.06, "master", 0.28);
    drawArenaPokeball(ctx, S * 0.79, S * 0.75, S * 0.06, "poke", 0.28);
  } else {
    ctx.strokeStyle = "rgba(250,204,21,0.22)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.19, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.font = '900 38px "Baloo 2", system-ui';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(bannerText, S / 2, S * 0.72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlayingCardTexture(
  card: PlayingCardData,
  deck: CardSkinDef,
  artImg: HTMLImageElement | null,
): THREE.CanvasTexture {
  const W = 256;
  const H = 360;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const suit = deck.suits.find((s) => s.id === card.suit) ?? deck.suits[0];
  const face = deck.faceArt?.[card.label];

  ctx.fillStyle = deck.cardBg || "#fffdf7";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = deck.cardBorder || "#f5c542";
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Marco interior del color del palo
  ctx.strokeStyle = `${suit.color}55`;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Esquinas rango + palo
  ctx.fillStyle = suit.color;
  ctx.font = '900 44px "Baloo 2", system-ui';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(card.label, 28, 24);
  ctx.font = "900 36px system-ui";
  ctx.fillText(suit.symbol, 28, 70);

  // Arte central (Pokémon real si el deck tiene faceArt.imageUrl, o emblema gigante del palo)
  if (artImg) {
    ctx.save();
    ctx.fillStyle = `${suit.color}18`;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 + 8, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(artImg, W / 2 - 74, H / 2 - 66, 148, 148);
    ctx.restore();
  } else if (face?.emoji) {
    ctx.font = "900 108px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(face.emoji, W / 2, H / 2 + 4);
  } else {
    ctx.font = "900 112px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(suit.symbol, W / 2, H / 2 + 4);
  }

  // Esquina inferior invertida
  ctx.fillStyle = suit.color;
  ctx.font = '900 36px "Baloo 2", system-ui';
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${card.label} ${suit.symbol}`, W - 26, H - 22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeOchoCardTexture(
  card: OchoCard,
  skin: OchoSkinDef,
  artImg: HTMLImageElement | null,
): THREE.CanvasTexture {
  const W = 256;
  const H = 360;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  const colDef = card.color === "wild" ? null : skin.colors.find((x) => x.id === card.color);
  const bgTop = colDef ? colDef.hex : "#1e1b4b";
  const bgBot = colDef ? colDef.darkHex : "#090d1e";
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  // Óvalo inclinado clásico de Ocho Loco / UNO
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.28);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 86, 128, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (artImg) {
    ctx.drawImage(artImg, W / 2 - 70, H / 2 - 64, 140, 140);
  }

  // Etiqueta gigante central
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 8;
  ctx.font = '900 84px "Baloo 2", system-ui';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const yLbl = artImg ? H - 62 : H / 2;
  ctx.strokeText(card.label, W / 2, yLbl);
  ctx.fillText(card.label, W / 2, yLbl);

  // Esquina superior
  ctx.font = '900 42px "Baloo 2", system-ui';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(card.label, 24, 20);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCardBackTexture(bgHex: string, icon: string, isPokemon: boolean): THREE.CanvasTexture {
  const W = 256;
  const H = 360;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#ffcb05";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  if (isPokemon) {
    drawArenaPokeball(ctx, W / 2, H / 2, 74, "poke", 0.92);
  } else {
    ctx.font = "900 96px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffcb05";
    ctx.fillText(icon, W / 2, H / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildChipStack3D(count: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const chips = Math.max(1, Math.min(count, 10));
  const mat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.25, metalness: 0.15, clearcoat: 0.65 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  for (let i = 0; i < chips; i++) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 18), i % 3 === 1 ? stripeMat : mat);
    ch.position.y = 0.03 + i * 0.058;
    ch.castShadow = true;
    g.add(ch);
  }
  return g;
}

export type CardsArenaProps =
  | {
      mode: "poker";
      state: PokerState;
      deck: CardSkinDef;
      sceneBg: SceneBg;
      playerTokens: number[];
      className?: string;
    }
  | {
      mode: "conquian";
      state: ConquianState;
      deck: CardSkinDef;
      sceneBg: SceneBg;
      playerTokens: number[];
      className?: string;
    }
  | {
      mode: "ocho";
      state: OchoState;
      skin: OchoSkinDef;
      sceneBg: SceneBg;
      playerTokens: number[];
      className?: string;
    };

export function BoardCards3D(props: CardsArenaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skyMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const seatsRef = useRef<SeatedPlayer3D[]>([]);
  const dirRingRef = useRef<THREE.Mesh | null>(null);
  const artCacheRef = useRef<Map<string, HTMLImageElement | null>>(new Map());
  const propsRef = useRef(props);
  propsRef.current = props;

  const skinKey =
    props.mode === "ocho" ? `ocho:${props.skin.id}` : `${props.mode}:${props.deck.id}`;
  const playerCount = props.state.players.length;
  const tokensKey = props.playerTokens.join(",");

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

  const rebuildDynamic = () => {
    const dyn = dynamicGroupRef.current;
    if (!dyn) return;
    clearGroup(dyn);
    const p = propsRef.current;

    const isPokemon =
      p.mode === "ocho" ? p.skin.id.includes("pokemon") : p.deck.id.includes("pokemon");
    const backBg = p.mode === "ocho" ? p.skin.backBg : p.deck.backBg;
    const backIcon = p.mode === "ocho" ? p.skin.backIcon : p.deck.backIcon;

    const makeCard3D = (faceTex: THREE.CanvasTexture, backTex: THREE.CanvasTexture, w = 0.92, h = 1.32) => {
      const side = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const front = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.14 });
      const back = new THREE.MeshPhysicalMaterial({ map: backTex, roughness: 0.3, clearcoat: 0.65 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, h), [side, side, front, back, side, side]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const addDeckStack = (pos: THREE.Vector3, count: number) => {
      const layers = Math.max(1, Math.min(Math.ceil(count / 4), 10));
      const bTex = makeCardBackTexture(backBg, backIcon, isPokemon);
      const topMat = new THREE.MeshPhysicalMaterial({ map: bTex, roughness: 0.3, clearcoat: 0.65 });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
      const stack = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.055 * layers, 1.32),
        [sideMat, sideMat, topMat, sideMat, sideMat, sideMat],
      );
      stack.position.set(pos.x, 0.03 + 0.0275 * layers, pos.z);
      stack.castShadow = true;
      dyn.add(stack);
    };

    const seatCardPos = [
      { pos: new THREE.Vector3(0, 0.05, 2.35), rotY: 0 },
      { pos: new THREE.Vector3(-3.3, 0.05, 0), rotY: Math.PI / 2 },
      { pos: new THREE.Vector3(0, 0.05, -2.35), rotY: Math.PI },
      { pos: new THREE.Vector3(3.3, 0.05, 0), rotY: -Math.PI / 2 },
    ];

    if (p.mode === "poker") {
      const st = p.state;
      // 1. Cartas comunitarias 3D al centro
      const comm = st.community;
      for (let i = 0; i < 5; i++) {
        const card = comm[i];
        const x = (i - 2) * 1.12;
        if (card) {
          const img = artCacheRef.current.get(p.deck.faceArt?.[card.label]?.imageUrl ?? "") ?? null;
          const m = makeCard3D(
            makePlayingCardTexture(card, p.deck, img),
            makeCardBackTexture(backBg, backIcon, isPokemon),
          );
          m.position.set(x, 0.24, -0.35);
          m.rotation.x = 0.28; // Ligeramente inclinadas hacia el jugador para lucir el arte 3D
          dyn.add(m);
        } else {
          // Espacio dorado reservado para el Turn/River
          const slot = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 1.32),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.14 }),
          );
          slot.rotation.x = -Math.PI / 2;
          slot.position.set(x, 0.032, -0.35);
          dyn.add(slot);
        }
      }

      // 2. Montaña 3D de fichas del Pozo
      const potChips = Math.max(1, Math.min(28, Math.ceil(st.pot / 25)));
      const potColors = [0xe3350d, 0x2563eb, 0x16a34a, 0xf59e0b];
      const stacks = Math.min(4, Math.ceil(potChips / 6));
      for (let s = 0; s < stacks; s++) {
        const stMesh = buildChipStack3D(Math.ceil(potChips / stacks), potColors[s % potColors.length]!);
        stMesh.position.set((s - (stacks - 1) / 2) * 0.56, 0.025, 0.85);
        dyn.add(stMesh);
      }

      // 3. Fichas + cartas frente a cada jugador + botón Dealer D
      st.players.forEach((pl, idx) => {
        const tf = seatCardPos[idx % seatCardPos.length]!;
        const holder = new THREE.Group();
        holder.position.copy(tf.pos);
        holder.rotation.y = tf.rotY;

        if (!pl.folded) {
          const isHuman = idx === 0 || st.street === "showdown";
          pl.hand.forEach((c, ci) => {
            const img = artCacheRef.current.get(p.deck.faceArt?.[c.label]?.imageUrl ?? "") ?? null;
            const cm = makeCard3D(
              isHuman ? makePlayingCardTexture(c, p.deck, img) : makeCardBackTexture(backBg, backIcon, isPokemon),
              makeCardBackTexture(backBg, backIcon, isPokemon),
              0.72,
              1.02,
            );
            cm.position.set((ci - 0.5) * 0.62, 0.2, 0);
            cm.rotation.x = idx === 0 ? 0.52 : 0.15;
            cm.rotation.z = (ci - 0.5) * -0.14;
            holder.add(cm);
          });
        }

        // Pila personal de fichas proporcional al stack
        const myChips = buildChipStack3D(Math.ceil(pl.chips / 150), 0x2563eb);
        myChips.position.set(0.95, 0, 0.1);
        holder.add(myChips);

        // Botón Dealer dorado 3D
        if (st.dealerIdx === idx) {
          const btn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
          );
          btn.position.set(-0.95, 0.04, 0.1);
          holder.add(btn);
        }
        dyn.add(holder);
      });
    } else if (p.mode === "conquian") {
      const st = p.state;
      // 1. Mazo 3D al centro-izquierda
      addDeckStack(new THREE.Vector3(-1.1, 0, 0), st.deck.length);

      // 2. Carta Revelada / Descarte en foco dorado al centro-derecha
      const focusCard = st.revealedCard ?? st.discard[st.discard.length - 1];
      if (focusCard) {
        const img = artCacheRef.current.get(p.deck.faceArt?.[focusCard.label]?.imageUrl ?? "") ?? null;
        const m = makeCard3D(
          makePlayingCardTexture(focusCard, p.deck, img),
          makeCardBackTexture(backBg, backIcon, isPokemon),
          1.12,
          1.58,
        );
        m.position.set(0.95, 0.42, 0);
        m.rotation.x = 0.36;
        dyn.add(m);

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.92, 0.04, 10, 28),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.9,
          }),
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.set(0.95, 0.04, 0);
        dyn.add(halo);
      }

      // 3. Tercias y corridas 3D bajadas frente a cada jugador + abanico de mano
      st.players.forEach((pl, idx) => {
        const tf = seatCardPos[idx === 0 ? 0 : idx === 1 && st.players.length === 2 ? 2 : idx % 4]!;
        const holder = new THREE.Group();
        holder.position.copy(tf.pos);
        holder.rotation.y = tf.rotY;

        let meldCursorX = -1.6;
        for (const meld of pl.melds) {
          for (const mc of meld.cards) {
            const img = artCacheRef.current.get(p.deck.faceArt?.[mc.label]?.imageUrl ?? "") ?? null;
            const cm = makeCard3D(
              makePlayingCardTexture(mc, p.deck, img),
              makeCardBackTexture(backBg, backIcon, isPokemon),
              0.56,
              0.82,
            );
            cm.position.set(meldCursorX, 0.06, -0.55);
            holder.add(cm);
            meldCursorX += 0.38;
          }
          meldCursorX += 0.32;
        }

        // Abanico de cartas en mano (boca abajo para bots)
        const handCount = Math.min(pl.hand.length, 8);
        for (let hi = 0; hi < handCount; hi++) {
          const cm = makeCard3D(
            makeCardBackTexture(backBg, backIcon, isPokemon),
            makeCardBackTexture(backBg, backIcon, isPokemon),
            0.52,
            0.76,
          );
          cm.position.set((hi - (handCount - 1) / 2) * 0.34, 0.25, 0.35);
          cm.rotation.x = 0.72;
          holder.add(cm);
        }
        dyn.add(holder);
      });
    } else {
      // OCHO LOCO 3D
      const st = p.state;
      const topCard = st.discard[st.discard.length - 1];
      const activeColDef = p.skin.colors.find((c) => c.id === st.activeColor) ?? p.skin.colors[0]!;

      // 1. Mazo 3D de robo
      addDeckStack(new THREE.Vector3(-1.15, 0, 0), st.deck.length);

      // 2. Carta superior 3D en foco con aura luminosa del color activo
      if (topCard) {
        const colArtUrl =
          topCard.kind === "wild4"
            ? p.skin.wild4ImageUrl
            : topCard.kind === "wild"
              ? p.skin.wildImageUrl
              : p.skin.colors.find((c) => c.id === topCard.color)?.imageUrl;
        const img = artCacheRef.current.get(colArtUrl ?? "") ?? null;
        const m = makeCard3D(
          makeOchoCardTexture(topCard, p.skin, img),
          makeCardBackTexture(backBg, backIcon, isPokemon),
          1.18,
          1.66,
        );
        m.position.set(0.95, 0.45, 0);
        m.rotation.x = 0.34;
        m.rotation.z = -0.06;
        dyn.add(m);

        const colRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.05, 0.06, 12, 32),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(activeColDef.hex),
            emissive: new THREE.Color(activeColDef.hex),
            emissiveIntensity: 1.0,
          }),
        );
        colRing.rotation.x = Math.PI / 2;
        colRing.position.set(0.95, 0.05, 0);
        dyn.add(colRing);
      }

      // 3. Abanico de cartas 3D frente a cada jugador
      st.players.forEach((pl, idx) => {
        const tf = seatCardPos[idx % 4]!;
        const holder = new THREE.Group();
        holder.position.copy(tf.pos);
        holder.rotation.y = tf.rotY;
        const handCount = Math.min(pl.hand.length, 9);
        for (let hi = 0; hi < handCount; hi++) {
          const cm = makeCard3D(
            makeCardBackTexture(backBg, backIcon, isPokemon),
            makeCardBackTexture(backBg, backIcon, isPokemon),
            0.52,
            0.76,
          );
          cm.position.set((hi - (handCount - 1) / 2) * 0.3, 0.28, 0.2);
          cm.rotation.x = 0.78;
          holder.add(cm);
        }
        dyn.add(holder);
      });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;

    const { renderer, scene, pmrem, envRT, skyMat, particles } = createArenaRenderer(container);
    skyMatRef.current = skyMat;
    const initSky = createArenaSkyboxTex(propsRef.current.sceneBg);
    skyMat.map = initSky;
    skyMat.needsUpdate = true;

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);
    camera.position.set(0, 8.8, 8.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.35, 0);
    controls.minDistance = 5.2;
    controls.maxDistance = 16.5;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.25;

    const p = propsRef.current;
    const isPokemon =
      p.mode === "ocho" ? p.skin.id.includes("pokemon") : p.deck.id.includes("pokemon");
    const feltColor = p.mode === "ocho" ? p.skin.feltColor : p.deck.feltColor;
    const feltAccent = p.mode === "ocho" ? p.skin.feltAccent : p.deck.feltAccent;
    const banner =
      p.mode === "poker"
        ? "TEXAS HOLD'EM 3D"
        : p.mode === "conquian"
          ? "CONQUIÁN 3D"
          : "OCHO LOCO 3D";

    const feltTex = makeCardTableFelt(feltColor, feltAccent, isPokemon, banner);
    const table = buildLuxuryTableBase({
      radiusX: 5.2,
      radiusZ: 4.2,
      feltTexture: feltTex,
      segments: 48,
    });
    scene.add(table);

    // Aro giratorio de dirección en Ocho Loco
    let dirRing: THREE.Mesh | null = null;
    if (p.mode === "ocho") {
      dirRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.035, 8, 48),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.6,
        }),
      );
      dirRing.rotation.x = Math.PI / 2;
      dirRing.position.y = 0.04;
      scene.add(dirRing);
    }
    dirRingRef.current = dirRing;

    // Jugadores sentados alrededor con sus figuras 3D reales
    const seatCoords2 = [
      new THREE.Vector3(0, 0.02, 3.65),
      new THREE.Vector3(0, 0.02, -3.65),
    ];
    const seatCoords4 = [
      new THREE.Vector3(0, 0.02, 3.65),
      new THREE.Vector3(-4.55, 0.02, 0),
      new THREE.Vector3(0, 0.02, -3.65),
      new THREE.Vector3(4.55, 0.02, 0),
    ];
    const coords = playerCount === 2 ? seatCoords2 : seatCoords4;
    const seats: SeatedPlayer3D[] = p.state.players.map((_pl, idx) => {
      const seat = createSeatedPlayer3D({
        tokenDex: p.playerTokens[idx] ?? -(idx + 1),
        colorHex: SEAT_COLORS[idx % SEAT_COLORS.length]!,
        pos: coords[idx % coords.length]!,
        lookAt: new THREE.Vector3(0, 0, 0),
        targetHeight: 1.15,
        phase: idx * 1.3,
        isDisposed: () => disposed,
      });
      scene.add(seat.group);
      return seat;
    });
    seatsRef.current = seats;

    const dyn = new THREE.Group();
    scene.add(dyn);
    dynamicGroupRef.current = dyn;

    // Precargar imágenes de arte del deck/skin
    const urls = new Set<string>();
    if (p.mode === "ocho") {
      if (p.skin.wildImageUrl) urls.add(p.skin.wildImageUrl);
      if (p.skin.wild4ImageUrl) urls.add(p.skin.wild4ImageUrl);
      for (const c of p.skin.colors) if (c.imageUrl) urls.add(c.imageUrl);
    } else if (p.deck.faceArt) {
      for (const fa of Object.values(p.deck.faceArt)) if (fa.imageUrl) urls.add(fa.imageUrl);
    }
    void Promise.all(
      [...urls].map(async (u) => {
        const img = await loadArtImage(u);
        artCacheRef.current.set(u, img);
      }),
    ).then(() => {
      if (!disposed) rebuildDynamic();
    });
    rebuildDynamic();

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

      const cur = propsRef.current;
      const activeIdx = cur.state.turnIdx;
      const finished =
        cur.mode === "poker"
          ? cur.state.street === "showdown"
          : Boolean(cur.state.winnerId);

      if (dirRing && cur.mode === "ocho") {
        dirRing.rotation.z += dt * 0.8 * cur.state.direction;
      }

      for (let i = 0; i < seats.length; i++) {
        const s = seats[i]!;
        const isTurn = !finished && activeIdx === i;
        s.setActive(isTurn);
        if (s.beacon.visible) {
          s.beacon.rotation.y = t * 2.2;
          s.beacon.position.y = 1.65 + Math.sin(t * 4) * 0.08;
        }
        if (s.mixer) s.mixer.update(dt * (isTurn ? 1.15 : 0.7));
        if (s.rig && !s.mixer) s.rig.update(t, false, isTurn, s.phase);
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
      initSky.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skinKey, playerCount, tokensKey]);

  useEffect(() => {
    const mat = skyMatRef.current;
    if (!mat) return;
    const prev = mat.map;
    mat.map = createArenaSkyboxTex(props.sceneBg);
    mat.needsUpdate = true;
    prev?.dispose();
  }, [props.sceneBg]);

  // Re-sincronizar cartas, fichas y tercias 3D en cada jugada
  const stateSig =
    props.mode === "poker"
      ? `${props.state.round}-${props.state.street}-${props.state.pot}-${props.state.community.length}-${props.state.turnIdx}-${props.state.log.length}`
      : props.mode === "conquian"
        ? `${props.state.step}-${props.state.deck.length}-${props.state.discard.length}-${props.state.revealedCard?.id ?? ""}-${props.state.turnIdx}-${props.state.players.map((x) => x.melds.length + x.hand.length).join(",")}`
        : `${props.state.deck.length}-${props.state.discard.length}-${props.state.activeColor}-${props.state.turnIdx}-${props.state.direction}`;

  useEffect(() => {
    rebuildDynamic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateSig, skinKey]);

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 border-[#ffcb05]/50 bg-[#0b1326] shadow-2xl ${props.className ?? ""}`}
      style={{ minHeight: "340px" }}
    >
      <div ref={containerRef} className="h-full w-full" style={{ minHeight: "340px" }} />
      <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
        Arrastra para girar mesa 3D 🔄
      </div>
    </div>
  );
}
