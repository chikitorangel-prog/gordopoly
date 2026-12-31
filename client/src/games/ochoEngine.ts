// Motor puro de Ocho Loco / GordoUno (2 a 4 jugadores, +2, +4, Reversa, Salto, Comodín de Color)

export type OchoColor = "red" | "blue" | "green" | "yellow";
export type OchoCardKind = "num" | "skip" | "reverse" | "draw2" | "wild" | "wild4";

export interface OchoCard {
  id: string;
  color: OchoColor | "wild";
  kind: OchoCardKind;
  value?: number; // 0..9
  label: string;
}

export interface OchoPlayer {
  id: string;
  name: string;
  isBot: boolean;
  hand: OchoCard[];
  calledOcho: boolean;
}

export interface OchoState {
  deck: OchoCard[];
  discard: OchoCard[];
  activeColor: OchoColor;
  players: OchoPlayer[];
  turnIdx: number;
  direction: 1 | -1;
  pendingWildCardId: string | null;
  winnerId: string | null;
  log: string[];
}

const COLORS: OchoColor[] = ["red", "blue", "green", "yellow"];

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function createOchoDeck(): OchoCard[] {
  const cards: OchoCard[] = [];
  let seq = 0;
  for (const color of COLORS) {
    cards.push({ id: `oc-${seq++}`, color, kind: "num", value: 0, label: "0" });
    for (let copy = 0; copy < 2; copy++) {
      for (let v = 1; v <= 9; v++) {
        cards.push({ id: `oc-${seq++}`, color, kind: "num", value: v, label: String(v) });
      }
      cards.push({ id: `oc-${seq++}`, color, kind: "skip", label: "⊘" });
      cards.push({ id: `oc-${seq++}`, color, kind: "reverse", label: "⇄" });
      cards.push({ id: `oc-${seq++}`, color, kind: "draw2", label: "+2" });
    }
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ id: `oc-${seq++}`, color: "wild", kind: "wild", label: "8" });
    cards.push({ id: `oc-${seq++}`, color: "wild", kind: "wild4", label: "+4" });
  }
  return shuffle(cards);
}

function drawSafe(deck: OchoCard[], discard: OchoCard[]): OchoCard | null {
  if (deck.length === 0 && discard.length > 1) {
    const top = discard.pop()!;
    const recycled = shuffle(discard.splice(0, discard.length));
    deck.push(...recycled);
    discard.push(top);
  }
  return deck.pop() ?? null;
}

export function canPlayOchoCard(state: OchoState, card: OchoCard): boolean {
  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  const top = state.discard[state.discard.length - 1];
  if (!top) return true;
  if (card.kind === "num" && top.kind === "num" && card.value === top.value) return true;
  if (card.kind !== "num" && card.kind === top.kind) return true;
  return false;
}

export function createOchoState(playerCount = 4, playerName = "Jugador 1"): OchoState {
  const deck = createOchoDeck();
  const botNames = ["Diego", "Sofía", "Leo"];
  const count = Math.max(2, Math.min(4, playerCount));
  const players: OchoPlayer[] = [
    { id: "o0", name: playerName.trim() || "Jugador 1", isBot: false, hand: [], calledOcho: false },
  ];
  for (let i = 1; i < count; i++) {
    players.push({ id: `o${i}`, name: `${botNames[i - 1]} (Bot)`, isBot: true, hand: [], calledOcho: false });
  }
  for (let r = 0; r < 7; r++) {
    for (const p of players) p.hand.push(deck.pop()!);
  }
  // Primera carta numérica
  let starterIdx = deck.findIndex((c) => c.kind === "num");
  if (starterIdx < 0) starterIdx = 0;
  const [starter] = deck.splice(starterIdx, 1);

  return {
    deck,
    discard: [starter!],
    activeColor: starter!.color === "wild" ? "red" : starter!.color,
    players,
    turnIdx: 0,
    direction: 1,
    pendingWildCardId: null,
    winnerId: null,
    log: [`🌈 ¡Arranca Ocho Loco! Carta inicial: ${starter!.label}`],
  };
}

function advanceIdx(turnIdx: number, direction: 1 | -1, n: number, steps = 1): number {
  return (turnIdx + direction * steps + n * 4) % n;
}

export function playOchoCard(
  state: OchoState,
  cardId: string,
  chosenColor?: OchoColor,
): OchoState {
  if (state.winnerId) return state;
  const deck = [...state.deck];
  const discard = [...state.discard];
  const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
  const actor = players[state.turnIdx]!;
  const idx = actor.hand.findIndex((c) => c.id === cardId);
  if (idx < 0) return state;
  const card = actor.hand[idx]!;
  if (!canPlayOchoCard(state, card)) return state;

  if (card.color === "wild" && !chosenColor) {
    return { ...state, pendingWildCardId: card.id };
  }

  actor.hand.splice(idx, 1);
  discard.push(card);
  const nextColor: OchoColor = card.color === "wild" ? (chosenColor ?? "red") : card.color;

  let direction = state.direction;
  let stepCount = 1;
  let msg = `${actor.name} juega ${card.label}`;

  if (actor.hand.length === 1) {
    actor.calledOcho = true;
    msg += " — ¡OCHO! 🔥";
  }

  if (actor.hand.length === 0) {
    return {
      ...state,
      deck,
      discard,
      activeColor: nextColor,
      players,
      pendingWildCardId: null,
      winnerId: actor.id,
      log: [`🏆 ¡${actor.name} se quedó sin cartas y ganó Ocho Loco!`, ...state.log].slice(0, 14),
    };
  }

  const n = players.length;
  if (card.kind === "reverse") {
    if (n === 2) {
      stepCount = 2; // en 2 jugadores reversa actúa como salto
      msg = `⇄ ${actor.name} invierte y repite turno`;
    } else {
      direction = direction === 1 ? -1 : 1;
      msg = `⇄ ${actor.name} cambia el sentido de la mesa`;
    }
  } else if (card.kind === "skip") {
    stepCount = 2;
    const skipped = players[advanceIdx(state.turnIdx, direction, n, 1)]!;
    msg = `⊘ ${actor.name} salta a ${skipped.name}`;
  } else if (card.kind === "draw2") {
    const victimIdx = advanceIdx(state.turnIdx, direction, n, 1);
    const victim = players[victimIdx]!;
    for (let k = 0; k < 2; k++) {
      const c = drawSafe(deck, discard);
      if (c) victim.hand.push(c);
    }
    stepCount = 2;
    msg = `+2 ⚡ ${victim.name} roba 2 cartas y pierde turno`;
  } else if (card.kind === "wild4") {
    const victimIdx = advanceIdx(state.turnIdx, direction, n, 1);
    const victim = players[victimIdx]!;
    for (let k = 0; k < 4; k++) {
      const c = drawSafe(deck, discard);
      if (c) victim.hand.push(c);
    }
    stepCount = 2;
    msg = `+4 🌈 ${victim.name} roba 4 cartas`;
  }

  return {
    ...state,
    deck,
    discard,
    activeColor: nextColor,
    players,
    direction,
    turnIdx: advanceIdx(state.turnIdx, direction, n, stepCount),
    pendingWildCardId: null,
    log: [msg, ...state.log].slice(0, 14),
  };
}

export function drawOchoCard(state: OchoState): OchoState {
  if (state.winnerId) return state;
  const deck = [...state.deck];
  const discard = [...state.discard];
  const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
  const actor = players[state.turnIdx]!;
  const drawn = drawSafe(deck, discard);
  if (drawn) {
    actor.hand.push(drawn);
    actor.calledOcho = false;
  }
  return {
    ...state,
    deck,
    discard,
    players,
    turnIdx: advanceIdx(state.turnIdx, state.direction, players.length, 1),
    pendingWildCardId: null,
    log: [`${actor.name} roba una carta del mazo`, ...state.log].slice(0, 14),
  };
}

export function ochoBotStep(state: OchoState): OchoState {
  if (state.winnerId) return state;
  const bot = state.players[state.turnIdx]!;
  if (!bot.isBot) return state;

  const playable = bot.hand.filter((c) => canPlayOchoCard(state, c));
  if (playable.length === 0) return drawOchoCard(state);

  // Priorizar cartas de acción o color antes que comodines
  playable.sort((a, b) => {
    const score = (c: OchoCard) => (c.color === "wild" ? 1 : c.kind === "num" ? 3 : 4);
    return score(b) - score(a);
  });
  const pick = playable[0]!;
  if (pick.color === "wild") {
    // Elegir el color más abundante en su mano
    const counts: Record<OchoColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of bot.hand) if (c.color !== "wild") counts[c.color]++;
    const bestColor = (COLORS.slice().sort((a, b) => counts[b] - counts[a])[0] ?? "red") as OchoColor;
    return playOchoCard(state, pick.id, bestColor);
  }
  return playOchoCard(state, pick.id);
}
