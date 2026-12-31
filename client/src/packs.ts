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

export interface GordoPack {
  format: "gordopack";
  version: 1;
  id: string;
  name: string;
  author: string;
  description: string;
  icon: string;
  accentColor: string;
  tags: ("monopoly" | "cartas" | "domino")[];
  monopolyBoards?: BoardDef[];
  cardSkins?: CardSkinDef[];
  dominoSkins?: DominoSkinDef[];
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

// Catálogo comunitario instalable en 1 clic (alojado fuera de la APK base en community-packs/)
export interface FeaturedCommunityPack {
  id: string;
  name: string;
  author: string;
  description: string;
  icon: string;
  accentColor: string;
  tags: ("monopoly" | "cartas" | "domino")[];
  localUrl: string;
  remoteUrl: string;
}

export const FEATURED_COMMUNITY_PACKS: FeaturedCommunityPack[] = [
  {
    id: "pokemon_universe",
    name: "Universo Criaturas 3D (Pack Comunitario)",
    author: "Comunidad Gordopoly",
    description:
      "Añade 5 tableros 3D (Kanto, Johto y Captura), Baraja Elemental para Póker/Conquián y fichas de Dominó temáticas con sprites y modelos 3D.",
    icon: "⚡",
    accentColor: "#ffcb05",
    tags: ["monopoly", "cartas", "domino"],
    localUrl: "./packs/pokemon-universe.gordopack.json",
    remoteUrl:
      "https://raw.githubusercontent.com/chikitorangel-prog/gordopoly/main/community-packs/pokemon-universe.gordopack.json",
  },
];

// ---------- Persistencia en localStorage + sincronización con registro de tableros ----------

const LS_PACKS_KEY = "gordopoly_installed_packs_v1";
const LS_CUSTOM_CARD_SKINS = "gordopoly_custom_card_skins_v1";
const LS_CUSTOM_DOMINO_SKINS = "gordopoly_custom_domino_skins_v1";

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

  if (validBoards.length === 0 && cardSkins.length === 0 && dominoSkins.length === 0) {
    return { ok: false, error: "El pack está vacío: debe incluir al menos un tablero, baraja o tema de dominó." };
  }

  const tags: ("monopoly" | "cartas" | "domino")[] = [];
  if (validBoards.length > 0) tags.push("monopoly");
  if (cardSkins.length > 0) tags.push("cartas");
  if (dominoSkins.length > 0) tags.push("domino");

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
