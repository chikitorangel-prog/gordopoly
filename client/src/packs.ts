// Sistema universal de Packs Comunitarios de Gordopoly (.gordopack.json v1)
// Permite empaquetar, instalar, activar/desactivar, crear y compartir en un solo archivo JSON:
//  - Tableros 3D de Monopoly (monopolyBoards)
//  - Barajas personalizadas de Póker y Conquián (cardSkins)
//  - Temas y fichas de Dominó Doble-6 (dominoSkins)
// La APK base de Gordopoly solo incluye juegos y estilos originales; cualquier temática extra
// (como el Pack Comunitario de Universo Pokémon) se instala aparte como pack comunitario.
import {
  registerCustomBoard,
  unregisterCustomBoard,
  validateBoardPack,
  type BoardDef,
} from "../../server/src/boards";

export interface CardSuitSkin {
  id: "spades" | "hearts" | "diamonds" | "clubs";
  name: string;        // ej. "Picas" o "Espadas" o "Fuego"
  symbol: string;      // ej. "♠" o "🔥"
  color: string;       // color principal del palo
  bgTint?: string;
}

export interface CardSkinDef {
  id: string;
  name: string;
  author?: string;
  mode: "both" | "poker" | "conquian";
  feltColor: string;
  feltAccent: string;
  cardBg: string;
  cardBorder: string;
  backBg: string;
  backPatternColor: string;
  backIcon: string;         // emoji o texto corto en el reverso
  backImageUrl?: string;    // URL opcional de arte del reverso
  suits: [CardSuitSkin, CardSuitSkin, CardSuitSkin, CardSuitSkin];
  // Arte/emblema opcional por rango (ej. "A", "K", "Q", "J", "12", "11", "10", "1")
  faceArt?: Record<string, { label?: string; imageUrl?: string; emoji?: string }>;
  isCustom?: boolean;
}

export interface DominoPipSkin {
  value: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  color: string;
  emoji?: string;
  imageUrl?: string;
}

export interface DominoSkinDef {
  id: string;
  name: string;
  author?: string;
  feltColor: string;
  feltAccent: string;
  tileBg: string;
  tileBorder: string;
  dividerColor: string;
  style: "classic_dots" | "themed_badges";
  pips: [
    DominoPipSkin,
    DominoPipSkin,
    DominoPipSkin,
    DominoPipSkin,
    DominoPipSkin,
    DominoPipSkin,
    DominoPipSkin,
  ];
  isCustom?: boolean;
}

export interface SnakesSkinDef {
  id: string;
  name: string;
  author?: string;
  tileA: string;
  tileB: string;
  tileAccent: string;
  frameColor: string;
  ladderColor: string;
  snakePrimary: string;
  snakeStripe: string;
  feltBg: string;
  isCustom?: boolean;
}

export interface OchoColorDef {
  id: "red" | "blue" | "green" | "yellow";
  name: string;
  hex: string;
  darkHex: string;
  icon: string;
  imageUrl?: string;
}

export interface OchoSkinDef {
  id: string;
  name: string;
  author?: string;
  feltColor: string;
  feltAccent: string;
  backBg: string;
  backIcon: string;
  wildIcon: string;
  wildImageUrl?: string;
  wild4ImageUrl?: string;
  colors: [OchoColorDef, OchoColorDef, OchoColorDef, OchoColorDef];
  actionIcons?: { skip?: string; reverse?: string; draw2?: string; wild4?: string };
  isCustom?: boolean;
}

export interface LoteriaCardDef {
  id: number;
  name: string;
  verse: string;
  emoji: string;
  color: string;
  imageUrl?: string;
}

export interface LoteriaDeckDef {
  id: string;
  name: string;
  author?: string;
  feltColor: string;
  feltAccent: string;
  beanColor: string;
  beanIcon: string;
  cards: LoteriaCardDef[];
  isCustom?: boolean;
}

export type GordoGameTag = "monopoly" | "cartas" | "domino" | "serpientes" | "ocho" | "loteria";

export interface GordoPack {
  format: "gordopack";
  version: 1;
  id: string;
  name: string;
  author: string;
  description: string;
  icon: string;
  accentColor: string;
  tags: GordoGameTag[];
  monopolyBoards?: BoardDef[];
  cardSkins?: CardSkinDef[];
  dominoSkins?: DominoSkinDef[];
  snakesSkins?: SnakesSkinDef[];
  ochoSkins?: OchoSkinDef[];
  loteriaDecks?: LoteriaDeckDef[];
}

export interface InstalledPackEntry {
  pack: GordoPack;
  enabled: boolean;
  installedAt: string;
  sourceUrl?: string;
}

// ---------- Skins BASE originales de Gordopoly (incluidos en la APK limpia) ----------

export const BASE_CARD_SKINS: CardSkinDef[] = [
  {
    id: "classic_casino",
    name: "Casino Real (Clásico)",
    author: "Gordopoly",
    mode: "poker",
    feltColor: "#0e4d34",
    feltAccent: "#166534",
    cardBg: "#fffdf7",
    cardBorder: "#cbd5e1",
    backBg: "#991b1b",
    backPatternColor: "#fbbf24",
    backIcon: "👑",
    suits: [
      { id: "spades", name: "Picas", symbol: "♠", color: "#0f172a" },
      { id: "hearts", name: "Corazones", symbol: "♥", color: "#dc2626" },
      { id: "diamonds", name: "Diamantes", symbol: "♦", color: "#ea580c" },
      { id: "clubs", name: "Tréboles", symbol: "♣", color: "#1e293b" },
    ],
  },
  {
    id: "spanish_classic",
    name: "Baraja Española (Conquián)",
    author: "Gordopoly",
    mode: "conquian",
    feltColor: "#14532d",
    feltAccent: "#1e3a8a",
    cardBg: "#fefce8",
    cardBorder: "#d97706",
    backBg: "#1e3a8a",
    backPatternColor: "#facc15",
    backIcon: "✦",
    suits: [
      { id: "diamonds", name: "Oros", symbol: "🪙", color: "#d97706" },
      { id: "hearts", name: "Copas", symbol: "🏆", color: "#dc2626" },
      { id: "spades", name: "Espadas", symbol: "⚔️", color: "#1d4ed8" },
      { id: "clubs", name: "Bastos", symbol: "🌿", color: "#15803d" },
    ],
  },
  {
    id: "neon_arcade_deck",
    name: "Neón Arcade 80s",
    author: "Gordopoly",
    mode: "both",
    feltColor: "#111834",
    feltAccent: "#3b0764",
    cardBg: "#f8fafc",
    cardBorder: "#38bdf8",
    backBg: "#312e81",
    backPatternColor: "#38bdf8",
    backIcon: "⚡",
    suits: [
      { id: "spades", name: "Rayo", symbol: "♠", color: "#0284c7" },
      { id: "hearts", name: "Fuego", symbol: "♥", color: "#e11d48" },
      { id: "diamonds", name: "Prisma", symbol: "♦", color: "#d97706" },
      { id: "clubs", name: "Neón", symbol: "♣", color: "#7c3aed" },
    ],
  },
];

export const BASE_DOMINO_SKINS: DominoSkinDef[] = [
  {
    id: "classic_ivory",
    name: "Marfil Clásico (Doble-6)",
    author: "Gordopoly",
    feltColor: "#0c4a3e",
    feltAccent: "#115e59",
    tileBg: "#fffdf5",
    tileBorder: "#cbd5e1",
    dividerColor: "#334155",
    style: "classic_dots",
    pips: [
      { value: 0, label: "Blanca", color: "#94a3b8" },
      { value: 1, label: "Uno", color: "#0f172a" },
      { value: 2, label: "Dos", color: "#1d4ed8" },
      { value: 3, label: "Tres", color: "#dc2626" },
      { value: 4, label: "Cuatro", color: "#15803d" },
      { value: 5, label: "Cinco", color: "#d97706" },
      { value: 6, label: "Seis", color: "#7e22ce" },
    ],
  },
  {
    id: "arcade_midnight",
    name: "Obsidiana Neón",
    author: "Gordopoly",
    feltColor: "#0f172a",
    feltAccent: "#1e1b4b",
    tileBg: "#1e293b",
    tileBorder: "#38bdf8",
    dividerColor: "#475569",
    style: "classic_dots",
    pips: [
      { value: 0, label: "Cero", color: "#64748b" },
      { value: 1, label: "Uno", color: "#f8fafc" },
      { value: 2, label: "Dos", color: "#38bdf8" },
      { value: 3, label: "Tres", color: "#fb7185" },
      { value: 4, label: "Cuatro", color: "#4ade80" },
      { value: 5, label: "Cinco", color: "#facc15" },
      { value: 6, label: "Seis", color: "#c084fc" },
    ],
  },
];

export const BASE_SNAKES_SKINS: SnakesSkinDef[] = [
  {
    id: "snakes_jungle",
    name: "Selva Real 3D (Clásico)",
    author: "Gordopoly",
    tileA: "#fef3c7",
    tileB: "#d9f99d",
    tileAccent: "#fde047",
    frameColor: "#451a03",
    ladderColor: "#d97706",
    snakePrimary: "#16a34a",
    snakeStripe: "#facc15",
    feltBg: "#0f2e1f",
  },
  {
    id: "snakes_neon",
    name: "Arcade Neón 3D",
    author: "Gordopoly",
    tileA: "#1e293b",
    tileB: "#312e81",
    tileAccent: "#38bdf8",
    frameColor: "#0f172a",
    ladderColor: "#38bdf8",
    snakePrimary: "#ec4899",
    snakeStripe: "#fde047",
    feltBg: "#090d1f",
  },
];

export const BASE_OCHO_SKINS: OchoSkinDef[] = [
  {
    id: "ocho_classic",
    name: "Ocho Loco Clásico",
    author: "Gordopoly",
    feltColor: "#142648",
    feltAccent: "#0b132b",
    backBg: "#111827",
    backIcon: "8",
    wildIcon: "🌈",
    colors: [
      { id: "red", name: "Rojo", hex: "#ef4444", darkHex: "#991b1b", icon: "♦" },
      { id: "blue", name: "Azul", hex: "#2563eb", darkHex: "#1e3a8a", icon: "♠" },
      { id: "green", name: "Verde", hex: "#16a34a", darkHex: "#14532d", icon: "♣" },
      { id: "yellow", name: "Amarillo", hex: "#eab308", darkHex: "#a16207", icon: "★" },
    ],
  },
  {
    id: "ocho_retro",
    name: "Neón Synthwave",
    author: "Gordopoly",
    feltColor: "#1e1038",
    feltAccent: "#0a0818",
    backBg: "#1e1b4b",
    backIcon: "⚡",
    wildIcon: "✨",
    colors: [
      { id: "red", name: "Fucsia", hex: "#e11d48", darkHex: "#881337", icon: "🔥" },
      { id: "blue", name: "Cian", hex: "#0284c7", darkHex: "#0c4a6e", icon: "💎" },
      { id: "green", name: "Lima", hex: "#10b981", darkHex: "#064e3b", icon: "🍀" },
      { id: "yellow", name: "Ámbar", hex: "#f59e0b", darkHex: "#92400e", icon: "⭐" },
    ],
  },
];

export const BASE_LOTERIA_DECKS: LoteriaDeckDef[] = [
  {
    id: "loteria_mexicana_clasica",
    name: "Lotería Mexicana Tradicional (32 Cartas)",
    author: "Gordopoly",
    feltColor: "#4a1222",
    feltAccent: "#220810",
    beanColor: "#78350f",
    beanIcon: "🫘",
    cards: [
      { id: 1, name: "El Gallo", verse: "¡El que le cantó a San Pedro!", emoji: "🐓", color: "#dc2626" },
      { id: 2, name: "El Diablito", verse: "Pórtate bien cuatito...", emoji: "😈", color: "#b91c1c" },
      { id: 3, name: "La Dama", verse: "Puliendo el paso por toda la calle real.", emoji: "💃", color: "#db2777" },
      { id: 4, name: "El Catrín", verse: "Don Ferruco en la alameda, su bastón quería tirar.", emoji: "🎩", color: "#1d4ed8" },
      { id: 5, name: "El Paraguas", verse: "Para el sol y para el agua.", emoji: "☂️", color: "#7c3aed" },
      { id: 6, name: "La Sirena", verse: "Con los cantos de sirena no te vayas a marear.", emoji: "🧜‍♀️", color: "#0284c7" },
      { id: 7, name: "La Escalera", verse: "Súbeme paso a pasito, no quieras pegar brinquitos.", emoji: "🪜", color: "#b45309" },
      { id: 8, name: "La Botella", verse: "La herramienta del borracho.", emoji: "🍾", color: "#15803d" },
      { id: 9, name: "El Barril", verse: "Tanto bebió el albañil que quedó como barril.", emoji: "🛢️", color: "#92400e" },
      { id: 10, name: "El Árbol", verse: "El que a buen árbol se arrima, buena sombra le cobija.", emoji: "🌳", color: "#16a34a" },
      { id: 11, name: "El Melón", verse: "Me lo das o me lo quitas.", emoji: "🍈", color: "#65a30d" },
      { id: 12, name: "El Valiente", verse: "¿Por qué le corres cobarde, trayendo tan buen puñal?", emoji: "⚔️", color: "#dc2626" },
      { id: 13, name: "El Gorrito", verse: "Ponle su gorrito al nene, no se nos vaya a resfriar.", emoji: "🧢", color: "#2563eb" },
      { id: 14, name: "La Muerte", verse: "La muerte tilica y flaca.", emoji: "💀", color: "#334155" },
      { id: 15, name: "La Pera", verse: "El que espera, desespera.", emoji: "🍐", color: "#84cc16" },
      { id: 16, name: "La Bandera", verse: "Verde, blanco y colorado, la bandera del soldado.", emoji: "🇲🇽", color: "#15803d" },
      { id: 17, name: "El Bandolón", verse: "Tocando su bandolón está el mariachi Simón.", emoji: "🎸", color: "#c2410c" },
      { id: 18, name: "El Violoncello", verse: "Creciendo se fue hasta el cielo, y como no fue violín...", emoji: "🎻", color: "#9a3412" },
      { id: 19, name: "La Garza", verse: "Al otro lado del río tengo mi banco de arena.", emoji: "🦩", color: "#ec4899" },
      { id: 20, name: "El Pájaro", verse: "Tú me traes a puros brincos como pájaro en la rama.", emoji: "🐦", color: "#0ea5e9" },
      { id: 21, name: "La Mano", verse: "La mano de un criminal... ¡o de un buen jugador!", emoji: "✋", color: "#ea580c" },
      { id: 22, name: "La Bota", verse: "Una bota igual que la otra.", emoji: "👢", color: "#78350f" },
      { id: 23, name: "La Luna", verse: "El farol de los enamorados.", emoji: "🌙", color: "#4f46e5" },
      { id: 24, name: "El Cotorro", verse: "Cotorro da acá la pata y empiézame a platicar.", emoji: "🦜", color: "#16a34a" },
      { id: 25, name: "El Corazón", verse: "No me extrañes corazón, que regreso en el camión.", emoji: "❤️", color: "#e11d48" },
      { id: 26, name: "La Sandía", verse: "La barriga que Juan tenía era empacho de sandía.", emoji: "🍉", color: "#dc2626" },
      { id: 27, name: "El Tambor", verse: "No te arrugues cuero viejo que te quiero pa' tambor.", emoji: "🥁", color: "#d97706" },
      { id: 28, name: "El Camarón", verse: "Camarón que se duerme se lo lleva la corriente.", emoji: "🦐", color: "#ea580c" },
      { id: 29, name: "Las Jaras", verse: "Las jaras o no las jaras.", emoji: "🏹", color: "#92400e" },
      { id: 30, name: "La Estrella", verse: "La guía de los marineros.", emoji: "⭐", color: "#ca8a04" },
      { id: 31, name: "El Sol", verse: "La cobija de los pobres.", emoji: "☀️", color: "#f59e0b" },
      { id: 32, name: "La Corona", verse: "El sombrero de los reyes.", emoji: "👑", color: "#eab308" },
    ],
  },
];

// Catálogo comunitario instalable en 1 clic (alojado fuera de la APK base en community-packs/)
export interface FeaturedCommunityPack {
  id: string;
  name: string;
  author: string;
  description: string;
  icon: string;
  accentColor: string;
  tags: GordoGameTag[];
  localUrl: string;
  remoteUrl: string;
}

export const FEATURED_COMMUNITY_PACKS: FeaturedCommunityPack[] = [
  {
    id: "pokemon_universe",
    name: "Universo Criaturas 3D (Mega Pack 6 Juegos)",
    author: "Comunidad Gordopoly",
    description:
      "Transforma los 6 juegos: 5 tableros Monopoly 3D, Barajas de Póker/Conquián, Dominó Doble-6, Serpientes y Escaleras 3D, Ocho Loco Elemental y Lotería de 32 cartas.",
    icon: "⚡",
    accentColor: "#ffcb05",
    tags: ["monopoly", "cartas", "domino", "serpientes", "ocho", "loteria"],
    localUrl: "./packs/pokemon-universe.gordopack.json",
    remoteUrl:
      "https://raw.githubusercontent.com/chikitorangel-prog/gordopoly/main/community-packs/pokemon-universe.gordopack.json",
  },
];

// ---------- Persistencia en localStorage + sincronización con registro de tableros ----------

const LS_PACKS_KEY = "gordopoly_installed_packs_v1";
const LS_CUSTOM_CARD_SKINS = "gordopoly_custom_card_skins_v1";
const LS_CUSTOM_DOMINO_SKINS = "gordopoly_custom_domino_skins_v1";
const LS_CUSTOM_SNAKES_SKINS = "gordopoly_custom_snakes_skins_v1";
const LS_CUSTOM_OCHO_SKINS = "gordopoly_custom_ocho_skins_v1";
const LS_CUSTOM_LOTERIA_DECKS = "gordopoly_custom_loteria_decks_v1";

const packListeners = new Set<() => void>();
export function subscribePacks(fn: () => void): () => void {
  packListeners.add(fn);
  return () => packListeners.delete(fn);
}
function notifyPacks() {
  for (const fn of packListeners) fn();
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignorar cuota excedida
  }
}

export function getInstalledPacks(): InstalledPackEntry[] {
  return readJson<InstalledPackEntry[]>(LS_PACKS_KEY, []);
}

export function getCustomCardSkins(): CardSkinDef[] {
  return readJson<CardSkinDef[]>(LS_CUSTOM_CARD_SKINS, []);
}

export function getCustomDominoSkins(): DominoSkinDef[] {
  return readJson<DominoSkinDef[]>(LS_CUSTOM_DOMINO_SKINS, []);
}

export function saveCustomCardSkin(skin: CardSkinDef) {
  const list = getCustomCardSkins().filter((s) => s.id !== skin.id);
  list.push({ ...skin, isCustom: true });
  writeJson(LS_CUSTOM_CARD_SKINS, list);
  notifyPacks();
}

export function saveCustomDominoSkin(skin: DominoSkinDef) {
  const list = getCustomDominoSkins().filter((s) => s.id !== skin.id);
  list.push({ ...skin, isCustom: true });
  writeJson(LS_CUSTOM_DOMINO_SKINS, list);
  notifyPacks();
}

export function saveCustomSnakesSkin(skin: SnakesSkinDef) {
  const list = readJson<SnakesSkinDef[]>(LS_CUSTOM_SNAKES_SKINS, []).filter((s) => s.id !== skin.id);
  list.push({ ...skin, isCustom: true });
  writeJson(LS_CUSTOM_SNAKES_SKINS, list);
  notifyPacks();
}

export function saveCustomOchoSkin(skin: OchoSkinDef) {
  const list = readJson<OchoSkinDef[]>(LS_CUSTOM_OCHO_SKINS, []).filter((s) => s.id !== skin.id);
  list.push({ ...skin, isCustom: true });
  writeJson(LS_CUSTOM_OCHO_SKINS, list);
  notifyPacks();
}

export function saveCustomLoteriaDeck(deck: LoteriaDeckDef) {
  const list = readJson<LoteriaDeckDef[]>(LS_CUSTOM_LOTERIA_DECKS, []).filter((d) => d.id !== deck.id);
  list.push({ ...deck, isCustom: true });
  writeJson(LS_CUSTOM_LOTERIA_DECKS, list);
  notifyPacks();
}

export function getAllSnakesSkins(): SnakesSkinDef[] {
  const fromPacks = getInstalledPacks().filter((p) => p.enabled).flatMap((p) => p.pack.snakesSkins ?? []);
  const custom = readJson<SnakesSkinDef[]>(LS_CUSTOM_SNAKES_SKINS, []);
  const seen = new Set<string>();
  const out: SnakesSkinDef[] = [];
  for (const s of [...BASE_SNAKES_SKINS, ...fromPacks, ...custom]) {
    if (!seen.has(s.id)) {
      seen.add(s.id);
      out.push(s);
    }
  }
  return out;
}

export function getAllOchoSkins(): OchoSkinDef[] {
  const fromPacks = getInstalledPacks().filter((p) => p.enabled).flatMap((p) => p.pack.ochoSkins ?? []);
  const custom = readJson<OchoSkinDef[]>(LS_CUSTOM_OCHO_SKINS, []);
  const seen = new Set<string>();
  const out: OchoSkinDef[] = [];
  for (const s of [...BASE_OCHO_SKINS, ...fromPacks, ...custom]) {
    if (!seen.has(s.id)) {
      seen.add(s.id);
      out.push(s);
    }
  }
  return out;
}

export function getAllLoteriaDecks(): LoteriaDeckDef[] {
  const fromPacks = getInstalledPacks().filter((p) => p.enabled).flatMap((p) => p.pack.loteriaDecks ?? []);
  const custom = readJson<LoteriaDeckDef[]>(LS_CUSTOM_LOTERIA_DECKS, []);
  const seen = new Set<string>();
  const out: LoteriaDeckDef[] = [];
  for (const d of [...BASE_LOTERIA_DECKS, ...fromPacks, ...custom]) {
    if (!seen.has(d.id)) {
      seen.add(d.id);
      out.push(d);
    }
  }
  return out;
}

export function getAllCardSkins(): CardSkinDef[] {
  const fromPacks = getInstalledPacks()
    .filter((p) => p.enabled)
    .flatMap((p) => p.pack.cardSkins ?? []);
  const custom = getCustomCardSkins();
  const seen = new Set<string>();
  const out: CardSkinDef[] = [];
  for (const s of [...BASE_CARD_SKINS, ...fromPacks, ...custom]) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(s);
  }
  return out;
}

export function getAllDominoSkins(): DominoSkinDef[] {
  const fromPacks = getInstalledPacks()
    .filter((p) => p.enabled)
    .flatMap((p) => p.pack.dominoSkins ?? []);
  const custom = getCustomDominoSkins();
  const seen = new Set<string>();
  const out: DominoSkinDef[] = [];
  for (const s of [...BASE_DOMINO_SKINS, ...fromPacks, ...custom]) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(s);
  }
  return out;
}

export function syncInstalledPackBoards() {
  const entries = getInstalledPacks();
  for (const entry of entries) {
    for (const b of entry.pack.monopolyBoards ?? []) {
      if (entry.enabled) registerCustomBoard(b);
      else unregisterCustomBoard(b.id);
    }
  }
}

export function validateGordoPack(raw: unknown): { ok: true; pack: GordoPack } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "El archivo no es un JSON válido." };
  }
  const obj = raw as Partial<GordoPack>;
  if (obj.format !== "gordopack") {
    // Compatibilidad: permitir importar un tablero individual de Gordopoly Studio directamente
    const singleBoard = validateBoardPack(raw);
    if (singleBoard.ok) {
      return {
        ok: true,
        pack: {
          format: "gordopack",
          version: 1,
          id: `pack_${singleBoard.board.id}`,
          name: singleBoard.board.title,
          author: singleBoard.board.author || "Comunidad",
          description: singleBoard.board.description,
          icon: "🎲",
          accentColor: "#22c55e",
          tags: ["monopoly"],
          monopolyBoards: [singleBoard.board],
        },
      };
    }
    return { ok: false, error: "Formato inválido: falta \"format\": \"gordopack\"." };
  }
  if (!obj.id || !/^[a-zA-Z0-9_-]{3,48}$/.test(obj.id)) {
    return { ok: false, error: "El campo 'id' del pack debe tener 3–48 caracteres sin espacios." };
  }
  if (!obj.name || typeof obj.name !== "string") {
    return { ok: false, error: "Falta el nombre ('name') del pack." };
  }

  const validBoards: BoardDef[] = [];
  for (const b of obj.monopolyBoards ?? []) {
    const chk = validateBoardPack(b);
    if (!chk.ok) return { ok: false, error: `Tablero inválido en el pack: ${chk.error}` };
    validBoards.push(chk.board);
  }
  const cardSkins = Array.isArray(obj.cardSkins) ? obj.cardSkins.filter((s) => s && s.id && s.name && s.suits?.length === 4) : [];
  const dominoSkins = Array.isArray(obj.dominoSkins) ? obj.dominoSkins.filter((s) => s && s.id && s.name && s.pips?.length === 7) : [];
  const snakesSkins = Array.isArray(obj.snakesSkins) ? obj.snakesSkins.filter((s) => s && s.id && s.name) : [];
  const ochoSkins = Array.isArray(obj.ochoSkins) ? obj.ochoSkins.filter((s) => s && s.id && s.name && s.colors?.length === 4) : [];
  const loteriaDecks = Array.isArray(obj.loteriaDecks) ? obj.loteriaDecks.filter((d) => d && d.id && d.name && d.cards?.length >= 16) : [];

  if (
    validBoards.length === 0 &&
    cardSkins.length === 0 &&
    dominoSkins.length === 0 &&
    snakesSkins.length === 0 &&
    ochoSkins.length === 0 &&
    loteriaDecks.length === 0
  ) {
    return { ok: false, error: "El pack está vacío: debe incluir contenido para al menos uno de los 6 juegos." };
  }

  const tags: GordoGameTag[] = [];
  if (validBoards.length > 0) tags.push("monopoly");
  if (cardSkins.length > 0) tags.push("cartas");
  if (dominoSkins.length > 0) tags.push("domino");
  if (snakesSkins.length > 0) tags.push("serpientes");
  if (ochoSkins.length > 0) tags.push("ocho");
  if (loteriaDecks.length > 0) tags.push("loteria");

  return {
    ok: true,
    pack: {
      format: "gordopack",
      version: 1,
      id: obj.id,
      name: obj.name.slice(0, 64),
      author: (obj.author || "Comunidad Gordopoly").slice(0, 48),
      description: (obj.description || "Pack comunitario de Gordopoly.").slice(0, 320),
      icon: (obj.icon || "📦").slice(0, 8),
      accentColor: obj.accentColor || "#ffcb05",
      tags,
      monopolyBoards: validBoards,
      cardSkins,
      dominoSkins,
      snakesSkins,
      ochoSkins,
      loteriaDecks,
    },
  };
}

export function installGordoPack(pack: GordoPack, sourceUrl?: string) {
  const entries = getInstalledPacks().filter((e) => e.pack.id !== pack.id);
  entries.push({
    pack,
    enabled: true,
    installedAt: new Date().toISOString(),
    sourceUrl,
  });
  writeJson(LS_PACKS_KEY, entries);
  syncInstalledPackBoards();
  notifyPacks();
}

export function toggleGordoPack(packId: string, enabled: boolean) {
  const entries = getInstalledPacks().map((e) =>
    e.pack.id === packId ? { ...e, enabled } : e,
  );
  writeJson(LS_PACKS_KEY, entries);
  syncInstalledPackBoards();
  notifyPacks();
}

export function uninstallGordoPack(packId: string) {
  const existing = getInstalledPacks().find((e) => e.pack.id === packId);
  if (existing) {
    for (const b of existing.pack.monopolyBoards ?? []) {
      unregisterCustomBoard(b.id);
    }
  }
  const entries = getInstalledPacks().filter((e) => e.pack.id !== packId);
  writeJson(LS_PACKS_KEY, entries);
  notifyPacks();
}

export async function installPackFromUrl(url: string, fallbackUrl?: string): Promise<GordoPack> {
  let raw: unknown;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    raw = await res.json();
  } catch (err) {
    if (!fallbackUrl) throw err;
    const res2 = await fetch(fallbackUrl, { cache: "no-store" });
    if (!res2.ok) throw new Error(`No se pudo descargar el pack (HTTP ${res2.status})`);
    raw = await res2.json();
  }
  const checked = validateGordoPack(raw);
  if (!checked.ok) throw new Error(checked.error);
  installGordoPack(checked.pack, url);
  return checked.pack;
}

export function downloadGordoPack(pack: GordoPack) {
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${pack.id}.gordopack.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Sincronizar packs ya instalados al arrancar la app
if (typeof window !== "undefined") {
  syncInstalledPackBoards();
}
