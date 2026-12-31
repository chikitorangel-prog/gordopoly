// Genera el Pack Comunitario #1: community-packs/pokemon-universe.gordopack.json
// Incluye los 5 tableros 3D de Monopoly Pokémon, 2 barajas temáticas (Póker y Conquián)
// y el tema de fichas de Dominó Pokémon Doble-6, completamente separado de la APK base.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COMMUNITY_POKEMON_BOARDS } from "../server/src/boards.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const art = (dex) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`;

const pokemonPack = {
  format: "gordopack",
  version: 1,
  id: "pokemon_universe",
  name: "Universo Pokémon (Pack Comunitario)",
  author: "Comunidad Gordopoly",
  description:
    "Mega Pack Comunitario para los 6 juegos: 5 tableros Monopoly 3D, Barajas de Póker/Conquián, Dominó Doble-6, Serpientes y Escaleras 3D, Ocho Loco Elemental y Lotería Pokémon (32 cartas).",
  icon: "⚡",
  accentColor: "#ffcb05",
  tags: ["monopoly", "cartas", "domino", "serpientes", "ocho", "loteria"],
  monopolyBoards: COMMUNITY_POKEMON_BOARDS.map((b) => ({
    ...b,
    isCustom: true,
    author: "Comunidad Gordopoly",
  })),
  cardSkins: [
    {
      id: "pokemon_poker_league",
      name: "Baraja Pokémon · Liga Maestra",
      author: "Comunidad Gordopoly",
      mode: "both",
      feltColor: "#143563",
      feltAccent: "#1b2a4a",
      cardBg: "#fffdf5",
      cardBorder: "#ffcb05",
      backBg: "#dc2626",
      backPatternColor: "#ffffff",
      backIcon: "⚡",
      suits: [
        { id: "spades", name: "Rayo", symbol: "⚡", color: "#ca8a04", bgTint: "#fefce8" },
        { id: "hearts", name: "Fuego", symbol: "🔥", color: "#dc2626", bgTint: "#fef2f2" },
        { id: "diamonds", name: "Agua", symbol: "💧", color: "#0284c7", bgTint: "#f0f9ff" },
        { id: "clubs", name: "Planta", symbol: "🌿", color: "#15803d", bgTint: "#f0fdf4" },
      ],
      faceArt: {
        A: { label: "Mewtwo", imageUrl: art(150) },
        K: { label: "Charizard", imageUrl: art(6) },
        Q: { label: "Gardevoir", imageUrl: art(282) },
        J: { label: "Lucario", imageUrl: art(448) },
        "10": { label: "Pikachu", imageUrl: art(25) },
        "1": { label: "Pikachu", imageUrl: art(25) },
        "11": { label: "Dragonite", imageUrl: art(149) },
        "12": { label: "Charizard", imageUrl: art(6) },
      },
      isCustom: true,
    },
    {
      id: "pokemon_conquian_kanto",
      name: "Baraja Pokémon · Conquián Kanto",
      author: "Comunidad Gordopoly",
      mode: "conquian",
      feltColor: "#103f2c",
      feltAccent: "#1b2a4a",
      cardBg: "#fffbeb",
      cardBorder: "#f59e0b",
      backBg: "#1d4ed8",
      backPatternColor: "#ffcb05",
      backIcon: "★",
      suits: [
        { id: "diamonds", name: "Oros Eléctricos", symbol: "⚡", color: "#d97706", bgTint: "#fffbeb" },
        { id: "hearts", name: "Copas Fuego", symbol: "🔥", color: "#dc2626", bgTint: "#fef2f2" },
        { id: "spades", name: "Espadas Agua", symbol: "💧", color: "#0369a1", bgTint: "#f0f9ff" },
        { id: "clubs", name: "Bastos Planta", symbol: "🌿", color: "#15803d", bgTint: "#f0fdf4" },
      ],
      faceArt: {
        "1": { label: "Pikachu", imageUrl: art(25) },
        "2": { label: "Bulbasaur", imageUrl: art(1) },
        "3": { label: "Charmander", imageUrl: art(4) },
        "4": { label: "Squirtle", imageUrl: art(7) },
        "5": { label: "Eevee", imageUrl: art(133) },
        "6": { label: "Gengar", imageUrl: art(94) },
        "7": { label: "Snorlax", imageUrl: art(143) },
        "10": { label: "Blastoise", imageUrl: art(9) },
        "11": { label: "Dragonite", imageUrl: art(149) },
        "12": { label: "Mewtwo", imageUrl: art(150) },
      },
      isCustom: true,
    },
  ],
  dominoSkins: [
    {
      id: "pokemon_domino_d6",
      name: "Dominó Pokémon (Doble-6)",
      author: "Comunidad Gordopoly",
      feltColor: "#132c52",
      feltAccent: "#1e3a8a",
      tileBg: "#fffdf7",
      tileBorder: "#f59e0b",
      dividerColor: "#1b2a4a",
      style: "themed_badges",
      pips: [
        { value: 0, label: "Blanca", color: "#64748b", emoji: "⚪" },
        { value: 1, label: "Pikachu", color: "#ca8a04", emoji: "⚡", imageUrl: art(25) },
        { value: 2, label: "Charmander", color: "#dc2626", emoji: "🔥", imageUrl: art(4) },
        { value: 3, label: "Squirtle", color: "#0284c7", emoji: "💧", imageUrl: art(7) },
        { value: 4, label: "Bulbasaur", color: "#15803d", emoji: "🌿", imageUrl: art(1) },
        { value: 5, label: "Eevee", color: "#b45309", emoji: "⭐", imageUrl: art(133) },
        { value: 6, label: "Mewtwo", color: "#7c3aed", emoji: "🔮", imageUrl: art(150) },
      ],
      isCustom: true,
    },
  ],
  snakesSkins: [
    {
      id: "pokemon_snakes_kanto",
      name: "Ruta Arbok y Escaleras (Kanto 3D)",
      author: "Comunidad Gordopoly",
      tileA: "#fef9c3",
      tileB: "#bbf7d0",
      tileAccent: "#38bdf8",
      frameColor: "#1b2a4a",
      ladderColor: "#f59e0b",
      snakePrimary: "#7e22ce",
      snakeStripe: "#facc15",
      feltBg: "#0f2942",
      isCustom: true,
    },
  ],
  ochoSkins: [
    {
      id: "pokemon_ocho_elemental",
      name: "Ocho Elemental Pokémon",
      author: "Comunidad Gordopoly",
      feltColor: "#142a52",
      feltAccent: "#0c1428",
      backBg: "#dc2626",
      backIcon: "⚡",
      wildIcon: "🌟",
      wildImageUrl: art(150),
      wild4ImageUrl: art(384),
      colors: [
        { id: "red", name: "Fuego", hex: "#ef4444", darkHex: "#991b1b", icon: "🔥", imageUrl: art(6) },
        { id: "blue", name: "Agua", hex: "#0284c7", darkHex: "#0c4a6e", icon: "💧", imageUrl: art(9) },
        { id: "green", name: "Planta", hex: "#16a34a", darkHex: "#14532d", icon: "🌿", imageUrl: art(3) },
        { id: "yellow", name: "Rayo", hex: "#eab308", darkHex: "#a16207", icon: "⚡", imageUrl: art(25) },
      ],
      isCustom: true,
    },
  ],
  loteriaDecks: [
    {
      id: "pokemon_loteria_32",
      name: "Lotería Pokémon (32 Cartas)",
      author: "Comunidad Gordopoly",
      feltColor: "#172e5c",
      feltAccent: "#0b142b",
      beanColor: "#dc2626",
      beanIcon: "🔴",
      cards: [
        [1, "Pikachu", "¡Impactrueno en la mesa!", "⚡", "#eab308", 25],
        [2, "Charizard", "¡El dragón de fuego que quema la tabla!", "🔥", "#dc2626", 6],
        [3, "Bulbasaur", "¡Látigo cepa para asegurar tu esquina!", "🌿", "#16a34a", 1],
        [4, "Squirtle", "¡Vamo a calmarno con chorro de agua!", "💧", "#0284c7", 7],
        [5, "Mewtwo", "¡El legendario más poderoso de Kanto!", "🔮", "#7c3aed", 150],
        [6, "Eevee", "¡Mil evoluciones en una sola carta!", "⭐", "#b45309", 133],
        [7, "Gengar", "¡La sombra traviesa que aparece sin avisar!", "👻", "#6d28d9", 94],
        [8, "Snorlax", "¡Bloqueando el camino hasta que grites Buenas!", "💤", "#0f766e", 143],
        [9, "Dragonite", "¡Mensajero veloz de los mares!", "🐉", "#d97706", 149],
        [10, "Jigglypuff", "¡Canta bonito o te dibuja la cara!", "🎤", "#ec4899", 39],
        [11, "Meowth", "¡Prepárense para los problemas!", "🪙", "#ca8a04", 52],
        [12, "Psyduck", "¡Dolor de cabeza cuando falta una carta!", "🦆", "#eab308", 54],
        [13, "Magikarp", "¡Salpicadura que sorprende a cualquiera!", "🐟", "#ea580c", 129],
        [14, "Gyarados", "¡Furia marina en la tabla!", "🌊", "#0369a1", 130],
        [15, "Lucario", "¡Siente el aura de la victoria!", "🥊", "#1d4ed8", 448],
        [16, "Gardevoir", "¡Elegancia psíquica en el tablero!", "✨", "#059669", 282],
        [17, "Cyndaquil", "¡Chispa pequeña que enciende la partida!", "🔥", "#c2410c", 155],
        [18, "Totodile", "¡Mordida alegre de Johto!", "🐊", "#0284c7", 158],
        [19, "Chikorita", "¡Hoja afilada de la suerte!", "🍃", "#65a30d", 152],
        [20, "Togepi", "¡Cascarón lleno de buena fortuna!", "🥚", "#f59e0b", 175],
        [21, "Umbreon", "¡Anillos dorados bajo la luna!", "🌙", "#334155", 197],
        [22, "Espeon", "¡Predice la siguiente carta del mazo!", "☀️", "#a855f7", 196],
        [23, "Rayquaza", "¡El guardián de los cielos!", "🐲", "#15803d", 384],
        [24, "Greninja", "¡Ninja veloz con shuriken de agua!", "🥷", "#1e40af", 658],
        [25, "Rowlet", "¡Búho elegante con moño verde!", "🦉", "#15803d", 722],
        [26, "Zeraora", "¡Velocidad del rayo en 3D!", "⚡", "#ca8a04", 807],
        [27, "Lapras", "¡Navegando tranquilo hacia el triunfo!", "🚢", "#0284c7", 131],
        [28, "Arcanine", "¡Fiel, veloz y majestuoso!", "🐕", "#ea580c", 59],
        [29, "Alakazam", "¡Dos cucharas y pura estrategia!", "🥄", "#b45309", 65],
        [30, "Machamp", "¡Cuatro brazos para poner frijolitos!", "💪", "#475569", 68],
        [31, "Articuno", "¡Brisa helada legendaria!", "❄️", "#0ea5e9", 144],
        [32, "Zapdos", "¡Trueno legendario que cierra la tabla!", "⚡", "#eab308", 145],
      ].map(([id, name, verse, emoji, color, dex]) => ({
        id,
        name,
        verse,
        emoji,
        color,
        imageUrl: art(dex),
      })),
      isCustom: true,
    },
  ],
};

const json = JSON.stringify(pokemonPack, null, 2);
for (const outRel of [
  "community-packs/pokemon-universe.gordopack.json",
  "client/public/packs/pokemon-universe.gordopack.json",
]) {
  const outPath = path.join(root, outRel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, json, "utf8");
  console.log(`Generado ${outRel} (${(json.length / 1024).toFixed(1)} KB)`);
}
