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
    "Pack completo de la comunidad: 5 tableros Monopoly 3D (Kanto 2014, Johto 2016, Captura 2024, Kanto 1999 y Johto 2001), Barajas Pokémon para Póker y Conquián, y Dominó Pokémon Doble-6.",
  icon: "⚡",
  accentColor: "#ffcb05",
  tags: ["monopoly", "cartas", "domino"],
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
