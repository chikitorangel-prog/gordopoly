// Motor puro y completo de Dominó Doble-6 (28 fichas) para Gordopoly Arcade:
// - Modos: Clásico a 100 puntos (multi-ronda) y Ronda Rápida (1 ronda)
// - 2 a 4 jugadores (con pozo/boneyard cuando hay 2–3 jugadores)
// - Detección exacta de partida trancada (bloqueada), orientación visual de cadena y bots inteligentes.

export interface DominoTile {
  id: string;
  a: number; // extremo izquierdo cuando se coloca en la cadena
  b: number; // extremo derecho cuando se coloca en la cadena
}

export interface DominoPlayer {
  id: string;
  name: string;
  isBot: boolean;
  hand: DominoTile[];
  score: number;
}

export interface DominoState {
  mode: "classic_100" | "quick";
  targetScore: number;
  round: number;
  players: DominoPlayer[];
  boneyard: DominoTile[];
  chain: DominoTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  turnIdx: number;
  consecutivePasses: number;
  status: "playing" | "round_over" | "match_over";
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  summary: string;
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

export function createDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `d-${a}-${b}`, a, b });
    }
  }
  return shuffle(tiles);
}

export function handPipSum(hand: DominoTile[]): number {
  return hand.reduce((sum, t) => sum + t.a + t.b, 0);
}

function findStarterIdx(players: DominoPlayer[]): number {
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < players.length; i++) {
    for (const t of players[i]!.hand) {
      const s = t.a === t.b ? 100 + t.a : t.a + t.b;
      if (s > bestScore) {
        bestScore = s;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

export function startDominoRound(prev: DominoState): DominoState {
  const deck = createDominoSet();
  const players = prev.players.map((p) => ({
    ...p,
    hand: [] as DominoTile[],
  }));
  for (let r = 0; r < 7; r++) {
    for (const p of players) {
      const tile = deck.pop();
      if (tile) p.hand.push(tile);
    }
  }
  const starterIdx = findStarterIdx(players);
  return {
    ...prev,
    round: prev.round + 1,
    players,
    boneyard: deck,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    turnIdx: starterIdx,
    consecutivePasses: 0,
    status: "playing",
    roundWinnerId: null,
    summary: "",
    log: [
      `🁣 Ronda #${prev.round + 1} · Sale ${players[starterIdx]!.name} (ficha doble más alta)`,
      ...prev.log,
    ].slice(0, 14),
  };
}

export function createDominoState(
  mode: "classic_100" | "quick" = "classic_100",
  playerCount = 4,
  playerName = "Jugador 1",
): DominoState {
  const botNames = ["Don Beto", "Lulu", "Tío Memo"];
  const count = Math.max(2, Math.min(4, playerCount));
  const players: DominoPlayer[] = [
    { id: "dm0", name: playerName.trim() || "Jugador 1", isBot: false, hand: [], score: 0 },
  ];
  for (let i = 1; i < count; i++) {
    players.push({ id: `dm${i}`, name: `${botNames[i - 1]} (Bot)`, isBot: true, hand: [], score: 0 });
  }
  const base: DominoState = {
    mode,
    targetScore: mode === "quick" ? 1 : 100,
    round: 0,
    players,
    boneyard: [],
    chain: [],
    leftEnd: null,
    rightEnd: null,
    turnIdx: 0,
    consecutivePasses: 0,
    status: "playing",
    roundWinnerId: null,
    matchWinnerId: null,
    summary: "",
    log: [],
  };
  return startDominoRound(base);
}

export function getPlayableEnds(state: DominoState, tile: DominoTile): ("left" | "right")[] {
  if (state.chain.length === 0) return ["left"];
  const ends: ("left" | "right")[] = [];
  if (tile.a === state.leftEnd || tile.b === state.leftEnd) ends.push("left");
  if (tile.a === state.rightEnd || tile.b === state.rightEnd) {
    if (!(state.leftEnd === state.rightEnd && ends.length > 0)) ends.push("right");
  }
  return ends;
}

export function playerHasPlayableTile(state: DominoState, player: DominoPlayer): boolean {
  return player.hand.some((t) => getPlayableEnds(state, t).length > 0);
}

function finishRound(state: DominoState, winnerId: string, blocked: boolean): DominoState {
  const players = state.players.map((p) => ({ ...p }));
  const winner = players.find((p) => p.id === winnerId)!;
  const gained = players
    .filter((p) => p.id !== winnerId)
    .reduce((sum, p) => sum + handPipSum(p.hand), 0);
  const points = state.mode === "quick" ? 1 : Math.max(1, gained);
  winner.score += points;

  const isMatchOver = state.mode === "quick" || winner.score >= state.targetScore;
  const reason = blocked
    ? `🔒 ¡Juego trancado! ${winner.name} gana con menos puntos en mano (+${points} pts).`
    : `🏆 ¡Dominó! ${winner.name} se quedó sin fichas (+${points} pts).`;

  return {
    ...state,
    players,
    status: isMatchOver ? "match_over" : "round_over",
    roundWinnerId: winner.id,
    matchWinnerId: isMatchOver ? winner.id : null,
    summary: isMatchOver
      ? `👑 ¡${winner.name} ganó la partida${state.mode === "classic_100" ? ` con ${winner.score} puntos` : ""}!`
      : reason,
    log: [reason, ...state.log].slice(0, 14),
  };
}

export function playDominoTile(
  state: DominoState,
  tileId: string,
  end: "left" | "right",
): DominoState {
  if (state.status !== "playing") return state;
  const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
  const actor = players[state.turnIdx]!;
  const idx = actor.hand.findIndex((t) => t.id === tileId);
  if (idx < 0) return state;

  const tile = actor.hand[idx]!;
  const validEnds = getPlayableEnds(state, tile);
  if (!validEnds.includes(end)) {
    if (validEnds.length === 0) return state;
    end = validEnds[0]!;
  }

  actor.hand.splice(idx, 1);
  const chain = [...state.chain];
  let leftEnd = state.leftEnd;
  let rightEnd = state.rightEnd;

  if (chain.length === 0) {
    chain.push(tile);
    leftEnd = tile.a;
    rightEnd = tile.b;
  } else if (end === "left") {
    const oriented: DominoTile =
      tile.b === leftEnd ? tile : { id: tile.id, a: tile.b, b: tile.a };
    chain.unshift(oriented);
    leftEnd = oriented.a;
  } else {
    const oriented: DominoTile =
      tile.a === rightEnd ? tile : { id: tile.id, a: tile.b, b: tile.a };
    chain.push(oriented);
    rightEnd = oriented.b;
  }

  const nextState: DominoState = {
    ...state,
    players,
    chain,
    leftEnd,
    rightEnd,
    consecutivePasses: 0,
    turnIdx: (state.turnIdx + 1) % players.length,
    log: [`${actor.name} coloca [${tile.a}|${tile.b}]`, ...state.log].slice(0, 14),
  };

  if (actor.hand.length === 0) {
    return finishRound(nextState, actor.id, false);
  }
  return nextState;
}

export function drawFromBoneyard(state: DominoState): DominoState {
  if (state.status !== "playing" || state.boneyard.length === 0) return state;
  const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
  const boneyard = [...state.boneyard];
  const actor = players[state.turnIdx]!;
  const drawn = boneyard.pop()!;
  actor.hand.push(drawn);
  return {
    ...state,
    players,
    boneyard,
    log: [`${actor.name} roba una ficha del pozo (quedan ${boneyard.length})`, ...state.log].slice(0, 14),
  };
}

export function passDominoTurn(state: DominoState): DominoState {
  if (state.status !== "playing") return state;
  const actor = state.players[state.turnIdx]!;
  const nextPasses = state.consecutivePasses + 1;
  const nextState: DominoState = {
    ...state,
    consecutivePasses: nextPasses,
    turnIdx: (state.turnIdx + 1) % state.players.length,
    log: [`${actor.name} pasa turno`, ...state.log].slice(0, 14),
  };

  // Si todos pasaron seguidos y no queda pozo -> juego trancado
  if (nextPasses >= state.players.length && state.boneyard.length === 0) {
    const lowest = [...state.players].sort((a, b) => handPipSum(a.hand) - handPipSum(b.hand))[0]!;
    return finishRound(nextState, lowest.id, true);
  }
  return nextState;
}

export function dominoBotStep(state: DominoState): DominoState {
  if (state.status !== "playing") return state;
  const bot = state.players[state.turnIdx]!;
  if (!bot.isBot) return state;

  // Buscar la ficha jugable con mayor peso (priorizando dobles y fichas altas)
  const candidates = bot.hand
    .map((tile) => ({ tile, ends: getPlayableEnds(state, tile) }))
    .filter((x) => x.ends.length > 0)
    .sort((x, y) => {
      const sx = x.tile.a + x.tile.b + (x.tile.a === x.tile.b ? 6 : 0);
      const sy = y.tile.a + y.tile.b + (y.tile.a === y.tile.b ? 6 : 0);
      return sy - sx;
    });

  if (candidates.length > 0) {
    const pick = candidates[0]!;
    return playDominoTile(state, pick.tile.id, pick.ends[0]!);
  }
  if (state.boneyard.length > 0) {
    return drawFromBoneyard(state);
  }
  return passDominoTurn(state);
}
