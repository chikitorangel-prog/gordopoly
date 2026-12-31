// Acciones del juego. El estado completo de la partida vive como JSON en
// una fila; cada acción valida identidad (ctx.viewer) y turno en el servidor
// y notifica a todos los clientes con ctx.invalidateQueries().

import { defineAction, z, type ActionsModule, type Ctx } from "./sdk";
import {
  getBoard,
  getCustomBoards,
  registerCustomBoard,
  SEAT_COLORS,
  unregisterCustomBoard,
  validateBoardPack,
  type BoardId,
  type GameRules,
  type GameState,
  type Seat,
} from "./boards";
import {
  applyAction,
  botActor,
  botStep,
  cancelTrade,
  checkTimeExpired,
  declareBankrupt,
  finishByNetWorth,
  forceSkipTurn,
  proposeTrade,
  respondTrade,
  startGame,
  type GameAction,
} from "./engine";

const boardIdSchema = z.string().trim().min(1).max(64);

const rulesSchema = z.object({
  startMoney: z.number().int().min(500).max(50000).optional(),
  winMoneyTarget: z.number().int().min(0).max(100000).optional(),
  winPropsTarget: z.number().int().min(0).max(28).optional(),
  winGroupsTarget: z.number().int().min(0).max(8).optional(),
  timeLimitMinutes: z.number().int().min(0).max(180).optional(),
  freeParkingPot: z.boolean().optional(),
  exactGoBonus: z.boolean().optional(),
  powerDoubles: z.boolean().optional(),
});

const responseSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable(),
  state: z.any().nullable(),
  customBoards: z.array(z.any()).optional(),
  mySeatIds: z.array(z.string()),
  isHost: z.boolean(),
  isOwner: z.boolean(),
  role: z.string(),
});
type GameResponse = z.infer<typeof responseSchema>;

function viewerKey(ctx: Ctx, clientId: string): string {
  const viewer = ctx.viewer;
  if (viewer?.source === "peer") return `peer:${viewer.museId}`;
  if (viewer?.source === "local") {
    if (viewer.onBehalfOf) return `peer:${viewer.onBehalfOf.museId}`;
    if (viewer.isOwner) return "owner";
  }
  return `client:${clientId || "anon"}`;
}

function viewerRole(ctx: Ctx): string {
  const viewer = ctx.viewer;
  if (viewer?.source === "peer") return viewer.role;
  if (viewer?.source === "local" && viewer.onBehalfOf) return viewer.onBehalfOf.role;
  return "use";
}

function isViewOnly(ctx: Ctx): boolean {
  return viewerRole(ctx) === "view";
}

async function loadState(ctx: Ctx): Promise<GameState | null> {
  const raw = ctx.storage.getStateRow();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GameState;
  } catch {
    return null;
  }
}

async function saveState(ctx: Ctx, state: GameState) {
  state.version += 1;
  state.updatedAt = new Date().toISOString();
  const payload = JSON.stringify(state);
  ctx.storage.setStateRow(payload, Date.now());
  ctx.invalidateQueries();
}

function respond(
  ctx: Ctx,
  clientId: string,
  state: GameState | null,
  error: string | null = null,
): GameResponse {
  const key = viewerKey(ctx, clientId);
  // Nunca se comparten las claves de control: el cliente solo sabe qué
  // asientos son suyos y si es anfitrión, calculado aquí en el servidor.
  const safeState = state
    ? {
        ...state,
        hostKey: "",
        seats: state.seats.map((seat) => ({ ...seat, controllerKey: null })),
      }
    : null;
  return {
    ok: error === null,
    error,
    state: safeState,
    customBoards: getCustomBoards(),
    mySeatIds: state
      ? state.seats.filter((seat) => seat.controllerKey === key).map((seat) => seat.id)
      : [],
    isHost: state ? ctx.viewer?.isOwner === true || state.hostKey === key : false,
    isOwner: ctx.viewer?.isOwner === true,
    role: viewerRole(ctx),
  };
}

const DEFAULT_BOT_TRAINERS = ["red", "leaf", "blue", "ash", "misty", "brock", "ethan", "lyra", "cynthia", "oak"];

function makeSeat(
  state: GameState,
  kind: Seat["kind"],
  controllerKey: string | null,
  name: string,
  tokenDex: number,
  tokenName?: string,
  trainerId?: string,
): Seat | string {
  const board = getBoard(state.boardId);
  const presetToken = board.tokens.find((t) => t.dex === tokenDex);
  if (!presetToken && (tokenDex < -6 || tokenDex === 0 || tokenDex > 1025)) {
    return "Esa ficha no es válida (elige una ficha del escenario o un Pokémon #1–1025).";
  }
  const resolvedTokenName = presetToken?.name ?? (tokenName?.trim().slice(0, 28) || `Pokémon #${tokenDex}`);
  if (state.seats.some((s) => s.tokenDex === tokenDex)) return `${resolvedTokenName} ya está ocupado.`;
  if (state.seats.length >= board.maxPlayers)
    return `Este tablero es para máximo ${board.maxPlayers} jugadores.`;
  const resolvedTrainer =
    trainerId?.trim().slice(0, 24) ||
    DEFAULT_BOT_TRAINERS[state.seats.length % DEFAULT_BOT_TRAINERS.length] ||
    "red";
  return {
    id: `s${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    kind,
    controllerKey,
    name: name.trim().slice(0, 24) || resolvedTokenName,
    trainerId: resolvedTrainer,
    tokenDex,
    tokenName: resolvedTokenName,
    color: SEAT_COLORS[state.seats.length % SEAT_COLORS.length] ?? "#E3350D",
    money: board.startMoney,
    pos: 0,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    bankrupt: false,
    caught: [],
  };
}

function isHost(ctx: Ctx, clientId: string, state: GameState): boolean {
  return ctx.viewer?.isOwner === true || state.hostKey === viewerKey(ctx, clientId);
}

const gameActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("roll") }),
  z.object({ type: z.literal("buy") }),
  z.object({ type: z.literal("decline") }),
  z.object({ type: z.literal("bid"), amount: z.number().int().min(1).max(100000) }),
  z.object({ type: z.literal("passBid") }),
  z.object({ type: z.literal("endTurn") }),
  z.object({ type: z.literal("jailPay") }),
  z.object({ type: z.literal("jailCard") }),
  z.object({ type: z.literal("build"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("sellBuilding"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("mortgage"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("unmortgage"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("sellLocation"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("payDebt") }),
  z.object({ type: z.literal("bankrupt") }),
  z.object({ type: z.literal("powerUse") }),
  z.object({ type: z.literal("powerSkip") }),
  z.object({ type: z.literal("teleportTo"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("duelTarget"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("explore") }),
  z.object({ type: z.literal("battle") }),
  z.object({ type: z.literal("catchReroll") }),
  z.object({ type: z.literal("catchEnd") }),
  z.object({ type: z.literal("laprasTo"), space: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal("laprasStay") }),
]);

export const Actions = {
  getState: defineAction({
    description: "Devuelve el estado actual de la partida de Monopoly Pokémon y la identidad del espectador.",
    request: z.object({ clientId: z.string().max(80).default("") }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (state && checkTimeExpired(state)) {
        await saveState(ctx, state);
      }
      return respond(ctx, args.clientId, state);
    },
  }),

  createGame: defineAction({
    description: "Crea una partida nueva en el tablero elegido y sienta al creador como anfitrión.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      boardId: boardIdSchema,
      name: z.string().trim().min(1).max(24),
      tokenDex: z.number().int().min(-6).max(1025),
      tokenName: z.string().trim().max(28).optional(),
      trainerId: z.string().trim().max(24).optional(),
      rules: rulesSchema.optional(),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, await loadState(ctx), "Tu acceso es de solo lectura.");
      const existing = await loadState(ctx);
      if (existing && existing.phase !== "finished") {
        return respond(ctx, args.clientId, existing, "Ya hay una partida en curso.");
      }
      const key = viewerKey(ctx, args.clientId);
      const board = getBoard(args.boardId as BoardId);
      const now = new Date().toISOString();
      const defaultRules: GameRules = {
        startMoney: board.startMoney,
        winMoneyTarget: 0,
        winPropsTarget: 0,
        winGroupsTarget: 0,
        timeLimitMinutes: 0,
        freeParkingPot: false,
        exactGoBonus: false,
        powerDoubles: board.mode === "classic",
        ...(args.rules ?? {}),
      };
      const state: GameState = {
        version: 0,
        boardId: args.boardId as BoardId,
        phase: "lobby",
        hostKey: key,
        seats: [],
        current: 0,
        turnPhase: "roll",
        extraRoll: false,
        rolledThisTurn: false,
        doublesCount: 0,
        lastDice: null,
        lastDiceSeatId: null,
        owners: {},
        buildings: {},
        mortgaged: {},
        decks: { chance: [], community: [] },
        pending: null,
        trades: [],
        log: [],
        logSeq: 0,
        lastCard: null,
        wildRemaining: {},
        rules: defaultRules,
        freeParkingPot: 0,
        startedAt: null,
        endsAt: null,
        winnerSeatId: null,
        winReason: null,
        createdAt: now,
        updatedAt: now,
      };
      const seat = makeSeat(state, "human", key, args.name, args.tokenDex, args.tokenName, args.trainerId);
      if (typeof seat === "string") return respond(ctx, args.clientId, existing, seat);
      state.seats.push(seat);
      state.logSeq = 1;
      state.log = [
        { id: 1, text: `${seat.name} creó la partida en ${board.title}. Invita a otros jugadores en tu red o agrega bots.`, kind: "system" },
      ];
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  setRules: defineAction({
    description: "El anfitrión configura las reglas de victoria y bonos antes de iniciar la partida.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      rules: rulesSchema,
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede cambiar las reglas.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "Las reglas se cambian antes de empezar.");
      state.rules = { ...(state.rules ?? {}), ...args.rules };
      if (state.rules.startMoney && getBoard(state.boardId).mode === "classic") {
        for (const s of state.seats) s.money = state.rules.startMoney;
      }
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  joinGame: defineAction({
    description: "Une al espectador a la partida en el lobby con nombre y ficha Pokémon.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      name: z.string().trim().min(1).max(24),
      tokenDex: z.number().int().min(-6).max(1025),
      tokenName: z.string().trim().max(28).optional(),
      trainerId: z.string().trim().max(24).optional(),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, state, "Tu acceso es de solo lectura.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "La partida ya empezó.");
      const key = viewerKey(ctx, args.clientId);
      if (state.seats.some((s) => s.kind === "human" && s.controllerKey === key)) {
        return respond(ctx, args.clientId, state, "Ya estás sentado en la partida.");
      }
      const seat = makeSeat(state, "human", key, args.name, args.tokenDex, args.tokenName, args.trainerId);
      if (typeof seat === "string") return respond(ctx, args.clientId, state, seat);
      state.seats.push(seat);
      state.logSeq += 1;
      state.log.push({ id: state.logSeq, text: `${seat.name} se une con ${seat.tokenName}.`, kind: "system" });
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  addBot: defineAction({
    description: "El anfitrión agrega un jugador controlado por la computadora al lobby.",
    request: z.object({ clientId: z.string().max(80).default("") }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede agregar bots.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "La partida ya empezó.");
      const board = getBoard(state.boardId);
      const free = board.tokens.find((t) => !state.seats.some((s) => s.tokenDex === t.dex));
      if (!free) return respond(ctx, args.clientId, state, "No quedan fichas libres.");
      const seat = makeSeat(state, "bot", null, `CPU ${free.name}`, free.dex);
      if (typeof seat === "string") return respond(ctx, args.clientId, state, seat);
      state.seats.push(seat);
      state.logSeq += 1;
      state.log.push({ id: state.logSeq, text: `${seat.name} (bot) se sienta a jugar.`, kind: "system" });
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  addLocal: defineAction({
    description: "El anfitrión agrega un jugador local que juega desde el mismo dispositivo (pasa y juega).",
    request: z.object({
      clientId: z.string().max(80).default(""),
      name: z.string().trim().min(1).max(24),
      tokenDex: z.number().int().min(-6).max(1025),
      tokenName: z.string().trim().max(28).optional(),
      trainerId: z.string().trim().max(24).optional(),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede agregar jugadores locales.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "La partida ya empezó.");
      const seat = makeSeat(state, "local", viewerKey(ctx, args.clientId), args.name, args.tokenDex, args.tokenName, args.trainerId);
      if (typeof seat === "string") return respond(ctx, args.clientId, state, seat);
      state.seats.push(seat);
      state.logSeq += 1;
      state.log.push({ id: state.logSeq, text: `${seat.name} juega desde este dispositivo con ${seat.tokenName}.`, kind: "system" });
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  removeSeat: defineAction({
    description: "Quita un asiento del lobby o retira a un jugador de la partida en curso.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      seatId: z.string().max(80),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      const seat = state.seats.find((s) => s.id === args.seatId);
      if (!seat) return respond(ctx, args.clientId, state, "Ese jugador ya no está.");
      const key = viewerKey(ctx, args.clientId);
      const own = seat.controllerKey === key;
      if (!own && !isHost(ctx, args.clientId, state)) {
        return respond(ctx, args.clientId, state, "Solo el anfitrión o el propio jugador puede retirarse.");
      }
      if (state.phase === "lobby") {
        state.seats = state.seats.filter((s) => s.id !== seat.id);
        state.seats.forEach((s, i) => {
          s.color = SEAT_COLORS[i % SEAT_COLORS.length] ?? s.color;
        });
        state.logSeq += 1;
        state.log.push({ id: state.logSeq, text: `${seat.name} salió del lobby.`, kind: "system" });
      } else if (state.phase === "playing" && !seat.bankrupt) {
        declareBankrupt(state, seat, null);
      }
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  setBoard: defineAction({
    description: "El anfitrión cambia el tablero físico de la partida mientras está en el lobby.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      boardId: boardIdSchema,
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede cambiar el tablero.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "El tablero se cambia antes de empezar.");
      const board = getBoard(args.boardId as BoardId);
      if (state.seats.length > board.maxPlayers) {
        return respond(ctx, args.clientId, state, `Ese tablero es para máximo ${board.maxPlayers} jugadores; quita ${state.seats.length - board.maxPlayers}.`);
      }
      state.boardId = args.boardId as BoardId;
      state.seats.forEach((seat, i) => {
        const token = board.tokens[i % board.tokens.length];
        if (token) {
          seat.tokenDex = token.dex;
          seat.tokenName = token.name;
          if (seat.kind === "bot") seat.name = `CPU ${token.name}`;
        }
        seat.money = board.startMoney;
      });
      state.logSeq += 1;
      state.log.push({ id: state.logSeq, text: `Tablero cambiado a ${board.title}. Las fichas se reasignaron.`, kind: "system" });
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  startGame: defineAction({
    description: "El anfitrión inicia la partida con los jugadores sentados.",
    request: z.object({ clientId: z.string().max(80).default("") }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede iniciar.");
      if (state.phase !== "lobby") return respond(ctx, args.clientId, state, "La partida ya empezó.");
      const board = getBoard(state.boardId);
      if (state.seats.length < board.minPlayers) {
        return respond(ctx, args.clientId, state, `Se necesitan al menos ${board.minPlayers} jugadores. Agrega un bot o invita a alguien.`);
      }
      startGame(state);
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  act: defineAction({
    description: "Ejecuta una acción de juego del asiento indicado (tirar, comprar, pujar, construir, etc.).",
    request: z.object({
      clientId: z.string().max(80).default(""),
      seatId: z.string().max(80),
      action: gameActionSchema,
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, state, "Tu acceso es de solo lectura.");
      const seat = state.seats.find((s) => s.id === args.seatId);
      if (!seat) return respond(ctx, args.clientId, state, "Ese jugador ya no está.");
      if (seat.controllerKey !== viewerKey(ctx, args.clientId)) {
        return respond(ctx, args.clientId, state, "Ese asiento lo controla otro jugador.");
      }
      const error = applyAction(state, seat, args.action as GameAction);
      if (error) return respond(ctx, args.clientId, state, error);
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  tradePropose: defineAction({
    description: "Propone un intercambio de propiedades y dinero a otro jugador.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      seatId: z.string().max(80),
      toSeatId: z.string().max(80),
      giveProps: z.array(z.number().int().min(0).max(39)).max(28),
      getProps: z.array(z.number().int().min(0).max(39)).max(28),
      giveMoney: z.number().int().min(0).max(100000),
      getMoney: z.number().int().min(0).max(100000),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, state, "Tu acceso es de solo lectura.");
      const seat = state.seats.find((s) => s.id === args.seatId);
      if (!seat || seat.controllerKey !== viewerKey(ctx, args.clientId)) {
        return respond(ctx, args.clientId, state, "Ese asiento lo controla otro jugador.");
      }
      const error = proposeTrade(state, seat, {
        toSeatId: args.toSeatId,
        giveProps: args.giveProps,
        getProps: args.getProps,
        giveMoney: args.giveMoney,
        getMoney: args.getMoney,
      });
      if (error) return respond(ctx, args.clientId, state, error);
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  tradeRespond: defineAction({
    description: "Acepta, rechaza o cancela un intercambio propuesto.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      seatId: z.string().max(80),
      tradeId: z.string().max(80),
      accept: z.boolean(),
      cancel: z.boolean().default(false),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, state, "Tu acceso es de solo lectura.");
      const seat = state.seats.find((s) => s.id === args.seatId);
      if (!seat || seat.controllerKey !== viewerKey(ctx, args.clientId)) {
        return respond(ctx, args.clientId, state, "Ese asiento lo controla otro jugador.");
      }
      const error = args.cancel
        ? cancelTrade(state, seat, args.tradeId)
        : respondTrade(state, seat, args.tradeId, args.accept);
      if (error) return respond(ctx, args.clientId, state, error);
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  botStep: defineAction({
    description: "Avanza un paso del turno de un bot; lo disparan los clientes presentes para dar ritmo a la partida.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      version: z.number().int(),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null);
      if (isViewOnly(ctx)) return respond(ctx, args.clientId, state);
      if (state.version !== args.version) return respond(ctx, args.clientId, state);
      const actor = botActor(state);
      if (!actor || actor.kind !== "bot") return respond(ctx, args.clientId, state);
      if (botStep(state)) await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),

  saveCustomBoard: defineAction({
    description: "Guarda o importa un escenario personalizado JSON en el servidor para jugarlo en grupo.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      board: z.any(),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const checked = validateBoardPack(args.board);
      if (!checked.ok) {
        return respond(ctx, args.clientId, await loadState(ctx), checked.error);
      }
      registerCustomBoard(checked.board);
      ctx.storage.saveCustomBoard(checked.board.id, JSON.stringify(checked.board), Date.now());
      ctx.invalidateQueries();
      return respond(ctx, args.clientId, await loadState(ctx));
    },
  }),

  deleteCustomBoard: defineAction({
    description: "Elimina un escenario personalizado guardado.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      boardId: boardIdSchema,
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      unregisterCustomBoard(args.boardId);
      ctx.storage.deleteCustomBoard(args.boardId);
      ctx.invalidateQueries();
      return respond(ctx, args.clientId, await loadState(ctx));
    },
  }),

  hostControl: defineAction({
    description: "Controles del anfitrión: saltar turno, terminar por conteo de patrimonio o reiniciar la partida.",
    request: z.object({
      clientId: z.string().max(80).default(""),
      control: z.enum(["skipTurn", "finishByWorth", "reset"]),
    }),
    response: responseSchema,
    async handler(ctx, args): Promise<GameResponse> {
      const state = await loadState(ctx);
      if (!state) return respond(ctx, args.clientId, null, "Todavía no hay partida.");
      if (!isHost(ctx, args.clientId, state)) return respond(ctx, args.clientId, state, "Solo el anfitrión puede hacer eso.");
      if (args.control === "reset") {
        ctx.storage.deleteStateRow();
        ctx.invalidateQueries();
        return respond(ctx, args.clientId, null);
      }
      if (state.phase !== "playing") return respond(ctx, args.clientId, state, "La partida no está en curso.");
      if (args.control === "skipTurn") forceSkipTurn(state);
      else finishByNetWorth(state);
      await saveState(ctx, state);
      return respond(ctx, args.clientId, state);
    },
  }),
} satisfies ActionsModule;
