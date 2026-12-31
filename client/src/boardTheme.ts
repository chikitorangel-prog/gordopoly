import type { BoardDef } from "../../server/src/boards";

export type CameraMode = "orbit" | "top";
export type SceneBg = "stadium" | "sunset" | "lounge" | "night";
export type QualityMode = "auto" | "high" | "mobile";
export type TokenFinishPref = "plastic" | "metal";

export const SCENE_BG_OPTIONS: { id: SceneBg; label: string; icon: string }[] = [
  { id: "stadium", label: "Estadio", icon: "🏟️" },
  { id: "sunset", label: "Atardecer", icon: "🌅" },
  { id: "lounge", label: "Sala", icon: "🪵" },
  { id: "night", label: "Noche", icon: "🌌" },
];

export interface BoardTheme {
  tileBg: string;
  tileBg2: string;
  bandOuter: boolean;
  ovalArt: boolean;
  dexNumber: boolean;
  mapStyle: "anime" | "satellite" | "landscape" | "classic";
  region: "kanto" | "johto" | "paldea" | "classic";
  editionLabel: string;
  centerTitle?: string;
  centerSubtitle?: string;
  houseColor: number;
  houseRoof: number;
  hotelColor: number;
  hotelRoof: number;
  houseTranslucent: boolean;
  diceBg: [string, string];
  dicePips: [string, string];
  tokenStyle: "plastic" | "metal";
  deckColors: [number, number];
}

export const BOARD_THEMES: Record<string, BoardTheme> = {
  gordopolyClassic: {
    tileBg: "#eef7ee", tileBg2: "#dcecd9", bandOuter: false, ovalArt: false, dexNumber: false,
    mapStyle: "classic", region: "classic", editionLabel: "EDICIÓN CLÁSICA",
    centerTitle: "GORDOPOLY", centerSubtitle: "¡A conquistar la ciudad!",
    houseColor: 0x22a854, houseRoof: 0x157a3c, hotelColor: 0xe3350d, hotelRoof: 0xb91c1c,
    houseTranslucent: false, diceBg: ["#ffffff", "#ffffff"], dicePips: ["#1b2a4a", "#e3350d"],
    tokenStyle: "plastic", deckColors: [0xf59e0b, 0x2563eb],
  },
  kanto1999: {
    tileBg: "#d9efdc", tileBg2: "#bfe3c6", bandOuter: true, ovalArt: false, dexNumber: true,
    mapStyle: "anime", region: "kanto", editionLabel: "COLLECTOR'S EDITION",
    centerTitle: "GORDOPOLY", centerSubtitle: "Pokémon · Kanto 1999",
    houseColor: 0x2a75bb, houseRoof: 0x1d5c96, hotelColor: 0xe3350d, hotelRoof: 0xb92a08,
    houseTranslucent: true, diceBg: ["#e3350d", "#ffffff"], dicePips: ["#ffffff", "#1b2a4a"],
    tokenStyle: "plastic", deckColors: [0x2a9db8, 0xe3350d],
  },
  johto2001: {
    tileBg: "#d9efdc", tileBg2: "#bfe3c6", bandOuter: true, ovalArt: false, dexNumber: true,
    mapStyle: "anime", region: "johto", editionLabel: "GOLD & SILVER EDITION",
    centerTitle: "GORDOPOLY", centerSubtitle: "Pokémon · Oro y Plata",
    houseColor: 0x2a75bb, houseRoof: 0x1d5c96, hotelColor: 0xe3350d, hotelRoof: 0xb92a08,
    houseTranslucent: true, diceBg: ["#e3350d", "#ffffff"], dicePips: ["#ffffff", "#1b2a4a"],
    tokenStyle: "plastic", deckColors: [0x2a9db8, 0xe3350d],
  },
  kanto2014: {
    tileBg: "#f5f1dc", tileBg2: "#e8e1bf", bandOuter: false, ovalArt: true, dexNumber: false,
    mapStyle: "satellite", region: "kanto", editionLabel: "KANTO EDITION",
    centerTitle: "GORDOPOLY", centerSubtitle: "Pokémon · Kanto",
    houseColor: 0xffffff, houseRoof: 0x2a75bb, hotelColor: 0xffffff, hotelRoof: 0xe3350d,
    houseTranslucent: false, diceBg: ["#2a75bb", "#e3350d"], dicePips: ["#ffffff", "#ffffff"],
    tokenStyle: "plastic", deckColors: [0x2a75bb, 0xe3350d],
  },
  johto2016: {
    tileBg: "#f5f1dc", tileBg2: "#e8e1bf", bandOuter: false, ovalArt: true, dexNumber: false,
    mapStyle: "satellite", region: "johto", editionLabel: "JOHTO EDITION",
    centerTitle: "GORDOPOLY", centerSubtitle: "Pokémon · Johto",
    houseColor: 0xffffff, houseRoof: 0x2a75bb, hotelColor: 0xffffff, hotelRoof: 0xe3350d,
    houseTranslucent: false, diceBg: ["#2a75bb", "#e3350d"], dicePips: ["#ffffff", "#ffffff"],
    tokenStyle: "plastic", deckColors: [0x2a75bb, 0xe3350d],
  },
  edition2024: {
    tileBg: "#ffffff", tileBg2: "#eef6ff", bandOuter: false, ovalArt: false, dexNumber: false,
    mapStyle: "landscape", region: "paldea", editionLabel: "POKÉMON EDITION",
    centerTitle: "GORDOPOLY", centerSubtitle: "Pokémon · Captura 2024",
    houseColor: 0xffffff, houseRoof: 0x2a75bb, hotelColor: 0xffffff, hotelRoof: 0xe3350d,
    houseTranslucent: false, diceBg: ["#ffffff", "#e3350d"], dicePips: ["#1b2a4a", "#ffffff"],
    tokenStyle: "plastic", deckColors: [0x7b4bb7, 0xf7922c],
  },
};

export function boardTheme(board: BoardDef): BoardTheme {
  const base = BOARD_THEMES[board.id] ?? BOARD_THEMES.gordopolyClassic!;
  if (!board.themeOverride) return base;
  const ov = board.themeOverride;
  return {
    ...base,
    tileBg: ov.tileBg ?? base.tileBg,
    tileBg2: ov.tileBg2 ?? base.tileBg2,
    region: ov.region ?? base.region,
    mapStyle: ov.mapStyle ?? base.mapStyle,
    editionLabel: ov.editionLabel ?? board.short.toUpperCase(),
    centerTitle: ov.centerTitle ?? "GORDOPOLY",
    centerSubtitle: ov.centerSubtitle ?? board.title,
    houseRoof: ov.houseRoof ? parseInt(ov.houseRoof.replace("#", ""), 16) : base.houseRoof,
    hotelRoof: ov.hotelRoof ? parseInt(ov.hotelRoof.replace("#", ""), 16) : base.hotelRoof,
    deckColors: ov.deckColors
      ? [
          parseInt(ov.deckColors[0].replace("#", ""), 16),
          parseInt(ov.deckColors[1].replace("#", ""), 16),
        ]
      : base.deckColors,
  };
}
