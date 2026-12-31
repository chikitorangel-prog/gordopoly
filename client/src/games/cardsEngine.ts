// Motores completos y puros de Cartas para Gordopoly Arcade:
//  1) Póker Texas Hold'em (52 cartas, evaluador exacto de 7 cartas, apuestas, bots)
//  2) Conquián Clásico Mexicano (40 cartas españolas 1–7, 10–12, tercias, corridas, pegar, ganar con 9)

export type SuitId = "spades" | "hearts" | "diamonds" | "clubs";
export const SUIT_IDS: SuitId[] = ["spades", "hearts", "diamonds", "clubs"];

export interface PlayingCardData {
  id: string;
  suit: SuitId;
  rank: number; // Póker: 2..14 (14=A); Conquián: 1..7, 10, 11, 12
  label: string; // "A", "K", "Q", "J", "10".."2" o "1".."7","10","11","12"
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// ============================================================================
// 1. PÓKER TEXAS HOLD'EM
// ============================================================================

const POKER_LABELS: Record<number, string> = {
  14: "A",
  13: "K",
  12: "Q",
  11: "J",
};

export function createPokerDeck(): PlayingCardData[] {
  const deck: PlayingCardData[] = [];
  for (const suit of SUIT_IDS) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        label: POKER_LABELS[rank] ?? String(rank),
      });
    }
  }
  return shuffle(deck);
}

export interface PokerHandRank {
  category: number; // 0 Carta alta .. 9 Escalera Real
  name: string;
  tiebreak: number[];
}

function compareRank(a: PokerHandRank, b: PokerHandRank): number {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreak.length, b.tiebreak.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreak[i] ?? 0) - (b.tiebreak[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evalFive(cards: PlayingCardData[]): PokerHandRank {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const flush = cards.every((c) => c.suit === cards[0]!.suit);
  const unique = [...new Set(ranks)];
  let straightHigh = 0;
  if (unique.length === 5) {
    if (unique[0]! - unique[4]! === 4) {
      straightHigh = unique[0]!;
    } else if (
      unique[0] === 14 &&
      unique[1] === 5 &&
      unique[2] === 4 &&
      unique[3] === 3 &&
      unique[4] === 2
    ) {
      straightHigh = 5; // Escalera A-2-3-4-5
    }
  }

  if (flush && straightHigh === 14) return { category: 9, name: "Escalera Real", tiebreak: [14] };
  if (flush && straightHigh > 0) return { category: 8, name: "Escalera de Color", tiebreak: [straightHigh] };
  if (groups[0]![1] === 4) return { category: 7, name: "Póker", tiebreak: [groups[0]![0], groups[1]![0]] };
  if (groups[0]![1] === 3 && groups[1]![1] === 2) {
    return { category: 6, name: "Full House", tiebreak: [groups[0]![0], groups[1]![0]] };
  }
  if (flush) return { category: 5, name: "Color", tiebreak: ranks };
  if (straightHigh > 0) return { category: 4, name: "Escalera", tiebreak: [straightHigh] };
  if (groups[0]![1] === 3) {
    return {
      category: 3,
      name: "Trío",
      tiebreak: [groups[0]![0], groups[1]![0], groups[2]![0]],
    };
  }
  if (groups[0]![1] === 2 && groups[1]![1] === 2) {
    return {
      category: 2,
      name: "Doble Par",
      tiebreak: [groups[0]![0], groups[1]![0], groups[2]![0]],
    };
  }
  if (groups[0]![1] === 2) {
    return {
      category: 1,
      name: "Par",
      tiebreak: [groups[0]![0], groups[1]![0], groups[2]![0], groups[3]![0]],
    };
  }
  return { category: 0, name: "Carta Alta", tiebreak: ranks };
}

export function evaluatePokerHand(cards: PlayingCardData[]): PokerHandRank {
  if (cards.length < 5) {
    const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
    if (cards.length >= 2 && ranks[0] === ranks[1]) {
      return { category: 1, name: "Par en mano", tiebreak: ranks };
    }
    return { category: 0, name: "Carta Alta", tiebreak: ranks };
  }
  let best: PokerHandRank | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const ev = evalFive([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!]);
            if (!best || compareRank(ev, best) > 0) best = ev;
          }
        }
      }
    }
  }
  return best!;
}

export interface PokerPlayer {
  id: string;
  name: string;
  isBot: boolean;
  chips: number;
  hand: PlayingCardData[];
  bet: number;
  folded: boolean;
  allIn: boolean;
  acted: boolean;
  lastAction?: string;
}

export interface PokerState {
  round: number;
  street: "preflop" | "flop" | "turn" | "river" | "showdown";
  deck: PlayingCardData[];
  community: PlayingCardData[];
  players: PokerPlayer[];
  dealerIdx: number;
  turnIdx: number;
  pot: number;
  currentBet: number;
  minRaise: number;
  smallBlind: number;
  winnerIds: string[];
  winSummary: string;
  log: string[];
  matchWinnerId: string | null;
}

function nextActivePokerIdx(players: PokerPlayer[], from: number): number {
  const n = players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    const p = players[idx]!;
    if (!p.folded && !p.allIn && p.chips >= 0) return idx;
  }
  return -1;
}

export function startPokerHand(prev: PokerState): PokerState {
  const alive = prev.players.filter((p) => p.chips > 0);
  if (alive.length <= 1) {
    return {
      ...prev,
      street: "showdown",
      matchWinnerId: alive[0]?.id ?? prev.players[0]!.id,
      winSummary: `🏆 ¡${alive[0]?.name ?? "Ganador"} ganó todas las fichas de la mesa!`,
    };
  }
  const deck = createPokerDeck();
  const n = prev.players.length;
  const dealerIdx = (prev.dealerIdx + 1) % n;
  const players: PokerPlayer[] = prev.players.map((p) => ({
    ...p,
    hand: p.chips > 0 ? [deck.pop()!, deck.pop()!] : [],
    bet: 0,
    folded: p.chips <= 0,
    allIn: false,
    acted: p.chips <= 0,
    lastAction: p.chips <= 0 ? "Eliminado" : undefined,
  }));

  const sb = prev.smallBlind;
  const bb = sb * 2;
  const sbIdx = nextActivePokerIdx(players, dealerIdx);
  const bbIdx = sbIdx >= 0 ? nextActivePokerIdx(players, sbIdx) : -1;

  let pot = 0;
  const postBlind = (idx: number, amount: number, label: string) => {
    if (idx < 0) return;
    const p = players[idx]!;
    const pay = Math.min(p.chips, amount);
    p.chips -= pay;
    p.bet = pay;
    if (p.chips === 0) p.allIn = true;
    p.lastAction = `${label} $${pay}`;
    pot += pay;
  };
  postBlind(sbIdx, sb, "Ciega chica");
  postBlind(bbIdx, bb, "Ciega grande");

  const firstTurn = bbIdx >= 0 ? nextActivePokerIdx(players, bbIdx) : 0;

  return {
    ...prev,
    round: prev.round + 1,
    street: "preflop",
    deck,
    community: [],
    players,
    dealerIdx,
    turnIdx: firstTurn >= 0 ? firstTurn : 0,
    pot,
    currentBet: Math.max(...players.map((p) => p.bet)),
    minRaise: bb,
    winnerIds: [],
    winSummary: "",
    log: [`🃏 Mano #${prev.round + 1} · Ciegas $${sb}/$${bb}`, ...prev.log].slice(0, 14),
    matchWinnerId: null,
  };
}

export function createPokerState(playerCount = 4, playerName = "Tú", startChips = 1000): PokerState {
  const botNames = ["Sofía", "Mateo", "Valentina", "Lucas", "Camila"];
  const players: PokerPlayer[] = [
    { id: "p0", name: playerName.trim() || "Tú", isBot: false, chips: startChips, hand: [], bet: 0, folded: false, allIn: false, acted: false },
  ];
  for (let i = 1; i < Math.max(2, Math.min(6, playerCount)); i++) {
    players.push({
      id: `p${i}`,
      name: `${botNames[i - 1]} (Bot)`,
      isBot: true,
      chips: startChips,
      hand: [],
      bet: 0,
      folded: false,
      allIn: false,
      acted: false,
    });
  }
  const base: PokerState = {
    round: 0,
    street: "preflop",
    deck: [],
    community: [],
    players,
    dealerIdx: players.length - 1,
    turnIdx: 0,
    pot: 0,
    currentBet: 0,
    minRaise: 20,
    smallBlind: 10,
    winnerIds: [],
    winSummary: "",
    log: [],
    matchWinnerId: null,
  };
  return startPokerHand(base);
}

function settlePokerShowdown(state: PokerState): PokerState {
  const contenders = state.players.filter((p) => !p.folded);
  const deck = [...state.deck];
  const community = [...state.community];
  while (community.length < 5 && contenders.length > 1 && deck.length > 0) {
    community.push(deck.pop()!);
  }

  let winners: PokerPlayer[] = [];
  let bestHandName = "";

  if (contenders.length === 1) {
    winners = [contenders[0]!];
    bestHandName = "los demás se retiraron";
  } else {
    let bestEval: PokerHandRank | null = null;
    for (const p of contenders) {
      const ev = evaluatePokerHand([...p.hand, ...community]);
      if (!bestEval) {
        bestEval = ev;
        winners = [p];
      } else {
        const cmp = compareRank(ev, bestEval);
        if (cmp > 0) {
          bestEval = ev;
          winners = [p];
        } else if (cmp === 0) {
          winners.push(p);
        }
      }
    }
    bestHandName = bestEval?.name ?? "Carta Alta";
  }

  const share = Math.floor(state.pot / Math.max(1, winners.length));
  const rem = state.pot - share * winners.length;
  const winIds = new Set(winners.map((w) => w.id));
  const players = state.players.map((p) => {
    if (!winIds.has(p.id)) return p;
    const extra = p.id === winners[0]!.id ? rem : 0;
    return { ...p, chips: p.chips + share + extra };
  });

  const alive = players.filter((p) => p.chips > 0);
  const winNames = winners.map((w) => w.name).join(" y ");
  const summary = `🏆 ${winNames} gana $${state.pot} (${bestHandName})`;

  return {
    ...state,
    street: "showdown",
    deck,
    community,
    players,
    pot: 0,
    winnerIds: [...winIds],
    winSummary: summary,
    matchWinnerId: alive.length === 1 ? alive[0]!.id : null,
    log: [summary, ...state.log].slice(0, 14),
  };
}

function advancePokerStreet(state: PokerState): PokerState {
  const deck = [...state.deck];
  const community = [...state.community];
  let nextStreet: PokerState["street"] = "showdown";
  if (state.street === "preflop") {
    community.push(deck.pop()!, deck.pop()!, deck.pop()!);
    nextStreet = "flop";
  } else if (state.street === "flop") {
    community.push(deck.pop()!);
    nextStreet = "turn";
  } else if (state.street === "turn") {
    community.push(deck.pop()!);
    nextStreet = "river";
  } else {
    return settlePokerShowdown(state);
  }

  const players = state.players.map((p) => ({
    ...p,
    bet: 0,
    acted: p.folded || p.allIn,
  }));

  const canActCount = players.filter((p) => !p.folded && !p.allIn).length;
  if (canActCount <= 1) {
    return settlePokerShowdown({ ...state, deck, community, players, currentBet: 0 });
  }

  const firstTurn = nextActivePokerIdx(players, state.dealerIdx);
  return {
    ...state,
    street: nextStreet,
    deck,
    community,
    players,
    currentBet: 0,
    turnIdx: firstTurn >= 0 ? firstTurn : 0,
    log: [`✨ ${nextStreet.toUpperCase()} revelado`, ...state.log].slice(0, 14),
  };
}

export function applyPokerAction(
  state: PokerState,
  action: "check" | "call" | "raise" | "allin" | "fold",
  raiseBy = 40,
): PokerState {
  if (state.street === "showdown") return state;
  const players = state.players.map((p) => ({ ...p }));
  const actor = players[state.turnIdx];
  if (!actor || actor.folded || actor.allIn) return state;

  let pot = state.pot;
  let currentBet = state.currentBet;
  let logMsg = "";

  if (action === "fold") {
    actor.folded = true;
    actor.acted = true;
    actor.lastAction = "Se retira";
    logMsg = `${actor.name} se retira`;
  } else if (action === "check" && actor.bet >= currentBet) {
    actor.acted = true;
    actor.lastAction = "Pasa";
    logMsg = `${actor.name} pasa`;
  } else if (action === "call" || action === "check") {
    const need = Math.max(0, currentBet - actor.bet);
    const pay = Math.min(actor.chips, need);
    actor.chips -= pay;
    actor.bet += pay;
    pot += pay;
    if (actor.chips === 0) actor.allIn = true;
    actor.acted = true;
    actor.lastAction = pay === 0 ? "Pasa" : actor.allIn ? `All-In $${pay}` : `Iguala $${pay}`;
    logMsg = `${actor.name} ${actor.lastAction.toLowerCase()}`;
  } else if (action === "raise") {
    const targetBet = currentBet + Math.max(state.minRaise, raiseBy);
    const need = Math.max(0, targetBet - actor.bet);
    const pay = Math.min(actor.chips, need);
    actor.chips -= pay;
    actor.bet += pay;
    pot += pay;
    if (actor.chips === 0) actor.allIn = true;
    if (actor.bet > currentBet) {
      currentBet = actor.bet;
      for (const p of players) {
        if (p.id !== actor.id && !p.folded && !p.allIn) p.acted = false;
      }
    }
    actor.acted = true;
    actor.lastAction = actor.allIn ? `All-In $${actor.bet}` : `Sube a $${actor.bet}`;
    logMsg = `${actor.name} sube a $${actor.bet}`;
  } else if (action === "allin") {
    const pay = actor.chips;
    actor.chips = 0;
    actor.bet += pay;
    pot += pay;
    actor.allIn = true;
    if (actor.bet > currentBet) {
      currentBet = actor.bet;
      for (const p of players) {
        if (p.id !== actor.id && !p.folded && !p.allIn) p.acted = false;
      }
    }
    actor.acted = true;
    actor.lastAction = `All-In $${actor.bet}`;
    logMsg = `🔥 ${actor.name} va ALL-IN ($${actor.bet})`;
  }

  const nextState: PokerState = {
    ...state,
    players,
    pot,
    currentBet,
    log: [logMsg, ...state.log].slice(0, 14),
  };

  const remaining = players.filter((p) => !p.folded);
  if (remaining.length <= 1) {
    return settlePokerShowdown(nextState);
  }

  const roundDone = players.every((p) => p.folded || p.allIn || (p.acted && p.bet === currentBet));
  if (roundDone) {
    return advancePokerStreet(nextState);
  }

  const nxt = nextActivePokerIdx(players, state.turnIdx);
  if (nxt < 0) return advancePokerStreet(nextState);
  return { ...nextState, turnIdx: nxt };
}

export function pokerBotStep(state: PokerState): PokerState {
  if (state.street === "showdown") return state;
  const bot = state.players[state.turnIdx];
  if (!bot || !bot.isBot) return state;

  const toCall = Math.max(0, state.currentBet - bot.bet);
  const ev = evaluatePokerHand([...bot.hand, ...state.community]);
  const highCard = Math.max(bot.hand[0]?.rank ?? 0, bot.hand[1]?.rank ?? 0);
  const isPair = bot.hand.length === 2 && bot.hand[0]!.rank === bot.hand[1]!.rank;
  const strength = ev.category * 20 + (isPair ? 14 : 0) + highCard;
  const rnd = Math.random();

  if (toCall === 0) {
    if (strength >= 34 && bot.chips > state.minRaise * 2 && rnd < 0.55) {
      return applyPokerAction(state, "raise", state.minRaise * (strength >= 55 ? 2 : 1));
    }
    return applyPokerAction(state, "check");
  }
  if (strength >= 48 && bot.chips > toCall + state.minRaise && rnd < 0.45) {
    return applyPokerAction(state, "raise", state.minRaise);
  }
  if (toCall <= bot.chips * 0.25 || strength >= 24 || rnd < 0.22) {
    return applyPokerAction(state, "call");
  }
  return applyPokerAction(state, "fold");
}

// ============================================================================
// 2. CONQUIÁN CLÁSICO MEXICANO (40 cartas: 1..7, 10, 11, 12 — gana con 9)
// ============================================================================

export const CONQUIAN_ORDER = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;

export function createConquianDeck(): PlayingCardData[] {
  const deck: PlayingCardData[] = [];
  for (const suit of SUIT_IDS) {
    for (const rank of CONQUIAN_ORDER) {
      deck.push({
        id: `cq-${suit}-${rank}`,
        suit,
        rank,
        label: String(rank),
      });
    }
  }
  return shuffle(deck);
}

export interface ConquianMeld {
  id: string;
  kind: "tercia" | "corrida";
  cards: PlayingCardData[];
}

export function isValidConquianMeld(cards: PlayingCardData[]): "tercia" | "corrida" | null {
  if (cards.length < 3) return null;
  // Tercia / Cuarta: 3 o 4 cartas del mismo número y palos distintos
  const sameRank = cards.every((c) => c.rank === cards[0]!.rank);
  if (sameRank && cards.length <= 4) {
    const uniqueSuits = new Set(cards.map((c) => c.suit));
    if (uniqueSuits.size === cards.length) return "tercia";
  }
  // Corrida: 3+ cartas del mismo palo consecutivas en CONQUIAN_ORDER
  const sameSuit = cards.every((c) => c.suit === cards[0]!.suit);
  if (sameSuit) {
    const indices = cards
      .map((c) => CONQUIAN_ORDER.indexOf(c.rank as (typeof CONQUIAN_ORDER)[number]))
      .sort((a, b) => a - b);
    let ok = true;
    for (let i = 1; i < indices.length; i++) {
      if (indices[i]! !== indices[i - 1]! + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return "corrida";
  }
  return null;
}

export function sortConquianCards(cards: PlayingCardData[]): PlayingCardData[] {
  return [...cards].sort((a, b) => {
    const ia = CONQUIAN_ORDER.indexOf(a.rank as (typeof CONQUIAN_ORDER)[number]);
    const ib = CONQUIAN_ORDER.indexOf(b.rank as (typeof CONQUIAN_ORDER)[number]);
    return ia - ib || a.suit.localeCompare(b.suit);
  });
}

export function findPossibleMelds(cards: PlayingCardData[], mustIncludeId?: string): PlayingCardData[][] {
  const results: PlayingCardData[][] = [];
  const seen = new Set<string>();
  const addIfNew = (combo: PlayingCardData[]) => {
    if (mustIncludeId && !combo.some((c) => c.id === mustIncludeId)) return;
    const key = combo.map((c) => c.id).sort().join("|");
    if (!seen.has(key)) {
      seen.add(key);
      results.push(sortConquianCards(combo));
    }
  };

  // Tercias por rango
  const byRank = new Map<number, PlayingCardData[]>();
  for (const c of cards) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }
  for (const arr of byRank.values()) {
    if (arr.length >= 3) {
      addIfNew(arr.slice(0, 3));
      if (arr.length === 4) {
        addIfNew(arr);
        if (mustIncludeId) {
          const req = arr.find((c) => c.id === mustIncludeId);
          if (req) addIfNew([req, ...arr.filter((c) => c.id !== mustIncludeId).slice(0, 2)]);
        }
      }
    }
  }

  // Corridas por palo
  for (const suit of SUIT_IDS) {
    const suited = sortConquianCards(cards.filter((c) => c.suit === suit));
    for (let i = 0; i < suited.length; i++) {
      const run = [suited[i]!];
      let prevIdx = CONQUIAN_ORDER.indexOf(suited[i]!.rank as (typeof CONQUIAN_ORDER)[number]);
      for (let j = i + 1; j < suited.length; j++) {
        const curIdx = CONQUIAN_ORDER.indexOf(suited[j]!.rank as (typeof CONQUIAN_ORDER)[number]);
        if (curIdx === prevIdx + 1) {
          run.push(suited[j]!);
          prevIdx = curIdx;
          if (run.length >= 3) addIfNew([...run]);
        } else {
          break;
        }
      }
    }
  }
  return results;
}

export function canLayOffConquian(card: PlayingCardData, meld: ConquianMeld): boolean {
  return isValidConquianMeld([...meld.cards, card]) !== null;
}

export interface ConquianPlayer {
  id: string;
  name: string;
  isBot: boolean;
  hand: PlayingCardData[];
  melds: ConquianMeld[];
}

export interface ConquianState {
  deck: PlayingCardData[];
  discard: PlayingCardData[];
  revealedCard: PlayingCardData | null; // carta volteada del mazo o tomada del descarte
  players: ConquianPlayer[];
  turnIdx: number;
  step: "draw" | "decide" | "discard" | "finished";
  winnerId: string | null;
  winReason: string;
  log: string[];
}

export function meldedCount(p: ConquianPlayer): number {
  return p.melds.reduce((sum, m) => sum + m.cards.length, 0);
}

export function createConquianState(playerCount = 2, playerName = "Tú"): ConquianState {
  const deck = createConquianDeck();
  const botNames = ["Don Carlos", "Doña Rosa"];
  const count = Math.max(2, Math.min(3, playerCount));
  const players: ConquianPlayer[] = [
    { id: "c0", name: playerName.trim() || "Tú", isBot: false, hand: [], melds: [] },
  ];
  for (let i = 1; i < count; i++) {
    players.push({ id: `c${i}`, name: `${botNames[i - 1]} (Bot)`, isBot: true, hand: [], melds: [] });
  }
  for (let r = 0; r < 8; r++) {
    for (const p of players) p.hand.push(deck.pop()!);
  }
  for (const p of players) p.hand = sortConquianCards(p.hand);

  return {
    deck,
    discard: [],
    revealedCard: null,
    players,
    turnIdx: 0,
    step: "draw",
    winnerId: null,
    winReason: "",
    log: ["🎴 Repartidas 8 cartas. ¡Baja 9 cartas en tercias o corridas para ganar Conquián!"],
  };
}

function checkConquianWin(state: ConquianState): ConquianState {
  const p = state.players[state.turnIdx]!;
  if (meldedCount(p) >= 9) {
    return {
      ...state,
      step: "finished",
      winnerId: p.id,
      winReason: `🏆 ¡CONQUIÁN! ${p.name} bajó sus 9 cartas.`,
      log: [`🏆 ¡CONQUIÁN! ${p.name} gana la partida.`, ...state.log].slice(0, 14),
    };
  }
  return state;
}

export function conquianDrawDeck(state: ConquianState): ConquianState {
  if (state.step !== "draw") return state;
  if (state.deck.length === 0) {
    // Mazo agotado: empate / gana quien tenga más cartas bajadas
    const best = [...state.players].sort((a, b) => meldedCount(b) - meldedCount(a))[0]!;
    return {
      ...state,
      step: "finished",
      winnerId: best.id,
      winReason: `🃏 Mazo agotado: gana ${best.name} con ${meldedCount(best)} cartas bajadas.`,
      log: [`🃏 Se acabó el mazo. Ganador: ${best.name}.`, ...state.log].slice(0, 14),
    };
  }
  const deck = [...state.deck];
  const card = deck.pop()!;
  const p = state.players[state.turnIdx]!;
  return {
    ...state,
    deck,
    revealedCard: card,
    step: "decide",
    log: [`${p.name} voltea ${card.label} del mazo`, ...state.log].slice(0, 14),
  };
}

export function conquianStealDiscard(state: ConquianState): ConquianState {
  if (state.step !== "draw" || state.discard.length === 0) return state;
  const discard = [...state.discard];
  const top = discard.pop()!;
  const p = state.players[state.turnIdx]!;
  // Solo se puede tomar del descarte si forma jugada o pega a una jugada existente
  const canMeld = findPossibleMelds([...p.hand, top], top.id).length > 0;
  const canLay = state.players.some((pl) => pl.melds.some((m) => canLayOffConquian(top, m)));
  if (!canMeld && !canLay) return state;
  return {
    ...state,
    discard,
    revealedCard: top,
    step: "decide",
    log: [`🔥 ${p.name} toma ${top.label} del descarte para bajar`, ...state.log].slice(0, 14),
  };
}

export function conquianPassRevealed(state: ConquianState): ConquianState {
  if (state.step !== "decide" || !state.revealedCard) return state;
  const card = state.revealedCard;
  const p = state.players[state.turnIdx]!;
  return {
    ...state,
    revealedCard: null,
    discard: [...state.discard, card],
    turnIdx: (state.turnIdx + 1) % state.players.length,
    step: "draw",
    log: [`${p.name} pasa ${card.label} al descarte`, ...state.log].slice(0, 14),
  };
}

export function conquianMeldCards(state: ConquianState, cardIds: string[]): ConquianState {
  if (state.step !== "decide" && state.step !== "discard") return state;
  const players = state.players.map((p) => ({
    ...p,
    hand: [...p.hand],
    melds: p.melds.map((m) => ({ ...m, cards: [...m.cards] })),
  }));
  const actor = players[state.turnIdx]!;
  const idSet = new Set(cardIds);
  const pool = [...actor.hand, ...(state.revealedCard ? [state.revealedCard] : [])];
  const chosen = pool.filter((c) => idSet.has(c.id));
  const kind = isValidConquianMeld(chosen);
  if (!kind) return state;

  const usedRevealed = Boolean(state.revealedCard && idSet.has(state.revealedCard.id));
  actor.hand = actor.hand.filter((c) => !idSet.has(c.id));
  actor.melds.push({
    id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    kind,
    cards: sortConquianCards(chosen),
  });

  const nextState: ConquianState = {
    ...state,
    players,
    revealedCard: usedRevealed ? null : state.revealedCard,
    step: usedRevealed ? (actor.hand.length === 0 ? "draw" : "discard") : state.step,
    log: [
      `✨ ${actor.name} baja ${kind === "tercia" ? "Tercia" : "Corrida"} (${chosen.map((c) => c.label).join("-")})`,
      ...state.log,
    ].slice(0, 14),
  };

  const checked = checkConquianWin(nextState);
  if (checked.step === "finished") return checked;
  if (usedRevealed && actor.hand.length === 0) {
    return { ...checked, turnIdx: (checked.turnIdx + 1) % checked.players.length, step: "draw" };
  }
  return checked;
}

export function conquianLayOffRevealed(state: ConquianState, targetMeldId: string): ConquianState {
  if (state.step !== "decide" || !state.revealedCard) return state;
  const card = state.revealedCard;
  const players = state.players.map((p) => ({
    ...p,
    hand: [...p.hand],
    melds: p.melds.map((m) => ({ ...m, cards: [...m.cards] })),
  }));
  const actor = players[state.turnIdx]!;
  const meld = actor.melds.find((m) => m.id === targetMeldId);
  if (!meld || !canLayOffConquian(card, meld)) return state;
  meld.cards = sortConquianCards([...meld.cards, card]);

  const nextState: ConquianState = {
    ...state,
    players,
    revealedCard: null,
    step: actor.hand.length === 0 ? "draw" : "discard",
    log: [`📌 ${actor.name} pega ${card.label} a su jugada`, ...state.log].slice(0, 14),
  };
  const checked = checkConquianWin(nextState);
  if (checked.step === "finished") return checked;
  if (actor.hand.length === 0) {
    return { ...checked, turnIdx: (checked.turnIdx + 1) % checked.players.length, step: "draw" };
  }
  return checked;
}

export function conquianDiscard(state: ConquianState, cardId: string): ConquianState {
  if (state.step !== "discard") return state;
  const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
  const actor = players[state.turnIdx]!;
  const idx = actor.hand.findIndex((c) => c.id === cardId);
  if (idx < 0) return state;
  const [card] = actor.hand.splice(idx, 1);
  return {
    ...state,
    players,
    discard: [...state.discard, card!],
    turnIdx: (state.turnIdx + 1) % players.length,
    step: "draw",
    log: [`${actor.name} descarta ${card!.label}`, ...state.log].slice(0, 14),
  };
}

export function conquianBotStep(state: ConquianState): ConquianState {
  if (state.step === "finished") return state;
  const bot = state.players[state.turnIdx]!;
  if (!bot.isBot) return state;

  if (state.step === "draw") {
    const top = state.discard[state.discard.length - 1];
    if (top) {
      const canMeld = findPossibleMelds([...bot.hand, top], top.id).length > 0;
      const canLay = bot.melds.some((m) => canLayOffConquian(top, m));
      if (canMeld || canLay) return conquianStealDiscard(state);
    }
    return conquianDrawDeck(state);
  }

  if (state.step === "decide") {
    // 1. Primero bajar cualquier jugada completa que ya tenga en la mano
    const handMelds = findPossibleMelds(bot.hand);
    if (handMelds.length > 0) {
      return conquianMeldCards(state, handMelds[0]!.map((c) => c.id));
    }
    // 2. Usar carta volteada para bajar jugada
    if (state.revealedCard) {
      const withRev = findPossibleMelds([...bot.hand, state.revealedCard], state.revealedCard.id);
      if (withRev.length > 0) {
        return conquianMeldCards(state, withRev[0]!.map((c) => c.id));
      }
      // 3. Pegar carta volteada a una jugada propia existente
      const layMeld = bot.melds.find((m) => canLayOffConquian(state.revealedCard!, m));
      if (layMeld) {
        return conquianLayOffRevealed(state, layMeld.id);
      }
    }
    return conquianPassRevealed(state);
  }

  if (state.step === "discard") {
    // Descartar carta menos conectada
    const card = bot.hand[bot.hand.length - 1]!;
    return conquianDiscard(state, card.id);
  }

  return state;
}
