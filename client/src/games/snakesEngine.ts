// Motor puro de Serpientes y Escaleras 3D (100 casillas Clásico y 49 casillas Exprés)
// Soporta avatares de entrenador y cualquier ficha 3D (clásicas -1..-6 o los 1,025 Pokémon .glb).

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
  trainerId: string;
  tokenDex: number; // -1..-6 clásicas, 1..1025 Pokémon 3D
  tokenName: string;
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
  lastMove?: {
    playerId: string;
    path: number[]; // secuencia exacta casilla por casilla + salto de escalera/serpiente
    viaLink?: SnakesLink;
  } | null;
  lastEvent: { kind: "move" | "ladder" | "snake" | "win"; text: string } | null;
  winnerId: string | null;
  log: string[];
  rollSeq: number;
}

const LINKS_100: SnakesLink[] = [
  { from: 4, to: 25, kind: "ladder" },
  { from: 13, to: 46, kind: "ladder" },
  { from: 33, to: 49, kind: "ladder" },
  { from: 42, to: 63, kind: "ladder" },
  { from: 50, to: 69, kind: "ladder" },
  { from: 62, to: 81, kind: "ladder" },
  { from: 74, to: 92, kind: "ladder" },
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
  { from: 3, to: 17, kind: "ladder" },
  { from: 11, to: 26, kind: "ladder" },
  { from: 20, to: 34, kind: "ladder" },
  { from: 29, to: 44, kind: "ladder" },
  { from: 19, to: 6, kind: "snake" },
  { from: 32, to: 15, kind: "snake" },
  { from: 39, to: 23, kind: "snake" },
  { from: 47, to: 28, kind: "snake" },
];

const COLORS = ["#e3350d", "#2563eb", "#16a34a", "#eab308"];

export function tileGridCoord(tile: number, gridSize: number): { row: number; col: number } {
  const idx = Math.max(0, Math.min(gridSize * gridSize - 1, tile - 1));
  const rowFromBottom = Math.floor(idx / gridSize);
  const colInRow = idx % gridSize;
  const col = rowFromBottom % 2 === 0 ? colInRow : gridSize - 1 - colInRow;
  return { row: rowFromBottom, col };
}

export interface SnakesPlayerSeed {
  name: string;
  trainerId?: string;
  tokenDex?: number;
  tokenName?: string;
}

export function createSnakesState(
  mode: "classic_100" | "express_49" = "express_49",
  playerCount = 4,
  playerName = "Jugador 1",
  exactFinish = false,
  humanSeed?: Partial<SnakesPlayerSeed>,
  botSeeds?: SnakesPlayerSeed[],
): SnakesState {
  const gridSize = mode === "classic_100" ? 10 : 7;
  const maxTile = gridSize * gridSize;
  const defaultBots: SnakesPlayerSeed[] = botSeeds ?? [
    { name: "Sofía (Bot)", trainerId: "leaf", tokenDex: -2, tokenName: "Auto Deportivo" },
    { name: "Mateo (Bot)", trainerId: "blue", tokenDex: -3, tokenName: "Corona Real" },
    { name: "Valentina (Bot)", trainerId: "dawn", tokenDex: -5, tokenName: "Estrella" },
  ];
  const count = Math.max(2, Math.min(4, playerCount));
  const players: SnakesPlayer[] = [
    {
      id: "sn0",
      name: (humanSeed?.name ?? playerName).trim() || "Jugador 1",
      isBot: false,
      color: COLORS[0]!,
      trainerId: humanSeed?.trainerId ?? "red",
      tokenDex: humanSeed?.tokenDex ?? -1,
      tokenName: humanSeed?.tokenName ?? "Sombrero",
      pos: 1,
    },
  ];
  for (let i = 1; i < count; i++) {
    const seed = defaultBots[(i - 1) % defaultBots.length]!;
    // Evitar duplicar el mismo Pokémon/ficha que eligió el jugador humano
    let bDex = seed.tokenDex ?? -(i + 1);
    let bName = seed.tokenName ?? "Ficha 3D";
    if (bDex === players[0]!.tokenDex) {
      bDex = bDex > 0 ? 155 : -6;
      bName = bDex > 0 ? "Cyndaquil" : "Diamante";
    }
    players.push({
      id: `sn${i}`,
      name: seed.name,
      isBot: true,
      color: COLORS[i % COLORS.length]!,
      trainerId: seed.trainerId ?? "blue",
      tokenDex: bDex,
      tokenName: bName,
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
    lastMove: null,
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

  const path: number[] = [];
  let cur = actor.pos;
  let dir = 1;
  for (let s = 0; s < die; s++) {
    cur += dir;
    if (cur > state.maxTile) {
      if (state.exactFinish) {
        dir = -1;
        cur = state.maxTile - 1;
      } else {
        cur = state.maxTile;
        path.push(cur);
        break;
      }
    }
    path.push(cur);
  }
  let target = path[path.length - 1] ?? actor.pos;

  let event: SnakesState["lastEvent"] = {
    kind: "move",
    text: `🎲 ${actor.name} sacó ${die} y avanzó a la casilla ${target}`,
  };

  const link = state.links.find((l) => l.from === target);
  if (link) {
    target = link.to;
    path.push(target);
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

  const nextTurnIdx = winnerId ? state.turnIdx : die === 6 ? state.turnIdx : (state.turnIdx + 1) % players.length;
  const logLine = die === 6 && !winnerId ? `${event.text} (¡6 = tira otra vez!)` : event.text;

  return {
    ...state,
    players,
    turnIdx: nextTurnIdx,
    lastDie: die,
    lastMove: { playerId: actor.id, path, viaLink: link },
    lastEvent: event,
    winnerId,
    log: [logLine, ...state.log].slice(0, 14),
    rollSeq: state.rollSeq + 1,
  };
}
