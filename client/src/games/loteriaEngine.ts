// Motor puro de Lotería Mexicana 3D (Tabla 4×4, 4 patrones de victoria, Cantor y bots)
import type { LoteriaCardDef, LoteriaDeckDef } from "../packs";

export type LoteriaPattern = "linea" | "cuatro_esquinas" | "centro" | "tabla_llena";

export interface LoteriaPlayer {
  id: string;
  name: string;
  isBot: boolean;
  tabla: number[]; // 16 IDs de carta (4×4)
  marked: number[]; // IDs marcados con frijolito
}

export interface LoteriaState {
  deckId: string;
  pattern: LoteriaPattern;
  queue: number[]; // IDs restantes del mazo mezclado
  called: number[]; // IDs cantados (el último es el actual)
  players: LoteriaPlayer[];
  winnerId: string | null;
  log: string[];
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function checkLoteriaWin(
  tabla: number[],
  markedSet: Set<number>,
  pattern: LoteriaPattern,
): boolean {
  const has = (idx: number) => markedSet.has(tabla[idx]!);
  if (pattern === "tabla_llena") {
    return tabla.every((id) => markedSet.has(id));
  }
  if (pattern === "cuatro_esquinas") {
    return has(0) && has(3) && has(12) && has(15);
  }
  if (pattern === "centro") {
    return has(5) && has(6) && has(9) && has(10);
  }
  // línea (4 filas, 4 columnas o 2 diagonales)
  for (let r = 0; r < 4; r++) {
    if (has(r * 4) && has(r * 4 + 1) && has(r * 4 + 2) && has(r * 4 + 3)) return true;
  }
  for (let c = 0; c < 4; c++) {
    if (has(c) && has(c + 4) && has(c + 8) && has(c + 12)) return true;
  }
  if (has(0) && has(5) && has(10) && has(15)) return true;
  if (has(3) && has(6) && has(9) && has(12)) return true;
  return false;
}

export function createLoteriaState(
  deck: LoteriaDeckDef,
  pattern: LoteriaPattern = "linea",
  playerCount = 3,
  playerName = "Jugador 1",
): LoteriaState {
  const allIds = deck.cards.map((c) => c.id);
  const botNames = ["Abuela Lupe", "Primo Juan", "Tía Mary"];
  const count = Math.max(1, Math.min(4, playerCount));
  const players: LoteriaPlayer[] = [
    {
      id: "lt0",
      name: playerName.trim() || "Jugador 1",
      isBot: false,
      tabla: shuffle(allIds).slice(0, 16),
      marked: [],
    },
  ];
  for (let i = 1; i < count; i++) {
    players.push({
      id: `lt${i}`,
      name: `${botNames[i - 1]} (Bot)`,
      isBot: true,
      tabla: shuffle(allIds).slice(0, 16),
      marked: [],
    });
  }

  return {
    deckId: deck.id,
    pattern,
    queue: shuffle(allIds),
    called: [],
    players,
    winnerId: null,
    log: ["🎺 ¡Corre y se va corriendo! Pulsa Siguiente Carta o activa el Cantor automático."],
  };
}

export function callNextLoteriaCard(state: LoteriaState, deckCards: LoteriaCardDef[]): LoteriaState {
  if (state.winnerId || state.queue.length === 0) return state;
  const queue = [...state.queue];
  const nextId = queue.pop()!;
  const called = [...state.called, nextId];
  const cardDef = deckCards.find((c) => c.id === nextId);

  // Los bots marcan su tabla automáticamente (con un pequeño reto justo)
  let winnerId: string | null = null;
  const players = state.players.map((p) => {
    if (!p.isBot) return p;
    const marked = p.tabla.includes(nextId) && !p.marked.includes(nextId) ? [...p.marked, nextId] : p.marked;
    if (!winnerId && checkLoteriaWin(p.tabla, new Set(marked), state.pattern)) {
      winnerId = p.id;
    }
    return { ...p, marked };
  });

  const msg = winnerId
    ? `🎺 ¡BUENAS! ${players.find((p) => p.id === winnerId)?.name} gritó ¡LOTERÍA!`
    : `📣 ¡${cardDef?.name ?? `Carta #${nextId}`}! — ${cardDef?.verse ?? ""}`;

  return {
    ...state,
    queue,
    called,
    players,
    winnerId,
    log: [msg, ...state.log].slice(0, 16),
  };
}

export function markHumanLoteriaCell(state: LoteriaState, cardId: number): LoteriaState {
  if (state.winnerId) return state;
  if (!state.called.includes(cardId)) return state;
  const players = state.players.map((p, idx) => {
    if (idx !== 0) return p;
    if (p.marked.includes(cardId)) return p;
    return { ...p, marked: [...p.marked, cardId] };
  });
  return { ...state, players };
}

export function claimHumanLoteriaWin(state: LoteriaState): LoteriaState {
  if (state.winnerId) return state;
  const human = state.players[0]!;
  if (!checkLoteriaWin(human.tabla, new Set(human.marked), state.pattern)) return state;
  return {
    ...state,
    winnerId: human.id,
    log: [`🏆 ¡LOTERÍA! ¡${human.name} gritó BUENAS y ganó la mesa!`, ...state.log].slice(0, 16),
  };
}
