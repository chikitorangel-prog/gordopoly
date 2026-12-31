// Motor de juego: reglas clásicas de Monopoly con la ambientación de cada
// tablero físico, la regla Pokémon Power de 1999/2001 y el motor de captura
// de la edición 2024. Todo el estado vive en GameState (JSON en la DB).

import {
  getBoard,
  type BoardDef,
  type GameState,
  type Pending,
  type Seat,
  type SpaceDef,
  type Trade,
} from "./boards";

export type GameAction =
  | { type: "roll" }
  | { type: "buy" }
  | { type: "decline" }
  | { type: "bid"; amount: number }
  | { type: "passBid" }
  | { type: "endTurn" }
  | { type: "jailPay" }
  | { type: "jailCard" }
  | { type: "build"; space: number }
  | { type: "sellBuilding"; space: number }
  | { type: "mortgage"; space: number }
  | { type: "unmortgage"; space: number }
  | { type: "sellLocation"; space: number }
  | { type: "payDebt" }
  | { type: "bankrupt" }
  | { type: "powerUse" }
  | { type: "powerSkip" }
  | { type: "teleportTo"; space: number }
  | { type: "duelTarget"; space: number }
  | { type: "explore" }
  | { type: "battle" }
  | { type: "catchReroll" }
  | { type: "catchEnd" }
  | { type: "laprasTo"; space: number }
  | { type: "laprasStay" };

const rnd = (n: number) => Math.floor(Math.random() * n);
const die = () => 1 + rnd(6);

export function boardOf(state: GameState): BoardDef {
  return getBoard(state.boardId);
}
export function seatById(state: GameState, id: string): Seat | undefined {
  return state.seats.find((s) => s.id === id);
}
export function currentSeat(state: GameState): Seat | undefined {
  return state.seats[state.current];
}
export function aliveSeats(state: GameState): Seat[] {
  return state.seats.filter((s) => !s.bankrupt);
}
export function moneyLabel(state: GameState, amount: number): string {
  const b = boardOf(state);
  if (b.mode === "catch") return `${amount} Poké Ball${amount === 1 ? "" : "s"}`;
  return `${b.currencySymbol ?? "₽"}${amount}`;
}

function log(state: GameState, text: string, kind: GameState["log"][number]["kind"] = "system") {
  state.logSeq += 1;
  state.log.push({ id: state.logSeq, text, kind });
  if (state.log.length > 90) state.log = state.log.slice(-90);
}

export function groupSpaces(board: BoardDef, group: string): SpaceDef[] {
  return board.spaces.filter((s) => s.group === group);
}
export function ownsGroup(state: GameState, seatId: string, group: string): boolean {
  const spaces = groupSpaces(boardOf(state), group);
  return spaces.length > 0 && spaces.every((s) => state.owners[String(s.index)] === seatId);
}
export function buildingsOn(state: GameState, space: number): number {
  return state.buildings[String(space)] ?? 0;
}

export function rentFor(state: GameState, space: SpaceDef, diceSum: number): number {
  const board = boardOf(state);
  const ownerId = state.owners[String(space.index)];
  if (!ownerId || state.mortgaged[String(space.index)]) return 0;
  if (space.kind === "location") return space.price ?? 0;
  if (space.kind === "railroad") {
    const count = board.spaces.filter(
      (s) => s.kind === "railroad" && state.owners[String(s.index)] === ownerId,
    ).length;
    return [0, 25, 50, 100, 200][count] ?? 200;
  }
  if (space.kind === "utility") {
    const count = board.spaces.filter(
      (s) => s.kind === "utility" && state.owners[String(s.index)] === ownerId,
    ).length;
    return diceSum * (count >= 2 ? 10 : 4);
  }
  const level = buildingsOn(state, space.index);
  const rents = space.rents ?? [0];
  if (level > 0) return rents[level] ?? rents[rents.length - 1] ?? 0;
  const base = rents[0] ?? 0;
  return space.group && ownsGroup(state, ownerId, space.group) ? base * 2 : base;
}

export function netWorth(state: GameState, seat: Seat): number {
  const board = boardOf(state);
  let total = seat.money;
  for (const space of board.spaces) {
    if (state.owners[String(space.index)] !== seat.id) continue;
    const price = space.price ?? 0;
    total += state.mortgaged[String(space.index)] ? Math.floor(price / 2) : price;
    total += buildingsOn(state, space.index) * (space.houseCost ?? 0);
  }
  return total;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

export function isPowerDoublesEnabled(state: GameState): boolean {
  const board = boardOf(state);
  if (board.mode !== "classic") return false;
  return state.rules?.powerDoubles ?? true;
}

export function startGame(state: GameState) {
  const board = boardOf(state);
  const rules = state.rules ?? {};
  state.rules = {
    startMoney:
      board.mode === "classic"
        ? (rules.startMoney && rules.startMoney >= 500 ? rules.startMoney : board.startMoney)
        : board.startMoney,
    winMoneyTarget: rules.winMoneyTarget ?? 0,
    winPropsTarget: rules.winPropsTarget ?? 0,
    winGroupsTarget: rules.winGroupsTarget ?? 0,
    timeLimitMinutes: rules.timeLimitMinutes ?? 0,
    freeParkingPot: rules.freeParkingPot ?? false,
    exactGoBonus: rules.exactGoBonus ?? false,
    powerDoubles: board.mode === "classic" ? (rules.powerDoubles ?? true) : false,
  };
  state.phase = "playing";
  state.current = 0;
  state.turnPhase = "roll";
  state.extraRoll = false;
  state.rolledThisTurn = false;
  state.doublesCount = 0;
  state.lastDice = null;
  state.lastDiceSeatId = null;
  state.owners = {};
  state.buildings = {};
  state.mortgaged = {};
  state.pending = null;
  state.trades = [];
  state.freeParkingPot = 0;
  const nowMs = Date.now();
  state.startedAt = new Date(nowMs).toISOString();
  state.endsAt =
    state.rules.timeLimitMinutes && state.rules.timeLimitMinutes > 0
      ? new Date(nowMs + state.rules.timeLimitMinutes * 60_000).toISOString()
      : null;
  state.winnerSeatId = null;
  state.winReason = null;
  state.lastCard = null;
  state.decks = {
    chance: shuffle(Array.from({ length: 16 }, (_, i) => i)),
    community: shuffle(Array.from({ length: 16 }, (_, i) => i)),
  };
  state.wildRemaining = {};
  if (board.wild) {
    for (const [typeId, list] of Object.entries(board.wild)) {
      state.wildRemaining[typeId] = list.map((w) => w.dex);
    }
  }
  const initialMoney = state.rules.startMoney ?? board.startMoney;
  for (const seat of state.seats) {
    seat.money = initialMoney;
    seat.pos = 0;
    seat.inJail = false;
    seat.jailTurns = 0;
    seat.jailCards = 0;
    seat.bankrupt = false;
    seat.caught = [];
  }
  const ruleNotes: string[] = [];
  if (state.rules.winMoneyTarget) ruleNotes.push(`meta ${moneyLabel(state, state.rules.winMoneyTarget)}`);
  if (state.rules.winPropsTarget) ruleNotes.push(`meta ${state.rules.winPropsTarget} propiedades`);
  if (state.rules.winGroupsTarget) ruleNotes.push(`meta ${state.rules.winGroupsTarget} gimnasios`);
  if (state.rules.timeLimitMinutes) ruleNotes.push(`tiempo ${state.rules.timeLimitMinutes} min`);
  if (state.rules.powerDoubles) ruleNotes.push("Poderes de dobles activos (2+2 = Mewtwo)");
  const extraTxt = ruleNotes.length > 0 ? ` Reglas: ${ruleNotes.join(" · ")}.` : "";
  log(state, `¡Empieza la partida en ${board.title}! ${state.seats[0]?.name ?? ""} tira primero.${extraTxt}`);
}

export function checkTimeExpired(state: GameState): boolean {
  if (state.phase !== "playing" || !state.endsAt) return false;
  if (Date.now() < Date.parse(state.endsAt)) return false;
  const alive = aliveSeats(state);
  if (alive.length === 0) return false;
  const ranked = [...alive].sort((a, b) => netWorth(state, b) - netWorth(state, a));
  const champ = ranked[0] as Seat;
  state.phase = "finished";
  state.winnerSeatId = champ.id;
  state.winReason = `⏱️ Se acabó el tiempo (${state.rules?.timeLimitMinutes ?? 0} min): ${champ.name} acumuló el mayor patrimonio (${moneyLabel(state, netWorth(state, champ))}).`;
  state.pending = null;
  log(state, `⏱️ ¡Tiempo terminado! Gana ${champ.name} con patrimonio de ${moneyLabel(state, netWorth(state, champ))}.`);
  return true;
}

export function checkWinner(state: GameState): boolean {
  if (state.phase !== "playing") return true;
  if (checkTimeExpired(state)) return true;
  const board = boardOf(state);
  const alive = aliveSeats(state);
  const rules = state.rules;

  if (board.mode === "catch") {
    const champ = alive.find(
      (s) => new Set(s.caught.map((c) => c.typeId)).size >= 8,
    );
    if (champ) {
      state.phase = "finished";
      state.winnerSeatId = champ.id;
      state.winReason = "Completó su registro con un Pokémon de cada tipo.";
      log(state, `🏆 ${champ.name} completó su registro de 8 tipos y gana la partida.`);
      return true;
    }
  }

  // Meta de dinero
  if (rules?.winMoneyTarget && rules.winMoneyTarget > 0) {
    const rich = alive.find((s) => s.money >= rules.winMoneyTarget!);
    if (rich) {
      state.phase = "finished";
      state.winnerSeatId = rich.id;
      state.pending = null;
      state.winReason = `Alcanzó la meta de ${moneyLabel(state, rules.winMoneyTarget)} primero (con ${moneyLabel(state, rich.money)}).`;
      log(state, `🏆 ${rich.name} alcanzó la meta de ${moneyLabel(state, rules.winMoneyTarget)} y gana la partida.`);
      return true;
    }
  }

  // Meta de cantidad de propiedades / ubicaciones
  if (rules?.winPropsTarget && rules.winPropsTarget > 0) {
    for (const s of alive) {
      const ownedCount = Object.values(state.owners).filter((oid) => oid === s.id).length;
      if (ownedCount >= rules.winPropsTarget) {
        state.phase = "finished";
        state.winnerSeatId = s.id;
        state.pending = null;
        state.winReason = `Juntó ${ownedCount} propiedades y alcanzó la meta de ${rules.winPropsTarget}.`;
        log(state, `🏆 ${s.name} llegó a ${ownedCount} propiedades y gana la partida.`);
        return true;
      }
    }
  }

  // Meta de gimnasios / grupos completos
  if (rules?.winGroupsTarget && rules.winGroupsTarget > 0) {
    for (const s of alive) {
      const completed = board.groups.filter((g) => ownsGroup(state, s.id, g.id)).length;
      if (completed >= rules.winGroupsTarget) {
        state.phase = "finished";
        state.winnerSeatId = s.id;
        state.pending = null;
        state.winReason = `Completó ${completed} gimnasios/grupos de color (meta: ${rules.winGroupsTarget}).`;
        log(state, `🏆 ${s.name} completó ${completed} gimnasios y gana la partida.`);
        return true;
      }
    }
  }

  if (alive.length === 1 && state.seats.length > 1) {
    const champ = alive[0] as Seat;
    state.phase = "finished";
    state.winnerSeatId = champ.id;
    state.winReason =
      board.mode === "catch"
        ? "Fue el último entrenador con Poké Balls."
        : "Fue el último entrenador en pie; los demás quebraron.";
    log(state, `🏆 ${champ.name} gana la partida.`);
    return true;
  }
  return false;
}

// Cobra a un jugador; si no le alcanza, crea la deuda pendiente.
function charge(
  state: GameState,
  seat: Seat,
  amount: number,
  toSeatId: string | null,
  reason: string,
  opts?: {
    distribute?: { seatId: string; amount: number }[];
    resume?: Extract<Pending, { kind: "debt" }>["resume"];
  },
): boolean {
  if (amount <= 0) return true;
  if (seat.money >= amount) {
    seat.money -= amount;
    if (opts?.distribute) {
      for (const d of opts.distribute) {
        const target = seatById(state, d.seatId);
        if (target) target.money += d.amount;
      }
    } else if (toSeatId) {
      const target = seatById(state, toSeatId);
      if (target) target.money += amount;
    }
    return true;
  }
  state.pending = {
    kind: "debt",
    seatId: seat.id,
    amount,
    toSeatId,
    reason,
    distribute: opts?.distribute,
    resume: opts?.resume ?? { kind: "none" },
  };
  state.turnPhase = "pending";
  log(
    state,
    `${seat.name} debe ${moneyLabel(state, amount)} (${reason}) y no le alcanza: tiene que hipotecar, vender o declararse en bancarrota.`,
    "money",
  );
  return false;
}

function afterResolution(state: GameState) {
  if (state.phase !== "playing") return;
  if (checkWinner(state)) return;
  if (state.pending) {
    state.turnPhase = "pending";
    return;
  }
  const seat = currentSeat(state);
  if (!seat || seat.bankrupt) {
    advanceTurn(state);
    return;
  }
  state.turnPhase = state.extraRoll ? "roll" : "post";
}

function advanceTurn(state: GameState) {
  if (checkWinner(state)) return;
  const n = state.seats.length;
  for (let step = 1; step <= n; step++) {
    const idx = (state.current + step) % n;
    if (!state.seats[idx]?.bankrupt) {
      state.current = idx;
      break;
    }
  }
  state.doublesCount = 0;
  state.extraRoll = false;
  state.rolledThisTurn = false;
  state.pending = null;
  delete (state as GameState & { pendingPowerDice?: number }).pendingPowerDice;
  state.turnPhase = "roll";
  const seat = currentSeat(state);
  if (seat) log(state, `Turno de ${seat.name}.`);
}

function sendToJail(state: GameState, seat: Seat) {
  const board = boardOf(state);
  const jail = board.spaces.find((s) => s.kind === "jail");
  seat.pos = jail?.index ?? 10;
  seat.inJail = true;
  seat.jailTurns = 0;
  state.extraRoll = false;
  state.doublesCount = 0;
  log(state, `${seat.name} va directo a la cárcel.`, "move");
}

function moveBy(state: GameState, seat: Seat, steps: number, resolve = true) {
  const board = boardOf(state);
  const total = board.spaces.length;
  const from = seat.pos;
  const raw = from + steps;
  seat.pos = ((raw % total) + total) % total;
  if (steps > 0 && raw >= total) {
    seat.money += board.goMoney;
    log(state, `${seat.name} pasa por la SALIDA y cobra ${moneyLabel(state, board.goMoney)}.`, "money");
    if (state.rules?.exactGoBonus && seat.pos === 0) {
      seat.money += board.goMoney;
      log(state, `🎯 ¡${seat.name} cayó exacto en SALIDA! Bono doble de +${moneyLabel(state, board.goMoney)}.`, "money");
    }
  }
  const space = board.spaces[seat.pos] as SpaceDef;
  log(state, `${seat.name} avanza a ${space.name}.`, "move");
  if (resolve) resolveSpace(state, seat, space);
}

function moveTo(state: GameState, seat: Seat, target: number, collectGo = true) {
  const board = boardOf(state);
  if (collectGo && target < seat.pos) {
    seat.money += board.goMoney;
    log(state, `${seat.name} pasa por la SALIDA y cobra ${moneyLabel(state, board.goMoney)}.`, "money");
  }
  seat.pos = target;
  const space = board.spaces[target] as SpaceDef;
  log(state, `${seat.name} va a ${space.name}.`, "move");
  resolveSpace(state, seat, space);
}

// ---------- Resolución de casillas ----------

function resolveSpace(state: GameState, seat: Seat, space: SpaceDef, rentMultiplier = 1) {
  const board = boardOf(state);
  switch (space.kind) {
    case "go":
    case "jail":
      afterResolution(state);
      return;
    case "free": {
      if (state.rules?.freeParkingPot && (state.freeParkingPot ?? 0) > 0) {
        const pot = state.freeParkingPot ?? 0;
        seat.money += pot;
        state.freeParkingPot = 0;
        log(state, `🅿️ ¡${seat.name} se lleva el bote de Estacionamiento Libre: ${moneyLabel(state, pot)}!`, "money");
      }
      afterResolution(state);
      return;
    }
    case "gotojail":
      sendToJail(state, seat);
      afterResolution(state);
      return;
    case "tax": {
      const amount = space.taxAmount ?? 0;
      if (state.rules?.freeParkingPot && amount > 0) {
        state.freeParkingPot = (state.freeParkingPot ?? 0) + amount;
        log(state, `${space.name} ${seat.name} aporta ${moneyLabel(state, amount)} al bote de Estacionamiento Libre.`, "money");
      } else {
        log(state, `${space.name} ${seat.name} paga ${moneyLabel(state, amount)} al banco.`, "money");
      }
      charge(state, seat, amount, null, space.name);
      afterResolution(state);
      return;
    }
    case "chance":
    case "adventure":
      drawCard(state, seat, "chance");
      return;
    case "community":
    case "challenge":
      drawCard(state, seat, "community");
      return;
    case "lapras":
      state.pending = { kind: "lapras", seatId: seat.id, from: space.index };
      state.turnPhase = "pending";
      log(state, `${seat.name} se sube a Lapras y puede navegar adelante.`, "move");
      return;
    case "location": {
      const ownerId = state.owners[String(space.index)];
      if (!ownerId) {
        const cost = space.price ?? 0;
        if (seat.money >= cost) {
          seat.money -= cost;
          state.owners[String(space.index)] = seat.id;
          log(state, `${seat.name} toma el control de ${space.name} por ${cost} Poké Balls y explora.`, "money");
          catchRoll(state, seat, space, 0);
        } else {
          log(state, `${seat.name} no puede pagar ${space.name}: sale a subasta.`, "money");
          startAuction(state, seat, space);
        }
      } else if (ownerId === seat.id) {
        log(state, `${seat.name} explora ${space.name} gratis, es su ubicación.`, "catch");
        catchRoll(state, seat, space, 0);
      } else {
        state.pending = { kind: "exploreChoice", seatId: seat.id, space: space.index };
        state.turnPhase = "pending";
        const owner = seatById(state, ownerId);
        log(state, `${space.name} la controla ${owner?.name ?? "un rival"}: ${seat.name} puede explorar pagando ${space.price} o batallar.`, "battle");
      }
      return;
    }
    case "property":
    case "railroad":
    case "utility": {
      const ownerId = state.owners[String(space.index)];
      if (!ownerId) {
        state.pending = { kind: "buy", seatId: seat.id, space: space.index };
        state.turnPhase = "pending";
        log(state, `${space.name} está libre por ${moneyLabel(state, space.price ?? 0)}. ¿Lo compra ${seat.name}?`);
        return;
      }
      if (ownerId === seat.id) {
        log(state, `${space.name} ya es de ${seat.name}.`);
        afterResolution(state);
        return;
      }
      if (state.mortgaged[String(space.index)]) {
        log(state, `${space.name} está hipotecado: no se paga renta.`);
        afterResolution(state);
        return;
      }
      const diceSum = state.lastDice ? state.lastDice[0] + state.lastDice[1] : 7;
      const rent = rentFor(state, space, diceSum) * rentMultiplier;
      const owner = seatById(state, ownerId);
      log(state, `${seat.name} paga ${moneyLabel(state, rent)} de renta a ${owner?.name ?? "su dueño"} por ${space.name}.`, "money");
      charge(state, seat, rent, ownerId, `renta de ${space.name}`);
      afterResolution(state);
      return;
    }
  }
  void board;
}

function startAuction(state: GameState, forSeat: Seat, space: SpaceDef) {
  const active = aliveSeats(state).map((s) => s.id);
  const order = state.seats.map((s) => s.id);
  const startIdx = order.indexOf(forSeat.id);
  let turnSeatId = active[0] ?? forSeat.id;
  for (let step = 1; step <= order.length; step++) {
    const candidate = order[(startIdx + step) % order.length] as string;
    if (active.includes(candidate)) {
      turnSeatId = candidate;
      break;
    }
  }
  state.pending = {
    kind: "auction",
    space: space.index,
    bid: 0,
    bidderId: null,
    activeIds: active,
    turnSeatId,
    forSeatId: forSeat.id,
  };
  state.turnPhase = "pending";
  log(state, `Subasta por ${space.name}: la puja empieza en ${moneyLabel(state, boardOf(state).mode === "catch" ? 1 : 10)}.`, "money");
}

function auctionNextTurn(state: GameState) {
  const pending = state.pending;
  if (!pending || pending.kind !== "auction") return;
  const board = boardOf(state);
  const space = board.spaces[pending.space] as SpaceDef;
  if (pending.activeIds.length === 0 || (pending.activeIds.length === 1 && pending.bidderId === pending.activeIds[0])) {
    if (pending.bidderId && pending.bid > 0) {
      const winner = seatById(state, pending.bidderId);
      if (winner) {
        winner.money -= pending.bid;
        state.owners[String(space.index)] = winner.id;
        log(state, `${winner.name} gana la subasta de ${space.name} por ${moneyLabel(state, pending.bid)}.`, "money");
      }
    } else {
      log(state, `Nadie pujó por ${space.name}; sigue libre.`, "money");
    }
    state.pending = null;
    afterResolution(state);
    return;
  }
  const order = state.seats.map((s) => s.id);
  const from = order.indexOf(pending.turnSeatId);
  for (let step = 1; step <= order.length; step++) {
    const candidate = order[(from + step) % order.length] as string;
    if (pending.activeIds.includes(candidate) && candidate !== pending.bidderId) {
      pending.turnSeatId = candidate;
      return;
    }
  }
  // Solo queda el mejor postor activo.
  pending.activeIds = pending.bidderId ? [pending.bidderId] : [];
  auctionNextTurn(state);
}

// ---------- Captura 2024 ----------

function catchRoll(state: GameState, seat: Seat, space: SpaceDef, attempts: number) {
  const board = boardOf(state);
  const typeId = space.typeId ?? "";
  const pool = state.wildRemaining[typeId] ?? [];
  const success = Math.random() < 0.5;
  if (success && pool.length > 0) {
    const pickIdx = rnd(pool.length);
    const dex = pool[pickIdx] as number;
    pool.splice(pickIdx, 1);
    state.wildRemaining[typeId] = pool;
    const wild = board.wild?.[typeId]?.find((w) => w.dex === dex);
    const name = wild?.name ?? "Pokémon";
    seat.caught.push({ typeId, dex, name });
    const types = new Set(seat.caught.map((c) => c.typeId)).size;
    log(state, `🎉 ¡${seat.name} capturó a ${name} en ${space.name}! Lleva ${types} de 8 tipos.`, "catch");
    state.pending = null;
    afterResolution(state);
    return;
  }
  if (success && pool.length === 0) {
    log(state, `Ya no quedan Pokémon de ese tipo por capturar en ${space.name}.`, "catch");
    state.pending = null;
    afterResolution(state);
    return;
  }
  log(state, `El dado de captura salió en X: ${seat.name} no capturó nada en ${space.name}. Puede reintentar por 1 Poké Ball.`, "catch");
  state.pending = { kind: "catch", seatId: seat.id, space: space.index, attempts: attempts + 1 };
  state.turnPhase = "pending";
}

function battleLocation(state: GameState, seat: Seat, space: SpaceDef) {
  const ownerId = state.owners[String(space.index)];
  const owner = ownerId ? seatById(state, ownerId) : undefined;
  if (!owner) {
    afterResolution(state);
    return;
  }
  const myRoll = die() + seat.caught.length + 1;
  const ownerRoll = die() + owner.caught.length + 1;
  log(state, `⚔️ Batalla por ${space.name}: ${seat.name} suma ${myRoll} contra ${ownerRoll} de ${owner.name}.`, "battle");
  if (myRoll > ownerRoll) {
    const protectedSet = space.group ? ownsGroup(state, owner.id, space.group) : false;
    if (protectedSet) {
      log(state, `${owner.name} tiene el set completo de ese color: ${space.name} no cambia de manos.`, "battle");
    } else {
      state.owners[String(space.index)] = seat.id;
      log(state, `${seat.name} gana la batalla y se queda con ${space.name} sin pagar.`, "battle");
    }
    state.pending = null;
    afterResolution(state);
  } else {
    const fee = space.price ?? 0;
    log(state, `${owner.name} defiende ${space.name}: ${seat.name} paga la cuota de batalla de ${fee} Poké Balls.`, "battle");
    state.pending = null;
    charge(state, seat, fee, owner.id, `cuota de batalla en ${space.name}`);
    afterResolution(state);
  }
}

// ---------- Cartas ----------

type CardEffect =
  | "go" | "advance39" | "advance24" | "advance11" | "nearestUtil" | "nearestRail"
  | "bank50" | "jailCard" | "back3" | "jail" | "repairs25" | "tax15" | "advance5"
  | "payEach50" | "collect150" | "bank200" | "pay50" | "stock50" | "holiday100"
  | "refund20" | "birthday10" | "insurance100" | "hospital100" | "school50"
  | "consult25" | "repairs40" | "beauty10" | "inherit100"
  | "balls2" | "balls1" | "balls3" | "lose1" | "lose2" | "forward3" | "back2"
  | "collectEach1" | "payEach1";

const CHANCE_CARDS: { effect: CardEffect; text: (b: BoardDef) => string }[] = [
  { effect: "go", text: () => "¡Avanza hasta la SALIDA y cobra ₽200!" },
  { effect: "advance39", text: (b) => `Avanza hasta ${b.spaces[39]?.name}, la casilla más cara del tablero.` },
  { effect: "advance24", text: (b) => `Avanza hasta ${b.spaces[24]?.name}. Si pasas por la SALIDA, cobra ₽200.` },
  { effect: "advance11", text: (b) => `Avanza hasta ${b.spaces[11]?.name}. Si pasas por la SALIDA, cobra ₽200.` },
  { effect: "nearestUtil", text: () => "Avanza al servicio más cercano. Si tiene dueño, tira los dados y paga 10 veces el resultado." },
  { effect: "nearestRail", text: () => "Avanza a la Poké Ball más cercana. Si tiene dueño, paga el doble de renta." },
  { effect: "bank50", text: () => "El banco te paga un dividendo de ₽50." },
  { effect: "jailCard", text: () => "Guarda esta carta: sales de la cárcel gratis cuando la necesites." },
  { effect: "back3", text: () => "Retrocede 3 casillas." },
  { effect: "jail", text: () => "Ve directo a la cárcel. No pases por la SALIDA ni cobres ₽200." },
  { effect: "repairs25", text: (b) => `Reparaciones generales: paga ₽25 por cada ${b.houseName} y ₽100 por cada ${b.hotelName}.` },
  { effect: "tax15", text: () => "Paga un impuesto de ₽15." },
  { effect: "advance5", text: (b) => `Avanza hasta ${b.spaces[5]?.name}. Si pasas por la SALIDA, cobra ₽200.` },
  { effect: "nearestRail", text: () => "Avanza a la Poké Ball más cercana. Si tiene dueño, paga el doble de renta." },
  { effect: "payEach50", text: () => "Te eligieron presidente de la Liga: paga ₽50 a cada entrenador." },
  { effect: "collect150", text: () => "Tu préstamo venció: cobra ₽150 del banco." },
];

const COMMUNITY_CARDS: { effect: CardEffect; text: (b: BoardDef) => string }[] = [
  { effect: "go", text: () => "¡Avanza hasta la SALIDA y cobra ₽200!" },
  { effect: "bank200", text: () => "Error del banco a tu favor: cobra ₽200." },
  { effect: "pay50", text: () => "Paga ₽50 de gastos médicos en el Centro Pokémon." },
  { effect: "stock50", text: () => "Vendiste tus acciones de Silph S.A.: cobra ₽50." },
  { effect: "jailCard", text: () => "Guarda esta carta: sales de la cárcel gratis cuando la necesites." },
  { effect: "jail", text: () => "Ve directo a la cárcel. No pases por la SALIDA ni cobres ₽200." },
  { effect: "holiday100", text: () => "Fondo de vacaciones: cobra ₽100." },
  { effect: "refund20", text: () => "Devolución de impuestos: cobra ₽20." },
  { effect: "birthday10", text: () => "¡Es tu cumpleaños! Cada entrenador te da ₽10." },
  { effect: "insurance100", text: () => "Venció tu seguro: cobra ₽100." },
  { effect: "hospital100", text: () => "Paga ₽100 de hospital." },
  { effect: "school50", text: () => "Paga ₽50 de colegiatura de la Escuela Pokémon." },
  { effect: "consult25", text: () => "Recibes ₽25 por asesorar a un entrenador novato." },
  { effect: "repairs40", text: (b) => `Reparación de calles: paga ₽40 por cada ${b.houseName} y ₽115 por cada ${b.hotelName}.` },
  { effect: "beauty10", text: () => "Ganaste el segundo premio en un concurso de belleza Pokémon: cobra ₽10." },
  { effect: "inherit100", text: () => "Heredaste ₽100." },
];

const ADVENTURE_CARDS: { effect: CardEffect; text: (b: BoardDef) => string }[] = [
  { effect: "balls2", text: () => "Encontraste Poké Balls en el camino: toma 2 del banco." },
  { effect: "balls1", text: () => "Un entrenador te regala 1 Poké Ball." },
  { effect: "go", text: () => "¡Avanza hasta la SALIDA y cobra 2 Poké Balls!" },
  { effect: "forward3", text: () => "Un atajo entre la hierba alta: avanza 3 casillas." },
  { effect: "back2", text: () => "Te perdiste en el bosque: retrocede 2 casillas." },
  { effect: "jailCard", text: () => "Guarda esta carta: sales de la cárcel gratis cuando la necesites." },
  { effect: "lose1", text: () => "Se te cayó una Poké Ball al río: pierde 1." },
  { effect: "collectEach1", text: () => "Ganaste un mini torneo: cada entrenador te da 1 Poké Ball." },
  { effect: "balls3", text: () => "¡Jackpot en la tienda! Toma 3 Poké Balls del banco." },
  { effect: "jail", text: () => "El Equipo Rocket te atrapó: ve directo a la cárcel." },
  { effect: "balls1", text: () => "Ayudaste a la Profesora: toma 1 Poké Ball." },
  { effect: "forward3", text: () => "Lapras te da un aventón corto: avanza 3 casillas." },
  { effect: "lose2", text: () => "Un Snorlax bloqueó el camino y gastaste Poké Balls: pierde 2." },
  { effect: "balls2", text: () => "Vendiste bayas en el mercado: toma 2 Poké Balls." },
  { effect: "payEach1", text: () => "Invitaste la comida a todos: paga 1 Poké Ball a cada entrenador." },
  { effect: "balls1", text: () => "Encontraste 1 Poké Ball bajo un árbol." },
];

const CHALLENGE_CARDS: { effect: CardEffect; text: (b: BoardDef) => string }[] = [
  { effect: "balls2", text: () => "¡Ganaste el desafío de captura! Toma 2 Poké Balls." },
  { effect: "lose1", text: () => "Perdiste el desafío: paga 1 Poké Ball al banco." },
  { effect: "balls1", text: () => "Segundo lugar en el desafío: toma 1 Poké Ball." },
  { effect: "collectEach1", text: () => "Tu equipo impresionó a todos: cada entrenador te da 1 Poké Ball." },
  { effect: "back2", text: () => "Un Pokémon salvaje te asustó: retrocede 2 casillas." },
  { effect: "forward3", text: () => "¡Corre, que se escapa! Avanza 3 casillas." },
  { effect: "jailCard", text: () => "Guarda esta carta: sales de la cárcel gratis cuando la necesites." },
  { effect: "balls3", text: () => "¡Desafío perfecto! Toma 3 Poké Balls del banco." },
  { effect: "lose2", text: () => "Tu estrategia falló: pierde 2 Poké Balls." },
  { effect: "go", text: () => "¡Avanza hasta la SALIDA y cobra 2 Poké Balls!" },
  { effect: "balls1", text: () => "Completaste el desafío a tiempo: toma 1 Poké Ball." },
  { effect: "payEach1", text: () => "Perdiste una apuesta con todos: paga 1 Poké Ball a cada entrenador." },
  { effect: "balls2", text: () => "El juez quedó impresionado: toma 2 Poké Balls." },
  { effect: "jail", text: () => "Te cacharon haciendo trampa: ve directo a la cárcel." },
  { effect: "lose1", text: () => "Se te escapó el Pokémon del desafío: pierde 1 Poké Ball." },
  { effect: "balls1", text: () => "Premio de consolación: toma 1 Poké Ball." },
];

function nearestSpace(state: GameState, from: number, kinds: string[]): number {
  const board = boardOf(state);
  const total = board.spaces.length;
  for (let step = 1; step <= total; step++) {
    const idx = (from + step) % total;
    const kind = board.spaces[idx]?.kind;
    if (kind && kinds.includes(kind)) return idx;
  }
  return from;
}

function repairsCost(state: GameState, seat: Seat, perHouse: number, perHotel: number): number {
  let total = 0;
  for (const [key, level] of Object.entries(state.buildings)) {
    if (state.owners[key] !== seat.id) continue;
    total += level === 5 ? perHotel : level * perHouse;
  }
  return total;
}

function drawCard(state: GameState, seat: Seat, deckKind: "chance" | "community") {
  const board = boardOf(state);
  const deck = state.decks[deckKind];
  const cardId = deck.shift() ?? 0;
  const cards =
    board.mode === "catch"
      ? deckKind === "chance"
        ? ADVENTURE_CARDS
        : CHALLENGE_CARDS
      : deckKind === "chance"
        ? CHANCE_CARDS
        : COMMUNITY_CARDS;
  const card = cards[cardId % cards.length] as (typeof cards)[number];
  const deckName = deckKind === "chance" ? board.chanceName : board.communityName;
  const text = card.text(board);
  state.lastCard = { deck: deckName, text, seatId: seat.id, seq: state.logSeq + 1 };
  log(state, `🃏 ${seat.name} saca carta de ${deckName}: ${text}`, "card");
  if (card.effect !== "jailCard") deck.push(cardId);

  const gain = (amount: number) => {
    seat.money += amount;
    afterResolution(state);
  };
  const payBank = (amount: number, reason: string) => {
    charge(state, seat, amount, null, reason);
    afterResolution(state);
  };

  switch (card.effect) {
    case "go":
      moveTo(state, seat, 0);
      return;
    case "advance39":
      moveTo(state, seat, 39);
      return;
    case "advance24":
      moveTo(state, seat, 24);
      return;
    case "advance11":
      moveTo(state, seat, 11);
      return;
    case "advance5":
      moveTo(state, seat, 5);
      return;
    case "nearestUtil": {
      const target = nearestSpace(state, seat.pos, ["utility"]);
      const ownerId = state.owners[String(target)];
      if (ownerId && ownerId !== seat.id && !state.mortgaged[String(target)]) {
        const d1 = die();
        const d2 = die();
        state.lastDice = [d1, d2];
        log(state, `${seat.name} tira ${d1} y ${d2} para el servicio: paga 10 veces, ₽${(d1 + d2) * 10}.`, "card");
        seat.pos = target;
        charge(state, seat, (d1 + d2) * 10, ownerId, `servicio de ${board.spaces[target]?.name}`);
        afterResolution(state);
      } else {
        moveTo(state, seat, target);
      }
      return;
    }
    case "nearestRail": {
      const target = nearestSpace(state, seat.pos, ["railroad"]);
      if (target < seat.pos) {
        seat.money += board.goMoney;
        log(state, `${seat.name} pasa por la SALIDA y cobra ₽${board.goMoney}.`, "money");
      }
      seat.pos = target;
      const space = board.spaces[target] as SpaceDef;
      log(state, `${seat.name} va a ${space.name}.`, "move");
      resolveSpace(state, seat, space, 2);
      return;
    }
    case "back3":
      moveBy(state, seat, -3);
      return;
    case "back2":
      moveBy(state, seat, -2);
      return;
    case "forward3":
      moveBy(state, seat, 3);
      return;
    case "jail":
      sendToJail(state, seat);
      afterResolution(state);
      return;
    case "jailCard":
      seat.jailCards += 1;
      afterResolution(state);
      return;
    case "bank50":
    case "stock50":
      gain(50);
      return;
    case "bank200":
      gain(200);
      return;
    case "holiday100":
    case "insurance100":
    case "inherit100":
      gain(100);
      return;
    case "refund20":
      gain(20);
      return;
    case "consult25":
      gain(25);
      return;
    case "beauty10":
      gain(10);
      return;
    case "collect150":
      gain(150);
      return;
    case "balls1":
      gain(1);
      return;
    case "balls2":
      gain(2);
      return;
    case "balls3":
      gain(3);
      return;
    case "pay50":
      payBank(50, "gastos médicos");
      return;
    case "hospital100":
      payBank(100, "hospital");
      return;
    case "school50":
      payBank(50, "colegiatura");
      return;
    case "tax15":
      payBank(15, "impuesto");
      return;
    case "lose1":
      payBank(1, "Poké Ball perdida");
      return;
    case "lose2":
      payBank(2, "Poké Balls perdidas");
      return;
    case "repairs25":
      payBank(repairsCost(state, seat, 25, 100), "reparaciones");
      return;
    case "repairs40":
      payBank(repairsCost(state, seat, 40, 115), "reparación de calles");
      return;
    case "payEach50":
    case "payEach1": {
      const each = card.effect === "payEach50" ? 50 : 1;
      const others = aliveSeats(state).filter((s) => s.id !== seat.id);
      const distribute = others.map((s) => ({ seatId: s.id, amount: each }));
      charge(state, seat, each * others.length, null, "pago a cada entrenador", { distribute });
      afterResolution(state);
      return;
    }
    case "birthday10":
    case "collectEach1": {
      const each = card.effect === "birthday10" ? 10 : 1;
      for (const other of aliveSeats(state)) {
        if (other.id === seat.id) continue;
        const paid = Math.min(other.money, each);
        other.money -= paid;
        seat.money += paid;
      }
      afterResolution(state);
      return;
    }
  }
}

// ---------- Bancarrota ----------

export function declareBankrupt(state: GameState, seat: Seat, creditorId: string | null) {
  const board = boardOf(state);
  const creditor = creditorId ? seatById(state, creditorId) : undefined;
  log(
    state,
    creditor
      ? `💸 ${seat.name} quiebra y le entrega todo a ${creditor.name}.`
      : `💸 ${seat.name} quiebra y sale de la partida.`,
    "money",
  );
  if (creditor) {
    creditor.money += Math.max(0, seat.money);
    creditor.jailCards += seat.jailCards;
    creditor.caught.push(...seat.caught);
  } else {
    for (const mon of seat.caught) {
      const pool = state.wildRemaining[mon.typeId] ?? [];
      pool.push(mon.dex);
      state.wildRemaining[mon.typeId] = pool;
    }
  }
  for (const space of board.spaces) {
    const key = String(space.index);
    if (state.owners[key] !== seat.id) continue;
    const level = buildingsOn(state, space.index);
    if (level > 0 && creditor) {
      creditor.money += Math.floor((level * (space.houseCost ?? 0)) / 2);
    }
    delete state.buildings[key];
    if (creditor) {
      state.owners[key] = creditor.id;
    } else {
      delete state.owners[key];
      delete state.mortgaged[key];
    }
  }
  seat.money = 0;
  seat.jailCards = 0;
  seat.caught = [];
  seat.bankrupt = true;
  seat.inJail = false;
  state.trades = state.trades.filter((t) => t.fromSeatId !== seat.id && t.toSeatId !== seat.id);
  if (state.pending && "seatId" in state.pending && state.pending.seatId === seat.id) {
    state.pending = null;
  }
  if (state.pending?.kind === "auction") {
    state.pending.activeIds = state.pending.activeIds.filter((id) => id !== seat.id);
    if (state.pending.bidderId === seat.id) {
      state.pending.bidderId = null;
      state.pending.bid = 0;
    }
    if (state.pending.turnSeatId === seat.id) auctionNextTurn(state);
  }
  if (checkWinner(state)) return;
  if (currentSeat(state)?.id === seat.id) advanceTurn(state);
  else afterResolution(state);
}

// ---------- Tirada principal ----------

function rollDice(state: GameState, seat: Seat) {
  const board = boardOf(state);
  state.extraRoll = false;
  state.rolledThisTurn = true;

  if (board.mode === "catch") {
    const d = die();
    state.lastDice = [d, 0];
    state.lastDiceSeatId = seat.id;
    log(state, `🎲 ${seat.name} tira un ${d}.`, "move");
    if (seat.inJail) {
      if (d === 6) {
        seat.inJail = false;
        seat.jailTurns = 0;
        log(state, `${seat.name} saca 6 y sale de la cárcel (sin resolver la casilla).`, "move");
        moveBy(state, seat, d, false);
        state.turnPhase = "post";
      } else {
        seat.jailTurns += 1;
        if (seat.jailTurns >= 3) {
          log(state, `Tercer intento fallido: ${seat.name} paga 1 Poké Ball y sale con su tirada.`, "money");
          const paid = charge(state, seat, 1, null, "salir de la cárcel", {
            resume: { kind: "move", steps: d },
          });
          if (paid) {
            seat.inJail = false;
            seat.jailTurns = 0;
            moveBy(state, seat, d, false);
            state.turnPhase = "post";
          }
        } else {
          log(state, `${seat.name} sigue en la cárcel (intento ${seat.jailTurns} de 3).`, "move");
          state.turnPhase = "post";
        }
      }
      return;
    }
    moveBy(state, seat, d);
    return;
  }

  const d1 = die();
  const d2 = die();
  const sum = d1 + d2;
  const doubles = d1 === d2;
  state.lastDice = [d1, d2];
  state.lastDiceSeatId = seat.id;
  log(state, `🎲 ${seat.name} tira ${d1} y ${d2}${doubles ? " (¡dobles!)" : ""}.`, "move");

  if (seat.inJail) {
    if (doubles) {
      seat.inJail = false;
      seat.jailTurns = 0;
      log(state, `${seat.name} saca dobles y sale de la cárcel.`, "move");
      moveBy(state, seat, sum);
    } else {
      seat.jailTurns += 1;
      if (seat.jailTurns >= 3) {
        log(state, `Tercer intento fallido: ${seat.name} paga ₽50 y sale con su tirada.`, "money");
        const paid = charge(state, seat, 50, null, "salir de la cárcel", {
          resume: { kind: "move", steps: sum },
        });
        if (paid) {
          seat.inJail = false;
          seat.jailTurns = 0;
          moveBy(state, seat, sum);
        }
      } else {
        log(state, `${seat.name} sigue en la cárcel (intento ${seat.jailTurns} de 3).`, "move");
        state.turnPhase = "post";
      }
    }
    return;
  }

  if (doubles) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      log(state, `¡Tres dobles seguidos! ${seat.name} va a la cárcel por sospechoso.`, "move");
      sendToJail(state, seat);
      state.turnPhase = "post";
      return;
    }
  } else {
    state.doublesCount = 0;
  }

  moveBy(state, seat, sum);

  if (state.phase !== "playing" || seat.bankrupt || seat.inJail) return;
  if (doubles) {
    const powerOn = isPowerDoublesEnabled(state);
    if (powerOn && !state.pending) {
      state.pending = { kind: "power", seatId: seat.id, dice: d1 };
      state.turnPhase = "pending";
      log(state, `✨ ${seat.name} sacó dobles de ${d1}: puede activar su Pokémon Power en vez de tirar otra vez.`, "card");
    } else if (!state.pending) {
      state.extraRoll = true;
      state.turnPhase = "roll";
      log(state, `${seat.name} tira otra vez por los dobles.`, "move");
    } else {
      // Hay una decisión pendiente; al resolverla se le da la tirada extra.
      state.extraRoll = true;
      if (powerOn) {
        // El poder se ofrece después de resolver la casilla.
        state.extraRoll = false;
        const pending = state.pending;
        void pending;
        state.pending = pending;
        (state as GameState & { pendingPowerDice?: number }).pendingPowerDice = d1;
      }
    }
  }
}

// Tras resolver una casilla con dobles con Pokémon Power activo,
// se ofrece el poder antes de seguir.
function maybeOfferPower(state: GameState) {
  const extra = state as GameState & { pendingPowerDice?: number };
  if (
    state.phase === "playing" &&
    !state.pending &&
    extra.pendingPowerDice &&
    isPowerDoublesEnabled(state)
  ) {
    const seat = currentSeat(state);
    if (seat && !seat.inJail && !seat.bankrupt) {
      state.pending = { kind: "power", seatId: seat.id, dice: extra.pendingPowerDice };
      state.turnPhase = "pending";
      log(state, `✨ ${seat.name} puede activar su Pokémon Power de dobles de ${extra.pendingPowerDice}.`, "card");
    }
    delete extra.pendingPowerDice;
  }
}

const POWER_TEXT: Record<number, string> = {
  1: "Descanso de Clefairy (1+1): cobra ₽200 del banco.",
  2: "Teletransporte de Mewtwo (2+2): ve a cualquier casilla del tablero (menos la cárcel).",
  3: "Drenadoras de Bulbasaur (3+3): cobra ₽50 de cada entrenador.",
  4: "Encuentro con el Profesor (4+4): saca una carta de su mazo.",
  5: "Batalla de Entrenador (5+5): saca una carta de ese mazo.",
  6: "Ataque (6+6): reta a un rival por una de sus propiedades sin grupo completo; quien tire más alto se la queda.",
};
export function powerText(dice: number): string {
  return POWER_TEXT[dice] ?? "";
}

function usePower(state: GameState, seat: Seat, dice: number): string | null {
  const board = boardOf(state);
  state.pending = null;
  state.extraRoll = false;
  switch (dice) {
    case 1:
      seat.money += 200;
      log(state, `✨ ${seat.name} usa Descanso de Clefairy y cobra ₽200. Su turno termina.`, "card");
      checkWinner(state);
      if (state.phase === "playing") state.turnPhase = "post";
      return null;
    case 2:
      state.pending = { kind: "teleport", seatId: seat.id };
      state.turnPhase = "pending";
      log(state, `✨ ¡Mewtwo aparece! ${seat.name} usa Teletransporte: elige a qué casilla ir.`, "card");
      return null;
    case 3: {
      let total = 0;
      for (const other of aliveSeats(state)) {
        if (other.id === seat.id) continue;
        const paid = Math.min(other.money, 50);
        other.money -= paid;
        total += paid;
      }
      seat.money += total;
      log(state, `✨ ${seat.name} usa Drenadoras y cobra ₽${total} en total. Su turno termina.`, "card");
      checkWinner(state);
      if (state.phase === "playing") state.turnPhase = "post";
      return null;
    }
    case 4:
      log(state, `✨ ${seat.name} se encuentra con el ${board.chanceName}.`, "card");
      drawCard(state, seat, "chance");
      if (!state.pending) state.turnPhase = "post";
      return null;
    case 5:
      log(state, `✨ ${seat.name} entra en una ${board.communityName}.`, "card");
      drawCard(state, seat, "community");
      if (!state.pending) state.turnPhase = "post";
      return null;
    case 6: {
      const targets = board.spaces.filter(
        (s) =>
          s.kind === "property" &&
          state.owners[String(s.index)] &&
          state.owners[String(s.index)] !== seat.id &&
          !(s.group && ownsGroup(state, state.owners[String(s.index)] as string, s.group)),
      );
      if (targets.length === 0) return "No hay propiedades rivales sin grupo completo para retar.";
      state.pending = { kind: "duel", seatId: seat.id };
      state.turnPhase = "pending";
      log(state, `✨ ${seat.name} lanza un ataque: elige qué propiedad rival retar.`, "card");
      return null;
    }
    default:
      state.turnPhase = "post";
      return null;
  }
}

// ---------- Acciones del jugador ----------

export function applyAction(state: GameState, seat: Seat, action: GameAction): string | null {
  const board = boardOf(state);
  if (state.phase !== "playing") return "La partida no está en curso.";
  if (seat.bankrupt) return "Ya estás fuera de la partida.";
  const isCurrent = currentSeat(state)?.id === seat.id;
  const pending = state.pending;

  const requireCurrent = () => (isCurrent ? null : "No es tu turno.");
  const requirePending = (kind: Pending["kind"]) =>
    pending && pending.kind === kind && "seatId" in pending && pending.seatId === seat.id
      ? null
      : "Esa acción no está disponible ahora.";

  switch (action.type) {
    case "roll": {
      const err = requireCurrent();
      if (err) return err;
      if (state.turnPhase !== "roll" || pending) return "No puedes tirar ahora.";
      rollDice(state, seat);
      maybeOfferPower(state);
      return null;
    }
    case "endTurn": {
      const err = requireCurrent();
      if (err) return err;
      if (pending) return "Primero resuelve la decisión pendiente.";
      if (state.turnPhase === "roll" && !state.rolledThisTurn)
        return "Primero tira los dados.";
      if (state.turnPhase === "roll" && state.extraRoll) return "Tienes una tirada extra por dobles.";
      if (board.mode === "catch" && seat.money <= 0) {
        log(state, `${seat.name} se quedó sin Poké Balls y sale de la partida.`, "money");
        declareBankrupt(state, seat, null);
        return null;
      }
      if (checkWinner(state)) return null;
      advanceTurn(state);
      return null;
    }
    case "jailPay": {
      const err = requireCurrent();
      if (err) return err;
      if (!seat.inJail || state.turnPhase !== "roll") return "No estás en la cárcel.";
      const amount = board.mode === "catch" ? 1 : 50;
      const paid = charge(state, seat, amount, null, "salir de la cárcel", {
        resume: { kind: "jailExit" },
      });
      if (paid) {
        seat.inJail = false;
        seat.jailTurns = 0;
        log(state, `${seat.name} paga ${moneyLabel(state, amount)} y sale de la cárcel. Ahora tira.`, "money");
      }
      return null;
    }
    case "jailCard": {
      const err = requireCurrent();
      if (err) return err;
      if (!seat.inJail || seat.jailCards <= 0) return "No tienes carta para salir de la cárcel.";
      seat.jailCards -= 1;
      state.decks.chance.push(7);
      seat.inJail = false;
      seat.jailTurns = 0;
      log(state, `${seat.name} usa su carta y sale de la cárcel gratis. Ahora tira.`, "card");
      return null;
    }
    case "buy": {
      const err = requirePending("buy");
      if (err) return err;
      const space = board.spaces[(pending as Extract<Pending, { kind: "buy" }>).space] as SpaceDef;
      const price = space.price ?? 0;
      if (seat.money < price) return "No te alcanza; hipoteca algo o pasa a subasta.";
      seat.money -= price;
      state.owners[String(space.index)] = seat.id;
      state.pending = null;
      log(state, `${seat.name} compra ${space.name} por ${moneyLabel(state, price)}.`, "money");
      afterResolution(state);
      maybeOfferPower(state);
      return null;
    }
    case "decline": {
      const err = requirePending("buy");
      if (err) return err;
      const space = board.spaces[(pending as Extract<Pending, { kind: "buy" }>).space] as SpaceDef;
      log(state, `${seat.name} no compra ${space.name}: sale a subasta.`, "money");
      startAuction(state, seat, space);
      return null;
    }
    case "bid": {
      if (!pending || pending.kind !== "auction") return "No hay subasta activa.";
      if (pending.turnSeatId !== seat.id) return "No es tu turno de pujar.";
      if (action.amount <= pending.bid) return "La puja tiene que superar la actual.";
      if (action.amount > seat.money) return "No tienes tanto dinero.";
      pending.bid = action.amount;
      pending.bidderId = seat.id;
      const space = board.spaces[pending.space] as SpaceDef;
      log(state, `${seat.name} puja ${moneyLabel(state, action.amount)} por ${space.name}.`, "money");
      auctionNextTurn(state);
      maybeOfferPower(state);
      return null;
    }
    case "passBid": {
      if (!pending || pending.kind !== "auction") return "No hay subasta activa.";
      if (pending.turnSeatId !== seat.id) return "No es tu turno de pujar.";
      pending.activeIds = pending.activeIds.filter((id) => id !== seat.id);
      log(state, `${seat.name} pasa en la subasta.`, "money");
      auctionNextTurn(state);
      maybeOfferPower(state);
      return null;
    }
    case "payDebt": {
      const err = requirePending("debt");
      if (err) return err;
      const debt = pending as Extract<Pending, { kind: "debt" }>;
      if (seat.money < debt.amount) return "Todavía no te alcanza para pagar la deuda.";
      seat.money -= debt.amount;
      if (debt.distribute) {
        for (const d of debt.distribute) {
          const target = seatById(state, d.seatId);
          if (target) target.money += d.amount;
        }
      } else if (debt.toSeatId) {
        const target = seatById(state, debt.toSeatId);
        if (target) target.money += debt.amount;
      }
      log(state, `${seat.name} paga su deuda de ${moneyLabel(state, debt.amount)}.`, "money");
      const resume = debt.resume;
      state.pending = null;
      if (resume?.kind === "move") {
        seat.inJail = false;
        seat.jailTurns = 0;
        if (board.mode === "catch") {
          moveBy(state, seat, resume.steps, false);
          state.turnPhase = "post";
        } else {
          moveBy(state, seat, resume.steps);
          afterResolution(state);
        }
      } else if (resume?.kind === "jailExit") {
        seat.inJail = false;
        seat.jailTurns = 0;
        state.turnPhase = "roll";
      } else if (resume?.kind === "explore") {
        const space = board.spaces[resume.space] as SpaceDef;
        catchRoll(state, seat, space, 0);
      } else {
        afterResolution(state);
      }
      maybeOfferPower(state);
      return null;
    }
    case "bankrupt": {
      const creditorId =
        pending?.kind === "debt" && pending.seatId === seat.id ? pending.toSeatId : null;
      declareBankrupt(state, seat, creditorId);
      return null;
    }
    case "build":
    case "sellBuilding":
    case "mortgage":
    case "unmortgage":
    case "sellLocation":
      return manageProperty(state, seat, action);
    case "powerUse": {
      const err = requirePending("power");
      if (err) return err;
      const dice = (pending as Extract<Pending, { kind: "power" }>).dice;
      return usePower(state, seat, dice);
    }
    case "powerSkip": {
      const err = requirePending("power");
      if (err) return err;
      state.pending = null;
      state.extraRoll = true;
      state.turnPhase = "roll";
      log(state, `${seat.name} no usa su poder y tira otra vez.`, "move");
      return null;
    }
    case "teleportTo": {
      const err = requirePending("teleport");
      if (err) return err;
      const space = board.spaces[action.space];
      if (!space || space.kind === "jail") return "No puedes teletransportarte ahí.";
      state.pending = null;
      state.extraRoll = false;
      moveTo(state, seat, action.space);
      if (!state.pending) state.turnPhase = "post";
      return null;
    }
    case "duelTarget": {
      const err = requirePending("duel");
      if (err) return err;
      const space = board.spaces[action.space];
      if (!space || space.kind !== "property") return "Elige una propiedad rival.";
      const ownerId = state.owners[String(space.index)];
      if (!ownerId || ownerId === seat.id) return "Esa propiedad no es de un rival.";
      if (space.group && ownsGroup(state, ownerId, space.group))
        return "Esa propiedad forma parte de un grupo completo.";
      const owner = seatById(state, ownerId) as Seat;
      let mine = 0;
      let theirs = 0;
      do {
        mine = die() + die();
        theirs = die() + die();
      } while (mine === theirs);
      state.pending = null;
      state.extraRoll = false;
      if (mine > theirs) {
        state.owners[String(space.index)] = seat.id;
        log(state, `⚔️ ${seat.name} tira ${mine} contra ${theirs} de ${owner.name} y le quita ${space.name}.`, "battle");
      } else {
        log(state, `⚔️ ${owner.name} tira ${theirs} contra ${mine} de ${seat.name} y defiende ${space.name}.`, "battle");
      }
      state.turnPhase = "post";
      return null;
    }
    case "explore": {
      const err = requirePending("exploreChoice");
      if (err) return err;
      const space = board.spaces[(pending as Extract<Pending, { kind: "exploreChoice" }>).space] as SpaceDef;
      const ownerId = state.owners[String(space.index)];
      const cost = space.price ?? 0;
      state.pending = null;
      const paid = charge(state, seat, cost, ownerId ?? null, `explorar ${space.name}`, {
        resume: { kind: "explore", space: space.index },
      });
      if (paid) {
        log(state, `${seat.name} paga ${cost} Poké Balls por explorar ${space.name}.`, "money");
        catchRoll(state, seat, space, 0);
      }
      return null;
    }
    case "battle": {
      const err = requirePending("exploreChoice");
      if (err) return err;
      const space = board.spaces[(pending as Extract<Pending, { kind: "exploreChoice" }>).space] as SpaceDef;
      battleLocation(state, seat, space);
      return null;
    }
    case "catchReroll": {
      const err = requirePending("catch");
      if (err) return err;
      if (seat.money < 1) return "No tienes Poké Balls para reintentar.";
      const p = pending as Extract<Pending, { kind: "catch" }>;
      seat.money -= 1;
      state.pending = null;
      const space = board.spaces[p.space] as SpaceDef;
      log(state, `${seat.name} paga 1 Poké Ball y vuelve a tirar el dado de captura.`, "catch");
      catchRoll(state, seat, space, p.attempts);
      return null;
    }
    case "catchEnd": {
      const err = requirePending("catch");
      if (err) return err;
      state.pending = null;
      log(state, `${seat.name} deja de intentar la captura.`, "catch");
      afterResolution(state);
      return null;
    }
    case "laprasTo": {
      const err = requirePending("lapras");
      if (err) return err;
      const p = pending as Extract<Pending, { kind: "lapras" }>;
      const options = laprasOptions(state, p.from);
      if (!options.includes(action.space)) return "Lapras no llega hasta ahí.";
      state.pending = null;
      moveTo(state, seat, action.space);
      return null;
    }
    case "laprasStay": {
      const err = requirePending("lapras");
      if (err) return err;
      state.pending = null;
      log(state, `${seat.name} se queda con Lapras y termina su turno.`, "move");
      state.turnPhase = "post";
      return null;
    }
  }
}

export function laprasOptions(state: GameState, from: number): number[] {
  const board = boardOf(state);
  const total = board.spaces.length;
  const options: number[] = [];
  for (let step = 1; step < total; step++) {
    const idx = (from + step) % total;
    if (board.spaces[idx]?.kind === "lapras") break;
    options.push(idx);
  }
  return options;
}

function manageProperty(
  state: GameState,
  seat: Seat,
  action: Extract<GameAction, { type: "build" | "sellBuilding" | "mortgage" | "unmortgage" | "sellLocation" }>,
): string | null {
  const board = boardOf(state);
  const space = board.spaces[action.space];
  if (!space) return "Casilla inválida.";
  const key = String(space.index);
  if (state.owners[key] !== seat.id) return "Esa propiedad no es tuya.";

  if (action.type === "sellLocation") {
    if (board.mode !== "catch") return "En este tablero se hipoteca, no se vende al banco.";
    seat.money += space.price ?? 0;
    delete state.owners[key];
    log(state, `${seat.name} vende ${space.name} al banco por ${space.price} Poké Balls.`, "money");
    return null;
  }
  if (board.mode === "catch") return "En la edición 2024 no se construye ni se hipoteca.";

  if (action.type === "build") {
    if (space.kind !== "property" || !space.group) return "Ahí no se puede construir.";
    if (!ownsGroup(state, seat.id, space.group)) return "Necesitas todo el grupo de color para construir.";
    if (state.mortgaged[key]) return "No puedes construir en una propiedad hipotecada.";
    const level = buildingsOn(state, space.index);
    if (level >= 5) return "Ya tiene el nivel máximo.";
    const groupLevels = groupSpaces(board, space.group).map((s) => buildingsOn(state, s.index));
    if (level > Math.min(...groupLevels)) return "Construye parejo: primero sube las demás del grupo.";
    const cost = space.houseCost ?? 0;
    if (seat.money < cost) return "No te alcanza para construir.";
    const totalHouses = Object.values(state.buildings).reduce(
      (sum, l) => sum + (l === 5 ? 0 : l),
      0,
    );
    const totalHotels = Object.values(state.buildings).filter((l) => l === 5).length;
    if (level < 4 && totalHouses >= 32) return "Ya no quedan piezas de construcción en el banco.";
    if (level === 4 && totalHotels >= 12) return "Ya no quedan Centros Pokémon en el banco.";
    seat.money -= cost;
    state.buildings[key] = level + 1;
    log(
      state,
      level === 4
        ? `${seat.name} construye un ${board.hotelName} en ${space.name}.`
        : `${seat.name} construye un ${board.houseName} en ${space.name} (nivel ${level + 1}).`,
      "money",
    );
    return null;
  }
  if (action.type === "sellBuilding") {
    const level = buildingsOn(state, space.index);
    if (level <= 0) return "No hay construcciones que vender ahí.";
    if (space.group) {
      const groupLevels = groupSpaces(board, space.group).map((s) => buildingsOn(state, s.index));
      if (level < Math.max(...groupLevels)) return "Vende parejo: primero baja las más altas del grupo.";
    }
    const value = Math.floor((space.houseCost ?? 0) / 2);
    seat.money += value;
    if (level === 1) delete state.buildings[key];
    else state.buildings[key] = level - 1;
    log(state, `${seat.name} vende una construcción de ${space.name} por ₽${value}.`, "money");
    return null;
  }
  if (action.type === "mortgage") {
    if (state.mortgaged[key]) return "Ya está hipotecada.";
    if (space.group) {
      const withBuildings = groupSpaces(board, space.group).some(
        (s) => buildingsOn(state, s.index) > 0,
      );
      if (withBuildings) return "Primero vende las construcciones del grupo.";
    }
    const value = Math.floor((space.price ?? 0) / 2);
    state.mortgaged[key] = true;
    seat.money += value;
    log(state, `${seat.name} hipoteca ${space.name} y recibe ₽${value}.`, "money");
    return null;
  }
  // unmortgage
  if (!state.mortgaged[key]) return "Esa propiedad no está hipotecada.";
  const cost = Math.ceil(((space.price ?? 0) / 2) * 1.1);
  if (seat.money < cost) return `Necesitas ₽${cost} para levantar la hipoteca.`;
  seat.money -= cost;
  delete state.mortgaged[key];
  log(state, `${seat.name} levanta la hipoteca de ${space.name} por ₽${cost}.`, "money");
  return null;
}

// ---------- Intercambios ----------

export function proposeTrade(state: GameState, from: Seat, trade: Omit<Trade, "id" | "fromSeatId">): string | null {
  const board = boardOf(state);
  const to = seatById(state, trade.toSeatId);
  if (!to || to.bankrupt || to.id === from.id) return "Elige un rival válido.";
  if (trade.giveProps.length === 0 && trade.getProps.length === 0 && trade.giveMoney === 0 && trade.getMoney === 0)
    return "El intercambio está vacío.";
  for (const idx of trade.giveProps) {
    if (state.owners[String(idx)] !== from.id) return "Solo puedes ofrecer propiedades tuyas.";
  }
  for (const idx of trade.getProps) {
    if (state.owners[String(idx)] !== to.id) return "Solo puedes pedir propiedades del rival.";
  }
  if (board.mode === "classic") {
    for (const idx of [...trade.giveProps, ...trade.getProps]) {
      const space = board.spaces[idx];
      if (space?.group) {
        const built = groupSpaces(board, space.group).some((s) => buildingsOn(state, s.index) > 0);
        if (built) return "No se pueden intercambiar propiedades de un grupo con construcciones.";
      }
    }
  }
  if (trade.giveMoney < 0 || trade.getMoney < 0) return "Cantidades inválidas.";
  if (trade.giveMoney > from.money) return "No tienes tanto dinero para ofrecer.";
  if (trade.getMoney > to.money) return "Tu rival no tiene tanto dinero.";

  const full: Trade = {
    ...trade,
    id: `t${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    fromSeatId: from.id,
  };

  if (to.kind === "bot") {
    const valueOf = (props: number[], forSeat: Seat) =>
      props.reduce((sum, idx) => {
        const space = board.spaces[idx];
        if (!space) return sum;
        let v = space.price ?? 0;
        if (space.group) {
          const group = groupSpaces(board, space.group);
          const ownedAfter = group.filter(
            (s) => state.owners[String(s.index)] === forSeat.id || props.includes(s.index),
          ).length;
          if (ownedAfter === group.length) v *= 1.5;
        }
        if (state.mortgaged[String(idx)]) v *= 0.6;
        return sum + v;
      }, 0);
    const botReceives = valueOf(trade.giveProps, to) + trade.giveMoney;
    const botGives = valueOf(trade.getProps, to) + trade.getMoney;
    if (botReceives >= botGives * 0.95) {
      executeTrade(state, full);
      log(state, `🤝 ${to.name} acepta el intercambio de ${from.name}.`, "money");
    } else {
      log(state, `🤝 ${to.name} rechaza el intercambio de ${from.name}: no le conviene.`, "money");
    }
    return null;
  }

  state.trades.push(full);
  log(state, `🤝 ${from.name} le propone un intercambio a ${to.name}.`, "money");
  return null;
}

function executeTrade(state: GameState, trade: Trade) {
  const from = seatById(state, trade.fromSeatId);
  const to = seatById(state, trade.toSeatId);
  if (!from || !to) return;
  for (const idx of trade.giveProps) state.owners[String(idx)] = to.id;
  for (const idx of trade.getProps) state.owners[String(idx)] = from.id;
  from.money += trade.getMoney - trade.giveMoney;
  to.money += trade.giveMoney - trade.getMoney;
  checkWinner(state);
}

export function respondTrade(state: GameState, seat: Seat, tradeId: string, accept: boolean): string | null {
  const idx = state.trades.findIndex((t) => t.id === tradeId);
  const trade = state.trades[idx];
  if (!trade) return "Ese intercambio ya no existe.";
  if (trade.toSeatId !== seat.id) return "Ese intercambio no es para ti.";
  state.trades.splice(idx, 1);
  if (!accept) {
    log(state, `🤝 ${seat.name} rechaza el intercambio.`, "money");
    return null;
  }
  const from = seatById(state, trade.fromSeatId);
  if (!from) return "El otro jugador ya no está.";
  for (const p of trade.giveProps) if (state.owners[String(p)] !== from.id) return "Las propiedades cambiaron; intercambio cancelado.";
  for (const p of trade.getProps) if (state.owners[String(p)] !== seat.id) return "Las propiedades cambiaron; intercambio cancelado.";
  if (from.money < trade.giveMoney || seat.money < trade.getMoney) return "Ya no alcanza el dinero; intercambio cancelado.";
  executeTrade(state, trade);
  log(state, `🤝 ${seat.name} acepta el intercambio con ${from.name}.`, "money");
  return null;
}

export function cancelTrade(state: GameState, seat: Seat, tradeId: string): string | null {
  const idx = state.trades.findIndex((t) => t.id === tradeId && t.fromSeatId === seat.id);
  if (idx < 0) return "Ese intercambio no es tuyo.";
  state.trades.splice(idx, 1);
  return null;
}

// ---------- Bots ----------

function botBuildable(state: GameState, seat: Seat): number | null {
  const board = boardOf(state);
  let best: { space: number; score: number } | null = null;
  for (const space of board.spaces) {
    if (space.kind !== "property" || !space.group) continue;
    if (state.owners[String(space.index)] !== seat.id) continue;
    if (!ownsGroup(state, seat.id, space.group)) continue;
    const gSpaces = groupSpaces(board, space.group);
    // Ninguna propiedad del grupo puede estar hipotecada al construir
    if (gSpaces.some((s) => state.mortgaged[String(s.index)])) continue;
    const level = buildingsOn(state, space.index);
    if (level >= 5) continue;
    const groupLevels = gSpaces.map((s) => buildingsOn(state, s.index));
    if (level > Math.min(...groupLevels)) continue;
    if (seat.money - (space.houseCost ?? 0) < 60) continue;
    const score = (space.rents?.[level + 1] ?? 0) - (space.rents?.[level] ?? 0);
    if (!best || score > best.score) best = { space: space.index, score };
  }
  return best?.space ?? null;
}

function botRaiseFunds(state: GameState, seat: Seat, needed: number): boolean {
  // Devuelve true si hizo algo para conseguir dinero.
  const board = boardOf(state);
  if (board.mode === "catch") {
    const locations = board.spaces.filter(
      (s) => s.kind === "location" && state.owners[String(s.index)] === seat.id,
    );
    const sellable = locations.sort((a, b) => (a.price ?? 0) - (b.price ?? 0))[0];
    if (sellable && seat.money < needed) {
      applyAction(state, seat, { type: "sellLocation", space: sellable.index });
      return true;
    }
    return false;
  }
  // Vender construcciones más caras primero.
  const built = board.spaces
    .filter((s) => state.owners[String(s.index)] === seat.id && buildingsOn(state, s.index) > 0)
    .sort((a, b) => buildingsOn(state, b.index) - buildingsOn(state, a.index));
  for (const space of built) {
    if (applyAction(state, seat, { type: "sellBuilding", space: space.index }) === null) return true;
  }
  // Hipotecar lo menos valioso que no complete grupo.
  const mortgageable = board.spaces
    .filter(
      (s) =>
        state.owners[String(s.index)] === seat.id &&
        !state.mortgaged[String(s.index)] &&
        (s.kind === "property" || s.kind === "railroad" || s.kind === "utility"),
    )
    .sort((a, b) => {
      const aGroup = a.group && ownsGroup(state, seat.id, a.group) ? 1 : 0;
      const bGroup = b.group && ownsGroup(state, seat.id, b.group) ? 1 : 0;
      if (aGroup !== bGroup) return aGroup - bGroup;
      return (a.price ?? 0) - (b.price ?? 0);
    });
  for (const space of mortgageable) {
    if (applyAction(state, seat, { type: "mortgage", space: space.index }) === null) return true;
  }
  return false;
}

// Los bots negocian entre ellos para completar grupos (sin esto nadie
// construye y la partida nunca termina). Con humanos no inician tratos.
function botTradeAttempt(state: GameState, seat: Seat): boolean {
  const board = boardOf(state);
  if (board.mode !== "classic") return false;
  for (const group of board.groups) {
    const spaces = groupSpaces(board, group.id);
    const mine = spaces.filter((sp) => state.owners[String(sp.index)] === seat.id);
    if (mine.length !== spaces.length - 1) continue;
    const missing = spaces.find((sp) => state.owners[String(sp.index)] !== seat.id);
    if (!missing) continue;
    const ownerId = state.owners[String(missing.index)];
    if (!ownerId) continue;
    const owner = seatById(state, ownerId);
    if (!owner || owner.kind !== "bot" || owner.bankrupt) continue;
    if (spaceHasBuildings(state, missing)) continue;
    // Qué ofrecer: una propiedad mía que no rompa un grupo completo,
    // idealmente una que le complete un grupo al rival.
    const candidates = board.spaces.filter((sp) => {
      if (state.owners[String(sp.index)] !== seat.id) return false;
      if (sp.group === group.id) return false;
      if (sp.group && ownsGroup(state, seat.id, sp.group)) return false;
      if (spaceHasBuildings(state, sp)) return false;
      return sp.kind === "property" || sp.kind === "railroad";
    });
    const completesForOwner = (sp: SpaceDef) =>
      sp.group != null &&
      groupSpaces(board, sp.group).every(
        (x) => x.index === sp.index || state.owners[String(x.index)] === owner.id,
      );
    candidates.sort((a, b) => {
      const ca = completesForOwner(a) ? 1 : 0;
      const cb = completesForOwner(b) ? 1 : 0;
      if (ca !== cb) return cb - ca;
      return Math.abs((a.price ?? 0) - (missing.price ?? 0)) - Math.abs((b.price ?? 0) - (missing.price ?? 0));
    });
    const offer = candidates[0];
    const missingPrice = missing.price ?? 0;
    let giveMoney: number;
    if (offer) {
      giveMoney = Math.max(0, Math.round(missingPrice * 1.15 - (offer.price ?? 0)));
    } else {
      giveMoney = Math.round(missingPrice * 1.5);
    }
    giveMoney += Math.floor(Math.random() * 40);
    if (seat.money - giveMoney < 120) continue;
    const before = state.owners[String(missing.index)];
    proposeTrade(state, seat, {
      toSeatId: owner.id,
      giveProps: offer ? [offer.index] : [],
      getProps: [missing.index],
      giveMoney,
      getMoney: 0,
    });
    return state.owners[String(missing.index)] !== before || true;
  }
  return false;
}

function spaceHasBuildings(state: GameState, space: SpaceDef): boolean {
  if (!space.group) return buildingsOn(state, space.index) > 0;
  return groupSpaces(boardOf(state), space.group).some((s) => buildingsOn(state, s.index) > 0);
}

export function botActor(state: GameState): Seat | undefined {
  if (state.phase !== "playing") return undefined;
  const pending = state.pending;
  if (pending?.kind === "auction") return seatById(state, pending.turnSeatId);
  if (pending && "seatId" in pending) return seatById(state, pending.seatId);
  return currentSeat(state);
}

export function botStep(state: GameState): boolean {
  const seat = botActor(state);
  if (!seat || seat.kind !== "bot" || seat.bankrupt) return false;
  const board = boardOf(state);
  const pending = state.pending;

  if (pending) {
    switch (pending.kind) {
      case "buy": {
        const space = board.spaces[pending.space] as SpaceDef;
        const price = space.price ?? 0;
        const completes =
          space.group != null &&
          groupSpaces(board, space.group).every(
            (s) => s.index === space.index || state.owners[String(s.index)] === seat.id,
          );
        const reserve = space.kind === "railroad" ? 30 : 40;
        if (seat.money >= price && (seat.money - price >= reserve || completes)) {
          applyAction(state, seat, { type: "buy" });
        } else {
          applyAction(state, seat, { type: "decline" });
        }
        return true;
      }
      case "auction": {
        const space = board.spaces[pending.space] as SpaceDef;
        const price = space.price ?? 0;
        const step = board.mode === "catch" ? 1 : 10;
        const maxBid =
          board.mode === "catch"
            ? Math.min(price, seat.money - 2)
            : Math.floor(price * 0.85);
        const next = pending.bid + step;
        if (next <= maxBid && seat.money - next >= (board.mode === "catch" ? 2 : 30)) {
          applyAction(state, seat, { type: "bid", amount: next });
        } else {
          applyAction(state, seat, { type: "passBid" });
        }
        return true;
      }
      case "debt": {
        if (seat.money >= pending.amount) {
          applyAction(state, seat, { type: "payDebt" });
        } else if (!botRaiseFunds(state, seat, pending.amount)) {
          applyAction(state, seat, { type: "bankrupt" });
        }
        return true;
      }
      case "power": {
        const dice = pending.dice;
        if (dice === 6) {
          const hasTarget = board.spaces.some(
            (s) =>
              s.kind === "property" &&
              state.owners[String(s.index)] &&
              state.owners[String(s.index)] !== seat.id &&
              !(s.group && ownsGroup(state, state.owners[String(s.index)] as string, s.group)),
          );
          applyAction(state, seat, { type: hasTarget ? "powerUse" : "powerSkip" });
        } else {
          applyAction(state, seat, { type: "powerUse" });
        }
        return true;
      }
      case "teleport": {
        const candidates = board.spaces
          .filter(
            (s) =>
              (s.kind === "property" || s.kind === "railroad") &&
              !state.owners[String(s.index)] &&
              (s.price ?? 0) <= seat.money,
          )
          .sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
        const target = candidates[0]?.index ?? 0;
        applyAction(state, seat, { type: "teleportTo", space: target });
        return true;
      }
      case "duel": {
        const targets = board.spaces
          .filter(
            (s) =>
              s.kind === "property" &&
              state.owners[String(s.index)] &&
              state.owners[String(s.index)] !== seat.id &&
              !(s.group && ownsGroup(state, state.owners[String(s.index)] as string, s.group)),
          )
          .sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
        const target = targets[0];
        if (target && applyAction(state, seat, { type: "duelTarget", space: target.index }) === null) {
          return true;
        }
        // Si no quedan objetivos válidos, despejar estado pendiente sin trabar el turno
        state.pending = null;
        state.turnPhase = "post";
        return true;
      }
      case "exploreChoice": {
        const space = board.spaces[pending.space] as SpaceDef;
        const ownerId = state.owners[String(space.index)];
        const owner = ownerId ? seatById(state, ownerId) : undefined;
        const cost = space.price ?? 0;
        const missingType = !seat.caught.some((c) => c.typeId === space.typeId);
        const battleAdvantage = owner ? seat.caught.length >= owner.caught.length : false;
        if (seat.money > cost + 1 && (missingType || !battleAdvantage)) {
          applyAction(state, seat, { type: "explore" });
        } else {
          applyAction(state, seat, { type: "battle" });
        }
        return true;
      }
      case "catch": {
        const space = board.spaces[pending.space] as SpaceDef;
        const missingType = !seat.caught.some((c) => c.typeId === space.typeId);
        if (missingType && seat.money > 3 && pending.attempts < 3) {
          applyAction(state, seat, { type: "catchReroll" });
        } else {
          applyAction(state, seat, { type: "catchEnd" });
        }
        return true;
      }
      case "lapras": {
        const options = laprasOptions(state, pending.from);
        const scored = options
          .map((idx) => {
            const space = board.spaces[idx] as SpaceDef;
            let score = -1;
            if (space.kind === "location") {
              const ownerId = state.owners[String(idx)];
              if (!ownerId && seat.money >= (space.price ?? 0)) score = 50 + (space.price ?? 0);
              else if (ownerId === seat.id) score = 40;
              else if (!seat.caught.some((c) => c.typeId === space.typeId)) score = 30;
            }
            return { idx, score };
          })
          .sort((a, b) => b.score - a.score);
        const best = scored[0];
        if (best && best.score > 0) applyAction(state, seat, { type: "laprasTo", space: best.idx });
        else applyAction(state, seat, { type: "laprasStay" });
        return true;
      }
    }
  }

  if (state.turnPhase === "roll") {
    if (seat.inJail) {
      if (seat.jailCards > 0 && seat.money < 250) {
        if (applyAction(state, seat, { type: "jailCard" }) === null) return true;
      } else if (board.mode === "catch" ? seat.money > 7 : seat.money > 350) {
        if (applyAction(state, seat, { type: "jailPay" }) === null) return true;
      }
      applyAction(state, seat, { type: "roll" });
      return true;
    }
    if (board.mode === "classic" && seat.money > 320) {
      const buildSpace = botBuildable(state, seat);
      if (buildSpace != null && applyAction(state, seat, { type: "build", space: buildSpace }) === null) {
        return true;
      }
    }
    applyAction(state, seat, { type: "roll" });
    return true;
  }

  if (state.turnPhase === "post") {
    if (board.mode === "classic" && Math.random() < 0.8 && botTradeAttempt(state, seat)) {
      applyAction(state, seat, { type: "endTurn" });
      return true;
    }
    if (board.mode === "classic" && seat.money > 240) {
      const buildSpace = botBuildable(state, seat);
      if (buildSpace != null && applyAction(state, seat, { type: "build", space: buildSpace }) === null) {
        return true;
      }
    }
    // Levantar hipotecas si sobra dinero.
    if (board.mode === "classic" && seat.money > 600) {
      const mortgagedSpace = board.spaces.find(
        (s) => state.owners[String(s.index)] === seat.id && state.mortgaged[String(s.index)],
      );
      if (mortgagedSpace && applyAction(state, seat, { type: "unmortgage", space: mortgagedSpace.index }) === null) {
        return true;
      }
    }
    applyAction(state, seat, { type: "endTurn" });
    return true;
  }
  return false;
}

// El anfitrión puede saltar el turno de un jugador ausente.
export function forceSkipTurn(state: GameState) {
  const seat = currentSeat(state);
  if (seat) log(state, `⏭️ El anfitrión salta el turno de ${seat.name}.`);
  state.pending = null;
  state.extraRoll = false;
  advanceTurn(state);
}

export function finishByNetWorth(state: GameState) {
  const alive = aliveSeats(state);
  if (alive.length === 0) return;
  const champ = [...alive].sort((a, b) => netWorth(state, b) - netWorth(state, a))[0] as Seat;
  state.phase = "finished";
  state.winnerSeatId = champ.id;
  state.winReason = `La partida terminó por conteo: ${champ.name} tenía el mayor patrimonio (${moneyLabel(state, netWorth(state, champ))}).`;
  state.pending = null;
  log(state, `🏆 Fin por conteo: gana ${champ.name} con patrimonio de ${moneyLabel(state, netWorth(state, champ))}.`);
}
