// Simulación de estrés completa para los nuevos motores:
//  - 100 partidas de Póker Texas Hold'em (conservación exacta de fichas + evaluador de manos)
//  - 100 partidas de Conquián Clásico Mexicano (40 cartas, 7-10-11, tercias, corridas, 9 cartas)
//  - 100 partidas de Dominó Doble-6 (integridad de cadena, pozo, trancado, torneo a 100 pts)
//  - Validación del Pack Comunitario community-packs/pokemon-universe.gordopack.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  conquianBotStep,
  createConquianState,
  createPokerState,
  evaluatePokerHand,
  isValidConquianMeld,
  pokerBotStep,
  startPokerHand,
} from "../client/src/games/cardsEngine.ts";
import {
  createDominoState,
  dominoBotStep,
  startDominoRound,
} from "../client/src/games/dominoEngine.ts";
import { createSnakesState, rollSnakesTurn } from "../client/src/games/snakesEngine.ts";
import { createOchoState, ochoBotStep } from "../client/src/games/ochoEngine.ts";
import {
  callNextLoteriaCard,
  createLoteriaState,
} from "../client/src/games/loteriaEngine.ts";
import { BASE_LOTERIA_DECKS, validateGordoPack } from "../client/src/packs.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const errors = [];

// 0. Validar Pack Comunitario Pokémon
{
  const raw = JSON.parse(
    fs.readFileSync(path.join(root, "community-packs/pokemon-universe.gordopack.json"), "utf8"),
  );
  const chk = validateGordoPack(raw);
  if (!chk.ok) {
    errors.push(`Pack Pokémon inválido: ${chk.error}`);
  } else if (
    (chk.pack.monopolyBoards?.length ?? 0) !== 5 ||
    (chk.pack.cardSkins?.length ?? 0) !== 2 ||
    (chk.pack.dominoSkins?.length ?? 0) !== 1 ||
    (chk.pack.snakesSkins?.length ?? 0) !== 1 ||
    (chk.pack.ochoSkins?.length ?? 0) !== 1 ||
    (chk.pack.loteriaDecks?.length ?? 0) !== 1
  ) {
    errors.push("Conteo inesperado de contenidos en pokemon-universe.gordopack.json");
  }
}

// 1. Pruebas unitarias exactas del evaluador de Póker y Conquián
{
  const royal = evaluatePokerHand([
    { id: "1", suit: "spades", rank: 14, label: "A" },
    { id: "2", suit: "spades", rank: 13, label: "K" },
    { id: "3", suit: "spades", rank: 12, label: "Q" },
    { id: "4", suit: "spades", rank: 11, label: "J" },
    { id: "5", suit: "spades", rank: 10, label: "10" },
    { id: "6", suit: "hearts", rank: 2, label: "2" },
    { id: "7", suit: "clubs", rank: 7, label: "7" },
  ]);
  if (royal.category !== 9) errors.push(`Royal flush misclassified: ${royal.name}`);

  const wheel = evaluatePokerHand([
    { id: "1", suit: "spades", rank: 14, label: "A" },
    { id: "2", suit: "hearts", rank: 2, label: "2" },
    { id: "3", suit: "diamonds", rank: 3, label: "3" },
    { id: "4", suit: "clubs", rank: 4, label: "4" },
    { id: "5", suit: "spades", rank: 5, label: "5" },
  ]);
  if (wheel.category !== 4 || wheel.tiebreak[0] !== 5) {
    errors.push(`Wheel straight A-2-3-4-5 misclassified: ${JSON.stringify(wheel)}`);
  }

  const cq710 = isValidConquianMeld([
    { id: "a", suit: "hearts", rank: 7, label: "7" },
    { id: "b", suit: "hearts", rank: 10, label: "10" },
    { id: "c", suit: "hearts", rank: 11, label: "11" },
  ]);
  if (cq710 !== "corrida") errors.push("Conquián 7-10-11 corrida falló");
}

// 2. Simular 100 manos/sesiones de Póker Texas Hold'em
let pokerHands = 0;
for (let i = 0; i < 100; i++) {
  const nPlayers = 2 + (i % 4);
  let st = createPokerState(nPlayers, "Bot0", 500);
  st.players[0].isBot = true;
  const expectedTotal = nPlayers * 500;

  for (let h = 0; h < 6 && !st.matchWinnerId; h++) {
    let steps = 0;
    while (st.street !== "showdown" && steps < 120) {
      st = pokerBotStep(st);
      steps++;
      const totalChips = st.pot + st.players.reduce((s, p) => s + p.chips, 0);
      if (totalChips !== expectedTotal) {
        errors.push(`Poker #${i}: pérdida de fichas (${totalChips} != ${expectedTotal})`);
        break;
      }
    }
    if (st.street !== "showdown") {
      errors.push(`Poker #${i}: mano trabada en ${st.street}`);
      break;
    }
    pokerHands++;
    if (!st.matchWinnerId) st = startPokerHand(st);
  }
}

// 3. Simular 100 partidas de Conquián Mexicano
let conquianWins9 = 0;
for (let i = 0; i < 100; i++) {
  const nPlayers = 2 + (i % 2);
  let st = createConquianState(nPlayers, "Bot0");
  st.players[0].isBot = true;
  let steps = 0;
  while (st.step !== "finished" && steps < 300) {
    st = conquianBotStep(st);
    steps++;
  }
  if (st.step !== "finished" || !st.winnerId) {
    errors.push(`Conquián #${i}: no terminó en 300 pasos (step=${st.step})`);
  } else if (st.winReason.includes("CONQUIÁN")) {
    conquianWins9++;
  }
}

// 4. Simular 100 partidas de Dominó Doble-6
let dominoRounds = 0;
for (let i = 0; i < 100; i++) {
  const mode = i % 2 === 0 ? "classic_100" : "quick";
  const nPlayers = 2 + (i % 3);
  let st = createDominoState(mode, nPlayers, "Bot0");
  st.players[0].isBot = true;
  let guard = 0;
  while (st.status !== "match_over" && guard < 1800) {
    if (st.status === "round_over") {
      dominoRounds++;
      st = startDominoRound(st);
      continue;
    }
    st = dominoBotStep(st);
    guard++;
    // Verificar integridad de la cadena
    for (let k = 0; k < st.chain.length - 1; k++) {
      if (st.chain[k].b !== st.chain[k + 1].a) {
        errors.push(`Dominó #${i}: cadena rota entre [${st.chain[k].a}|${st.chain[k].b}] y [${st.chain[k + 1].a}|${st.chain[k + 1].b}]`);
        break;
      }
    }
    if (errors.length > 0) break;
  }
  if (st.status !== "match_over" || !st.matchWinnerId) {
    errors.push(`Dominó #${i} (${mode}): no terminó (status=${st.status})`);
  } else {
    dominoRounds++;
  }
}

// 5. Simular 100 partidas de Serpientes y Escaleras 3D
let snakesTurns = 0;
for (let i = 0; i < 100; i++) {
  const mode = i % 2 === 0 ? "classic_100" : "express_49";
  let st = createSnakesState(mode, 2 + (i % 3), "Bot0", i % 3 === 0);
  let guard = 0;
  while (!st.winnerId && guard < 1200) {
    st = rollSnakesTurn(st);
    guard++;
    snakesTurns++;
  }
  if (!st.winnerId) errors.push(`Serpientes #${i} (${mode}): no terminó en 1200 tiros`);
}

// 6. Simular 100 partidas de Ocho Loco (UNO)
let ochoTurns = 0;
for (let i = 0; i < 100; i++) {
  let st = createOchoState(2 + (i % 3), "Bot0");
  st.players[0].isBot = true;
  let guard = 0;
  while (!st.winnerId && guard < 800) {
    st = ochoBotStep(st);
    guard++;
    ochoTurns++;
  }
  if (!st.winnerId) errors.push(`Ocho Loco #${i}: no terminó en 800 pasos`);
}

// 7. Simular 100 partidas de Lotería Mexicana (4 patrones)
const lotPatterns = ["linea", "cuatro_esquinas", "centro", "tabla_llena"];
const lotDeck = BASE_LOTERIA_DECKS[0];
let lotCalls = 0;
for (let i = 0; i < 100; i++) {
  const pat = lotPatterns[i % lotPatterns.length];
  let st = createLoteriaState(lotDeck, pat, 3, "Bot0");
  st.players[0].isBot = true;
  let guard = 0;
  while (!st.winnerId && st.queue.length > 0 && guard < 60) {
    st = callNextLoteriaCard(st, lotDeck.cards);
    guard++;
    lotCalls++;
  }
  if (!st.winnerId) errors.push(`Lotería #${i} (${pat}): terminó mazo sin ganador`);
}

console.log("=== SIMULACIÓN MULTI-JUEGO GORDOPOLY (6 JUEGOS) ===");
console.log(`Póker Hold'em: 100 sesiones (${pokerHands} manos) | Conservación de fichas verificada`);
console.log(`Conquián Mexicano: 100 partidas (${conquianWins9} victorias por 9 cartas, resto por mazo)`);
console.log(`Dominó Doble-6: 100 partidas (${dominoRounds} rondas) | Integridad de cadena verificada`);
console.log(`Serpientes y Escaleras 3D: 100 partidas (${snakesTurns} tiros)`);
console.log(`Ocho Loco (UNO): 100 partidas (${ochoTurns} turnos)`);
console.log(`Lotería Mexicana: 100 partidas (${lotCalls} cartas cantadas, 4 patrones)`);
console.log(`Mega Pack Comunitario (6 juegos): validado (.gordopack.json v1)`);
console.log(`Errores totales: ${errors.length}`);
if (errors.length > 0) {
  for (const e of errors.slice(0, 15)) console.error(" •", e);
  process.exit(1);
}
console.log("✅ 100% DE TODOS LOS JUEGOS Y PACKS PASARON SIN ERRORES.");
