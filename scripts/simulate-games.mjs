// Simulador masivo de estrés para el motor de Gordopoly (220 partidas reales)
// Prueba todos los tableros, reglas especiales, Mewtwo 2+2, subastas, hipotecas,
// intercambios, modo captura 2024 y escenarios comunitarios JSON.
import {
  BOARDS,
  getBoard,
  registerCustomBoard,
  SEAT_COLORS,
  validateBoardPack,
} from "../server/src/boards.ts";
import {
  applyAction,
  botActor,
  botStep,
  checkTimeExpired,
  proposeTrade,
  respondTrade,
  startGame,
} from "../server/src/engine.ts";

// 1. Validar y registrar un escenario comunitario JSON
const customBase = JSON.parse(JSON.stringify(getBoard("gordopolyClassic")));
customBase.id = "custom_stress_city";
customBase.title = "Gordopoly Ciudad Prueba";
customBase.short = "Ciudad Prueba";
customBase.currencySymbol = "€";
customBase.isCustom = true;
const check = validateBoardPack(customBase);
if (!check.ok) {
  console.error("FAIL: validateBoardPack rechazó un tablero válido:", check.error);
  process.exit(1);
}
registerCustomBoard(check.board);

// Validar rechazo de JSON corrupto
const badCheck = validateBoardPack({ id: "bad", title: "x", spaces: [] });
if (badCheck.ok) {
  console.error("FAIL: validateBoardPack aceptó un tablero inválido");
  process.exit(1);
}

const BOARD_IDS = [...BOARDS.map((b) => b.id), "custom_stress_city"];

const RULE_PRESETS = [
  { name: "clasico_estandar", rules: { powerDoubles: true, freeParkingPot: false, exactGoBonus: false } },
  { name: "meta_dinero_2500", rules: { winMoneyTarget: 2500, powerDoubles: true, freeParkingPot: true, exactGoBonus: true } },
  { name: "meta_props_7", rules: { winPropsTarget: 7, powerDoubles: true } },
  { name: "meta_grupos_2", rules: { winGroupsTarget: 2, startMoney: 2500, powerDoubles: true } },
  { name: "sin_poderes", rules: { powerDoubles: false, freeParkingPot: true, exactGoBonus: true } },
];

function makeInitialState(boardId, playerCount, rules) {
  const b = getBoard(boardId);
  const seats = [];
  for (let i = 0; i < playerCount; i++) {
    const tk = b.tokens[i % b.tokens.length];
    seats.push({
      id: `s${i + 1}`,
      name: `Bot ${i + 1}`,
      kind: "bot",
      controllerKey: null,
      color: SEAT_COLORS[i % SEAT_COLORS.length],
      tokenDex: tk.dex,
      tokenName: tk.name,
      trainerId: "red",
      pos: 0,
      money: rules.startMoney ?? b.startMoney,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      bankrupt: false,
      caught: [],
    });
  }
  const state = {
    version: 1,
    boardId,
    phase: "lobby",
    hostKey: "sim",
    seats,
    current: 0,
    turnPhase: "roll",
    doubles: 0,
    lastDice: null,
    lastDiceSeatId: null,
    owners: {},
    buildings: {},
    mortgaged: {},
    pending: null,
    trades: [],
    chanceDeck: [],
    communityDeck: [],
    wildPool: {},
    lastCard: null,
    cardSeq: 0,
    log: [],
    logSeq: 0,
    winnerSeatId: null,
    winReason: null,
    rules,
    freeParkingPot: 0,
    startedAt: null,
    endsAt: null,
    updatedAt: new Date().toISOString(),
  };
  startGame(state);
  return state;
}

const TOTAL_GAMES = 220;
let finishedCount = 0;
let timedOutCount = 0;
let errors = [];
let totalSteps = 0;
let mewtwoTeleports = 0;
let totalAuctions = 0;
let totalBankruptcies = 0;
const winReasons = new Map();

for (let g = 0; g < TOTAL_GAMES; g++) {
  const boardId = BOARD_IDS[g % BOARD_IDS.length];
  const board = getBoard(boardId);
  const preset = RULE_PRESETS[g % RULE_PRESETS.length];
  const playerCount = Math.min(board.maxPlayers, 2 + (g % 3));
  const rules = board.mode === "catch"
    ? { winPropsTarget: g % 2 === 0 ? 0 : 8, exactGoBonus: true }
    : preset.rules;

  const state = makeInitialState(boardId, playerCount, rules);
  const maxSteps = 2200;
  let steps = 0;
  let stuckCounter = 0;

  while (state.phase === "playing" && steps < maxSteps) {
    steps++;
    totalSteps++;
    const prevLogSeq = state.logSeq;
    const prevPending = state.pending?.kind ?? null;

    if (prevPending === "teleport") mewtwoTeleports++;
    if (prevPending === "auction") totalAuctions++;

    try {
      const actor = botActor(state);
      if (!actor) {
        errors.push(`Game #${g} (${boardId}): botActor() returned undefined during playing phase (pending=${prevPending})`);
        break;
      }
      botStep(state);
    } catch (err) {
      errors.push(`Game #${g} (${boardId}, ${preset.name}) threw at step ${steps}: ${err?.stack || err}`);
      break;
    }

    // Invariants check
    for (const s of state.seats) {
      if (!Number.isFinite(s.money) || Number.isNaN(s.money)) {
        errors.push(`Game #${g} (${boardId}): NaN money on ${s.id}`);
        break;
      }
      if (!s.bankrupt && s.money < 0) {
        errors.push(`Game #${g} (${boardId}): Negative money (${s.money}) on non-bankrupt ${s.id}`);
        break;
      }
      if (s.pos < 0 || s.pos >= board.spaces.length) {
        errors.push(`Game #${g} (${boardId}): Out-of-bounds pos ${s.pos} on ${s.id}`);
        break;
      }
    }
    if (errors.length > 0) break;

    if (state.logSeq === prevLogSeq && (state.pending?.kind ?? null) === prevPending) {
      stuckCounter++;
      if (stuckCounter > 25) {
        errors.push(
          `Game #${g} (${boardId}, ${preset.name}): Infinite loop/stuck at step ${steps} (turnPhase=${state.turnPhase}, pending=${JSON.stringify(state.pending)})`,
        );
        break;
      }
    } else {
      stuckCounter = 0;
    }
  }

  for (const s of state.seats) {
    if (s.bankrupt) totalBankruptcies++;
  }

  if (state.phase === "finished") {
    finishedCount++;
    if (!state.winnerSeatId) {
      errors.push(`Game #${g} (${boardId}): finished without winnerSeatId`);
    }
    const key = (state.winReason || "desconocido").slice(0, 42);
    winReasons.set(key, (winReasons.get(key) ?? 0) + 1);
  } else if (errors.length === 0) {
    // Partida muy pareja que superó 2200 pasos: verificar cierre por tiempo
    state.endsAt = new Date(Date.now() - 1000).toISOString();
    checkTimeExpired(state);
    if (state.phase !== "finished" || !state.winnerSeatId) {
      errors.push(`Game #${g} (${boardId}): checkTimeExpired did not finish game`);
    } else {
      timedOutCount++;
    }
  }
}

// Prueba dirigida de intercambio (trade) + teletransporte Mewtwo manual
{
  const st = makeInitialState("gordopolyClassic", 2, { powerDoubles: true });
  // Hacer humanos los asientos para probar el flujo de trade con aceptación explícita
  st.seats[0].kind = "human";
  st.seats[1].kind = "human";
  st.owners["1"] = "s1";
  st.owners["3"] = "s2";
  const err1 = proposeTrade(st, st.seats[0], {
    toSeatId: "s2",
    giveMoney: 100,
    giveProps: [1],
    getMoney: 50,
    getProps: [3],
  });
  if (err1) errors.push(`Trade propose failed: ${err1}`);
  const tid = st.trades[0]?.id;
  if (!tid) errors.push("Trade id missing");
  else {
    const err2 = respondTrade(st, st.seats[1], tid, true);
    if (err2) errors.push(`Trade accept failed: ${err2}`);
    if (st.owners["1"] !== "s2" || st.owners["3"] !== "s1") {
      errors.push("Trade ownership swap failed");
    }
  }
  // Test Mewtwo teleport manual
  st.pending = { kind: "teleport", seatId: "s1" };
  const err3 = applyAction(st, st.seats[0], { type: "teleportTo", space: 39 });
  if (err3) errors.push(`Teleport failed: ${err3}`);
  if (st.seats[0].pos !== 39) errors.push(`Teleport did not move player to 39 (pos=${st.seats[0].pos})`);
}

console.log("=== SIMULACIÓN GORDOPOLY ===");
console.log(`Partidas simuladas: ${TOTAL_GAMES}`);
console.log(`Terminadas naturalmente: ${finishedCount} | Por límite de tiempo: ${timedOutCount}`);
console.log(`Pasos totales ejecutados: ${totalSteps.toLocaleString()}`);
console.log(`Teletransportes Mewtwo (2+2): ${mewtwoTeleports} | Turnos de subasta: ${totalAuctions} | Bancarrotas: ${totalBankruptcies}`);
console.log(`Errores detectados: ${errors.length}`);
if (errors.length > 0) {
  console.error("\n--- DETALLE DE ERRORES ---");
  for (const e of errors.slice(0, 15)) console.error(" •", e);
  process.exit(1);
}
console.log("Motivos de victoria más comunes:");
for (const [k, v] of [...winReasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
  console.log(`  - ${v}× ${k}`);
}
console.log("\n✅ 100% DE LAS SIMULACIONES PASARON SIN ERRORES.");
