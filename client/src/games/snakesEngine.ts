// Motor puro de Serpientes y Escaleras 3D (100 casillas Clásico y 49 casillas Exprés)

export interface SnakesLink {
  from: number;
  to: number;
  kind: "ladder" | "snake";
}

export interface SnakesPlayer {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  tokenDex: number; // -1..-6 fichas clásicas 3D
  pos: number; // 1..maxTile
}

export interface SnakesState {
  mode: "classic_100" | "express_49";
  gridSize: number; // 10 o 7
  maxTile: number; // 100 o 49
  exactFinish: boolean;
  links: SnakesLink[];
  players: SnakesPlayer[];
  turnIdx: number;
  lastDie: number | null;
  lastEvent: { kind: "move" | "ladder" | "snake" | "win"; text: string } | null;
  winnerId: string | null;
  log: string[];
  rollSeq: number;
}

const LINKS_100: SnakesLink[] = [
  // Escaleras (suben)
  { from: 4, to: 25, kind: "ladder" },
  { from: 13, to: 46, kind: "ladder" },
  { from: 33, to: 49, kind: "ladder" },
  { from: 42, to: 63, kind: "ladder" },
  { from: 50, to: 69, kind: "ladder" },
  { from: 62, to: 81, kind: "ladder" },
  { from: 74, to: 92, kind: "ladder" },
  // Serpientes (bajan)
  { from: 27, to: 5, kind: "snake" },
  { from: 40, to: 3, kind: "snake" },
  { from: 43, to: 18, kind: "snake" },
  { from: 54, to: 31, kind: "snake" },
  { from: 66, to: 45, kind: "snake" },
  { from: 76, to: 58, kind: "snake" },
  { from: 89, to: 53, kind: "snake" },
  { from: 99, to: 41, kind: "snake" },
];

const LINKS_49: SnakesLink[] = [
  // Escaleras
  { from: 3, to: 17, kind: "ladder" },
  { from: 11, to: 26, kind: "ladder" },
  { from: 20, to: 34, kind: "ladder" },
  { from: 29, to: 44, kind: "ladder" },
  // Serpientes
  { from: 19, to: 6, kind: "snake" },
  { from: 32, to: 15, kind: "snake" },
  { from: 39, to: 23, kind: "snake" },
  { from: 47, to: 28, kind: "snake" },
];

const COLORS = ["#e3350d", "#2563eb", "#16a34a", "#eab308"];
const TOKENS = [-1, -2, -3, -5];

export function tileGridCoord(tile: number, gridSize: number): { row: number; col: number } {
  const idx = Math.max(0, Math.min(gridSize * gridSize - 1, tile - 1));
  const rowFromBottom = Math.floor(idx / gridSize);
  const colInRow = idx % gridSize;
  const col = rowFromBottom % 2 === 0 ? colInRow : gridSize - 1 - colInRow;
  return { row: rowFromBottom, col };
}

export function createSnakesState(
  mode: "classic_100" | "express_49" = "express_49",
  playerCount = 4,
  playerName = "Jugador 1",
  exactFinish = false,
): SnakesState {
  const gridSize = mode === "classic_100" ? 10 : 7;
  const maxTile = gridSize * gridSize;
  const botNames = ["Ana", "Beto", "Carla"];
  const count = Math.max(2, Math.min(4, playerCount));
  const players: SnakesPlayer[] = [
    {
      id: "sn0",
      name: playerName.trim() || "Jugador 1",
      isBot: false,
      color: COLORS[0]!,
      tokenDex: TOKENS[0]!,
      pos: 1,
    },
  ];
  for (let i = 1; i < count; i++) {
    players.push({
      id: `sn${i}`,
      name: `${botNames[i - 1]} (Bot)`,
      isBot: true,
      color: COLORS[i % COLORS.length]!,
      tokenDex: TOKENS[i % TOKENS.length]!,
      pos: 1,
    });
  }

  return {
    mode,
    gridSize,
    maxTile,
    exactFinish,
    links: mode === "classic_100" ? LINKS_100 : LINKS_49,
    players,
    turnIdx: 0,
    lastDie: null,
    lastEvent: null,
    winnerId: null,
    log: [`🐍 ¡Inicia Serpientes y Escaleras 3D (${maxTile} casillas)!`],
    rollSeq: 0,
  };
}

export function rollSnakesTurn(state: SnakesState, fixedRoll?: number): SnakesState {
  if (state.winnerId) return state;
  const die = fixedRoll ?? 1 + Math.floor(Math.random() * 6);
  const players = state.players.map((p) => ({ ...p }));
  const actor = players[state.turnIdx]!;

  let target = actor.pos + die;
  if (target > state.maxTile) {
    target = state.exactFinish ? state.maxTile - (target - state.maxTile) : state.maxTile;
  }

  let event: SnakesState["lastEvent"] = {
    kind: "move",
    text: `🎲 ${actor.name} sacó ${die} y avanzó a la casilla ${target}`,
  };

  const link = state.links.find((l) => l.from === target);
  if (link) {
    target = link.to;
    if (link.kind === "ladder") {
      event = {
        kind: "ladder",
        text: `🪜 ¡${actor.name} sube por la escalera del ${link.from} al ${link.to}!`,
      };
    } else {
      event = {
        kind: "snake",
        text: `🐍 ¡Oh no! ${actor.name} baja por la serpiente del ${link.from} al ${link.to}.`,
      };
    }
  }

  actor.pos = target;
  let winnerId: string | null = null;
  if (actor.pos >= state.maxTile) {
    winnerId = actor.id;
    event = { kind: "win", text: `🏆 ¡${actor.name} llegó a la meta ${state.maxTile} y ganó!` };
  }

  // Sacar 6 da turno extra (salvo si ya ganó)
  const nextTurnIdx = winnerId ? state.turnIdx : die === 6 ? state.turnIdx : (state.turnIdx + 1) % players.length;
  const logLine = die === 6 && !winnerId ? `${event.text} (¡6 = tira otra vez!)` : event.text;

  return {
    ...state,
    players,
    turnIdx: nextTurnIdx,
    lastDie: die,
    lastEvent: event,
    winnerId,
    log: [logLine, ...state.log].slice(0, 14),
    rollSeq: state.rollSeq + 1,
  };
}
